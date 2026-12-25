'use strict';
/* Hiện trường: báo cáo nguy cơ / suýt xảy ra / việc tốt (điện thoại, có ảnh) và nhật ký hoạt động HSE & Bảo trì có ảnh. */
const OBS_KIND = { unsafe_condition: ['Unsafe condition', 'warn'], unsafe_act: ['Unsafe act', 'bad'], near_miss: ['Near miss', 'info'], good_practice: ['Good practice', 'ok'] };
const OBS_ST = { open: ['Open', 'warn'], in_progress: ['In progress', 'info'], closed: ['Closed', 'ok'] };
const obsKindPill = (k) => pill(t((OBS_KIND[k] || [k])[0]), (OBS_KIND[k] || [0, ''])[1]);
const obsStPill = (s) => pill(t((OBS_ST[s] || [s])[0]), (OBS_ST[s] || [0, ''])[1]);
const sev3Pill = (s) => pill(t({ low: 'Low', medium: 'Medium', high: 'High' }[s] || s), { low: 'ok', medium: 'warn', high: 'bad' }[s] || '');

HSE.pages.observations = async function (view, r) {
  const sub = r.parts[1];
  if (sub === 'new') return obsNew(view);
  if (sub && /^\d+$/.test(sub)) return obsDetail(view, +sub);
  const f = { status: r.query.status || 'open', kind: '', q: '', mine: '' };
  const out = h('div', {});
  const load = async () => {
    mount(out, loading());
    const d = await api('GET', '/observations' + qs({ status: f.status === 'all' ? '' : f.status, kind: f.kind, q: f.q, mine: f.mine ? 1 : 0 }));
    mount(out, d.items.length ? table([{ label: t('Code'), render: o => h('b', { text: o.code }) }, { label: t('Date'), cls: 'nowrap', render: o => fmtDate(o.date) }, { label: t('Type'), render: o => obsKindPill(o.kind) }, { label: t('Severity'), render: o => sev3Pill(o.severity) },
      { label: t('Where'), render: o => whereEl(o) }, { label: t('Description'), render: o => h('span', { class: 'small', text: o.description, tx: 120 }) },
      { label: t('Reporter'), render: o => o.reporter || '—' }, { label: t('Status'), render: o => h('span', {}, obsStPill(o.status), o.overdue ? pill(t('Overdue'), 'bad') : null) }], d.items, { onrow: o => go('#/observations/' + o.id), cls: 'stack' }) : empty(t('No site reports match')));
  };
  const apply = () => load().catch(fail);
  mount(view, pageHead(t('Site reports'), t('Unsafe conditions, unsafe acts, near misses and good practices reported from the floor'), can('obs.create') ? h('a', { class: 'btn primary', href: '#/observations/new' }, icon('plus', 16), t('Report hazard')) : null),
    h('div', { class: 'toolbar' }, segCtl([['open', t('Open')], ['in_progress', t('In progress')], ['closed', t('Closed')], ['all', t('All')]], f.status, (k) => { f.status = k; go('#/observations?status=' + k); }),
      h('input', { class: 'grow', type: 'search', placeholder: t('Search…'), 'aria-label': t('Search'), oninput: debounce((e) => { f.q = e.target.value; apply(); }, 250) }),
      select('kind', Object.keys(OBS_KIND).map(k => [k, t(OBS_KIND[k][0])]), '', { empty: t('All types'), onchange: (e) => { f.kind = e.target.value; apply(); } }),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: (e) => { f.mine = e.target.checked; apply(); } }), t('My reports'))), out);
  await load();
};

