(function () {
  'use strict';

  var CSS = [
    '#ui{padding-top:calc(env(safe-area-inset-top) + 4px)}',
    '.panel{padding:4px 5px;border-radius:14px}',
    'form{gap:4px}',
    'input,select{height:34px;padding:0 10px}',
    '#m{max-width:92px;padding:0 4px}',
    '#clr{width:30px;height:30px}',
    'button{height:34px;min-width:34px;padding:0 10px}',
    '.row{gap:4px;margin-top:4px}',
    '.row select{height:28px;padding:0 8px}',
    '.row button{height:28px;padding:0 9px;font-size:12px}',
    '#status{font-size:10.5px;padding:3px 4px 0;min-height:14px}',
    '#hud{padding:3px 8px;border-radius:10px;font-size:10px;line-height:1.25;max-width:42vw}',
    '#hud b{font-size:11.5px}',
    '#ctl{gap:5px;flex-wrap:wrap-reverse;align-content:flex-end;max-height:calc(100vh - 200px - env(safe-area-inset-bottom));max-height:calc(100dvh - 200px - env(safe-area-inset-bottom))}',
    '#ctl button{width:36px;height:36px;font-size:17px}',
    '#ctl button.pill{width:auto;height:36px;padding:0 13px;font-size:13px}',
    '#ctl button svg{width:22px;height:22px}',
    '#sheet.hlp{max-height:88vh}',
    '.vvhelp{padding-bottom:6px}',
    '.vvhelp h3{margin:0 50px 2px 0}',
    '.vh-intro{margin:10px 0;padding:10px 12px;border:1px solid var(--b);border-radius:14px;background:#141414}',
    '.vh-intro p{margin:0 0 6px;line-height:1.45}',
    '.vh-feat{list-style:none;padding:0;margin:6px 0 0;display:grid;grid-template-columns:1fr 1fr;gap:6px}',
    '.vh-feat li{margin:0;padding:6px 8px;border-radius:10px;background:#1c1c1c;font-size:12.5px;line-height:1.3}',
    '.vh-feat li span{display:block;font-size:18px}',
    '.vvhelp h4.vh-h{margin:14px 0 6px;color:#fff;letter-spacing:0}',
    '.vh-toc{display:grid;grid-template-columns:1fr 1fr;gap:6px}',
    '.vh-toc a{display:flex;gap:8px;align-items:center;padding:8px 10px;border-radius:12px;background:#1c1c1c;border:1px solid #2a2a2a;text-decoration:none;cursor:pointer;min-height:44px}',
    '.vh-toc a:active{background:var(--h)}',
    '.vh-toc .ic{font-size:20px;flex:none}',
    '.vh-toc b{display:block;font-size:13px;font-weight:600;color:#fff}',
    '.vh-toc small{display:block;font-size:11px;line-height:1.2}',
    '.vh-tools{display:flex;gap:6px;margin:10px 0 6px}',
    '.vh-tools button{height:30px;font-size:12px}',
    '.vh-ch{border:1px solid #2a2a2a;border-radius:14px;margin:6px 0;background:#121212;overflow:hidden}',
    '.vh-ch>summary{list-style:none;display:flex;align-items:center;gap:10px;padding:10px 12px;cursor:pointer;min-height:48px}',
    '.vh-ch>summary::-webkit-details-marker{display:none}',
    '.vh-ch>summary::after{content:"\\203A";margin-left:auto;font-size:22px;color:var(--d);transition:transform .2s}',
    '.vh-ch[open]>summary::after{transform:rotate(90deg)}',
    '.vh-ch[open]>summary{background:#1a1a1a;border-bottom:1px solid #2a2a2a}',
    '.vh-ch .ic{font-size:22px;flex:none}',
    '.vh-ch .tt b{display:block;font-size:14.5px;color:#fff}',
    '.vh-ch .tt small{display:block;font-size:11.5px;line-height:1.25}',
    '.vh-body{padding:8px 12px 12px;line-height:1.5}',
    '.vh-body p{margin:6px 0}.vh-body ul,.vh-body ol{padding-left:20px;margin:6px 0}.vh-body b{color:#fff}',
    '.vh-body h5{margin:12px 0 2px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#bdbdbd}',
    '.vh-up{display:inline-block;margin-top:8px;font-size:12px;color:var(--d);cursor:pointer;text-decoration:underline}',
    '.vh-fabw{position:sticky;bottom:4px;height:0;pointer-events:none;z-index:3}',
    '.vh-fab{position:absolute;right:0;bottom:0;pointer-events:auto;height:36px;border-radius:18px;padding:0 14px;background:#fff;color:#000;border-color:#fff;font-weight:600;box-shadow:0 4px 14px #000a}'
  ].join('\n');

  function help() {
    var ver = (typeof VER !== 'undefined') ? VER : '';
    var CH = [
      ['c1', '🔎', 'Suchen', 'Interpret, Album, Songtitel oder Genre finden',
        '<p>Links im Suchfeld wählst du die <b>Art</b>: Interpret, Album, Songtitel oder Genre.</p>' +
        '<ul><li>Ab drei Buchstaben erscheinen Vorschläge. Ein Vorschlag startet die Suche sofort, sonst tippst du auf <b>Los</b>.</li>' +
        '<li>Bei einem Interpreten ohne gewählten Vorschlag nimmt die App den besten Treffer mit passendem Namen.</li>' +
        '<li>Geladen wird erst nach „Los“ oder nach einem Vorschlag. Drehen und Zoomen lädt nichts.</li>' +
        '<li>Interpreten, Albumtitel und Genres sucht die App zuerst in ihrem eigenen Index. Das ist schnell und schont MusicBrainz.</li>' +
        '<li>Gezählt werden <b>Alben</b>, nicht einzelne Pressungen. Es erscheinen nur offizielle Veröffentlichungen, keine Bootlegs. Offizielle Live-Alben gehören dazu.</li></ul>'],
      ['c2', '🎚️', 'Filter', 'Land, Jahr, Genre und Albumart eingrenzen',
        '<ul><li><b>Land</b>, <b>Jahr</b> (ein Jahr oder ein Jahrzehnt) und <b>Genre</b> nutzt du einzeln oder zusammen mit einem Suchbegriff. Danach tippst du auf <b>Los</b>.</li>' +
        '<li>Mit Land zeigt die App nur Alben, deren <b>erste Veröffentlichung</b> in diesem Land erschien. Spätere Ausgaben von Alben, die zuerst anderswo erschienen, fehlen. Erschien ein Album gleichzeitig in mehreren Ländern, kann es trotzdem auftauchen. Die Suche dauert dabei etwas länger.</li>' +
        '<li><b>Alben ✓</b> zeigt nur Alben ohne Compilations, Remixe und Ähnliches. Tippst du darauf, steht dort <b>Alles</b>: Dann kommen auch Singles, EPs, Compilations und andere offizielle Veröffentlichungen dazu.</li>' +
        '<li>Unter der Suche zeigt ein Chip deine Auswahl. Ein Tipp darauf setzt alles zurück. Der <b>Reset</b>-Knopf in der Filterreihe löscht die Suche samt Filtern und schließt das Infofenster.</li></ul>'],
      ['c3', '🌍', 'Globus & Bedienung', 'Drehen, zoomen, Orte, Leiste und Anzeigen',
        '<ul><li>Mit einem Finger drehen, mit zwei Fingern zoomen. Die Knöpfe <b>+</b> und <b>−</b> zoomen ebenfalls.</li>' +
        '<li>Beim Öffnen zeigt die App deinen Standort. <b>◎</b> springt dorthin zurück. Dafür musst du die Standortfreigabe für die Seite erlauben.</li>' +
        '<li>Je näher du heranzoomst, desto mehr Cover siehst du (höchstens rund 90 in der Umgebung).</li>' +
        '<li><b>Orte</b> springt zu Kontinenten, Ländern, Musikstädten oder deinem Standort.</li>' +
        '<li>Das kleine Feld unten links zeigt, über welchem Land und welcher Stadt der Globus steht.</li>' +
        '<li>Die Leiste rechts blendest du mit dem Pfeil (<b>›</b>) am unteren Ende aus und mit <b>‹</b> wieder ein.</li>' +
        '<li>Die Zeile ganz unten rechts ist der Nutzungszähler (siehe Kapitel „Daten & Tempo“).</li></ul>'],
      ['c4', '📍', 'Heimatorte', 'Wo die Cover liegen und der Ort-Schalter',
        '<p>Die Cover liegen im Heimatland und, sobald bekannt, in der Heimatstadt des Interpreten. Alben ohne bekannten Heimatort stehen nur in der Ergebnisliste.</p>' +
        '<ul><li>Die App nimmt standardmäßig den <b>Geburtsort</b> (bei Bands den Gründungsort) aus MusicBrainz. Die Koordinaten stammen aus dem Index, sonst aus einer Ortssuche.</li>' +
        '<li>Der Knopf <b>Ort: Geburt / Ort: Wirkung</b> in der Filterzeile schaltet um. „Wirkung“ nimmt das MusicBrainz-Gebiet („Area“), zum Beispiel Los Angeles statt Queens. Die Seite lädt dabei neu.</li>' +
        '<li>Gibt es zu einem Künstler keinen Wirkungsort, bleibt sein Geburtsort. Sind die Wirkungsdaten noch nicht verfügbar, meldet die App das in der Statuszeile.</li>' +
        '<li>Das Ermitteln der Heimatorte dauert nach einer Suche einige Sekunden.</li></ul>'],
      ['c5', '🎙️', 'Studios', 'Berühmte Aufnahmestudios auf dem Globus',
        '<ul><li>Die kleinen <b>Vinylplatten</b> sind berühmte Aufnahmestudios. Tippe eine an: Der Globus zoomt hin, und unten erscheinen Fakten, Anekdoten, Adresse (wenn bekannt), ein Foto (wenn Wikipedia ein freies Bild hat) und Links.</li>' +
        '<li>Liegen Studios dicht beieinander, zeigt die App nur das wichtigste. Beim Hineinzoomen erscheinen die anderen.</li>' +
        '<li>Der Knopf mit dem Kreis-Symbol im rechten Knopfstapel blendet die Studios ein und aus.</li>' +
        '<li>Die Lage der Icons ist ungefähr. Texte stammen aus Webseiten der Studios, Wikipedia und Fachpresse, Fotos von Wikimedia Commons. Gerüchte sind als solche markiert. Angaben ohne Gewähr.</li></ul>'],
      ['c6', '💿', 'Ergebnisse & Albumdetails', 'Liste, Details, Hintergrund und Pressungen',
        '<h5>Ergebnisse</h5><ul><li><b>Ergebnisliste</b> zeigt alle Treffer als Raster, nach Erscheinungsjahr sortiert. <b>Mehr laden (+100)</b> holt weitere Treffer.</li>' +
        '<li>Mit nur einem Land lädt die App, wenn vorhanden, das <b>Länderarchiv</b>. Das geht schnell, ist aber ein Ausschnitt und wird wöchentlich aktualisiert.</li></ul>' +
        '<h5>Albumdetails</h5><ul><li>Ein Cover antippen öffnet unten ein Fenster mit Titel, Interpret, Datum, Label, Barcode, Genres, Tracklist und Links. Gezeigt wird die erste offizielle Veröffentlichung.</li>' +
        '<li><b>Alle Releases dieses Albums</b> listet alle Pressungen mit Datum, Land, Label, Format und Barcode. Eine Pressung antippen öffnet deren Details.</li>' +
        '<li>Automatisch dazu: ein <b>Hintergrund</b>-Text aus Wikipedia (deutsch, sonst englisch) mit Quellenhinweis, wenn ein passender Abschnitt existiert. Außerdem Angaben von TheAudioDB. Passt kein Artikel sicher, erscheint keiner.</li>' +
        '<li><b>Discogs-Pressungen</b> zeigt Pressungen und Katalognummern. Dafür brauchst du einen Discogs-Token.</li></ul>'],
      ['c7', '🎲', 'Zufall, Teilen & Scan', 'Würfel, Zufallsalbum, Teilen-Link und Barcode',
        '<ul><li><b>🎲</b> öffnet zufällig ein Studio oder ein Album aus den geladenen Treffern.</li>' +
        '<li><b>🎰</b> holt ein zufälliges offizielles Album aus der ganzen Datenbank. Es beachtet die Filter <b>Jahr</b> und <b>Genre</b>, wenn du sie gewählt hast. Das dauert ein paar Sekunden.</li>' +
        '<li><b>Teilen</b> im Infofenster erzeugt einen Link zum geöffneten Studio oder Album. Wer ihn öffnet, landet direkt dort.</li>' +
        '<li><b>Scan</b>: Halte den Barcode einer Platte oder CD 15–25 cm vor die Kamera, bei gutem Licht. Klappt das nicht, nimmst du ein Foto vom Barcode auf oder tippst die Nummer ein.</li></ul>'],
      ['c8', '🟢', 'Spotify', 'Läuft gerade, Top-Künstler und Player',
        '<p>Alles zu Spotify steckt hinter dem runden Knopf mit dem Spotify-Symbol in der Leiste rechts.</p>' +
        '<ul><li><b>Jetzt läuft</b> liest, was gerade in Spotify spielt, sucht das Album, setzt es auf den Globus, fliegt zum Heimatort (wenn bekannt) und öffnet die Details.</li>' +
        '<li><b>Meine Top-Künstler</b> zeigt deine meistgehörten Künstler für 4 Wochen, 6 Monate oder Gesamt. Ein Tipp auf einen Künstler startet die Suche und fliegt zu seinem Heimatort.</li>' +
        '<li>In den Albumdetails steckt der <b>Spotify-Player</b> eingeklappt unter einer Zeile mit dem Spotify-Symbol. Tippe darauf, um ihn aufzuklappen. Wie viel der Player abspielt, bestimmt Spotify.</li>' +
        '<li><b>Spotify trennen</b> im Menü löscht die Anmeldung aus diesem Browser.</li></ul>' +
        '<h5>Einmal verbinden</h5><ol><li>Auf developer.spotify.com/dashboard eine App anlegen. Als Redirect-URI trägst du die Adresse dieser App ein.</li>' +
        '<li>Im Spotify-Menü einen Eintrag antippen. Beim ersten Mal fragt die App nach der <b>Client-ID</b>.</li>' +
        '<li>Bei Spotify die Berechtigungen bestätigen (aktuelle Wiedergabe und Top-Künstler lesen).</li></ol>'],
      ['c9', '📚', 'Meine Sammlung', 'Discogs-Platten auf dem Globus, Abgleich und Studios',
        '<ul><li>Der Knopf <b>Sammlung</b> in der Filterzeile öffnet den Import oder, wenn schon importiert, deine Liste (mit Suche und Sortierung).</li>' +
        '<li>Importiert wird der Discogs-Export als CSV. Die Platten erscheinen in Orange am Heimatort des Interpreten, ohne Heimatort an deinem Standort (dafür fragt der Browser nach der Freigabe).</li>' +
        '<li>Das Plattensymbol in der Leiste rechts blendet die Sammlung ein und aus.</li>' +
        '<li><b>Mit Discogs abgleichen</b> holt neue Platten direkt von Discogs und entfernt gelöschte. Deine Notizen und Zustände bleiben. Dafür brauchst du Token und Benutzernamen. Der Abgleich läuft zusätzlich etwa alle 12 Stunden von selbst.</li>' +
        '<li><b>Aufnahme-Studios ermitteln</b> liest bei Discogs die Angabe „Recorded At“ jeder Platte. Das dauert etwa eine Sekunde pro Platte. „Studios weiter ermitteln“ macht dort weiter, wo es aufgehört hat. Bekannte Studios leuchten orange, neue bekommen einen eigenen Pin.</li>' +
        '<li>Alles bleibt nur in deinem Browser.</li></ul>'],
      ['c10', '⚡', 'Daten & Tempo', 'Index, Zwischenspeicher und Nutzungszähler',
        '<ul><li>Interpreten, Albumtitel, Genres, Heimatorte und Studios liegen als statische Dateien auf GitHub. MusicBrainz wird nur gefragt, wenn der Index etwas nicht kennt.</li>' +
        '<li>Bereits geladene Suchen kommen sieben Tage aus dem Zwischenspeicher deines Browsers.</li></ul>' +
        '<h5>Der Zähler unten rechts</h5><ul><li><b>MusicBrainz live</b>: Anfragen direkt an MusicBrainz.</li><li><b>Discogs</b>: Anfragen an Discogs.</li>' +
        '<li><b>Index-Treffer</b>: Antworten aus dem eigenen Index.</li><li><b>Dateien</b>: geladene Indexdateien, in Klammern doppelt geladene.</li></ul>' +
        '<p><small>Der Zähler zeigt nur die erfassten Anfragen dieser Sitzung.</small></p>'],
      ['c11', '🛠️', 'Verlauf, Token & Hilfe', 'Letzte Suchen, Discogs-Token, Probleme und Fehler melden',
        '<ul><li><b>Verlauf</b> zeigt deine letzten Suchen. Dort löschst du ihn auch.</li>' +
        '<li><b>Discogs-Token</b> (im Verlauf-Menü): Hinterlege einen eigenen Token von discogs.com unter Einstellungen → Entwickler. Er bleibt nur in deinem Browser und schaltet Discogs-Pressungen, Sammlungsabgleich und Studios frei.</li></ul>' +
        '<h5>Wenn es hakt</h5><ul><li><b>⚠ MusicBrainz ausgelastet</b>: Die App wartet und versucht es bis zu dreimal erneut.</li>' +
        '<li>Mit Discogs-Token zeigt sie bei Überlastung eine Trefferliste von Discogs. Diese Treffer haben dann keinen Globus-Platz.</li>' +
        '<li>Bleibt es dabei, hilft später erneut versuchen oder ein Land aus dem Länderarchiv.</li>' +
        '<li>Siehst du „MusicBrainz 400“ mit Text, schick die Meldung dem Entwickler.</li></ul>' +
        '<h5>Fehler melden</h5><p>Bugs und Verbesserungswünsche kannst du per E-Mail an <a href="mailto:S.jonton@gmail.com?subject=Grooveshelf%20Fehler">S.jonton@gmail.com</a> senden. Hilfreich sind: was du getan hast, was passiert ist, Gerät und Browser und, wenn möglich, ein Screenshot.</p>'],
      ['c12', 'ℹ️', 'Quellen, Datenschutz & Über', 'Woher die Daten kommen und was gespeichert wird',
        '<ul><li><b>Daten</b>: MusicBrainz (Alben, Herkunft), GeoNames, Wikipedia, Wikidata und Open-Meteo (Orte), TheAudioDB, Discogs, Cover Art Archive (Cover), Spotify, NASA und Natural Earth (Karte).</li>' +
        '<li>Wikipedia-Texte stehen unter CC BY-SA, die Quelle steht jeweils dabei.</li>' +
        '<li><b>Datenschutz</b>: Verlauf, Token, Sammlung, Standort, Spotify-Anmeldung und Zwischenspeicher bleiben nur in deinem Browser. Es gibt kein Konto und keine Werbung.</li>' +
        '<li>Die Daten sind nicht immer vollständig oder richtig.</li></ul>' +
        '<h5>Über Grooveshelf</h5><ul><li><b>Entwickler</b>: Sebastian (GitHub: <a href="https://github.com/Jolle-Seb" target="_blank" rel="noopener">Jolle-Seb</a>)</li>' +
        '<li>Privates, nicht kommerzielles Projekt · <a href="https://github.com/Jolle-Seb/vinylverse" target="_blank" rel="noopener">Quellcode auf GitHub</a></li></ul>']
    ];
    var feats = [
      ['🌍', 'Alben als Cover auf dem Globus'], ['🔎', 'Suche und Filter nach Land, Jahr, Genre'],
      ['💿', 'Details, Tracklist, Wikipedia, Pressungen'], ['🎙️', 'Berühmte Aufnahmestudios'],
      ['📚', 'Deine Discogs-Sammlung auf der Karte'], ['🟢', 'Spotify: läuft gerade und Top-Künstler'],
      ['🎲', 'Zufallsalbum und Teilen-Link'], ['📷', 'Barcode-Scan für Platten und CDs']
    ];
    var toc = CH.map(function (c, i) {
      return '<a data-vh="' + c[0] + '"><span class="ic">' + c[1] + '</span><span><b>' + (i + 1) + ' · ' + c[2] + '</b><small>' + c[3] + '</small></span></a>';
    }).join('');
    var chs = CH.map(function (c, i) {
      return '<details class="vh-ch" id="vh-' + c[0] + '"><summary><span class="ic">' + c[1] + '</span><span class="tt"><b>' + (i + 1) + ' · ' + c[2] + '</b><small>' + c[3] + '</small></span></summary>' +
        '<div class="vh-body">' + c[4] + '<a class="vh-up" data-vh="toc">↑ Zum Inhaltsverzeichnis</a></div></details>';
    }).join('');
    return '<div class="vvhelp"><h3 id="vh-top">Bedienungsanleitung</h3><small>Grooveshelf' + (ver ? ' Version ' + ver : '') + ' – dein Musikarchiv auf dem Globus</small>' +
      '<div class="vh-intro"><p><b>Kurz gesagt:</b> Grooveshelf zeigt Alben als Cover auf einem 3D-Globus, und zwar dort, wo ihre Interpreten herkommen. Du suchst und filterst, tippst ein Cover an und bekommst alle Daten dazu. Dazu kommen berühmte Aufnahmestudios, deine eigene Plattensammlung auf der Karte und Spotify.</p>' +
      '<ul class="vh-feat">' + feats.map(function (f) { return '<li><span>' + f[0] + '</span>' + f[1] + '</li>'; }).join('') + '</ul></div>' +
      '<h4 class="vh-h" id="vh-toc">📑 Inhalt</h4><div class="vh-toc">' + toc + '</div>' +
      '<div class="vh-tools"><button type="button" data-vh="all-open">Alle öffnen</button><button type="button" data-vh="all-close">Alle schließen</button></div>' +
      chs + '<div class="vh-fabw"><button type="button" class="vh-fab" data-vh="toc">☰ Inhalt</button></div></div>';
  }

  function openHelp() {
    var sc = document.getElementById('sc'), sh = document.getElementById('sheet');
    if (!sc || !sh) return;
    sc.innerHTML = help();
    sh.classList.add('hlp', 'open');
    sh.scrollTop = 0;
  }
  function goto(id) {
    var el = id === 'toc' ? document.getElementById('vh-toc') : document.getElementById('vh-' + id);
    if (!el) return;
    if (el.tagName === 'DETAILS') el.open = true;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('[data-vh]') : null;
    if (!t || !t.closest('.vvhelp')) return;
    var a = t.getAttribute('data-vh');
    if (a === 'all-open' || a === 'all-close') {
      var ds = document.querySelectorAll('.vvhelp details');
      for (var i = 0; i < ds.length; i++) ds[i].open = a === 'all-open';
    } else goto(a);
  }
  function init() {
    if (window.__vv22) return;
    window.__vv22 = true;
    var st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    document.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('#hp')) { e.stopImmediatePropagation(); e.preventDefault(); openHelp(); }
    }, true);
    var sh = document.getElementById('sheet'), sc = document.getElementById('sc');
    if (sh) sh.addEventListener('click', onClick);
    if (sc && sh && window.MutationObserver) {
      new MutationObserver(function () { sh.classList.toggle('hlp', !!sc.querySelector('.vvhelp')); }).observe(sc, { childList: true });
    }
  }
  if (window.__VV_TEST) window.__vv22T = { init: init, help: help };
  else if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
