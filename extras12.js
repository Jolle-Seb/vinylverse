(function () {
  'use strict';
  var BASES = ['https://raw.githubusercontent.com/Jolle-Seb/vinylverse/index-data/', 'https://cdn.jsdelivr.net/gh/Jolle-Seb/vinylverse@index-data/'];
  var files = new Map(), llMap = new Map(), studiosP = null, offUntil = 0;
  var stats = window.__vvStats = window.__vvStats || { idx: 0, mb: 0, miss: 0 };
  stats.o = 0; stats.oMiss = 0; stats.st = 0;

  function norm(s) {
    return String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/^the\s+/, '').replace(/[^\p{L}\p{N}]+/gu, '');
  }
  function one(base, path) {
    var ab = new AbortController();
    var t = setTimeout(function () { ab.abort(); }, 20000);
    return fetch(base + path, { signal: ab.signal }).then(function (r) {
      if (!r.ok) throw new Error('Index HTTP ' + r.status);
      return r.json();
    }).finally(function () { clearTimeout(t); });
  }
  function getJSON(path) {
    return one(BASES[0], path).catch(function () { return one(BASES[1], path); });
  }
  function bucket(id) {
    var k = id.slice(0, 2);
    if (files.has(k)) return files.get(k);
    var p = getJSON('o/' + k + '.json');
    files.set(k, p);
    if (files.size > 40) files.delete(files.keys().next().value);
    p.catch(function () { files.delete(k); });
    return p;
  }
  function dec(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }

  async function artistsFromFiles(p) {
    var m = /^artist\?limit=100&query=(.*)$/.exec(p);
    if (!m) return null;
    var q = dec(m[1]);
    if (!/^arid:\(/.test(q)) return null;
    var ids = q.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g);
    if (!ids || !ids.length) return null;
    var keys = {};
    ids.forEach(function (id) { keys[id.slice(0, 2)] = 1; });
    var data = {};
    var list = await Promise.all(Object.keys(keys).map(function (k) { return bucket(k + '0000'); }));
    Object.keys(keys).forEach(function (k, i) { data[k] = list[i]; });
    var out = [], missing = [];
    ids.forEach(function (id) {
      var row = data[id.slice(0, 2)][id];
      if (!row) { missing.push(id); return; }
      var a = { id: id, country: row[0] || '' };
      if (row[1]) {
        a['begin-area'] = { id: 'o-' + id, name: row[1] };
        if (row.length > 3 && row[0]) llMap.set(row[0] + '|' + row[1], [row[2], row[3]]);
      }
      out.push(a);
    });
    return { artists: out, missing: missing };
  }

  function loadStudios() {
    if (!studiosP) studiosP = getJSON('p/studios.json').then(function (l) {
      return l.map(function (s) { return { n: s[0], k: norm(s[0]), lat: s[1], lng: s[2] }; });
    }).catch(function (e) { studiosP = null; throw e; });
    return studiosP;
  }
  async function placesFromFile(p) {
    var m = /^place\?limit=5&query=(.*)$/.exec(p);
    if (!m) return null;
    var g = /place:"(.+?)"/.exec(dec(m[1]).replace(/\\(.)/g, '$1'));
    if (!g) return null;
    var k = norm(g[1]);
    if (k.length < 3) return null;
    var l = await loadStudios();
    var hit = l.filter(function (s) { return s.k === k || s.k.indexOf(k) >= 0 || k.indexOf(s.k) >= 0; }).slice(0, 5);
    if (!hit.length) return null;
    return { places: hit.map(function (s) { return { name: s.n, coordinates: { latitude: String(s.lat), longitude: String(s.lng) } }; }) };
  }

  function init() {
    if (typeof window.mb !== 'function' || window.__vvMb12) return;
    window.__vvMb12 = true;
    var origMb = window.mb;
    window.mb = async function (p, o) {
      o = o || {};
      if (typeof p === 'string' && !o.nocache && Date.now() > offUntil) {
        try {
          var a = await artistsFromFiles(p);
          if (a) {
            if (o.tok && o.tok.stale && o.tok.stale() && typeof stale === 'function') throw stale();
            if (!a.missing.length) { stats.o++; return { artists: a.artists }; }
            var rest = await origMb.call(this, 'artist?limit=100&query=' + encodeURIComponent('arid:(' + a.missing.join(' OR ') + ')'), o);
            stats.o++; stats.oMiss += a.missing.length;
            return { artists: a.artists.concat((rest && rest.artists) || []) };
          }
          var s = await placesFromFile(p);
          if (s) { stats.st++; return s; }
        } catch (e) {
          if (e && e.stale) throw e;
          offUntil = Date.now() + 600000;
        }
      }
      return origMb.call(this, p, o);
    };
    if (typeof window.geocode === 'function') {
      var origGeo = window.geocode;
      window.geocode = function (city, cc) {
        var k = cc + '|' + city;
        if (llMap.has(k)) return Promise.resolve(llMap.get(k));
        return origGeo.apply(this, arguments);
      };
    }
  }
  if (window.__VV_TEST) window.__vv12T = { init: init, llMap: llMap };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
