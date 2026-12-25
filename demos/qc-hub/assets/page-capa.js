'use strict';
/* ───────────────────────── CAPA / 8D: hành động khắc phục cho lỗi lặp lại ───────────────────────── */
const CAPA_ST = { open: 'Open', in_progress: 'In progress', verifying: 'Verifying', closed: 'Closed' };
const CAPA_CLS = { open: 'fm-open', in_progress: 'fm-in_progress', verifying: 'fm-in_progress', closed: 'fm-done' };
const D8 = [['team', 'D1 · Team', 'Who is on the team (name, role)'], ['problem', 'D2 · Problem description', 'What, where, how often, how many boats'], ['containment', 'D3 · Containment', 'Immediate action to protect boats in production'],
  ['root_cause', 'D4 · Root cause', 'Why did it happen? Why was it not detected? (5 Whys)'], ['corrective', 'D5 · Corrective action', 'Permanent action chosen to remove the root cause'], ['implementation', 'D6 · Implementation & verification', 'What was changed, when, and the proof it works'],
  ['prevention', 'D7 · Prevent recurrence', 'Update procedure / FMEA / training / checklist so it cannot return'], ['closure_note', 'D8 · Closure', 'Lessons learned, recognition of the team']];
const capaPill = c => pill(t(CAPA_ST[c.status]), CAPA_CLS[c.status]);

/* Từ một dòng "lỗi lặp lại": mở CAPA đã có, hoặc tạo mới gom đủ các phiếu liên quan */
async function openCapaForRepeat(r) {
  try {
    const cur = await api('GET', '/capa/for-repeat' + qs({ model: r.model, category: r.category, location: r.location }));
    if (cur.capa && cur.capa.status !== 'closed') { location.hash = '#/capa/' + cur.capa.id; return; }
    if (!can('rep.manage')) return toast(t('No open CAPA for this defect yet'), 'err');
    const c = await api('POST', '/capa/from-repeat', { model: r.model, category: r.category, location: r.location });
    toast(c.existing ? t('Opened existing CAPA') : t('CAPA created') + ' ' + c.capa_no); location.hash = '#/capa/' + c.id;
  } catch (e) { fail(e); }
}

