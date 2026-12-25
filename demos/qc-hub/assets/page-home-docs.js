'use strict';
QC.pages = QC.pages || {};
QC.state = QC.state || {};

/* ───────────────────────── Trang chủ ───────────────────────── */
QC.pages.home = async function (root) {
  mount(root, loading());
  const me = QC.me, tiles = [];
  const link = (href, ico, title, sub) => h('a', { class: 'tile', href }, h('div', { class: 'tile-ico', 'aria-hidden': 'true' }, ico), h('div', {}, h('b', { text: title }), h('div', { class: 'muted small', text: sub })));
  tiles.push(link('#/reports/new', '+', t('Report an issue'), t('Submit a quality feedback report with photos')));
  tiles.push(link('#/docs', '▤', t('Find a document'), t('Latest approved checklists & instructions')));
  tiles.push(link('#/dashboard', '◔', t('Dashboards'), t('Quality issues & FMEA progress')));
  if (QC.meta.sources.boatfiles) tiles.push(link('#/boats', '⚓', t('Boat files'), t('Inspection, testing & handover records')));
  if (QC.meta.sources.photos) tiles.push(link('#/photos', '▣', t('Boat photos'), t('Browse photos by boat, date and stage')));
  const work = h('div', { class: 'cards' });
  const jobs = [];
  const card = (title, big, sub, href, warn) => h('a', { class: 'stat' + (warn ? ' warn' : ''), href }, h('div', { class: 'stat-n', text: big }), h('div', {}, h('b', { text: title }), h('div', { class: 'muted small', text: sub })));
  try {
    if (me.department) {
      const [o, od] = await Promise.all([api('GET', '/reports' + qs({ mine: 1, open: 1, limit: 1 })), api('GET', '/reports' + qs({ mine: 1, overdue: 1, limit: 1 }))]);
      work.append(card(t('Open reports for my department'), o.total, t('{n} overdue', { n: od.total }), '#/reports?mine=1&open=1', od.total > 0));
    }
    if (can('rep.manage')) {
      const [v, u] = await Promise.all([api('GET', '/reports' + qs({ status: 'pending_qc', limit: 1 })), api('GET', '/reports' + qs({ status: 'new', limit: 1 }))]);
      work.append(card(t('Waiting for QC verification'), v.total, t('Closure requests to review'), '#/reports?status=pending_qc', v.total > 0), card(t('Not yet assigned'), u.total, t('Reports with no responsible department'), '#/reports?status=new', u.total > 0));
    }
    { const ak = await api('GET', '/docctl/ack/pending').catch(() => null); if (ak && ak.items.length) work.append(card(t('Documents to acknowledge'), ak.items.length, t('New revisions you must read'), '#/docs?tab=active', true)); }
    if (can('docs.manage')) {
      const [p, c] = await Promise.all([api('GET', '/docs?scope=pending'), api('GET', '/cr?status=new')]);
      const rv = await api('GET', '/docctl/review').catch(() => null);
      if (rv) work.append(card(t('Documents due for review'), rv.overdue + rv.soon, t('{n} overdue', { n: rv.overdue }), '#/docs?tab=review', rv.overdue > 0));
      work.append(card(t('Revisions awaiting approval'), p.length, t('Document control queue'), '#/docs?tab=pending', p.length > 0), card(t('New change requests'), c.length, t('Suggestions from users'), '#/docs?tab=cr', c.length > 0));
    }
  } catch (e) { fail(e); }
  const notif = await api('GET', '/notifications').catch(() => ({ items: [] }));
  mount(root,
    h('div', { class: 'page-h' }, h('div', {}, h('h1', { text: t('Hello, {name}', { name: me.name || me.email }) }), h('div', { class: 'muted', text: t('Quality Web Hub — one place for documents, issues, dashboards and boat records.') }))),
    h('div', { class: 'tiles' }, tiles),
    work.children.length ? h('section', {}, h('h2', { text: t('My work') }), work) : null,
    h('section', {}, h('h2', { text: t('Recent notifications') }),
      notif.items.length ? h('ul', { class: 'notif-list' }, notif.items.slice(0, 8).map(n => h('li', { class: n.read ? '' : 'unread' }, h('a', { href: n.link ? '#' + n.link : '#/' }, n.title), h('span', { class: 'muted small', text: fmtDateTime(n.at) })))) : empty(t('No notifications yet'))));
};

