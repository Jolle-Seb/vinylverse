(function () {
  'use strict';
  function reset() {
    try {
      if (typeof clearSearch === 'function') clearSearch();
      var sh = document.querySelector('#sheet');
      if (sh) sh.classList.remove('open');
      var dd = document.querySelector('#dd');
      if (dd) dd.hidden = true;
    } catch (e) {}
  }
  function init() {
    var row = document.querySelector('#ui .row');
    if (!row || document.querySelector('#rst')) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.id = 'rst';
    b.textContent = 'Reset';
    b.setAttribute('aria-label', 'Aktuelle Suche und Filter zurücksetzen');
    b.addEventListener('click', reset);
    row.appendChild(b);
  }
  if (document.readyState === 'complete') init();
  else addEventListener('load', init);
})();
