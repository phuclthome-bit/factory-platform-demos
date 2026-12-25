window.DEMO = {api: '/qc-api/api', route: function (d, path, q) {
  var has = function (v, s) { return !s || JSON.stringify(v).toLowerCase().indexOf(s.toLowerCase()) >= 0; }, m;
  if (path === '/reports') {
    var st = (q.get('status') || '').split(',').filter(Boolean), l = d['/reports?limit=500'].items.filter(function (x) {
      return (!q.get('model') || x.model === q.get('model')) && (!q.get('boat') || x.boat_no.toLowerCase().indexOf(q.get('boat').toLowerCase()) >= 0) && (!q.get('stage') || x.detection_stage === q.get('stage')) &&
        (!q.get('category') || x.category === q.get('category')) && (!q.get('severity') || x.severity === q.get('severity')) && (!q.get('dept') || x.dept === q.get('dept')) &&
        (!st.length || st.indexOf(x.status) >= 0) && (!q.get('open') || x.status !== 'closed') && (!q.get('overdue') || x.overdue) && (!q.get('date_from') || x.report_date >= q.get('date_from')) && (!q.get('date_to') || x.report_date <= q.get('date_to')) && has(x, q.get('q'));
    });
    var lim = +q.get('limit') || 50, off = +q.get('offset') || 0;
    return Object.assign({}, d['/reports?limit=500'], { total: l.length, items: l.slice(off, off + lim) });
  }
  if (path === '/docs') {
    var base = q.get('scope') === 'pending' ? d['/docs?scope=pending'] : d['/docs'];
    return base.filter(function (x) { return (!q.get('model') || x.model === q.get('model')) && (!q.get('doc_type') || x.doc_type === q.get('doc_type')) && has(x, q.get('q')); });
  }
  if (path === '/fmea') { var f = d['/fmea']; var it = (f.items || f).filter(function (x) { return (!q.get('model') || x.model_code === q.get('model') || x.model === q.get('model')) && (!q.get('status') || x.status === q.get('status')) && has(x, q.get('q')); }); return f.items ? Object.assign({}, f, { items: it }) : it; }
  if (path === '/capa') { var c = d['/capa']; var ci = (c.items || c).filter(function (x) { return (!q.get('status') || (q.get('status') === 'open' ? x.status !== 'closed' : x.status === q.get('status'))) && has(x, q.get('q')); }); return c.items ? Object.assign({}, c, { items: ci }) : ci; }
  if (path === '/kpi') return d['/kpi?period=' + q.get('period') + '&offset=0'] || d['/kpi?period=week&offset=0'];
  if (path.indexOf('/dashboard/') === 0) return d[path];
  if (path === '/reports/by-boat') { var b = d['/reports/by-boat']; return b.filter(function (x) { return (!q.get('model') || x.model === q.get('model')) && has(x, q.get('q')); }); }
  if (/^\/(files|boat-photos)/.test(path)) return { total: 0, items: [] };
  if (/^\/(mesqc|parts)/.test(path)) return { items: [] };
  return undefined;
}};
