(function () {
  'use strict';
  var K = 'vvsp', busy = false;

  function cfg() { try { return JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { return {}; } }
  function put(o) { try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) {} }
  function say(t) { try { setStatus(t); } catch (e) {} }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function redirectUri() { return location.origin + location.pathname.replace(/index\.html$/, ''); }
  function b64url(buf) {
    var s = '', a = new Uint8Array(buf);
    for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  async function pkce() {
    var a = new Uint8Array(48); crypto.getRandomValues(a);
    var v = b64url(a), c = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
    return { v: v, c: c };
  }
  async function login() {
    var c = cfg();
    if (!c.id) {
      var v = (prompt('Spotify Client-ID einfügen (aus developer.spotify.com/dashboard):\nRedirect-URI: ' + redirectUri()) || '').trim();
      if (!/^[A-Za-z0-9]{20,40}$/.test(v)) { say('Spotify: Das sieht nicht nach einer Client-ID aus.'); return; }
      c.id = v;
    }
    var p = await pkce(), st = b64url(crypto.getRandomValues(new Uint8Array(12)));
    c.verifier = p.v; c.state = st; c.sc18 = 1; put(c);
    try { sessionStorage.setItem('vvnp', '1'); } catch (e) {}
    var q = new URLSearchParams({
      response_type: 'code', client_id: c.id, redirect_uri: redirectUri(), scope: 'user-read-currently-playing',
      code_challenge_method: 'S256', code_challenge: p.c, state: st
    });
    location.href = 'https://accounts.spotify.com/authorize?' + q.toString();
  }
  async function token() {
    var c = cfg();
    if (c.access && Date.now() < (c.exp || 0) - 60000) return c.access;
    if (!c.refresh || !c.id) return '';
    try {
      var r = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: c.refresh, client_id: c.id }).toString()
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      var j = await r.json();
      c = cfg(); c.access = j.access_token; c.exp = Date.now() + (j.expires_in || 3600) * 1000;
      if (j.refresh_token) c.refresh = j.refresh_token;
      put(c);
      return c.access;
    } catch (e) { c = cfg(); delete c.access; delete c.refresh; put(c); return ''; }
  }
  function cleanAlbum(n) {
    return String(n || '')
      .replace(/\s*[\(\[][^\)\]]*(deluxe|remaster|edition|version|expanded|anniversary|bonus)[^\)\]]*[\)\]]/ig, '')
      .replace(/\s+-\s+.*(remaster|edition|version|deluxe).*$/i, '').trim();
  }
  async function current() {
    var tk = await token();
    if (!tk) return { err: 'login' };
    var r = await fetch('https://api.spotify.com/v1/me/player/currently-playing?additional_types=track', { headers: { Authorization: 'Bearer ' + tk } });
    if (r.status === 204) return { none: 1 };
    if (r.status === 401 || r.status === 403) return { err: 'login' };
    if (r.status === 429) return { err: 'limit' };
    if (!r.ok) return { err: 'HTTP ' + r.status };
    var j = null;
    try { j = await r.json(); } catch (e) {}
    if (!j || !j.item || (j.currently_playing_type && j.currently_playing_type !== 'track')) return { none: 1 };
    return { item: j.item };
  }
  async function findRG(album, artist) {
    var q = 'releasegroup:' + lq(album) + ' AND artist:' + lq(artist);
    var d = await mb('release-group?limit=5&query=' + enc(q), { prio: 3 });
    var list = (d && d['release-groups']) || [], a = nz(album), best = null;
    list.forEach(function (g) {
      var t = nz(g.title);
      if (!t || !a) return;
      if (t === a) { if (!best || best.x < 1) best = { g: g, x: 1 }; }
      else if ((t.indexOf(a) >= 0 || a.indexOf(t) >= 0) && !best) best = { g: g, x: 0 };
    });
    return best ? best.g : null;
  }
  async function show(g) {
    try { addAlbums([normRG(g)]); } catch (e) {}
    try { await Promise.race([resolveCities(), wait(3000)]); } catch (e) {}
    var al = null;
    try { al = albums.find(function (x) { return x.id === g.id; }); } catch (e) {}
    if (al && al.lat != null && typeof G !== 'undefined' && G) {
      try {
        G.controls().autoRotate = false;
        G.pointOfView({ lat: al.lat, lng: al.lng, altitude: 0.6 }, 1200);
        setTimeout(function () { try { idle(); } catch (e) {} }, 1300);
        await wait(1300);
      } catch (e) {}
    }
    openDetail(g.id, true);
  }
  async function run() {
    if (busy) return;
    busy = true;
    try {
      var c = cfg();
      if (!c.id || !c.sc18 || !(c.access || c.refresh)) { await login(); return; }
      say('Spotify: frage ab, was gerade läuft …');
      var cur = await current();
      if (cur.err === 'login') { say('Spotify: Berechtigung fehlt, ich verbinde neu …'); await login(); return; }
      if (cur.err === 'limit') { say('Spotify bremst, später erneut versuchen.'); return; }
      if (cur.err) { say('Spotify: ' + cur.err); return; }
      if (cur.none) { say('Gerade läuft nichts in Spotify. Starte einen Titel und tippe erneut auf „Jetzt läuft“.'); return; }
      var it = cur.item, album = cleanAlbum(it.album && it.album.name), artist = (it.album && it.album.artists && it.album.artists[0] && it.album.artists[0].name) || '';
      if (!artist || /various/i.test(artist)) artist = (it.artists && it.artists[0] && it.artists[0].name) || artist;
      say('Jetzt läuft: ' + it.name + ' – ' + artist + ' (' + album + ') …');
      var g = await findRG(album, artist);
      if (!g) { say('Jetzt läuft: ' + it.name + ' – ' + artist + '. Das Album habe ich in MusicBrainz nicht sicher gefunden.'); return; }
      await show(g);
    } catch (e) { say('Jetzt läuft: Fehler (' + ((e && e.message) || e) + ')'); }
    finally { busy = false; }
  }
  function mount() {
    var row = document.querySelector('#ui .row');
    if (!row || document.getElementById('npbtn')) return;
    var b = document.createElement('button');
    b.id = 'npbtn'; b.type = 'button'; b.textContent = 'Jetzt läuft';
    b.setAttribute('aria-label', 'Zeigt, was gerade in Spotify läuft, auf dem Globus');
    b.addEventListener('click', run);
    row.appendChild(b);
  }
  function init() {
    if (window.__vv18) return;
    window.__vv18 = true;
    mount();
    var back = false;
    try { back = sessionStorage.getItem('vvnp') === '1'; sessionStorage.removeItem('vvnp'); } catch (e) {}
    if (back) setTimeout(function () { if (cfg().access) run(); }, 4000);
  }
  if (window.__VV_TEST) window.__vv18T = { run: run, cleanAlbum: cleanAlbum, current: current, findRG: findRG, login: login };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
