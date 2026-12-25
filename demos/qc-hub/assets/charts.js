/* Biểu đồ SVG tự viết (không phụ thuộc CDN — trang chạy được trong mạng nội bộ, không cần Internet). Màu lấy từ biến CSS để hợp cả giao diện sáng / tối. */
'use strict';
const NS = 'http://www.w3.org/2000/svg';
function sv(tag, attrs, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v);
  kids.forEach(c => c != null && el.append(c.nodeType ? c : document.createTextNode(String(c))));
  return el;
}
const PAL = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'];
function niceMax(v) { if (v <= 5) return 5; const p = Math.pow(10, Math.floor(Math.log10(v))); const m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }

/* Thanh ngang (có thể xếp chồng): rows=[{label, parts:[{v,cls,label}], onclick}] */
function hbar(rows, { width = 520, rowH = 26, label = 150 } = {}) {
  if (!rows.length) return empty(t('No data'));
  const max = niceMax(Math.max(...rows.map(r => r.parts.reduce((a, p) => a + p.v, 0)), 1));
  const H = rows.length * rowH + 8, bw = width - label - 46;
  const svg = sv('svg', { viewBox: `0 0 ${width} ${H}`, class: 'chart', role: 'img', 'aria-label': t('Bar chart') });
  rows.forEach((r, i) => {
    const y = i * rowH + 4;
    const g = sv('g', { class: r.onclick ? 'bar-row click' : 'bar-row', tabindex: r.onclick ? 0 : null });
    if (r.onclick) { g.addEventListener('click', r.onclick); g.addEventListener('keydown', e => { if (e.key === 'Enter') r.onclick(); }); }
    const lab = r.label.length > 22 ? r.label.slice(0, 21) + '…' : r.label;
    g.append(sv('title', {}, `${r.label}: ${r.parts.map(p => (p.label ? p.label + ' ' : '') + p.v).join(' / ')}`), sv('text', { x: label - 8, y: y + rowH / 2 + 4, 'text-anchor': 'end', class: 'ax' }, lab));
    let x = label;
    r.parts.forEach(p => { const w = Math.max(p.v ? 2 : 0, p.v / max * bw); g.append(sv('rect', { x, y: y + 3, width: w, height: rowH - 8, rx: 3, class: 'fill ' + p.cls })); x += w; });
    g.append(sv('text', { x: x + 6, y: y + rowH / 2 + 4, class: 'ax val' }, r.parts.reduce((a, p) => a + p.v, 0)));
    svg.append(g);
  });
  return svg;
}

/* Cột đứng xếp chồng theo tuần: data=[{x, parts:[{v,cls}]}] */
function vbar(data, { width = 640, height = 220, onpick } = {}) {
  if (!data.length) return empty(t('No data'));
  const m = { l: 34, r: 8, t: 10, b: 34 }, w = width - m.l - m.r, hh = height - m.t - m.b;
  const max = niceMax(Math.max(...data.map(d => d.parts.reduce((a, p) => a + p.v, 0)), 1));
  const svg = sv('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart', role: 'img', 'aria-label': t('Column chart') });
  for (let i = 0; i <= 4; i++) { const y = m.t + hh - hh * i / 4; svg.append(sv('line', { x1: m.l, x2: width - m.r, y1: y, y2: y, class: 'grid' }), sv('text', { x: m.l - 6, y: y + 4, 'text-anchor': 'end', class: 'ax' }, Math.round(max * i / 4))); }
  const bw = w / data.length;
  data.forEach((d, i) => {
    let y = m.t + hh; const g = sv('g', { class: onpick ? 'click' : '' });
    if (onpick) g.addEventListener('click', () => onpick(d));
    g.append(sv('title', {}, `${d.x}: ${d.parts.map(p => (p.label || '') + ' ' + p.v).join(' / ')}`));
    d.parts.forEach(p => { const bh = p.v / max * hh; y -= bh; g.append(sv('rect', { x: m.l + i * bw + bw * 0.15, y, width: bw * 0.7, height: bh, rx: 2, class: 'fill ' + p.cls })); });
    if (data.length <= 14 || i % Math.ceil(data.length / 12) === 0) g.append(sv('text', { x: m.l + i * bw + bw / 2, y: height - 14, 'text-anchor': 'middle', class: 'ax' }, d.x.replace(/^\d{4}-/, '')));
    svg.append(g);
  });
  return svg;
}

