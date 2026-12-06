(function () {
  'use strict';
  var panel = null, btn = null, big = null, loading = false;

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }

  function loadBig() {
    if (big || loading) return Promise.resolve();
    loading = true;
    return fetch('extras.js').then(function (r) { return r.text(); }).then(function (t) {
      var a = t.indexOf('var STUDIOS = '), b = t.indexOf(';\n\n  var HOME_KEY');
      if (a < 0 || b < 0) throw new Error('nf');
      big = JSON.parse(t.slice(a + 14, b)).map(function (d) { return { n: d.n, c: d.c, s: d.s }; });
    }).catch(function () {
      big = [];
      document.querySelectorAll('#stl > div').forEach(function (e) {
        var m = /^(.*) \(([^()]*)\)$/.exec(e.title || '');
        if (m) big.push({ n: m[1], c: m[2], s: '' });
      });
    }).then(function () { loading = false; });
  }
  function bigEl(n) {
    var els = document.querySelectorAll('#stl > div');
    for (var i = 0; i < els.length; i++) if ((els[i].title || '').indexOf(n + ' (') === 0) return els[i];
    return null;
  }
  function split(c) {
    var i = c.lastIndexOf(', ');
    return i < 0 ? { country: c, city: '' } : { country: c.slice(i + 2), city: c.slice(0, i) };
  }
  function build() {
    var groups = {}, h = '';
    big.forEach(function (d) {
      var p = split(d.c), g = groups[p.country] || (groups[p.country] = {});
      (g[p.city] || (g[p.city] = [])).push(d);
    });
    var countries = Object.keys(groups).sort(function (a, b) { return a.localeCompare(b, 'de'); });
    var total = big.length;
    countries.forEach(function (c) {
      h += '<div class="vv27g">' + esc(c) + '</div>';
      Object.keys(groups[c]).sort(function (a, b) { return a.localeCompare(b, 'de'); }).forEach(function (city) {
        if (city) h += '<div class="vv27p">' + esc(city) + '</div>';
        groups[c][city].forEach(function (d) {
          h += '<button type="button" class="vv27s" data-b="' + esc(d.n) + '">' + esc(d.n) + (d.s ? '<small>' + esc(d.s) + '</small>' : '') + '</button>';
        });
      });
    });
    var col = [];
    document.querySelectorAll('#stl2 > div').forEach(function (e) {
      var m = /^(.*) \((\d+) Platten aus deiner Sammlung\)$/.exec(e.title || '');
      if (m) col.push({ n: m[1], k: m[2], e: e });
    });
    col.sort(function (a, b) { return a.n.localeCompare(b.n, 'de'); });
    if (col.length) {
      h += '<div class="vv27g">Aus deiner Sammlung</div>';
      col.forEach(function (d, i) {
        h += '<button type="button" class="vv27s" data-c="' + i + '">' + esc(d.n) + '<small>' + esc(d.k) + ' Platten</small></button>';
      });
    }
    panel._col = col;
    return '<div class="vv27h">Studios <small>' + (total + col.length) + ' Studios</small></div>' + h;
  }
  function close() { if (panel) panel.style.display = 'none'; }
  function open() {
    if (!panel) return;
    loadBig().then(function () {
      panel.innerHTML = build();
      var ctl = document.getElementById('ctl');
      var top = ctl ? ctl.getBoundingClientRect().top : innerHeight - 60;
      panel.style.bottom = Math.max(8, innerHeight - top + 8) + 'px';
      panel.style.maxHeight = Math.max(160, top - 80) + 'px';
      panel.style.display = 'block';
      panel.scrollTop = 0;
    });
  }
  function pick(t) {
    var el = null;
    if (t.hasAttribute('data-b')) el = bigEl(t.getAttribute('data-b'));
    else if (panel._col && panel._col[+t.getAttribute('data-c')]) el = panel._col[+t.getAttribute('data-c')].e;
    close();
    if (!el) return;
    try {
      if (localStorage.getItem('vvst') === '0') { var sb = document.getElementById('st'); if (sb) sb.click(); }
    } catch (e) {}
    el.click();
  }

  function patchHelp() {
    var h = document.querySelector('#sc .vvhelp');
    if (!h || h.getAttribute('data-p27')) return;
    h.setAttribute('data-p27', '1');
    var lis = h.querySelectorAll('li');
    for (var i = 0; i < lis.length; i++) {
      var t = lis[i].textContent;
      if (t.indexOf('Orte springt zu Kontinenten') === 0) {
        lis[i].innerHTML = 'Der Knopf <b>Studios</b> rechts unten klappt eine Liste aller Orte mit Aufnahmestudios auf, nach Land und Stadt sortiert. Ein Tipp auf ein Studio fliegt dorthin und zeigt seine Infos.';
      } else if (t.indexOf('Der Knopf mit dem Kreis-Symbol') === 0) {
        lis[i].innerHTML += ' Der Knopf <b>Studios</b> listet alle Studios, auch die aus deiner Sammlung, und springt zum gewählten.';
      }
    }
    var sm = h.querySelectorAll('summary small');
    for (var j = 0; j < sm.length; j++) if (sm[j].textContent.indexOf('Drehen, zoomen, Orte, ') === 0) sm[j].textContent = 'Drehen, zoomen, Leiste und Anzeigen';
  }

  function init() {
    if (window.__vv27) return;
    window.__vv27 = true;
    var st = document.createElement('style');
    st.textContent = '#pl{display:none!important}' +
      '#vv27{position:fixed;right:8px;z-index:8;display:none;width:min(88vw,340px);overflow-y:auto;background:rgba(18,18,18,.96);border:1px solid #3a3a3a;border-radius:16px;padding:6px 6px 8px;box-shadow:0 12px 30px #000;-webkit-overflow-scrolling:touch}' +
      '.vv27h{padding:8px 10px;font-weight:600;color:#fff}.vv27h small{color:#9a9a9a;font-weight:400;margin-left:6px}' +
      '.vv27g{padding:10px 10px 2px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#9a9a9a}' +
      '.vv27p{padding:4px 10px 0;color:#bdbdbd;font-size:13px}' +
      '.vv27s{display:block;width:100%;text-align:left;height:auto;min-height:40px;border-radius:12px;border:0;background:transparent;color:#f2f2f2;padding:6px 10px;font-size:14px}' +
      '.vv27s:active{background:#262626}.vv27s small{display:block;color:#9a9a9a;font-size:11.5px}';
    document.head.appendChild(st);
    panel = document.createElement('div');
    panel.id = 'vv27';
    document.body.appendChild(panel);
    panel.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('.vv27s') : null;
      if (t) pick(t);
    });
    var ctl = document.getElementById('ctl'), pl = document.getElementById('pl');
    if (ctl) {
      btn = document.createElement('button');
      btn.id = 'stb'; btn.type = 'button'; btn.className = 'pill'; btn.textContent = 'Studios';
      btn.setAttribute('aria-label', 'Orte mit Studios anzeigen');
      btn.addEventListener('click', function () { if (panel.style.display === 'block') close(); else open(); });
      ctl.insertBefore(btn, pl && pl.parentNode === ctl ? pl : ctl.firstChild);
    }
    document.addEventListener('click', function (e) {
      if (!panel || panel.style.display !== 'block') return;
      if (e.target.closest && (e.target.closest('#vv27') || e.target.closest('#stb'))) return;
      close();
    }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    var sc = document.getElementById('sc');
    if (sc && window.MutationObserver) new MutationObserver(patchHelp).observe(sc, { childList: true });
  }
  if (window.__VV_TEST) window.__vv27T = { init: init };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
