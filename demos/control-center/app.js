const NS = "http://www.w3.org/2000/svg";
const NODE_W = 132, NODE_H = 46;

// Presentation-only layout (backend owns health/deps data; this is just where
// to draw each known id on the canvas).
const LAYOUT = {
  user:               { x: 40,  y: 14,  virtual: true, label: "USER" },
  nginx:              { x: 40,  y: 96 },
  chatbot_ui:         { x: 40,  y: 178 },
  api:                { x: 40,  y: 260 },
  chromadb:           { x: 40,  y: 342 },
  redis:              { x: 182, y: 342 },
  acme_knowledge:  { x: 330, y: 96 },
  acme_portal:     { x: 330, y: 166 },
  cid_system:         { x: 330, y: 236 },
  acme_mes:        { x: 330, y: 306 },
  acme_design:     { x: 330, y: 376 },
  acme_hr:         { x: 330, y: 446 },
  chatai:             { x: 330, y: 516 },
  acme_qc:         { x: 330, y: 586 },
  acme_hse:        { x: 330, y: 656 },
  grafana:            { x: 590, y: 96 },
  loki:               { x: 590, y: 160 },
  promtail:           { x: 590, y: 224 },
  airflow_web:        { x: 850, y: 96 },
  airflow_scheduler:  { x: 850, y: 160 },
  airflow_postgres:   { x: 850, y: 224 },
  zalo_bot:           { x: 590, y: 336 },
};

const GROUP_LABELS = [
  { group: "acme", x: 330, y: 70, text: "ACME MARINE SITES" },
  { group: "observability", x: 590, y: 70, text: "OBSERVABILITY" },
  { group: "orchestration", x: 850, y: 70, text: "ORCHESTRATION" },
  { group: "zalo", x: 590, y: 310, text: "ZALO BOT · 24H" },
];

// Real but different relationship from the request-serving `deps` edges
// above: log/data flow, not "requires to function". Nginx's access log
// covers every Acme Marine site (they're all its server blocks), so that one
// edge represents all of them rather than drawing 4 redundant lines.
// Deliberately excluded from health-cascade/reachability logic and drawn
// without a particle - it's not part of a user request's path.
const OBS_EDGES = [
  ["nginx", "promtail", "access logs"],
  ["loki", "grafana", "queried by"],
  // Verified in zalo-bot source: knowledge/data.js and lookup/chatbot.js call
  // localhost:8000 (api_backend). Caption only - the bot's own health does
  // not depend on it, so no request-path edge is drawn.
  ["api", "zalo_bot", "uses data from"],
];

// Mirrors TRACE_RELEVANT_SERVICES / PROVEN_TRACE_SERVICE_IDS in app.py -
// only used to decorate nodes with LIVE TRACE / NOT TRACED badges. Real
// coverage numbers still come from the backend, never computed by guessing
// here.
const PROVEN_TRACE_IDS = new Set(["api"]);
const TRACE_RELEVANT_IDS = new Set(["nginx", "chatbot_ui", "api", "redis", "chromadb"]);

// Real 24h visit counts (from /api/system/site-visits, backed by the same
// nginx-access-log-via-Loki query as the Grafana "Acme Marine Sites Traffic"
// dashboard) shown directly on the flow diagram's site nodes.
const SITE_VISIT_IDS = new Set(["acme_knowledge", "acme_portal", "cid_system", "acme_mes", "acme_design", "acme_hr"]);
let lastVisitsData = null;

// svc.name stays "Shop-floor MES Frontend" everywhere else (services grid,
// detail panel) to distinguish it from "Shop-floor MES Backend" - but the
// backend has no node in this diagram, so the suffix only overflows the
// narrow node box here without disambiguating anything.
// "Acme Marine Knowledge" (17 chars) ran under the status dot the same way;
// the ACME MARINE SITES column header already says which brand this is.
const FLOW_LABEL_OVERRIDES = { acme_mes: "Shop-floor MES", acme_knowledge: "Knowledge", chatai: "Mobile Portal", acme_qc: "QC Hub", acme_hse: "HSE Hub" };

// Dịch vụ không phải container mà chạy bằng systemd trên máy chủ (tên unit lấy từ `systemctl`, rà soát 2026-11-13) - hiện ở khung chi tiết
// thay cho dấu "—" ở dòng CONTAINER.
const HOST_UNITS = {
  zalo_bot: "systemd user: zalo-bot.service",
  chatai: "systemd user: chatai-core-public/admin + chatai-adapter",
  cid_backend: "systemd: cid-backend.service",
  acme_mes: "systemd: acme-mes-frontend.service",
  acme_mes_backend: "systemd: acme-mes-backend.service",
};

// Real 24h Zalo bot usage from /api/system/zalo-usage (same Loki queries as
// the Grafana "Zalo bot - Usage" dashboard; commands only, no question text).
let lastZaloData = null;

function zaloNodeLine(k) {
  const u = lastZaloData && lastZaloData.usage;
  const f = (n) => (n == null ? "—" : n);
  const v = u || {};
  return k === "a"
    ? CC.x(`${f(v.commands)} lệnh · ${f(v.users)} người`, `${f(v.commands)} commands · ${f(v.users)} users`)
    : CC.x(`${f(v.errors)} lỗi · ${f(v.denied)} bị chặn`, `${f(v.errors)} errors · ${f(v.denied)} blocked`);
}

function fmtVisits(n) {
  if (n == null) return CC.x("— lượt/24h", "— visits/24h");
  return CC.x(`${n} lượt/24h`, `${n} visits/24h`);
}

const STATUS_TERMS = {
  2: "OK", 3: "REDIRECT", 4: "CLIENT ERROR", 5: "SERVER ERROR",
};
const STATUS_LABELS = {
  400: "BAD REQUEST", 401: "AUTH REQUIRED", 403: "FORBIDDEN", 404: "NOT FOUND",
  422: "VALIDATION ERROR", 429: "RATE LIMITED",
};

function severityOf(status) {
  if (status >= 500) return "critical";
  if (status >= 400) return "warning";
  if (status >= 300) return "info";
  return "healthy";
}

function statusLabel(status) {
  if (STATUS_LABELS[status]) return STATUS_LABELS[status];
  const bucket = Math.floor(status / 100);
  return STATUS_TERMS[bucket] || String(status);
}

let lastData = null;
let lastTraceData = null;
let svgGroupsDrawn = false;
let lastFlowFingerprint = null;
let nextUpdateCountdown = 5;

function statusClass(s) { return s || "unknown"; }

function fmtLatency(ms) {
  if (ms === null || ms === undefined) return "N/A";
  return `${ms} ms`;
}

function fmtAgo(s) {
  if (s === null || s === undefined) return "never";
  if (s < 60) return `${s}s ago`;
  return `${Math.floor(s / 60)}m ago`;
}

async function fetchHealth() {
  try {
    const res = await fetch("api/system/health");
    const data = await res.json();
    lastData = data;
    renderTopbar(data);
    renderFlow(data);
    updateZaloSub(data);
    renderServicesGrid(data);
    renderDepTree(data);
    renderObservability();
  } catch (e) {
    console.error("health fetch failed", e);
  }
}

async function fetchVisits() {
  try {
    const res = await fetch("api/system/site-visits");
    const data = await res.json();
    lastVisitsData = data.visits;
    // Direct text update instead of a full renderFlow() call - the flow
    // diagram's fingerprint only tracks health/latency so a full re-render
    // wouldn't pick this up anyway, and going through it would also restart
    // the particle animations for no reason.
    for (const id of SITE_VISIT_IDS) {
      const el = document.getElementById(`node-visits-${id}`);
      if (el) el.textContent = fmtVisits(lastVisitsData[id]);
    }
  } catch (e) {
    console.error("site-visits fetch failed", e);
  }
}

async function fetchZaloUsage() {
  try {
    const res = await fetch("api/system/zalo-usage");
    lastZaloData = await res.json();
    ["a", "b"].forEach((k) => {
      const el = document.getElementById(`node-zalo-${k}`);
      if (el) el.textContent = zaloNodeLine(k);
    });
  } catch (e) {
    console.error("zalo-usage fetch failed", e);
  }
}

