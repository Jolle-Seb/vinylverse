(function () {
  'use strict';
  var BASES = ['https://raw.githubusercontent.com/Jolle-Seb/vinylverse/index-data/', 'https://cdn.jsdelivr.net/gh/Jolle-Seb/vinylverse@index-data/'];
  var cache = new Map();

  function one(base, path) {
    var ab = new AbortController();
    var t = setTimeout(function () { ab.abort(); }, 20000);
    return fetch(base + path, { signal: ab.signal }).then(function (r) {
      if (!r.ok) throw new Error('Index HTTP ' + r.status);
      return r.json();
    }).finally(function () { clearTimeout(t); });
  }
  function getJSON(path) {
    if (cache.has(path)) return Promise.resolve(cache.get(path));
    return one(BASES[0], path).catch(function () { return one(BASES[1], path); }).then(function (j) {
      if (cache.size >= 4) cache.delete(cache.keys().next().value);
      cache.set(path, j);
      return j;
    });
  }
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x'; }

  async function viaIndex(f) {
    var sg0 = sgen, list, g = String(f.genre).toLowerCase();
    hideDD();
    setStatus('Suche im Index …');
    try {
      if (f.country) {
        list = await getJSON('c/' + f.country + '.json');
        list = list.filter(function (a) { return String(a[6]).toLowerCase().split('|').indexOf(g) >= 0; });
      } else {
        list = await getJSON('g/' + slug(f.genre) + '.json');
      }
    } catch (e) { return 'fail'; }
    if (sgen !== sg0) return 'stale';
    var y = f.year;
    list = list.filter(function (a) {
      if (y && !String(a[4] || '').startsWith(y)) return false;
      return !String(a[5] || '').split('+').some(function (t) { return EXC.indexOf(t.toLowerCase()) >= 0; });
    });
    if (!list.length) return 'fail';
    list = list.slice().sort(function (a, b) { return (b[8] || 0) - (a[8] || 0); }).slice(0, 200);
    var items = list.map(function (a) {
      return { id: a[0], rgItem: true, title: a[1], artist: a[2], aid: a[3], date: a[4] || '', cc: '', rg: a[0] };
    }).sort(function (a, b) { return (a.date || '9999').localeCompare(b.date || '9999'); });
    var mySg = ++sgen;
    if (G) ctl().autoRotate = false;
    crit = null; searchActive = true; gen++;
    S = { qs: '', ep: 'index', mk: null, rgs: new Set(items.map(function (r) { return r.rg; })), off: 0, count: 0, mySg: mySg, busy: false, label: labelOf(null, f) };
    results = items; albums = []; albIds.clear(); cnt = {};
    addAlbums(items); pushHist(null, f); chipsRender(S.label);
    if (G) {
      if (f.country && CMall[f.country]) G.pointOfView({ lat: CMall[f.country][1], lng: CMall[f.country][2], altitude: BIG.indexOf(f.country) >= 0 ? 1.2 : 0.8 }, 1200);
      else G.pointOfView({ altitude: 2.0 }, 900);
    }
    var pl = placedN();
    setStatus(items.length + ' beliebteste Alben aus dem Index · ' + pl + ' auf dem Globus' + (pl < items.length ? ' · Heimatorte werden ermittelt …' : ''));
    try { netMsg('Quelle: Index (Genre)'); } catch (x) {}
    setTimeout(idle, 1300);
    return 'done';
  }

  function init() {
    if (typeof runSearch !== 'function' || window.__vvIdx10) return;
    window.__vvIdx10 = true;
    var orig = window.runSearch;
    window.runSearch = async function (c) {
      try {
        var f = filters();
        if (!c && f.genre && onlyAlb) {
          var r;
          try { r = await viaIndex(f); } catch (ex) { try { netMsg('Index-Fehler: ' + ((ex && ex.message) || ex)); } catch (x) {} r = 'err'; }
          if (r === 'done' || r === 'stale') return;
        }
      } catch (e) { /* Rückfall auf Live-Suche */ }
      return orig.apply(this, arguments);
    };
  }
  if (window.__VV_TEST) window.__vvIdx10T = { viaIndex: viaIndex, slug: slug };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
