// Gemeinsames für eigene Daten: Einteilung der Paper nach ihren Stichwörtern, Streuung von Instituten am selben Ort.

const FUELL = new Set('a an and at by for from in of on the to using with satellite satellites mission data product products analysis study'.split(' '));
const stamm = w => { w = w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && /[^sui]s$/.test(w) ? w.slice(0, -1) : w; return w.replace(/^(.{4,}?)(ing|or)$/, '$1'); };
const worte = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
// Gleicher Schlüssel = gleiches Stichwort: ohne Mehrzahl, Bindestriche, Reihenfolge und Füllwörter wie "satellite"
const schluessel = s => { const w = worte(s), k = w.filter(x => !FUELL.has(x)); return [...new Set((k.length ? k : w).map(stamm))].sort().join(' '); };
export const gross = t => t ? t[0].toUpperCase() + t.slice(1) : t;
export const HOECHSTENS = 9;          // Gruppen neben Other, so viele Farben hat die Karte

const NICHTS = [], OTHER = HOECHSTENS;

// Stichwörter der Paper, gleichbedeutende zusammengelegt. paper: [{ t: Titel, worte: [Stichwörter], j: Zeitschrift }].
// Liefert namen und keys (alle Schlüssel) je Stichwort und in je die Stichwörter jedes Papers als Nummern. Ohne brauchbare Stichwörter stehen dort die Zeitschriften.
export function stichwoerter(paper) {
  const art = paper.filter(p => p.worte.length).length >= .4 * paper.length ? 'keyword' : 'journal';
  if (art === 'journal') {
    const nr = new Map(), namen = [], je = paper.map(p => { const k = p.j.trim().toLowerCase(); if (!k) return []; if (!nr.has(k)) { nr.set(k, namen.length); namen.push(p.j.trim()); } return [nr.get(k)]; });
    return { art, namen, keys: [...nr.keys()].map(k => [k]), je };
  }
  const memo = new Map(), key = t => { if (!memo.has(t)) memo.set(t, schluessel(t)); return memo.get(t); };
  const formen = new Map(), zaehle = t => { const k = key(t); if (!formen.has(k)) formen.set(k, new Map()); const f = formen.get(k); f.set(t, (f.get(t) || 0) + 1); };
  const summe = k => { let n = 0; for (const v of formen.get(k)?.values() || []) n += v; return n; };
  paper.forEach(p => p.worte.forEach(zaehle));

  // Abkürzungen zur Langform: "Soil Moisture and Ocean Salinity (SMOS)" oder passende Anfangsbuchstaben
  const lang = new Map(), kurz = new Map();
  for (const [k, f] of formen) for (const t of f.keys()) {
    const m = t.match(/^(.{6,}?)\s*\(([^()\s]{2,10})\)$/); if (m) { const l = key(m[1]); lang.set(k, l); if (/[A-Z].*[A-Z]/.test(m[2])) lang.set(key(m[2]), l); if (!formen.has(l)) formen.set(l, new Map()); }
    const a = worte(t).filter(w => !/^(and|of|the|for|in)$/.test(w)); if (a.length > 2) { const s = a.map(w => w[0]).join(''), n = summe(k); if (!(kurz.get(s)?.[1] >= n)) kurz.set(s, [k, n]); }
  }
  for (const [k, f] of formen) for (const t of f.keys()) if (/^[A-Z]{3,8}s?$/.test(t) && !lang.has(k)) { const l = kurz.get(t.replace(/s$/, '').toLowerCase()); if (l && l[0] !== k) lang.set(k, l[0]); }
  const ziel = k => { for (let n = 0; n < 4 && lang.has(k) && lang.get(k) !== k; n++) k = lang.get(k); return k; };
  const nr = new Map(), alle = [], keys = [];
  for (const [k, f] of formen) { const z = ziel(k); if (!z) continue; if (!nr.has(z)) { nr.set(z, alle.length); alle.push(new Map()); keys.push([z]); } const i = nr.get(z), m = alle[i]; if (k !== z) keys[i].push(k); for (const [t, n] of f) m.set(t, (m.get(t) || 0) + n); }
  return { art, namen: alle.map(m => gross([...m].reduce((x, y) => y[1] > x[1] ? y : x, ['', 0])[0].trim())), keys, je: paper.map(p => [...new Set(p.worte.map(t => nr.get(ziel(key(t)))))].filter(i => i !== undefined)) };
}

