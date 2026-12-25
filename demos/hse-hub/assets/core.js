/* HSE Hub — lõi giao diện: DOM helper (không innerHTML với dữ liệu → chống XSS; không setAttribute('style') → hợp CSP), API, i18n, toast, modal, form. */
'use strict';
const HSE = window.HSE = Object.assign(window.HSE || {}, { me: null, meta: null, lang: 'vi', pages: {} });
const API = '/hse-api/api';

/* ───────── DOM ───────── */
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'text') el.textContent = v;
    else if (k === 'tx') continue;  /* xử lý bên dưới: nội dung dữ liệu tự dịch */
    else if (k === 'value') el.value = v;
    else if (k === 'style') Object.assign(el.style, v);  /* object → CSSOM (CSP cho phép); chuỗi sẽ bị bỏ */
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  if (attrs && attrs.tx && attrs.text != null && String(attrs.text).trim() !== '') txMark(el, String(attrs.text), typeof attrs.tx === 'number' && attrs.tx > 1 ? attrs.tx : 0);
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
  let out = (HSE.lang === 'vi' && HSE.VI[s]) || s;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replace(`{${k}}`, v);
  return out;
}
function langSeg(onpick) {
  return h('div', { class: 'lang-seg', role: 'group', 'aria-label': t('Language') }, ['vi', 'en'].map(l => h('button', { type: 'button', class: 'seg' + (HSE.lang === l ? ' on' : ''), 'aria-pressed': HSE.lang === l ? 'true' : 'false', title: l === 'vi' ? 'Tiếng Việt' : 'English', onclick: () => { if (HSE.lang !== l) onpick(l); } }, l.toUpperCase())));
}
function setLang(l) { HSE.lang = l === 'en' ? 'en' : 'vi'; try { localStorage.setItem('hse_lang', HSE.lang); } catch (e) {} document.documentElement.lang = HSE.lang; }
const bi = (o, base = 'title') => (HSE.lang === 'vi' ? (o[base + '_vi'] || o[base + '_en']) : (o[base + '_en'] || o[base + '_vi'])) || '';  /* nội dung song ngữ trong dữ liệu */

/* ── Dịch tự động nội dung sự cố (Gemini) sang ngôn ngữ đang chọn; dữ liệu gốc không đổi. Bản dịch được lưu đệm ở server nên lần sau hiện ngay. ── */
const TR = { c: { vi: {}, en: {} }, orig: false };
const clipTxt = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return n && s.length > n ? s.slice(0, n - 1) + '…' : s; };
function txMark(el, s, clip) {  /* đánh dấu phần tử chứa nội dung nhập tay (VI/EN lẫn lộn); hiện ngay bản dịch nếu đã có trong bộ nhớ đệm */
  el.classList.add('tx'); el.dataset.o = s; if (clip) el.dataset.clip = String(clip);
  const v = TR.orig ? s : (TR.c[HSE.lang][s] || s);
  el.textContent = clip ? clipTxt(v, clip) : v;
  return el;
}
function T(text, o = {}) {
  if (text == null || String(text).trim() === '') return null;
  return txMark(h('span', {}), String(text), o.clip || 0);
}
function trApply(root) {
  const L = HSE.lang;
  root.querySelectorAll('.tx[data-o]').forEach(e => { const o = e.dataset.o, v = TR.orig ? o : (TR.c[L][o] || o); const w = e.dataset.clip ? clipTxt(v, +e.dataset.clip) : v; if (e.textContent !== w) e.textContent = w; });
}
function trBar() {
  const bar = h('div', { class: 'tr-bar', hidden: true }), msg = h('span', { class: 'tr-msg' }), btn = h('button', { class: 'btn sm', type: 'button' });
  bar.append(h('span', { class: 'tr-ico', 'aria-hidden': 'true', text: 'VI⇄EN' }), msg, btn);
  bar.set = (state, root) => {
    const L = HSE.lang, changed = [...root.querySelectorAll('.tx[data-o]')].some(e => (TR.c[L][e.dataset.o] || e.dataset.o) !== e.dataset.o);
    if (state === 'fail' && !changed) { bar.hidden = false; msg.textContent = t('Automatic translation is unavailable — showing the original text.'); btn.hidden = true; return; }
    if (state !== 'load' && !changed) { bar.hidden = true; return; }
    bar.hidden = false; btn.hidden = state === 'load';
    msg.textContent = state === 'load' ? t('Translating with Gemini…') : (TR.orig ? t('Showing the original text.') : t(L === 'vi' ? 'Content auto-translated to Vietnamese by Gemini.' : 'Content auto-translated to English by Gemini.'));
    btn.textContent = TR.orig ? t('Show translation') : t('Show original');
    btn.onclick = () => { TR.orig = !TR.orig; trApply(root); bar.set('done', root); };
  };
  return bar;
}
async function autoTranslate(root, bar) {
  const L = HSE.lang, need = [...new Set([...root.querySelectorAll('.tx[data-o]')].map(e => e.dataset.o).filter(o => !(o in TR.c[L])))];
  trApply(root);
  if (!need.length) return bar.set('done', root);
  bar.set('load', root); let failed = false;
  for (let k = 0; k < need.length; k += 25) {
    if (!root.isConnected) return;
    try { const r = await api('POST', '/translate', { texts: need.slice(k, k + 25), target: L }); Object.assign(TR.c[L], r.map); if (r.failed) failed = true; trApply(root); } catch (e) { failed = true; break; }
  }
  if (failed) need.forEach(o => { if (!(o in TR.c[L])) TR.c[L][o] = o; });
  if (root.isConnected) bar.set(failed ? 'fail' : 'done', root);
}

