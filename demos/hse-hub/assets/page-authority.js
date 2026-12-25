/* HSE Hub — Báo cáo cơ quan chức năng: bảng điều khiển tiến trình (lập kế hoạch → soạn → in → đóng dấu → nộp), nhóm theo mức khẩn cấp. */
'use strict';
const AUTH_CAT = { accident: 'Occupational accidents', medical: 'Occupational health', environment: 'Environment', fire: 'Fire prevention', hygiene: 'Work hygiene', other: 'Other' };
const AUTH_ICON = { accident: 'alert', medical: 'kit', environment: 'gauge', fire: 'shield', hygiene: 'users', other: 'file' };
const AUTH_ST = ['planned', 'drafting', 'ready', 'printed', 'submitted'], AUTH_ST_L = { planned: 'Planned', drafting: 'Drafting', ready: 'Ready to print', printed: 'Printed / stamped', submitted: 'Submitted' };
const AUTH_SOON = 30;  /* “sắp đến hạn” = trong 30 ngày */
const authDays = (a) => a.due_date ? -daysFrom(a.due_date) : null;  /* số ngày còn lại tới hạn (âm = quá hạn) */
const authGroup = (a) => { if (a.status === 'submitted') return 'done'; const d = authDays(a); return d == null ? 'none' : d < 0 ? 'overdue' : d <= AUTH_SOON ? 'soon' : 'later'; };
const AUTH_GROUPS = [['overdue', 'Overdue', 'bad'], ['soon', 'Due within 30 days', 'warn'], ['later', 'Upcoming', 'info'], ['none', 'No deadline set', ''], ['done', 'Submitted', 'ok']];

