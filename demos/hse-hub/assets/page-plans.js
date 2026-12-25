'use strict';
/* Kế hoạch năm (HSE + Bảo trì: hạng mục, trạng thái, tháng thực hiện, ngân sách) và kế hoạch tháng (công việc theo từng người). */
const PRIO_L = { mandatory: ['Mandatory', 'bad'], urgent: ['Urgent', 'warn'], better: ['Better to have', 'info'], requested: ['Requested', 'gold'] };
const FREQ_L = { '': '—', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', bimonthly: 'Every 2 months', quarterly: 'Quarterly', semiannual: 'Every 6 months', yearly: 'Yearly' };
const itemTitle = (p) => bi(p, 'title') || '';
const itemBody = (p, over = {}) => Object.assign({ plan: p.plan, year: p.year, section: p.section, group_no: p.group_no, level: p.level, title_en: p.title_en, title_vi: p.title_vi, detail: p.detail, status: p.status, priority: p.priority, owner: p.owner, budget: p.budget, actual: p.actual, note: p.note, months: p.months, frequency: p.frequency }, over);
const monthChips = (ms) => h('span', { class: 'mchips', title: ms.map(m => mFull(m)).join(', ') }, mLbl().map((l, i) => h('i', { class: ms.includes(i + 1) ? 'on' : '', text: ms.includes(i + 1) ? String(i + 1) : '' })));

HSE.pages.plans = async function (view, r) {
  const st = { plan: r.query.plan || (can('plan.manage') || !can('plan.maint') ? 'hse' : 'maint'), year: +r.query.year || HSE.meta.plan_year, q: '', status: '' };
  const draw = async () => {
    mount(view, loading());
    const d = await api('GET', `/plans/yearly?plan=${st.plan}&year=${st.year}`), pr = d.progress, ed = d.can_edit;
    const reload = () => draw().catch(fail);
    const items = d.items.filter(p => (!st.status || p.status === st.status) && (!st.q || (p.title_en + ' ' + p.title_vi + ' ' + p.detail + ' ' + p.owner).toLowerCase().includes(st.q.toLowerCase())));
    const statusSel = (p) => { const s = select('status', Object.keys(PLAN_ST).map(k => [k, t(PLAN_ST[k][0])]), p.status); s.classList.add('st-sel'); s.style.width = '136px'; s.addEventListener('change', async () => { try { await api('PUT', '/plans/yearly/' + p.id, itemBody(p, { status: s.value })); toast(t('Status updated')); reload(); } catch (e) { fail(e); } }); return s; };
    const rows = []; let sec = null;
    items.forEach(p => { if (p.section !== sec) { sec = p.section; rows.push({ __section: t(sec || 'General') }); } rows.push(p); });
    const cols = [{ label: '#', cls: 'nowrap', render: p => p.level ? '' : String(p.group_no || '') },
      { label: t('Item'), render: p => h('div', { style: p.level ? { paddingLeft: '18px' } : {} }, h('b', biP(p, 'title')), p.detail ? h('div', { class: 'small muted', text: p.detail, tx: 160 }) : null) },
      { label: t('Owner'), render: p => p.owner || '—' }, ...(st.plan === 'hse' ? [{ label: t('Priority'), render: p => pill(t((PRIO_L[p.priority] || [p.priority])[0]), (PRIO_L[p.priority] || [0, ''])[1]) }] : [{ label: t('Frequency'), render: p => p.level ? t(FREQ_L[p.frequency] || p.frequency) : '' }]),
      { label: t('Months'), render: p => monthChips(p.months) }, { label: t('Status'), render: p => (p.level === 0 && st.plan === 'maint') ? '' : (ed ? statusSel(p) : planPill(p.status)) },
      ...(st.plan === 'hse' ? [{ label: t('Budget'), cls: 'num', render: p => p.budget ? fmtVND(p.budget) : '—' }, { label: t('Actual'), cls: 'num', render: p => p.actual ? fmtVND(p.actual) : '—' }] : []),
      ...(ed ? [{ label: '', render: p => h('span', { class: 'nowrap' }, iconBtn('edit', t('Edit'), { onclick: () => itemModal(p, st, reload) }), iconBtn('trash', t('Delete'), { onclick: async () => { if (await confirmBox(t('Delete “{x}”?', { x: itemTitle(p) }), t('Delete'), true)) { await api('DELETE', '/plans/yearly/' + p.id).catch(fail); reload(); } } })) }] : [])];
    const stats = Object.keys(PLAN_ST).filter(k => pr.by_status[k]).map(k => h('button', { class: 'chip', style: { border: '0', cursor: 'pointer', fontWeight: st.status === k ? '800' : '500' }, onclick: () => { st.status = st.status === k ? '' : k; reload(); } }, `${t(PLAN_ST[k][0])} · ${pr.by_status[k]}`));
    const years = d.years.map(y => [String(y), String(y)]);
    mount(view, pageHead(t('Yearly plan') + ' ' + st.year, t('HSE & Maintenance — status, schedule and budget of every item'), select('year', years, String(st.year), { onchange: (e) => { st.year = +e.target.value; reload(); } }),
      h('a', { class: 'btn', href: `${API}/plans/yearly/export.xlsx?plan=${st.plan}&year=${st.year}`, download: true }, icon('download', 16), 'Excel'), ed ? h('button', { class: 'btn primary', onclick: () => itemModal(null, st, reload) }, icon('plus', 16), t('Add item')) : null),
      tabs([['hse', t('HSE plan')], ['maint', t('Maintenance plan')]], st.plan, (k) => { st.plan = k; st.status = ''; reload(); }),
      card(null, h('div', {}, h('div', { class: 'row', style: { alignItems: 'center' } }, ring(pr.total ? pr.pct / 100 : null, { size: 84 }), h('div', { style: { flex: '1 1 260px' } }, h('b', { text: t('{a} of {b} items complete', { a: pr.by_status.complete || 0, b: pr.total }) }), h('div', { class: 'progress ' + (pr.pct >= 80 ? 'ok' : pr.pct >= 40 ? '' : 'warn'), style: { margin: '8px 0' } }, h('i', { style: { width: pr.pct + '%' } })), h('div', {}, stats)),
        st.plan === 'hse' && pr.budget ? h('div', {}, h('div', { class: 'muted small', text: t('Budget / actual') }), h('b', { text: `${fmtVND(pr.budget)} / ${fmtVND(pr.actual)}` })) : null))),
      h('div', { class: 'toolbar' }, h('input', { class: 'grow', type: 'search', placeholder: t('Search items, owners…'), 'aria-label': t('Search'), value: st.q, oninput: debounce((e) => { st.q = e.target.value; reload(); }, 300) })),
      rows.length ? table(cols, rows, { cls: 'plan-tbl' }) : empty(t('No plan items for {y}', { y: st.year }), ed ? t('Use “Add item” to start the plan.') : ''));
    const si = $('input[type=search]', view); if (si && st.q) { si.focus(); si.setSelectionRange(st.q.length, st.q.length); }
  };
  await draw();
};

function itemModal(p, st, done) {
  const maint = st.plan === 'maint';
  const monthBox = h('div', { class: 'checks' }, mLbl().map((l, i) => h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'months', value: String(i + 1), checked: p ? p.months.includes(i + 1) : false }), l)));
  const form = h('form', {}, h('div', { class: 'row' }, field(t('Section'), h('input', { name: 'section', value: p ? p.section : '', placeholder: maint ? t('e.g. Compressors') : t('e.g. Safety') })), field(t('Level'), select('level', [['0', t(maint ? 'Equipment group' : 'Item')], ['1', t('Sub-task')]], p ? String(p.level) : (maint ? '1' : '0')))),
    field(t('Title (English)'), h('input', { name: 'title_en', maxlength: 500, value: p ? p.title_en : '' })), field(t('Title (Tiếng Việt)'), h('input', { name: 'title_vi', maxlength: 500, value: p ? p.title_vi : '' })), field(t('Details'), h('textarea', { name: 'detail', rows: 3, value: p ? p.detail : '' })),
    h('div', { class: 'row' }, field(t('Status'), select('status', Object.keys(PLAN_ST).map(k => [k, t(PLAN_ST[k][0])]), p ? p.status : 'on_hold')), field(t('Priority'), select('priority', Object.keys(PRIO_L).map(k => [k, t(PRIO_L[k][0])]), p ? p.priority : 'mandatory')), field(t('Owner'), h('input', { name: 'owner', value: p ? p.owner : '' })), maint ? field(t('Frequency'), select('frequency', Object.keys(FREQ_L).map(k => [k, t(FREQ_L[k])]), p ? p.frequency : '')) : null),
    field(t('Months'), monthBox), !maint ? h('div', { class: 'row' }, field(t('Budget (VND)'), h('input', { type: 'number', min: 0, name: 'budget', value: p && p.budget != null ? p.budget : '' })), field(t('Actual (VND)'), h('input', { type: 'number', min: 0, name: 'actual', value: p && p.actual != null ? p.actual : '' }))) : null,
    field(t('Note'), h('input', { name: 'note', maxlength: 600, value: p ? p.note : '' })));
  const m = modal(p ? t('Edit plan item') : t('Add plan item'), form, { wide: true, actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: () => form.requestSubmit() }, t('Save'))] });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const num = (n) => val(form, n) === '' ? null : +val(form, n);
    const body = { plan: st.plan, year: st.year, section: val(form, 'section'), group_no: p ? p.group_no : 0, level: +val(form, 'level'), title_en: val(form, 'title_en'), title_vi: val(form, 'title_vi'), detail: val(form, 'detail'), status: val(form, 'status'), priority: val(form, 'priority'), owner: val(form, 'owner'),
      budget: maint ? (p ? p.budget : null) : num('budget'), actual: maint ? (p ? p.actual : null) : num('actual'), note: val(form, 'note'), months: [...form.querySelectorAll('input[name=months]:checked')].map(x => +x.value), frequency: maint ? val(form, 'frequency') : (p ? p.frequency : '') };
    try { await api(p ? 'PUT' : 'POST', p ? '/plans/yearly/' + p.id : '/plans/yearly', body); m.close(); toast(t('Saved')); done(); } catch (er) { fail(er); }
  });
}

