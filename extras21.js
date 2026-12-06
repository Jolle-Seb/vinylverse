(function () {
  'use strict';
  var BASES = ['https://raw.githubusercontent.com/Jolle-Seb/vinylverse/index-data/', 'https://cdn.jsdelivr.net/gh/Jolle-Seb/vinylverse@index-data/'];
  var KEY = 'vvloc', files = new Map(), wll = new Map(), warned = false;

  function mode() { try { return localStorage.getItem(KEY) === 'work' ? 'work' : 'birth'; } catch (e) { return 'birth'; } }
  function say(t) { try { setStatus(t); } catch (e) {} }
  function dec(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }
  function one(base, path) {
    var ab = new AbortController();
    var t = setTimeout(function () { ab.abort(); }, 20000);
    return fetch(base + path, { signal: ab.signal }).then(function (r) {
      if (!r.ok) throw new Error('Index HTTP ' + r.status);
      return r.json();
    }).finally(function () { clearTimeout(t); });
  }
  function getJSON(path) { return one(BASES[0], path).catch(function () { return one(BASES[1], path); }); }
  function bucket(k) {
    if (files.has(k)) return files.get(k);
    var p = getJSON('w/' + k + '.json');
    files.set(k, p);
    if (files.size > 40) files.delete(files.keys().next().value);
    p.catch(function () { files.delete(k); });
    return p;
  }
  async function apply(res) {
    if (!res || !res.artists || !res.artists.length) return res;
    res = JSON.parse(JSON.stringify(res));
    var ks = {};
    res.artists.forEach(function (a) { if (a.id) ks[a.id.slice(0, 2)] = 1; });
    var data = {};
    await Promise.all(Object.keys(ks).map(async function (k) {
      try { data[k] = await bucket(k); }
      catch (e) { data[k] = null; if (!warned) { warned = true; say('Wirkungsorte noch nicht verfügbar, es gelten die Geburtsorte.'); } }
    }));
    res.artists.forEach(function (a) {
      var d = a.id && data[a.id.slice(0, 2)], row = d && d[a.id];
      if (!row) return;
      a['begin-area'] = { id: 'w-' + a.id, name: row[1] };
      if (!a.country) a.country = row[0];
      wll.set(a.country + '|' + row[1], [row[2], row[3]]);
    });
    return res;
  }
  function label() { return mode() === 'work' ? 'Ort: Wirkung' : 'Ort: Geburt'; }
  function toggle() {
    var next = mode() === 'work' ? 'birth' : 'work';
    try {
      localStorage.setItem(KEY, next);
      localStorage.removeItem('vvart2');
      localStorage.removeItem('vvgeo');
    } catch (e) {}
    say(next === 'work' ? 'Heimatort: Wirkungsort. Seite lädt neu \u2026' : 'Heimatort: Geburtsort. Seite lädt neu \u2026');
    setTimeout(function () { location.reload(); }, 400);
  }
  function mount() {
    var row = document.querySelector('#ui .row');
    if (!row || document.getElementById('locbtn')) return;
    var b = document.createElement('button');
    b.id = 'locbtn'; b.type = 'button'; b.textContent = label();
    b.title = 'Heimatort der Interpreten: Geburtsort oder Wirkungsort (MusicBrainz-Gebiet)';
    b.setAttribute('aria-label', 'Heimatort umschalten: Geburtsort oder Wirkungsort');
    b.addEventListener('click', toggle);
    row.appendChild(b);
  }
  function init() {
    if (window.__vv21) return;
    window.__vv21 = true;
    mount();
    if (mode() !== 'work') return;
    if (typeof window.mb === 'function') {
      var om = window.mb;
      window.mb = async function (p, o) {
        var r = await om.call(this, p, o);
        if (typeof p === 'string' && /^artist\?limit=100&query=/.test(p) && /arid:\(/.test(dec(p))) {
          try { r = await apply(r); } catch (e) {}
        }
        return r;
      };
    }
    if (typeof window.geocode === 'function') {
      var og = window.geocode;
      window.geocode = function (city, cc) {
        var k = cc + '|' + city;
        if (wll.has(k)) return Promise.resolve(wll.get(k));
        return og.apply(this, arguments);
      };
    }
  }
  if (window.__VV_TEST) window.__vv21T = { init: init, apply: apply, wll: wll };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
