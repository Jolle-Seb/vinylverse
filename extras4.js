(function () {
  'use strict';
  var NEU = '<div class="vvhelp">' +
    '<h4>Neu: Studios auf dem Globus</h4>' +
    '<ul><li>Die kleinen <b>Vinylplatten</b> sind berühmte Aufnahmestudios. Tippe eine an, dann zoomt der Globus hin und unten erscheinen Fakten, Anekdoten, Adresse (wenn bekannt), ein Foto (wenn Wikipedia ein freies Bild hat) und Links.</li>' +
    '<li>Liegen Studios dicht beieinander, zeigt die App nur das wichtigste. Beim Hineinzoomen erscheinen die anderen.</li>' +
    '<li>Der Knopf mit dem Kreis-Symbol oben im rechten Knopfstapel blendet die Studios ein und aus.</li>' +
    '<li>Die Lage der Icons ist ungefähr. Texte stammen aus Webseiten der Studios, Wikipedia und Fachpresse, Fotos von Wikimedia Commons. Gerüchte sind als solche markiert. Angaben ohne Gewähr.</li></ul>' +
    '<h4>Neu: Standort, Würfel, Teilen und Reset</h4>' +
    '<ul><li>Beim Öffnen zeigt die App deinen Standort. ◎ springt dorthin zurück. Dazu musst du die Standortfreigabe für die Seite erlauben.</li>' +
    '<li><b>🎲</b> öffnet zufällig ein Studio oder ein Album aus den geladenen Treffern.</li>' +
    '<li><b>🎰</b> holt ein zufälliges offizielles Album aus der ganzen Datenbank. Es beachtet die Filter <b>Jahr</b> und <b>Genre</b>, wenn du sie gewählt hast. Das dauert ein paar Sekunden.</li>' +
    '<li><b>Teilen</b> im Infofenster erzeugt einen Link zum geöffneten Studio oder Album. Wer ihn öffnet, landet direkt dort.</li>' +
    '<li><b>Reset</b> in der Filterreihe löscht die aktuelle Suche samt Filtern und schließt das Infofenster.</li></ul>' +
    '<h4>Neu: Land-Filter zeigt Originale</h4>' +
    '<ul><li>Mit Land plus Suchbegriff oder Genre zeigt die App nur Alben, deren erste Veröffentlichung in diesem Land erschien. Spätere Ausgaben von Alben, die zuerst anderswo erschienen, fehlen.</li>' +
    '<li>Erschien ein Album gleichzeitig in mehreren Ländern, kann es trotzdem auftauchen. Die Suche dauert etwas länger als zuvor.</li></ul>' +
    '</div>';
  var BUG = '<div class="vvhelp2"><h4>Fehler melden</h4>' +
    '<p>Bugs und Verbesserungswünsche kannst du per E-Mail an <a href="mailto:S.jonton@gmail.com?subject=Grooveshelf%20Fehler">S.jonton@gmail.com</a> senden. Hilfreich sind: was du getan hast, was passiert ist, Gerät und Browser und, wenn möglich, ein Screenshot.</p></div>';

  function run() {
    var sc = document.querySelector('#sc');
    if (!sc) return;
    var help = sc.querySelector('.help');
    if (!help || help.querySelector('.vvhelp')) return;
    var t = document.createElement('div');
    t.innerHTML = NEU;
    var h = help.querySelectorAll('h4'), at = null;
    for (var i = 0; i < h.length; i++) if (h[i].textContent.indexOf('Datenquellen') >= 0) at = h[i];
    if (at) help.insertBefore(t.firstChild, at);
    else help.appendChild(t.firstChild);
    var b = document.createElement('div');
    b.innerHTML = BUG;
    help.appendChild(b.firstChild);
  }

  function init() {
    var sc = document.querySelector('#sc');
    if (!sc || !window.MutationObserver) return;
    new MutationObserver(run).observe(sc, { childList: true });
  }
  if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