/* ───────────────────────── Document Control ───────────────────────── */
const DOC_STATE_L = { active: 'Active', scheduled: 'Scheduled', superseded: 'Superseded', archived: 'Archived', obsolete: 'Obsolete', pending: 'Pending approval', rejected: 'Rejected' };
/* nút xem tệp của một revision: PDF → khung xem, Excel → bảng chỉ đọc */
function revView(r, title) {
  if (!r.has_file) return null;
  if (/\.pdf$/i.test(r.file_name)) return iconBtn('eye', t('View'), { onclick: () => modal(title, h('iframe', { class: 'pdfview', src: `${API}/docs/revisions/${r.id}/file?inline=1`, title }), { wide: true, fullscreen: true }) });
  if (/\.xlsx$/i.test(r.file_name)) return iconBtn('grid', t('View (read-only)'), { onclick: () => openSheet(r.id, title) });
  return null;
}
QC.pages.docs = async function (root, route) {
  const S = QC.state.docs = Object.assign({ tab: 'active', model: '', q: '', type: '', off: 0 }, QC.state.docs || {}, route.query.tab ? { tab: route.query.tab } : {});
  const PAGE = 40;
  const body = h('div', {}), ackBox = h('div', {});
  let listEl = null;
  const render = async () => {
    mount(root,
      h('div', { class: 'page-h' }, h('div', {}, h('h1', { text: t('Document Control') }), h('div', { class: 'muted', text: t('Approved, active documents by model. Controlled originals cannot be edited here.') })),
        can('docs.manage') ? h('button', { class: 'btn primary', onclick: () => docForm() }, '+ ' + t('New document')) : null),
      tabs([['active', t('Active documents')], ...(can('docs.manage') ? [['pending', t('Pending approval')]] : []), ['archived', t('Archive / obsolete')], ...(can('docs.manage') ? [['review', t('Periodic review')]] : []), ['cr', t('Change requests')]], S.tab, (k) => { S.tab = k; S.off = 0; render(); }),
      ackBox, body);
    ackBanner(ackBox);
    if (S.tab === 'review') return reviewTab(body);
    if (S.tab === 'cr') return crTab(body);
    mount(body, loading());
    try {
      const rows = await api('GET', '/docs' + qs({ model: S.model, q: S.q, doc_type: S.type, scope: S.tab }));
      const m = QC.meta.models.find(x => x.code === S.model);
      const list = listEl = h('div', { class: 'card flush' });
      const draw = (all) => mount(list, docTable(all));
      const refresh = async () => { S.off = 0; mount(list, loading()); try { draw(await api('GET', '/docs' + qs({ model: S.model, q: S.q, doc_type: S.type, scope: S.tab }))); } catch (e) { fail(e); } };
      const search = h('label', { class: 'search' }, icon('search'), h('input', { type: 'search', placeholder: t('Search code, title or folder'), value: S.q, 'aria-label': t('Search'), oninput: debounce((e) => { S.q = e.target.value; refresh(); }) }));
      const ms = select('model', modelOpts(), S.model, { empty: t('All models') }); ms.addEventListener('change', () => { S.model = ms.value; render(); });
      const ts = select('type', QC.meta.doc_types, S.type, { empty: t('All types') }); ts.addEventListener('change', () => { S.type = ts.value; render(); });
      mount(body, h('div', { class: 'toolbar' }, search, ms, ts), m && m.folder_path ? h('div', { class: 'folder' }, h('span', { class: 'muted small', text: t('Source folder') + ': ' }), h('code', { text: m.folder_path }), h('button', { class: 'btn sm', onclick: () => copyText(m.folder_path) }, t('Copy path'))) : null, list);
      draw(rows);
    } catch (e) { mount(body, empty(e.message)); }
  };
  function docTable(rows) {
    if (!rows.length) return empty(S.tab === 'active' ? t('No active documents match.') : S.tab === 'pending' ? t('Nothing is waiting for approval.') : t('Nothing in the archive.'));
    const page = rows.slice(S.off, S.off + PAGE);
    const pg = pager(rows.length, S.off, PAGE, (o) => { S.off = o; mount(listEl, docTable(rows)); });
    const view = (r) => revView(r, r.title);
    const cols = [
      { label: t('Code'), render: r => r.display_code ? h('code', { class: 'code-tag', text: r.display_code }) : h('span', { class: 'muted', text: '—' }) },
      { label: t('Document'), cls: 'wide', render: r => h('div', { class: 'doc-cell' }, h('a', { href: '#', class: 'doc-title', onclick: (e) => { e.preventDefault(); docDetail(r.doc_id); } }, r.title),
        r.win_path ? h('div', { class: 'doc-path', title: r.win_path, text: r.win_path.replace(/^Q:\\04 - QA-QC Department\\/, '').replace(/\\/g, ' › ') }) : (r.doc_type ? h('div', { class: 'doc-path', text: r.doc_type }) : null)) },
      { label: t('Model'), render: r => h('span', { class: 'tag', text: r.model }) }, { label: t('Rev'), render: r => h('div', { class: 'nowrap' }, h('div', { class: 'b', text: r.rev || 'Rev0' }), h('div', { class: 'muted small', title: t('Effective'), text: fmtDate(r.effective_date) })) },
      { label: t('Status'), render: r => pill(t(DOC_STATE_L[r.state] || r.state), 'ds-' + r.state) },
      { label: '', cls: 'acts', render: r => h('span', { class: 'acts-row' },
        S.tab === 'pending' && can('docs.manage') ? [h('button', { class: 'btn sm primary', onclick: () => decide(r, 'approve') }, t('Approve')), h('button', { class: 'btn sm', onclick: () => decide(r, 'reject') }, t('Reject'))] : null,
        view(r), r.has_file ? iconBtn('download', t('Download'), { href: `${API}/docs/revisions/${r.id}/file` }) : null, r.win_path ? iconBtn('copy', t('Copy the Q: path'), { onclick: () => copyText(r.win_path) }) : null,
        S.tab === 'active' ? kebab([{ label: t('Suggest change'), onclick: () => crForm(r.doc_id, (r.display_code ? r.display_code + ' — ' : '') + r.title) }, can('docs.manage') ? { label: t('Archive'), danger: true, onclick: () => archiveRev(r) } : null]) : null) }];
    return h('div', {}, table(cols, page, { cls: 'docs-tbl' }), h('div', { class: 'card-foot' }, pg));
  }
  async function decide(r, d) {
    let eff = r.effective_date || today(), note = '';
    if (d === 'reject') { note = await promptBox(t('Reject revision'), t('Reason'), { okLabel: t('Reject') }); if (note == null) return; }
    else {
      const inp = h('input', { type: 'date', value: eff });
      const ok = await new Promise(res => { let done = false; const f = (v) => { if (!done) { done = true; res(v); } };
        const m = modal(t('Approve revision'), h('div', {}, h('p', { text: `${r.code} rev ${r.rev} — ${r.title}` }), field(t('Effective date'), inp, t('Active from this date. Releasing notifies subscribed users.'))), { onclose: () => f(false), actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: () => { f(true); m.close(); } }, t('Approve & release'))] }); });
      if (!ok) return; eff = inp.value;
    }
    try { await api('POST', `/docs/revisions/${r.id}/decide`, { decision: d, effective_date: eff, note }); toast(d === 'approve' ? t('Revision approved') : t('Revision rejected')); render(); } catch (e) { fail(e); }
  }
  async function archiveRev(r) {
    const reason = await promptBox(t('Archive revision'), t('Reason for archiving'), { minLen: 3, okLabel: t('Archive') }); if (reason == null) return;
    try { await api('POST', `/docs/revisions/${r.id}/archive`, { reason }); toast(t('Archived')); render(); } catch (e) { fail(e); }
  }
  render();
};

