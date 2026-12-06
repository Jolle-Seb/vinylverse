(function () {
  'use strict';
  var ov = null, btn = null, all = null, loading = null, mode = 'az', query = '';
  var KEY = 'vvstmode';

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function grab(text, startMark, endMark) {
    var a = text.indexOf(startMark), b = text.indexOf(endMark, a);
    if (a < 0 || b < 0) throw new Error('nf');
    return JSON.parse(text.slice(a + startMark.length, b));
  }
  function fromDom(sel, kind) {
    var out = [];
    document.querySelectorAll(sel).forEach(function (e) {
      var m = /^(.*) \(([^()]*)\)$/.exec(e.title || '');
      if (m) out.push({ n: m[1], c: m[2], s: '', k: kind });
    });
    return out;
  }
  function load() {
    if (all) return Promise.resolve();
    if (loading) return loading;
    var big = fetch('extras.js').then(function (r) { return r.text(); }).then(function (t) {
      return grab(t, 'var STUDIOS = ', ';\n\n  var HOME_KEY').map(function (d) { return { n: d.n, c: d.c, s: d.s || '', k: 'big' }; });
    }).catch(function () { return fromDom('#stl > div', 'big'); });
    var more = fetch('extras29.js').then(function (r) { return r.text(); }).then(function (t) {
      return grab(t, 'var D = ', ';\n  var ICON').map(function (d) { return { n: d.n, c: d.c, s: d.s || '', k: 'more' }; });
    }).catch(function () { return fromDom('#stl3 > div', 'more'); });
    loading = Promise.all([big, more]).then(function (r) { all = r[0].concat(r[1]); });
    return loading;
  }
  function collection() {
    var out = [];
    document.querySelectorAll('#stl2 > div').forEach(function (e) {
      var m = /^(.*) \((\d+) Platten aus deiner Sammlung\)$/.exec(e.title || '');
      if (m) out.push({ n: m[1], c: 'Aus deiner Sammlung', s: m[2] + ' Platten', k: 'col', e: e });
    });
    return out;
  }
  function elFor(d) {
    if (d.e) return d.e;
    var sel = d.k === 'more' ? '#stl3 > div' : '#stl > div', els = document.querySelectorAll(sel);
    for (var i = 0; i < els.length; i++) if ((els[i].title || '').indexOf(d.n + ' (') === 0) return els[i];
    return null;
  }
  function country(c) { var i = c.lastIndexOf(', '); return i < 0 ? c : c.slice(i + 2); }
  function cmp(a, b) { return a.localeCompare(b, 'de'); }

  function row(d, i) {
    var tag = d.k === 'col' ? '<span class="vv30t">Sammlung</span>' : '';
    return '<button type="button" class="vv30r" data-i="' + i + '"><b>' + esc(d.n) + '</b>' + tag +
      '<small>' + esc(d.c) + (d.s ? ' · ' + esc(d.s) : '') + '</small></button>';
  }
  function render() {
    var list = all.concat(collection()), q = norm(query), shown = [];
    list.forEach(function (d) {
      if (!q || norm(d.n + ' ' + d.c + ' ' + d.s).indexOf(q) >= 0) shown.push(d);
    });
    ov._list = shown;
    var h = '', i;
    var idx = function (d) { return shown.indexOf(d); };
    if (mode === 'az') {
      shown.slice().sort(function (a, b) { return cmp(a.n.replace(/^the /i, ''), b.n.replace(/^the /i, '')); });
      var s = shown.slice().sort(function (a, b) { return cmp(a.n.replace(/^the /i, ''), b.n.replace(/^the /i, '')); }), last = '';
      s.forEach(function (d) {
        var L = norm(d.n.replace(/^the /i, '')).charAt(0).toUpperCase();
        if (!/[A-Z]/.test(L)) L = '#';
        if (L !== last) { h += '<div class="vv30g">' + L + '</div>'; last = L; }
        h += row(d, idx(d));
      });
    } else {
      var groups = {};
      shown.forEach(function (d) { var c = d.k === 'col' ? 'Aus deiner Sammlung' : country(d.c); (groups[c] || (groups[c] = [])).push(d); });
      Object.keys(groups).sort(function (a, b) {
        if (a === 'Aus deiner Sammlung') return 1;
        if (b === 'Aus deiner Sammlung') return -1;
        return cmp(a, b);
      }).forEach(function (c) {
        h += '<div class="vv30g">' + esc(c) + '</div>';
        groups[c].sort(function (a, b) { return cmp(a.c + a.n, b.c + b.n); }).forEach(function (d) { h += row(d, idx(d)); });
      });
    }
    if (!shown.length) h = '<div class="vv30e">Kein Studio gefunden.</div>';
    ov.querySelector('.vv30b').innerHTML = h;
    ov.querySelector('.vv30n').textContent = shown.length + (shown.length === list.length ? ' Studios' : ' von ' + list.length);
    ov.querySelectorAll('.vv30m button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-m') === mode); });
  }
  function open() {
    load().then(function () {
      ov.style.display = 'flex';
      render();
      ov.querySelector('.vv30b').scrollTop = 0;
    });
  }
  function close() { if (ov) ov.style.display = 'none'; }
  function pick(d) {
    var el = elFor(d);
    close();
    if (!el) return;
    try {
      if (localStorage.getItem('vvst') === '0') { var sb = document.getElementById('st'); if (sb) sb.click(); }
    } catch (e) {}
    el.click();
  }
  function init() {
    if (window.__vv30) return;
    window.__vv30 = true;
    try { mode = localStorage.getItem(KEY) === 'land' ? 'land' : 'az'; } catch (e) {}
    var st = document.createElement('style');
    st.textContent = '#stb,#vv27{display:none!important}' +
      '#stb2{width:42px;height:42px;border-radius:50%;padding:0;background:var(--p);border:1px solid var(--b);color:var(--t);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center}' +
      '#vv30{position:fixed;z-index:11;left:8px;right:8px;top:calc(env(safe-area-inset-top) + 8px);bottom:calc(env(safe-area-inset-bottom) + 8px);max-width:640px;margin:0 auto;display:none;flex-direction:column;background:rgba(14,14,14,.98);border:1px solid #3a3a3a;border-radius:18px;box-shadow:0 14px 40px #000}' +
      '.vv30h{display:flex;align-items:center;gap:10px;padding:12px 12px 6px 16px}.vv30h b{font-size:18px;color:#fff}.vv30n{color:#9a9a9a;font-size:13px;flex:1}' +
      '#vv30x{width:38px;height:38px;border-radius:50%;padding:0;font-size:18px}' +
      '.vv30c{padding:4px 12px 8px;display:flex;flex-direction:column;gap:8px}' +
      '.vv30c input{height:40px;border-radius:20px;font-size:16px;padding:0 16px}' +
      '.vv30m{display:flex;gap:6px}.vv30m button{flex:1;height:34px;border-radius:17px;font-size:14px}.vv30m button.on{background:#fff;color:#000;border-color:#fff;font-weight:600}' +
      '.vv30b{flex:1;overflow-y:auto;padding:0 8px 12px;-webkit-overflow-scrolling:touch}' +
      '.vv30g{position:sticky;top:0;background:rgba(14,14,14,.98);padding:10px 10px 4px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#9a9a9a}' +
      '.vv30r{display:block;width:100%;text-align:left;height:auto;min-height:52px;border-radius:12px;border:0;border-bottom:1px solid #1f1f1f;background:transparent;color:#f2f2f2;padding:8px 10px;font-size:16px}' +
      '.vv30r:active{background:#262626}.vv30r b{font-weight:500}.vv30r small{display:block;color:#9a9a9a;font-size:13px;margin-top:2px}' +
      '.vv30t{margin-left:8px;padding:1px 8px;border-radius:10px;background:#2a2a2a;color:#e8c36a;font-size:11px}' +
      '.vv30e{padding:30px 16px;text-align:center;color:#9a9a9a}';
    document.head.appendChild(st);
    ov = document.createElement('div');
    ov.id = 'vv30';
    ov.innerHTML = '<div class="vv30h"><b>Studios</b><span class="vv30n"></span><button type="button" id="vv30x" aria-label="Liste schließen">✕</button></div>' +
      '<div class="vv30c"><input type="search" id="vv30q" placeholder="Studio, Stadt oder Land suchen…" aria-label="Studios durchsuchen" autocomplete="off" autocapitalize="off">' +
      '<div class="vv30m"><button type="button" data-m="az">Liste A–Z</button><button type="button" data-m="land">Nach Land</button></div></div>' +
      '<div class="vv30b"></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) {
      var r = e.target.closest ? e.target.closest('.vv30r') : null;
      if (r) { var d = ov._list[+r.getAttribute('data-i')]; if (d) pick(d); return; }
      var m = e.target.closest ? e.target.closest('.vv30m button') : null;
      if (m) { mode = m.getAttribute('data-m'); try { localStorage.setItem(KEY, mode); } catch (x) {} render(); ov.querySelector('.vv30b').scrollTop = 0; return; }
      if (e.target.closest && e.target.closest('#vv30x')) close();
    });
    ov.querySelector('#vv30q').addEventListener('input', function (e) { query = e.target.value; render(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    var ctl = document.getElementById('ctl');
    if (ctl) {
      btn = document.createElement('button');
      btn.id = 'stb2'; btn.type = 'button';
      btn.setAttribute('aria-label', 'Liste aller Studios öffnen');
      btn.title = 'Studios';
      btn.innerHTML = '<svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="16" r="8" fill="none" stroke="currentColor" stroke-width="1" opacity=".6"/><circle cx="16" cy="16" r="4" fill="#e8c36a"/></svg>';
      btn.addEventListener('click', function () { if (ov.style.display === 'flex') close(); else open(); });
      ctl.insertBefore(btn, ctl.firstChild);
    }
  }
  if (window.__VV_TEST) window.__vv30T = { init: init };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
