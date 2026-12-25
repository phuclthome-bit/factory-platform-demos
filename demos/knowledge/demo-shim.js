/* Static demo: every call to the backend API is answered from assets/demo-data.json (invented data).
   Login accepts any ID / password. Writes return ok but nothing is saved. Translation is a stub. */
(function () {
  'use strict';
  var P = 'acme-api/api', realFetch = window.fetch.bind(window);
  try { navigator.sendBeacon = function () { return true; }; } catch (e) {}
  var dataP = realFetch('assets/demo-data.json').then(function (r) { return r.json(); });
  var J = function (o, st) { return new Response(JSON.stringify(o), { status: st || 200, headers: { 'Content-Type': 'application/json' } }); };
  var b64 = function (o) { return btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  var TOKEN = b64({ alg: 'none' }) + '.' + b64({ sub: 'demoadmin', role: 'superadmin' }) + '.demo';
  var COL = ['#1e3a8a', '#0f766e', '#b45309', '#6d28d9', '#15803d', '#be185d', '#0369a1', '#7c2d12'];
  window.__avt = function (enc) {
    var n = ''; try { n = decodeURIComponent(enc || ''); } catch (e) { n = String(enc || ''); }
    var w = n.trim().split(/\s+/).filter(Boolean), ini = ((w[0] || '?')[0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(), h = 0;
    for (var i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="' + COL[h % COL.length] + '"/><text x="48" y="62" font-family="Arial,sans-serif" font-size="40" font-weight="700" fill="#fff" text-anchor="middle">' + ini + '</text></svg>';
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  };
  window.fetch = function (url, opt) {
    var u = typeof url === 'string' ? url : (url && url.url) || '', i = u.indexOf(P);
    if (i < 0 && u.indexOf('/tracking') >= 0) return Promise.resolve(J({ ok: true }));
    if (i < 0) return realFetch(url, opt);
    var path = u.slice(i + P.length + 1).split('?')[0], method = ((opt && opt.method) || 'GET').toUpperCase();
    if (method === 'GET') {
      if (path === 'get-acme-data') return dataP.then(function (d) { return J(d); });
      if (path === 'toolbox-talk') return dataP.then(function (d) { return J(d._toolbox); });
      if (path === 'weekly-training') return dataP.then(function (d) { return J(d._weekly); });
      return Promise.resolve(J({ ok: true }));
    }
    if (path === 'acme-login') return Promise.resolve(J({ id: 'demoadmin', role: 'admin', name: 'Demo Admin', line: '', token: TOKEN }));
    if (path === 'translate') { var t = ''; try { t = JSON.parse(opt.body).text || ''; } catch (e) {} return Promise.resolve(J({ vi: t, en: t, sourceLang: 'en' })); }
    window.__demoNote && window.__demoNote();
    return Promise.resolve(J({ ok: true, dataVersion: 2, demo: true }));
  };
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.createElement('div');
    b.style.cssText = 'position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:99999;background:#1e3a8a;color:#fff;font:12px system-ui;padding:6px 12px;border-radius:999px;opacity:.92;max-width:92vw;text-align:center;pointer-events:none';
    var base = 'Static demo - invented data. Admin sign-in: any ID and password. Nothing is saved.';
    b.textContent = base; document.body.appendChild(b);
    var t; window.__demoNote = function () { b.textContent = 'Demo only - nothing was saved.'; clearTimeout(t); t = setTimeout(function () { b.textContent = base; }, 2500); };
  });
})();