async function docDetail(id) {
  const body = h('div', {}, loading());
  const m = modal(t('Document'), body, { wide: true });
  try {
    const d = await api('GET', '/docs/' + id);
    const rows = table([{ label: t('Rev'), render: r => h('b', { text: r.rev || 'Rev0' }) }, { label: t('Status'), render: r => pill(t(DOC_STATE_L[r.state] || r.state), 'ds-' + r.state) }, { label: t('Effective'), render: r => fmtDate(r.effective_date) },
      { label: t('Change note'), render: r => r.change_note || '—' }, { label: t('Uploaded'), render: r => `${r.uploaded_by} · ${fmtDateTime(r.uploaded_at)}` },
      { label: t('Approval'), render: r => r.decided_by ? `${r.decided_by} · ${fmtDateTime(r.decided_at)}${r.decision_note ? ' — ' + r.decision_note : ''}${r.archive_reason ? ' — ' + r.archive_reason : ''}` : '—' },
      { label: t('File'), render: r => r.has_file ? h('span', { class: 'acts-row' }, h('span', { class: 'muted small', text: r.file_name }), revView(r, d.title), iconBtn('download', t('Download'), { href: `${API}/docs/revisions/${r.id}/file` })) : '—' }], d.revisions);
    mount(body, h('div', { class: 'detail-h' }, h('h3', {}, d.display_code ? h('code', { class: 'code-tag', text: d.display_code }) : null, ' ', d.title, can('docs.manage') ? iconBtn('edit', t('Edit document code'), { onclick: () => editCode(d, m) }) : null), h('div', { class: 'muted', text: `${d.model} · ${d.doc_type || '—'}` + (d.obsolete ? ' · ' + t('OBSOLETE') : '') })),
      h('h4', { text: t('Revision history') }), rows, ackPanel(d),
      h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => { m.close(); crForm(d.id, (d.display_code ? d.display_code + ' — ' : '') + d.title); } }, t('Suggest change / report issue')),
        can('docs.manage') ? h('button', { class: 'btn', onclick: () => { m.close(); revForm(d); } }, '+ ' + t('New revision')) : null,
        can('docs.manage') ? h('button', { class: 'btn danger', onclick: async () => { const r = await promptBox(d.obsolete ? t('Restore document') : t('Mark document obsolete'), t('Reason'), { minLen: 3 }); if (r == null) return; try { await api('POST', `/docs/${d.id}/obsolete`, { obsolete: !d.obsolete, reason: r }); m.close(); toast(t('Saved')); location.reload(); } catch (e) { fail(e); } } }, d.obsolete ? t('Restore') : t('Mark obsolete')) : null));
  } catch (e) { mount(body, empty(e.message)); }
}

