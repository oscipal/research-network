// Schreibt die Autoren mit den meisten Papern für die Vorschau nach ../site/public/autoren.json: node autoren.mjs [Export.csv]
// Veröffentlicht werden nur diese wenigen Namen mit ihrer Summe, [Name, Paper], nie Autoren je Paper.
import { readFileSync, writeFileSync } from 'node:fs';
import { csv } from '../site/scopus.js';

const WIE_VIELE = 20;
const teile = s => (s || '').split(';').map(x => x.trim()), { zeilen } = csv(readFileSync(process.argv[2] || new URL('s.csv', import.meta.url), 'utf8'));
const autoren = new Map();          // Scopus-ID -> { n, namen: Schreibweise -> Häufigkeit }
for (const x of zeilen) {
  if (!x.Affiliations.trim()) continue;          // steht auch nicht auf der Karte
  const namen = teile(x['Author full names']).map(s => s.replace(/\s*\(\d+\)$/, '')), ids = teile(x['Author(s) ID']), gesehen = new Set();
  if (ids.length === namen.length) ids.forEach((id, i) => {
    if (gesehen.has(id)) return; gesehen.add(id); if (!autoren.has(id)) autoren.set(id, { n: 0, namen: new Map() });
    const a = autoren.get(id); a.n++; a.namen.set(namen[i], (a.namen.get(namen[i]) || 0) + 1);
  });
}
const name = a => [...a.namen].reduce((x, y) => y[1] > x[1] ? y : x)[0];
const l = [...autoren.values()].map(a => [name(a), a.n]).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
const oben = l.filter(([, n]) => n >= l[WIE_VIELE - 1][1]);          // bei Gleichstand am Ende kommen alle dazu
writeFileSync(new URL('../site/public/autoren.json', import.meta.url), '[\n' + oben.map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
console.log(oben.length, 'Autoren');