// The flow fingerprint ignores `detail`, so the bot's uptime text is
// refreshed directly instead of rebuilding the SVG (which would restart
// every particle animation each minute).
function updateZaloSub(data) {
  const svc = byId(data, "zalo_bot");
  const el = document.getElementById("node-sub-zalo_bot");
  if (svc && el) el.textContent = (svc.detail || "").slice(0, 20);
}

let activeFilter = "all";

async function fetchTraces() {
  try {
    const res = await fetch(`api/traces/recent?status=${activeFilter}&limit=30`);
    const data = await res.json();
    lastTraceData = data;
    renderRequests(data);
    renderObservability();
    nextUpdateCountdown = 5;
  } catch (e) {
    console.error("traces fetch failed", e);
    document.getElementById("live-sub").textContent = "poll failed";
  }
}

async function searchTrace(traceId) {
  const list = document.getElementById("requests-list");
  try {
    const res = await fetch(`api/traces/${encodeURIComponent(traceId)}`);
    const data = await res.json();
    if (!data.found) {
      list.innerHTML = `<li class="event-empty">TRACE NOT FOUND${data.reason ? " — " + escapeHtml(data.reason) : ""}</li>`;
      return;
    }
    openTraceDetail(data.trace);
  } catch (e) {
    list.innerHTML = `<li class="event-empty">Search error: ${escapeHtml(String(e))}</li>`;
  }
}

let lastEventsData = null;
async function fetchEvents() {
  try {
    const res = await fetch("api/system/events");
    const data = await res.json();
    lastEventsData = data;
    renderEvents(data);
  } catch (e) {
    console.error("events fetch failed", e);
  }
}

function renderObservability() {
  if (!lastData) return;
  const counts = { healthy: 0, degraded: 0, down: 0, unknown: 0 };
  lastData.services.forEach((s) => { counts[s.status] = (counts[s.status] || 0) + 1; });
  // SERVICES now includes every real Docker container on the host (merged
  // in 2026-09-12 - previously a separate "Docker Containers" panel
  // duplicated this list), plus the handful of non-container Acme Marine sites
  // (static pages served through nginx, no container of their own).
  document.getElementById("obs-services").textContent = lastData.services.length;
  document.getElementById("obs-healthy").textContent = counts.healthy;
  document.getElementById("obs-degraded").textContent = counts.degraded;
  document.getElementById("obs-down").textContent = counts.down;

  if (lastTraceData && lastTraceData.capability_coverage) {
    const cov = lastTraceData.capability_coverage;
    document.getElementById("obs-traced").textContent = cov.proven;
    document.getElementById("obs-not-traced").textContent = cov.total - cov.proven;
    document.getElementById("obs-live-count").textContent = lastTraceData.live_request_count ?? "N/A";
  } else {
    document.getElementById("obs-traced").textContent = "N/A";
    document.getElementById("obs-not-traced").textContent = "N/A";
    document.getElementById("obs-live-count").textContent = "N/A";
  }
}

function renderTopbar(data) {
  const h = data.host;
  document.getElementById("m-cpu").textContent = `${Math.round(h.cpu_percent)}%`;
  document.getElementById("m-ram").textContent = `${h.ram_used_gb} / ${h.ram_total_gb} GB`;
  document.getElementById("m-disk").textContent = `${h.disk_used_gb} / ${h.disk_total_gb} GB`;
  document.getElementById("m-uptime").textContent = `${h.uptime_days}d ${h.uptime_hours}h`;
  const scoreLabel = `${data.score.percent}% ${data.score.label}`;
  const overallClass = statusClass(data.overall_status);
  document.getElementById("m-health").innerHTML =
    `<span class="status-dot ${overallClass}"></span> ${scoreLabel}`;
}

function byId(data, id) {
  return data.services.find((s) => s.id === id);
}

