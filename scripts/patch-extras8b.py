import sys
p = 'extras8.js'
s = open(p, encoding='utf-8').read()
if 'mountBar' in s:
    print('schon gepatcht')
    sys.exit(0)

NEW = r"""  function openEntry() { if (coll) openList(); else openImport(); }
  function openImport() {
    openSheet("<h3>Meine Sammlung</h3><small>Deine Schallplatten auf dem Globus</small>" +
      "<p>Lade den Discogs-Export deiner Sammlung (CSV). Die Datei bleibt nur in diesem Browser.</p>" +
      "<div class='row'><button class='pri' data-cact='imp'>CSV-Datei wählen</button></div>" +
      "<h4>So bekommst du die Datei</h4><ol><li>Am Computer auf discogs.com einloggen.</li><li>In der Sammlung „Export“ wählen.</li><li>Export anfordern und die fertige CSV-Datei herunterladen.</li></ol>" +
      "<p><small>Danach erscheint rechts in der Leiste das Plattensymbol zum Ein- und Ausblenden.</small></p>");
  }
  function mountUI() {
    var ctl = $q('#ctl'), row = $q('#ui .row');
    if (ctl && coll && !$q('#cbt')) {
      var b = document.createElement('button');
      b.id = 'cbt'; b.type = 'button'; b.innerHTML = ICON; b.title = 'Meine Sammlung ein-/ausblenden';
      b.setAttribute('aria-label', 'Meine Sammlung ein- oder ausblenden');
      b.style.cssText = 'display:flex;align-items:center;justify-content:center;' + (on ? '' : 'opacity:.55;');
      if (on) b.classList.add('on');
      b.addEventListener('click', function () { toggle(); });
      ctl.insertBefore(b, $q('#pl') || ctl.firstChild);
    }
    if (row && !$q('#cls')) {
      var c = document.createElement('button');
      c.id = 'cls'; c.type = 'button'; c.textContent = 'Sammlung';
      c.setAttribute('aria-label', 'Meine Sammlung: importieren oder als Liste anzeigen');
      c.addEventListener('click', openEntry);
      row.appendChild(c);
    }
  }
  function mountBar() {
    var ctl = $q('#ctl');
    if (!ctl || $q('#ctg')) return;
    var b = document.createElement('button');
    b.id = 'ctg'; b.type = 'button';
    function set(h) {
      ctl.classList.toggle('hid', h);
      b.textContent = h ? '\u2039' : '\u203a';
      b.style.opacity = h ? '.6' : '1';
      b.title = h ? 'Leiste einblenden' : 'Leiste ausblenden';
      b.setAttribute('aria-label', b.title);
    }
    b.addEventListener('click', function () {
      var h = !ctl.classList.contains('hid');
      localStorage.setItem('vvctl', h ? '0' : '1');
      set(h);
    });
    ctl.appendChild(b);
    set(localStorage.getItem('vvctl') === '0');
  }
"""


def must(a):
    assert s.count(a) == 1, ('Anker fehlt oder nicht eindeutig', a[:70])


i = s.index('  function hookMenu() {')
j = s.index('  function hookGlobe() {')
s = s[:i] + s[j:]

a = 'hookGlobe(); hookMenu();'
must(a)
s = s.replace(a, 'hookGlobe();')

a = '    if (coll && coll.items) {\n      mountUI(); layout(); refresh();'
must(a)
s = s.replace(a, '    mountBar(); mountUI();\n    if (coll && coll.items) {\n      layout(); refresh();')

i = s.index('  function mountUI() {')
j = s.index('  function pickFile() {')
s = s[:i] + NEW + s[j:]

a = "    if (!t || !coll) return;\n    var a = t.getAttribute('data-cact'), it = coll.items[+t.getAttribute('data-i')];"
must(a)
s = s.replace(a, "    if (!t) return;\n    var a = t.getAttribute('data-cact');\n    if (a === 'imp') { pickFile(); return; }\n    if (!coll) return;\n    var it = coll.items[+t.getAttribute('data-i')];")

a = "var a = $q('#cbt'), b = $q('#cls'); if (a) a.remove(); if (b) b.remove();"
must(a)
s = s.replace(a, "var a = $q('#cbt'); if (a) a.remove();")

a = "st.textContent = '#ctl button#cbt.on{box-shadow:0 0 0 2px #ff7a1a}';"
must(a)
s = s.replace(a, "st.textContent = '#ctl button#cbt.on{box-shadow:0 0 0 2px #ff7a1a}#ctl.hid>*:not(#ctg){display:none!important}#ctl button#ctg{font-size:22px;line-height:1;padding:0}';")

a = '    coll = { v: 1, imported: new Date().toISOString(), items: r.items };'
must(a)
s = s.replace(a, a + "\n    var sh0 = $q('#sheet'); if (sh0) sh0.classList.remove('open');")

open(p, 'w', encoding='utf-8').write(s)
print('gepatcht')