// Teilt Paper in Filter ein. titel: Titel je Paper, W: Ergebnis von stichwoerter().
export function teiler(titel, W) {
  const n = titel.length, T = titel.map(t => new Set(worte(t).map(stamm))), von = W.namen.map(() => []), nr = new Map(), memo = new Map();
  W.je.forEach((l, i) => l.forEach(w => von[w].push(i))); W.keys.forEach((l, w) => l.forEach(k => nr.set(k, w)));
  const nummer = wort => nr.get(W.art === 'journal' ? wort.trim().toLowerCase() : schluessel(wort)), hat = (menge, ws) => ws.every(w => menge.has(w));
  let teile; const wortweise = () => teile ||= W.art === 'journal' ? [] : W.keys.map(l => l.map(k => new Set(k.split(' '))));
  // genau: Paper mit diesem Stichwort; weit: je Paper die Zahl der Wörter, wenn alle in einem Stichwort oder im Titel stehen
  const finde = wort => {
    if (memo.has(wort)) return memo.get(wort);
    const w = nummer(wort), weit = new Uint8Array(n), r = { genau: w === undefined ? NICHTS : von[w], weit }; memo.set(wort, r); if (W.art === 'journal' && w !== undefined) return r;
    for (const k of w === undefined ? [schluessel(wort)] : W.keys[w]) {
      const ws = k.split(' ').filter(Boolean), z = Math.min(255, ws.length); if (!z) continue; const setze = i => { if (weit[i] < z) weit[i] = z; };
      wortweise().forEach((l, i) => { if (l.some(m => hat(m, ws))) von[i].forEach(setze); }); T.forEach((m, i) => { if (hat(m, ws)) setze(i); });
    }
    return r;
  };
  // filter: [[Wörter]]. Erst zählt das Stichwort selbst, der obere Filter zuerst; dann der Filter, von dem die meisten Wörter passen
  const ordne = filter => {
    const kat = new Array(n).fill(OTHER), wert = new Uint8Array(n);
    filter.forEach((l, k) => l.forEach(w => finde(w).genau.forEach(i => { if (kat[i] === OTHER) { kat[i] = k; wert[i] = 255; } })));
    filter.forEach((l, k) => l.forEach(w => finde(w).weit.forEach((z, i) => { if (z > wert[i]) { kat[i] = k; wert[i] = z; } }))); return kat;
  };
  // Die nützlichsten Stichwörter: jeweils das häufigste unter den noch nicht eingeteilten Papern
  const vorschlag = () => {          // was die meisten Paper haben oder im Titel nennen, trennt nichts, etwa der Suchbegriff selbst
    const zuViel = new Set(); if (W.art === 'keyword') von.forEach((l, w) => { if (l.length <= .1 * n) return; const ws = W.keys[w][0].split(' '), da = new Set(l); if (l.length > .5 * n || T.filter((m, i) => da.has(i) || hat(m, ws)).length > .65 * n) zuViel.add(w); });
    const frei = new Uint8Array(n).fill(1), aus = [];
    while (aus.length < HOECHSTENS) {
      const z = new Map(); W.je.forEach((l, i) => { if (frei[i]) l.forEach(w => { if (!zuViel.has(w)) z.set(w, (z.get(w) || 0) + 1); }); });
      let best = null; for (const e of z) if (!best || e[1] > best[1]) best = e; if (!best) break;
      von[best[0]].forEach(i => frei[i] = 0); aus.push(W.namen[best[0]]);
    }
    return aus;
  };
  return { ordne, vorschlag, nummer, anzahl: von.map(l => l.length) };
}
const mitOther = (namen, kat) => { const l = new Array(HOECHSTENS + 1).fill(null); namen.forEach((t, k) => l[k] = t); if (kat.includes(OTHER)) l[OTHER] = 'Other'; return l; };

// Einteilung frisch geladener Paper. namen: Gruppennamen (null = leer, die letzte ist Other), kat: je Paper die Gruppe
export function gruppiere(paper) {
  const titel = paper.map(p => p.t); let W = stichwoerter(paper), t = teiler(titel, W), v = t.vorschlag();
  if (!v.length && W.art === 'keyword') { W = stichwoerter(paper.map(p => ({ ...p, worte: [] }))); t = teiler(titel, W); v = t.vorschlag(); }
  const kat = t.ordne(v.map(w => [w])); return { art: W.art, W, namen: mitOther(v, kat), kat };
}

// Datensatz mit eigenen Filtern [{ name, worte }]; null stellt die automatischen wieder her
export function filtere(d, eigen, t = teiler(d.P.map(p => p[1]), d.W || LEER)) {
  const l = eigen || t.vorschlag().map(w => ({ name: w, worte: [w] })), kat = t.ordne(l.map(f => f.worte));
  return { ...d, P: d.P.map((p, i) => [...p.slice(0, 6), kat[i]]), KAT: mitOther(l.map(f => f.name), kat), gruppe: eigen ? 'topic' : d.W.art, eigen };
}
export const LEER = { art: 'keyword', namen: [], keys: [], je: [] };          // für Daten, die ohne Stichwörter abgelegt wurden

// Institute mit denselben Koordinaten spiralförmig verteilen, damit sie sich nicht verdecken (wie pipeline/data.py)
export function streue(S) {
  const ort = new Map(); S.forEach((s, i) => { const k = s[1].toFixed(3) + ',' + s[2].toFixed(3); if (!ort.has(k)) ort.set(k, []); ort.get(k).push(i); });
  for (const l of ort.values()) if (l.length > 1) { const f = Math.cos(S[l[0]][1] * Math.PI / 180) || 1; l.forEach((i, m) => { const r = .012 * Math.sqrt(m), t = m * 2.39996; S[i][1] += r * Math.sin(t); S[i][2] += r * Math.cos(t) / f; }); }
}

// Hält die Seite bei langen Rechnungen bedienbar
export function atmer() { let t = performance.now(); return async () => { if (performance.now() - t > 40) { await new Promise(r => setTimeout(r)); t = performance.now(); } }; }
