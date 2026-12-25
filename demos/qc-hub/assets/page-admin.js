'use strict';
/* ───────────────────────── Quản trị ───────────────────────── */
const ROLE_L = { admin: 'Administrator', doc_controller: 'Document controller', qc: 'QC', dept: 'Department user', viewer: 'Viewer' };
QC.pages.admin = async function (root, route) {
  const S = QC.state.admin = Object.assign({ tab: 'users' }, QC.state.admin || {}, route.query.tab ? { tab: route.query.tab } : {});
  const body = h('div', {});
  const items = [['users', t('Users & roles')], ['departments', t('Departments')], ['models', t('Models')], ['settings', t('Settings')], ['import', t('Import')], ['sources', t('Folders & scan')], ['audit', t('Audit log')], ['email', t('Email queue')]];
  const draw = () => { mount(root, h('div', { class: 'page-h' }, h('div', {}, h('h1', { text: t('Administration') }))), tabs(items, S.tab, k => { S.tab = k; draw(); }), body); ADM[S.tab](body); };
  const canQc = QC.me.role === 'admin';
  if (!canQc) return mount(root, empty(t('No access')));
  draw();
};
const ADM = {};

ADM.users = async function (body) {
  mount(body, loading());
  try {
    const rows = await api('GET', '/admin/users');
    const deps = deptOpts();
    const upd = async (u, ch) => { try { await api('PUT', '/admin/users/' + u.id, ch); toast(t('Saved')); ADM.users(body); } catch (e) { fail(e); ADM.users(body); } };
    const addBtn = h('button', { class: 'btn primary', onclick: () => {
      const f = h('form', { class: 'form' }, field('Email', h('input', { name: 'email', type: 'email', required: true })), field(t('Name'), h('input', { name: 'name' })), field(t('Role'), select('role', Object.entries(ROLE_L).map(([k, v]) => [k, t(v)]), 'viewer')), field(t('Department'), select('department', deps, '', { empty: '—' }), t('Required for “Department user”')));
      const m = modal(t('Add user'), f, { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: async () => { if (!f.reportValidity()) return; try { await api('POST', '/admin/users', Object.fromEntries(new FormData(f))); m.close(); toast(t('Saved')); ADM.users(body); } catch (e) { fail(e); } } }, t('Add'))] }); } }, '+ ' + t('Add user'));
    mount(body, h('div', { class: 'filters' }, addBtn, h('span', { class: 'muted small', text: t('People who sign in with Microsoft 365 for the first time become “Viewer” automatically (change this in Settings).') })),
      table([{ label: t('User'), render: u => h('div', {}, h('b', { text: u.name }), ' ', u.pending ? pill(t('Pending approval'), 'warn') : null, h('div', { class: 'muted small', text: u.email }), u.pending ? h('button', { class: 'btn sm primary', onclick: () => upd(u, { active: true }) }, t('Approve access')) : null) },
        { label: t('Role'), render: u => { const s = select('role', Object.entries(ROLE_L).map(([k, v]) => [k, t(v)]), u.role); s.addEventListener('change', () => upd(u, { role: s.value })); return s; } },
        { label: t('Department'), render: u => { const s = select('department', deps, u.department || '', { empty: '—' }); s.addEventListener('change', () => upd(u, { department: s.value })); return s; } },
        { label: t('Last sign-in'), render: u => u.last_login ? fmtDateTime(u.last_login) : '—' }, { label: t('Active'), render: u => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: u.active, onchange: e => upd(u, { active: e.target.checked }) }), u.active ? t('Active') : t('Locked')) }], rows));
  } catch (e) { mount(body, empty(e.message)); }
};

