/* Biểu đồ SVG tự viết (không CDN → chạy trong mạng nội bộ). Màu lấy từ biến CSS → hợp giao diện sáng/tối. sv() nằm trong core.js. */
'use strict';
const PAL = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'];
function niceMax(v, int) {
  if (int) { const c = Math.max(2, Math.ceil(v)); return c <= 4 ? c : Math.ceil(c / 4) * 4; }
  if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const m = v / p;
  return ([1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(x => m <= x + 1e-9) || 10) * p;
}
const tickN = (max, int) => (int && max <= 4 ? max : 4);
const tick = (v) => (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10);

/* Thanh ngang xếp chồng: rows=[{label, parts:[{v,cls,label}], onclick, suffix}] */
function hbar(rows, { width = 520, rowH = 26, label = 130 } = {}) {
  if (!rows.length) return empty(t('No data'));
  const max = niceMax(Math.max(...rows.map(r => r.parts.reduce((a, p) => a + p.v, 0)), 1));
  const H = rows.length * rowH + 8, bw = width - label - 60;
  const svg = sv('svg', { viewBox: `0 0 ${width} ${H}`, class: 'chart', role: 'img', 'aria-label': t('Bar chart') });
  rows.forEach((r, i) => {
    const y = i * rowH + 4, g = sv('g', { class: r.onclick ? 'bar-row click' : 'bar-row', tabindex: r.onclick ? 0 : null });
    if (r.onclick) { g.addEventListener('click', r.onclick); g.addEventListener('keydown', e => { if (e.key === 'Enter') r.onclick(); }); }
    const lab = r.label.length > 20 ? r.label.slice(0, 19) + '…' : r.label;
    g.append(sv('title', {}, `${r.label}: ${r.parts.map(p => (p.label ? p.label + ' ' : '') + p.v).join(' / ')}`), sv('text', { x: label - 8, y: y + rowH / 2 + 4, 'text-anchor': 'end', class: 'ax' }, lab));
    let x = label;
    r.parts.forEach(p => { const w = Math.max(p.v ? 2 : 0, p.v / max * bw); g.append(sv('rect', { x, y: y + 3, width: w, height: rowH - 8, rx: 3, class: 'fill ' + p.cls })); x += w; });
    g.append(sv('text', { x: x + 6, y: y + rowH / 2 + 4, class: 'ax val' }, tick(r.parts.reduce((a, p) => a + p.v, 0)) + (r.suffix || '')));
    svg.append(g);
  });
  return svg;
}

/* Cột đứng xếp chồng: data=[{x, parts:[{v,cls,label}]}] */
function vbar(data, { width = 640, height = 220, onpick, inside = false } = {}) {
  if (!data.length) return empty(t('No data'));
  const m = { l: 34, r: 8, t: 12, b: 30 }, w = width - m.l - m.r, hh = height - m.t - m.b;
  const max = niceMax(Math.max(...data.map(d => d.parts.reduce((a, p) => a + p.v, 0)), 1), true), N = tickN(max, true);
  const svg = sv('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart', role: 'img', 'aria-label': t('Column chart') });
  for (let i = 0; i <= N; i++) { const y = m.t + hh - hh * i / N; svg.append(sv('line', { x1: m.l, x2: width - m.r, y1: y, y2: y, class: 'grid' }), sv('text', { x: m.l - 6, y: y + 4, 'text-anchor': 'end', class: 'ax' }, tick(max * i / N))); }
  const bw = w / data.length;
  data.forEach((d, i) => {
    let y = m.t + hh; const g = sv('g', { class: onpick ? 'click' : '' });
    if (onpick) g.addEventListener('click', () => onpick(d));
    g.append(sv('title', {}, `${d.x}: ${d.parts.map(p => (p.label || '') + ' ' + p.v).join(' / ')}`));
    d.parts.forEach(p => { const bh = p.v / max * hh; y -= bh; if (bh > 0) g.append(sv('rect', { x: m.l + i * bw + bw * 0.16, y, width: bw * 0.68, height: bh, rx: 2, class: 'fill ' + p.cls })); if (inside && p.v > 0 && bh >= 13) g.append(sv('text', { x: m.l + i * bw + bw / 2, y: y + bh / 2 + 3.5, 'text-anchor': 'middle', class: 'seg-val' }, tick(p.v))); });
    g.append(sv('text', { x: m.l + i * bw + bw / 2, y: height - 11, 'text-anchor': 'middle', class: 'ax' }, d.x));
    const tot = d.parts.reduce((a, p) => a + p.v, 0);
    if (tot) g.append(sv('text', { x: m.l + i * bw + bw / 2, y: y - 4, 'text-anchor': 'middle', class: 'ax val' }, tick(tot)));
    svg.append(g);
  });
  return svg;
}