QC.pages.capa = async function (root, route) {
  if (route.parts[1]) return capaDetail(root, +route.parts[1]);
  const S = QC.state.capa = Object.assign({ status: 'open' }, QC.state.capa || {}, route.query.status ? { status: route.query.status } : {});
  const out = h('div', {}), cand = h('div', {});
  async function loadCand() {
    try {
      const d = await api('GET', '/capa/candidates');
      const rows = d.items.filter(x => !x.capa || x.capa.status === 'closed'), shown = S.allCand ? rows : rows.slice(0, 12);
      if (!rows.length) return mount(cand, null);
      mount(cand, h('div', { class: 'card flush' }, h('h3', { class: 'pad', text: t('Defects repeating across boats — suggested CAPA') + ` (${d.without_capa})` }),
        h('p', { class: 'muted small pad', text: t('Built from the reports of every boat: same model + category + position on 2 or more boats.') }),
        table([{ label: t('Defect'), cls: 'wide', render: x => h('div', {}, h('b', { text: `${x.category} @ ${x.location || '—'}` }), h('div', { class: 'muted small', text: `${x.model} · ${x.sample}` })) },
          { label: t('Boats'), render: x => h('div', {}, h('b', { text: x.boats }), h('div', { class: 'muted small', text: x.boat_list.join(', ') + (x.boats > x.boat_list.length ? '…' : '') })) }, { label: t('Reports'), render: x => x.count }, { label: 'Major', render: x => x.major || '—' }, { label: t('Open'), render: x => x.open || '—' }, { label: t('Last'), render: x => fmtDate(x.last_date) },
          { label: '', render: x => can('rep.manage') ? h('button', { class: 'btn sm primary', onclick: () => openCapaForRepeat(x) }, t('Open CAPA')) : '' }], shown),
        rows.length > shown.length ? h('div', { class: 'pad' }, h('button', { class: 'btn sm', onclick: () => { S.allCand = true; loadCand(); } }, t('Show all') + ` (${rows.length})`)) : null));
    } catch (e) { /* đề xuất là phần phụ: lỗi thì bỏ qua */ }
  }
  async function load() {
    mount(out, loading());
    try {
      const d = await api('GET', '/capa' + qs({ status: S.status === 'all' ? '' : S.status, q: S.q }));
      mount(out, d.items.length ? table([{ label: 'CAPA', render: c => h('a', { href: '#/capa/' + c.id, class: 'b nowrap', text: c.capa_no }) }, { label: t('Title'), cls: 'wide', render: c => h('div', {}, h('div', { text: c.title }), h('div', { class: 'muted small', text: [c.model, c.category, c.location].filter(Boolean).join(' · ') })) },
        { label: t('Status'), render: c => h('div', {}, capaPill(c), c.overdue ? pill(t('Overdue'), 'overdue') : null, c.effect_check_due ? pill(t('Check effectiveness'), 'warn') : null, c.effective === false ? pill(t('Not effective'), 'bad') : c.effective ? pill(t('Effective'), 'ok') : null) },
        { label: t('Owner'), render: c => c.owner || '—' }, { label: t('Due'), render: c => fmtDate(c.due_date) }, { label: t('Reports'), render: c => c.reports }, { label: 'FMEA', render: c => c.fmea ? c.fmea.fmea_no : '—' },
        { label: t('Since closing'), render: c => c.status === 'closed' ? (c.recurrence ? pill('+' + c.recurrence, 'bad') : '0') : '—' }], d.items, { onrow: c => { location.hash = '#/capa/' + c.id; } })
        : empty(t('No CAPA yet.'), t('Open one from the “Repeat defects” table on the dashboard, or create it manually.')));
    } catch (e) { mount(out, empty(e.message)); }
  }
  mount(root, h('div', { class: 'page-h' }, h('div', {}, h('h1', { text: t('CAPA / 8D') }), h('div', { class: 'muted', text: t('Corrective & preventive action for defects that keep coming back — linked to the reports and the FMEA register.') })),
    can('rep.manage') ? h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: autoAll }, '⚙ ' + t('Create CAPA for all repeat defects')), h('button', { class: 'btn primary', onclick: newCapa }, '+ ' + t('New CAPA'))) : null),
    h('div', { class: 'filters wrap' }, select('status', [['open', t('Not closed')], ...Object.entries(CAPA_ST).map(([k, v]) => [k, t(v)]), ['all', t('All')]], S.status, { onchange: e => { S.status = e.target.value; load(); } }),
      h('input', { type: 'search', placeholder: t('Search'), value: S.q || '', oninput: debounce(e => { S.q = e.target.value; load(); }) })), cand, out);
  load(); loadCand();
  async function autoAll(e) {
    e.target.disabled = true;
    try { const r = await api('POST', '/capa/auto'); toast(t('{n} CAPA created (defects on {b}+ boats)', { n: r.created, b: r.min_boats })); load(); loadCand(); } catch (er) { fail(er); } finally { e.target.disabled = false; }
  }
  function newCapa() {
    const f = h('form', { class: 'form grid2' }, field(t('Title'), h('input', { name: 'title', required: true, maxlength: 300 }), null, 'span2'), field(t('Model'), select('model_code', modelOpts(), '', { empty: '—' })), field(t('Category'), h('input', { name: 'category', maxlength: 120 })),
      field(t('Position'), h('input', { name: 'location', maxlength: 200 })), field(t('Owner'), h('input', { name: 'owner', maxlength: 160 })), field(t('Problem description'), h('textarea', { name: 'problem', rows: 3 }), null, 'span2'));
    const m = modal(t('New CAPA'), f, { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: async () => {
      if (!f.reportValidity()) return; try { const c = await api('POST', '/capa', Object.fromEntries(new FormData(f))); m.close(); location.hash = '#/capa/' + c.id; } catch (e) { fail(e); } } }, t('Create'))] });
  }
};

