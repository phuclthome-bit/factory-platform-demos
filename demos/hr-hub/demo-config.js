window.DEMO = {api: '/hr-api/api', route: function (d, path, q) {
  var m;
  if (path === '/hr/requests') return d['/hr/requests'];
  if ((m = path.match(/^\/hr\/month\/(\d{4}-\d{2})/))) return d['/hr/month/' + m[1]] || d['/hr/month/2026-12'];
  if ((m = path.match(/^\/hr\/daily\/(\d{4}-\d{2}-\d{2})/))) return d['/hr/daily/' + m[1]] || d['/hr/daily/2026-12-24'];
  if (/^\/hr\/payslips/.test(path)) return d['/hr/payslips?period=2026-11'] || { ok: true, items: [] };
  if (/^\/hr\/(visits|wh-shuttle|guard|uploads)/.test(path)) return d[path] || { ok: true, items: [] };
  if (path === '/hr/cam/status') return d['/hr/cam/status'];
  if (path === '/hr/cam/events') { var r = d['/hr/cam/events?cam=' + (q.get('cam') || 'Site A')]; if (r && q.get('day')) { r = JSON.parse(JSON.stringify(r)); r.day = q.get('day'); } return r; }
  if (/^\/hr\/news-sub/.test(path)) return d[path] || { ok: true, items: [] };
  return undefined;
}};
