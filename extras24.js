(function () {
  'use strict';
  var ST_KEY = 'vvst';
  var bypass = false, obs = null, obsTimer = null, layer = null, studios = [], rafOn = false;
  var ICON = '<svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true">' +
    '<circle cx="16" cy="16" r="15" fill="#111" stroke="#e8c36a" stroke-width="1.4"/>' +
    '<circle cx="16" cy="16" r="11.5" fill="none" stroke="#555" stroke-width=".7"/>' +
    '<circle cx="16" cy="16" r="9" fill="none" stroke="#555" stroke-width=".7"/>' +
    '<circle cx="16" cy="16" r="5.5" fill="#e8c36a"/>' +
    '<circle cx="16" cy="16" r="1.3" fill="#111"/></svg>';

  function jload(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function jsave(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function say(t) { try { setStatus(t); } catch (e) {} }
  function items() { var c = jload('vvcoll'); return (c && c.items) || []; }
  function stOn() { try { return localStorage.getItem(ST_KEY) !== '0'; } catch (e) { return true; } }

  /* ---------- Platte aus der Sammlung: gleiche Ansicht wie bei der Albumsuche ---------- */
  function kv(a, b) { return b ? '<span>' + a + '</span><span>' + esc(b) + '</span>' : ''; }
  function block(it) {
    return '<div class="vvc24"><h4>Aus deiner Sammlung</h4><div class="kv">' + kv('Format', it.f) + kv('Label', it.l) + kv('Katalog', it.cat) +
      kv('Medium', it.mc) + kv('Hülle', it.sc) + kv('Hinzugefügt', it.added) + kv('Notiz', it.n) + '</div>' +
      (it.rid ? '<p><a href="https://www.discogs.com/release/' + esc(it.rid) + '" target="_blank" rel="noopener">Bei Discogs öffnen</a></p>' : '') + '</div>';
  }
  async function findRG(it) {
    var cov = jload('vvcollcov') || {};
    if (cov[it.id]) return cov[it.id];
    var d = await mb('release-group?limit=3&query=' + enc('releasegroup:' + lq(it.t) + ' AND artist:' + lq(it.ak)), { prio: 3 });
    var rg = (d && d['release-groups']) || [], b = nz(it.t), hit = null;
    for (var j = 0; j < rg.length && !hit; j++) {
      var a = nz(rg[j].title);
      if (a && b && (a === b || a.indexOf(b) >= 0 || b.indexOf(a) >= 0)) hit = rg[j];
    }
    if (hit) { cov[it.id] = hit.id; jsave('vvcollcov', cov); }
    return hit ? hit.id : '';
  }
  function watch(it) {
    var sc = document.querySelector('#sc');
    if (!sc) return;
    if (obs) obs.disconnect();
    clearTimeout(obsTimer);
    function ins() {
      if (sc.querySelector('.vvc24')) return;
      var hd = sc.querySelector('.hd');
      if (!hd) return;
      var k = hd.nextElementSibling;
      (k && k.classList.contains('kv') ? k : hd).insertAdjacentHTML('afterend', block(it));
    }
    if (window.MutationObserver) { obs = new MutationObserver(ins); obs.observe(sc, { childList: true, subtree: true }); }
    ins();
    obsTimer = setTimeout(function () { if (obs) obs.disconnect(); }, 20000);
  }
  async function openItem(it, t) {
    say('Sammlung: suche das Album …');
    var rg = '';
    try { rg = await findRG(it); } catch (e) { rg = ''; }
    if (!rg) {
      say('Sammlung: Album bei MusicBrainz nicht sicher gefunden, ich zeige deine Sammlungsdaten.');
      bypass = true;
      try { t.click(); } finally { bypass = false; }
      return;
    }
    try { openDetail(rg, true); } catch (e) { bypass = true; try { t.click(); } finally { bypass = false; } return; }
    watch(it);
  }
  function onClick(e) {
    if (bypass) return;
    var t = e.target.closest ? e.target.closest('[data-cid],[data-cact="item"]') : null;
    if (!t) return;
    var list = items(), it = null;
    if (t.hasAttribute('data-cid')) {
      var id = t.getAttribute('data-cid');
      for (var i = 0; i < list.length; i++) if (list[i].id === id) { it = list[i]; break; }
    } else it = list[+t.getAttribute('data-i')];
    if (!it) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    openItem(it, t);
  }

  /* ---------- Studios der Sammlung wie die berühmten Studios ---------- */
  function fly(ll) {
    try { G.controls().autoRotate = false; } catch (e) {}
    G.pointOfView({ lat: ll[0], lng: ll[1], altitude: 0.5 }, 900);
  }
  function showStudio(s) {
    var sc = document.querySelector('#sc'), sh = document.querySelector('#sheet');
    if (!sc || !sh) return;
    var rows = s.items.map(function (it) {
      return '<div class="row2">' + (it.rid ? '<a href="https://www.discogs.com/release/' + esc(it.rid) + '" target="_blank" rel="noopener" style="text-decoration:none">' : '') +
        '<b>' + esc(it.ar) + '</b> – ' + esc(it.t) + (it.y ? ' <small>(' + esc(it.y) + ')</small>' : '') + (it.rid ? '</a>' : '') + '</div>';
    }).join('');
    sc.innerHTML = '<h3>' + esc(s.name) + '</h3><small>Aufnahmeort aus deiner Sammlung · ' + s.items.length + ' Platten</small>' +
      '<h4>Platten</h4>' + rows +
      '<h4>Links</h4><p><a href="https://www.discogs.com/label/' + esc(s.id) + '" target="_blank" rel="noopener">Discogs</a></p>' +
      '<p class="dim">Quelle: Discogs-Angabe „Recorded At“. Die Lage auf dem Globus ist ungefähr (Ortssuche bei MusicBrainz). Angaben ohne Gewähr.</p>';
    sh.classList.add('open');
  }
  function buildStudios() {
    if (!layer) return;
    var st = jload('vvcollst') || {}, geo = jload('vvcollstgeo') || {}, by = {};
    items().forEach(function (it) {
      var l = st[it.rid];
      if (!l) return;
      l.forEach(function (s) {
        var g = geo[s[1]];
        if (!(g && g.length === 2)) return;
        var o = by[s[1]] || (by[s[1]] = { id: s[0], name: s[1], ll: g, items: [] });
        if (o.items.indexOf(it) < 0) o.items.push(it);
      });
    });
    var old = {};
    studios.forEach(function (s) { old[s.name] = s; });
    studios = Object.keys(by).map(function (k) {
      var n = by[k], o = old[k];
      if (o) { o.items = n.items; o.ll = n.ll; o.e.title = n.name + ' (' + n.items.length + ' Platten aus deiner Sammlung)'; delete old[k]; return o; }
      n.e = document.createElement('div');
      n.e.innerHTML = ICON;
      n.e.title = n.name + ' (' + n.items.length + ' Platten aus deiner Sammlung)';
      n.e.style.cssText = 'position:absolute;left:0;top:0;width:24px;height:24px;opacity:.55;cursor:pointer;pointer-events:auto;display:none;transition:opacity .2s';
      n.e.addEventListener('mouseenter', function () { n.e.style.opacity = '1'; });
      n.e.addEventListener('mouseleave', function () { n.e.style.opacity = '.55'; });
      n.e.addEventListener('click', function (ev) { ev.stopPropagation(); fly(n.ll); showStudio(n); });
      layer.appendChild(n.e);
      return n;
    });
    Object.keys(old).forEach(function (k) { if (old[k].e.parentNode) old[k].e.parentNode.removeChild(old[k].e); });
  }
  function update() {
    if (!layer) return;
    if (!stOn() || !studios.length) { layer.style.display = 'none'; return; }
    layer.style.display = 'block';
    var cam = G.camera().position, placed = [];
    for (var i = 0; i < studios.length; i++) {
      var s = studios[i], c = G.getCoords(s.ll[0], s.ll[1], 0.01);
      var front = (c.x * cam.x + c.y * cam.y + c.z * cam.z) > (c.x * c.x + c.y * c.y + c.z * c.z);
      if (!front) { s.e.style.display = 'none'; continue; }
      var p = G.getScreenCoords(s.ll[0], s.ll[1], 0.01), hit = false;
      for (var j = 0; j < placed.length; j++) {
        var dx = placed[j][0] - p.x, dy = placed[j][1] - p.y;
        if (dx * dx + dy * dy < 784) { hit = true; break; }
      }
      if (hit) { s.e.style.display = 'none'; continue; }
      placed.push([p.x, p.y]);
      s.e.style.display = 'block';
      s.e.style.transform = 'translate(' + (p.x - 12) + 'px,' + (p.y - 12) + 'px)';
    }
  }
  function loop() {
    try { update(); } catch (e) {}
    requestAnimationFrame(loop);
  }
  function init() {
    if (window.__vv24) return;
    window.__vv24 = true;
    document.addEventListener('click', onClick, true);
    if (typeof G === 'undefined' || !G) return;
    layer = document.createElement('div');
    layer.id = 'stl2';
    layer.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:3;pointer-events:none;overflow:hidden';
    document.body.appendChild(layer);
    buildStudios();
    setInterval(buildStudios, 4000);
    if (!rafOn) { rafOn = true; loop(); }
    var vO = window.visible;
    if (typeof vO === 'function') {
      window.visible = function () {
        var base = vO.apply(this, arguments);
        return Array.isArray(base) ? base.filter(function (x) { return !(x && x._cst); }) : base;
      };
    }
  }
  if (window.__VV_TEST) window.__vv24T = { init: init, buildStudios: buildStudios, update: update };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
