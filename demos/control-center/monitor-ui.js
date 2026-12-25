/* Lớp giao diện mới cho tab Monitoring: hero trạng thái, các tầng hệ thống, dịch vụ nhóm theo tầng.
   Không đổi logic thu thập dữ liệu của app.js — chỉ bọc hai hàm hiển thị (renderTopbar, renderServicesGrid). */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // Tầng hệ thống — một nguồn duy nhất cho cả dải "tầng" lẫn nhóm dịch vụ bên dưới.
  const TIERS = [
    { key: "entry", name: "Cửa vào & lõi", sub: "Nginx · API · Chatbot", note: "Mọi yêu cầu đi qua đây trước tiên",
      en: ["Entry & core", "Nginx · API · Chatbot", "Every request passes through here first"],
      ids: ["nginx", "chatbot_ui", "api"] },
    { key: "sites", name: "Các trang Acme Marine", sub: "Knowledge · Portal · các Hub", note: "Giao diện mà nhân viên mở hằng ngày",
      en: ["Acme Marine sites", "Knowledge · Portal · the Hubs", "The pages employees open every day"],
      ids: ["acme_knowledge", "acme_portal", "cid_system", "acme_mes", "acme_design", "acme_hr", "acme_qc", "acme_hse", "chatai"] },
    { key: "backends", name: "Xử lý nghiệp vụ", sub: "Backend · OCR · dịch thuật", note: "Phần xử lý phía sau từng trang",
      en: ["Business processing", "Backend · OCR · translation", "The processing behind each page"],
      ids: ["acme_knowledge_backend", "acme_mes_backend", "cid_backend", "design_backend", "hr_backend", "qc_backend", "hse_backend", "design_ocr", "cid_libretranslate", "design_backend_demo"] },
    { key: "data", name: "Kho dữ liệu", sub: "Postgres · Redis · ChromaDB", note: "Nơi lưu dữ liệu — mỗi hệ thống một kho riêng",
      en: ["Data stores", "Postgres · Redis · ChromaDB", "Where data is kept — each system has its own store"],
      ids: ["acme_knowledge_postgres", "mes_postgres", "cid_postgres", "design_postgres", "hr_postgres", "qc_postgres", "hse_postgres", "airflow_postgres", "redis", "chromadb"] },
    { key: "zalo", name: "Zalo Bot", sub: "Trợ lý Zalo · cổng điều khiển", note: "Kênh nhắn tin với nhân viên",
      en: ["Zalo Bot", "Zalo assistant · control gateway", "The messaging channel with employees"],
      ids: ["zalo_bot", "zalobot_gw"] },
    { key: "obs", name: "Giám sát & hạ tầng", sub: "Grafana · Loki · Control Center", note: "Những thứ canh chừng hệ thống",
      en: ["Monitoring & infrastructure", "Grafana · Loki · Control Center", "What keeps watch over the system"],
      ids: ["grafana", "loki", "promtail", "otel_collector", "tempo", "acme_cc", "homepage"] },
    { key: "orch", name: "Điều phối", sub: "Airflow", note: "Công việc chạy theo lịch",
      en: ["Orchestration", "Airflow", "Jobs that run on a schedule"],
      ids: ["airflow_web", "airflow_scheduler"] },
  ];
  const GROUP_FALLBACK = { core: "entry", data: "data", observability: "obs", infra: "obs", orchestration: "orch", acme: "backends", zalo: "zalo" };
  const X = (vi, en) => CC.x(vi, en);
  const STATE_VI = () => ({ healthy: X("HOẠT ĐỘNG", "RUNNING"), degraded: X("CẦN CHÚ Ý", "NEEDS ATTENTION"), down: X("NGỪNG", "DOWN"), unknown: X("CHƯA RÕ", "UNKNOWN") });
  const tn = (t) => (CC.en ? t.en[0] : t.name), ts = (t) => (CC.en ? t.en[1] : t.sub), tt = (t) => (CC.en ? t.en[2] : t.note);

  function tierOf(svc) {
    const t = TIERS.find((x) => x.ids.includes(svc.id));
    return t ? t.key : (GROUP_FALLBACK[svc.group] || "backends");
  }
  function groupServices(services) {
    const map = {};
    TIERS.forEach((t) => { map[t.key] = []; });
    services.forEach((s) => map[tierOf(s)].push(s));
    TIERS.forEach((t) => map[t.key].sort((a, b) => {
      const ia = t.ids.indexOf(a.id), ib = t.ids.indexOf(b.id);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    }));
    return map;
  }
  const worstOf = (list) => list.some((s) => s.status === "down") ? "bad" : list.some((s) => s.status !== "healthy") ? "warn" : "ok";

  // ---------- hero ----------
  function setGauge(id, pct, big, small, warnAt, badAt) {
    const g = $(id); if (!g) return;
    const arc = g.querySelector(".g-arc");
    if (arc) arc.setAttribute("stroke-dasharray", `${(Math.max(0, Math.min(100, pct)) / 100 * 150.8).toFixed(1)} 150.8`);
    g.classList.toggle("warn", pct >= warnAt && pct < badAt);
    g.classList.toggle("bad", pct >= badAt);
    g.querySelector(".g-txt b").textContent = big;
    g.querySelector(".g-txt small").textContent = small;
  }

  // CPU: mỗi nhân một cột; số lớn = số nhân đang dùng (vd 3.9 / 4 nhân), nhỏ = tổng %
  function cpuUpdate(h) {
    const g = $("g-cpu"); if (!g) return;
    const cores = Array.isArray(h.cpu_cores) && h.cpu_cores.length ? h.cpu_cores : [h.cpu_percent];
    const box = $("g-cores");
    if (box) {
      while (box.children.length < cores.length) { const c = document.createElement("div"); c.className = "g-core"; c.appendChild(document.createElement("i")); box.appendChild(c); }
      while (box.children.length > cores.length) box.removeChild(box.lastChild);
      cores.forEach((v, i) => {
        const c = box.children[i], p = Math.max(0, Math.min(100, v));
        c.firstChild.style.height = p + "%";
        c.classList.toggle("warn", p >= 75 && p < 92); c.classList.toggle("bad", p >= 92);
        c.title = X(`Nhân ${i + 1}: `, `Core ${i + 1}: `) + Math.round(p) + "%";
      });
    }
    const used = cores.reduce((a, b) => a + b, 0) / 100;
    g.classList.toggle("warn", h.cpu_percent >= 75 && h.cpu_percent < 92);
    g.classList.toggle("bad", h.cpu_percent >= 92);
    g.querySelector(".g-txt b").textContent = X(`${used.toFixed(1)} / ${cores.length} nhân`, `${used.toFixed(1)} / ${cores.length} cores`);
    g.querySelector(".g-txt small").textContent = X(`tổng ${Math.round(h.cpu_percent)}% · 1 cột = 1 nhân`, `total ${Math.round(h.cpu_percent)}% · bar = core`);
  }

  function heroUpdate(d) {
    const h = d.host, sv = d.services;
    const cnt = { healthy: 0, degraded: 0, down: 0, unknown: 0 };
    sv.forEach((s) => { cnt[s.status] = (cnt[s.status] || 0) + 1; });
    const state = cnt.down ? "down" : (cnt.degraded || cnt.unknown) ? "degraded" : "healthy";
    const box = $("hero-status"); if (box) box.dataset.state = state;
    const pct = d.score ? d.score.percent : Math.round(100 * cnt.healthy / sv.length);
    $("hero-pct").textContent = pct;
    $("hero-arc").setAttribute("stroke-dasharray", `${(pct / 100 * 364.4).toFixed(1)} 364.4`);
    const names = (st) => sv.filter((s) => s.status === st).map((s) => s.name);
    let title, sub;
    if (state === "healthy") {
      title = X("Mọi hệ thống đang hoạt động bình thường", "All systems are running normally");
      sub = X(`${cnt.healthy}/${sv.length} dịch vụ khỏe · kiểm tra tự động mỗi 30 giây`, `${cnt.healthy}/${sv.length} services healthy · automatic check every 30 seconds`);
    } else if (state === "down") {
      title = X(`${cnt.down} dịch vụ đang ngừng hoạt động`, `${cnt.down} service${cnt.down > 1 ? "s are" : " is"} down`);
      sub = X("Cần xử lý: ", "Needs action: ") + names("down").slice(0, 3).join(", ") + (cnt.down > 3 ? "…" : "");
    } else {
      const n = cnt.degraded + cnt.unknown;
      title = X(`${n} dịch vụ cần chú ý`, `${n} service${n > 1 ? "s need" : " needs"} attention`);
      sub = X("Đang chậm hoặc chưa rõ: ", "Slow or unknown: ") + names("degraded").concat(names("unknown")).slice(0, 3).join(", ") + (n > 3 ? "…" : "");
    }
    $("hero-title").textContent = title;
    $("hero-sub").textContent = sub + " · " + new Date().toLocaleTimeString(CC.locale());

    const ramPct = 100 * h.ram_used_gb / h.ram_total_gb, diskPct = 100 * h.disk_used_gb / h.disk_total_gb;
    cpuUpdate(h);
    setGauge("g-ram", ramPct, Math.round(ramPct) + "%", `${h.ram_used_gb} / ${h.ram_total_gb} GB`, 80, 92);
    setGauge("g-disk", diskPct, Math.round(diskPct) + "%", `${h.disk_used_gb} / ${h.disk_total_gb} GB`, 75, 90);
    const up = $("g-up");
    if (up) { up.querySelector("b").textContent = X(`${h.uptime_days} ngày ${h.uptime_hours} giờ`, `${h.uptime_days} d ${h.uptime_hours} h`); up.querySelector("small").textContent = X("từ lần khởi động gần nhất", "since the last boot"); }
  }

  // ---------- dải các tầng ----------
  function tiersUpdate(d) {
    const el = $("tiers"); if (!el) return;
    const g = groupServices(d.services);
    el.innerHTML = TIERS.filter((t) => g[t.key].length).map((t) => {
      const list = g[t.key], ok = list.filter((s) => s.status === "healthy").length, w = worstOf(list);
      return `<div class="tier ${w === "ok" ? "" : w}" data-tier="${t.key}" title="${esc(tt(t))}">
        <div class="tier-top"><span class="tier-name">${esc(tn(t))}</span><span class="tier-num">${ok}<small>/${list.length}</small></span></div>
        <div class="tier-sub">${esc(ts(t))}</div>
        <div class="tier-bar">${list.map((s) => `<i class="${s.status}" title="${esc(s.name)}"></i>`).join("")}</div></div>`;
    }).join("");
    el.querySelectorAll(".tier").forEach((c) => c.addEventListener("click", () => {
      const t = $("svc-grp-" + c.dataset.tier); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
    }));
  }

  // ---------- dịch vụ theo tầng ----------
  const initials = (n) => n.replace(/\(.*?\)/g, "").trim().split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "•";
  function groupedServices(d) {
    const grid = $("services-grid"); if (!grid) return;
    const only = $("only-attn") && $("only-attn").checked;
    const g = groupServices(d.services);
    let html = "";
    TIERS.forEach((t) => {
      const all = g[t.key]; if (!all.length) return;
      const list = only ? all.filter((s) => s.status !== "healthy") : all; if (!list.length) return;
      const ok = all.filter((s) => s.status === "healthy").length, w = worstOf(all);
      html += `<div class="svc-group" id="svc-grp-${t.key}"><div class="svc-group-head"><h3>${esc(tn(t))}</h3><p>${esc(tt(t))}</p>
        <span class="cnt ${w === "ok" ? "" : w}">${ok}/${all.length} ${X("khỏe", "healthy")}</span></div><div class="svc-cards">`;
      list.forEach((s) => {
        const lat = s.latency_ms != null ? (s.latency_ms >= 1000 ? (s.latency_ms / 1000).toFixed(1) + " s" : Math.round(s.latency_ms) + " ms") : "—";
        html += `<div class="svc-card ${s.status}" data-id="${esc(s.id)}" data-tier="${t.key}">
          <div class="svc-row"><span class="svc-av">${esc(initials(s.name))}</span>
            <span class="svc-body"><span class="svc-name">${esc(s.name)}</span><span class="svc-sub">${esc(CC.T(s.detail || s.container || ""))}</span></span></div>
          <div class="svc-foot"><span class="svc-state"><i></i>${STATE_VI()[s.status] || s.status}</span>${s.critical ? `<span class="svc-crit">★ ${X("QUAN TRỌNG", "CRITICAL")}</span>` : ""}<span class="svc-lat">${lat}</span></div></div>`;
      });
      html += "</div></div>";
    });
    grid.innerHTML = html || `<div class="event-empty" style="padding:18px;color:var(--ink-3)">${X("Không có dịch vụ nào cần chú ý ✓", "No service needs attention ✓")}</div>`;
    grid.querySelectorAll(".svc-card").forEach((c) => c.addEventListener("click", () => {
      const s = d.services.find((x) => x.id === c.dataset.id); if (s) openDetail(s);
    }));
  }

  // ---------- gắn vào app.js ----------
  const _topbar = renderTopbar;
  renderTopbar = function (d) { _topbar(d); try { heroUpdate(d); tiersUpdate(d); } catch (e) { console.error("hero", e); } };
  renderServicesGrid = function (d) { try { groupedServices(d); } catch (e) { console.error("services", e); } };
  const chk = $("only-attn");
  if (chk) chk.addEventListener("change", () => { if (typeof lastData !== "undefined" && lastData) groupedServices(lastData); });
  if (typeof lastData !== "undefined" && lastData) { renderTopbar(lastData); renderServicesGrid(lastData); }

  Object.assign(FLOW_LABEL_OVERRIDES, { acme_portal: "Portal", airflow_web: "Airflow Web", airflow_scheduler: "Airflow Sched.", airflow_postgres: "Airflow DB" });
  window.CC_TIERS = TIERS; // dùng lại ở tab Visual
  document.addEventListener("cc:lang", () => { if (typeof lastData !== "undefined" && lastData) { renderTopbar(lastData); renderServicesGrid(lastData); } });
})();
