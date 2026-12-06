(function () {
  'use strict';
  var BASE = 'https://raw.githubusercontent.com/Jolle-Seb/vinylverse/index-data/';
  var manP = null, shards = new Map();

  function norm(s) {
    return String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/^the\s+/, '').replace(/[^\p{L}\p{N}]+/gu, '');
  }
  function encCh(c) { return /[a-z0-9]/.test(c) ? c : c === '-' ? '-' : 'u' + c.codePointAt(0).toString(16) + '_'; }
  function keyOf(n, len) {
    var ch = Array.from(n).slice(0, len);
    while (ch.length < len) ch.push('-');
    return ch.map(encCh).join('');
  }
  var BASES = [BASE, 'https://cdn.jsdelivr.net/gh/Jolle-Seb/vinylverse@index-data/'], lastErr = '';
  function one(base, path) {
    var ab = new AbortController();
    var t = setTimeout(function () { ab.abort(); }, 20000);
    return fetch(base + path, { signal: ab.signal }).then(function (r) {
      if (!r.ok) throw new Error('Index HTTP ' + r.status);
      return r.json();
    }).finally(function () { clearTimeout(t); });
  }
  function getJSON(path) {
    return one(BASES[0], path).catch(function (e1) {
      lastErr = String((e1 && e1.message) || e1);
      return one(BASES[1], path).catch(function (e2) {
        lastErr += ' / ' + String((e2 && e2.message) || e2);
        throw e2;
      });
    });
  }
  function loadManifest() {
    if (!manP) manP = getJSON('manifest.json').catch(function (e) { manP = null; throw e; });
    return manP;
  }
  function loadShard(man, name) {
    var k = norm(name) || '-';
    var key = keyOf(k, 2);
    if ((man.split || []).indexOf(key) >= 0) key = keyOf(k, 3);
    if (shards.has(key)) return Promise.resolve(shards.get(key));
    return getJSON('a/' + key + '.json').then(function (j) {
      if (shards.size >= 3) shards.delete(shards.keys().next().value);
      shards.set(key, j);
      return j;
    });
  }
  function findArtist(list, c) {
    if (c.id) {
      for (var i = 0; i < list.length; i++) if (list[i][0] === c.id) return list[i];
      return null;
    }
    var k = norm(c.q), best = null;
    for (var j = 0; j < list.length; j++) {
      if (norm(list[j][1]) === k && (!best || list[j][2].length > best[2].length)) best = list[j];
    }
    return best;
  }

  async function viaIndex(c, f) {
    var sg0 = sgen;
    hideDD();
    setStatus('Suche im Index …');
    var man, list, entry;
    try {
      man = await loadManifest();
      list = await loadShard(man, c.q);
    } catch (e) {
      if (!man) { try { netMsg('Index nicht erreichbar: ' + lastErr); } catch (x) {} }
      return 'fail';
    }
    if (sgen !== sg0) return 'stale';
    try { netMsg(''); } catch (x) {}
    entry = findArtist(list, c);
    if (!entry) { try { netMsg('Index: Interpret nicht gefunden, Suche l\u00e4uft \u00fcber MusicBrainz'); } catch (x) {} return 'fail'; }
    var y = f.year;
    var items = entry[2].filter(function (a) {
      if (y && !String(a[2] || '').startsWith(y)) return false;
      if (onlyAlb && String(a[3] || '').split('+').some(function (t) { return EXC.indexOf(t.toLowerCase()) >= 0; })) return false;
      return true;
    }).map(function (a) {
      return { id: a[0], rgItem: true, title: a[1], artist: a[5] || entry[1], aid: entry[0], date: a[2] || '', cc: '', rg: a[0] };
    });
    if (!items.length && !y) { try { netMsg('Index: keine passenden Alben, Suche l\u00e4uft \u00fcber MusicBrainz'); } catch (x) {} return 'fail'; }
    items.sort(function (a, b) { return (a.date || '9999').localeCompare(b.date || '9999'); });
    var mySg = ++sgen;
    if (G) ctl().autoRotate = false;
    c = { mode: 'artist', q: entry[1], id: entry[0], cc: '' };
    crit = c; searchActive = true; gen++;
    S = { qs: '', ep: 'index', mk: null, rgs: new Set(items.map(function (r) { return r.rg; })), off: 0, count: 0, mySg: mySg, busy: false, label: labelOf(c, f) };
    results = items; albums = []; albIds.clear(); cnt = {};
    addAlbums(items); pushHist(c, f); chipsRender(S.label);
    if (!items.length) { setStatus('Keine Treffer.'); idle(); return 'done'; }
    var p0 = albums.find(function (a) { return a.lat != null; });
    if (G) {
      if (p0) G.pointOfView({ lat: p0.lat, lng: p0.lng, altitude: 0.9 }, 1200);
      else G.pointOfView({ altitude: 2.0 }, 900);
    }
    var pl = placedN();
    setStatus(items.length + ' Alben aus dem Index (Stand ' + String(man.updated || '').slice(0, 10) + ') · ' + pl + ' auf dem Globus' + (pl < items.length ? ' · Heimatorte werden ermittelt …' : ''));
    try { netMsg('Quelle: Index (Stand ' + String(man.updated || '').slice(0, 10) + ')'); } catch (x) {}
    setTimeout(idle, 1300);
    return 'done';
  }

  function init() {
    if (typeof runSearch !== 'function' || window.__vvIdx) return;
    window.__vvIdx = true;
    var orig = window.runSearch;
    window.runSearch = async function (c) {
      try {
        var f = filters();
        if (c && c.mode === 'artist' && c.q && !f.country && !f.genre && onlyAlb) {
          var r;
          try { r = await viaIndex(c, f); } catch (ex) { try { netMsg('Index-Fehler: ' + ((ex && ex.message) || ex)); } catch (x) {} r = 'err'; }
          if (r === 'done' || r === 'stale') return;
        } else if (c && c.mode === 'artist') {
          try { netMsg('Quelle: MusicBrainz (Land-, Genre-Filter oder Alles ist aktiv)'); } catch (x) {}
        }
      } catch (e) { /* Rückfall auf Live-Suche */ }
      return orig.apply(this, arguments);
    };
  }
  if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
