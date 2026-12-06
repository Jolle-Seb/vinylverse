(function () {
  'use strict';
  var RX = {
    de: /(entstehung|hintergrund|vorgeschichte|aufnahme|produktion|konzept)/i,
    en: /^(background|recording|production|writing|composition|conception|development|origins?|creation|making of|genesis)/i
  };
  var LABEL = { de: 'Entstehung', en: 'Hintergrund (englischer Artikel)' };
  var memo = {};

  function slug(t) { return encodeURIComponent(String(t).split(' ').join('_')); }

  async function fullText(l, title) {
    var k = l + '|' + title;
    if (k in memo) return memo[k];
    var u = 'https://' + l + '.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&titles=' +
      encodeURIComponent(title) + '&format=json&origin=*';
    var r = await fetch(u);
    if (!r.ok) throw new Error('Wikipedia ' + r.status);
    var j = await r.json(), pages = (j.query && j.query.pages) || {}, t = '';
    Object.keys(pages).forEach(function (id) { if (pages[id] && pages[id].extract) t = pages[id].extract; });
    memo[k] = t;
    return t;
  }
  function sections(text) {
    var secs = [], cur = null;
    String(text).split('\n').forEach(function (line) {
      var m = /^(={2,6})\s*(.+?)\s*\1\s*$/.exec(line);
      if (m) { cur = { lvl: m[1].length, title: m[2], body: [] }; secs.push(cur); }
      else if (cur) cur.body.push(line);
    });
    return secs;
  }
  function bodyOf(secs, i) {
    var s = secs[i], out = [s.body.join('\n')];
    for (var j = i + 1; j < secs.length && secs[j].lvl > s.lvl; j++) out.push(secs[j].body.join('\n'));
    return out.join('\n').replace(/\n{2,}/g, '\n').trim();
  }
  function clipText(t, max) {
    t = t.replace(/\s+/g, ' ').trim();
    if (t.length <= max) return t;
    var cut = t.slice(0, max), p = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
    return (p > max * 0.5 ? cut.slice(0, p + 1) : cut.replace(/\s+\S*$/, '') + '\u2026');
  }
  function pick(text, l) {
    var secs = sections(text);
    for (var i = 0; i < secs.length; i++) {
      if (!RX[l].test(secs[i].title)) continue;
      var b = bodyOf(secs, i);
      if (b.length >= 150) return { title: secs[i].title, text: clipText(b, 800) };
    }
    return null;
  }
  async function titleIn(l, album, artist) {
    var a = nz(album), r = nz(artist);
    if (!a || !r) return null;
    var ps = wpages(await jget(wurl(l, album + ' ' + artist + ' Album', 4)));
    var p = ps.find(function (p) {
      var t = nz(p.title), x = nz(p.extract);
      return x.indexOf(r) >= 0 && (a.length < 3 ? (t === a || t.indexOf(a + ' ') === 0) : (t.indexOf(a) >= 0 || x.indexOf(a) >= 0));
    });
    return p ? p.title : null;
  }
  async function anecdote(id, album, artist) {
    if (!artist || typeof curDetail === 'undefined' || curDetail !== id) return;
    var box = document.querySelector('#wk');
    if (!box) return;
    var p = await wikiAlbum(album, artist);
    if (!p) return;
    var langs = [p.l, p.l === 'de' ? 'en' : 'de'];
    for (var i = 0; i < langs.length; i++) {
      var l = langs[i], title = l === p.l ? p.title : await titleIn(l, album, artist);
      if (!title) continue;
      var hit = pick(await fullText(l, title), l);
      if (!hit) continue;
      if (curDetail !== id) return;
      var old = document.querySelector('#wkan'); if (old) old.remove();
      var d = document.createElement('div');
      d.id = 'wkan'; d.className = 'wk';
      var base = 'https://' + l + '.wikipedia.org/wiki/' + slug(title);
      d.innerHTML = '<h4>' + esc(LABEL[l]) + '</h4><p>' + esc(hit.text) + '</p><small>Aus Wikipedia ' + l.toUpperCase() +
        ', Abschnitt \u201e' + esc(hit.title) + '\u201c, gek\u00fcrzt \u00b7 <a href=\'' + esc(base + '#' + slug(hit.title)) +
        '\' target=\'_blank\' rel=\'noopener\'>Artikel</a> \u00b7 <a href=\'' + esc('https://' + l + '.wikipedia.org/w/index.php?title=' + encodeURIComponent(title) + '&action=history') +
        '\' target=\'_blank\' rel=\'noopener\'>Autoren</a> \u00b7 <a href=\'https://creativecommons.org/licenses/by-sa/4.0/\' target=\'_blank\' rel=\'noopener\'>CC BY-SA 4.0</a></small>';
      box.insertAdjacentElement('afterend', d);
      return;
    }
  }
  function init() {
    if (window.__vv16 || typeof window.enrich !== 'function') return;
    window.__vv16 = true;
    var orig = window.enrich;
    window.enrich = async function (id, album, artist) {
      var r = orig.apply(this, arguments);
      try { await r; } catch (e) {}
      try { await anecdote(id, album, artist); } catch (e) { /* Anekdote ist optional */ }
      return r;
    };
  }
  if (window.__VV_TEST) window.__vv16T = { sections: sections, pick: pick, clipText: clipText, anecdote: anecdote, init: init };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
