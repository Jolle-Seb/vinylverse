(function () {
  'use strict';
  var CSS = [
    '#sheet{max-height:66vh;max-height:min(66dvh,calc(100dvh - env(safe-area-inset-top) - 70px))}',
    '#sheet.hlp{max-height:88vh;max-height:calc(100dvh - env(safe-area-inset-top) - 24px)}',
    '#x{position:sticky;top:-8px;right:auto;display:block;margin:-6px -4px -30px auto;z-index:6}'
  ].join('\n');
  function init() {
    if (window.__vv25) return;
    window.__vv25 = true;
    var st = document.createElement('style');
    st.id = 'vv25css';
    st.textContent = CSS;
    document.head.appendChild(st);
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var sh = document.getElementById('sheet');
      if (sh && sh.classList.contains('open')) { var x = document.getElementById('x'); if (x) x.click(); }
    });
  }
  if (window.__VV_TEST) window.__vv25T = { init: init };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