/* Đường: series=[{name, cls, pts:[number|null]}], xs = nhãn; target = đường chỉ tiêu; band=[lo,hi] vùng khoẻ mạnh */
function lineChart(series, xs, { width = 640, height = 230, target = null, band = null, dec = 1, yMax = null } = {}) {
  if (!xs.length) return empty(t('No data'));
  const m = { l: 38, r: 12, t: 14, b: 28 }, w = width - m.l - m.r, hh = height - m.t - m.b;
  const vals = series.flatMap(s => s.pts.filter(v => v != null));
  const max = yMax || niceMax(Math.max(...vals, target || 0, band ? band[1] : 0, 1) * 1.08);
  const X = (i) => m.l + (xs.length === 1 ? w / 2 : i * w / (xs.length - 1)), Y = (v) => m.t + hh - v / max * hh;
  const svg = sv('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart', role: 'img', 'aria-label': t('Line chart') });
  if (band) svg.append(sv('rect', { x: m.l, y: Y(band[1]), width: w, height: Math.max(0, Y(band[0]) - Y(band[1])), class: 'band' }));
  for (let i = 0; i <= 4; i++) { const y = m.t + hh - hh * i / 4; svg.append(sv('line', { x1: m.l, x2: width - m.r, y1: y, y2: y, class: 'grid' }), sv('text', { x: m.l - 6, y: y + 4, 'text-anchor': 'end', class: 'ax' }, tick(max * i / 4))); }
  if (target != null) svg.append(sv('line', { x1: m.l, x2: width - m.r, y1: Y(target), y2: Y(target), class: 'tgt' }), sv('text', { x: width - m.r, y: Y(target) - 4, 'text-anchor': 'end', class: 'ax' }, t('Target') + ' ' + target));
  xs.forEach((x, i) => svg.append(sv('text', { x: X(i), y: height - 9, 'text-anchor': 'middle', class: 'ax' }, x)));
  series.forEach(s => {
    let d = '', pen = false;
    s.pts.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); pen = true; });
    if (d) svg.append(sv('path', { d, fill: 'none', class: 'line ' + s.cls }));
    s.pts.forEach((v, i) => { if (v != null) svg.append(sv('circle', { cx: X(i), cy: Y(v), r: 3.4, class: 'fill ' + s.cls }, sv('title', {}, `${s.name} · ${xs[i]}: ${fmtN(v, dec)}`))); });
  });
  return svg;
}

/* Bánh donut: items=[{label, v}] */
function donut(items, { size = 170, center = null } = {}) {
  const total = items.reduce((a, i) => a + i.v, 0);
  const svg = sv('svg', { viewBox: '0 0 100 100', class: 'chart', role: 'img', 'aria-label': t('Donut chart') });
  if (!total) return empty(t('No data'));
  let a0 = -Math.PI / 2;
  items.forEach((it, k) => {
    if (!it.v) return;
    const a1 = a0 + it.v / total * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0, R = 46, r = 28;
    const P = (a, rad) => [50 + rad * Math.cos(a), 50 + rad * Math.sin(a)];
    const full = it.v === total, e = full ? a1 - 0.0001 : a1;
    const [x0, y0] = P(a0, R), [x1, y1] = P(e, R), [x2, y2] = P(e, r), [x3, y3] = P(a0, r);
    svg.append(sv('path', { d: `M${x0} ${y0}A${R} ${R} 0 ${big} 1 ${x1} ${y1}L${x2} ${y2}A${r} ${r} 0 ${big} 0 ${x3} ${y3}Z`, class: 'fill ' + (it.cls || PAL[k % PAL.length]) }, sv('title', {}, `${it.label}: ${it.v}`)));
    a0 = a1;
  });
  svg.append(sv('text', { x: 50, y: 56, 'text-anchor': 'middle', class: 'donut-n', 'font-size': 17 }, center != null ? center : total));
  return h('div', { class: 'donut-box' }, svg);
}
function legend(items) { return h('ul', { class: 'legend' }, items.map((i, k) => h('li', {}, h('span', { class: 'sw fill ' + (i.cls || PAL[k % PAL.length]) }), i.label, h('b', { text: i.v != null ? String(i.v) : '' })))); }

