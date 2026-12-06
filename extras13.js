(function () {
  'use strict';
  var BASES = ['https://raw.githubusercontent.com/Jolle-Seb/vinylverse/index-data/', 'https://cdn.jsdelivr.net/gh/Jolle-Seb/vinylverse@index-data/'];
  var manP = null, shards = new Map(), lastErr = '', offUntil = 0;
  var stats = window.__vvStats = window.__vvStats || { idx: 0, mb: 0, miss: 0 };
  stats.t = 0;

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
  function loadMan() {
    if (!manP) manP = getJSON('t-manifest.json').catch(function (e) { manP = null; throw e; });
    return manP;
  }
  function loadShard(q) {
    return loadMan().then(function (man) {
      var k = norm(q) || '-', key = keyOf(k, 2);
      if ((man.tsplit || []).indexOf(key) >= 0) key = keyOf(k, 3);
      if (shards.has(key)) return shards.get(key);
      var p = getJSON('t/' + key + '.json').then(function (list) {
        return { list: list, nn: list.map(function (e) { return norm(e[1]); }) };
      });
      shards.set(key, p);
      if (shards.size > 8) shards.delete(shards.keys().next().value);
      p.catch(function () { shards.delete(key); });
      return p;
    });
  }
  function matches(sh, q, exactOnly) {
    var k = norm(q), out = [];
    for (var i = 0; i < sh.nn.length; i++) {
      if (exactOnly ? sh.nn[i] === k : sh.nn[i].indexOf(k) === 0) out.push(sh.list[i]);
    }
    out.sort(function (a, b) { return (b[7] - a[7]) || a[1].length - b[1].length; });
    return out;
  }
  function dec(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }
  function plain(s) {
    var t = dec(s).replace(/\\(.)/g, '$1');
    var m = t.match(/"([^"]+)"/);
    if (m) t = m[1];
    t = t.replace(/^\w+:/, '').split(/\s+(?:AND|OR)\s+|\^|~/)[0].replace(/\*+$/, '');
    return t.trim();
  }

  async function suggest(p) {
    var m = /^release-group\?limit=6&query=(.*)$/.exec(p);
    if (!m) return null;
    var q = plain(m[1]);
    if (norm(q).length < 3) return null;
    var hits = matches(await loadShard(q), q, false).slice(0, 6);
    if (!hits.length) return null;
    return { 'release-groups': hits.map(function (e) {
      return { id: e[0], title: e[1], 'first-release-date': e[4],
        'artist-credit': [{ name: e[2], joinphrase: '', artist: { id: e[3], name: e[2] } }] };
    }) };
  }

  async function viaTitles(c, f) {
    var sg0 = sgen;
    hideDD();
    setStatus('Suche im Index \u2026');
    var sh, list;
    try {
      if (norm(c.q).length < 3) return 'fail';
      sh = await loadShard(c.q);
    } catch (e) {
      try { netMsg('Index nicht erreichbar: ' + lastErr); } catch (x) {}
      return 'fail';
    }
    if (sgen !== sg0) return 'stale';
    list = matches(sh, c.q, !!c.id);
    var y = f.year;
    list = list.filter(function (a) {
      if (y && !String(a[4] || '').startsWith(y)) return false;
      return !String(a[5] || '').split('+').some(function (t) { return EXC.indexOf(t.toLowerCase()) >= 0; });
    }).slice(0, 100);
    if (!list.length) {
      try { netMsg('Index: kein Album mit diesem Titelanfang, Suche l\u00e4uft \u00fcber MusicBrainz'); } catch (x) {}
      return 'fail';
    }
    var items = list.map(function (a) {
      return { id: a[0], rgItem: true, title: a[1], artist: a[2], aid: a[3], date: a[4] || '', cc: '', rg: a[0] };
    }).sort(function (a, b) { return (a.date || '9999').localeCompare(b.date || '9999'); });
    var mySg = ++sgen;
    if (G) ctl().autoRotate = false;
    crit = c; searchActive = true; gen++;
    S = { qs: '', ep: 'index', mk: null, rgs: new Set(items.map(function (r) { return r.rg; })), off: 0, count: 0, mySg: mySg, busy: false, label: labelOf(c, f) };
    results = items; albums = []; albIds.clear(); cnt = {};
    addAlbums(items); pushHist(c, f); chipsRender(S.label);
    var p0 = albums.find(function (a) { return a.lat != null; });
    if (G) {
      if (p0) G.pointOfView({ lat: p0.lat, lng: p0.lng, altitude: 1.4 }, 1200);
      else G.pointOfView({ altitude: 2.0 }, 900);
    }
    var pl = placedN();
    setStatus(items.length + ' Alben aus dem Index (Titelsuche) \u00b7 ' + pl + ' auf dem Globus' + (pl < items.length ? ' \u00b7 Heimatorte werden ermittelt \u2026' : ''));
    try { netMsg('Quelle: Index (Titel)'); } catch (x) {}
    setTimeout(idle, 1300);
    return 'done';
  }

  function init() {
    if (window.__vvT13) return;
    window.__vvT13 = true;
    if (typeof window.mb === 'function') {
      var origMb = window.mb;
      window.mb = async function (p, o) {
        o = o || {};
        if (typeof p === 'string' && !o.nocache && Date.now() > offUntil) {
          try {
            var r = await suggest(p);
            if (r) {
              if (o.tok && o.tok.stale && o.tok.stale() && typeof stale === 'function') throw stale();
              stats.t++;
              return r;
            }
          } catch (e) {
            if (e && e.stale) throw e;
            offUntil = Date.now() + 600000;
          }
        }
        return origMb.call(this, p, o);
      };
    }
    if (typeof window.runSearch === 'function') {
      var orig = window.runSearch;
      window.runSearch = async function (c) {
        try {
          var f = filters();
          if (c && c.mode === 'album' && c.q) {
            if (!f.country && !f.genre && onlyAlb) {
              var r;
              try { r = await viaTitles(c, f); } catch (ex) { try { netMsg('Index-Fehler: ' + ((ex && ex.message) || ex)); } catch (x) {} r = 'err'; }
              if (r === 'done' || r === 'stale') return;
            } else {
              try { netMsg('Quelle: MusicBrainz (Land-, Genre-Filter oder Alles ist aktiv)'); } catch (x) {}
            }
          }
        } catch (e) { /* Rueckfall auf bisherige Suche */ }
        return orig.apply(this, arguments);
      };
    }
  }
  if (window.__VV_TEST) window.__vv13T = { init: init, suggest: suggest, plain: plain };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
