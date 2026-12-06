(function () {
  'use strict';
  var KEY = 'vvstinfo26', TTL = 14 * 864e5;
  var TYPES = { 'Studio': 'Tonstudio', 'Venue': 'Veranstaltungsort', 'Stadium': 'Stadion', 'Indoor arena': 'Halle', 'Religious building': 'Religiöses Gebäude', 'Educational institution': 'Bildungseinrichtung', 'Pressing plant': 'Presswerk', 'Other': 'Sonstiges' };

  function jload(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function jsave(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function nzs(s) { return String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }
  function similar(title, name) {
    var a = nzs(title).replace(/studios?$/, ''), b = nzs(name).replace(/studios?$/, '');
    if (!a || !b) return false;
    return a === b || (a.length >= 5 && b.indexOf(a) >= 0) || (b.length >= 5 && a.indexOf(b) >= 0);
  }
  function getJSON(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
  function items() { var c = jload('vvcoll'); return (c && c.items) || []; }
  function studioOf(name) {
    var st = jload('vvcollst') || {}, geo = jload('vvcollstgeo') || {}, its = [], id = '';
    items().forEach(function (it) {
      (st[it.rid] || []).forEach(function (s) {
        if (s[1] === name) { if (!id) id = s[0]; if (its.indexOf(it) < 0) its.push(it); }
      });
    });
    var g = geo[name];
    return { name: name, id: id, items: its, ll: (g && g.length === 2) ? g : null };
  }

  async function wiki(lang, name) {
    var u = 'https://' + lang + '.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=5&gsrsearch=' + encodeURIComponent(name) +
      '&prop=extracts|pageprops&exintro=1&explaintext=1&exsentences=4&exlimit=5&ppprop=wikibase_item';
    var d = await getJSON(u);
    var ps = d.query && d.query.pages ? Object.keys(d.query.pages).map(function (k) { return d.query.pages[k]; }) : [];
    ps.sort(function (a, b) { return (a.index || 9) - (b.index || 9); });
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i];
      if (similar(p.title, name) && /studio|recording|aufnahme|tonstudio|record|label|musik|music/i.test(p.extract || '')) {
        return { lang: lang, title: p.title, extract: p.extract, qid: p.pageprops && p.pageprops.wikibase_item,
          url: 'https://' + lang + '.wikipedia.org/wiki/' + encodeURIComponent(p.title.replace(/ /g, '_')) };
      }
    }
    return null;
  }
  async function wikiBoth(name) {
    var r = null;
    try { r = await wiki('de', name); } catch (e) {}
    if (r) return r;
    try { return await wiki('en', name); } catch (e) { return null; }
  }
  async function wd(q) {
    var d = await getJSON('https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*&props=claims&ids=' + encodeURIComponent(q));
    var c = (d.entities && d.entities[q] && d.entities[q].claims) || {};
    function val(p) { var x = c[p] && c[p][0] && c[p][0].mainsnak && c[p][0].mainsnak.datavalue; return x ? x.value : null; }
    return { inc: val('P571'), dis: val('P576'), img: val('P18'), web: val('P856') };
  }
  function dateStr(t) {
    if (!t || !t.time) return '';
    var m = /^[+-](\d{4})-(\d\d)-(\d\d)/.exec(t.time);
    if (!m) return '';
    if ((t.precision || 9) >= 11) return parseInt(m[3], 10) + '.' + parseInt(m[2], 10) + '.' + m[1];
    return m[1];
  }
  async function commons(file) {
    var d = await getJSON('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=520&titles=' + encodeURIComponent('File:' + file));
    var ps = d.query && d.query.pages, p = ps && ps[Object.keys(ps)[0]], ii = p && p.imageinfo && p.imageinfo[0];
    if (!ii || !ii.thumburl || ii.thumburl.indexOf('https://upload.wikimedia.org/') !== 0) return null;
    var em = ii.extmetadata || {}, lic = em.LicenseShortName && em.LicenseShortName.value;
    if (!lic || /fair use|non-free/i.test(lic)) return null;
    var by = em.Artist ? String(em.Artist.value).replace(/<[^>]*>/g, '').trim() : '';
    return { src: ii.thumburl, page: ii.descriptionurl, lic: lic, by: by.slice(0, 80) };
  }
  async function mbPlace(name, ll) {
    var d = await mb('place?limit=5&query=' + enc('place:' + lq(name)), { prio: 3 });
    var ps = (d && d.places) || [];
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i], c = p.coordinates;
      if (ll && c) { if (Math.abs(+c.latitude - ll[0]) + Math.abs(+c.longitude - ll[1]) > 1) continue; }
      if (similar(p.name, name)) return p;
    }
    return null;
  }
  function cleanProfile(s) {
    s = String(s || '').replace(/\[url=[^\]]*\]/gi, '').replace(/\[\/url\]/gi, '').replace(/\[(?:a|l|r|m|g)=([^\]]+)\]/gi, '$1')
      .replace(/\[(?:a|l|r|m|g)\d+\]/gi, '').replace(/\[\/?[bius]\]/gi, '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
    if (s.length > 700) { var cut = s.slice(0, 700), i = cut.lastIndexOf('. '); s = (i > 300 ? cut.slice(0, i + 1) : cut) + ' …'; }
    return s;
  }
  async function discogs(id) {
    if (!id) return null;
    var d = await getJSON('https://api.discogs.com/labels/' + encodeURIComponent(id));
    return { profile: cleanProfile(d.profile), urls: (d.urls || []).filter(function (u) { return /^https?:\/\//.test(u); }).slice(0, 3) };
  }

  function paint(s, info) {
    var sc = document.querySelector('#sc'), sh = document.querySelector('#sheet');
    if (!sc || !sh) return false;
    var mark = sc.querySelector('.vvst26'), h3 = sc.querySelector('h3');
    var ok = (mark && mark.getAttribute('data-n') === s.name) || (!mark && h3 && h3.textContent === s.name);
    if (!ok) return false;
    var pl = info.pl, wp = info.wp, wdd = info.wd, dc = info.dc, h = '';
    var where = pl && pl.area && pl.area.name ? pl.area.name + ' · ' : '';
    h += '<div class="vvst26" data-n="' + esc(s.name) + '"><h3>' + esc(s.name) + '</h3><small>' + esc(where) + 'Aufnahmeort aus deiner Sammlung · ' + s.items.length + ' Platten</small>';
    if (info.img) {
      h += '<figure style="margin:10px 0 4px"><img src="' + esc(info.img.src) + '" alt="' + esc(s.name) + '" loading="lazy" style="width:100%;max-height:220px;object-fit:cover;border-radius:12px;background:#222">' +
        '<figcaption class="dim" style="font-size:11px">Foto' + (info.img.by ? ': ' + esc(info.img.by) : '') + ' · ' + esc(info.img.lic) + ' · <a href="' + esc(info.img.page) + '" target="_blank" rel="noopener">Wikimedia Commons</a></figcaption></figure>';
    }
    var facts = [];
    var inc = (wdd && dateStr(wdd.inc)) || (pl && pl['life-span'] && pl['life-span'].begin) || '';
    var dis = (wdd && dateStr(wdd.dis)) || (pl && pl['life-span'] && pl['life-span'].ended && pl['life-span'].end) || '';
    if (inc) facts.push('Eröffnet: ' + inc);
    if (dis) facts.push('Geschlossen: ' + dis);
    if (pl && pl.address) facts.push('Adresse: ' + pl.address);
    if (pl && pl.type) facts.push('Art: ' + (TYPES[pl.type] || pl.type));
    if (facts.length) h += '<h4>Fakten</h4><ul>' + facts.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>';
    if (wp && wp.extract) {
      h += '<h4>Hintergrund</h4><p>' + esc(wp.extract.trim()) + '</p><p class="dim">Quelle: Wikipedia (' + (wp.lang === 'de' ? 'deutsch' : 'englisch') + '), Lizenz CC BY-SA.</p>';
    }
    if (dc && dc.profile) h += '<h4>Beschreibung (Discogs)</h4><p style="white-space:pre-line">' + esc(dc.profile) + '</p>';
    if (s.items.length) {
      h += '<h4>Platten aus deiner Sammlung</h4>' + s.items.map(function (it) {
        return '<div class="row2">' + (it.rid ? '<a href="https://www.discogs.com/release/' + esc(it.rid) + '" target="_blank" rel="noopener" style="text-decoration:none">' : '') +
          '<b>' + esc(it.ar) + '</b> – ' + esc(it.t) + (it.y ? ' <small>(' + esc(it.y) + ')</small>' : '') + (it.rid ? '</a>' : '') + '</div>';
      }).join('');
    }
    if (info.loading) h += '<p class="dim">Lade weitere Informationen …</p>';
    else if (!facts.length && !(wp && wp.extract) && !(dc && dc.profile) && !info.img) {
      h += '<p class="dim">Zu diesem Studio habe ich keine verlässlichen Zusatzinfos gefunden. Ausführliche Texte mit Anekdoten gibt es nur für die berühmten Studios.</p>';
    }
    var links = [];
    if (wp && wp.url) links.push(['Wikipedia', wp.url]);
    if (wp && wp.qid) links.push(['Wikidata', 'https://www.wikidata.org/wiki/' + encodeURIComponent(wp.qid)]);
    if (wdd && wdd.web && /^https:\/\//.test(wdd.web)) links.push(['Offizielle Webseite', wdd.web]);
    if (s.id) links.push(['Discogs', 'https://www.discogs.com/label/' + encodeURIComponent(s.id)]);
    if (pl && pl.id) links.push(['MusicBrainz', 'https://musicbrainz.org/place/' + encodeURIComponent(pl.id)]);
    if (links.length) h += '<h4>Links</h4><p>' + links.map(function (l) { return '<a href="' + esc(l[1]) + '" target="_blank" rel="noopener">' + esc(l[0]) + '</a>'; }).join(' · ') + '</p>';
    h += '<p class="dim">Quellen: Wikipedia, Wikidata, Wikimedia Commons, MusicBrainz und Discogs, automatisch zugeordnet. Die Lage auf dem Globus ist ungefähr. Angaben ohne Gewähr.</p></div>';
    sc.innerHTML = h;
    sh.classList.add('open');
    return true;
  }

  async function enrich(name) {
    var s = studioOf(name);
    var cache = jload(KEY) || {}, c = cache[name];
    if (c && Date.now() - c.t < TTL) { paint(s, c.d); return; }
    if (!paint(s, { loading: true })) return;
    var info = {};
    var r = await Promise.all([wikiBoth(name).catch(function () { return null; }), mbPlace(name, s.ll).catch(function () { return null; }), discogs(s.id).catch(function () { return null; })]);
    info.wp = r[0]; info.pl = r[1]; info.dc = r[2];
    if (info.wp && info.wp.qid) {
      try { info.wd = await wd(info.wp.qid); if (info.wd.img) info.img = await commons(info.wd.img); } catch (e) {}
    }
    paint(s, info);
    if (info.wp || info.pl || info.dc) {
      var keys = Object.keys(cache);
      if (keys.length > 150) delete cache[keys[0]];
      cache[name] = { t: Date.now(), d: info };
      jsave(KEY, cache);
    }
  }
  function init() {
    if (window.__vv26) return;
    window.__vv26 = true;
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('#stl2 > div') : null;
      if (!t) return;
      var m = /^(.*) \(\d+ Platten aus deiner Sammlung\)$/.exec(t.title || '');
      if (!m) return;
      var name = m[1];
      setTimeout(function () { enrich(name).catch(function () {}); }, 40);
    }, true);
  }
  if (window.__VV_TEST) window.__vv26T = { init: init };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
