'use strict';
/* ───────────────────────── Quality Feedback Reports ───────────────────────── */
const RF = ['model', 'boat', 'stage', 'category', 'severity', 'dept', 'status', 'date_from', 'date_to', 'q', 'overdue', 'open', 'repeat', 'mine'];
QC.pages.reports = async function (root, route) {
  const S = QC.state.reports = QC.state.reports || { offset: 0, sort: 'date_desc' };
  if (route.fromNav || Object.keys(route.query).length) { RF.forEach(k => delete S[k]); S.offset = 0; }
  RF.forEach(k => { if (route.query[k] != null) S[k] = route.query[k]; });
  if (Object.keys(route.query).length) S.view = 'all';  // liên kết có bộ lọc (vd ?boat=SC635) luôn mở danh sách phiếu
  const filt = () => Object.fromEntries(RF.map(k => [k, S[k] || '']));
  const list = h('div', {});
  const ctl = (name, el) => { el.addEventListener('change', () => { S[name] = el.value; S.offset = 0; load(); }); return el; };
  const flt = h('div', { class: 'filters wrap fcol' },
    ctl('model', select('model', modelOpts(), S.model, { empty: t('All models') })), h('input', { type: 'search', placeholder: t('Boat / hull no.'), value: S.boat || '', 'aria-label': t('Boat'), oninput: debounce(e => { S.boat = e.target.value; S.offset = 0; load(); }) }),
    ctl('stage', select('stage', QC.meta.stages, S.stage, { empty: t('All stages') })), ctl('category', select('category', QC.meta.categories, S.category, { empty: t('All categories') })),
    ctl('severity', select('severity', [['major', t('Major')], ['minor', t('Minor')]], S.severity, { empty: t('All severities') })), ctl('dept', select('dept', deptOpts(), S.dept, { empty: t('All departments') })),
    ctl('status', select('status', Object.entries(STATUS).map(([k, v]) => [k, t(v)]), S.status, { empty: t('All statuses') })),
    ctl('date_from', h('input', { type: 'date', value: S.date_from || '', 'aria-label': t('From') })), ctl('date_to', h('input', { type: 'date', value: S.date_to || '', 'aria-label': t('To') })),
    h('input', { type: 'search', class: 'keep', placeholder: t('Search text / report no.'), value: S.q || '', 'aria-label': t('Search'), oninput: debounce(e => { S.q = e.target.value; S.offset = 0; load(); }) }),
    ...[['open', t('Open only')], ['overdue', t('Overdue')], ['repeat', t('Repeat defects')], ['mine', t('My department')]].filter(([k]) => k !== 'mine' || QC.me.department).map(([k, l]) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!S[k] && S[k] !== '0', onchange: e => { S[k] = e.target.checked ? '1' : ''; S.offset = 0; load(); } }), l)),
    h('button', { class: 'btn sm', onclick: () => { RF.forEach(k => delete S[k]); S.offset = 0; QC.route(); } }, t('Clear')));
  async function load() {
    mount(list, loading());
    try {
      const r = await api('GET', '/reports' + qs({ ...filt(), limit: 50, offset: S.offset, sort: S.sort }));
      const cols = [
        { label: t('Report'), render: x => h('div', {}, h('a', { href: '#/reports/' + x.id, class: 'b nowrap', text: x.code || x.report_no }), h('div', { class: 'muted small', text: fmtDate(x.report_date) })) },
        { label: t('Boat'), render: x => h('div', {}, h('b', { text: x.boat_no }), h('div', { class: 'muted small', text: x.model })) },
        { label: t('Photo'), cls: 'nm', render: x => x.photo_ids.length ? h('img', { class: 'mini', loading: 'lazy', alt: '', src: `${API}/attachments/${x.photo_ids[0]}/thumb` }) : (x.src_photos ? h('img', { class: 'mini', loading: 'lazy', alt: '', src: `${API}/reports/${x.id}/source-photo?i=0&w=120` }) : '') },
        { label: t('Issue'), cls: 'wide', render: x => h('div', {}, h('div', { class: 'clamp', text: x.description }), h('div', { class: 'muted small', text: [x.category, x.location].filter(Boolean).join(' · ') })) },
        { label: t('Severity'), render: x => sevPill(x.severity) }, { label: t('Dept'), render: x => x.dept_name || '—' },
        { label: t('Status'), render: x => h('div', {}, statusPill(x.status), x.overdue ? pill(t('Overdue'), 'overdue') : null, x.repeat_count > 1 ? pill('×' + x.repeat_count, 'repeat') : null) },
        { label: t('Due'), render: x => fmtDate(x.due_date) }];
      mount(list, r.items.length ? table(cols, r.items, { onrow: x => location.hash = '#/reports/' + x.id, cls: 'reports' }) : empty(t('No reports match the filters.')), pager(r.total, S.offset, 50, o => { S.offset = o; load(); }));
    } catch (e) { mount(list, empty(e.message)); }
  }
  const exportQ = () => qs(filt());
  if ((S.view || 'all') === 'boats') return reportsByBoat(root, S);
  // Điện thoại: 14 ô lọc chiếm hơn một màn hình → gập sau nút "Bộ lọc" (chỉ ô tìm kiếm luôn hiện). Máy tính không đổi.
  const nAct = RF.filter(k => S[k]).length;
  const fbtn = h('button', { class: 'btn sm filt-toggle', type: 'button', 'aria-expanded': nAct ? 'true' : 'false', onclick: e => { const o = flt.classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', o ? 'true' : 'false'); } }, '⚙ ' + t('Filters') + (nAct ? ' (' + nAct + ')' : ''));
  if (nAct) flt.classList.add('open');
  mount(root, h('div', { class: 'page-h' }, h('div', {}, h('h1', { text: t('Quality Feedback Reports') }), h('div', { class: 'muted', text: t('Issues reported once, routed to the responsible department and tracked to closure.') })),
    h('div', { class: 'btns' }, h('a', { class: 'btn', href: `${API}/reports/export/csv${exportQ()}` }, '⬇ CSV'), h('a', { class: 'btn', target: '_blank', rel: 'noopener', href: `${API}/reports/export/pdf${exportQ()}` }, '⬇ PDF'),
      h('a', { class: 'btn primary', href: '#/reports/new' }, '+ ' + t('New report')))), reportTabs(S), fbtn, flt, list);
  load();
};

function reportTabs(S) { return tabs([['all', t('All reports')], ['boats', t('By boat')]], S.view || 'all', k => { S.view = k; if (location.hash.includes('?')) location.hash = '#/reports'; else QC.route(); }); }  // đổi tab xong phải bỏ ?boat=… trên URL, nếu không trang tự quay về danh sách phiếu

/* Phiếu theo tàu: mỗi tàu một dòng (tổng / major / minor / còn mở / bộ phận / gần nhất) → bấm để xem phiếu của tàu đó */
async function reportsByBoat(root, S) {
  const B = S.byBoat = S.byBoat || {};
  const out = h('div', {});
  const ms = select('model', modelOpts(), B.model, { empty: t('All models') }); ms.addEventListener('change', () => { B.model = ms.value; load(); });
  const st = select('status', [['open', t('Open only')]], B.open ? 'open' : '', { empty: t('All statuses') }); st.addEventListener('change', () => { B.open = st.value === 'open'; load(); });
  async function load() {
    mount(out, loading());
    try {
      let rows = await api('GET', '/reports/by-boat' + qs({ model: B.model, q: B.q }));
      if (B.open) rows = rows.filter(b => b.open > 0);
      const goto = (b) => { QC.state.reports = { offset: 0, sort: 'date_desc', boat: b.boat_no, view: 'all' }; location.hash = '#/reports?boat=' + encodeURIComponent(b.boat_no); S.view = 'all'; };
      mount(out, rows.length ? h('div', { class: 'card flush' }, table([
        { label: t('Boat'), render: b => h('b', { text: b.boat_no }) }, { label: t('Model'), render: b => h('span', { class: 'tag', text: b.model }) },
        { label: t('Reports'), render: b => h('b', { text: b.total }) }, { label: t('Major'), render: b => b.major ? pill(String(b.major), 'sev-major') : '—' }, { label: t('Minor'), render: b => b.minor ? pill(String(b.minor), 'sev-minor') : '—' },
        { label: t('Open'), render: b => b.open ? pill(String(b.open), 'warn') : pill('0', 'ok') }, { label: t('Departments'), render: b => b.depts }, { label: t('Last report'), render: b => fmtDate(b.last) },
        { label: '', render: b => h('span', { class: 'acts-row' }, h('a', { class: 'btn sm', href: '#/reports?boat=' + encodeURIComponent(b.boat_no), onclick: () => { S.view = 'all'; } }, t('View reports')), QC.meta.sources.boatfiles ? h('a', { class: 'btn sm', href: '#/boats/' + encodeURIComponent(b.boat_no) }, t('Boat files')) : null) }],
        rows, { onrow: goto, cls: 'docs-tbl' }), h('div', { class: 'card-foot muted small', text: t('{n} boats', { n: rows.length }) })) : empty(t('No boats found.')));
    } catch (e) { mount(out, empty(e.message)); }
  }
  mount(root, h('div', { class: 'page-h' }, h('div', {}, h('h1', { text: t('Quality Feedback Reports') }), h('div', { class: 'muted', text: t('Issues reported once, routed to the responsible department and tracked to closure.') })), h('div', { class: 'btns' }, h('a', { class: 'btn primary', href: '#/reports/new' }, '+ ' + t('New report')))),
    reportTabs(S), h('div', { class: 'toolbar' }, h('label', { class: 'search' }, icon('search'), h('input', { type: 'search', placeholder: t('Boat / hull no.'), value: B.q || '', 'aria-label': t('Boat'), oninput: debounce(e => { B.q = e.target.value; load(); }) })), ms, st), out);
  load();
}

QC.pages.reportNew = async function (root) {
  const photos = fileInput('photos', { multiple: true, accept: 'image/*', capture: false });
  const f = h('form', { id: 'newreport', class: 'form grid3', novalidate: true },
    field(t('Date found'), h('input', { name: 'report_date', type: 'date', value: today(), max: today(), required: true })),
    field(t('Model'), select('model_code', modelOpts(), QC.meta.models[0] && QC.meta.models[0].code)), field(t('Boat / hull no.'), h('input', { name: 'boat_no', required: true, maxlength: 40, placeholder: 'SC653', autocapitalize: 'characters' })),
    field(t('Location / position'), h('input', { name: 'location', maxlength: 120, list: 'pos-list', placeholder: t('e.g. Saloon, Port head, Cockpit') })), field(t('Detection stage'), select('detection_stage', QC.meta.stages, '', { empty: '—' })),
    field(t('Originating stage'), select('originating_stage', QC.meta.stages, '', { empty: '—' }), t('Where the defect was created, if known')),
    field(t('Issue category'), select('category', QC.meta.categories, '', { empty: '—' })), field(t('Severity'), select('severity', [['minor', t('Minor')], ['major', t('Major')]], 'minor'), t('Major needs QC verification before closing')),
    field(t('Responsible department'), select('dept_code', deptOpts(), '', { empty: t('— assign later (QC) —') }), t('The department is notified immediately')),
    field(t('Description'), h('textarea', { name: 'description', rows: 4, required: true, minlength: 5, maxlength: 8000 }), t('Describe what is wrong and where. English or Vietnamese.'), 'span3'),
    h('div', { class: 'span3 similar-box hidden', id: 'similar-box' }),
    field(t('Suggested fix'), h('textarea', { name: 'suggestion', rows: 2 }), null, 'span2'), field(t('Person in charge'), h('input', { name: 'pic', maxlength: 120 })),
    field(t('Possible cause'), h('input', { name: 'possible_cause', maxlength: 200, list: 'cause-list', placeholder: t('e.g. Insufficient skill level') })), field(t('Part no. (ERP)'), h('div', {}, h('input', { name: 'part_no', maxlength: 60, placeholder: 'LC-0001' }), h('div', { class: 'hint part-hint' })), t('Only for material / supplier defects — the supplier is looked up in ERP')),
    field(t('Supplier'), h('input', { name: 'supplier', maxlength: 120, list: 'supplier-list' })),
    field(t('Failure mode code (FMEA)'), h('input', { name: 'fmea_code', maxlength: 80, list: 'fmea-code-list', placeholder: 'G1 - Damaged' }), t('Same code as the Daily patrol sheet — feeds FMEA Occurrence')),
    field(t('Est. rework (h)'), h('input', { name: 'est_rework_hrs', type: 'number', min: 0, step: 0.5, inputmode: 'decimal' }), t('Feeds the cost-of-poor-quality dashboard')),
    field(t('Photos'), photos, t('Up to 10 images; large photos are resized before upload.'), 'span3'));
  const draft = QC.state.reportDraft; QC.state.reportDraft = null;   // bản nháp do QC Assistant soạn: điền sẵn vào form, người dùng xem lại và tự gửi
  if (draft) { Object.entries(draft).forEach(([k, v]) => { const el = f.elements[k]; if (el && v != null) { el.value = String(v); } }); }
  const dfiles = QC.state.reportDraftFiles; QC.state.reportDraftFiles = null;   // ảnh người dùng đã gửi cho trợ lý → đính sẵn vào biểu mẫu
  if (dfiles && dfiles.length && f.elements.photos) { try { const dt = new DataTransfer(); dfiles.forEach(x => dt.items.add(x)); f.elements.photos.files = dt.files; f.elements.photos.dispatchEvent(new Event('change')); } catch (e) { /* bỏ qua */ } }
  const dl = h('datalist', { id: 'pos-list' }), dc = h('datalist', { id: 'cause-list' }), ds = h('datalist', { id: 'supplier-list' });
  api('GET', '/dashboard/quality').then(d => { d.by_position.forEach(p => dl.append(h('option', { value: p.location }))); (d.by_cause || []).forEach(c => dc.append(h('option', { value: c.cause }))); }).catch(() => {});
  api('GET', '/reports/suppliers').then(x => x.forEach(s => ds.append(h('option', { value: s })))).catch(() => {});
  /* Gợi ý cách xử lý: phiếu tương tự ĐÃ ĐÓNG (cùng nhóm lỗi / vị trí / model, mô tả gần giống) — cập nhật khi người dùng gõ mô tả */
  const box = f.querySelector('#similar-box');
  const refreshSimilar = debounce(async () => {
    const q = f.elements.description.value.trim(); if (q.length < 8 && !f.elements.category.value) { box.classList.add('hidden'); return; }
    try {
      const r = await api('GET', '/reports/similar' + qs({ model: f.elements.model_code.value, category: f.elements.category.value, location: f.elements.location.value, q, limit: 3 }));
      if (!r.list.length) { box.classList.add('hidden'); return; }
      mount(box, h('h4', { text: '💡 ' + t('Similar closed reports — how they were fixed') }), ...r.list.map(s => h('div', { class: 'similar-item' },
        h('div', {}, h('a', { href: '#/reports/' + s.id, target: '_blank', rel: 'noopener', class: 'b', text: s.code }), h('span', { class: 'muted small', text: ` · ${s.category || '—'} · ${s.location || '—'} · ${t('closed in {n} days', { n: s.daysToClose ?? '?' })}` })),
        h('div', { class: 'small', text: s.issue }), h('div', {}, h('b', { text: t('Fix') + ': ' }), s.fix), h('button', { type: 'button', class: 'btn sm', onclick: () => { f.elements.suggestion.value = s.fix; toast(t('Fix copied to “Suggested fix”')); } }, t('Use this fix')))));
      box.classList.remove('hidden');
    } catch (e) { /* gợi ý không bắt buộc */ }
  }, 700);
  ['description', 'category', 'location', 'model_code'].forEach(k => { const el = f.elements[k]; el.addEventListener(k === 'description' || k === 'location' ? 'input' : 'change', refreshSimilar); });
  const dfc = h('datalist', { id: 'fmea-code-list' });
  api('GET', '/reports/fmea-codes').then(x => x.forEach(c => dfc.append(h('option', { value: c })))).catch(() => {});
  f.append(dc, ds, dfc);
  wirePartLookup(f.elements.part_no, f.elements.supplier, f.querySelector('.part-hint'));
  const err = h('div', { class: 'err', role: 'alert' });
  const patrol = h('label', { class: 'check patrol' }, h('input', { type: 'checkbox', name: 'patrol', form: 'newreport', checked: !!(draft && draft._patrol) }), t('Patrol mode: keep boat, model and stage for the next report'), QC.state.patrolCount ? h('span', { class: 'pill ok', text: t('{n} created in this round', { n: QC.state.patrolCount }) }) : null);
  const submit = h('button', { class: 'btn primary', type: 'submit', form: 'newreport' }, t('Submit report'));
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); err.textContent = '';
    if (!f.reportValidity()) return;
    submit.disabled = true; submit.textContent = t('Uploading…');
    try {
      const fd = new FormData(f); fd.delete('photos');
      for (const p of f.elements.photos.files) fd.append('photos', await shrink(p));
      const r = await api('POST', '/reports', fd);
      toast(t('Report {no} created', { no: r.code || r.report_no }));
      if (f.elements.patrol && f.elements.patrol.checked) { QC.state.reportDraft = { model_code: f.elements.model_code.value, boat_no: f.elements.boat_no.value, detection_stage: f.elements.detection_stage.value, report_date: f.elements.report_date.value, _patrol: 1 }; QC.state.patrolCount = (QC.state.patrolCount || 0) + 1; QC.route(); return; }
      QC.state.patrolCount = 0; location.hash = '#/reports/' + r.id;
    } catch (er) { err.textContent = er.message; submit.disabled = false; submit.textContent = t('Submit report'); }
  });
  mount(root, h('div', { class: 'page-h' }, h('div', {}, h('a', { href: '#/reports', class: 'back', text: '‹ ' + t('Reports') }), h('h1', { text: t('New quality feedback report') })), draft && !draft._patrol ? h('div', { class: 'callout', text: t('Draft prepared by QC Assistant — please review every field before submitting.') }) : null), h('div', { class: 'card' }, f, dl, err, patrol, h('div', { class: 'btns' }, submit, h('a', { class: 'btn', href: '#/reports' }, t('Cancel')))));
};

