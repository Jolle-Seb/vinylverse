(function () {
  'use strict';
  var STUDIOS = [
    ['Abbey Road Studios', 'London, Großbritannien', 51.532, -0.178, 'Hier nahmen The Beatles den Großteil ihrer Alben auf. Auch Pink Floyds „The Dark Side of the Moon“ entstand hier.'],
    ['Olympic Studios', 'London (Barnes), Großbritannien', 51.480, -0.244, 'Aufnahmeort für The Rolling Stones, Led Zeppelin und Jimi Hendrix.'],
    ['Trident Studios', 'London (Soho), Großbritannien', 51.513, -0.134, 'Historisches Studio: David Bowies „The Rise and Fall of Ziggy Stardust“ und das erste Queen-Album entstanden hier.'],
    ['Rockfield Studios', 'Monmouth, Wales', 51.830, -2.750, 'Queen nahmen hier Teile von „Bohemian Rhapsody“ auf, Oasis „(What’s the Story) Morning Glory?“.'],
    ['Real World Studios', 'Box, England', 51.418, -2.250, 'Das Studio von Peter Gabriel.'],
    ['Hansa Studios', 'Berlin, Deutschland', 52.507, 13.379, 'David Bowies „Heroes“ (1977) und U2s „Achtung Baby“ wurden hier aufgenommen.'],
    ['Musicland Studios', 'München, Deutschland', 48.145, 11.618, 'Led Zeppelin („Presence“), Queen und Electric Light Orchestra nahmen hier auf.'],
    ['Sun Studio', 'Memphis, USA', 35.139, -90.037, 'Elvis Presley nahm hier 1954 seine ersten Singles auf. Auch Johnny Cash und Jerry Lee Lewis starteten hier.'],
    ['Stax Records', 'Memphis, USA', 35.115, -90.020, 'Das Soul-Label von Otis Redding und Booker T. & the M.G.’s.'],
    ['Hitsville U.S.A. (Motown)', 'Detroit, USA', 42.364, -83.088, 'Das Motown-Studio: Marvin Gaye, Stevie Wonder und The Supremes nahmen hier auf.'],
    ['RCA Studio B', 'Nashville, USA', 36.152, -86.792, 'Elvis Presley, Dolly Parton und Roy Orbison nahmen hier auf.'],
    ['FAME Studios', 'Muscle Shoals, USA', 34.746, -87.661, 'Aretha Franklin und Wilson Pickett nahmen hier auf.'],
    ['Muscle Shoals Sound Studio', 'Sheffield, USA', 34.758, -87.682, 'The Rolling Stones nahmen hier 1969 unter anderem „Brown Sugar“ und „Wild Horses“ auf.'],
    ['Chess Records', 'Chicago, USA', 41.855, -87.624, 'Das Blues-Label von Muddy Waters, Chuck Berry und Howlin’ Wolf.'],
    ['Electric Lady Studios', 'New York, USA', 40.734, -74.001, 'Von Jimi Hendrix mitgegründet und 1970 eröffnet.'],
    ['Power Station (Avatar Studios)', 'New York, USA', 40.768, -73.990, 'Unter anderem Bruce Springsteen und David Bowie nahmen hier auf.'],
    ['Capitol Studios', 'Hollywood, USA', 34.103, -118.326, 'Frank Sinatra, Nat King Cole und The Beach Boys nahmen hier auf.'],
    ['Sunset Sound', 'Hollywood, USA', 34.098, -118.335, 'Van Halen, Led Zeppelin und The Doors nahmen hier auf.'],
    ['Sound City', 'Van Nuys, USA', 34.204, -118.463, 'Nirvanas „Nevermind“ (1991) wurde hier aufgenommen, ebenso Fleetwood Mac.'],
    ['Criteria Studios', 'Miami, USA', 25.912, -80.162, 'Eric Clapton und Derek and the Dominos nahmen hier „Layla“ (1970) auf.'],
    ['Compass Point Studios', 'Nassau, Bahamas', 25.060, -77.460, 'AC/DC nahmen hier „Back in Black“ (1980) auf, auch Grace Jones.'],
    ['Studio One', 'Kingston, Jamaika', 17.998, -76.785, 'Das Studio von Coxsone Dodd: frühe Aufnahmen von Bob Marley & the Wailers und viele Reggae-Klassiker.']
  ].map(function (s) { return { name: s[0], city: s[1], lat: s[2], lng: s[3], info: s[4] }; });

  var HOME_KEY = 'vvhome', ST_KEY = 'vvst';
  var FALLBACK = { lat: 51, lng: 10 };
  var home = null;
  try { home = JSON.parse(localStorage.getItem(HOME_KEY) || 'null'); } catch (e) {}

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function say(t) { try { setStatus(t); } catch (e) {} }
  function save(h) { try { localStorage.setItem(HOME_KEY, JSON.stringify({ lat: h.lat, lng: h.lng })); } catch (e) {} }
  function locate(maxAge) {
    return new Promise(function (res) {
      if (!navigator.geolocation) { res(null); return; }
      navigator.geolocation.getCurrentPosition(
        function (p) { res({ lat: p.coords.latitude, lng: p.coords.longitude }); },
        function () { res(null); },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: maxAge }
      );
    });
  }

  function init() {
    if (typeof G === 'undefined' || !G) return;
    function fly(h, ms, alt) {
      try { G.controls().autoRotate = false; } catch (e) {}
      G.pointOfView({ lat: h.lat, lng: h.lng, altitude: alt || 1.5 }, ms);
    }
    function moved(a, b) { return Math.abs(a.lat - b.lat) > 0.5 || Math.abs(a.lng - b.lng) > 0.5; }

    async function start() {
      if (home) fly(home, 0);
      var p = await locate(600000);
      if (p) {
        var far = !home || moved(home, p);
        home = p; save(p);
        if (far) fly(p, 1200);
      } else if (!home) {
        fly(FALLBACK, 0);
        say('Standort nicht verfügbar. Es wird Mitteleuropa gezeigt. Bitte Standortfreigabe für diese Seite im Browser prüfen.');
      }
    }

    var rs = document.querySelector('#rs');
    if (rs) {
      rs.addEventListener('click', async function (ev) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        if (home) fly(home, 900);
        var p = await locate(60000);
        if (p) { home = p; save(p); fly(p, 900); }
        else if (!home) {
          fly(FALLBACK, 900);
          say('Standort nicht verfügbar. Es wird Mitteleuropa gezeigt.');
        }
      }, true);
    }

    var on = localStorage.getItem(ST_KEY) !== '0';
    function show(d) {
      var sc = document.querySelector('#sc'), sh = document.querySelector('#sheet');
      if (!sc || !sh) return;
      sc.innerHTML = '<h3>' + esc(d.name) + '</h3><small>' + esc(d.city) + '</small><p>' + esc(d.info) +
        '</p><p class="dim">Lage ungefähr (auf einige hundert Meter genau), Angaben ohne Gewähr.</p>';
      sh.classList.add('open');
    }
    G.pointLat('lat').pointLng('lng').pointColor(function () { return '#ffcc33'; })
      .pointAltitude(0.03).pointRadius(0.4)
      .pointLabel(function (d) { return '<b>' + esc(d.name) + '</b><br>' + esc(d.city); })
      .onPointClick(function (d) { fly(d, 900, 0.7); show(d); });
    function render() { G.pointsData(on ? STUDIOS : []); }
    render();

    var ctl = document.querySelector('#ctl');
    if (ctl) {
      var b = document.createElement('button');
      b.id = 'st';
      b.setAttribute('aria-label', 'Studios ein- oder ausblenden');
      b.textContent = '🎙';
      b.title = 'Berühmte Studios';
      b.style.opacity = on ? '1' : '.45';
      b.addEventListener('click', function () {
        on = !on;
        try { localStorage.setItem(ST_KEY, on ? '1' : '0'); } catch (e) {}
        b.style.opacity = on ? '1' : '.45';
        render();
      });
      ctl.insertBefore(b, ctl.firstChild);
    }
    start();
  }

  if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
