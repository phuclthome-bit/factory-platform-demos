'use strict';
/* Tai nạn / sự cố: danh sách, hồ sơ điều tra (biểu mẫu Acme-HSE-AF-01 trực tuyến), hành động khắc phục theo thứ bậc kiểm soát, bài học kinh nghiệm. */
const HIER_L = ['Eliminate — remove the hazard', 'Substitute — a less hazardous method / material', 'Isolate or enclose — guard or barrier', 'Engineering controls — redesign process or equipment', 'Administrative controls — safe work practice, signage, training', 'PPE — the last barrier'];
/* Danh sách ô chọn của biểu mẫu Acme-HSE-AF-01 (đúng file Word) lấy từ backend: HSE.meta.form_opts — [khóa, tiếng Việt, tiếng Anh] */
const FO = () => HSE.meta.form_opts || { body: [], nature: [], mechanism: [], likelihood: [['Rất có thể ++', 'Very likely ++'], ['Có thể +', 'Likely +'], ['Ít có thể −', 'Unlikely −'], ['Rất ít có thể − −', 'Very unlikely − −']], severity: [['Tử vong / tàn tật', 'Kill or disable'], ['Nghỉ vài ngày', 'Several days off work'], ['Sơ cứu', 'First aid']] };   /* dự phòng khi backend cũ chưa có form_opts */
const LEGACY = { body_parts: { eye: 'eyes', arm: 'upper_arm', finger: 'hand', chest: 'trunk', abdomen: 'trunk', leg: 'lower_leg', multiple: 'general' },
  nature: { cut: 'cuts', bruise: 'abrasion', 'sprain / strain': 'sprain', puncture: 'cuts', inhalation: 'resp_irritation', 'electric shock': 'electric_shock', 'foreign body': 'foreign_body' },
  mechanism: { Machine: 'moving_objects', 'Hand tool': 'hit_object', 'Slip / trip / fall': 'slips', 'Fall from height': 'falling_objects', 'Struck by object': 'moving_objects', 'Caught in / between': 'other', Chemical: 'chemical_single', 'Manual handling': 'lifting', Electrical: 'electricity', 'Fire / heat': 'hot', Vehicle: 'moving_objects', Other: 'other' } };
const optsOf = (name) => FO()[name === 'body_parts' ? 'body' : name];
const normSel = (name, cur) => { const ok = new Set(optsOf(name).map(o => o[0])); return [...new Set((cur || []).map(v => ok.has(v) ? v : (LEGACY[name] || {})[v]).filter(Boolean))]; };
const optLabel = (o) => HSE.lang === 'vi' ? o[1] : o[2];
const selLabels = (name, cur) => normSel(name, cur).map(k => optLabel(optsOf(name).find(o => o[0] === k))).join(', ');
const HAZARDS = ['Slip/trip and fall', 'Machine', 'Pinch point', 'Drop object', 'Sharp material', 'Chemical', 'Fire', 'Cutting machine', 'Grinder', 'Wood router', 'Moving Object', 'Open hole', 'High pressure gas cylinder', 'Obstacle'];
const M6 = [['method', 'Method — SOPs, work instructions, process flow'], ['man', 'Man — knowledge, skills, training, supervision, PPE'], ['measurement', 'Measurement — KPIs, inspection results, calibration'], ['machine', 'Machine — guards, inspection, maintenance'], ['material', 'Material — sharp, hot, hard; storage, handling'], ['environment', 'Environment — lighting, noise, wet, weather, height']];
const lik2 = (a) => HSE.lang === 'vi' ? a[0] : a[1];
const riskOf = (r) => r && r.likelihood && r.severity ? +r.likelihood + +r.severity - 1 : null;
const riskBadge = (n) => n == null ? h('span', { class: 'muted', text: '—' }) : h('span', { class: 'risk r' + n, text: n });

function incFilters(q, apply) {
  const years = []; for (let y = new Date().getFullYear(); y >= 2024; y--) years.push([String(y), String(y)]);
  const f = { q: q.q || '', year: q.year || '', kind: q.kind || '', dept: q.dept || '', status: q.status || '' };
  const run = debounce(() => apply(f), 250);
  const inp = h('input', { class: 'grow', type: 'search', placeholder: t('Search code, hazard, person, location…'), value: f.q, 'aria-label': t('Search'), oninput: (e) => { f.q = e.target.value; run(); } });
  const sel = (k, opts, empty_) => { const s = select(k, opts, f[k], { empty: empty_, onchange: (e) => { f[k] = e.target.value; apply(f); } }); return s; };
  return h('div', { class: 'toolbar' }, inp, sel('year', years, t('All years')), sel('kind', Object.keys(KIND).map(k => [k, t(KIND[k][0])]), t('All types')), sel('dept', deptOpts(), t('All departments')), can('inc.view') ? sel('status', INC_ST.map(s => [s, t(INC_ST_L[s])]), t('All statuses')) : null);
}

