/* Tab "Backup Google Drive": dữ liệu từ GET api/system/backups (backend đọc status/backup-status.json do cron host ghi —
   nguồn sự thật là chính Google Drive qua rclone). Không có số liệu giả: thiếu dữ liệu thì hiện "chưa có" / "--". */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const TZ = "Asia/Ho_Chi_Minh";
  const X = (vi, en) => CC.x(vi, en), T = (s) => CC.T(s), loc = () => CC.locale();
  const STATE_VI = () => ({ ok: X("ĐÚNG LỊCH", "ON SCHEDULE"), late: X("CHẬM", "LATE"), warn: X("CẦN XEM", "CHECK"), stale: X("QUÁ HẠN", "OVERDUE"), failed: X("LỖI", "FAILED"), error: X("LỖI DRIVE", "DRIVE ERROR"), missing: X("CHƯA CÓ", "MISSING"), unknown: X("CHƯA RÕ", "UNKNOWN") });
  const COLOR = { ok: "var(--green)", late: "var(--yellow)", warn: "var(--yellow)", stale: "var(--red)", failed: "var(--red)", error: "var(--red)", missing: "var(--red)", unknown: "var(--grey)" };

  let data = null, timer = null, active = false;

  // ---------- định dạng ----------
  function ago(s) {
    if (s == null) return "--";
    if (s < 60) return X("vừa xong", "just now");
    const m = Math.floor(s / 60);
    if (m < 60) return X(m + " phút trước", m + " min ago");
    const h = Math.floor(m / 60);
    if (h < 24) return X(h + " giờ " + (m % 60 ? (m % 60) + " phút " : "") + "trước", h + " h " + (m % 60 ? (m % 60) + " min " : "") + "ago");
    const d = Math.floor(h / 24);
    return X(d + " ngày " + (h % 24) + " giờ trước", d + " d " + (h % 24) + " h ago");
  }
  function dur(s) {
    if (s == null) return "--";
    if (s < 90) return X("< 2 phút", "< 2 min");
    const m = Math.round(s / 60);
    if (m < 90) return m + X(" phút", " min");
    const h = s / 3600;
    return h < 48 ? h.toFixed(h < 10 ? 1 : 0) + X(" giờ", " h") : (h / 24).toFixed(1) + X(" ngày", " days");
  }
  function bytes(n) {
    if (n == null) return "--";
    const u = ["B", "KB", "MB", "GB", "TB"]; let i = 0, v = n;
    while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
    return (v >= 100 || i === 0 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)) + " " + u[i];
  }
  const fmtTime = (t) => new Date(t * 1000).toLocaleString(loc(), { timeZone: TZ, hour12: false, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const fmtHour = (t) => new Date(t * 1000).toLocaleTimeString(loc(), { timeZone: TZ, hour12: false, hour: "2-digit", minute: "2-digit" });

  // ---------- thành phần ----------
  function ring(pct, state) {
    const r = 62, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
    return `<div class="bk-ring" style="color:${COLOR[state] || COLOR.unknown}">
      <svg viewBox="0 0 148 148" aria-hidden="true"><circle class="trk" cx="74" cy="74" r="${r}" fill="none" stroke-width="10"/>
      <circle class="val" cx="74" cy="74" r="${r}" fill="none" stroke="currentColor" stroke-width="10" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg>
      <div class="bk-ring-label"><b style="color:#fff">${pct}%</b><span>${X("ĐƯỢC BẢO VỆ", "PROTECTED")}</span></div></div>`;
  }

  function spark(days) {
    const pts = (days || []).map((d, i) => ({ i, v: d.size })).filter((p) => p.v != null);
    if (pts.length < 3) return "";
    const vals = pts.map((p) => p.v), lo = Math.min(...vals), hi = Math.max(...vals), W = 92, Hh = 26, pad = 3;
    const rng = hi - lo || 1;
    const xy = pts.map((p) => [pad + (p.i / 13) * (W - 2 * pad), Hh - pad - ((p.v - lo) / rng) * (Hh - 2 * pad)]);
    const line = xy.map((q) => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" ");
    const area = `${xy[0][0].toFixed(1)},${Hh} ${line} ${xy[xy.length - 1][0].toFixed(1)},${Hh}`;
    const last = xy[xy.length - 1];
    const first = vals[0], lastV = vals[vals.length - 1];
    const trend = first > 0 ? Math.round(((lastV - first) / first) * 100) : null;
    return `<svg class="bk-spark" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${X("Dung lượng bản cuối mỗi ngày trong 14 ngày", "Size of the last copy of each day over 14 days")}${trend != null ? ", " + (trend >= 0 ? "+" : "") + trend + "%" : ""}">
      <defs><linearGradient id="bkgrad" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#22d3ee" stop-opacity=".35"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></linearGradient></defs>
      <polygon class="area" points="${area}"/><polyline points="${line}"/><circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="2.2"/></svg>`;
  }

  function strip(s, now) {
    // hourly / 5-phút: 24 ô theo giờ (ô cuối = giờ hiện tại); daily/config: 14 ô theo ngày
    if (s.cadence <= 60 && s.hours24) {
      const nowH = new Date(now * 1000);
      const cells = s.hours24.map((n, i) => {
        const t = now - (23 - i) * 3600;
        const cls = n > 0 ? "bk-cell on" + (n > 1 ? " n2" : "") : "bk-cell";
        return `<i class="${cls}" title="${fmtHour(t).slice(0, 2)}:00 — ${n} ${X("bản", "copies")}"></i>`;
      }).join("");
      return `<div style="flex:1;min-width:0"><div class="bk-strip h24">${cells}</div><div class="bk-axis"><span>${X("24 giờ trước", "24 h ago")}</span><span>${X("bây giờ", "now")}</span></div></div>`;
    }
    if (s.days14) {
      const oldest = s.oldest_at ? new Date(s.oldest_at * 1000).toLocaleDateString("sv-SE", { timeZone: TZ }) : null;
      const cells = s.days14.map((d) => oldest && d.d < oldest
        ? `<i class="bk-cell future" title="${esc(d.d)} — ${X("ngoài thời gian giữ", "outside the retention window")} (${esc(T(s.keep))})"></i>`
        : `<i class="bk-cell${d.n > 0 ? " on" : ""}" title="${esc(d.d)} — ${d.n} ${X("bản", "copies")}${d.size != null ? " · " + bytes(d.size) : ""}"></i>`).join("");
      return `<div style="flex:1;min-width:0"><div class="bk-strip d14">${cells}</div><div class="bk-axis"><span>${X("14 ngày trước", "14 days ago")}</span><span>${X("hôm nay", "today")}</span></div></div>`;
    }
    return "";
  }

  function streamHtml(s, now) {
    const cadTxt = s.cadence <= 5 ? X("mỗi 5 phút", "every 5 min") : s.cadence === 60 ? X("mỗi giờ", "hourly") : X("hằng ngày", "daily");
    let age, body = "", meta = "";
    if (s.step) {
      const r = s.run;
      age = r ? ago(s.age_s) : X("chưa có kết quả", "no result yet");
      body = r ? `<div class="bk-stream-row"><div class="bk-stream-note ${r.ok ? "info" : "bad"}" style="margin:0;flex:1">${esc(T(r.msg))}</div></div>` : "";
      meta = `<span>${X("lịch", "schedule")} <b>${cadTxt}</b></span><span>${X("giữ", "keep")} <b>${esc(T(s.keep))}</b></span><span>${X("đích", "target")} <b>${esc(s.remote)}</b></span>`;
    } else {
      const l = s.last;
      age = l ? ago(s.age_s) : X("chưa có bản nào", "no copy yet");
      body = l ? `<div class="bk-stream-row">${strip(s, data.now)}${spark(s.days14)}</div>` : "";
      meta = l
        ? `<span>${X("bản mới nhất", "latest copy")} <b>${bytes(l.size)}</b> · ${fmtTime(l.at)}</span><span><b>${s.count}</b> ${X("bản", "copies")} · ${bytes(s.bytes)}</span><span>${X("lịch", "schedule")} <b>${cadTxt}</b></span><span>${X("giữ", "keep")} <b>${esc(T(s.keep))}</b></span>` +
          (s.coverage24 != null ? `<span>${X("phủ 24h", "24 h coverage")} <b>${s.coverage24}/24</b> ${X("giờ", "hours")}</span>` : "")
        : `<span>${X("đích", "target")} <b>${esc(s.remote)}</b></span>`;
    }
    let note = "";
    if (s.note) {
      const kind = ["stale", "failed", "error", "missing"].includes(s.state) ? "bad" : s.state === "ok" ? "info" : "";
      note = `<div class="bk-stream-note ${kind}">${esc(T(s.note))}</div>`;
    }
    return `<div class="bk-stream"><div class="bk-stream-top"><div class="bk-stream-name"><span class="d ${s.state}"></span><em title="${esc(T(s.label))}">${esc(T(s.label))}</em>${s.enc ? `<span class="bk-enc" title="${esc(X("Mã hoá trước khi rời máy chủ", "Encrypted before leaving the server"))}">&#128274; ${esc(X("mã hoá", "encrypted"))}</span>` : ""}</div>
      <span class="bk-stream-age ${s.state}">${esc(age)}</span></div>${body}<div class="bk-stream-meta">${meta}</div>${note}</div>`;
  }

  function cardHtml(p, byId) {
    const ss = p.streams.map((id) => byId[id]).filter(Boolean);
    const rpo = p.rpo_s != null ? `<div class="bk-rpo" title="${X("Dữ liệu tối đa có thể mất nếu sự cố xảy ra ngay lúc này (bản backup DB cũ nhất trong các luồng của trang)", "The most data that could be lost if an incident happened right now (the oldest DB backup among this page's streams)")}"><div class="l">${X("RPO HIỆN TẠI", "CURRENT RPO")}</div><div class="v" style="color:${COLOR[p.state]}">${dur(p.rpo_s)}</div></div>` : "";
    const foot = "";
    return `<article class="bk-card ${p.state}${p.id === "infra" ? " wide" : ""}"><div class="bk-card-head"><div class="bk-mono">${esc(p.short)}</div>
      <div class="bk-card-title"><b>${esc(T(p.name))}</b><span>${esc(T(p.hint))}</span></div>${rpo}<span class="pill ${p.state}">${STATE_VI()[p.state] || p.state}</span></div>
      <div class="bk-streams">${ss.map((s) => streamHtml(s, data.now)).join("")}</div>${foot}</article>`;
  }

  const noteLine = (n) => "ℹ " + esc(T(n.page)) + " · " + esc(T(n.stream)) + ": " + esc(T(n.text));
  function issuesHtml(d) {
    const bad = d.issues.filter((i) => i.state !== "ok" && i.state !== "unknown");
    const notes = d.issues.filter((i) => i.state === "ok" || i.state === "unknown");
    if (!bad.length) {
      return `<div class="bk-issues good"><b>✔ ${X("Mọi luồng backup đúng lịch.", "Every backup stream is on schedule.")}</b> ${X(`${d.total_streams} luồng, ${d.total_files.toLocaleString(loc())} bản đang giữ trên Google Drive; bản mới nhất ${ago(d.newest_at ? d.now - d.newest_at : null)}.`, `${d.total_streams} streams, ${d.total_files.toLocaleString(loc())} copies kept on Google Drive; the newest is ${ago(d.newest_at ? d.now - d.newest_at : null)}.`)}` +
        (notes.length ? `<div class="bk-notes">${notes.map(noteLine).join("<br>")}</div>` : "") + `</div>`;
    }
    return `<div class="bk-issues bad"><h3>${X("CẦN XỬ LÝ", "NEEDS ACTION")} · ${bad.length}</h3>${bad.map((i) => `<div class="bk-issue"><span class="pill ${i.state}">${STATE_VI()[i.state] || i.state}</span><span class="who">${esc(T(i.page))} · ${esc(T(i.stream))}</span><span class="why">${esc(T(i.text))}${i.age_s != null ? " (" + ago(i.age_s) + ")" : ""}</span></div>`).join("")}` +
      (notes.length ? `<div class="bk-notes">${notes.map(noteLine).join("<br>")}</div>` : "") + `</div>`;
  }

  function runsHtml(d) {
    const dbs = d.runs && d.runs.dbs, cfg = d.runs && d.runs.config;
    const strip36 = (hist, n) => {
      const h = (hist || []).slice(-n);
      const pad = Array.from({ length: n - h.length }, () => '<i class="none"></i>').join("");
      return pad + h.map((r) => `<i class="${r.ok ? "" : "bad"}" title="${fmtTime(r.at)} — ${r.ok ? X("thành công", "success") : X("lỗi: ", "error: ") + esc((r.failed || []).join(", "))}"></i>`).join("");
    };
    const fails = (r) => (r && r.last && !r.last.ok) ? Object.entries(r.last.steps).filter(([, v]) => !v.ok).map(([k, v]) => `<li><span>${esc(k)}</span><span style="color:var(--red)">${esc(T(v.msg))}</span></li>`).join("") : "";
    const line = (name, r) => r && r.last ? `<li><span>${name}</span><span>${X("lần chạy gần nhất", "last run")} <b style="color:${r.last.ok ? "var(--green)" : "var(--red)"}">${r.last.ok ? X("thành công", "succeeded") : X("có lỗi", "had errors")}</b> · ${fmtTime(r.last.at)} · ${Object.keys(r.last.steps).length} ${X("bước", "steps")} · ${Math.max(1, r.last.at - r.last.started)}s</span></li>`
      : `<li><span>${name}</span><span style="color:var(--text-dim)">${X("đang chờ lần chạy đầu tiên kể từ khi bật theo dõi", "waiting for the first run since monitoring was switched on")}</span></li>`;
    return `<div class="bk-box"><h3>${X("Lịch sử các lần chạy backup", "Backup run history")}</h3><p>${X("Mỗi ô là một lần chạy của job backup (cron :05 hằng giờ cho DB, 00:00 giờ VN cho cấu hình). Đỏ = có bước lỗi.", "Each cell is one run of the backup job (cron at :05 every hour for the DB, 00:00 Vietnam time for configuration). Red = a step failed.")}</p>
      <div style="font:10px var(--font-mono);color:var(--text-dim)">${X("DATABASE · MỖI GIỜ · 36 LẦN GẦN NHẤT", "DATABASE · HOURLY · LAST 36 RUNS")}</div><div class="bk-runstrip">${strip36(dbs && dbs.history, 36)}</div>
      <div style="font:10px var(--font-mono);color:var(--text-dim);margin-top:10px">${X("CẤU HÌNH · HẰNG NGÀY", "CONFIGURATION · DAILY")}</div><div class="bk-runstrip" style="grid-template-columns:repeat(14,1fr)">${strip36(cfg && cfg.history, 14)}</div>
      <ul class="bk-runlist">${line(X("Job DB", "DB job"), dbs)}${line(X("Job cấu hình", "Configuration job"), cfg)}${fails(dbs)}${fails(cfg)}</ul></div>`;
  }

  function capacityHtml(d) {
    const by = {};
    d.streams.forEach((s) => { if (s.bytes) { by[s.remote] = by[s.remote] || { bytes: 0, files: 0 }; by[s.remote].bytes += s.bytes; by[s.remote].files += s.count; } });
    const rows = Object.entries(by).sort((a, b) => b[1].bytes - a[1].bytes);
    const total = rows.reduce((a, r) => a + r[1].bytes, 0) || 1, max = rows.length ? rows[0][1].bytes : 1;
    const top3 = rows.slice(0, 3).reduce((a, r) => a + r[1].bytes, 0);
    const dr = d.drive || {};
    return `<div class="bk-box"><h3>${X("Dung lượng backup trên Google Drive", "Backup size on Google Drive")}</h3>
      <p>${X("Backup của hệ thống này:", "Backups of this system:")} <b style="color:#fff">${bytes(total)}</b> ${X("trong", "in")} ${rows.length} ${X("thư mục", "folders")}` + (dr.ok && dr.total ? X(` · toàn tài khoản Drive đã dùng ${bytes(dr.used)} / ${bytes(dr.total)} (còn ${bytes(dr.free)})`, ` · the whole Drive account has used ${bytes(dr.used)} / ${bytes(dr.total)} (${bytes(dr.free)} free)`) : "") +
      `. ${rows.length > 3 ? X("3 thư mục lớn nhất chiếm ", "The 3 largest folders take ") + Math.round((top3 / total) * 100) + "%." : ""}</p>
      ${rows.map(([n, v]) => `<div class="bk-bar" title="${v.files} ${X("bản", "copies")}"><span class="n">${esc(n)}</span><span class="t"><i style="width:${Math.max(1.5, (v.bytes / max) * 100).toFixed(1)}%"></i></span><span class="s">${bytes(v.bytes)}</span></div>`).join("")}</div>`;
  }

  function render() {
    const root = $("bk-root");
    if (!data) return;
    if (!data.available) { root.innerHTML = `<div class="bk-empty">${esc(T(data.reason || "Chưa có dữ liệu backup"))}</div>`; return; }
    const d = data, byId = Object.fromEntries(d.streams.map((s) => [s.id, s]));
    const worstRpo = d.pages.map((p) => p.rpo_s).filter((x) => x != null);
    const dr = d.drive || {};
    const usedPct = dr.ok && dr.total ? Math.round((dr.used / dr.total) * 100) : null;
    const headline = d.overall === "ok" ? X("Toàn bộ dữ liệu đang được sao lưu đúng lịch", "All data is being backed up on schedule") : d.overall === "unknown" ? X("Đang chờ dữ liệu một số luồng", "Waiting for data from some streams") : d.overall === "late" ? X("Một số luồng backup đang chậm", "Some backup streams are late") : X("Có luồng backup quá hạn hoặc lỗi — cần xử lý", "A backup stream is overdue or failing — action needed");
    root.innerHTML = `
      <section class="bk-hero ${d.overall}">${ring(d.protected_pct, d.overall)}
        <div><div class="bk-hero-title">${X("GOOGLE DRIVE · TRẠNG THÁI BACKUP THỰC TẾ", "GOOGLE DRIVE · ACTUAL BACKUP STATUS")}</div><h2 class="bk-hero-headline">${headline}</h2>
        <div class="bk-kpis">
          <div class="bk-kpi"><span class="l">${X("Luồng đúng lịch", "Streams on schedule")}</span><span class="v" style="color:${COLOR[d.overall]}">${d.counts.ok}/${d.total_streams}</span><span class="s">${d.counts.unknown ? d.counts.unknown + X(" chưa rõ", " unknown") : X("tất cả đã xác minh", "all verified")}</span></div>
          <div class="bk-kpi"><span class="l">${X("Bản trên Drive", "Copies on Drive")}</span><span class="v">${d.total_files.toLocaleString(loc())}</span><span class="s">${bytes(d.total_bytes)}</span></div>
          <div class="bk-kpi"><span class="l">${X("Backup mới nhất", "Latest backup")}</span><span class="v">${d.newest_at ? ago(d.now - d.newest_at) : "--"}</span><span class="s">${d.newest_at ? fmtTime(d.newest_at) + X(" (giờ VN)", " (Vietnam time)") : ""}</span></div>
          <div class="bk-kpi" title="${X("RPO = lượng dữ liệu tối đa có thể mất nếu máy chủ hỏng ngay bây giờ", "RPO = the most data that could be lost if the server failed right now")}"><span class="l">${X("RPO tệ nhất (DB)", "Worst RPO (DB)")}</span><span class="v">${worstRpo.length ? dur(Math.max(...worstRpo)) : "--"}</span><span class="s">${X("dữ liệu tối đa có thể mất", "maximum possible data loss")}</span></div>
          <div class="bk-kpi"><span class="l">${X("Kết nối Drive", "Drive connection")}</span><span class="v" style="color:${dr.ok ? "var(--green)" : "var(--red)"}">${dr.ok ? X("Đã kết nối", "Connected") : X("MẤT KẾT NỐI", "DISCONNECTED")}</span><span class="s">${dr.ok && dr.free ? X("còn trống ", "free: ") + bytes(dr.free) : esc(T(dr.error || ""))}</span>${usedPct != null ? `<div class="bk-quota" title="${usedPct}% ${X("dung lượng tài khoản đã dùng", "of the account storage used")}"><i style="width:${usedPct}%"></i></div>` : ""}</div>
          <div class="bk-kpi" title="${X("Thời điểm cron máy chủ đọc Drive lần gần nhất", "When the server cron last read Drive")}"><span class="l">${X("Làm mới lúc", "Refreshed at")}</span><span class="v" style="color:${d.exporter_stale ? "var(--red)" : "inherit"}">${d.generated_at ? fmtHour(d.generated_at) : "--"}</span><span class="s">${ago(d.exporter_age_s)}</span></div>
        </div></div></section>
      ${issuesHtml(d)}
      <div class="bk-section"><h2>${X("Theo từng trang", "By page")}</h2><small>${X("mỗi ô = một giờ (hoặc một ngày) · xanh có bản backup, đỏ thiếu, xám ngoài thời gian giữ · đường kẻ = dung lượng bản cuối mỗi ngày · mã nguồn + tệp của mọi trang nằm trong zip toàn server hằng ngày", "each cell = one hour (or one day) · green = a backup exists, red = missing, grey = outside the retention window · line = size of the last copy of each day · the source code + files of every page are in the daily full-server zip")}</small></div>
      <div class="bk-grid">${d.pages.map((p) => cardHtml(p, byId)).join("")}</div>
      <div class="bk-section"><h2>${X("Vận hành", "Operations")}</h2><small>${X("lịch sử chạy job · dung lượng theo thư mục", "job run history · size per folder")}</small></div>
      <div class="bk-two">${runsHtml(d)}${capacityHtml(d)}</div>
      <div class="bk-foot">${X("Nguồn: rclone lsjson trực tiếp trên Google Drive (không dựa vào log) · làm mới mỗi 5 phút · tab tự cập nhật mỗi 30 giây.", "Source: rclone lsjson read directly from Google Drive (not from logs) · refreshed every 5 minutes · the tab updates itself every 30 seconds.")}<br>
      ${X("Ngưỡng cảnh báo theo chu kỳ từng luồng: “chậm” khi bỏ lỡ ~1 lần chạy, “quá hạn” khi bỏ lỡ ≥ 3 lần (DB mỗi giờ: 100 / 190 phút · hằng ngày: 26 / 50 giờ). Bản mới nhất nhỏ hơn 50% trung vị các bản trước được gắn cờ “cần xem”.", "Warning thresholds follow each stream's cycle: “late” after ~1 missed run, “overdue” after ≥ 3 missed runs (hourly DB: 100 / 190 min · daily: 26 / 50 h). A newest copy smaller than 50% of the median of earlier copies is flagged “check”.")}</div>`;
  }

  // ---------- badge trên tab ----------
  function badge() {
    const b = $("tab-backup-badge");
    if (!b || !data) return;
    const st = !data.available ? "unknown" : (data.overall || "unknown");
    b.className = "tab-badge " + st;
    b.title = !data.available ? X("Chưa có dữ liệu backup", "No backup data yet") : (STATE_VI()[st] || st) + " · " + data.protected_pct + X("% luồng đúng lịch", "% of streams on schedule");
  }

  async function load() {
    try {
      const r = await fetch("api/system/backups", { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      data = await r.json();
    } catch (e) {
      data = { available: false, reason: "Không gọi được api/system/backups: " + e.message };
    }
    badge();
    if (active) render();
  }

  // ---------- chuyển tab (3 màn: monitor / visual / backup) ----------
  const VIEWS = ["monitor", "visual", "backup"];
  function show(view) {
    if (!VIEWS.includes(view)) view = "monitor";
    active = view === "backup";
    VIEWS.forEach((v) => { const el = $("view-" + v); if (el) el.classList.toggle("hidden", v !== view); });
    document.querySelectorAll("#tabs .tab").forEach((t) => {
      const on = t.dataset.view === view;
      t.classList.toggle("active", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
    });
    try { history.replaceState(null, "", view === "monitor" ? location.pathname + location.search : "#" + view); } catch (e) { /* bỏ qua */ }
    if (active) { render(); load(); }
    document.dispatchEvent(new CustomEvent("cc:view", { detail: view }));
  }
  document.querySelectorAll("#tabs .tab").forEach((t) => t.addEventListener("click", () => show(t.dataset.view)));
  window.addEventListener("hashchange", () => show(location.hash.replace("#", "") || "monitor"));
  window.ccShowView = show;
  document.addEventListener("cc:lang", () => { badge(); if (active) render(); });

  load();
  timer = setInterval(() => { if (!document.hidden) load(); }, 30000);
  if (location.hash === "#backup" || location.hash === "#visual") show(location.hash.slice(1));
})();