QC.pages.reportDetail = async function (root, route) {
  const id = route.parts[1];
  mount(root, loading());
  let r;
  try { r = await api('GET', '/reports/' + id); } catch (e) { return mount(root, empty(e.message)); }
  const reload = () => QC.pages.reportDetail(root, route);
  const fromCapa = /^capa-(\d+)$/.exec(route.query.from || '');
  const fact = (k, v) => [h('dt', { text: k }), h('dd', {}, v == null || v === '' ? '—' : v)];
  QC.ctx = { reportCode: r.code || r.report_no };   // cho QC Assistant biết phiếu đang mở
  const photos = r.attachments.filter(a => a.image);
    const si = r.source_info, gallery = [...photos.map(a => ({ src: `${API}/attachments/${a.id}/file?inline=1`, th: `${API}/attachments/${a.id}/thumb`, title: a.name })), ...Array.from({ length: si ? si.photos : 0 }, (_, i) => ({ src: `${API}/reports/${r.id}/source-photo?i=${i}&w=1400`, th: `${API}/reports/${r.id}/source-photo?i=${i}&w=360`, title: `${r.code || r.report_no} — ${t('photo from the Daily patrol sheet')} ${i + 1}` }))];
  const doTransition = async (to, needNote) => {
    let note = '';
    if (needNote) { note = await promptBox(t('Change status → {s}', { s: t(STATUS[to]) }), to === 'pending_qc' ? t('What was done? (evidence of the fix)') : t('Reason / note'), { minLen: 5, okLabel: t('Confirm') }); if (note == null) return; }
    try { await api('POST', `/reports/${r.id}/transition`, { to, note }); toast(t('Status updated')); reload(); } catch (e) { fail(e); }
  };
  const acts = [];
  const mgr = r.can_edit;
  if (r.can_work) {
    if (r.status === 'assigned') acts.push(h('button', { class: 'btn primary', onclick: () => doTransition('in_progress', false) }, t('Acknowledge & start')));
    if (r.status === 'in_progress') acts.push(h('button', { class: 'btn primary', onclick: () => doTransition(r.requires_qc_verify || mgr ? 'pending_qc' : 'closed', true) }, r.requires_qc_verify || mgr ? t('Send to QC for verification') : t('Close report')));
    if (mgr) {
      if (r.status === 'pending_qc') acts.push(h('button', { class: 'btn primary', onclick: () => doTransition('closed', true) }, t('Verify & close')), h('button', { class: 'btn', onclick: () => doTransition('in_progress', true) }, t('Return to department')));
      if (r.status === 'closed') acts.push(h('button', { class: 'btn', onclick: () => doTransition('in_progress', true) }, t('Reopen')));
      if (r.status === 'new' || r.status === 'assigned') acts.push(h('button', { class: 'btn', onclick: () => doTransition('closed', true) }, t('Close without action')));
      if (r.status === 'in_progress') acts.push(h('button', { class: 'btn', onclick: () => doTransition('closed', true) }, t('Close (QC)')));
    }
    acts.push(h('button', { class: 'btn', onclick: () => editForm(r, reload) }, '✎ ' + t('Edit')));
  }
  acts.push(h('a', { class: 'btn', target: '_blank', rel: 'noopener', href: `${API}/reports/export/pdf?ids=${r.id}` }, '⬇ PDF'));
  const cmt = h('textarea', { rows: 3, placeholder: t('Add a comment or evidence…'), 'aria-label': t('Comment') }), cf = fileInput('files', { multiple: true, accept: 'image/*,.pdf' });
  const send = h('button', { class: 'btn primary', onclick: async (e) => {
    const fl = cf.querySelector('input').files; if (!cmt.value.trim() && !fl.length) return;
    e.target.disabled = true; try { const fd = new FormData(); fd.set('text', cmt.value); for (const x of fl) fd.append('files', await shrink(x)); await api('POST', `/reports/${r.id}/comments`, fd); reload(); } catch (er) { fail(er); e.target.disabled = false; } } }, t('Post'));
  const evLabel = { created: 'Created', status: 'Status', comment: 'Comment', edit: 'Edit', assign: 'Assignment', ack: 'Acknowledged', reminder: 'Reminder', attach: 'Attachment' };
  mount(root,
    h('div', { class: 'page-h' }, h('div', {}, fromCapa ? h('a', { href: '#/capa/' + fromCapa[1], class: 'btn sm', text: '‹ ' + t('Back to CAPA') + (route.query.n ? ' ' + route.query.n : '') }) : h('a', { href: '#/reports', class: 'back', text: '‹ ' + t('Reports') }), h('h1', {}, r.code || r.report_no, ' ', statusPill(r.status), ' ', sevPill(r.severity), r.overdue ? [' ', pill(t('Overdue'), 'overdue')] : null, r.repeat_count > 1 ? [' ', pill(t('Repeat') + ' ×' + r.repeat_count, 'repeat')] : null),
      h('div', { class: 'muted', text: `${r.model} · ${r.boat_no} · ${fmtDate(r.report_date)}` })), h('div', { class: 'btns' }, acts)),
    h('div', { class: 'cols' },
      h('div', { class: 'col-main' },
        h('div', { class: 'card' }, h('h3', { text: t('Description') }), h('p', { class: 'pre', text: r.description }), r.suggestion ? [h('h4', { text: t('Suggested fix') }), h('p', { class: 'pre', text: r.suggestion })] : null,
          gallery.length ? h('div', { class: 'gallery' }, gallery.map((g, i) => h('button', { class: 'gal-item', 'aria-label': g.title, onclick: () => lightbox(gallery.map(x => ({ src: x.src, title: x.title })), i) }, h('img', { src: g.th, alt: g.title, loading: 'lazy' })))) : null,
          si ? h('div', { class: 'muted small src-line' }, `${t('From the Daily patrol sheet')}: «${si.file}» › ${si.sheet} › ${t('row')} ${si.row}`, ' ', si.win_path ? h('button', { class: 'btn sm', type: 'button', title: t('Copy the Q: path'), onclick: () => copyText(si.win_path) }, icon('copy', 14), t('Copy path')) : null) : null,
          can('rep.create') && (r.can_comment) ? h('div', { class: 'addphoto' }, h('label', { class: 'btn sm' }, '+ ' + t('Add photos'), h('input', { type: 'file', multiple: true, accept: 'image/*', class: 'hidden', onchange: async (e) => { const fd = new FormData(); for (const x of e.target.files) fd.append('files', await shrink(x)); try { await api('POST', `/reports/${r.id}/photos`, fd); reload(); } catch (er) { fail(er); } } }))) : null),
        h('div', { class: 'card' }, h('h3', { text: t('History & comments') }),
          h('ol', { class: 'timeline' }, r.events.map(e => h('li', { class: 'ev ev-' + e.kind }, h('div', { class: 'ev-h' }, h('b', { text: e.actor === 'system' ? t('System') : e.actor }), h('span', { class: 'muted small', text: ' · ' + fmtDateTime(e.at) + ' · ' + t(evLabel[e.kind] || e.kind) }),
            e.to ? h('span', {}, ' ', statusPill(e.to)) : null,
            e.can_delete ? h('button', { class: 'btn sm ghost ev-del', type: 'button', title: t('Delete this comment'), onclick: async () => { if (!window.confirm(t('Delete this comment? The deletion is logged.'))) return; try { await api('DELETE', `/reports/${r.id}/comments/${e.id}`); toast(t('Comment deleted')); reload(); } catch (er) { fail(er); } } }, icon('trash', 14)) : null), e.text ? h('div', { class: 'pre', text: e.text }) : null,
            e.attachments.length ? h('div', { class: 'thumbs' }, e.attachments.map(a => a.image ? h('a', { href: `${API}/attachments/${a.id}/file?inline=1`, target: '_blank', rel: 'noopener' }, h('img', { class: 'thumb', loading: 'lazy', src: `${API}/attachments/${a.id}/thumb`, alt: a.name })) : h('a', { class: 'chip', href: `${API}/attachments/${a.id}/file` }, a.name))) : null))),
          r.can_comment ? h('div', { class: 'compose' }, cmt, cf, send) : null)),
      h('div', { class: 'col-side' },
        h('div', { class: 'card' }, h('h3', { text: t('Details') }), h('dl', { class: 'facts' },
          fact(t('Location'), r.location), fact(t('Category'), r.category), fact(t('Possible cause'), r.possible_cause), fact(t('Detection stage'), r.detection_stage), fact(t('Originating stage'), r.originating_stage), fact(t('Department'), r.dept_name),
          fact(t('Person in charge'), r.pic), fact(t('Due date'), fmtDate(r.due_date)), fact(t('Est. rework (h)'), r.est_rework_hrs), fact(t('Closed on'), r.closed_date ? `${fmtDate(r.closed_date)} (${r.days_taken} ${t('days')})` : null),
          fact(t('Acknowledged'), r.acknowledged_at ? `${r.acknowledged_by} · ${fmtDateTime(r.acknowledged_at)}` : null), fact(t('QC verification'), r.requires_qc_verify ? t('Required') : t('Not required')),
          fact(t('Comment'), r.comment), fact(t('Reported by'), r.created_by), fact(t('Source'), r.source === 'patrol' ? t('Daily patrol sheet') : r.source === 'excel' ? t('Imported from Excel') : r.source === 'zalo' ? 'Zalo' : t('Web form')), fact(t('Reports of this boat'), h('a', { href: '#/reports?boat=' + encodeURIComponent(r.boat_no), text: r.boat_no + ' →' })))),
        QC.meta.sources.photos || QC.meta.sources.boatfiles ? h('div', { class: 'card' }, h('h3', { text: t('Linked records') }),
          r.links.length ? h('ul', { class: 'plain' }, r.links.map(l => h('li', {}, h('span', { text: l.name }), ' ', l.win_path ? h('button', { class: 'btn sm', type: 'button', title: t('Copy the Q: path'), onclick: () => copyText(l.win_path) }, icon('copy', 14), t('Copy path')) : null, ' ', can('boat.manage') ? h('button', { class: 'btn sm', onclick: async () => { await api('DELETE', `/reports/${r.id}/links/${l.link_id}`); reload(); } }, '✕') : null))) : h('div', { class: 'muted small', text: t('No photos or boat files linked.') }),
          can('boat.manage') ? h('a', { class: 'btn sm', href: `#/photos?boat=${encodeURIComponent(r.boat_no)}&link=${r.id}` }, t('Link boat photos…')) : null) : null)));
};

