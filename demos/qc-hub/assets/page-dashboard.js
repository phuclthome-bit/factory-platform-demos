'use strict';
/* ───────────────────────── Dashboards (Quality issues · FMEA) ───────────────────────── */
QC.pages.dashboard = async function (root, route) {
  const S = QC.state.dash = Object.assign({ tab: 'quality', f: {} }, QC.state.dash || {}, route.query.tab ? { tab: route.query.tab } : {});
  const body = h('div', {});
  const draw = () => {
    mount(root, h('div', { class: 'page-h' }, h('div', {}, h('h1', { text: t('Dashboards') }), h('div', { class: 'muted', text: t('Live from the central issue database — no manual refresh needed.') }))),
      tabs([['quality', t('Quality issues')], ['kpi', t('Targets (KPI)')], ['cost', t('Cost of poor quality')], ['suppliers', t('Suppliers')], ['fmea', t('FMEA project')]], S.tab, k => { S.tab = k; draw(); }), body);
    ({ quality: qualityTab, kpi: kpiTab, cost: costTab, suppliers: suppliersTab, fmea: fmeaTab })[S.tab](body, S);
  };
  draw();
};

const DEFS = () => h('details', { class: 'defs' }, h('summary', { text: t('KPI definitions') }), h('ul', {},
  h('li', { text: t('Total = reports matching the filters (by date found).') }), h('li', { text: t('Open = status other than Closed. Overdue = open and past the due date.') }),
  h('li', { text: t('Repeat defect = same model + category + position found on 2 or more boats.') }), h('li', { text: t('Days to close = closing date − date found (closed reports only).') }),
  h('li', { text: t('Click a bar, slice or row to drill through to the source reports.') })));

/* ── Dashboard "Lỗi chất lượng" theo mẫu Power BI của QC: banner + tab model, 4 thẻ KPI, bộ lọc Năm / Loại / Bộ phận / Tháng, các biểu đồ chính; phân tích phụ nằm bên dưới ── */
const PBI = { grey: '#c3cad4', major: '#f26b2d', minor: '#2fb36d', colors: ['#2f80ed', '#e8c35a', '#e060a8', '#8a3fc2', '#d64545', '#2f9e8f', '#6e8f2d', '#f2994a', '#56ccf2', '#b8860b', '#bb6bd9', '#9aa7b4'], tiles: ['#e8743b', '#1f77d0', '#a78bdb', '#e867b5', '#35a0f0', '#f2a93b'] };
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function groupedBars(rows, { width = 560, rowH = 40, lab = 120 } = {}) {   /* rows=[{label, a, b, onclick}] — 2 thanh cạnh nhau: Major (cam) / Minor (xanh) */
  if (!rows.length) return empty(t('No data'));
  const bw = width - lab - 40, max = niceMax(Math.max(...rows.map(r => Math.max(r.a, r.b)), 1));
  const svg = sv('svg', { viewBox: `0 0 ${width} ${rows.length * rowH + 28}`, class: 'chart', role: 'img', 'aria-label': t('Bar chart') });
  rows.forEach((r, i) => {
    const y = i * rowH + 4, g = sv('g', { class: r.onclick ? 'bar-row click' : 'bar-row', tabindex: r.onclick ? 0 : null });
    if (r.onclick) { g.addEventListener('click', r.onclick); g.addEventListener('keydown', e => { if (e.key === 'Enter') r.onclick(); }); }
    g.append(sv('title', {}, `${r.label}: ${t('Major')} ${r.a} / ${t('Minor')} ${r.b}`), sv('text', { x: lab - 8, y: y + rowH / 2 + 4, 'text-anchor': 'end', class: 'ax' }, r.label.length > 16 ? r.label.slice(0, 15) + '…' : r.label));
    [[r.a, PBI.major, 4], [r.b, PBI.minor, rowH / 2]].forEach(([v, col, dy]) => { const w = Math.max(v ? 2 : 0, v / max * bw); g.append(sv('rect', { x: lab, y: y + dy - 1, width: w, height: rowH / 2 - 5, rx: 2, fill: col }), sv('text', { x: lab + w + 5, y: y + dy + rowH / 4 - 1, class: 'ax val' }, v)); });
    svg.append(g);
  });
  for (let i = 0; i <= 4; i++) svg.append(sv('text', { x: lab + bw * i / 4, y: rows.length * rowH + 22, 'text-anchor': 'middle', class: 'ax' }, Math.round(max * i / 4)));
  return svg;
}