/* Đường: series=[{name, cls, pts:[{x,y}]}], xs = nhãn trục x */
function lineChart(series, xs, { width = 640, height = 220 } = {}) {
  if (!xs.length) return empty(t('No data'));
  const m = { l: 34, r: 10, t: 10, b: 30 }, w = width - m.l - m.r, hh = height - m.t - m.b;
  const max = niceMax(Math.max(...series.flatMap(s => s.pts.map(p => p.y)), 1));
  const X = (i) => m.l + (xs.length === 1 ? w / 2 : i * w / (xs.length - 1)), Y = (v) => m.t + hh - v / max * hh;
  const svg = sv('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart', role: 'img', 'aria-label': t('Line chart') });
  for (let i = 0; i <= 4; i++) { const y = m.t + hh - hh * i / 4; svg.append(sv('line', { x1: m.l, x2: width - m.r, y1: y, y2: y, class: 'grid' }), sv('text', { x: m.l - 6, y: y + 4, 'text-anchor': 'end', class: 'ax' }, Math.round(max * i / 4))); }
  const step = Math.ceil(xs.length / 8);
  xs.forEach((x, i) => { if (i % step === 0 || i === xs.length - 1) svg.append(sv('text', { x: X(i), y: height - 10, 'text-anchor': 'middle', class: 'ax' }, String(x).replace(/^\d{4}-/, ''))); });
  series.forEach(s => {
    const d = s.pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.i).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
    svg.append(sv('path', { d, class: 'line ' + s.cls, fill: 'none' }));
    s.pts.forEach(p => svg.append(sv('circle', { cx: X(p.i), cy: Y(p.y), r: 3, class: 'fill ' + s.cls }, sv('title', {}, `${s.name} ${xs[p.i]}: ${p.y}`))));
  });
  return svg;
}

/* Vành khuyên: items=[{label,v,onclick}] */
function donut(items, { size = 200 } = {}) {
  const tot = items.reduce((a, i) => a + i.v, 0);
  if (!tot) return empty(t('No data'));
  const r = size / 2 - 6, c = size / 2, w = 26;
  const svg = sv('svg', { viewBox: `0 0 ${size} ${size}`, class: 'chart donut', role: 'img', 'aria-label': t('Donut chart') });
  let a0 = -Math.PI / 2;
  items.forEach((it, i) => {
    const a1 = a0 + it.v / tot * Math.PI * 2, large = a1 - a0 > Math.PI ? 1 : 0;
    const P = (a, rr) => `${(c + rr * Math.cos(a)).toFixed(2)},${(c + rr * Math.sin(a)).toFixed(2)}`;
    const full = it.v === tot;
    const d = full ? `M${c - r},${c} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0 M${c - r + w},${c} a${r - w},${r - w} 0 1,1 ${2 * (r - w)},0 a${r - w},${r - w} 0 1,1 ${-2 * (r - w)},0` : `M${P(a0, r)} A${r},${r} 0 ${large} 1 ${P(a1, r)} L${P(a1, r - w)} A${r - w},${r - w} 0 ${large} 0 ${P(a0, r - w)} Z`;
    const p = sv('path', { d, class: 'fill ' + PAL[i % PAL.length], 'fill-rule': 'evenodd', tabindex: it.onclick ? 0 : null }, sv('title', {}, `${it.label}: ${it.v} (${Math.round(it.v / tot * 100)}%)`));
    if (it.onclick) { p.classList.add('click'); p.addEventListener('click', it.onclick); p.addEventListener('keydown', e => { if (e.key === 'Enter') it.onclick(); }); }
    svg.append(p); a0 = a1;
  });
  svg.append(sv('text', { x: c, y: c + 6, 'text-anchor': 'middle', class: 'donut-n' }, tot));
  return svg;
}
function legend(items) { return h('ul', { class: 'legend' }, items.map((it, i) => h('li', { class: it.onclick ? 'click' : '', onclick: it.onclick }, h('span', { class: 'sw fill ' + (it.cls || PAL[i % PAL.length]) }), it.label, h('b', { text: it.v })))); }
