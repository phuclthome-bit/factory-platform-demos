'use strict';
/* HSE Hub — khung ứng dụng: đăng nhập Microsoft 365 (Auth Code + PKCE), điều hướng theo hash, thanh bên, thông báo. */
const M365 = { clientId: '00000000-0000-0000-0000-000000000000', authority: 'https://login.microsoftonline.com/00000000-0000-0000-0000-000000000001', callbackPath: '/auth/callback.html' };
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rnd = n => b64u(crypto.getRandomValues(new Uint8Array(n)));
async function startM365() {
  const verifier = rnd(48), state = rnd(18), nonce = rnd(18);
  const challenge = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  try { sessionStorage.setItem('hse_m365', JSON.stringify({ verifier, state, nonce, t: Date.now(), ret: location.hash || '#/' })); } catch (e) { return; }
  const p = new URLSearchParams({ client_id: M365.clientId, response_type: 'code', redirect_uri: location.origin + M365.callbackPath, response_mode: 'query', scope: 'openid profile email User.Read', state, nonce, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account' });
  location.assign(M365.authority + '/oauth2/v2.0/authorize?' + p);
}
function setTheme(v) { document.documentElement.setAttribute('data-theme', v); try { localStorage.setItem('hse_theme', v); } catch (e) {} }
const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark';
async function refreshMeta() { HSE.meta = await api('GET', '/meta'); }
async function signOut() { try { await api('POST', '/auth/logout'); } catch (e) {} HSE.me = null; location.hash = '#/'; location.reload(); }

/* [hash, key, icon, label, quyền cần có (chuỗi hoặc mảng — có một là đủ), nhóm] */
const NAV = [
  ['#/', 'home', 'home', 'Home', null, 'Overview'], ['#/dashboard', 'dashboard', 'gauge', 'Dashboard', 'dash.view'],
  ['#/incidents', 'incidents', 'alert', 'Incidents', ['inc.view', 'inc.lessons'], 'Safety'], ['#/observations', 'observations', 'eye', 'Site reports', 'obs.view'],
  ['#/fire', 'fire', 'shield', 'Fire watch', 'fire.view'],
  ['#/activities', 'activities', 'camera', 'Activities', 'act.view', 'Plans & work'], ['#/plans', 'plans', 'cal', 'Yearly plan', 'plan.view'], ['#/monthly', 'monthly', 'list', 'Monthly plan', 'plan.view'], ['#/repairs', 'repairs', 'wrench', 'Maintenance', 'rep.view'],
  ['#/policies', 'policies', 'book', 'Policies & guidelines', 'pol.view', 'Compliance'], ['#/issues', 'issues', 'flag', 'Pending issues', 'issue.view'], ['#/authority', 'authority', 'file', 'Authority reports', 'auth.view'],
  ['#/admin', 'admin', 'gear', 'Administration', 'admin', 'Admin'],
];
const navOK = (n) => !n[4] || [].concat(n[4]).some(can);

function userAvatar() {
  const letter = h('span', { class: 'u-av', 'aria-hidden': 'true', text: (HSE.me.name || '?').trim().slice(0, 1).toUpperCase() });
  if (!HSE.me.has_avatar) return letter;
  const img = h('img', { class: 'u-av', alt: '', src: API + '/me/avatar' });
  img.addEventListener('error', () => img.replaceWith(letter));
  return img;
}
const ROLE_L = { admin: 'Administrator', hse: 'HSE officer', maint: 'Maintenance', manager: 'Manager', viewer: 'Staff' };

function parseRoute() {
  const hash = location.hash.replace(/^#/, '') || '/';
  const [path, qstr] = hash.split('?');
  return { parts: path.split('/').filter(Boolean), query: Object.fromEntries(new URLSearchParams(qstr || '')) };
}
HSE.route = function () {
  const r = parseRoute(), main = $('#main'); if (!main) return;
  const key = r.parts[0] || 'home';
  $$('.nav a').forEach(a => a.classList.toggle('on', a.dataset.key === key));
  $('#nav').classList.remove('open');
  const item = NAV.find(n => n[1] === key) || NAV[0];
  const fn = HSE.pages[key] || HSE.pages.home;
  document.title = t('HSE & Maintenance Hub') + ' — ' + t(item[3]);
  const crumb = $('#crumb'); if (crumb) { clear(crumb); crumb.append(t(item[3]), h('small', { text: t('HSE & Maintenance Hub') })); }
  main.focus({ preventScroll: true }); window.scrollTo(0, 0);
  TR.orig = false; const trb = trBar(), view = h('div', { class: 'view' }); mount(main, key === 'incidents' ? null : trb, view);  /* mỗi lần điều hướng một khung mới: trang cũ tải chậm không ghi đè trang mới */
  if (!navOK(item)) return mount(view, empty(t('Your role has no access to this page')));
  if (key !== 'incidents') watchTx(view, trb);
  Promise.resolve(fn(view, r)).catch(e => mount(view, empty(e.message || String(e))));
};
const go = (hash) => { if (location.hash === hash) HSE.route(); else location.hash = hash; };
const linkHash = (l) => '#' + (l && l.startsWith('/') ? l : '/' + (l || ''));

async function showNotifications() {
  let d; try { d = await api('GET', '/notifications'); } catch (e) { return fail(e); }
  const list = h('ul', { class: 'notif-list' }, d.items.length ? d.items.map(n => h('li', { class: n.read ? '' : 'unread' }, h('a', { href: linkHash(n.link), onclick: () => m.close() }, n.title), h('span', { class: 'muted small', text: fmtDateTime(n.at) }))) : h('li', { class: 'muted', text: t('No notifications') }));
  const m = modal(t('Notifications'), list, { actions: [h('button', { class: 'btn', onclick: async () => { await api('POST', '/notifications/read', {}).catch(fail); HSE.me.unread = 0; renderBadge(); m.close(); } }, t('Mark all as read')), h('button', { class: 'btn primary', onclick: () => m.close() }, t('Close'))] });
  if (d.unread) { api('POST', '/notifications/read', {}).then(() => { HSE.me.unread = 0; renderBadge(); }).catch(() => {}); }
}
function renderBadge() { const b = $('#bell-badge'); if (!b) return; b.textContent = HSE.me.unread > 9 ? '9+' : String(HSE.me.unread); b.classList.toggle('hidden', !HSE.me.unread); }
/* Bộ đếm lượt truy cập 7 ngày ở header (cùng kiểu Design / HR Hub): tổng lượt, biểu đồ cột theo ngày, số thiết bị khác nhau */
function deviceId() {
  try { let d = localStorage.getItem('sw_portal_device_id'); if (!d) { d = 'd' + rnd(12).replace(/[^\w]/g, ''); localStorage.setItem('sw_portal_device_id', d); } return d; } catch (e) { return ''; }
}
function showVisits(j) {
  const b = $('#visitBox'); if (!b || !j || !j.ok) return;
  const mx = Math.max(1, ...j.days.map(d => d.visits));
  b.hidden = false;
  b.title = t('Visits in the last 7 days (one per device per 30 min):') + '\n' + j.days.map(d => d.d.slice(8) + '/' + d.d.slice(5, 7) + ': ' + d.visits + ' ' + t('visits') + ' · ' + d.people + ' ' + t('devices')).join('\n') + '\n' + t('Total: {n} distinct devices', { n: j.people });
  clear(b);
  b.append(h('span', { class: 'vl', text: t('7 days') }), h('b', { text: String(j.visits) }), h('span', { text: t('visits') }),
    h('span', { class: 'vb' }, j.days.map(d => { const i = h('i', {}); i.style.height = Math.max(2, Math.round(d.visits / mx * 16)) + 'px'; return i; })),
    h('span', { text: '·' }), h('b', { text: String(j.people) }), h('span', { text: t('devices') }));
}
function loadVisits(first) {
  const f = first ? api('POST', '/visit', { device: deviceId() }) : api('GET', '/visits');
  f.then(j => { HSE.vis = j; showVisits(j); }).catch(() => {});
}
function profileBox() {
  const m = modal(t('My account'), h('dl', { class: 'kv' }, h('dt', { text: t('Name') }), h('dd', { text: HSE.me.name }), h('dt', { text: 'Email' }), h('dd', { text: HSE.me.email }), (HSE.me.title ? [h('dt', { text: t('Position') }), h('dd', { text: HSE.me.title })] : []), h('dt', { text: t('Role') }), h('dd', { text: t(ROLE_L[HSE.me.role] || HSE.me.role) })),
    { actions: [h('button', { class: 'btn danger', onclick: signOut }, t('Sign out')), h('button', { class: 'btn primary', onclick: () => m.close() }, t('Close'))] });
}

/** Về trang Acme Portal (giống HR / Design Hub): ở hub.example.com thì sang hub.example.com, còn lại dùng đường dẫn tương đối. */
function portalUrl() { return '#'; }
const portalLink = (cls) => h('a', { class: cls, href: portalUrl(), title: t('Back to the Acme Portal') }, h('span', { 'aria-hidden': 'true', text: '←' }), h('span', { class: 'bp-txt', text: ' Acme Portal' }));

function shell() {
  const nav = h('nav', { class: 'nav', id: 'nav', 'aria-label': t('Main navigation') }, h('a', { class: 'nav-brand', href: '#/', style: { padding: '18px 20px 14px' } }, h('img', { src: 'img/logo.png', alt: 'Acme Marine' }), h('b', { text: 'HSE & Maintenance' }), h('small', { text: t('Safety · Health · Environment') })));
  let g = '';
  NAV.filter(navOK).forEach(n => {
    if (n[5] && n[5] !== g) { g = n[5]; nav.append(h('div', { class: 'nav-g', text: t(g) })); }
    nav.append(h('a', { href: n[0], 'data-key': n[1], onclick: () => $('#nav').classList.remove('open') }, icon(n[2], 18), h('span', { text: t(n[3]) })));
  });
  nav.append(h('div', { class: 'nav-foot' }, 'Acme Marine', h('br'), t('Safety is everyone’s responsibility')));
  const top = h('header', { class: 'top' },
    h('button', { class: 'icon-btn burger', 'aria-label': t('Menu'), onclick: () => $('#nav').classList.toggle('open') }, '☰'),
    portalLink('back-portal'),
    h('div', { class: 'crumb', id: 'crumb' }),
    h('div', { class: 'top-r' },
      can('obs.create') ? h('a', { class: 'btn gold sm', href: '#/observations/new' }, icon('plus', 14), h('span', { class: 'hide-m' }, t('Report hazard'))) : null,
      h('span', { class: 'visits', id: 'visitBox', hidden: true }),
      langSeg(l => { setLang(l); api('PUT', '/me', { lang: l }).catch(() => {}); shell(); HSE.route(); }),
      h('button', { class: 'icon-btn', 'aria-label': t('Toggle dark mode'), title: t('Toggle dark mode'), onclick: (e) => { setTheme(isDark() ? 'light' : 'dark'); e.currentTarget.textContent = isDark() ? '☀' : '☾'; } }, isDark() ? '☀' : '☾'),
      h('button', { class: 'icon-btn', 'aria-label': t('Notifications'), onclick: showNotifications }, icon('bell', 17), h('span', { class: 'badge hidden', id: 'bell-badge' })),
      h('button', { class: 'user', onclick: profileBox, 'aria-label': t('My account') }, userAvatar(), h('span', { class: 'uid' }, h('span', { class: 'uname', text: HSE.me.name.split(' ').slice(-2).join(' ') }), h('span', { class: 'urole', text: HSE.me.title || t(ROLE_L[HSE.me.role] || HSE.me.role) })))));
  mount(document.body, h('a', { class: 'skip', href: '#main' }, t('Skip to content')), nav, top, h('main', { id: 'main', tabindex: '-1' }));
  renderBadge(); showVisits(HSE.vis);
}

function loginScreen(err) {
  const lang = langSeg(l => { setLang(l); loginScreen(err); });
  mount(document.body, h('main', { class: 'login' }, h('div', { class: 'login-card' }, h('img', { src: 'img/logo.png', alt: 'Acme Marine', class: 'login-logo' }),
    h('div', { class: 'eyebrow', text: t('Safety · Health · Environment') }), h('h1', { text: 'HSE & Maintenance Hub' }),
    h('p', { class: 'muted', text: t('Incidents, safety plans, policies, maintenance and regulatory reports for Acme Marine — in one place.') }),
    h('button', { class: 'btn primary lg', onclick: startM365 }, h('span', { class: 'ms', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i')), t('Sign in with Microsoft 365')),
    err ? h('div', { class: 'err', role: 'alert', text: err }) : null,
    h('div', { class: 'login-feat' }, h('span', { text: t('Incident investigation') }), h('span', { text: t('KPI dashboard') }), h('span', { text: t('Plans') }), h('span', { text: t('Authority reports') })),
    h('p', { class: 'muted small', text: t('Use your company Microsoft 365 account. Access is logged.') }), lang, portalLink('back-portal login-back'))));
}

(async function boot() {
  let l = ''; try { l = localStorage.getItem('hse_lang') || ''; } catch (e) {}
  setLang(l || ((navigator.language || '').toLowerCase().startsWith('en') ? 'en' : 'vi'));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#nav') && $('#nav').classList.remove('open'); });
  try { HSE.me = await api('GET', '/me'); } catch (e) { return loginScreen(e.status === 403 ? e.message : ''); }
  try { await refreshMeta(); } catch (e) { return loginScreen(e.message); }
  shell(); window.addEventListener('hashchange', HSE.route); HSE.route(); loadVisits(true); setInterval(() => loadVisits(false), 10 * 60 * 1000);
  setInterval(() => { api('GET', '/me').then(m => { HSE.me.unread = m.unread; renderBadge(); }).catch(() => {}); }, 120000);
})();