function treemap(items, { width = 520, height = 290 } = {}) {   /* squarified treemap: items=[{label,v,onclick}] đã sắp giảm dần */
  const tot = items.reduce((a, i) => a + i.v, 0);
  if (!tot) return empty(t('No data'));
  const nodes = items.filter(i => i.v > 0).map(i => ({ ...i, area: i.v / tot * width * height }));
  const rects = []; let x = 0, y = 0, w = width, hh = height, row = [], i = 0;
  const worst = (r, s) => { const sum = r.reduce((a, n) => a + n.area, 0), mx = Math.max(...r.map(n => n.area)), mn = Math.min(...r.map(n => n.area)); return Math.max(s * s * mx / (sum * sum), sum * sum / (s * s * mn)); };
  const lay = (r) => { const sum = r.reduce((a, n) => a + n.area, 0);
    if (w >= hh) { const rw = sum / hh; let yy = y; r.forEach(n => { const h2 = n.area / rw; rects.push({ n, x, y: yy, w: rw, h: h2 }); yy += h2; }); x += rw; w -= rw; }
    else { const rh = sum / w; let xx = x; r.forEach(n => { const w2 = n.area / rh; rects.push({ n, x: xx, y, w: w2, h: rh }); xx += w2; }); y += rh; hh -= rh; } };
  while (i < nodes.length) { const s = Math.min(w, hh), nx = nodes[i]; if (!row.length || worst([...row, nx], s) <= worst(row, s)) { row.push(nx); i++; } else { lay(row); row = []; } }
  if (row.length) lay(row);
  const svg = sv('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart', role: 'img', 'aria-label': t('Most common defect positions on the boat') });
  rects.forEach((r, k) => {
    const g = sv('g', { class: r.n.onclick ? 'click' : '', tabindex: r.n.onclick ? 0 : null }); if (r.n.onclick) { g.addEventListener('click', r.n.onclick); g.addEventListener('keydown', e => { if (e.key === 'Enter') r.n.onclick(); }); }
    g.append(sv('title', {}, `${r.n.label}: ${r.n.v}`), sv('rect', { x: r.x + 0.5, y: r.y + 0.5, width: Math.max(0, r.w - 1), height: Math.max(0, r.h - 1), rx: 2, fill: k < PBI.tiles.length ? PBI.tiles[k] : '#aab1bb' }));
    if (r.w > 52 && r.h > 26) { const maxc = Math.floor((r.w - 10) / 6.4); g.append(sv('text', { x: r.x + 7, y: r.y + 17, class: 'tm-l' }, r.n.label.length > maxc ? r.n.label.slice(0, Math.max(3, maxc - 1)) + '…' : r.n.label)); if (r.h > 46) g.append(sv('text', { x: r.x + 7, y: r.y + 36, class: 'tm-v' }, r.n.v)); }
    svg.append(g);
  });
  return svg;
}

function ringChart(outer, inner, { size = 300 } = {}) {   /* 2 vành: ngoài = nhóm lỗi, trong = Major / Minor */
  const c = size / 2, P = (a, r) => `${(c + r * Math.cos(a)).toFixed(2)},${(c + r * Math.sin(a)).toFixed(2)}`;
  const svg = sv('svg', { viewBox: `0 0 ${size} ${size}`, class: 'chart donut', role: 'img', 'aria-label': t('Donut chart') });
  const ring = (items, r0, r1, color, labelMin) => { const tot = items.reduce((a, i) => a + i.v, 0); if (!tot) return; let a0 = -Math.PI / 2;
    items.forEach((it, k) => { const a1 = a0 + it.v / tot * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0, full = it.v === tot, am = (a0 + a1) / 2;
      const dd = full ? `M${c - r1},${c} a${r1},${r1} 0 1,0 ${2 * r1},0 a${r1},${r1} 0 1,0 ${-2 * r1},0 M${c - r0},${c} a${r0},${r0} 0 1,1 ${2 * r0},0 a${r0},${r0} 0 1,1 ${-2 * r0},0` : `M${P(a0, r1)} A${r1},${r1} 0 ${big} 1 ${P(a1, r1)} L${P(a1, r0)} A${r0},${r0} 0 ${big} 0 ${P(a0, r0)} Z`;
      const p = sv('path', { d: dd, fill: color(it, k), 'fill-rule': 'evenodd', stroke: 'var(--panel)', 'stroke-width': 1 }, sv('title', {}, `${it.label}: ${it.v} (${Math.round(it.v / tot * 100)}%)`));
      if (it.onclick) { p.classList.add('click'); p.addEventListener('click', it.onclick); }
      svg.append(p);
      if (it.v / tot >= labelMin && !it.noLabel) svg.append(sv('text', { x: (c + (r0 + r1) / 2 * Math.cos(am)).toFixed(1), y: (c + (r0 + r1) / 2 * Math.sin(am) + 4).toFixed(1), 'text-anchor': 'middle', class: 'ring-l' }, Math.round(it.v / tot * 100) + '%'));
      a0 = a1; }); };
  ring(outer, size * 0.30, size * 0.47, (it, k) => it.color || PBI.colors[k % PBI.colors.length], 0.045);
  ring(inner, size * 0.10, size * 0.28, (it) => it.color, 0.02);
  return svg;
}

