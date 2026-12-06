import sys


def patch(path, edits, marker):
    s = open(path, encoding='utf-8').read()
    if marker in s:
        print(path, 'schon gepatcht')
        return
    for a, b in edits:
        assert s.count(a) == 1, (path, 'Anker fehlt oder nicht eindeutig', a[:70])
        s = s.replace(a, b)
    open(path, 'w', encoding='utf-8').write(s)
    print(path, 'gepatcht')


# extras8: weniger Hintergrundlast auf MusicBrainz
patch('extras8.js', [
    ("var list = lastVis.slice();",
     "var list = (typeof pov !== 'undefined' && pov.altitude > 0.9) ? [] : lastVis.slice(0, 6);"),
    ("cov[it.id] = hit ? hit.id : 0;",
     "cov[it.id] = hit ? hit.id : 0;\n        await new Promise(function (r) { setTimeout(r, 1500); });"),
    ("        done++;\n        if (done % 8 === 0)",
     "        done++;\n        await new Promise(function (r) { setTimeout(r, 1000); });\n        if (done % 8 === 0)"),
    ("      saveArt();\n      layout(); refresh();\n    }\n  }",
     "      saveArt();\n      layout(); refresh();\n      await new Promise(function (r) { setTimeout(r, 1500); });\n    }\n  }"),
], 'slice(0, 6)')

# extras7: Ausweich-Server und sichtbare Fehlermeldung
s = open('extras7.js', encoding='utf-8').read()
if 'BASES' in s:
    print('extras7.js schon gepatcht')
else:
    i = s.index('  function getJSON(path) {')
    j = s.index('  function loadManifest() {')
    NEW = """  var BASES = [BASE, 'https://cdn.jsdelivr.net/gh/Jolle-Seb/vinylverse@index-data/'], lastErr = '';
  function one(base, path) {
    var ab = new AbortController();
    var t = setTimeout(function () { ab.abort(); }, 20000);
    return fetch(base + path, { signal: ab.signal }).then(function (r) {
      if (!r.ok) throw new Error('Index HTTP ' + r.status);
      return r.json();
    }).finally(function () { clearTimeout(t); });
  }
  function getJSON(path) {
    return one(BASES[0], path).catch(function (e1) {
      lastErr = String((e1 && e1.message) || e1);
      return one(BASES[1], path).catch(function (e2) {
        lastErr += ' / ' + String((e2 && e2.message) || e2);
        throw e2;
      });
    });
  }
"""
    s = s[:i] + NEW + s[j:]
    a = "    } catch (e) { return 'fail'; }\n    if (sgen !== sg0) return 'stale';"
    assert s.count(a) == 1, 'extras7 Anker 1'
    s = s.replace(a, "    } catch (e) {\n      if (!man) { try { netMsg('Index nicht erreichbar: ' + lastErr); } catch (x) {} }\n      return 'fail';\n    }\n    if (sgen !== sg0) return 'stale';")
    a = "    entry = findArtist(list, c);"
    assert s.count(a) == 1, 'extras7 Anker 2'
    s = s.replace(a, "    try { netMsg(''); } catch (x) {}\n    entry = findArtist(list, c);")
    open('extras7.js', 'w', encoding='utf-8').write(s)
    print('extras7.js gepatcht')

# extras10 in index.html einbinden
p = 'index.html'
h = open(p, encoding='utf-8').read()
if 'extras10.js' in h:
    print('extras10.js schon eingebunden')
else:
    anchor = None
    for n in ('9', '8', '7'):
        a = "<script src='extras" + n + ".js'></script>"
        if h.count(a) == 1:
            anchor = a
            break
    assert anchor, 'kein Anker fuer extras10 gefunden'
    h = h.replace(anchor, anchor + "\n<script src='extras10.js'></script>")
    open(p, 'w', encoding='utf-8').write(h)
    print('extras10.js eingebunden nach', anchor)
