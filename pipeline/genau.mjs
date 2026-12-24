// Setzt Institute, die nur auf Stadtebene liegen, mit der weltweiten Liste an ihren Standort: node genau.mjs
// Ändert ../site/public/institute.json und, wenn vorhanden, ../site/institute.json. Reihenfolge und Namen bleiben,
// daher passen die paper.json weiter dazu. Mehrfaches Ausführen ändert nichts mehr.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { abstand, campus } from '../site/campus.js';

const pfad = f => new URL(`../site/${f}.json`, import.meta.url), lies = f => JSON.parse(readFileSync(pfad(f), 'utf8'));
const MAX_KM = 40;                       // weiter weg ist es ein anderer Campus, etwa Oldenburg statt Wilhelmshaven
const NICHT = new Set(['CNRS, Paris']);  // der Sitz sagt nichts über das einzelne Institut
const LUFT = .0042;                      // Mindestabstand in Grad wie in data.py, damit sich Punkte nicht verdecken

const C = campus([lies('campus'), lies('campus-osm')]);
for (const f of ['public/institute', 'institute']) {
  if (!existsSync(pfad(f))) continue;
  const S = lies(f), neu = [];
  for (const s of S) {
    const [name, la, lo, genau, cc] = s; if (genau || !cc || NICHT.has(name)) continue;
    const stadt = [{ la, lo, name: name.split(', ').pop() }], e = C.nachName(name, cc, stadt) || C.nachName(name.replace(/, [^,]*$/, ''), cc, stadt);
    if (e && abstand(e.la, e.lo, la, lo) <= MAX_KM) { s[1] = e.la; s[2] = e.lo; s[3] = 1; neu.push(s); }
  }
  for (let runde = 0, bewegt = true; bewegt && runde < 20; runde++) {
    bewegt = false;
    for (const [n, s] of neu.entries()) for (const t of S) {
      if (s === t) continue; const c = Math.cos(s[1] * Math.PI / 180), dx = (s[2] - t[2]) * c, dy = s[1] - t[1], d = Math.hypot(dx, dy); if (d >= LUFT - 2e-4) continue;
      const w = d > 1e-6 ? Math.atan2(dy, dx) : n; s[1] = +(s[1] + (LUFT - d) * Math.sin(w)).toFixed(4); s[2] = +(s[2] + (LUFT - d) * Math.cos(w) / c).toFixed(4); bewegt = true;
    }
  }
  writeFileSync(pfad(f), '[\n' + S.map(s => JSON.stringify(s)).join(',\n') + '\n]\n');
  console.log(f, neu.length, 'neu am Standort,', S.filter(s => s[3]).length, 'von', S.length);
}
