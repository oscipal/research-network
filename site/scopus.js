// Scopus-CSV -> Karte, vollständig im Browser. Überträgt pipeline/parse.py, b.py und data.py;
// die Tabellen regeln.json und orte.json schreibt pipeline/webdaten.py.
import { gruppiere, streue, atmer } from './netz.js';
import { abstand, ladeCampus } from './campus.js';

const na = s => s.normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase().replaceAll('-', ' ').replace(/\s+/g, ' ').trim();

export function csv(text) {
  const zeilen = []; let z = [], i = text.charCodeAt(0) === 0xfeff ? 1 : 0; const n = text.length;
  while (i < n) {
    let feld = '';
    if (text[i] === '"') {
      for (i++; ;) { let e = text.indexOf('"', i); if (e < 0) e = n; feld += text.slice(i, e); i = e + 1; if (text[i] !== '"') break; feld += '"'; i++; }
    }
    let e = i; while (e < n && text[e] !== ',' && text[e] !== '\n' && text[e] !== '\r') e++;
    z.push(feld + text.slice(i, e)); i = e;
    if (text[i] === ',') { i++; if (i >= n) z.push(''); continue; }
    if (text[i] === '\r') i++; if (text[i] === '\n') i++;
    if (z.length > 1 || z[0]) zeilen.push(z); z = [];
  }
  if (z.length) zeilen.push(z);
  const kopf = (zeilen.shift() || []).map(s => s.trim()); return { kopf, zeilen: zeilen.map(z => Object.fromEntries(kopf.map((k, i) => [k, z[i] ?? '']))) };
}

// ---------- Affiliation -> Ort und Institut
const K = [/universi|universid|universit|\buniv\b|polit[eé]c|polytechnic|\beth\b|epfl|caltech|virginia tech|\bmit\b/,
  /institut|cent(er|re|ro|rum)\b|agenc|academy|observator|administration|cnrs|inra|cesbio|council|corporation|ltd|inc\b|gmbh|service|survey|nasa|esa\b|csic|company/, /laborat|department|school/];
const TEIL = /^(college|school|faculty|department|dept|state key|key lab|laborat)/;
const STOP = new Set('university universita universitat universite universidad universidade universitaet universiteit universiti universitet universitesi univ of de del della di des du da la the and et y e at in for a an d degli studi dept department faculty school'.split(' '));
const GLEICH = { technical: 'technology', technological: 'technology', tech: 'technology', technische: 'technology', sciences: 'science', politecnico: 'polytechnic', politecnica: 'polytechnic', universitas: 'university', agricultural: 'agriculture' };
const BLEIBT = /Jet Prop|Salamanca|Shanghai Ocean|ICHARM|Parthenope|South Carolina|Oregon|Albany|Llanuras|Buenos Aires|IRHOB|South China Sea|Henan Univ|Pacific Northwest|Goddard|, Paris|Oceanographic/;
const KEINS = /^(IEEE|Independent|American (Geo|Met)|Consultant|Sigma Xi)|^Independent Research/i;

const teile = a => a.replace(/,\s*((Co\.?,? ?)?(Ltd|Inc|LLC|S\.L)\b)/g, ' $1').split(',').map(p => p.trim());
function org(a) {
  const ps = teile(a);
  for (const [i, k] of K.entries()) { const c = ps.filter(p => k.test(na(p)) && !TEIL.test(na(p))); if (c.length) return i ? c[0] : c.at(-1); }
  return ps[0];
}
const schluessel = o => [...new Set((na(o).replace(/\([^)]*\)|\b\d{4,}\b/g, '').match(/[a-z0-9]+/g) || []).map(x => GLEICH[x] || x))].filter(x => !STOP.has(x)).sort().join(' ') || na(o);

