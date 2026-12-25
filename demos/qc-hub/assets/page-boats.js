'use strict';
/* ───────────────────────── Boat Files + Boat Photos ───────────────────────── */
function notConfigured(root, what) {
  mount(root, h('div', { class: 'page-h' }, h('h1', { text: what })), h('div', { class: 'card' }, empty(t('No data from drive Q: has arrived yet.'),
    QC.me.role === 'admin' ? t('The QA/QC PC pushes the catalog every hour — check Admin → Folders & scan.') : t('Ask an administrator — the QA/QC catalog has not been received yet.'))));
}
/* Danh mục lấy từ ổ Q:, tệp gốc KHÔNG nằm trên server → mở bằng link cmiopen:// (ứng dụng cài trên máy người dùng, chạy bằng quyền của chính họ trên Q:) */
/* Tệp gốc nằm trên ổ Q: (không copy lên server) → sao chép đường dẫn để dán vào Explorer / hộp thoại Open của Office */
const copyBtn = (f) => f.win_path ? h('button', { class: 'btn sm', type: 'button', title: t('Copy the Q: path'), onclick: () => copyText(f.win_path) }, icon('copy', 14), t('Copy path')) : null;
const openBtn = (f) => copyBtn(f);
function qFresh() {
  const at = QC.meta.sources.scanned_at; if (!at) return null;
  const hrs = (Date.now() - new Date(at).getTime()) / 3600000;
  return h('div', { class: 'muted small' + (hrs > 6 ? ' err' : ''), text: t('Catalog from drive Q: as of {t}', { t: fmtDateTime(at) }) + (hrs > 6 ? ' — ' + t('older than 6 hours: the QA/QC PC may be off.') : '') });
}
QC.pages.boats = async function (root, route) {
  if (!QC.meta.sources.boatfiles && !QC.meta.sources.photos) return notConfigured(root, t('Boat files'));
  if (route.parts[1]) return boatDetail(root, decodeURIComponent(route.parts[1]));
  const S = QC.state.boats = QC.state.boats || {};
  const out = h('div', {});
  async function load() {
    mount(out, loading());
    try {
      const rows = sortBoats(await api('GET', '/boats' + qs({ model: S.model, q: S.q })), S);
      const req = QC.meta.boat_required;
      mount(out, rows.length ? table([{ label: t('Boat'), render: b => h('a', { href: '#/boats/' + encodeURIComponent(b.boat_no), class: 'b', text: b.boat_no }) }, { label: t('Model'), render: b => b.model || '—' },
        ...req.map(c => ({ label: t(c), cls: 'nm', render: b => b.categories[c] ? pill(String(b.categories[c]), 'ok') : pill('—', 'miss') })),
        { label: t('Completeness'), render: b => b.complete ? pill(t('Complete'), 'ok') : pill(t('{n} missing', { n: b.missing.length }), 'warn') }, { label: t('Photos'), render: b => b.photos ? h('a', { href: '#/photos?boat=' + encodeURIComponent(b.boat_no), text: b.photos }) : '—' },
        { label: t('Reports'), render: b => b.reports ? h('a', { href: '#/reports?boat=' + encodeURIComponent(b.boat_no), text: b.reports }) : '—' }, { label: t('Owner'), render: b => b.owner || '—' }, { label: t('Last file'), render: b => fmtDate(b.last) }], rows, { onrow: b => location.hash = '#/boats/' + encodeURIComponent(b.boat_no) })
        : empty(t('No boats found.'), t('Files appear after the first folder scan.')));
    } catch (e) { mount(out, empty(e.message)); }
  }
  const ms = select('model', modelOpts(), S.model, { empty: t('All models') }); ms.addEventListener('change', () => { S.model = ms.value; load(); });
  S.sort = S.sort || 'boat'; S.dir = S.dir || 'asc';
  const so = select('sort', [['boat', t('Sort: boat number')], ['reports', t('Sort: reports')], ['photos', t('Sort: photos')], ['last', t('Sort: latest file')], ['missing', t('Sort: missing groups')]], S.sort); so.setAttribute('aria-label', t('Sort by')); so.addEventListener('change', () => { S.sort = so.value; load(); });
  const dir = h('button', { type: 'button', class: 'btn', title: t('Toggle ascending / descending') }); const setDir = () => { dir.textContent = S.dir === 'asc' ? '↑ ' + t('Low → high') : '↓ ' + t('High → low'); };
  dir.addEventListener('click', () => { S.dir = S.dir === 'asc' ? 'desc' : 'asc'; setDir(); load(); }); setDir();
  mount(root, h('div', { class: 'page-h' }, h('div', {}, h('h1', { text: t('Boat files') }), h('div', { class: 'muted', text: t('Index of the QA/QC records on drive Q: — files are not copied. Use “Copy path” and paste it into Windows Explorer to open the original.') }), qFresh()),
    null),
    h('div', { class: 'filters' }, ms, so, dir, h('input', { type: 'search', placeholder: t('Boat / hull no.'), value: S.q || '', 'aria-label': t('Boat'), oninput: debounce(e => { S.q = e.target.value; load(); }) })), out);
  load();
};

