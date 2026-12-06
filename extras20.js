(function () {
  'use strict';
  var run = 0;

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  async function fly(name) {
    var my = ++run, k = nz(name), t0 = Date.now(), tFound = 0;
    while (Date.now() - t0 < 40000 && my === run) {
      await wait(700);
      try {
        var list = albums.filter(function (a) {
          var n = nz(a.artist);
          return a.lat != null && (n === k || n.indexOf(k + ' ') === 0);
        });
        if (!list.length) continue;
        if (!tFound) tFound = Date.now();
        var home = null;
        for (var i = 0; i < list.length && !home; i++) {
          var o = list[i].aid && artCache[list[i].aid];
          if (o && o.ll) home = o.ll;
        }
        if (!home && Date.now() - tFound < 12000) continue;
        if (!home) {
          var la = 0, ln = 0;
          list.forEach(function (a) { la += a.lat; ln += a.lng; });
          home = [la / list.length, ln / list.length];
        }
        G.controls().autoRotate = false;
        G.pointOfView({ lat: home[0], lng: home[1], altitude: 0.7 }, 1200);
        setTimeout(function () { try { idle(); } catch (e) {} }, 1300);
        return;
      } catch (e) { /* nochmal versuchen */ }
    }
  }
  function init() {
    if (window.__vv20) return;
    window.__vv20 = true;
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-s19="art"]') : null;
      if (t) fly(t.getAttribute('data-n') || '');
    }, true);
    var g = document.getElementById('globe');
    if (g) g.addEventListener('pointerdown', function () { run++; }, { passive: true });
  }
  if (window.__VV_TEST) window.__vv20T = { fly: fly, init: init };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
