'use strict';
/* Tuân thủ: chính sách & hướng dẫn (xem PDF, xác nhận đã đọc), vấn đề tồn đọng (Pháp lý / Hiện trường), báo cáo gửi cơ quan chức năng. */
const POL_CAT = { policy: 'Policies', guideline: 'Guidelines', instruction: 'Work instructions', notice: 'Notices', form: 'Forms', report: 'Reports' };
const extIcon = (e) => (e || '').toUpperCase().slice(0, 4);

HSE.pages.policies = async function (view, r) {
  const st = { cat: r.query.cat || '', q: '' };
  const out = h('div', {});
  const draw = async () => {
    mount(out, loading());
    const d = await api('GET', '/policies' + qs({ category: st.cat, q: st.q, all: can('pol.manage') ? 1 : 0 })), mgr = d.can_manage, reload = () => draw().catch(fail);
    const need = d.items.filter(p => p.requires_ack && !p.acked && p.active);
    const row = (p) => h('div', { class: 'doc-row' }, h('span', { class: 'doc-ico', text: extIcon(p.ext) }),
      h('div', { class: 't' }, h('b', { text: p.title, tx: 1 }), h('small', { text: [p.code, p.revision && (/^rev/i.test(p.revision) ? p.revision : t('Rev {r}', { r: p.revision })), p.effective_date && t('Effective {d}', { d: fmtDate(p.effective_date) }), fmtSize(p.size)].filter(Boolean).join(' · ') }), p.description ? h('div', { class: 'small muted', text: p.description, tx: 1 }) : null,
        h('div', { style: { marginTop: '4px' } }, pill(t(POL_CAT[p.category] || p.category)), ' ', p.requires_ack ? (p.acked ? pill(t('Read & acknowledged'), 'ok') : pill(t('Acknowledgement required'), 'warn')) : null, !p.active ? pill(t('Hidden'), '') : null, mgr && p.requires_ack ? h('span', { class: 'muted small', text: ' ' + t('{n} acknowledged', { n: p.ack_count || 0 }) }) : null)),
      h('div', { class: 'nowrap', style: { display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' } },
        p.ext === 'pdf' ? h('button', { class: 'btn sm', onclick: () => openPdf(`${API}/policies/${p.id}/file?inline=1`, p.title) }, icon('eye', 14), t('View')) : null, h('a', { class: 'btn sm', href: `${API}/policies/${p.id}/file`, download: p.file_name }, icon('download', 14), t('Download')),
        p.requires_ack && !p.acked ? h('button', { class: 'btn sm gold', onclick: async () => { try { await api('POST', `/policies/${p.id}/ack`); toast(t('Thank you — acknowledged')); reload(); } catch (e) { fail(e); } } }, icon('check', 14), t('I have read this')) : null,
        mgr ? kebab([{ label: t('Edit / new revision'), onclick: () => polModal(p, reload) }, p.requires_ack ? { label: t('Who has read it'), onclick: () => acksModal(p) } : null]) : null));
    mount(out, need.length ? h('div', { class: 'brief', text: t('{n} document(s) need your acknowledgement.', { n: need.length }) }) : null, d.items.length ? card(null, d.items.map(row)) : empty(t('No documents here yet'), mgr ? t('Use “Upload document”.') : ''));
  };
  mount(view, pageHead(t('Policies & guidelines'), t('Controlled HSE documents — always the current revision'), can('pol.manage') ? h('button', { class: 'btn primary', onclick: () => polModal(null, () => draw().catch(fail)) }, icon('plus', 16), t('Upload document')) : null),
    tabs([['', t('All')], ...Object.keys(POL_CAT).map(k => [k, t(POL_CAT[k])])], st.cat, (k) => go('#/policies' + (k ? '?cat=' + k : ''))),
    h('div', { class: 'toolbar' }, h('input', { class: 'grow', type: 'search', placeholder: t('Search documents…'), 'aria-label': t('Search'), oninput: debounce((e) => { st.q = e.target.value; draw().catch(fail); }, 250) })), out);
  await draw();
};

function polModal(p, done) {
  const file = h('input', { type: 'file', name: 'file', class: 'file-input', accept: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx', required: !p });
  const form = h('form', {}, field(t('Title'), h('input', { name: 'title', required: true, maxlength: 300, value: p ? p.title : '' })),
    h('div', { class: 'row' }, field(t('Category'), select('category', Object.keys(POL_CAT).map(k => [k, t(POL_CAT[k])]), p ? p.category : 'policy')), field(t('Document code'), h('input', { name: 'code', value: p ? p.code : '' })), field(t('Revision'), h('input', { name: 'revision', value: p ? p.revision : '' })), field(t('Effective date'), h('input', { type: 'date', name: 'effective_date', value: p && p.effective_date || '' }))),
    field(t('Description'), h('input', { name: 'description', maxlength: 600, value: p ? p.description : '' })), field(p ? t('Replace file (optional — creates a new version)') : t('File (PDF / Word / Excel)'), file),
    h('div', { class: 'checks' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'requires_ack', checked: p ? p.requires_ack : false }), t('Staff must acknowledge they have read it')), p ? h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'active', checked: p.active }), t('Visible to staff')) : null,
      p ? h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'notify_staff' }), t('Notify everyone if a new file is uploaded')) : null));
  const m = modal(p ? t('Edit document') : t('Upload document'), form, { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: () => form.requestSubmit() }, t('Save'))] });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(); ['title', 'category', 'code', 'revision', 'effective_date', 'description'].forEach(k => fd.append(k, val(form, k)));
    fd.append('requires_ack', form.elements.requires_ack.checked ? 'true' : 'false');
    if (p) { fd.append('active', form.elements.active.checked ? 'true' : 'false'); fd.append('notify_staff', form.elements.notify_staff.checked ? 'true' : 'false'); }
    if (file.files[0]) fd.append('file', file.files[0]);
    try { await api(p ? 'PUT' : 'POST', p ? '/policies/' + p.id : '/policies', fd); m.close(); toast(t('Saved')); done(); } catch (er) { fail(er); }
  });
}
async function acksModal(p) {
  const d = await api('GET', `/policies/${p.id}/acks`).catch(e => { fail(e); return null; }); if (!d) return;
  const list = (rows, done) => h('ul', { class: 'todo' }, rows.map(x => h('li', {}, h('span', { text: x.name || x.email }), h('span', { class: 'when muted', text: done ? fmtDateTime(x.at) : '' }))));
  const m = modal(`${p.title} — v${d.version}`, h('div', {}, h('h4', { text: t('Acknowledged ({n})', { n: d.done.length }) }), d.done.length ? list(d.done, true) : h('p', { class: 'muted', text: '—' }), h('h4', { text: t('Not yet ({n})', { n: d.pending.length }) }), d.pending.length ? list(d.pending, false) : h('p', { class: 'muted', text: '—' })), { actions: [h('button', { class: 'btn primary', onclick: () => m.close() }, t('Close'))] });
}

