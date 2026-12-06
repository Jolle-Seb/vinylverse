(function () {
  'use strict';
  var BASES = ['https://raw.githubusercontent.com/Jolle-Seb/vinylverse/index-data/', 'https://cdn.jsdelivr.net/gh/Jolle-Seb/vinylverse@index-data/'];
  var manP = null, shards = new Map(), MAXSH = 10, offUntil = 0;
  var stats = window.__vvStats = { idx: 0, mb: 0, miss: 0 };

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
    return one(BASES[0], path).catch(function () { return one(BASES[1], path); });
  }
  function loadMan() {
    if (!manP) manP = getJSON('manifest.json').catch(function (e) { manP = null; throw e; });
    return manP;
  }
  function loadShard(name) {
    return loadMan().then(function (man) {
      var k = norm(name) || '-', key = keyOf(k, 2);
      if ((man.split || []).indexOf(key) >= 0) key = keyOf(k, 3);
      if (shards.has(key)) return shards.get(key);
      var p = getJSON('a/' + key + '.json').then(function (list) {
        return { list: list, nn: list.map(function (e) { return norm(e[1]); }) };
      });
      shards.set(key, p);
      if (shards.size > MAXSH) shards.delete(shards.keys().next().value);
      p.catch(function () { shards.delete(key); });
      return p;
    });
  }
  function exact(sh, name) {
    var k = norm(name), best = null;
    for (var i = 0; i < sh.nn.length; i++) {
      if (sh.nn[i] === k && (!best || sh.list[i][2].length > best[2].length)) best = sh.list[i];
    }
    return best;
  }
  function prefix(sh, q) {
    var k = norm(q), out = [];
    for (var i = 0; i < sh.nn.length; i++) if (sh.nn[i].indexOf(k) === 0) out.push(i);
    out.sort(function (a, b) {
      var ea = sh.nn[a] === k ? 1 : 0, eb = sh.nn[b] === k ? 1 : 0;
      return (eb - ea) || (sh.list[b][2].length - sh.list[a][2].length);
    });
    return out.slice(0, 6).map(function (i) { return sh.list[i]; });
  }

  function dec(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }
  function plain(s) {
    var t = dec(s).replace(/\\(.)/g, '$1');
    var m = t.match(/"([^"]+)"/);
    if (m) t = m[1];
    t = t.replace(/^\w+:/, '').split(/\s+(?:AND|OR)\s+|\^|~/)[0].replace(/\*+$/, '');
    return t.trim();
  }

  async function viaIndex(p) {
    var m;
    if ((m = /^artist\?limit=6&query=(.*)$/.exec(p))) {
      var q = plain(m[1]);
      if (norm(q).length < 3) return null;
      var sh = await loadShard(q), r = prefix(sh, q);
      if (!r.length) return null;
      return { artists: r.map(function (e) { return { id: e[0], name: e[1], disambiguation: e[2].length + ' Alben im Index' }; }) };
    }
    if ((m = /^artist\?limit=5&query=(.*)$/.exec(p))) {
      var n = plain(m[1]);
      if (!norm(n)) return null;
      var s2 = await loadShard(n), e = exact(s2, n);
      if (!e) return null;
      return { artists: [{ id: e[0], name: n, country: '' }] };
    }
    if ((m = /^release-group\?limit=3&query=(.*)$/.exec(p))) {
      var t = dec(m[1]).replace(/\\(.)/g, '$1'), g = /releasegroup:"(.+?)" AND artist:"(.+?)"/.exec(t);
      if (!g) return null;
      var s3 = await loadShard(g[2]), a = exact(s3, g[2]);
      if (!a) return null;
      var k = norm(g[1]), hits = a[2].filter(function (x) { return norm(x[1]) === k; }).slice(0, 3);
      if (!hits.length) return null;
      return { 'release-groups': hits.map(function (x) { return { id: x[0], title: x[1] }; }) };
    }
    return null;
  }

  function calm() {
    return new Promise(function (res) {
      (function chk() {
        if (Date.now() - (window.__vvLast || 0) < 25000 || document.hidden) setTimeout(chk, 3000);
        else res();
      })();
    });
  }

  function init() {
    if (typeof window.mb !== 'function' || window.__vvMb11) return;
    window.__vvMb11 = true;
    var orig = window.mb;
    window.mb = async function (p, o) {
      o = o || {};
      try {
        if (typeof p === 'string' && !o.nocache && Date.now() > offUntil) {
          var r = await viaIndex(p);
          if (r) {
            if (o.tok && o.tok.stale && o.tok.stale() && typeof stale === 'function') throw stale();
            stats.idx++;
            return r;
          }
        }
      } catch (e) {
        if (e && e.stale) throw e;
        stats.miss++;
        if (!/Index HTTP 4\d\d/.test(String((e && e.message) || e))) offUntil = Date.now() + 600000;
      }
      if (o.prio < 0) await calm();
      stats.mb++;
      return orig.call(this, p, o);
    };
  }
  if (window.__VV_TEST) window.__vv11T = { viaIndex: viaIndex, plain: plain, norm: norm, keyOf: keyOf, init: init };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
