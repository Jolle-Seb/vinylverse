const fs = require('fs');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const num = f => parseInt(f.replace(/\D/g, ''), 10) || 0;
const files = fs.readdirSync('.').filter(f => /^extras\d*\.js$/.test(f)).sort((a, b) => num(a) - num(b));
const html = fs.readFileSync('index.html', 'utf8');
const sources = [];
let m, re = /<script>([\s\S]*?)<\/script>/g, k = 0;
while ((m = re.exec(html))) {
  k++;
  sources.push({ name: 'index.html#inline' + k, code: m[1], start: html.slice(0, m.index + 8).split('\n').length });
}
files.forEach(f => sources.push({ name: f, code: fs.readFileSync(f, 'utf8'), start: 1 }));
sources.push({ name: 'sw.js', code: fs.readFileSync('sw.js', 'utf8'), start: 1 });

const NET = /fetch|mb\(|jget|geocode|wikidata|sleep|findArtist|dget|tok\(/;
const LOOPS = ['ForStatement', 'ForOfStatement', 'ForInStatement', 'WhileStatement', 'DoWhileStatement'];
const WATCH = new Set(['fetch', 'jget', 'mb', 'setTimeout', 'setInterval', 'requestAnimationFrame', 'addEventListener', 'getItem', 'setItem', 'removeItem', 'parse', 'stringify', 'querySelector', 'querySelectorAll', 'htmlElementsData', 'polygonsData', 'labelsData', 'pointOfView', 'getElementById', 'insertAdjacentHTML']);
const out = [], hostsAll = {}, readAll = {};
const rows = [], details = [];
const line = (n, c) => (c.slice(n.start, n.end).replace(/\s+/g, ' ').slice(0, 90));

for (const s of sources) {
  const r = { name: s.name, bytes: Buffer.byteLength(s.code), lines: s.code.split('\n').length, c: {}, nplus: [], win: [], fns: [], hosts: new Set(), reads: {}, writes: {}, inner: 0, mo: 0, err: '' };
  let ast;
  try { ast = parser.parse(s.code, { sourceType: 'script', allowReturnOutsideFunction: true, startLine: s.start, errorRecovery: true }); }
  catch (e) { r.err = String(e.message).slice(0, 120); rows.push(r); continue; }
  const hostFn = v => { const h = String(v).match(/https?:\/\/([a-z0-9.-]+)/gi); (h || []).forEach(x => { const d = x.replace(/https?:\/\//i, ''); r.hosts.add(d); hostsAll[d] = (hostsAll[d] || 0) + 1; }); };
  traverse(ast, {
    StringLiteral(p) { hostFn(p.node.value); },
    TemplateElement(p) { hostFn(p.node.value.raw); },
    NewExpression(p) { if (p.node.callee.name === 'MutationObserver') r.mo++; },
    CallExpression(p) {
      const c = p.node.callee; let n = c.name || (c.property && c.property.name);
      if (n && WATCH.has(n)) r.c[n] = (r.c[n] || 0) + 1;
      if (n === 'getItem' || n === 'setItem') {
        const a = p.node.arguments[0];
        const key = a && a.type === 'StringLiteral' ? a.value : a && a.name ? '$' + a.name : '?';
        const t = n === 'getItem' ? r.reads : r.writes; t[key] = (t[key] || 0) + 1;
        if (n === 'getItem') readAll[key] = (readAll[key] || new Set()).add(s.name);
      }
    },
    AssignmentExpression(p) {
      const l = p.node.left;
      if (l.type === 'MemberExpression') {
        if (l.property && l.property.name === 'innerHTML') r.inner++;
        if (l.object && l.object.name === 'window' && l.property) r.win.push(l.property.name + '@' + p.node.loc.start.line);
      }
    },
    AwaitExpression(p) {
      let q = p.parentPath, inLoop = null;
      while (q && !q.isFunction()) { if (LOOPS.includes(q.node.type)) { inLoop = q; break; } q = q.parentPath; }
      const txt = line(p.node, s.code);
      if (inLoop && NET.test(txt)) r.nplus.push(p.node.loc.start.line + ': ' + txt);
    },
    Function(p) {
      const n = p.node; let name = n.id && n.id.name;
      if (!name && p.parent.type === 'VariableDeclarator' && p.parent.id) name = p.parent.id.name;
      if (!name && p.parent.type === 'AssignmentExpression' && p.parent.left) name = p.parent.left.name || (p.parent.left.property && p.parent.left.property.name);
      const len = n.loc.end.line - n.loc.start.line + 1;
      if (len >= 45) r.fns.push([len, name || '(anonym)', n.loc.start.line, n.async ? 'async' : '']);
    }
  });
  rows.push(r);
}

const L = [];
L.push('# Analyse Grooveshelf (automatisch erzeugt, nur Code)');
L.push('Script-Tags extern: ' + (html.match(/<script src=/g) || []).length + ' | Inline: ' + k + ' | index.html: ' + Buffer.byteLength(html) + ' B');
L.push('Extras gesamt: ' + rows.filter(r => /^extras/.test(r.name)).reduce((a, r) => a + r.bytes, 0) + ' B in ' + files.length + ' Dateien');
L.push('\n## Pro Datei (B=Bytes, fetch/jget/mb=Netzaufrufe, T=setTimeout, I=setInterval, MO=MutationObserver, rAF, LS-r/w=localStorage lesen/schreiben, parse=JSON.parse, qsa=querySelectorAll, inner=innerHTML)');
rows.forEach(r => {
  const c = r.c, sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  L.push(`${r.name} B=${r.bytes} fetch=${c.fetch || 0} jget=${c.jget || 0} mb=${c.mb || 0} T=${c.setTimeout || 0} I=${c.setInterval || 0} MO=${r.mo} rAF=${c.requestAnimationFrame || 0} LSr=${sum(r.reads)} LSw=${sum(r.writes)} parse=${c.parse || 0} qsa=${c.querySelectorAll || 0} inner=${r.inner + (c.insertAdjacentHTML || 0)} globe=${(c.htmlElementsData || 0) + (c.polygonsData || 0) + (c.labelsData || 0)} pov=${c.pointOfView || 0}${r.err ? ' PARSEFEHLER ' + r.err : ''}`);
});
L.push('\n## Externe Hosts (Anzahl Fundstellen)');
Object.entries(hostsAll).sort((a, b) => b[1] - a[1]).forEach(([h, n]) => L.push(h + ' ' + n));
L.push('\n## Sequentielle Netzaufrufe in Schleifen (Kandidaten fuer viele Anfragen)');
rows.forEach(r => r.nplus.slice(0, 12).forEach(x => L.push(r.name + ':' + x)));
L.push('\n## Ueberschriebene window-Funktionen (Verkettung)');
rows.forEach(r => { if (r.win.length) L.push(r.name + ': ' + r.win.join(', ')); });
L.push('\n## Grosse Funktionen (>=45 Zeilen)');
rows.forEach(r => r.fns.sort((a, b) => b[0] - a[0]).slice(0, 8).forEach(f => L.push(`${r.name}:${f[2]} ${f[1]} ${f[0]} Zeilen ${f[3]}`)));
L.push('\n## localStorage-Schluessel, die von mehreren Dateien gelesen werden');
Object.entries(readAll).filter(([key, set]) => set.size > 1).sort((a, b) => b[1].size - a[1].size).forEach(([key, set]) => L.push(key + ' <- ' + [...set].join(', ')));
L.push('\n## Meistgelesene Schluessel je Datei (Anzahl Lesestellen)');
rows.forEach(r => { const e = Object.entries(r.reads).filter(x => x[1] > 1); if (e.length) L.push(r.name + ': ' + e.map(x => x[0] + 'x' + x[1]).join(', ')); });
fs.writeFileSync('scripts/analysis.txt', L.join('\n') + '\n');
console.log(L.length + ' Zeilen');
