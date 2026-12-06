import { spawn } from 'node:child_process';
import { Readable } from 'node:stream';
import readline from 'node:readline';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'http://ftp.musicbrainz.org/pub/musicbrainz/data/json-dumps';
const IDX = process.env.IDX_DIR || 'idx';
const OUT = process.env.OUT || 'orig-out';
const CITIES = process.env.CITIES_FILE || 'cities500.txt';
const ARTIST_FILE = process.env.ARTIST_FILE || '';
const PLACE_FILE = process.env.PLACE_FILE || '';
const t0 = Date.now();

const norm = (s) => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^the\s+/, '').replace(/[^\p{L}\p{N}]+/gu, '');

let dumpName = '';
async function openDump(name, file) {
  if (file) return { input: fs.createReadStream(file), close() {} };
  if (!dumpName) dumpName = (await (await fetch(BASE + '/LATEST')).text()).trim();
  const res = await fetch(`${BASE}/${dumpName}/${name}.tar.xz`);
  if (!res.ok) throw new Error(name + ' HTTP ' + res.status);
  const child = spawn('sh', ['-c', `xz -dc | tar -xO mbdump/${name}`], { stdio: ['pipe', 'pipe', 'inherit'] });
  const src = Readable.fromWeb(res.body);
  src.on('error', () => {});
  child.stdin.on('error', () => {});
  src.pipe(child.stdin);
  return { input: child.stdout, close() { try { src.destroy(); child.kill(); } catch (e) {} } };
}

const ids = new Set();
for (const f of fs.readdirSync(path.join(IDX, 'a'))) {
  for (const e of JSON.parse(fs.readFileSync(path.join(IDX, 'a', f), 'utf8'))) ids.add(e[0]);
}
console.log('Interpreten im Index:', ids.size);

const cityMap = new Map();
let cityRows = 0;
for (const line of fs.readFileSync(CITIES, 'utf8').split('\n')) {
  if (!line) continue;
  const c = line.split('\t');
  if (c.length < 15) continue;
  cityRows++;
  const pop = Number(c[14]) || 0, cc = c[8], lat = Number(c[4]), lng = Number(c[5]);
  const names = [c[1], c[2], ...String(c[3]).split(',')];
  for (const n of names) {
    if (!n) continue;
    const k = cc + '|' + norm(n);
    const old = cityMap.get(k);
    if (!old || old[0] < pop) cityMap.set(k, [pop, lat, lng]);
  }
}
console.log('Orte gelesen:', cityRows, 'Schluessel:', cityMap.size);

const buckets = new Map();
let seen = 0, kept = 0, withCity = 0, withLl = 0;
{
  const { input, close } = await openDump('artist', ARTIST_FILE);
  const rl = readline.createInterface({ input, crlfDelay: Infinity });
  for await (const line of rl) {
    seen++;
    if (seen % 500000 === 0) console.log(seen, 'Interpreten,', kept, 'behalten,', Math.round((Date.now() - t0) / 1000), 's');
    if (!line.includes('"country":"') && !line.includes('"begin-area":{') && !line.includes('"iso-3166-1-codes"')) continue;
    let a;
    try { a = JSON.parse(line); } catch (e) { continue; }
    if (!a.id || !ids.has(a.id)) continue;
    const ar = a.area, ba = a['begin-area'];
    let cc = a.country || (ar && ar['iso-3166-1-codes'] && ar['iso-3166-1-codes'][0]) || '';
    let city = '';
    if (ba && ba.name && !(ba['iso-3166-1-codes'] && ba['iso-3166-1-codes'].length) && !(ar && ba.id === ar.id)) city = ba.name;
    else if (!ba && ar && ar.type === 'City' && ar.name) city = ar.name;
    if (!cc && !city) continue;
    const row = [cc, city];
    if (city) {
      withCity++;
      const g = cc ? cityMap.get(cc + '|' + norm(city)) : null;
      if (g) { row.push(Math.round(g[1] * 1000) / 1000, Math.round(g[2] * 1000) / 1000); withLl++; }
    }
    const b = a.id.slice(0, 2);
    if (!buckets.has(b)) buckets.set(b, {});
    buckets.get(b)[a.id] = row;
    kept++;
  }
  close();
}
console.log('Interpreten gelesen:', seen, 'behalten:', kept, 'mit Stadt:', withCity, 'mit Koordinaten:', withLl);

const studios = [];
let placesSeen = 0;
{
  const { input, close } = await openDump('place', PLACE_FILE);
  const rl = readline.createInterface({ input, crlfDelay: Infinity });
  for await (const line of rl) {
    placesSeen++;
    if (!line.includes('"type":"Studio"') || !line.includes('"coordinates":{')) continue;
    let p;
    try { p = JSON.parse(line); } catch (e) { continue; }
    const c = p.coordinates;
    if (!p.name || !c || c.latitude == null || c.longitude == null) continue;
    const lat = parseFloat(c.latitude), lng = parseFloat(c.longitude);
    if (!isFinite(lat) || !isFinite(lng)) continue;
    studios.push([p.name, Math.round(lat * 10000) / 10000, Math.round(lng * 10000) / 10000]);
  }
  close();
}
console.log('Orte gelesen:', placesSeen, 'Studios mit Koordinaten:', studios.length);

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'o'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'p'), { recursive: true });
let bytes = 0, maxFile = 0;
for (const [b, obj] of buckets) {
  const s = JSON.stringify(obj);
  fs.writeFileSync(path.join(OUT, 'o', b + '.json'), s);
  bytes += s.length; maxFile = Math.max(maxFile, s.length);
}
fs.writeFileSync(path.join(OUT, 'p', 'studios.json'), JSON.stringify(studios));
fs.writeFileSync(path.join(OUT, 'o-meta.json'), JSON.stringify({
  v: 1, updated: new Date().toISOString(), dump: dumpName || 'lokal', artistsInIndex: ids.size, kept, withCity, withLl,
  files: buckets.size, totalBytes: bytes, largestFileBytes: maxFile, studios: studios.length, seconds: Math.round((Date.now() - t0) / 1000)
}));
console.log('Fertig:', buckets.size, 'Dateien,', Math.round(bytes / 1024), 'KB, groesste', Math.round(maxFile / 1024), 'KB,', studios.length, 'Studios');
process.exit(0);