async function qualityTab(body, S) {
  const F = S.f, out = h('div', {});
  mount(body, out);
  const go = (extra) => { QC.state.reports = { offset: 0, sort: 'date_desc', ...Object.fromEntries(Object.entries(F).filter(([k, v]) => v && !['family', 'year', 'months'].includes(k))), ...(F.family ? { model: '' } : {}), ...extra }; location.hash = '#/reports'; };
  const setF = (k, v) => { F[k] = v; load(); };
  const seg = (items, cur, onpick) => h('div', { class: 'seg-group', role: 'group' }, items.map(([v, l]) => h('button', { type: 'button', class: 'seg' + (String(cur) === String(v) ? ' on' : ''), 'aria-pressed': String(cur) === String(v) ? 'true' : 'false', onclick: () => onpick(String(cur) === String(v) ? '' : v) }, l)));
  async function load() {
    mount(out, loading());
    try {
      const d = await api('GET', '/dashboard/quality' + qs(F)), k = d.kpi;
      const dn = Object.fromEntries(d.by_dept.map(x => [x.dept, x.name]));
      const monthsSel = new Set((F.months || '').split(',').filter(Boolean));
      const kpi = (label, n, ico, cls, onclick) => h('button', { class: 'pbi-kpi ' + (cls || ''), onclick, disabled: !onclick }, h('div', {}, h('div', { class: 'pbi-kpi-l', text: label }), h('div', { class: 'pbi-kpi-n', text: n })), h('span', { class: 'pbi-kpi-i' }, icon(ico, 34)));
      const hero = h('div', { class: 'dash-hero' }, h('div', { class: 'dash-title' }, h('span', { class: 'dash-logo', text: 'ACME MARINE' }), h('div', { class: 'dash-sub' }, t('DASHBOARD OVERVIEW'), h('br'), d.years.length ? t('FROM {y} TO CURRENT', { y: d.years[0] }) : '')),
        h('div', { class: 'dash-tabs', role: 'tablist' }, [['', t('OVERVIEW')], ...d.families.map(f => [f, f])].map(([v, l]) => h('button', { type: 'button', role: 'tab', class: 'dash-tab' + ((F.family || '') === v ? ' on' : ''), 'aria-selected': (F.family || '') === v ? 'true' : 'false', onclick: () => setF('family', v) }, l)),
          h('a', { class: 'dash-home', href: '#/', 'aria-label': t('Home'), title: t('Home') }, icon('home', 22))));
      const teamDepts = QC.meta.departments.filter(x => /^acme/i.test(x.name)), otherDepts = QC.meta.departments.filter(x => !/^acme/i.test(x.name));
      const ds = select('dept', otherDepts.map(x => [x.code, x.name]), otherDepts.some(x => x.code === F.dept) ? F.dept : '', { empty: t('Other departments') }); ds.addEventListener('change', () => setF('dept', ds.value));
      const slicers = h('div', { class: 'pbi-slicers' },
        h('div', {}, h('div', { class: 'pbi-s-l', text: t('Year') }), seg(d.years.map(y => [y, y]), F.year || '', v => setF('year', v))),
        h('div', {}, h('div', { class: 'pbi-s-l', text: t('Type') }), seg([['major', t('Major')], ['minor', t('Minor')]], F.severity || '', v => setF('severity', v))),
        h('div', { class: 'grow' }, h('div', { class: 'pbi-s-l', text: t('Department') }), h('div', { class: 'seg-group wrapg' }, teamDepts.map(x => h('button', { type: 'button', class: 'seg' + (F.dept === x.code ? ' on' : ''), onclick: () => setF('dept', F.dept === x.code ? '' : x.code) }, x.name)), otherDepts.length ? ds : null)));
      const monthCard = h('div', { class: 'card pbi-month' }, h('div', { class: 'pbi-s-l', text: t('Month') }), MONTHS_EN.map((m, i) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: monthsSel.has(String(i + 1)), onchange: e => { e.target.checked ? monthsSel.add(String(i + 1)) : monthsSel.delete(String(i + 1)); setF('months', [...monthsSel].sort((a, b) => a - b).join(',')); } }), t(m))));
      const causes = (d.by_cause || []).slice(0, 5);
      const cats = d.by_category.slice(0, 11), rest = d.by_category.slice(11).reduce((a, c) => a + c.count, 0);
      const outer = [...cats.map(c => ({ label: c.category, v: c.count, onclick: c.category === '—' ? null : () => go({ category: c.category }) })), ...(rest ? [{ label: t('Other categories'), v: rest }] : [])];
      /* chỉ 5 nhóm lỗi lớn nhất có màu; còn lại (kể cả "Nhóm khác" và "—") dùng màu xám */
      outer.map((o, i) => [o, i]).filter(([o]) => o.onclick).sort((a, b) => b[0].v - a[0].v).slice(0, 5).forEach(([o], rank) => { o.color = PBI.colors[rank]; });
      outer.forEach(o => { if (!o.color) { o.color = PBI.grey; o.noLabel = true; } });
      const topDepts = d.by_dept.slice(0, 5).map(x => x.dept), xs = d.monthly.map(m => m.month.slice(5) + '/' + m.month.slice(2, 4));  // MM/YY
      const weekly = d.weekly.map(w => ({ x: w.week, parts: [{ v: w.closed, cls: 'closed', label: t('Closed') }, { v: w.open, cls: 'open', label: t('Open') }], w }));
      mount(out, hero,
        h('div', { class: 'pbi-kpis' }, kpi(t('TOTAL DEFECTS'), k.total, 'alert', '', () => go({})), kpi(t('TOTAL MAJOR DEFECTS'), k.major, 'tool', 'major', () => go({ severity: 'major' })), kpi(t('TOTAL MINOR DEFECTS'), k.minor, 'xcircle', 'minor', () => go({ severity: 'minor' })), kpi(t('TOTAL BOATS'), k.boats, 'boat', '', null)),
        slicers,
        k.total === 0 && !Object.values(F).some(Boolean) ? h('div', { class: 'callout', text: t('This dashboard is calculated live from the Feedback reports in this hub, and none have been entered yet.') }) : null,
        h('div', { class: 'pbi-grid' }, monthCard,
          h('div', { class: 'pbi-main' },
            h('div', { class: 'pbi-row' },
              h('div', { class: 'card' }, h('h3', { text: t('Total defects of department') }), h('div', { class: 'legend-inline' }, h('span', {}, h('i', { class: 'dot pbi-major' }), t('Major')), h('span', {}, h('i', { class: 'dot pbi-minor' }), t('Minor'))),
                groupedBars(d.by_dept.slice(0, 8).map(x => ({ label: x.name, a: x.major, b: x.minor, onclick: x.dept === '—' ? null : () => go({ dept: x.dept }) })), { width: 400, rowH: 46, lab: 92 })),
              h('div', { class: 'card' }, h('h3', { text: t('Top 5 possible causes of defects') }), causes.length ? h('ol', { class: 'cause-list' }, causes.map(c => h('li', {}, h('span', { class: 'cause-n', text: c.cause }), h('b', { text: c.count })))) : empty(t('No data'))),
              h('div', { class: 'card' }, h('h3', { text: t('Most common defect positions on the boat') }), treemap(d.by_position.filter(p => p.location !== '—').map(p => ({ label: p.location, v: p.count, onclick: () => go({ q: p.location }) })), { width: 400, height: 330 }))),
            h('div', { class: 'pbi-row two' },
              h('div', { class: 'card' }, h('h3', { text: t('Total categories of all models by defect') }), h('div', { class: 'ring-wrap' }, ringChart(outer, [{ label: t('Major'), v: k.major, color: PBI.major }, { label: t('Minor'), v: k.minor, color: PBI.minor }]),
                h('div', {}, h('ul', { class: 'legend' }, outer.map((o, i) => h('li', { class: o.onclick ? 'click' : '', onclick: o.onclick }, h('span', { class: 'sw', style: null }, h('i', { class: 'dot', 'data-c': i })), o.label, h('b', { text: ' ' + o.v })))), h('div', { class: 'legend-inline' }, h('span', {}, h('i', { class: 'dot pbi-major' }), t('Major')), h('span', {}, h('i', { class: 'dot pbi-minor' }), t('Minor')))))),
              h('div', { class: 'card' }, h('h3', { text: t('Total defects of all models by production line') }), legend(topDepts.map((x, i) => ({ label: dn[x] || x, cls: PAL[i % PAL.length], v: '' }))),
                xs.length ? lineChart(topDepts.map((x, i) => ({ name: dn[x] || x, cls: PAL[i % PAL.length], pts: d.monthly.map((m, j) => ({ i: j, y: m.by_dept[x] || 0 })) })), xs, { width: 620, height: 260 }) : empty(t('No data'))))),
        ),
        h('div', { class: 'dash-foot' }, h('b', { text: 'QA-QC DEPARTMENT' }), h('span', { text: t('Last updated: {d}', { d: d.data_updated_at ? fmtDateTime(d.data_updated_at) : '—' }) })),
        h('details', { class: 'more' }, h('summary', { text: t('More analysis and filters') }),
          h('div', { class: 'filters wrap' }, selF('model', modelOpts(), t('All models')), inpF('boat', 'search', t('Boat no.')), selF('stage', QC.meta.stages, t('All stages')), selF('category', QC.meta.categories, t('All categories')), inpF('date_from', 'date', t('From')), inpF('date_to', 'date', t('To')),
            h('button', { class: 'btn sm', onclick: () => { Object.keys(F).forEach(kk => delete F[kk]); load(); } }, t('Clear')), h('button', { class: 'btn sm', onclick: () => load() }, '⟳ ' + t('Refresh'))),
          h('div', { class: 'grid2c' },
            h('div', { class: 'card wide' }, h('h3', { text: t('Open vs closed by week') }), legend([{ label: t('Closed'), cls: 'closed', v: '' }, { label: t('Open'), cls: 'open', v: '' }]),
              vbar(weekly, { width: 900, onpick: (x) => { const [y, w] = x.x.split('-W'); const jan4 = new Date(Date.UTC(+y, 0, 4)); const mon = new Date(jan4.getTime() + ((+w - 1) * 7 - ((jan4.getUTCDay() + 6) % 7)) * 864e5); const sun = new Date(mon.getTime() + 6 * 864e5); go({ date_from: mon.toISOString().slice(0, 10), date_to: sun.toISOString().slice(0, 10) }); } })),
            h('div', { class: 'card' }, h('h3', { text: t('Repeat defects') }), d.repeats.length ? table([{ label: t('Model'), render: r => r.model }, { label: t('Category'), render: r => r.category }, { label: t('Position'), render: r => r.location }, { label: t('Count'), render: r => r.count }, { label: t('Boats'), render: r => r.boats }, { label: 'CAPA', render: r => h('button', { class: 'btn sm', onclick: () => openCapaForRepeat(r) }, t('CAPA / 8D')) }], d.repeats,
              { onrow: r => go({ model: r.model, category: r.category === '—' ? '' : r.category, q: r.location === '—' ? '' : r.location, repeat: '1' }) }) : empty(t('No repeat defects across boats.'))),
            h('div', { class: 'card' }, h('h3', { text: t('Overdue actions') }), d.overdue_list.length ? table([{ label: t('Report'), render: r => h('a', { href: '#/reports/' + r.id, text: r.code || r.report_no }) }, { label: t('Boat'), render: r => r.boat_no }, { label: t('Dept'), render: r => r.dept_name }, { label: t('Due'), render: r => fmtDate(r.due_date) }], d.overdue_list) : empty(t('Nothing overdue')))),
          DEFS()));
      // màu chấm trong chú thích vành tròn (CSSOM, hợp CSP)
      const outerColors = outer.map(o => o.color);
      out.querySelectorAll('.legend .dot[data-c]').forEach(el => { el.style.backgroundColor = outerColors[+el.dataset.c] || PBI.grey; });
    } catch (e) { mount(out, empty(e.message)); }
  }
  const selF = (name, opts, empty_) => { const s = select(name, opts, F[name] || '', { empty: empty_ }); s.addEventListener('change', () => { F[name] = s.value; load(); }); return s; };
  const inpF = (name, type, label) => h('input', { type, value: F[name] || '', 'aria-label': label, placeholder: label, onchange: e => { F[name] = e.target.value; load(); } });
  load();
}

