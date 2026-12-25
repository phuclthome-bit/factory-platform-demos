'use strict';
/* ───────────────────────── Kiểm công việc: QC chấm Đạt / Không đạt từng việc của tàu (dữ liệu nằm ở Acme Marine MES, qua /api/mesqc) ───────────────────────── */
(function () {
  const T = (vi, en) => (QC.lang === 'en' ? en : vi);
  const DEPT_ORDER = ['Lamination', 'Timber', 'Plumbing', 'Assembly 1', 'Assembly 2', 'Assembly 3', 'Assembly 4', 'Fit out 1', 'Fit out 2', 'Fit out 3', 'Fit out 4', 'Electric', 'Mast', 'Upholstery'];
  const deptRank = (d) => { const i = DEPT_ORDER.indexOf(d); return i === -1 ? 99 : i; };
  const imgUrl = (u) => `${API}/mesqc/img?u=${encodeURIComponent(u)}`;
  const urlsOf = (s) => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
  const splitRef = (v) => { const s = String(v == null ? '' : v), i = s.lastIndexOf(' | http'); return i < 0 ? { label: s, url: '' } : { label: s.slice(0, i).trim(), url: s.slice(i + 3).trim() }; };
  const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : '');
  const STATE = {
    Fail: ['is-fail', () => T('RỚT QC', 'FAILED')], Reworking: ['is-rework', () => T('ĐANG LÀM LẠI', 'IN REWORK')],
    'Pending Re-check': ['is-recheck', () => T('CHỜ KIỂM LẠI', 'RE-CHECK')], 'Pending LQC': ['is-lqc', () => T('CHỜ TỔ TRƯỞNG KIỂM (LQC)', 'WAITING FOR LQC')],
  };
  const S = QC.state.mesqc = QC.state.mesqc || { tab: 'queue', insp: 'all', line: '', boat: '', dept: '' };

  function refChips(task) {
    return [['', T('Bản vẽ', 'Drawing'), task.drawing], ['', T('Quy trình', 'Procedure'), task.procedure]].filter(([, , v]) => splitRef(v).label).map(([ico, name, v]) => {
      const { label, url } = splitRef(v), href = safeUrl(url);
      return href ? h('a', { class: 'pill', href, target: '_blank', rel: 'noopener noreferrer', title: label, onclick: e => e.stopPropagation() }, `${name}: ${label} ↗`) : h('span', { class: 'pill', title: label }, `${name}: ${label}`);
    });
  }
  function photoStrip(urls, title) {
    if (!urls.length) return null;
    const items = urls.map((u, i) => ({ src: imgUrl(u), title: `${title || ''} ${i + 1}` }));
    return h('div', { class: 'gallery qjp' }, urls.map((u, i) => h('button', { type: 'button', class: 'gal-item', 'aria-label': T('Xem ảnh', 'View photo'), onclick: () => lightbox(items, i) }, h('img', { src: imgUrl(u), alt: '', loading: 'lazy' }))));
  }
  /* ô tải nhiều ảnh lên MES (thu nhỏ trước khi tải); urls là mảng được cập nhật tại chỗ */
  function photoPicker(urls) {
    const strip = h('div', { class: 'gallery qjp' }), info = h('div', { class: 'muted small' });
    const draw = () => mount(strip, ...urls.map((u, i) => h('span', { class: 'gal-item gal-rm' }, h('img', { src: imgUrl(u), alt: '' }), h('button', { type: 'button', class: 'gal-x', 'aria-label': T('Bỏ ảnh', 'Remove'), onclick: () => { urls.splice(i, 1); draw(); } }, '×'))));
    const inp = h('input', { type: 'file', multiple: true, accept: 'image/*', class: 'hidden', onchange: async (e) => {
      const files = [...e.target.files]; e.target.value = '';
      for (const f of files) {
        info.textContent = T('Đang tải ảnh…', 'Uploading…');
        try { const fd = new FormData(); fd.append('file', await shrink(f, 2000)); const r = await api('POST', '/mesqc/upload', fd); urls.push(r.url); draw(); } catch (er) { fail(er); }
      }
      info.textContent = '';
    } });
    draw();
    return h('div', {}, strip, h('label', { class: 'btn sm' }, '+ ' + T('Thêm ảnh', 'Add photos'), inp), info);
  }

  QC.pages.qcjobs = async function (root) {
    const body = h('div', {});
    let me = null;
    try { me = await api('GET', '/mesqc/me'); } catch (e) { return mount(root, empty(e.message)); }
    const isMgr = me.ok && ['SuperAdmin', 'QCManager'].includes((me.mes_user || {}).role);
    const body0 = body;
    const draw = () => {
      const TABS = [['queue', T('Danh sách công việc', 'Task queue')], ['checked', T('Đã kiểm tra', 'Checked')], ['history', T('Lịch sử QC', 'QC history')], ...(isMgr ? [['staff', T('Nhân sự QC', 'QC staff')]] : [])];
      if (!TABS.some(x => x[0] === S.tab)) S.tab = 'queue';
      mount(root, h('div', { class: 'page-h' }, h('div', {}, h('div', { class: 'qj-eyebrow', text: T('KIỂM SOÁT CHẤT LƯỢNG', 'QUALITY INSPECTION') }), h('h1', { text: T('Kiểm công việc', 'Task inspection') }), h('div', { class: 'muted', text: T('QC chấm Đạt / Không đạt từng việc tổ trưởng đã báo hoàn thành. Dữ liệu và thông báo Zalo vẫn do MES quản lý; trang tự cập nhật ngay khi MES có thay đổi.', 'Inspect each task the team leaders report as finished. Data and Zalo notices still live in MES; this page updates the moment MES changes.') }), live)),
        !me.ok ? h('div', { class: 'callout err' }, me.detail || T('Chưa kết nối được MES', 'MES is not connected')) : null,
        me.ok ? h('div', {}, tabs(TABS, S.tab, k => { S.tab = k; draw(); }), body) : null);
      const fn = { queue: queueTab, checked: checkedTab, history: historyTab, staff: staffTab }[S.tab];
      S.reload = (silent) => fn(body0, silent);
      if (me.ok) fn(body0);
    };
    const live = h('span', { class: 'live-dot', title: T('Kết nối trực tiếp với MES', 'Live link to MES') }, '● ' + T('Trực tiếp', 'Live'));
    draw();
    if (me.ok) startLive(live);
  };

  /* Cập nhật tức thì: SSE của QC Hub (nghe WebSocket MES). Mất kết nối thì EventSource tự nối lại; thêm lưới an toàn 60 giây + khi quay lại tab. */
  function startLive(dot) {
    if (QC.mesqcLive) { QC.mesqcLive.close(); clearInterval(QC.mesqcTimer); }
    let deb = null;
    const here = () => location.hash.startsWith('#/qcjobs');
    const fire = () => { clearTimeout(deb); deb = setTimeout(() => { if (here() && S.reload && !document.querySelector('.backdrop')) S.reload(true); }, 300); };
    let es; try { es = new EventSource(`${API}/mesqc/events`); } catch (e) { return; }
    QC.mesqcLive = es;
    es.addEventListener('ready', () => { dot.classList.add('on'); fire(); });
    es.onmessage = () => { if (!here()) { es.close(); clearInterval(QC.mesqcTimer); return; } fire(); };
    es.onerror = () => dot.classList.remove('on');
    QC.mesqcTimer = setInterval(() => { if (!here()) { es.close(); clearInterval(QC.mesqcTimer); } else if (document.visibilityState === 'visible') fire(); }, 60000);
    if (!QC.mesqcVis) { QC.mesqcVis = true; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && location.hash.startsWith('#/qcjobs') && S.reload && !document.querySelector('.backdrop')) S.reload(true); }); }
  }

  /* ───────── Hàng chờ ───────── */
  async function queueTab(body, silent) {
    if (!silent) mount(body, loading());
    let rows;
    try { rows = (await api('GET', '/mesqc/list')).data || []; } catch (e) { return mount(body, empty(e.message)); }
    const wo = h('div', {});
    const show = () => {
      const uniq = (k) => [...new Set(rows.map(x => x[k]).filter(Boolean))].sort();
      const f = rows.filter(x => (!S.zone || x.current_zone === S.zone) && (!S.line || x.line === S.line) && (!S.boat || x.hull_no === S.boat) && (!S.dept || x.department === S.dept) && (S.insp === 'all' || (S.insp === 'lqc') === (x.qc_status === 'Pending LQC')));
      const cnt = (fn) => rows.filter(fn).length, nLqc = cnt(x => x.qc_status === 'Pending LQC');
      const kpi = (n, l, cls) => h('div', { class: 'qj-k ' + (cls || '') }, h('div', { class: 'qj-k-n', text: n }), h('div', { class: 'qj-k-l', text: l }));
      const sel = (key, opts, all) => { const s = select(key, opts.map(o => [o, o]), S[key], { empty: all }); s.addEventListener('change', () => { S[key] = s.value; show(); }); return s; };
      const zoneSel = () => { const zs = uniq('current_zone'); if (!zs.length) return null; const z = select('zone', zs.map(o => [o, `${o} (${rows.filter(x => x.current_zone === o).length})`]), S.zone, { empty: T('Tất cả vị trí xưởng', 'All factory zones') }); z.addEventListener('change', () => { S.zone = z.value; show(); }); return z; };
      const seg = h('div', { class: 'seg-group', role: 'group' }, [['all', T('Tất cả', 'All'), rows.length], ['qc', T('QC kiểm', 'QC'), rows.length - nLqc], ['lqc', T('LQC · tổ trưởng kiểm', 'LQC'), nLqc]].map(([k, l, n]) => h('button', { type: 'button', class: 'seg' + (S.insp === k ? ' on' : ''), onclick: () => { S.insp = k; show(); } }, `${l} ${n}`)));
      const groups = new Map();
      f.forEach(x => { if (!groups.has(x.boat_id)) groups.set(x.boat_id, { id: x.boat_id, name: x.boat_name, hull: x.hull_no, line: x.line, zone: x.current_zone, tasks: [] }); groups.get(x.boat_id).tasks.push(x); });
      const urg = (g) => g.tasks.some(x => x.qc_status === 'Fail') ? 0 : g.tasks.some(x => x.qc_status === 'Pending Re-check') ? 1 : 2;
      const list = [...groups.values()].sort((a, b) => urg(a) - urg(b) || String(a.hull).localeCompare(String(b.hull)));
      mount(body, wo,
        h('div', { class: 'qj-band' }, kpi(rows.length, T('Chờ kiểm', 'Pending')), kpi(cnt(x => !['Fail', 'Reworking', 'Pending Re-check', 'Pending LQC'].includes(x.qc_status)), T('Đánh giá mới', 'New'), 'gold'), kpi(cnt(x => x.qc_status === 'Pending Re-check'), T('Kiểm lại', 'Re-check'), 'blue'),
          kpi(cnt(x => x.qc_status === 'Fail' || x.qc_status === 'Reworking'), T('Rớt / đang sửa', 'Failed / rework'), 'red'), kpi(nLqc, T('Chờ LQC', 'Waiting LQC'), 'violet')),
        h('div', { class: 'qj-bar' }, seg, h('div', { class: 'qj-sels' }, sel('line', uniq('line'), T('Dòng tàu', 'Line')), sel('boat', uniq('hull_no'), T('Tàu', 'Boat')), sel('dept', uniq('department'), T('Bộ phận', 'Dept')), zoneSel()),
          h('span', { class: 'qj-bar-r' }, h('button', { class: 'btn sm', onclick: () => queueTab(body) }, '⟳ ' + T('Làm mới', 'Refresh')), h('button', { class: 'btn sm', onclick: reportDialog }, T('In báo cáo tàu', 'Print boat report')))),
        list.length ? h('div', {}, list.map(g => {
          const byDept = new Map(); g.tasks.sort((a, b) => deptRank(a.department) - deptRank(b.department) || String(a.actual_end_date || '').localeCompare(String(b.actual_end_date || ''))).forEach(x => { if (!byDept.has(x.department)) byDept.set(x.department, []); byDept.get(x.department).push(x); });
          const n = (st) => g.tasks.filter(x => x.qc_status === st).length;
          return h('section', { class: 'qj-boat' }, h('header', { class: 'qj-bh' }, h('div', { class: 'qj-hull', text: g.hull || '—' }), h('div', { class: 'qj-bm' }, h('b', { text: g.name || '' }), h('span', { class: 'muted small', text: `${g.line || '—'}${g.zone ? ' · ' + g.zone : ''}` })),
            h('div', { class: 'qj-chips' }, h('span', { class: 'qj-chip', text: `${g.tasks.length} ${T('hạng mục', 'items')}` }), n('Pending Re-check') ? h('span', { class: 'qj-chip blue', text: `${n('Pending Re-check')} ${T('kiểm lại', 're-check')}` }) : null,
              n('Fail') ? h('span', { class: 'qj-chip red', text: `${n('Fail')} ${T('rớt QC', 'failed')}` }) : null, n('Pending LQC') ? h('span', { class: 'qj-chip violet', text: `${n('Pending LQC')} LQC` }) : null)),
            [...byDept.entries()].map(([dept, ts]) => h('div', { class: 'qj-dept' }, h('div', { class: 'qj-dept-l' }, h('span', { text: dept }), h('i', {}), h('em', { text: ts.length })), h('div', { class: 'qj-grid' }, ts.map(x => taskCard(x, () => queueTab(body)))))));
        })) : empty(T('Không có việc nào đang chờ kiểm', 'Nothing is waiting for inspection')));
    };
    show();
    woBanner(wo);
  }

  /* Work Order mới từ ERP (MES tự thêm vào tàu): thẻ cho WO chưa xem + danh sách 7 ngày; "đã xem" nhớ theo trình duyệt */
  async function woBanner(el) {
    let ev; try { ev = (await api('GET', '/mesqc/wo')).events || []; } catch (e) { return; }
    if (!ev.length) return;
    let seen = null; try { const v = localStorage.getItem('qc_wo_seen'); seen = v === null ? null : +v; } catch (e) { /* bỏ qua */ }
    if (seen === null || isNaN(seen)) { const old = ev.filter(x => Date.now() - new Date(x.created_at).getTime() > 864e5).map(x => x.id); seen = old.length ? Math.max(...old) : 0; }
    const fresh = ev.filter(x => x.id > seen);
    const line = (x) => `${x.hull_no} · ${x.kind === 'unknown' ? T('WO chưa có việc mẫu trong MES', 'WO without a catalog task in MES') : (T(x.name_vi, x.name_en) || x.name_vi || x.name_en || x.router)} · WO ${x.wo || x.router}${x.department ? ' · ' + x.department : ''} · ${fmtDateTime(x.created_at)}`;
    mount(el, fresh.length ? h('div', { class: 'callout' }, h('b', { text: T(`${fresh.length} Work Order mới từ ERP`, `${fresh.length} new ERP work orders`) }), h('ul', { class: 'plain' }, fresh.slice(0, 8).map(x => h('li', { text: line(x) }))),
      h('button', { class: 'btn sm', onclick: () => { try { localStorage.setItem('qc_wo_seen', String(Math.max(...ev.map(x => x.id)))); } catch (e) { /* bỏ qua */ } woBanner(el); } }, T('Đã xem', 'Mark as seen'))) : h('details', { class: 'defs' }, h('summary', { text: T(`Work Order mới 7 ngày qua (${ev.length})`, `New work orders, last 7 days (${ev.length})`) }), h('ul', { class: 'plain' }, ev.slice(0, 30).map(x => h('li', { text: line(x) })))));
  }
  async function reportDialog() {
    let bs; try { bs = (await api('GET', '/mesqc/boats')).data || []; } catch (e) { return fail(e); }
    const sel = select('boat', bs.map(b => [b.id, `${b.dealer_name} (${b.hull_no})`]), '', { empty: T('— Chọn tàu —', '— Select a boat —') });
    const m = modal(T('In báo cáo tàu', 'Print boat report'), h('div', {}, field(T('Tàu', 'Boat'), sel, T('Mở báo cáo Quality Feedback của tàu ở tab mới: in (Ctrl+P) hoặc copy dán vào Excel.', 'Opens the boat’s Quality Feedback report in a new tab: print (Ctrl+P) or copy into Excel.'))),
      { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: () => { if (!sel.value) return toast(T('Chọn tàu', 'Select a boat'), 'err'); window.open(`${API}/mesqc/report/${encodeURIComponent(sel.value)}`, '_blank', 'noopener'); m.close(); } }, T('Mở báo cáo', 'Open report'))] });
  }
  function taskCard(x, reload) {
    const st = STATE[x.qc_status], dis = x.qc_status === 'Reworking', np = (x.completion_photos || []).length;
    const refs = [[T('Bản vẽ', 'Drawing'), x.drawing], [T('Quy trình', 'Procedure'), x.procedure]].filter(([, v]) => splitRef(v).label);
    return h('div', { class: 'qj-card ' + (st ? st[0] : '') + (dis ? ' is-disabled' : ''), role: 'button', tabindex: dis ? -1 : 0, onclick: () => { if (!dis) openTask(x, reload); }, onkeydown: e => { if (e.key === 'Enter' && !dis) openTask(x, reload); } },
      h('div', { class: 'qj-ctop' }, h('span', { class: 'qj-state' }, h('i', {}), st ? st[1]() : T('Chờ kiểm', 'To inspect'))),
      h('div', { class: 'qj-t', title: x.task_name, text: x.task_name }),
      refs.length ? h('div', { class: 'qj-refs' }, refs.map(([n, v]) => { const { label, url } = splitRef(v), href = safeUrl(url); const txt = `${n}: ${label}`; return href ? h('a', { class: 'qj-ref', href, target: '_blank', rel: 'noopener noreferrer', title: txt, onclick: e => e.stopPropagation() }, txt) : h('span', { class: 'qj-ref', title: txt }, txt); })) : null,
      h('div', { class: 'qj-cf' }, h('span', { class: 'muted small' }, `${x.actual_end_date ? fmtDate(x.actual_end_date) : '—'}${np ? ' · ▣ ' + np : ''}`), dis ? h('span', { class: 'muted small', text: T('Đang làm lại', 'In rework') }) : h('span', { class: 'qj-go' }, x.qc_status === 'Pending LQC' ? T('Xem / thu hồi', 'View') : x.qc_status === 'Pending Re-check' ? T('Kiểm lại', 'Re-check') : T('Đánh giá', 'Inspect'), ' →')));
  }

  /* ───────── Hộp đánh giá một việc ───────── */
  function openTask(task, reload) {
    const box = h('div', {}); let m;
    const done = () => { m.close(); reload(); };
    const state = { status: 'Pass', urls: [], inspector: 'QC' };
    const render = () => {
      const phase = task.qc_status === 'Pending LQC' ? 'lqc' : ['Checking', 'Pass', 'Fail'].includes(task.qc_status) ? 'form' : 'start';
      const photos = (task.completion_photos || []).map(p => p.url).filter(Boolean);
      const head = h('div', {}, h('div', { class: 'muted small', text: `${T('Tàu', 'Boat')} ${task.boat_name} (${task.hull_no}) · ${T('Vị trí', 'Position')}: ${task.current_zone || '—'} · ${task.department}` }),
        h('h3', { text: task.task_name }), h('div', { class: 'btns' }, refChips(task)), task.qc_check ? h('p', {}, h('b', { text: T('Tiêu chuẩn kiểm tra: ', 'Inspection criteria: ') }), task.qc_check) : null,
        photos.length ? [h('div', { class: 'lbl', text: T('Ảnh hoàn thành của tổ trưởng', 'Completion photos') }), photoStrip(photos, task.task_name)] : h('p', { class: 'muted small' }, T('Tổ trưởng chưa đính kèm ảnh hoàn thành.', 'No completion photos from the team leader.')),
        task.qc_note && task.qc_status !== 'Checking' ? h('div', { class: 'callout' }, h('b', { text: T('Nhận xét QC trước: ', 'Previous QC note: ') }), task.qc_note) : null);
      let main;
      if (phase === 'lqc') {
        main = h('div', { class: 'center' }, h('p', { text: T('Việc này đã giao tổ trưởng (Line QC) tự kiểm. Nếu QC muốn tự kiểm thì thu hồi về QC.', 'This task was handed to the team leader (LQC). Take it back if QC wants to inspect it.') }),
          h('button', { class: 'btn primary', onclick: async (e) => { e.target.disabled = true; try { await api('POST', `/mesqc/${task.id}/route`, { inspector: 'QC' }); done(); } catch (er) { fail(er); e.target.disabled = false; } } }, T('Thu hồi về QC', 'Take back to QC')));
      } else if (phase === 'start') {
        const pick = (k, l, sub) => h('button', { type: 'button', class: 'seg' + (state.inspector === k ? ' on' : ''), onclick: () => { state.inspector = k; render(); } }, h('b', { text: l }), h('div', { class: 'muted small', text: sub }));
        main = h('div', { class: 'center' }, h('p', { text: T('Bấm bắt đầu để ghi nhận giờ bắt đầu kiểm tra.', 'Start the check to record the inspection start time.') }),
          h('div', { class: 'lbl', text: T('Ai kiểm việc này?', 'Who inspects this task?') }), h('div', { class: 'seg-group' }, pick('QC', T('QC kiểm', 'QC inspects'), T('Như thường', 'Standard')), pick('LQC', T('LQC (tổ trưởng kiểm)', 'LQC (team leader)'), T('Gửi về tổ trưởng tự kiểm', 'Send back to the team leader'))),
          h('p', {}), h('button', { class: 'btn primary', onclick: async (e) => { e.target.disabled = true; try {
            if (state.inspector === 'LQC') { await api('POST', `/mesqc/${task.id}/route`, { inspector: 'LQC' }); return done(); }
            await api('POST', `/mesqc/${task.id}/start`, {}); task.qc_status = 'Checking'; render();
          } catch (er) { fail(er); e.target.disabled = false; } } }, state.inspector === 'LQC' ? T('Gửi về tổ trưởng tự kiểm (LQC)', 'Send to the team leader (LQC)') : T('Bắt đầu kiểm tra', 'Start inspection')));
      } else {
        const f = h('form', { class: 'form grid3', onsubmit: e => e.preventDefault() });
        const verdict = h('div', { class: 'seg-group', role: 'group' }), vdraw = () => mount(verdict, ...[['Pass', '✓ ' + T('ĐẠT', 'PASS')], ['Fail', '✗ ' + T('KHÔNG ĐẠT', 'FAIL')]].map(([k, l]) => h('button', { type: 'button', class: 'seg' + (state.status === k ? ' on' : ''), onclick: () => { state.status = k; vdraw(); } }, l)));
        vdraw();
        f.append(field(T('Loại', 'Type') + ' *', select('qc_type', [['Minor', 'Minor'], ['Major', 'Major'], ['Sug/Note', 'Sug/Note']], task.qc_type || 'Minor')),
          field(T('Nhóm lỗi', 'Category'), h('input', { name: 'qc_category', value: task.qc_category || '', placeholder: 'VD: TimberFitout', maxlength: 120 })),
          field(T('Vị trí lỗi (POS)', 'Position') + ' *', h('input', { name: 'qc_position', value: task.qc_position || '', placeholder: T('VD: Góc dưới kính phòng khách', 'e.g. lower corner of the saloon window'), maxlength: 300 })),
          field(T('Đề xuất cách sửa', 'Suggested fix'), h('textarea', { name: 'qc_suggestion', rows: 2, maxlength: 2000, placeholder: T('Để tổ trưởng nắm rõ (VD: thay part gỗ mới)…', 'So the team leader knows what to do…') }, task.qc_suggestion || ''), null, 'span3'),
          field(T('Kết quả', 'Result'), verdict), field(T('Ghi chú / yêu cầu sửa chữa', 'Note / required fix'), h('textarea', { name: 'qc_note', rows: 3, maxlength: 4000 }), T('Bắt buộc khi Không đạt', 'Required when failing'), 'span3'),
          field(T('Ảnh kiểm tra', 'Inspection photos'), photoPicker(state.urls), null, 'span3'));
        main = h('div', {}, f, h('div', { class: 'btns mt' }, h('button', { class: 'btn primary', onclick: async (e) => {
          const note = f.elements.qc_note.value.trim(), pos = f.elements.qc_position.value.trim();
          if (state.status === 'Fail' && !note) return toast(T('Nhập ghi chú khi đánh Không đạt', 'Enter a note when failing'), 'err');
          if (state.status === 'Fail' && !pos) return toast(T('Nhập vị trí lỗi (POS) khi đánh Không đạt', 'Enter the defect position when failing'), 'err');
          e.target.disabled = true;
          try { await api('PUT', `/mesqc/${task.id}/result`, { qc_status: state.status, qc_note: note, qc_attachment_url: state.urls.join(','), qc_category: f.elements.qc_category.value.trim(), qc_type: f.elements.qc_type.value, qc_position: pos, qc_suggestion: f.elements.qc_suggestion.value.trim() }); toast(T('Đã lưu kết quả kiểm tra', 'Inspection saved')); done(); } catch (er) { fail(er); e.target.disabled = false; }
        } }, T('Xác nhận', 'Confirm'))));
      }
      mount(box, head, h('hr'), main);
    };
    render();
    m = modal(T('Đánh giá QC', 'QC evaluation'), box, { wide: true });
  }

  /* ───────── Đã kiểm tra (Đạt) ───────── */
  async function checkedTab(body, silent) {
    if (!silent) mount(body, loading());
    let rows;
    try { rows = (await api('GET', '/mesqc/checked')).data || []; } catch (e) { return mount(body, empty(e.message)); }
    const F = S.chk = S.chk || { q: '', boat: '', dept: '', only: '' };
    const show = () => {
      const uniq = (k) => [...new Set(rows.map(x => x[k]).filter(Boolean))].sort();
      const q = F.q.trim().toLowerCase();
      const f = rows.filter(r => (!F.boat || r.hull_no === F.boat) && (!F.dept || r.department === F.dept) && (F.only !== 'reopened' || r.reopen_count) && (F.only !== 'override' || (r.qc_overrides || []).length)
        && (!q || `${r.task_name} ${r.hull_no} ${r.qc_note || ''} ${r.qc_by || ''} ${r.qc_position || ''}`.toLowerCase().includes(q)));
      const sel = (key, opts, all) => { const s = select(key, opts.map(o => [o, o]), F[key], { empty: all }); s.addEventListener('change', () => { F[key] = s.value; show(); }); return s; };
      const only = select('only', [['reopened', T('Đã từng mở lại', 'Ever reopened')], ['override', T('Quản lý duyệt cho qua', 'Manager approved')]], F.only, { empty: T('Tất cả', 'All') }); only.addEventListener('change', () => { F.only = only.value; show(); });
      mount(body, h('div', { class: 'filters wrap' }, h('input', { type: 'search', placeholder: T('Tìm việc, tàu, người kiểm…', 'Search task, boat, inspector…'), value: F.q, oninput: debounce(e => { F.q = e.target.value; show(); }) }),
        sel('boat', uniq('hull_no'), T('Tất cả tàu', 'All boats')), sel('dept', uniq('department'), T('Tất cả bộ phận', 'All depts')), only, h('span', { class: 'muted small', text: T(`${f.length} việc · 120 ngày gần nhất`, `${f.length} tasks · last 120 days`) })),
        f.length ? table([{ label: T('Tàu', 'Boat'), render: r => h('div', {}, h('b', { text: r.hull_no }), h('div', { class: 'muted small', text: r.line })) }, { label: T('Công việc', 'Task'), cls: 'wide', render: r => h('div', {}, h('div', { text: r.task_name }), h('div', { class: 'muted small', text: r.department })) },
          { label: T('Người kiểm', 'Inspector'), render: r => h('div', {}, (r.qc_inspector === 'LQC' ? 'LQC · ' : '') + (r.qc_by || '—'), h('div', { class: 'muted small', text: r.qc_end_time ? fmtDateTime(r.qc_end_time) : '' })) },
          { label: T('Nhận xét QC', 'QC comment'), cls: 'wide', render: r => h('div', {}, r.qc_note || '—', (r.qc_type || r.qc_position) ? h('div', { class: 'muted small', text: [r.qc_category, r.qc_type, r.qc_position].filter(Boolean).join(' · ') }) : null, photoStrip(urlsOf(r.qc_attachment_url), r.task_name),
            (r.reopen_count ? pill(T(`Mở lại ${r.reopen_count} lần`, `Reopened ${r.reopen_count}×`), 'sev-major') : null), (r.qc_overrides || []).length ? (o => h('div', { class: 'callout' }, h('b', { text: T('QC gốc: KHÔNG ĐẠT — quản lý duyệt cho qua · ', 'Original QC: FAIL — manager approved · ') }), `${o.override_by} · ${fmtDateTime(o.created_at)}`, h('div', { text: o.reason })))(r.qc_overrides[r.qc_overrides.length - 1]) : null) },
          { label: '', render: r => h('span', { class: 'btns' }, h('button', { class: 'btn sm', onclick: () => recordDialog('reopen', r, () => checkedTab(body)) }, T('Mở lại (rework)', 'Reopen')), h('button', { class: 'btn sm', onclick: () => recordDialog('edit', r, () => checkedTab(body)) }, T('Sửa', 'Edit'))) }], f) : empty(T('Chưa có việc đã kiểm tra khớp bộ lọc', 'No checked tasks match the filters')));
    };
    show();
  }
  function recordDialog(mode, r, reload) {
    const urls = mode === 'edit' ? urlsOf(r.qc_attachment_url) : [];
    const f = h('form', { class: 'form grid3', onsubmit: e => e.preventDefault() });
    f.append(field(T('Loại', 'Type'), select('qc_type', [['Minor', 'Minor'], ['Major', 'Major'], ['Sug/Note', 'Sug/Note']], mode === 'edit' ? (r.qc_type || 'Minor') : 'Minor')),
      field(T('Nhóm lỗi', 'Category'), h('input', { name: 'qc_category', value: r.qc_category || '', maxlength: 120 })), field(T('Vị trí lỗi (POS)', 'Position') + (mode === 'reopen' ? ' *' : ''), h('input', { name: 'qc_position', value: mode === 'edit' ? (r.qc_position || '') : '', maxlength: 300 })),
      field(T('Đề xuất cách sửa', 'Suggested fix'), h('textarea', { name: 'qc_suggestion', rows: 2, maxlength: 2000 }, mode === 'edit' ? (r.qc_suggestion || '') : ''), null, 'span3'),
      field(mode === 'reopen' ? T('Mô tả lỗi mới', 'New defect') + ' *' : T('Nhận xét', 'Note'), h('textarea', { name: 'qc_note', rows: 3, maxlength: 4000 }, mode === 'edit' ? (r.qc_note || '') : ''), mode === 'reopen' ? T('Việc quay về tổ trưởng sửa, giờ làm lại được tính rework', 'The task goes back to the team leader; the time counts as rework') : null, 'span3'),
      field(T('Ảnh', 'Photos'), photoPicker(urls), null, 'span3'));
    const m = modal(mode === 'reopen' ? T('Mở lại việc đã Đạt', 'Reopen a passed task') : T('Sửa nội dung kiểm tra', 'Edit the QC record'), h('div', {}, h('p', {}, h('b', { text: `${r.hull_no} · ${r.task_name}` })), f), { wide: true, actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')),
      h('button', { class: 'btn primary', onclick: async (e) => {
        const note = f.elements.qc_note.value.trim(), pos = f.elements.qc_position.value.trim();
        if (mode === 'reopen' && note.length < 5) return toast(T('Mô tả lỗi mới (ít nhất 5 ký tự)', 'Describe the new defect (5+ characters)'), 'err');
        if (mode === 'reopen' && !pos) return toast(T('Nhập vị trí lỗi (POS)', 'Enter the defect position'), 'err');
        e.target.disabled = true;
        try { await api(mode === 'reopen' ? 'POST' : 'PUT', `/mesqc/${r.id}/${mode}`, { qc_note: note, qc_position: pos, qc_type: f.elements.qc_type.value, qc_category: f.elements.qc_category.value.trim(), qc_suggestion: f.elements.qc_suggestion.value.trim(), qc_attachment_url: urls.join(',') }); toast(T('Đã lưu', 'Saved')); m.close(); reload(); } catch (er) { fail(er); e.target.disabled = false; }
      } }, t('Save'))] });
  }

  /* ───────── Nhân sự QC (chỉ QC Manager / admin MES) ───────── */
  const avatarSrc = (u) => (!u ? '' : /^data:image\//.test(u) ? u : u.includes('/uploads/') ? imgUrl(u) : '');
  function avatar(e, cls = 'qj-av') {
    const ini = () => h('span', { class: cls + ' qj-av-l', text: initials(e.full_name) }), src = avatarSrc(e.avatar_url);
    if (!src) return ini();
    const img = h('img', { class: cls, src, alt: '', loading: 'lazy' });
    img.addEventListener('error', () => img.replaceWith(ini()));
    return img;
  }
  const initials = (n) => String(n || '?').trim().split(/\s+/).slice(-2).map(w => w[0]).join('').toUpperCase();
  const ago = (iso) => {
    if (!iso) return T('Chưa có hoạt động', 'No activity yet');
    const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (m < 2) return T('Vừa xong', 'Just now'); if (m < 60) return T(`${m} phút trước`, `${m} min ago`);
    const hh = Math.round(m / 60); if (hh < 24) return T(`${hh} giờ trước`, `${hh} h ago`);
    return T(`${Math.round(hh / 24)} ngày trước`, `${Math.round(hh / 24)} d ago`);
  };
  async function staffTab(body, silent) {
    if (!silent) mount(body, loading());
    let j; try { j = await api('GET', '/mesqc/staff'); } catch (e) { return mount(body, empty(e.message)); }
    const F = S.stf = S.stf || { q: '', role: '' }, me = (await api('GET', '/mesqc/me')).mes_user || {};
    const show = () => {
      const st = (e) => j.stats[e.employee_code] || { evaluated: 0, passed: 0, failed: 0, last_30d: 0, last_active: null };
      const tot = j.employees.reduce((a, e) => { const x = st(e); return { ev: a.ev + x.evaluated, p: a.p + x.passed, f: a.f + x.failed, m: a.m + x.last_30d }; }, { ev: 0, p: 0, f: 0, m: 0 });
      const nMgr = j.employees.filter(e => e.role !== 'QC').length, rate = tot.p + tot.f ? Math.round(tot.p / (tot.p + tot.f) * 100) : null;
      const kpi = (n, l, sub, cls) => h('div', { class: 'qj-k ' + (cls || '') }, h('div', { class: 'qj-k-n', text: n }), h('div', { class: 'qj-k-l', text: l }), sub ? h('div', { class: 'muted small', text: sub }) : null);
      const q = F.q.trim().toLowerCase();
      const list = j.employees.filter(e => (!F.role || (F.role === 'QCManager') === (e.role !== 'QC')) && (!q || [e.full_name, e.employee_code, e.phone_number].some(v => String(v || '').toLowerCase().includes(q))))
        .sort((a, b) => (b.role !== 'QC') - (a.role !== 'QC') || String(a.full_name).localeCompare(String(b.full_name)));
      const role = select('role', [['QCManager', 'QC Manager'], ['QC', 'QC']], F.role, { empty: T('Tất cả chức vụ', 'All roles') }); role.addEventListener('change', () => { F.role = role.value; show(); });
      mount(body, h('div', { class: 'qj-band' }, kpi(j.employees.length, T('Nhân sự QC', 'QC members'), `${nMgr} QC Manager · ${j.employees.length - nMgr} QC`, 'gold'), kpi(tot.m, T('Đánh giá 30 ngày', 'Evaluations (30 days)'), `${T('Tổng', 'All time')}: ${tot.ev}`, 'blue'), kpi(rate === null ? '—' : rate + '%', T('Tỉ lệ đạt toàn đội', 'Team pass rate'), `${tot.p} ${T('đạt', 'pass')} · ${tot.f} ${T('rớt', 'fail')}`)),
        h('div', { class: 'filters wrap' }, h('input', { type: 'search', placeholder: T('Tìm theo tên, mã NV, số điện thoại…', 'Search name, code, phone…'), value: F.q, oninput: debounce(e => { F.q = e.target.value; show(); }) }), role,
          h('button', { class: 'btn sm', onclick: staffHistory }, T('Lịch sử tài khoản', 'Account history')), h('button', { class: 'btn primary sm', onclick: () => staffForm(null, me, () => staffTab(body)) }, '+ ' + T('Thêm nhân sự', 'Add member'))),
        list.length ? h('div', { class: 'qj-members' }, list.map(e => {
          const x = st(e), dec = x.passed + x.failed, r = dec ? Math.round(x.passed / dec * 100) : null, isMgr = e.role !== 'QC';
          return h('article', { class: 'card qj-member' }, h('div', { class: 'qj-m-top' },
            avatar(e),
            h('div', { class: 'qj-m-id' }, h('b', { text: e.full_name }), h('div', { class: 'muted small', text: 'ID ' + e.employee_code }), pill(isMgr ? 'QC Manager' : 'QC Inspector', isMgr ? 'st-open' : '')),
            h('span', { class: 'btns' }, h('button', { class: 'btn sm', onclick: () => staffForm(e, me, () => staffTab(body)) }, T('Sửa', 'Edit')),
              e.employee_code !== me.code ? h('button', { class: 'btn sm', onclick: async () => { if (await confirmBox(T(`Xóa tài khoản ${e.full_name} khỏi MES?`, `Delete ${e.full_name} from MES?`), T('Xóa', 'Delete'))) { try { await api('DELETE', `/mesqc/staff/${e.id}`); toast(T('Đã xóa', 'Deleted')); staffTab(body); } catch (er) { fail(er); } } } }, T('Xóa', 'Delete')) : null)),
            h('dl', { class: 'facts' }, h('dt', { text: T('Điện thoại', 'Phone') }), h('dd', { text: e.phone_number || '—' }), h('dt', { text: T('Email M365', 'M365 email') }), h('dd', { text: e.email || '—' }), h('dt', { text: T('Ngày vào làm', 'Joined') }), h('dd', { text: e.join_date ? fmtDate(e.join_date) : '—' }),
              h('dt', { text: T('Ngày sinh', 'Birthday') }), h('dd', { text: e.date_of_birth ? fmtDate(e.date_of_birth) : '—' }), h('dt', { text: T('Hoạt động gần nhất', 'Last active') }), h('dd', { text: ago(x.last_active) })),
            h('div', { class: 'qj-perf' }, [[x.evaluated, T('Đã đánh giá', 'Evaluated')], [x.last_30d, T('30 ngày', '30 days')], [x.passed, T('Đạt', 'Pass')], [x.failed, T('Rớt', 'Fail')]].map(([n, l]) => h('div', {}, h('b', { text: n }), h('span', { class: 'muted small', text: l })))),
            h('div', { class: 'muted small', text: r === null ? T('Chưa có kết quả đánh giá', 'No results yet') : `${T('Tỉ lệ đạt', 'Pass rate')} ${r}%` }));
        })) : empty(T('Không tìm thấy nhân viên nào', 'No staff found')));
    };
    show();
  }
  async function staffHistory() {
    let r; try { r = (await api('GET', '/mesqc/staff-history')).data || []; } catch (e) { return fail(e); }
    modal(T('Lịch sử tài khoản QC', 'QC account history'), r.length ? table([{ label: T('Thời gian', 'Time'), render: x => fmtDateTime(x.timestamp) }, { label: T('Người thực hiện', 'By'), render: x => x.changed_by || '—' }, { label: T('Thao tác', 'Action'), render: x => x.action }, { label: T('Nội dung', 'Details'), cls: 'wide', render: x => x.details }], r) : empty(T('Chưa có lịch sử', 'No history yet')), { wide: true });
  }
  function staffForm(e, me, done) {
    const isNew = !e, f = h('form', { class: 'form grid2', onsubmit: ev => ev.preventDefault() });
    let avatarVal = e ? (e.avatar_url || '') : '';
    const av = h('div', {}), drawAv = () => mount(av, avatar({ full_name: e ? e.full_name : '?', avatar_url: avatarVal }));
    drawAv();
    const file = h('input', { type: 'file', accept: 'image/*', class: 'hidden', onchange: async (ev) => { const x = ev.target.files[0]; ev.target.value = ''; if (!x) return; if (x.size > 2 * 1024 * 1024) return toast(T('Ảnh tối đa 2MB', 'Max 2MB'), 'err'); const rd = new FileReader(); rd.onload = () => { avatarVal = rd.result; drawAv(); }; rd.readAsDataURL(x); } });
    const roleSel = me.role === 'SuperAdmin' ? select('role', [['QC', 'QC Inspector'], ['QCManager', 'QC Manager']], e ? e.role : 'QC') : h('input', { name: 'role', value: e ? e.role : 'QC', readonly: true });
    f.append(field(T('Ảnh', 'Photo'), h('div', { class: 'btns' }, av, h('label', { class: 'btn sm' }, T('Tải ảnh', 'Upload'), file), h('button', { type: 'button', class: 'btn sm', onclick: () => { avatarVal = ''; drawAv(); } }, T('Bỏ ảnh', 'Remove'))), null, 'span2'),
      field(T('Mã NV', 'Employee code') + ' *', h('input', { name: 'employee_code', value: e ? e.employee_code : '', maxlength: 40 })), field(T('Họ tên', 'Full name') + ' *', h('input', { name: 'full_name', value: e ? e.full_name : '', maxlength: 120 })),
      field(T('Chức vụ', 'Role'), roleSel), field(T('Số điện thoại', 'Phone'), h('input', { name: 'phone_number', value: e ? (e.phone_number || '') : '', maxlength: 40, placeholder: '0987654321' })),
      field('Email Microsoft 365', h('input', { name: 'email', type: 'email', value: e ? (e.email || '') : '', placeholder: 'ten@example.com' }), T('Để đăng nhập QC Hub / MES bằng Microsoft 365 — phải trùng email này.', 'Used for Microsoft 365 sign-in — must match this email.'), 'span2'),
      field(T('Ngày vào làm', 'Join date'), h('input', { name: 'join_date', type: 'date', value: e && e.join_date ? String(e.join_date).slice(0, 10) : '' })), field(T('Ngày sinh', 'Birthday'), h('input', { name: 'date_of_birth', type: 'date', value: e && e.date_of_birth ? String(e.date_of_birth).slice(0, 10) : '' })),
      field(T('Mật khẩu', 'Password'), h('input', { name: 'password', type: 'password', autocomplete: 'new-password' }), isNew ? T('Đăng nhập MES bằng mật khẩu (không bắt buộc nếu dùng Microsoft 365)', 'Optional if the member signs in with Microsoft 365') : T('Để trống nếu không đổi', 'Leave empty to keep the current one')),
      field(T('Nhập lại mật khẩu', 'Confirm password'), h('input', { name: 'password2', type: 'password', autocomplete: 'new-password' })));
    const m = modal(isNew ? T('Thêm nhân sự QC', 'Add QC member') : T('Sửa thông tin', 'Edit member'), f, { wide: true, actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: async (ev) => {
      const v = (n) => f.elements[n].value.trim();
      if (!v('employee_code') || !v('full_name')) return toast(T('Nhập mã NV và họ tên', 'Enter the code and the name'), 'err');
      if (f.elements.password.value !== f.elements.password2.value) return toast(T('Mật khẩu xác nhận không khớp', 'Passwords do not match'), 'err');
      ev.target.disabled = true;
      const b = { employee_code: v('employee_code'), full_name: v('full_name'), role: f.elements.role.value, phone_number: v('phone_number') || null, email: v('email'), join_date: v('join_date') || null, date_of_birth: v('date_of_birth') || null, avatar_url: avatarVal || null, password: f.elements.password.value || null };
      try { await api(isNew ? 'POST' : 'PUT', isNew ? '/mesqc/staff' : `/mesqc/staff/${e.id}`, b); toast(T('Đã lưu', 'Saved')); m.close(); done(); } catch (er) { fail(er); ev.target.disabled = false; }
    } }, t('Save'))] });
  }

  /* ───────── Lịch sử QC ───────── */
  async function historyTab(body, silent) {
    if (!silent) mount(body, loading());
    let rows;
    try { rows = (await api('GET', '/mesqc/history')).data || []; } catch (e) { return mount(body, empty(e.message)); }
    const LBL = { QC_START: [T('BẮT ĐẦU KIỂM', 'STARTED'), ''], QC_UPDATE: [T('QC ĐÁNH GIÁ', 'EVALUATED'), 'st-closed'], QC_ROUTE: [T('GIAO / THU HỒI LQC', 'LQC ROUTE'), ''], LQC_UPDATE: [T('LQC ĐÁNH GIÁ', 'LQC EVALUATED'), ''],
      QC_OVERRIDE: [T('QUẢN LÝ DUYỆT CHO QUA', 'MANAGER OVERRIDE'), 'sev-major'], QC_REOPEN: [T('MỞ LẠI (REWORK)', 'REOPENED'), 'sev-major'], QC_EDIT: [T('SỬA NỘI DUNG KIỂM', 'RECORD EDITED'), '']};
    mount(body, rows.length ? table([{ label: T('Thời gian', 'Time'), render: x => fmtDateTime(x.timestamp) }, { label: T('Người thực hiện', 'By'), render: x => x.changed_by || '—' },
      { label: T('Thao tác', 'Action'), render: x => pill((LBL[x.action] || [x.action])[0], (LBL[x.action] || [])[1] || '') }, { label: T('Nội dung', 'Details'), cls: 'wide', render: x => x.details }], rows) : empty(T('Chưa có lịch sử', 'No history yet')));
  }
})();