HSE.pages.incidents = async function (view, r) {
  const sub = r.parts[1];
  if (sub === 'new') return incForm(view, null);
  if (sub && /^\d+$/.test(sub)) return r.parts[2] === 'edit' ? incForm(view, +sub) : incDetail(view, +sub);
  const full = can('inc.view');
  const filt = { q: '', year: r.query.year || String(new Date().getFullYear()), kind: r.query.kind || '', dept: r.query.dept || '', status: r.query.status || '' };
  const out = h('div', {});
  const load = async (f) => {
    mount(out, loading());
    const d = await api('GET', '/incidents' + qs({ q: f.q, year: f.year, kind: f.kind, dept: f.dept, status: f.status, limit: 500 }));
    const cols = [{ label: t('Code'), cls: 'nowrap', render: x => h('b', { text: x.code }) }, { label: t('Date'), cls: 'nowrap', render: x => fmtDate(x.date) }, { label: t('Dept'), render: x => deptName(x.dept) }, { label: t('Type'), render: x => kindPill(x.kind) },
      { label: t('Hazard'), render: x => x.hazard ? t(x.hazard) : '—' }, { label: t('What happened'), render: x => h('span', { class: 'small' }, T(x.consequence, { clip: 110 })) }];
    if (d.full) cols.push({ label: t('Person'), render: x => x.person ? `${x.person}${x.emp_code ? ' (' + x.emp_code + ')' : ''}` : '—' });
    cols.push({ label: t('Days lost'), cls: 'num', render: x => x.lost_days ? fmtN(x.lost_days, 1) : '—' });
    if (d.full) cols.push({ label: t('Status'), render: x => pill(t(INC_ST_L[x.status]), x.status === 'closed' ? 'ok' : x.status === 'reported' ? 'warn' : 'info') });
    const bar = trBar();
    mount(out, h('div', { class: 'tr-row' }, h('div', { class: 'muted small', text: t('{n} records', { n: d.total }) }), bar), d.items.length ? table(cols, d.items, { onrow: x => go('#/incidents/' + x.id), cls: 'stack' }) : empty(t('No incidents match')));
    autoTranslate(out, bar).catch(() => {});
  };
  const lessonsOnly = !full;
  mount(view, pageHead(t(lessonsOnly ? 'Lessons learned' : 'Incidents & investigations'), lessonsOnly ? t('Shared, anonymised lessons from past incidents') : t('Accidents, near misses and their investigations'),
    full ? h('a', { class: 'btn', href: `${API}/incidents/export.xlsx?year=${filt.year}`, download: true }, icon('download', 16), 'Excel') : null,
    can('inc.manage') ? h('a', { class: 'btn primary', href: '#/incidents/new' }, icon('plus', 16), t('Log incident')) : null),
    incFilters(filt, (f) => load(f).catch(fail)), out);
  await load(filt);
};