ADM.departments = async function (body) {
  mount(body, loading());
  try {
    const rows = await api('GET', '/admin/departments');
    const edit = (d) => {
      const f = h('form', { class: 'form' }, field(t('Code'), h('input', { name: 'code', value: d ? d.code : '', required: true, maxlength: 30, readonly: !!d }), t('Letters, digits and _')), field(t('Name'), h('input', { name: 'name', value: d ? d.name : '', required: true })),
        field(t('Notification emails'), h('input', { name: 'emails', value: d ? d.emails : '' }), t('Shared mailbox(s), comma separated. Users with the “Department user” role get notices as well.')), field(t('Active'), select('active', [['true', t('Active')], ['false', t('Inactive')]], d ? String(d.active) : 'true')));
      const m = modal(d ? d.name : t('New department'), f, { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: async () => { if (!f.reportValidity()) return; const o = Object.fromEntries(new FormData(f)); o.active = o.active === 'true'; try { await api('PUT', '/admin/departments', o); m.close(); await refreshMeta(); toast(t('Saved')); ADM.departments(body); } catch (e) { fail(e); } } }, t('Save'))] });
    };
    mount(body, h('div', { class: 'filters' }, h('button', { class: 'btn primary', onclick: () => edit(null) }, '+ ' + t('New department'))), table([{ label: t('Code'), render: d => h('b', { text: d.code }) }, { label: t('Name'), render: d => d.name }, { label: t('Notification emails'), render: d => d.emails || '—' }, { label: t('Active'), render: d => d.active ? '✓' : '—' }], rows, { onrow: edit }));
  } catch (e) { mount(body, empty(e.message)); }
};

ADM.models = async function (body) {
  mount(body, loading());
  try {
    const rows = await api('GET', '/admin/models');
    const edit = (d) => {
      const f = h('form', { class: 'form' }, field(t('Code'), h('input', { name: 'code', value: d ? d.code : '', required: true, maxlength: 30, readonly: !!d })), field(t('Name'), h('input', { name: 'name', value: d ? d.name : '' })),
        field(t('Aliases'), h('input', { name: 'aliases', value: d ? d.aliases : '' }), t('Names used in server folder / file names (e.g. 1370, AM1370, Acme Marine1370). Used to recognise the model when indexing.')),
        field(t('Document folder'), h('input', { name: 'folder_path', value: d ? d.folder_path : '' }), t('Reference path on the file server (shown to users with a copy button)')), field(t('Sort order'), h('input', { name: 'sort', type: 'number', value: d ? d.sort : 100 })), field(t('Active'), select('active', [['true', t('Active')], ['false', t('Inactive')]], d ? String(d.active) : 'true')));
      const m = modal(d ? d.code : t('New model'), f, { wide: true, actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: async () => { if (!f.reportValidity()) return; const o = Object.fromEntries(new FormData(f)); o.active = o.active === 'true'; o.sort = +o.sort || 100; try { await api('PUT', '/admin/models', o); m.close(); await refreshMeta(); toast(t('Saved')); ADM.models(body); } catch (e) { fail(e); } } }, t('Save'))] });
    };
    mount(body, h('div', { class: 'filters' }, h('button', { class: 'btn primary', onclick: () => edit(null) }, '+ ' + t('New model')), h('span', { class: 'muted small', text: t('Add a model here and it appears in every filter (expandable).') })),
      table([{ label: t('Code'), render: d => h('b', { text: d.code }) }, { label: t('Name'), render: d => d.name }, { label: t('Aliases'), render: d => d.aliases }, { label: t('Document folder'), cls: 'wide', render: d => h('code', { class: 'small', text: d.folder_path || '—' }) }, { label: t('Active'), render: d => d.active ? '✓' : '—' }], rows, { onrow: edit }));
  } catch (e) { mount(body, empty(e.message)); }
};