async function obsNew(view) {
  if (!can('obs.create')) return mount(view, empty(t('Your role has no access to this page')));
  const st = { kind: 'unsafe_condition', severity: 'medium' };
  const big = (name, items, labels) => { const box = h('div', { class: 'seg-ctl', style: { flexWrap: 'wrap' } }); const draw = () => { clear(box); items.forEach(k => box.append(h('button', { type: 'button', class: st[name] === k ? 'on' : '', 'aria-pressed': String(st[name] === k), onclick: () => { st[name] = k; draw(); } }, t(labels[k])))); }; draw(); return box; };
  const photo = fileInput('file', { multiple: true, accept: 'image/*', capture: true });
  const form = h('form', {}, field(t('What are you reporting?'), big('kind', Object.keys(OBS_KIND), Object.fromEntries(Object.entries(OBS_KIND).map(([k, v]) => [k, v[0]])))),
    h('div', { class: 'row' }, field(t('Date'), h('input', { type: 'date', name: 'date', value: today(), max: today() })), field(t('Department'), select('dept', deptOpts(), HSE.me.department || '', { empty: '—' })), field(t('Location'), h('input', { name: 'location', maxlength: 200, placeholder: t('e.g. Lamination hall, door 3') }))),
    field(t('Severity'), big('severity', ['low', 'medium', 'high'], { low: 'Low', medium: 'Medium', high: 'High' })),
    field(t('Description'), h('textarea', { name: 'description', rows: 4, required: true, maxlength: 4000, placeholder: t('What did you see? What could happen?') })),
    field(t('Suggestion (optional)'), h('textarea', { name: 'suggestion', rows: 2, maxlength: 2000 })), field(t('Photos'), photo),
    h('button', { class: 'btn primary lg', type: 'submit' }, t('Submit report')));
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const btn = form.querySelector('button[type=submit]'); btn.disabled = true;
    try {
      const o = await api('POST', '/observations', { date: val(form, 'date'), kind: st.kind, dept: val(form, 'dept'), location: val(form, 'location'), description: val(form, 'description'), severity: st.severity, suggestion: val(form, 'suggestion') });
      try { await uploadFiles('obs', o.id, photo.querySelector('input')); } catch (er) { fail(er); }
      toast(t('Thank you — report {c} submitted', { c: o.code })); go('#/observations/' + o.id);
    } catch (er) { fail(er); btn.disabled = false; }
  });
  mount(view, pageHead(t('Report hazard'), t('Takes one minute. Photos help.'), h('a', { class: 'btn', href: '#/observations' }, '←', t('Back'))), card(null, form));
}

async function obsDetail(view, id) {
  mount(view, loading());
  const o = await api('GET', '/observations/' + id), mgr = can('obs.manage'), reload = () => obsDetail(view, id).catch(fail);
  const parts = [pageHead(o.code, `${fmtDate(o.date)} · ${o.reporter || ''}`, h('a', { class: 'btn', href: '#/observations' }, '←', t('Back'))),
    card(null, h('div', {}, h('div', { class: 'row', style: { alignItems: 'center', marginBottom: '10px' } }, obsKindPill(o.kind), sev3Pill(o.severity), obsStPill(o.status), o.overdue ? pill(t('Overdue'), 'bad') : null),
      h('dl', { class: 'kv' }, h('dt', { text: t('Where') }), h('dd', {}, whereEl(o)), h('dt', { text: t('Description') }), h('dd', { text: o.description, tx: 1 }), o.suggestion ? [h('dt', { text: t('Suggestion') }), h('dd', { text: o.suggestion, tx: 1 })] : null,
        o.assigned_to ? [h('dt', { text: t('Assigned to') }), h('dd', { text: o.assigned_to })] : null, o.due_date ? [h('dt', { text: t('Due') }), h('dd', { text: fmtDate(o.due_date) + ' · ' + dueText(o.due_date) })] : null, o.close_note ? [h('dt', { text: t('How it was resolved') }), h('dd', { text: o.close_note, tx: 1 })] : null),
      o.attachments.length ? photoStrip(o.attachments) : null))];
  if (mgr) {
    const form = h('form', {}, h('div', { class: 'row' }, field(t('Status'), select('status', Object.keys(OBS_ST).map(k => [k, t(OBS_ST[k][0])]), o.status)), field(t('Severity'), select('severity', [['low', t('Low')], ['medium', t('Medium')], ['high', t('High')]], o.severity)), field(t('Assigned to'), h('input', { name: 'assigned_to', value: o.assigned_to || '' })), field(t('Due date'), h('input', { type: 'date', name: 'due_date', value: o.due_date || '' }))),
      field(t('How it was resolved (required to close)'), h('textarea', { name: 'close_note', rows: 3, value: o.close_note || '' })), h('button', { class: 'btn primary', type: 'submit' }, t('Save')));
    form.addEventListener('submit', async (e) => { e.preventDefault(); try { await api('PUT', '/observations/' + id, { status: val(form, 'status'), severity: val(form, 'severity'), assigned_to: val(form, 'assigned_to'), due_date: val(form, 'due_date') || null, close_note: val(form, 'close_note') }); toast(t('Saved')); reload(); } catch (er) { fail(er); } });
    parts.push(card(t('Handling'), form));
    const up = fileInput('file'); parts.push(card(t('Add photos'), h('div', {}, up, h('button', { class: 'btn sm', style: { marginTop: '6px' }, onclick: async () => { try { if (await uploadFiles('obs', id, up.querySelector('input'))) { toast(t('Uploaded')); reload(); } } catch (er) { fail(er); } } }, t('Upload')))));
  }
  mount(view, ...parts);
}