/* theo dõi một khung trang: nội dung mới hiện ra (lọc, tìm, đổi tab…) tự được dịch sang ngôn ngữ đang chọn */
function watchTx(view, bar) {
  let timer = 0, busy = false, again = false;
  const run = async () => {
    if (busy) { again = true; return; }
    busy = true;
    try { do { again = false; if (!view.isConnected) return; await autoTranslate(view, bar); } while (again); } finally { busy = false; }
  };
  const obs = new MutationObserver(() => { if (!view.isConnected) { obs.disconnect(); return; } clearTimeout(timer); timer = setTimeout(run, 150); });
  obs.observe(view, { childList: true, subtree: true });
  timer = setTimeout(run, 0);
}
/* dòng phụ của tiêu đề trang chứa dữ liệu nhập tay (title giữ nguyên, ví dụ mã hồ sơ) */
function pageHeadTx(title, sub, ...actions) { const el = pageHead(title, sub, ...actions), s = el.querySelector('.sub'); if (s && sub) txMark(s, String(sub)); return el; }
/* trường song ngữ (title_vi/title_en…): thiếu bản của ngôn ngữ đang chọn thì lấy bản kia và cho Gemini dịch */
const biP = (o, base = 'title', sep = '_') => { const own = o[base + sep + HSE.lang]; return { text: bi(o, base), tx: !own }; };

