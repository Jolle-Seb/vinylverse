import functools, http.server, json, os, re, socketserver, statistics, sys, tempfile, threading, time, urllib.parse, uuid
from playwright.sync_api import sync_playwright

label, outpath = sys.argv[1], sys.argv[2]
USE_INDEX = len(sys.argv) > 3 and sys.argv[3] == 'index'
N = int(os.environ.get('PERF_N', '40'))
UUID = r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'


class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=os.getcwd()))
threading.Thread(target=srv.serve_forever, daemon=True).start()
origin = 'http://127.0.0.1:%d' % srv.server_address[1]

names = ['Testband %02d' % i for i in range(N)]
aid = {n: str(uuid.uuid5(uuid.NAMESPACE_DNS, n)) for n in names}
rows = ['Catalog#,Artist,Title,Label,Format,Rating,Released,release_id,CollectionFolder,Date Added,Collection Media Condition,Collection Sleeve Condition,Collection Notes']
for i, n in enumerate(names):
    rows.append('T%d,%s,Testalbum %02d,Testlabel,LP,,%d,%d,Uncategorized,2020-01-01,,,' % (i, n, i, 1980 + i % 40, 5000 + i))
csv = os.path.join(tempfile.mkdtemp(), 'fixture.csv')
open(csv, 'w').write('\n'.join(rows) + '\n')

shard_te = [[aid[n], n, [[str(uuid.uuid5(uuid.NAMESPACE_URL, n)), 'Testalbum %s' % n[-2:]]]] for n in names]
buckets = {}
for n in names:
    buckets.setdefault(aid[n][:2], {})[aid[n]] = ['DE', 'Berlin', 52.52, 13.4]

mb_times, idx_hits = [], []
CORS = {'access-control-allow-origin': '*'}


def reply(route, body, status=200):
    route.fulfill(status=status, headers=CORS, content_type='application/json', body=json.dumps(body))


def mb_handler(route, request):
    mb_times.append(time.time())
    u = urllib.parse.urlsplit(request.url)
    path = u.path.split('/ws/2/')[-1]
    q = urllib.parse.parse_qs(u.query).get('query', [''])[0]
    if path == 'artist' and q.startswith('arid:('):
        reply(route, {'artists': [{'id': i, 'country': 'DE'} for i in re.findall(UUID, q)]})
    elif path == 'artist':
        name = q.replace('\\', '').strip('"')
        reply(route, {'artists': [{'id': aid.get(name, str(uuid.uuid5(uuid.NAMESPACE_DNS, name))), 'name': name, 'country': 'DE'}]})
    elif path == 'release-group':
        reply(route, {'release-groups': []})
    else:
        reply(route, {})


def index_handler(route, request):
    p = urllib.parse.urlsplit(request.url).path.split('/index-data/')[-1]
    idx_hits.append(p)
    if p == 'manifest.json':
        reply(route, {'split': []})
    elif p == 'a/te.json':
        reply(route, shard_te)
    elif re.fullmatch(r'o/[0-9a-f]{2}\.json', p) and p[2:4] in buckets:
        reply(route, buckets[p[2:4]])
    else:
        reply(route, {}, 404)


out = ['Messung: %s | Index simuliert: %s | Testsammlung: %d Kuenstler (erfundene Daten)' % (label, 'ja' if USE_INDEX else 'nein', N)]
reqs, errs = [], []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'])
    ctx = b.new_context(viewport={'width': 420, 'height': 860})
    ctx.route(re.compile(r'https://musicbrainz\.org/ws/2/.*'), mb_handler)
    ctx.route(re.compile(r'https://(raw\.githubusercontent\.com|cdn\.jsdelivr\.net/gh|gibs\.earthdata\.nasa\.gov|coverartarchive\.org)/.*'), lambda r, q: r.abort())
    ctx.route(re.compile(r'https://query\.wikidata\.org/.*'), lambda r, q: reply(r, {'results': {'bindings': []}}))
    ctx.route(re.compile(r'https://geocoding-api\.open-meteo\.com/.*'), lambda r, q: reply(r, {'results': []}))
    if USE_INDEX:
        ctx.route(re.compile(r'https://raw\.githubusercontent\.com/Jolle-Seb/vinylverse/index-data/.*'), index_handler)
    pg = ctx.new_page()
    pg.on('request', lambda r: reqs.append(r.url))
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)[:140]))
    pg.on('console', lambda m: errs.append('console: ' + m.text[:140]) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    t0 = time.time()
    pg.goto(origin + '/index.html', wait_until='load', timeout=120000)
    out.append('Seite geladen (load-Ereignis): %.1f s' % (time.time() - t0))
    pg.wait_for_timeout(3000)
    nav = pg.evaluate('(()=>{const n=performance.getEntriesByType("navigation")[0];return n?[Math.round(n.domContentLoadedEventEnd),Math.round(n.loadEventEnd)]:null})()')
    out.append('Navigation (ms) DOMContentLoaded/load: %s' % nav)
    own = [u for u in reqs if u.startswith(origin)]
    js = [u for u in own if u.endswith('.js')]
    size = sum(os.path.getsize(u.replace(origin + '/', '').split('?')[0]) for u in own if os.path.isfile(u.replace(origin + '/', '').split('?')[0]))
    out.append('Anfragen beim Start: %d gesamt, %d eigene Dateien (%d JS), eigene Bytes %d' % (len(reqs), len(own), len(js), size))
    try:
        out.append('Globus geladen: %s' % pg.evaluate('typeof Globe !== "undefined"'))
        pg.wait_for_selector('#cls', timeout=60000)
        pg.click('#cls')
        pg.wait_for_selector('[data-cact=imp]', timeout=10000)
        with pg.expect_file_chooser(timeout=10000) as fc:
            pg.click('[data-cact=imp]')
        mb_times.clear()
        idx_hits.clear()
        ts = time.time()
        fc.value.set_files(csv)
        try:
            pg.wait_for_function('document.querySelector("#status").textContent.indexOf("Platten bei ihrem Heimatort")>=0', timeout=int(os.environ.get('PERF_WAIT', '240000')), polling=500)
            out.append('Import fertig nach %.1f s' % (time.time() - ts))
        except Exception as e:
            out.append('Import NICHT fertig. Status: %s' % pg.inner_text('#status')[:160])
        gaps = [round(b2 - a2, 2) for a2, b2 in zip(mb_times, mb_times[1:])]
        out.append('MusicBrainz-Anfragen (simuliert): %d | Index-Dateien abgerufen: %d' % (len(mb_times), len(idx_hits)))
        if gaps:
            out.append('Abstand zwischen Anfragen (s): min %.2f, Median %.2f, max %.2f' % (min(gaps), statistics.median(gaps), max(gaps)))
    except Exception as e:
        out.append('Import-Test nicht moeglich: %s' % str(e)[:200])
    out.append('Echte Fehler (ohne blockierte Ressourcen): %d' % len(errs))
    out.extend(errs[:8])
    b.close()
open(outpath, 'w').write('\n'.join(out) + '\n')
print('\n'.join(out))
