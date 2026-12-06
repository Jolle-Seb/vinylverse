(function () {
  'use strict';
  var K_ST = 'vvcollst', K_GEO = 'vvcollstgeo';
  var MATCH = [
    [/abbey road/i, 'Abbey Road'], [/sun (recording )?studio|memphis recording service/i, 'Sun Studio'],
    [/hitsville/i, 'Hitsville'], [/electric lady/i, 'Electric Lady'], [/shangri[- ]?la/i, 'Shangri-La'],
    [/sunset sound/i, 'Sunset Sound'], [/sound city/i, 'Sound City'], [/studio 606|606 studio/i, 'Studio 606'],
    [/capitol (recording )?studios?/i, 'Capitol Studios'], [/muscle shoals sound/i, 'Muscle Shoals Sound'],
    [/\bfame (recording )?studios?\b/i, 'FAME Studios'], [/chess (recording )?studios?/i, 'Chess Records'],
    [/stax (recording )?studio|stax records/i, 'Stax Records'], [/rca (victor )?studio b/i, 'RCA Studio B'],
    [/power station|avatar studios/i, 'Power Station'], [/criteria (recording )?studios?/i, 'Criteria'],
    [/compass point/i, 'Compass Point'], [/\bstudio one\b/i, 'Studio One'], [/columbia.*30th|30th street/i, 'Columbia 30th'],
    [/record plant.*sausalito|2200 studios/i, 'Record Plant Sausalito'], [/gold star/i, 'Gold Star'],
    [/the mansion|houdini/i, 'The Mansion'], [/cello studios/i, 'Cello Studios'], [/pachyderm/i, 'Pachyderm'],
    [/headley grange/i, 'Headley Grange'], [/air studios.*montserrat|air montserrat/i, 'AIR Studios Montserrat'],
    [/olympic (sound )?studios?/i, 'Olympic Studios'], [/trident studios?/i, 'Trident Studios'], [/rockfield/i, 'Rockfield'],
    [/real world studios?/i, 'Real World'], [/hansa/i, 'Hansa'], [/musicland/i, 'Musicland']
  ];
  var ICON = "<svg viewBox='0 0 32 32' width='18' height='18' aria-hidden='true'><circle cx='16' cy='16' r='13' fill='none' stroke='#ff8a28' stroke-width='2.4'/><circle cx='16' cy='16' r='5' fill='#ff8a28'/></svg>";

  function jload(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function jsave(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function say(t) { try { setStatus(t); } catch (e) {} }
  function $q(s) { return document.querySelector(s); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function collOn() { return localStorage.getItem('vvcollon') !== '0' && !!localStorage.getItem('vvcoll'); }
  function items() { var c = jload('vvcoll'); return (c && c.items) || []; }
  function refresh() { try { if (typeof idle === 'function') idle(); } catch (e) {} }

  var st = jload(K_ST) || {}, geo = jload(K_GEO) || {}, studios = [], pins = [], busy = false;

  function matchName(n) {
    for (var i = 0; i < MATCH.length; i++) if (MATCH[i][0].test(n)) return MATCH[i][1];
    return '';
  }
  function rebuild() {
    var by = {};
    items().forEach(function (it) {
      var l = st[it.rid];
      if (!l) return;
      l.forEach(function (s) {
        var o = by[s[0]] || (by[s[0]] = { id: s[0], name: s[1], items: [] });
        o.items.push(it);
      });
    });
    studios = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.items.length - a.items.length; });
    studios.forEach(function (s) {
      s.match = matchName(s.name);
      var g = geo[s.name];
      s.ll = !s.match && g && g.length ? g : null;
    });
    pins = studios.filter(function (s) { return s.ll; }).map(function (s) { return { _cst: true, id: 's' + s.id, s: s, lat: s.ll[0], lng: s.ll[1] }; });
    applyRings();
  }
  function elsOf() { return document.querySelectorAll('#stl > div'); }
  function itemsFor(prefix) {
    var seen = {}, out = [];
    studios.forEach(function (s) {
      if (s.match && prefix.indexOf(s.match) === 0) s.items.forEach(function (it) { if (!seen[it.id]) { seen[it.id] = 1; out.push(it); } });
    });
    return out;
  }
  function applyRings() {
    var els = elsOf(), on = collOn();
    for (var i = 0; i < els.length; i++) {
      var e = els[i];
      if (!e.__vv9) {
        e.__vv9 = 1; e.dataset.t0 = e.title;
        e.addEventListener('click', (function (el) { return function () { setTimeout(function () { studioBlock(el); }, 0); }; })(e));
      }
      var n = on ? itemsFor(e.dataset.t0 || e.title).length : 0;
      e.style.filter = n ? 'drop-shadow(0 0 4px #ff8a28)' : '';
      e.title = n ? e.dataset.t0 + ' · ' + n + ' Platten aus deiner Sammlung' : (e.dataset.t0 || e.title);
    }
  }
  function rowsHtml(l) {
    return l.map(function (it) {
      return "<div class='row2'>" + (it.rid ? "<a href='https://www.discogs.com/release/" + esc(it.rid) + "' target='_blank' rel='noopener' style='text-decoration:none'>" : '') +
        '<b>' + esc(it.ar) + '</b> – ' + esc(it.t) + (it.y ? ' <small>(' + esc(it.y) + ')</small>' : '') + (it.rid ? '</a>' : '') + '</div>';
    }).join('');
  }
  function studioBlock(el) {
    if (!collOn()) return;
    var l = itemsFor(el.dataset.t0 || el.title), sc = $q('#sc');
    if (!l.length || !sc) return;
    sc.insertAdjacentHTML('beforeend', '<h4>Aus deiner Sammlung (' + l.length + ')</h4>' + rowsHtml(l));
  }
  function stEl(d) {
    var e = document.createElement('div');
    e.className = 'mk';
    e.title = d.s.name + ' (' + d.s.items.length + ' Platten aus deiner Sammlung)';
    e.style.cssText = 'width:30px;height:30px;border-radius:50%;background:#111;display:flex;align-items:center;justify-content:center;border:2px solid #ff8a28;box-shadow:0 3px 10px #000a;cursor:pointer;pointer-events:auto;filter:opacity(.85)';
    e.innerHTML = ICON;
    e.onclick = function () { showStudio(d.s); };
    return e;
  }
  function openSheet(html) { var sc = $q('#sc'), sh = $q('#sheet'); if (!sc || !sh) return; sc.innerHTML = html; sh.classList.add('open'); sh.scrollTop = 0; }
  function showStudio(s) {
    var i = studios.indexOf(s);
    openSheet('<h3>' + esc(s.name) + '</h3><small>Aufnahmeort aus deiner Sammlung · ' + s.items.length + ' Platten</small>' +
      "<div class='row' style='margin-top:10px'>" + (s.ll ? "<button data-sact='sfly' data-i='" + i + "'>Auf dem Globus zeigen</button>" : '') +
      "<a href='https://www.discogs.com/label/" + esc(s.id) + "' target='_blank' rel='noopener'><button>Discogs</button></a><button data-sact='view'>Alle Studios</button></div>" +
      '<h4>Platten</h4>' + rowsHtml(s.items) +
      (s.ll ? '' : "<p><small>Für dieses Studio habe ich keine Koordinaten gefunden. Es steht nur in der Liste.</small></p>"));
  }
  function statusOf(s) { return s.match ? 'vorhandenes Studio' : s.ll ? 'neuer Pin' : 'ohne Ort'; }
  function openStudioList() {
    openSheet('<h3>Studios deiner Sammlung (' + studios.length + ')</h3><small>Laut Discogs-Angabe „Recorded At“</small>' +
      studios.map(function (s, i) {
        return "<div class='row2' data-sact='sitem' data-i='" + i + "' style='cursor:pointer'><b>" + esc(s.name) + '</b><br><small>' + s.items.length + ' Platten · ' + statusOf(s) + '</small></div>';
      }).join('') || '<p>Noch keine Studios ermittelt.</p>');
  }
  function clickSheet(e) {
    var t = e.target.closest ? e.target.closest('[data-sact]') : null;
    if (!t) return;
    var a = t.getAttribute('data-sact'), s = studios[+t.getAttribute('data-i')];
    if (a === 'run') runStudios();
    else if (a === 'view') openStudioList();
    else if (a === 'sitem' && s) {
      var els = elsOf(), hit = null;
      if (s.match) for (var i = 0; i < els.length; i++) if ((els[i].dataset.t0 || els[i].title).indexOf(s.match) === 0) hit = els[i];
      if (hit) hit.click(); else showStudio(s);
    } else if (a === 'sfly' && s && s.ll && typeof G !== 'undefined' && G) {
      $q('#sheet').classList.remove('open'); G.controls().autoRotate = false;
      G.pointOfView({ lat: s.ll[0], lng: s.ll[1], altitude: 0.5 }, 1200); setTimeout(refresh, 1300);
    }
  }
  function injectBar() {
    var clb = $q('#clb');
    if (!clb || $q('#cstbar')) return;
    var rids = {}, n = 0, have = 0;
    items().forEach(function (it) { if (it.rid && !rids[it.rid]) { rids[it.rid] = 1; n++; if (st[it.rid]) have++; } });
    var bar = document.createElement('div');
    bar.id = 'cstbar'; bar.className = 'row';
    bar.innerHTML = (have < n ? "<button data-sact='run'>" + (have ? 'Studios weiter ermitteln (' + have + '/' + n + ')' : 'Aufnahme-Studios ermitteln') + '</button>' : '') +
      (studios.length ? "<button data-sact='view'>Studios ansehen (" + studios.length + ')</button>' : '');
    clb.parentNode.insertBefore(bar, clb);
  }

  async function geocodeStudios() {
    var names = [];
    studios.forEach(function (s) { if (!s.match && geo[s.name] === undefined && names.indexOf(s.name) < 0) names.push(s.name); });
    for (var i = 0; i < names.length && i < 60; i++) {
      var n = names[i], k = nz(n), hit = null;
      try {
        var d = await mb('place?limit=5&query=' + enc('place:' + lq(n)), { prio: -1 }), ps = (d && d.places) || [];
        for (var j = 0; j < ps.length && !hit; j++) {
          var p = ps[j], pk = nz(p.name), c = p.coordinates;
          if (c && c.latitude && c.longitude && pk && (pk === k || pk.indexOf(k) >= 0 || k.indexOf(pk) >= 0)) hit = [parseFloat(c.latitude), parseFloat(c.longitude)];
        }
        geo[n] = hit || 0;
      } catch (e) { break; }
      if (i % 5 === 4) { jsave(K_GEO, geo); rebuild(); refresh(); }
    }
    jsave(K_GEO, geo);
  }
  async function runStudios() {
    if (busy) return;
    var tk = ''; try { tk = tok(); } catch (e) {}
    if (!tk) { say('Für die Studio-Abfrage brauche ich deinen Discogs-Token: Verlauf-Menü → Discogs-Token.'); return; }
    var seen = {}, todo = items().filter(function (it) { if (!it.rid || st[it.rid] || seen[it.rid]) return false; seen[it.rid] = 1; return true; });
    if (!todo.length) { rebuild(); say('Studios: alle Platten sind schon abgefragt.'); return; }
    busy = true;
    var fails = 0, i = 0, done = 0;
    while (i < todo.length) {
      var rid = todo[i].rid;
      try {
        var r = await dc('releases/' + rid), cs = (r && r.companies) || [];
        st[rid] = cs.filter(function (c) { return c && c.entity_type_name === 'Recorded At' && c.name; }).map(function (c) { return [c.id, c.name]; });
        fails = 0; i++; done++;
      } catch (e) {
        var m = String((e && e.message) || e);
        if (/404/.test(m)) { st[rid] = []; i++; done++; }
        else if (/429/.test(m)) { say('Discogs bremst, ich warte eine Minute …'); await wait(65000); if (++fails > 4) break; continue; }
        else if (++fails >= 3) { say('Studios: Abbruch (' + m + ')'); break; }
      }
      if (done % 10 === 0 || i >= todo.length) { jsave(K_ST, st); rebuild(); say('Studios: ' + done + ' von ' + todo.length + ' Platten abgefragt …'); }
      await wait(1150);
    }
    jsave(K_ST, st); rebuild();
    say('Studios: Orte werden gesucht …');
    await geocodeStudios();
    rebuild(); refresh();
    var withS = items().filter(function (it) { return st[it.rid] && st[it.rid].length; }).length;
    say('Studios: ' + withS + ' Platten mit Studio-Angabe, ' + studios.length + ' Studios (' + studios.filter(function (s) { return s.match; }).length + ' vorhandene, ' + pins.length + ' neue Pins).');
    busy = false;
  }

  function hook() {
    if (typeof G === 'undefined' || !G) return;
    var prev = null;
    try { prev = G.htmlElement(); } catch (e) {}
    if (typeof prev === 'function') G.htmlElement(function (d) { return d && d._cst ? stEl(d) : prev(d); });
    var vO = window.visible;
    if (typeof vO === 'function') window.visible = function () {
      var base = vO.apply(this, arguments);
      if (!pins.length || !collOn()) return base;
      var alt = pov.altitude, R = alt < 0.3 ? 14 : alt < 0.7 ? 30 : alt < ZNEAR ? 60 : 180;
      return base.concat(pins.map(function (p) { return { p: p, d: dist(pov.lat, pov.lng, p.lat, p.lng) }; })
        .filter(function (x) { return x.d < R; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 40).map(function (x) { return x.p; }));
    };
    var iO = window.idle;
    if (typeof iO === 'function') window.idle = function () {
      var r = iO.apply(this, arguments);
      try { applyRings(); } catch (e) {}
      return r;
    };
  }
  function init() {
    if (window.__vvSt) return;
    window.__vvSt = true;
    hook();
    var sh = $q('#sheet'), sc = $q('#sc');
    if (sh) sh.addEventListener('click', clickSheet);
    if (sc && window.MutationObserver) new MutationObserver(injectBar).observe(sc, { childList: true });
    rebuild();
    if (pins.length) refresh();
  }
  if (window.__VV_TEST) window.__vvStT = { matchName: matchName, rebuild: rebuild, runStudios: runStudios, studios: function () { return studios; }, pins: function () { return pins; }, st: function () { return st; }, geo: function () { return geo; } };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