function editForm(r, done) {
  const mgr = r.can_edit, ch = {};
  const inp = (name, el) => { el.addEventListener('input', () => ch[name] = el.value); el.addEventListener('change', () => ch[name] = el.value); return el; };
  const rows = [];
  if (mgr) rows.push(field(t('Date found'), inp('report_date', h('input', { type: 'date', value: r.report_date }))), field(t('Model'), inp('model_code', select('m', modelOpts(), r.model))), field(t('Boat / hull no.'), inp('boat_no', h('input', { value: r.boat_no, maxlength: 40 }))),
    field(t('Location / position'), inp('location', h('input', { value: r.location, maxlength: 120 }))), field(t('Detection stage'), inp('detection_stage', select('a', QC.meta.stages, r.detection_stage, { empty: '—' }))), field(t('Originating stage'), inp('originating_stage', select('b', QC.meta.stages, r.originating_stage, { empty: '—' }))),
    field(t('Issue category'), inp('category', select('c', QC.meta.categories, r.category, { empty: '—' }))), field(t('Severity'), inp('severity', select('s', [['minor', t('Minor')], ['major', t('Major')]], r.severity))),
    field(t('Responsible department'), inp('dept_code', select('d', deptOpts(), r.dept || '', { empty: '—' }))), field(t('Due date'), inp('due_date', h('input', { type: 'date', value: r.due_date || '' }))),
    field(t('Description'), inp('description', h('textarea', { rows: 4 }, r.description)), null, 'span3'));
  const sup = h('input', { value: r.supplier || '', maxlength: 120, list: 'supplier-list' }), part = h('input', { value: r.part_no || '', maxlength: 60, placeholder: 'LC-0001' }), phint = h('div', { class: 'hint' });
  if (mgr) {
    rows.push(field(t('Possible cause'), inp('possible_cause', h('input', { value: r.possible_cause || '', maxlength: 200, list: 'cause-list' }))), field(t('Failure mode code (FMEA)'), inp('fmea_code', h('input', { value: r.fmea_code || '', maxlength: 80, list: 'fmea-code-list', placeholder: 'G1 - Damaged' }))),
      field(t('Part no. (ERP)'), h('div', {}, inp('part_no', part), phint)), field(t('Supplier'), inp('supplier', sup)));
    api('GET', '/reports/suppliers').then(x => { const dl = h('datalist', { id: 'supplier-list' }, x.map(v => h('option', { value: v }))); sup.after(dl); }).catch(() => {});
    api('GET', '/reports/fmea-codes').then(x => { const dl = h('datalist', { id: 'fmea-code-list' }, x.map(v => h('option', { value: v }))); part.after(dl); }).catch(() => {});
    api('GET', '/dashboard/quality').then(d => { const dl = h('datalist', { id: 'cause-list' }, (d.by_cause || []).map(c => h('option', { value: c.cause }))); part.after(dl); }).catch(() => {});
    setTimeout(() => wirePartLookup(part, sup, phint), 0);
  }
  rows.push(field(t('Suggested fix'), inp('suggestion', h('textarea', { rows: 2 }, r.suggestion)), null, 'span2'), field(t('Person in charge'), inp('pic', h('input', { value: r.pic, maxlength: 120 }))), field(t('Est. rework (h)'), inp('est_rework_hrs', h('input', { type: 'number', min: 0, step: 0.5, value: r.est_rework_hrs ?? '' }))),
    field(t('Comment'), inp('comment', h('textarea', { rows: 2 }, r.comment)), null, 'span2'));
  if (mgr) rows.push(field(t('Repeat status'), inp('repeat_status', select('rs', [['New', 'New'], ['Repeat', 'Repeat']], r.repeat_status))), field(t('Repeat count'), inp('repeat_count', h('input', { type: 'number', min: 1, max: 999, value: r.repeat_count }))),
    field(t('QC verification required'), inp('requires_qc_verify', select('v', [['true', t('Required')], ['false', t('Not required')]], String(r.requires_qc_verify)))));
  const m = modal(`${t('Edit')} ${r.code || r.report_no}`, h('form', { class: 'form grid3' }, rows), { wide: true, actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: async () => {
    if ('requires_qc_verify' in ch) ch.requires_qc_verify = ch.requires_qc_verify === 'true';
    if (!Object.keys(ch).length) return m.close();
    try { await api('PUT', '/reports/' + r.id, { changes: ch }); m.close(); toast(t('Saved')); done(); } catch (e) { fail(e); } } }, t('Save'))] });
}


