import { spawn } from 'node:child_process';
import { Readable } from 'node:stream';
import readline from 'node:readline';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'http://ftp.musicbrainz.org/pub/musicbrainz/data/json-dumps';
const OUT = process.env.OUT || 'idx-out';
const LIMIT = Number(process.env.LIMIT_LINES || 0);
const SOURCE_FILE = process.env.SOURCE_FILE || '';
const EXC = new Set(['remix', 'dj-mix', 'mixtape/street', 'demo', 'spokenword', 'interview', 'audiobook', 'audio drama', 'field recording']);
const VA = '89ad4ac3-39f7-470e-963a-56509c546377';
const SPLIT_AT = 4000;
const TOP_COUNTRY = 3000;
const TOP_GENRE = 2000;
const t0 = Date.now();

let dump = 'lokal';
let input, src = null, child = null;
if (SOURCE_FILE) {
  input = fs.createReadStream(SOURCE_FILE);
} else {
  dump = (await (await fetch(BASE + '/LATEST')).text()).trim();
  const res = await fetch(`${BASE}/${dump}/release.tar.xz`);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  child = spawn('sh', ['-c', 'xz -dc | tar -xO mbdump/release'], { stdio: ['pipe', 'pipe', 'inherit'] });
  src = Readable.fromWeb(res.body);
  src.on('error', () => {});
  child.stdin.on('error', () => {});
  src.pipe(child.stdin);
  input = child.stdout;
}

const isOriginal = (rd, frd) => {
  if (!rd || !frd) return false;
  const n = Math.min(rd.length, frd.length);
  return rd.slice(0, n) === frd.slice(0, n);
};
const creditOf = (rg, r) => {
  const ac = (rg['artist-credit'] && rg['artist-credit'].length ? rg['artist-credit'] : r['artist-credit']) || [];
  const arr = [];
  let cr = '';
  for (const a of ac) {
    cr += (a.name || (a.artist && a.artist.name) || '') + (a.joinphrase || '');
    if (a.artist && a.artist.id && !arr.some((x) => x[0] === a.artist.id)) arr.push([a.artist.id, a.artist.name || a.name || '']);
  }
  return { arr, cr };
};
const sumCounts = (l) => (l || []).reduce((s, x) => s + (Number(x.count) || 0), 0);

const rgs = new Map();
const noStatus = new Map();
let lines = 0, official = 0, nostat = 0, parseErr = 0, partial = false;
const rl = readline.createInterface({ input, crlfDelay: Infinity });
for await (const line of rl) {
  lines++;
  if (lines % 200000 === 0) console.log(lines, 'Releases,', rgs.size, 'Alben,', Math.round((Date.now() - t0) / 1000), 's');
  if (LIMIT && lines > LIMIT) { partial = true; break; }
  if (!line.includes('"primary-type":"Album"')) continue;
  if (!line.includes('"status":"Official"') && line.includes('"status":"')) continue;
  let r;
  try { r = JSON.parse(line); } catch (e) { parseErr++; continue; }
  const rg = r['release-group'];
  if (!rg || !rg.id || rg['primary-type'] !== 'Album') continue;
  const sec = rg['secondary-types'] || [];
  if (sec.some((t) => EXC.has(String(t).toLowerCase()))) continue;
  if (!r.status) {
    nostat++;
    if (noStatus.size < 50000 && !noStatus.has(rg.id)) noStatus.set(rg.id, [rg.title, creditOf(rg, r).cr]);
    continue;
  }
  if (r.status !== 'Official') continue;
  official++;
  let e = rgs.get(rg.id);
  if (!e) {
    const { arr, cr } = creditOf(rg, r);
    const gen = (rg.genres || []).slice().sort((a, b) => (b.count || 0) - (a.count || 0)).slice(0, 3).map((x) => x.name);
    e = { t: rg.title || '', ar: arr, cr, d: rg['first-release-date'] || '', s: sec.join('+'), c: [], g: gen, sc: sumCounts(rg.genres) + sumCounts(rg.tags) };
    rgs.set(rg.id, e);
  }
  if (r.country && isOriginal(r.date, e.d) && !e.c.includes(r.country)) e.c.push(r.country);
}
if (partial || SOURCE_FILE === '') {
  try { if (src) src.destroy(); if (child) child.kill(); } catch (e) {}
}
console.log('Gelesen:', lines, 'Official-Alben-Releases:', official, 'Alben:', rgs.size, 'ohne Status:', nostat);

const norm = (s) => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^the\s+/, '').replace(/[^\p{L}\p{N}]+/gu, '');
const enc = (c) => (/[a-z0-9]/.test(c) ? c : c === '-' ? '-' : 'u' + c.codePointAt(0).toString(16) + '_');
const keyOf = (n, len) => {
  const ch = Array.from(n).slice(0, len);
  while (ch.length < len) ch.push('-');
  return ch.map(enc).join('');
};

