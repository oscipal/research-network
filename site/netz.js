// Gemeinsames für eigene Daten: Einteilung der Paper nach ihren Stichwörtern, Streuung von Instituten am selben Ort.

const FUELL = new Set('a an and at by for from in of on the to using with satellite satellites mission data product products analysis study'.split(' '));
const stamm = w => { w = w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && /[^sui]s$/.test(w) ? w.slice(0, -1) : w; return w.replace(/^(.{4,}?)(ing|or)$/, '$1'); };
const worte = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
// Gleicher Schlüssel = gleiches Stichwort: ohne Mehrzahl, Bindestriche, Reihenfolge und Füllwörter wie "satellite"
const schluessel = s => { const w = worte(s), k = w.filter(x => !FUELL.has(x)); return [...new Set((k.length ? k : w).map(stamm))].sort().join(' '); };
export const gross = t => t ? t[0].toUpperCase() + t.slice(1) : t;
export const HOECHSTENS = 9;          // Gruppen neben Other, so viele Farben hat die Karte

// Sagt bei keinem Thema etwas über den Inhalt eines Papers
const ALLGEMEIN = new Set('remote sensing;model;modeling;modelling;numerical modeling;simulation;numerical simulation;review;measurement;experiment;algorithm;method;methodology;monitoring;statistics;evaluation;validation;triple collocation;performance;application;satellite remote sensing;satellite data;satellite;satellite observations;earth observation;human;article'.split(';').map(schluessel));
// Verfahren und Geräte der Fernerkundung sagen, womit gemessen wird, nicht wofür
const GERAETE = new Set('microwave;passive microwave;active microwave;microwave radiometry;microwave radiometer;microwave remote sensing;passive microwave remote sensing;l-band;l-band radiometry;l-band radiometer;l-band microwave radiometry;c-band;x-band;p-band;radiometry;radiometer;radar;synthetic aperture radar;scatterometer;brightness temperature;microwave brightness temperature;l-band brightness temperature;retrieval;calibration;aperture synthesis;interferometry;interferometric radiometry;interferometric radiometer;imaging radiometry;inverse problems;smos;smap;aquarius;ascat;amsr-e;amsr2;amsr;modis;miras;grace;landsat;sentinel-1;sentinel-2;sentinel-3;smos-ic;esa cci;gnss-r;gldas;era5'.split(';').map(schluessel));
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
  const lang = new Map(), kurz = new Map(), stimmen = new Map(), waehle = (a, l, n) => { if (!stimmen.has(a)) stimmen.set(a, new Map()); const m = stimmen.get(a); m.set(l, (m.get(l) || 0) + n); };
  // Buchstaben einer Abkürzung der Reihe nach in der Langform, beginnend mit dem ersten Wort: verwirft "Radiometer (SMOS)"
  const passt = (kuerzel, t) => { const s = worte(t).join(' '), b = kuerzel.replace(/s$/, '').toLowerCase(); let i = 0; if (s[0] !== b[0]) return false; for (const c of b) { i = s.indexOf(c, i) + 1; if (!i) return false; } return true; };
  for (const [k, f] of [...formen]) for (const [t, n] of f) {
    const m = t.match(/^(.*?)\s*\(([^()]{2,})\)\s*(.*)$/), innen = m?.[2].trim(), aussen = m && `${m[1]} ${m[3]}`.trim();
    const paar = !m ? null : /^\S{2,10}$/.test(innen) && aussen.length > 5 ? [innen, aussen] : /^\S{2,10}$/.test(aussen) && innen.length > 5 ? [aussen, innen] : null;
    if (paar) { const l = key(paar[1]); lang.set(k, l); if (/[A-Z].*[A-Z]/.test(paar[0]) && passt(...paar)) waehle(key(paar[0]), l, n); if (!formen.has(l)) formen.set(l, new Map()); }
    const a = worte(t).filter(w => !/^(and|of|the|for|in)$/.test(w)); if (!m && a.length > 2) { const s = a.map(w => w[0]).join(''), n = summe(k); if (!(kurz.get(s)?.[1] >= n)) kurz.set(s, [k, n]); }
  }
  for (const [a, m] of stimmen) lang.set(a, [...m].reduce((x, y) => y[1] > x[1] ? y : x)[0]);
  for (const [k, f] of formen) for (const t of f.keys()) if (/^[A-Z]{3,8}s?$/.test(t) && !lang.has(k)) { const l = kurz.get(t.replace(/s$/, '').toLowerCase()); if (l && l[0] !== k) lang.set(k, l[0]); }
  const ziel = k => { for (let n = 0; n < 4 && lang.has(k) && lang.get(k) !== k; n++) k = lang.get(k); return k; };
  const nr = new Map(), alle = [], keys = [];
  for (const [k, f] of formen) { const z = ziel(k); if (!z) continue; if (!nr.has(z)) { nr.set(z, alle.length); alle.push(new Map()); keys.push([z]); } const i = nr.get(z), m = alle[i]; if (k !== z) keys[i].push(k); for (const [t, n] of f) m.set(t, (m.get(t) || 0) + n); }
  // Eigennamen wie SMOS: ihre Langform enthält oft Begriffe ("soil moisture"), die das Paper damit noch nicht zum Thema hat
  const namen = alle.map(m => gross([...m].reduce((x, y) => y[1] > x[1] ? y : x, ['', 0])[0].replace(/(.{6,}?)\s*\([^()\s]+\)\s*$/, '$1').trim())), kuerzel = namen.map(t => /^[A-Z][A-Z\d-]{2,}$/.test(t));
  const eigennamen = [...new Set(alle.flatMap((m, i) => kuerzel[i] ? [...m.keys()].map(t => worte(t.replace(/\([^()]*\)/g, ' ')).join(' ')).filter(t => t.split(' ').length > 2) : []))].sort((x, y) => y.length - x.length);
  return { art, namen, keys, kuerzel, eigennamen, je: paper.map(p => [...new Set(p.worte.map(t => nr.get(ziel(key(t)))))].filter(i => i !== undefined)) };
}