async function fmeaTab(body, S) {
  mount(body, loading());
  try {
    const d = await api('GET', '/dashboard/fmea' + qs({ model: S.fmeaModel || '' })), k = d.kpi;
    const tile = (l, n, c) => h('div', { class: 'kpi ' + (c || '') }, h('div', { class: 'kpi-n', text: n }), h('div', { class: 'kpi-l', text: l }));
    const ms = select('model', modelOpts(), S.fmeaModel || '', { empty: t('All models') }); ms.addEventListener('change', () => { S.fmeaModel = ms.value; fmeaTab(body, S); });
    const xs = d.trend.map(x => x.day);
    mount(body, h('div', { class: 'filters' }, ms, can('fmea.view') ? h('a', { class: 'btn', href: '#/fmea' }, t('Open FMEA register') + ' →') : null),
      h('div', { class: 'kpis' }, tile(t('Risk items'), k.total), tile(t('Open'), k.open, 'open'), tile(t('In progress'), k.in_progress), tile(t('Done'), k.done, 'closed'), tile(t('Overdue'), k.overdue, k.overdue ? 'bad' : ''), tile(t('Average RPN'), k.avg_rpn ?? '—')),
      k.total === 0 ? h('div', { class: 'callout', text: t('The FMEA register is empty, so risk ratings (S × O × D = RPN) cannot be shown yet. Below: failure modes counted from the FMEA CODE column of the Daily patrol reports.') + ' ' }, can('fmea.manage') ? h('a', { href: '#/fmea', text: t('Open FMEA register') }) : null) : null,
      (d.failure_modes || []).length ? h('div', { class: 'card wide' }, h('h3', { text: t('Failure modes from Daily patrol reports') + ` (${d.failure_mode_reports})` }), h('div', { class: 'legend-inline' }, h('span', {}, h('i', { class: 'dot pbi-major' }), t('Major')), h('span', {}, h('i', { class: 'dot pbi-minor' }), t('Minor'))),
        groupedBars(d.failure_modes.slice(0, 15).map(f => ({ label: f.code, a: f.major, b: f.minor })), { width: 760, rowH: 34 })) : null,
      h('div', { class: 'grid2c' },
        h('div', { class: 'card' }, h('h3', { text: t('Risk rating (RPN)') }), h('div', { class: 'donut-wrap' }, donut([['high', t('High (≥200)')], ['medium', t('Medium (100–199)')], ['low', t('Low (<100)')], ['unrated', t('Not rated')]].map(([c, l]) => ({ label: l, v: d.bands[c] || 0 }))),
          legend([['high', t('High (≥200)')], ['medium', t('Medium (100–199)')], ['low', t('Low (<100)')], ['unrated', t('Not rated')]].map(([c, l]) => ({ label: l, v: d.bands[c] || 0 }))))),
        h('div', { class: 'card' }, h('h3', { text: t('Action status by owner') }), legend([{ label: t('Done'), cls: 'closed', v: '' }, { label: t('In progress'), cls: 'c2', v: '' }, { label: t('Open'), cls: 'open', v: '' }]),
          hbar(d.by_owner.slice(0, 12).map(o => ({ label: o.owner, parts: [{ v: o.done, cls: 'closed' }, { v: o.in_progress, cls: 'c2' }, { v: o.open, cls: 'open' }] })))),
        h('div', { class: 'card wide' }, h('h3', { text: t('Progress trend') }), legend([{ label: t('Open'), cls: 'open', v: '' }, { label: t('In progress'), cls: 'c2', v: '' }, { label: t('Done'), cls: 'closed', v: '' }, { label: t('Overdue'), cls: 'major', v: '' }]),
          xs.length ? lineChart([{ name: t('Open'), cls: 'open', pts: d.trend.map((x, i) => ({ i, y: x.open })) }, { name: t('In progress'), cls: 'c2', pts: d.trend.map((x, i) => ({ i, y: x.in_progress })) }, { name: t('Done'), cls: 'closed', pts: d.trend.map((x, i) => ({ i, y: x.done })) }, { name: t('Overdue'), cls: 'major', pts: d.trend.map((x, i) => ({ i, y: x.overdue })) }], xs, { width: 900 }) : empty(t('Trend builds up daily.'))),
        h('div', { class: 'card wide' }, h('h3', { text: t('Top open risks') }), d.top_risks.length ? table([{ label: 'FMEA', render: r => h('b', { text: r.fmea_no }) }, { label: t('Item'), render: r => r.item }, { label: 'RPN', render: r => rpnPill(r.rpn) }, { label: t('Owner'), render: r => r.owner || '—' }, { label: t('Status'), render: r => t(FM_L[r.status]) }, { label: t('Due'), render: r => fmtDate(r.due_date) }], d.top_risks) : empty(t('No rated risks yet.')))),
      DEFS());
  } catch (e) { mount(body, empty(e.message)); }
}

