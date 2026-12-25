'use strict';
/* QC Hub — khung ứng dụng: đăng nhập Microsoft 365 (Auth Code + PKCE), điều hướng theo hash, thanh bên, thông báo. */
const M365 = { clientId: '00000000-0000-0000-0000-000000000000', authority: 'https://login.microsoftonline.com/00000000-0000-0000-0000-000000000001', callbackPath: '/auth/callback.html' };
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rnd = n => b64u(crypto.getRandomValues(new Uint8Array(n)));
async function startM365() {
  const verifier = rnd(48), state = rnd(18), nonce = rnd(18);
  const challenge = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  try { sessionStorage.setItem('qc_m365', JSON.stringify({ verifier, state, nonce, t: Date.now(), ret: location.hash || '#/' })); } catch (e) { return; }
  const p = new URLSearchParams({ client_id: M365.clientId, response_type: 'code', redirect_uri: location.origin + M365.callbackPath, response_mode: 'query', scope: 'openid profile email User.Read', state, nonce, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account' });
  location.assign(M365.authority + '/oauth2/v2.0/authorize?' + p);
}

function setTheme(v) { document.documentElement.setAttribute('data-theme', v); try { localStorage.setItem('qc_theme', v); } catch (e) {} }
async function refreshMeta() { QC.meta = await api('GET', '/meta'); }

const NAV = [['#/', 'home', '⌂', 'Home', null], ['#/docs', 'docs', '▤', 'Documents', 'docs.view'], ['#/reports', 'reports', '⚑', 'Feedback reports', 'rep.view'], ['#/dashboard', 'dashboard', '◔', 'Dashboards', 'dash.view'], ['#/capa', 'capa', '✚', 'CAPA / 8D', 'rep.view'], ['#/qcjobs', 'qcjobs', '☑', 'Task inspection', 'mesqc.use'],
  ['#/fmea', 'fmea', '△', 'FMEA register', 'fmea.view'], ['#/boats', 'boats', '⚓', 'Boat files', 'boat.view'], ['#/photos', 'photos', '▣', 'Boat photos', 'photo.view'], ['#/admin', 'admin', '⚙', 'Administration', 'admin']];

async function signOut() { try { await api('POST', '/auth/logout'); } catch (e) {} QC.me = null; location.hash = '#/'; location.reload(); }

/* Ảnh chân dung = ảnh nhân viên của HR Hub (bot Zalo chép sang, ghép theo email); chưa có ảnh thì chữ cái đầu của tên */
function userAvatar() {
  const letter = h('span', { class: 'u-av', 'aria-hidden': 'true', text: (QC.me.name || '?').trim().slice(0, 1).toUpperCase() });
  if (!QC.me.has_avatar) return letter;
  const img = h('img', { class: 'u-av im', alt: '', src: API + '/me/avatar' });
  img.addEventListener('error', () => img.replaceWith(letter));
  return img;
}

const NAV_TIPS = { capa: 'CAPA = Corrective And Preventive Action: fix the root cause of a defect that keeps coming back and prevent it from returning. 8D = the 8-step method: D1 team · D2 problem · D3 containment · D4 root cause · D5 corrective action · D6 implementation · D7 prevention · D8 closure.' };

function parseRoute() {
  const hash = location.hash.replace(/^#/, '') || '/';
  const [path, qstr] = hash.split('?');
  return { parts: path.split('/').filter(Boolean), query: Object.fromEntries(new URLSearchParams(qstr || '')), fromNav: false };
}
let NAV_CLICK = false;
QC.route = function () {
  const r = parseRoute(); r.fromNav = NAV_CLICK; NAV_CLICK = false;
  const main = $('#main'); if (!main) return;
  const key = r.parts[0] || 'home';
  $$('.nav a').forEach(a => a.classList.toggle('on', a.dataset.key === key));
  $('#nav').classList.remove('open');
  let fn;
  if (key === 'reports') fn = r.parts[1] === 'new' ? QC.pages.reportNew : r.parts[1] ? QC.pages.reportDetail : QC.pages.reports;
  else fn = QC.pages[key] || QC.pages.home;
  document.title = t('Quality Web Hub') + ' — ' + t((NAV.find(n => n[1] === key) || NAV[0])[3]);
  main.focus({ preventScroll: true }); window.scrollTo(0, 0);
  const view = h('div', { class: 'view' }); mount(main, view);  // mỗi lần điều hướng một khung mới: trang cũ tải chậm không ghi đè được trang mới
  Promise.resolve(fn(view, r)).catch(e => { mount(view, empty(e.message || String(e))); });
};

function loginScreen(err) {
  const lang = langSeg(l => { setLang(l); loginScreen(err); });
  mount(document.body, h('main', { class: 'login' }, h('div', { class: 'login-card' }, h('img', { src: 'img/logo.png', alt: 'Acme Marine', class: 'login-logo' }), h('h1', { text: t('Quality Web Hub') }),
    h('p', { class: 'muted', text: t('Controlled documents, quality feedback reports, dashboards and boat records for Acme Marine.') }),
    h('button', { class: 'btn primary lg', onclick: startM365 }, h('span', { class: 'ms', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i')), t('Sign in with Microsoft 365')),
    err ? h('div', { class: 'err', role: 'alert', text: err }) : null, h('p', { class: 'muted small', text: t('Use your company Microsoft 365 account. Access is logged.') }), lang)));
}

async function bell() {
  const b = $('#bell-n'); if (!b) return;
  try { const n = await api('GET', '/notifications'); b.textContent = n.unread || ''; b.classList.toggle('hidden', !n.unread); QC.notifs = n.items; } catch (e) { /* bỏ qua */ }
}
function notifPanel() {
  const list = h('ul', { class: 'notif-list' }, (QC.notifs || []).slice(0, 15).map(n => h('li', { class: n.read ? '' : 'unread' }, h('a', { href: n.link ? '#' + n.link : '#/', onclick: () => m.close() }, n.title), h('span', { class: 'muted small', text: fmtDateTime(n.at) }))));
  const m = modal(t('Notifications'), (QC.notifs || []).length ? list : empty(t('No notifications yet')), { actions: [h('button', { class: 'btn', onclick: async () => { await api('POST', '/notifications/read', {}); m.close(); bell(); } }, t('Mark all as read'))] });
}
function prefsPanel() {
  const subs = new Set(QC.me.subscribe_models);
  const boxes = [['*', t('All models')], ...QC.meta.models.map(x => [x.code, x.code])].map(([c, l]) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: subs.has(c), onchange: e => e.target.checked ? subs.add(c) : subs.delete(c) }), l));
  const m = modal(t('My preferences'), h('div', {}, h('p', { class: 'muted', text: `${QC.me.name} · ${QC.me.email} · ${t(ROLE_L[QC.me.role])}${QC.me.department ? ' · ' + deptName(QC.me.department) : ''}` }), h('h4', { text: t('Notify me when a new document revision is released for:') }), h('div', { class: 'checks' }, boxes)),
    { actions: [h('button', { class: 'btn', onclick: signOut }, t('Sign out')), h('button', { class: 'btn', onclick: () => m.close() }, t('Cancel')), h('button', { class: 'btn primary', onclick: async () => { try { QC.me = { ...QC.me, ...(await api('PUT', '/me', { subscribe_models: [...subs], lang: QC.lang })) }; m.close(); toast(t('Saved')); } catch (e) { fail(e); } } }, t('Save'))] });
}
function bellIcon() { const s = sv('svg', { viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }); s.append(sv('path', { d: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9' }), sv('path', { d: 'M13.7 21a2 2 0 0 1-3.4 0' })); return s; }
function shell() {
  const visible = NAV.filter(n => !n[4] || can(n[4])).filter(n => n[1] !== 'boats' || QC.meta.sources.boatfiles || QC.meta.sources.photos || can('boat.manage')).filter(n => n[1] !== 'photos' || QC.meta.sources.photos);
  mount(document.body,
    h('a', { href: '#main', class: 'skip' }, t('Skip to content')),
    h('header', { class: 'top' }, h('button', { class: 'icon-btn burger', 'aria-label': 'Menu', onclick: () => $('#nav').classList.toggle('open') }, '☰'), h('a', { href: '#/', class: 'brand' }, h('img', { src: 'img/logo.png', alt: 'Acme Marine' }), h('span', { class: 'brand-sep', 'aria-hidden': 'true' }), h('span', { class: 'brand-t' }, h('b', { text: t('Quality Hub') }), h('small', { text: 'ACME MARINE · QA / QC' }))),
      h('div', { class: 'top-r' }, h('button', { class: 'icon-btn', 'aria-label': t('Notifications'), onclick: notifPanel }, bellIcon(), h('span', { id: 'bell-n', class: 'badge hidden' })),
        langSeg(async l => { setLang(l); try { await api('PUT', '/me', { lang: QC.lang }); } catch (e) {} shell(); QC.route(); bell(); QC.chat.mount(); }),
        h('button', { class: 'icon-btn', 'aria-label': t('Theme'), onclick: () => setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark') }, '◐'),
        h('button', { class: 'user', onclick: prefsPanel, title: QC.me.email }, userAvatar(), h('span', { class: 'uid' }, h('b', { class: 'uname', text: QC.me.name }), h('small', { class: 'urole', text: t(ROLE_L[QC.me.role] || '') }))),
        h('button', { class: 'btn sm', onclick: signOut }, t('Sign out')))),
    h('div', { class: 'layout' }, h('nav', { id: 'nav', class: 'nav', 'aria-label': 'Main' }, visible.map(([href, key, ico, label]) => h('a', { href, 'data-key': key, title: NAV_TIPS[key] ? t(NAV_TIPS[key]) : null, onclick: () => { NAV_CLICK = true; } }, h('span', { class: 'ico', 'aria-hidden': 'true', text: ico }), t(label)))),
      h('main', { id: 'main', tabindex: '-1' })));
}

async function boot() {
  let l = null; try { l = localStorage.getItem('qc_lang'); } catch (e) {}
  setLang(l || ((navigator.language || '').toLowerCase().startsWith('en') ? 'en' : 'vi'));
  mount(document.body, loading());
  try { QC.me = await api('GET', '/me'); } catch (e) { return loginScreen(e.status === 403 ? e.message : ''); }
  try { await refreshMeta(); } catch (e) { return loginScreen(e.message); }
  if (QC.me.lang && !localStorage.getItem('qc_lang')) setLang(QC.me.lang);
  shell(); window.addEventListener('hashchange', QC.route); QC.route(); bell(); setInterval(bell, 60000); QC.chat.mount();
}
document.addEventListener('DOMContentLoaded', boot);
