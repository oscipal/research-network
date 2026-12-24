// Teilt die Paper des eigenen Exports nach Autorenstichwörtern ein, mit denselben Regeln wie ein Upload auf der Website: node filter.mjs [Export.csv]
// Schreibt die Nummer des Filters in ../site/paper.json und die Namen nach ../site/public/filter.json. Danach reduziert.py ausführen.
import { readFileSync, writeFileSync } from 'node:fs';
import { csv } from '../site/scopus.js'; import { gruppiere } from '../site/netz.js';

const pfad = f => new URL(`../site/${f}.json`, import.meta.url), P = JSON.parse(readFileSync(pfad('paper'), 'utf8'));
const { zeilen } = csv(readFileSync(process.argv[2] || new URL('s.csv', import.meta.url), 'utf8'));
const teile = s => (s || '').split(';').map(w => w.trim()).filter(Boolean);

// Zeilen ohne Affiliation lässt data.py weg; die Reihenfolge kann nach einem neuen Export abweichen, daher über DOI oder Link
const Z = zeilen.filter(z => z.Affiliations.trim()), stelle = new Map(Z.map((z, i) => [z.DOI || z.Link, i]));
if (Z.length !== P.length || P.some(p => !stelle.has(p[3]))) throw new Error('paper.json passt nicht zu diesem Export. Bitte zuerst data.py ausführen.');
const g = gruppiere(Z.map(z => ({ t: z.Title.replace(/\s*; \[[^]*$/, ''), j: z['Source title'], worte: teile(z['Author Keywords']) })));
P.forEach(p => p[6] = g.kat[stelle.get(p[3])]);
writeFileSync(pfad('paper'), '[\n' + P.map(p => JSON.stringify(p)).join(',\n') + '\n]');
writeFileSync(pfad('public/filter'), JSON.stringify(g.namen) + '\n');
console.log(g.namen.map((n, k) => `${n}: ${g.kat.filter(x => x === k).length}`).join('\n'));