export function verorter(R, O, C) {
  const laender = Object.entries(O.laender).sort((x, y) => y[0].length - x[0].length), regeln = R.regeln.map(([name, la, lo, rx, nur, cc]) => ({ name, la, lo, rx: new RegExp(rx), nur, cc }));
  const verzeichnis = new Map();          // Land -> Ortsname -> Orte, je Land erst bei Bedarf
  const orte = cc => {
    if (!verzeichnis.has(cc)) {
      const m = new Map(); verzeichnis.set(cc, m);
      for (const z of O.orte[cc] || []) { const [name, la, lo, ew, staat, ...neben] = z.split('|'), c = { name, n: na(name), la: +la, lo: +lo, ew: +ew, staat }; for (const n of new Set([c.n, ...neben])) if (n.length > 2) { if (!m.has(n)) m.set(n, []); m.get(n).push(c); } }
    }
    return verzeichnis.get(cc);
  };
  const land = a => { const n = na(a); for (const [k, cc] of laender) if (n.endsWith(k) && (n.length === k.length || !/[a-z]/.test(n[n.length - k.length - 1]))) return cc; return null; };
  function staedte(a, cc) {          // die wahrscheinlichste zuerst, in gleich auch Orte desselben Namens
    const aus = [], st = cc === 'US' ? a.match(/\b([A-Z]{2})\b(?=[ ,\d-]*(, )?United States)/)?.[1] : null, V = orte(cc), glatt = s => s.replace(/^[ \-.]+|[ \-.]+$/g, '');
    const [ende, ...vorn] = a.split(',').map(na).reverse();          // das Land nur ohne anderen Treffer: “Cancún, México” liegt nicht in Mexiko-Stadt
    for (const p of [...vorn, ende]) if (p !== ende || !aus.length) for (const q of [p, glatt(p.replace(/\b[a-z]{0,2}\d[\w-]*\b/g, '').replace(/\b(cedex|cdx)\b.*/, ''))]) for (const r of [q, q.replace(/ (city|province|shi)$/, ''), q.replace(/\b[a-z]{2}$/, '').trim()]) {
      let l = V.get(r); if (!l || (r.length < 4 && r !== 'ulm')) continue;
      if (st) { l = l.filter(c => c.staat === st); if (!l.length) continue; }
      const wert = c => c.ew + (cc !== 'US' && c.n === r ? 1e9 : 0); aus.push({ ...l.reduce((x, y) => wert(y) > wert(x) ? y : x), gleich: l });
    }
    return aus;
  }
  function weltweit(a, cc, orte) {
    if (!cc || !C) return null; orte = [...orte, ...orte.flatMap(o => o.gleich)]; let w = C.nachName(org(a), cc, orte);
    if (!w && orte.length) for (const p of teile(a).filter(p => !TEIL.test(na(p)) && (K[0].test(na(p)) || K[1].test(na(p)))).reverse()) if (w = C.nachName(p, cc, orte, true)) break;
    return w && { name: w.name.replace(/ \([^)]*\)$/, ''), la: w.la, lo: w.lo, genau: 1, cc, ror: w.ror };
  }
  // -> { name, la, lo, genau, cc, ror?, stadt? } oder null; ror aus der weltweiten Liste, stadt nur ohne Regel und Liste
  return a => {
    const n = na(a), cc = land(a), orte = cc ? staedte(a, cc) : [], c = orte[0], r = regeln.find(r => (!cc || !r.nur || r.nur === cc) && r.rx.test(n));
    if (r) {
      if (c && abstand(r.la, r.lo, c.la, c.lo) > 45 && (!BLEIBT.test(r.name) || c.name === 'Ávila') && c.name !== 'San Román') {
        const w = weltweit(a, cc, orte.slice(0, 1)); if (w) return w;
        const name = r.name.startsWith('Zhejiang') && c.name === 'Zhoushan' ? 'Zhejiang University (Ocean College), Zhoushan'
          : r.name.replace(/, (Peking|Ottawa|Toronto|Toulouse|Brest|Roma|Perugia)$/, '').replace(/, [^,(]*$/, '').replace('CSIRO Canberra', 'CSIRO').replace('CONAE, Argentinien', 'CONAE') + ', ' + c.name;
        return { name, la: c.la, lo: c.lo, genau: 0, cc };
      }
      return { name: r.name, la: r.la, lo: r.lo, genau: 1, cc: r.cc };
    }
    if (KEINS.test(a)) return null;
    const w = weltweit(a, cc, orte); if (w) return w;
    return !c ? null : { name: org(a), la: c.la, lo: c.lo, genau: 0, cc, stadt: c.name };
  };
}

// ---------- Dateien -> Datensatz für karte.js
export async function lies(dateien, melde = () => {}) {
  melde('Reading the file …');
  const zeilen = [], gesehen = new Set();
  for (const d of dateien) {
    const { kopf, zeilen: z } = csv(await d.text());
    if (!kopf.includes('Title') || !kopf.includes('Year')) throw { text: `“${d.name}” does not look like a Scopus CSV export.` };
    if (!kopf.includes('Authors with affiliations') || !kopf.includes('Affiliations')) throw { text: `“${d.name}” has no affiliations. Please export again from Scopus as CSV and tick “Affiliations”.` };
    for (const x of z) { const k = x.EID || x.DOI || x.Title + x.Year; if (!gesehen.has(k)) { gesehen.add(k); zeilen.push(x); } }
  }
  const [C, R, O] = await Promise.all([ladeCampus(), ...['regeln', 'orte'].map(f => fetch(new URL(f + '.json', import.meta.url)).then(r => { if (!r.ok) throw { text: 'The list of places could not be loaded. Please try again.' }; return r.json(); }))]);
  return baue(zeilen, R, O, C, melde);
}

