(function () {
  'use strict';
  var K_SYNC = 'vvdcsync', K_USER = 'vvdcuser', EVERY = 12 * 3600 * 1000, busy = false;

  function jload(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function jsave(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function say(t) { try { setStatus(t); } catch (e) {} }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function token() { try { return typeof tok === 'function' ? tok() : ''; } catch (e) { return ''; } }
  function cleanArtist(s) { return String(s || '').replace(/\s*\(\d+\)/g, '').replace(/\s+/g, ' ').trim(); }
  function uniq(a) { var o = [], s = {}; a.forEach(function (x) { if (x && !s[x]) { s[x] = 1; o.push(x); } }); return o; }

  async function api(path, tk) {
    var u = 'https://api.discogs.com/' + path + (path.indexOf('?') >= 0 ? '&' : '?') + 'token=' + encodeURIComponent(tk);
    var r = await fetch(u);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  async function username(tk) {
    var u = localStorage.getItem(K_USER);
    if (u) return u;
    try { var d = await api('oauth/identity', tk); if (d && d.username) u = d.username; } catch (e) {}
    if (!u && typeof prompt === 'function') u = (prompt('Dein Discogs-Benutzername:') || '').trim();
    if (u) localStorage.setItem(K_USER, u);
    return u;
  }
  function toItem(rel, n) {
    var b = rel.basic_information || {}, ar = (b.artists || []).map(function (a) { return a.name; }).join(', ');
    var fm = (b.formats || [])[0] || {}, lb = b.labels || [];
    return {
      id: 'c' + n, rid: String(b.id || rel.id || ''), ar: ar, ak: cleanArtist(ar), t: b.title || '',
      l: uniq(lb.map(function (x) { return x.name; })).join(', '),
      f: [fm.name].concat(fm.descriptions || []).filter(Boolean).join(', '),
      y: b.year ? String(b.year) : '', cat: lb[0] && lb[0].catno ? lb[0].catno : '',
      added: String(rel.date_added || '').slice(0, 10), mc: '', sc: '', n: '', sus: /\(\d+\)/.test(ar)
    };
  }
  function merge(local, rels) {
    var have = {}, want = {}, maxN = 0, added = [], removed = 0, out = [];
    local.forEach(function (it) { if (it.rid) have[it.rid] = (have[it.rid] || 0) + 1; var m = /^c(\d+)$/.exec(it.id); if (m) maxN = Math.max(maxN, +m[1]); });
    rels.forEach(function (r) { var id = String((r.basic_information && r.basic_information.id) || r.id || ''); if (id) want[id] = (want[id] || 0) + 1; });
    var seen = {};
    local.forEach(function (it) {
      if (!it.rid) { out.push(it); return; }
      seen[it.rid] = (seen[it.rid] || 0) + 1;
      if (seen[it.rid] <= (want[it.rid] || 0)) out.push(it); else removed++;
    });
    var used = {};
    rels.forEach(function (r) {
      var id = String((r.basic_information && r.basic_information.id) || r.id || '');
      if (!id) return;
      used[id] = (used[id] || 0) + 1;
      if (used[id] > (have[id] || 0)) { var it = toItem(r, ++maxN); added.push(it); out.push(it); }
    });
    return { items: out, added: added, removed: removed };
  }
  async function sync(silent) {
    if (busy) return { ok: false, msg: 'läuft schon' };
    var coll = jload('vvcoll'), tk = token();
    if (!coll || !coll.items || !coll.items.length) return { ok: false, msg: 'keine Sammlung' };
    if (!tk) { if (!silent) say('Für den Abgleich brauche ich deinen Discogs-Token: Verlauf-Menü → Discogs-Token.'); return { ok: false, msg: 'kein Token' }; }
    busy = true;
    try {
      var user = await username(tk);
      if (!user) { if (!silent) say('Discogs-Abgleich: Benutzername fehlt.'); return { ok: false, msg: 'kein Benutzer' }; }
      var rels = [], page = 1, pages = 1;
      do {
        var d = await api('users/' + encodeURIComponent(user) + '/collection/folders/0/releases?per_page=100&sort=added&sort_order=desc&page=' + page, tk);
        rels = rels.concat(d.releases || []);
        pages = (d.pagination && d.pagination.pages) || 1;
        if (!silent) say('Discogs-Abgleich: Seite ' + page + ' von ' + pages + ' …');
        page++;
        if (page <= pages) await wait(1300);
      } while (page <= pages && page < 60);
      if (coll.items.length > 20 && rels.length < coll.items.length * 0.5) {
        if (!silent) say('Discogs-Abgleich abgebrochen: Discogs liefert nur ' + rels.length + ' Platten, lokal sind es ' + coll.items.length + '.');
        return { ok: false, msg: 'zu wenig' };
      }
      var m = merge(coll.items, rels);
      localStorage.setItem(K_SYNC, String(Date.now()));
      if (!m.added.length && !m.removed) { if (!silent) say('Discogs-Abgleich: nichts Neues (' + rels.length + ' Platten).'); return { ok: true, added: 0, removed: 0 }; }
      coll.items = m.items;
      if (!jsave('vvcoll', coll)) { say('Discogs-Abgleich: Speichern fehlgeschlagen.'); return { ok: false, msg: 'speichern' }; }
      say('Discogs-Abgleich: ' + m.added.length + ' neu, ' + m.removed + ' entfernt. Die Seite lädt neu …');
      try { sessionStorage.setItem('vvdcrl', '1'); } catch (e) {}
      if (!window.__VV_TEST) setTimeout(function () { location.reload(); }, 2500);
      return { ok: true, added: m.added.length, removed: m.removed };
    } catch (e) {
      var msg = String((e && e.message) || e);
      if (!silent) say(/401|403/.test(msg) ? 'Discogs-Abgleich: Token wird abgelehnt (' + msg + ').' : /429/.test(msg) ? 'Discogs bremst, später erneut versuchen.' : 'Discogs-Abgleich fehlgeschlagen (' + msg + ').');
      return { ok: false, msg: msg };
    } finally { busy = false; }
  }
  function mountBtn() {
    var imp = document.querySelector("#sc [data-cact='imp']");
    if (!imp || document.getElementById('dcsync')) return;
    var b = document.createElement('button');
    b.id = 'dcsync'; b.type = 'button'; b.textContent = 'Mit Discogs abgleichen';
    b.addEventListener('click', function () { sync(false); });
    imp.parentNode.insertBefore(b, imp);
  }
  function auto() {
    var last = +localStorage.getItem(K_SYNC) || 0, rl = false;
    try { rl = sessionStorage.getItem('vvdcrl') === '1'; } catch (e) {}
    if (rl || Date.now() - last < EVERY || !jload('vvcoll') || !token() || !localStorage.getItem(K_USER)) return;
    if (document.visibilityState === 'hidden') return;
    sync(true);
  }
  function init() {
    if (window.__vvDc15) return;
    window.__vvDc15 = true;
    var sc = document.querySelector('#sc');
    if (sc && window.MutationObserver) new MutationObserver(mountBtn).observe(sc, { childList: true });
    setTimeout(auto, 20000);
  }
  if (window.__VV_TEST) window.__vv15T = { merge: merge, toItem: toItem, sync: sync };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
