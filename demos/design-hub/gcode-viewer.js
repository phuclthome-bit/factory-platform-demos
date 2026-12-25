/* Design Hub — trình xem G-code 3D (kiểu ncviewer.com): quỹ đạo dao, mô phỏng chạy dao, hộp bao + kích thước, đo khoảng cách giữa 2 điểm.
 * Chạy hoàn toàn trên trình duyệt (file không gửi đi đâu). Cần three.js r128 (vendor/three.min.js + vendor/OrbitControls.js, tải khi mở lần đầu).
 * API: GcodeViewer.open({ title, text, lang, onClose })  ·  GcodeViewer.parse(text) (dùng để kiểm thử)  ·  GcodeViewer.ensure() → Promise (nạp three.js). */
(function (root) {
  'use strict';

  /* ═════════════════ PHÂN TÍCH G-CODE ═════════════════ */
  const RAPID_MM_MIN = 10000;  // tốc độ chạy nhanh giả định để ước tính thời gian
  const ARC_TOL = 0.02;        // sai số khi chia nhỏ cung tròn (mm)

  function SegBuf() {
    this.cap = 1 << 15; this.n = 0;
    this.p = new Float32Array(this.cap * 6); this.t = new Uint8Array(this.cap); this.l = new Uint32Array(this.cap); this.f = new Float32Array(this.cap);
  }
  SegBuf.prototype.push = function (a, b, type, line, feed) {
    if (this.n === this.cap) {
      const nc = this.cap * 2, p = new Float32Array(nc * 6), t = new Uint8Array(nc), l = new Uint32Array(nc), f = new Float32Array(nc);
      p.set(this.p); t.set(this.t); l.set(this.l); f.set(this.f); this.p = p; this.t = t; this.l = l; this.f = f; this.cap = nc;
    }
    const o = this.n * 6, p = this.p;
    p[o] = a[0]; p[o + 1] = a[1]; p[o + 2] = a[2]; p[o + 3] = b[0]; p[o + 4] = b[1]; p[o + 5] = b[2];
    this.t[this.n] = type; this.l[this.n] = line; this.f[this.n] = feed; this.n++;
  };

  /** Điểm trên cung G2/G3 (bỏ điểm đầu), toạ độ chương trình. plane: 17=XY 18=ZX 19=YZ; off=[I,J,K] tăng dần so với điểm đầu; R tuỳ chọn. */
  function arcPoints(p0, p1, plane, cw, off, R) {
    const ax = plane === 17 ? [0, 1, 2] : plane === 18 ? [2, 0, 1] : [1, 2, 0];
    const ia = ax[0], ib = ax[1], ic = ax[2];
    const oa = plane === 17 ? off[0] : plane === 18 ? off[2] : off[1];
    const ob = plane === 17 ? off[1] : plane === 18 ? off[0] : off[2];
    const sa = p0[ia], sb = p0[ib], ea = p1[ia], eb = p1[ib];
    let ca, cb;
    if (R !== undefined && R !== null) {
      const dx = ea - sa, dy = eb - sb, d = Math.hypot(dx, dy);
      if (d < 1e-9) return null;
      const h = Math.sqrt(Math.max(0, R * R - d * d / 4)), sg = (cw ? -1 : 1) * (R > 0 ? 1 : -1);
      ca = (sa + ea) / 2 + sg * h * (-dy / d); cb = (sb + eb) / 2 + sg * h * (dx / d);
    } else { ca = sa + oa; cb = sb + ob; }
    const r = Math.hypot(sa - ca, sb - cb);
    if (!(r > 1e-9)) return null;
    const a0 = Math.atan2(sb - cb, sa - ca), a1 = Math.atan2(eb - cb, ea - ca);
    let sw = a1 - a0;
    if (cw) { if (sw >= -1e-9) sw -= 2 * Math.PI; } else { if (sw <= 1e-9) sw += 2 * Math.PI; }
    const step = Math.min(Math.PI / 6, 2 * Math.acos(Math.max(0, 1 - ARC_TOL / Math.max(r, ARC_TOL))) || Math.PI / 6);
    const n = Math.max(2, Math.min(720, Math.ceil(Math.abs(sw) / Math.max(step, 1e-3))));
    const pts = [];
    for (let i = 1; i <= n; i++) {
      if (i === n) { pts.push([p1[0], p1[1], p1[2]]); break; }
      const ang = a0 + sw * i / n, q = [0, 0, 0];
      q[ia] = ca + r * Math.cos(ang); q[ib] = cb + r * Math.sin(ang); q[ic] = p0[ic] + (p1[ic] - p0[ic]) * i / n;
      pts.push(q);
    }
    return pts;
  }

  const WORD = /([A-Z])\s*([-+]?(?:\d+\.?\d*|\.\d+))/g;

  /** Phân tích văn bản G-code → các đoạn thẳng (cung đã chia nhỏ). Bất đồng bộ từng lát để không treo trang với file lớn. onProgress(0..1) tuỳ chọn. */
  async function parse(text, onProgress) {
    const lines = String(text).split(/\r\n|\r|\n/), buf = new SegBuf();
    const warn = new Set(), tools = new Set(), toolNotes = {}, hdr = {}; let wcs = '', spMin = Infinity, spMax = 0, toolChanges = 0;
    let p = [0, 0, 0], o = [0, 0, 0], motion = 0, plane = 17, abs = true, u = 1, feed = 0, canR = null, sawG20 = false, sawG21 = false, rotary = false;
    const bAll = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }, bCut = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    let lenCut = 0, lenRapid = 0, timeMin = 0, nonG = 0, lastType = 0;
    const act = (q) => [q[0] + o[0], q[1] + o[1], q[2] + o[2]];
    const grow = (b, a) => { for (let k = 0; k < 3; k++) { if (a[k] < b.min[k]) b.min[k] = a[k]; if (a[k] > b.max[k]) b.max[k] = a[k]; } };
    const emit = (a, b, type, ln) => {
      const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (d < 1e-9) return;
      buf.push(a, b, type, ln, feed); grow(bAll, a); grow(bAll, b);
      if (type === 0) { lenRapid += d; timeMin += d / RAPID_MM_MIN; } else { lenCut += d; if (lastType !== 0) grow(bCut, a); grow(bCut, b); timeMin += d / (feed > 0 ? feed : 1000); }
      lastType = type;
    };
    for (let i = 0; i < lines.length; i++) {
      if (i % 20000 === 0 && i) { if (onProgress) onProgress(i / lines.length); await new Promise((r) => setTimeout(r, 0)); }
      let s = lines[i];
      if (s.length > 400) { nonG++; continue; }
      for (const cm of s.matchAll(/\(([^)]*)\)/g)) {  // chú thích đầu file (Mastercam): vật liệu, file gốc, ngày xuất
        const t = cm[1].trim(); let m2;
        if (!hdr.material && (m2 = /^MATERIAL\s*[-:=]\s*(.+)$/i.exec(t))) hdr.material = m2[1].replace(/\s+MM\b.*$/i, '').trim().slice(0, 80);
        else if (!hdr.partName && (m2 = /^MCAM\s*FILE\s*[-:=]\s*(.+)$/i.exec(t))) { const segs = m2[1].split(/[\\/]/).filter(Boolean), base = (segs.pop() || '').replace(/\.[A-Za-z0-9]{2,5}$/, ''); hdr.partName = base.slice(0, 100); hdr.folder = (segs.pop() || '').slice(0, 60); }
        else if (!hdr.exported && (m2 = /DATE\s*=.*?-\s*([\d./-]+)\s*TIME\s*=.*?-\s*([\d:]+)/i.exec(t))) hdr.exported = m2[1] + ' ' + m2[2];
      }
      const tn = /\(\s*T\s*(\d+)\s*[|:\-]?\s*([^)]*)\)/i.exec(s); if (tn && tn[2].trim()) toolNotes[+tn[1]] = tn[2].replace(/\s*\|\s*/g, ' | ').trim();  // Mastercam: ( T1 | 6.3 FLAT ENDMILL | H1 )
      s = s.replace(/\([^)]*\)/g, '').replace(/;.*$/, '').trim().toUpperCase();
      if (!s || s[0] === '%') continue;
      if (/[#\[]/.test(s)) { warn.add('macro'); continue; }
      const words = []; WORD.lastIndex = 0; let m;
      while ((m = WORD.exec(s))) words.push([m[1], parseFloat(m[2])]);
      if (!words.length) { nonG++; continue; }
      let g92 = false, g53 = false, home = false, hadMotion = false; const ax = {};
      for (const [c, v] of words) {
        if (c === 'G') {
          const g = Math.round(v * 10) / 10;
          if (g === 0 || g === 1 || g === 2 || g === 3) { motion = g; hadMotion = true; }
          else if (g >= 81 && g <= 89) { motion = g; hadMotion = true; }
          else if (g === 80) motion = 0.5;  // huỷ chu trình khoan: không còn chuyển động theo trục
          else if (g === 17 || g === 18 || g === 19) plane = g;
          else if (g === 20) { u = 25.4; sawG20 = true; } else if (g === 21) { u = 1; sawG21 = true; }
          else if (g === 90) abs = true; else if (g === 91) abs = false;
          else if (g === 92) g92 = true; else if (g === 53) g53 = true;
          else if (g >= 54 && g <= 59) wcs = 'G' + g;
          else if (g === 28 || g === 30) home = true;
        } else if (c === 'F') feed = v * u;
        else if (c === 'T') tools.add(Math.round(v));
        else if (c === 'S') { if (v > 0) { spMin = Math.min(spMin, v); spMax = Math.max(spMax, v); } }
        else if (c === 'M' && Math.round(v) === 6) toolChanges++;
        else if (c === 'X' || c === 'Y' || c === 'Z' || c === 'I' || c === 'J' || c === 'K' || c === 'R') ax[c] = v;
        else if ((c === 'A' || c === 'B' || c === 'C') && Math.abs(v) > 1e-9) rotary = true;  // A0 (Mastercam hay ghi) không phải trục xoay thật
      }
      if (g53 || home) continue;
      const hasAxis = ax.X !== undefined || ax.Y !== undefined || ax.Z !== undefined;
      if (g92) {
        ['X', 'Y', 'Z'].forEach((c, k) => { if (ax[c] !== undefined) { const cur = p[k] + o[k]; p[k] = ax[c] * u; o[k] = cur - p[k]; } });
        continue;
      }
      const t = p.slice();
      const setT = (c, k) => { if (ax[c] !== undefined) t[k] = abs ? ax[c] * u : p[k] + ax[c] * u; };
      if (motion >= 81 && motion <= 89) {
        if (ax.R !== undefined) canR = abs ? ax.R * u : p[2] + ax.R * u;
        if (!hasAxis) continue;
        setT('X', 0); setT('Y', 1);
        const zBot = ax.Z !== undefined ? (abs ? ax.Z * u : p[2] + ax.Z * u) : p[2], top = canR !== null ? canR : p[2];
        let cur = p.slice();
        const mv = (q, type) => { emit(act(cur), act(q), type, i + 1); cur = q; };
        if (t[0] !== cur[0] || t[1] !== cur[1]) mv([t[0], t[1], cur[2]], 0);
        if (cur[2] !== top) mv([cur[0], cur[1], top], 0);
        mv([cur[0], cur[1], zBot], 1); mv([cur[0], cur[1], top], 0);
        p = cur; continue;
      }
      if (motion !== 0 && motion !== 1 && motion !== 2 && motion !== 3) continue;
      const isArc = motion === 2 || motion === 3;
      if (!hasAxis && !(isArc && (ax.I !== undefined || ax.J !== undefined || ax.K !== undefined || ax.R !== undefined) && hadMotion)) continue;
      setT('X', 0); setT('Y', 1); setT('Z', 2);
      if (!isArc) { emit(act(p), act(t), motion === 0 ? 0 : 1, i + 1); p = t; continue; }
      const pts = arcPoints(p, t, plane, motion === 2, [(ax.I || 0) * u, (ax.J || 0) * u, (ax.K || 0) * u], ax.R !== undefined ? ax.R * u : null);
      if (!pts) { emit(act(p), act(t), 1, i + 1); p = t; warn.add('arc'); continue; }
      let cur = p;
      for (const q of pts) { emit(act(cur), act(q), 1, i + 1); cur = q; }
      p = t;
    }
    if (onProgress) onProgress(1);
    if (rotary) warn.add('rotary');
    if (nonG > lines.length * 0.5 && lines.length > 20) warn.add('nongcode');
    const feedLen = new Map(), zl = new Set();
    for (let i = 0; i < buf.n; i++) {
      if (buf.t[i] === 0) continue;
      const o = i * 6, p6 = buf.p, len = Math.hypot(p6[o + 3] - p6[o], p6[o + 4] - p6[o + 1], p6[o + 5] - p6[o + 2]), f = Math.round(buf.f[i]);
      if (f > 0) feedLen.set(f, (feedLen.get(f) || 0) + len);
      if (Math.abs(p6[o + 5] - p6[o + 2]) < 1e-6 && (Math.abs(p6[o + 3] - p6[o]) > 1e-6 || Math.abs(p6[o + 4] - p6[o + 1]) > 1e-6)) zl.add(Math.round(p6[o + 2] * 1000) / 1000);  // lớp cắt ngang (Z không đổi)
    }
    const feeds = [...feedLen].sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]);
    const zLevels = [...zl].sort((a, b) => b - a).slice(0, 12);
    const box = (b) => (b.min[0] === Infinity ? null : { min: b.min.slice(), max: b.max.slice(), size: [0, 1, 2].map((k) => b.max[k] - b.min[k]) });
    return { n: buf.n, pos: buf.p.subarray(0, buf.n * 6), type: buf.t.subarray(0, buf.n), line: buf.l.subarray(0, buf.n), feed: buf.f.subarray(0, buf.n),
      bboxAll: box(bAll), bboxCut: box(bCut), lenCut, lenRapid, timeMin, tools: [...tools].sort((a, b) => a - b), lineCount: lines.length,
      units: sawG20 && !sawG21 ? 'in' : 'mm', warnings: [...warn], lines, toolNotes, wcs, hdr, feeds, zLevels, toolChanges, spindle: spMax > 0 ? [spMin, spMax] : null };
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { parse, arcPoints }; }
  if (typeof document === 'undefined') return;

  /* ═════════════════ NẠP THREE.JS ═════════════════ */
  const _base = (() => { try { const s = document.currentScript && document.currentScript.src; return s ? s.replace(/[^/]*$/, '') : ''; } catch (e) { return ''; } })();
  let _ensure = null;
  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Không tải được ' + src)); document.head.appendChild(s); }); }
  function ensure() {
    if (root.THREE && root.THREE.OrbitControls) return Promise.resolve();
    if (!_ensure) _ensure = (root.THREE ? Promise.resolve() : loadScript(_base + 'vendor/three.min.js')).then(() => root.THREE.OrbitControls ? 0 : loadScript(_base + 'vendor/OrbitControls.js')).catch((e) => { _ensure = null; throw e; });
    return _ensure;
  }

  /* ═════════════════ GIAO DIỆN ═════════════════ */
  const L = {
    vi: { title: 'Xem G-code 3D', close: 'Đóng', open: 'Mở file…', iso: 'Iso', top: 'Trên', front: 'Trước', right: 'Phải', fit: 'Vừa khung', rapid: 'Chạy nhanh', grid: 'Lưới', axes: 'Trục', bbox: 'Hộp bao',
      measure: 'Đo', measureOn: 'Đang đo: bấm 2 điểm trên đường dao', file: 'Tệp', lines: 'dòng', moves: 'đoạn', tools: 'Dao', none: '—', size: 'Kích thước (hộp bao đường cắt)',
      min: 'Nhỏ nhất', max: 'Lớn nhất', dim: 'Kích thước', cutLen: 'Đường cắt', rapidLen: 'Chạy nhanh', time: 'Thời gian ước tính', approx: 'ước tính theo F trong file',
      sim: 'Mô phỏng', play: 'Chạy', pause: 'Dừng', speed: 'Tốc độ', line: 'Dòng', pos: 'Vị trí dao', code: 'Mã G-code', ptA: 'Điểm A', ptB: 'Điểm B', dist: 'Khoảng cách 3D', distXY: 'Khoảng cách XY',
      reset: 'Xoá điểm đo', pickHint: 'Bấm gần đường dao để chọn điểm (hút vào đỉnh gần nhất).', loading: 'Đang phân tích…', parsing: 'Đang phân tích', failed: 'Không đọc được file',
      empty: 'Không thấy lệnh di chuyển (G0/G1/G2/G3) trong file này — có thể không phải G-code.', drop: 'Kéo thả file G-code vào đây để xem', unit: 'Đơn vị', webgl: 'Trình duyệt không bật được WebGL.',
      wMacro: 'File có biến/macro (#, […]) — các dòng đó bị bỏ qua nên hình có thể thiếu.', wRotary: 'File có trục xoay A/B/C — chỉ hiển thị X/Y/Z.', wArc: 'Có cung tròn không hợp lệ, đã vẽ thành đường thẳng.', wNon: 'Nội dung giống văn bản thường hơn là G-code.',
      hotkeys: 'Phím tắt: Space chạy/dừng · F vừa khung · M đo · Esc đóng', private: 'File chỉ xử lý trên máy bạn, không gửi đi đâu.' },
    en: { title: 'G-code 3D viewer', close: 'Close', open: 'Open file…', iso: 'Iso', top: 'Top', front: 'Front', right: 'Right', fit: 'Fit', rapid: 'Rapids', grid: 'Grid', axes: 'Axes', bbox: 'Bounds',
      measure: 'Measure', measureOn: 'Measuring: click 2 points on the toolpath', file: 'File', lines: 'lines', moves: 'moves', tools: 'Tools', none: '—', size: 'Size (cutting-path bounding box)',
      min: 'Min', max: 'Max', dim: 'Size', cutLen: 'Cut length', rapidLen: 'Rapid length', time: 'Estimated time', approx: 'estimated from F words',
      sim: 'Simulation', play: 'Play', pause: 'Pause', speed: 'Speed', line: 'Line', pos: 'Tool position', code: 'G-code', ptA: 'Point A', ptB: 'Point B', dist: '3D distance', distXY: 'XY distance',
      reset: 'Clear points', pickHint: 'Click near the toolpath to pick a point (snaps to the nearest vertex).', loading: 'Parsing…', parsing: 'Parsing', failed: 'Could not read the file',
      empty: 'No motion commands (G0/G1/G2/G3) found — this may not be G-code.', drop: 'Drop a G-code file here to view it', unit: 'Units', webgl: 'WebGL is not available in this browser.',
      wMacro: 'File uses variables/macros (#, […]) — those lines are skipped so the shape may be incomplete.', wRotary: 'File has rotary A/B/C axes — only X/Y/Z are shown.', wArc: 'Some arcs were invalid and drawn as straight lines.', wNon: 'Content looks more like plain text than G-code.',
      hotkeys: 'Keys: Space play/pause · F fit · M measure · Esc close', private: 'The file is processed on your computer only — nothing is uploaded.' },
  };

  const CSS = `
.gvw{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;background:var(--bg);color:var(--text);font-size:13px}
.gvw *{box-sizing:border-box}
.gvw .gh{display:flex;align-items:center;gap:8px;padding:8px 14px;border-bottom:1px solid var(--line);background:var(--panel);flex-wrap:wrap}
.gvw .gh h2{margin:0 6px 0 0;font-family:var(--serif);font-size:20px;font-weight:600}
.gvw .gh .fn{color:var(--muted);max-width:34vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gvw .gb{border:1px solid var(--line2);background:transparent;border-radius:999px;padding:5px 12px;cursor:pointer;color:var(--text);font-size:12.5px}
.gvw .gb:hover{border-color:var(--accent-line);background:var(--accent-soft)}
.gvw .gb.on{background:var(--accent-soft);border-color:var(--accent);color:var(--accent)}
.gvw .gb:disabled{opacity:.5;cursor:default}
.gvw .sep{width:1px;height:22px;background:var(--line2);margin:0 2px}
.gvw .gm{flex:1;display:flex;min-height:0}
.gvw .cv{flex:1;position:relative;min-width:0;background:#0f1420}
:root[data-theme="light"] .gvw .cv{background:#f1eee6}
.gvw .cv canvas{display:block;width:100%;height:100%;outline:none;touch-action:none}
.gvw .cv.meas canvas{cursor:crosshair}
.gvw .ov{position:absolute;left:12px;bottom:10px;color:var(--muted);font-size:11.5px;pointer-events:none;text-shadow:0 1px 2px rgba(0,0,0,.5)}
.gvw .msg{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:24px;color:var(--muted);pointer-events:none}
.gvw .msg b{display:block;color:var(--text);font-size:15px;margin-bottom:6px}
.gvw .drop{position:absolute;inset:8px;border:2px dashed var(--accent);border-radius:14px;display:none;place-items:center;background:var(--accent-soft);color:var(--accent);font-weight:600;z-index:3;pointer-events:none}
.gvw .cv.dragging .drop{display:grid}
.gvw .side{width:330px;flex:none;border-left:1px solid var(--line);background:var(--panel);overflow:auto;padding:12px 14px}
.gvw .side h3{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:14px 0 6px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);font-weight:600}
.gvw .side h3:first-child{margin-top:0}
.gvw table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.gvw th,.gvw td{padding:3px 4px;text-align:right;border-bottom:1px solid var(--line)}
.gvw th:first-child,.gvw td:first-child{text-align:left;color:var(--muted)}
.gvw th{font-weight:600;color:var(--muted);font-size:11.5px}
.gvw td.big{color:var(--cnc,var(--accent));font-weight:700}
.gvw .kv{display:grid;grid-template-columns:auto 1fr;gap:3px 10px}
.gvw .kv span:nth-child(odd){color:var(--muted)} .gvw .kv span:nth-child(even){text-align:right;font-variant-numeric:tabular-nums}
.gvw input[type=range]{width:100%;accent-color:var(--accent)}
.gvw select{background:var(--panel2);border:1px solid var(--line2);border-radius:8px;padding:3px 6px;color:var(--text)}
.gvw .row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:6px 0}
.gvw pre.code{margin:6px 0 0;padding:6px 0;background:var(--panel2);border:1px solid var(--line);border-radius:8px;font:11.5px/1.5 ui-monospace,Menlo,Consolas,monospace;overflow:hidden}
.gvw pre.code div{padding:0 8px;white-space:pre;overflow:hidden;text-overflow:ellipsis}
.gvw pre.code div.cur{background:var(--accent-soft);color:var(--accent);font-weight:600}
.gvw pre.code i{display:inline-block;width:42px;color:var(--muted);font-style:normal}
.gvw .warn{margin:6px 0;padding:6px 9px;border:1px solid var(--warn);border-radius:8px;color:var(--warn);font-size:12px}
.gvw .note{color:var(--muted);font-size:11.5px}
.gvw .meas-box{margin-top:6px;padding:8px;border:1px solid var(--line2);border-radius:10px;background:var(--panel2)}
@media(max-width:820px){.gvw .gm{flex-direction:column}.gvw .side{width:auto;border-left:0;border-top:1px solid var(--line);max-height:46vh}.gvw .gh .fn{max-width:100%}}
`;

  function fmtN(v, unit) { const x = unit === 'in' ? v / 25.4 : v; return x.toFixed(unit === 'in' ? 4 : 3); }
  function fmtTime(min, lg) { if (!isFinite(min)) return '—'; const s = Math.round(min * 60); if (s < 60) return s + ' s'; const m = Math.floor(s / 60); return m < 60 ? m + ' ' + (lg === 'vi' ? 'phút' : 'min') + ' ' + (s % 60) + ' s' : Math.floor(m / 60) + ' h ' + (m % 60) + ' ' + (lg === 'vi' ? 'phút' : 'min'); }
  const el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let current = null;

  async function open(opts) {
    if (current) current.close();
    const lg = opts.lang === 'en' ? 'en' : 'vi', t = L[lg];
    if (!document.getElementById('gvw-css')) { const st = document.createElement('style'); st.id = 'gvw-css'; st.textContent = CSS; document.head.appendChild(st); }
    const dark = document.documentElement.getAttribute('data-theme') !== 'light';
    const wrap = el(`<div class="gvw" role="dialog" aria-modal="true" aria-label="${esc(t.title)}">
      <div class="gh"><h2>${esc(t.title)}</h2><span class="fn" id="gvName"></span><span style="flex:1"></span>
        <button class="gb" data-v="iso">${esc(t.iso)}</button><button class="gb" data-v="top">${esc(t.top)}</button><button class="gb" data-v="front">${esc(t.front)}</button><button class="gb" data-v="right">${esc(t.right)}</button><button class="gb" data-v="fit">${esc(t.fit)}</button><span class="sep"></span>
        <button class="gb on" data-t="rapid">${esc(t.rapid)}</button><button class="gb on" data-t="grid">${esc(t.grid)}</button><button class="gb on" data-t="axes">${esc(t.axes)}</button><button class="gb on" data-t="bbox">${esc(t.bbox)}</button><span class="sep"></span>
        <button class="gb" id="gvMeas">📏 ${esc(t.measure)}</button><button class="gb" id="gvOpen">${esc(t.open)}</button><button class="gb" id="gvClose">${esc(t.close)} ✕</button>
        <input type="file" id="gvFile" hidden accept=".nc,.gcode,.gc,.ngc,.tap,.cnc,.mpf,.eia,.nci,.ptp,.txt,text/plain"></div>
      <div class="gm"><div class="cv" id="gvCv"><div class="drop">${esc(t.drop)}</div><div class="msg" id="gvMsg"><div><b>${esc(t.loading)}</b><span id="gvPct"></span></div></div><div class="ov" id="gvOv">${esc(t.hotkeys)}</div></div>
        <aside class="side" id="gvSide"></aside></div></div>`);
    document.body.appendChild(wrap);
    const prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const $ = (id) => wrap.querySelector('#' + id), cv = $('gvCv'), side = $('gvSide');

    const S = { data: null, name: opts.title || '', unit: 'mm', playing: false, speed: 1, idx: 0, measure: false, pts: [], raf: 0, dead: false, vis: { rapid: true, grid: true, axes: true, bbox: true } };
    let renderer, scene, camera, controls, objs = {}, marker, ptMarks = [], measLine, gridObj, axesObj, boxObj, center, radius = 100, prefCut, prefRap, cutIdx, rapIdx, needs = false;

    const api = {
      close() { if (S.dead) return; S.dead = true; cancelAnimationFrame(S.raf); document.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', onResize); disposeScene(); wrap.remove(); document.body.style.overflow = prevOverflow; current = null; if (opts.onClose) { try { opts.onClose(); } catch (e) { /* */ } } },
    };
    current = api;

    function msg(h) { const m = $('gvMsg'); if (!h) { m.style.display = 'none'; return; } m.style.display = ''; m.innerHTML = '<div>' + h + '</div>'; }
    function disposeScene() { try { Object.values(objs).forEach((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); if (renderer) { renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss(); } if (controls) controls.dispose(); } catch (e) { /* */ } }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); api.close(); }
      else if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      else if (e.key === ' ') { e.preventDefault(); togglePlay(); }
      else if (e.key === 'f' || e.key === 'F') fitView(); else if (e.key === 'm' || e.key === 'M') setMeasure(!S.measure);
    }
    document.addEventListener('keydown', onKey, true);
    const onResize = () => { if (!renderer) return; size(); draw(); }; window.addEventListener('resize', onResize);
    $('gvClose').onclick = () => api.close();
    $('gvOpen').onclick = () => $('gvFile').click();
    $('gvFile').onchange = (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) loadFile(f); };
    ['dragover', 'dragenter'].forEach((ev) => cv.addEventListener(ev, (e) => { e.preventDefault(); cv.classList.add('dragging'); }));
    ['dragleave', 'drop'].forEach((ev) => cv.addEventListener(ev, (e) => { e.preventDefault(); cv.classList.remove('dragging'); }));
    cv.addEventListener('drop', (e) => { const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) loadFile(f); });
    async function loadFile(f) { if (f.size > 60 * 1024 * 1024) { msg(`<b>${esc(t.failed)}</b>&gt; 60 MB`); return; } try { setText(f.name, await f.text()); } catch (e) { msg(`<b>${esc(t.failed)}</b>${esc(e.message)}`); } }

    /* ——— dựng cảnh ——— */
    function initGL() {
      const T = root.THREE;
      try { renderer = new T.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true }); } catch (e) { msg(`<b>${esc(t.webgl)}</b>`); return false; }
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      cv.insertBefore(renderer.domElement, cv.firstChild);
      scene = new T.Scene(); scene.background = new T.Color(dark ? 0x0f1420 : 0xf1eee6);
      camera = new T.PerspectiveCamera(40, 1, 0.1, 1e6); camera.up.set(0, 0, 1);
      controls = new T.OrbitControls(camera, renderer.domElement); controls.enableDamping = false; controls.screenSpacePanning = true; controls.addEventListener('change', draw);
      renderer.domElement.addEventListener('pointerdown', (e) => { S.down = [e.clientX, e.clientY, Date.now()]; });
      renderer.domElement.addEventListener('pointerup', (e) => { const d = S.down; S.down = null; if (S.measure && d && Math.hypot(e.clientX - d[0], e.clientY - d[1]) < 5 && Date.now() - d[2] < 600) pick(e); });
      size(); return true;
    }
    function size() { const r = cv.getBoundingClientRect(); const w = Math.max(50, Math.floor(r.width)), h = Math.max(50, Math.floor(r.height)); renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px'; camera.aspect = w / h; camera.updateProjectionMatrix(); }
    function draw() { if (needs || S.dead || !renderer) return; needs = true; requestAnimationFrame(() => { needs = false; if (!S.dead && renderer) renderer.render(scene, camera); }); }

    function buildScene(d) {
      const T = root.THREE;
      // xoá đối tượng cũ
      Object.values(objs).forEach((o) => { scene.remove(o); if (o.geometry) o.geometry.dispose(); }); objs = {}; [marker, measLine, gridObj, axesObj, boxObj, ...ptMarks].forEach((o) => o && scene.remove(o)); ptMarks = []; measLine = null;
      const bb = d.bboxAll; if (!bb) return;
      center = new T.Vector3((bb.min[0] + bb.max[0]) / 2, (bb.min[1] + bb.max[1]) / 2, (bb.min[2] + bb.max[2]) / 2);
      radius = Math.max(1, Math.hypot(bb.max[0] - bb.min[0], bb.max[1] - bb.min[1], bb.max[2] - bb.min[2]) / 2);
      // tách theo loại, giữ thứ tự chương trình; prefix = số đoạn mỗi loại trong N đoạn đầu (để mô phỏng bằng drawRange)
      const n = d.n; prefCut = new Uint32Array(n + 1); prefRap = new Uint32Array(n + 1); let nc = 0, nr = 0;
      for (let i = 0; i < n; i++) { if (d.type[i] === 0) nr++; else nc++; prefCut[i + 1] = nc; prefRap[i + 1] = nr; }
      const pc = new Float32Array(nc * 6), pr = new Float32Array(nr * 6); let ci = 0, ri = 0; cutIdx = new Uint32Array(nc); rapIdx = new Uint32Array(nr);
      for (let i = 0; i < n; i++) { const src = d.pos.subarray(i * 6, i * 6 + 6); if (d.type[i] === 0) { pr.set(src, ri * 6); rapIdx[ri++] = i; } else { pc.set(src, ci * 6); cutIdx[ci++] = i; } }
      const mk = (arr, color, op) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(arr, 3)); return [g, new T.LineBasicMaterial({ color, transparent: op < 1, opacity: op })]; };
      const cutCol = dark ? 0xf0a030 : 0xc2570c, rapCol = dark ? 0x5aa9e6 : 0x2c60bd, ghost = dark ? 0x4a5468 : 0xb8b2a2;
      const defs = { cutGhost: [pc, ghost, 0.55], cutLive: [pc, cutCol, 1], rapGhost: [pr, ghost, 0.3], rapLive: [pr, rapCol, 0.9] };
      for (const [k, [arr, col, op]] of Object.entries(defs)) { const [g, m] = mk(arr, col, op); const o = new T.LineSegments(g, m); o.frustumCulled = false; objs[k] = o; scene.add(o); }
      const gs = Math.pow(10, Math.ceil(Math.log10(radius * 2.2))), step = gs / 10;
      gridObj = new T.GridHelper(gs, 10, dark ? 0x3a4560 : 0xb5ae9c, dark ? 0x252d42 : 0xd8d2c2); gridObj.rotation.x = Math.PI / 2; gridObj.position.set(Math.round(center.x / step) * step, Math.round(center.y / step) * step, bb.min[2]); scene.add(gridObj);
      axesObj = new T.AxesHelper(Math.max(radius * 0.35, 5)); scene.add(axesObj);
      const b3 = new T.Box3(new T.Vector3(...(d.bboxCut || bb).min), new T.Vector3(...(d.bboxCut || bb).max)); boxObj = new T.Box3Helper(b3, dark ? 0x7ee0a8 : 0x117f58); scene.add(boxObj);
      marker = new T.Mesh(new T.SphereGeometry(Math.max(radius * 0.012, 0.3), 14, 10), new T.MeshBasicMaterial({ color: 0xff3b3b })); scene.add(marker);
      applyVis(); setIdx(n); fitView(true);
    }
    function applyVis() {
      if (!objs.cutLive) return;
      objs.rapGhost.visible = objs.rapLive.visible = S.vis.rapid; gridObj.visible = S.vis.grid; axesObj.visible = S.vis.axes; boxObj.visible = S.vis.bbox; draw();
    }
    function setIdx(i) {
      const d = S.data; if (!d) return; i = Math.max(0, Math.min(d.n, Math.round(i))); S.idx = i;
      objs.cutLive.geometry.setDrawRange(0, prefCut[i] * 2); objs.rapLive.geometry.setDrawRange(0, prefRap[i] * 2);
      const q = i > 0 ? d.pos.subarray((i - 1) * 6 + 3, (i - 1) * 6 + 6) : d.pos.subarray(0, 3); marker.position.set(q[0], q[1], q[2]); marker.visible = i < d.n || S.playing;
      const sl = $('gvSl'); if (sl && +sl.value !== i) sl.value = i;
      updateSim(); draw();
    }
    function fitView(keepDir) {
      if (!center) return; const dir = keepDir ? new root.THREE.Vector3(1, -1, 0.9).normalize() : camera.position.clone().sub(controls.target).normalize();
      view(dir);
    }
    function view(dir) {
      const dist = radius / Math.sin((camera.fov * Math.PI / 180) / 2) * 1.05;
      controls.target.copy(center); camera.position.copy(center).add(dir.clone().normalize().multiplyScalar(dist));
      camera.near = Math.max(dist / 1000, 0.01); camera.far = dist * 20; camera.updateProjectionMatrix(); controls.update(); draw();
    }
    const DIRS = { iso: [1, -1, 0.9], top: [0, 0.0001, 1], front: [0, -1, 0.0001], right: [1, 0.0001, 0] };
    wrap.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => { if (!S.data || !S.data.bboxAll) return; if (b.dataset.v === 'fit') fitView(); else view(new root.THREE.Vector3(...DIRS[b.dataset.v])); }));
    wrap.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { S.vis[b.dataset.t] = !S.vis[b.dataset.t]; b.classList.toggle('on', S.vis[b.dataset.t]); applyVis(); }));
    $('gvMeas').onclick = () => setMeasure(!S.measure);

    /* ——— đo ——— */
    function setMeasure(on) { S.measure = on; $('gvMeas').classList.toggle('on', on); cv.classList.toggle('meas', on); $('gvOv').textContent = on ? t.measureOn : t.hotkeys; if (!on) clearPts(); else renderMeas(); }
    function clearPts() { S.pts = []; ptMarks.forEach((m) => scene && scene.remove(m)); ptMarks = []; if (measLine) { scene.remove(measLine); measLine = null; } renderMeas(); draw(); }
    function pick(e) {
      const d = S.data; if (!d || !d.n) return; const r = renderer.domElement.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      camera.updateMatrixWorld(); const m = new root.THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
      let best = 1e9, bp = null; const W = r.width, H = r.height;
      const test = (arr, idxs, nmax, hidden) => {
        if (hidden) return;
        for (let s = 0; s < nmax; s++) for (let e2 = 0; e2 < 2; e2++) {
          const o = s * 6 + e2 * 3, x = arr[o], y = arr[o + 1], z = arr[o + 2];
          const cw = m[3] * x + m[7] * y + m[11] * z + m[15]; if (cw <= 0) continue;
          const px = (m[0] * x + m[4] * y + m[8] * z + m[12]) / cw, py = (m[1] * x + m[5] * y + m[9] * z + m[13]) / cw;
          const sx = (px * 0.5 + 0.5) * W, sy = (-py * 0.5 + 0.5) * H, dd = (sx - mx) * (sx - mx) + (sy - my) * (sy - my);
          if (dd < best) { best = dd; bp = [x, y, z]; }
        }
      };
      const lim = S.idx;  // chỉ chọn trong phần đã chạy
      const cn = prefCut[lim], rn = prefRap[lim];
      test(objs.cutGhost.geometry.attributes.position.array, cutIdx, cn, false); test(objs.rapGhost.geometry.attributes.position.array, rapIdx, rn, !S.vis.rapid);
      if (!bp || best > 16 * 16) { $('gvOv').textContent = t.pickHint; return; }
      if (S.pts.length >= 2) clearPts();
      S.pts.push(bp); const T = root.THREE;
      const mkr = new T.Mesh(new T.SphereGeometry(Math.max(radius * 0.016, 0.4), 14, 10), new T.MeshBasicMaterial({ color: S.pts.length === 1 ? 0x2ecc71 : 0xe74c3c, depthTest: false })); mkr.renderOrder = 10; mkr.position.set(...bp); scene.add(mkr); ptMarks.push(mkr);
      if (S.pts.length === 2) { const g = new T.BufferGeometry().setFromPoints(S.pts.map((p) => new T.Vector3(...p))); measLine = new T.Line(g, new T.LineBasicMaterial({ color: 0xffd23f, depthTest: false })); measLine.renderOrder = 9; scene.add(measLine); }
      $('gvOv').textContent = t.measureOn; renderMeas(); draw();
    }
    function renderMeas() {
      const b = $('gvMeasBox'); if (!b) return; if (!S.measure) { b.innerHTML = ''; return; }
      const f = (v) => fmtN(v, S.unit), P = (p) => `X ${f(p[0])} · Y ${f(p[1])} · Z ${f(p[2])}`; let h = `<div class="note">${esc(t.pickHint)}</div>`;
      if (S.pts[0]) h += `<div class="kv"><span>${esc(t.ptA)}</span><span>${P(S.pts[0])}</span>` + (S.pts[1] ? `<span>${esc(t.ptB)}</span><span>${P(S.pts[1])}</span>` : '') + '</div>';
      if (S.pts.length === 2) { const a = S.pts[0], c = S.pts[1], dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2]; h += `<table style="margin-top:6px"><tr><th></th><th>ΔX</th><th>ΔY</th><th>ΔZ</th></tr><tr><td></td><td>${f(Math.abs(dx))}</td><td>${f(Math.abs(dy))}</td><td>${f(Math.abs(dz))}</td></tr></table><div class="kv" style="margin-top:6px"><span>${esc(t.dist)}</span><span class="big" style="font-weight:700;color:var(--accent)">${f(Math.hypot(dx, dy, dz))} ${S.unit}</span><span>${esc(t.distXY)}</span><span>${f(Math.hypot(dx, dy))} ${S.unit}</span></div>`; }
      if (S.pts.length) h += `<div class="row"><button class="gb" id="gvReset">${esc(t.reset)}</button></div>`;
      b.innerHTML = h; const r = $('gvReset'); if (r) r.onclick = clearPts;
    }

    /* ——— mô phỏng ——— */
    function togglePlay() {
      const d = S.data; if (!d || !d.n) return; S.playing = !S.playing; if (S.playing && S.idx >= d.n) setIdx(0);
      const pb = $('gvPlay'); if (pb) pb.textContent = S.playing ? '⏸ ' + t.pause : '▶ ' + t.play;
      if (S.playing) { let last = performance.now(); const tick = (now) => { if (!S.playing || S.dead) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; setIdx(S.idx + Math.max(1, d.n / 15 * S.speed * dt)); if (S.idx >= d.n) { S.playing = false; if (pb) pb.textContent = '▶ ' + t.play; marker.visible = false; draw(); return; } S.raf = requestAnimationFrame(tick); }; S.raf = requestAnimationFrame(tick); }
    }
    function updateSim() {
      const d = S.data, box = $('gvCode'); if (!d || !box) return;
      const i = Math.max(0, Math.min(d.n - 1, S.idx - 1)), ln = d.n ? d.line[i] : 0, q = S.idx > 0 && d.n ? d.pos.subarray(i * 6 + 3, i * 6 + 6) : [0, 0, 0];
      $('gvLn').textContent = ln || t.none; $('gvTp').textContent = `X ${fmtN(q[0], S.unit)}  Y ${fmtN(q[1], S.unit)}  Z ${fmtN(q[2], S.unit)}`;
      const from = Math.max(1, ln - 4), to = Math.min(d.lines.length, ln + 5); let h = '';
      for (let k = from; k <= to; k++) h += `<div class="${k === ln ? 'cur' : ''}"><i>${k}</i>${esc(d.lines[k - 1].slice(0, 80))}</div>`;
      box.innerHTML = h;
    }

    /* ——— thanh bên ——— */
    function renderSide() {
      const d = S.data, u = S.unit; if (!d) { side.innerHTML = ''; return; }
      const bb = d.bboxCut || d.bboxAll, f = (v) => fmtN(v, u);
      const warns = d.warnings.map((w) => ({ macro: t.wMacro, rotary: t.wRotary, arc: t.wArc, nongcode: t.wNon }[w])).filter(Boolean).map((w) => `<div class="warn">${esc(w)}</div>`).join('');
      side.innerHTML = `<h3>${esc(t.file)}</h3><div class="kv"><span>${esc(S.name)}</span><span></span><span>${d.lineCount.toLocaleString()} ${esc(t.lines)}</span><span>${d.n.toLocaleString()} ${esc(t.moves)}</span><span>${esc(t.tools)}</span><span>${d.tools.length ? d.tools.map((x) => 'T' + x).join(' ') : esc(t.none)}</span></div>${warns}
        <h3>${esc(t.size)} <select id="gvUnit"><option value="mm">mm</option><option value="in">inch</option></select></h3>
        ${bb ? `<table><tr><th></th><th>X</th><th>Y</th><th>Z</th></tr><tr><td>${esc(t.min)}</td>${bb.min.map((v) => `<td>${f(v)}</td>`).join('')}</tr><tr><td>${esc(t.max)}</td>${bb.max.map((v) => `<td>${f(v)}</td>`).join('')}</tr><tr><td>${esc(t.dim)}</td>${bb.size.map((v) => `<td class="big">${f(v)}</td>`).join('')}</tr></table>` : `<div class="note">${esc(t.none)}</div>`}
        <div class="kv" style="margin-top:8px"><span>${esc(t.cutLen)}</span><span>${fmtN(d.lenCut, u)} ${u}</span><span>${esc(t.rapidLen)}</span><span>${fmtN(d.lenRapid, u)} ${u}</span><span>${esc(t.time)}</span><span>≈ ${esc(fmtTime(d.timeMin, lg))}</span></div><div class="note" style="margin-top:2px">${esc(t.approx)}</div>
        <h3>${esc(t.sim)}</h3><input type="range" id="gvSl" min="0" max="${d.n}" value="${S.idx}" step="1" aria-label="${esc(t.sim)}">
        <div class="row"><button class="gb" id="gvPlay">▶ ${esc(t.play)}</button><label class="note">${esc(t.speed)} <select id="gvSp">${[0.25, 0.5, 1, 2, 5, 10].map((v) => `<option value="${v}" ${v === S.speed ? 'selected' : ''}>${v}×</option>`).join('')}</select></label></div>
        <div class="kv"><span>${esc(t.line)}</span><span id="gvLn">–</span><span>${esc(t.pos)}</span><span id="gvTp">–</span></div><pre class="code" id="gvCode"></pre>
        <h3>${esc(t.measure)}</h3><div id="gvMeasBox"></div><div class="note" style="margin-top:12px">🔒 ${esc(t.private)}</div>`;
      $('gvUnit').value = u; $('gvUnit').onchange = (e) => { S.unit = e.target.value; renderSide(); renderMeas(); };
      $('gvSl').oninput = (e) => { if (S.playing) togglePlay(); setIdx(+e.target.value); }; $('gvSp').onchange = (e) => { S.speed = +e.target.value; }; $('gvPlay').onclick = togglePlay;
      updateSim(); renderMeas();
    }

    /* ——— nạp dữ liệu ——— */
    async function setText(name, text) {
      S.name = name || S.name; $('gvName').textContent = S.name; S.playing = false; S.pts = []; S.measure = false; $('gvMeas').classList.remove('on'); cv.classList.remove('meas');
      msg(`<b>${esc(t.parsing)}…</b><span id="gvPct">0%</span>`); side.innerHTML = '';
      try {
        const d = await parse(text, (p) => { const e = $('gvPct'); if (e) e.textContent = Math.round(p * 100) + '%'; });
        if (S.dead) return;
        if (!d.n) { S.data = d; Object.values(objs).forEach((o) => scene.remove(o)); objs = {}; renderSide(); msg(`<b>${esc(t.failed)}</b>${esc(t.empty)}`); return; }
        S.data = d; S.idx = d.n; renderSide(); buildScene(d); msg(''); renderSide(); updateSim();
      } catch (e) { msg(`<b>${esc(t.failed)}</b>${esc(e.message)}`); }
    }
    api.setText = setText;

    try { await ensure(); } catch (e) { msg(`<b>${esc(t.failed)}</b>${esc(e.message)}`); return api; }
    if (S.dead) return api;
    if (!initGL()) return api;
    $('gvName').textContent = S.name;
    if (opts.text != null) await setText(opts.name || opts.title, opts.text); else msg(`<b>${esc(t.drop)}</b>`);
    api._state = S;
    return api;
  }

  /** Chụp ảnh 3D (PNG) của chương trình để gửi kèm tin Zalo + lưu hồ sơ: { blob, d (kết quả parse), tools (chuỗi mô tả dao), size (chuỗi X×Y×Z) }. */
  async function snapshot(text, o) {
    o = o || {}; await ensure();
    const T = root.THREE, d = o.parsed || await parse(text);
    if (!d.n || !d.bboxAll) throw new Error('empty');
    const W = o.width || 1100, H = o.height || 760, bb = d.bboxAll, cb = d.bboxCut || bb;
    const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(W, H, false);
    const scene = new T.Scene(); scene.background = new T.Color(0xf6f3ea);
    const camera = new T.PerspectiveCamera(38, W / H, 0.1, 1e7); camera.up.set(0, 0, 1);
    const center = new T.Vector3((bb.min[0] + bb.max[0]) / 2, (bb.min[1] + bb.max[1]) / 2, (bb.min[2] + bb.max[2]) / 2), radius = Math.max(1, Math.hypot(bb.max[0] - bb.min[0], bb.max[1] - bb.min[1], bb.max[2] - bb.min[2]) / 2);
    let nc = 0, nr = 0; for (let i = 0; i < d.n; i++) { if (d.type[i] === 0) nr++; else nc++; }
    const pc = new Float32Array(nc * 6), pr = new Float32Array(nr * 6); let ci = 0, ri = 0;
    for (let i = 0; i < d.n; i++) { const src = d.pos.subarray(i * 6, i * 6 + 6); if (d.type[i] === 0) pr.set(src, (ri++) * 6); else pc.set(src, (ci++) * 6); }
    const mk = (arr, col, op) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(arr, 3)); const l = new T.LineSegments(g, new T.LineBasicMaterial({ color: col, transparent: op < 1, opacity: op })); l.frustumCulled = false; scene.add(l); return l; };
    mk(pr, 0x7aa7dd, 0.55); mk(pc, 0xc2570c, 1);
    scene.add(new T.Box3Helper(new T.Box3(new T.Vector3(...cb.min), new T.Vector3(...cb.max)), 0x117f58));
    const gs = Math.pow(10, Math.ceil(Math.log10(radius * 2.2))), grid = new T.GridHelper(gs, 10, 0xb5ae9c, 0xd8d2c2); grid.rotation.x = Math.PI / 2; grid.position.set(center.x, center.y, bb.min[2]); scene.add(grid);
    scene.add(new T.AxesHelper(Math.max(radius * 0.3, 5)));
    const dist = radius / Math.sin((camera.fov * Math.PI / 180) / 2) * 1.08; camera.position.copy(center).add(new T.Vector3(1, -1, 0.9).normalize().multiplyScalar(dist)); camera.near = dist / 1000; camera.far = dist * 20; camera.lookAt(center); camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    const out = document.createElement('canvas'); out.width = W; out.height = H + 64; const g2 = out.getContext('2d'); g2.fillStyle = '#f6f3ea'; g2.fillRect(0, 0, out.width, out.height); g2.drawImage(renderer.domElement, 0, 0, W, H);
    const f2 = (v) => v.toFixed(1), size = `${f2(cb.size[0])} × ${f2(cb.size[1])} × ${f2(cb.size[2])} mm`;
    g2.fillStyle = '#191d2b'; g2.font = '600 22px system-ui,Arial'; g2.fillText((o.title || '').slice(0, 70), 18, H + 28);
    g2.fillStyle = '#646e85'; g2.font = '16px system-ui,Arial'; g2.fillText(`X × Y × Z: ${size}   ·   cắt ${(d.lenCut / 1000).toFixed(2)} m   ·   ≈ ${Math.max(1, Math.round(d.timeMin))} phút`, 18, H + 54);
    const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
    Object.values(scene.children).forEach((c) => { if (c.geometry) c.geometry.dispose(); }); renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss();
    const tools = (d.tools.length ? d.tools : []).map((n) => `T${n}${d.toolNotes[n] ? ': ' + d.toolNotes[n] : ''}`).join('; ');
    return { blob, d, tools, size, info: buildInfo(d) };
  }

  /** Tóm tắt thông tin đọc được từ G-code (gửi kèm phiếu CNC để báo người cắt). */
  function buildInfo(d) {
    const cb = d.bboxCut || d.bboxAll;
    const r3 = (v) => Math.round(v * 1000) / 1000;
    return { material: d.hdr.material || '', partName: d.hdr.partName || '', folder: d.hdr.folder || '', exported: d.hdr.exported || '',
      spindleMin: d.spindle ? d.spindle[0] : 0, spindleMax: d.spindle ? d.spindle[1] : 0, feeds: d.feeds, toolChanges: d.toolChanges, wcs: d.wcs, units: d.units,
      zMin: cb ? r3(cb.min[2]) : 0, zLevels: d.zLevels, size: cb ? cb.size.map(r3) : [0, 0, 0], lenCut: Math.round(d.lenCut), lenRapid: Math.round(d.lenRapid), timeMin: Math.round(d.timeMin * 10) / 10,
      moves: d.n, lines: d.lineCount, tools: d.tools.map((n) => ({ n, desc: d.toolNotes[n] || '' })) };
  }

  /** Ảnh động GIF (~8 s): đường dao được vẽ dần, camera xoay chậm, kèm tên + % tiến độ. Trả { blob, frames, bytes }. Chạy hoàn toàn trên trình duyệt. */
  async function animation(text, o) {
    o = o || {}; await ensure();
    if (!root.GifWriter) await loadScript(_base + 'vendor/omggif.js');
    const T = root.THREE, d = o.parsed || await parse(text);
    if (!d.n || !d.bboxAll) throw new Error('empty');
    const W = o.width || 640, H = o.height || 440, CAP = 40, N = o.frames || 56, bb = d.bboxAll, cb = d.bboxCut || bb;
    const renderer = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(W, H, false);  // không khử răng cưa: màu nét đúng bảng màu GIF, không bị ám tông
    const scene = new T.Scene(); scene.background = new T.Color(0xf6f3ea);
    const camera = new T.PerspectiveCamera(38, W / H, 0.1, 1e7); camera.up.set(0, 0, 1);
    const center = new T.Vector3((bb.min[0] + bb.max[0]) / 2, (bb.min[1] + bb.max[1]) / 2, (bb.min[2] + bb.max[2]) / 2), radius = Math.max(1, Math.hypot(bb.max[0] - bb.min[0], bb.max[1] - bb.min[1], bb.max[2] - bb.min[2]) / 2);
    const n = d.n, prefCut = new Uint32Array(n + 1), prefRap = new Uint32Array(n + 1); let nc = 0, nr = 0;
    for (let i = 0; i < n; i++) { if (d.type[i] === 0) nr++; else nc++; prefCut[i + 1] = nc; prefRap[i + 1] = nr; }
    const pc = new Float32Array(nc * 6), pr = new Float32Array(nr * 6); let ci = 0, ri = 0;
    for (let i = 0; i < n; i++) { const src = d.pos.subarray(i * 6, i * 6 + 6); if (d.type[i] === 0) pr.set(src, (ri++) * 6); else pc.set(src, (ci++) * 6); }
    const mk = (arr, col, op) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(arr, 3)); const l = new T.LineSegments(g, new T.LineBasicMaterial({ color: col, transparent: op < 1, opacity: op })); l.frustumCulled = false; scene.add(l); return l; };
    mk(pc, 0xd9d3c3, 1); const live = mk(pc, 0xc2570c, 1), rapLive = mk(pr, 0x2c60bd, 1);
    scene.add(new T.Box3Helper(new T.Box3(new T.Vector3(...cb.min), new T.Vector3(...cb.max)), 0x117f58));
    const gs = Math.pow(10, Math.ceil(Math.log10(radius * 2.2))), grid = new T.GridHelper(gs, 10, 0xb5ae9c, 0xd8d2c2); grid.rotation.x = Math.PI / 2; grid.position.set(center.x, center.y, bb.min[2]); scene.add(grid);
    const marker = new T.Mesh(new T.SphereGeometry(Math.max(radius * 0.02, 0.4), 12, 8), new T.MeshBasicMaterial({ color: 0xe53935 })); scene.add(marker);
    const dist = radius / Math.sin((camera.fov * Math.PI / 180) / 2) * 1.1; camera.near = dist / 1000; camera.far = dist * 20;
    const out = document.createElement('canvas'); out.width = W; out.height = H + CAP; const g2 = out.getContext('2d', { willReadFrequently: true });
    // bảng màu cố định: khối 6×6×6 + các màu chính của ảnh (không cần lượng tử hoá theo từng khung)
    const KEYS = [0xf6f3ea, 0xc2570c, 0x2c60bd, 0x191d2b, 0xe53935, 0x117f58, 0xd8d2c2, 0xd9d3c3, 0x646e85, 0xe8e3d4, 0xb5ae9c], pal = [];
    for (let r = 0; r < 6; r++) for (let g = 0; g < 6; g++) for (let b = 0; b < 6; b++) pal.push(((r * 51) << 16) | ((g * 51) << 8) | (b * 51));
    KEYS.forEach((k) => pal.push(k)); while (pal.length < 256) pal.push(0xffffff);
    const kr = KEYS.map((k) => [(k >> 16) & 255, (k >> 8) & 255, k & 255]);
    const frames = [];
    const total = N + 8;  // 8 khung cuối giữ nguyên để người xem kịp nhìn
    for (let f = 0; f < total; f++) {
      const p = Math.min(1, f / (N - 1)), idx = Math.round(p * n);
      live.geometry.setDrawRange(0, prefCut[idx] * 2); rapLive.geometry.setDrawRange(0, prefRap[idx] * 2);
      const q = idx > 0 ? d.pos.subarray((idx - 1) * 6 + 3, (idx - 1) * 6 + 6) : d.pos.subarray(0, 3); marker.position.set(q[0], q[1], q[2]); marker.visible = idx < n;
      const az = (-Math.PI / 4) + Math.min(1, f / (total - 1)) * (Math.PI / 3), el = 0.62;
      camera.position.set(center.x + dist * Math.cos(el) * Math.cos(az), center.y + dist * Math.cos(el) * Math.sin(az), center.z + dist * Math.sin(el)); camera.lookAt(center); camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      g2.globalCompositeOperation = 'source-over'; g2.fillStyle = '#f6f3ea'; g2.fillRect(0, 0, W, H + CAP); g2.drawImage(renderer.domElement, 0, 0);
      g2.globalCompositeOperation = 'darken'; g2.drawImage(renderer.domElement, 1, 0); g2.drawImage(renderer.domElement, 0, 1); g2.globalCompositeOperation = 'source-over';  // làm nét dao dày thêm ~1px
      g2.fillStyle = '#191d2b'; g2.font = '600 15px system-ui,Arial'; g2.fillText((o.title || '').slice(0, 52), 10, H + 17);
      g2.fillStyle = '#e8e3d4'; g2.fillRect(10, H + 25, W - 20, 6); g2.fillStyle = '#c2570c'; g2.fillRect(10, H + 25, (W - 20) * p, 6);
      g2.fillStyle = '#646e85'; g2.font = '12px system-ui,Arial'; g2.fillText(Math.round(p * 100) + '%', W - 44, H + 17);
      const px = g2.getImageData(0, 0, W, H + CAP).data, ix = new Uint8Array(W * (H + CAP));
      for (let i = 0, j = 0; j < ix.length; i += 4, j++) {
        const R = px[i], G = px[i + 1], B = px[i + 2]; let best = 216 + 0, bd = 1e9, hit = false;
        for (let k = 0; k < kr.length; k++) { const dr = R - kr[k][0], dg = G - kr[k][1], db = B - kr[k][2], dd = dr * dr + dg * dg + db * db; if (dd < 700) { if (dd < bd) { bd = dd; best = 216 + k; hit = true; } } }
        ix[j] = hit ? best : (Math.round(R / 51) * 36 + Math.round(G / 51) * 6 + Math.round(B / 51));
      }
      frames.push(ix);
      if (f % 8 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    Object.values(scene.children).forEach((c) => { if (c.geometry) c.geometry.dispose(); }); renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss();
    let bytes = null;
    for (const factor of [0.5, 1.1]) {
      try {
        const buf = new Uint8Array(Math.ceil(W * (H + CAP) * frames.length * factor) + 4096), gw = new root.GifWriter(buf, W, H + CAP, { palette: pal, loop: 0 });
        frames.forEach((ix, i) => gw.addFrame(0, 0, W, H + CAP, ix, { delay: i === frames.length - 1 ? 150 : 12, disposal: 1 }));
        bytes = buf.slice(0, gw.end()); break;
      } catch (e) { bytes = null; }
    }
    if (!bytes) throw new Error('gif encode failed');
    return { blob: new Blob([bytes], { type: 'image/gif' }), frames: frames.length, bytes: bytes.length };
  }

  root.GcodeViewer = { open, parse, ensure, arcPoints, snapshot, animation, buildInfo };
})(typeof window !== 'undefined' ? window : globalThis);