ADM.settings = async function (body) {
  mount(body, loading());
  try {
    const s = await api('GET', '/admin/settings');
    const lines = (k) => h('textarea', { rows: 6, 'data-k': k }, (s[k] || []).join('\n'));
    const num0 = (k) => h('input', { type: 'number', min: 0, max: 365, value: s[k], 'data-k': k, 'data-t': 'n' });
    const num = (k) => h('input', { type: 'number', min: 0, max: 365, value: s[k], 'data-k': k, 'data-t': 'n' });
    const bool = (k) => select(k, [['true', t('Yes')], ['false', t('No')]], String(s[k]));
    const f = h('form', { class: 'form grid2' },
      field(t('New sign-ins get role'), select('default_role', [['viewer', t('Viewer (everyone in the company)')], ['none', t('None — only users added by an admin')]], s.default_role), t('Controls who can enter the hub at all')),
      field(t('Document review cycle (months)'), num0('doc_review_months'), t('0 = off. Documents show up in Document Control → Periodic review this many months after their effective date or last review.')), field(t('Read-acknowledgement window (days)'), num0('ack_window_days'), t('A new revision must be acknowledged within this many days of its effective date (0 = off).')),
      field(t('Team leaders who must acknowledge'), h('textarea', { rows: 3, 'data-k': 'ack_emails' }, (s.ack_emails || []).join('\n')), t('One email per line. They get a banner and a Monday reminder for every new revision.'), 'span2'),
      field(t('Auto-open CAPA when a defect appears on N boats'), num0('capa_auto_boats'), t('Same model + category + position on at least this many boats. 0 = off. Runs daily and from the CAPA page.')), field(t('CAPA effectiveness check (days after closing)'), num0('capa_effect_days'), t('0 = no reminder.')), field(t('Auto-raise FMEA Occurrence'), h('select', { name: 'fmea_auto_occ' }, h('option', { value: 'true', selected: !!s.fmea_auto_occ }, t('Yes')), h('option', { value: 'false', selected: !s.fmea_auto_occ }, t('No'))), t('Daily; only raises, never lowers; only FMEA rows that have an FMEA code.')), field(t('FMEA counting window (days)'), num0('fmea_occ_window_days')),
      field(t('Rework cost per hour'), h('input', { type: 'number', step: '0.01', min: 0, value: s.rework_rate_per_hour, 'data-k': 'rework_rate_per_hour', 'data-t': 'n' }), t('Used to turn estimated rework hours into money (0 = hours only).')), field(t('Currency'), h('input', { value: s.currency, maxlength: 8, 'data-k': 'currency' })),
      field(t('Import Daily patrol Excel sheets from drive Q:'), bool('patrol_import'), t('Turn OFF once QC enters defects directly in the hub / via Zalo, so there is a single source of truth.')), field(t('Allow uploader to approve own revision'), bool('self_approve_docs'), t('Off = a second document controller must approve (recommended)')),
      field(t('Default due days — minor'), num('due_days_minor')), field(t('Default due days — major'), num('due_days_major')),
      field(t('Minor reports need QC verification'), bool('qc_verify_minor'), t('Major reports always need QC verification')), field(t('Reminders enabled'), bool('reminders_enabled')),
      field(t('Remind again after (days)'), num('reminder_interval_days')), field(t('Remind if not acknowledged after (days)'), num('unack_remind_days')),
      field(t('Auto-approved email domains (one per line)'), lines('auto_domains'), t('People with an email in these domains get Viewer access automatically on first sign-in; any other email waits for admin approval.')), field(t('Issue categories (one per line)'), lines('categories')), field(t('Stages (one per line)'), lines('stages')), field(t('Document types (one per line)'), lines('doc_types')), field(t('Required boat-file groups (one per line)'), lines('boat_required')),
      field(t('Boat number pattern (regex)'), h('input', { value: s.boat_regex, 'data-k': 'boat_regex' }), t('Used to find the hull number in folder / file names. Default matches SC653.')), field(t('Report form code'), h('input', { value: s.report_form_code, 'data-k': 'report_form_code' }), t('Printed in the PDF footer; {model} is replaced.')));
    mount(body, h('div', { class: 'card' }, f, h('button', { class: 'btn primary', onclick: async () => {
      const o = {};
      $$('[data-k]', f).forEach(el => { const k = el.dataset.k; o[k] = ['categories', 'stages', 'doc_types', 'boat_required', 'ack_emails'].includes(k) ? el.value.split('\n').map(x => x.trim()).filter(Boolean) : el.dataset.t === 'n' ? +el.value : el.value.trim(); });
      ['default_role', 'self_approve_docs', 'qc_verify_minor', 'reminders_enabled', 'patrol_import', 'fmea_auto_occ'].forEach(k => { const el = f.elements[k]; o[k] = k === 'default_role' ? el.value : el.value === 'true'; });
      try { await api('PUT', '/admin/settings', o); await refreshMeta(); toast(t('Saved')); } catch (e) { fail(e); } } }, t('Save settings'))));
  } catch (e) { mount(body, empty(e.message)); }
};