// Teilt Paper in Filter ein. titel: Titel je Paper, W: Ergebnis von stichwoerter().
export function teiler(titel, W) {
  const n = titel.length, menge = w => new Set(w.map(stamm)), T = titel.map(t => menge(worte(t))), ohne = (W.eigennamen || []).length ? titel.map((t, i) => { let s = worte(t).join(' '); const alt = s; for (const e of W.eigennamen) s = s.replaceAll(e, ' '); return s === alt ? T[i] : menge(worte(s)); }) : T, von = W.namen.map(() => []), nr = new Map(), memo = new Map();
  W.je.forEach((l, i) => l.forEach(w => von[w].push(i))); W.keys.forEach((l, w) => l.forEach(k => nr.set(k, w)));
  const nummer = wort => nr.get(W.art === 'journal' ? wort.trim().toLowerCase() : schluessel(wort)), hat = (menge, ws) => ws.every(w => menge.has(w));
  let teile; const wortweise = () => teile ||= W.art === 'journal' ? [] : W.keys.map((l, i) => (W.kuerzel?.[i] ? l.filter(k => !k.includes(' ')) : l).map(k => new Set(k.split(' '))));
  // genau: Paper mit diesem Stichwort; weit: je Paper die Zahl der Wörter, wenn alle in einem Stichwort oder im Titel stehen
  const finde = wort => {
    if (memo.has(wort)) return memo.get(wort);
    const w = nummer(wort), weit = new Uint8Array(n), r = { genau: w === undefined ? NICHTS : von[w], weit }; memo.set(wort, r); if (W.art === 'journal' && w !== undefined) return r;
    for (const k of w === undefined ? [schluessel(wort)] : W.keys[w]) {
      const ws = k.split(' ').filter(Boolean), z = Math.min(254, ws.length); if (!z) continue; const setze = i => { if (weit[i] < z) weit[i] = z; };
      wortweise().forEach((l, i) => { if (l.some(m => hat(m, ws))) von[i].forEach(setze); }); (W.kuerzel?.[w] ? T : ohne).forEach((m, i) => { if (hat(m, ws)) setze(i); });
    }
    return r;
  };
  // filter: [[Wörter]]. Erst zählt das Stichwort selbst, dann der Filter, von dem die meisten Wörter passen; bei Gleichstand gewinnt der untere
  const ordne = filter => {
    const kat = new Array(n).fill(OTHER), wert = new Uint8Array(n);
    filter.forEach((l, k) => l.forEach(w => finde(w).genau.forEach(i => { kat[i] = k; wert[i] = 255; })));
    filter.forEach((l, k) => l.forEach(w => finde(w).weit.forEach((z, i) => { if (z && z >= wert[i] && wert[i] < 255) { kat[i] = k; wert[i] = z; } }))); return kat;
  };
  // Die nützlichsten Stichwörter als Filter [[Wörter]], die häufigsten oben, damit ein Paper zu dem genaueren darunter kommt
  const vorschlag = () => {
    if (W.art === 'journal') return von.map((l, w) => [w, l.length]).sort((x, y) => y[1] - x[1]).slice(0, HOECHSTENS).map(([w]) => [W.namen[w]]);
    // Was die meisten Paper haben oder im Titel nennen, trennt nichts, etwa der Suchbegriff selbst; bei Abkürzungen wie SMOS reicht knapp die Hälfte
    const wortlisten = W.keys.map(l => l.map(k => k.split(' '))), taugt = von.map((l, w) => {
      if (W.keys[w].some(k => ALLGEMEIN.has(k) || GERAETE.has(k))) return false; if (l.length <= .1 * n) return true;
      const da = new Set(l), anteil = T.filter((m, i) => da.has(i) || wortlisten[w].some(ws => hat(m, ws))).length / n; return l.length <= .5 * n && anteil <= (/^[A-Z]{3,8}$/.test(W.namen[w]) ? .45 : .65);
    });
    // Wert: neue Paper ganz, Paper aus einem größeren Filter halb. Genauere Fassungen eines gewählten Stichworts ("soil moisture retrieval") zählen schon dort
    const wahl = [], erledigt = new Set(), gruppe = new Int32Array(n).fill(-1), in_ = (a, b) => wortlisten[a].some(x => wortlisten[b].some(y => x.length < y.length && x.every(w => y.includes(w))));
    // Ein allgemeineres Wort ("salinity") kommt zum gewählten genaueren dazu, wenn dieses die meisten Paper mit dem Wort stellt
    const zusatz = new Map(), dazu = k => wahl.find(g => { if (!in_(k, g)) return false; const alle = new Set(); W.keys.forEach((_, w) => { if (!W.kuerzel[w] && (w === k || in_(k, w))) von[w].forEach(i => alle.add(i)); }); return von[g].length >= .35 * alle.size; });
    for (;;) {
      let best = -1, bw = 0;
      von.forEach((l, w) => { if (!taugt[w] || l.length <= bw || erledigt.has(w)) return; let z = 0; for (const i of l) z += gruppe[i] < 0 ? 1 : von[gruppe[i]].length > l.length ? .5 : 0; if (z > bw && !wahl.some(g => in_(g, w))) { bw = z; best = w; } });
      if (best < 0) break; erledigt.add(best); const g = dazu(best);
      if (g !== undefined) { zusatz.set(g, [...zusatz.get(g) || [], best]); for (const i of von[best]) if (gruppe[i] < 0) gruppe[i] = g; continue; }
      if (wahl.length === HOECHSTENS) break; wahl.push(best); for (const i of von[best]) if (gruppe[i] < 0 || von[gruppe[i]].length > von[best].length) gruppe[i] = best;
    }
    // Der Name kommt vom allgemeineren Wort, wenn es mindestens halb so häufig ist
    return wahl.sort((x, y) => von[y].length - von[x].length).map(g => { const z = zusatz.get(g) || [], breit = z.find(w => von[w].length >= .5 * von[g].length); return (breit === undefined ? [g, ...z] : [breit, g, ...z.filter(w => w !== breit)]).map(w => W.namen[w]); });
  };
  return { ordne, vorschlag, nummer, treffer: wort => finde(wort).weit.reduce((s, z) => s + (z > 0), 0), anzahl: von.map(l => l.length) };
}
const mitOther = (namen, kat) => { const l = new Array(HOECHSTENS + 1).fill(null); namen.forEach((t, k) => l[k] = t); if (kat.includes(OTHER)) l[OTHER] = 'Other'; return l; };

// Einteilung frisch geladener Paper. namen: Gruppennamen (null = leer, die letzte ist Other), kat: je Paper die Gruppe
export function gruppiere(paper) {
  const titel = paper.map(p => p.t); let W = stichwoerter(paper), t = teiler(titel, W), v = t.vorschlag();
  if (!v.length && W.art === 'keyword') { W = stichwoerter(paper.map(p => ({ ...p, worte: [] }))); t = teiler(titel, W); v = t.vorschlag(); }
  const kat = t.ordne(v); return { art: W.art, W, namen: mitOther(v.map(l => l[0]), kat), kat };
}

// Datensatz mit eigenen Filtern [{ name, worte }]; null stellt die automatischen wieder her
export function filtere(d, eigen, t = teiler(d.P.map(p => p[1]), d.W || LEER)) {
  const l = eigen || t.vorschlag().map(l => ({ name: l[0], worte: l })), kat = t.ordne(l.map(f => f.worte));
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
