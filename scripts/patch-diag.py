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


patch('extras7.js', [
    ("    entry = findArtist(list, c);\n    if (!entry) return 'fail';",
     "    entry = findArtist(list, c);\n    if (!entry) { try { netMsg('Index: Interpret nicht gefunden, Suche l\\u00e4uft \\u00fcber MusicBrainz'); } catch (x) {} return 'fail'; }"),
    ("    if (!items.length && !y) return 'fail';",
     "    if (!items.length && !y) { try { netMsg('Index: keine passenden Alben, Suche l\\u00e4uft \\u00fcber MusicBrainz'); } catch (x) {} return 'fail'; }"),
    ("    setTimeout(idle, 1300);\n    return 'done';",
     "    try { netMsg('Quelle: Index (Stand ' + String(man.updated || '').slice(0, 10) + ')'); } catch (x) {}\n    setTimeout(idle, 1300);\n    return 'done';"),
    ("var r = await viaIndex(c, f);",
     "var r;\n          try { r = await viaIndex(c, f); } catch (ex) { try { netMsg('Index-Fehler: ' + ((ex && ex.message) || ex)); } catch (x) {} r = 'err'; }"),
    ("          if (r === 'done' || r === 'stale') return;\n        }\n",
     "          if (r === 'done' || r === 'stale') return;\n        } else if (c && c.mode === 'artist') {\n          try { netMsg('Quelle: MusicBrainz (Land-, Genre-Filter oder Alles ist aktiv)'); } catch (x) {}\n        }\n"),
], 'Index-Fehler:')

patch('extras10.js', [
    ("    setTimeout(idle, 1300);\n    return 'done';",
     "    try { netMsg('Quelle: Index (Genre)'); } catch (x) {}\n    setTimeout(idle, 1300);\n    return 'done';"),
    ("var r = await viaIndex(f);",
     "var r;\n          try { r = await viaIndex(f); } catch (ex) { try { netMsg('Index-Fehler: ' + ((ex && ex.message) || ex)); } catch (x) {} r = 'err'; }"),
], 'Index-Fehler:')