async function capaDetail(root, id) {
  mount(root, loading());
  let c;
  try { c = await api('GET', '/capa/' + id); } catch (e) { return mount(root, empty(e.message)); }
  const edit = can('rep.manage'), fm = await api('GET', '/fmea').catch(() => []);
  const f = h('form', { class: 'form grid2', onsubmit: e => e.preventDefault() },
    field(t('Title'), h('input', { name: 'title', value: c.title, maxlength: 300, disabled: !edit }), null, 'span2'), field(t('Status'), select('status', Object.entries(CAPA_ST).map(([k, v]) => [k, t(v)]), c.status, { disabled: !edit })),
    field(t('Owner'), h('input', { name: 'owner', value: c.owner || '', maxlength: 160, disabled: !edit })), field(t('Owner department'), select('owner_dept', deptOpts(), c.owner_dept, { empty: '—', disabled: !edit })), field(t('Due date'), h('input', { name: 'due_date', type: 'date', value: c.due_date || '', disabled: !edit })),
    field(t('Linked FMEA item'), select('fmea_id', fm.map(x => [String(x.id), `${x.fmea_no} · ${x.item.slice(0, 50)}`]), c.fmea ? String(c.fmea.id) : '', { empty: '—', disabled: !edit })),
    ...D8.map(([k, l, hint]) => field(t(l), h('textarea', { name: k, rows: 3, disabled: !edit }, c[k] || ''), t(hint), 'span2')));
  const save = async () => {
    const o = Object.fromEntries(new FormData(f)); o.due_date = o.due_date || null; o.fmea_id = o.fmea_id ? +o.fmea_id : null; o.owner_dept = o.owner_dept || null;
    try { await api('PUT', '/capa/' + id, o); toast(t('Saved')); capaDetail(root, id); } catch (e) { fail(e); }
  };
  const eff = () => {
    const note = h('textarea', { rows: 3, placeholder: t('What did you check? (new reports on the same defect, audit, trial…)') });
    const m = modal(t('Effectiveness check'), h('div', {}, h('p', { class: 'muted', text: t('{n} new report(s) of the same model / category / position since this CAPA was closed.', { n: c.recurrence }) }), note), { actions: [
      h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn danger', onclick: () => send(false) }, t('Not effective — reopen')), h('button', { class: 'btn primary', onclick: () => send(true) }, t('Effective'))] });
    async function send(ok) { try { await api('POST', `/capa/${id}/effectiveness`, { effective: ok, note: note.value }); m.close(); capaDetail(root, id); } catch (e) { fail(e); } }
  };
  mount(root, h('div', { class: 'page-h' }, h('div', {}, h('a', { href: '#/capa', class: 'muted small', text: '← ' + t('All CAPA') }), h('h1', { text: `${c.capa_no} — ${c.title}` }), h('div', {}, capaPill(c), c.overdue ? pill(t('Overdue'), 'overdue') : null)),
    edit ? h('button', { class: 'btn primary', onclick: save }, t('Save')) : null),
    c.status === 'closed' ? h('div', { class: 'callout' + (c.recurrence ? ' warn' : '') }, h('b', { text: c.effective ? t('Effective') : c.effective === false ? t('Not effective') : t('Effectiveness not checked yet') }),
      ` · ${t('Closed')} ${fmtDate(c.closed_date)}${c.effect_due ? ` · ${t('check on')} ${fmtDate(c.effect_due)}` : ''} · ${t('New reports since closing')}: ${c.recurrence}`, c.effect_note ? h('div', { class: 'small', text: c.effect_note }) : null,
      edit && c.effective == null ? h('div', {}, h('button', { class: 'btn sm', onclick: eff }, t('Record effectiveness check'))) : null) : (c.effect_note ? h('div', { class: 'callout warn', text: c.effect_note }) : null),
    h('div', { class: 'card' }, f),
    c.fmea ? h('div', { class: 'card' }, h('h3', { text: t('FMEA') }), h('div', {}, `${c.fmea.fmea_no} — ${c.fmea.item} · O=${c.fmea.occ ?? '—'} · RPN ${c.fmea.rpn ?? '—'}`), h('a', { class: 'btn sm', href: '#/fmea', text: t('Open FMEA register') })) : null,
    h('div', { class: 'card flush' }, h('h3', { class: 'pad', text: t('Linked reports') + ` (${c.linked_total}${c.linked_total > c.linked.length ? ', ' + t('latest {n} shown', { n: c.linked.length }) : ''})` }), c.linked.length ? table([{ label: t('Report'), render: r => h('a', { href: `#/reports/${r.id}?from=capa-${id}&n=${encodeURIComponent(c.capa_no)}`, class: 'b nowrap', text: r.code }) }, { label: t('Date'), render: r => fmtDate(r.date) }, { label: t('Boat'), render: r => r.boat },
      { label: t('Severity'), render: r => r.severity }, { label: t('Status'), render: r => r.status }, { label: t('Issue'), cls: 'wide', render: r => h('div', { class: 'clamp', text: r.issue }) },
      edit ? { label: '', render: r => h('button', { class: 'btn sm', onclick: async () => { try { await api('DELETE', `/capa/${id}/reports/${r.id}`); capaDetail(root, id); } catch (e) { fail(e); } } }, t('Unlink')) } : { label: '', render: () => '' }], c.linked, { onrow: r => { location.hash = `#/reports/${r.id}?from=capa-${id}&n=${encodeURIComponent(c.capa_no)}`; } }) : empty(t('No reports linked'))));
}
