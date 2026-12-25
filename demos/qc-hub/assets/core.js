/* QC Hub — lõi giao diện: DOM helper (không dùng innerHTML với dữ liệu → chống XSS), API, i18n, toast, modal. */
'use strict';
const QC = window.QC = Object.assign(window.QC || {}, { me: null, meta: null, lang: 'vi' });
const API = '/qc-api/api';

/* ───────── DOM ───────── */
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'text') el.textContent = v;
    else if (k === 'value') el.value = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  const add = (c) => { if (c == null || c === false) return; if (Array.isArray(c)) c.forEach(add); else el.append(c.nodeType ? c : document.createTextNode(String(c))); };
  kids.forEach(add);
  return el;
}
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
function mount(el, ...kids) { clear(el); kids.forEach(k => k && el.append(k.nodeType ? k : document.createTextNode(k))); return el; }

/* ───────── i18n: khoá là câu tiếng Anh; VI tra trong bảng ───────── */
function t(s, vars) {
  let out = (QC.lang === 'vi' && QC.VI[s]) || s;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replace(`{${k}}`, v);
  return out;
}
/* Công tắc ngôn ngữ: hiện rõ cả VI | EN, ngôn ngữ đang dùng được tô sáng */
function langSeg(onpick) {
  return h('div', { class: 'lang-seg', role: 'group', 'aria-label': t('Language') }, ['vi', 'en'].map(l => h('button', { type: 'button', class: 'seg' + (QC.lang === l ? ' on' : ''), 'aria-pressed': QC.lang === l ? 'true' : 'false', title: l === 'vi' ? 'Tiếng Việt' : 'English', onclick: () => { if (QC.lang !== l) onpick(l); } }, l.toUpperCase())));
}
function setLang(l) { QC.lang = l === 'en' ? 'en' : 'vi'; try { localStorage.setItem('qc_lang', QC.lang); } catch (e) {} document.documentElement.lang = QC.lang; }

/* ───────── API ───────── */
class ApiError extends Error { constructor(status, detail) { super(detail); this.status = status; } }
async function api(method, path, body) {
  const opt = { method, credentials: 'same-origin', headers: { 'X-QC-Client': '1' } };
  if (body instanceof FormData) opt.body = body;
  else if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  let r;
  try { r = await fetch(API + path, opt); } catch (e) { throw new ApiError(0, t('Cannot reach the server')); }
  if (r.status === 401) { if (QC.me) { QC.me = null; location.reload(); } throw new ApiError(401, t('Please sign in')); }
  const ct = r.headers.get('content-type') || '';
  const data = ct.includes('json') ? await r.json().catch(() => ({})) : null;
  if (!r.ok) {
    let d = data && data.detail;
    if (Array.isArray(d)) d = d.map(x => x.msg).join('; ');
    throw new ApiError(r.status, typeof d === 'string' ? d : `HTTP ${r.status}`);
  }
  return data;
}
const qs = (o) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v !== '' && v != null && v !== 0 && v !== false) p.set(k, v === true ? 1 : v); const s = p.toString(); return s ? '?' + s : ''; };

/* ───────── Thông báo / hộp thoại ───────── */
function toast(msg, kind = 'ok') {
  let box = $('#toasts');
  if (!box) { box = h('div', { id: 'toasts', 'aria-live': 'polite' }); document.body.append(box); }
  const el = h('div', { class: 'toast ' + kind, role: 'status' }, msg);
  box.append(el);
  setTimeout(() => el.remove(), kind === 'err' ? 7000 : 3500);
}
const fail = (e) => toast(e && e.message ? e.message : String(e), 'err');

