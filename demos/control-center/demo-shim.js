/* Demo shim: answers the app's /api/* calls with SYNTHETIC data so the Control Center runs on static hosting
   (GitHub Pages). Nothing here comes from a real system. Must load before app.js. Values drift a little on each
   call so the gauges and the event feed look alive. */
(function () {
  "use strict";
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const nowS = () => Date.now() / 1000;

  /* ---------- services: id, name, group, critical, deps, detail ---------- */
  const S = [
    ["nginx", "Nginx Proxy", "core", 1, [], "running"],
    ["chatbot_ui", "Chatbot UI", "core", 1, ["nginx"], "running"],
    ["api", "API Backend", "core", 1, ["nginx", "chatbot_ui"], "running"],
    ["redis", "Redis", "data", 0, ["api"], "running"],
    ["chromadb", "ChromaDB", "data", 0, ["api"], "running"],
    ["grafana", "Grafana", "observability", 0, [], "running"],
    ["loki", "Loki", "observability", 0, [], "running"],
    ["promtail", "Promtail", "observability", 0, ["loki"], "running"],
    ["acme_knowledge", "Acme Knowledge", "acme", 0, ["nginx"], "HTTP 200"],
    ["acme_portal", "Acme Portal", "acme", 0, ["nginx"], "HTTP 200"],
    ["cid_system", "CID System", "acme", 0, ["nginx"], "HTTP 200"],
    ["acme_mes", "Shop-floor MES Frontend", "acme", 0, ["nginx"], "HTTP 200"],
    ["acme_mes_backend", "Shop-floor MES Backend", "acme", 0, ["nginx"], "HTTP 200"],
    ["acme_design", "Design Hub", "acme", 0, ["nginx"], "HTTP 200"],
    ["design_backend", "Design Hub Backend", "acme", 0, ["design_postgres"], "running"],
    ["design_postgres", "Design Hub Postgres", "acme", 0, [], "running"],
    ["acme_hr", "HR Hub", "acme", 0, ["nginx"], "HTTP 200"],
    ["hr_backend", "HR Hub Backend", "acme", 0, ["hr_postgres"], "running"],
    ["hr_postgres", "HR Hub Postgres", "acme", 0, [], "running"],
    ["acme_qc", "QC Hub", "acme", 0, ["nginx"], "HTTP 200"],
    ["qc_backend", "QC Hub Backend", "acme", 0, ["qc_postgres"], "running"],
    ["qc_postgres", "QC Hub Postgres", "acme", 0, [], "running"],
    ["acme_hse", "HSE Hub", "acme", 0, ["nginx"], "HTTP 200"],
    ["hse_backend", "HSE Hub Backend", "acme", 0, ["hse_postgres"], "running"],
    ["hse_postgres", "HSE Hub Postgres", "acme", 0, [], "running"],
    ["airflow_web", "Airflow Webserver", "orchestration", 0, [], "running"],
    ["airflow_scheduler", "Airflow Scheduler", "orchestration", 0, ["airflow_web"], "running"],
    ["airflow_postgres", "Airflow Postgres", "orchestration", 0, [], "running"],
    ["homepage", "Homepage", "infra", 0, [], "running"],
    ["otel_collector", "OTel Collector", "infra", 0, [], "running"],
    ["tempo", "Tempo", "infra", 0, ["otel_collector"], "running"],
    ["acme_cc", "Control Center (this app)", "infra", 0, [], "running"],
    ["cid_postgres", "CID Postgres", "acme", 0, [], "running"],
    ["mes_postgres", "MES Postgres", "acme", 0, [], "running"],
    ["acme_knowledge_postgres", "Acme Knowledge Postgres", "acme", 0, [], "running"],
    ["acme_knowledge_backend", "Acme Knowledge Backend", "acme", 0, ["acme_knowledge_postgres"], "running"],
    ["cid_libretranslate", "CID LibreTranslate", "acme", 0, [], "running"],
    ["zalo_bot", "Zalo Bot", "zalo", 0, [], "running 3d 4h"],
    ["chatai", "Mobile Portal", "acme", 0, [], "running 3d 4h · 0 questions/24h · 0 errors"],
    ["cid_backend", "CID Backend", "acme", 0, ["nginx", "cid_postgres"], "HTTP 200"],
    ["design_ocr", "Design Hub OCR", "acme", 0, [], "running"],
    ["design_backend_demo", "Design Hub Backend (demo)", "acme", 0, ["design_postgres"], "running"],
    ["zalobot_gw", "Zalo Bot Gateway", "zalo", 0, ["zalo_bot"], "running"],
  ];
  const cores = [60, 55, 48, 70, 35, 42, 28, 51];
  function health() {
    const cs = cores.map((c, i) => (cores[i] = Math.max(5, Math.min(95, c + rnd(-8, 8)))));
    return {
      generated_at: nowS(), overall_status: "healthy", score: { percent: 100, label: "HEALTHY" },
      host: { cpu_percent: +(cs.reduce((a, b) => a + b, 0) / cs.length).toFixed(1), cpu_cores: cs.map((c) => +c.toFixed(1)),
        ram_used_gb: +rnd(12.5, 13.6).toFixed(1), ram_total_gb: 31.4, disk_used_gb: 96.2, disk_total_gb: 194.6, uptime_days: 41, uptime_hours: 6 },
      services: S.map(([id, name, group, critical, deps, detail]) => ({
        id, name, group, critical: !!critical, deps, status: "healthy", latency_ms: +rnd(2, 70).toFixed(1), detail, container: id, restarts: 0 })),
    };
  }

  /* ---------- events (log lines) ---------- */
  const paths = ["/hr-api/api/requests", "/qc-api/api/reports", "/design-api/api/requests", "/cid-api/api/health", "/mes-api/api/boats", "/hse-api/api/dashboard", "/tracking"];
  function events() {
    const t = nowS(), ev = [];
    for (let i = 0; i < 40; i++) {
      const ts = t - i * rnd(0.4, 2.2), src = pick(["nginx_proxy", "hr_backend", "qc_backend", "api_backend", "zalo_bot"]), p = pick(paths);
      const ip = "198.51.100." + Math.floor(rnd(2, 250)), d = new Date(ts * 1000).toUTCString().slice(5, 25).replace(/ /g, "/").replace("/", " ");
      const line = src === "nginx_proxy" ? `${ip} - - [${d} +0000] "GET ${p} HTTP/1.1" 200 ${Math.floor(rnd(80, 4000))} "-" "Mozilla/5.0" "-"`
        : src === "zalo_bot" ? `[bot] command handled in ${Math.floor(rnd(300, 3200))} ms`
        : `INFO:     ${ip}:${Math.floor(rnd(30000, 60000))} - "GET ${p} HTTP/1.1" 200 OK`;
      ev.push({ time: ts, source: src, line });
    }
    return { available: true, events: ev };
  }

  /* ---------- traces ---------- */
  const hex = (n) => Array.from({ length: n }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");
  const tmeta = { trace_provider: "LokiTraceProvider", is_fallback: false, live_request_count: 12,
    trace_relevant_services: [{ id: "nginx", name: "Nginx" }, { id: "chatbot_ui", name: "Chatbot UI" }, { id: "api", name: "API Backend" }, { id: "redis", name: "Redis" }, { id: "chromadb", name: "ChromaDB" }],
    loki: { status: "connected", last_success_ago_s: 0 }, capability_coverage: { proven: 1, total: 5, percent: 20 } };
  function mkTrace() {
    const id = hex(32), st = pick(["success", "success", "success", "success", "warning", "error"]), dur = +rnd(1, 90).toFixed(2), path = pick(paths);
    const http = st === "error" ? 500 : st === "warning" ? 404 : 200;
    return { trace_id: id, status: st, http_status: http, method: pick(["GET", "POST"]), path, duration_ms: dur, time: nowS() - rnd(1, 600),
      start_time: new Date().toISOString(), source: "loki", coverage: { proven: 1, expected: 5 },
      spans: [{ span_id: id + "-api", parent_span_id: null, service: "api", operation: "GET " + path, start_offset_ms: 0, duration_ms: dur, status: st === "error" ? "error" : "ok" }],
      not_traced: ["nginx", "chatbot_ui", "redis", "chromadb"], not_invoked: [] };
  }
  const traceCache = {};
  function traces(status, limit) {
    let list = Array.from({ length: 30 }, mkTrace).sort((a, b) => b.time - a.time);
    list.forEach((t) => (traceCache[t.trace_id] = t));
    if (status && status !== "all") list = list.filter((t) => t.status === status);
    return { correlation_available: "partial", correlation_note: "Demo: only the API hop emits a per-request id; the other hops are known architecture, not measured per request.", ...tmeta, traces: list.slice(0, limit || 30) };
  }

  /* ---------- other system APIs ---------- */
  const sites = ["Portal", "HR Hub", "QC Hub", "HSE Hub", "Design Hub", "CID", "MES", "Knowledge"].map((name) => ({ name, https: true, http: "redirect" }));
  const auth = ["HR Hub", "QC Hub", "HSE Hub", "Design Hub", "CID", "MES"].map((name) => ({ name, state: "protected" })).concat([{ name: "Knowledge", state: "filtered" }]);

  /* ---------- backups: 11 pages, 30 streams ---------- */
  const PAGES = [
    ["knowledge", "Knowledge & Portal", "KN", "knowledge · portal", [["knowledge_db", "PostgreSQL database", "db", 3600, "14 days", 9.0e9, 338, true, "KnowledgePgBackups"], ["knowledge_up", "Uploaded files", "files", 86400, "60 days", 2.1e10, 61, true, "KnowledgeUploads"]]],
    ["cid", "CID System", "CI", "change requests", [["cid_db", "PostgreSQL database", "db", 3600, "14 days", 1.4e9, 338, true, "CidPgBackups"], ["cid_up", "Attachments", "files", 86400, "60 days", 9.5e9, 60, true, "CidUploads"]]],
    ["mes", "Shop-floor MES", "ME", "mes · schedule", [["mes_db", "PostgreSQL database", "db", 3600, "14 days", 6.0e8, 338, true, "MesPgBackups"], ["mes_sqlite", "SQLite production DB", "db", 3600, "14 days", 7.5e7, 338, true, "MesSqliteBackups"]]],
    ["design", "Design Hub", "DE", "drawings · cnc", [["design_db", "PostgreSQL database", "db", 3600, "14 days", 8.0e8, 338, true, "DesignPgBackups"], ["design_up", "Drawings and CNC files", "files", 86400, "60 days", 1.8e10, 60, true, "DesignUploads"]]],
    ["hr", "HR Hub", "HR", "hr · attendance", [["hr_db", "PostgreSQL database", "db", 3600, "14 days", 1.1e9, 338, true, "HrPgBackups"], ["hr_up", "Request photos and uploads", "files", 86400, "60 days", 4.2e9, 60, true, "HrUploads"], ["hr_core", "HR core snapshot", "db", 86400, "30 days", 3.0e8, 30, true, "HrCoreBackups"]]],
    ["qc", "QC Hub", "QC", "quality", [["qc_db", "PostgreSQL database", "db", 3600, "14 days", 9.0e8, 338, true, "QcPgBackups"], ["qc_up", "Defect photos", "files", 86400, "60 days", 2.6e10, 60, true, "QcUploads"]]],
    ["hse", "HSE Hub", "HS", "safety · maintenance", [["hse_db", "PostgreSQL database", "db", 3600, "14 days", 1.2e8, 200, true, "HsePgBackups"], ["hse_up", "Incident and repair photos", "files", 86400, "60 days", 5.0e8, 9, true, "HseUploads"]]],
    ["bot", "Assistant bot", "BO", "bot · data", [["bot_data", "Bot state and settings", "files", 86400, "30 days", 4.0e8, 30, true, "BotBackups"]]],
    ["server", "Whole server", "SV", "daily archive", [["srv_zip", "Full server archive", "files", 86400, "30 days", 1.6e11, 30, true, "ServerFullBackups"], ["srv_cfg", "Configuration and units", "files", 86400, "60 days", 3.0e8, 60, true, "ConfigBackups"], ["srv_secret", "Keys and tokens (encrypted)", "secret", 86400, "60 days", 5.0e6, 60, true, "SecretBackups"]]],
    ["assets", "Assets and documents", "AS", "pdf · photos", [["assets_files", "Asset folders", "files", 86400, "60 days", 3.4e10, 60, true, "AssetsBackups"], ["assets_pdf", "Controlled PDF library", "files", 86400, "60 days", 1.9e10, 60, true, "PdfBackups"]]],
    ["restore", "Restore kit", "RK", "runbook", [["restore_kit", "Restore runbook and scripts (plain text on purpose)", "files", 86400, "30 days", 2.0e7, 30, false, "RestoreKit"]]],
  ];
  function backups() {
    const now = Math.floor(nowS()), streams = [], pages = [];
    PAGES.forEach(([pid, name, short, hint, ss]) => {
      const ids = [];
      ss.forEach(([id, label, role, cadenceS, keep, bytes, count, enc, remote]) => {
        ids.push(id);
        const cadence = cadenceS / 60, lastAt = now - Math.floor(rnd(60, Math.min(cadenceS, 3400)));
        streams.push({ id, page: pid, label, cadence, keep, role, enc, remote, count, bytes, last: { at: lastAt, name: id + "_" + new Date(lastAt * 1000).toISOString().slice(0, 10) + (enc ? ".gpg" : ".zip"), size: Math.floor(bytes / count) },
          oldest_at: now - count * cadenceS, hours24: Array.from({ length: 24 }, () => (cadenceS <= 3600 ? 1 : 0)),
          days14: Array.from({ length: 14 }, (_, i) => ({ d: new Date((now - (13 - i) * 86400) * 1000).toISOString().slice(0, 10), n: cadenceS <= 3600 ? 24 : 1, size: Math.floor(bytes / count) })) });
      });
      pages.push({ id: pid, name, short, hint, state: "ok", rpo_s: 3600, streams: ids });
    });
    const total = streams.reduce((a, s) => a + s.bytes, 0);
    const run = (n) => ({ last: { at: now - 900, started: now - 1000, ok: true, steps: { db: { ok: true, msg: "ok" } } },
      history: Array.from({ length: n }, (_, i) => ({ at: now - (n - i) * 3600, ok: true, failed: [] })) });
    return { available: true, now, generated_at: now - 120, exporter_age_s: 120, exporter_stale: false, overall: "ok", protected_pct: 100,
      counts: { ok: streams.length, unknown: 0, late: 0, warn: 0, stale: 0, failed: 0, error: 0, missing: 0 }, total_streams: streams.length,
      total_files: streams.reduce((a, s) => a + s.count, 0), total_bytes: total, newest_at: now - 90,
      drive: { ok: true, total: 5.5e12, used: 2.8e12, free: 2.7e12, trashed: 4.9e11 }, pages, streams, issues: [],
      runs: { dbs: run(36), config: run(14) } };
  }

  const DATA = {
    "api/system/health": health,
    "api/system/events": events,
    "api/system/site-visits": () => ({ window: "24h", generated_at: nowS(), visits: { acme_portal: 1243, acme_knowledge: 310, cid_system: 188, acme_mes: 402, acme_design: 156, acme_hr: 2210 } }),
    "api/system/zalo-usage": () => ({ window: "24h", generated_at: nowS(), usage: { commands: 1288, users: 41, errors: 0, denied: 2, avg_ms: 2150 } }),
    "api/system/security-checks": () => ({ generated_at: nowS(), sites, auth, tls: { ok: true, protocol: "TLSv1.3", issuer: "Demo Internal CA", days_left: 301, not_after: "2027-10-22" }, logging: { nginx_lines_24h: 48210 } }),
    "api/system/backups": backups,
    "api/system/ai-security": () => ({ guard: { d30: 3, total: 12 }, masked_photos: 605 }),
    "api/auth/me": () => ({ email: "demo@example.com" }),
  };
  const json = (o, st) => new Response(JSON.stringify(o), { status: st || 200, headers: { "Content-Type": "application/json" } });
  const realFetch = window.fetch.bind(window);
  window.fetch = function (url, opt) {
    const raw = String(url).replace(/^\.?\//, ""), key = raw.split("?")[0];
    if (Object.prototype.hasOwnProperty.call(DATA, key)) return Promise.resolve(json(DATA[key]()));
    if (key === "api/system/flow-test") {
      const ids = ["nginx", "chatbot_ui", "api", "redis", "chromadb"];
      return Promise.resolve(json({ passed: true, failed_at: null, steps: ids.map((id) => ({ id, name: id, passed: true, status: "healthy", latency_ms: +rnd(2, 40).toFixed(1), detail: "running" })) }));
    }
    if (key === "api/traces/recent") { const q = new URLSearchParams(raw.split("?")[1] || ""); return Promise.resolve(json(traces(q.get("status"), +q.get("limit")))); }
    if (key.startsWith("api/traces/")) { const id = decodeURIComponent(key.slice(11)), t = traceCache[id]; return Promise.resolve(json(t ? { found: true, trace: t, ...tmeta } : { found: false, message: "TRACE NOT FOUND" })); }
    if (key.startsWith("api/")) return Promise.resolve(json({}, 404));
    return realFetch(url, opt);
  };
})();