/* ───────── Kế hoạch tháng ───────── */
HSE.pages.monthly = async function (view, r) {
  const now = new Date();
  const st = { year: +r.query.year || now.getFullYear(), month: +r.query.month || now.getMonth() + 1, team: '' };
  const draw = async () => {
    mount(view, loading());
    const d = await api('GET', `/plans/monthly?year=${st.year}&month=${st.month}`), reload = () => draw().catch(fail);
    const canTeam = (tm) => tm === 'hse' ? d.can_hse : d.can_maint, anyEdit = d.can_hse || d.can_maint;
    const years = [...new Set([...d.available.map(a => a.year), st.year])].sort();
    const tasks = d.tasks.filter(x => !st.team || x.team === st.team);
    const groups = []; const idx = {};
    tasks.forEach(x => { const k = x.team + '|' + x.person; if (!(k in idx)) { idx[k] = groups.length; groups.push({ person: x.person, position: x.position, team: x.team, tasks: [] }); } groups[idx[k]].tasks.push(x); });
    const has = new Set(d.available.map(a => a.year + '-' + a.month));
    const people = groups.length ? h('div', { class: 'grid g2' }, groups.map(g => card(null, h('div', { class: 'person' }, h('div', { class: 'person-h' }, personAvatar(g.person), h('div', {}, h('b', { text: g.person }), h('small', { text: g.position || '' })), h('span', { style: { marginLeft: 'auto' } }, teamPill(g.team))),
      g.tasks.map((x, k) => h('div', { class: 'task' }, h('span', { class: 'n', text: String(k + 1) }), h('div', { class: 'tx' }, h('div', { text: HSE.lang === 'vi' ? (x.vi || x.en) : (x.en || x.vi), tx: !(HSE.lang === 'vi' ? x.vi : x.en) }), x.detail ? h('div', { class: 'd', text: x.detail, tx: 1 }) : null), canTeam(x.team) ? h('span', { class: 'nowrap' }, iconBtn('edit', t('Edit'), { onclick: () => taskModal(st, x, reload) }), iconBtn('trash', t('Delete'), { onclick: async () => { if (await confirmBox(t('Delete this task?'), t('Delete'), true)) { await api('DELETE', '/plans/monthly/tasks/' + x.id).catch(fail); reload(); } } })) : null)),
      canTeam(g.team) ? h('button', { class: 'btn sm', style: { marginTop: '8px' }, onclick: () => taskModal(st, { person: g.person, position: g.position, team: g.team }, reload, true) }, icon('plus', 14), t('Add task')) : null)))) : empty(d.exists ? t('No tasks for this selection') : t('No plan for this month yet'), anyEdit ? t('Add tasks or copy last month’s plan.') : '');
    const copyBtn = anyEdit ? h('button', { class: 'btn', onclick: () => copyModal(st, d, reload) }, icon('plus', 16), t('Copy from another month')) : null;
    mount(view, pageHead(t('Monthly plan'), t('Who does what this month — HSE and Maintenance teams'),
      h('button', { class: 'icon-btn', 'aria-label': t('Previous month'), onclick: () => { st.month--; if (st.month < 1) { st.month = 12; st.year--; } reload(); } }, '‹'), select('month', mLbl().map((l, i) => [String(i + 1), (has.has(st.year + '-' + (i + 1)) ? '● ' : '') + mFull(i + 1)]), String(st.month), { onchange: (e) => { st.month = +e.target.value; reload(); } }),
      select('year', years.map(y => [String(y), String(y)]), String(st.year), { onchange: (e) => { st.year = +e.target.value; reload(); } }), h('button', { class: 'icon-btn', 'aria-label': t('Next month'), onclick: () => { st.month++; if (st.month > 12) { st.month = 1; st.year++; } reload(); } }, '›')),
      h('div', { class: 'toolbar' }, segCtl([['', t('All')], ['hse', 'HSE'], ['maint', t('Maintenance')]], st.team, (k) => { st.team = k; reload(); }), h('span', { class: 'grow' }), copyBtn,
        anyEdit ? h('button', { class: 'btn', onclick: () => taskModal(st, { team: d.can_hse ? 'hse' : 'maint' }, reload, true) }, icon('plus', 16), t('Add task')) : null, d.exists ? h('button', { class: 'btn primary', onclick: () => openPdf(`${API}/plans/monthly/pdf${qs({ year: st.year, month: st.month, team: st.team, lang: HSE.lang, inline: 1 })}`, t('Monthly plan') + ` ${st.month}/${st.year}`) }, icon('pdf', 16), 'PDF') : null),
      d.note ? h('div', { class: 'brief', text: d.note, tx: 1 }) : null, people);
  };
  await draw();
};

