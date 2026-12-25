/* Acme Marine luxury skin — hiệu ứng phụ trợ. Không có file này trang vẫn chạy bình thường (chỉ mất viên trượt tab, đếm số, đèn pha). */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hoverable = window.matchMedia && window.matchMedia('(hover: hover)').matches;

  /* 1. Viên vàng trượt dưới tab đang chọn */
  function initInk() {
    var nav = document.getElementById('tabs');
    if (!nav) return;
    var ink = document.createElement('span');
    ink.className = 'tab-ink';
    nav.insertBefore(ink, nav.firstChild);
    function place(animate) {
      var on = nav.querySelector('button.on');
      if (!on) return;
      if (!animate) ink.style.transition = 'none';
      ink.style.left = on.offsetLeft + 'px';
      ink.style.width = on.offsetWidth + 'px';
      ink.classList.add('ready');
      if (!animate) { void ink.offsetWidth; ink.style.transition = ''; }
    }
    place(false);
    nav.addEventListener('click', function () { setTimeout(function () { place(true); }, 0); });
    window.addEventListener('resize', function () { place(false); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { place(false); });
    window.addEventListener('load', function () { place(false); });
  }

  /* 2. Số trong ô thống kê chạy từ 0 lên giá trị thật */
  function countUp(el) {
    if (el.dataset.luxDone) return;
    el.dataset.luxDone = '1';
    var target = parseInt(el.textContent.replace(/[^\d]/g, ''), 10);
    if (isNaN(target) || reduce || target <= 1) return;
    var t0 = null, dur = 1100;
    function step(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(target * e));
      if (p < 1) requestAnimationFrame(step); else el.textContent = String(target);
    }
    el.textContent = '0';
    requestAnimationFrame(step);
  }
  function initStats() {
    var box = document.getElementById('stats');
    if (!box) return;
    function run() { box.querySelectorAll('.stat b').forEach(countUp); }
    run();
    new MutationObserver(function () { box.querySelectorAll('.stat b').forEach(function (b) { b.dataset.luxDone = ''; }); run(); })
      .observe(box, { childList: true });
  }

  /* 3. Đèn pha vàng đi theo con trỏ trên các thẻ (chỉ máy có chuột) */
  function initSpotlight() {
    if (!hoverable) return;
    var raf = 0, ev = null;
    document.addEventListener('pointermove', function (e) {
      ev = e;
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        var card = ev.target && ev.target.closest ? ev.target.closest('.card') : null;
        if (!card) return;
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (ev.clientX - r.left) + 'px');
        card.style.setProperty('--my', (ev.clientY - r.top) + 'px');
      });
    }, { passive: true });
  }

  /* 4. Quỹ đạo vàng + logo ở bên phải khung giới thiệu */
  function initOrbit() {
    var hero = document.querySelector('.hero');
    if (!hero || hero.querySelector('.orbit')) return;
    var o = document.createElement('div');
    o.className = 'orbit'; o.setAttribute('aria-hidden', 'true');
    o.innerHTML = '<span class="ring r1"></span><span class="ring r2"></span><span class="ring r3"></span>' +
      '<span class="sat"></span><span class="sat sat2"></span><div class="core"></div>';
    hero.appendChild(o);
  }

  function boot() { try { initInk(); initStats(); initSpotlight(); initOrbit(); } catch (e) { /* hiệu ứng không được làm hỏng trang */ } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
