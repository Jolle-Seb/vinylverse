(function () {
  'use strict';
  var BASE = location.origin + location.pathname;
  var last = null;

  function status(t) { try { setStatus(t); } catch (e) {} }

  function wrap() {
    if (typeof window.openDetail === 'function' && !window.openDetail.__vv) {
      var o = window.openDetail;
      var w = function (id, rg) { last = { id: id, rg: !!rg }; return o.apply(this, arguments); };
      w.__vv = 1;
      window.openDetail = w;
    }
  }

  function studios() { return document.querySelectorAll('#stl > div'); }

  function openedStudio() {
    var h = document.querySelector('#sc h3');
    var t = h ? h.textContent : '';
    if (!t) return null;
    var k = studios();
    for (var i = 0; i < k.length; i++) {
      if (k[i].title.indexOf(t + ' (') === 0) return t;
    }
    return null;
  }

  function share() {
    var s = openedStudio(), url, title;
    if (s) {
      url = BASE + '?s=' + encodeURIComponent(s);
      title = s + ' – Grooveshelf';
    } else if (last) {
      var h = document.querySelector('#sc h3');
      url = BASE + '?a=' + encodeURIComponent(last.id) + '&r=' + (last.rg ? 1 : 0);
      title = (h ? h.textContent : 'Album') + ' – Grooveshelf';
    } else {
      status('Zum Teilen erst ein Studio oder Album öffnen.');
      return;
    }
    if (navigator.share) {
      navigator.share({ title: title, url: url }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(function () { status('Link kopiert.'); }, function () { status(url); });
    } else {
      status(url);
    }
  }

  function randomStudio() {
    var k = studios();
    if (!k.length) return false;
    k[Math.floor(Math.random() * k.length)].click();
    return true;
  }

  function randomAlbum() {
    if (typeof albums === 'undefined' || !albums || !albums.length || typeof openDetail !== 'function') return false;
    var pool = albums.filter(function (a) { return a && a.id && a.title; });
    if (!pool.length) return false;
    var a = pool[Math.floor(Math.random() * pool.length)];
    try {
      if (typeof G !== 'undefined' && G && typeof a.lat === 'number' && typeof a.lng === 'number') {
        G.controls().autoRotate = false;
        G.pointOfView({ lat: a.lat, lng: a.lng, altitude: 1.3 }, 900);
      }
      var r = openDetail(a.id, a.rgItem);
      if (r && r.catch) r.catch(function () {});
    } catch (e) { return false; }
    status('Überraschung: ' + a.title + (a.artist ? ' – ' + a.artist : ''));
    return true;
  }

  function surprise() {
    var ok = Math.random() < 0.5 ? (randomAlbum() || randomStudio()) : (randomStudio() || randomAlbum());
    if (!ok) status('Noch nichts zum Überraschen. Starte eine Suche.');
  }

  function fromLink() {
    var p = new URLSearchParams(location.search), s = p.get('s'), a = p.get('a'), n = 0;
    if (s) {
      (function t() {
        var k = studios(), hit = null;
        for (var i = 0; i < k.length; i++) if (k[i].title.indexOf(s + ' (') === 0) hit = k[i];
        if (hit) hit.click();
        else if (n++ < 20) setTimeout(t, 500);
      })();
    } else if (a) {
      var rg = p.get('r') === '1';
      (function t() {
        if (typeof openDetail === 'function') {
          try { var r = openDetail(a, rg); if (r && r.catch) r.catch(function () {}); } catch (e) {}
        } else if (n++ < 20) setTimeout(t, 500);
      })();
    }
  }

  function init() {
    wrap();
    var ctl = document.querySelector('#ctl');
    if (ctl) {
      var b = document.createElement('button');
      b.id = 'sur';
      b.setAttribute('aria-label', 'Überraschung: zufälliges Studio oder Album');
      b.title = 'Überrasch mich';
      b.textContent = '🎲';
      b.addEventListener('click', surprise);
      ctl.insertBefore(b, ctl.firstChild);
    }
    var sh = document.querySelector('#sheet');
    if (sh) {
      var s = document.createElement('button');
      s.id = 'shr';
      s.textContent = 'Teilen';
      s.setAttribute('aria-label', 'Link zum geöffneten Eintrag teilen');
      s.style.cssText = 'position:absolute;right:54px;top:10px;z-index:2;height:36px';
      s.addEventListener('click', share);
      sh.appendChild(s);
    }
    setTimeout(fromLink, 3500);
  }

  if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