function svgEl(tag, attrs) {
  const el = document.createElementNS(NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  return el;
}

function drawNode(svg, id, svc) {
  const pos = LAYOUT[id];
  if (!pos) return;
  const isSite = SITE_VISIT_IDS.has(id);
  const isZalo = id === "zalo_bot";
  const h = isSite ? NODE_H + 13 : isZalo ? NODE_H + 26 : NODE_H; // extra rows for visits / Zalo usage lines
  const status = svc ? svc.status : "healthy"; // virtual "user" node has no backend entry
  const g = svgEl("g", { class: `node-box ${statusClass(status)}`, "data-id": id });
  g.appendChild(svgEl("rect", { x: pos.x, y: pos.y, width: NODE_W, height: h, rx: 6 }));
  const label = svgEl("text", { class: "label", x: pos.x + 10, y: pos.y + 20 });
  label.textContent = pos.virtual ? pos.label : (FLOW_LABEL_OVERRIDES[id] || svc.name);
  g.appendChild(label);
  if (!pos.virtual) {
    const sub = svgEl("text", { class: "sub", x: pos.x + 10, y: pos.y + 33, id: `node-sub-${id}` });
    sub.textContent = svc.latency_ms != null ? `${svc.latency_ms} ms` : (svc.detail || "").slice(0, 20);
    g.appendChild(sub);
    if (isSite) {
      const visits = svgEl("text", { class: "visits", x: pos.x + 10, y: pos.y + 49, id: `node-visits-${id}` });
      visits.textContent = fmtVisits(lastVisitsData && lastVisitsData[id]);
      g.appendChild(visits);
    }
    if (isZalo) {
      ["a", "b"].forEach((k, i) => {
        const t = svgEl("text", { class: "visits", x: pos.x + 10, y: pos.y + 49 + i * 13, id: `node-zalo-${k}` });
        t.textContent = zaloNodeLine(k);
        g.appendChild(t);
      });
    }
    const dot = svgEl("circle", {
      cx: pos.x + NODE_W - 12, cy: pos.y + 14, r: 5,
      fill: { healthy: "#4ade80", degraded: "#facc15", down: "#f87171", unknown: "#6b7280" }[status],
    });
    g.appendChild(dot);
    g.style.cursor = "pointer";
    g.addEventListener("click", () => openDetail(svc));
  }
  // Trace-state badge - deliberately separate from the health dot above, per
  // the "health != trace" rule: this node can be perfectly healthy and still
  // be NOT TRACED.
  if (TRACE_RELEVANT_IDS.has(id)) {
    const proven = PROVEN_TRACE_IDS.has(id);
    const badge = svgEl("text", {
      class: proven ? "live-trace-badge" : "not-traced-badge",
      x: pos.x + 10, y: pos.y + NODE_H - 3,
    });
    badge.textContent = proven ? "● LIVE TRACE" : "- - NOT TRACED";
    g.appendChild(badge);
  }
  svg.appendChild(g);
}

function edgePath(a, b) {
  const p1 = LAYOUT[a], p2 = LAYOUT[b];
  const x1 = p1.x + NODE_W / 2, y1 = p1.y + NODE_H;
  const x2 = p2.x + NODE_W / 2, y2 = p2.y;
  const midY = (y1 + y2) / 2;
  if (Math.abs(x1 - x2) < 2) {
    return `M ${x1} ${y1} L ${x2} ${y2}`;
  }
  return `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
}

function drawEdge(svg, a, b, statusA, statusB) {
  const bad = statusA === "down" || statusB === "down";
  // An edge is only ever drawn "traced" between two nodes that are BOTH in
  // PROVEN_TRACE_IDS - today that's never true for any pair, so every edge
  // stays visually "not traced" (dashed) regardless of health status colors.
  const traced = PROVEN_TRACE_IDS.has(a) && PROVEN_TRACE_IDS.has(b);
  const cls = ["edge-line", bad ? "down" : "", traced ? "" : "not-traced-edge"].filter(Boolean).join(" ");
  const path = svgEl("path", { class: cls, d: edgePath(a, b), id: `edge-${a}-${b}` });
  svg.appendChild(path);
  return path;
}

function addParticle(svg, pathId, cls) {
  const dot = svgEl("circle", { r: 4, class: `flow-particle ${cls}` });
  const anim = svgEl("animateMotion", { dur: "1.8s", repeatCount: "indefinite" });
  const mpath = svgEl("mpath", {});
  mpath.setAttributeNS("http://www.w3.org/1999/xlink", "href", `#${pathId}`);
  anim.appendChild(mpath);
  dot.appendChild(anim);
  svg.appendChild(dot);
}

function renderFlow(data) {
  // Avoid tearing down/rebuilding the SVG (and restarting particle
  // animations) when nothing actually changed between polls.
  const fingerprint = data.services.map((s) => `${s.id}:${s.status}:${s.latency_ms}`).join("|");
  if (fingerprint === lastFlowFingerprint) return;
  lastFlowFingerprint = fingerprint;

  const svg = document.getElementById("flow-svg");
  svg.innerHTML = "";

  if (!svgGroupsDrawn) svgGroupsDrawn = true;
  GROUP_LABELS.forEach((gl) => {
    const t = svgEl("text", { class: "group-label", x: gl.x, y: gl.y });
    t.textContent = gl.text;
    svg.appendChild(t);
  });

  // side-branch + cluster edges first (drawn behind nodes)
  const edges = [];
  data.services.forEach((svc) => {
    (svc.deps || []).forEach((dep) => {
      if (LAYOUT[dep] && LAYOUT[svc.id]) {
        const depStatus = dep === "user" ? "healthy" : (byId(data, dep) || {}).status;
        drawEdge(svg, dep, svc.id, depStatus, svc.status);
        edges.push([dep, svc.id]);
      }
    });
  });
  // virtual user -> nginx edge
  drawEdge(svg, "user", "nginx", "healthy", (byId(data, "nginx") || {}).status);
  edges.push(["user", "nginx"]);

  // nodes
  drawNode(svg, "user", null);
  data.services.forEach((svc) => drawNode(svg, svc.id, svc));

  // log/data-flow relationships - visually distinct from request-serving
  // edges above (see OBS_EDGES comment), drawn on top so they stay legible
  // even where they cross other lines.
  // A line spanning the whole canvas (nginx all the way to promtail) crossed
  // straight through unrelated node columns and read as visual noise/a
  // rendering artifact rather than a relationship. A short caption pinned
  // next to the receiving node says the same thing without crossing anything.
  OBS_EDGES.forEach(([a, b, label]) => {
    if (!LAYOUT[b]) return;
    const p2 = LAYOUT[b];
    const note = svgEl("text", { class: "obs-edge-label", x: p2.x, y: p2.y - 6 });
    note.textContent = `↩ ${label} (${a})`;
    svg.appendChild(note);
  });

  // Particles here represent HEALTH CHECK polling, not real user traffic -
  // this section carries the "HEALTH" tag in its panel header. Every edge
  // in the diagram animates when its destination is actually reachable
  // (itself healthy/degraded AND every dependency upstream of it is too),
  // not just the golden path - a service being healthy but off the golden
  // path (e.g. a Acme Marine site) shouldn't look "dead" next to services that
  // happen to be on it.
  const reachable = {};
  function isReachable(id) {
    if (id === "user") return true;
    if (id in reachable) return reachable[id];
    const svc = byId(data, id);
    if (!svc) return true;
    if (svc.status === "down") return (reachable[id] = false);
    reachable[id] = true; // break cycles defensively before recursing
    const ok = (svc.deps || []).every((d) => isReachable(d));
    return (reachable[id] = ok);
  }
  data.services.forEach((s) => isReachable(s.id));

  edges.forEach(([a, b]) => {
    if (!isReachable(a)) return; // upstream already broken - nothing flows this far
    const bStatus = b === "user" ? "healthy" : (byId(data, b) || {}).status;
    const cls = bStatus === "down" ? "fail" : bStatus === "degraded" ? "warn" : "health";
    addParticle(svg, `edge-${a}-${b}`, cls);
  });
}

let lastTraces = [];

const BUCKET_TO_SEV = { success: "healthy", warning: "warning", error: "critical", unknown: "info" };

function renderRequests(data) {
  lastTraces = data.traces || [];

  document.getElementById("correlation-note").textContent = data.correlation_note || "";

  const cov = data.capability_coverage || { proven: 0, total: 0, percent: 0 };
  document.getElementById("coverage-text").textContent =
    `Trace coverage: ${cov.proven} / ${cov.total} SERVICES (${cov.percent}%)`;

  const loki = data.loki || {};
  const lokiEl = document.getElementById("loki-status");
  let providerText = data.trace_provider || "--";
  if (data.is_fallback) providerText += " ● FALLBACK";
  if (loki.status === "connected") {
    lokiEl.textContent = `${providerText} · Loki: ● Connected (${fmtAgo(loki.last_success_ago_s)})`;
    lokiEl.className = "loki-status connected";
  } else if (loki.status === "error") {
    lokiEl.textContent = `${providerText} · Loki: 🔴 Query error — last success ${fmtAgo(loki.last_success_ago_s)}`;
    lokiEl.className = "loki-status error";
  } else {
    lokiEl.textContent = providerText;
    lokiEl.className = "loki-status";
  }

  const list = document.getElementById("requests-list");
  list.innerHTML = "";
  if (!lastTraces.length) {
    list.innerHTML = `<li class="event-empty">${CC.x("Chưa có request thật nào được ghi nhận (thử gọi 1 API thật, ví dụ /health hoặc /tracking)", "No real request has been recorded yet (try calling a real API, e.g. /health or /tracking)")}</li>`;
    return;
  }
  lastTraces.forEach((t) => {
    const li = document.createElement("li");
    const time = new Date(t.time * 1000).toLocaleTimeString(CC.locale());
    const sev = BUCKET_TO_SEV[t.status] || "info";
    li.className = `request-item sev-${sev}`;
    li.innerHTML = `
      <div class="req-top">
        <span class="tag tag-live" style="margin-left:0">● LIVE</span>
        <span class="req-dur">${fmtLatency(t.duration_ms)}</span>
      </div>
      <div class="req-path">${t.method} ${t.path}</div>
      <div class="req-id">${t.http_status} ${statusLabel(t.http_status)} · ${t.coverage.proven}/${t.coverage.expected} traced · ${time} · id: ${t.trace_id.slice(0, 8)}</div>
    `;
    li.addEventListener("click", () => openTraceDetail(t));
    list.appendChild(li);
  });
}

document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeFilter = btn.dataset.filter;
    fetchTraces();
  });
});

document.getElementById("trace-search-btn").addEventListener("click", () => {
  const id = document.getElementById("trace-search-input").value.trim();
  if (id) searchTrace(id);
});
document.getElementById("trace-search-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    const id = e.target.value.trim();
    if (id) searchTrace(id);
  }
});

const HOP_NAMES = { user: "USER", nginx: "NGINX", chatbot_ui: "CHATBOT UI", api: "API BACKEND", redis: "REDIS", chromadb: "CHROMADB" };
let currentTraceForSpans = null;

function renderTimeline(trace) {
  const total = trace.duration_ms || 1;
  return trace.spans.map((sp) => {
    const startPct = Math.min(100, (sp.start_offset_ms / total) * 100);
    const widthPct = Math.max(1, Math.min(100 - startPct, (sp.duration_ms / total) * 100));
    return `
      <div class="timeline-row">
        <span class="timeline-label">${HOP_NAMES[sp.service] || sp.service}</span>
        <div class="timeline-track">
          <div class="timeline-bar ${sp.status === "error" ? "error" : ""}" style="left:${startPct}%; width:${widthPct}%"></div>
        </div>
        <span class="timeline-dur">${fmtLatency(sp.duration_ms)}</span>
      </div>
    `;
  }).join("");
}