/* ───────── Hoạt động có ảnh ───────── */
const ACT_CAT = { training: 'Training', inspection: 'Inspection', drill: 'Drill', medical: 'Medical', audit: 'Audit', meeting: 'Meeting', repair: 'Repair', pm: 'Preventive maintenance', environment: 'Environment', other: 'Other' };
const teamPill = (tm) => pill(t(tm === 'hse' ? 'HSE' : 'Maintenance'), tm === 'hse' ? 'info' : 'gold');

HSE.pages.activities = async function (view, r) {
  const f = { team: '', category: '', year: String(new Date().getFullYear()), month: '', q: '' };
  const out = h('div', {});
  const load = async () => {
    mount(out, loading());
    const d = await api('GET', '/activities' + qs({ team: f.team, category: f.category, year: f.year, month: f.month, q: f.q, limit: 120 }));
    mount(out, h('div', { class: 'muted small', text: t('{n} activities', { n: d.total }) }), d.items.length ? h('div', { class: 'gallery' }, d.items.map(a => h('div', { class: 'gcard', tabindex: 0, role: 'button', onclick: () => actDetail(a.id, load), onkeydown: (e) => { if (e.key === 'Enter') actDetail(a.id, load); } },
      h('div', { class: 'ph' }, a.photos.length ? h('img', { src: thumbUrl(a.photos[0]), alt: '', loading: 'lazy' }) : icon(a.team === 'hse' ? 'shield' : 'wrench', 34), a.photos.length > 1 ? h('span', { class: 'n', text: '📷 ' + a.photos.length }) : null),
      h('div', { class: 'gb' }, h('div', {}, teamPill(a.team), ' ', pill(t(ACT_CAT[a.category] || a.category)), h('span', { class: 'muted small', text: ' ' + fmtDate(a.date) })), h('b', { text: a.title, tx: 1 }), h('p', { text: a.description || a.location || '', tx: 1 }))))) : empty(t('No activities in this period'), can('act.manage') ? t('Use “Add activity” to record one with photos.') : ''));
  };
  const apply = () => load().catch(fail);
  const years = []; for (let y = new Date().getFullYear(); y >= 2024; y--) years.push([String(y), String(y)]);
  const teamBox = h('span', {}); const drawTeam = () => mount(teamBox, segCtl([['', t('All')], ['hse', 'HSE'], ['maint', t('Maintenance')]], f.team, (k) => { f.team = k; drawTeam(); apply(); })); drawTeam();
  mount(view, pageHead(t('HSE & maintenance activities'), t('What the team did — with pictures'),
    h('button', { class: 'btn', onclick: reportModal }, icon('pdf', 16), t('Activity report')), can('act.manage') ? h('button', { class: 'btn primary', onclick: () => actEdit(null, load) }, icon('plus', 16), t('Add activity')) : null),
    h('div', { class: 'toolbar' }, teamBox,
      h('input', { class: 'grow', type: 'search', placeholder: t('Search…'), 'aria-label': t('Search'), oninput: debounce((e) => { f.q = e.target.value; apply(); }, 250) }),
      select('category', Object.keys(ACT_CAT).map(k => [k, t(ACT_CAT[k])]), '', { empty: t('All categories'), onchange: (e) => { f.category = e.target.value; apply(); } }),
      select('year', years, f.year, { empty: t('All years'), onchange: (e) => { f.year = e.target.value; apply(); } }), select('month', mLbl().map((l, i) => [String(i + 1), l]), '', { empty: t('All months'), onchange: (e) => { f.month = e.target.value; apply(); } })), out);
  await load();
  if (r.query.new && can('act.manage')) actEdit(null, load);
};

