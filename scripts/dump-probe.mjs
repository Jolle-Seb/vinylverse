import readline from 'node:readline';
import fs from 'node:fs';

const FOO = '67f66c07-6e61-4026-ade5-7e782fad3a5d';
const EXC = ['compilation', 'remix', 'dj-mix', 'mixtape/street', 'demo', 'spokenword', 'interview', 'audiobook', 'audio drama', 'field recording'];
const t0 = Date.now();
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

let n = 0, bad = 0, albums = 0, albumsClean = 0, withDate = 0, withTags = 0, withGenres = 0;
const prim = {}, sec = {}, keys = {};
let sample = null;
const foo = [];

for await (const line of rl) {
  if (!line) continue;
  let r;
  try { r = JSON.parse(line); } catch { bad++; continue; }
  n++;
  for (const k of Object.keys(r)) keys[k] = (keys[k] || 0) + 1;
  const p = r['primary-type'] || 'none';
  prim[p] = (prim[p] || 0) + 1;
  const s = r['secondary-types'] || [];
  for (const x of s) sec[x] = (sec[x] || 0) + 1;
  if (r['first-release-date']) withDate++;
  if ((r.tags || []).length) withTags++;
  if ((r.genres || []).length) withGenres++;
  if (p === 'Album') {
    albums++;
    if (!s.some(x => EXC.includes(String(x).toLowerCase()))) albumsClean++;
  }
  const ac = r['artist-credit'] || [];
  if (!sample && p === 'Album' && ac.length) sample = JSON.stringify(r).slice(0, 3000);
  if (ac.some(a => a.artist && a.artist.id === FOO)) {
    foo.push({ title: r.title, type: p, secondary: s, date: r['first-release-date'] || '' });
  }
}

const out = {
  dump: process.env.LATEST || '',
  sizeBytes: { releaseGroupTarXz: Number(process.env.RGSIZE) || null, releaseTarXz: Number(process.env.RSIZE) || null },
  seconds: Math.round((Date.now() - t0) / 1000),
  total: n, unparsable: bad,
  albums, albumsWithoutExcludedSecondary: albumsClean,
  withFirstReleaseDate: withDate, withTags, withGenres,
  primaryTypes: prim, secondaryTypes: sec, fieldCounts: keys,
  fooFighters: { count: foo.length, items: foo.sort((a, b) => a.date.localeCompare(b.date)) },
  sampleRecord: sample
};
fs.mkdirSync('data', { recursive: true });
fs.writeFileSync('data/probe.json', JSON.stringify(out, null, 1));
console.log('fertig', n, 'Datensaetze in', out.seconds, 's; Foo Fighters:', foo.length);