function openSpanDetail(span) {
  const content = document.getElementById("detail-content");
  content.innerHTML = `
    <h3>SPAN DETAIL</h3>
    <div class="detail-row"><span class="k">SERVICE</span><span>${HOP_NAMES[span.service] || span.service}</span></div>
    <div class="detail-row"><span class="k">SPAN ID</span><span>${span.span_id}</span></div>
    <div class="detail-row"><span class="k">PARENT SPAN</span><span>${span.parent_span_id || "— (root)"}</span></div>
    <div class="detail-row"><span class="k">OPERATION</span><span>${span.operation}</span></div>
    <div class="detail-row"><span class="k">DURATION</span><span>${fmtLatency(span.duration_ms)}</span></div>
    <div class="detail-row"><span class="k">STATUS</span><span>${span.status === "ok" ? "✓ OK" : "✕ ERROR"}</span></div>
    <button class="btn-search" id="span-back-btn" style="margin-top:12px">← BACK TO TRACE</button>
  `;
  document.getElementById("span-back-btn").addEventListener("click", () => openTraceDetail(currentTraceForSpans));
}

function openTraceDetail(trace) {
  currentTraceForSpans = trace;
  const panel = document.getElementById("detail-panel");
  const content = document.getElementById("detail-content");
  const startDate = new Date(trace.time * 1000);
  const sourceLabel = trace.source === "opentelemetry" ? "OpenTelemetry" : "Loki";
  const providerLabel = trace.source === "opentelemetry" ? "OtelTraceProvider" : "LokiTraceProvider";

  const spansHtml = trace.spans.map((sp) => `
    <div class="span-row ${sp.status}" data-span-id="${sp.span_id}">
      <span>${HOP_NAMES[sp.service] || sp.service}</span>
      <span>${fmtLatency(sp.duration_ms)} · ${sp.status === "ok" ? "✓ OK" : "✕ ERROR"}</span>
    </div>
  `).join("");
  const notTracedHtml = (trace.not_traced || []).map((id) =>
    `<div class="not-traced-row"><span class="mini-dot assumed"></span>- - ${HOP_NAMES[id] || id} — NOT TRACED (${CC.x("không đủ bằng chứng", "not enough evidence")})</div>`
  ).join("");
  const notInvokedHtml = (trace.not_invoked || []).map((id) =>
    `<div class="not-invoked-row"><span class="mini-dot assumed"></span>${HOP_NAMES[id] || id} — NOT INVOKED (${CC.x("trace chứng minh KHÔNG được gọi", "the trace proves it was NOT called")})</div>`
  ).join("");

  content.innerHTML = `
    <h3>TRACE DETAIL <span class="tag tag-live">● LIVE TRACE</span></h3>
    <div class="detail-row"><span class="k">TRACE ID</span><span>${trace.trace_id}</span></div>
    <div class="detail-row"><span class="k">REQUEST</span><span>${trace.method} ${trace.path}</span></div>
    <div class="detail-row"><span class="k">STATUS</span><span>${trace.http_status} ${statusLabel(trace.http_status)}</span></div>
    <div class="detail-row"><span class="k">TOTAL DURATION</span><span>${fmtLatency(trace.duration_ms)}</span></div>
    <div class="detail-row"><span class="k">START</span><span>${startDate.toLocaleTimeString(CC.locale())}.${String(startDate.getMilliseconds()).padStart(3, "0")}</span></div>
    <div class="detail-row"><span class="k">SOURCE</span><span>${sourceLabel}</span></div>
    <div class="detail-row"><span class="k">TRACE PROVIDER</span><span>${providerLabel}</span></div>
    <div class="detail-row"><span class="k">COVERAGE</span><span>${trace.coverage.proven} / ${trace.coverage.expected} SERVICES</span></div>
    <div class="detail-section-title">TIMELINE</div>
    <div class="timeline">${renderTimeline(trace)}</div>
    <div class="detail-section-title">SPANS (${CC.x("bấm để xem chi tiết", "click for details")})</div>
    <div class="mini-flow">${spansHtml}</div>
    ${notTracedHtml ? `<div class="detail-section-title">NOT TRACED</div>${notTracedHtml}` : ""}
    ${notInvokedHtml ? `<div class="detail-section-title">NOT INVOKED</div>${notInvokedHtml}` : ""}
  `;
  content.querySelectorAll(".span-row").forEach((row) => {
    row.addEventListener("click", () => {
      const span = trace.spans.find((s) => s.span_id === row.dataset.spanId);
      if (span) openSpanDetail(span);
    });
  });
  panel.classList.remove("hidden");
}

function renderServicesGrid(data) {
  const grid = document.getElementById("services-grid");
  grid.innerHTML = "";
  data.services.forEach((svc) => {
    const card = document.createElement("div");
    card.className = `svc-card ${statusClass(svc.status)}`;
    card.innerHTML = `
      <div class="svc-card-top">
        <span class="svc-name">${svc.name}</span>
        <span class="status-dot ${statusClass(svc.status)}"></span>
      </div>
      <div class="svc-desc">${svc.group.toUpperCase()}${svc.critical ? " · CRITICAL" : ""}</div>
      <div class="svc-meta"><span>${fmtLatency(svc.latency_ms)}</span><span>${svc.detail || ""}</span></div>
    `;
    card.addEventListener("click", () => openDetail(svc));
    grid.appendChild(card);
  });
}

function buildChildrenMap(services) {
  const children = {};
  services.forEach((s) => { children[s.id] = []; });
  services.forEach((s) => {
    (s.deps || []).forEach((dep) => {
      if (children[dep]) children[dep].push(s.id);
    });
  });
  return children;
}

function renderDepTree(data) {
  const children = buildChildrenMap(data.services);
  const byIdMap = {};
  data.services.forEach((s) => { byIdMap[s.id] = s; });
  const roots = data.services.filter((s) => !(s.deps && s.deps.length)).map((s) => s.id);

  let out = "";
  function walk(id, prefix, isLast) {
    const svc = byIdMap[id];
    const icon = svc.status === "healthy" ? "✓" : svc.status === "degraded" ? "!" : svc.status === "down" ? "✕" : "?";
    out += `${prefix}${isLast ? "└── " : "├── "}${svc.name} [${icon}]\n`;
    const kids = children[id] || [];
    kids.forEach((k, i) => walk(k, prefix + (isLast ? "    " : "│   "), i === kids.length - 1));
  }
  roots.forEach((r, i) => walk(r, "", i === roots.length - 1));
  document.getElementById("dep-tree").textContent = out || CC.x("Không có dữ liệu", "No data");
}

// Only classify an event as a proven LIVE TRACE when the raw log line is
// unambiguously api_backend's own structured JSON request log. Everything
// else stays neutral/unclassified rather than guessing HEALTH or TEST -
// guessing wrong would itself be a form of faking.
function classifyEvent(ev) {
  if (ev.source === "api_backend") {
    try {
      const parsed = JSON.parse(ev.line);
      if (parsed.message === "http_request") {
        return { tag: "tag-live", label: "● LIVE TRACE", text: `${parsed.method} ${parsed.path} — ${parsed.status} (${parsed.duration_ms}ms)` };
      }
    } catch (_e) { /* not JSON, fall through */ }
  }
  return null;
}

function renderEvents(data) {
  const list = document.getElementById("events-list");
  list.innerHTML = "";
  if (!data.available) {
    list.innerHTML = `<li class="event-empty">${CC.x("Không có dữ liệu event", "No event data")} (${escapeHtml(data.reason || "Loki unreachable")})</li>`;
    return;
  }
  if (!data.events.length) {
    list.innerHTML = `<li class="event-empty">${CC.x("Chưa có log gần đây", "No recent logs")}</li>`;
    return;
  }
  data.events.forEach((ev) => {
    const li = document.createElement("li");
    const time = new Date(ev.time * 1000).toLocaleTimeString(CC.locale());
    const classified = classifyEvent(ev);
    if (classified) {
      li.innerHTML = `<span class="ev-time">${time}</span><span class="tag ${classified.tag}" style="margin-left:4px">${classified.label}</span> ${escapeHtml(classified.text)}`;
    } else {
      li.innerHTML = `<span class="ev-time">${time}</span><span class="ev-src">[${ev.source}]</span> ${escapeHtml(ev.line)}`;
    }
    list.appendChild(li);
  });
}

function escapeHtml(s) {
  const d = document.createElement("div");
  d.textContent = s;
  return d.innerHTML;
}

