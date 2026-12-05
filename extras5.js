(function () {
  'use strict';
  var busy = false;

  function status(t) { try { setStatus(t); } catch (e) {} }
  function val(id) { var e = document.querySelector(id); return e ? e.value : ''; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function query() {
    var y = val('#yr'), g = val('#gn'), q = 'primarytype:album AND status:official';
    if (/^\d{4}$/.test(y)) q += ' AND firstreleasedate:' + y;
    else if (/^\d{3}$/.test(y)) q += ' AND firstreleasedate:[' + y + '0 TO ' + y + '9]';
    else q += ' AND firstreleasedate:' + (1955 + Math.floor(Math.random() * 71));
    if (g) q += ' AND tag:"' + g.replace(/["\\]/g, ' ') + '"';
    return q;
  }

  function call(q, off) {
    return fetch('https://musicbrainz.org/ws/2/release-group?fmt=json&limit=1&offset=' + off + '&query=' + encodeURIComponent(q))
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      });
  }

  function roll() {
    if (busy) return;
    busy = true;
    status('Würfle ein Zufallsalbum…');
    var q = query();
    call(q, 0)
      .then(function (j) {
        var c = j.count || 0;
        if (!c) throw new Error('leer');
        var off = Math.floor(Math.random() * Math.min(c, 3000));
        return sleep(1100).then(function () { return call(q, off); });
      })
      .then(function (j) {
        var g = j['release-groups'] && j['release-groups'][0];
        if (!g) throw new Error('leer');
        var a = g['artist-credit'] && g['artist-credit'][0] && g['artist-credit'][0].name;
        status('Zufallsalbum: ' + g.title + (a ? ' – ' + a : '') + (g['first-release-date'] ? ' (' + g['first-release-date'].slice(0, 4) + ')' : ''));
        if (typeof openDetail === 'function') {
          var r = openDetail(g.id, true);
          if (r && r.catch) r.catch(function () {});
        }
      })
      .catch(function (e) {
        status(String(e && e.message) === 'leer'
          ? 'Kein Album zu diesen Filtern gefunden. Probiere andere Filter.'
          : 'MusicBrainz ist gerade nicht erreichbar oder ausgelastet. Später nochmal würfeln.');
      })
      .then(function () { busy = false; });
  }

  function init() {
    var ctl = document.querySelector('#ctl');
    if (!ctl) return;
    var b = document.createElement('button');
    b.id = 'rnd';
    b.setAttribute('aria-label', 'Zufallsalbum aus der ganzen Datenbank, beachtet Jahr und Genre');
    b.title = 'Zufallsalbum (beachtet Jahr und Genre)';
    b.textContent = '🎰';
    b.addEventListener('click', roll);
    ctl.insertBefore(b, ctl.firstChild);
  }
  if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