/* ───────────────────────── FMEA register ───────────────────────── */
const FM_L = { open: 'Open', in_progress: 'In progress', done: 'Done', cancelled: 'Cancelled' };
const rpnPill = (n) => n ? pill(String(n), n >= 200 ? 'rpn-high' : n >= 100 ? 'rpn-med' : 'rpn-low') : '—';
QC.pages.fmea = async function (root) {
  const S = QC.state.fmea = QC.state.fmea || {};
  const out = h('div', {});
  const ctl = (name, el) => { el.addEventListener('change', () => { S[name] = el.value; load(); }); return el; };
  async function load() {
    mount(out, loading());
    try {
      const rows = await api('GET', '/fmea' + qs({ model: S.model, status: S.status, q: S.q, owner: S.owner, overdue: S.overdue }));
      mount(out, rows.length ? table([{ label: 'FMEA', render: r => h('b', { text: r.fmea_no }) }, { label: t('Model'), render: r => r.model || '—' }, { label: t('Item / failure mode'), cls: 'wide', render: r => h('div', {}, h('div', { text: r.item }), h('div', { class: 'muted small', text: r.failure_mode })) },
        { label: 'S·O·D', render: r => [r.sev, r.occ, r.det].every(Boolean) ? `${r.sev}·${r.occ}·${r.det}` : '—' }, { label: 'RPN', render: r => rpnPill(r.rpn) }, { label: t('Action'), cls: 'wide', render: r => h('div', { class: 'clamp', text: r.action || '—' }) },
        { label: t('Owner'), render: r => r.owner || '—' }, { label: t('Status'), render: r => h('div', {}, pill(t(FM_L[r.status]), 'fm-' + r.status), r.overdue ? pill(t('Overdue'), 'overdue') : null) }, { label: t('Due'), render: r => fmtDate(r.due_date) }], rows, { onrow: can('fmea.manage') ? (r => fmeaForm(r, load)) : null })
        : empty(t('No FMEA items yet.'), can('fmea.manage') ? t('Add items one by one or import an Excel sheet.') : ''));
    } catch (e) { mount(out, empty(e.message)); }
  }
  mount(root, h('div', { class: 'page-h' }, h('div', {}, h('h1', { text: t('FMEA register') }), h('div', { class: 'muted', text: t('Risk items, ratings, owners, actions and due dates. Drives the FMEA dashboard.') })),
    can('fmea.manage') ? h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => fmeaImport(load) }, '⬆ ' + t('Import Excel')), h('button', { class: 'btn', onclick: () => fmeaAutoOcc(load) }, '↗ ' + t('Auto-raise Occurrence')), h('button', { class: 'btn primary', onclick: () => fmeaForm(null, load) }, '+ ' + t('New item'))) : null),
    h('div', { class: 'filters wrap' }, ctl('model', select('model', modelOpts(), S.model, { empty: t('All models') })), ctl('status', select('status', Object.entries(FM_L).map(([k, v]) => [k, t(v)]), S.status, { empty: t('All statuses') })),
      h('input', { type: 'search', placeholder: t('Search'), value: S.q || '', oninput: debounce(e => { S.q = e.target.value; load(); }) }), h('input', { type: 'search', placeholder: t('Owner'), value: S.owner || '', oninput: debounce(e => { S.owner = e.target.value; load(); }) }),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!S.overdue, onchange: e => { S.overdue = e.target.checked ? 1 : ''; load(); } }), t('Overdue'))), out);
  load();
};
function fmeaForm(r, done) {
  if (!QC.state.fmeaCodes) api('GET', '/reports/fmea-codes').then(x => { QC.state.fmeaCodes = x; const dl = document.getElementById('fmea-code-list'); if (dl) x.forEach(c => dl.append(h('option', { value: c }))); }).catch(() => {});
  const v = (k, d = '') => r ? (r[k] ?? d) : d;
  const score = (name, val) => h('input', { name, type: 'number', min: 1, max: 10, value: val ?? '' });
  const f = h('form', { class: 'form grid3' }, field(t('Model'), select('model_code', modelOpts(), v('model'), { empty: '—' })), field(t('Risk item / process step'), h('input', { name: 'item', required: true, maxlength: 300, value: v('item') }), null, 'span2'),
    field(t('Failure mode'), h('textarea', { name: 'failure_mode', rows: 2 }, v('failure_mode')), null, 'span3'), field(t('Effect'), h('textarea', { name: 'effect', rows: 2 }, v('effect')), null, 'span3'), field(t('Cause'), h('textarea', { name: 'cause', rows: 2 }, v('cause')), null, 'span3'),
    field(t('Current controls'), h('textarea', { name: 'controls', rows: 2 }, v('controls')), null, 'span3'), field(t('Severity (1–10)'), score('sev', v('sev', null))), field(t('Occurrence (1–10)'), score('occ', v('occ', null))), field(t('Detection (1–10)'), score('det', v('det', null))),
    field(t('Recommended action'), h('textarea', { name: 'action', rows: 2 }, v('action')), null, 'span3'), field(t('Owner'), h('input', { name: 'owner', maxlength: 160, value: v('owner') })), field(t('Owner department'), select('owner_dept', deptOpts(), v('owner_dept'), { empty: '—' })),
    field(t('Due date'), h('input', { name: 'due_date', type: 'date', value: v('due_date') })), field(t('Action status'), select('action_status', Object.entries(FM_L).map(([k, l]) => [k, t(l)]), v('status', 'open'))),
    field(t('FMEA code (Daily patrol)'), h('input', { name: 'fmea_code', maxlength: 80, list: 'fmea-code-list', value: v('fmea_code') }), t('Counts real reports with this code to raise Occurrence automatically'), 'span2'), h('datalist', { id: 'fmea-code-list' }, (QC.state.fmeaCodes || []).map(x => h('option', { value: x }))),
    field(t('Re-rated S'), score('sev2', v('sev2', null))), field(t('Re-rated O'), score('occ2', v('occ2', null))), field(t('Re-rated D'), score('det2', v('det2', null))), field(t('Notes'), h('textarea', { name: 'notes', rows: 2 }, v('notes')), null, 'span3'));
  const m = modal(r ? r.fmea_no : t('New FMEA item'), f, { wide: true, actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: async () => {
    if (!f.reportValidity()) return; const o = Object.fromEntries(new FormData(f)); ['sev', 'occ', 'det', 'sev2', 'occ2', 'det2'].forEach(k => o[k] = o[k] === '' ? null : +o[k]); o.due_date = o.due_date || null; o.owner_dept = o.owner_dept || null;
    try { await api(r ? 'PUT' : 'POST', '/fmea' + (r ? '/' + r.id : ''), o); m.close(); toast(t('Saved')); done(); } catch (e) { fail(e); } } }, t('Save'))] });
}
function fmeaImport(done) {
  const f = h('form', {}, h('p', { class: 'muted', text: t('Excel (.xlsx) with a header row containing columns such as Item, Failure mode, S, O, D, Action, Owner, Status, Due date.') }), fileInput('file', { multiple: false, accept: '.xlsx' }));
  const m = modal(t('Import FMEA from Excel'), f, { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: async (e) => {
    if (!f.elements.file.files[0]) return; e.target.disabled = true; try { const r = await api('POST', '/fmea/import', new FormData(f)); m.close(); toast(t('Imported {n} items ({s} skipped)', { n: r.imported, s: r.skipped })); done(); } catch (er) { fail(er); e.target.disabled = false; } } }, t('Import'))] });
}


