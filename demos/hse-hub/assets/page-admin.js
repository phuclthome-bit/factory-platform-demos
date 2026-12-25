'use strict';
/* Quản trị: người dùng & vai trò, bộ phận (số người — mẫu số cho tỷ lệ tai nạn / 100 người), cài đặt chỉ tiêu, nhật ký kiểm toán, hàng đợi email. */
const ROLE_DESC = { admin: 'Everything, including users and settings', hse: 'HSE officers — incidents, plans, policies, issues, authority reports, KPI entry', maint: 'Maintenance team — maintenance plan & activities, site reports', manager: 'Managers — read everything incl. incident detail and reports', viewer: 'All staff — dashboard, plans, policies, lessons learned, report hazards' };

HSE.pages.admin = async function (view, r) {
  const st = { tab: r.query.tab || 'users' };
  const body = h('div', {});
  const tabsBox = h('div', {});
  const draw = () => {
    mount(tabsBox, tabs([['users', t('Users & roles')], ['depts', t('Departments')], ['settings', t('Targets & settings')], ['audit', t('Audit log')], ['outbox', t('Email queue')]], st.tab, (k) => { st.tab = k; draw(); }));
    mount(body, loading());
    ({ users: adminUsers, depts: adminDepts, settings: adminSettings, audit: adminAudit, outbox: adminOutbox })[st.tab](body).catch(e => mount(body, empty(e.message)));
  };
  mount(view, pageHead(t('Administration'), t('Access, targets and system settings')), tabsBox, body);
  draw();
};

async function adminUsers(box) {
  const d = await api('GET', '/admin/users'), reload = () => adminUsers(box).catch(fail);
  const pending = d.items.filter(u => u.pending);
  const roleSel = (u) => { const s = select('role', d.roles.map(x => [x, t(ROLE_L[x] || x)]), u.role); s.style.width = '150px'; s.addEventListener('change', async () => { try { await api('PUT', '/admin/users/' + u.id, { name: u.name, role: s.value, department: u.department, active: u.active }); toast(t('Saved')); reload(); } catch (e) { fail(e); reload(); } }); return s; };
  mount(box, pending.length ? h('div', { class: 'brief', text: t('{n} account(s) waiting for approval — activate them below.', { n: pending.length }) }) : null,
    h('div', { class: 'toolbar' }, h('span', { class: 'grow' }), h('button', { class: 'btn primary', onclick: () => userModal(null, d, reload) }, icon('plus', 16), t('Add user'))),
    table([{ label: t('Name'), render: u => h('div', {}, h('b', { text: u.name }), h('div', { class: 'small muted', text: u.email })) }, { label: t('Role'), render: roleSel }, { label: t('Department'), render: u => deptName(u.department) }, { label: t('Last sign-in'), render: u => u.last_login_at ? fmtDateTime(u.last_login_at) : '—' },
      { label: t('Status'), render: u => u.pending ? pill(t('Pending approval'), 'warn') : u.active ? pill(t('Active'), 'ok') : pill(t('Locked'), 'bad') }, { label: '', render: u => h('span', { class: 'nowrap' }, u.pending ? h('button', { class: 'btn sm gold', onclick: async () => { try { await api('PUT', '/admin/users/' + u.id, { name: u.name, role: u.role, department: u.department, active: true }); toast(t('Approved')); reload(); } catch (e) { fail(e); } } }, t('Approve')) : null, iconBtn('edit', t('Edit'), { onclick: () => userModal(u, d, reload) })) }], d.items),
    card(t('What each role can do'), h('dl', { class: 'kv' }, d.roles.flatMap(x => [h('dt', { text: t(ROLE_L[x] || x) }), h('dd', { text: t(ROLE_DESC[x]) })]))));
}
function userModal(u, d, done) {
  const form = h('form', {}, field('Email', h('input', { name: 'email', type: 'email', required: !u, value: u ? u.email : '', disabled: !!u, placeholder: 'name@example.com' })), field(t('Name'), h('input', { name: 'name', value: u ? u.name : '' })),
    h('div', { class: 'row' }, field(t('Role'), select('role', d.roles.map(x => [x, t(ROLE_L[x] || x)]), u ? u.role : 'viewer')), field(t('Department'), select('department', deptOpts(), u ? u.department || '' : '', { empty: '—' }))),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'active', checked: u ? u.active : true }), t('Active')));
  const m = modal(u ? t('Edit user') : t('Add user'), form, { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: () => form.requestSubmit() }, t('Save'))] });
  form.addEventListener('submit', async (e) => { e.preventDefault(); const b = { email: u ? undefined : val(form, 'email'), name: val(form, 'name'), role: val(form, 'role'), department: val(form, 'department') || null, active: form.elements.active.checked }; try { await api(u ? 'PUT' : 'POST', u ? '/admin/users/' + u.id : '/admin/users', b); m.close(); toast(t('Saved')); done(); } catch (er) { fail(er); } });
}