function openDetail(svc) {
  const panel = document.getElementById("detail-panel");
  const content = document.getElementById("detail-content");
  const deps = (svc.deps || []).map((d) => d).join(", ") || "—";
  const dependents = lastData.services.filter((s) => (s.deps || []).includes(svc.id)).map((s) => s.name).join(", ") || "—";

  const isTraceRelevant = TRACE_RELEVANT_IDS.has(svc.id);
  const isProvenTrace = PROVEN_TRACE_IDS.has(svc.id);
  let traceSection = "";
  if (isTraceRelevant) {
    let lastReq = "";
    if (isProvenTrace && lastTraces.length) {
      const t = lastTraces[0];
      lastReq = `
        <div class="detail-row"><span class="k">LAST REQUEST</span><span>${t.method} ${t.path}</span></div>
        <div class="detail-row"><span class="k">REQUEST STATUS</span><span>${t.status} ${statusLabel(t.status)}</span></div>
        <div class="detail-row"><span class="k">REQUEST LATENCY</span><span>${fmtLatency(t.duration_ms)}</span></div>
        <div class="detail-row"><span class="k">TRACE PROVIDER</span><span>LokiTraceProvider</span></div>
      `;
    }
    traceSection = `
      <div class="detail-section-title">HEALTH vs TRACE (${CC.x("đây là 2 phép đo khác nhau", "these are two different measurements")})</div>
      <div class="detail-row"><span class="k">HEALTH</span><span>${svc.status === "healthy" ? "✓ PASS" : svc.status === "down" ? "✕ FAIL" : "! " + svc.status.toUpperCase()}</span></div>
      <div class="detail-row"><span class="k">TRACE</span><span>${isProvenTrace ? "✓ AVAILABLE" : "⚪ NOT AVAILABLE"}</span></div>
      <div class="detail-row"><span class="k">TRACE COVERAGE</span><span>${isProvenTrace ? CC.x("100% (chặng này)", "100% (this hop)") : CC.x("0% — chưa có request_id", "0% — no request_id yet")}</span></div>
      ${lastReq}
    `;
  }

  let zaloSection = "";
  if (svc.id === "zalo_bot") {
    const u = (lastZaloData && lastZaloData.usage) || {};
    const f = (n, unit = "") => (n == null ? "—" : `${n}${unit}`);
    const grafana = `${location.protocol}//${location.hostname}:3001/d/zalo-bot-usage`;
    zaloSection = `
      <div class="detail-section-title">USAGE 24h (${CC.x("nhật ký lệnh, không có nội dung câu hỏi", "command log, no question text")})</div>
      <div class="detail-row"><span class="k">COMMANDS</span><span>${f(u.commands)}</span></div>
      <div class="detail-row"><span class="k">ACTIVE USERS</span><span>${f(u.users)}</span></div>
      <div class="detail-row"><span class="k">ERRORS</span><span>${f(u.errors)}</span></div>
      <div class="detail-row"><span class="k">DENIED (non-allowed)</span><span>${f(u.denied)}</span></div>
      <div class="detail-row"><span class="k">AVG RESPONSE</span><span>${f(u.avg_ms, " ms")}</span></div>
      <div class="detail-row"><span class="k">CHARTS</span><span><a href="${grafana}" target="_blank" rel="noopener">Grafana · Zalo bot — Usage</a></span></div>
      <div class="detail-section-title">${CC.x("LƯU Ý", "NOTE")}</div>
      <div class="detail-row"><span>${CC.x("Trạng thái = tiến trình systemd đang chạy (heartbeat mỗi phút từ máy chủ qua Loki). Không xác nhận phiên Zalo còn kết nối.", "Status = the systemd process is running (a heartbeat every minute from the server via Loki). It does not confirm that the Zalo session is still connected.")}</span></div>
    `;
  }

  content.innerHTML = `
    <h3>${svc.name}</h3>
    <div class="detail-row"><span class="k">STATUS</span><span><span class="status-dot ${statusClass(svc.status)}"></span> ${svc.status.toUpperCase()}</span></div>
    <div class="detail-row"><span class="k">CONTAINER</span><span>${svc.container || HOST_UNITS[svc.id] || "—"}</span></div>
    <div class="detail-row"><span class="k">GROUP</span><span>${svc.group}</span></div>
    <div class="detail-row"><span class="k">CRITICAL</span><span>${svc.critical ? "YES" : "no"}</span></div>
    <div class="detail-row"><span class="k">LATENCY</span><span>${fmtLatency(svc.latency_ms)}</span></div>
    <div class="detail-row"><span class="k">RESTARTS</span><span>${svc.restarts ?? "N/A"}</span></div>
    <div class="detail-row"><span class="k">REASON</span><span>${escapeHtml(CC.T(svc.detail || "—"))}</span></div>
    <div class="detail-section-title">UPSTREAM (depends on)</div>
    <div class="detail-row"><span>${deps}</span></div>
    <div class="detail-section-title">DOWNSTREAM (depended on by)</div>
    <div class="detail-row"><span>${dependents}</span></div>
    ${traceSection}
    ${zaloSection}
  `;
  panel.classList.remove("hidden");
}

document.getElementById("detail-close").addEventListener("click", () => {
  document.getElementById("detail-panel").classList.add("hidden");
});

document.getElementById("btn-test-flow").addEventListener("click", async () => {
  const btn = document.getElementById("btn-test-flow");
  const resultBox = document.getElementById("test-result");
  btn.disabled = true;
  btn.textContent = "● TEST RUNNING";
  resultBox.classList.add("hidden");
  try {
    const res = await fetch("api/system/flow-test", { method: "POST" });
    const data = await res.json();
    for (const step of data.steps) {
      resultBox.classList.remove("hidden", "pass", "fail");
      resultBox.textContent = `◆ ${step.passed ? "✓" : "✕"} ${step.name} — ${step.status.toUpperCase()} (${fmtLatency(step.latency_ms)})`;
      resultBox.classList.add(step.passed ? "pass" : "fail");
      await new Promise((r) => setTimeout(r, 450));
      if (!step.passed) break;
    }
    resultBox.classList.remove("pass", "fail");
    if (data.passed) {
      resultBox.textContent = "◆ TEST PASSED";
      resultBox.classList.add("pass");
    } else {
      resultBox.textContent = `◆ TEST FAILED — FAILED AT: ${data.failed_at}`;
      resultBox.classList.add("fail");
    }
  } catch (e) {
    resultBox.classList.remove("hidden");
    resultBox.classList.add("fail");
    resultBox.textContent = `◆ TEST ERROR: ${e}`;
  } finally {
    btn.disabled = false;
    btn.textContent = "▶ TEST SYSTEM FLOW";
  }
});

// ---------------------------------------------------------------------------
// Acme Marine Sites Architecture - static reference diagrams (verified against
// actual code/systemd config, not live-monitored data - rendered once, not
// tied to the health/trace polling loops above). Each site genuinely uses a
// different backend/DB, confirmed by reading the actual source:
//   - Acme Marine Knowledge: its OWN backend (Docker "acme_knowledge_backend",
//     :8004, /srv/acme_knowledge/backend) -> its OWN PostgreSQL
//     (Docker "acme_knowledge_postgres", :5434). Toolbox Talk + weekly
//     training schedule moved from Google Sheets/GAS into PostgreSQL
//     2026-10-12; the BROWSER still POSTs Telegram alerts (system log +
//     certificate expiry: js/system-alerts-backup.js, expiry-alerts.js)
//     to a Google Apps Script web app (no-cors) - backend no longer calls GAS. Moved off legacyuser's api_backend/MSSQL 2026-09-23.
//     The page still posts analytics beacons to /tracking -> api_backend
//     (legacyuser) -> Loki; checked 2026-10-05.
//   - Acme Marine Portal: static page + the SAME acme_knowledge_backend
//     container serves /api/portal-* (routers/portal.py, moved off legacyuser
//     2026-10-03): feedback + announcements in the Knowledge PostgreSQL,
//     feedback text/photos sent to Telegram. No SheetDB or MSSQL call remains
//     in the code (SHEETDB_* are unused settings). Still on legacyuser's
//     api_backend: the page's /tracking beacon, and the visit counter that
//     the backend reads via LEGACY_API_BACKEND_URL (portal-visits).
//   - CID System: its OWN backend (systemd cid-backend.service, port 8003,
//     /srv/CID System/backend) -> PostgreSQL (migrated from SQLite
//     2026-09-11; own container "cid_system_postgres", 127.0.0.1:5433, not
//     shared with Airflow's postgres). Also does VI/EN translation for
//     change-request text fields via translation_service.py: tries
//     Google Gemini first (switched from Anthropic Claude - re-confirmed
//     2026-09-30 by reading that file), falls back to a self-hosted
//     LibreTranslate container ("cid_system_libretranslate",
//     127.0.0.1:5555) if Gemini is unavailable. The CID Assistant chatbot
//     (chatbot_service.py) also uses Gemini, with its own API key.
//   - Shop-floor MES: its OWN Next.js frontend + FastAPI backend (systemd,
//     ports 3002/8002, /srv/Production hub) -> PostgreSQL (migrated
//     from SQLite 2026-09-11; own container "acme-mes-postgres",
//     127.0.0.1:5432, not shared with Airflow's or CID's postgres)
// ---------------------------------------------------------------------------
const ARCH_ROW_H = 52, ARCH_ROW_GAP = 14, ARCH_COL_W = 118, ARCH_COL_GAP = 34;