// Fügt Stücke wieder zusammen, die ein Strichpunkt innerhalb einer Klammer getrennt hat: “CESBIO (UMR 5126; CNRS, CNES), Toulouse”
const klammern = l => { const aus = []; let offen = 0; for (const t of l) { if (offen > 0) aus.push(aus.pop() + '; ' + t); else { aus.push(t); offen = 0; } offen += (t.match(/\(/g) || []).length - (t.match(/\)/g) || []).length; } return aus; };

export async function baue(zeilen, R, O, C, melde = () => {}) {
  const ort = verorter(R, O, C), atme = atmer(), roh = [], stelle = new Map(), memo = new Map(), trenne = (s, t) => s.split(t).map(x => x.trim());
  const zaehl = (m, k) => m.set(k, (m.get(k) || 0) + 1), haeufig = m => [...m].reduce((x, y) => y[1] > x[1] ? y : x)[0];
  const sid = a => {
    if (memo.has(a)) return memo.get(a);
    const p = ort(a); let i = null;
    if (p) {
      const k = p.ror ? 'W|' + p.ror : p.stadt === undefined ? 'R|' + p.name : ['F', p.cc, schluessel(p.name), K[0].test(na(p.name)) ? '' : p.stadt].join('|');
      if (!stelle.has(k)) { stelle.set(k, roh.length); roh.push({ ...p, namen: new Map(), staedte: new Map() }); }
      i = stelle.get(k); if (p.stadt !== undefined) { zaehl(roh[i].namen, p.name.replace(/^[ .]+|[ .]+$/g, '')); zaehl(roh[i].staedte, [p.stadt, p.la, p.lo].join('|')); }
    }
    memo.set(a, i); return i;
  };
  const autor = new Map(), A = [], paper = [];
  for (const [nr, x] of zeilen.entries()) {
    await atme(); if (nr % 25 === 0) melde(`Finding the institutes … ${nr.toLocaleString('en-GB')} of ${zeilen.length.toLocaleString('en-GB')} papers`, nr / zeilen.length);
    const jahr = parseInt(x.Year), voll = trenne((x['Author full names'] || '').replace(/\s*\(\d+\)/g, ''), ';'), ids = trenne(x['Author(s) ID'] || '', ';');
    let ent = x['Authors with affiliations'].split('; '), affs = trenne(x.Affiliations, '; '); const ganz = klammern(ent); if (ent.length !== voll.length && ganz.length === voll.length) { ent = ganz; affs = klammern(affs); }
    affs = [...new Set(affs.filter(Boolean))].sort((p, q) => q.length - p.length); if (!affs.length || !jahr) continue;
    const a = ent.map((e, n) => {
      const st = new Set(); let rest = e; for (const f of affs) if (rest.includes(f)) { rest = rest.replace(f, () => '\0'); const i = sid(f); if (i !== null) st.add(i); }
      const name = ent.length === voll.length ? voll[n] : e.split(',')[0], id = ent.length === voll.length && ids.length === voll.length ? ids[n] : name;
      if (!autor.has(id)) { autor.set(id, A.length); A.push(name); } return [autor.get(id), [...st]];
    });
    if (a.some(([, st]) => st.length)) paper.push({ y: jahr, t: x.Title.replace(/\s*; \[[^]*$/, ''), j: x['Source title'] || '', d: x.DOI || x.Link || '', c: parseInt(x['Cited by']) || 0, a, worte: trenne(x['Author Keywords'] || '', ';').filter(Boolean) });
  }
  if (!paper.length) throw { text: 'No institute in this file could be placed on the map.' };
  for (const s of roh) if (s.staedte.size) {
    const [st, la, lo] = haeufig(s.staedte).split('|'); s.la = +la; s.lo = +lo; s.name = haeufig(s.namen).replace(/\s+/g, ' ');
    if (!na(s.name).includes(na(st)) && s.name.length < 70) s.name += ', ' + (R.zusatz[st] || st);
  }
  // doppelte Institute zusammenlegen, englische Namen
  const nach = new Map(roh.map((s, i) => [s.name, i])), ziel = roh.map((s, i) => nach.get(R.gleich[s.name]) ?? i), neu = new Map(), S = [];
  const en = n => R.en[n] || n.replace(/, ([^,]+)$/, (_, c) => ', ' + (R.stadt[c] || c)).replace(/^(Xi'an .*), Xi'an$/, '$1');
  roh.forEach((s, i) => { if (ziel[i] === i) { neu.set(i, S.length); S.push([en(s.name), s.la, s.lo, s.genau, s.name.includes('Sewast') ? '' : s.cc]); } });
  streue(S);
  const g = gruppiere(paper);
  return { quelle: 'Scopus', gesamt: zeilen.length, S, A, P: paper.map((p, i) => [p.y, p.t, p.j, p.d, p.c, p.a.map(([n, st]) => [n, [...new Set(st.map(s => neu.get(ziel[s])))]]), g.kat[i]]), KAT: g.namen, gruppe: g.art, W: g.W };
}