/* ───────── API ───────── */
class ApiError extends Error { constructor(status, detail) { super(detail); this.status = status; } }
async function api(method, path, body) {
  const opt = { method, credentials: 'same-origin', headers: { 'X-HSE-Client': '1' } };
  if (body instanceof FormData) opt.body = body;
  else if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  let r;
  try { r = await fetch(API + path, opt); } catch (e) { throw new ApiError(0, t('Cannot reach the server')); }
  if (r.status === 401) { if (HSE.me) { HSE.me = null; location.reload(); } throw new ApiError(401, t('Please sign in')); }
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
const can = (p) => !!(HSE.me && HSE.me.perms.includes(p));

/* ───────── Thông báo / hộp thoại ───────── */
function toast(msg, kind = 'ok') {
  let box = $('#toasts');
  if (!box) { box = h('div', { id: 'toasts', 'aria-live': 'polite' }); document.body.append(box); }
  const el = h('div', { class: 'toast ' + kind, role: 'status' }, msg);
  box.append(el);
  setTimeout(() => el.remove(), kind === 'err' ? 7000 : 3500);
}
const fail = (e) => toast(e && e.message ? e.message : String(e), 'err');

function modal(title, body, { wide = false, actions = [], onclose } = {}) {
  const prev = document.activeElement;
  const close = () => { back.remove(); document.removeEventListener('keydown', esc); if (prev && prev.focus) prev.focus(); if (onclose) onclose(); };
  const esc = (e) => { if (e.key === 'Escape') close(); };
  const box = h('div', { class: 'modal' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'modal-h' }, h('h2', { text: title }), h('span', { class: 'modal-h-r' }, h('button', { class: 'icon-btn', 'aria-label': t('Close'), onclick: close }, '✕'))),
    h('div', { class: 'modal-b' }, body),
    actions.length ? h('div', { class: 'modal-f' }, actions) : null);
  const back = h('div', { class: 'backdrop', onmousedown: (e) => { if (e.target === back) close(); } }, box);
  document.body.append(back);
  document.addEventListener('keydown', esc);
  const first = $('input,select,textarea', box); if (first && !first.type?.match(/file|date/)) first.focus();
  return { close, box };
}
function confirmBox(msg, okLabel = 'OK', danger = false) {
  return new Promise(res => {
    let done = false; const finish = (v) => { if (!done) { done = true; res(v); } };
    const m = modal(t('Confirm'), h('p', { text: msg }), { onclose: () => finish(false), actions: [h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), onclick: () => { finish(true); m.close(); } }, okLabel)] });
  });
}
function promptBox(title, label, { required = true, minLen = 3, okLabel = 'OK' } = {}) {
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
function fmtDateTime(s) { if (!s) return '—'; const d = new Date(s); if (isNaN(d)) return s; return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; }
function fmtSize(n) { if (n < 1024) return n + ' B'; if (n < 1048576) return (n / 1024).toFixed(0) + ' KB'; return (n / 1048576).toFixed(1) + ' MB'; }
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fmtN = (v, d = 0) => v == null ? '—' : Number(v).toLocaleString(HSE.lang === 'vi' ? 'de-DE' : 'en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const fmtVND = (v) => v == null ? '—' : (Math.abs(v) >= 1e9 ? fmtN(v / 1e9, 2) + ' ' + t('bn') : Math.abs(v) >= 1e6 ? fmtN(v / 1e6, 1) + ' ' + t('M') : fmtN(v)) + ' ₫';
const pct = (v) => v == null ? '—' : Math.round(v * 100) + '%';
const daysFrom = (s) => Math.round((new Date(today() + 'T00:00:00') - new Date(s + 'T00:00:00')) / 864e5);
function dueText(s) { if (!s) return ''; const d = -daysFrom(s); return d < 0 ? t('{n} days overdue', { n: -d }) : d === 0 ? t('due today') : t('in {n} days', { n: d }); }

function pill(text, cls = '') { return h('span', { class: 'pill ' + cls }, text); }
const KIND = { near_miss: ['Near miss', 'info'], first_aid: ['First aid', 'ok'], medical: ['Medical treatment', 'warn'], lti: ['Lost time injury', 'bad'], fire: ['Fire', 'bad'], property: ['Property damage', 'warn'], environment: ['Environmental', 'info'] };
const kindPill = (k) => pill(t((KIND[k] || [k])[0]), (KIND[k] || [0, ''])[1]);
const SEVP = { critical: 'bad', high: 'bad', medium: 'warn', low: 'ok' };
const sevPill = (s) => pill(t({ critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' }[s] || s), SEVP[s] || '');
const INC_ST = ['reported', 'investigating', 'actions', 'closed'];
const INC_ST_L = { reported: 'Reported', investigating: 'Investigating', actions: 'Corrective actions', closed: 'Closed' };
const PLAN_ST = { complete: ['Complete', 'ok'], in_progress: ['In progress', 'info'], on_hold: ['On hold', ''], overdue: ['Overdue', 'bad'], needs_review: ['Needs review', 'warn'], needs_update: ['Needs update', 'warn'] };
const planPill = (s) => pill(t((PLAN_ST[s] || [s])[0]), (PLAN_ST[s] || [0, ''])[1]);
const deptName = (c) => { const d = (HSE.meta.departments || []).find(x => x.code === c); return d ? d.name : (c || '—'); };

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
const deptOpts = () => HSE.meta.departments.map(d => [d.code, d.name]);
const val = (form, name) => { const el = form.elements[name]; return el ? el.value.trim() : ''; };
async function shrink(file, max = 2560) {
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
function fileInput(name, { multiple = true, accept = 'image/*,.pdf,.doc,.docx,.xls,.xlsx', capture = false } = {}) {
  const inp = h('input', { type: 'file', name, multiple, accept, class: 'file-input' });
  if (capture) inp.setAttribute('capture', 'environment');
  const prev = h('div', { class: 'thumbs' });
  inp.addEventListener('change', () => { clear(prev); [...inp.files].forEach(f => prev.append(f.type.startsWith('image/') ? h('img', { src: URL.createObjectURL(f), alt: f.name, class: 'thumb' }) : h('span', { class: 'chip', text: f.name }))); });
  return h('div', {}, inp, prev);
}
async function uploadFiles(owner, id, input, caption = '') {  /* tải ảnh / tệp đã chọn lên đối tượng; trả số tệp */
  const files = [...(input && input.files || [])];
  if (!files.length) return 0;
  const fd = new FormData();
  for (const f of files) fd.append('file', await shrink(f));
  if (caption) fd.append('caption', caption);
  await api('POST', `/attachments/${owner}/${id}`, fd);
  return files.length;
}

/* ───────── Bảng / trạng thái ───────── */
function empty(msg, sub) { return h('div', { class: 'empty' }, h('div', { class: 'empty-t', text: msg }), sub ? h('div', { class: 'muted', text: sub }) : null); }
function loading() { return h('div', { class: 'loading', role: 'status' }, h('span', { class: 'spin' }), t('Loading…')); }
function table(cols, rows, { onrow, cls = '', rowCls } = {}) {
  const th = h('thead', {}, h('tr', {}, cols.map(c => h('th', { class: c.cls || '', scope: 'col' }, c.label))));
  const tb = h('tbody', {});
  rows.forEach(r => {
    if (r && r.__section) { tb.append(h('tr', { class: 'sec' }, h('td', { colspan: cols.length }, r.__section))); return; }
    const tr = h('tr', Object.assign(onrow ? { tabindex: 0, class: 'clickable', onclick: (e) => { if (!e.target.closest('a,button,select,input,.menu')) onrow(r); }, onkeydown: (e) => { if (e.key === 'Enter' && !e.target.closest('a,button,select,input')) onrow(r); } } : {}, rowCls && rowCls(r) ? { class: ((onrow ? 'clickable ' : '') + rowCls(r)) } : {}));
    cols.forEach(c => tr.append(h('td', { class: c.cls || '', 'data-label': typeof c.label === 'string' ? c.label : '' }, c.render(r))));
    tb.append(tr);
  });
  return h('div', { class: 'table-wrap' }, h('table', { class: 'tbl ' + cls }, th, tb));
}
function tabs(items, active, onpick) {
  return h('div', { class: 'tabs', role: 'tablist' }, items.map(([k, l, n]) => h('button', { role: 'tab', 'aria-selected': k === active ? 'true' : 'false', class: 'tab' + (k === active ? ' on' : ''), onclick: () => onpick(k) }, l, n != null && n !== '' ? h('span', { class: 'count', text: n }) : null)));
}
function segCtl(items, active, onpick) { return h('div', { class: 'seg-ctl', role: 'group' }, items.map(([k, l]) => h('button', { type: 'button', class: k === active ? 'on' : '', 'aria-pressed': k === active ? 'true' : 'false', onclick: () => onpick(k) }, l))); }
function debounce(fn, ms = 300) { let id; return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); }; }
function lightbox(items, idx) {
  let i = idx;
  const img = h('img', { alt: '' }), cap = h('div', { class: 'lb-cap' });
  const show = () => { const it = items[i]; img.src = it.src; cap.textContent = `${i + 1}/${items.length}${it.title ? ' — ' + it.title : ''}`; };
  const m = modal(t('Photo'), h('div', { class: 'lb' }, h('button', { class: 'lb-nav', 'aria-label': 'Prev', onclick: () => { i = (i - 1 + items.length) % items.length; show(); } }, '‹'), h('div', { class: 'lb-main' }, img, cap), h('button', { class: 'lb-nav', 'aria-label': 'Next', onclick: () => { i = (i + 1) % items.length; show(); } }, '›')), { wide: true });
  m.box.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { i = (i - 1 + items.length) % items.length; show(); } if (e.key === 'ArrowRight') { i = (i + 1) % items.length; show(); } });
  show(); return m;
}
const thumbUrl = (id) => `${API}/attachments/${id}/thumb`, fileUrl = (id, inline) => `${API}/attachments/${id}/file${inline ? '?inline=1' : ''}`;
function photoStrip(atts, onDelete) {  /* lưới ảnh + tệp đính kèm của một đối tượng */
  const imgs = atts.filter(a => a.image), docs = atts.filter(a => !a.image);
  const box = h('div', {});
  if (imgs.length) box.append(h('div', { class: 'thumbs' }, imgs.map((a, k) => h('span', { style: { position: 'relative' } }, h('img', { class: 'thumb', style: { width: '110px', height: '82px', cursor: 'zoom-in' }, src: thumbUrl(a.id), alt: a.caption || a.name, loading: 'lazy', onclick: () => lightbox(imgs.map(x => ({ src: fileUrl(x.id, true), title: x.caption || '' })), k) }),
    onDelete ? h('button', { class: 'icon-act', style: { position: 'absolute', right: '2px', top: '2px', background: 'rgba(255,255,255,.85)', width: '22px', height: '22px' }, 'aria-label': t('Delete'), onclick: () => onDelete(a) }, '✕') : null))));
  docs.forEach(a => box.append(h('div', {}, h('a', { href: fileUrl(a.id), download: a.name }, icon('file', 14), ' ' + a.name), h('span', { class: 'muted small', text: ' · ' + fmtSize(a.size) }), onDelete ? h('button', { class: 'icon-act', 'aria-label': t('Delete'), onclick: () => onDelete(a) }, '✕') : null)));
  return box;
}
function copyText(s) { try { navigator.clipboard.writeText(s); toast(t('Copied')); } catch (e) { toast(s); } }

/* ───────── Icon (SVG, nét 1.8) ───────── */
const NS = 'http://www.w3.org/2000/svg';
function sv(tag, attrs, ...kids) { const el = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v); kids.forEach(c => c != null && el.append(c.nodeType ? c : document.createTextNode(String(c)))); return el; }
const ICON = {
  home: ['M3 11l9-8 9 8', 'M5 10v10h14V10'], gauge: ['M12 14l4-5', 'M3.5 17a9 9 0 1 1 17 0', 'M5 17h14'], alert: ['M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z', 'M12 9v4', 'M12 17h.01'],
  eye: ['M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'], camera: ['M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z', 'M12 10a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'],
  cal: ['M3 5h18v16H3z', 'M3 10h18', 'M8 3v4', 'M16 3v4'], list: ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'], book: ['M4 19.5A2.5 2.5 0 0 1 6.5 17H20', 'M4 19.5V4.5A2.5 2.5 0 0 1 6.5 2H20v15H6.5A2.5 2.5 0 0 0 4 19.5z'],
  flag: ['M4 22V4', 'M4 4h13l-2 4 2 4H4'], file: ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'M14 2v6h6', 'M9 13h6', 'M9 17h6'], gear: ['M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'],
  plus: ['M12 5v14', 'M5 12h14'], download: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M7 10l5 5 5-5', 'M12 15V3'], edit: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z'], trash: ['M3 6h18', 'M8 6V4h8v2', 'M19 6l-1 14H6L5 6'],
  bell: ['M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9', 'M13.7 21a2 2 0 0 1-3.4 0'], shield: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'M9 12l2 2 4-4'], wrench: ['M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.4 2.4-2.4-.6-.6-2.4z'],
  search: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'M21 21l-4.3-4.3'], check: ['M5 13l4 4L19 7'], pdf: ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'M14 2v6h6'], more: ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'], users: ['M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M23 21v-2a4 4 0 0 0-3-3.9', 'M16 3.1a4 4 0 0 1 0 7.8'],
  kit: ['M3 8h18v12H3z', 'M9 8V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3', 'M12 11v6', 'M9 14h6'],
};
function icon(name, size = 18) { const s = sv('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }); (ICON[name] || []).forEach(d => s.append(sv('path', { d }))); return s; }
function iconBtn(name, label, { onclick, href, download, target, cls = '' } = {}) {
  const el = href ? h('a', { class: 'icon-act ' + cls, href, download, target, rel: target ? 'noopener' : null }) : h('button', { type: 'button', class: 'icon-act ' + cls, onclick });
  el.setAttribute('aria-label', label); el.setAttribute('title', label); el.append(icon(name, 16)); return el;
}
function kebab(items) {
  const btn = iconBtn('more', t('More actions')); btn.setAttribute('aria-haspopup', 'menu');
  const list = h('div', { class: 'menu-list hidden', role: 'menu' }, items.filter(Boolean).map(i => { const b = h('button', { type: 'button', role: 'menuitem', class: 'menu-i' + (i.danger ? ' danger' : '') }, i.label); b.addEventListener('click', () => { close(); i.onclick(); }); return b; }));
  const away = (e) => { if (!list.contains(e.target) && !btn.contains(e.target)) close(); };
  function close() { list.classList.add('hidden'); document.removeEventListener('click', away, true); window.removeEventListener('scroll', close, true); }
  btn.addEventListener('click', () => {
    if (!list.classList.contains('hidden')) return close();
    document.querySelectorAll('.menu-list:not(.hidden)').forEach(x => x.classList.add('hidden'));
    const r = btn.getBoundingClientRect(); list.classList.remove('hidden'); list.style.top = Math.round(r.bottom + 4) + 'px'; list.style.right = Math.round(window.innerWidth - r.right) + 'px';
    document.addEventListener('click', away, true); window.addEventListener('scroll', close, true);
  });
  return h('span', { class: 'menu' }, btn, list);
}
function pageHead(title, sub, ...actions) { return h('div', { class: 'page-h' }, h('div', {}, h('h1', { text: title }), sub ? h('div', { class: 'sub', text: sub }) : null), h('div', { class: 'sp' }, actions)); }
function card(title, body, actions, cls = '') { return h('section', { class: 'card ' + cls }, title || actions ? h('div', { class: 'card-h' }, title ? h('h3', { text: title }) : null, actions ? h('div', { class: 'sp' }, actions) : null) : null, body); }
function openPdf(url, title) {  /* xem PDF ngay trong hộp thoại (cùng nguồn gốc, CSP frame-src 'self') */
  const m = modal(title, h('iframe', { class: 'pdf-frame', src: url, title }), { wide: true, actions: [h('a', { class: 'btn', href: url.replace('inline=1', 'inline=0'), target: '_blank', rel: 'noopener' }, t('Open in new tab')), h('button', { class: 'btn primary', onclick: () => m.close() }, t('Close'))] });
  return m;
}