ADM.import = function (body) {
  const f = h('form', { class: 'form' }, field(t('Model'), select('model_code', modelOpts(), QC.meta.models[0] && QC.meta.models[0].code), t('The Excel template has no model column — pick the model this workbook belongs to.')), field(t('Excel file'), fileInput('file', { multiple: false, accept: '.xlsx' }), t('The existing “Quality Feedback Report” workbook (first sheet). Photos embedded in the PHOTO column are imported too. Re-importing the same rows is safe — duplicates are skipped.')));
  const out = h('div', {});
  const run = async (dry) => {
    if (!f.elements.file.files[0]) return toast(t('Choose a file'), 'err');
    const fd = new FormData(f); fd.set('dry_run', dry ? '1' : '0'); mount(out, loading());
    try { const r = await api('POST', '/reports/import', fd); mount(out, h('div', { class: 'callout' }, dry ? t('Preview: {n} new rows would be imported.', { n: r.to_import || 0 }) : t('Imported {n} reports ({p} photos).', { n: r.imported || 0, p: r.photos || 0 }), ` ${t('Duplicates')}: ${r.duplicate || 0} · ${t('Skipped')}: ${r.skipped || 0}`, r.new_departments.length ? h('div', { text: t('New departments created: {d}', { d: r.new_departments.join(', ') }) }) : null), r.sample.length ? table([{ label: t('Row'), render: x => x.row }, { label: t('Date'), render: x => x.date }, { label: t('Boat'), render: x => x.boat }, { label: t('Dept'), render: x => x.dept }, { label: t('Status'), render: x => x.status }, { label: t('Issue'), render: x => x.description }], r.sample) : null); } catch (e) { mount(out, empty(e.message)); }
  };
  mount(body, h('div', { class: 'card' }, h('h3', { text: t('Import Quality Feedback Reports from Excel') }), f, h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => run(true) }, t('Preview')), h('button', { class: 'btn primary', onclick: () => run(false) }, t('Import'))), out),
    h('div', { class: 'card' }, h('h3', { text: 'FMEA' }), h('p', { class: 'muted', text: t('FMEA items are imported from the FMEA register page.') }), h('a', { class: 'btn', href: '#/fmea' }, t('Open FMEA register'))));
};