HSE.pages.authority = async function (view) {
  const st = { cat: 'all', hideDone: false, stage: '' };
  let d, mgr = false;
  const out = h('div', {});
  const load = async () => { d = await api('GET', '/authority'); mgr = d.can_manage; draw(); };
  const reload = () => load().catch(fail);

  const setStatus = async (a, s) => { if (s === a.status) return; try { await api('PUT', '/authority/' + a.id, authBody(a, { status: s, submitted_on: s === 'submitted' ? (a.submitted_on || today()) : a.submitted_on })); toast(t('Status updated')); reload(); } catch (e) { fail(e); } };
  const delAtt = (mgrOn) => mgrOn ? async (x) => { if (await confirmBox(t('Delete this file?'), t('Delete'), true)) { await api('DELETE', '/attachments/' + x.id).catch(fail); reload(); } } : null;

  /* ── Dải tổng quan: 4 chỉ số + phân bố theo giai đoạn ── */
  const overview = (items) => {
    const n = (f) => items.filter(f).length, total = items.length, done = n(a => a.status === 'submitted'), over = n(a => authGroup(a) === 'overdue'), soon = n(a => authGroup(a) === 'soon');
    const stat = (k, v, cls, sub) => h('div', { class: 'ar-stat ' + cls }, h('div', { class: 'v', text: String(v) }), h('div', { class: 'k', text: k }), sub ? h('div', { class: 's', text: sub }) : null);
    const per = AUTH_ST.map(s => ({ s, n: n(a => a.status === s) }));
    const pipe = h('div', { class: 'ar-pipe', role: 'group', 'aria-label': t('Pipeline') }, per.map(p => h('button', { type: 'button', class: 'seg s-' + p.s + (st.stage === p.s ? ' on' : '') + (p.n ? '' : ' z'), style: { flexGrow: String(Math.max(p.n, .35)) }, title: `${t(AUTH_ST_L[p.s])}: ${p.n}`, 'aria-pressed': st.stage === p.s ? 'true' : 'false', onclick: () => { st.stage = st.stage === p.s ? '' : p.s; draw(); } }, p.n ? String(p.n) : '')));
    const legend = h('div', { class: 'ar-legend' }, per.map(p => h('span', { class: 'lg' + (st.stage === p.s ? ' on' : ''), onclick: () => { st.stage = st.stage === p.s ? '' : p.s; draw(); } }, h('i', { class: 'dot s-' + p.s }), t(AUTH_ST_L[p.s]), h('b', { text: ' ' + p.n }))));
    return card(null, h('div', { class: 'ar-over' },
      h('div', { class: 'ar-stats' }, stat(t('Reports tracked'), total, '', total ? t('{n}% submitted', { n: Math.round(done * 100 / total) }) : ''), stat(t('In preparation'), total - done, 'info'), stat(t('Overdue'), over, over ? 'bad' : 'ok'), stat(t('Due within 30 days'), soon, soon ? 'warn' : 'ok')),
      h('div', { class: 'ar-pipewrap' }, h('div', { class: 'ar-cap', text: t('Progress by stage — click a stage to filter') }), pipe, legend)), null, 'ar-overview');
  };

  /* ── Bộ theo dõi 5 bước ── */
  const track = (a) => {
    const idx = AUTH_ST.indexOf(a.status), nodes = AUTH_ST.map((s, k) => h(mgr ? 'button' : 'div', Object.assign({ class: 'nd' + (k < idx || (k === idx && s === 'submitted') ? ' done' : k === idx ? ' cur' : ''), title: mgr ? t('Mark as “{s}”', { s: t(AUTH_ST_L[s]) }) : t(AUTH_ST_L[s]) }, mgr ? { type: 'button', onclick: () => setStatus(a, s), 'aria-label': t('Mark as “{s}”', { s: t(AUTH_ST_L[s]) }) } : { role: 'listitem' }),
      h('span', { class: 'c' }, k < idx || (k === idx && s === 'submitted') ? icon('check', 12) : String(k + 1)), h('span', { class: 'l', text: t(AUTH_ST_L[s]) })));
    const el = h('div', { class: 'ar-track', role: mgr ? 'group' : 'list' }, nodes);
    el.append(h('i', { class: 'ln' }), h('i', { class: 'ln on', style: { width: (idx * 20) + '%' } }));
    return el;
  };

  /* ── Thẻ một báo cáo ── */
  const reportCard = (a) => {
    const g = authGroup(a), dd = authDays(a), idx = AUTH_ST.indexOf(a.status), next = AUTH_ST[idx + 1];
    const due = a.status === 'submitted'
      ? h('div', { class: 'ar-due ok' }, h('span', { class: 'ico' }, icon('check', 16)), h('div', {}, h('b', { text: t('Submitted') }), h('small', { text: a.submitted_on ? fmtDate(a.submitted_on) : (a.due_date ? t('Due {d}', { d: fmtDate(a.due_date) }) : '') })))
      : a.due_date ? h('div', { class: 'ar-due ' + (g === 'overdue' ? 'bad' : g === 'soon' ? 'warn' : '') }, h('span', { class: 'ico' }, icon('cal', 16)), h('div', {}, h('b', { text: fmtDate(a.due_date) }), h('small', { text: dueText(a.due_date) })))
        : h(mgr ? 'button' : 'div', Object.assign({ class: 'ar-due none' }, mgr ? { type: 'button', title: t('Set a deadline'), onclick: () => authModal(a, reload) } : {}), h('span', { class: 'ico' }, icon('cal', 16)), h('div', {}, h('b', { text: mgr ? t('Set a deadline') : '—' }), h('small', { text: t('No deadline set') })));
    const docs = (a.attachments || []).filter(x => !x.image), imgs = (a.attachments || []).filter(x => x.image), del = delAtt(mgr);
    const files = h('div', { class: 'ar-files' }, docs.map(x => h('span', { class: 'ar-chip' }, h('a', { href: fileUrl(x.id), download: x.name, title: x.name }, icon('file', 14), h('span', { class: 'nm', text: x.name })), h('small', { text: fmtSize(x.size) }), del ? h('button', { type: 'button', class: 'x', 'aria-label': t('Delete'), onclick: () => del(x) }, '✕') : null)), imgs.length ? photoStrip(imgs, del) : null);
    const actions = mgr ? h('div', { class: 'ar-act' }, next ? h('button', { type: 'button', class: 'btn sm' + (idx >= 1 ? ' primary' : ''), onclick: () => setStatus(a, next) }, t('Next: {s}', { s: t(AUTH_ST_L[next]) }), ' →') : null,
      kebab([{ label: t('Edit'), onclick: () => authModal(a, reload) }, { label: t('Delete'), danger: true, onclick: async () => { if (await confirmBox(t('Delete “{x}”?', { x: a.title }), t('Delete'), true)) { await api('DELETE', '/authority/' + a.id).catch(fail); reload(); } } }])) : null;
    return h('article', { class: 'ar-card cat-' + a.category + ' g-' + g },
      h('div', { class: 'ar-top' }, h('span', { class: 'ar-badge', title: t(AUTH_CAT[a.category] || a.category) }, icon(AUTH_ICON[a.category] || 'file', 20)),
        h('div', { class: 'ar-main' }, h('h3', { text: a.title, tx: 1 }),
          h('div', { class: 'ar-meta' }, h('span', { class: 'cat', text: t(AUTH_CAT[a.category] || a.category) }), a.authority ? h('span', { text: a.authority, tx: 1 }) : null, a.period_label ? h('span', { class: 'per', text: a.period_label, tx: 1 }) : null)),
        due, actions),
      track(a),
      (a.notes || docs.length || imgs.length) ? h('div', { class: 'ar-foot' }, a.notes ? h('p', { class: 'ar-notes', text: a.notes, tx: 1 }) : null, (docs.length || imgs.length) ? files : null) : null);
  };

  const draw = () => {
    const all = d.items, cnt = (c) => all.filter(a => c === 'all' || a.category === c).length;
    const cats = ['all', ...Object.keys(AUTH_CAT).filter(k => all.some(a => a.category === k))];
    let rows = all.filter(a => (st.cat === 'all' || a.category === st.cat) && (!st.hideDone || a.status !== 'submitted') && (!st.stage || a.status === st.stage));
    const groups = AUTH_GROUPS.map(([k, label, cls]) => ({ k, label, cls, items: rows.filter(a => authGroup(a) === k).sort((x, y) => (x.due_date || '9999').localeCompare(y.due_date || '9999')) })).filter(g => g.items.length);
    mount(out, all.length ? overview(all) : null,
      all.length ? h('div', { class: 'toolbar ar-bar' }, tabs(cats.map(k => [k, k === 'all' ? t('All') : t(AUTH_CAT[k]), cnt(k)]), st.cat, (k) => { st.cat = k; draw(); }),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: st.hideDone, onchange: (e) => { st.hideDone = e.target.checked; draw(); } }), t('Hide submitted'))) : null,
      ...(groups.length ? groups.map(g => h('section', { class: 'ar-grp ' + g.cls }, h('div', { class: 'ar-gh' }, h('b', { text: t(g.label) }), h('span', { class: 'n', text: String(g.items.length) }), h('i', {})), h('div', { class: 'ar-list' }, g.items.map(reportCard)))) : [empty(all.length ? t('No reports match this filter') : t('No reports tracked yet'))]),
      statsCard());
  };

  const statsCard = () => {
    const now = new Date(), y = now.getFullYear(), h1 = now.getMonth() < 6;
    const from = h('input', { type: 'date', value: `${y}-${h1 ? '01' : '07'}-01` }), to = h('input', { type: 'date', value: h1 ? `${y}-06-30` : `${y}-12-31` }), res = h('div', {});
    const run = async () => {
      mount(res, loading());
      try {
        const s = await api('GET', '/authority/accident-stats' + qs({ date_from: from.value, date_to: to.value }));
        mount(res, h('div', { class: 'tiles' }, tile(t('Cases logged'), s.logged, ''), tile(t('Accidents (medical / lost-time)'), s.accidents, '', { cls: s.accidents ? 'warn' : 'ok' }), tile(t('Victims'), s.victims, t('{n} female', { n: s.female })), tile(t('Days lost'), fmtN(s.lost_days, 1), '', { cls: 'gold' })),
          h('div', { class: 'grid g2' }, s.by_dept.length ? card(t('By department'), hbar(s.by_dept.map(x => ({ label: deptName(x.dept), parts: [{ v: x.count, cls: 'c1' }] })))) : null, s.by_hazard.length ? card(t('By cause'), hbar(s.by_hazard.map(x => ({ label: t(x.hazard), parts: [{ v: x.count, cls: 'c2' }] })))) : null),
          s.cases.length ? table([{ label: t('Code'), render: c => c.code }, { label: t('Date'), render: c => fmtDate(c.date) }, { label: t('Dept'), render: c => deptName(c.dept) }, { label: t('Type'), render: c => kindPill(c.kind) }, { label: t('Cause'), render: c => c.hazard ? t(c.hazard) : '—' }, { label: t('Days lost'), cls: 'num', render: c => c.lost_days || '—' }], s.cases) : null,
          h('div', { class: 'brief', text: t('Figures are pre-filled from the incident log for the selected period. HSE must verify them before signing the official report.') }));
      } catch (e) { mount(res, empty(e.message)); }
    };
    return card(t('Accident statistics for the 6-month report'), h('div', {}, h('div', { class: 'toolbar' }, h('span', { class: 'muted', text: t('From') }), from, h('span', { class: 'muted', text: t('To') }), to, h('button', { class: 'btn primary', onclick: run }, t('Calculate')), h('a', { class: 'btn', href: '#', onclick: (e) => { e.preventDefault(); location.assign(`${API}/authority/accident-stats.xlsx${qs({ date_from: from.value, date_to: to.value })}`); } }, icon('download', 16), 'Excel')), res), null, 'ar-stats-card');
  };

  mount(view, loading());
  d = await api('GET', '/authority'); mgr = d.can_manage;
  mount(view, pageHead(t('Reports to authorities'), t('Environment, fire prevention, occupational health and accident reports — track, prepare, print for stamp, submit'), mgr ? h('button', { class: 'btn primary', onclick: () => authModal(null, reload) }, icon('plus', 16), t('New report')) : null), out);
  draw();
};

