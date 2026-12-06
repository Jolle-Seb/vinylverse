import fs from 'node:fs';
import path from 'node:path';

const IDX = process.env.IDX_DIR || 'idx';
const OUT = process.env.OUT || 'titles-out';
const SPLIT_AT = 5000;
const t0 = Date.now();

const norm = (s) => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^the\s+/, '').replace(/[^\p{L}\p{N}]+/gu, '');
const enc = (c) => (/[a-z0-9]/.test(c) ? c : c === '-' ? '-' : 'u' + c.codePointAt(0).toString(16) + '_');
const keyOf = (n, len) => {
  const ch = Array.from(n).slice(0, len);
  while (ch.length < len) ch.push('-');
  return ch.map(enc).join('');
};

const seen = new Set();
const byKey2 = new Map();
let total = 0;
for (const f of fs.readdirSync(path.join(IDX, 'a'))) {
  for (const [aid, name, albs] of JSON.parse(fs.readFileSync(path.join(IDX, 'a', f), 'utf8'))) {
    const n = albs.length;
    for (const r of albs) {
      if (seen.has(r[0])) continue;
      seen.add(r[0]);
      const k = norm(r[1]) || '-';
      const e = [r[0], r[1], r[5] || name, aid, r[2] || '', r[3] || '', r[4] || '', n, k];
      const k2 = keyOf(k, 2);
      if (!byKey2.has(k2)) byKey2.set(k2, []);
      byKey2.get(k2).push(e);
      total++;
    }
  }
}
console.log('Alben:', total, 'Gruppen:', byKey2.size, 'Sekunden:', Math.round((Date.now() - t0) / 1000));

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 't'), { recursive: true });
let files = 0, bytes = 0, maxFile = 0;
const write = (key, list) => {
  const s = JSON.stringify(list.map((e) => e.slice(0, 8)));
  fs.writeFileSync(path.join(OUT, 't', key + '.json'), s);
  files++; bytes += Buffer.byteLength(s); maxFile = Math.max(maxFile, Buffer.byteLength(s));
};
const split = [];
for (const [k2, list] of byKey2) {
  if (list.length > SPLIT_AT) {
    split.push(k2);
    const by3 = new Map();
    for (const e of list) {
      const k3 = keyOf(e[8], 3);
      if (!by3.has(k3)) by3.set(k3, []);
      by3.get(k3).push(e);
    }
    for (const [k3, l3] of by3) write(k3, l3);
  } else write(k2, list);
}
fs.writeFileSync(path.join(OUT, 't-manifest.json'), JSON.stringify({
  v: 1, updated: new Date().toISOString(), albums: total, shards: files, tsplit: split, totalBytes: bytes, largestFileBytes: maxFile,
  fields: ['rgid', 'title', 'credit', 'artistId', 'date', 'secondary', 'countries', 'artistAlbumCount'],
  seconds: Math.round((Date.now() - t0) / 1000)
}));
console.log('Fertig:', files, 'Dateien,', Math.round(bytes / 1048576), 'MB, groesste', Math.round(maxFile / 1024), 'KB, geteilt:', split.length);
process.exit(0);
