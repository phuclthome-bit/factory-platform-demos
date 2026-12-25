window.DEMO = {api: 'acme-api/api/wi',
  route: function (d, path, qs) {
    if (path === '/people') { var q = (qs.get('q') || '').toLowerCase(), seen = {}, out = [];
      Object.keys(d).forEach(function (k) { if (k.indexOf('/people?q=') === 0) { var v = d[k], arr = (v && (v.people || v.items)) || []; arr.forEach(function (p) { if (!seen[p.key]) { seen[p.key] = 1; out.push(p); } }); } });
      var f = out.filter(function (p) { return (p.name || '').toLowerCase().indexOf(q) >= 0; }); return {ok: true, people: f, items: f}; }
    if (/^\/files\//.test(path)) return null;
    return undefined; },
  write: function (m, path, body) { if (path === '/mail/config' && body) { try { return JSON.parse(body); } catch (e) {} } return {ok: true, demo: true}; },
  prep: function (d) { var rs = (d['/requests'] || {}).requests || [], ref = 0; rs.forEach(function (r) { var t = Date.parse(r.createdAt); if (t > ref) ref = t; });
    var delta = Math.floor((Date.now() - ref) / 864e5) - 1; if (delta <= 0) return; var re = /^(\d{4}-\d{2}-\d{2})(T[\d:.]+Z)?$/;
    (function walk(o) { for (var k in o) { var v = o[k]; if (typeof v === 'string') { if (re.test(v)) { var ms = Date.parse(v.length === 10 ? v + 'T00:00:00Z' : v) + delta * 864e5, s = new Date(ms).toISOString(); o[k] = v.length === 10 ? s.slice(0, 10) : s.slice(0, 19) + 'Z'; } } else if (v && typeof v === 'object') walk(v); } })(Object.keys(d).filter(function (k) { return k.indexOf('/requests') === 0; }).reduce(function (a, k) { a[k] = d[k]; return a; }, {})); },
  imgRe: /\/(files\/[^/]+|map\/[^/]+\/[a-z]+\.pdf)$/ };