const ARCH_DIAGRAMS = [
  {
    title: "Acme Marine Knowledge",
    note: "Dữ liệu và API chạy hoàn toàn trên appuser từ 2026-09-23 (trước đó dùng chung API Backend + MSSQL Server). Backend này cũng phục vụ API của trang Acme Marine Portal. Chỉ còn gửi tracking phân tích (/tracking) tới api_backend của legacyuser. Lịch Toolbox Talk và lịch huấn luyện tuần đã chuyển vào PostgreSQL (2026-10-12), không còn Google Sheets. Google Apps Script chỉ còn dùng để TRÌNH DUYỆT gửi cảnh báo Telegram (nhật ký hệ thống, chứng chỉ sắp hết hạn).",
    nodes: [
      { id: "user", label: "USER", col: 0, row: 0, cls: "origin" },
      { id: "nginx", label: "NGINX", col: 1, row: 0 },
      { id: "page", label: "static page", col: 2, row: 0, cls: "dim" },
      { id: "backend", label: "Backend", sub: "Docker · acme_knowledge_backend · :8004", col: 3, row: 0 },
      { id: "pg", label: "PostgreSQL", sub: "Docker · acme_knowledge_postgres · :5434", col: 4, row: 0, cls: "ext" },
      { id: "gas", label: "Google Apps Script", sub: "external · cảnh báo Telegram từ trình duyệt", col: 2, row: 1, cls: "ext" },
    ],
    edges: [["user", "nginx"], ["nginx", "page"], ["page", "backend"], ["backend", "pg"], ["page", "gas"]],
  },
  {
    title: "Acme Marine Portal",
    note: "API Portal (feedback, thông báo, trạng thái, lượt xem) chạy trong backend Knowledge của appuser từ 2026-10-03: feedback và thông báo lưu Postgres, feedback gửi Telegram. Trang vẫn gửi tracking tới api_backend của legacyuser, và Backend đọc bộ đếm lượt xem từ đó.",
    nodes: [
      { id: "user", label: "USER", col: 0, row: 1, cls: "origin" },
      { id: "nginx", label: "NGINX", col: 1, row: 1 },
      { id: "page", label: "static page", col: 2, row: 1, cls: "dim" },
      { id: "backend", label: "Backend", sub: "Docker · acme_knowledge_backend · :8004", col: 3, row: 1 },
      { id: "pg", label: "PostgreSQL", sub: "Docker · acme_knowledge_postgres · :5434", col: 4, row: 0, cls: "ext" },
      { id: "telegram", label: "Telegram Bot", sub: "external · feedback + ảnh", col: 4, row: 1, cls: "ext" },
      { id: "apiback", label: "API Backend", sub: "legacyuser · /tracking, lượt xem", col: 4, row: 2, cls: "ext" },
    ],
    edges: [["user", "nginx"], ["nginx", "page"], ["page", "backend"], ["backend", "pg"], ["backend", "telegram"], ["backend", "apiback"], ["page", "apiback"]],
  },
  {
    title: "CID System",
    note: "Dịch thuật VI/EN cho change request và chatbot CID Assistant dùng Google Gemini (mỗi tính năng một API key riêng); riêng dịch thuật tự fallback sang LibreTranslate self-hosted nếu Gemini lỗi/hết hạn mức. Tracking phân tích của trang (/tracking) đi qua api_backend của legacyuser.",
    nodes: [
      { id: "user", label: "USER", col: 0, row: 1, cls: "origin" },
      { id: "nginx", label: "NGINX", col: 1, row: 1 },
      { id: "spa", label: "static SPA", col: 2, row: 1, cls: "dim" },
      { id: "cidapi", label: "CID Backend riêng", sub: "systemd · :8003", col: 3, row: 1 },
      { id: "pg", label: "PostgreSQL", sub: "Docker · cid_system_postgres · :5433", col: 4, row: 0, cls: "ext" },
      { id: "gemini", label: "Google Gemini", sub: "external · dịch chính · CID Assistant", col: 4, row: 1, cls: "ext" },
      { id: "libretranslate", label: "LibreTranslate", sub: "Docker · fallback · :5555", col: 4, row: 2, cls: "ext" },
    ],
    edges: [["user", "nginx"], ["nginx", "spa"], ["spa", "cidapi"], ["cidapi", "pg"], ["cidapi", "gemini"], ["cidapi", "libretranslate"]],
  },
  {
    title: "Shop-floor MES",
    note: "+ WebSocket real-time giữa MES Frontend ↔ MES Backend",
    nodes: [
      { id: "user", label: "USER", col: 0, row: 0, cls: "origin" },
      { id: "nginx", label: "NGINX", col: 1, row: 0 },
      { id: "fe", label: "MES Frontend", sub: "Next.js · systemd · :3002", col: 2, row: 0 },
      { id: "be", label: "MES Backend riêng", sub: "systemd · :8002", col: 3, row: 0 },
      { id: "pg2", label: "PostgreSQL", sub: "Docker · acme-mes-postgres · :5432", col: 4, row: 0, cls: "ext" },
    ],
    edges: [["user", "nginx"], ["nginx", "fe"], ["fe", "be"], ["be", "pg2"]],
  },
  {
    title: "Design Hub",
    note: "hub.example.com — trang tra cứu bản vẽ + bảng yêu cầu vẽ, có backend FastAPI và PostgreSQL RIÊNG (tách khỏi Knowledge từ 2026-10-14). Đăng nhập bằng Microsoft 365 hoặc tài khoản Knowledge. Dữ liệu bản vẽ/yêu cầu do Zalo bot đẩy vào (PUT /api/bot/docs, token riêng); chỉ mục bản vẽ do PC phòng thiết kế gửi SSH cho bot. Tracking phân tích (/tracking) đi qua api_backend của legacyuser. Bản vẽ quét được nhận chữ (OCR PaddleOCR) ở container riêng design_ocr từ 2026-11-12 để xem bản vẽ 3D; backend demo (DB design_hub_demo) chỉ dùng để thử, không bot nào gọi.",
    nodes: [
      { id: "user", label: "USER", col: 0, row: 0, cls: "origin" },
      { id: "nginx", label: "NGINX", col: 1, row: 0 },
      { id: "page", label: "static page", col: 2, row: 0, cls: "dim" },
      { id: "backend", label: "Backend", sub: "Docker · design_backend · :8005", col: 3, row: 0 },
      { id: "pg", label: "PostgreSQL", sub: "Docker · design_postgres · :5436", col: 4, row: 0, cls: "ext" },
      { id: "bot", label: "Zalo Bot", sub: "systemd user · đẩy dữ liệu", col: 3, row: 1 },
      { id: "m365", label: "Microsoft 365", sub: "external · xác minh đăng nhập", col: 4, row: 1, cls: "ext" },
      { id: "ocr", label: "OCR bản quét", sub: "Docker · design_ocr · :8020", col: 3, row: 2 },
      { id: "demo", label: "Backend demo", sub: "Docker · design_backend_demo · :8015", col: 3, row: 3, cls: "dim" },
    ],
    edges: [["user", "nginx"], ["nginx", "page"], ["page", "backend"], ["backend", "pg"], ["bot", "backend"], ["backend", "m365"], ["backend", "ocr"]],
  },
  {
    title: "HR Hub",
    note: "hub.example.com — quản trị nhân sự: giờ công theo tháng, phiếu nghỉ phép/giấy ra cổng (duyệt qua Zalo), giải trình, màn hình bảo vệ. Backend FastAPI + PostgreSQL RIÊNG (tách khỏi Knowledge từ 2026-10-15). Dữ liệu cá nhân chỉ phục vụ qua API đăng nhập Microsoft 365; giờ công là các file JSON do Zalo bot xuất, backend chỉ ĐỌC (mount chỉ-đọc). Zalo bot gọi API bằng token riêng. Tracking đi qua api_backend của legacyuser.",
    nodes: [
      { id: "user", label: "USER", col: 0, row: 0, cls: "origin" },
      { id: "nginx", label: "NGINX", col: 1, row: 0 },
      { id: "page", label: "static page", col: 2, row: 0, cls: "dim" },
      { id: "backend", label: "Backend", sub: "Docker · hr_backend · :8006", col: 3, row: 0 },
      { id: "pg", label: "PostgreSQL", sub: "Docker · hr_postgres · :5437", col: 4, row: 0, cls: "ext" },
      { id: "bot", label: "Zalo Bot", sub: "systemd user · gọi API + xuất JSON", col: 2, row: 1 },
      { id: "data", label: "hr-portal-data", sub: "JSON giờ công · chỉ đọc", col: 3, row: 1 },
      { id: "m365", label: "Microsoft 365", sub: "external · xác minh đăng nhập", col: 4, row: 1, cls: "ext" },
    ],
    edges: [["user", "nginx"], ["nginx", "page"], ["page", "backend"], ["backend", "pg"], ["bot", "backend"], ["bot", "data"], ["data", "backend"], ["backend", "m365"]],
  },
  {
    title: "QC Hub",
    note: "hub.example.com — Quality Hub của QA/QC (từ 2026-11-13): kiểm soát tài liệu (bản đang hiệu lực nạp từ ổ Q: do PC QA/QC đẩy lên ~/qc-drop mỗi giờ), phiếu phản hồi chất lượng (QFR), dashboard chất lượng, FMEA. Backend FastAPI + PostgreSQL RIÊNG, đăng nhập Microsoft 365; mỗi lần đăng nhập (kể cả bị từ chối) gửi cảnh báo Telegram. Không có beacon /tracking như các hub khác (CSP chặt) - lượt truy cập xem ở dashboard Grafana \"QC Hub — Traffic\" (log nginx + sự kiện JSON của backend).",
    nodes: [
      { id: "user", label: "USER", col: 0, row: 0, cls: "origin" },
      { id: "nginx", label: "NGINX", col: 1, row: 0 },
      { id: "page", label: "static page", col: 2, row: 0, cls: "dim" },
      { id: "backend", label: "Backend", sub: "Docker · qc_backend · :8009", col: 3, row: 0 },
      { id: "pg", label: "PostgreSQL", sub: "Docker · qc_postgres · :5438", col: 4, row: 0, cls: "ext" },
      { id: "pc", label: "PC QA/QC", sub: "scp mỗi giờ · ~/qc-drop", col: 2, row: 1, cls: "ext" },
      { id: "m365", label: "Microsoft 365", sub: "external · xác minh đăng nhập", col: 4, row: 1, cls: "ext" },
      { id: "tg", label: "Telegram", sub: "external · cảnh báo đăng nhập", col: 4, row: 2, cls: "ext" },
      { id: "mail", label: "Email relay", sub: "external · Google Apps Script", col: 4, row: 3, cls: "ext" },
    ],
    edges: [["user", "nginx"], ["nginx", "page"], ["page", "backend"], ["backend", "pg"], ["pc", "backend"], ["backend", "m365"], ["backend", "tg"], ["backend", "mail"]],
  },
  {
    title: "HSE Hub",
    note: "hub.example.com — HSE & Maintenance Hub (từ 2026-12-16): sự cố an toàn, kế hoạch HSE và bảo trì năm/tháng, chính sách & xác nhận đã đọc, báo cáo cơ quan chức năng, ảnh hoạt động hiện trường. Đăng nhập Microsoft 365; ảnh/PDF lưu ở ~/hse-uploads (sao lưu sẽ thêm riêng).",
    nodes: [
      { id: "user", label: "USER", col: 0, row: 0, cls: "origin" },
      { id: "nginx", label: "NGINX", col: 1, row: 0 },
      { id: "page", label: "static page", col: 2, row: 0, cls: "dim" },
      { id: "backend", label: "Backend", sub: "Docker · hse_backend · :8010", col: 3, row: 0 },
      { id: "pg", label: "PostgreSQL", sub: "Docker · hse_postgres · :5439", col: 4, row: 0, cls: "ext" },
      { id: "files", label: "hse-uploads", sub: "ảnh hiện trường · PDF", col: 3, row: 1, cls: "ext" },
      { id: "m365", label: "Microsoft 365", sub: "external · xác minh đăng nhập", col: 4, row: 1, cls: "ext" },
      { id: "tg", label: "Telegram", sub: "external · cảnh báo đăng nhập", col: 4, row: 2, cls: "ext" },
    ],
    edges: [["user", "nginx"], ["nginx", "page"], ["page", "backend"], ["backend", "pg"], ["backend", "files"], ["backend", "m365"], ["backend", "tg"]],
  },
  {
    title: "SW Mobile Portal",
    note: "mobileportal.acmeupdates.com — trợ lý hỏi đáp trên điện thoại (chatai-core), chạy song song với Zalo bot, giao diện Việt / Anh / Thổ. Vào qua tunnel Cloudflare tới core công khai (:8100, systemd user); core giữ danh tính, phân quyền, kiểm toán và hội thoại trong SQLite (~/chatai/data), hỏi Gemini để chọn công cụ, rồi gọi adapter (:8110, dùng chung với Zalo bot) để tra ERP / Knowledge / HR. Trang quản trị (:8101) chỉ mở qua SSH tunnel từ máy admin. Ảnh đính kèm lưu 5 ngày (nén, mã hóa). Sao lưu: DB mỗi giờ lên Drive (ChataiBackups).",
    nodes: [
      { id: "user", label: "USER", col: 0, row: 0, cls: "origin" },
      { id: "cf", label: "Cloudflare", sub: "external · tunnel", col: 1, row: 0, cls: "ext" },
      { id: "core", label: "chatai-core", sub: "systemd user · :8100", col: 2, row: 0 },
      { id: "adapter", label: "chatai-adapter", sub: "systemd user · :8110 · 30 công cụ", col: 3, row: 0 },
      { id: "db", label: "SQLite", sub: "~/chatai/data/chatai.db", col: 2, row: 1, cls: "ext" },
      { id: "gem", label: "Google Gemini", sub: "external · chọn công cụ + trả lời", col: 3, row: 1, cls: "ext" },
    ],
    edges: [["user", "cf"], ["cf", "core"], ["core", "adapter"], ["core", "db"], ["core", "gem"]],
  },
  {
    title: "Zalo Bot",
    note: "Bot Zalo không chính thức (zca-js) — chạy systemd user trên máy chủ, gọi thẳng localhost/nginx. Phân quyền theo bộ lệnh (acme / erp / cid); Loki chỉ lưu tên lệnh, không lưu nội dung câu hỏi. Tra bản vẽ (/banve): PC phòng thiết kế gửi file chỉ mục sang bằng khóa SSH bị khóa lệnh (chỉ scp vào ~/design-index), bot tạo link rút gọn tĩnh trên Portal (/Acme Marine_Portal/d/). Trang điều khiển bot (/zalobot-api/) đi qua container zalobot_gw: nginx_proxy → zalobot_gw :8007 → unix socket admin.sock trong bot.",
    maxWidth: 726,
    nodes: [
      { id: "user", label: "USER", col: 0, row: 4, cls: "origin" },
      { id: "zalo", label: "Zalo", sub: "external · zca-js", col: 1, row: 4, cls: "ext" },
      { id: "bot", label: "Zalo Bot", sub: "systemd user · Node.js", col: 2, row: 4 },
      { id: "kb", label: "Knowledge Backend", sub: "Docker · :8004 · qua nginx", col: 3, row: 0 },
      { id: "cid", label: "CID Backend riêng", sub: "systemd · :8003", col: 3, row: 1 },
      { id: "hrb", label: "HR Hub Backend", sub: "Docker · :8006 · token riêng", col: 3, row: 2 },
      { id: "dsb", label: "Design Hub Backend", sub: "Docker · :8005 · token riêng", col: 3, row: 3 },
      { id: "erp", label: "ERP", sub: "api_backend :8000 · BOM: máy 192.0.2.10", col: 3, row: 4 },
      { id: "gemini", label: "Google Gemini", sub: "external · AI + OCR HSE", col: 3, row: 5, cls: "ext" },
      { id: "loki", label: "Loki", sub: "Docker · :3100 · usage → Grafana", col: 3, row: 6 },
      { id: "tg", label: "Telegram Bot", sub: "external · cảnh báo", col: 3, row: 7, cls: "ext" },
      { id: "design", label: "Chỉ mục bản vẽ", sub: "SQLite · PC thiết kế gửi SSH · link /d/", col: 3, row: 8 },
      { id: "gw", label: "Cổng điều khiển", sub: "Docker · zalobot_gw · :8007", col: 1, row: 6 },
    ],
    edges: [["user", "zalo"], ["zalo", "bot"], ["bot", "kb"], ["bot", "cid"], ["bot", "hrb"], ["bot", "dsb"], ["bot", "erp"], ["bot", "gemini"], ["bot", "loki"], ["bot", "tg"], ["bot", "design"], ["gw", "bot"]],
  },
];