/* ───────── Vấn đề tồn đọng ───────── */
const ISS_ST = { open: ['Open', 'warn'], in_progress: ['In progress', 'info'], waiting: ['Waiting', ''], resolved: ['Resolved', 'ok'], closed: ['Closed', 'ok'] };
const issStPill = (s) => pill(t((ISS_ST[s] || [s])[0]), (ISS_ST[s] || [0, ''])[1]);

HSE.pages.issues = async function (view, r) {
  if (r.parts[1] && /^\d+$/.test(r.parts[1])) return issDetail(view, +r.parts[1]);
  const st = { cat: r.query.cat || 'legal', active: true, q: '', sev: '' };
  const out = h('div', {}), tabsBox = h('div', {});
  let all = [], mgr = false;
  const draw = () => {
    const cnt = (c) => all.filter(i => (c === 'all' || i.category === c) && ['open', 'in_progress', 'waiting'].includes(i.status)).length;
    mount(tabsBox, tabs([['legal', t('Legal issues'), cnt('legal')], ['site', t('At site'), cnt('site')], ['all', t('All'), cnt('all')]], st.cat, (k) => { st.cat = k; draw(); }));
    const rows = all.filter(i => (st.cat === 'all' || i.category === st.cat) && (!st.active || ['open', 'in_progress', 'waiting'].includes(i.status)) && (!st.sev || i.severity === st.sev) && (!st.q || (i.code + i.title + i.area + i.owner + i.description).toLowerCase().includes(st.q.toLowerCase())));
    mount(out, rows.length ? table([{ label: t('Code'), render: i => h('b', { text: i.code }) }, { label: t('Issue'), render: i => h('div', {}, h('b', { text: i.title, tx: 1 }), i.legal_ref ? h('div', { class: 'small muted', text: i.legal_ref, tx: 1 }) : null) }, { label: t('Area'), render: i => i.area ? h('span', { text: i.area, tx: 1 }) : '—' }, { label: t('Severity'), render: i => sevPill(i.severity) },
      { label: t('Owner'), render: i => i.owner || '—' }, { label: t('Due'), cls: 'nowrap', render: i => i.due_date ? h('span', { style: i.overdue ? { color: 'var(--bad)', fontWeight: '700' } : {} }, fmtDate(i.due_date)) : '—' }, { label: t('Status'), render: i => h('span', {}, issStPill(i.status), i.overdue ? pill(t('Overdue'), 'bad') : null) }], rows, { onrow: i => go('#/issues/' + i.id), cls: 'stack' }) : empty(t('No issues in this view')));
  };
  const load = async () => { const d = await api('GET', '/issues'); all = d.items; mgr = d.can_manage; draw(); };
  mount(view, pageHead(t('Pending HSE & maintenance issues'), t('Legal requirements and site issues that still need a solution'), can('issue.manage') ? h('button', { class: 'btn primary', onclick: () => issModal(null, st.cat === 'site' ? 'site' : 'legal', () => load().catch(fail)) }, icon('plus', 16), t('New issue')) : null),
    tabsBox, h('div', { class: 'toolbar' }, h('input', { class: 'grow', type: 'search', placeholder: t('Search…'), 'aria-label': t('Search'), oninput: debounce((e) => { st.q = e.target.value; draw(); }, 250) }), select('sev', ['critical', 'high', 'medium', 'low'].map(s => [s, t(s[0].toUpperCase() + s.slice(1))]), '', { empty: t('All severities'), onchange: (e) => { st.sev = e.target.value; draw(); } }),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: true, onchange: (e) => { st.active = e.target.checked; draw(); } }), t('Active only'))), out);
  mount(out, loading()); await load();
};