const authBody = (a, over = {}) => Object.assign({ title: a.title, category: a.category, authority: a.authority, period_label: a.period_label, period_start: a.period_start, period_end: a.period_end, due_date: a.due_date, status: a.status, submitted_on: a.submitted_on, notes: a.notes }, over);

function authModal(a, done) {
  const up = fileInput('file', { multiple: true, accept: 'image/*,.pdf,.doc,.docx,.xls,.xlsx' });
  const I = (n, v, ex = {}) => h('input', Object.assign({ name: n, value: v || '' }, ex));
  const form = h('form', {}, field(t('Report title'), I('title', a && a.title, { required: true, maxlength: 300 })),
    h('div', { class: 'row' }, field(t('Category'), select('category', Object.keys(AUTH_CAT).map(k => [k, t(AUTH_CAT[k])]), a ? a.category : 'accident')), field(t('Authority'), I('authority', a && a.authority)), field(t('Period'), I('period_label', a && a.period_label, { placeholder: 'H1 2026' }))),
    h('div', { class: 'row' }, field(t('Period start'), I('period_start', a && a.period_start, { type: 'date' })), field(t('Period end'), I('period_end', a && a.period_end, { type: 'date' })), field(t('Due date'), I('due_date', a && a.due_date, { type: 'date' }))),
    h('div', { class: 'row' }, field(t('Status'), select('status', AUTH_ST.map(s => [s, t(AUTH_ST_L[s])]), a ? a.status : 'planned')), field(t('Submitted on'), I('submitted_on', a && a.submitted_on, { type: 'date' }))),
    field(t('Notes'), h('textarea', { name: 'notes', rows: 3, value: a ? a.notes : '' })), field(t('Attach files (draft, stamped scan, receipt)'), up));
  const m = modal(a ? t('Edit report') : t('New report'), form, { wide: true, actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: () => form.requestSubmit() }, t('Save'))] });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = { title: val(form, 'title'), category: val(form, 'category'), authority: val(form, 'authority'), period_label: val(form, 'period_label'), period_start: val(form, 'period_start') || null, period_end: val(form, 'period_end') || null, due_date: val(form, 'due_date') || null, status: val(form, 'status'), submitted_on: val(form, 'submitted_on') || null, notes: val(form, 'notes') };
    try { const o = await api(a ? 'PUT' : 'POST', a ? '/authority/' + a.id : '/authority', b); try { await uploadFiles('authrep', o.id, up.querySelector('input')); } catch (er) { fail(er); } m.close(); toast(t('Saved')); done(); } catch (er) { fail(er); }
  });
}
