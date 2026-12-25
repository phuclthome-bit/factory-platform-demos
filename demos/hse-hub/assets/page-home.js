'use strict';
/* Trang chủ: số ngày không có tai nạn mất thời gian (LTI), chỉ số chính, lối tắt, việc cần chú ý, ảnh hoạt động mới. */
const MONTHS_VI = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'], MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const mLbl = () => (HSE.lang === 'vi' ? MONTHS_VI : MONTHS_EN);
const mFull = (m) => HSE.lang === 'vi' ? `Tháng ${m}` : MONTHS_EN[m - 1];

function tile(k, v, s, { cls = '', unit = '', href = null } = {}) {
  const el = h(href ? 'a' : 'div', Object.assign({ class: 'tile ' + cls + (href ? ' click' : '') }, href ? { href, style: { color: 'inherit', textDecoration: 'none', display: 'block' } } : {}),
    h('div', { class: 'k', text: k }), h('div', { class: 'v', style: String(v).length > 6 ? { fontSize: '26px' } : {} }, v == null ? '—' : v, unit ? h('small', { text: ' ' + unit }) : null), s ? h('div', { class: 's' + (s.cls ? ' ' + s.cls : ''), text: s.text || s }) : null);
  return el;
}

HSE.pages.home = async function (view) {
  mount(view, loading());
  const d = await api('GET', '/dashboard?year=' + new Date().getFullYear());
  const tl = d.tiles, tg = d.targets, first = (HSE.me.name || '').trim().split(' ').slice(-1)[0];
  const hr = new Date().getHours(), hello = hr < 11 ? t('Good morning') : hr < 17 ? t('Good afternoon') : t('Good evening');
  const days = tl.streak_days, best = tl.streak_best;
  const hero = h('section', { class: 'hero' },
    h('div', {}, h('div', { class: 'eyebrow', text: hello + ', ' + first }), h('h1', { text: t('Safety first. Every day.') }),
      h('p', { text: t('Track incidents, close corrective actions and keep every plan, policy and report in one controlled place.') }),
      h('div', { class: 'acts' },
        can('obs.create') ? h('a', { class: 'btn gold', href: '#/observations/new' }, icon('eye', 16), t('Report hazard')) : null,
        can('inc.manage') ? h('a', { class: 'btn', href: '#/incidents/new' }, icon('plus', 16), t('Log incident')) : null,
        can('dash.view') ? h('a', { class: 'btn', href: '#/dashboard' }, icon('gauge', 16), t('Open dashboard')) : null)),
    h('div', { class: 'streak' }, streakRing(days, tg.lti_days), h('div', {}, h('div', { class: 'streak-n', text: days == null ? '—' : fmtN(days) }), h('div', { class: 'streak-l', text: t('days without lost-time injury') }),
      h('div', { class: 'streak-s', text: days == null ? t('No lost-time injury on record') : t('Target {n} days · record {b} days', { n: tg.lti_days, b: best }) + (tl.streak_last ? ' · ' + t('last LTI {d}', { d: fmtDate(tl.streak_last) }) : '') }))));

  const tiles = h('div', { class: 'tiles' },
    tile(t('Incidents {y}', { y: d.year }), tl.incidents, { text: t('{n} lost-time · {d} days lost', { n: tl.lti, d: fmtN(tl.lost_days, 1) }) }, { cls: tl.lti ? 'warn' : 'ok', href: can('inc.view') ? '#/incidents' : null }),
    tile(t('Fire & OHS compliance'), tl.fire_ohs == null ? null : pct(tl.fire_ohs), { text: t('target') + ' ≥ ' + pct(tg.compliance) }, { cls: tl.fire_ohs != null && tl.fire_ohs < tg.compliance ? 'warn' : 'gold', href: '#/dashboard' }),
    tile(t('Maintenance backlog'), tl.backlog_weeks == null ? null : fmtN(tl.backlog_weeks, 1), { text: t('weeks · healthy {a}–{b}', { a: tg.backlog[0], b: tg.backlog[1] }) }, { cls: tl.backlog_weeks != null && (tl.backlog_weeks < tg.backlog[0] || tl.backlog_weeks > tg.backlog[1]) ? 'warn' : 'ok', href: '#/dashboard' }),
    tile(t('Open site reports'), d.obs.open, d.obs.high ? { text: t('{n} high severity', { n: d.obs.high }), cls: 'bad' } : t('all under control'), { cls: d.obs.high ? 'bad' : '', href: '#/observations' }),
    tile(t('Pending issues'), d.issues.open, { text: d.issues.overdue ? t('{n} overdue', { n: d.issues.overdue }) : t('none overdue'), cls: d.issues.overdue ? 'bad' : 'ok' }, { cls: d.issues.overdue ? 'warn' : '', href: '#/issues' }));

  const qa = [['obs.create', '#/observations/new', 'eye', 'Report a hazard', 'Unsafe condition, near miss, good practice'], ['inc.manage', '#/incidents/new', 'alert', 'Log an incident', 'Start the investigation form'],
    ['act.manage', '#/activities?new=1', 'camera', 'Add an activity', 'With photos for the report'], ['plan.view', '#/monthly', 'list', 'This month’s plan', 'Who does what'], ['pol.view', '#/policies', 'book', 'Policies & guidelines', 'Read and acknowledge'], ['auth.view', '#/authority', 'file', 'Authority reports', 'Deadlines and print-ready data']]
    .filter(q => can(q[0])).map(q => h('a', { href: q[1] }, h('span', { class: 'qi' }, icon(q[2], 20)), h('span', {}, h('b', { text: t(q[3]) }), h('small', { text: t(q[4]) }))));

  mount(view, hero, tiles, h('div', { class: 'qa' }, qa));
  /* Việc cần chú ý + ảnh hoạt động — tải song song, lỗi một phần không làm hỏng trang */
  const left = h('div', {}), right = h('div', {});
  view.append(h('div', { class: 'grid g-13' }, left, right));
  const todo = [];
  const [iss, obs, auth, acts] = await Promise.all([api('GET', '/issues?active=1').catch(() => null), api('GET', '/observations?status=open').catch(() => null), can('auth.view') ? api('GET', '/authority').catch(() => null) : null, can('act.view') ? api('GET', '/activities?limit=14').catch(() => null) : null]);
  (iss ? iss.items : []).filter(i => i.severity === 'critical' || i.severity === 'high' || i.overdue).slice(0, 6).forEach(i => todo.push({ sev: i.severity, title: `${i.code} · ${i.title}`, when: i.due_date ? dueText(i.due_date) : '', bad: i.overdue, href: '#/issues/' + i.id, tag: t('Issue') }));
  (obs ? obs.items : []).filter(o => o.severity === 'high' || o.overdue).slice(0, 4).forEach(o => todo.push({ sev: o.severity, title: `${o.code} · ${o.location || o.dept || ''} ${o.description.slice(0, 70)}`, when: o.due_date ? dueText(o.due_date) : fmtDate(o.date), bad: o.overdue, href: '#/observations/' + o.id, tag: t('Site report') }));
  (auth ? auth.items : []).filter(a => a.status !== 'submitted' && a.due_date).slice(0, 4).forEach(a => todo.push({ sev: a.overdue ? 'high' : 'medium', title: a.title, when: dueText(a.due_date), bad: a.overdue, href: '#/authority', tag: t('Authority') }));
  todo.sort((a, b) => (b.bad ? 1 : 0) - (a.bad ? 1 : 0));
  left.append(card(t('Needs attention'), todo.length ? h('ul', { class: 'todo' }, todo.slice(0, 9).map(x => h('li', {}, h('span', { class: 'sev ' + x.sev }), h('div', {}, h('a', { href: x.href, text: x.title, tx: 1 }), h('div', { class: 'small muted', text: x.tag })), h('span', { class: 'when ' + (x.bad ? 'bad' : 'muted'), style: x.bad ? { color: 'var(--bad)', fontWeight: '700' } : {}, text: x.when })))) : empty(t('Nothing urgent — well done.'))));
  const photos = (acts ? acts.items : []).flatMap(a => a.photos.slice(0, 1).map(id => ({ id, title: a.title, date: a.date }))).slice(0, 10);
  right.append(card(t('Latest activities'), photos.length ? h('div', { class: 'strip' }, photos.map((p, k) => h('img', { src: thumbUrl(p.id), alt: p.title, title: p.title, loading: 'lazy', onclick: () => lightbox(photos.map(x => ({ src: fileUrl(x.id, true), title: x.title })), k) }))) : empty(t('No photos yet')), can('act.view') ? h('a', { class: 'btn sm', href: '#/activities' }, t('All activities')) : null));
  if (can('plan.view')) right.append(card(t('Plan progress {y}', { y: d.year }), h('div', { class: 'ring-wrap' }, ['hse', 'maint'].map(k => h('div', { class: 'ring-wrap' }, ring(d.plans[k].total ? d.plans[k].pct / 100 : null, { label: k }), h('div', {}, h('b', { text: k === 'hse' ? t('HSE plan') : t('Maintenance plan') }), h('div', { class: 'small muted', text: t('{a} of {b} items complete', { a: d.plans[k].by_status.complete || 0, b: d.plans[k].total }) })))))));
};