async function boatDetail(root, boat) {
  mount(root, loading());
  let b;
  try { b = await api('GET', '/boats/' + encodeURIComponent(boat)); } catch (e) { return mount(root, empty(e.message)); }
  const owner = h('input', { value: b.owner, maxlength: 160, 'aria-label': t('Owner') }), note = h('textarea', { rows: 2, 'aria-label': t('Note') }, b.note);
  const byCat = {}; b.files.forEach(f => (byCat[f.category] = byCat[f.category] || []).push(f));
  let reps = null; try { reps = can('rep.view') ? await api('GET', '/reports' + qs({ boat: b.boat_no, limit: 8 })) : null; } catch (e) { /* bỏ qua */ }
  const tile = (n, label, sub, cls) => h('div', { class: 'kpi ' + (cls || '') }, h('div', { class: 'kpi-n', text: n }), h('div', { class: 'kpi-l', text: label }), sub ? h('div', { class: 'muted small', text: sub }) : null);
  const done = b.required.filter(r => r.count).length;
  const range = b.photos_first ? `${fmtDate(b.photos_first)} → ${fmtDate(b.photos_last)}` : '';
  mount(root, h('div', { class: 'page-h' }, h('div', {}, h('a', { href: '#/boats', class: 'back', text: '‹ ' + t('Boat files') }), h('h1', {}, b.boat_no, ' ', b.model ? h('span', { class: 'tag', text: b.model }) : null)),
    h('div', { class: 'btns' }, b.folder ? h('button', { class: 'btn', type: 'button', title: b.folder, onclick: () => copyText(b.folder) }, icon('copy', 14), t('Copy folder path')) : null,
      b.photos ? h('a', { class: 'btn', href: '#/photos?boat=' + encodeURIComponent(b.boat_no) }, `▣ ${t('Photos')} (${b.photos})`) : null, b.reports ? h('a', { class: 'btn', href: '#/reports?boat=' + encodeURIComponent(b.boat_no) }, `${t('Reports')} (${b.reports})`) : null)),
    h('div', { class: 'kpis' }, tile(b.files.length, t('Documents'), t('{a} of {b} required groups', { a: done, b: b.required.length }), b.files.length ? '' : 'miss'), tile(b.photos, t('Photos & videos'), range), tile(b.reports, t('Feedback reports'), t('{n} open', { n: b.reports_open }), b.reports_open ? 'open' : ''), tile(b.reports_major, t('Major'), '', b.reports_major ? 'major' : '')),
    h('div', { class: 'cols' }, h('div', { class: 'col-main' },
      can('rep.view') ? h('div', { class: 'card' }, h('h3', { text: `${t('Feedback reports')} (${reps ? reps.total : 0})` }),
        reps && reps.total ? [table([{ label: t('Report'), render: x => h('a', { href: '#/reports/' + x.id, class: 'b nowrap', text: x.code || x.report_no }) }, { label: t('Date'), render: x => fmtDate(x.report_date) }, { label: t('Issue'), cls: 'wide', render: x => h('div', { class: 'clamp', text: x.description }) }, { label: t('Severity'), render: x => sevPill(x.severity) }, { label: t('Status'), render: x => statusPill(x.status) }], reps.items, { onrow: x => location.hash = '#/reports/' + x.id }),
          reps.total > reps.items.length ? h('div', { class: 'center' }, h('a', { class: 'btn', href: '#/reports?boat=' + encodeURIComponent(b.boat_no) }, t('View all {n} reports', { n: reps.total }))) : null] : empty(t('No feedback reports for this boat.'))) : null,
      Object.keys(byCat).length ? Object.entries(byCat).map(([cat, fl]) => h('div', { class: 'card' }, h('h3', { text: `${t(cat)} (${fl.length})` }), table([{ label: t('File'), cls: 'wide', render: f => h('div', {}, h('div', { text: f.name }), h('div', { class: 'muted small', text: f.path })) }, { label: t('Date'), render: f => fmtDate(f.taken_at) }, { label: t('Size'), render: f => fmtSize(f.size) },
        { label: '', render: f => h('span', { class: 'btns' }, openBtn(f), can('boat.manage') ? h('button', { class: 'btn sm', onclick: () => editFileMeta(f, () => boatDetail(root, boat)) }, '✎') : null) }], fl)))
        : h('div', { class: 'card' }, h('h3', { text: t('Documents') }), empty(t('No documents were found for this boat in the Final inspection folder on Q:.'), b.photos ? t('Only photos and videos are indexed for this boat ({n}).', { n: b.photos }) : t('The folder may be empty or not named with the boat number.'))),
      b.recent_photos.length ? h('div', { class: 'card' }, h('h3', { text: `${t('Latest photos')} (${b.photos})` }), table([{ label: t('Date'), render: f => fmtDate(f.taken_at) }, { label: t('File'), cls: 'wide', render: f => f.name }, { label: t('Stage'), render: f => f.stage || '—' }, { label: '', render: f => openBtn(f) }], b.recent_photos),
        h('div', { class: 'center' }, h('a', { class: 'btn', href: '#/photos?boat=' + encodeURIComponent(b.boat_no) }, t('View all {n} photos', { n: b.photos })))) : null),
      h('div', { class: 'col-side' }, h('div', { class: 'card' }, h('h3', { text: t('Completeness') }), h('ul', { class: 'plain' }, b.required.map(r => h('li', {}, h('b', { class: r.count ? 'ok-t' : 'muted', text: r.count ? '✓ ' : '○ ' }), t(r.category), r.count ? h('span', { class: 'muted', text: ` (${r.count})` }) : h('span', { class: 'muted', text: ' — ' + t('missing') }))))),
        h('div', { class: 'card' }, h('h3', { text: t('File owner') }), can('boat.manage') ? [field(t('Responsible for completeness'), owner), field(t('Note'), note), h('button', { class: 'btn primary', onclick: async () => { try { await api('PUT', '/boats/' + encodeURIComponent(b.boat_no), { owner: owner.value, note: note.value }); toast(t('Saved')); } catch (e) { fail(e); } } }, t('Save'))] : h('div', {}, h('p', { text: b.owner || '—' }), b.note ? h('p', { class: 'muted', text: b.note }) : null)))));
}
function editFileMeta(f, done) {
  const tags = h('input', { value: (f.tags || []).join(', '), placeholder: t('comma separated') });
  const sm = select('model_code', modelOpts(), f.model, { empty: '—' }), sc = h('input', { value: f.category || '', maxlength: 80, list: 'cat-l' }), ss = select('stage', QC.meta.stages, f.stage, { empty: '—' }), sb = h('input', { value: f.boat_no || '', maxlength: 40 });
  const dl = h('datalist', { id: 'cat-l' }, [...QC.meta.boat_required, 'Comment list', 'Photo', 'Boat file', 'Other'].map(c => h('option', { value: c })));
  const m = modal(f.name, h('div', { class: 'form grid2' }, field(t('Model'), sm), field(t('Boat / hull no.'), sb), field(t('Category'), sc), field(t('Stage'), ss), field(t('Tags'), tags, null, 'span2'), dl, h('div', { class: 'muted small span2', text: f.path }),
    h('div', { class: 'muted small span2', text: t('Manual changes are kept when the catalog is refreshed.') })), { actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: async () => {
    try { await api('PUT', '/files/' + f.id, { model_code: sm.value, boat_no: sb.value, category: sc.value, stage: ss.value, tags: tags.value.split(',').map(x => x.trim()).filter(Boolean) }); m.close(); toast(t('Saved')); done(); } catch (e) { fail(e); } } }, t('Save'))] });
}