/* ───────── Chi tiết ───────── */
async function incDetail(view, id) {
  mount(view, loading());
  const i = await api('GET', '/incidents/' + id), f = i.form || {}, full = can('inc.view'), mgr = can('inc.manage');
  const reload = () => incDetail(view, id).catch(fail);
  const stepIdx = INC_ST.indexOf(i.status);
  const stepper = h('div', { class: 'stepper', role: 'list' }, INC_ST.map((s, k) => h('div', { class: 'st' + (k < stepIdx ? ' done' : k === stepIdx ? ' cur' : ''), role: 'listitem', style: mgr ? { cursor: 'pointer' } : {}, title: mgr ? t('Click to set status') : '', onclick: mgr ? async () => { if (s === i.status) return; if (s === 'closed' && !(await confirmBox(t('Close this investigation? Make sure all corrective actions are done.'), t('Close case')))) return; try { await api('PUT', '/incidents/' + id, { status: s }); toast(t('Status updated')); reload(); } catch (e) { fail(e); } } : null }, t(INC_ST_L[s]))));
  const acts = i.actions || [];
  const actTbl = acts.length ? table([{ label: t('Control level'), render: a => h('span', {}, h('span', { class: 'hier', style: { display: 'inline-flex', padding: '0', border: '0' } }, h('span', { class: 'lv', text: a.level })), ' ', t(HIER_L[a.level - 1]).split(' — ')[0]) }, { label: t('Action'), render: a => T(a.action) }, { label: t('By whom'), render: a => a.by_whom || '—' },
    { label: t('Due'), cls: 'nowrap', render: a => fmtDate(a.due_date) }, { label: t('Done'), cls: 'nowrap', render: a => a.done_at ? pill(fmtDate(a.done_at), 'ok') : (a.due_date && daysFrom(a.due_date) > 0 ? pill(t('Overdue'), 'bad') : pill(t('Open'), 'warn')) },
    ...(mgr ? [{ label: '', render: a => h('span', { class: 'nowrap' }, iconBtn('edit', t('Edit'), { onclick: () => actionModal(id, a, reload) }), iconBtn('trash', t('Delete'), { onclick: async () => { if (await confirmBox(t('Delete this action?'), t('Delete'), true)) { await api('DELETE', '/incidents/actions/' + a.id).catch(fail); reload(); } } })) }] : [])], acts) : empty(t('No corrective actions recorded yet'));
  const rb = f.risk_before, ra = f.risk_after, m6 = f.m6 || {};
  const sg = f.signatures || {};
  const atts = i.attachments || [];
  const head = pageHead(`${i.code}`, `${fmtDate(i.date)}${i.time ? ' · ' + i.time : ''} · ${deptName(i.dept)}${i.location ? ' · ' + i.location : ''}`,
    h('a', { class: 'btn', href: '#/incidents' }, '←', t('Back')),
    full ? h('button', { class: 'btn', onclick: () => openForm(id, i.code) }, icon('pdf', 16), t('Investigation form (PDF)')) : null,
    mgr ? h('a', { class: 'btn primary', href: `#/incidents/${id}/edit` }, icon('edit', 16), t('Edit')) : null,
    can('admin') ? h('button', { class: 'btn danger', onclick: async () => { if (await confirmBox(t('Delete {c} permanently?', { c: i.code }), t('Delete'), true)) { await api('DELETE', '/incidents/' + id).catch(fail); go('#/incidents'); } } }, icon('trash', 16)) : null);
  /* ── Hồ sơ vụ việc: bố cục bám sát biểu mẫu Acme-HSE-AF-01 (mục 1–8), thông tin dày, ít khoảng trắng ── */
  const val = (v) => (v == null || v === '' || v === '—' || String(v).trim() === '') ? null : v;
  const fg = (rows, cls = '') => { const r = rows.filter(x => val(x[1]) != null); return r.length ? h('div', { class: 'fg ' + cls }, r.map(([k, v, wide]) => h('div', { class: 'f' + (wide ? ' wide' : '') }, h('small', { text: t(k) }), h('span', {}, v)))) : null; };
  const cs = (n, title, body, extra, cls = '') => !body ? null : h('section', { class: 'cs ' + cls }, h('h4', {}, n ? h('span', { class: 'n', text: n }) : null, h('span', { text: t(title) }), extra || null), h('div', { class: 'cs-b' }, body));
  const chipGroup = (lbl, name, cur) => { const keys = normSel(name, cur); return h('div', { class: 'f' }, h('small', { text: t(lbl) }), keys.length ? h('div', { class: 'chips' }, keys.map(k => h('span', { class: 'chip-sel', text: optLabel(optsOf(name).find(o => o[0] === k)) }))) : h('span', { class: 'muted', text: '—' })); };
  const matrix = (b, a) => {  /* ma trận rủi ro 4×3 như trong phiếu: ô = khả năng + mức độ − 1; B = trước kiểm soát, A = sau kiểm soát */
    const L = FO().likelihood, Sv = FO().severity, vi = HSE.lang === 'vi', g = h('div', { class: 'rm' });
    g.append(h('div', { class: 'rm-h' }), ...Sv.map(x => h('div', { class: 'rm-h', text: vi ? x[0] : x[1] })));
    L.forEach((lk, ri) => {
      g.append(h('div', { class: 'rm-l', text: vi ? lk[0] : lk[1] }));
      Sv.forEach((_, ci) => {
        const rating = ri + 1 + ci + 1 - 1, here = (r) => r && +r.likelihood === ri + 1 && +r.severity === ci + 1;
        g.append(h('div', { class: 'rm-c r' + rating }, h('span', { class: 'rn', text: rating }), here(b) ? h('span', { class: 'mk b', title: t('Before controls'), text: 'B' }) : null, here(a) ? h('span', { class: 'mk a', title: t('After controls'), text: 'A' }) : null));
      });
    });
    return h('div', {}, g, h('div', { class: 'rm-key' }, h('span', { class: 'mk b', text: 'B' }), t('Before controls'), riskBadge(riskOf(b)), h('span', { class: 'mk a', text: 'A' }), t('After controls'), riskBadge(riskOf(a))), h('div', { class: 'muted small', text: t('Rating = likelihood + severity − 1. 1 = highest risk, 6 = lowest.') }));
  };
  const riskPanel = (b, a) => {  /* hai thẻ Trước / Sau kiểm soát: điểm, khả năng, mức độ, và mức giảm rủi ro */
    const L = FO().likelihood, Sv = FO().severity, vi = HSE.lang === 'vi', lab = (arr, k) => (arr[k - 1] || [])[vi ? 0 : 1] || '';
    const one = (title, r, cls) => h('div', { class: 'rp ' + cls }, h('small', { text: t(title) }), riskBadge(riskOf(r)), r ? h('div', { class: 'rp-d' }, h('span', { text: lab(L, +r.likelihood) }), h('span', { text: lab(Sv, +r.severity) })) : h('span', { class: 'muted', text: '—' }));
    const gain = riskOf(b) != null && riskOf(a) != null ? riskOf(a) - riskOf(b) : null;
    return h('div', { class: 'rp-col' }, one('Before controls', b, 'b'), h('div', { class: 'rp-arrow', text: '↓' }), one('After controls', a, 'a'), gain != null ? h('div', { class: 'rp-gain' + (gain > 0 ? ' up' : ''), text: gain > 0 ? t('Risk reduced by {n} levels', { n: gain }) : gain === 0 ? t('No change in risk level') : t('Risk increased by {n} levels', { n: -gain }) }) : null);
  };
  const who = full ? `${f.surname || ''} ${f.first_name || ''}`.trim() || i.person : '';
  const done = acts.filter(a => a.done_at).length;
  const hero = h('section', { class: 'case-hero' },
    h('div', { class: 'ch-top' }, kindPill(i.kind), i.hazard ? pill(t(i.hazard), 'gold') : null, i.lost_days ? pill(t('{n} days lost', { n: fmtN(i.lost_days, 1) }), 'bad') : null, i.lessons ? pill(t('Shared lesson'), 'ok') : null, h('span', { class: 'ch-form muted small', text: 'Acme-HSE-AF-01' })),
    full ? stepper : null,
    h('div', { class: 'facts' },
      [[t('Date / time'), `${fmtDate(i.date)}${i.time ? ' · ' + i.time : ''}`], i.location ? [t('Location'), T(i.location)] : null, [t('Department'), deptName(i.dept)], full ? [t('Person'), who ? `${who}${i.emp_code ? ' · ' + i.emp_code : ''}` : ''] : null,
        [t('Days lost'), i.lost_days ? fmtN(i.lost_days, 1) : '0'], full && (rb || ra) ? [t('Risk assessment'), h('span', { class: 'ch-risk' }, riskBadge(riskOf(rb)), h('span', { class: 'muted', text: '→' }), riskBadge(riskOf(ra)))] : null, [t('Corrective actions'), acts.length ? `${done} / ${acts.length} ${t('Done').toLowerCase()}` : '—']]
        .filter(Boolean).map(([k, v]) => h('div', { class: 'fact' }, h('small', { text: k }), h('b', {}, v)))),
    (i.consequence || f.what_happened) ? h('blockquote', { class: 'story' }, h('small', { text: t('What happened') }), h('p', {}, T(i.consequence || f.what_happened))) : null);
  const sig = (role, name, date) => h('div', { class: 'sig' + (name ? ' ok' : '') }, h('small', { text: t(role) }), name ? h('b', {}, h('span', { class: 'tick', text: '✓' }), name) : h('span', { class: 'muted', text: t('Pending signature') }), date ? h('span', { class: 'muted small', text: fmtDate(date) }) : null);
  const trb = trBar();
  const blocks = [head, trb, hero];
  if (full) {
    const injuryNote = f.other_note;
    const cell = (k, l) => { const v = val(m6[k]); const na = !v || /^n\/?a$/i.test(String(v).trim()); const full6 = t(l), [ttl, ...rest] = full6.split(' — '); return h('div', { class: 'm6' + (na ? ' na' : '') }, h('b', { class: 'l', text: k === 'machine' ? 'D' : k === 'material' ? 'E' : k === 'environment' ? 'F' : k === 'method' ? 'A' : k === 'man' ? 'B' : 'C' }), h('div', {}, h('div', { class: 'm6-t' }, ttl, rest.length ? h('small', { text: ' — ' + rest.join(' — ') }) : null), h('div', { class: 'm6-v' }, na ? t('Not applicable') : T(v)))); };
    blocks.push(
      h('div', { class: 'cs-row' },
        cs('1', 'Personal details', fg([['Name', who], ['Employee code', i.emp_code], ['Date of birth', f.dob ? fmtDate(f.dob) : ''], ['Gender', i.gender], ['Department', deptName(i.dept)]])),
        cs('2', 'Details of the accident', fg([['Date / time', `${fmtDate(i.date)} ${i.time || ''}`.trim()], ['Location', i.location], ['Reported to', `${f.reported_to || ''}${f.reported_title ? ' (' + f.reported_title + ')' : ''}`.trim()], ['Witness', f.witness === 'yes' ? (f.witness_name || t('Yes')) : (f.witness ? t('No') : '')], ['Reported late — why?', T(f.late_reason), true]]))),
      cs('3', 'Type, treatment & work status', fg([['What happened', (f.what_happened && f.what_happened !== i.consequence) ? T(f.what_happened) : '', true], ['Hazard', i.hazard ? t(i.hazard) : ''], ['First aider', f.first_aider], ['Treatment', T(f.treatment)], ['Ceased work', f.ceased_work === 'yes' ? `${t('Yes')} ${f.ceased_date ? fmtDate(f.ceased_date) : ''} ${f.ceased_time || ''}`.trim() : f.ceased_work ? t('No') : ''], ['Lost working days', i.lost_days ? fmtN(i.lost_days, 1) : ''], ['Return to work', (i.return_date || f.return_status) ? h('span', {}, i.return_date ? fmtDate(i.return_date) + ' ' : '', T(f.return_status)) : '']], 'cols3')),
      cs('4', 'Injury details', h('div', { class: 'fg cols3' }, chipGroup('Part of body', 'body_parts', f.body_parts), chipGroup('Nature of injury', 'nature', f.nature), chipGroup('Mechanism', 'mechanism', f.mechanism), injuryNote ? h('div', { class: 'f wide' }, h('small', { text: t('Note') }), T(injuryNote)) : null)),
      cs('5', 'Risk assessment (1 = highest … 6 = lowest)', (rb || ra) ? h('div', { class: 'risk-wrap' }, matrix(rb, ra), riskPanel(rb, ra)) : h('span', { class: 'muted', text: '—' })),
      cs('6', 'Investigation & analysis (6M)', h('div', {}, h('div', { class: 'm6-grid' }, M6.map(([k, l]) => cell(k, l))), val(f.root_cause || i.cause) ? h('div', { class: 'rootc' }, h('small', { text: t('Root cause / conclusion') }), h('p', {}, T(f.root_cause || i.cause))) : null)));
  } else {
    blocks.push(cs('', 'Cause & lessons', fg([['Hazard', i.hazard ? t(i.hazard) : ''], ['Cause', T(i.cause), true], ['Control measures', T(i.control), true]])));
  }
  blocks.push(cs(full ? '7' : '', 'Corrective actions (hierarchy of controls)', h('div', {}, actTbl, mgr ? h('button', { class: 'btn sm', style: { marginTop: '10px' }, onclick: () => actionModal(id, null, reload) }, icon('plus', 14), t('Add action')) : null), acts.length ? h('span', { class: 'cs-x', text: `${done} / ${acts.length}` }) : null));
  const photoBody = h('div', {}, atts.length ? photoStrip(atts, mgr ? async (a) => { if (await confirmBox(t('Delete this file?'), t('Delete'), true)) { await api('DELETE', '/attachments/' + a.id).catch(fail); reload(); } } : null) : h('div', { class: 'muted', text: t('No photos or files') }));
  if (mgr) { const up = fileInput('file'); photoBody.append(h('div', { style: { marginTop: '10px' } }, up, h('button', { class: 'btn sm', style: { marginTop: '6px' }, onclick: async () => { try { const n = await uploadFiles('incident', id, up.querySelector('input')); if (n) { toast(t('Uploaded')); reload(); } } catch (e) { fail(e); } } }, icon('plus', 14), t('Upload')))); }
  const sigBlock = full ? cs('8', 'Investigation & sign-off', h('div', { class: 'sigs' }, sig('Investigation conducted by', f.investigator, null), sig('Supervisor / Foreman / Team Leader', (sg.supervisor || {}).name, (sg.supervisor || {}).date), sig('HSE Committee', (sg.committee || {}).name, (sg.committee || {}).date), sig('Production Manager', (sg.manager || {}).name, (sg.manager || {}).date))) : null;
  const lessonBox = mgr ? h('label', { class: 'check cs-lesson' }, h('input', { type: 'checkbox', checked: i.lessons, onchange: async (e) => { try { await api('PUT', '/incidents/' + id, { lessons: e.target.checked }); toast(t('Saved')); } catch (er) { fail(er); e.target.checked = !e.target.checked; } } }), t('Share as an anonymised lesson with all staff (name and employee code are never shown)')) : null;
  blocks.push(h('div', { class: 'cs-row start' + (sigBlock ? '' : ' one') }, h('div', { class: 'cs-stack' }, sigBlock, lessonBox), cs('', 'Photos & attachments', photoBody, atts.length ? h('span', { class: 'cs-x', text: String(atts.length) }) : null)));
  mount(view, ...blocks.filter(Boolean));
  autoTranslate(view, trb).catch(() => {});
}
function actionModal(iid, a, done) {
  const form = h('form', {}, field(t('Control level'), select('level', HIER_L.map((l, k) => [String(k + 1), `${k + 1}. ${t(l)}`]), String(a ? a.level : 5))), field(t('Action to be taken'), h('textarea', { name: 'action', rows: 3, required: true, value: a ? a.action : '' })),
    h('div', { class: 'row' }, field(t('By whom'), h('input', { name: 'by_whom', value: a ? a.by_whom : '' })), field(t('Due date'), h('input', { type: 'date', name: 'due_date', value: a && a.due_date || '' })), field(t('Done on'), h('input', { type: 'date', name: 'done_at', value: a && a.done_at || '' }))));
  const m = modal(a ? t('Edit action') : t('Add action'), form, { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: () => form.requestSubmit() }, t('Save'))] });
  form.addEventListener('submit', async (e) => { e.preventDefault(); const b = { level: +val(form, 'level'), action: val(form, 'action'), by_whom: val(form, 'by_whom'), due_date: val(form, 'due_date') || null, done_at: val(form, 'done_at') || null }; try { await api(a ? 'PUT' : 'POST', a ? '/incidents/actions/' + a.id : `/incidents/${iid}/actions`, b); m.close(); toast(t('Saved')); done(); } catch (er) { fail(er); } });
}