async function adminDepts(box) {
  const d = await api('GET', '/admin/departments'), reload = () => adminDepts(box).catch(fail);
  const put = async (x, over) => { try { await api('PUT', '/admin/departments', Object.assign({ code: x.code, name: x.name, headcount: x.headcount, emails: x.emails, active: x.active }, over)); toast(t('Saved')); await refreshMeta(); reload(); } catch (e) { fail(e); } };
  mount(box, h('div', { class: 'brief', text: t('Staff counts are the denominator of “cases per 100 staff” on the dashboard. Keep them current.') }),
    table([{ label: t('Code'), render: x => x.code }, { label: t('Name'), render: x => x.name }, { label: t('Staff'), cls: 'num', render: x => { const i = h('input', { type: 'number', min: 0, value: x.headcount, style: { width: '84px', textAlign: 'right' }, 'aria-label': x.code }); i.addEventListener('change', () => put(x, { headcount: +i.value || 0 })); return i; } },
      { label: t('Active'), render: x => h('input', { type: 'checkbox', checked: x.active, 'aria-label': t('Active'), onchange: (e) => put(x, { active: e.target.checked }) }) }], d.items),
    h('div', { class: 'toolbar' }, h('button', { class: 'btn', onclick: () => { const form = h('form', {}, h('div', { class: 'row' }, field(t('Code'), h('input', { name: 'code', required: true, maxlength: 40 })), field(t('Name'), h('input', { name: 'name', required: true })), field(t('Staff'), h('input', { name: 'headcount', type: 'number', min: 0, value: 0 })))); const m = modal(t('Add department'), form, { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: () => form.requestSubmit() }, t('Save'))] }); form.addEventListener('submit', async (e) => { e.preventDefault(); await put({ emails: '', active: true }, { code: val(form, 'code'), name: val(form, 'name'), headcount: +val(form, 'headcount') || 0 }); m.close(); }); } }, icon('plus', 16), t('Add department'))));
}

