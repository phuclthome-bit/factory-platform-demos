'use strict';
/* Dashboard an toàn: tai nạn theo tháng / loại / bộ phận / nguy cơ, xu hướng 3 năm, tuân thủ, tồn đọng bảo trì, tiến độ kế hoạch. */
const KIND_CLS = { near_miss: 'c1', first_aid: 'c3', medical: 'c2', lti: 'c4', fire: 'c9', property: 'c6', environment: 'c8' };
const kindLabel = (k) => t((KIND[k] || [k])[0]);

function kpiModal(d, reload) {
  const months = d.months, cur = { m: Math.max(1, months.findLastIndex(x => x.backlog_weeks != null || x.fire_ohs != null) + 1) || 1 };
  const F = [['high_risk', 'High-risk work compliance %', 'pct'], ['fire_ohs', 'Fire & OHS compliance %', 'pct'],
    ['backlog_weeks', 'Maintenance backlog (weeks)', 'num'], ['labor_hours_week', 'Labour hours / week', 'num'], ['pending_hours', 'Pending work (hours)', 'num'], ['pending_work', 'Pending work orders', 'int'], ['gss_wo', 'GSS work orders', 'int'], ['pm_work', 'Preventive (PM) work orders', 'int'], ['repair_work', 'Repair work orders', 'int']];
  const body = h('div', {});
  const draw = () => {
    const m = months[cur.m - 1], form = h('form', { class: 'kpi-form' });
    const sel = select('month', mLbl().map((l, i) => [String(i + 1), l]), String(cur.m), { onchange: (e) => { cur.m = +e.target.value; draw(); } });
    const rows = F.map(([k, l, ty]) => { const v = m[k]; const shown = v == null ? '' : ty === 'pct' ? Math.round(v * 1000) / 10 : v; return field(t(l), h('input', { name: k, type: 'number', step: ty === 'int' ? '1' : 'any', min: '0', max: ty === 'pct' ? '100' : null, value: shown })); });
    form.append(field(t('Month'), sel), h('div', { class: 'row' }, rows.slice(0, 2)), h('div', { class: 'row' }, rows.slice(2, 5)), h('div', { class: 'row' }, rows.slice(5, 9)), field(t('Note'), h('input', { name: 'note', maxlength: 300, value: m.note || '' })));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const o = {}; F.forEach(([k, , ty]) => { const s = val(form, k); o[k] = s === '' ? null : ty === 'pct' ? Math.round(+s * 10) / 1000 : +s; }); o.note = val(form, 'note');
      try { await api('PUT', `/kpi/${d.year}/${cur.m}`, o); toast(t('Saved')); await reload(); d.months = (await api('GET', '/kpi/' + d.year)).months; draw(); } catch (er) { fail(er); }
    });
    form.append(h('button', { class: 'btn primary', type: 'submit' }, t('Save month')));
    mount(body, form);
  };
  draw();
  modal(t('Monthly KPI entry') + ' — ' + d.year, body, { wide: true });
}