function editCode(d, parent) {
  const inp = h('input', { value: d.doc_code || '', maxlength: 80, placeholder: 'Acme-QMS-FRM-06-AM1370', 'aria-label': t('Document code') });
  const m = modal(t('Document code'), h('div', {}, h('p', { class: 'muted', text: t('The code printed in the document (usually in the footer). It is read from the file automatically; correct it here if it is missing or wrong.') }), field(t('Document code'), inp)),
    { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: async () => { try { await api('PUT', `/docs/${d.id}/code`, { doc_code: inp.value }); m.close(); parent.close(); toast(t('Saved')); QC.route(); } catch (e) { fail(e); } } }, t('Save'))] });
}

function docForm() {
  const f = h('form', { class: 'form grid2' },
    field(t('Document code'), h('input', { name: 'code', required: true, maxlength: 60 })), field(t('Model'), select('model_code', modelOpts(), QC.meta.models[0] && QC.meta.models[0].code)),
    field(t('Title'), h('input', { name: 'title', required: true, maxlength: 300 }), null, 'span2'), field(t('Type'), select('doc_type', QC.meta.doc_types, '', { empty: '—' })),
    field(t('Revision'), h('input', { name: 'rev', required: true, maxlength: 20, placeholder: 'A / 01 / Rev.03' })), field(t('Effective date'), h('input', { name: 'effective_date', type: 'date', value: today() })),
    field(t('Change note'), h('textarea', { name: 'change_note', rows: 2 }), null, 'span2'),
    field(t('File'), fileInput('file', { multiple: false, accept: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx' }), t('PDF or Office, up to {n} MB. A second document controller must approve it before it becomes active.', { n: QC.meta.max_doc_mb }), 'span2'));
  const m = modal(t('New document'), f, { wide: true, actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: async (e) => {
    if (!f.reportValidity()) return; if (!f.elements.file.files[0]) return toast(t('Choose a file'), 'err');
    e.target.disabled = true; try { await api('POST', '/docs', new FormData(f)); m.close(); toast(t('Uploaded — waiting for approval')); QC.state.docs.tab = 'pending'; QC.route(); } catch (er) { fail(er); e.target.disabled = false; } } }, t('Upload'))] });
}
function revForm(d) {
  const f = h('form', { class: 'form grid2' }, field(t('Revision'), h('input', { name: 'rev', required: true, maxlength: 20 })), field(t('Effective date'), h('input', { name: 'effective_date', type: 'date', value: today() })),
    field(t('Change note'), h('textarea', { name: 'change_note', rows: 3 }), null, 'span2'), field(t('File'), fileInput('file', { multiple: false, accept: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx' }), null, 'span2'));
  const m = modal(`${t('New revision')} — ${d.code}`, f, { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: async (e) => {
    if (!f.reportValidity() || !f.elements.file.files[0]) return toast(t('Choose a file'), 'err');
    e.target.disabled = true; try { await api('POST', `/docs/${d.id}/revisions`, new FormData(f)); m.close(); toast(t('Uploaded — waiting for approval')); QC.state.docs.tab = 'pending'; QC.route(); } catch (er) { fail(er); e.target.disabled = false; } } }, t('Upload'))] });
}

/* ───── Yêu cầu thay đổi tài liệu ───── */
const CR_L = { new: 'New', under_review: 'Under review', accepted: 'Accepted', rejected: 'Rejected', implemented: 'Implemented' };
function crForm(docId, docLabel) {
  const f = h('form', { class: 'form' }, docId ? h('div', { class: 'callout', text: docLabel }) : field(t('Document reference'), h('input', { name: 'doc_ref', maxlength: 200, required: true, placeholder: t('Code or title of the document') })),
    field(t('Proposed change'), h('textarea', { name: 'proposed_change', rows: 4, required: true, minlength: 5 })), field(t('Reason'), h('textarea', { name: 'reason', rows: 2 })),
    field(t('Attachment (optional)'), fileInput('file', { multiple: false })));
  if (docId) { const i = h('input', { type: 'hidden', name: 'document_id', value: docId }); f.append(i); }
  const m = modal(t('Suggest change / report document issue'), f, { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: async (e) => {
    if (!f.reportValidity()) return; e.target.disabled = true;
    try { const fd = new FormData(f); const fl = f.elements.file.files[0]; if (fl) { fd.set('file', await shrink(fl)); } else fd.delete('file'); const r = await api('POST', '/cr', fd); m.close(); toast(t('Request {ref} submitted', { ref: r.ref })); if (QC.state.docs) { QC.state.docs.tab = 'cr'; } QC.route(); } catch (er) { fail(er); e.target.disabled = false; } } }, t('Submit'))] });
}
async function crTab(body) {
  mount(body, loading());
  try {
    const rows = await api('GET', '/cr');
    if (!rows.length) return mount(body, empty(t('No change requests yet.'), t('Use “Suggest change” on any active document.')));
    mount(body, table([{ label: t('Ref'), render: r => h('b', { text: r.ref }) }, { label: t('Document'), render: r => r.doc_code ? `${r.doc_code} — ${r.doc_title}` : r.doc_ref }, { label: t('Proposed change'), render: r => (r.proposed_change || '').slice(0, 120) },
      { label: t('By'), render: r => r.requester }, { label: t('Status'), render: r => pill(t(CR_L[r.status]), 'cr-' + r.status) }, { label: t('Updated'), render: r => fmtDate(r.updated_at) }], rows, { onrow: crDetail }));
  } catch (e) { mount(body, empty(e.message)); }
}
async function crDetail(row) {
  const body = h('div', {}, loading()); const m = modal(row.ref, body, { wide: true });
  try {
    const c = await api('GET', '/cr/' + row.id);
    const resp = h('textarea', { rows: 3, value: c.response }), st = select('st', Object.keys(CR_L).map(k => [k, t(CR_L[k])]), c.status);
    mount(body, h('dl', { class: 'facts' }, h('dt', { text: t('Document') }), h('dd', { text: c.doc_code ? `${c.doc_code} — ${c.doc_title}` : c.doc_ref }), h('dt', { text: t('Requested by') }), h('dd', { text: c.requester }),
      h('dt', { text: t('Proposed change') }), h('dd', { class: 'pre', text: c.proposed_change }), h('dt', { text: t('Reason') }), h('dd', { class: 'pre', text: c.reason || '—' }),
      c.attachments && c.attachments.length ? [h('dt', { text: t('Attachment') }), h('dd', {}, c.attachments.map(a => h('a', { class: 'btn sm', href: `${API}/attachments/${a.id}/file` }, '⬇ ' + a.name)))] : null,
      h('dt', { text: t('Status') }), h('dd', {}, pill(t(CR_L[c.status]), 'cr-' + c.status)), c.response && !can('cr.manage') ? [h('dt', { text: t('Response') }), h('dd', { class: 'pre', text: c.response })] : null),
      can('cr.manage') ? h('div', { class: 'form' }, field(t('Status'), st), field(t('Response to requester'), resp), h('button', { class: 'btn primary', onclick: async () => { try { await api('PUT', '/cr/' + c.id, { status: st.value, response: resp.value }); m.close(); toast(t('Saved')); QC.route(); } catch (e) { fail(e); } } }, t('Save'))) : null);
  } catch (e) { mount(body, empty(e.message)); }
}



