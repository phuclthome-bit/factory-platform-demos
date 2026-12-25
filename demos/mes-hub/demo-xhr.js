/* Companion to demo-shim.js for apps that call the API with XMLHttpRequest (axios): requests whose URL contains
   window.DEMO.api are answered by the fetch shim instead of the network. Everything else is untouched. */
(function () {
  'use strict';
  var C = window.DEMO || {}, P = C.api, X = window.XMLHttpRequest && window.XMLHttpRequest.prototype;
  if (!P || !X) return;
  var open = X.open, send = X.send, setH = X.setRequestHeader, abort = X.abort;
  X.open = function (m, u) { this.__d = String(u || '').indexOf(P) >= 0 ? { m: m, u: String(u), h: {} } : null; return open.apply(this, arguments); };
  X.setRequestHeader = function (k, v) { if (this.__d) this.__d.h[k] = v; return setH.apply(this, arguments); };
  X.abort = function () { if (this.__d) { this.__d.aborted = true; return; } return abort.apply(this, arguments); };
  X.send = function (body) {
    var x = this, d = x.__d; if (!d) return send.apply(this, arguments);
    window.fetch(d.u, { method: d.m, headers: d.h, body: body }).then(function (r) {
      return r.text().then(function (t) { return { r: r, t: t }; });
    }).then(function (o) {
      if (d.aborted) return;
      var hdr = ''; o.r.headers.forEach(function (v, k) { hdr += k + ': ' + v + '\r\n'; });
      var resp = o.t; if (x.responseType === 'json') { try { resp = JSON.parse(o.t); } catch (e) { resp = null; } }
      function def(k, v) { try { Object.defineProperty(x, k, { configurable: true, get: function () { return v; } }); } catch (e) {} }
      def('readyState', 4); def('status', o.r.status); def('statusText', o.r.statusText || ''); def('responseURL', d.u);
      def('responseText', x.responseType === '' || x.responseType === 'text' ? o.t : ''); def('response', resp);
      x.getAllResponseHeaders = function () { return hdr; }; x.getResponseHeader = function (k) { return o.r.headers.get(k); };
      ['readystatechange', 'load', 'loadend'].forEach(function (n) { x.dispatchEvent(new Event(n)); });
    }, function () { if (!d.aborted) { x.dispatchEvent(new Event('error')); x.dispatchEvent(new Event('loadend')); } });
  };
})();