/* ───────── Biểu mẫu thêm / sửa ───────── */
async function incForm(view, id) {
  if (!can('inc.manage')) return mount(view, empty(t('Your role has no access to this page')));
  const i = id ? await api('GET', '/incidents/' + id) : { date: today(), kind: 'first_aid', dept: '', status: 'reported', form: {} };
  const f = Object.assign({ risk_before: {}, risk_after: {}, m6: {}, signatures: {} }, i.form || {});
  const risk = { before: Object.assign({}, f.risk_before), after: Object.assign({}, f.risk_after) };
  const I = (name, v, extra = {}) => h('input', Object.assign({ name, value: v == null ? '' : v }, extra));
  const T = (name, v, rows = 3) => h('textarea', { name, rows, value: v || '' });
  const checks = (name, cur) => { const sel = normSel(name, cur); return h('div', { class: 'checks' }, optsOf(name).map(o => h('label', { class: 'check' }, h('input', { type: 'checkbox', name, value: o[0], checked: sel.includes(o[0]) }), optLabel(o)))); };
  const yn = (name, cur) => select(name, [['yes', t('Yes')], ['no', t('No')]], cur || '', { empty: '—' });
  const riskGrid = (key) => {
    const g = h('div', { class: 'risk-grid' });
    const draw = () => {
      clear(g);
      g.append(h('div', {})); FO().severity.forEach(s => g.append(h('div', { class: 'small muted', style: { textAlign: 'center' }, text: lik2(s) })));
      FO().likelihood.forEach((l, li) => { g.append(h('div', { class: 'small', style: { alignSelf: 'center' }, text: lik2(l) })); FO().severity.forEach((s, si) => { const n = (li + 1) + (si + 1) - 1; const sel = +risk[key].likelihood === li + 1 && +risk[key].severity === si + 1; g.append(h('div', { class: 'rc r' + n + (sel ? ' sel' : ''), role: 'button', tabindex: 0, 'aria-label': `${lik2(l)} / ${lik2(s)} = ${n}`, onclick: () => { risk[key] = { likelihood: li + 1, severity: si + 1 }; draw(); }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); risk[key] = { likelihood: li + 1, severity: si + 1 }; draw(); } } }, n)); }); });
    };
    draw(); return g;
  };
  const sect = (n, title, ...body) => h('div', { class: 'sect' }, h('h4', {}, h('b', { text: n + ' ' }), t(title)), h('div', { style: { padding: '12px 16px' } }, body));
  const sg = f.signatures || {};
  const dl = h('datalist', { id: 'hazards' }, HAZARDS.map(x => h('option', { value: x })));
  const photos = fileInput('file', { multiple: true, accept: 'image/*,.pdf,.doc,.docx' });
  const form = h('form', { class: 'inc-form', autocomplete: 'off' }, dl,
    sect('1.', 'Personal details', h('div', { class: 'row' }, field(t('Surname'), I('surname', f.surname)), field(t('First name'), I('first_name', f.first_name)), field(t('Employee code'), I('emp_code', i.emp_code)), field(t('Date of birth'), I('dob', f.dob, { type: 'date' })),
      field(t('Gender'), select('gender', [['F', t('Female')], ['M', t('Male')]], (i.gender || '').toUpperCase().slice(0, 1), { empty: '—' })), field(t('Department'), select('dept', deptOpts(), i.dept || '', { empty: '—' })))),
    sect('2.', 'Details of the accident', h('div', { class: 'row' }, field(t('Date'), I('date', i.date, { type: 'date', required: true, max: today() })), field(t('Time'), I('time', i.time || f.time, { type: 'time' })), field(t('Location'), I('location', i.location))),
      h('div', { class: 'row' }, field(t('Reported to'), I('reported_to', f.reported_to)), field(t('Position'), I('reported_title', f.reported_title)), field(t('Reported late — why?'), I('late_reason', f.late_reason))), h('div', { class: 'row' }, field(t('Witness'), yn('witness', f.witness)), field(t('Witness name'), I('witness_name', f.witness_name)))),
    sect('3.', 'Type, treatment & work status', h('div', { class: 'row' }, field(t('Type'), select('kind', Object.keys(KIND).map(k => [k, t(KIND[k][0])]), i.kind)), field(t('Hazard'), I('hazard', i.hazard, { list: 'hazards' })), field(t('Days lost'), I('lost_days', i.lost_days || '', { type: 'number', min: 0, step: '0.5' }))),
      field(t('What happened'), T('what_happened', f.what_happened || i.consequence, 4)), h('div', { class: 'row' }, field(t('First aider'), I('first_aider', f.first_aider)), field(t('Treatment'), I('treatment', f.treatment))),
      h('div', { class: 'row' }, field(t('Ceased work'), yn('ceased_work', f.ceased_work)), field(t('Date'), I('ceased_date', f.ceased_date, { type: 'date' })), field(t('Time'), I('ceased_time', f.ceased_time, { type: 'time' })), field(t('Return to work date'), I('return_date', i.return_date, { type: 'date' })), field(t('Return status'), I('return_status', f.return_status)))),
    sect('4.', 'Injury details', field(t('Part of body'), checks('body_parts', f.body_parts)), field(t('Nature of injury'), checks('nature', f.nature)), field(t('Mechanism'), checks('mechanism', f.mechanism))),
    sect('5.', 'Risk assessment', h('div', { class: 'hint', text: t('Rating = likelihood + severity − 1. 1 = highest risk, 6 = lowest.') }), h('div', { class: 'grid g2' }, h('div', {}, h('h4', { text: t('Before controls') }), riskGrid('before')), h('div', {}, h('h4', { text: t('After controls') }), riskGrid('after')))),
    sect('6.', 'Investigation & analysis (6M)', M6.map(([k, l]) => field(t(l), T('m6_' + k, (f.m6 || {})[k], 2))), field(t('Root cause / conclusion'), T('root_cause', f.root_cause || i.cause, 4)), field(t('Control measures (summary)'), T('control', i.control, 2))),
    sect('8.', 'Investigation & sign-off', h('div', { class: 'row' }, field(t('Investigation conducted by'), I('investigator', f.investigator))),
      h('div', { class: 'row' }, field(t('Supervisor / Foreman / Team Leader'), I('sg_supervisor', (sg.supervisor || {}).name)), field(t('Date'), I('sg_supervisor_date', (sg.supervisor || {}).date, { type: 'date' })), field(t('HSE Committee'), I('sg_committee', (sg.committee || {}).name)), field(t('Date'), I('sg_committee_date', (sg.committee || {}).date, { type: 'date' }))),
      h('div', { class: 'row' }, field(t('Production Manager'), I('sg_manager', (sg.manager || {}).name)), field(t('Date'), I('sg_manager_date', (sg.manager || {}).date, { type: 'date' })), field(t('Status'), select('status', INC_ST.map(s => [s, t(INC_ST_L[s])]), i.status))),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'lessons', checked: !!i.lessons }), t('Share as an anonymised lesson with all staff'))),
    sect('', 'Photos & attachments', photos, id ? h('div', { class: 'hint', text: t('Existing files are managed on the incident page.') }) : null),
    h('div', { class: 'row' }, h('button', { class: 'btn primary lg', type: 'submit' }, t(id ? 'Save changes' : 'Create incident')), h('a', { class: 'btn lg', href: id ? '#/incidents/' + id : '#/incidents' }, t('Cancel'))));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const g = (n) => val(form, n), many = (n) => [...form.querySelectorAll(`input[name="${n}"]:checked`)].map(x => x.value);
    const sgn = (k) => ({ name: g('sg_' + k), date: g('sg_' + k + '_date') });
    const m6o = {}; M6.forEach(([k]) => { m6o[k] = g('m6_' + k); });
    const body = { date: g('date'), time: g('time'), dept: g('dept'), location: g('location'), emp_code: g('emp_code'), person: `${g('surname')} ${g('first_name')}`.trim(), gender: g('gender'), kind: g('kind'), hazard: g('hazard'), lost_days: g('lost_days') ? +g('lost_days') : 0,
      return_date: g('return_date') || null, consequence: g('what_happened'), cause: g('root_cause'), control: g('control'), status: g('status'), lessons: form.elements.lessons.checked,
      form: { surname: g('surname'), first_name: g('first_name'), dob: g('dob'), time: g('time'), location: g('location'), reported_to: g('reported_to'), reported_title: g('reported_title'), late_reason: g('late_reason'), witness: g('witness'), witness_name: g('witness_name'), what_happened: g('what_happened'), first_aider: g('first_aider'), treatment: g('treatment'),
        ceased_work: g('ceased_work'), ceased_date: g('ceased_date'), ceased_time: g('ceased_time'), return_status: g('return_status'), body_parts: many('body_parts'), nature: many('nature'), mechanism: many('mechanism'), risk_before: risk.before, risk_after: risk.after, m6: m6o, root_cause: g('root_cause'), investigator: g('investigator'),
        signatures: { supervisor: sgn('supervisor'), committee: sgn('committee'), manager: sgn('manager') } } };
    const btn = form.querySelector('button[type=submit]'); btn.disabled = true;
    try {
      const saved = await api(id ? 'PUT' : 'POST', id ? '/incidents/' + id : '/incidents', body);
      try { await uploadFiles('incident', saved.id, photos.querySelector('input')); } catch (er) { fail(er); }
      toast(t('Saved')); go('#/incidents/' + saved.id);
    } catch (er) { fail(er); btn.disabled = false; }
  });
  mount(view, pageHead(t(id ? 'Edit incident' : 'Log an incident'), id ? i.code : t('Online version of form Acme-HSE-AF-01'), h('a', { class: 'btn', href: id ? '#/incidents/' + id : '#/incidents' }, '←', t('Back'))), form);
}

