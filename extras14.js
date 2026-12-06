(function () {
  'use strict';
  var stats = window.__vvStats = window.__vvStats || { idx: 0, mb: 0, miss: 0 };
  stats.net = 0; stats.files = 0;

  var of = window.fetch;
  if (typeof of === 'function') {
    window.fetch = function (u) {
      try {
        var s = typeof u === 'string' ? u : (u && u.url) || '';
        if (s.indexOf('musicbrainz.org') >= 0) stats.net++;
        else if (s.indexOf('/vinylverse') >= 0 && s.indexOf('index-data') >= 0) stats.files++;
      } catch (e) { /* Zaehler darf nie stoeren */ }
      return of.apply(this, arguments);
    };
  }

  function text() {
    var hits = (stats.idx || 0) + (stats.t || 0) + (stats.o || 0) + (stats.st || 0);
    return 'MusicBrainz live ' + stats.net + ' \u00b7 Index-Treffer ' + hits + ' \u00b7 Dateien ' + stats.files;
  }
  function init() {
    if (window.__vvStat14 || !document.body) return;
    window.__vvStat14 = true;
    var d = document.createElement('div');
    d.id = 'vvstat';
    d.style.cssText = 'position:fixed;right:60px;bottom:calc(env(safe-area-inset-bottom) + 14px);font-size:10px;color:#8a8a8a;z-index:3;pointer-events:none;text-align:right;max-width:60vw';
    document.body.appendChild(d);
    function upd() { d.textContent = text(); }
    upd();
    setInterval(upd, 1000);
  }
  if (window.__VV_TEST) window.__vv14T = { init: init, text: text };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
