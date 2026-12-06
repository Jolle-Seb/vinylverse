(function () {
  'use strict';
  var K = 'vvsp', URL = 'https://accounts.spotify.com/api/token', inflight = null;

  function cfg() { try { return JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { return {}; } }
  function put(o) { try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) {} }
  function say(t) { try { setStatus(t); } catch (e) {} }
  function valid(c) { return !!(c.access && Date.now() < (c.exp || 0) - 60000); }

  async function run(c) {
    var r;
    try {
      r = await fetch(URL, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: c.refresh, client_id: c.id }).toString()
      });
    } catch (e) {
      say('Spotify: keine Verbindung. Die Anmeldung bleibt gespeichert.');
      throw new Error('Spotify nicht erreichbar');
    }
    var j = null;
    try { j = await r.json(); } catch (e) {}
    if (r.ok && j && j.access_token) {
      var n = cfg();
      n.access = j.access_token; n.exp = Date.now() + (j.expires_in || 3600) * 1000;
      if (j.refresh_token) n.refresh = j.refresh_token;
      put(n);
      return n.access;
    }
    if (r.status === 400 && j && j.error === 'invalid_grant') {
      var d = cfg();
      if (valid(d)) return d.access;
      if (d.refresh && d.refresh !== c.refresh) throw new Error('Spotify: bitte erneut versuchen');
      delete d.access; delete d.refresh; delete d.exp; put(d);
      say('Spotify: Die Anmeldung ist abgelaufen. Bitte neu verbinden.');
      return '';
    }
    say('Spotify: gerade nicht erreichbar (' + r.status + '). Die Anmeldung bleibt gespeichert.');
    throw new Error('Spotify ' + r.status);
  }

  async function token() {
    var c = cfg();
    if (valid(c)) return c.access;
    if (!c.refresh || !c.id) return '';
    if (!inflight) {
      inflight = run(c);
      inflight.then(function () { inflight = null; }, function () { inflight = null; });
    }
    return inflight;
  }

  window.vvSpToken = token;
})();