function taskModal(st, x, done, isNew) {
  const newOne = isNew || !x.id;
  const form = h('form', {}, h('div', { class: 'row' }, field(t('Person'), h('input', { name: 'person', required: true, value: x.person || '' })), field(t('Position'), h('input', { name: 'position', value: x.position || '' })), field(t('Team'), select('team', [['hse', 'HSE'], ['maint', t('Maintenance')]], x.team || 'hse'))),
    field(t('Task (English)'), h('input', { name: 'en', maxlength: 300, value: x.en || '' })), field(t('Task (Tiếng Việt)'), h('input', { name: 'vi', maxlength: 300, value: x.vi || '' })), field(t('Details'), h('textarea', { name: 'detail', rows: 3, value: x.detail || '' })));
  const m = modal(newOne ? t('Add task') : t('Edit task'), form, { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: () => form.requestSubmit() }, t('Save'))] });
  form.addEventListener('submit', async (e) => { e.preventDefault(); const b = { year: st.year, month: st.month, team: val(form, 'team'), person: val(form, 'person'), position: val(form, 'position'), en: val(form, 'en'), vi: val(form, 'vi'), detail: val(form, 'detail') }; try { await api(newOne ? 'POST' : 'PUT', newOne ? '/plans/monthly/tasks' : '/plans/monthly/tasks/' + x.id, b); m.close(); toast(t('Saved')); done(); } catch (er) { fail(er); } });
}
function copyModal(st, d, done) {
  const prev = new Date(st.year, st.month - 2, 1);
  const src = d.available.filter(a => !(a.year === st.year && a.month === st.month));
  if (!src.length) return toast(t('No other month has a plan yet'), 'err');
  const def = src.find(a => a.year === prev.getFullYear() && a.month === prev.getMonth() + 1) || src[src.length - 1];
  const form = h('form', {}, field(t('Copy from'), select('src', src.map(a => [`${a.year}-${a.month}`, `${mFull(a.month)} ${a.year}`]), `${def.year}-${def.month}`)),
    field(t('Teams to copy'), h('div', { class: 'checks' }, [['hse', 'HSE', d.can_hse], ['maint', t('Maintenance'), d.can_maint]].filter(x => x[2]).map(([k, l]) => h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'teams', value: k, checked: true }), l)))),
    h('div', { class: 'brief', text: t('This replaces the selected teams’ tasks in {m} {y}.', { m: mFull(st.month), y: st.year }) }));
  const m = modal(t('Copy plan'), form, { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: () => form.requestSubmit() }, t('Copy'))] });
  form.addEventListener('submit', async (e) => { e.preventDefault(); const [fy, fm] = val(form, 'src').split('-').map(Number); const teams = [...form.querySelectorAll('input[name=teams]:checked')].map(x => x.value); if (!teams.length) return;
    if (d.tasks.length && !(await confirmBox(t('Existing tasks of the selected teams in this month will be replaced. Continue?'), t('Copy'), true))) return;
    try { const r = await api('POST', '/plans/monthly/copy', { from_year: fy, from_month: fm, to_year: st.year, to_month: st.month, teams }); m.close(); toast(t('{n} tasks copied', { n: r.copied })); done(); } catch (er) { fail(er); } });
}

/* Ảnh người trong kế hoạch tháng: lấy từ HR (ghép theo tên); chưa có ảnh thì hiện chữ cái đầu */
function personAvatar(name) {
  const letter = h('span', { class: 'u-av', 'aria-hidden': 'true', text: (name || '?').trim().slice(0, 1).toUpperCase() });
  const img = h('img', { class: 'u-av', alt: '', loading: 'lazy', src: API + '/plans/monthly/avatar?name=' + encodeURIComponent(name) });
  img.addEventListener('error', () => img.replaceWith(letter));
  return img;
}