const VIDEO_EXT = ['mp4', 'mov', 'avi', 'mkv', 'wmv', 'm4v', '3gp'];
/* Ảnh tàu: mỗi tàu một dòng + đường dẫn thư mục trên Q: (không liệt kê từng ảnh). Chế độ gắn ảnh vào phiếu / ảnh chưa nhận diện tàu vẫn dùng danh sách chi tiết bên dưới. */
QC.pages.photos = async function (root, route) {
  if (!QC.meta.sources.photos) return notConfigured(root, t('Boat photos'));
  if (route.query.link || route.query.unparsed) return photosDetail(root, route);
  const S = QC.state.photoBoats = QC.state.photoBoats || { sort: 'boat_desc' };
  const list = h('div', {}), count = h('div', { class: 'muted small' });
  async function load() {
    mount(list, loading());
    try {
      const r = await api('GET', '/boat-photos' + qs({ model: S.model, q: S.q, sort: S.sort }));
      count.textContent = t('{n} boats', { n: r.total }) + ' · ' + t('{n} photos', { n: r.photos }) + (r.videos ? ' · ' + t('{n} videos', { n: r.videos }) : '');
      mount(list, r.items.length ? table([{ label: t('Boat'), render: b => h('b', { text: b.boat_no }) }, { label: t('Model'), render: b => b.model || '—' },
        { label: t('Photos'), render: b => b.photos }, { label: t('Videos'), render: b => b.videos || '—' },
        { label: t('Date'), render: b => b.first ? (b.first.slice(0, 10) === b.last.slice(0, 10) ? fmtDate(b.last) : `${fmtDate(b.first)} → ${fmtDate(b.last)}`) : '—' },
        { label: t('Folder on Q:'), render: b => h('div', { class: 'btns' }, b.folders.length ? b.folders.map(f => h('button', { class: 'btn sm', type: 'button', title: f.win_path, onclick: () => copyText(f.win_path) }, icon('copy', 14), t('Copy folder path') + (b.folders.length > 1 ? ` · ${f.name} (${f.n})` : ''))) : '—', b.folders_total > b.folders.length ? h('span', { class: 'muted small', text: `+${b.folders_total - b.folders.length}` }) : null) },
        { label: '', render: b => h('a', { class: 'btn sm', href: '#/boats/' + encodeURIComponent(b.boat_no) }, t('Boat files')) }], r.items) : empty(t('No photos match the filters.')));
      if (r.unmatched) list.append(h('div', { class: 'muted small' }, `${t('{n} files not matched to a boat', { n: r.unmatched })} `, h('a', { href: '#/photos?unparsed=1', text: t('Review unmatched') })));
    } catch (e) { mount(list, empty(e.message)); }
  }
  const so = select('sort', [['boat_desc', t('Sort: boat number, high to low')], ['boat_asc', t('Sort: boat number, low to high')], ['count_desc', t('Sort: most photos')], ['last_desc', t('Sort: latest photo')]], S.sort); so.setAttribute('aria-label', t('Sort by')); so.addEventListener('change', () => { S.sort = so.value; load(); });
  const sm = select('model', modelOpts(), S.model, { empty: t('All models') }); sm.addEventListener('change', () => { S.model = sm.value; load(); });
  mount(root, h('div', { class: 'page-h' }, h('div', {}, h('h1', { text: t('Boat photos') }), h('div', { class: 'muted', text: t('One row per boat. Use “Copy folder path” and paste it into Windows Explorer to open the boat’s photo folder on drive Q:.') }), qFresh())),
    h('div', { class: 'filters wrap' }, sm, h('input', { type: 'search', placeholder: t('Boat / hull no.'), value: S.q || '', 'aria-label': t('Boat'), oninput: debounce(e => { S.q = e.target.value; load(); }) }), so), count, list);
  load();
};
async function photosDetail(root, route) {
  const S = QC.state.photos = QC.state.photos || {};
  ['model', 'boat', 'category', 'stage', 'date_from', 'date_to', 'q', 'tag', 'unparsed'].forEach(k => { if (route.query[k] != null) S[k] = route.query[k]; });
  if (route.fromNav && !route.query.boat) ['boat', 'q', 'tag', 'unparsed'].forEach(k => delete S[k]);
  const linkTo = route.query.link ? +route.query.link : 0;
  const list = h('div', {}), more = h('div', { class: 'center' }), count = h('div', { class: 'muted small' });
  let items = [], total = 0;
  const f = () => ({ kind: 'photo', model: S.model, boat: S.boat, category: S.category, stage: S.stage, date_from: S.date_from, date_to: S.date_to, q: S.q, tag: S.tag, unparsed: S.unparsed });
  function draw() {
    mount(list, items.length ? table([{ label: t('Date'), render: p => fmtDate(p.taken_at) }, { label: t('Boat'), render: p => h('b', { text: p.boat_no || '?' }) }, { label: t('Model'), render: p => p.model || '—' },
      { label: t('Category'), render: p => t(p.category) || '—' }, { label: t('Stage'), render: p => p.stage || '—' },
      { label: t('File'), cls: 'wide', render: p => h('div', {}, h('div', { text: (VIDEO_EXT.includes(p.ext) ? '🎞 ' : '▣ ') + p.name }), (p.tags || []).length ? h('div', { class: 'muted small', text: p.tags.join(', ') }) : null) },
      { label: '', render: p => h('span', { class: 'btns' }, openBtn(p), can('boat.manage') ? h('button', { class: 'btn sm', title: t('Tags'), onclick: () => editFileMeta(p, () => load(true)) }, '✎') : null,
        linkTo ? h('button', { class: 'btn sm primary', onclick: async () => { try { await api('POST', `/reports/${linkTo}/links`, { file_id: p.id }); toast(t('Linked to report')); } catch (e) { fail(e); } } }, t('Link to report')) : null) }], items) : '');
  }
  async function load(reset) {
    if (reset) { items = []; clear(list); }
    mount(more, loading());
    try {
      const r = await api('GET', '/files' + qs({ ...f(), limit: 60, offset: items.length })); total = r.total;
      items = items.concat(r.items); draw();
      count.textContent = t('{n} results', { n: total });
      mount(more, items.length < total ? h('button', { class: 'btn', onclick: () => load(false) }, t('Load more')) : (total ? '' : empty(t('No photos match the filters.'))));
    } catch (e) { mount(more, empty(e.message)); }
  }
  const ctl = (k, el) => { el.addEventListener('change', () => { S[k] = el.value; load(true); }); return el; };
  mount(root, h('div', { class: 'page-h' }, h('div', {}, h('h1', { text: t('Boat photos') }), h('div', { class: 'muted', text: t('Index of the photos and videos on drive Q: — no thumbnails. Use “Copy path” and paste it into Windows Explorer to open the original.') }), qFresh()),
    null),
    linkTo ? h('div', { class: 'callout', text: t('Linking mode: choose “Link to report” on a row.') }) : null,
    h('div', { class: 'filters wrap' }, ctl('model', select('model', modelOpts(), S.model, { empty: t('All models') })), h('input', { type: 'search', placeholder: t('Boat / hull no.'), value: S.boat || '', 'aria-label': t('Boat'), oninput: debounce(e => { S.boat = e.target.value; load(true); }) }),
      ctl('category', select('category', ['Photo', 'Comment list', 'Boat file', 'Other'], S.category, { empty: t('All categories') })), ctl('stage', select('stage', QC.meta.stages, S.stage, { empty: t('All stages') })), ctl('date_from', h('input', { type: 'date', value: S.date_from || '', 'aria-label': t('From') })), ctl('date_to', h('input', { type: 'date', value: S.date_to || '', 'aria-label': t('To') })),
      h('input', { type: 'search', placeholder: t('Search name / tag'), value: S.q || '', oninput: debounce(e => { S.q = e.target.value; load(true); }) }),
      can('boat.manage') ? h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!S.unparsed, onchange: e => { S.unparsed = e.target.checked ? 1 : ''; load(true); } }), t('Needs attention')) : null), count, list, more);
  load(true);
};

/* Sắp xếp danh sách tàu phía trình duyệt: số tàu (SC600 < SC601, so theo số), số phiếu, ảnh, tệp mới nhất, nhóm hồ sơ còn thiếu */
function sortBoats(rows, S) {
  const hull = b => { const m = /^SC\s*(\d+)/i.exec(b.boat_no || ''); return m ? +m[1] : null; };   // thư mục không phải số tàu (LAMINATION, SW 1160R (OLD)…) luôn nằm cuối
  const key = { boat: b => hull(b) ?? 0, reports: b => b.reports || 0, photos: b => b.photos || 0, last: b => b.last ? Date.parse(b.last) || 0 : 0, missing: b => (b.missing || []).length }[S.sort || 'boat'];
  const k = S.dir === 'desc' ? -1 : 1, hs = rows.filter(b => hull(b) !== null), others = rows.filter(b => hull(b) === null).sort((a, b) => String(a.boat_no).localeCompare(String(b.boat_no)));
  hs.sort((a, b) => (key(a) - key(b)) * k || hull(a) - hull(b));
  return hs.concat(others);
}
