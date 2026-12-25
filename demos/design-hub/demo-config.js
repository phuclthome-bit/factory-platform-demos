window.DEMO = {api: '/design-api/api', route: function (d, path, q) {
  if (/^\/design\/part-info/.test(path)) return { ok: true, items: {} };
  if (/^\/design\/viewer\//.test(path)) return { ok: true, items: [] };
  if (/^\/design\/(knowledge-related|bom-check|ocr)/.test(path)) return { ok: true, items: [] };
  return undefined;
}};
window.DEMO.write=function(m,p){ if(p==='/design/visit') return {ok:true,visits:64,people:12,days:[6,11,0,0,14,17,16].map(function(v,i){return {d:'2026-12-'+(19+i),visits:v};})}; return {ok:true,demo:true}; };
window.DEMO.gcodeRe=/\/design\/cnc\/files\/1\d{3}$/; window.DEMO.imgRe=/\/design\/cnc\/files\/2\d{3}$/; window.DEMO.pdfRe=/\/design\/cnc\/files\/3\d{3}$/;