function issModal(i, cat, done) {
  const form = h('form', {}, field(t('Title'), h('input', { name: 'title', required: true, maxlength: 300, value: i ? i.title : '' })),
    h('div', { class: 'row' }, field(t('Category'), select('category', [['legal', t('Legal')], ['site', t('At site')]], i ? i.category : cat)), field(t('Severity'), select('severity', ['critical', 'high', 'medium', 'low'].map(s => [s, t(s[0].toUpperCase() + s.slice(1))]), i ? i.severity : 'medium')), field(t('Area / location'), h('input', { name: 'area', value: i ? i.area : '' }))),
    field(t('Legal reference (law, decree, circular)'), h('input', { name: 'legal_ref', value: i ? i.legal_ref : '' })), field(t('Description'), h('textarea', { name: 'description', rows: 4, value: i ? i.description : '' })),
    h('div', { class: 'row' }, field(t('Owner'), h('input', { name: 'owner', value: i ? i.owner : '' })), field(t('Due date'), h('input', { type: 'date', name: 'due_date', value: i && i.due_date || '' })), field(t('Estimated cost (VND)'), h('input', { type: 'number', min: 0, name: 'cost_est', value: i && i.cost_est != null ? i.cost_est : '' })), i ? field(t('Status'), select('status', Object.keys(ISS_ST).map(k => [k, t(ISS_ST[k][0])]), i.status)) : null));
  const m = modal(i ? t('Edit issue') : t('New issue'), form, { wide: true, actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: () => form.requestSubmit() }, t('Save'))] });
  form.addEventListener('submit', async (e) => { e.preventDefault(); const b = { title: val(form, 'title'), category: val(form, 'category'), severity: val(form, 'severity'), area: val(form, 'area'), legal_ref: val(form, 'legal_ref'), description: val(form, 'description'), owner: val(form, 'owner'), due_date: val(form, 'due_date') || null, cost_est: val(form, 'cost_est') === '' ? null : +val(form, 'cost_est') }; if (i) b.status = val(form, 'status'); try { const o = await api(i ? 'PUT' : 'POST', i ? '/issues/' + i.id : '/issues', b); m.close(); toast(t('Saved')); done(o); } catch (er) { fail(er); } });
}

