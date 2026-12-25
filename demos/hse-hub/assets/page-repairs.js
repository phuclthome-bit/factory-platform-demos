/* HSE Hub — Maintenance: phiếu sửa tool. Bộ phận sản xuất tạo phiếu (tìm tool trong ERP), đội bảo trì nhận → sửa → bàn giao; Kanban + danh sách + Zalo. */
'use strict';
const REP_COLS = ['new', 'accepted', 'repairing', 'waiting_part', 'done', 'returned'];
const REP_L = { new: 'New', accepted: 'Accepted', repairing: 'Repairing', waiting_part: 'Waiting for part', done: 'Repaired — collect', returned: 'Handed back', cancelled: 'Cancelled' };
const REP_TRACK = ['new', 'accepted', 'repairing', 'done', 'returned'];
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const hoursSince = (iso) => iso ? Math.max(0, (Date.now() - new Date(iso).getTime()) / 36e5) : 0;
const ageTxt = (hr) => hr < 1 ? t('<1h') : hr < 48 ? Math.round(hr) + 'h' : Math.round(hr / 24) + t('d');
const repAvatar = (name) => h('span', { class: 'rp-av', title: name || '', 'aria-hidden': 'true', text: (name || '?').trim().slice(0, 1).toUpperCase() });
/* nội dung một dòng nhật ký: trạng thái / hỗ trợ / sửa hiển thị theo ngôn ngữ đang chọn; bình luận và mô tả hư hỏng do người dùng gõ → tự dịch */
function evBody(e) {
  const box = { style: { whiteSpace: 'pre-wrap' } };
  if (e.kind === 'support') return h('div', box, '🤝 ' + t('Offered to help'));
  if (e.kind === 'edit') return h('div', box, t('Edited the request'));
  if (e.kind === 'reminder') return h('div', box, '⏰ ' + t('Reminder sent to the maintenance team — still unclaimed after') + ' ' + (e.text || '24') + 'h');
  if (e.kind === 'status') {
    const m = /^(\w+)>(\w+)(?:\n([\s\S]*))?$/.exec(e.text || '');
    if (m) return h('div', box, h('b', { text: `${t(REP_L[m[1]] || m[1])} → ${t(REP_L[m[2]] || m[2])}` }), m[3] ? h('div', { text: m[3], tx: 1 }) : null);
  }
  return h('div', Object.assign({ text: e.text }, box, e.kind === 'comment' || e.kind === 'created' ? { tx: 1 } : {}));
}
const repStPill = (s) => h('span', { class: 'pill rp-pill s-' + s, text: t(REP_L[s] || s) });

