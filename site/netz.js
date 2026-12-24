// Gemeinsames für eigene Daten: Einteilung der Paper nach ihren Stichwörtern, Streuung von Instituten am selben Ort.

const FUELL = new Set('a an and at by for from in of on the to using with satellite satellites mission data product products analysis study'.split(' '));
const stamm = w => { w = w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && /[^sui]s$/.test(w) ? w.slice(0, -1) : w; return w.replace(/^(.{4,}?)(ing|or)$/, '$1'); };
const worte = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
// Gleicher Schlüssel = gleiches Stichwort: ohne Mehrzahl, Bindestriche, Reihenfolge und Füllwörter wie "satellite"
const schluessel = s => { const w = worte(s), k = w.filter(x => !FUELL.has(x)); return [...new Set((k.length ? k : w).map(stamm))].sort().join(' '); };
const HOECHSTENS = 9;          // Gruppen neben Other, so viele Farben hat die Karte

// paper: [{ t: Titel, worte: [Stichwörter], j: Zeitschrift }]. Liefert Gruppennamen (null = leer, die letzte ist Other), Art und je Paper die Gruppe.
export function gruppiere(paper) {
  const memo = new Map(), key = t => { if (!memo.has(t)) memo.set(t, schluessel(t)); return memo.get(t); };
  const formen = new Map(), zaehle = t => { const k = key(t); if (!formen.has(k)) formen.set(k, new Map()); const f = formen.get(k); f.set(t, (f.get(t) || 0) + 1); };
  const mitWorten = paper.filter(p => p.worte.length).length >= .4 * paper.length, summe = k => { let n = 0; for (const v of formen.get(k)?.values() || []) n += v; return n; };
  if (mitWorten) paper.forEach(p => p.worte.forEach(zaehle));

  // Abkürzungen zur Langform: "Soil Moisture and Ocean Salinity (SMOS)" oder passende Anfangsbuchstaben
  const lang = new Map(), kurz = new Map();
  for (const [k, f] of formen) for (const t of f.keys()) {
    const m = t.match(/^(.{6,}?)\s*\(([^()\s]{2,10})\)$/); if (m) { const l = key(m[1]); lang.set(k, l); if (/[A-Z].*[A-Z]/.test(m[2])) lang.set(key(m[2]), l); if (!formen.has(l)) formen.set(l, new Map()); }
    const a = worte(t).filter(w => !/^(and|of|the|for|in)$/.test(w)); if (a.length > 2) { const s = a.map(w => w[0]).join(''), n = summe(k); if (!(kurz.get(s)?.[1] >= n)) kurz.set(s, [k, n]); }
  }
  for (const [k, f] of formen) for (const t of f.keys()) if (/^[A-Z]{3,8}s?$/.test(t) && !lang.has(k)) { const l = kurz.get(t.replace(/s$/, '').toLowerCase()); if (l && l[0] !== k) lang.set(k, l[0]); }
  const ziel = k => { for (let n = 0; n < 4 && lang.has(k) && lang.get(k) !== k; n++) k = lang.get(k); return k; };
  const alle = new Map(); for (const [k, f] of formen) { const z = ziel(k); if (!alle.has(z)) alle.set(z, new Map()); const m = alle.get(z); for (const [t, n] of f) m.set(t, (m.get(t) || 0) + n); }

  let art = 'keyword', themen = paper.map(p => [...new Set(p.worte.map(t => ziel(key(t))))].filter(Boolean)), n = new Map();
  const titel = paper.map(p => new Set(worte(p.t).map(stamm))), imTitel = (ws, i) => ws.every(x => titel[i].has(x));
  if (mitWorten) {          // ein Stichwort, das die meisten Paper haben oder im Titel nennen, trennt nichts, etwa der Suchbegriff selbst
    themen.forEach(ts => ts.forEach(t => n.set(t, (n.get(t) || 0) + 1)));
    const zuViel = new Set([...n].filter(([, z]) => z > .1 * paper.length).map(([t]) => t).filter(t => { const ws = t.split(' '); return n.get(t) > .5 * paper.length || themen.filter((ts, i) => ts.includes(t) || imTitel(ws, i)).length > .65 * paper.length; }));
    themen = themen.map(ts => ts.filter(t => !zuViel.has(t)));
  }
  if (!mitWorten || !themen.some(t => t.length)) { art = 'journal'; themen = paper.map(p => p.j ? [p.j] : []); }

  const kat = new Array(paper.length).fill(HOECHSTENS), namen = new Array(HOECHSTENS + 1).fill(null), gruppen = [];
  for (let k = 0; k < HOECHSTENS; k++) {          // jeweils das häufigste Stichwort unter den noch nicht eingeteilten Papern
    const z = new Map(); themen.forEach((ts, i) => { if (kat[i] === HOECHSTENS) ts.forEach(t => z.set(t, (z.get(t) || 0) + 1)); });
    let best = null; for (const e of z) if (!best || e[1] > best[1]) best = e; if (!best) break;
    themen.forEach((ts, i) => { if (kat[i] === HOECHSTENS && ts.includes(best[0])) kat[i] = k; });
    const name = art === 'journal' ? best[0] : [...alle.get(best[0])].reduce((x, y) => y[1] > x[1] ? y : x)[0].trim(); namen[k] = name[0].toUpperCase() + name.slice(1); gruppen.push(best[0].split(' '));
  }
  // Übrige Paper nach dem Titel, wenn er alle Wörter einer Gruppe enthält; die genaueste gewinnt
  if (art === 'keyword') paper.forEach((p, i) => { if (kat[i] !== HOECHSTENS) return; let g = -1; gruppen.forEach((ws, k) => { if (imTitel(ws, i) && (g < 0 || ws.length > gruppen[g].length)) g = k; }); if (g >= 0) kat[i] = g; });
  if (kat.includes(HOECHSTENS)) namen[HOECHSTENS] = 'Other';
  return { art, namen, kat };
}

// Institute mit denselben Koordinaten spiralförmig verteilen, damit sie sich nicht verdecken (wie pipeline/data.py)
export function streue(S) {
  const ort = new Map(); S.forEach((s, i) => { const k = s[1].toFixed(3) + ',' + s[2].toFixed(3); if (!ort.has(k)) ort.set(k, []); ort.get(k).push(i); });
  for (const l of ort.values()) if (l.length > 1) { const f = Math.cos(S[l[0]][1] * Math.PI / 180) || 1; l.forEach((i, m) => { const r = .012 * Math.sqrt(m), t = m * 2.39996; S[i][1] += r * Math.sin(t); S[i][2] += r * Math.cos(t) / f; }); }
}

// Hält die Seite bei langen Rechnungen bedienbar
export function atmer() { let t = performance.now(); return async () => { if (performance.now() - t > 40) { await new Promise(r => setTimeout(r)); t = performance.now(); } }; }