async function issDetail(view, id) {
  mount(view, loading());
  const i = await api('GET', '/issues/' + id), mgr = can('issue.manage'), reload = () => issDetail(view, id).catch(fail);
  const cm = h('form', {}, h('textarea', { name: 'text', rows: 2, placeholder: t('Add a progress note…'), required: true }), h('button', { class: 'btn primary sm', type: 'submit', style: { marginTop: '6px' } }, t('Add note')));
  cm.addEventListener('submit', async (e) => { e.preventDefault(); try { await api('POST', `/issues/${id}/comments`, { text: val(cm, 'text') }); reload(); } catch (er) { fail(er); } });
  const stSel = mgr ? select('status', Object.keys(ISS_ST).map(k => [k, t(ISS_ST[k][0])]), i.status, { onchange: async (e) => { try { await api('PUT', '/issues/' + id, Object.assign(issBody(i), { status: e.target.value })); toast(t('Status updated')); reload(); } catch (er) { fail(er); } } }) : null;
  if (stSel) stSel.style.width = 'auto';
  const up = fileInput('file');
  mount(view, pageHeadTx(i.code, i.title, h('a', { class: 'btn', href: '#/issues' }, '←', t('Back')), mgr ? h('button', { class: 'btn primary', onclick: () => issModal(i, i.category, reload) }, icon('edit', 16), t('Edit')) : null, can('admin') ? h('button', { class: 'btn danger', onclick: async () => { if (await confirmBox(t('Delete {c} permanently?', { c: i.code }), t('Delete'), true)) { await api('DELETE', '/issues/' + id).catch(fail); go('#/issues'); } } }, icon('trash', 16)) : null),
    h('div', { class: 'grid g-13' }, card(null, h('div', {}, h('div', { class: 'row', style: { alignItems: 'center', marginBottom: '10px' } }, pill(t(i.category === 'legal' ? 'Legal' : 'At site'), 'gold'), sevPill(i.severity), issStPill(i.status), i.overdue ? pill(t('Overdue'), 'bad') : null, stSel),
      h('dl', { class: 'kv' }, i.legal_ref ? [h('dt', { text: t('Legal reference') }), h('dd', { text: i.legal_ref, tx: 1 })] : null, i.area ? [h('dt', { text: t('Area') }), h('dd', { text: i.area, tx: 1 })] : null, h('dt', { text: t('Description') }), h('dd', { text: i.description || '—', tx: 1 }), h('dt', { text: t('Owner') }), h('dd', { text: i.owner || '—' }),
        h('dt', { text: t('Due') }), h('dd', { text: i.due_date ? `${fmtDate(i.due_date)} · ${dueText(i.due_date)}` : '—' }), i.cost_est != null ? [h('dt', { text: t('Estimated cost') }), h('dd', { text: fmtVND(i.cost_est) })] : null),
      i.attachments.length ? photoStrip(i.attachments, mgr ? async (a) => { if (await confirmBox(t('Delete this file?'), t('Delete'), true)) { await api('DELETE', '/attachments/' + a.id).catch(fail); reload(); } } : null) : null,
      mgr ? h('div', { style: { marginTop: '10px' } }, up, h('button', { class: 'btn sm', style: { marginTop: '6px' }, onclick: async () => { try { if (await uploadFiles('issue', id, up.querySelector('input'))) { toast(t('Uploaded')); reload(); } } catch (er) { fail(er); } } }, t('Upload'))) : null)),
      card(t('Progress log'), h('div', {}, h('ul', { class: 'tl' }, i.events.map(e => h('li', { class: e.kind }, h('div', { class: 'small muted', text: `${fmtDateTime(e.at)} · ${e.actor}` }), h('div', { style: { whiteSpace: 'pre-wrap' }, text: e.text, tx: 1 })))), mgr ? cm : null))));
}
const issBody = (i) => ({ title: i.title, description: i.description, category: i.category, area: i.area, legal_ref: i.legal_ref, severity: i.severity, owner: i.owner, due_date: i.due_date, cost_est: i.cost_est });
