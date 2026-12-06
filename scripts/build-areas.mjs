import { spawn } from 'node:child_process';
import { Readable } from 'node:stream';
import readline from 'node:readline';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'http://ftp.musicbrainz.org/pub/musicbrainz/data/json-dumps';
const IDX = process.env.IDX_DIR || 'idx';
const OUT = process.env.OUT || 'areas-out';
const CITIES = process.env.CITIES_FILE || 'cities500.txt';
const ARTIST_FILE = process.env.ARTIST_FILE || '';
const WORK_TYPES = new Set(['City', 'Municipality', 'District']);
const PROBE_ID = 'f1571db1-c672-4a54-a2cf-aaa329f26f0b';
const t0 = Date.now();

const norm = (s) => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^the\s+/, '').replace(/[^\p{L}\p{N}]+/gu, '');

let dumpName = '';
async function openDump(name, file) {
  if (file) return { input: fs.createReadStream(file), close() {} };
  dumpName = (await (await fetch(BASE + '/LATEST')).text()).trim();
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
for (const line of fs.readFileSync(CITIES, 'utf8').split('\n')) {
  if (!line) continue;
  const c = line.split('\t');
  if (c.length < 15) continue;
  const pop = Number(c[14]) || 0, cc = c[8], lat = Number(c[4]), lng = Number(c[5]);
  for (const n of [c[1], c[2], ...String(c[3]).split(',')]) {
    if (!n) continue;
    const k = cc + '|' + norm(n);
    const old = cityMap.get(k);
    if (!old || old[0] < pop) cityMap.set(k, [pop, lat, lng]);
  }
}
console.log('Orte-Schluessel:', cityMap.size);

const reasons = {};
const why = (k) => { reasons[k] = (reasons[k] || 0) + 1; };
const samples = [];
let probe = null;
const buckets = new Map();
let seen = 0, kept = 0, diff = 0;
{
  const { input, close } = await openDump('artist', ARTIST_FILE);
  const rl = readline.createInterface({ input, crlfDelay: Infinity });
  for await (const line of rl) {
    seen++;
    if (seen % 500000 === 0) console.log(seen, 'Interpreten,', kept, 'behalten,', Math.round((Date.now() - t0) / 1000), 's');
    let a;
    if (line.includes(PROBE_ID)) { try { const p = JSON.parse(line); if (p.id === PROBE_ID) probe = { country: p.country, area: p.area, beginArea: p['begin-area'], keys: Object.keys(p) }; } catch (e) {} }
    if (!line.includes('"area":{')) { if (line.includes('"area"')) why('area-Schreibweise-anders'); continue; }
    try { a = JSON.parse(line); } catch (e) { continue; }
    if (!a.id || !ids.has(a.id)) continue;
    why('im Index mit area');
    why(a.country ? 'country-Feld vorhanden' : 'country-Feld fehlt');
    const ar = a.area, ba = a['begin-area'];
    if (!ar || !ar.name) { why('area ohne Namen'); continue; }
    why('areaTyp:' + String(ar.type));
    if (samples.length < 3) samples.push({ country: a.country, area: ar, beginArea: ba });
    if (!WORK_TYPES.has(ar.type)) continue;
    if (ar['iso-3166-1-codes'] && ar['iso-3166-1-codes'].length) { why('area ist ein Land'); continue; }
    const cc = a.country || '';
    if (!cc) { why('ohne Land'); continue; }
    const birth = ba && ba.name ? ba.name : ar.name;
    if (norm(birth) === norm(ar.name)) { why('gleich wie Geburtsort'); continue; }
    diff++;
    const g = cityMap.get(cc + '|' + norm(ar.name));
    if (!g) { why('keine Koordinaten'); continue; }
    const b = a.id.slice(0, 2);
    if (!buckets.has(b)) buckets.set(b, {});
    buckets.get(b)[a.id] = [cc, ar.name, Math.round(g[1] * 1000) / 1000, Math.round(g[2] * 1000) / 1000];
    kept++;
  }
  close();
}
console.log('Gelesen:', seen, 'Wirkungsort weicht ab:', diff, 'mit Koordinaten behalten:', kept);
console.log('Gruende:', JSON.stringify(reasons));

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'w'), { recursive: true });
let bytes = 0, maxFile = 0;
for (const [b, obj] of buckets) {
  const s = JSON.stringify(obj);
  fs.writeFileSync(path.join(OUT, 'w', b + '.json'), s);
  bytes += s.length; maxFile = Math.max(maxFile, s.length);
}
fs.writeFileSync(path.join(OUT, 'w-meta.json'), JSON.stringify({
  v: 2, updated: new Date().toISOString(), dump: dumpName || 'lokal', artistsInIndex: ids.size, differs: diff, kept,
  files: buckets.size, totalBytes: bytes, largestFileBytes: maxFile, seconds: Math.round((Date.now() - t0) / 1000),
  diag: { reasons, probe, samples }
}));
console.log('Fertig:', buckets.size, 'Dateien,', Math.round(bytes / 1024), 'KB, groesste', Math.round(maxFile / 1024), 'KB');
process.exit(0);
