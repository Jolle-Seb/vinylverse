(function () {
  'use strict';
  var K_COLL = 'vvcoll', K_ART = 'vvcollart', K_COV = 'vvcollcov', K_ON = 'vvcollon';
  var DISC = 'data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><circle cx='32' cy='32' r='31' fill='#111'/><circle cx='32' cy='32' r='24' fill='none' stroke='#333' stroke-width='1'/><circle cx='32' cy='32' r='18' fill='none' stroke='#333' stroke-width='1'/><circle cx='32' cy='32' r='10' fill='#ff7a1a'/><circle cx='32' cy='32' r='2.5' fill='#111'/></svg>");
  var ICON = "<svg viewBox='0 0 34 34' width='26' height='26' aria-hidden='true'><circle cx='14' cy='14' r='12' fill='#111' stroke='#bbb' stroke-width='1.5'/><circle cx='14' cy='14' r='8.5' fill='none' stroke='#555' stroke-width='.8'/><circle cx='14' cy='14' r='4.6' fill='#ff7a1a'/><circle cx='14' cy='14' r='1.2' fill='#111'/><path d='M24 15c-3 0-5.2 2.2-5.2 5 0 3.6 5.2 9 5.2 9s5.2-5.4 5.2-9c0-2.8-2.2-5-5.2-5z' fill='#fff' stroke='#000' stroke-width='.8'/><circle cx='24' cy='20' r='1.9' fill='#ff7a1a'/></svg>";
  var SKIP = /^(various|various artists|unknown artist|unknown|diverse|v\.?\s?a\.?)$/i;
  var FIELDS = { artist: 'artist', title: 'title', label: 'label', format: 'format', released: 'released', rid: 'release_id', cat: 'catalog#', added: 'date added', mc: 'collection media condition', sc: 'collection sleeve condition', n: 'collection notes', folder: 'collectionfolder' };

  function jload(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function jsave(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function say(t) { try { setStatus(t); } catch (e) {} }
  function $q(s) { return document.querySelector(s); }

  var coll = jload(K_COLL), art = jload(K_ART) || {}, cov = jload(K_COV) || {};
  var on = localStorage.getItem(K_ON) !== '0';
  var placed = [], lastVis = [], homeFallback = false, resBusy = false, retries = 0, retryT = null, covBusy = false;
  var listQ = '', listSort = 'artist';

  /* ---------- CSV ---------- */
  function parseCSV(text) {
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    var rows = [], row = [], f = '', q = false, i = 0, c;
    for (; i < text.length; i++) {
      c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(f); f = '';
        if (row.length > 1 || row[0] !== '') rows.push(row);
        row = [];
      } else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }
  function cleanArtist(s) { return String(s || '').replace(/\s*\(\d+\)/g, '').replace(/\s+/g, ' ').trim(); }
  function uniq(a) { var o = [], s = {}; a.forEach(function (x) { if (x && !s[x]) { s[x] = 1; o.push(x); } }); return o; }
  function parseColl(text) {
    var rows = parseCSV(text);
    if (rows.length < 2) return { ok: false, msg: 'Die Datei ist leer oder kein CSV.' };
    var head = rows[0].map(function (h) { return String(h).trim().toLowerCase(); }), ix = {};
    Object.keys(FIELDS).forEach(function (k) { ix[k] = head.indexOf(FIELDS[k]); });
    if (ix.artist < 0 || ix.title < 0) return { ok: false, msg: 'Das sieht nicht nach einem Discogs-Export aus (Spalten Artist und Title fehlen).' };
    function g(r, k) { return ix[k] >= 0 && r[ix[k]] != null ? String(r[ix[k]]).trim() : ''; }
    var items = [];
    rows.slice(1).forEach(function (r, n) {
      var ar = g(r, 'artist'), t = g(r, 'title');
      if (!ar && !t) return;
      var y = g(r, 'released');
      items.push({
        id: 'c' + n, rid: g(r, 'rid'), ar: ar, ak: cleanArtist(ar), t: t,
        l: uniq(g(r, 'label').split(/\s*,\s*/)).join(', '), f: g(r, 'format'), y: y === '0' ? '' : y,
        cat: g(r, 'cat'), added: g(r, 'added').slice(0, 10), mc: g(r, 'mc'), sc: g(r, 'sc'), n: g(r, 'n'),
        sus: /\(\d+\)/.test(ar)
      });
    });
    if (!items.length) return { ok: false, msg: 'Keine Platten in der Datei gefunden.' };
    return { ok: true, items: items };
  }
  function cands(name) {
    var b = cleanArtist(name), l = [b], c = b.split(/\s*,\s*/)[0], a = b.split(/\s+(?:and|&|feat\.?|with|vs\.?)\s+/i)[0];
    l.push(c); l.push(a);
    return uniq(l);
  }
  function persist() {
    jsave(K_COLL, { v: 1, imported: coll.imported, items: coll.items.map(function (i) {
      return { id: i.id, rid: i.rid, ar: i.ar, ak: i.ak, t: i.t, l: i.l, f: i.f, y: i.y, cat: i.cat, added: i.added, mc: i.mc, sc: i.sc, n: i.n, sus: i.sus };
    }) });
  }

  /* ---------- Standort & Layout ---------- */
  function homeStored() {
    var h = jload('vvhome');
    return h && typeof h.lat === 'number' && typeof h.lng === 'number' ? h : null;
  }
  function homeNow() {
    var h = homeStored();
    homeFallback = !h;
    return h || { lat: 51, lng: 10 };
  }
  function ensureHome() {
    return new Promise(function (res) {
      if (homeStored() || !navigator.geolocation) { res(); return; }
      navigator.geolocation.getCurrentPosition(function (p) {
        jsave('vvhome', { lat: p.coords.latitude, lng: p.coords.longitude }); res();
      }, function () { res(); }, { timeout: 8000, maximumAge: 3600000 });
    });
  }
  function skipName(k) { return !k || SKIP.test(k); }
  function layout() {
    if (!coll) { placed = []; return; }
    var h = homeNow(), cnt = {};
    function spiral(key, lat0, lng0, max, base, step) {
      var i = cnt[key] = (cnt[key] || 0) + 1, rad = Math.min(max, base + step * Math.sqrt(i)), an = i * 2.399;
      return [Math.max(-85, Math.min(85, lat0 + rad * Math.sin(an))), lng0 + rad * Math.cos(an) / Math.max(0.3, Math.cos(lat0 * Math.PI / 180))];
    }
    coll.items.forEach(function (it) {
      var r = art[it.ak], p = null;
      it._coll = true; it.lat = null; it.where = '';
      if (r === undefined && !skipName(it.ak)) { it.where = 'pending'; return; }
      if (r && r.aid) {
        var o = (typeof artCache !== 'undefined' && artCache) ? artCache[r.aid] : null;
        if (o && o.ll && o.cc) { p = spiral('c|' + r.aid + '|' + o.city, o.ll[0], o.ll[1], 0.5, 0.05, 0.04); it.where = 'city'; it.city = o.city || ''; it.cc = o.cc; }
        else {
          var cc = (o && o.cc) || r.cc;
          if (cc && typeof CMall !== 'undefined' && CMall[cc]) { p = spiral('k|' + cc, CMall[cc][1], CMall[cc][2], 9, 0.4, 0.4); it.where = 'country'; it.cc = cc; }
        }
      }
      if (!p) { p = spiral('home', h.lat, h.lng, 0.6, 0.04, 0.04); it.where = 'home'; }
      it.lat = p[0]; it.lng = p[1];
    });
    placed = coll.items.filter(function (i) { return i.lat != null; });
  }
  function refresh() { try { if (typeof idle === 'function') idle(); } catch (e) {} }

  /* ---------- Künstler und Heimatorte ---------- */
  function isBusy(e) { try { return busyErr(e) || (e && e.stale); } catch (x) { return false; } }
  async function findArtist(name) {
    var cs = cands(name);
    for (var i = 0; i < cs.length; i++) {
      var d = await mb('artist?limit=5&query=' + enc(lesc(cs[i])), { prio: -1 }), as = (d && d.artists) || [], k = nz(cs[i]);
      for (var j = 0; j < as.length; j++) {
        if (nz(as[j].name) === k) return { aid: as[j].id, cc: as[j].country || '', n: as[j].name };
      }
    }
    return 0;
  }
  async function resolveArtists() {
    if (resBusy || !coll) return;
    resBusy = true;
    var todo = uniq(coll.items.map(function (i) { return i.ak; })).filter(function (k) { return art[k] === undefined; });
    var done = 0, failed = false, lastUi = 0;
    try {
      for (var n = 0; n < todo.length; n++) {
        var k = todo[n];
        if (skipName(k)) { art[k] = 0; continue; }
        try { art[k] = await findArtist(k); }
        catch (e) { if (isBusy(e)) { failed = true; break; } art[k] = 0; }
        done++;
        await new Promise(function (r) { setTimeout(r, 0); });
        if (done % 8 === 0) { jsave(K_ART, art); if (Date.now() - lastUi > 1200) { lastUi = Date.now(); say('Sammlung: Künstler suchen ' + (n + 1) + ' von ' + todo.length + ' …'); layout(); refresh(); } }
      }
      jsave(K_ART, art);
      if (!failed) await resolveCities();
    } catch (e) { failed = true; }
    resBusy = false;
    layout(); refresh();
    if (failed && retries < 5) { retries++; clearTimeout(retryT); retryT = setTimeout(resolveArtists, 60000); say('Sammlung: MusicBrainz ausgelastet, ich versuche es in einer Minute erneut.'); }
    else if (!failed) report();
  }
  async function resolveCities() {
    var ids = uniq(Object.keys(art).map(function (k) { return art[k] && art[k].aid; })).filter(function (id) { return !(id in artCache); });
    for (var s = 0; s < ids.length; s += 40) {
      var batch = ids.slice(s, s + 40);
      say('Sammlung: Heimatorte ermitteln ' + Math.min(s + 40, ids.length) + ' von ' + ids.length + ' …');
      var d = await mb('artist?limit=100&query=' + enc('arid:(' + batch.join(' OR ') + ')'), { prio: -1 });
      var got = {};
      (d.artists || []).forEach(function (a) {
        var ar = a.area, ba = a['begin-area'];
        got[a.id] = { cc: a.country || '', city: ba && !(ar && ba.id === ar.id) ? ba.name : '', ll: null, src: '' };
      });
      batch.forEach(function (id) { if (!got[id]) got[id] = { cc: '', city: '', ll: null, src: '' }; });
      var geoIds = batch.filter(function (id) { return got[id].cc && got[id].city; });
      var wdIds = batch.filter(function (id) { return got[id].cc && !got[id].city; });
      var bad = new Set();
      var wd = await Promise.all([wikidata(wdIds), pool(geoIds, 5, async function (id) {
        var o = got[id];
        try { o.ll = await geocode(o.city, o.cc); if (o.ll) o.src = 'mb'; } catch (e) { bad.add(id); }
      })]).then(function (x) { return x[0]; });
      wdIds.forEach(function (id) {
        if (wd === null) { bad.add(id); return; }
        var w = wd[id];
        if (w && okIn(w.ll, got[id].cc)) { got[id].ll = w.ll; got[id].city = w.city; got[id].src = 'wd'; }
      });
      batch.forEach(function (id) { if (!bad.has(id)) artCache[id] = got[id]; });
      saveArt();
      layout(); refresh();
      await new Promise(function (r) { setTimeout(r, 1500); });
    }
  }
  function report() {
    if (!coll) return;
    var n = coll.items.length, c = coll.items.filter(function (i) { return i.where === 'city' || i.where === 'country'; }).length;
    say('Sammlung: ' + c + ' von ' + n + ' Platten bei ihrem Heimatort, ' + (n - c) + ' an deinem Standort' + (homeFallback ? ' (Standort nicht freigegeben, Standardort Mitteleuropa)' : '') + '.');
  }

  /* ---------- Marker ---------- */
  function covUrl(id) { return cov[id] ? 'https://coverartarchive.org/release-group/' + cov[id] + '/front-250' : ''; }
  function bg(id) { var u = covUrl(id); return (u ? 'url(' + u + ') center/cover,' : '') + 'url(' + DISC + ') center/cover,#222'; }
  function collEl(d) {
    var e = document.createElement('div');
    e.className = 'mk';
    e.setAttribute('data-cid', d.id);
    e.style.cssText = 'width:34px;height:34px;border-radius:50%;border:2px solid #ff8a28;box-shadow:0 3px 10px #000a;cursor:pointer;pointer-events:auto;filter:opacity(.78);background:' + bg(d.id);
    e.title = d.ar + ' – ' + d.t + ' (Sammlung)';
    e.onclick = function () { showItem(d); };
    return e;
  }
  async function coverWorker() {
    if (covBusy || !on || !coll) return;
    covBusy = true;
    try {
      var list = (typeof pov !== 'undefined' && pov.altitude > 0.9) ? [] : lastVis.slice(0, 6);
      for (var i = 0; i < list.length; i++) {
        var it = list[i];
        if (!on) break;
        if (cov[it.id] !== undefined) continue;
        var q = 'releasegroup:' + lq(it.t) + ' AND artist:' + lq(cands(it.ak)[0]);
        var d = await mb('release-group?limit=3&query=' + enc(q), { prio: -1 }), rg = (d && d['release-groups']) || [], hit = null, b = nz(it.t);
        for (var j = 0; j < rg.length && !hit; j++) { var a = nz(rg[j].title); if (a && b && (a === b || a.indexOf(b) >= 0 || b.indexOf(a) >= 0)) hit = rg[j]; }
        cov[it.id] = hit ? hit.id : 0;
        await new Promise(function (r) { setTimeout(r, 100); });
        if (hit) { var els = document.querySelectorAll('[data-cid="' + it.id + '"]'); for (var k = 0; k < els.length; k++) els[k].style.background = bg(it.id); }
        if (i % 5 === 4) jsave(K_COV, cov);
      }
      jsave(K_COV, cov);
    } catch (e) {}
    covBusy = false;
  }

  /* ---------- Fenster ---------- */
  function openSheet(html) { var sc = $q('#sc'), sh = $q('#sheet'); if (!sc || !sh) return; sc.innerHTML = html; sh.classList.add('open'); sh.scrollTop = 0; }
  function whereText(it) {
    if (it.where === 'city') return 'Heimatort: ' + esc(it.city || it.cc);
    if (it.where === 'country') return 'Heimatland: ' + esc((CMall[it.cc] || [])[3] || it.cc);
    if (it.where === 'pending') return 'wird noch gesucht';
    return 'An deinem Standort' + (skipName(it.ak) ? ' (Sampler ohne festen Interpreten)' : ' (kein Heimatort gefunden)') + (homeFallback ? ', Standort nicht freigegeben' : '');
  }
  function kvRow(a, b) { return b ? '<span>' + a + '</span><span>' + esc(b) + '</span>' : ''; }
  function showItem(it) {
    var i = coll.items.indexOf(it);
    openSheet("<h3>" + esc(it.t) + "</h3><small>" + esc(it.ar) + (it.y ? ' · ' + esc(it.y) : '') + " · Meine Sammlung</small>" +
      "<div class='kv' style='margin-top:10px'>" + kvRow('Label', it.l) + kvRow('Format', it.f) + kvRow('Katalog', it.cat) + kvRow('Medium', it.mc) + kvRow('Hülle', it.sc) + kvRow('Hinzugefügt', it.added) + kvRow('Notiz', it.n) + "<span>Ort</span><span>" + whereText(it) + "</span></div>" +
      (it.sus ? "<p><small>⚠ Der Name ist bei Discogs mit einer Nummer versehen. Die Zuordnung zum Interpreten kann deshalb falsch sein.</small></p>" : '') +
      "<div class='row' style='margin-top:12px'>" + (it.lat != null ? "<button data-cact='fly' data-i='" + i + "'>Auf dem Globus zeigen</button>" : '') + (it.rid ? "<a href='https://www.discogs.com/release/" + esc(it.rid) + "' target='_blank' rel='noopener'><button>Discogs</button></a>" : '') + "<button data-cact='list'>Zur Liste</button></div>");
  }
  function sorted() {
    var l = coll.items.filter(function (it) {
      if (!listQ) return true;
      return (it.ar + ' ' + it.t + ' ' + it.l + ' ' + it.y).toLowerCase().indexOf(listQ.toLowerCase()) >= 0;
    });
    var cmp = { artist: function (a, b) { return nz(a.ak).localeCompare(nz(b.ak)) || a.t.localeCompare(b.t); },
      year: function (a, b) { return (a.y || '9999').localeCompare(b.y || '9999'); },
      added: function (a, b) { return (b.added || '').localeCompare(a.added || ''); } }[listSort];
    return l.sort(cmp);
  }
  function listBody() {
    var l = sorted();
    return "<small>" + l.length + " von " + coll.items.length + " Platten</small>" + l.map(function (it) {
      return "<div class='row2' data-cact='item' data-i='" + coll.items.indexOf(it) + "' style='cursor:pointer'><b>" + esc(it.ar) + "</b> – " + esc(it.t) + "<br><small>" + [it.y, it.f, it.l].filter(Boolean).map(esc).join(' · ') + (it.where === 'home' ? ' · 📍 am Standort' : '') + "</small></div>";
    }).join('');
  }
  function openList() {
    if (!coll) return;
    openSheet("<h3>Meine Sammlung (" + coll.items.length + ")</h3><small>Importiert am " + esc(String(coll.imported || '').slice(0, 10)) + " · " + placed.length + " auf dem Globus</small>" +
      "<div class='row' style='margin-top:8px'><input id='cq' placeholder='Suchen in der Sammlung…' value='" + esc(listQ) + "' style='height:34px;flex:1;min-width:50%'><select id='cs' style='height:34px;flex:none;min-width:0;width:auto'><option value='artist'>A–Z</option><option value='year'>Jahr</option><option value='added'>Neu zuerst</option></select></div>" +
      "<div class='row'><button data-cact='tog'>" + (on ? 'Ausblenden' : 'Einblenden') + "</button><button data-cact='imp'>Neu importieren</button><button data-cact='rm'>Entfernen</button></div><div id='clb'>" + listBody() + "</div>");
    var s = $q('#cs'); if (s) s.value = listSort;
  }
  function toggle(force) {
    if (!coll) return;
    on = typeof force === 'boolean' ? force : !on;
    localStorage.setItem(K_ON, on ? '1' : '0');
    var b = $q('#cbt'); if (b) { b.classList.toggle('on', on); b.style.opacity = on ? '1' : '.55'; }
    refresh();
    say(on ? 'Sammlung eingeblendet: ' + placed.length + ' Platten auf dem Globus.' : 'Sammlung ausgeblendet.');
  }
  function remove() {
    if (!confirm('Sammlung aus diesem Browser entfernen? Die Discogs-Daten bleiben unberührt.')) return;
    coll = null; art = {}; placed = []; lastVis = [];
    ['vvcoll', 'vvcollart', 'vvcollcov', 'vvcollon'].forEach(function (k) { localStorage.removeItem(k); });
    var a = $q('#cbt'); if (a) a.remove();
    var sh = $q('#sheet'); if (sh) sh.classList.remove('open');
    refresh(); say('Sammlung entfernt.');
  }

  /* ---------- Einbau in die Oberfläche ---------- */
  function openEntry() { if (coll) openList(); else openImport(); }
  function openImport() {
    openSheet("<h3>Meine Sammlung</h3><small>Deine Schallplatten auf dem Globus</small>" +
      "<p>Lade den Discogs-Export deiner Sammlung (CSV). Die Datei bleibt nur in diesem Browser.</p>" +
      "<div class='row'><button class='pri' data-cact='imp'>CSV-Datei wählen</button></div>" +
      "<h4>So bekommst du die Datei</h4><ol><li>Am Computer auf discogs.com einloggen.</li><li>In der Sammlung „Export“ wählen.</li><li>Export anfordern und die fertige CSV-Datei herunterladen.</li></ol>" +
      "<p><small>Danach erscheint rechts in der Leiste das Plattensymbol zum Ein- und Ausblenden.</small></p>");
  }
  function mountUI() {
    var ctl = $q('#ctl'), row = $q('#ui .row');
    if (ctl && coll && !$q('#cbt')) {
      var b = document.createElement('button');
      b.id = 'cbt'; b.type = 'button'; b.innerHTML = ICON; b.title = 'Meine Sammlung ein-/ausblenden';
      b.setAttribute('aria-label', 'Meine Sammlung ein- oder ausblenden');
      b.style.cssText = 'display:flex;align-items:center;justify-content:center;' + (on ? '' : 'opacity:.55;');
      if (on) b.classList.add('on');
      b.addEventListener('click', function () { toggle(); });
      ctl.insertBefore(b, $q('#pl') || ctl.firstChild);
    }
    if (row && !$q('#cls')) {
      var c = document.createElement('button');
      c.id = 'cls'; c.type = 'button'; c.textContent = 'Sammlung';
      c.setAttribute('aria-label', 'Meine Sammlung: importieren oder als Liste anzeigen');
      c.addEventListener('click', openEntry);
      row.appendChild(c);
    }
  }
  function mountBar() {
    var ctl = $q('#ctl');
    if (!ctl || $q('#ctg')) return;
    var b = document.createElement('button');
    b.id = 'ctg'; b.type = 'button';
    function set(h) {
      ctl.classList.toggle('hid', h);
      b.textContent = h ? '\u2039' : '\u203a';
      b.style.opacity = h ? '.6' : '1';
      b.title = h ? 'Leiste einblenden' : 'Leiste ausblenden';
      b.setAttribute('aria-label', b.title);
    }
    b.addEventListener('click', function () {
      var h = !ctl.classList.contains('hid');
      localStorage.setItem('vvctl', h ? '0' : '1');
      set(h);
    });
    ctl.appendChild(b);
    set(localStorage.getItem('vvctl') === '0');
  }
  function pickFile() {
    var f = $q('#cfile');
    if (!f) {
      f = document.createElement('input');
      f.type = 'file'; f.id = 'cfile'; f.accept = '.csv,text/csv'; f.hidden = true;
      f.addEventListener('change', function () { var x = f.files && f.files[0]; f.value = ''; if (x) importFile(x); });
      document.body.appendChild(f);
    }
    f.click();
  }
  async function importFile(file) {
    var text;
    try { text = await file.text(); } catch (e) { say('Datei konnte nicht gelesen werden.'); return; }
    var r = parseColl(text);
    if (!r.ok) { say(r.msg); return; }
    coll = { v: 1, imported: new Date().toISOString(), items: r.items };
    var sh0 = $q('#sheet'); if (sh0) sh0.classList.remove('open');
    persist(); retries = 0; on = true; localStorage.setItem(K_ON, '1');
    mountUI(); var b = $q('#cbt'); if (b) { b.classList.add('on'); b.style.opacity = '1'; }
    say('Sammlung importiert: ' + r.items.length + ' Platten. Standort für Platten ohne Heimatort …');
    await ensureHome();
    layout(); refresh();
    say('Sammlung importiert: ' + r.items.length + ' Platten. Künstler werden gesucht, das dauert einige Minuten …');
    resolveArtists();
  }
  function hookGlobe() {
    if (typeof G === 'undefined' || !G) return;
    var prevEl = null;
    try { prevEl = G.htmlElement(); } catch (e) {}
    if (typeof prevEl === 'function') G.htmlElement(function (d) { return d && d._coll ? collEl(d) : prevEl(d); });
    var vO = window.visible;
    if (typeof vO === 'function') window.visible = function () {
      var base = vO.apply(this, arguments);
      lastVis = [];
      if (!on || !coll || !placed.length) return base;
      var alt = pov.altitude, R = alt < 0.3 ? 14 : alt < 0.7 ? 30 : alt < ZNEAR ? 60 : 180;
      lastVis = placed.map(function (it) { return { it: it, d: dist(pov.lat, pov.lng, it.lat, it.lng) }; })
        .filter(function (x) { return x.d < R; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 60).map(function (x) { return x.it; });
      return base.concat(lastVis);
    };
    var iO = window.idle;
    if (typeof iO === 'function') window.idle = function () {
      var r = iO.apply(this, arguments);
      try { if (on && coll && !moving) { G.htmlElementsData(visible()); setTimeout(coverWorker, 1500); } } catch (e) {}
      return r;
    };
  }
  function clickSheet(e) {
    var t = e.target.closest ? e.target.closest('[data-cact]') : null;
    if (!t) return;
    var a = t.getAttribute('data-cact');
    if (a === 'imp') { pickFile(); return; }
    if (!coll) return;
    var it = coll.items[+t.getAttribute('data-i')];
    if (a === 'item' && it) showItem(it);
    else if (a === 'list') openList();
    else if (a === 'tog') { toggle(); openList(); }
    else if (a === 'imp') pickFile();
    else if (a === 'rm') remove();
    else if (a === 'fly' && it && it.lat != null && typeof G !== 'undefined' && G) {
      on = true; localStorage.setItem(K_ON, '1'); var b = $q('#cbt'); if (b) { b.classList.add('on'); b.style.opacity = '1'; }
      $q('#sheet').classList.remove('open'); G.controls().autoRotate = false;
      G.pointOfView({ lat: it.lat, lng: it.lng, altitude: 0.6 }, 1200); setTimeout(refresh, 1300);
    }
  }
  function inputSheet(e) {
    if (e.target.id === 'cq') { listQ = e.target.value; var b = $q('#clb'); if (b) b.innerHTML = listBody(); }
    if (e.target.id === 'cs') { listSort = e.target.value; var c = $q('#clb'); if (c) c.innerHTML = listBody(); }
  }
  function init() {
    if (window.__vvColl) return;
    window.__vvColl = true;
    var st = document.createElement('style');
    st.textContent = '#ctl button#cbt.on{box-shadow:0 0 0 2px #ff7a1a}#ctl.hid>*:not(#ctg){display:none!important}#ctl button#ctg{font-size:22px;line-height:1;padding:0}';
    document.head.appendChild(st);
    hookGlobe();
    var sh = $q('#sheet');
    if (sh) { sh.addEventListener('click', clickSheet); sh.addEventListener('input', inputSheet); sh.addEventListener('change', inputSheet); }
    mountBar(); mountUI();
    if (coll && coll.items) {
      layout(); refresh();
      var open = coll.items.some(function (i) { return art[i.ak] === undefined && !skipName(i.ak); });
      if (open) setTimeout(resolveArtists, 5000);
      else if (Object.keys(art).some(function (k) { return art[k] && art[k].aid && !(art[k].aid in artCache); })) setTimeout(resolveArtists, 5000);
    }
  }
  if (window.__VV_TEST) window.__vvCollT = { parseCSV: parseCSV, parseColl: parseColl, cands: cands, layout: layout, resolveArtists: resolveArtists, setColl: function (c, a) { coll = c; art = a; }, placed: function () { return placed; }, items: function () { return coll.items; }, art: function () { return art; } };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
