/* Static demo: every call to the backend API is answered from assets/demo-data.json (synthetic, scrubbed).
   Reads are filtered client-side where the UI sends filters; writes return ok but nothing is saved. */
(function () {
  'use strict';
  var realFetch = window.fetch.bind(window), P = '/hse-api/api';
  var dataP = realFetch('assets/demo-data.json').then(function (r) { return r.json(); });
  var J = function (o, st) { return new Response(JSON.stringify(o), { status: st || 200, headers: { 'Content-Type': 'application/json' } }); };
  var items = function (d, k) { return (d[k] && d[k].items) || []; };
  var has = function (v, q) { return !q || JSON.stringify(v).toLowerCase().indexOf(q.toLowerCase()) >= 0; };
  function route(d, path, qs) {
    var qstr = qs.toString(), key = path + (qstr ? '?' + qstr : '');
    if (d[key] !== undefined) return d[key];
    if (d[path] !== undefined && !/^\/(incidents|observations|activities|policies|repairs|dashboard|kpi|plans)$/.test(path)) return d[path];
    var q = qs, m;
    if (path === '/incidents') {
      var l = items(d, '/incidents').filter(function (x) {
        return (!q.get('year') || String(x.date).slice(0, 4) === q.get('year')) && (!q.get('kind') || x.kind === q.get('kind')) && (!q.get('dept') || x.dept === q.get('dept')) && (!q.get('status') || x.status === q.get('status')) && has(x, q.get('q'));
      });
      return Object.assign({}, d['/incidents'], { items: l, total: l.length });
    }
    if (path === '/observations') {
      var o = items(d, '/observations').filter(function (x) { return (!q.get('status') || x.status === q.get('status')) && (!q.get('kind') || x.kind === q.get('kind')) && has(x, q.get('q')); });
      return Object.assign({}, d['/observations'], { items: o });
    }
    if (path === '/activities') {
      var a = items(d, '/activities?limit=120').filter(function (x) { return (!q.get('team') || x.team === q.get('team')) && (!q.get('category') || x.category === q.get('category')) && (!q.get('year') || String(x.date).slice(0, 4) === q.get('year')) && (!q.get('month') || +String(x.date).slice(5, 7) === +q.get('month')) && has(x, q.get('q')); });
      return Object.assign({}, d['/activities?limit=120'], { items: a, total: a.length });
    }
    if (path === '/policies') return d['/policies?all=1'] || d['/policies'];
    if (path === '/repairs') return d['/repairs'];
    if (path === '/dashboard') return d['/dashboard?year=' + q.get('year')] || d['/dashboard?year=2026'];
    if ((m = path.match(/^\/kpi\/(\d+)/))) return d['/kpi/' + m[1]] || d['/kpi/2026'];
    if (path === '/plans/yearly') return d['/plans/yearly?plan=' + q.get('plan') + '&year=' + q.get('year')] || d['/plans/yearly?plan=' + q.get('plan') + '&year=2026'] || { items: [] };
    if (path === '/plans/monthly') return d['/plans/monthly?year=' + q.get('year') + '&month=' + q.get('month')] || d['/plans/monthly?year=2026&month=12'] || { items: [] };
    if (path === '/authority/accident-stats') return d['/authority/accident-stats'];
    if (/^\/repairs\/erp\//.test(path)) return { items: [] };
    return undefined;
  }
  var PDF_B64 = null;
  window.fetch = function (url, opt) {
    var u = typeof url === 'string' ? url : (url && url.url) || '';
    var i = u.indexOf(P);
    if (i < 0) return realFetch(url, opt);
    var rest = u.slice(i + P.length), qi = rest.indexOf('?'), path = qi < 0 ? rest : rest.slice(0, qi), qs = new URLSearchParams(qi < 0 ? '' : rest.slice(qi + 1));
    var method = ((opt && opt.method) || 'GET').toUpperCase();
    if (/\/(file|thumb)$/.test(path)) return realFetch(/thumb/.test(path) ? 'assets/demo-photo.jpg' : (/policies/.test(path) ? 'assets/demo-sample.pdf' : 'assets/demo-photo.jpg'));
    if (method !== 'GET') { window.__demoNote && window.__demoNote(); return Promise.resolve(J({ ok: true, demo: true })); }
    return dataP.then(function (d) {
      var r = route(d, path, qs);
      if (r === undefined) { r = /\/(\w+)$/.test(path) && Array.isArray(d['/' + RegExp.$1]) ? d['/' + RegExp.$1] : null; }
      return r === undefined || r === null ? J({ detail: 'Not in demo data' }, 404) : J(r);
    });
  };
  /* images served by the API (/attachments/N/thumb|file) -> bundled sample photo */
  function fixImgs(root) {
    (root.querySelectorAll ? root.querySelectorAll('img[src*="/avatar"]') : []).forEach(function (el) {
      var n = (new URLSearchParams((el.getAttribute('src').split('?')[1]) || '').get('name') || '?').trim(), c = (n[0] || '?').toUpperCase();
      el.src = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#1e3a8a"/><text x="32" y="43" font-family="sans-serif" font-size="30" fill="#fff" text-anchor="middle">' + c + '</text></svg>');
    });
    (root.querySelectorAll ? root.querySelectorAll('img[src*="/attachments/"],a[href*="/attachments/"]') : []).forEach(function (el) {
      if (el.tagName === 'IMG') el.src = 'assets/demo-photo.jpg'; else el.href = 'assets/demo-photo.jpg';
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