/* ── "Đã đọc": banner danh sách bản sửa đổi mới cần xác nhận + bảng trạng thái trong chi tiết tài liệu ── */
async function ackBanner(box) {
  try {
    const d = await api('GET', '/docctl/ack/pending');
    if (!d.items.length) return;
    mount(box, h('div', { class: 'callout warn' }, h('b', { text: t('{n} new document revision(s) need your acknowledgement', { n: d.items.length }) }),
      h('ul', { class: 'ack-list' }, d.items.map(x => h('li', {}, h('a', { href: '#', onclick: e => { e.preventDefault(); docDetail(x.doc_id); }, text: `${x.code ? x.code + ' ' : ''}rev ${x.rev} — ${x.title}` }),
        h('span', { class: 'muted small', text: ` ${fmtDate(x.effective_date)}${x.change_note ? ' · ' + x.change_note : ''} ` }),
        h('button', { class: 'btn sm primary', onclick: async () => { try { await api('POST', '/docctl/ack/' + x.rev_id); toast(t('Thank you — recorded')); ackBanner(box); } catch (e) { fail(e); } } }, t('I have read this')))))));
    box.querySelectorAll('.ack-list a').forEach(() => {});
  } catch (e) { /* không chặn trang */ }
}
function ackPanel(d) {
  const act = d.revisions.find(r => r.state === 'active'), box = h('div', {});
  if (!act) return box;
  api('GET', '/docctl/ack/' + act.id).then(a => {
    if (!a.mine_required && a.required === undefined) return;
    const people = a.people ? h('div', { class: 'muted small' }, `${t('Acknowledged')}: ${a.acked}/${a.required}`, h('ul', { class: 'ack-list' }, a.people.map(p => h('li', {}, `${p.name || p.email} — `, p.acked_at ? h('span', { class: 'ok-txt', text: '✔ ' + fmtDateTime(p.acked_at) }) : h('span', { class: 'bad-txt', text: t('Not yet') }))))) : null;
    mount(box, h('h4', { text: t('Read acknowledgement') + ` (rev ${act.rev})` }), a.mine_required ? (a.mine_done ? h('div', { class: 'ok-txt', text: '✔ ' + t('You have acknowledged this revision') })
      : h('button', { class: 'btn primary', onclick: async e => { try { await api('POST', '/docctl/ack/' + act.id); toast(t('Thank you — recorded')); e.target.replaceWith(h('div', { class: 'ok-txt', text: '✔ ' + t('You have acknowledged this revision') })); } catch (er) { fail(er); } } }, t('I have read this'))) : null, people);
  }).catch(() => {});
  return box;
}

