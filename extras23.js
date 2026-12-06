(function () {
  'use strict';
  var BASE = 'width=device-width,initial-scale=1,viewport-fit=cover';
  var btn = null;

  function meta() { return document.querySelector('meta[name="viewport"]'); }
  function lock() {
    var m = meta();
    if (m) m.setAttribute('content', BASE + ',maximum-scale=1,user-scalable=no');
  }
  function scale() { return (window.visualViewport && window.visualViewport.scale) || 1; }

  function place() {
    var vv = window.visualViewport;
    if (!vv || !btn) return;
    if (vv.scale > 1.02) {
      btn.style.display = 'block';
      btn.style.transform = 'translate(' + vv.offsetLeft + 'px,' + vv.offsetTop + 'px) scale(' + (1 / vv.scale) + ')';
    } else {
      btn.style.display = 'none';
    }
  }
  function reset() {
    var m = meta();
    if (m) {
      m.setAttribute('content', BASE + ',minimum-scale=1,maximum-scale=1,user-scalable=no');
      setTimeout(lock, 300);
    }
    window.scrollTo(0, 0);
    setTimeout(function () { if (scale() > 1.02) location.reload(); }, 700);
  }
  function init() {
    if (window.__vv23) return;
    window.__vv23 = true;
    var st = document.createElement('style');
    st.textContent = 'html,body{touch-action:pan-x pan-y}#globe{touch-action:none}' +
      '#vzr{position:fixed;left:8px;top:8px;z-index:30;display:none;transform-origin:0 0;height:40px;border-radius:20px;padding:0 16px;background:#fff;color:#000;border:0;font-weight:600;font-size:14px;box-shadow:0 4px 14px #000a}';
    document.head.appendChild(st);
    lock();
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (ev) {
      document.addEventListener(ev, function (e) { e.preventDefault(); }, { passive: false });
    });
    btn = document.createElement('button');
    btn.id = 'vzr'; btn.type = 'button'; btn.textContent = 'Zoom zurücksetzen';
    btn.addEventListener('click', reset);
    document.body.appendChild(btn);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', place);
      window.visualViewport.addEventListener('scroll', place);
      place();
    }
  }
  if (window.__VV_TEST) window.__vv23T = { init: init, place: place };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