/* ── Chỉ tiêu & đèn báo: kỳ tuần / tháng, so với kỳ trước, chỉnh chỉ tiêu (QC), PDF cho buổi họp ── */
const KPI_L = { defects_per_boat_week: ['Defects per boat (per week)', 'lower is better'], on_time_close_pct: ['Closed on time (%)', 'higher is better'], avg_days_to_close: ['Average days to close', 'lower is better'], repeat_rate_pct: ['Repeat defect rate (%)', 'lower is better'] };
async function kpiTab(body, S) {
  const K = S.kpi = S.kpi || { period: 'week', offset: -1 };
  mount(body, loading());
  try {
    const d = await api('GET', '/kpi' + qs({ period: K.period, offset: K.offset })), c = d.current;
    const seg = (items, cur, pick) => h('div', { class: 'seg-group', role: 'group' }, items.map(([v, l]) => h('button', { type: 'button', class: 'seg' + (cur === v ? ' on' : ''), onclick: () => pick(v) }, l)));
    const tile = k => {
      const [name, hint] = KPI_L[k.key], arrow = k.delta == null ? '' : (k.delta === 0 ? '＝' : k.delta > 0 ? '▲' : '▼'), good = k.delta == null || k.delta === 0 ? '' : ((k.delta < 0) === k.lower_better ? 'up-good' : 'up-bad');
      return h('div', { class: 'card kpi-card rag-' + k.rag }, h('div', { class: 'kpi-top' }, h('span', { class: 'rag-dot rag-' + k.rag, role: 'img', 'aria-label': k.rag }), h('b', { text: t(name) })),
        h('div', { class: 'kpi-big', text: k.value == null ? '—' : k.value }), h('div', { class: 'muted small', text: `${t('Target')}: ${k.target} · ${t(hint)}` }),
        h('div', { class: 'small ' + good, text: k.previous == null ? t('No data in the previous period') : `${arrow} ${k.delta > 0 ? '+' : ''}${k.delta} ${t('vs previous')} (${k.previous})` }));
    };
    const edit = () => {
      const f = h('form', { class: 'form grid2' }, d.kpis.map(k => field(t(KPI_L[k.key][0]), h('input', { name: k.key, type: 'number', step: '0.1', min: 0, value: k.target, required: true }), t(KPI_L[k.key][1]))));
      const m = modal(t('Quality targets'), h('div', {}, h('p', { class: 'muted small', text: t('Targets are per week; for monthly view “defects per boat” is scaled automatically. Green = target met, amber = within 15%, red = further away.') }), f), { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: async () => {
        if (!f.reportValidity()) return; try { await api('PUT', '/kpi/targets', Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, +v]))); m.close(); toast(t('Saved')); kpiTab(body, S); } catch (e) { fail(e); } } }, t('Save'))] });
    };
    mount(body, h('div', { class: 'filters wrap' }, seg([['week', t('Week')], ['month', t('Month')]], K.period, v => { K.period = v; K.offset = v === 'week' ? -1 : -1; kpiTab(body, S); }),
      h('button', { class: 'btn sm', onclick: () => { K.offset--; kpiTab(body, S); } }, '‹'), h('b', { text: `${fmtDate(c.start)} → ${fmtDate(c.end)}` }), h('button', { class: 'btn sm', disabled: !d.can_next, onclick: () => { K.offset++; kpiTab(body, S); } }, '›'),
      h('button', { class: 'btn sm', onclick: () => { K.offset = 0; kpiTab(body, S); } }, t('Current')),
      can('rep.manage') ? h('button', { class: 'btn', onclick: edit }, t('Edit targets')) : null, h('a', { class: 'btn', target: '_blank', rel: 'noopener', href: `${API}/kpi/weekly.pdf?offset=${K.period === 'week' ? K.offset : -1}&lang=${QC.lang}` }, '⬇ ' + t('Weekly summary (PDF)'))),
      h('div', { class: 'grid2c kpi-grid' }, d.kpis.map(tile)),
      h('div', { class: 'card' }, h('h3', { text: t('Volume') }), h('div', { class: 'kpis' }, [[t('New'), c.created], ['Major', c.major], ['Minor', c.minor], [t('Closed'), c.closed], [t('Open at end of period'), c.backlog], [t('Overdue'), c.overdue], [t('Boats'), c.boats]].map(([l, n]) => h('div', { class: 'kpi' }, h('div', { class: 'kpi-n', text: n }), h('div', { class: 'kpi-l', text: l })))),
        h('div', { class: 'muted small', text: `${t('Previous period')}: ${t('New')} ${d.previous.created} · ${t('Closed')} ${d.previous.closed} · ${t('Open at end of period')} ${d.previous.backlog}` })),
      h('div', { class: 'muted small', text: t('Every Monday 08:00 a summary of the previous week is sent (bell + email) to QC / admin users.') }));
  } catch (e) { mount(body, empty(e.message)); }
}

