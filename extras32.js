(function () {
  'use strict';
  var KEYS = ['dtok', 'vvcoll', 'vvcollart', 'vvcollcov', 'vvcollon', 'vvcollst', 'vvcollstgeo', 'vvdcuser', 'vvhome', 'vvalb', 'vvh', 'vvst', 'vvstmode', 'vvctl'];
  var BK = 'vvbkdate', persisted = null;

  function $(s) { return document.querySelector(s); }
  function say(t) { try { setStatus(t); } catch (e) {} }
  function day(ts) { try { return new Date(ts).toLocaleDateString('de-DE'); } catch (e) { return ''; } }

  function snapshot() {
    var keys = {}, n = 0;
    KEYS.forEach(function (k) { var v = localStorage.getItem(k); if (v !== null) { keys[k] = v; n++; } });
    try {
      var sp = JSON.parse(localStorage.getItem('vvsp') || '{}');
      if (sp && sp.id) { keys.vvsp = JSON.stringify({ id: sp.id }); n++; }
    } catch (e) {}
    return { app: 'Grooveshelf', format: 1, date: new Date().toISOString(), keys: keys, n: n };
  }
  function save() {
    var s = snapshot();
    if (!s.n) { say('Sicherung: Es sind keine Daten zum Sichern da.'); return; }
    var blob = new Blob([JSON.stringify(s)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'grooveshelf-sicherung-' + s.date.slice(0, 10) + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    try { localStorage.setItem(BK, String(Date.now())); } catch (e) {}
    say('Sicherung gespeichert (' + s.n + ' Einträge). Die Datei enthält deinen Discogs-Token und deine Sammlung, bewahre sie privat auf.');
    info();
  }
  async function load(file) {
    var text, j;
    try { text = await file.text(); j = JSON.parse(text); } catch (e) { say('Sicherung: Die Datei konnte nicht gelesen werden.'); return; }
    if (!j || j.app !== 'Grooveshelf' || !j.keys || typeof j.keys !== 'object') { say('Sicherung: Das ist keine Grooveshelf-Sicherung.'); return; }
    var ok = KEYS.concat(['vvsp']), n = 0;
    ok.forEach(function (k) {
      if (typeof j.keys[k] !== 'string') return;
      try { localStorage.setItem(k, j.keys[k]); n++; } catch (e) {}
    });
    if (!n) { say('Sicherung: Es wurde nichts wiederhergestellt.'); return; }
    say('Sicherung geladen (' + n + ' Einträge). Die Seite lädt neu …');
    setTimeout(function () { location.reload(); }, 1800);
  }
  function info() {
    var el = $('#bkinfo');
    if (!el) return;
    var t = +localStorage.getItem(BK) || 0;
    el.textContent = 'Speicher geschützt: ' + (persisted === true ? 'ja' : persisted === false ? 'nein (der Browser kann Daten löschen)' : 'unbekannt') +
      ' · Letzte Sicherung: ' + (t ? day(t) : 'noch keine');
  }
  function block() {
    return '<div id="vvbk"><h4>Sicherung</h4><p><small>Sichert Sammlung, Discogs-Token, Spotify-Client-ID und Einstellungen als Datei auf deinem Gerät. Nach einem Löschen der Browserdaten lädst du sie hier wieder.</small></p>' +
      '<div class="row"><button type="button" data-bk="save">Sicherung speichern</button><button type="button" data-bk="load">Sicherung laden</button></div><small id="bkinfo"></small></div>';
  }
  function mount() {
    var sc = $('#sc');
    if (!sc || $('#vvbk')) return;
    var anchor = sc.querySelector('[data-cact="imp"]') || sc.querySelector('[data-act="clearhist"]');
    if (!anchor) return;
    var host = anchor.closest ? (anchor.closest('.row') || anchor.parentNode) : anchor.parentNode;
    host.insertAdjacentHTML('afterend', block());
    info();
  }
  function pick() {
    var f = $('#vvbkfile');
    if (!f) {
      f = document.createElement('input');
      f.type = 'file'; f.id = 'vvbkfile'; f.accept = '.json,application/json'; f.hidden = true;
      f.addEventListener('change', function () { var x = f.files && f.files[0]; f.value = ''; if (x) load(x); });
      document.body.appendChild(f);
    }
    f.click();
  }
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('[data-bk]') : null;
    if (!t) return;
    e.preventDefault();
    if (t.getAttribute('data-bk') === 'save') save(); else pick();
  }
  async function protect() {
    try {
      if (navigator.storage && navigator.storage.persisted) {
        persisted = await navigator.storage.persisted();
        if (!persisted && navigator.storage.persist) persisted = await navigator.storage.persist();
      }
    } catch (e) {}
    info();
  }
  function remind() {
    try {
      if (sessionStorage.getItem('vvbkr')) return;
      if (!localStorage.getItem('vvcoll')) return;
      var t = +localStorage.getItem(BK) || 0;
      if (Date.now() - t < 30 * 864e5) return;
      sessionStorage.setItem('vvbkr', '1');
      say('Tipp: Sichere deine Daten (Sammlung, Token) einmal als Datei: Sammlung → Sicherung speichern.');
    } catch (e) {}
  }
  function init() {
    if (window.__vv32) return;
    window.__vv32 = true;
    var sh = $('#sheet');
    if (sh) sh.addEventListener('click', onClick);
    var sc = $('#sc');
    if (sc && window.MutationObserver) new MutationObserver(mount).observe(sc, { childList: true });
    protect();
    setTimeout(remind, 15000);
  }
  if (window.__VV_TEST) window.__vv32T = { snapshot: snapshot, save: save, load: load, init: init };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
