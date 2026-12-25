/* Giữ phiên đăng nhập tới 00:00 giờ VN (Rudy 19/11/2026): các khoá đăng nhập của Knowledge nằm trong sessionStorage (mất khi đóng thẻ) → phản chiếu sang localStorage kèm hạn nửa đêm,
   nạp lại khi mở trang. Nạp TRƯỚC mọi script khác của trang. */
(function () {
  var KEYS = ['sw_acme_token', 'sw_admin_token', 'sw_is_superadmin', 'sw_current_admin_name', 'sw_is_demoadmin'];
  var mid = function () { return (Math.floor((Date.now() + 252e5) / 864e5) + 1) * 864e5 - 252e5; };
  try {
    var now = Date.now();
    KEYS.forEach(function (k) {
      if (sessionStorage.getItem(k) !== null) return;
      var o = null; try { o = JSON.parse(localStorage.getItem('keep:' + k) || 'null'); } catch (e) {}
      if (o && o.exp > now) sessionStorage.setItem(k, o.v); else if (o) localStorage.removeItem('keep:' + k);
    });
    var set = Storage.prototype.setItem, rem = Storage.prototype.removeItem;
    Storage.prototype.setItem = function (k, v) {
      set.call(this, k, v);
      if (this === sessionStorage && KEYS.indexOf(k) >= 0) {
        try { var o = JSON.parse(localStorage.getItem('keep:' + k) || 'null'); var exp = (o && o.exp > Date.now() && o.v === String(v)) ? o.exp : mid(); set.call(localStorage, 'keep:' + k, JSON.stringify({ v: String(v), exp: exp })); } catch (e) {}
      }
    };
    Storage.prototype.removeItem = function (k) {
      rem.call(this, k);
      if (this === sessionStorage && KEYS.indexOf(k) >= 0) { try { rem.call(localStorage, 'keep:' + k); } catch (e) {} }
    };
  } catch (e) {}
})();
