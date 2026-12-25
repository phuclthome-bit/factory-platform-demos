/* Design Hub — đọc bản vẽ kỹ thuật PDF (xuất từ CAD): bảng vật tư (BOM), vị trí số hiệu part (bong bóng) trên hình, nét vẽ màu (đường ống / dây).
 * Chạy hoàn toàn trên trình duyệt; dùng pdf.js (vendor/pdf.min.js). Tách riêng để kiểm thử được bằng Node.
 * API: Pdf3DParse.analyze(pdfjsLib, pdfDoc, { onProgress }) → { pages:[{n,w,h,title,items,tables,balloons,paths}], bom:[{no,part,desc,qty,page}], title } */
(function (root) {
  'use strict';
  const NUM = /^\d{1,3}$/;
  const TB_LABEL = /^(TITLE|DRAWN|REVISION|PART CODE|SCALE|APPROVED|PROJECT|VIEW|DATE|PAGE|DRAWING REF\.?|Rev\.?|Status|Modification|Approved|Drawn)$/i;
  const keyNo = (s) => String(parseInt(s, 10));

  /* ───────── chữ trên trang ───────── */
  async function pageItems(page, vp) {
    const tc = await page.getTextContent(), out = [];
    for (const i of tc.items) {
      const s = String(i.str || '').trim(); if (!s) continue;
      const [x, y] = vp.convertToViewportPoint(i.transform[4], i.transform[5]);
      const h = Math.abs(i.height || Math.hypot(i.transform[2], i.transform[3])) * (vp.scale || 1) || 8, w = Math.abs(i.width || 0) * (vp.scale || 1);
      if (out.some((o) => o.s === s && Math.abs(o.x - x) < 1.5 && Math.abs(o.y - y) < 1.5)) continue; // chữ vẽ chồng 2 lần
      out.push({ s, x, y, w, h, cx: x + w / 2, cy: y - h / 2 });
    }
    return out;
  }

  /* ───────── bảng vật tư: tìm tiêu đề "No. | Part No. | Description | Q.tity" rồi gom từng dòng ───────── */
  const PARTLIKE = /^#?[A-Za-z]{0,3}-?\d{3,6}[A-Za-z]?(?:[.\-]\d{1,3})?$/;
  function findTables(items) {
    const tables = [];
    const hdrs = items.filter((i) => /^(part(\s*(no\.?|number|num\.?|#))?|pn|p\/n|part\s*code)$/i.test(i.s));
    for (const ph of hdrs) {
      const same = (re, left) => items.filter((i) => re.test(i.s) && Math.abs(i.y - ph.y) < 10 && (left ? i.x < ph.x : i.x > ph.x)).sort((a, b) => Math.abs(a.x - ph.x) - Math.abs(b.x - ph.x))[0];
      const dh = same(/^(description|desc\.?|item\s*description|name)$/i, false); if (!dh) continue;
      const qh = items.filter((i) => /^(q\.?\s*ty|q\.tity|qty|quantity|q'?ty|no\.?\s*off|pcs)\b/i.test(i.s) && Math.abs(i.y - ph.y) < 10 && i.x > dh.x).sort((a, b) => a.x - b.x)[0];
      const nh = same(/^(no\.?|item(\s*no\.?)?|#|pos\.?|ref\.?)$/i, true);
      // bố cục "No | Part | Q'ty | Description" (số lượng đứng TRƯỚC mô tả)
      const qb = items.filter((i) => /^(q\.?\s*ty|q\.tity|qty|quantity|q'?ty)\.?$/i.test(i.s) && Math.abs(i.y - ph.y) < 10 && i.x > ph.x && i.x < dh.x).sort((a, b) => a.x - b.x)[0], qtyBefore = !!qb && !qh;
      const xNo = nh ? nh.x : ph.x - 22, xP = ph.x, xD = dh.x, xQ = qtyBefore ? qb.x : (qh ? qh.x : dh.x + 260);
      // tiêu đề cột thường căn GIỮA nên không dùng làm mép cột: mỗi dòng = [số thứ tự][mã part][mô tả ...][số lượng] cùng đường cơ sở
      const colNo = (i) => i.x >= xNo - 10 && i.x < xP - 3;
      const QTY = /^\d+(?:[.,]\d+)?\s*(?:MT|M|FT|EA|PCS|PC|SET|SETS|LTR|L|KG|G|ML|NOS|P|S|PR)?$/i;
      const build = (down) => { // bảng có tiêu đề ở TRÊN (dòng đi xuống) hoặc ở DƯỚI (dòng đi lên)
        const cand = items.filter((i) => NUM.test(i.s) && colNo(i) && (down ? i.y > ph.y + 3 : i.y < ph.y - 3)).sort((a, b) => (down ? a.y - b.y : b.y - a.y));
        const out = []; let lastY = ph.y;
        for (const c of cand) {
          const gaps = out.slice(1).map((q, k) => Math.abs(q.y - out[k].y)).sort((a, b) => a - b), med = gaps.length ? gaps[gaps.length >> 1] : 0;
          if (Math.abs(c.y - lastY) > (out.length >= 3 ? Math.max(1.7 * med, 18) : 70)) break; // hết bảng: dòng kế cách xa hơn hẳn nhịp dòng (các số xa hơn là bong bóng trên hình)
          const part = items.filter((i) => i.x > c.x + 2 && i.x < xP + 40 && Math.abs(i.y - c.y) < 9).sort((a, b) => a.x - b.x)[0]; // mã part có thể lệch đường cơ sở với số thứ tự vài px (ô 2 dòng)
          if (!part || part.s.length < 3) continue;
          out.push({ no: c.s, y: c.y, part: part.s.replace(/^#\s*/, ''), right: part.x + part.w, at: [part.x, part.y - part.h, part.w, part.h] }); lastY = c.y;
        }
        return out;
      };
      let dn = build(true), up = build(false), assumed = false;
      if (!dn.length && !up.length) { // OCR bỏ sót chữ số lẻ trong ô số thứ tự: dựng dòng theo cột mã part, đánh số liên tiếp 1…n (số thứ tự BOM thường liên tiếp)
        const cands = items.filter((i) => PARTLIKE.test(i.s) && i.y > ph.y + 3 && i.x >= xP - 8 && i.x <= xP + 90).sort((a, b) => a.y - b.y); let lastY = ph.y; const chain = [];
        for (const c0 of cands) { if (c0.y - lastY > 70) break; const nc = items.filter((i) => NUM.test(i.s) && i.x >= xNo - 12 && i.x < xP - 3 && Math.abs(i.y - c0.y) < 9).sort((a, b) => Math.abs(a.y - c0.y) - Math.abs(b.y - c0.y))[0], prevNo = chain.length ? parseInt(chain[chain.length - 1].no, 10) : 0; chain.push({ no: nc && +nc.s > prevNo ? nc.s : String(prevNo + 1), y: c0.y, part: c0.s, right: c0.x + c0.w, at: [c0.x, c0.y - c0.h, c0.w, c0.h] }); lastY = c0.y; }
        if (chain.length >= 2) { dn = chain; assumed = true; } }
      const down = dn.length >= up.length, anchors = (down ? dn : up).slice().sort((a, b) => a.y - b.y);
      if (!anchors.length) continue;
      const rows = anchors.map((a) => ({ no: a.no, part: a.part, y: a.y, right: a.right, at: a.at, descParts: [], qty: '', assumed }));
      const bottom = anchors[anchors.length - 1].y, xQmin = xQ - 45;
      for (const i of items) {
        if ((down ? (i.y < ph.y + 3 || i.y > bottom + 16) : (i.y > ph.y - 3 || i.y < anchors[0].y - 16)) || i.x < xP + 10) continue;
        let best = null, bd = 1e9; for (const r of rows) { const d = Math.abs(r.y - i.y); if (d < bd) { bd = d; best = r; } }
        if (!best || bd > 14 || i.x < best.right - 1) continue;
        if (qtyBefore) { if (i.x >= xQ - 12 && i.x <= xQ + 26 && bd <= 12 && (QTY.test(i.s) || /^(PAIR|PR|SET|PCS|EA|LOT)$/i.test(i.s))) (best.qc || (best.qc = [])).push(i); else if (i.x > xQ + 26 && i.x < xD + 360) best.descParts.push(i); continue; }
        if (i.x >= xQmin && i.x <= xQ + 24 && bd <= 12 && (QTY.test(i.s) || /^(PAIR|PR|SET|PCS|EA|LOT)$/i.test(i.s))) (best.qc || (best.qc = [])).push(i); else if (i.x < xQ + 12) best.descParts.push(i); // số lượng nằm sát cột Q'ty; chữ số xa hơn là số thứ tự của nhóm cột kế bên
      }
      for (const r of rows) if (r.qc) r.qty = r.qc.sort((a, b) => a.y - b.y || a.x - b.x).map((q) => q.s).filter((x, k) => k === 0 || !/^\d{1,3}$/.test(x)).slice(0, 2).join(' '); // số lượng (token số thứ 2 là số thứ tự của nhóm bảng bên cạnh → bỏ) = chữ gần cột Q.tity nhất
      for (const r of rows) r.desc = r.descParts.sort((a, b) => a.y - b.y || a.x - b.x).map((d) => d.s).join(' ').replace(/\s+/g, ' ').trim();
      const minY = Math.min(ph.y - 14, ...rows.map((r) => r.y - 12)), maxY = Math.max(ph.y + 14, bottom + 16);
      if (assumed) { const dR = Math.max(...rows.map((r) => Math.max(r.right, ...r.descParts.map((d) => d.x + d.w)))); rows.forEach((r) => { r.cellQty = [dR + 3, r.y - 13, dR + 78, r.y + 6]; }); }
      tables.push({ rows: rows.map(({ no, part, desc, qty, at, assumed: asm, cellQty }) => ({ no, part, desc, qty, at, assumed: asm, cellQty })), box: [xNo - 12, minY, assumed ? Math.max(xQ + 70, rows[0].cellQty[2]) : (qtyBefore ? xD + 300 : xQ + 34), maxY] });
    }
    return tables;
  }

  /* Bảng KHÔNG có dòng tiêu đề (tiêu đề đã chuyển thành nét vẽ): tìm cột số thứ tự thẳng hàng, mỗi số có mã part ở bên phải cùng hàng */
  function findTablesNoHeader(items) {
    const cols = new Map();
    for (const c of items) {
      if (!NUM.test(c.s) || c.w > 16) continue;
      const part = items.filter((i) => i.x > c.x + 6 && i.x < c.x + 70 && Math.abs(i.y - c.y) < 5 && PARTLIKE.test(i.s)).sort((a, b) => a.x - b.x)[0];
      if (!part) continue;
      const k = Math.round(c.x / 6); (cols.get(k) || cols.set(k, []).get(k)).push({ c, part });
    }
    const tables = [];
    for (const list of cols.values()) {
      list.sort((a, b) => a.c.y - b.c.y);
      let chain = [];
      const flush = () => {
        if (chain.length >= 4) {
          const rows = chain.map(({ c, part }) => ({ no: c.s, part: part.s, y: c.y, right: part.x + part.w, at: [part.x, part.y - part.h, part.w, part.h], descParts: [], qty: '' }));
          const top = rows[0].y - 14, bottom = rows[rows.length - 1].y + 14; let right = 0;
          const byRow = rows.map(() => []);
          for (const i of items) {
            if (i.y < top || i.y > bottom || i.x < chain[0].part.x + 20) continue;
            if (/^DETAIL\s*[A-Z0-9]*$/i.test(i.s)) continue; // nhãn chi tiết nằm cạnh bảng
            let bi = -1, bd = 1e9; rows.forEach((r, k) => { const d = Math.abs(r.y - i.y); if (d < bd) { bd = d; bi = k; } });
            if (bi < 0 || bd > 9 || i.x < rows[bi].right - 1) continue;
            byRow[bi].push(i);
          }
          rows.forEach((r, k) => { // mô tả + số lượng = cụm chữ liền nhau (khoảng hở < 40) bên phải mã part; chữ xa hơn là hình vẽ
            const sorted = byRow[k].sort((a, b) => a.x - b.x); let prev = r.right;
            for (const i of sorted) { if (i.x - prev > (r.descParts.length ? 40 : 150)) break; if (NUM.test(i.s) && sorted.some((o) => o.x > i.x + 2 && o.x < i.x + 75 && PARTLIKE.test(o.s))) break; /* bắt đầu nhóm cột kế bên */ r.descParts.push(i); prev = Math.max(prev, i.x + i.w); right = Math.max(right, prev); }
          });
          for (const r of rows) {
            const ps = r.descParts.sort((a, b) => a.x - b.x), last = ps[ps.length - 1];
            if (ps.length > 1 && last.w <= 34 && /^\d+(?:[.,]\d+)?\s*(?:MT|M|FT|EA|PCS|SET|LTR|L|KG|ML)?$/i.test(last.s) && last.x > r.right + 50) { r.qty = last.s; ps.pop(); }
            r.desc = ps.sort((a, b) => a.y - b.y || a.x - b.x).map((d) => d.s).join(' ').replace(/\s+/g, ' ').trim();
          }
          tables.push({ rows: rows.map(({ no, part, desc, qty, at }) => ({ no, part, desc, qty, at })), box: [chain[0].c.x - 12, top, right + 10, bottom] });
        }
        chain = [];
      };
      for (const e of list) { if (chain.length && e.c.y - chain[chain.length - 1].c.y > 60) flush(); chain.push(e); }
      flush();
    }
    return tables;
  }

  /* ───────── khung tên / bảng sửa đổi (không phải bong bóng) + tên bản vẽ ───────── */
  /* Một số PDF gộp hai ô bảng vào một đoạn chữ: "05 32375" (số thứ tự + mã part), "32376 Brass 3/4" … hose tail" (mã part + mô tả) → tách lại để đọc bảng */
  function splitCompound(items) {
    const out = [], PN = '\\d{4,6}(?:[.\\-]\\d{1,3})?|\\d{3,5}-\\d{1,2}|[A-Z]{1,3}-?\\d{3,6}', R1 = new RegExp('^(\\d{1,3})\\s+(' + PN + ')$'), R2 = new RegExp('^(' + PN + ')\\s+(\\p{L}.{2,})$', 'u');
    for (const it of items) {
      const mh = /^(item\s*no\.?|no\.?)\s+(part\s*(?:no\.?|number|#)|pn)$/i.exec(it.s);
      if (mh) { const cut = it.s.length - mh[2].length, fx = it.w * cut / it.s.length; out.push({ ...it, s: mh[1], w: fx - 2, cx: it.x + (fx - 2) / 2 }); out.push({ ...it, s: mh[2], x: it.x + fx, w: it.w - fx, cx: it.x + fx + (it.w - fx) / 2 }); continue; }
      const m1 = R1.exec(it.s), m2 = !m1 && R2.exec(it.s), len = it.s.length;
      if (m1 || m2) { const a = m1 ? m1[1] : m2[1], b = m1 ? m1[2] : m2[2], cut = it.s.indexOf(b, a.length), fx = it.w * cut / len;
        out.push({ ...it, s: a, w: it.w * a.length / len, cx: it.x + it.w * a.length / len / 2 }); out.push({ ...it, s: b, x: it.x + fx, w: it.w - fx, cx: it.x + fx + (it.w - fx) / 2 }); }
      else out.push(it);
    }
    return out;
  }

  function titleBlock(items, W, H) {
    const lab = items.filter((i) => TB_LABEL.test(i.s) && i.y > H * 0.62);
    if (lab.length < 3) return { box: null, title: '' };
    const x0 = Math.min(...lab.map((i) => i.x)) - 14, x1 = Math.max(...lab.map((i) => i.x + i.w)) + 50, y1 = H; let y0 = Math.min(...lab.map((i) => i.y)) - 16;
    // bảng sửa đổi: các dòng "01 | 13-08-26 | tên | nội dung" nằm NGAY TRÊN dòng tiêu đề (Rev. Date Drawn Approved…) cũng thuộc khung tên — kéo khung lên qua các dòng liền nhau
    for (let k = 0; k < 6; k++) { const above = items.filter((i) => i.y < y0 + 16 && i.y >= y0 - 15 && i.x >= x0 && i.x <= x1 && i.y > H * 0.5 && !lab.includes(i)); if (!above.length || !above.some((i) => /\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/.test(i.s))) break; y0 = Math.min(...above.map((i) => i.y)) - 14; } // chỉ kéo lên qua dòng có NGÀY (dòng của bảng sửa đổi), không nuốt phần hình bên trên
    const tl = items.find((i) => i.s.toUpperCase() === 'TITLE' && i.y > H * 0.62);
    let title = '';
    if (tl) { const c = items.filter((i) => i.y > tl.y && i.y < tl.y + 48 && i.x > tl.x - 6 && i.x < tl.x + 320).sort((a, b) => b.h - a.h)[0]; if (c) title = c.s; }
    return { box: [x0, y0, x1, y1], title };
  }
  const inBox = (p, b) => b && p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3];

  /* ───────── nét vẽ màu (ống, dây) từ danh sách lệnh vẽ của pdf.js ───────── */
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const ap = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  async function coloredPaths(lib, page, vp, cap) {
    const OPS = lib.OPS, ol = await page.getOperatorList(), fn = ol.fnArray, ar = ol.argsArray;
    let ctm = vp.transform.slice(), stack = [], stroke = [0, 0, 0], lw = 1; const out = [], arrowPolys = [], smallStrokes = []; let segs = 0;
    const strokeOps = new Set([OPS.stroke, OPS.closeStroke, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke]);
    const fillOps = new Set([OPS.fill, OPS.eoFill, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke]);
    const sat = (c) => Math.max(...c) - Math.min(...c);
    let pending = null, rectPath = false;
    const flushStroke = () => {
      if (!pending || rectPath) return;
      for (const pl of pending) if (pl.pts.length >= 2 && pl.pts.length <= 3 && smallStrokes.length < 20000) { const xs = pl.pts.map((q) => q[0]), ys = pl.pts.map((q) => q[1]); if (Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) <= 12) smallStrokes.push(pl.pts); }
      if (sat(stroke) < 60 || Math.max(...stroke) < 90) return; // bỏ đen / xám / trắng
      for (const pl of pending) if (pl.pts.length >= 2) { out.push({ rgb: stroke.slice(), w: Math.max(0.4, lw * Math.hypot(ctm[0], ctm[1])), pts: pl.pts }); segs += pl.pts.length - 1; }
    };
    const flushFill = () => { if (!pending || rectPath) return; for (const pl of pending) if (pl.pts.length >= 3 && pl.pts.length <= 7) arrowPolys.push(pl.pts); };
    for (let i = 0; i < fn.length; i++) {
      const f = fn[i], a = ar[i];
      if (f === OPS.save) stack.push([ctm.slice(), stroke.slice(), lw]);
      else if (f === OPS.restore) { const s = stack.pop(); if (s) { ctm = s[0]; stroke = s[1]; lw = s[2]; } }
      else if (f === OPS.transform) ctm = mul(ctm, a);
      else if (f === OPS.paintFormXObjectBegin) { stack.push([ctm.slice(), stroke.slice(), lw]); if (a && a[0]) ctm = mul(ctm, a[0]); }
      else if (f === OPS.paintFormXObjectEnd) { const s = stack.pop(); if (s) { ctm = s[0]; stroke = s[1]; lw = s[2]; } }
      else if (f === OPS.setLineWidth) lw = a[0];
      else if (f === OPS.setStrokeRGBColor) stroke = [a[0], a[1], a[2]];
      else if (f === OPS.setStrokeGray) { const g = a[0] * 255; stroke = [g, g, g]; }
      else if (f === OPS.setStrokeCMYKColor) { const [c, m, y, k] = a; stroke = [255 * (1 - c) * (1 - k), 255 * (1 - m) * (1 - k), 255 * (1 - y) * (1 - k)]; }
      else if (f === OPS.constructPath) {
        const ops = a[0], co = a[1]; let ci = 0, cur = null, pl = null, isRect = false; const polys = [];
        const P = (x, y) => ap(ctm, x, y);
        for (const op of ops) {
          if (op === OPS.moveTo) { cur = P(co[ci], co[ci + 1]); ci += 2; pl = { pts: [cur] }; polys.push(pl); }
          else if (op === OPS.lineTo) { cur = P(co[ci], co[ci + 1]); ci += 2; if (pl) pl.pts.push(cur); }
          else if (op === OPS.curveTo || op === OPS.curveTo2 || op === OPS.curveTo3) {
            let x1, y1, x2, y2, x3, y3;
            if (op === OPS.curveTo) { [x1, y1, x2, y2, x3, y3] = [co[ci], co[ci + 1], co[ci + 2], co[ci + 3], co[ci + 4], co[ci + 5]]; ci += 6; }
            else if (op === OPS.curveTo2) { x1 = null; [x2, y2, x3, y3] = [co[ci], co[ci + 1], co[ci + 2], co[ci + 3]]; ci += 4; }
            else { [x1, y1, x3, y3] = [co[ci], co[ci + 1], co[ci + 2], co[ci + 3]]; x2 = x3; y2 = y3; ci += 4; }
            const p3 = P(x3, y3); if (cur && pl) { const p1 = x1 === null ? cur : P(x1, y1), p2 = P(x2, y2); for (let k = 1; k <= 4; k++) { const t = k / 4, u = 1 - t; pl.pts.push([u * u * u * cur[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * cur[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]); } } cur = p3;
          } else if (op === OPS.closePath) { if (pl && pl.pts.length > 1) pl.pts.push(pl.pts[0]); }
          else if (op === OPS.rectangle) { isRect = true; ci += 4; }
        }
        pending = polys; rectPath = isRect;
      } else if (strokeOps.has(f) || fillOps.has(f)) { if (fillOps.has(f)) flushFill(); if (strokeOps.has(f)) flushStroke(); if (f !== OPS.fillStroke && f !== OPS.eoFillStroke) pending = null; else pending = null; }
      else if (f === OPS.endPath) pending = null;
      if (segs > cap) break;
    }
    return { paths: out, arrows: arrowsFrom(arrowPolys).concat(vArrows(smallStrokes)) };
  }

  /* Mũi tên hở dạng chữ V: hai nét ngắn chụm ở đỉnh (hoặc một nét 3 điểm), góc 15–70° */
  function vArrows(strokes) {
    const out = [], seen = new Set(), ends = new Map(), key = (q) => Math.round(q[0] / 0.8) + ',' + Math.round(q[1] / 0.8);
    const test = (apex, a, c) => {
      const v1 = [a[0] - apex[0], a[1] - apex[1]], v2 = [c[0] - apex[0], c[1] - apex[1]], l1 = Math.hypot(...v1), l2 = Math.hypot(...v2);
      if (l1 < 1.2 || l2 < 1.2 || l1 > 11 || l2 > 11 || Math.max(l1, l2) / Math.min(l1, l2) > 1.7) return;
      const ang = Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / (l1 * l2)))) * 180 / Math.PI; if (ang < 14 || ang > 75) return;
      const mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2, dx = apex[0] - mx, dy = apex[1] - my, L = Math.hypot(dx, dy); if (L < 0.8) return;
      const k = Math.round(apex[0] / 3) + ',' + Math.round(apex[1] / 3); if (seen.has(k)) return; seen.add(k); out.push({ x: (apex[0] + mx) / 2, y: (apex[1] + my) / 2, dx: dx / L, dy: dy / L });
    };
    for (const st of strokes) {
      if (st.length === 3) test(st[1], st[0], st[2]);
      else { for (const q of [st[0], st[1]]) { const k = key(q); (ends.get(k) || ends.set(k, []).get(k)).push(st); } }
    }
    for (const list of ends.values()) if (list.length === 2) { const [s1, s2] = list; if (s1 === s2) continue; const k = (q) => key(q); const shared = [s1[0], s1[1]].find((q) => k(q) === k(s2[0]) || k(q) === k(s2[1])); if (!shared) continue; const o1 = k(s1[0]) === k(shared) ? s1[1] : s1[0], o2 = k(s2[0]) === k(shared) ? s2[1] : s2[0]; test(shared, o1, o2); }
    return out;
  }

  /* Mũi tên chiều dòng chảy trên bản vẽ = hình tam giác / mũi tên đặc nhỏ → { x, y, dx, dy } (hướng từ đáy về đỉnh) */
  function arrowsFrom(polys) {
    const out = [];
    for (const raw of polys) {
      const pts = raw.slice(); if (pts.length > 1 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.01) pts.pop();
      if (pts.length < 3 || pts.length > 5) continue;
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
      if (Math.max(w, h) > 18 || Math.max(w, h) < 2.2) continue;
      const cx = xs.reduce((a, b) => a + b, 0) / pts.length, cy = ys.reduce((a, b) => a + b, 0) / pts.length;
      let apex, base;
      if (pts.length === 3) {
        const e = [0, 1, 2].map((i) => Math.hypot(pts[(i + 1) % 3][0] - pts[i][0], pts[(i + 1) % 3][1] - pts[i][1])); const k = e.indexOf(Math.min(...e)), oth = (e[0] + e[1] + e[2] - e[k]) / 2;
        if (e[k] > 0.85 * oth) continue; // gần đều: không rõ hướng
        apex = pts[(k + 2) % 3]; const a = pts[k], b = pts[(k + 1) % 3]; base = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      } else { // mũi tên có khuyết / hình thoi: đỉnh = điểm xa tâm nhất
        let bi = 0, bd = -1; pts.forEach((p, i) => { const d = Math.hypot(p[0] - cx, p[1] - cy); if (d > bd) { bd = d; bi = i; } });
        apex = pts[bi]; const rest = pts.filter((_, i) => i !== bi); base = [rest.reduce((a, p) => a + p[0], 0) / rest.length, rest.reduce((a, p) => a + p[1], 0) / rest.length];
      }
      const dx = apex[0] - base[0], dy = apex[1] - base[1], L = Math.hypot(dx, dy); if (L < 1) continue;
      out.push({ x: cx, y: cy, dx: dx / L, dy: dy / L });
    }
    return out;
  }

  /* Đặt chiều cho từng nét màu theo các mũi tên gần nhất, rồi lan sang các nét nối liền (cùng màu). pts của nét ngược chiều được đảo lại → "đi từ đầu đến cuối" = chiều chảy.
   * Trả số nét xác định được chiều; nét không có chiều → flow = false (chỉ vẽ tĩnh, không chạy giả). */
  function orientPaths(paths, arrows) {
    const cell = 12, grid = new Map(), key = (cx, cy) => cx + ',' + cy, segOf = [];
    paths.forEach((p, pi) => { p.flow = false; p.dir = 0; for (let j = 0; j < p.pts.length - 1; j++) { const a = p.pts[j], b = p.pts[j + 1]; const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, k = key(Math.floor(mx / cell), Math.floor(my / cell)); (grid.get(k) || grid.set(k, []).get(k)).push([pi, j]); } });
    const votes = new Map();
    for (const ar of arrows) {
      let best = null, bd = 9;
      for (let gx = Math.floor((ar.x - 9) / cell); gx <= Math.floor((ar.x + 9) / cell); gx++) for (let gy = Math.floor((ar.y - 9) / cell); gy <= Math.floor((ar.y + 9) / cell); gy++) {
        for (const [pi, j] of grid.get(key(gx, gy)) || []) {
          const a = paths[pi].pts[j], b = paths[pi].pts[j + 1], vx = b[0] - a[0], vy = b[1] - a[1], L = Math.hypot(vx, vy); if (L < 0.5) continue;
          const cosA = Math.abs((vx * ar.dx + vy * ar.dy) / L); if (cosA < 0.88) continue; // song song với mũi tên (≤ ~28°)
          const t = Math.max(0, Math.min(1, ((ar.x - a[0]) * vx + (ar.y - a[1]) * vy) / (L * L))), d = Math.hypot(a[0] + vx * t - ar.x, a[1] + vy * t - ar.y);
          if (d < bd) { bd = d; best = { pi, sign: (vx * ar.dx + vy * ar.dy) > 0 ? 1 : -1 }; }
        }
      }
      if (best) votes.set(best.pi, (votes.get(best.pi) || 0) + best.sign);
    }
    for (const [pi, v] of votes) if (v !== 0) paths[pi].dir = v > 0 ? 1 : -1;
    // đảo các nét ngược chiều
    paths.forEach((p) => { if (p.dir === -1) { p.pts = p.pts.slice().reverse(); p.dir = 1; } });
    // lan truyền theo đầu mút nối nhau
    const ends = new Map(), ek = (pt) => Math.round(pt[0] / 1.5) + ',' + Math.round(pt[1] / 1.5), near = (pt) => { const x = Math.round(pt[0] / 1.5), y = Math.round(pt[1] / 1.5), o = []; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) o.push((x + dx) + ',' + (y + dy)); return o; };
    paths.forEach((p, pi) => { for (const [which, pt] of [[0, p.pts[0]], [1, p.pts[p.pts.length - 1]]]) { const k = ek(pt); (ends.get(k) || ends.set(k, []).get(k)).push([pi, which]); } });
    const sameCol = (a, b) => Math.hypot(a.rgb[0] - b.rgb[0], a.rgb[1] - b.rgb[1], a.rgb[2] - b.rgb[2]) < 60;
    const queue = []; paths.forEach((p, pi) => { if (p.dir === 1) queue.push(pi); });
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    for (let qi = 0; qi < queue.length; qi++) {
      const pi = queue[qi], p = paths[pi];
      for (const [which, pt] of [[0, p.pts[0]], [1, p.pts[p.pts.length - 1]]]) { // which 1 = đầu ra (dòng chảy đi tiếp ra khỏi đó), 0 = đầu vào
        for (const k of near(pt)) for (const [ni, nw] of ends.get(k) || []) {
          if (ni === pi) continue; const n = paths[ni]; if (n.dir !== 0 || !sameCol(p, n)) continue;
          const npt = nw === 0 ? n.pts[0] : n.pts[n.pts.length - 1]; if (dist(pt, npt) > 2) continue;
          // đầu ra của p nối vào n: n phải bắt đầu tại đó (nw = 0); đầu vào của p: n phải kết thúc tại đó (nw = 1)
          const needStart = which === 1; if ((nw === 0) !== needStart) n.pts.reverse(); n.dir = 1; queue.push(ni);
        }
      }
    }
    // lan theo "láng giềng gần nhất": ống vẽ bằng 2 nét song song / đứt đoạn → nét chưa có chiều lấy chiều của nét song song gần nhất cùng màu
    const segDir = (p, j) => { const A = p.pts[j], B = p.pts[j + 1], vx = B[0] - A[0], vy = B[1] - A[1], L = Math.hypot(vx, vy); return L < 0.01 ? null : { x: (A[0] + B[0]) / 2, y: (A[1] + B[1]) / 2, ux: vx / L, uy: vy / L, L }; };
    const cell2 = 14; let changed = true;
    for (let pass = 0; pass < 8 && changed; pass++) {
      changed = false; const g2 = new Map();
      paths.forEach((p, pi) => { if (p.dir !== 1) return; for (let j = 0; j < p.pts.length - 1; j++) { const d = segDir(p, j); if (!d) continue; const k = Math.floor(d.x / cell2) + ',' + Math.floor(d.y / cell2); (g2.get(k) || g2.set(k, []).get(k)).push([pi, d]); } });
      const todo = [];
      paths.forEach((p, pi) => { if (p.dir === 1 || p.pts.length < 2) return; let best = null; for (let j = 0; j < p.pts.length - 1; j++) { const d = segDir(p, j); if (d && (!best || d.L > best.L)) best = d; } if (!best) return;
        let hit = null, bd = 16;
        for (let gx = Math.floor((best.x - 16) / cell2); gx <= Math.floor((best.x + 16) / cell2); gx++) for (let gy = Math.floor((best.y - 16) / cell2); gy <= Math.floor((best.y + 16) / cell2); gy++) for (const [ni, d] of g2.get(gx + ',' + gy) || []) {
          if (!sameCol(paths[ni], p)) continue; const c = best.ux * d.ux + best.uy * d.uy; if (Math.abs(c) < 0.86) continue; const dist = Math.hypot(d.x - best.x, d.y - best.y); if (dist < bd) { bd = dist; hit = c > 0 ? 1 : -1; } }
        if (hit) todo.push([pi, hit]); });
      for (const [pi, sg] of todo) { const p = paths[pi]; if (sg < 0) p.pts.reverse(); p.dir = 1; changed = true; }
    }
    let known = 0; for (const p of paths) { if (p.dir === 1) { p.flow = true; known++; } }
    return known;
  }

  /* ───────── bản vẽ lamination / quy trình thi công: số trên hình là BƯỚC (không phải mã part) ───────── */
  const VI_CH = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
  const LABEL_RE = /^(?:step|b[uư][oớơ]c|bước)\s*(\d{1,2}(?:\.\d{1,2})?)\s*[:.\-)]\s*(\p{L}.{2,})$/iu; // "STEP 1: STACK ONE EDB600…" / "Bước 1: Phủ 1 lớp…"
  const STEP_RE = /^(\d{1,2}(?:\.\d{1,2})?)\s*(?:[.)]\s*|\s+)(\p{L}.{2,})$/u;
  const VI_KW = /\b(l[oơớ]p|lop|l[eé]p|[il1]6p|[il]dp|m[oôộé]t|mot|hai|b[oố]n|bon|n[aă]m|s[aá]u|ph[uủ]|cho|c[aạ]nh|b[eê]n|ph[ií]a|tr[uư][oớơ]c|truoc|trugc|[dđ][aặ]t|nh[uư]|h[iì]nh|r[oộ]ng|d[aà]i|d[aà]y|to[aà]n|m[eé]p|t[aạ]i|l[eê]n|ch[oồ]ng|kh[uô]n|k[eé]o|bu[oồ]m|gia|co)\b/giu;
  const EN_KW = /\b(one|two|three|four|five|six|seven|eight|layers?|long|wide|full|cover|place|side|patch|shown|lap|onto|over|with|and|the|of|at|on|from|into|insert|stack|lay|top|edges?|between|opening|capping|as|fwd|aft)\b/gi;
  const rowsOf = (items) => { // gom chữ cùng dòng, tách thành đoạn khi hở > 40
    const sorted = items.slice().sort((a, b) => a.y - b.y || a.x - b.x), rows = [];
    for (const it of sorted) { const r = rows.find((q) => Math.abs(q.y - it.y) < 3.5); if (r) r.items.push(it); else rows.push({ y: it.y, items: [it] }); }
    const segs = [];
    for (const r of rows) { r.items.sort((a, b) => a.x - b.x); let cur = null; for (const it of r.items) { if (cur && it.x - cur.right < 40) { cur.text += (/\s$/.test(cur.text) || /^[.,;:)]/.test(it.s) ? '' : ' ') + it.s; cur.right = Math.max(cur.right, it.x + it.w); cur.items.push(it); } else { cur = { x: it.x, y: r.y, right: it.x + it.w, text: it.s, items: [it] }; segs.push(cur); } } }
    for (const sg of segs) sg.h = sg.items.reduce((a, b) => a + (b.h || 8), 0) / sg.items.length;
    return segs.sort((a, b) => a.y - b.y || a.x - b.x);
  };
  const MAT_WORDS = /\b(GEL ?COAT|SORIC|COREMAT|PLYWOOD|HD-?FOAM|AB-?FOAM|H-?FOAM|FOAM|PEEL ?PLY|SHADE ?CLOTH|CHOP|VINYLESTER|ALLOY|BALSA|FLOW ?MEDIA|INFUSION MESH|RELEASE|PVA|WAX|MOULD?|CORE)\b/gi;
  const MAT_CODE = /(?<![A-Za-z0-9])([A-Z]{2,6})\s?(\d{3,4})(?![A-Za-z0-9])/g;
  const MAT_SKIP = new Set(['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'OVER', 'WIDE', 'LONG', 'SIZE', 'ABOUT', 'SW', 'NO', 'MM', 'STEP', 'ST', 'PAGE', 'REV', 'PART', 'SC', 'WI', 'GWI', 'DWG']);
  function materialsIn(text, legend) {
    const out = new Set(), t = String(text || '');
    for (const m of t.matchAll(MAT_CODE)) if (!MAT_SKIP.has(m[1].toUpperCase())) out.add(m[1].toUpperCase() + m[2]);
    for (const m of t.matchAll(MAT_WORDS)) out.add(m[1].toUpperCase().replace(/\s+/g, ''));
    for (const L of legend || []) { if (L.name.length < 3) continue; const re = new RegExp('(?<![A-Za-z0-9])' + L.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/([A-Za-z])(\d)/g, '$1\\s?$2') + '(?![A-Za-z0-9])', 'i'); if (re.test(t)) out.add(L.name.toUpperCase().replace(/\s+/g, '')); }
    const arr = [...out]; return arr.filter((x) => !arr.some((y) => y !== x && y.length > x.length && y.startsWith(x) && /^\d+$/.test(y.slice(x.length))));
  }
  function findLegend(items, H) { // hàng nhãn vật liệu (CSM450 · EBX · QX800 …) ngay dưới đầu trang, mỗi nhãn kèm hướng sợi (0/90, +45/-45) ở trên nó
    const cand = items.filter((i) => i.y < H * 0.2 && i.s.length <= 12 && /^[A-Za-z][A-Za-z0-9\-\/ ]*$/.test(i.s)), byY = [];
    for (const i of cand) { const r = byY.find((q) => Math.abs(q.y - i.y) < 3); if (r) r.items.push(i); else byY.push({ y: i.y, items: [i] }); }
    const best = byY.sort((a, b) => b.items.length - a.items.length)[0]; if (!best || best.items.length < 6) return [];
    return best.items.sort((a, b) => a.x - b.x).map((l) => ({ name: l.s, x: l.cx, y: l.y, orient: items.filter((o) => o.y < l.y - 3 && o.y > l.y - 60 && Math.abs(o.cx - l.cx) < 26 && /^[0-9+\-\/ a-z]+$/i.test(o.s)).sort((a, b) => a.y - b.y || a.x - b.x).map((o) => o.s).join(' ').trim() }));
  }
  /* OCR đọc các đường chấm / nét đứt thành chuỗi rác ("ãẽãẽãẽ…", "RRRRREEE…") — bỏ các từ rác và 1–2 từ ngắn đứng ngay trước nó ("SỐ", "CỐ") */
  function cleanOcr(txt) {
    const toks = String(txt || '').split(/\s+/).filter(Boolean), out = [];
    for (const t0 of toks) { if (/(.)\1{3,}/u.test(t0) || /[ãẽẫẵ]{2,}/iu.test(t0) || /^[.…·_\-]{3,}$/.test(t0) || (/[ãẽ]/i.test(t0) && t0.length > 6 && !/\p{Ll}{3}/u.test(t0.replace(/[ãẽ]/gi, '')))) { while (out.length && out.length <= 2 && out[out.length - 1].length <= 3) out.pop(); continue; } out.push(t0); }
    return out.join(' ').replace(/^[.…·\s]+/, '').trim();
  }
  function parseSteps(pages) {
    const steps = new Map(), stages = new Map(); let legend = [];
    for (const pg of pages) {
      if (!legend.length) legend = findLegend(pg.items, pg.h);
      const segs = rowsOf(pg.items), stepSegs = [];
      for (const sg of segs) {
        const hm = /^(?:stage|giai\s*đoạn|giải\s*đoạn)\s*(\d+)\s*[:.\-]?\s*(.*)$/iu.exec(sg.text); if (hm) { const n = +hm[1], vi = /^gi/i.test(sg.text), skey = pg.n + ':' + n, st = stages.get(skey) || { n, page: pg.n }; if (vi) { st.vi = hm[2]; st.vx = sg.x; st.vy = sg.y; } else { st.en = hm[2]; st.x = sg.x; st.y = sg.y; st.page = pg.n; } stages.set(skey, st); continue; }
        sg.text = sg.text.replace(/^[^\p{L}\p{N}]*(?:\p{L}{1,2}[)\]}|]\s*|[(\[{|]+\s*)/u, '').trim(); // OCR: ô oval trống đầu dòng bị đọc thành "C) " / "(] "
        if (/DISTRICT|HCMC|VIETNAM|\bTEL\b|\bFAX\b|copyright|property of/i.test(sg.text)) continue;
        const lm = LABEL_RE.exec(sg.text), m = lm || STEP_RE.exec(sg.text); if (!m || /^\d/.test(m[2]) || sg.y > pg.h * 0.93) continue;
        if (pg.titleBox && sg.x > pg.titleBox[0] && sg.y > pg.titleBox[1]) continue;
        stepSegs.push({ sg, no: m[1], text: cleanOcr(m[2]), vi: VI_CH.test(m[2]) || /^b[uư]oc|^bước/i.test(sg.text), h: sg.h, labeled: !!lm });
      }
      for (const o of segs) { // dòng xuống hàng không có số: nối vào bước ngay phía trên cùng cột
        if (stepSegs.some((q) => q.sg === o) || /^(stage|giai|giải)/i.test(o.text) || o.text.length < 3 || /^[\d.\s]+$/.test(o.text)) continue;
        let host = null; for (const q of stepSegs) if (q.sg.y < o.y && o.y - q.sg.y <= 16 && Math.abs(o.x - q.sg.x) <= 30 && (!host || q.sg.y > host.sg.y)) host = q;
        if (host && o.h >= host.h * 0.85 && !/^\d{1,2}(\.\d)?\s*[.)]?\s*\p{L}/u.test(o.text) && !LABEL_RE.test(o.text)) host.text += ' ' + o.text.trim();  // dòng nhỏ hơn (chữ Việt màu xanh) không phải phần nối tiếp của câu Anh
      }
      // Ngôn ngữ từng dòng: dấu tiếng Việt hoặc từ khoá Việt (kể cả khi OCR làm mất dấu: "MOT LOP", "Mét I6p", "phu") so với từ khoá Anh. Hoà → dòng nhỏ hơn là tiếng Việt (nếu 2 cỡ chữ rõ rệt).
      // KHÔNG dựa hẳn vào cỡ chữ: chữ Việt in hoa có dấu cao hơn chữ Anh nên dễ nhầm.
      for (const q of stepSegs) { const tx = q.text, v = (VI_CH.test(tx) ? 2 : 0) + (tx.match(VI_KW) || []).length, e = (tx.match(EN_KW) || []).length; q.lang = v > e ? 'vi' : e > v ? 'en' : ''; }
      { const hs = stepSegs.map((q) => q.h).sort((a, b) => a - b);
        if (hs.length >= 4) { const lo = hs[Math.floor(hs.length * 0.25)], hi = hs[Math.floor(hs.length * 0.75)];
          if (lo < 0.85 * hi) { const thr = (lo + hi) / 2; stepSegs.forEach((q) => { if (!q.lang) q.lang = q.h < thr ? 'vi' : 'en'; }); } } }
      // dòng Việt ghép với dòng Anh ngay phía trên nó theo VỊ TRÍ (bản vẽ có thể ghi nhầm số ở dòng Việt); ưu tiên dòng Anh cùng số
      for (const q of stepSegs) if (q.lang === 'vi') { let par = null; for (const bq of stepSegs) if (bq !== q && bq.lang !== 'vi' && bq.sg.y < q.sg.y && q.sg.y - bq.sg.y <= 40 && Math.abs(bq.sg.x - q.sg.x) <= 60 && (!par || (bq.no === q.no && par.no !== q.no) || (bq.sg.y > par.sg.y && !(par.no === q.no && bq.no !== q.no)))) par = bq; q.parent = par; }
      for (const q of stepSegs) {
        const sk = pg.n + ':' + (q.parent ? q.parent.no : q.no), st = steps.get(sk) || { id: sk, labeled: q.labeled, no: q.parent ? q.parent.no : q.no, key: parseFloat(q.parent ? q.parent.no : q.no), page: pg.n, x: q.sg.x, y: q.sg.y, en: '', vi: '', nth: 0 }; st.nth++;
        if (q.lang === 'vi') { if (!st.vi) { st.vi = q.text; st.viSeg = q.sg; st.viRight = Math.max(q.sg.right, q.parent ? q.parent.sg.right : 0); } }
        else if (q.lang === 'en') { if (!st.en) { st.en = q.text; st.enH = q.h; st.enSeg = q.sg; } else if (!st.vi && q.text !== st.en) { st.vi = q.text; st.viSeg = q.sg; } }
        else if (!st.en) { st.en = q.text; st.enH = q.h; st.enSeg = q.sg; } else if (!st.vi && q.text !== st.en) { st.vi = q.text; st.viSeg = q.sg; }
        if (!st.ex) { st.x = q.sg.x; st.y = q.sg.y; st.ex = 1; } steps.set(sk, st);
      }
      pg._stepStarts = new Set(stepSegs.map((q) => q.sg.items[0]));
    }
    // chỉ giữ trang có chuỗi số bước liền nhau (≥ 3 số nguyên liên tiếp) hoặc có nhãn "STEP n:" — loại dòng rác như địa chỉ "7 GO O MOI ST…" trong khung tên
    const okPage = new Map();
    for (const pgn of new Set([...steps.values()].map((x) => x.page))) { const nums = [...new Set([...steps.values()].filter((x) => x.page === pgn).map((x) => Math.floor(x.key)))].sort((a, b) => a - b); let run = 1, best = 1; for (let i = 1; i < nums.length; i++) { run = nums[i] === nums[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); } okPage.set(pgn, best >= 3 || [...steps.values()].some((x) => x.page === pgn && x.labeled)); }
    const list = [...steps.values()].filter((s2) => (s2.en || s2.vi) && okPage.get(s2.page)).sort((a, b) => a.page - b.page || a.key - b.key);
    // giai đoạn: mỗi tiêu đề bắt đầu từ bước gần nó nhất (bên dưới / bên phải), áp dụng cho tới tiêu đề kế
    const starts = [...stages.values()].filter((g) => g.en !== undefined).map((g) => { let best = null, bd = 1e9; for (const s2 of list) { if (s2.page !== g.page || s2.y < g.y - 5 || s2.x < g.x - 60) continue; const d = Math.hypot(s2.x - g.x, (s2.y - g.y) * 1.2); if (d < bd) { bd = d; best = s2; } } return best ? { g, from: best.key } : null; }).filter(Boolean).sort((a, b) => a.from - b.from);
    for (const s2 of list) { if (s2.viSeg) { const g = s2.viSeg, hh = g.h * 0.72; s2.viBox = { page: s2.page, x0: g.x, x1: s2.viRight || g.right, y0: g.y - hh, y1: g.y }; } delete s2.viRight; delete s2.viSeg; delete s2.enSeg; let cur = null; for (const q of starts) if (q.g.page === s2.page && q.from <= s2.key) cur = q.g; s2.stage = cur ? cur.n : 0; s2.mats = materialsIn((s2.en || '') + ' ' + (s2.vi || ''), legend); }
    // phạm vi đánh số: số bước nằm gần hết ở 1 trang (bong bóng ở các trang chi tiết dùng chung) → 'doc'; mỗi trang có bộ bước riêng đánh số lại từ 1 → 'page'
    const per = new Map(); list.forEach((x) => per.set(x.page, (per.get(x.page) || 0) + 1)); let mainPage = 0, mx = 0; for (const [pgn, n] of per) if (n > mx) { mx = n; mainPage = pgn; }
    const pagesOf = new Map(); list.forEach((x) => (pagesOf.get(x.no) || pagesOf.set(x.no, new Set()).get(x.no)).add(x.page));
    const scope = [...pagesOf.values()].some((st) => st.size > 1) ? 'page' : 'doc'; // cùng một số bước xuất hiện ở nhiều trang → mỗi trang đánh số lại → tách theo trang
    return { list, scope, mainPage, stages: [...stages.values()].sort((a, b) => a.page - b.page || a.n - b.n).map((g) => ({ n: g.n, page: g.page, en: g.en || '', vi: g.vi || '' })), legend };
  }

  /* Vòng tròn đánh số (bong bóng) từ nét vẽ: nét khép kín, bao hình vuông 10–36 điểm, chu vi ≈ π·đường kính → dùng khi PDF không có chữ (OCR đọc số trong vòng) */
  function findCircles(paths) {
    const out = [];
    for (const p of paths) {
      const n = p.pts.length; if (n < 8) continue;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, per = 0;
      for (let i = 0; i < n; i++) { const q = p.pts[i]; x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); if (i) per += Math.hypot(q[0] - p.pts[i - 1][0], q[1] - p.pts[i - 1][1]); }
      const w = x1 - x0, h = y1 - y0, d = (w + h) / 2; if (d < 10 || d > 36 || Math.abs(w - h) > 0.16 * d) continue;
      if (Math.hypot(p.pts[0][0] - p.pts[n - 1][0], p.pts[0][1] - p.pts[n - 1][1]) > 0.3 * d) continue;
      if (Math.abs(per - Math.PI * d) > 0.28 * Math.PI * d) continue;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; if (out.some((c) => Math.hypot(c.cx - cx, c.cy - cy) < 3)) continue; out.push({ cx, cy, d });
    }
    return out;
  }

  /* ───────── tổng hợp ───────── */
  async function analyze(lib, doc, opts) {
    opts = opts || {}; const pages = [], bomAll = []; let ocrUsed = false;
    const nP = Math.min(doc.numPages, opts.maxPages || 14);
    for (let n = 1; n <= nP; n++) {
      if (opts.onProgress) opts.onProgress(n, nP);
      if (opts.onlyPages && !opts.onlyPages.includes(n)) { try { const pg0 = await doc.getPage(n), v0 = pg0.getViewport({ scale: 1 }); pages.push({ n, w: v0.width, h: v0.height, items: [], tables: [], titleBox: null, title: '', paths: [], arrows: 0, orientedPaths: 0, balloons: [] }); } catch (e) { /* bỏ */ } continue; } // chỉ dùng khi kiểm thử
      try {
      const page = await doc.getPage(n), vp = page.getViewport({ scale: 1 });
      let items0 = splitCompound(await pageItems(page, vp)); if (items0.length < 3 && opts.ocr) { try { const oi = await opts.ocr(page, vp, n); if (oi && oi.length) { items0 = splitCompound(oi); ocrUsed = true; } } catch (e) { console.warn('pdf3d ocr', e); } }
      const W = vp.width, H = vp.height, items = items0, tables = (() => { const t = findTables(items); return t.length ? t : findTablesNoHeader(items); })(), tb = titleBlock(items, W, H);
      let paths = [], arrows = []; try { if (!opts.noPaths) { const r = await coloredPaths(lib, page, vp, opts.maxSegs || 90000); paths = r.paths; arrows = r.arrows; } } catch (e) { paths = []; }
      let known = 0; try { known = orientPaths(paths, arrows); } catch (e) { paths.forEach((p) => { p.flow = false; }); }
      pages.push({ n, w: W, h: H, items, tables, titleBox: tb.box, title: tb.title, paths, arrows: arrows.length, orientedPaths: known, balloons: [] });
      for (const t of tables) for (const r of t.rows) bomAll.push({ ...r, page: n });
      } catch (e) { console.warn('pdf3d page', n, e); }
    }
    bomAll.forEach((r) => { if (r.qty) r.qty = String(r.qty).replace(/^0+(?=\d)/, ''); }); // "01" → "1"
    bomAll.sort((a, b) => a.page - b.page || parseInt(a.no, 10) - parseInt(b.no, 10));
    // danh mục chung theo số thứ tự (bảng ở trang nào thì số đó ưu tiên theo trang đó)
    const byNo = new Map(); for (const r of bomAll) if (!byNo.has(keyNo(r.no))) byNo.set(keyNo(r.no), r);
    for (const pg of pages) {
      const local = new Map(); for (const t of pg.tables) for (const r of t.rows) local.set(keyNo(r.no), r);
      const src = new Map([...byNo, ...local]); if (!src.size) continue; // bảng ở trang này ưu tiên; số chưa có thì lấy từ bảng ở trang khác (vd số 18–32 nằm ở trang 2)
      const seen = new Set();
      for (const it of pg.items) {
        if (!NUM.test(it.s) || !src.has(keyNo(it.s)) || (it.ocr && !it.ring)) continue; // bản quét: chỉ nhận số nằm trong vòng tròn (bỏ "1." "2." ở phần ghi chú)
        const p = [it.cx, it.cy];
        if (pg.tables.some((t) => inBox(p, t.box)) || inBox(p, pg.titleBox)) continue;
        if (p[0] < 6 || p[1] < 6 || p[0] > pg.w - 6 || p[1] > pg.h - 6) continue;
        const sk = keyNo(it.s) + ':' + Math.round(p[0] / 4) + ':' + Math.round(p[1] / 4); if (seen.has(sk)) continue; seen.add(sk);
        pg.balloons.push({ no: it.s, key: keyNo(it.s), x: p[0], y: p[1], row: src.get(keyNo(it.s)) });
      }
    }
    let stepInfo = { list: [], stages: [], legend: [] };
    if (bomAll.length < 3) { // không có bảng vật tư → thử đọc như bản vẽ lamination / quy trình (số trên hình = bước thi công)
      try {
        stepInfo = parseSteps(pages);
        if (stepInfo.list.length >= 3) {
          const scope = stepInfo.scope, byId = new Map(), byNo = new Map();
          stepInfo.list.forEach((s2) => { const row = { id: s2.id, no: s2.no, part: 'STEP ' + s2.id, desc: s2.en || s2.vi, en: s2.en, vi: s2.vi, stage: s2.stage, mats: s2.mats, step: true, page: s2.page }; s2.row = row; byId.set(s2.id, row); if (scope === 'doc' && (s2.page === stepInfo.mainPage || !byNo.has(s2.no))) byNo.set(s2.no, row); });
          const stepPages = [...new Set(stepInfo.list.map((x) => x.page))].sort((a, b) => a - b); // trang có danh sách bước; các trang chi tiết phía sau dùng danh sách gần nhất phía trước
          const govern = (pn) => { let g = stepPages[0]; for (const q of stepPages) if (q <= pn) g = q; return g; };
          const findRow = (pn, no) => byId.get(govern(pn) + ':' + no);
          for (const pg of pages) { const seen = new Set();
            for (const it of pg.items) {
              let sn = it.s; if (!findRow(pg.n, sn) && /^\d\d$/.test(sn) && findRow(pg.n, sn[0] + '.' + sn[1])) sn = sn[0] + '.' + sn[1];
              if ((it.ocr && !it.ring) || !/^\d{1,2}(\.\d{1,2})?$/.test(sn) || !findRow(pg.n, sn) || it.h < 12 || (pg._stepStarts && pg._stepStarts.has(it)) || pg.items.some((o) => o !== it && /\p{L}{2,}/u.test(o.s) && Math.abs(o.y - it.y) < 4 && o.x > it.x && o.x - (it.x + it.w) < 14) || inBox([it.cx, it.cy], pg.titleBox)) continue;
              if (it.cx < 6 || it.cy < 6 || it.cx > pg.w - 6 || it.cy > pg.h - 6) continue;
              const sk = sn + ':' + Math.round(it.cx / 4) + ':' + Math.round(it.cy / 4); if (seen.has(sk)) continue; seen.add(sk);
              const row = findRow(pg.n, sn); pg.balloons.push({ no: sn, key: 's' + row.id, x: it.cx, y: it.cy, row }); }
            // bản vẽ ghi "STEP 1: …" (không có bong bóng): đặt ghim ngay đầu dòng chữ của bước để bấm được
            for (const s2 of stepInfo.list) if (s2.page === pg.n && s2.labeled && s2.row && !pg.balloons.some((bq) => bq.row === s2.row)) pg.balloons.push({ no: s2.no, key: 's' + s2.id, x: Math.max(8, s2.x - 9), y: s2.y - 4, row: s2.row, anchor: true }); }
        } else stepInfo = { list: [], stages: [], legend: [] };
      } catch (e) { console.warn('pdf3d steps', e); stepInfo = { list: [], stages: [], legend: [] }; }
    }
    // Bản vẽ không có bảng vật tư nhưng ghi mã part ngay trên hình: "#2644-0 Thru hull 1-1/2" to hose tail - filler", "#32297 Level sender" → mỗi mã là một dòng + ghim tại chỗ ghi chú
    if (stepInfo.list.length < 3 && bomAll.length < 3) {
      const LAB = /^#\s*[xX]?(\d{4,6}(?:-\d{1,2})?)\s+(\S.*)$/, byPart = new Map(), found = [];
      for (const pg of pages) for (const it of pg.items) { const m = LAB.exec(it.s); if (!m) continue; const code = m[1], cut = it.s.indexOf(code), fx = it.w * cut / it.s.length, cw = it.w * code.length / it.s.length; found.push({ pg, it, code, desc: m[2].trim(), at: [it.x + fx, it.y - it.h, cw, it.h] }); }
      if (new Set(found.map((f) => f.code)).size >= 2) {
        for (const f of found) { let row = byPart.get(f.code); if (!row) { row = { no: String(byPart.size + 1), part: f.code, desc: f.desc, qty: '', at: f.at, ats: [], page: f.pg.n, labelCount: 0, fromLabel: true }; byPart.set(f.code, row); bomAll.push(row); } row.labelCount++; row.ats.push({ page: f.pg.n, at: f.at }); row.qty = row.labelCount + '×'; f.pg.balloons.push({ no: row.no, key: keyNo(row.no), x: Math.max(6, f.it.x - 9), y: f.it.y - 3, row, anchor: true }); }
      }
    }
    return { pages, bom: bomAll, title: (pages.find((p) => p.title) || {}).title || '', mode: stepInfo.list.length >= 3 ? 'steps' : 'bom', scope: stepInfo.scope || 'doc', steps: stepInfo.list, stages: stepInfo.stages, legend: stepInfo.legend, ocr: ocrUsed };
  }
  const api = { findCircles, parseSteps, analyze, findTables, titleBlock, coloredPaths, orientPaths, arrowsFrom };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Pdf3DParse = api;
})(typeof window !== 'undefined' ? window : globalThis);