ADM.sources = async function (body) {
  mount(body, loading());
  try {
    const st = await api('GET', '/sources/status');
    const hrs = st.scanned_at ? (Date.now() - new Date(st.scanned_at).getTime()) / 3600000 : null;
    const counts = (k) => { const c = st[k].counts; return t('{n} files indexed', { n: st[k].total }) + ` — ${t('matched')}: ${c.ok || 0}, ${t('partial')}: ${c.partial || 0}, ${t('unmatched')}: ${c.unparsed || 0}`; };
    mount(body, h('div', { class: 'cards' },
      h('div', { class: 'card' }, h('h3', { text: t('Catalog from the QA/QC PC') }), !st.available ? h('p', { class: 'muted', text: t('Nothing received yet. The QA/QC PC pushes qc-index/, qc-docs/ and qc-dashboard/ every hour.') }) : h('div', {},
        h('p', {}, hrs != null && hrs > 6 ? pill(t('Stale (> 6 h) — is the QA/QC PC on?'), 'bad') : pill(t('Up to date'), 'ok'), ' ', st.running ? pill(t('Loading…'), 'warn') : null),
        st.scanned_at ? h('p', { text: t('Scanned on the PC at {t}', { t: fmtDateTime(st.scanned_at) }) }) : null, st.synced_at ? h('p', { class: 'muted small', text: t('Loaded into the hub at {t}', { t: fmtDateTime(st.synced_at) }) }) : null,
        st.error ? h('p', { class: 'err', text: st.error }) : null,
        h('div', { class: 'btns' }, h('button', { class: 'btn primary', onclick: async () => { try { await api('POST', '/sources/scan'); toast(t('Scan started')); setTimeout(() => ADM.sources(body), 2500); } catch (e) { fail(e); } } }, '⟳ ' + t('Reload catalog now')),))),
      h('div', { class: 'card' }, h('h3', { text: t('Boat files') }), h('p', { text: counts('boatfile') }), h('a', { class: 'btn', href: '#/boats' }, t('Review boats'))),
      h('div', { class: 'card' }, h('h3', { text: t('Boat photos') }), h('p', { text: counts('photo') }), h('a', { class: 'btn', href: '#/photos?unparsed=1' }, t('Review unmatched'))),
      h('div', { class: 'card' }, h('h3', { text: t('Daily patrol reports') }), h('p', { text: t('{n} reports imported from the Daily patrol workbooks', { n: st.patrol.reports }) }),
        st.patrol.running ? h('p', {}, pill(t('Loading…'), 'warn')) : null, st.patrol.error ? h('p', { class: 'err', text: st.patrol.error }) : null,
        h('ul', { class: 'plain small' }, Object.entries(st.patrol.files || {}).map(([n, r]) => h('li', { text: typeof r === 'string' ? `${n}: ${r}` : `${n}: +${r.imported || 0} / ${t('updated')} ${r.updated || 0}` }))),
        h('a', { class: 'btn', href: '#/dashboard' }, t('Open the dashboard'))),
      h('div', { class: 'card' }, h('h3', { text: t('Q: document library') }), h('p', { text: t('{n} documents, {m} with a copy on the server', { n: st.library.total, m: st.library.with_file }) }), h('p', { class: 'muted small', text: t('{n} files in qc-docs/', { n: st.drop.docs_files }) }))),
      h('div', { class: 'card' }, h('h3', { text: t('How files are recognised') }), h('ul', { class: 'plain' },
        h('li', { text: t('Model and boat number come from the QA/QC PC scan of the Final-inspection folders (model folder + “SC nnn” folder). New models are added automatically under Admin → Models.') }),
        h('li', { text: t('Category: keywords in the file name (checklist, test/commissioning, handover, report); “Comment list” from the folder type; photos by folder type.') }), h('li', { text: t('Date: photo date from the file name / date folder, otherwise the file modified date.') }),
        h('li', { text: t('Anything that cannot be matched is listed as “Needs attention” so QC can tag it by hand; manual tags survive every refresh.') }))));
  } catch (e) { mount(body, empty(e.message)); }
};

ADM.audit = async function (body) {
  mount(body, loading());
  try {
    const rows = await api('GET', '/admin/audit?limit=300');
    mount(body, table([{ label: t('Time'), render: a => fmtDateTime(a.at) }, { label: t('User'), render: a => a.actor }, { label: t('Action'), render: a => h('code', { text: a.action }) }, { label: t('Object'), render: a => `${a.entity} ${a.entity_id}` }, { label: t('Detail'), cls: 'wide', render: a => a.detail }, { label: 'IP', render: a => a.ip }], rows));
  } catch (e) { mount(body, empty(e.message)); }
};

ADM.email = async function (body) {
  mount(body, loading());
  try {
    const o = await api('GET', '/admin/outbox');
    mount(body, h('div', { class: 'card' }, h('p', {}, o.configured ? pill(t('Email relay configured'), 'ok') : pill(t('Email relay NOT configured — messages stay queued'), 'bad'), ` ${t('Queued')}: ${o.counts.queued} · ${t('Sent')}: ${o.counts.sent} · ${t('Failed')}: ${o.counts.failed}`),
      o.counts.failed ? h('button', { class: 'btn', onclick: async () => { await api('POST', '/admin/outbox/retry'); ADM.email(body); } }, t('Retry failed')) : null),
      table([{ label: t('Time'), render: r => fmtDateTime(r.at) }, { label: t('To'), render: r => r.to }, { label: t('Subject'), cls: 'wide', render: r => r.subject }, { label: t('Status'), render: r => pill(r.status, r.status === 'sent' ? 'ok' : r.status === 'failed' ? 'bad' : 'warn') }, { label: t('Error'), render: r => r.error || '' }], o.items));
  } catch (e) { mount(body, empty(e.message)); }
};
