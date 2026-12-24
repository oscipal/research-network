// Teilt die Paper des eigenen Exports in die Filter der Vorschau ein: node filter.mjs [Export.csv]
// Grundlage sind die Autorenstichwörter mit den Regeln eines Uploads auf der Website; WEG, LEER und DAZU sind die Ausnahmen der Vorschau.
// Schreibt die Nummer des Filters in ../site/paper.json und die Namen nach ../site/public/filter.json. Danach reduziert.py ausführen.
import { readFileSync, writeFileSync } from 'node:fs';
import { csv } from '../site/scopus.js'; import { stichwoerter, teiler, HOECHSTENS } from '../site/netz.js';

const WEG = ['Downscaling', 'Land surface model'];          // Verfahren, machen Platz für DAZU
const LEER = ['Data assimilation', 'Radio frequency interference'];          // entfallen ersatzlos; ihr Platz bleibt frei, damit die anderen ihre Farbe behalten
// Kleine Themen, die die Automatik nicht wählt: Name, Muster und Ausnahme für Titel und Stichwörter
const DAZU = [
  ['VTEC, ionosphere', /\bvtec\b|\btec\b|electron content|ionospher|plasmaspher|faraday rotation/i, /ice.?sheet/i],
  ['Solar flux, Sun effects', /solar.{0,12}(flux|radio|burst|flare|activity|observation|radiation.{0,12}seen)|space weather|\bsun\b(?!-induced)|sun-?glint|f10\.7/i, /$^/],
];

const pfad = f => new URL(`../site/${f}.json`, import.meta.url), P = JSON.parse(readFileSync(pfad('paper'), 'utf8'));
const { zeilen } = csv(readFileSync(process.argv[2] || new URL('s.csv', import.meta.url), 'utf8'));
// Zeilen ohne Affiliation lässt data.py weg; die Reihenfolge kann nach einem neuen Export abweichen, daher über DOI oder Link
const Z = zeilen.filter(z => z.Affiliations.trim()), stelle = new Map(Z.map((z, i) => [z.DOI || z.Link, i]));
if (Z.length !== P.length || P.some(p => !stelle.has(p[3]))) throw new Error('paper.json passt nicht zu diesem Export. Bitte zuerst data.py ausführen.');

const paper = Z.map(z => ({ t: z.Title.replace(/\s*; \[[^]*$/, ''), j: z['Source title'], worte: (z['Author Keywords'] || '').split(';').map(w => w.trim()).filter(Boolean) }));
const t = teiler(paper.map(p => p.t), stichwoerter(paper)), auto = t.vorschlag().filter(l => !WEG.includes(l[0])).slice(0, HOECHSTENS - DAZU.length).map(l => LEER.includes(l[0]) ? [] : l);
const kat = t.ordne(auto), namen = [...auto.map(l => l[0] ?? null), ...DAZU.map(d => d[0]), 'Other'];
paper.forEach((p, i) => { const text = [p.t, ...p.worte].join('; '), k = DAZU.findIndex(([, ja, nein]) => ja.test(text) && !nein.test(text)); if (k >= 0) kat[i] = auto.length + k; });

P.forEach(p => p[6] = kat[stelle.get(p[3])]);
writeFileSync(pfad('paper'), '[\n' + P.map(p => JSON.stringify(p)).join(',\n') + '\n]');
writeFileSync(pfad('public/filter'), JSON.stringify(namen) + '\n');
console.log(namen.map((n, k) => n && `${n}: ${kat.filter(x => x === k).length}`).filter(Boolean).join('\n'));