function archNodePos(n) {
  return {
    x: n.col * (ARCH_COL_W + ARCH_COL_GAP),
    y: n.row * (ARCH_ROW_H + ARCH_ROW_GAP),
  };
}

// Long sub-labels (e.g. "Docker · cid_system_postgres · :5433") overflowed
// the fixed-width node box as one line - split on the " · " separator and
// stack each segment on its own line instead of truncating/shrinking text.
function drawArchNode(svg, n) {
  const p = archNodePos(n);
  const subLines = n.sub ? n.sub.split(" · ").map((p) => CC.T(p)) : [];
  const g = svgEl("g", { class: `arch-node ${n.cls || ""}` });
  g.appendChild(svgEl("rect", { x: p.x, y: p.y, width: ARCH_COL_W, height: ARCH_ROW_H, rx: 6 }));

  // Vertically center the whole label+sub-lines block within the box,
  // rather than anchoring the label near the top - a 3-line sub (e.g.
  // "Docker" / "cid_system_postgres" / ":5433") should push the block
  // down to stay centered, not just grow off the top edge. All lines
  // (label + subs) are spaced evenly by LINE_H regardless of font size.
  const LINE_H = 11;
  const totalLines = 1 + subLines.length;
  const topY = p.y + (ARCH_ROW_H - totalLines * LINE_H) / 2;

  const labelY = topY + 8;
  const label = svgEl("text", { class: "label", x: p.x + ARCH_COL_W / 2, y: labelY, "text-anchor": "middle" });
  label.textContent = CC.T(n.label);
  g.appendChild(label);
  subLines.forEach((line, i) => {
    const sub = svgEl("text", {
      class: "sub", x: p.x + ARCH_COL_W / 2,
      y: topY + LINE_H * (i + 1) + 8, "text-anchor": "middle",
    });
    sub.textContent = line;
    g.appendChild(sub);
  });
  svg.appendChild(g);
}