HSE.pages.dashboard = async function (view) {
  let year = +(new URLSearchParams(location.hash.split('?')[1] || '').get('year')) || new Date().getFullYear();
  const draw = async () => {
    mount(view, loading());
    const d = await api('GET', '/dashboard?year=' + year);
    const tl = d.tiles, tg = d.targets, L = mLbl();
    const yearSel = select('year', d.years.map(y => [String(y), String(y)]), String(d.year), { onchange: (e) => { year = +e.target.value; draw().catch(fail); } });
    yearSel.style.width = 'auto';
    const head = pageHead(t('Safety dashboard'), t('Accidents, compliance and maintenance KPIs · source: HSE department'), yearSel,
      h('button', { class: 'btn', onclick: () => openPdf(`${API}/dashboard/export.pdf?year=${d.year}&lang=${HSE.lang}`, t('Dashboard') + ' ' + d.year) }, icon('pdf', 16), 'PDF'),
      h('a', { class: 'btn', href: `${API}/dashboard/export.xlsx?year=${d.year}`, download: true }, icon('download', 16), 'Excel'),
      can('kpi.manage') ? h('button', { class: 'btn primary', onclick: () => kpiModal(d, draw) }, icon('edit', 16), t('Enter monthly KPI')) : null);
    const tiles = h('div', { class: 'tiles' },
      tile(t('Incidents'), tl.incidents, t('{n} by month avg', { n: fmtN(tl.incidents / Math.max(1, d.months.filter(m => m.hours != null).length || 12), 1) }), { cls: 'gold' }),
      tile(t('Lost-time injuries'), tl.lti, t('{n} days lost', { n: fmtN(tl.lost_days, 1) }), { cls: tl.lti ? 'bad' : 'ok' }),
      tile(t('Fire & OHS compliance'), tl.fire_ohs == null ? null : pct(tl.fire_ohs), t('average · target') + ' ' + pct(tg.compliance), { cls: tl.fire_ohs != null && tl.fire_ohs < tg.compliance ? 'warn' : 'ok' }),
      tile(t('High-risk compliance'), tl.high_risk == null ? null : pct(tl.high_risk), t('average · target') + ' ' + pct(tg.compliance), { cls: tl.high_risk != null && tl.high_risk < tg.compliance ? 'warn' : 'ok' }));
    const mp = (k) => d.months.map(m => m[k]);
    const monthCard = card(t('Incidents by month'), h('div', {}, vbar(d.months.map((m, i) => ({ x: L[i], parts: KINDS_ORDER.map(k => ({ v: monthKind(d, i + 1, k), cls: KIND_CLS[k], label: kindLabel(k) })) })), {}), legend(KINDS_ORDER.map(k => ({ label: kindLabel(k), cls: KIND_CLS[k], v: d.by_kind[k] })))));
    const pctPts = (k) => d.months.map(m => m[k] == null ? null : Math.round(m[k] * 1000) / 10);
    const complianceCard = card(t('Compliance %'), h('div', {}, lineChart([{ name: t('High-risk work'), cls: 'c2', pts: pctPts('high_risk') }, { name: t('Fire & OHS'), cls: 'c3', pts: pctPts('fire_ohs') }], L, { target: Math.round(tg.compliance * 100), dec: 1, width: 1100, height: 250, yMax: 100 }), legend([{ label: t('High-risk work'), cls: 'c2' }, { label: t('Fire & OHS'), cls: 'c3' }])));
    /* bộ phận (đủ mọi bộ phận, kể cả 0 sự cố) + nguy cơ */
    const deptRows = d.by_dept.map(x => ({ label: deptName(x.dept), parts: [{ v: x.count, cls: 'c1' }], onclick: can('inc.view') ? () => go(`#/incidents?year=${d.year}&dept=${encodeURIComponent(x.dept)}`) : null }));
    const rateTbl = table([{ label: t('Department'), render: r => deptName(r.dept) }, { label: t('Cases'), cls: 'num', render: r => r.count }, { label: t('Staff'), cls: 'num', render: r => r.headcount || '—' }, { label: t('Cases / 100 staff'), cls: 'num', render: r => r.rate100 == null ? '—' : fmtN(r.rate100, 1) }, { label: t('Days lost'), cls: 'num', render: r => fmtN(r.lost_days, 1) }], d.by_dept, { cls: 'compact' });
    const hz = d.by_hazard.slice(0, 8).map(x => ({ label: t(x.hazard), v: x.count, cls: /^(fire|cháy)/i.test(x.hazard) ? 'c9' : null }));
    const hazardCard = card(t('Hazard type'), h('div', {}, donut(hz, { center: tl.incidents }), legend(hz.map(x => ({ label: x.label, v: x.v, cls: x.cls })))));
    const deptCard = card(t('Incidents by department'), hbar(deptRows, { rowH: 24 }));
    const rateCard = card(t('Accident rate per department'), rateTbl);
    const heatCard = card(t('Quarterly heat map'), heat(d.by_dept.map(x => ({ label: deptName(x.dept), vals: x.quarters })), ['Q1', 'Q2', 'Q3', 'Q4'], { total: t('Total') }));
    /* diễn giải thang tồn đọng bảo trì (theo vùng xanh trong cài đặt) */
    const [bLo, bHi] = tg.backlog;
    const scale = h('div', { class: 'scale' }, h('h4', { text: t('Rating scale & interpretation') }),
      h('div', { class: 'row-s' }, h('i', { class: 'dot low' }), h('div', {}, h('b', { text: t('< {a} weeks (Low)', { a: bLo }) }), h('span', { text: t('Indicates potential overstaffing or under-reporting of maintenance defects.') }))),
      h('div', { class: 'row-s' }, h('i', { class: 'dot ok' }), h('div', {}, h('b', { text: t('{a} to {b} weeks (Optimal benchmark)', { a: bLo, b: bHi }) }), h('span', { text: t('The healthy operational target. It keeps planners ahead on parts procurement and production coordination without causing delays.') }))),
      h('div', { class: 'row-s' }, h('i', { class: 'dot high' }), h('div', {}, h('b', { text: t('> {b} weeks (High)', { b: bHi }) }), h('span', { text: t('Backlog is building up: jobs wait too long, which risks production delays, more breakdowns and unsafe work-arounds. Review resources and priorities.') }))));
    const backlogCard2 = card(t('Maintenance backlog (weeks)'), h('div', {}, lineChart([{ name: t('Backlog'), cls: 'c6', pts: mp('backlog_weeks') }], L, { band: tg.backlog, dec: 1, height: 220 }), h('div', { class: 'hint', text: t('Green band = healthy backlog {a}–{b} weeks (maintenance KPI).', { a: bLo, b: bHi }) })));
    const scaleCard = card(t('Backlog legend'), scale);
    /* xu hướng 3 năm + tiến độ + việc mở */
    const tr = d.trend;
    const plansBox = h('div', {}, ['hse', 'maint'].map(k => h('div', { class: 'ring-wrap', style: { marginBottom: '10px' } }, ring(d.plans[k].total ? d.plans[k].pct / 100 : null), h('div', {}, h('b', { text: k === 'hse' ? t('HSE yearly plan') : t('Maintenance plan') }), h('div', { class: 'small muted', text: t('{a} of {b} complete', { a: d.plans[k].by_status.complete || 0, b: d.plans[k].total }) })))),
      h('ul', { class: 'todo' },
        h('li', {}, h('a', { href: '#/issues', text: t('Pending issues') }), h('span', { class: 'when' }, pill(String(d.issues.open), d.issues.critical ? 'bad' : ''), d.issues.overdue ? pill(t('{n} overdue', { n: d.issues.overdue }), 'bad') : null)),
        h('li', {}, h('a', { href: '#/observations', text: t('Open site reports') }), h('span', { class: 'when' }, pill(String(d.obs.open), d.obs.high ? 'warn' : ''))),
        h('li', {}, h('a', { href: '#/authority', text: t('Authority reports') }), h('span', { class: 'when' }, pill(String(d.authority.open)), d.authority.overdue ? pill(t('{n} overdue', { n: d.authority.overdue }), 'bad') : null))));
    const trendCard = card(t('Three-year trend'), h('div', {}, vbar(tr.map(y => ({ x: String(y.year), parts: [{ v: y.near_miss, cls: 'c1', label: t('Near miss') }, { v: y.first_aid, cls: 'c3', label: t('First aid / medical') }, { v: Math.max(0, y.incidents - y.near_miss - y.first_aid - y.lti), cls: 'c7', label: t('Other') }, { v: y.lti, cls: 'c4', label: t('LTI') }] })), { height: 210, inside: true }),
      legend([{ label: t('Near miss'), cls: 'c1' }, { label: t('First aid / medical'), cls: 'c3' }, { label: t('Other'), cls: 'c7' }, { label: t('LTI'), cls: 'c4' }]), h('div', { class: 'hint', text: tr.map(y => `${y.year}: ${t('{n} days lost', { n: fmtN(y.lost_days, 1) })}`).join(' · ') })));
    /* Bố cục theo góp ý của the safety manager: tháng | nguy cơ · bộ phận | bảng tỷ lệ · tuân thủ · bảng nhiệt | xu hướng 3 năm · tồn đọng | diễn giải thang · kế hoạch (+ chỗ trống dự phòng bên phải) */
    mount(view, head, tiles, h('div', { class: 'grid g2' }, monthCard, hazardCard), h('div', { class: 'grid g2', style: { marginTop: '16px' } }, deptCard, rateCard),
      h('div', { style: { marginTop: '16px' } }, complianceCard), h('div', { class: 'grid g2', style: { marginTop: '16px' } }, heatCard, trendCard),
      h('div', { class: 'grid g2', style: { marginTop: '16px' } }, backlogCard2, scaleCard), h('div', { class: 'grid g2', style: { marginTop: '16px' } }, card(t('Plans & open items'), plansBox)));
  };
  await draw();
};
const KINDS_ORDER = ['near_miss', 'first_aid', 'medical', 'lti', 'fire', 'property', 'environment'];
function monthKind(d, m, k) { return (d.month_kind && d.month_kind[m] && d.month_kind[m][k]) || 0; }
