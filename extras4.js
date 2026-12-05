(function () {
  'use strict';
  var HTML = '<div class="vvhelp">' +
    '<h4>Neu: Studios auf dem Globus</h4>' +
    '<ul><li>Die kleinen <b>Vinylplatten</b> sind berühmte Aufnahmestudios. Tippe eine an, dann zoomt der Globus hin und unten erscheinen Fakten, Anekdoten, Adresse (wenn bekannt), ein Foto (wenn Wikipedia ein freies Bild hat) und Links.</li>' +
    '<li>Liegen Studios dicht beieinander, zeigt die App nur das wichtigste. Beim Hineinzoomen erscheinen die anderen.</li>' +
    '<li>Der Knopf mit dem Kreis-Symbol oben im rechten Knopfstapel blendet die Studios ein und aus.</li>' +
    '<li>Die Lage der Icons ist ungefähr. Texte stammen aus Webseiten der Studios, Wikipedia und Fachpresse, Fotos von Wikimedia Commons. Gerüchte sind als solche markiert. Angaben ohne Gewähr.</li></ul>' +
    '<h4>Neu: Standort, Überraschung und Teilen</h4>' +
    '<ul><li>Beim Öffnen zeigt die App deinen Standort. ◎ springt dorthin zurück. Dazu musst du die Standortfreigabe für die Seite erlauben.</li>' +
    '<li><b>🎲</b> öffnet zufällig ein Studio oder ein Album aus den geladenen Treffern.</li>' +
    '<li><b>Teilen</b> im Infofenster erzeugt einen Link zum geöffneten Studio oder Album. Wer ihn öffnet, landet direkt dort.</li></ul>' +
    '</div>';

  function run() {
    var sc = document.querySelector('#sc');
    if (!sc) return;
    var help = sc.querySelector('.help');
    if (!help || help.querySelector('.vvhelp')) return;
    var tmp = document.createElement('div');
    tmp.innerHTML = HTML;
    var h = help.querySelectorAll('h4'), at = null;
    for (var i = 0; i < h.length; i++) if (h[i].textContent.indexOf('Datenquellen') >= 0) at = h[i];
    if (at) help.insertBefore(tmp.firstChild, at);
    else help.appendChild(tmp.firstChild);
  }

  function init() {
    var sc = document.querySelector('#sc');
    if (!sc || !window.MutationObserver) return;
    new MutationObserver(run).observe(sc, { childList: true });
  }
  if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
