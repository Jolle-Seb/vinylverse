(function () {
  'use strict';
  var K = 'vvsp', SCOPE = 'user-read-currently-playing user-top-read', memo = {}, range = 'medium_term';
  var LOGO = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1DB954"/>' +
    '<g fill="none" stroke="#000" stroke-linecap="round"><path d="M5.6 9.1c4.2-1.2 8.9-.8 12.8 1.4" stroke-width="2"/>' +
    '<path d="M6.4 12.6c3.5-1 7.2-.6 10.3 1.1" stroke-width="1.8"/><path d="M7.3 15.9c2.7-.7 5.3-.4 7.7.9" stroke-width="1.6"/></g></svg>';
  var RANGES = [['short_term', '4 Wochen'], ['medium_term', '6 Monate'], ['long_term', 'Gesamt']];

  function $(s) { return document.querySelector(s); }
  function cfg() { try { return JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { return {}; } }
  function put(o) { try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) {} }
  function say(t) { try { setStatus(t); } catch (e) {} }
  function h(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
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
  function connected() { var c = cfg(); return !!(c.id && c.sc19 && (c.access || c.refresh)); }
  async function login(next) {
    var c = cfg();
    if (!c.id) {
      var v = (prompt('Spotify Client-ID einfügen (aus developer.spotify.com/dashboard):\nRedirect-URI: ' + redirectUri()) || '').trim();
      if (!/^[A-Za-z0-9]{20,40}$/.test(v)) { say('Spotify: Das sieht nicht nach einer Client-ID aus.'); return; }
      c.id = v;
    }
    var p = await pkce(), st = b64url(crypto.getRandomValues(new Uint8Array(12)));
    c.verifier = p.v; c.state = st; c.sc18 = 1; c.sc19 = 1; put(c);
    try { sessionStorage.setItem(next === 'np' ? 'vvnp' : 'vv19top', '1'); } catch (e) {}
    var q = new URLSearchParams({
      response_type: 'code', client_id: c.id, redirect_uri: redirectUri(), scope: SCOPE,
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

  /* ---------- Top-Künstler ---------- */
  function openSheet(html) {
    var sc = $('#sc'), sh = $('#sheet');
    if (!sc || !sh) return;
    sc.innerHTML = html; sh.classList.add('open'); sh.scrollTop = 0;
  }
  function renderTop(items) {
    var tabs = RANGES.map(function (r) {
      return '<button type="button" data-s19="range" data-r="' + r[0] + '"' + (r[0] === range ? ' class="pri"' : '') + '>' + r[1] + '</button>';
    }).join('');
    var rows = items.length ? items.map(function (a, i) {
      return '<div class="row2 rl" data-s19="art" data-n="' + h(a.n) + '"><b>' + (i + 1) + '. ' + h(a.n) + '</b>' + (a.g ? '<br><small>' + h(a.g) + '</small>' : '') + '</div>';
    }).join('') : '<p>Für diesen Zeitraum hat Spotify noch keine Top-Künstler.</p>';
    openSheet('<h3>Meine Top-Künstler</h3><small>Aus deinem Spotify-Hörverlauf</small><div class="row" style="margin:8px 0">' + tabs + '</div>' + rows +
      '<p><small>Tippe auf einen Künstler, um seine Alben auf dem Globus zu suchen.</small></p>');
  }
  async function openTop(r) {
    if (r) range = r;
    if (!connected()) { await login('top'); return; }
    var items = memo[range];
    if (!items) {
      say('Spotify: lade deine Top-Künstler …');
      var tk = await token();
      if (!tk) { await login('top'); return; }
      var res = await fetch('https://api.spotify.com/v1/me/top/artists?limit=30&time_range=' + range, { headers: { Authorization: 'Bearer ' + tk } });
      if (res.status === 401 || res.status === 403) { say('Spotify: Berechtigung fehlt, ich verbinde neu …'); await login('top'); return; }
      if (res.status === 429) { say('Spotify bremst, später erneut versuchen.'); return; }
      if (!res.ok) { say('Spotify: HTTP ' + res.status); return; }
      var j = await res.json();
      items = (j.items || []).map(function (a) { return { n: a.name || '', g: (a.genres || []).slice(0, 2).join(', ') }; }).filter(function (a) { return a.n; });
      memo[range] = items;
      say('Spotify: ' + items.length + ' Top-Künstler geladen.');
    }
    renderTop(items);
  }
  function searchArtist(name) {
    var m = $('#m'), q = $('#q'), f = $('#f');
    if (!m || !q || !f) return;
    m.value = 'artist'; q.value = name;
    var sh = $('#sheet'); if (sh) sh.classList.remove('open');
    var dd = $('#dd'); if (dd) dd.hidden = true;
    if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  }

  /* ---------- Menü ---------- */
  function menuHtml() {
    var on = connected();
    return '<small>' + (on ? 'Mit Spotify verbunden' : 'Noch nicht verbunden') + '</small>' +
      '<button type="button" data-s19="np">Jetzt läuft</button>' +
      '<button type="button" data-s19="top">Meine Top-Künstler</button>' +
      (on ? '<button type="button" data-s19="off">Spotify trennen</button>' : '<button type="button" data-s19="login">Mit Spotify verbinden</button>');
  }
  function closeMenu() { var m = $('#spmenu'); if (m) m.style.display = 'none'; }
  function toggleMenu() {
    var m = $('#spmenu'), b = $('#spbtn');
    if (!m || !b) return;
    if (m.style.display === 'block') { closeMenu(); return; }
    m.innerHTML = menuHtml();
    var r = b.getBoundingClientRect();
    m.style.right = Math.max(8, innerWidth - r.left + 8) + 'px';
    m.style.bottom = Math.max(8, innerHeight - r.bottom) + 'px';
    m.style.display = 'block';
  }
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('[data-s19]') : null;
    if (!t) return;
    var a = t.getAttribute('data-s19');
    if (a === 'np') {
      closeMenu();
      if (!connected()) { login('np'); return; }
      var b = document.getElementById('npbtn');
      if (b) b.click(); else say('Spotify: „Jetzt läuft“ ist nicht geladen.');
    } else if (a === 'top') { closeMenu(); openTop(); }
    else if (a === 'login') { closeMenu(); login('top'); }
    else if (a === 'off') {
      var c = cfg(); delete c.access; delete c.refresh; delete c.exp; delete c.sc18; delete c.sc19; put(c);
      memo = {}; closeMenu(); say('Spotify getrennt.');
    } else if (a === 'range') openTop(t.getAttribute('data-r'));
    else if (a === 'art') searchArtist(t.getAttribute('data-n'));
  }

  /* ---------- Player in den Albumdetails einklappen ---------- */
  function collapsePlayer() {
    var box = $('#vvspot');
    if (!box || box.getAttribute('data-vv19')) return;
    box.setAttribute('data-vv19', '1');
    var hd = box.querySelector('h4'); if (hd) hd.remove();
    var det = document.createElement('details'), sm = document.createElement('summary');
    sm.innerHTML = LOGO + '<span>Spotify</span>';
    det.appendChild(sm);
    while (box.firstChild) det.appendChild(box.firstChild);
    box.appendChild(det);
  }

  function init() {
    if (window.__vv19) return;
    window.__vv19 = true;
    var st = document.createElement('style');
    st.textContent = '#npbtn{display:none!important}' +
      '#ctl button#spbtn{display:flex;align-items:center;justify-content:center}' +
      '#spmenu{position:fixed;z-index:11;display:none;min-width:200px;background:var(--p);border:1px solid var(--b);border-radius:14px;padding:6px;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}' +
      '#spmenu small{display:block;padding:4px 10px 6px;color:var(--d)}' +
      '#spmenu button{display:block;width:100%;text-align:left;border-radius:10px;margin:2px 0;height:40px}' +
      '#vvspot details{margin-top:12px}#vvspot summary{cursor:pointer;display:flex;align-items:center;gap:8px;padding:8px 0;font-weight:600}';
    document.head.appendChild(st);
    var ctl = $('#ctl');
    if (ctl && !$('#spbtn')) {
      var b = document.createElement('button');
      b.id = 'spbtn'; b.type = 'button'; b.innerHTML = LOGO;
      b.title = 'Spotify'; b.setAttribute('aria-label', 'Spotify-Menü');
      b.addEventListener('click', function (e) { e.stopPropagation(); toggleMenu(); });
      ctl.insertBefore(b, $('#pl') || ctl.firstChild);
    }
    var m = document.createElement('div');
    m.id = 'spmenu'; document.body.appendChild(m);
    document.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('#spmenu, #spbtn')) closeMenu();
    });
    m.addEventListener('click', onClick);
    var sh = $('#sheet'); if (sh) sh.addEventListener('click', onClick);
    var sc = $('#sc');
    if (sc && window.MutationObserver) new MutationObserver(collapsePlayer).observe(sc, { childList: true, subtree: true });
    var top = false;
    try { top = sessionStorage.getItem('vv19top') === '1'; sessionStorage.removeItem('vv19top'); } catch (e) {}
    if (top) setTimeout(function () { if (connected()) openTop(); }, 4000);
  }
  if (window.__VV_TEST) window.__vv19T = { openTop: openTop, init: init, connected: connected };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