async function actDetail(id, done) {
  const a = await api('GET', '/activities/' + id).catch(e => { fail(e); return null; }); if (!a) return;
  const mgr = can('act.manage') && (a.team === 'maint' || can('plan.manage'));
  const body = h('div', {}, h('div', { class: 'row', style: { alignItems: 'center', marginBottom: '8px' } }, teamPill(a.team), pill(t(ACT_CAT[a.category] || a.category)), h('span', { class: 'muted', text: fmtDate(a.date) })),
    h('dl', { class: 'kv' }, a.location ? [h('dt', { text: t('Location') }), h('dd', { text: a.location, tx: 1 })] : null, a.dept ? [h('dt', { text: t('Department') }), h('dd', { text: deptName(a.dept) })] : null, a.people ? [h('dt', { text: t('People involved') }), h('dd', { text: String(a.people) })] : null, a.description ? [h('dt', { text: t('Description') }), h('dd', { text: a.description, tx: 1 })] : null),
    a.attachments.length ? photoStrip(a.attachments, mgr ? async (x) => { if (await confirmBox(t('Delete this file?'), t('Delete'), true)) { await api('DELETE', '/attachments/' + x.id).catch(fail); m.close(); actDetail(id, done); } } : null) : null);
  const m = modal(a.title, body, { wide: true, actions: mgr ? [h('button', { class: 'btn danger', onclick: async () => { if (await confirmBox(t('Delete this activity and its photos?'), t('Delete'), true)) { await api('DELETE', '/activities/' + id).catch(fail); m.close(); done(); } } }, t('Delete')), h('button', { class: 'btn', onclick: () => { m.close(); actEdit(a, done); } }, icon('edit', 16), t('Edit')), h('button', { class: 'btn primary', onclick: () => m.close() }, t('Close'))] : [h('button', { class: 'btn primary', onclick: () => m.close() }, t('Close'))] });
}

function actEdit(a, done) {
  const photo = fileInput('file', { multiple: true, accept: 'image/*' });
  const teams = can('plan.manage') ? [['hse', 'HSE'], ['maint', t('Maintenance')]] : [['maint', t('Maintenance')]];
  const form = h('form', {}, h('div', { class: 'row' }, field(t('Date'), h('input', { type: 'date', name: 'date', required: true, value: a ? a.date : today(), max: today() })), field(t('Team'), select('team', teams, a ? a.team : teams[0][0])), field(t('Category'), select('category', Object.keys(ACT_CAT).map(k => [k, t(ACT_CAT[k])]), a ? a.category : 'inspection'))),
    field(t('Title'), h('input', { name: 'title', required: true, maxlength: 300, value: a ? a.title : '' })), field(t('Description'), h('textarea', { name: 'description', rows: 4, value: a ? a.description : '' })),
    h('div', { class: 'row' }, field(t('Location'), h('input', { name: 'location', value: a ? a.location : '' })), field(t('Department'), select('dept', deptOpts(), a ? a.dept : '', { empty: '—' })), field(t('People involved'), h('input', { type: 'number', name: 'people', min: 0, value: a ? a.people : 0 }))), field(t('Photos'), photo));
  const m = modal(a ? t('Edit activity') : t('Add activity'), form, { wide: true, actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: () => form.requestSubmit() }, t('Save'))] });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const o = await api(a ? 'PUT' : 'POST', a ? '/activities/' + a.id : '/activities', { date: val(form, 'date'), team: val(form, 'team'), category: val(form, 'category'), title: val(form, 'title'), description: val(form, 'description'), location: val(form, 'location'), dept: val(form, 'dept'), people: +val(form, 'people') || 0 });
      try { await uploadFiles('activity', o.id, photo.querySelector('input')); } catch (er) { fail(er); }
      m.close(); toast(t('Saved')); done();
    } catch (er) { fail(er); }
  });
}

function reportModal() {
  const d = new Date(), first = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`;
  const form = h('form', {}, h('div', { class: 'row' }, field(t('From'), h('input', { type: 'date', name: 'from', value: first })), field(t('To'), h('input', { type: 'date', name: 'to', value: today() })), field(t('Team'), select('team', [['hse', 'HSE'], ['maint', t('Maintenance')]], '', { empty: t('Both teams') }))));
  const m = modal(t('Activity report (PDF)'), form, { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: () => form.requestSubmit() }, t('Generate'))] });
  form.addEventListener('submit', (e) => { e.preventDefault(); m.close(); openPdf(`${API}/activities/report.pdf${qs({ date_from: val(form, 'from'), date_to: val(form, 'to'), team: val(form, 'team'), lang: HSE.lang, inline: 1 })}`, t('Activity report')); });
}
/* “Ở đâu”: bộ phận (đã có tên theo ngôn ngữ) · vị trí (nhập tay → tự dịch) */
function whereEl(o) {
  const d = deptName(o.dept), dd = d && d !== '—' ? d : '', loc = o.location && o.location !== '—' ? o.location : '';
  if (!dd && !loc) return '—';
  return h('span', {}, dd, dd && loc ? ' · ' : '', loc ? h('span', { text: loc, tx: 1 }) : null);
}