/* ── Chi phí chất lượng kém ── */
async function costTab(body, S) {
  mount(body, loading());
  try {
    const d = await api('GET', '/dashboard/cost'), money = n => `${Number(n).toLocaleString(QC.lang === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 0 })} ${d.currency}`;
    const group = (title, rows, onclick) => h('div', { class: 'card' }, h('h3', { text: title }), rows.length ? hbar(rows.map(r => ({ label: r.name, parts: [{ v: d.rate ? r.cost : r.hours, cls: 'c2' }], onclick: onclick ? () => onclick(r) : null }))) : empty(t('No data')));
    mount(body, d.rate ? null : h('div', { class: 'callout', text: t('The hourly rework rate is not set, so only hours are shown. An admin can set it under Administration → Settings.') }),
      h('div', { class: 'kpis' }, [[t('Rework hours'), d.hours], [t('Cost of poor quality'), d.rate ? money(d.cost) : '—'], [t('Average hours per report'), d.avg_hours ?? '—'], [t('Reports with hours'), `${d.with_hours}/${d.reports} (${d.coverage_pct}%)`]].map(([l, n]) => h('div', { class: 'kpi' }, h('div', { class: 'kpi-n', text: n }), h('div', { class: 'kpi-l', text: l })))),
      d.coverage_pct < 50 ? h('div', { class: 'callout', text: t('Only {p}% of reports have an estimated rework time, so the figures below are a lower bound. Ask the team to fill “Est. rework hours”.', { p: d.coverage_pct }) }) : null,
      h('div', { class: 'grid2c' }, group(t('By category'), d.by_category, r => { QC.state.reports = { offset: 0, sort: 'date_desc', category: r.name }; location.hash = '#/reports'; }), group(t('By department'), d.by_dept), group(t('By model'), d.by_model), group(t('By supplier'), d.by_supplier)),
      h('div', { class: 'card' }, h('h3', { text: t('Monthly rework hours') }), d.monthly.length ? vbar(d.monthly.map(m => ({ x: m.month, parts: [{ v: m.hours, cls: 'c2' }] })), { width: 900 }) : empty(t('No data'))));
  } catch (e) { mount(body, empty(e.message)); }
}

