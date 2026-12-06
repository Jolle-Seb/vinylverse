(function () {
  'use strict';
  var K = 'vvsp';

  function cfg() { try { return JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { return {}; } }
  function put(o) { try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) {} }
  function say(t) { try { setStatus(t); } catch (e) {} }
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
    if (!c.id) return;
    var p = await pkce(), st = b64url(crypto.getRandomValues(new Uint8Array(12)));
    c.verifier = p.v; c.state = st; put(c);
    var q = new URLSearchParams({
      response_type: 'code', client_id: c.id, redirect_uri: redirectUri(),
      code_challenge_method: 'S256', code_challenge: p.c, state: st
    });
    location.href = 'https://accounts.spotify.com/authorize?' + q.toString();
  }
  async function tokenCall(body) {
    var r = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body).toString()
    });
    if (!r.ok) throw new Error('Spotify ' + r.status);
    return r.json();
  }
  function store(c, j) {
    c.access = j.access_token; c.exp = Date.now() + (j.expires_in || 3600) * 1000;
    if (j.refresh_token) c.refresh = j.refresh_token;
    put(c);
  }
  async function handleReturn() {
    var q = new URLSearchParams(location.search), c = cfg();
    if (q.get('error')) { say('Spotify: Anmeldung abgebrochen (' + q.get('error') + ').'); history.replaceState({}, '', location.pathname); return; }
    var code = q.get('code');
    if (!code) return;
    history.replaceState({}, '', location.pathname);
    if (!c.id || !c.verifier || q.get('state') !== c.state) { say('Spotify: Anmeldung konnte nicht geprüft werden.'); return; }
    try {
      store(c, await tokenCall({ grant_type: 'authorization_code', code: code, redirect_uri: redirectUri(), client_id: c.id, code_verifier: c.verifier }));
      c = cfg(); delete c.verifier; delete c.state; put(c);
      say('Spotify verbunden.');
    } catch (e) { say('Spotify: Anmeldung fehlgeschlagen (' + e.message + ').'); }
  }
  async function token() {
    var c = cfg();
    if (c.access && Date.now() < (c.exp || 0) - 60000) return c.access;
    if (!c.refresh || !c.id) return '';
    try { store(c, await tokenCall({ grant_type: 'refresh_token', refresh_token: c.refresh, client_id: c.id })); return cfg().access || ''; }
    catch (e) { delete c.access; delete c.refresh; put(c); return ''; }
  }
  function pickAlbum(items, album, artist) {
    var a = nz(album), r = nz(artist), best = null;
    (items || []).forEach(function (it) {
      var n = nz(it.name), okArtist = (it.artists || []).some(function (x) { var t = nz(x.name); return t && (t === r || t.indexOf(r) >= 0 || r.indexOf(t) >= 0); });
      if (!okArtist) return;
      if (n === a) { if (!best || best.exact < 1) best = { id: it.id, exact: 1 }; }
      else if (n && a && (n.indexOf(a) >= 0 || a.indexOf(n) >= 0) && !best) best = { id: it.id, exact: 0 };
    });
    return best ? best.id : '';
  }
  async function search(album, artist) {
    var tk = await token();
    if (!tk) return null;
    var u = 'https://api.spotify.com/v1/search?type=album&limit=5&q=' + encodeURIComponent('album:' + album + ' artist:' + artist);
    var r = await fetch(u, { headers: { Authorization: 'Bearer ' + tk } });
    if (r.status === 401) { var c = cfg(); delete c.access; put(c); return null; }
    if (!r.ok) throw new Error('Spotify ' + r.status);
    var j = await r.json();
    return pickAlbum(j.albums && j.albums.items, album, artist);
  }
  function linkedId() {
    var a = document.querySelector('#sc a[href*="open.spotify.com/album/"]');
    var m = a && /open\.spotify\.com\/album\/([A-Za-z0-9]+)/.exec(a.getAttribute('href') || '');
    return m ? m[1] : '';
  }
  function searchLink(album, artist) {
    return 'https://open.spotify.com/search/' + encodeURIComponent(artist + ' ' + album);
  }
  function block(html) {
    var old = document.querySelector('#vvspot'); if (old) old.remove();
    var anchor = document.querySelector('#adb') || document.querySelector('#wk');
    if (!anchor) return;
    var d = document.createElement('div');
    d.id = 'vvspot'; d.innerHTML = html;
    anchor.insertAdjacentElement('afterend', d);
  }
  function player(id) {
    return '<h4>Spotify</h4><iframe title="Spotify" src="https://open.spotify.com/embed/album/' + esc(id) +
      '" width="100%" height="352" style="border:0;border-radius:12px" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>';
  }
  async function spotify(id, album, artist) {
    if (!artist || typeof curDetail === 'undefined' || curDetail !== id) return;
    var c = cfg(), sl = '<a href=\'' + esc(searchLink(album, artist)) + '\' target=\'_blank\' rel=\'noopener\'>Auf Spotify suchen</a>';
    var sid = linkedId();
    if (!sid && c.access || !sid && c.refresh) { try { sid = await search(album, artist); } catch (e) { sid = ''; } }
    if (curDetail !== id) return;
    if (sid) { block(player(sid) + '<small><a href=\'#\' data-sp=\'off\'>Spotify trennen</a></small>'); return; }
    if (c.access || c.refresh) block('<h4>Spotify</h4><small>Kein sicherer Treffer. </small>' + sl);
    else if (c.id) block('<h4>Spotify</h4><div class=\'row\'><button data-sp=\'login\'>Spotify verbinden</button></div>' + sl);
    else block('<h4>Spotify</h4><div class=\'row\'><button data-sp=\'setup\'>Spotify einrichten</button></div>' + sl);
  }
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('[data-sp]') : null;
    if (!t) return;
    e.preventDefault();
    var a = t.getAttribute('data-sp'), c = cfg();
    if (a === 'setup') {
      var v = (prompt('Spotify Client-ID einfügen (aus developer.spotify.com/dashboard):\nRedirect-URI: ' + redirectUri()) || '').trim();
      if (!/^[A-Za-z0-9]{20,40}$/.test(v)) { say('Spotify: Das sieht nicht nach einer Client-ID aus.'); return; }
      c.id = v; put(c); login();
    } else if (a === 'login') login();
    else if (a === 'off') { delete c.access; delete c.refresh; delete c.exp; put(c); say('Spotify getrennt.'); var b = document.querySelector('#vvspot'); if (b) b.remove(); }
  }
  function init() {
    if (window.__vv17) return;
    window.__vv17 = true;
    handleReturn();
    var sh = document.querySelector('#sheet');
    if (sh) sh.addEventListener('click', onClick);
    if (typeof window.enrich === 'function') {
      var orig = window.enrich;
      window.enrich = async function (id, album, artist) {
        var r = orig.apply(this, arguments);
        try { await r; } catch (e) {}
        try { await spotify(id, album, artist); } catch (e) { /* Spotify ist optional */ }
        return r;
      };
    }
  }
  if (window.__VV_TEST) window.__vv17T = { pkce: pkce, b64url: b64url, handleReturn: handleReturn, search: search, pickAlbum: pickAlbum, spotify: spotify, token: token, onClick: onClick, redirectUri: redirectUri };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