/* Tra mã part trên ERP (qua bot): hiện mô tả + nhà cung cấp, tự điền ô nhà cung cấp nếu đang trống */
function wirePartLookup(partInput, supInput, hint) {
  let seq = 0;
  const show = d => {
    if (!d.found) { hint.textContent = t('Part not found in ERP'); return; }
    hint.textContent = `ERP: ${d.description || '—'}${d.supplier ? ' · ' + t('Supplier') + ': ' + d.supplier : ''}${d.vendors && d.vendors.length > 1 ? ' (' + t('{n} suppliers used', { n: d.vendors.length }) + ')' : ''}`;
    if (d.supplier && supInput && !supInput.value.trim()) { supInput.value = d.supplier; supInput.dispatchEvent(new Event('change')); }
  };
  const run = async () => {
    const pn = partInput.value.trim().toUpperCase(), my = ++seq;
    hint.textContent = '';
    if (!/^[A-Z0-9][A-Z0-9._\/-]{1,58}$/.test(pn)) return;
    hint.textContent = t('Looking up in ERP…');
    for (let i = 0; i < 14; i++) {
      let d; try { d = await api('GET', '/parts/lookup?part_no=' + encodeURIComponent(pn)); } catch (e) { if (my === seq) hint.textContent = ''; return; }
      if (my !== seq) return;
      if (d.known) return show(d);
      await new Promise(r => setTimeout(r, 2500));
    }
    if (my === seq) hint.textContent = t('ERP has not answered yet — the supplier will be filled in automatically when it does');
  };
  partInput.addEventListener('change', run);
  if (partInput.value.trim()) run();
}
