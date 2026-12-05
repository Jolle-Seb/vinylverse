(function () {
  'use strict';
  var EN = 'en.wikipedia.org';
  var D = {
    'Abbey Road Studios': ['3 Abbey Road, London NW8 9AY', EN, 'Abbey_Road_Studios'],
    'Sun Studio': [null, EN, 'Sun_Studio'],
    'Hitsville U.S.A. (Motown)': ['2648 West Grand Boulevard, Detroit', EN, 'Hitsville_U.S.A.'],
    'Electric Lady Studios': ['52 West 8th Street, New York', EN, 'Electric_Lady_Studios'],
    'Shangri-La Studios': [null, 'sv.wikipedia.org', 'Shangri-La_Studios'],
    'Sunset Sound': ['6650 West Sunset Boulevard, Hollywood', EN, 'Sunset_Sound_Recorders'],
    'Sound City Studios': [null, EN, 'Sound_City_Studios'],
    'Capitol Studios': [null, EN, 'Capitol_Studios'],
    'Muscle Shoals Sound Studio': ['3614 Jackson Highway, Sheffield, Alabama', EN, 'Muscle_Shoals_Sound_Studio'],
    'FAME Studios': ['603 East Avalon Avenue, Muscle Shoals, Alabama', EN, 'FAME_Studios'],
    'Chess Records': ['2120 South Michigan Avenue, Chicago', EN, 'Chess_Records'],
    'Stax Records / Soulsville': ['926 East McLemore Avenue, Memphis', EN, 'Stax_Records'],
    'RCA Studio B': [null, EN, 'RCA_Studio_B'],
    'Power Station (Avatar Studios)': ['441 West 53rd Street, New York', EN, 'Power_Station_(recording_studio)'],
    'Criteria Studios': ['1755 NE 149th Street, North Miami', EN, 'Criteria_Studios'],
    'Compass Point Studios': [null, EN, 'Compass_Point_Studios'],
    'Studio One': ['13 Brentford Road, Kingston', null, null],
    'Columbia 30th Street Studio („The Church“)': ['207 East 30th Street, New York (abgerissen)', EN, 'CBS_30th_Street_Studio'],
    'Record Plant Sausalito (2200 Studios)': [null, EN, 'Record_Plant'],
    'Gold Star Studios': ['6252 Santa Monica Boulevard, Hollywood (abgerissen)', EN, 'Gold_Star_Studios'],
    'The Mansion (Houdini-Villa)': ['2451 Laurel Canyon Boulevard, Los Angeles', EN, 'The_Mansion_(recording_studio)'],
    'Cello Studios (EastWest)': ['6000 West Sunset Boulevard, Hollywood', null, null],
    'Headley Grange': [null, EN, 'Headley_Grange'],
    'AIR Studios Montserrat': [null, EN, 'Associated_Independent_Recording'],
    'Olympic Studios': ['117–123 Church Road, Barnes, London', EN, 'Olympic_Studios'],
    'Trident Studios': ['17 St Anne’s Court, Soho, London', EN, 'Trident_Studios'],
    'Rockfield Studios': [null, EN, 'Rockfield_Studios'],
    'Real World Studios': ['Mill Lane, Box, Wiltshire', EN, 'Real_World_Studios'],
    'Hansa Studios (Meistersaal)': ['Köthener Straße 38, Berlin', EN, 'Hansa_Studios'],
    'Musicland Studios': [null, EN, 'Musicland_Studios']
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function run() {
    var sc = document.querySelector('#sc');
    if (!sc || sc.querySelector('.vvx')) return;
    var h = sc.querySelector('h3');
    if (!h) return;
    var name = h.textContent, d = D[name];
    if (!d) return;
    var anchor = sc.querySelector('small') || h;
    var box = document.createElement('div');
    box.className = 'vvx';
    if (d[0]) {
      box.innerHTML = '<h4>Adresse</h4><p>' + esc(d[0]) + ' · <a href="https://www.openstreetmap.org/search?query=' +
        encodeURIComponent(d[0].replace(/\s*\(.*\)$/, '')) + '" target="_blank" rel="noopener">Karte</a></p>';
    }
    anchor.parentNode.insertBefore(box, anchor.nextSibling);
    if (!d[1] || !d[2]) return;
    fetch('https://' + d[1] + '/api/rest_v1/page/summary/' + encodeURIComponent(d[2]))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || !j.thumbnail || !j.thumbnail.source) return;
        if (j.thumbnail.source.indexOf('/wikipedia/commons/') < 0) return;
        if (!document.body.contains(box)) return;
        var page = (j.content_urls && j.content_urls.desktop && j.content_urls.desktop.page) || '';
        var f = document.createElement('figure');
        f.style.cssText = 'margin:8px 0';
        f.innerHTML = '<img src="' + esc(j.thumbnail.source) + '" alt="' + esc(name) + '" loading="lazy" style="max-width:100%;border-radius:8px;display:block">' +
          '<figcaption class="dim" style="font-size:.8em">Foto: Wikimedia Commons, über den Artikel ' +
          (page ? '<a href="' + esc(page) + '" target="_blank" rel="noopener">' + esc(j.title || d[2]) + '</a>' : esc(j.title || d[2])) +
          '. Urheber und Lizenz stehen auf der Bildseite im Artikel.</figcaption>';
        box.appendChild(f);
      })
      .catch(function () {});
  }

  function init() {
    var sc = document.querySelector('#sc');
    if (!sc || !window.MutationObserver) return;
    new MutationObserver(run).observe(sc, { childList: true });
  }
  if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