HSE.pages.repairs = async function (view, route) {
  const st = { q: '', mine: false, dept: '', mode: window.matchMedia('(max-width: 760px)').matches ? 'list' : 'board', scope: 'recent' };
  let d = null, mgr = false, lead = false;
  const out = h('div', {});
  const busyModal = () => !!document.querySelector('.backdrop');
  const load = async () => {
    const q = st.scope === 'returned' || st.scope === 'cancelled' ? { status: st.scope } : {};
    d = await api('GET', '/repairs' + qs(q)); mgr = d.can_manage; lead = d.can_assign; draw();
  };
  const reload = () => load().catch(fail);

  /* ── thao tác chuyển trạng thái (có hộp thoại khi cần nhập thêm) ── */
  const doMove = async (r, to, body = {}) => { try { const o = await api('POST', `/repairs/${r.id}/move`, Object.assign({ to }, body)); toast(t('Updated')); await load(); return o; } catch (e) { fail(e); return null; } };
  const needsInput = (r, to) => ['waiting_part', 'done', 'cancelled'].includes(to) || (to === 'returned' && mgr) || (to === 'accepted' && mgr);
  function moveDialog(r, to, after) {
    const lbl = { waiting_part: 'Which part / material are you waiting for?', done: 'What was repaired, and how?', cancelled: 'Reason for cancelling', returned: 'Handed back to' };
    const form = h('form', {});
    if (to === 'accepted') form.append(field(t('Assign to'), select('assignee', (d.team || []).map(x => [x.email, x.name]), HSE.me.email)));
    if (['waiting_part', 'done', 'cancelled'].includes(to)) form.append(field(t(lbl[to]), h('textarea', { name: 'note', rows: 3, required: true, value: to === 'done' ? (r.repair_note || '') : '' })));
    if (to === 'done') form.append(field(t('Parts / material used (optional)'), h('input', { name: 'parts_used', maxlength: 400, value: r.parts_used || '' })));
    if (to === 'returned') form.append(field(t(lbl.returned), h('input', { name: 'returned_to', maxlength: 255, value: r.requester || '', required: true })));
    const titles = { accepted: 'Assign the repair', waiting_part: 'Waiting for part', done: 'Mark as repaired', cancelled: 'Cancel this request', returned: 'Hand the tool back' };
    const m = modal(t(titles[to] || 'Update'), form, { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: () => form.requestSubmit() }, t('Save'))] });
    form.addEventListener('submit', async (e) => { e.preventDefault(); const o = await doMove(r, to, { note: val(form, 'note'), assignee: val(form, 'assignee'), parts_used: val(form, 'parts_used'), returned_to: val(form, 'returned_to') }); if (o) { m.close(); if (after) after(o); } });
  }
  function assignDialog(r, after) {   // giao / giao lại cho một nhân viên bảo trì (chỉ the maintenance lead / admin)
    const form = h('form', {});
    form.append(field(t('Assign to'), select('assignee', (d.team || []).map(x => [x.email, x.name]), (d.team.find(x => x.email !== r.assigned_to) || d.team[0] || {}).email)));
    form.append(field(t('Note (optional)'), h('input', { name: 'note', maxlength: 300 })));
    const m = modal(t('Assign the repair'), form, { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: () => form.requestSubmit() }, t('Save'))] });
    form.addEventListener('submit', async (e) => { e.preventDefault(); try { const o = await api('POST', `/repairs/${r.id}/assign`, { assignee: val(form, 'assignee'), note: val(form, 'note') }); toast(t('Updated')); await load(); m.close(); if (after) after(o); } catch (er) { fail(er); } });
  }
  const move = (r, to, after) => { if (needsInput(r, to)) moveDialog(r, to, after); else doMove(r, to).then(o => { if (o && after) after(o); }); };

  /* ── thẻ Kanban ── */
  const dueChip = (r) => r.needed_by ? h('span', { class: 'rp-due' + (r.overdue ? ' bad' : ''), title: t('Needed by') }, icon('cal', 12), fmtDate(r.needed_by)) : null;
  const ageOf = (r) => r.status === 'done' ? t('collect') + ' ' + ageTxt(hoursSince(r.done_at)) : r.status === 'returned' || r.status === 'cancelled' ? fmtDate(r.updated_at) : ageTxt(hoursSince(r.created_at));
  const card_ = (r) => {
    const c = h('article', { class: 'rp-card' + (r.priority === 'urgent' ? ' urgent' : '') + (r.overdue ? ' late' : ''), tabindex: 0, role: 'button', draggable: mgr && (lead || r.mine_assigned) ? 'true' : null, 'aria-label': r.code + ' ' + r.tool_name,
      onclick: () => openDetail(r.id), onkeydown: (e) => { if (e.key === 'Enter') openDetail(r.id); } },
      h('div', { class: 'rp-top' }, h('span', { class: 'rp-code', text: r.code }), r.priority === 'urgent' ? h('span', { class: 'pill bad', text: t('Urgent') }) : null, h('span', { class: 'rp-age', text: ageOf(r) })),
      h('h4', { text: r.tool_name }),
      h('div', { class: 'rp-sub' }, (r.tool_id || r.tool_code) ? h('span', { class: 'pn', text: r.tool_id || r.tool_code }) : null, r.dept ? h('span', { class: 'dp', text: deptName(r.dept) }) : null),
      h('p', { class: 'rp-pb', text: r.problem, tx: 130 }),
      r.photos.length ? h('div', { class: 'rp-ph' }, r.photos.map(id => h('img', { src: thumbUrl(id), alt: '', loading: 'lazy' }))) : null,
      h('div', { class: 'rp-foot' }, repAvatar(r.requester), h('span', { class: 'arrow', text: '→' }), r.assigned_name ? [repAvatar(r.assigned_name), h('span', { class: 'who', text: r.assigned_name })] : h('span', { class: 'who muted', text: t('Unassigned') }),
        h('span', { class: 'grow' }), r.supporters.length ? h('span', { class: 'rp-sup', title: t('Helping: {n}', { n: r.supporters.join(', ') }) }, icon('users', 12), String(r.supporters.length)) : null, dueChip(r)));
    if (mgr && (lead || r.mine_assigned)) {
      c.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', String(r.id)); e.dataTransfer.effectAllowed = 'move'; c.classList.add('drag'); });
      c.addEventListener('dragend', () => c.classList.remove('drag'));
    }
    return c;
  };
  const visible = () => {
    const q = st.q.toLowerCase(), me = HSE.me.email;
    return d.items.filter(r => (st.scope === 'cancelled' || r.status !== 'cancelled') && (!st.mine || r.requested_by === me || r.assigned_to === me) && (!st.dept || r.dept === st.dept) &&
      (!q || [r.code, r.tool_name, r.tool_id, r.tool_code, r.problem, r.requester, r.assigned_name].join(' ').toLowerCase().includes(q)));
  };
  const board = (rows) => h('div', { class: 'rp-board' }, REP_COLS.map(s => {
    const items = rows.filter(r => r.status === s);
    const col = h('section', { class: 'rp-col s-' + s, 'data-st': s }, h('header', {}, h('i', { class: 'dot' }), h('b', { text: t(REP_L[s]) }), h('span', { class: 'n', text: String(items.length) })),
      h('div', { class: 'rp-cards' }, items.length ? items.map(card_) : h('div', { class: 'rp-none', text: mgr ? t('Drop a card here') : '—' })));
    if (mgr) {
      col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', (e) => { if (!col.contains(e.relatedTarget)) col.classList.remove('over'); });
      col.addEventListener('drop', (e) => {
        e.preventDefault(); col.classList.remove('over');
        const r = d.items.find(x => String(x.id) === e.dataTransfer.getData('text/plain'));
        if (r && r.status !== s) { if (lead || r.mine_assigned) move(r, s); else toast(t('Only the maintenance manager assigns work — you can update tickets assigned to you')); }
      });
    }
    return col;
  }));
  const list = (rows) => rows.length ? table([{ label: t('Ticket'), cls: 'nowrap', render: r => h('b', { text: r.code }) }, { label: t('Tool'), render: r => h('div', {}, h('b', { text: r.tool_name }), r.tool_code ? h('div', { class: 'small muted', text: r.tool_code }) : null) },
    { label: t('Department'), render: r => deptName(r.dept) }, { label: t('Problem'), render: r => h('span', { class: 'small', text: r.problem, tx: 120 }) }, { label: t('Requested by'), render: r => r.requester }, { label: t('Taken by'), render: r => r.assigned_name || '—' },
    { label: t('Status'), render: r => h('span', {}, repStPill(r.status), r.priority === 'urgent' ? pill(t('Urgent'), 'bad') : null) }, { label: t('Age'), cls: 'nowrap', render: r => ageOf(r) }], rows, { onrow: r => openDetail(r.id), cls: 'stack' }) : empty(t('No repair requests match'));

  function draw() {
    const s = d.stats, rows = visible();
    const stat = (k, v, cls, sub) => h('div', { class: 'rp-stat ' + cls }, h('div', { class: 'v', text: String(v) }), h('div', { class: 'k', text: k }), sub ? h('div', { class: 's', text: sub }) : null);
    const median = s.median_hours == null ? '—' : s.median_hours < 48 ? s.median_hours + 'h' : Math.round(s.median_hours / 24) + t('d');
    const depts = (HSE.meta.departments || []).map(x => [x.code, x.name]);
    mount(out, h('div', { class: 'rp-stats' }, stat(t('Open requests'), s.open, ''), stat(t('Urgent'), s.urgent, s.urgent ? 'bad' : 'ok'), stat(t('Waiting for part'), s.waiting_part, s.waiting_part ? 'warn' : ''), stat(t('Repaired — to collect'), s.to_collect, s.to_collect ? 'ok' : ''), stat(t('Typical repair time'), median, '', t('{n} repaired in 90 days', { n: s.done_90d }))),
      h('div', { class: 'toolbar rp-bar' }, h('input', { class: 'grow', type: 'search', placeholder: t('Search tool, ticket, person…'), 'aria-label': t('Search'), value: st.q, oninput: debounce((e) => { st.q = e.target.value; draw2(); }, 200) }),
        select('dept', depts, st.dept, { empty: t('All departments'), onchange: (e) => { st.dept = e.target.value; draw(); } }),
        select('scope', [['recent', t('Active & last 30 days')], ['returned', t('Handed back (all)')], ['cancelled', t('Cancelled (all)')]], st.scope, { onchange: (e) => { st.scope = e.target.value; reload(); } }),
        segCtl([['all', t('All')], ['mine', t('Mine')]], st.mine ? 'mine' : 'all', (k) => { st.mine = k === 'mine'; draw(); }), segCtl([['board', t('Board')], ['list', t('List')]], st.mode, (k) => { st.mode = k; draw(); })),
      h('div', { id: 'rpBody' }, st.mode === 'board' && st.scope !== 'cancelled' ? board(rows) : list(rows)));
  }
  const draw2 = () => { const b = $('#rpBody', out); if (!b) return; const rows = visible(); mount(b, st.mode === 'board' && st.scope !== 'cancelled' ? board(rows) : list(rows)); };

  /* ── chi tiết phiếu ── */
  async function openDetail(id) {
    let r;
    try { r = await api('GET', '/repairs/' + id); } catch (e) { return fail(e); }
    const body = h('div', { class: 'rp-det' });
    const m = modal(`${r.code} · ${r.tool_name}`, body, { wide: true, onclose: () => { if (/^#\/repairs\/\d+/.test(location.hash)) history.replaceState(null, '', '#/repairs'); } });
    history.replaceState(null, '', '#/repairs/' + id);
    const refresh = async () => { try { r = await api('GET', '/repairs/' + id); paint(); } catch (e) { fail(e); } };
    const after = (o) => { r = o; paint(); };
    function paint() {
      const mine = r.mine, mgrOn = mgr, ix = REP_TRACK.indexOf(r.status === 'waiting_part' ? 'repairing' : r.status);
      const track = h('div', { class: 'ar-track rp-track', role: 'list' }, REP_TRACK.map((s, k) => h('div', { class: 'nd' + (k < ix || (r.status === 'returned' && k === ix) ? ' done' : k === ix ? ' cur' : ''), role: 'listitem' },
        h('span', { class: 'c' }, k < ix || (r.status === 'returned' && k === ix) ? icon('check', 12) : String(k + 1)), h('span', { class: 'l', text: t(s === 'done' ? 'Repaired' : REP_L[s]) }))), h('i', { class: 'ln' }), h('i', { class: 'ln on', style: { width: (Math.max(0, ix) * 20) + '%' } }));
      const kv = (k, v, ex = {}) => v ? [h('dt', { text: k }), h('dd', Object.assign({}, ex, typeof v === 'string' ? { text: v } : {}), typeof v === 'string' ? null : v)] : null;
      const act = [];
      const B = (label, fn, cls = '') => act.push(h('button', { type: 'button', class: 'btn ' + cls, onclick: fn }, label));
      if (mgrOn) {
        const own = lead || r.mine_assigned;   // the maintenance lead / admin làm mọi phiếu; nhân viên chỉ phiếu được giao cho mình
        if (r.status === 'new') {
          if (lead) { B(t('Take it'), () => doMove(r, 'accepted').then(o => o && after(o)), 'primary'); B(t('Assign to…'), () => move(r, 'accepted', after)); }
          else act.push(h('span', { class: 'muted small', text: t('Waiting for the maintenance manager to assign this ticket') }));
        }
        if (own) {
          if (r.status === 'accepted') B(t('Start repair'), () => move(r, 'repairing', after), 'primary');
          if (r.status === 'waiting_part') B(t('Resume repair'), () => move(r, 'repairing', after), 'primary');
          if (['accepted', 'repairing', 'waiting_part'].includes(r.status)) { B(t('Mark as repaired'), () => move(r, 'done', after), r.status === 'repairing' ? 'primary' : ''); if (r.status !== 'waiting_part') B(t('Waiting for part'), () => move(r, 'waiting_part', after)); }
          if (r.status === 'done') { B(t('Hand the tool back'), () => move(r, 'returned', after), 'primary'); B(t('Re-open repair'), () => move(r, 'repairing', after)); }
          if (r.status === 'returned') B(t('Re-open'), () => move(r, 'done', after));
          if (r.status === 'cancelled' && lead) B(t('Re-open as new'), () => move(r, 'new', after));
        }
        if (lead && ['accepted', 'repairing', 'waiting_part'].includes(r.status)) B(t('Reassign…'), () => assignDialog(r, after));
        if (['new', 'accepted', 'repairing', 'waiting_part', 'done'].includes(r.status) && !r.supporters.includes(HSE.me.name) && !r.mine_assigned) B(t('I will help'), async () => { try { after(await api('POST', `/repairs/${id}/support`)); toast(t('Thanks — the team was told')); load(); } catch (e) { fail(e); } });
        if (own && ['new', 'accepted', 'repairing', 'waiting_part'].includes(r.status)) B(t('Cancel request'), () => move(r, 'cancelled', after), 'danger');
      } else if (mine) {
        if (r.status === 'done') B(t('I have received the tool'), () => doMove(r, 'returned').then(o => o && after(o)), 'primary');
        if (['new', 'accepted'].includes(r.status)) B(t('Cancel request'), () => move(r, 'cancelled', after), 'danger');
      }
      if ((mgrOn || mine) && ['new', 'accepted'].includes(r.status) || mgrOn) act.push(h('button', { type: 'button', class: 'btn', onclick: () => { m.close(); repairForm(r); } }, icon('edit', 14), t('Edit')));
      const cm = h('form', { class: 'rp-cm' }, h('input', { name: 'text', placeholder: t('Add a comment…'), maxlength: 1500, required: true }), h('button', { class: 'btn sm primary', type: 'submit' }, t('Send')));
      cm.addEventListener('submit', async (e) => { e.preventDefault(); try { after(await api('POST', `/repairs/${id}/comment`, { text: val(cm, 'text') })); } catch (er) { fail(er); } });
      const up = fileInput('file', { multiple: true, accept: 'image/*,.pdf' });
      const canPhoto = mgrOn || mine;
      mount(body, h('div', { class: 'rp-head' }, repStPill(r.status), r.priority === 'urgent' ? pill(t('Urgent'), 'bad') : null, r.overdue ? pill(t('Overdue'), 'bad') : null, h('span', { class: 'muted small', text: t('Opened {d}', { d: fmtDateTime(r.created_at) }) })), track,
        r.status === 'waiting_part' ? h('div', { class: 'brief rp-wait' }, h('b', { text: t('Waiting for part') + ': ' }), h('span', { text: r.wait_note, tx: 1 })) : null,
        h('div', { class: 'rp-grid' }, h('div', {}, h('div', { class: 'rp-sec', text: t('The tool') }), h('dl', { class: 'kv' }, kv(t('Tool'), h('span', {}, h('b', { text: r.tool_name }), r.tool_id ? h('span', { class: 'rp-pn', text: r.tool_id }) : null, r.tool_code ? h('span', { class: 'rp-pn', title: t('ERP part no.'), text: r.tool_code }) : null)), r.erp_photo ? kv(t('ERP photo'), erpPhoto(r.tool_code, true, 'erp-big')) : null, kv(t('ERP description'), r.tool_desc), kv(t('Department'), r.dept ? deptName(r.dept) : ''), kv(t('Location'), r.location ? h('span', { text: r.location, tx: 1 }) : ''),
          kv(t('Requested by'), r.requester), kv(t('Needed by'), r.needed_by ? fmtDate(r.needed_by) + (r.overdue ? ' · ' + dueText(r.needed_by) : '') : ''))),
          h('div', {}, h('div', { class: 'rp-sec', text: t('Repair') }), h('dl', { class: 'kv' }, kv(t('Taken by'), r.assigned_name), kv(t('Helping'), r.supporters.join(', ')), kv(t('Accepted'), r.accepted_at ? fmtDateTime(r.accepted_at) : ''), kv(t('Repaired'), r.done_at ? fmtDateTime(r.done_at) : ''),
            kv(t('What was done'), r.repair_note ? h('span', { text: r.repair_note, tx: 1 }) : ''), kv(t('Parts used'), r.parts_used), kv(t('Handed back to'), r.returned_to ? `${r.returned_to} · ${fmtDateTime(r.returned_at)}` : '')))),
        h('div', { class: 'rp-sec', text: t('Problem') }), h('div', { class: 'rp-problem', text: r.problem, tx: 1 }),
        r.attachments.length ? photoStrip(r.attachments, (mgrOn || mine) ? async (a) => { if (await confirmBox(t('Delete this file?'), t('Delete'), true)) { await api('DELETE', '/attachments/' + a.id).catch(fail); refresh(); } } : null) : null,
        canPhoto ? h('div', { class: 'rp-up' }, up, h('button', { class: 'btn sm', type: 'button', onclick: async () => { try { if (await uploadFiles('repair', id, up.querySelector('input'))) { toast(t('Uploaded')); refresh(); load(); } } catch (er) { fail(er); } } }, t('Upload'))) : null,
        h('div', { class: 'rp-sec', text: t('Progress log') }), h('ul', { class: 'tl rp-tl' }, r.events.map(e => h('li', { class: e.kind }, h('div', { class: 'small muted', text: `${fmtDateTime(e.at)} · ${e.actor}` }), evBody(e)))),
        (mgrOn || mine) ? cm : null, h('div', { class: 'rp-actions' }, act));
    }
    paint();
  }

  /* ── ô thả ảnh: kéo-thả, bấm để chọn, hoặc dán (Ctrl+V); xem trước + xoá từng ảnh. Vẫn là một <input type=file> thật để uploadFiles dùng. ── */
  function dropZone(max = 6) {
    const input = h('input', { type: 'file', name: 'file', multiple: true, accept: 'image/*', class: 'dz-input', tabindex: '-1', 'aria-hidden': 'true' });
    let files = [];
    const thumbs = h('div', { class: 'dz-th' });
    const box = h('div', { class: 'dz', tabindex: 0, role: 'button', 'aria-label': t('Drop photos here, click to choose, or paste') },
      h('div', { class: 'dz-ic' }, icon('camera', 26)), h('div', { class: 'dz-t', text: t('Drop photos here') }), h('div', { class: 'dz-s', text: t('or click to choose · or paste with Ctrl+V') }));
    const wrap = h('div', { class: 'dz-wrap' }, box, input, thumbs);
    const sync = () => {
      const dt = new DataTransfer(); files.forEach(f => dt.items.add(f)); input.files = dt.files;
      clear(thumbs);
      files.forEach((f, i) => thumbs.append(h('div', { class: 'dz-i' }, h('img', { src: URL.createObjectURL(f), alt: f.name }),
        h('button', { type: 'button', class: 'dz-x', title: t('Remove'), 'aria-label': t('Remove'), onclick: () => { files.splice(i, 1); sync(); } }, '×'))));
      box.classList.toggle('has', files.length > 0);
    };
    const add = (list) => {
      const imgs = [...list].filter(f => f.type && f.type.startsWith('image/'));
      if (!imgs.length) { if ([...list].length) toast(t('Only photos can be added here')); return; }
      const first = files.length === 0;
      files = files.concat(imgs).slice(0, max); sync();
      if (first) wrap.dispatchEvent(new CustomEvent('first'));
    };
    input.addEventListener('change', () => { const picked = [...input.files]; input.value = ''; add(picked); });
    box.addEventListener('click', () => input.click());
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    ['dragenter', 'dragover'].forEach(ev => wrap.addEventListener(ev, (e) => { e.preventDefault(); box.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => wrap.addEventListener(ev, (e) => { if (ev === 'drop' || !wrap.contains(e.relatedTarget)) box.classList.remove('over'); }));
    wrap.addEventListener('drop', (e) => { e.preventDefault(); add(e.dataTransfer ? e.dataTransfer.files : []); });
    const onPaste = (e) => {
      if (!wrap.isConnected) return document.removeEventListener('paste', onPaste);
      const fl = [...((e.clipboardData && e.clipboardData.files) || [])];
      if (fl.length) { e.preventDefault(); add(fl); }
    };
    document.addEventListener('paste', onPaste);
    return wrap;
  }

  /* ── tạo / sửa phiếu ── */
  /* ảnh mẫu của part trong ERP để đối chiếu tool (không có ảnh → ô trống có biểu tượng) */
  function erpPhoto(part, has, cls) {
    if (!has) return h('span', { class: cls + ' none', 'aria-hidden': 'true' }, icon('wrench', 18));
    return h('img', { class: cls, src: `${API}/repairs/erp/photo/${encodeURIComponent(part)}`, alt: part, loading: 'lazy', onerror: (e) => { const n = h('span', { class: cls + ' none', 'aria-hidden': 'true' }, icon('wrench', 18)); e.target.replaceWith(n); } });
  }
  function erpPicker(onPick) {
    const inp = h('input', { type: 'search', placeholder: t('Search the ERP by tool code (e.g. SW-A-42), tool name or part number…'), autocomplete: 'off', 'aria-label': t('Search the ERP') }), res = h('div', { class: 'erp-res' });
    let seq = 0;
    const note = (msg, spin) => mount(res, h('div', { class: 'erp-note' }, spin ? h('span', { class: 'spin' }) : null, msg));
    const run = async () => {
      const q = inp.value.trim(), my = ++seq;
      if (q.length < 2) return clear(res);
      note(t('Searching the ERP…'), true);
      try {
        let s = await api('POST', '/repairs/erp/search', { q });
        for (let i = 0; i < 25 && s.status !== 'done'; i++) { await sleep(1200); if (my !== seq || !res.isConnected) return; s = Object.assign({ id: s.id }, await api('GET', '/repairs/erp/search/' + s.id)); }
        if (my !== seq) return;
        if (s.status !== 'done') return note(t('The ERP did not answer — type the tool name below instead.'));
        const full = s.items ? s : await api('GET', '/repairs/erp/search/' + s.id), items = full.items || [], total = Math.max(full.total || 0, items.length);
        if (!items.length) return note(t('Nothing found in the ERP — type the tool name below instead.'));
        const nm = (it) => HSE.lang === 'vi' && it.description_vi ? it.description_vi : it.description;
        const row = (it) => {
          const isTool = it.kind === 'tool';
          const code = isTool ? it.tool_id : it.part;
          const sub = isTool ? [[it.brand, it.model].filter(Boolean).join(' '), it.keeper ? t('Kept by') + ' ' + it.keeper : '', it.part ? t('Part') + ' ' + it.part : ''].filter(Boolean).join(' · ') : '';
          return h('button', { type: 'button', class: 'erp-row' + (isTool ? ' tl' : ''), onclick: () => { onPick(it); mount(res, h('div', { class: 'erp-note ok' }, icon('check', 14), `${code} — ${it.description}`), erpPhoto(it.part, it.photo, 'erp-big')); } },
            erpPhoto(it.part, it.photo, 'erp-th'), h('b', { class: 'pn', text: code }),
            h('span', { class: 'ds' }, h('span', { text: nm(it) }), HSE.lang === 'vi' && it.description_vi && it.description_vi !== it.description ? h('small', { text: it.description }) : null,
              isTool && sub ? h('small', { class: 'erp-sub', text: sub }) : null,
              isTool && it.old_ids && it.old_ids.length ? h('small', { class: 'erp-old', text: t('Old code') + ': ' + it.old_ids.join(', ') }) : null),
            isTool ? h('span', { class: 'erp-st st-' + (it.status || '').toLowerCase(), text: ({ ACTIVE: t('In use'), MOVE: t('Moved'), REPAIR: t('In repair') })[it.status] || it.status || '' }) : null);
        };
        const tools = items.filter(it => it.kind === 'tool'), parts = items.filter(it => it.kind !== 'tool'), pn = parts.length;
        mount(res, tools.length ? h('div', { class: 'erp-grp', text: t('Tools (by tool code)') + ' · ' + tools.length }) : null, ...tools.map(row),
          pn && tools.length ? h('div', { class: 'erp-grp', text: t('Parts in the ERP') + ' · ' + pn }) : null, ...parts.map(row),
          h('div', { class: 'erp-note erp-count', text: total > items.length || total >= 30 ? t('Showing {n} of {m}+ matches (the ERP returns at most 30) — type more words (brand, size, model) to narrow down.').replace('{n}', items.length).replace('{m}', total) : t('{n} matches.').replace('{n}', items.length) }));
      } catch (e) { note(e.message); }
    };
    inp.addEventListener('input', debounce(run, 550));
    const box = h('div', { class: 'erp-pick' }, inp, res);
    box.setQuery = (q) => { inp.value = q; run(); };   // dùng khi AI nhận diện ảnh xong: điền từ khoá và tìm luôn
    return box;
  }
  function repairForm(r) {
    const I = (n, v, ex = {}) => h('input', Object.assign({ name: n, value: v || '' }, ex));
    const up = dropZone();
    const pick = r ? null : erpPicker((it) => { form.elements.tool_name.value = (HSE.lang === 'vi' && it.description_vi ? it.description_vi : it.description) || it.tool_id || it.part; form.elements.tool_id.value = it.kind === 'tool' ? it.tool_id : ''; form.elements.tool_code.value = it.part || ''; form.elements.tool_desc.value = [it.description, it.kind === 'tool' ? [it.brand, it.model].filter(Boolean).join(' ') : ''].filter(Boolean).join(' · ').slice(0, 300); });
    const ai = h('div', { class: 'rp-ai', 'aria-live': 'polite' });
    const idPhoto = async () => {   // Gemini đọc ảnh đầu tiên → gợi ý tên dụng cụ + từ khoá tìm ERP (người dùng vẫn chọn / sửa)
      const f = (up.querySelector('input').files || [])[0];
      if (!f || !pick) return clear(ai);
      mount(ai, h('div', { class: 'erp-note' }, h('span', { class: 'spin' }), t('AI is reading the photo…')));
      try {
        const fd = new FormData(); fd.append('file', await shrink(f, 1280));
        const d = await api('POST', '/repairs/identify', fd);
        if (!d.is_tool || !(d.name_en || d.name_vi)) return mount(ai, h('div', { class: 'erp-note' }, t('The AI could not recognise a tool in this photo — type the name or search the ERP below.')));
        const nm = (HSE.lang === 'vi' ? d.name_vi || d.name_en : d.name_en || d.name_vi);
        if (!form.elements.tool_name.value.trim()) form.elements.tool_name.value = nm;
        const q = (d.erp_query || d.name_en || '').trim();
        if (q) pick.setQuery(q);
        mount(ai, h('div', { class: 'rp-ai-card' }, h('div', { class: 'rp-ai-h' }, icon('check', 14), h('b', { text: t('AI suggests') + ': ' }), h('span', { text: nm })),
          d.visible_damage ? h('div', { class: 'small muted', text: t('Visible damage') + ': ' + d.visible_damage }) : null,
          h('div', { class: 'rp-ai-alts' }, h('span', { class: 'small muted', text: t('Search the ERP for') + ':' }), ...[q, ...(d.alt_queries || [])].filter(Boolean).map(a => h('button', { type: 'button', class: 'chip', text: a, onclick: () => pick.setQuery(a) })))));
      } catch (e) { mount(ai, h('div', { class: 'erp-note' }, e.message)); }
    };
    up.addEventListener('first', idPhoto);
    const myDept = (HSE.me.dept_guess || '').trim();
    const form = h('form', {}, r ? null : field(t('Photo of the tool'), h('div', {}, up, ai), t('Drop, paste or choose a photo — the AI reads it and suggests the tool name and the ERP code. Optional.')),
      pick ? field(t('Find the tool in the ERP'), pick, t('Optional — it links the ticket to the part number so Maintenance recognises the exact tool.')) : null,
      field(t('Tool name'), I('tool_name', r && r.tool_name, { required: true, maxlength: 200 })),
      h('div', { class: 'row' }, field(t('Tool code'), I('tool_id', r && r.tool_id, { maxlength: 60, placeholder: 'SW-A-42' }), t('The code on the tool label, set by each department (ERP tool list).')), field(t('ERP part no.'), I('tool_code', r && r.tool_code, { maxlength: 60, placeholder: '—' }))),
      h('input', { type: 'hidden', name: 'tool_desc', value: r ? r.tool_desc : '' }),
      h('div', { class: 'row' }, field(t('Department'), select('dept', deptOpts(), r ? r.dept : myDept, { empty: '—' })), field(t('Location / line'), I('location', r ? r.location : myDept, { maxlength: 200 })),
      ),
      r || !myDept ? null : h('div', { class: 'small muted rp-auto', text: t('Department and location are filled from your profile — change them if the tool belongs elsewhere.') }),
      field(t('What is wrong?'), h('textarea', { name: 'problem', rows: 4, required: true, value: r ? r.problem : '', placeholder: t('e.g. Motor will not start, chuck is loose, battery does not charge…') })),
      h('div', { class: 'row' }, field(t('Priority'), select('priority', [['normal', t('Normal')], ['urgent', t('Urgent — production is blocked')]], r ? r.priority : 'normal')), field(t('Needed by'), I('needed_by', r && r.needed_by, { type: 'date' }))),
      null);
    if (!r) {   // đổi bộ phận thì vị trí/chuyền tự đi theo, miễn là người dùng chưa tự gõ vị trí khác
      let autoLoc = myDept; const dsel = form.querySelector('[name=dept]'), lin = form.querySelector('[name=location]');
      if (dsel && lin) dsel.addEventListener('change', () => { if (!lin.value.trim() || lin.value === autoLoc) { autoLoc = dsel.value; lin.value = autoLoc; } });
    }
    const m = modal(r ? t('Edit repair request') : t('New tool repair request'), form, { wide: true, actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: () => form.requestSubmit() }, r ? t('Save') : t('Send request'))] });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = { tool_name: val(form, 'tool_name'), tool_id: val(form, 'tool_id'), tool_code: val(form, 'tool_code'), tool_desc: val(form, 'tool_desc'), dept: val(form, 'dept'), location: val(form, 'location'), problem: val(form, 'problem'), priority: val(form, 'priority'), needed_by: val(form, 'needed_by') || null };
      try {
        const o = await api(r ? 'PUT' : 'POST', r ? '/repairs/' + r.id : '/repairs', b);
        if (!r) { try { await uploadFiles('repair', o.id, up.querySelector('input')); } catch (er) { fail(er); } }
        m.close(); toast(r ? t('Saved') : t('Request sent — Maintenance has been notified')); await load(); if (r) openDetail(r.id);
      } catch (er) { fail(er); }
    });
  }

  mount(view, loading());
  try { await load(); } catch (e) { return mount(view, empty(e.message)); }
  mount(view, pageHead(t('Maintenance'), t('Tool repair requests — production sends the tool, Maintenance repairs it and hands it back'), d.can_create ? h('button', { class: 'btn primary', onclick: () => repairForm(null) }, icon('plus', 16), t('New repair request')) : h('span', { class: 'muted small rp-who', title: t('Only department heads, team leaders / foremen, HSE – Maintenance and admins can create tickets'), text: t('Tickets are created by department heads and team leaders') })), out);
  draw();
  const rid = route && route.parts && /^\d+$/.test(route.parts[1] || '') ? +route.parts[1] : 0;
  if (rid) openDetail(rid);
  const timer = setInterval(() => { if (!view.isConnected) return clearInterval(timer); if (document.visibilityState === 'visible' && !busyModal()) load().catch(() => {}); }, 60000);
};