function modal(title, body, { wide = false, actions = [], onclose, fullscreen = false } = {}) {
  const prev = document.activeElement;
  const close = () => { if (document.fullscreenElement) { try { document.exitFullscreen(); } catch (e) { /* bỏ qua */ } } back.remove(); document.removeEventListener('keydown', esc); if (prev && prev.focus) prev.focus(); if (onclose) onclose(); };
  const esc = (e) => { if (e.key === 'Escape') close(); };
  const box = h('div', { class: 'modal' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'modal-h' }, h('h2', { text: title }), h('span', { class: 'modal-h-r' }, fullscreen && document.fullscreenEnabled ? h('button', { type: 'button', class: 'icon-btn', 'aria-label': t('Full screen'), title: t('Full screen'), onclick: () => { if (document.fullscreenElement) document.exitFullscreen(); else box.requestFullscreen(); } }, icon('expand', 18)) : null, h('button', { class: 'icon-btn', 'aria-label': t('Close'), onclick: close }, '✕'))),
    h('div', { class: 'modal-b' }, body),
    actions.length ? h('div', { class: 'modal-f' }, actions) : null);
  const back = h('div', { class: 'backdrop', onmousedown: (e) => { if (e.target === back) close(); } }, box);
  document.body.append(back);
  document.addEventListener('keydown', esc);
  const first = $('input,select,textarea', box); if (first) first.focus();
  return { close, box };
}
function confirmBox(msg, okLabel = 'OK') {
  return new Promise(res => {
    let done = false; const finish = (v) => { if (!done) { done = true; res(v); } };
    const m = modal(t('Confirm'), h('p', { text: msg }), { onclose: () => finish(false), actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: () => { finish(true); m.close(); } }, okLabel)] });
  });
}
function promptBox(title, label, { required = true, minLen = 5, okLabel = 'OK' } = {}) {
  return new Promise(res => {
    let done = false; const finish = (v) => { if (!done) { done = true; res(v); } };
    const ta = h('textarea', { rows: 4, 'aria-label': label }), err = h('div', { class: 'err' });
    const m = modal(title, h('div', {}, h('label', { class: 'lbl' }, label), ta, err), { onclose: () => finish(null), actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')),
      h('button', { class: 'btn primary', onclick: () => { const v = ta.value.trim(); if (required && v.length < minLen) { err.textContent = t('Please enter at least {n} characters', { n: minLen }); return; } finish(v); m.close(); } }, okLabel)] });
  });
}