/* ── Rà soát định kỳ: tài liệu quá hạn / sắp đến hạn rà soát theo chu kỳ (mặc định 12 tháng) ── */
async function reviewTab(body) {
  mount(body, loading());
  try {
    const d = await api('GET', '/docctl/review'), sel = new Set();
    const rows = d.items.filter(r => r.state !== 'ok');
    const btn = h('button', { class: 'btn primary', disabled: true, onclick: async () => {
      try { const r = await api('POST', '/docctl/review', { ids: [...sel] }); toast(t('{n} document(s) marked as reviewed', { n: r.reviewed })); reviewTab(body); } catch (e) { fail(e); } } }, t('Mark selected as reviewed'));
    const cb = r => h('input', { type: 'checkbox', 'aria-label': r.code, onchange: e => { e.target.checked ? sel.add(r.doc_id) : sel.delete(r.doc_id); btn.disabled = !sel.size; } });
    mount(body, h('div', { class: 'kpis' }, [[t('Overdue'), d.overdue], [t('Due within 30 days'), d.soon], [t('Active documents'), d.total]].map(([l, n]) => h('div', { class: 'kpi' }, h('div', { class: 'kpi-n', text: n }), h('div', { class: 'kpi-l', text: l })))),
      h('p', { class: 'muted small', text: t('A document is due for review a fixed number of months after its effective date or its last review (Administration → Settings). Reviewing means: read it again, confirm it is still correct, then mark it here. If changes are needed, upload a new revision instead.') }),
      rows.length ? h('div', {}, h('div', { class: 'btns' }, btn), h('div', { class: 'card flush' }, table([{ label: h('input', { type: 'checkbox', 'aria-label': t('Select all'), onchange: e => { body.querySelectorAll('tbody input[type=checkbox]').forEach(x => { x.checked = e.target.checked; x.dispatchEvent(new Event('change')); }); } }), render: cb }, { label: t('Code'), render: r => r.code ? h('code', { class: 'code-tag', text: r.code }) : '—' }, { label: t('Title'), cls: 'wide', render: r => h('a', { href: '#', onclick: e => { e.preventDefault(); docDetail(r.doc_id); }, text: r.title }) },
        { label: t('Model'), render: r => r.model }, { label: t('Rev'), render: r => r.rev }, { label: t('Effective'), render: r => fmtDate(r.effective_date) }, { label: t('Last reviewed'), render: r => r.last_reviewed ? fmtDate(r.last_reviewed) : '—' },
        { label: t('Review due'), render: r => pill(`${fmtDate(r.due_date)} (${r.days_left < 0 ? t('{n} days late', { n: -r.days_left }) : t('in {n} days', { n: r.days_left })})`, r.state === 'overdue' ? 'bad' : 'warn') }], rows))) : empty(t('No document is due for review.')));
  } catch (e) { mount(body, empty(e.message)); }
}
