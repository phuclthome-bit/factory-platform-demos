/* Static demo: every call to the backend API is answered from assets/demo-data.json (synthetic, scrubbed).
   Config (demo-config.js): window.DEMO = { api: '/x-api/api', route: function (d, path, qs) {...}, pdfRe, imgRe }.
   Writes return ok but nothing is saved. */
(function () {
  'use strict';
  var C = window.DEMO || {}, realFetch = window.fetch.bind(window), P = C.api;
  try { navigator.sendBeacon = function () { return true; }; } catch (e) {}
  var dataP = realFetch(C.dataUrl || 'assets/demo-data.json').then(function (r) { return r.json(); });
  var J = function (o, st) { return new Response(JSON.stringify(o), { status: st || 200, headers: { 'Content-Type': 'application/json' } }); };
  var pdfRe = C.pdfRe || /\/(revisions\/\d+\/file|policies\/\d+\/file|export\/pdf|\.pdf)$/, imgRe = C.imgRe || /\/(attachments\/\d+\/(file|thumb)|source-photo|photo[^/]*|thumb)$/;
  window.fetch = function (url, opt) {
    var u = typeof url === 'string' ? url : (url && url.url) || '', i = u.indexOf(P);
    if (u.indexOf('/tracking') >= 0 && i < 0) return Promise.resolve(J({ ok: true }));
    if (i < 0) return realFetch(url, opt);
    var rest = u.slice(i + P.length), qi = rest.indexOf('?'), path = qi < 0 ? rest : rest.slice(0, qi), qs = new URLSearchParams(qi < 0 ? '' : rest.slice(qi + 1));
    var method = ((opt && opt.method) || 'GET').toUpperCase();
    if (method === 'GET' && C.asset) { var as = C.asset(path); if (as) return realFetch(as); }
    if (method === 'GET' && C.gcodeRe && C.gcodeRe.test(path)) return realFetch('assets/demo.nc');
    var cm, cmap = function (x) { x = decodeURIComponent(x); return x.replace('Site A', 'SA').replace('Site B', 'SB'); };
    if (method === 'GET' && (cm = path.match(/^\/hr\/cam\/img\/(.+)\/([a-z])$/))) return realFetch('assets/cam/img/' + cmap(cm[1]) + '-' + cm[2] + '.jpg');
    if (method === 'GET' && (cm = path.match(/^\/hr\/cam\/live\/(.+)$/)) && /Site/.test(decodeURIComponent(cm[1]))) return realFetch('assets/cam/live-' + cmap(cm[1]) + '-' + (Math.floor(Date.now() / 2500) % 6) + '.jpg');
    if (method === 'GET' && pdfRe.test(path)) return realFetch('assets/demo-sample.pdf');
    if (method === 'GET' && imgRe.test(path)) return realFetch('assets/demo-photo.jpg');
    if (method !== 'GET') { window.__demoNote && window.__demoNote(); return Promise.resolve(J(C.write ? C.write(method, path) : { ok: true, demo: true })); }
    return dataP.then(function (d) {
      var qstr = qs.toString(), key = path + (qstr ? '?' + qstr : ''), r = d[key];
      if (r === undefined && C.route) r = C.route(d, path, qs);
      if (r === undefined) r = d[path];
      if (r === undefined && C.fallback) r = C.fallback(path);
      return r === undefined || r === null ? J({ detail: 'Not in demo data' }, 404) : J(r);
    });
  };
  function fixImgs(root) {
    (root.querySelectorAll ? root.querySelectorAll('img[src*="/avatar"]') : []).forEach(function (el) {
      var n = (new URLSearchParams((el.getAttribute('src').split('?')[1]) || '').get('name') || '?').trim(), c = (n[0] || '?').toUpperCase();
      el.src = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#1e3a8a"/><text x="32" y="43" font-family="sans-serif" font-size="30" fill="#fff" text-anchor="middle">' + c + '</text></svg>');
    });
    (root.querySelectorAll ? root.querySelectorAll('img[src*="' + P + '"],a[href*="' + P + '"]') : []).forEach(function (el) {
      var v = el.getAttribute(el.tagName === 'IMG' ? 'src' : 'href') || '';
      if (/\/avatar/.test(v) || pdfRe.test(v.split('?')[0].replace(P, ''))) return;
      if (/\/(attachments|source-photo|photo|thumb)/.test(v)) el.setAttribute(el.tagName === 'IMG' ? 'src' : 'href', 'assets/demo-photo.jpg');
    });
  }
  document.addEventListener('DOMContentLoaded', function () {
    new MutationObserver(function () { fixImgs(document); }).observe(document.body, { childList: true, subtree: true });
    var b = document.createElement('div');
    b.style.cssText = 'position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:99999;background:#1e3a8a;color:#fff;font:12px system-ui;padding:6px 12px;border-radius:999px;opacity:.92;max-width:92vw;text-align:center;pointer-events:none';
    b.textContent = 'Static demo - synthetic data. Changes are not saved.'; document.body.appendChild(b);
    var t; window.__demoNote = function () { b.textContent = 'Demo only - nothing was saved.'; clearTimeout(t); t = setTimeout(function () { b.textContent = 'Static demo - synthetic data. Changes are not saved.'; }, 3000); };
  });
})();