async function adminSettings(box) {
  const s = await api('GET', '/admin/settings');
  const save = async (key, value) => { try { await api('PUT', '/admin/settings', { key, value }); toast(t('Saved')); if (['plan_year', 'factories', 'activity_categories'].includes(key)) await refreshMeta(); } catch (e) { fail(e); } };
  const num = (key, label, hint, o = {}) => { const i = h('input', Object.assign({ type: 'number', step: 'any', value: o.pct ? Math.round(s[key] * 1000) / 10 : s[key] }, o.attrs || {})); i.addEventListener('change', () => save(key, o.pct ? Math.round(+i.value * 10) / 1000 : +i.value)); return field(label, i, hint); };
  const list = (key, label, hint) => { const i = h('input', { value: (s[key] || []).join(', ') }); i.addEventListener('change', () => save(key, i.value.split(',').map(x => x.trim()).filter(Boolean))); return field(label, i, hint); };
  const bl = h('div', { class: 'row' }, ...[0, 1].map(k => { const i = h('input', { type: 'number', step: 'any', value: s.backlog_healthy[k], 'aria-label': k ? 'max' : 'min' }); i.addEventListener('change', () => { const v = [...s.backlog_healthy]; v[k] = +i.value; s.backlog_healthy = v; save('backlog_healthy', v); }); return field(k ? t('Healthy backlog max (weeks)') : t('Healthy backlog min (weeks)'), i); }));
  const roles = h('div', { class: 'checks' }, ['hse', 'manager', 'admin', 'maint'].map(x => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: (s.notify_incident_roles || []).includes(x), onchange: () => { const v = [...box.querySelectorAll('input[name=nr]:checked')].map(c => c.value); save('notify_incident_roles', v); }, name: 'nr', value: x }), t(ROLE_L[x] || x))));
  const rc = s.report_company || {};
  const rcField = (k, label, num_) => { const i = h('input', { value: rc[k] == null ? '' : rc[k], type: num_ ? 'number' : 'text' }); i.addEventListener('change', () => { rc[k] = num_ ? +i.value || 0 : i.value; save('report_company', rc); }); return field(label, i); };
  mount(box, h('div', { class: 'grid g2' },
    card(t('Safety targets'), h('div', {}, num('lti_target_days', t('Days-without-LTI target')), num('compliance_target', t('Compliance target (%)'), '', { pct: true }), bl)),
    card(t('System'), h('div', {}, num('plan_year', t('Current plan year')), num('remind_days', t('Remind about due items (days ahead)')), h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.reminders_enabled, onchange: (e) => save('reminders_enabled', e.target.checked) }), t('Send the daily reminder digest')),
      field(t('Notify on new incident'), roles), list('auto_domains', t('Auto-provision domains'), t('Staff from these email domains are added as pending viewers on first sign-in.')), field(t('Default role for new sign-ins'), select('default_role', [['viewer', t('Staff (pending approval)')], ['none', t('No self-registration')]], s.default_role, { onchange: (e) => save('default_role', e.target.value) })), list('factories', t('Factories / sites')), list('activity_categories', t('Activity categories')))),
    card(t('Company details for authority reports'), h('div', {}, rcField('name', t('Company name')), rcField('address', t('Address')), h('div', { class: 'row' }, rcField('workers', t('Employees'), true), rcField('female', t('Female employees'), true)), rcField('payroll', t('Payroll / note'))))));
}

async function adminAudit(box) {
  const d = await api('GET', '/admin/audit?limit=300');
  mount(box, table([{ label: t('When'), cls: 'nowrap', render: a => fmtDateTime(a.at) }, { label: t('Who'), render: a => a.actor }, { label: t('Action'), render: a => h('b', { text: a.action }) }, { label: t('Item'), render: a => `${a.entity} ${a.entity_id}` }, { label: t('Detail'), render: a => h('span', { class: 'small', text: a.detail }) }, { label: 'IP', render: a => h('span', { class: 'small muted', text: a.ip }) }], d.items));
}
async function adminOutbox(box) {
  const d = await api('GET', '/admin/outbox');
  mount(box, h('div', { class: 'brief', text: d.configured ? t('Email relay is configured. {n} message(s) queued.', { n: d.queued }) : t('Email relay is not configured — messages stay in the queue and in-app notifications still work.') }),
    d.items.length ? table([{ label: t('When'), cls: 'nowrap', render: a => fmtDateTime(a.at) }, { label: t('To'), render: a => a.to }, { label: t('Subject'), render: a => a.subject }, { label: t('Status'), render: a => pill(a.status, a.status === 'sent' ? 'ok' : a.status === 'failed' ? 'bad' : 'warn') }, { label: t('Error'), render: a => h('span', { class: 'small', text: a.error || '' }) }], d.items) : empty(t('No emails yet')));
}
