import os, re, sys


def rd(p):
    return open(p, encoding='utf-8', newline='').read()


GV, TV = os.environ['GLOBE_V'], os.environ['THREE_V']
EDITS = {
    'index.html': [
        (r"<script src='https://unpkg\.com/globe\.gl'></script>", "<script src='https://unpkg.com/globe.gl@%s'></script>" % GV, 1),
        (r"const IMG='https://unpkg\.com/three-globe/example/img/';", "const IMG='https://unpkg.com/three-globe@%s/example/img/';" % TV, 1),
    ],
    'extras8.js': [
        (r"var done = 0, failed = false;", "var done = 0, failed = false, lastUi = 0;", 1),
        (r"await new Promise\(function \(r\) \{ setTimeout\(r, 1000\); \}\);", "await new Promise(function (r) { setTimeout(r, 0); });", 1),
        (r"if \(done % 8 === 0\) \{ jsave\(K_ART, art\); (say\([^\n]*?\)); layout\(\); refresh\(\); \}",
         lambda m: "if (done % 8 === 0) { jsave(K_ART, art); if (Date.now() - lastUi > 1200) { lastUi = Date.now(); " + m.group(1) + "; layout(); refresh(); } }", 1),
        (r"(cov\[it\.id\] = hit \? hit\.id : 0;\s*await new Promise\(function \(r\) \{ setTimeout\(r, )1500(\); \}\);)",
         lambda m: m.group(1) + "100" + m.group(2), 1),
    ],
    'extras11.js': [
        (r"var manP = null, shards = new Map\(\), MAXSH = 10;", "var manP = null, shards = new Map(), MAXSH = 10, offUntil = 0;", 1),
        (r"if \(typeof p === 'string' && !o\.nocache\) \{", "if (typeof p === 'string' && !o.nocache && Date.now() > offUntil) {", 1),
        (r"if \(e && e\.stale\) throw e;\s*stats\.miss\+\+;",
         lambda m: "if (e && e.stale) throw e;\n        stats.miss++;\n        if (!/Index HTTP 4\\d\\d/.test(String((e && e.message) || e))) offUntil = Date.now() + 600000;", 1),
    ],
    'extras14.js': [
        (r"'use strict';", "'use strict';\n  if (!/[?&]debug(=|&|$)/.test(location.search)) return;", 1),
    ],
}
new = {}
for path, edits in EDITS.items():
    t = rd(path)
    for pat, rep, cnt in edits:
        t, n = re.subn(pat, rep, t)
        if n != cnt:
            sys.exit('FEHLER %s: Muster %r gefunden %d mal, erwartet %d' % (path, pat[:50], n, cnt))
    new[path] = t
for path, t in new.items():
    open(path, 'w', encoding='utf-8', newline='').write(t)
    print('geaendert:', path)
