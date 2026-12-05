import fs from 'node:fs';
const UA = 'VinylVerse/1.0 ( https://github.com/Jolle-Seb/vinylverse )';
const ALL = 'US GB DE FR JP CA AU SE NL IT ES BR RU NO FI DK BE AT CH PL MX AR JM KR IN ZA NZ IE PT GR TR CN CZ HU CU CO CL NG UA IL EG ID TH IS RO HR TT'.split(' ');
const CCS = (process.env.CCS ? process.env.CCS.split(',') : ALL).map(s => s.trim()).filter(Boolean);
const PAGES = Number(process.env.PAGES || 10);
const GAP = Number(process.env.GAP_MS ?? 1200);
const OUT = process.env.OUT || 'data';
const EXC = ['compilation', 'remix', 'dj-mix', 'mixtape/street', 'demo', 'spokenword', 'interview', 'audiobook', 'audio drama', 'field recording'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
let last = 0;
async function mb(path) {
  for (let a = 0; a < 6; a++) {
    const w = Math.max(0, GAP - (Date.now() - last));
    if (w) await sleep(w);
    last = Date.now();
    try {
      const r = await fetch('https://musicbrainz.org/ws/2/' + path, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
      if (r.status === 503 || r.status === 429) {
        const ra = Number(r.headers.get('retry-after')) || 0;
        await sleep(GAP ? Math.max(ra * 1000, Math.min(60000, 5000 * 2 ** a)) : 0);
        continue;
      }
      if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + path);
      return await r.json();
    } catch (e) {
      if (String(e.message).startsWith('HTTP')) throw e;
      await sleep(GAP ? Math.min(60000, 5000 * 2 ** a) : 0);
    }
  }
  throw new Error('aufgegeben: ' + path);
}
const credit = r => (r['artist-credit'] || []).map(a => a.name).join(', ');
const okRel = r => {
  const g = r['release-group'];
  if (r.status && r.status !== 'Official') return false;
  if (g) {
    if (g['primary-type'] && g['primary-type'] !== 'Album') return false;
    if ((g['secondary-types'] || []).some(t => EXC.includes(String(t).toLowerCase()))) return false;
  }
  return true;
};
const isOriginal = (rd, frd) => {
  if (!rd || !frd) return false;
  const n = Math.min(rd.length, frd.length);
  return rd.slice(0, n) === frd.slice(0, n);
};
fs.mkdirSync(OUT, { recursive: true });
const done = [];
for (const cc of CCS) {
  try {
    const q = encodeURIComponent(`country:${cc} AND status:official AND primarytype:album`);
    const raw = [];
    let total = 0;
    for (let p = 0; p < PAGES; p++) {
      const d = await mb(`release?limit=100&offset=${p * 100}&fmt=json&query=${q}`);
      total = d.count || total;
      for (const r of d.releases || []) {
        if (!okRel(r) || r.country !== cc) continue;
        const rg = r['release-group'] && r['release-group'].id;
        if (!rg) continue;
        const c0 = (r['artist-credit'] || [])[0];
        raw.push({ id: r.id, title: r.title, artist: credit(r), aid: c0 && c0.artist ? c0.artist.id : '', date: r.date || '', rg });
      }
      if ((p + 1) * 100 >= total) break;
    }
    const rgIds = [...new Set(raw.map(x => x.rg))];
    const frd = {};
    for (let i = 0; i < rgIds.length; i += 25) {
      const b = rgIds.slice(i, i + 25);
      const qq = encodeURIComponent('rgid:(' + b.join(' OR ') + ')');
      const d = await mb(`release-group?limit=100&fmt=json&query=${qq}`);
      for (const g of d['release-groups'] || []) frd[g.id] = g['first-release-date'] || '';
    }
    raw.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
    const seen = new Set(), items = [];
    for (const x of raw) {
      if (seen.has(x.rg) || !isOriginal(x.date, frd[x.rg])) continue;
      seen.add(x.rg);
      items.push([x.id, x.title, x.artist, x.aid, frd[x.rg], x.rg]);
    }
    const file = `${OUT}/${cc}.json`;
    if (items.length < 20 && fs.existsSync(file)) { console.log(cc, 'zu wenig Treffer, alte Datei bleibt'); continue; }
    fs.writeFileSync(file, JSON.stringify({ cc, updated: new Date().toISOString(), total, items }));
    done.push(cc);
    console.log(cc, items.length, 'Alben (Original im Land) aus', raw.length, 'Releases, Treffer gesamt', total);
  } catch (e) {
    console.log(cc, 'Fehler:', e.message);
  }
}
const have = fs.readdirSync(OUT).filter(f => /^[A-Z]{2}[.]json$/.test(f)).map(f => f.slice(0, 2)).sort();
fs.writeFileSync(`${OUT}/index.json`, JSON.stringify({ updated: new Date().toISOString(), countries: have }));
if (!done.length && !have.length) process.exit(1);