/* ───────── Định dạng ───────── */
const pad = (n) => String(n).padStart(2, '0');
function fmtDate(s) { if (!s) return '—'; const d = new Date(s.length === 10 ? s + 'T00:00:00' : s); if (isNaN(d)) return s; return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; }
function fmtDateTime(s) { if (!s) return '—'; const d = new Date(s); if (isNaN(d)) return s; return `${fmtDate(d.toISOString().slice(0, 10).replace(/-/g, '-'))} ${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function fmtSize(n) { if (n < 1024) return n + ' B'; if (n < 1048576) return (n / 1024).toFixed(0) + ' KB'; return (n / 1048576).toFixed(1) + ' MB'; }
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

const STATUS = { new: 'New', assigned: 'Assigned', in_progress: 'In progress', pending_qc: 'Pending QC verification', closed: 'Closed' };
function pill(text, cls) { return h('span', { class: 'pill ' + cls }, text); }
const statusPill = (s) => pill(t(STATUS[s] || s), 'st-' + s);
const sevPill = (s) => pill(s === 'major' ? t('Major') : t('Minor'), 'sev-' + s);
const can = (p) => !!(QC.me && QC.me.perms.includes(p));
const deptName = (c) => { const d = (QC.meta.departments || []).find(x => x.code === c); return d ? d.name : (c || '—'); };

/* ───────── Form ───────── */
function field(label, input, hint, cls = '') { return h('div', { class: 'field ' + cls }, h('label', { class: 'lbl' }, label), input, hint ? h('div', { class: 'hint', text: hint }) : null); }
function select(name, options, value, { empty = null, onchange = null, disabled = false } = {}) {
  const s = h('select', { name });
  if (disabled) s.disabled = true;
  if (onchange) s.addEventListener('change', onchange);
  if (empty !== null) s.append(h('option', { value: '' }, empty));
  options.forEach(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; s.append(h('option', { value: v, selected: v === value }, l)); });
  return s;
}
const modelOpts = () => QC.meta.models.map(m => [m.code, m.code]);
const deptOpts = () => QC.meta.departments.map(d => [d.code, d.name]);
function val(form, name) { const el = form.elements[name]; return el ? el.value.trim() : ''; }
async function shrink(file, max = 2560) {  /* thu nhỏ ảnh trên máy trước khi tải lên: nhanh hơn trên mạng nội bộ / điện thoại */
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 1.5e6) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.86));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
  } catch (e) { return file; }
}
function fileInput(name, { multiple = true, accept = 'image/*,.pdf,.doc,.docx,.xls,.xlsx', capture = false, onchange } = {}) {
  const inp = h('input', { type: 'file', name, multiple, accept, class: 'file-input' });
  if (capture) inp.setAttribute('capture', 'environment');
  const prev = h('div', { class: 'thumbs' });
  inp.addEventListener('change', () => {
    clear(prev);
    [...inp.files].forEach(f => prev.append(f.type.startsWith('image/') ? h('img', { src: URL.createObjectURL(f), alt: f.name, class: 'thumb' }) : h('span', { class: 'chip', text: f.name })));
    if (onchange) onchange();
  });
  return h('div', {}, inp, prev);
}

/* ───────── Bảng / trạng thái rỗng ───────── */
function empty(msg, sub) { return h('div', { class: 'empty' }, h('div', { class: 'empty-t', text: msg }), sub ? h('div', { class: 'muted', text: sub }) : null); }
function loading() { return h('div', { class: 'loading', role: 'status' }, h('span', { class: 'spin' }), t('Loading…')); }
function table(cols, rows, { onrow, cls = '' } = {}) {
  const th = h('thead', {}, h('tr', {}, cols.map(c => h('th', { class: c.cls || '', scope: 'col' }, c.label))));
  const tb = h('tbody', {});
  rows.forEach(r => {
    const tr = h('tr', onrow ? { tabindex: 0, class: 'clickable', onclick: (e) => { if (!e.target.closest('a,button,select,input')) onrow(r); }, onkeydown: (e) => { if (e.key === 'Enter' && !e.target.closest('a,button,select,input')) onrow(r); } } : {});
    cols.forEach(c => tr.append(h('td', { class: c.cls || '', 'data-label': typeof c.label === 'string' ? c.label : '' }, c.render(r))));
    tb.append(tr);
  });
  return h('div', { class: 'table-wrap' }, h('table', { class: 'tbl ' + cls }, th, tb));
}
function tabs(items, active, onpick) {
  return h('div', { class: 'tabs', role: 'tablist' }, items.map(([k, l, n]) => h('button', { role: 'tab', 'aria-selected': k === active ? 'true' : 'false', class: 'tab' + (k === active ? ' on' : ''), onclick: () => onpick(k) }, l, n ? h('span', { class: 'count', text: n }) : null)));
}
function pager(total, offset, limit, go) {
  if (total <= limit) return h('div', { class: 'muted small', text: t('{n} results', { n: total }) });
  const pages = Math.ceil(total / limit), cur = Math.floor(offset / limit);
  return h('div', { class: 'pager' }, h('span', { class: 'muted small', text: t('{n} results', { n: total }) }),
    h('button', { class: 'btn sm', disabled: cur === 0, onclick: () => go((cur - 1) * limit) }, '‹'), h('span', { class: 'small', text: `${cur + 1} / ${pages}` }), h('button', { class: 'btn sm', disabled: cur >= pages - 1, onclick: () => go((cur + 1) * limit) }, '›'));
}
function debounce(fn, ms = 300) { let id; return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); }; }
function lightbox(items, idx, extra) {
  let i = idx;
  const img = h('img', { alt: '' }), cap = h('div', { class: 'lb-cap' }), side = h('div', { class: 'lb-side' });
  const show = () => { const it = items[i]; img.src = it.src; cap.textContent = `${i + 1}/${items.length} — ${it.title || ''}`; clear(side); if (extra) extra(it, side, show); };
  const m = modal(t('Photo'), h('div', { class: 'lb' }, h('button', { class: 'lb-nav', 'aria-label': 'Prev', onclick: () => { i = (i - 1 + items.length) % items.length; show(); } }, '‹'), h('div', { class: 'lb-main' }, img, cap), h('button', { class: 'lb-nav', 'aria-label': 'Next', onclick: () => { i = (i + 1) % items.length; show(); } }, '›'), side), { wide: true });
  m.box.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { i = (i - 1 + items.length) % items.length; show(); } if (e.key === 'ArrowRight') { i = (i + 1) % items.length; show(); } });
  show();
  return m;
}
function copyText(s) { try { navigator.clipboard.writeText(s); toast(t('Copied')); } catch (e) { const ta = h('textarea', { value: s }); document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast(t('Copied')); } }

/* ───────────────────────── Icon, nút biểu tượng, menu ⋯, xem Excel chỉ đọc ───────────────────────── */
const ICON_SHAPES = {
  eye: [['path', 'M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z'], ['circle', { cx: 12, cy: 12, r: 3 }]],
  download: [['path', 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'], ['path', 'M7 10l5 5 5-5'], ['path', 'M12 15V3']],
  copy: [['rect', { x: 9, y: 9, width: 13, height: 13, rx: 2 }], ['path', 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1']],
  more: [['circle', { cx: 5, cy: 12, r: 1.5 }], ['circle', { cx: 12, cy: 12, r: 1.5 }], ['circle', { cx: 19, cy: 12, r: 1.5 }]],
  grid: [['rect', { x: 3, y: 3, width: 18, height: 18, rx: 2 }], ['path', 'M3 9h18M3 15h18M9 3v18']],
  edit: [['path', 'M12 20h9'], ['path', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z']],
  search: [['circle', { cx: 11, cy: 11, r: 7 }], ['path', 'M21 21l-4.3-4.3']],
  home: [['path', 'M3 11l9-8 9 8'], ['path', 'M5 10v10h14V10']],
  alert: [['path', 'M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z'], ['path', 'M12 9v4'], ['path', 'M12 17h.01']],
  tool: [['path', 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.4 2.4-2.4-.6-.6-2.4z']],
  xcircle: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', 'M15 9l-6 6M9 9l6 6']],
  boat: [['path', 'M2 18h20l-3 3H5z'], ['path', 'M12 3v13'], ['path', 'M12 4l7 11h-7']],
  image: [['rect', { x: 3, y: 3, width: 18, height: 18, rx: 2 }], ['circle', { cx: 8.5, cy: 8.5, r: 1.5 }], ['path', 'M21 15l-5-5L5 21']],
  send: [['path', 'M22 2L11 13'], ['path', 'M22 2l-7 20-4-9-9-4 20-7z']],
  trash: [['path', 'M3 6h18'], ['path', 'M8 6V4h8v2'], ['path', 'M19 6l-1 14H6L5 6'], ['path', 'M10 11v6M14 11v6']],
  expand: [['path', 'M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3']],
};
function icon(name, size = 16) {
  const s = sv('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
  (ICON_SHAPES[name] || []).forEach(([tag, a]) => s.append(sv(tag, typeof a === 'string' ? { d: a } : a)));
  return s;
}
/* nút chỉ có biểu tượng (có nhãn cho trình đọc màn hình + tooltip) */
function iconBtn(name, label, { onclick, href, download, target, cls = '' } = {}) {
  const el = href ? h('a', { class: 'icon-act ' + cls, href, download, target, rel: target ? 'noopener' : null }) : h('button', { type: 'button', class: 'icon-act ' + cls, onclick });
  el.setAttribute('aria-label', label); el.setAttribute('title', label); el.append(icon(name)); return el;
}
/* menu ⋯ : danh sách đặt cố định theo vị trí nút để không bị bảng cắt */
function kebab(items) {
  const btn = iconBtn('more', t('More actions')); btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false');
  const list = h('div', { class: 'menu-list hidden', role: 'menu' }, items.filter(Boolean).map(i => { const b = h('button', { type: 'button', role: 'menuitem', class: 'menu-i' + (i.danger ? ' danger' : '') }, i.label); b.addEventListener('click', () => { close(); i.onclick(); }); return b; }));
  const away = (e) => { if (!list.contains(e.target) && !btn.contains(e.target)) close(); };
  function close() { list.classList.add('hidden'); btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('click', away, true); window.removeEventListener('scroll', close, true); }
  btn.addEventListener('click', () => {
    if (!list.classList.contains('hidden')) return close();
    document.querySelectorAll('.menu-list:not(.hidden)').forEach(x => x.classList.add('hidden'));
    const r = btn.getBoundingClientRect(); list.classList.remove('hidden'); list.style.top = Math.round(r.bottom + 4) + 'px'; list.style.right = Math.round(window.innerWidth - r.right) + 'px';
    btn.setAttribute('aria-expanded', 'true'); document.addEventListener('click', away, true); window.addEventListener('scroll', close, true);
  });
  return h('span', { class: 'menu' }, btn, list);
}
/* Excel chỉ đọc: dữ liệu + định dạng cơ bản từ server; mọi ô là text (không HTML, không công thức, không kết nối ngoài) */
async function openSheet(rid, title) {
  const bar = h('div', { class: 'sheet-tabs', role: 'tablist' }), view = h('div', { class: 'sheet-view' }, loading());
  const m = modal(title, h('div', {}, h('div', { class: 'muted small sheet-note', text: t('Read-only preview. Formatting is simplified — download the file for the full version.') }), bar, view), { wide: true, fullscreen: true });
  async function load(i) {
    mount(view, loading());
    try {
      const s = await api('GET', `/docs/revisions/${rid}/sheet?i=${i}`);
      mount(bar, ...s.sheets.map((n, k) => h('button', { type: 'button', role: 'tab', class: 'tab' + (k === s.index ? ' on' : ''), 'aria-selected': k === s.index ? 'true' : 'false', onclick: () => { if (k !== s.index) load(k); } }, n)));
      const covered = new Set(), span = {};
      s.merges.forEach(([r1, c1, r2, c2]) => { span[r1 + ',' + c1] = [r2 - r1 + 1, c2 - c1 + 1]; for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) if (r !== r1 || c !== c1) covered.add(r + ',' + c); });
      let last = s.rows.length - 1; while (last > 0 && s.rows[last].every(x => !(x && (x.t != null ? x.t : x)))) last--;
      const tb = h('tbody', {});
      s.rows.slice(0, last + 1).forEach((row, r) => tb.append(h('tr', {}, row.map((cell, c) => {
        if (covered.has(r + ',' + c)) return null;
        const o = typeof cell === 'string' ? { t: cell } : cell, td = h('td', { text: o.t || '' }), sp = span[r + ',' + c];
        if (sp) { td.rowSpan = sp[0]; td.colSpan = sp[1]; }
        if (o.b) td.style.fontWeight = '700'; if (o.bg) td.style.backgroundColor = '#' + o.bg; if (o.fc) td.style.color = '#' + o.fc; if (o.al) td.style.textAlign = o.al;
        return td;
      }))));
      const cg = h('colgroup', {}, s.widths.map(w => { const col = h('col', {}); col.style.width = Math.max(48, Math.min(380, Math.round(w * 8))) + 'px'; return col; }));
      mount(view, h('table', { class: 'sheet' }, cg, tb), s.more_rows || s.more_cols ? h('div', { class: 'muted small sheet-note', text: t('Showing the first 300 rows × 26 columns — download the file to see everything.') }) : null);
    } catch (e) { mount(view, empty(e.message)); }
  }
  load(0); return m;
}