/* Vòng tròn phần trăm (tuân thủ, tiến độ) */
function ring(p, { size = 92, label = '' } = {}) {
  const R = 38, C = 2 * Math.PI * R, v = Math.max(0, Math.min(1, p || 0));
  const svg = sv('svg', { viewBox: '0 0 100 100', class: 'ring', width: size, height: size, role: 'img', 'aria-label': label });
  svg.append(sv('circle', { cx: 50, cy: 50, r: R, fill: 'none', 'stroke-width': 9, class: 'bg' }), sv('circle', { cx: 50, cy: 50, r: R, fill: 'none', 'stroke-width': 9, class: 'fg', 'stroke-dasharray': `${(C * v).toFixed(1)} ${C.toFixed(1)}`, transform: 'rotate(-90 50 50)' }), sv('text', { x: 50, y: 57, 'text-anchor': 'middle' }, p == null ? '—' : Math.round(v * 100) + '%'));
  return svg;
}
/* Vòng "số ngày không LTI" cho hero: progress so với mục tiêu */
function streakRing(days, target) {
  const R = 52, C = 2 * Math.PI * R, v = Math.max(0, Math.min(1, (days || 0) / (target || 365)));
  const svg = sv('svg', { viewBox: '0 0 120 120', class: 'streak-ring', role: 'img', 'aria-label': t('Days without lost-time injury') });
  svg.append(sv('circle', { cx: 60, cy: 60, r: R, fill: 'none', stroke: 'rgba(255,255,255,.14)', 'stroke-width': 8 }),
    sv('circle', { cx: 60, cy: 60, r: R, fill: 'none', stroke: '#d9b84a', 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-dasharray': `${(C * v).toFixed(1)} ${C.toFixed(1)}`, transform: 'rotate(-90 60 60)' }),
    sv('circle', { cx: 60, cy: 60, r: 42, fill: 'none', stroke: 'rgba(232,207,126,.25)', 'stroke-width': 1, 'stroke-dasharray': '2 4' }));
  return svg;
}
/* Bảng nhiệt theo quý: rows=[{label, vals:[…]}] */
function heat(rows, cols, { total = null } = {}) {
  const max = Math.max(1, ...rows.flatMap(r => r.vals));
  const g = h('div', { class: 'heat' });
  g.style.gridTemplateColumns = `130px repeat(${cols.length}, 1fr)` + (total ? ' 56px' : '');
  g.append(h('div', {})); cols.forEach(c => g.append(h('div', { class: 'cell', style: { background: 'transparent', fontWeight: '700', color: 'var(--mute)' }, text: c }))); if (total) g.append(h('div', { class: 'cell tot', style: { color: 'var(--mute)' }, text: total }));
  rows.forEach(r => { g.append(h('div', { class: 'small', style: { alignSelf: 'center' }, text: r.label })); r.vals.forEach(v => { const k = v === 0 ? '' : v / max > 0.66 ? 'h4' : v / max > 0.33 ? 'h3' : v / max > 0.15 ? 'h2' : 'h1'; g.append(h('div', { class: 'cell ' + k, text: v || '·' })); }); if (total) g.append(h('div', { class: 'cell tot', text: r.vals.reduce((a, v) => a + v, 0) })); });
  return g;
}
