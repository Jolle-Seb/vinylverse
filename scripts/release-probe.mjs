import { spawn } from 'node:child_process';
import { Readable } from 'node:stream';
import readline from 'node:readline';
import fs from 'node:fs';

const BASE = 'http://ftp.musicbrainz.org/pub/musicbrainz/data/json-dumps';
const MINUTES = Number(process.env.MINUTES || 20);
const TARGETS = ['Foo Fighters', 'John Fogerty', 'Red Hot Chili Peppers'];
const TARGET_RE = /"(Foo Fighters|John Fogerty|Red Hot Chili Peppers)"/;
const STATUS_RE = /"status":"(Official|Promotion|Bootleg|Pseudo-Release|Withdrawn|Expunged|Cancelled)"/;

const t0 = Date.now();
const latest = (await (await fetch(BASE + '/LATEST')).text()).trim();
const res = await fetch(`${BASE}/${latest}/release.tar.xz`);
if (!res.ok) throw new Error('HTTP ' + res.status);
const totalBytes = Number(res.headers.get('content-length') || 0);
let got = 0;

const child = spawn('sh', ['-c', 'xz -dc | tar -xO mbdump/release'], { stdio: ['pipe', 'pipe', 'inherit'] });
const src = Readable.fromWeb(res.body);
src.on('data', (c) => { got += c.length; });
src.on('error', () => {});
child.stdin.on('error', () => {});
src.pipe(child.stdin);

const rl = readline.createInterface({ input: child.stdout, crlfDelay: Infinity });
const statusCounts = { other: 0 };
const groups = Object.fromEntries(TARGETS.map((t) => [t, {}]));
let lines = 0, rgMissing = 0, schemaKeys = null, rgKeys = null, completed = true;

for await (const line of rl) {
  lines++;
  if (lines === 1) {
    try {
      const r = JSON.parse(line);
      schemaKeys = Object.keys(r);
      rgKeys = r['release-group'] ? Object.keys(r['release-group']) : null;
    } catch (e) { schemaKeys = ['parse-error']; }
  }
  const m = line.match(STATUS_RE);
  const sk = m ? m[1] : 'other';
  statusCounts[sk] = (statusCounts[sk] || 0) + 1;
  if (TARGET_RE.test(line)) {
    let r;
    try { r = JSON.parse(line); } catch (e) { continue; }
    const credit = r['artist-credit'] || [];
    const names = credit.map((a) => (a.artist && a.artist.name) || a.name);
    const target = TARGETS.find((t) => names.length === 1 && names[0] === t);
    if (target) {
      const rg = r['release-group'];
      if (!rg || !rg.id) { rgMissing++; }
      else {
        const g = groups[target][rg.id] || (groups[target][rg.id] = {
          title: rg.title, type: rg['primary-type'], secondary: rg['secondary-types'] || [],
          date: rg['first-release-date'] || '', status: {}
        });
        const st = r.status || 'none';
        g.status[st] = (g.status[st] || 0) + 1;
      }
    }
  }
  if (lines % 2000 === 0 && MINUTES > 0 && Date.now() - t0 > MINUTES * 60000) {
    completed = false;
    src.destroy();
    child.kill();
    break;
  }
}

const elapsed = Math.round((Date.now() - t0) / 1000);
const fraction = totalBytes ? got / totalBytes : 0;
const out = {
  dump: latest, minutesLimit: MINUTES, completed, elapsedSeconds: elapsed,
  releaseLines: lines, compressedBytesRead: got, compressedBytesTotal: totalBytes,
  fractionRead: Number(fraction.toFixed(4)),
  estimatedFullSeconds: fraction > 0 ? Math.round(elapsed / fraction) : null,
  statusCounts, schemaKeys, releaseGroupKeys: rgKeys, releasesWithoutReleaseGroup: rgMissing, artists: {}
};
for (const t of TARGETS) {
  const all = Object.values(groups[t]);
  const albums = all.filter((g) => g.type === 'Album');
  const official = albums.filter((g) => (g.status.Official || 0) > 0);
  const excluded = albums.filter((g) => !(g.status.Official || 0));
  const slim = (g) => ({ title: g.title, secondary: g.secondary, date: g.date, status: g.status });
  out.artists[t] = {
    releaseGroupsSeen: all.length, albumGroups: albums.length,
    albumsWithOfficialRelease: official.length, albumsWithoutOfficialRelease: excluded.length,
    official: official.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 150).map(slim),
    notOfficial: excluded.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 150).map(slim)
  };
}
fs.mkdirSync('data', { recursive: true });
fs.writeFileSync('data/probe2.json', JSON.stringify(out, null, 1));
process.exit(0);
