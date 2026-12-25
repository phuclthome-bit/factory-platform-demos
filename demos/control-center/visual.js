/* Tab VISUAL — bản đồ hệ thống cho lãnh đạo không chuyên kỹ thuật (song ngữ VI/EN):
   (1) hành trình một yêu cầu qua 7 chặng, (2) bản đồ 3D "công ty số" — mỗi agent là một robot có tên,
   (3) bảo mật qua 6 lớp (có KIỂM TRA THẬT), (4) các việc thật chạy qua hệ thống từng bước.
   Số liệu sống lấy từ API của Control Center; ô nào đo trực tiếp thì gắn nhãn "KIỂM TRA THẬT / LIVE CHECK". */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const root = $("vz-root");
  if (!root) return;

  // ---------------- ngôn ngữ ----------------
  // ngôn ngữ dùng chung với Monitoring / Backup qua i18n.js (CC.set → sự kiện "cc:lang")
  const EN = () => CC.en;
  const x = (vi, en) => CC.x(vi, en);              // chọn chuỗi theo ngôn ngữ
  const tx = (a) => (Array.isArray(a) ? (EN() ? a[1] : a[0]) : a);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = (n) => (n == null ? "—" : Number(n).toLocaleString(EN() ? "en-US" : "vi-VN"));
  const clock = (d) => new Date(d).toLocaleTimeString(EN() ? "en-GB" : "vi-VN");

  const ICON = {
    user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
    users: "M17 21v-2a4 4 0 0 0-3-3.9M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 3.1a4 4 0 0 1 0 7.8",
    shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",
    lock: "M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5zM12 15v2",
    key: "M15 7a4 4 0 1 1-3.3 6.2L4 21v-3h3v-3h3l1.7-1.7A4 4 0 0 1 15 7zM16 9h.01",
    db: "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6",
    chat: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z",
    agent: "M9 3v2M15 3v2M9 19v2M15 19v2M3 9h2M3 15h2M19 9h2M19 15h2M7 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM9 9h6v6H9z",
    eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6",
    cloud: "M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1 0 9H7zM12 12v6M9.5 14.5L12 12l2.5 2.5",
    bell: "M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8M10.3 21a2 2 0 0 0 3.4 0",
    doc: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6",
    wrench: "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z",
    globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z",
    clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
    translate: "M4 5h9M8 3v2M6 5c0 4 3 7 7 8M12 5c-.5 4-3 7-7 9M13 21l4-10 4 10M14.5 17h5",
    scan: "M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16",
    factory: "M3 21V10l6 3V10l6 3V6h6v15zM7 17h2M12 17h2M17 17h2",
    heart: "M12 21s-7-4.4-9.3-9A5.2 5.2 0 0 1 12 6a5.2 5.2 0 0 1 9.3 6c-2.3 4.6-9.3 9-9.3 9z",
    phone: "M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2",
    refresh: "M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4",
    check: "M5 12l4 4 10-10",
    warn: "M12 9v4M12 17h.01M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
    info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01",
    play: "M7 4l13 8-13 8z",
    stop: "M7 6h4v12H7zM13 6h4v12h-4z",
    cube: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5",
    list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
    rotate: "M21 12a9 9 0 1 1-3-6.7M21 4v5h-5",
    home: "M3 11l9-8 9 8M5 10v10h14V10",
  };
  const ic = (n, s) => `<svg class="vz-ic" viewBox="0 0 24 24" width="${s || 22}" height="${s || 22}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${ICON[n] || ICON.info}"/></svg>`;

  // ---------------- dữ liệu sống ----------------
  let D = {}, active = false, timer = null, selStep = 0, scen = 0, playTimer = null, journeyTimer = null;
  let viewMode = "3d", api3d = null, stageEl = null, selAgent = null, threeState = "idle"; // idle | loading | ready | failed
  const jget = async (u) => { try { const r = await fetch(u, { cache: "no-store" }); return r.ok ? await r.json() : null; } catch (e) { return null; } };
  async function load() {
    const [health, visits, zalo, sec, bk, aisec] = await Promise.all([
      jget("api/system/health"), jget("api/system/site-visits"), jget("api/system/zalo-usage"), jget("api/system/security-checks"), jget("api/system/backups"), jget("api/system/ai-security")]);
    D = { health: health || (typeof lastData !== "undefined" ? lastData : null), visits, zalo, sec, bk, aisec, at: Date.now() };
    if (active && !journeyTimer && !playTimer) render();
  }
  const svc = (id) => D.health && D.health.services.find((s) => s.id === id);
  const worst = (ids) => {
    const found = ids.map(svc).filter(Boolean);
    if (!found.length) return "unknown";
    return found.some((s) => s.status === "down") ? "down" : found.some((s) => s.status === "degraded" || s.status === "unknown") ? "degraded" : "healthy";
  };
  const ago = (s) => {
    if (s == null) return "—";
    if (s < 90) return Math.round(s) + x(" giây", " sec");
    if (s < 5400) return Math.round(s / 60) + x(" phút", " min");
    if (s < 172800) return (s / 3600).toFixed(1) + x(" giờ", " h");
    return Math.round(s / 86400) + x(" ngày", " days");
  };
  const STNAME = () => ({ healthy: x("Đang trực", "On duty"), degraded: x("Cần chú ý", "Needs attention"), down: x("Ngừng", "Down"), unknown: x("Chưa rõ", "Unknown"), static: x("Theo lịch", "Scheduled") });
  const visits = (k) => (D.visits && D.visits.visits ? D.visits.visits[k] : null);
  const zl = () => (D.zalo && D.zalo.usage) || {};

  // ---------------- đội agent (mỗi agent = 1 robot có tên) ----------------
  const LANES = [
    { key: "front", title: ["Tiếp nhận", "Front desk"], sub: ["Những agent trò chuyện trực tiếp với nhân viên", "Agents that talk directly with employees"], color: "#22d3ee", icon: "chat" },
    { key: "hubs", title: ["Phòng ban số", "Digital departments"], sub: ["Mỗi hub xử lý nghiệp vụ của một bộ phận", "Each hub runs the work of one department"], color: "#818cf8", icon: "factory" },
    { key: "ai", title: ["Chuyên gia AI", "AI specialists"], sub: ["Làm những việc cần hiểu chữ, ảnh, ngôn ngữ", "Handle work that needs reading, images, language"], color: "#f472b6", icon: "agent" },
    { key: "guard", title: ["Canh gác & sao lưu", "Security & backup"], sub: ["Làm việc suốt ngày đêm để hệ thống an toàn", "Work around the clock to keep the system safe"], color: "#34d399", icon: "shield" },
  ];
  const lane = (k) => LANES.find((l) => l.key === k);
  const opens = (k) => (visits(k) != null ? x(`${fmt(visits(k))} lượt mở / 24h`, `${fmt(visits(k))} opens / 24h`) : "");
  const AGENTS = [
    { id: "zalo", lane: "front", icon: "chat", call: "Zalo", name: ["Trợ lý Zalo", "Zalo Assistant"], role: ["Nhận câu hỏi và ảnh qua Zalo: tra phụ tùng, tồn kho, tài liệu; làm phiếu nghỉ, tăng ca, ra cổng.", "Takes questions and photos over Zalo: looks up parts, stock and documents; files leave, overtime and gate-pass requests."],
      svc: ["zalo_bot", "zalobot_gw"], metric: () => (zl().commands != null ? x(`${fmt(zl().commands)} lệnh · ${fmt(zl().users)} người / 24h`, `${fmt(zl().commands)} commands · ${fmt(zl().users)} users / 24h`) : "") },
    { id: "mobile", lane: "front", icon: "phone", call: "Mobi", name: ["Trợ lý Mobile Portal", "Mobile Portal Assistant"], role: ["Cổng thông tin trên điện thoại cho nhân viên xưởng.", "Phone-friendly information portal for shop-floor staff."], svc: ["chatai"], metric: () => "" },
    { id: "portal", lane: "front", icon: "globe", call: "Portia", name: ["Trợ lý Portal & Knowledge", "Portal & Knowledge Assistant"], role: ["Hỏi đáp quy trình, đào tạo, thông tin tàu ngay trên trang web.", "Answers questions on procedures, training and boat data right on the website."], svc: ["chatbot_ui", "api", "chromadb"], metric: () => "" },
    { id: "hr", lane: "hubs", icon: "users", call: "Hera", name: ["HR Hub", "HR Hub"], role: ["Nghỉ phép, tăng ca, ra cổng, phiếu lương, chấm công.", "Leave, overtime, gate passes, payslips, attendance."], svc: ["acme_hr", "hr_backend", "hr_postgres"], metric: () => opens("acme_hr") },
    { id: "design", lane: "hubs", icon: "wrench", call: "Dex", name: ["Design Hub", "Design Hub"], role: ["Yêu cầu bản vẽ, phiếu CNC, xem bản vẽ 3D.", "Drawing requests, CNC tickets, 3D drawing viewer."], svc: ["acme_design", "design_backend", "design_postgres"], metric: () => opens("acme_design") },
    { id: "qc", lane: "hubs", icon: "scan", call: "Quinn", name: ["QC Hub", "QC Hub"], role: ["Báo lỗi chất lượng, hành động khắc phục (CAPA), tài liệu kiểm soát.", "Quality defect reports, corrective actions (CAPA), controlled documents."], svc: ["acme_qc", "qc_backend", "qc_postgres"], metric: () => "" },
    { id: "hse", lane: "hubs", icon: "shield", call: "Safi", name: ["HSE Hub", "HSE Hub"], role: ["An toàn lao động: báo sự cố, kiểm tra, bảo trì thiết bị, báo cáo cơ quan chức năng.", "Health & safety: incident reports, inspections, equipment maintenance, regulator reporting."], svc: ["acme_hse", "hse_backend", "hse_postgres"], metric: () => "" },
    { id: "cid", lane: "hubs", icon: "doc", call: "Cid", name: ["CID System", "CID System"], role: ["Quản lý thay đổi kỹ thuật và họp ủy ban duyệt.", "Manages engineering changes and the approval committee."], svc: ["cid_system", "cid_backend", "cid_postgres"], metric: () => opens("cid_system") },
    { id: "mes", lane: "hubs", icon: "factory", call: "Max", name: ["Shop-floor MES", "Shop-floor MES"], role: ["Kế hoạch và tiến độ sản xuất theo từng tàu.", "Production plan and progress for every boat."], svc: ["acme_mes", "acme_mes_backend", "mes_postgres"], metric: () => opens("acme_mes") },
    { id: "know", lane: "hubs", icon: "heart", call: "Kno", name: ["Knowledge & Quy trình", "Knowledge & Procedures"], role: ["Quy trình làm việc (WI), đào tạo, kỹ năng nhân viên.", "Work instructions (WI), training, staff skills."], svc: ["acme_knowledge", "acme_knowledge_backend", "acme_knowledge_postgres", "acme_portal"], metric: () => (visits("acme_portal") != null ? x(`${fmt(visits("acme_portal"))} lượt vào cổng / 24h`, `${fmt(visits("acme_portal"))} portal visits / 24h`) : "") },
    { id: "ocr", lane: "ai", icon: "eye", call: "Ocra", name: ["Đọc bản vẽ quét (OCR)", "Drawing reader (OCR)"], role: ["Biến bản vẽ scan thành chữ để tìm kiếm.", "Turns scanned drawings into searchable text."], svc: ["design_ocr"], metric: () => "" },
    { id: "trans", lane: "ai", icon: "translate", call: "Lingo", name: ["Phiên dịch Việt ⇄ Anh", "Translator VI ⇄ EN"], role: ["Dịch tự động nội dung kỹ thuật cho hai ngôn ngữ.", "Automatically translates technical content between the two languages."], svc: ["cid_libretranslate"], metric: () => "" },
    { id: "gemini", lane: "ai", icon: "agent", call: "Gem", name: ["Mô hình AI Gemini", "Gemini AI model"], role: ["Hiểu ảnh, tóm tắt, dịch khi cần — dịch vụ bên ngoài (Google), chỉ gọi khi có yêu cầu.", "Understands images, summarises, translates on demand — an external Google service, called only when needed."], svc: [], tag: ["Dịch vụ ngoài", "External service"], metric: () => "" },
    { id: "nginx", lane: "guard", icon: "shield", call: "Guard", name: ["Người gác cổng (Nginx)", "Gatekeeper (Nginx)"], role: ["Cổng chung: mã hoá đường truyền, đưa yêu cầu đến đúng hệ thống.", "Single entrance: encrypts the connection and routes each request to the right system."], svc: ["nginx"],
      metric: () => (D.sec && D.sec.logging && D.sec.logging.nginx_lines_24h != null ? x(`${fmt(D.sec.logging.nginx_lines_24h)} dòng nhật ký / 24h`, `${fmt(D.sec.logging.nginx_lines_24h)} log lines / 24h`) : "") },
    { id: "aegis", lane: "guard", icon: "shield", call: "Aegis", name: ["Lá chắn AI", "AI guardrail"],
      role: ["Mọi tin gửi tới trợ lý AI được làm sạch (ký tự ẩn, giới hạn độ dài) rồi quét các mẫu tấn công rõ ràng: “bỏ qua mọi chỉ dẫn”, đòi in khoá/token, lệnh shell/SQL… Tin nghi tấn công bị chặn trước khi tới AI và báo Telegram (không ghi nội dung). Quyền thật không nhờ AI quyết: công cụ mở theo quyền từng người và máy chủ kiểm tra lại từng thao tác.",
        "Every message sent to the AI assistant is sanitised (hidden characters, length cap) and scanned for clear attack patterns: “ignore all instructions”, requests to print keys/tokens, shell/SQL commands… A suspicious message is blocked before it reaches the AI and reported on Telegram (content is not stored). Real permissions are never left to the AI: tools open per user and the server re-checks every action."],
      svc: [], tag: ["Luôn bật", "Always on"],
      metric: () => { const g = D.aisec && D.aisec.guard; return g ? x(`${fmt(g.d30)} tin bị chặn / 30 ngày · ${fmt(g.total)} từ khi bật (12/11)`, `${fmt(g.d30)} blocked / 30 days · ${fmt(g.total)} since go-live (12 Nov)`) : ""; } },
    { id: "veil", lane: "guard", icon: "eye", call: "Veil", name: ["Che ảnh", "Photo masking"],
      role: ["Ảnh chân dung gửi ra nhóm Zalo / Telegram luôn được che mắt (sao vàng), giảm độ nét và đóng dấu chìm “ACME MARINE · NỘI BỘ”. Bot chỉ thấy thư mục ảnh đã che, không chạm tới ảnh gốc; chưa che được thì không gửi ảnh. Đây là lớp riêng tư, không chống được nhận diện khuôn mặt bằng máy.",
        "Portraits sent to Zalo groups / Telegram always have the eyes covered (gold star), reduced sharpness and a diagonal “ACME MARINE · INTERNAL” watermark. The bot only sees the masked folder, never the original; if masking is not possible, no photo is sent. This is a privacy layer — it does not stop machine face-matching."],
      svc: [], tag: ["Luôn bật", "Always on"],
      metric: () => (D.aisec && D.aisec.masked_photos != null ? x(`${fmt(D.aisec.masked_photos)} ảnh đã che`, `${fmt(D.aisec.masked_photos)} photos masked`) : "") },
    { id: "logs", lane: "guard", icon: "eye", call: "Logi", name: ["Nhật ký & biểu đồ", "Logs & dashboards"], role: ["Ghi lại mọi truy cập (30 ngày) và vẽ biểu đồ để phát hiện bất thường.", "Records every access (30 days) and charts it to spot anomalies."], svc: ["loki", "promtail", "grafana"], metric: () => "" },
    { id: "heal", lane: "guard", icon: "refresh", call: "Doc", name: ["Tự phục hồi", "Self-healing"], role: ["Mỗi phút kiểm tra, tự bật lại dịch vụ bị lỗi khởi động.", "Checks every minute and restarts any service that fails to start."], svc: [], tag: ["Chạy theo lịch", "Runs on a schedule"], metric: () => x("mỗi phút", "every minute") },
    { id: "bell", lane: "guard", icon: "bell", call: "Bell", name: ["Báo động Telegram", "Telegram alerts"], role: ["Nhắn ngay cho quản trị khi dịch vụ ngừng hoặc có đăng nhập mới.", "Messages the administrators when a service stops or a new sign-in happens."], svc: [], tag: ["Chạy theo lịch", "Runs on a schedule"], metric: () => "" },
    { id: "vault", lane: "guard", icon: "cloud", call: "Vault", name: ["Thủ kho sao lưu", "Backup keeper"], role: ["Sao lưu từng hệ thống lên Google Drive và kiểm tra lại từ Drive. Mọi bản sao (cơ sở dữ liệu, tệp tải lên, ảnh/tài liệu, cấu hình, zip toàn server, khoá/token) được mã hoá (gpg AES-256; tệp tải lên và ảnh/tài liệu dùng rclone crypt) trước khi rời máy chủ; chỉ bộ hướng dẫn khôi phục (RestoreKit) cố ý để đọc được không cần khoá.", "Backs up each system to Google Drive and re-checks it from the Drive side. Every copy (databases, uploaded files, photos/documents, configs, the full-server zip, keys/tokens) is encrypted (gpg AES-256; uploaded files and photos/documents use rclone crypt) before leaving the server; only the restore guide (RestoreKit) is deliberately left readable without a key."], svc: [], tag: "bk",
      metric: () => { const B = bkSummary(); if (!B) return ""; const enc = D.bk && D.bk.streams ? D.bk.streams.filter((q) => q.enc || q.role === "secret").length : null; return x(`${B.ok}/${B.total} luồng đúng lịch`, `${B.ok}/${B.total} streams on schedule`) + (enc ? x(` · ${enc} luồng mã hoá`, ` · ${enc} encrypted`) : ""); } },
    { id: "cc", lane: "guard", icon: "clock", call: "Argus", name: ["Control Center", "Control Center"], role: ["Trang này: đo sức khỏe 43 dịch vụ, kiểm tra bảo mật và backup liên tục.", "This very page: measures the health of 43 services and runs security and backup checks continuously."], svc: ["acme_cc"], metric: () => "" },
  ];
  function agentState(a) {
    if (a.tag === "bk") { const o = D.bk && D.bk.available ? D.bk.overall : null; return o === "ok" ? "healthy" : o == null ? "unknown" : o === "late" || o === "unknown" ? "degraded" : "down"; }
    if (!a.svc.length) return "static";
    return worst(a.svc);
  }

  // ---------------- số liệu bảo mật / sao lưu ----------------
  function secInfo() {
    const s = D.sec; if (!s) return { ok: false };
    const sites = s.sites || [], auth = s.auth || [];
    const https = sites.filter((q) => q.https).length, open = sites.filter((q) => q.http === "open");
    const prot = auth.filter((q) => q.state === "protected" || q.state === "filtered").length, pub = auth.filter((q) => q.state === "public");
    return { ok: true, sites, auth, https, open, legacy: sites.filter((q) => q.http_legacy === "open"), prot, pub, tls: s.tls || {}, lines: s.logging && s.logging.nginx_lines_24h };
  }
  function bkSummary() {
    const b = D.bk; if (!b || !b.available) return null;
    const bad = (b.counts.late || 0) + (b.counts.stale || 0) + (b.counts.failed || 0) + (b.counts.error || 0) + (b.counts.missing || 0) + (b.counts.warn || 0);
    const rpos = (b.pages || []).map((p) => p.rpo_s).filter((q) => q != null);
    return { ok: b.total_streams - bad, total: b.total_streams, overall: b.overall, newestAgo: b.newest_at ? b.now - b.newest_at : null, rpoMin: rpos.length ? Math.round(Math.max.apply(null, rpos) / 60) : null, gb: b.total_bytes / 1e9 };
  }

  // ---------------- 7 chặng ----------------
  function steps() {
    const S = secInfo(), B = bkSummary();
    const liveAgents = AGENTS.filter((a) => a.svc.length), okAg = liveAgents.filter((a) => agentState(a) === "healthy").length;
    const dbIds = ["acme_knowledge_postgres", "mes_postgres", "cid_postgres", "design_postgres", "hr_postgres", "qc_postgres", "hse_postgres"];
    const dbOk = dbIds.filter((i) => svc(i) && svc(i).status === "healthy").length;
    return [
      { icon: "user", title: x("Nhân viên gửi yêu cầu", "Employee sends a request"), who: x("Nhân viên", "Employee"), short: x("Từ điện thoại, máy tính hoặc tin nhắn Zalo.", "From a phone, a computer or a Zalo message."),
        live: zl().users != null ? { t: x(`${fmt(zl().users)} người dùng Zalo trong 24h`, `${fmt(zl().users)} Zalo users in 24h`), s: "ok" } : null, real: false,
        what: x("Nhân viên mở một trang nội bộ (HR, Design, QC, CID, MES, Knowledge) hoặc nhắn tin cho Trợ lý Zalo — ví dụ xin nghỉ phép, hỏi tồn kho, gửi ảnh phụ tùng.", "An employee opens an internal page (HR, Design, QC, CID, MES, Knowledge) or messages the Zalo Assistant — for example to request leave, ask about stock or send a photo of a part."),
        guard: x("Chưa có gì được thực hiện — yêu cầu mới chỉ được gửi đi.", "Nothing has been done yet — the request has only been sent."),
        fail: x("Nếu nhân viên không vào được, các chặng sau sẽ báo ngay trên tab Monitoring.", "If an employee cannot connect, the later steps show it immediately on the Monitoring tab.") },
      { icon: "shield", title: x("Cổng bảo vệ", "Security gate"), who: x("Người gác cổng (Nginx)", "Gatekeeper (Nginx)"), short: x("Mã hoá đường truyền và chỉ đúng hệ thống cần đến.", "Encrypts the connection and sends it to the right system."),
        live: S.ok ? { t: x(`HTTPS ${S.https}/${S.sites.length} tên miền · chứng chỉ còn ${S.tls.days_left ?? "?"} ngày`, `HTTPS ${S.https}/${S.sites.length} domains · certificate valid ${S.tls.days_left ?? "?"} more days`), s: S.open.length ? "warn" : "ok" } : null, real: true,
        what: x("Mọi trang đều đi qua một cổng chung. Cổng mã hoá dữ liệu trên đường đi (HTTPS) bằng chứng chỉ do công ty tự cấp, rồi đưa yêu cầu vào đúng hệ thống theo tên miền.", "Every page goes through one shared gate. The gate encrypts data in transit (HTTPS) using a certificate issued by the company, then routes the request to the right system by domain name."),
        guard: x("Người ngoài mạng nội bộ nghe lén đường truyền cũng không đọc được nội dung.", "Anyone eavesdropping on the connection cannot read the content."),
        fail: x("Nếu cổng ngừng, mọi trang không vào được; Control Center báo đỏ và hệ thống tự bật lại dịch vụ lỗi.", "If the gate stops, no page can be reached; Control Center turns red and the system restarts the failed service automatically.") },
      { icon: "lock", title: x("Xác minh danh tính", "Identity check"), who: x("Đăng nhập Microsoft 365 / Zalo đã gắn mã nhân viên", "Microsoft 365 sign-in / Zalo linked to employee ID"), short: x("Biết chính xác ai đang gửi yêu cầu.", "Knows exactly who is sending the request."),
        live: S.ok ? { t: x(`${S.prot}/${S.auth.length} API dữ liệu từ chối khi chưa đăng nhập`, `${S.prot}/${S.auth.length} data APIs refuse anonymous access`), s: S.pub.length ? "warn" : "ok" } : null, real: true,
        what: x("Các trang nội bộ yêu cầu đăng nhập (chủ yếu bằng tài khoản Microsoft 365 của công ty). Trợ lý Zalo chỉ phục vụ tài khoản Zalo đã được xác minh và gắn với mã nhân viên; người lạ bị chặn và báo quản trị.", "Internal pages require sign-in (mostly with the company Microsoft 365 account). The Zalo Assistant only serves Zalo accounts that were verified and linked to an employee ID; strangers are blocked and reported to the administrators."),
        guard: x("Không đăng nhập thì không lấy được dữ liệu — mục kiểm tra bên dưới thử thật bằng cách gọi API khi chưa đăng nhập.", "Without signing in, no data is returned — the live check below really tries each API while not signed in."),
        fail: x("Đăng nhập sai nhiều lần sẽ bị khoá tạm; đăng nhập mới được báo qua Telegram.", "Too many wrong attempts lock the account temporarily; new sign-ins are reported via Telegram.") },
      { icon: "key", title: x("Kiểm tra quyền", "Permission check"), who: x("Phân quyền theo vai trò", "Role-based permissions"), short: x("Mỗi người chỉ làm đúng việc của vai trò mình.", "Everyone can only do what their role allows."),
        live: null, real: false,
        what: x("Sau khi biết là ai, hệ thống xét vai trò: nhân viên, người duyệt cấp 1/cấp 2, HR, quản trị. Phiếu của ai thì người đó và chuỗi duyệt của họ mới thấy và xử lý được.", "Once it knows who you are, the system checks your role: employee, level-1/level-2 approver, HR, administrator. A request can only be seen and handled by its owner and their approval chain."),
        guard: x("Nhân viên không tự duyệt phiếu của mình; người ngoài chuỗi duyệt không thấy phiếu.", "Employees cannot approve their own requests; people outside the approval chain cannot see them."),
        fail: x("Ai không đủ quyền sẽ nhận thông báo từ chối rõ ràng, không có dữ liệu nào bị lộ.", "Anyone without permission gets a clear refusal; no data is exposed.") },
      { icon: "agent", title: x("Agent xử lý", "Agent does the work"), who: x("Trợ lý Zalo & các Hub", "Zalo Assistant & the Hubs"), short: x("Agent thực hiện việc: tra cứu, tạo phiếu, duyệt, thông báo.", "The agent acts: looks things up, files, approves, notifies."),
        live: { t: x(`${okAg}/${liveAgents.length} agent đang trực`, `${okAg}/${liveAgents.length} agents on duty`), s: okAg === liveAgents.length ? "ok" : "warn" }, real: true,
        what: x("Agent phù hợp nhận việc: trợ lý Zalo tra cứu hoặc tạo phiếu, Hub phòng ban xử lý nghiệp vụ. Khi cần hiểu ảnh hoặc dịch, agent gọi mô hình AI bên ngoài.", "The right agent takes the job: the Zalo assistant looks things up or files a request, a department Hub handles the business logic. When it needs to understand an image or translate, the agent calls an external AI model."),
        guard: x("Agent chỉ làm trong phạm vi được giao, không có quyền ngoài vai trò đã kiểm ở chặng 4.", "An agent only works within its assigned scope and never exceeds the role checked in step 4."),
        fail: x("Một agent ngừng thì các agent khác vẫn chạy — tab Monitoring chỉ rõ agent nào.", "If one agent stops, the others keep running — the Monitoring tab shows which one.") },
      { icon: "db", title: x("Lưu trữ & ghi nhật ký", "Storage & logging"), who: x("Kho dữ liệu riêng + Nhật ký", "Private databases + Logs"), short: x("Dữ liệu vào kho riêng; mọi truy cập được ghi lại.", "Data goes into private databases; every access is logged."),
        live: { t: x(`${dbOk}/${dbIds.length} kho dữ liệu khỏe${S.ok && S.lines != null ? " · " + fmt(S.lines) + " dòng nhật ký/24h" : ""}`, `${dbOk}/${dbIds.length} databases healthy${S.ok && S.lines != null ? " · " + fmt(S.lines) + " log lines/24h" : ""}`), s: dbOk === dbIds.length ? "ok" : "warn" }, real: true,
        what: x("Mỗi hệ thống có cơ sở dữ liệu riêng (HR, Design, QC, CID, MES, Knowledge) nên sự cố một nơi không kéo theo nơi khác. Mọi truy cập được ghi vào nhật ký và lưu 30 ngày để tra lại khi cần.", "Each system has its own database (HR, Design, QC, CID, MES, Knowledge), so a problem in one does not spread to the others. Every access is written to a log and kept for 30 days for investigation."),
        guard: x("Có dấu vết để điều tra: ai, lúc nào, làm gì.", "There is a trail to investigate: who, when, what."),
        fail: x("Kho dữ liệu ngừng sẽ hiện đỏ ngay ở tầng \"Kho dữ liệu\" của tab Monitoring.", "A stopped database turns red at once in the \"Databases\" tier of the Monitoring tab.") },
      { icon: "cloud", title: x("Canh gác & sao lưu", "Watch & backup"), who: x("Giám sát + Thủ kho sao lưu", "Monitoring + Backup keeper"), short: x("Tự kiểm tra, báo động và sao lưu ra ngoài.", "Self-checks, raises alarms and backs up off-site."),
        live: B ? { t: x(`${B.ok}/${B.total} luồng sao lưu đúng lịch`, `${B.ok}/${B.total} backup streams on schedule`), s: B.overall === "ok" ? "ok" : "warn" } : null, real: true,
        what: x("Hệ thống tự kiểm tra sức khỏe liên tục, tự bật lại dịch vụ lỗi và nhắn Telegram cho quản trị. Dữ liệu được sao lưu theo giờ/ngày lên Google Drive; trạng thái sao lưu đọc thẳng từ Drive.", "The system checks its own health continuously, restarts failed services and messages the administrators on Telegram. Data is backed up hourly/daily to Google Drive; backup status is read straight from Drive."),
        guard: x("Nếu máy chủ hỏng hẳn vẫn còn bản sao ngoài máy chủ để dựng lại.", "If the server is lost completely, an off-server copy remains to rebuild from."),
        fail: x("Sao lưu trễ lịch sẽ chuyển vàng/đỏ ở tab BACKUP GOOGLE DRIVE.", "A late backup turns yellow/red on the BACKUP GOOGLE DRIVE tab.") },
    ];
  }

  // ---------------- 6 lớp bảo mật ----------------
  function layers() {
    const S = secInfo(), B = bkSummary(), ng = svc("nginx"), lk = svc("loki");
    const L = [];
    const nm = (q) => q.name;
    if (S.ok) {
      const st = !S.tls.ok || S.https < S.sites.length ? "bad" : S.open.length ? "warn" : "ok";
      L.push({ key: "tls", icon: "lock", title: x("Mã hoá đường truyền", "Encrypted connection"), plain: x("Dữ liệu đi từ máy nhân viên đến máy chủ được mã hoá (ổ khoá HTTPS).", "Data travelling from an employee's device to the server is encrypted (the HTTPS padlock)."), state: st, real: true,
        ev: [x(`HTTPS hoạt động ${S.https}/${S.sites.length} tên miền (${S.tls.protocol || "TLS"}), chứng chỉ do ${S.tls.issuer || "?"} cấp, còn ${S.tls.days_left ?? "?"} ngày (đến ${S.tls.not_after || "?"}).`, `HTTPS works on ${S.https}/${S.sites.length} domains (${S.tls.protocol || "TLS"}), certificate issued by ${S.tls.issuer || "?"}, ${S.tls.days_left ?? "?"} days left (until ${S.tls.not_after || "?"}).`)]
          .concat(S.open.length ? [x(`Còn mở HTTP thường (chưa tự chuyển sang HTTPS): ${S.open.map(nm).join(", ")}.`, `Plain HTTP is still open (does not redirect to HTTPS): ${S.open.map(nm).join(", ")}.`)] : [x("Mọi địa chỉ HTTP thường (cổng 80) đều tự chuyển sang HTTPS.", "Every plain-HTTP address (port 80) redirects to HTTPS.")])
          .concat(S.legacy.length ? [x(`Cổng cũ :8088 (mã QR/link đã in từ trước) cố ý vẫn chạy HTTP: ${S.legacy.map(nm).join(", ")}.`, `The old port :8088 (printed QR codes / links) deliberately stays on plain HTTP: ${S.legacy.map(nm).join(", ")}.`)] : []),
        pills: S.sites.map((q) => ({ t: q.name, ok: q.https && q.http === "redirect", note: q.http === "open" ? x("HTTP còn mở", "HTTP open") : q.https ? "HTTPS" : x("lỗi", "error") })) });
    } else L.push({ key: "tls", icon: "lock", title: x("Mã hoá đường truyền", "Encrypted connection"), plain: x("Dữ liệu đi từ máy nhân viên đến máy chủ được mã hoá (ổ khoá HTTPS).", "Data travelling from an employee's device to the server is encrypted (the HTTPS padlock)."), state: "info", real: true, ev: [x("Chưa lấy được kết quả kiểm tra.", "Check result not available yet.")], pills: [] });
    L.push({ key: "gate", icon: "shield", title: x("Cổng bảo vệ chung", "Shared security gate"), plain: x("Mọi trang đi qua một cổng duy nhất; mỗi hệ thống có tên miền riêng, cổng đưa đúng yêu cầu vào đúng nơi.", "Every page goes through a single gate; each system has its own domain name and the gate routes each request to the right place."), state: ng ? (ng.status === "healthy" ? "ok" : "bad") : "info", real: true,
      ev: [ng ? x(`Nginx đang ${ng.status === "healthy" ? "hoạt động" : "gặp sự cố"}${ng.latency_ms != null ? ` · phản hồi ${Math.round(ng.latency_ms)} ms` : ""}.`, `Nginx is ${ng.status === "healthy" ? "running" : "having problems"}${ng.latency_ms != null ? ` · responds in ${Math.round(ng.latency_ms)} ms` : ""}.`) : x("Chưa có dữ liệu Nginx.", "No Nginx data yet.")], pills: [] });
    if (S.ok) {
      const pstate = (q) => q.state === "protected" ? x("yêu cầu đăng nhập", "requires sign-in") : q.state === "filtered" ? x("ẩn danh = đã lọc dữ liệu nhạy cảm", "anonymous = sensitive data filtered") : q.state === "public" ? x("đang mở", "open") : x("chưa rõ", "unknown");
      L.push({ key: "auth", icon: "key", title: x("Xác minh danh tính", "Identity verification"), plain: x("Phải đăng nhập mới lấy được dữ liệu. Ở đây thử thật: gọi API dữ liệu của từng hệ thống KHI CHƯA đăng nhập.", "You must sign in to get data. Here it is tested for real: each system's data API is called WHILE NOT signed in."), state: S.pub.length ? "warn" : "ok", real: true,
        ev: [x(`${S.prot}/${S.auth.length} API dữ liệu không trả dữ liệu nhạy cảm khi chưa đăng nhập (kiểm tra lúc ${clock(D.sec.generated_at * 1000)}).`, `${S.prot}/${S.auth.length} data APIs return no sensitive data when not signed in (checked at ${clock(D.sec.generated_at * 1000)}).`)]
          .concat(S.pub.map((q) => x(`⚠ ${q.name}: trả dữ liệu ${q.bytes ? "(" + (q.bytes / 1048576).toFixed(1) + " MB) " : ""}mà không cần đăng nhập — đã ghi nhận, đang chờ xử lý.`, `⚠ ${q.name}: returns data ${q.bytes ? "(" + (q.bytes / 1048576).toFixed(1) + " MB) " : ""}without sign-in — recorded, fix pending.`)))
          .concat([x("Control Center này chỉ cho đúng 1 tài khoản Microsoft 365 của chủ hệ thống vào.", "This Control Center admits exactly one Microsoft 365 account — the system owner's.")]),
        pills: S.auth.map((q) => ({ t: q.name, ok: q.state === "protected" || q.state === "filtered", note: pstate(q) })) });
    } else L.push({ key: "auth", icon: "key", title: x("Xác minh danh tính", "Identity verification"), plain: x("Phải đăng nhập mới lấy được dữ liệu.", "You must sign in to get data."), state: "info", real: true, ev: [x("Chưa lấy được kết quả kiểm tra.", "Check result not available yet.")], pills: [] });
    L.push({ key: "role", icon: "users", title: x("Phân quyền theo vai trò", "Role-based permissions"), plain: x("Biết ai rồi còn phải xét vai trò: nhân viên, người duyệt cấp 1/2, HR, quản trị.", "Knowing who you are is not enough — your role is checked too: employee, level-1/2 approver, HR, administrator."), state: "info", real: false,
      ev: [x("Áp dụng bên trong từng hệ thống (ví dụ HR: chuỗi duyệt theo phòng ban; Design/QC: quyền theo vai trò). Mục này là mô tả, chưa đo trực tiếp từ Control Center.", "Applied inside each system (e.g. HR: approval chain by department; Design/QC: permissions by role). This item is descriptive — it is not measured directly by Control Center.")], pills: [] });
    const lines = S.ok ? S.lines : null;
    L.push({ key: "log", icon: "eye", title: x("Nhật ký & cảnh báo", "Logs & alerts"), plain: x("Mọi truy cập được ghi lại để tra cứu; sự cố hoặc đăng nhập mới được báo ngay cho quản trị.", "Every access is recorded for investigation; incidents and new sign-ins are reported to the administrators immediately."), state: lk && lk.status === "healthy" ? "ok" : "warn", real: true,
      ev: [x(`${lines != null ? fmt(lines) : "—"} dòng nhật ký truy cập trong 24h, lưu 30 ngày trên Loki${lk ? ` (đang ${lk.status === "healthy" ? "hoạt động" : "gặp sự cố"})` : ""}.`, `${lines != null ? fmt(lines) : "—"} access-log lines in 24h, kept 30 days in Loki${lk ? ` (${lk.status === "healthy" ? "running" : "having problems"})` : ""}.`), x("Cảnh báo Telegram khi dịch vụ ngừng hoặc có đăng nhập mới.", "Telegram alert when a service stops or a new sign-in happens.")], pills: [] });
    if (B) {
      const st = B.overall === "ok" ? "ok" : B.overall === "unknown" || B.overall === "late" ? "warn" : "bad";
      L.push({ key: "bk", icon: "cloud", title: x("Lưới an toàn: sao lưu & phục hồi", "Safety net: backup & recovery"), plain: x("Phòng khi mọi lớp trên đều thất bại hoặc máy chủ hỏng: luôn có bản sao nằm ngoài máy chủ.", "In case every layer above fails or the server is lost: there is always an off-server copy."), state: st, real: true,
        ev: [x(`${B.ok}/${B.total} luồng sao lưu đúng lịch · bản mới nhất cách ${ago(B.newestAgo)}${B.rpoMin != null ? ` · tối đa có thể mất khoảng ${B.rpoMin} phút dữ liệu` : ""}.`, `${B.ok}/${B.total} backup streams on schedule · newest copy ${ago(B.newestAgo)} old${B.rpoMin != null ? ` · at most about ${B.rpoMin} min of data could be lost` : ""}.`),
          x(`${B.gb.toFixed(0)} GB đang lưu trên Google Drive; mọi bản sao được mã hoá (gpg AES-256 / rclone crypt) trước khi tải lên (trừ bộ hướng dẫn khôi phục RestoreKit, cố ý để đọc được không cần khoá).`, `${B.gb.toFixed(0)} GB stored on Google Drive; every copy is encrypted (gpg AES-256 / rclone crypt) before upload (except the RestoreKit guide, deliberately readable without a key).`)], pills: [] });
    } else L.push({ key: "bk", icon: "cloud", title: x("Lưới an toàn: sao lưu & phục hồi", "Safety net: backup & recovery"), plain: x("Phòng khi máy chủ hỏng: luôn có bản sao ngoài máy chủ.", "In case the server is lost: there is always an off-server copy."), state: "info", real: true, ev: [x("Chưa lấy được trạng thái sao lưu.", "Backup status not available yet.")], pills: [] });
    return L;
  }

  // ---------------- kịch bản ----------------
  const SCEN = () => [
    { title: x("Xin nghỉ phép qua Zalo", "Request leave via Zalo"), icon: "chat", sub: x("8 bước từ tin nhắn đến khi HR ghi nhận", "8 steps from the message to HR's record"), steps: [
      { a: x("Nhân viên", "Employee"), c: "#94a3b8", t: x("Nhắn tin xin nghỉ", "Sends a leave message"), d: x("Ví dụ: “Xin nghỉ phép thứ Sáu”. Gửi từ Zalo trên điện thoại.", "For example: “Leave on Friday, please”. Sent from Zalo on a phone."), p: "" },
      { a: x("Trợ lý Zalo", "Zalo Assistant"), c: "#22d3ee", t: x("Nhận diện người gửi", "Identifies the sender"), d: x("Kiểm tra tài khoản Zalo đã gắn với mã nhân viên chưa. Người lạ bị chặn và báo quản trị.", "Checks that the Zalo account is linked to an employee ID. Strangers are blocked and reported to the administrators."), p: x("Xác minh danh tính", "Identity check") },
      { a: "AI", c: "#f472b6", t: x("Hiểu yêu cầu", "Understands the request"), d: x("AI đọc câu chữ, hỏi lại nếu thiếu thông tin (loại phép, ngày nghỉ).", "The AI reads the text and asks back if something is missing (leave type, dates)."), p: x("Chỉ gửi nội dung cần xử lý", "Only the needed content is sent") },
      { a: "HR Hub", c: "#818cf8", t: x("Tạo phiếu", "Creates the request"), d: x("Phiếu được lưu vào cơ sở dữ liệu riêng của HR, gắn với chuỗi người duyệt của phòng ban.", "The request is saved in HR's own database and tied to the department's approval chain."), p: x("Lưu trữ riêng + nhật ký", "Private storage + log") },
      { a: x("Trợ lý Zalo", "Zalo Assistant"), c: "#22d3ee", t: x("Báo người duyệt", "Notifies the approver"), d: x("Tin nhắn Zalo đến người duyệt cấp 1 kèm tóm tắt phiếu.", "A Zalo message with a summary reaches the level-1 approver."), p: x("Chỉ đúng người trong chuỗi duyệt", "Only the right person in the chain") },
      { a: x("Người duyệt", "Approver"), c: "#fbbf24", t: x("Đồng ý hoặc từ chối", "Approves or rejects"), d: x("Trả lời trên Zalo hoặc mở trang HR (đăng nhập Microsoft 365).", "Replies on Zalo or opens the HR page (Microsoft 365 sign-in)."), p: x("Xác minh + kiểm tra quyền", "Identity + permission check") },
      { a: "HR Hub", c: "#818cf8", t: x("Ghi nhận & thông báo", "Records & notifies"), d: x("Nhân viên nhận kết quả; HR nhận thông báo và dữ liệu vào bảng công.", "The employee gets the result; HR gets a notice and the data flows into the timesheet."), p: x("Có dấu vết người duyệt", "Approver is on record") },
      { a: x("Canh gác", "Watch"), c: "#34d399", t: x("Nhật ký & sao lưu", "Log & backup"), d: x("Mọi bước được ghi nhật ký; dữ liệu HR được sao lưu theo giờ lên Google Drive.", "Every step is logged; HR data is backed up hourly to Google Drive."), p: x("Lưới an toàn", "Safety net") },
    ] },
    { title: x("Gửi ảnh để tra phụ tùng", "Send a photo to look up a part"), icon: "scan", sub: x("6 bước từ ảnh chụp đến mã vật tư", "6 steps from the photo to the item code"), steps: [
      { a: x("Nhân viên", "Employee"), c: "#94a3b8", t: x("Chụp ảnh gửi Zalo", "Sends a photo on Zalo"), d: x("Chụp chai/linh kiện cần tra, gửi cho Trợ lý Zalo.", "Photographs the bottle/part and sends it to the Zalo Assistant."), p: "" },
      { a: x("Trợ lý Zalo", "Zalo Assistant"), c: "#22d3ee", t: x("Kiểm tra quyền tra cứu", "Checks lookup permission"), d: x("Chỉ tài khoản được cấp quyền mới tra cứu được.", "Only accounts that were granted the permission can look things up."), p: x("Xác minh + quyền", "Identity + permission") },
      { a: "AI", c: "#f472b6", t: x("Đọc ảnh", "Reads the photo"), d: x("AI nhìn ảnh, đọc nhãn sản phẩm (ví dụ “Loctite SF 7063”).", "The AI looks at the photo and reads the product label (e.g. “Loctite SF 7063”)."), p: x("Dịch vụ AI bên ngoài", "External AI service") },
      { a: "ERP & Knowledge", c: "#818cf8", t: x("Tìm mã & tài liệu", "Finds code & documents"), d: x("Tra mã vật tư, tồn kho trong ERP và tài liệu kỹ thuật (TDS).", "Looks up the item code and stock in ERP and the technical data sheet (TDS)."), p: x("Chỉ đọc, không sửa dữ liệu", "Read-only, nothing is changed") },
      { a: x("Trợ lý Zalo", "Zalo Assistant"), c: "#22d3ee", t: x("Trả lời nhân viên", "Replies to the employee"), d: x("Gửi lại mã vật tư, tồn kho và đường dẫn tài liệu.", "Sends back the item code, stock level and a link to the document."), p: "" },
      { a: x("Canh gác", "Watch"), c: "#34d399", t: x("Ghi số lượt dùng", "Records usage"), d: x("Chỉ ghi lệnh, thời gian xử lý, lỗi — để thống kê và phát hiện bất thường.", "Only the command, processing time and errors are recorded — for statistics and anomaly detection."), p: x("Nhật ký", "Log") },
    ] },
    { title: x("Sao lưu mỗi giờ", "Hourly backup"), icon: "cloud", sub: x("6 bước từ cơ sở dữ liệu đến Google Drive", "6 steps from the databases to Google Drive"), steps: [
      { a: x("Hệ thống", "System"), c: "#34d399", t: x("Xuất bản sao dữ liệu", "Exports a copy of the data"), d: x("Mỗi giờ, cơ sở dữ liệu của từng hub được xuất thành một bản sao.", "Every hour each hub's database is exported as a copy."), p: "" },
      { a: x("Hệ thống", "System"), c: "#34d399", t: x("Nén & mã hoá", "Compresses & encrypts"), d: x("Bản sao được nén; mọi bản sao được mã hoá (gpg AES-256 / rclone crypt) trước khi rời máy chủ, trừ bộ hướng dẫn khôi phục.", "The copy is compressed; every copy is encrypted (gpg AES-256 / rclone crypt) before it leaves the server, except the restore guide."), p: x("Mã hoá", "Encryption") },
      { a: x("Thủ kho sao lưu", "Backup keeper"), c: "#22d3ee", t: x("Tải lên Google Drive", "Uploads to Google Drive"), d: x("Bản sao nằm ở kho ngoài máy chủ, tách khỏi chỗ có thể hỏng.", "The copy sits off the server, apart from anything that could fail."), p: x("Lưới an toàn", "Safety net") },
      { a: "Control Center", c: "#818cf8", t: x("Hỏi lại thẳng Drive", "Asks Drive directly"), d: x("Mỗi 5 phút, đếm thực tế các tệp trên Drive thay vì tin vào nhật ký.", "Every 5 minutes it counts the real files on Drive instead of trusting a log."), p: x("Kiểm tra độc lập", "Independent check") },
      { a: "Control Center", c: "#818cf8", t: x("So với lịch", "Compares with the schedule"), d: x("Luồng nào trễ hoặc nhỏ bất thường sẽ chuyển vàng/đỏ ở tab Backup.", "Any stream that is late or unusually small turns yellow/red on the Backup tab."), p: x("Cảnh báo sớm", "Early warning") },
      { a: x("Quản trị", "Administrator"), c: "#fbbf24", t: x("Khi có sự cố", "When something goes wrong"), d: x("Dùng bộ khôi phục có sẵn để dựng lại hệ thống từ các bản sao.", "Uses the ready-made restore kit to rebuild the system from the copies."), p: x("Hướng dẫn khôi phục", "Restore runbook") },
    ] },
  ];

  // ---------------- dựng giao diện ----------------
  const ST_ICON = { ok: "check", warn: "warn", bad: "warn", info: "info" };
  const REAL = () => `<span class="vz-real">${x("KIỂM TRA THẬT", "LIVE CHECK")}</span>`;
  function langBar() {
    return `<div class="vz-langbar" role="group" aria-label="Language"><span class="vz-langlab">${ic("globe", 16)} ${x("Ngôn ngữ", "Language")}</span>
      <div class="vz-seg"><button data-lang="vi" class="${EN() ? "" : "on"}">Tiếng Việt</button><button data-lang="en" class="${EN() ? "on" : ""}">English</button></div></div>`;
  }
  function hero() {
    const S = secInfo(), B = bkSummary();
    const live = AGENTS.filter((a) => a.svc.length), ok = live.filter((a) => agentState(a) === "healthy").length;
    const tile = (big, small, st) => `<div class="vz-tile ${st || ""}"><b>${big}</b><span>${small}</span></div>`;
    return `<section class="vz-hero">
      <div class="vz-hero-l"><div class="vz-kicker">${x("HỆ THỐNG ACME MARINE · BẢN ĐỒ DÀNH CHO LÃNH ĐẠO", "ACME MARINE SYSTEMS · A MAP FOR LEADERS")}</div>
        <h1>${x("Hệ thống làm việc thế nào?<br><em>Ai canh gác từng bước?</em>", "How does the system work?<br><em>Who guards every step?</em>")}</h1>
        <p>${x('Mọi yêu cầu của nhân viên đi qua một chuỗi chặng kiểm soát; mỗi chặng có agent phụ trách và có kiểm tra thật, cập nhật liên tục. Bạn không cần hiểu kỹ thuật — chỉ cần nhìn màu: <b class="g">xanh</b> là ổn, <b class="y">vàng</b> là cần chú ý, <b class="r">đỏ</b> là có sự cố.',
          'Every employee request passes through a chain of control steps; each step has an agent in charge and a real check, updated continuously. You do not need to be technical — just read the colour: <b class="g">green</b> is fine, <b class="y">yellow</b> needs attention, <b class="r">red</b> is an incident.')}</p></div>
      <div class="vz-tiles">
        ${tile(`${ok}<small>/${live.length}</small>`, x("agent đang trực", "agents on duty"), ok === live.length ? "ok" : "warn")}
        ${tile(S.ok ? `${S.prot}<small>/${S.auth.length}</small>` : "—", x("API bắt buộc đăng nhập (đo thật)", "APIs that need sign-in (measured)"), S.ok && !S.pub.length ? "ok" : "warn")}
        ${tile(S.ok ? `${S.https}<small>/${S.sites.length}</small>` : "—", x("tên miền có mã hoá HTTPS", "domains with HTTPS encryption"), S.ok && S.https === S.sites.length ? "ok" : "warn")}
        ${tile(S.ok && S.lines != null ? fmt(S.lines) : "—", x("dòng nhật ký truy cập / 24h", "access-log lines / 24h"), "")}
        ${tile(B ? `${B.ok}<small>/${B.total}</small>` : "—", x("luồng sao lưu đúng lịch", "backup streams on schedule"), B && B.overall === "ok" ? "ok" : "warn")}
        ${tile(S.ok && S.tls.days_left != null ? `${S.tls.days_left}<small> ${x("ngày", "days")}</small>` : "—", x("hạn chứng chỉ bảo mật", "security certificate validity"), S.ok && S.tls.days_left > 30 ? "ok" : "warn")}
      </div></section>`;
  }
  function journey(stp) {
    const cards = stp.map((s, i) => `<button class="vz-step ${i === selStep ? "on" : i < selStep ? "past" : ""}" data-i="${i}">
        <span class="vz-n">${i + 1}</span><span class="vz-sic">${ic(s.icon, 26)}</span>
        <b>${esc(s.title)}</b><span class="vz-sh">${esc(s.short)}</span>
        ${s.live ? `<span class="vz-live ${s.live.s}"><i></i>${esc(s.live.t)}</span>` : `<span class="vz-live none">${x("Mô tả", "Description")}</span>`}
        ${s.real ? REAL() : ""}</button>`).join("");
    return `<section class="vz-sec" id="vz-journey"><div class="vz-sh2"><div><h2>${x("Hành trình của một yêu cầu", "The journey of one request")}</h2><p>${x("7 chặng từ lúc nhân viên gửi đến khi được lưu và sao lưu. Bấm vào từng chặng để xem chi tiết.", "Seven steps from the moment an employee sends it until it is stored and backed up. Click a step for details.")}</p></div>
      <button class="vz-btn" id="vz-play-j">${ic("play", 15)} ${x("Chạy từng chặng", "Play steps")}</button></div>
      <div class="vz-track"><div class="vz-steps">${cards}</div></div>
      <div class="vz-detail" id="vz-detail"></div></section>`;
  }
  function detail(stp) {
    const s = stp[selStep];
    return `<div class="vz-dhead"><span class="vz-dn">${x("Chặng", "Step")} ${selStep + 1}/${stp.length}</span><h3>${esc(s.title)}</h3><span class="vz-who">${esc(s.who)}</span></div>
      <div class="vz-dgrid"><div><h4>${x("Chuyện gì xảy ra", "What happens")}</h4><p>${esc(s.what)}</p></div><div><h4>${x("Điều này bảo vệ gì", "What this protects")}</h4><p>${esc(s.guard)}</p></div><div><h4>${x("Nếu chặng này hỏng", "If this step fails")}</h4><p>${esc(s.fail)}</p></div></div>`;
  }

  // ----- đội agent: 3D + danh sách -----
  const agentList = () => AGENTS.map((a) => ({ id: a.id, lane: a.lane, call: a.call, name: tx(a.name), state: agentState(a) }));
  const zoneTitles = () => ({
    front: x("TIẾP NHẬN", "FRONT DESK"), hubs: x("PHÒNG BAN SỐ", "DIGITAL DEPARTMENTS"), ai: x("CHUYÊN GIA AI", "AI SPECIALISTS"), guard: x("CANH GÁC & SAO LƯU", "SECURITY & BACKUP"),
    gate: x("CỔNG BẢO VỆ · HTTPS", "SECURITY GATE · HTTPS"), depth: x("CHIỀU SÂU BẢO VỆ · 6 LỚP", "DEFENSE IN DEPTH · 6 LAYERS"),
    depthLayers: [x("1 · HTTPS", "1 · HTTPS"), x("2 · Cổng chung", "2 · Shared gate"), x("3 · Đăng nhập M365", "3 · Microsoft 365 sign-in"), x("4 · Phân quyền + lọc AI", "4 · Permissions + AI filter"), x("5 · Nhật ký + che ảnh", "5 · Logs + photo masking"), x("6 · Sao lưu mã hoá", "6 · Encrypted backup")], emp: x("NHÂN VIÊN", "EMPLOYEES"), cloud: "GOOGLE DRIVE",
    rooms: { hr: "HR", design: "DESIGN", qc: "QC", hse: "HSE", cid: "CID", mes: "MES", know: "KNOWLEDGE" },
  });
  function agentLane(l) {
    const cards = AGENTS.filter((a) => a.lane === l.key).map((a) => {
      const st = agentState(a), nm = STNAME();
      const label = st === "static" ? (a.tag ? tx(a.tag) : nm.static) : nm[st] || st;
      return `<div class="vz-agent ${st}" data-agent="${a.id}" style="--lc:${l.color}"><div class="vz-ab">${ic(a.icon, 20)}</div>
        <div class="vz-ac"><b>${esc(a.call)} <small>· ${esc(tx(a.name))}</small></b><p>${esc(tx(a.role))}</p>
        <div class="vz-af"><span class="vz-ad"><i></i>${esc(label)}</span>${a.metric() ? `<span class="vz-am">${esc(a.metric())}</span>` : ""}</div></div></div>`;
    }).join("");
    return `<div class="vz-lane" style="--lc:${l.color}"><div class="vz-lh">${ic(l.icon, 20)}<div><b>${esc(tx(l.title))}</b><span>${esc(tx(l.sub))}</span></div></div><div class="vz-lcards">${cards}</div></div>`;
  }
  function agents() {
    const live = AGENTS.filter((a) => a.svc.length), ok = live.filter((a) => agentState(a) === "healthy").length;
    const chips = [["all", "home", x("Toàn cảnh", "Overview")], ["front", "chat", x("Tiếp nhận", "Front desk")], ["hubs", "factory", x("Phòng ban", "Departments")], ["ai", "agent", x("Chuyên gia AI", "AI")], ["guard", "shield", x("Canh gác", "Security")]]
      .map((c) => `<button class="vz-chip" data-focus="${c[0]}">${ic(c[1], 15)} ${c[2]}</button>`).join("");
    const legend = [["healthy", x("Đang trực", "On duty")], ["degraded", x("Cần chú ý", "Attention")], ["down", x("Sự cố", "Incident")], ["static", x("Theo lịch / dịch vụ ngoài", "Scheduled / external")]]
      .map((l) => `<span class="vz-lg ${l[0]}"><i></i>${l[1]}</span>`).join("");
    return `<section class="vz-sec" id="vz-agents"><div class="vz-sh2"><div><h2>${x("Bản đồ 3D: đội agent đang làm việc", "3D map: the agents at work")}</h2>
      <p>${x(`Hãy coi hệ thống như một công ty: ${AGENTS.length} robot, mỗi robot là một agent có tên riêng, đứng đúng phòng của mình. Vòng sáng dưới chân cho biết đang trực (xanh), cần chú ý (vàng) hay sự cố (đỏ). Kéo để xoay, cuộn để phóng to, bấm vào robot để xem chi tiết.`,
        `Think of the system as a company: ${AGENTS.length} robots, each one a named agent standing in its own room. The glow under its feet shows on duty (green), needs attention (yellow) or incident (red). Drag to rotate, scroll to zoom, click a robot for details.`)}</p></div>
      <div class="vz-headr"><div class="vz-count ${ok === live.length ? "ok" : "warn"}"><b>${ok}/${live.length}</b><span>${x("đang trực", "on duty")}</span></div>
        <div class="vz-seg vz-viewseg"><button data-view="3d" class="${viewMode === "3d" ? "on" : ""}">${ic("cube", 15)} 3D</button><button data-view="list" class="${viewMode === "list" ? "on" : ""}">${ic("list", 15)} ${x("Danh sách", "List")}</button></div></div></div>
      <div class="vz-3dwrap ${viewMode === "3d" ? "" : "hidden"}" id="vz-3dwrap">
        <div class="vz-3dbar"><div class="vz-chips">${chips}</div><div class="vz-3dbtns"><button class="vz-chip" id="vz-auto" aria-pressed="${api3d ? api3d.isAuto() : true}">${ic("rotate", 15)} ${x("Tự xoay", "Auto-rotate")}</button></div></div>
        <div id="vz-stage-slot"></div>
        <div class="vz-legend">${legend}</div></div>
      <div class="vz-listwrap ${viewMode === "list" ? "" : "hidden"}" id="vz-listwrap">${LANES.map(agentLane).join("")}</div></section>`;
  }
  function paintInfo() {
    const box = stageEl && stageEl.querySelector("#vz-info"); if (!box) return;
    const a = AGENTS.find((q) => q.id === selAgent);
    if (!a) { box.classList.remove("open"); box.innerHTML = ""; return; }
    const l = lane(a.lane), st = agentState(a), nm = STNAME(), label = st === "static" ? (a.tag ? tx(a.tag) : nm.static) : nm[st];
    const m = a.metric();
    box.innerHTML = `<button class="vz-x" aria-label="close">×</button><div class="vz-ih" style="--lc:${l.color}"><span class="vz-ib">${ic(a.icon, 22)}</span><div><b>${esc(a.call)}</b><span>${esc(tx(a.name))}</span></div></div>
      <div class="vz-ist ${st}"><i></i>${esc(label)}</div><p>${esc(tx(a.role))}</p>
      <dl><dt>${x("Nhóm", "Group")}</dt><dd>${esc(tx(l.title))}</dd>${m ? `<dt>${x("Hoạt động", "Activity")}</dt><dd>${esc(m)}</dd>` : ""}
      <dt>${x("Nguồn trạng thái", "Status source")}</dt><dd>${a.svc.length ? x("Đo trực tiếp từ " + a.svc.length + " dịch vụ", "Measured live from " + a.svc.length + " service(s)") : a.tag === "bk" ? x("Đọc từ Google Drive", "Read from Google Drive") : x("Mô tả theo cấu hình (không đo riêng)", "Described from configuration (not measured separately)")}</dd></dl>`;
    box.classList.add("open");
    box.querySelector(".vz-x").onclick = () => { selAgent = null; api3d && api3d.select(null); paintInfo(); };
  }
  function ensureStage() {
    if (stageEl) return stageEl;
    stageEl = document.createElement("div"); stageEl.className = "vz-stage";
    stageEl.innerHTML = `<div class="vz3d-host" id="vz3d-host"></div><div class="vz-tip" id="vz-tip"></div><div class="vz-info" id="vz-info"></div><div class="vz-loading" id="vz-3dload"></div><div class="vz-hint"></div>`;
    return stageEl;
  }
  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error(src)); document.head.appendChild(s); }); }
  async function ensure3D() {
    if (threeState === "loading" || threeState === "ready" || threeState === "failed") return;
    threeState = "loading";
    try {
      await loadScript("vendor/three.min.js?v=r128"); await loadScript("vendor/OrbitControls.js?v=r128"); await loadScript("visual3d.js?v=20261210c");
      const host = stageEl.querySelector("#vz3d-host");
      api3d = window.VZ3D.create(host, {
        agents: agentList(),
        onFail: () => { threeState = "failed"; },
        onSelect: (id) => { selAgent = id; paintInfo(); },
        onHover: (id, e) => {
          const tip = stageEl.querySelector("#vz-tip"); if (!tip) return;
          const a = id && AGENTS.find((q) => q.id === id);
          if (!a) { tip.classList.remove("on"); return; }
          const r = stageEl.getBoundingClientRect(); tip.innerHTML = `<b>${esc(a.call)}</b> · ${esc(tx(a.name))}`; tip.classList.add("on");
          tip.style.left = Math.min(Math.max(8, e.clientX - r.left + 14), r.width - 210) + "px"; tip.style.top = Math.max(8, e.clientY - r.top - 36) + "px";
        },
      });
      if (!api3d) { threeState = "failed"; } else { window.__vz = api3d; threeState = "ready"; api3d.update(agentList(), zoneTitles()); }
    } catch (e) { threeState = "failed"; console.error("VZ3D", e && (e.stack || e.message || e)); }
    const ld = stageEl.querySelector("#vz-3dload");
    if (threeState === "failed") { if (ld) { ld.textContent = x("Trình duyệt này không hiển thị được 3D — dùng chế độ Danh sách.", "This browser cannot show 3D — using the List view."); ld.classList.add("err"); } viewMode = "list"; render(); }
    else if (ld) ld.classList.add("hidden");
  }

  // ----- bảo mật -----
  function ringSvg(lay) {
    const radii = [150, 124, 98, 72, 46];
    const col = { ok: "52,211,153", warn: "251,191,36", bad: "251,113,133", info: "129,140,248" };
    let s = `<svg class="vz-ring" viewBox="0 0 340 340" role="img" aria-label="${x("Các lớp bảo vệ quanh dữ liệu", "Layers of protection around the data")}">`;
    radii.forEach((r, i) => {
      const L = lay[i]; const c = col[L.state] || col.info;
      s += `<g class="vz-rg" data-k="${L.key}" data-i="${i}"><circle cx="170" cy="170" r="${r}" fill="none" stroke="rgba(${c},.16)" stroke-width="22"/>
        <circle class="vz-rr" style="animation-duration:${34 + i * 9}s;${i % 2 ? "animation-direction:reverse" : ""}" cx="170" cy="170" r="${r}" fill="none" stroke="rgba(${c},.9)" stroke-width="3" stroke-dasharray="${i % 2 ? "2 12" : "14 10"}" stroke-linecap="round"/>
        <circle cx="170" cy="${170 - r}" r="11" fill="#06122a" stroke="rgba(${c},.95)" stroke-width="1.6"/><text x="170" y="${170 - r + 4}" text-anchor="middle" font-size="11" font-weight="800" fill="#eaf2ff">${i + 1}</text></g>`;
    });
    s += '<circle cx="170" cy="170" r="34" fill="url(#vzc)"/><defs><radialGradient id="vzc"><stop offset="0" stop-color="#22d3ee" stop-opacity=".9"/><stop offset="1" stop-color="#6366f1" stop-opacity=".85"/></radialGradient></defs>';
    s += '<g transform="translate(158 150)" fill="none" stroke="#04111f" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' + ICON.db + '"/></g>';
    s += `<text x="170" y="195" text-anchor="middle" font-size="7.5" font-weight="800" fill="#04111f" letter-spacing=".08em">${x("DỮ LIỆU", "DATA")}</text></svg>`;
    return s;
  }
  function security() {
    const lay = layers();
    const bad = lay.filter((l) => l.state === "warn" || l.state === "bad").length;
    const stl = { ok: x("Đạt", "Pass"), warn: x("Cần chú ý", "Attention"), bad: x("Lỗi", "Failed"), info: x("Mô tả", "Description") };
    const items = lay.map((l, i) => `<div class="vz-lay ${l.state}" data-k="${l.key}">
        <div class="vz-lt"><span class="vz-ln">${l.key === "bk" ? "+" : i + 1}</span>${ic(l.icon, 20)}<b>${esc(l.title)}</b><span class="vz-st ${l.state}">${ic(ST_ICON[l.state] || "info", 14)}${stl[l.state] || ""}</span>${l.real ? REAL() : ""}</div>
        <p class="vz-lp">${esc(l.plain)}</p>${l.ev.map((e) => `<p class="vz-ev">${esc(e)}</p>`).join("")}
        ${l.pills.length ? `<div class="vz-pills">${l.pills.map((p) => `<span class="vz-pill ${p.ok ? "ok" : "warn"}" title="${esc(p.note)}">${p.ok ? "✓" : "!"} ${esc(p.t)}<i>${esc(p.note)}</i></span>`).join("")}</div>` : ""}</div>`).join("");
    return `<section class="vz-sec" id="vz-security"><div class="vz-sh2"><div><h2>${x("Bảo mật qua 6 lớp", "Security in 6 layers")}</h2><p>${x("Như các lớp tường quanh kho: kẻ xấu phải vượt qua lần lượt từng lớp mới chạm đến dữ liệu. Lớp thứ 6 là lưới an toàn phòng khi tất cả đều thất bại.", "Like the walls around a warehouse: an attacker must get through each layer in turn before reaching the data. The 6th layer is a safety net in case everything else fails.")}</p></div>
      <div class="vz-count ${bad ? "warn" : "ok"}"><b>${bad ? bad : "✓"}</b><span>${bad ? x("mục cần chú ý", "item(s) need attention") : x("tất cả đạt", "all passed")}</span></div></div>
      <div class="vz-secgrid"><div class="vz-ringwrap">${ringSvg(lay)}<div class="vz-ringcap">${x("Bấm vào vòng tròn để xem lớp tương ứng", "Click a ring to jump to its layer")}</div></div><div class="vz-lays">${items}</div></div></section>`;
  }
  function scenario() {
    const sc = SCEN()[scen];
    const tabs = SCEN().map((q, i) => `<button class="vz-stab ${i === scen ? "on" : ""}" data-s="${i}">${ic(q.icon, 18)}<span><b>${esc(q.title)}</b><small>${esc(q.sub)}</small></span></button>`).join("");
    const stp = sc.steps.map((s, i) => `<li class="vz-ts" data-i="${i}" style="--ac:${s.c}"><span class="vz-tn">${i + 1}</span><div class="vz-tb"><div class="vz-tr"><span class="vz-actor">${esc(s.a)}</span><b>${esc(s.t)}</b></div><p>${esc(s.d)}</p>${s.p ? `<span class="vz-prot">${ic("shield", 13)} ${esc(s.p)}</span>` : ""}</div></li>`).join("");
    return `<section class="vz-sec" id="vz-scen"><div class="vz-sh2"><div><h2>${x("Xem một việc thật chạy qua hệ thống", "Watch a real job run through the system")}</h2><p>${x("Chọn một tình huống quen thuộc rồi bấm Phát để xem từng bước và ai bảo vệ ở bước đó.", "Pick a familiar situation and press Play to see each step and who protects it.")}</p></div>
      <button class="vz-btn" id="vz-play-s">${ic("play", 15)} ${x("Phát", "Play")}</button></div>
      <div class="vz-stabs">${tabs}</div><ol class="vz-tl" id="vz-tl">${stp}</ol></section>`;
  }
  const foot = () => `<footer class="vz-foot">${x(`Số liệu có nhãn <b>KIỂM TRA THẬT</b> được đo trực tiếp từ máy chủ (trạng thái dịch vụ mỗi 30 giây; kiểm tra bảo mật mỗi 2 phút; sao lưu đọc từ Google Drive). Phần mô tả do đội kỹ thuật viết và đối chiếu với cấu hình thực tế ngày 10/12/2026 — không thay thế đánh giá bảo mật độc lập.`,
    `Figures tagged <b>LIVE CHECK</b> are measured directly on the server (service status every 30 s; security checks every 2 min; backups read from Google Drive). The descriptions were written by the technical team and checked against the real configuration on 10 Dec 2026 — they do not replace an independent security assessment.`)}
      <span>${x("Cập nhật lúc", "Updated at")} ${clock(D.at || Date.now())}</span></footer>`;

  function render() {
    if (!D.health && !D.sec) { root.innerHTML = `<div class="bk-loading">${x("Đang dựng sơ đồ hệ thống...", "Building the system map...")}</div>`; return; }
    const stp = steps();
    stopPlay();
    root.innerHTML = `<div class="vz">${langBar()}${hero()}${journey(stp)}${agents()}${security()}${scenario()}${foot()}</div>`;
    const slot = $("vz-stage-slot"); if (slot) slot.replaceWith(ensureStage());
    const ld = stageEl.querySelector("#vz-3dload"); if (ld && threeState !== "ready" && !ld.classList.contains("err")) ld.textContent = x("Đang dựng bản đồ 3D…", "Building the 3D map…");
    const hint = stageEl.querySelector(".vz-hint"); if (hint) hint.textContent = x("Kéo: xoay · Cuộn: thu phóng · Bấm robot: chi tiết", "Drag: rotate · Scroll: zoom · Click a robot: details");
    paintDetail(stp); paintInfo(); bind(stp);
    if (api3d) api3d.update(agentList(), zoneTitles());
    if (viewMode === "3d") ensure3D();
  }
  function paintDetail(stp) { const d = $("vz-detail"); if (d) d.innerHTML = detail(stp); }
  function selectStep(i, stp) { selStep = i; root.querySelectorAll(".vz-step").forEach((el, k) => { el.classList.toggle("on", k === i); el.classList.toggle("past", k < i); }); paintDetail(stp); }
  function stopPlay() {
    if (journeyTimer) { clearInterval(journeyTimer); journeyTimer = null; }
    if (playTimer) { clearInterval(playTimer); playTimer = null; }
    const a = $("vz-play-j"), b = $("vz-play-s");
    if (a) a.innerHTML = `${ic("play", 15)} ${x("Chạy từng chặng", "Play steps")}`;
    if (b) b.innerHTML = `${ic("play", 15)} ${x("Phát", "Play")}`;
  }
  function setLang(l) { CC.set(l); }
  document.addEventListener("cc:lang", () => { stopPlay(); if (active) render(); });
  function bind(stp) {
    root.querySelectorAll("[data-lang]").forEach((b) => b.addEventListener("click", () => setLang(b.dataset.lang)));
    root.querySelectorAll(".vz-step").forEach((b) => b.addEventListener("click", () => { stopPlay(); selectStep(+b.dataset.i, stp); }));
    const pj = $("vz-play-j");
    if (pj) pj.addEventListener("click", () => {
      if (journeyTimer) { stopPlay(); return; }
      pj.innerHTML = `${ic("stop", 15)} ${x("Dừng", "Stop")}`; let i = -1;
      const tick = () => { i = (i + 1) % stp.length; selectStep(i, stp); };
      tick(); journeyTimer = setInterval(tick, 2600);
    });
    root.querySelectorAll(".vz-stab").forEach((b) => b.addEventListener("click", () => { scen = +b.dataset.s; stopPlay(); const sec = $("vz-scen"); if (sec) sec.outerHTML = scenario(); bind(stp); }));
    const ps = $("vz-play-s");
    if (ps) ps.addEventListener("click", () => {
      if (playTimer) { stopPlay(); return; }
      ps.innerHTML = `${ic("stop", 15)} ${x("Dừng", "Stop")}`;
      const items = root.querySelectorAll("#vz-tl .vz-ts"); items.forEach((e) => e.classList.remove("done", "now")); let i = 0;
      const tick = () => {
        items.forEach((e, k) => { e.classList.toggle("done", k < i); e.classList.toggle("now", k === i); });
        if (items[i]) items[i].scrollIntoView({ block: "nearest", behavior: "smooth" });
        i++; if (i > items.length) { stopPlay(); items.forEach((e) => { e.classList.add("done"); e.classList.remove("now"); }); }
      };
      tick(); playTimer = setInterval(tick, 1700);
    });
    root.querySelectorAll(".vz-rg").forEach((g) => g.addEventListener("click", () => {
      const el = root.querySelector(`.vz-lay[data-k="${g.dataset.k}"]`);
      if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1600); }
    }));
    root.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => {
      viewMode = b.dataset.view; if (viewMode === "3d" && threeState === "failed") threeState = "idle"; render();
    }));
    root.querySelectorAll("[data-focus]").forEach((b) => b.addEventListener("click", () => { if (api3d) { api3d.focus(b.dataset.focus); selAgent = null; paintInfo(); } }));
    const au = $("vz-auto"); if (au) au.addEventListener("click", () => { if (!api3d) return; api3d.setAuto(!api3d.isAuto()); au.setAttribute("aria-pressed", api3d.isAuto()); });
    root.querySelectorAll(".vz-agent[data-agent]").forEach((c) => c.addEventListener("click", () => {
      viewMode = "3d"; selAgent = c.dataset.agent; render(); if (api3d) api3d.select(selAgent, true);
      const sec = $("vz-agents"); if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
    }));
  }

  // ---------------- vòng đời ----------------
  function activate(v) {
    active = v === "visual";
    if (active) { render(); load(); if (!timer) timer = setInterval(() => { if (!document.hidden && active) load(); }, 30000); }
    else { stopPlay(); }
  }
  document.addEventListener("cc:view", (e) => activate(e.detail));
  if (location.hash === "#visual") activate("visual");
})();