function archEdgePath(a, b) {
  const p1 = archNodePos(a), p2 = archNodePos(b);
  const x1 = p1.x + ARCH_COL_W, y1 = p1.y + ARCH_ROW_H / 2;
  const x2 = p2.x, y2 = p2.y + ARCH_ROW_H / 2;
  const midX = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
}

function renderArchDiagrams() {
  const container = document.getElementById("arch-diagrams");
  if (!container || (container.dataset.rendered === CC.lang)) return; // static content, rebuilt only when the language changes
  container.dataset.rendered = CC.lang;
  container.innerHTML = "";

  ARCH_DIAGRAMS.forEach((diagram, idx) => {
    const block = document.createElement("div");
    block.className = "arch-diagram-block";

    const title = document.createElement("div");
    title.className = "arch-diagram-title";
    title.innerHTML = `<span class="n">${idx + 1}</span> ${diagram.title}`;
    block.appendChild(title);

    const maxCol = Math.max(...diagram.nodes.map((n) => n.col));
    const maxRow = Math.max(...diagram.nodes.map((n) => n.row));
    const vbW = (maxCol + 1) * ARCH_COL_W + maxCol * ARCH_COL_GAP;
    const vbH = (maxRow + 1) * ARCH_ROW_H + maxRow * ARCH_ROW_GAP;

    const svg = svgEl("svg", { class: "arch-svg", viewBox: `0 0 ${vbW} ${vbH}`, preserveAspectRatio: "xMidYMid meet" });
    if (diagram.maxWidth) svg.style.maxWidth = `${diagram.maxWidth}px`;
    const byId = {};
    diagram.nodes.forEach((n) => { byId[n.id] = n; });

    diagram.edges.forEach(([a, b], i) => {
      const path = svgEl("path", { class: "arch-edge", id: `arch-${idx}-edge-${i}`, d: archEdgePath(byId[a], byId[b]) });
      svg.appendChild(path);
    });
    diagram.nodes.forEach((n) => drawArchNode(svg, n));
    diagram.edges.forEach((_e, i) => {
      const dot = svgEl("circle", { r: 3, class: "arch-particle" });
      const anim = svgEl("animateMotion", { dur: "2.4s", repeatCount: "indefinite", begin: `${i * 0.3}s` });
      const mpath = svgEl("mpath", {});
      mpath.setAttributeNS("http://www.w3.org/1999/xlink", "href", `#arch-${idx}-edge-${i}`);
      anim.appendChild(mpath);
      dot.appendChild(anim);
      svg.appendChild(dot);
    });

    block.appendChild(svg);
    if (diagram.note) {
      const note = document.createElement("div");
      note.className = "arch-diagram-note";
      note.textContent = CC.T(diagram.note);
      block.appendChild(note);
    }
    container.appendChild(block);
  });
}

fetchHealth();
fetchEvents();
fetchTraces();
fetchVisits();
fetchZaloUsage();
renderArchDiagrams();
setInterval(fetchHealth, 30000);
setInterval(fetchEvents, 20000);
setInterval(fetchTraces, 5000);
setInterval(fetchVisits, 60000);
setInterval(fetchZaloUsage, 60000);

// Subtle "last update / next update" countdown for the LIVE indicator -
// purely a UI nicety, does not change the actual 5s poll interval.
setInterval(() => {
  nextUpdateCountdown = Math.max(0, nextUpdateCountdown - 1);
  const sub = document.getElementById("live-sub");
  if (sub) sub.textContent = `next update: ${nextUpdateCountdown}s`;
}, 1000);

// Đổi ngôn ngữ: vẽ lại những khối chữ do JS sinh ra (monitor-ui.js tự lo hero / tầng / dịch vụ).
document.addEventListener("cc:lang", () => {
  try {
    if (lastData) { lastFlowFingerprint = null; renderFlow(lastData); renderDepTree(lastData); }
    if (lastTraceData) renderRequests(lastTraceData);
    if (lastEventsData) renderEvents(lastEventsData);
    fetchVisits(); fetchZaloUsage(); renderArchDiagrams();
    const dp = document.getElementById("detail-panel"); if (dp) dp.classList.add("hidden");
  } catch (e) { console.error("lang refresh", e); }
});
