(function () {
  'use strict';
  if (!/[?&]debug(=|&|$)/.test(location.search)) return;
  var stats = window.__vvStats = window.__vvStats || { idx: 0, mb: 0, miss: 0 };
  stats.net = 0; stats.files = 0; stats.dup = 0; stats.dc = 0;
  var seen = {};

  var of = window.fetch;
  if (typeof of === 'function') {
    window.fetch = function (u) {
      try {
        var s = typeof u === 'string' ? u : (u && u.url) || '';
        if (s.indexOf('musicbrainz.org') >= 0) stats.net++;
        else if (s.indexOf('discogs.com') >= 0) stats.dc++;
        else if (s.indexOf('/vinylverse') >= 0 && s.indexOf('index-data') >= 0) {
          stats.files++;
          var k = s.split('?')[0];
          if (seen[k]) stats.dup++; else seen[k] = 1;
        }
      } catch (e) { /* Zaehler darf nie stoeren */ }
      return of.apply(this, arguments);
    };
  }

  function text() {
    var hits = (stats.idx || 0) + (stats.t || 0) + (stats.o || 0) + (stats.st || 0);
    return 'MusicBrainz live ' + stats.net + ' · Discogs ' + stats.dc + ' · Index-Treffer ' + hits + ' · Dateien ' + stats.files + ' (doppelt ' + stats.dup + ')';
  }
  function init() {
    if (window.__vvStat14 || !document.body) return;
    window.__vvStat14 = true;
    var d = document.createElement('div');
    d.id = 'vvstat';
    d.style.cssText = 'position:fixed;right:60px;bottom:calc(env(safe-area-inset-bottom) + 64px);font-size:10px;color:#b0b0b0;text-shadow:0 0 3px #000,0 0 3px #000;z-index:3;pointer-events:none;text-align:right;max-width:48vw';
    document.body.appendChild(d);
    function upd() { d.textContent = text(); }
    upd();
    setInterval(upd, 1000);
  }
  if (window.__VV_TEST) window.__vv14T = { init: init, text: text };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