/* Biên bản điều tra (PDF) song ngữ VI→EN; nội dung tự do được Gemini dịch sang ngôn ngữ chọn (mặc định = ngôn ngữ đang dùng) */
function openForm(id, code) {
  let cur = HSE.lang;
  const frame = h('iframe', { class: 'pdf-frame', title: code });
  const seg = h('div', { class: 'lang-seg', role: 'group' });
  const load = () => { frame.src = `${API}/incidents/${id}/pdf?lang=${cur}`; clear(seg); ['vi', 'en'].forEach(l => seg.append(h('button', { type: 'button', class: 'seg' + (cur === l ? ' on' : ''), onclick: () => { cur = l; load(); } }, l === 'vi' ? 'Tiếng Việt' : 'English'))); };
  const m = modal(code, h('div', {}, h('div', { class: 'row', style: { alignItems: 'center', marginBottom: '8px' } }, h('span', { class: 'small muted', text: t('Report language — free-text content is auto-translated (Gemini); labels are always bilingual VI / EN.') }), seg), frame), { wide: true, actions: [h('a', { class: 'btn', href: '#', onclick: (e) => { e.preventDefault(); window.open(`${API}/incidents/${id}/pdf?lang=${cur}`, '_blank', 'noopener'); } }, t('Open in new tab')), h('button', { class: 'btn primary', onclick: () => m.close() }, t('Close'))] });
  load();
}