/* ── Chất lượng nhà cung cấp: bảng điểm + danh sách lỗi vật tư chưa gắn nhà cung cấp ── */
async function suppliersTab(body, S) {
  mount(body, loading());
  try {
    const d = await api('GET', '/dashboard/suppliers');
    const row = r => { const sup = h('input', { value: r.supplier || r.erp_supplier || '', placeholder: t('Supplier'), list: 'sup-l', 'aria-label': t('Supplier') }), part = h('input', { value: r.part_no, placeholder: 'LC-0001', 'aria-label': t('Part no. (ERP)') });
      return { r, sup, part }; };
    const bl = d.backlog.map(row), dl = h('datalist', { id: 'sup-l' }, d.suppliers.map(s => h('option', { value: s.supplier })));
    mount(body, h('div', { class: 'kpis' }, [[t('Supplier-related reports'), d.total_supplier_reports], [t('Suppliers'), d.suppliers.length], [t('Not yet linked to a supplier'), d.unassigned]].map(([l, n]) => h('div', { class: 'kpi' + (l === t('Not yet linked to a supplier') && n ? ' open' : ''), }, h('div', { class: 'kpi-n', text: n }), h('div', { class: 'kpi-l', text: l })))),
      h('div', { class: 'card flush' }, d.suppliers.length ? table([{ label: t('Supplier'), render: s => h('b', { text: s.supplier }) }, { label: t('Score'), render: s => pill(String(s.score), s.score >= 90 ? 'ok' : s.score >= 70 ? 'warn' : 'bad') }, { label: t('Reports'), render: s => s.reports }, { label: 'Major', render: s => s.major || '—' }, { label: t('Open'), render: s => s.open || '—' },
        { label: t('Boats'), render: s => s.boats }, { label: t('Top parts'), render: s => s.parts.map(p => `${p.part_no} (${p.count})`).join(', ') || '—' }, { label: t('Rework cost'), render: s => s.hours ? `${s.hours} h${s.cost ? ' · ' + Math.round(s.cost) + ' ' + d.currency : ''}` : '—' }, { label: t('Last'), render: s => fmtDate(s.last) },
        { label: '', render: s => h('a', { class: 'btn sm', href: '#/reports?q=' + encodeURIComponent(s.parts[0] ? s.parts[0].part_no : s.supplier) }, t('View reports')) }], d.suppliers) : empty(t('No supplier has been linked to a report yet.'), t('Fill “Supplier” and “Part no.” on supplier-related reports (below, or on the report form).'))),
      d.backlog.length ? h('div', { class: 'card' }, h('h3', { text: t('Material / supplier defects waiting for a supplier and part number') }), dl, table([{ label: t('Report'), render: x => h('a', { href: '#/reports/' + x.r.id, class: 'b nowrap', text: x.r.code }) }, { label: t('Date'), render: x => fmtDate(x.r.date) }, { label: t('Issue'), cls: 'wide', render: x => h('div', { class: 'clamp', text: x.r.issue }) },
        { label: t('Part no. (ERP)'), render: x => { const hint = h('div', { class: 'hint' }); setTimeout(() => wirePartLookup(x.part, x.sup, hint), 0); return h('div', {}, x.part, hint); } }, { label: t('Supplier'), render: x => x.sup }, can('rep.manage') ? { label: '', render: x => h('button', { class: 'btn sm primary', onclick: async () => { try { await api('PUT', '/reports/' + x.r.id, { changes: { supplier: x.sup.value, part_no: x.part.value } }); toast(t('Saved')); suppliersTab(body, S); } catch (e) { fail(e); } } }, t('Save')) } : { label: '', render: () => '' }], bl)) : null);
  } catch (e) { mount(body, empty(e.message)); }
}

/* Xem trước rồi áp dụng: nâng Occurrence theo số phiếu lỗi thật (chỉ nâng, không hạ) */
async function fmeaAutoOcc(done) {
  try {
    const d = await api('GET', '/fmea/auto-occurrence');
    const body = d.items.length ? h('div', {}, h('p', { class: 'muted', text: t('Occurrence follows the real number of reports with the same FMEA code in the last year (O=2 from 1 report, 3 from 2, 4 from 4, 5 from 7, 6 from 12, 7 from 20, 8 from 35, 9 from 60, 10 from 100). It is only ever raised, never lowered.') }),
      table([{ label: 'FMEA', render: x => x.fmea_no }, { label: t('FMEA code'), render: x => x.fmea_code }, { label: t('Reports'), render: x => x.reports }, { label: 'O', render: x => `${x.occ_old ?? '—'} → ${x.occ_new}` }, { label: 'RPN', render: x => `${x.rpn_old ?? '—'} → ${x.rpn_new ?? '—'}` }], d.items))
      : h('p', { text: t('Nothing to raise: every FMEA row with a code already has an Occurrence that matches the real report counts.') });
    const m = modal(t('Auto-raise Occurrence'), body, { wide: true, actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Close')), d.items.length ? h('button', { class: 'btn primary', onclick: async () => { try { await api('POST', '/fmea/auto-occurrence'); m.close(); toast(t('Saved')); done(); } catch (e) { fail(e); } } }, t('Apply')) : null] });
  } catch (e) { fail(e); }
}