const artists = new Map();
for (const [id, e] of rgs) {
  for (const [aid, aname] of e.ar) {
    if (aid === VA) continue;
    let a = artists.get(aid);
    if (!a) { a = { n: aname, k: norm(aname) || '-', a: [] }; artists.set(aid, a); }
    const rec = [id, e.t, e.d, e.s, e.c.join(',')];
    if (e.cr && e.cr !== aname) rec.push(e.cr);
    a.a.push(rec);
  }
}
const byKey2 = new Map();
for (const [aid, a] of artists) {
  const k = keyOf(a.k, 2);
  if (!byKey2.has(k)) byKey2.set(k, []);
  byKey2.get(k).push([aid, a]);
}
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'a'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'c'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'g'), { recursive: true });
let bytes = 0, maxFile = 0, files = 0;
const write = (rel, obj) => {
  const s = JSON.stringify(obj);
  fs.writeFileSync(path.join(OUT, rel), s);
  bytes += Buffer.byteLength(s);
  maxFile = Math.max(maxFile, Buffer.byteLength(s));
  files++;
};
const shard = (key, list) => {
  list.sort((x, y) => x[1].n.localeCompare(y[1].n));
  write(`a/${key}.json`, list.map(([aid, a]) => {
    a.a.sort((x, y) => (x[2] || '9999').localeCompare(y[2] || '9999'));
    return [aid, a.n, a.a];
  }));
};
const split = [];
for (const [k2, list] of byKey2) {
  if (list.length > SPLIT_AT) {
    split.push(k2);
    const by3 = new Map();
    for (const it of list) {
      const k3 = keyOf(it[1].k, 3);
      if (!by3.has(k3)) by3.set(k3, []);
      by3.get(k3).push(it);
    }
    for (const [k3, l3] of by3) shard(k3, l3);
  } else shard(k2, list);
}

const countries = new Map();
const genres = new Map();
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';
for (const [id, e] of rgs) {
  const first = e.ar[0];
  const item = [id, e.t, e.cr || (first ? first[1] : ''), first ? first[0] : '', e.d, e.s, e.g.join('|'), e.c.join(','), e.sc];
  for (const cc of e.c) {
    if (!countries.has(cc)) countries.set(cc, []);
    countries.get(cc).push(item);
  }
  for (const g of e.g) {
    const sg = slug(g);
    if (!genres.has(sg)) genres.set(sg, { name: g, list: [] });
    genres.get(sg).list.push(item);
  }
}
const ranked = (list, n) => list.sort((x, y) => y[8] - x[8] || (x[4] || '').localeCompare(y[4] || '')).slice(0, n);
const countryList = [], genreList = [];
for (const [cc, list] of countries) {
  countryList.push([cc, list.length]);
  write(`c/${cc}.json`, ranked(list, TOP_COUNTRY));
}
for (const [sg, g] of genres) {
  if (g.list.length < 20) continue;
  genreList.push([g.name, sg, g.list.length]);
  write(`g/${sg}.json`, ranked(g.list, TOP_GENRE));
}
countryList.sort((a, b) => b[1] - a[1]);
genreList.sort((a, b) => b[2] - a[2]);

const verify = {};
for (const name of ['Foo Fighters', 'John Fogerty', 'Red Hot Chili Peppers']) {
  const k = norm(name);
  let best = null;
  for (const [, a] of artists) if (a.k === k && (!best || a.a.length > best.a.length)) best = a;
  verify[name] = best ? best.a.slice().sort((x, y) => (x[2] || '9999').localeCompare(y[2] || '9999')).map((x) => `${x[2]} ${x[1]}${x[3] ? ' [' + x[3] + ']' : ''}`) : [];
}
const noOnly = [...noStatus].filter(([id]) => !rgs.has(id));
const meta = {
  v: 1, updated: new Date().toISOString(), dump, partial, releasesRead: lines,
  albums: rgs.size, artists: artists.size, files, totalBytes: bytes, largestFileBytes: maxFile,
  noStatusReleases: nostat, noStatusAlbumsOnly: noOnly.length, parseErrors: parseErr,
  seconds: Math.round((Date.now() - t0) / 1000), split, verify,
  noStatusSample: noOnly.slice(0, 300)
};
write('meta.json', meta);
write('manifest.json', {
  v: 1, updated: meta.updated, dump, partial, albums: rgs.size, artists: artists.size, split,
  keyRule: 'name -> NFKD, remove diacritics, lowercase, remove leading "the ", keep only letters and digits; key = first 2 chars (3 if key2 in split); non a-z0-9 chars as u<hex>_, padding "-"',
  countries: countryList, genres: genreList
});
console.log('Fertig:', files, 'Dateien,', Math.round(bytes / 1048576), 'MB, groesste Datei', Math.round(maxFile / 1024), 'KB');
process.exit(0);
