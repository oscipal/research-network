// SMOS-Kollaborationskarte. Daten: institute.json [Name,Breite,Länge,genau?,Land], autoren.json [Name],
// paper.json [Jahr,Titel,Journal,DOI,Zitate,[[Autor,[Institute]]],Filter 0-9], public/filter.json [Name je Filter, null = frei], welt.json (Natural Earth, TopoJSON)
(async () => {
const $ = i => document.getElementById(i), reduz = matchMedia('(prefers-reduced-motion:reduce)').matches;
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const nf = n => n.toLocaleString('en-GB'), pl = n => n === 1 ? '1 paper' : nf(n) + ' papers';
let S, A, P, W, F;
// ?data=local: vollständige Dateien aus dem eigenen Export neben index.html; sonst die reduzierten aus public/ (ohne Titel und Autoren)
// ?data=none: leere Karte, wenn die Vorschau ausgeschaltet ist
// ?data=own: Scopus-CSV oder OpenAlex-Suche des Besuchers, von quelle.js im Browser abgelegt
const daten = new URLSearchParams(location.search).get('data'), Q = await import('./quelle.js').catch(e => console.error(e)), eigen = daten === 'own' && await Q?.gespeichert() || null, leer = daten === 'none';
const voll = daten === 'local' || !!eigen, ordner = voll ? '' : 'public/';
try { const l = await Promise.all((eigen || leer ? ['welt'] : ['welt', ordner + 'institute', ordner + 'paper', 'public/filter', ...(voll ? ['autoren'] : [])]).map(f => fetch(f + '.json').then(r => { if (!r.ok) throw r.status; return r.json(); }))); [W, S, P, F, A] = eigen ? [l[0], eigen.S, eigen.P, eigen.KAT, eigen.A] : leer ? [l[0], [], [], [], []] : l; }
catch (e) { $('lade').textContent = 'The data could not be loaded. Please reload the page.'; return; }
if (!voll) { A = []; P = P.map(([y, kat, a]) => [y, '', '', '', 0, a.map((st, n) => [n, st]), kat]); $('suche').placeholder = 'Search institute'; $('suche').setAttribute('aria-label', 'Search institute'); }
const { stil, verbinde, kueste, filterfarben } = await import('./stil.js'); filterfarben.zeige(eigen ? eigen.farben : filterfarben.vorschau());
Q?.leiste(eigen, leer); $('export').disabled = leer; $('leer').hidden = !leer;
// Wonach die Farben einteilen: Stichwort, bei eigenen Daten auch eigene Filter (topic) oder Zeitschrift
const ART = eigen?.gruppe || 'keyword', ARTEN = { application: 'applications', topic: 'topics', keyword: 'keywords', journal: 'journals' }[ART], gross = t => t[0].toUpperCase() + t.slice(1);
$('filter').setAttribute('aria-label', 'Filter by ' + ART);
const land = new Intl.DisplayNames(['en'], { type: 'region' });

// ---------- Paper aufbereiten: Institute und Institutspaare (nur zwischen verschiedenen Autoren)
const KAT = F;
P = P.map(([y, t, j, d, c, a, kat]) => {
  const wer = new Map();
  a.forEach(([, st], n) => st.forEach(s => { if (!wer.has(s)) wer.set(s, new Set()); wer.get(s).add(n); }));
  const inst = [...wer.keys()].sort((x, y) => x - y), paare = [];
  for (let i = 0; i < inst.length; i++) for (let k = i + 1; k < inst.length; k++)
    if (new Set([...wer.get(inst[i]), ...wer.get(inst[k])]).size > 1) paare.push([inst[i], inst[k]]);
  return { y, t, j, d, c, a, kat, inst, paare };
});
const jahre = d3.range(d3.min(P, p => p.y) ?? 2000, (d3.max(P, p => p.y) ?? new Date().getFullYear()) + 1), Y0 = jahre[0], Y1 = jahre.at(-1);
const gesamt = new Float64Array(S.length);
P.forEach(p => p.inst.forEach(i => gesamt[i]++));
// Ansicht eines Autors: nur seine Paper, und Linien nur zwischen seinen Instituten (p.selbst) und denen seiner Koautoren
const vonAutor = a => P.filter(p => p.a.some(x => x[0] === a)).map(p => {
  const selbst = new Set(), andere = new Set(), paare = new Map(); p.a.forEach(([x, st]) => st.forEach(i => (x === a ? selbst : andere).add(i)));
  selbst.forEach(i => andere.forEach(j => { if (i !== j) paare.set(Math.min(i, j) * S.length + Math.max(i, j), i < j ? [i, j] : [j, i]); })); return { ...p, selbst, paare: [...paare.values()] };
});
const stationen = (p, a) => new Set(p.a.flatMap(x => x[0] === a ? x[1] : []));

// ---------- Projektion in virtuelle Koordinaten (Weltbreite 1000)
const proj = d3.geoMercator().scale(1000 / (2 * Math.PI)).translate([500, 400]).rotate([-11, 0]);
const pfad = d3.geoPath(proj), laender = topojson.feature(W, W.objects.countries);
laender.features = laender.features.filter(f => f.properties.name !== 'Antarctica');
const landPfad = new Path2D(pfad(laender)), grenzPfad = new Path2D(pfad(topojson.mesh(W, W.objects.countries, (a, b) => a !== b))),
  kuestePfad = new Path2D(pfad(topojson.mesh(W, W.objects.countries, (a, b) => a === b && a.properties.name !== 'Antarctica')));
const XY = S.map(s => proj([s[2], s[1]])), HOCH = [proj([0, 78])[1], proj([0, -57])[1]];

// ---------- Hierarchische Bündelung: jede Stufe fasst die nächstfeinere zusammen
const STUFEN = 26, ABSTAND = 24, stufen = [];
{
  let akt = S.map((_, i) => ({ m: [i], x: XY[i][0], y: XY[i][1], w: gesamt[i], top: i }));
  stufen[STUFEN] = akt;
  for (let L = STUFEN - 1; L >= -2; L--) {
    const r = ABSTAND / 2 ** (L / 2), neu = [], gitter = new Map(), fach = v => Math.floor(v / r);          // Gitter mit Maschenweite r: Nachbarn liegen in den 9 Fächern ringsum
    const rein = n => { const k = n.k = fach(n.x) * 2 ** 26 + fach(n.y), f = gitter.get(k); if (f) f.push(n); else gitter.set(k, [n]); };
    for (const c of [...akt].sort((a, b) => b.w - a.w)) {
      let best = null, bd = r;
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const n of gitter.get((fach(c.x) + i) * 2 ** 26 + fach(c.y) + j) || []) { const d = Math.hypot(n.x - c.x, n.y - c.y); if (d < bd) { bd = d; best = n; } }
      if (best) { const w = best.w + c.w; best.x = (best.x * best.w + c.x * c.w) / w; best.y = (best.y * best.w + c.y * c.w) / w; best.w = w; for (const i of c.m) best.m.push(i); const f = gitter.get(best.k); f.splice(f.indexOf(best), 1); rein(best); }
      else { const n = { ...c, m: [...c.m] }; neu.push(n); rein(n); }
    }
    stufen[L] = akt = neu;
  }
  stufen.zu = {};
  for (let L = -2; L <= STUFEN; L++) { const z = stufen.zu[L] = new Int32Array(S.length); stufen[L].forEach((c, n) => c.m.forEach(i => z[i] = n)); }
}
const stufe = k => Math.max(-2, Math.min(STUFEN, Math.floor(Math.log2(k) * 2))), gruppe = k => Math.max(-2, Math.min(STUFEN, stufe(k) + stil.buendel));          // gruppe: Bündelstufe mit der eingestellten Stärke

// ---------- Zustand
const AN_K = new Set(KAT.keys());
let person = null, basis = P;          // person: Nummer des gezeigten Autors, basis: alle Paper oder seine
let von = Y0, bis = Y1, minP = 1, namen = false, bunt = true, wahl = null, hover = null, T = d3.zoomIdentity, L = null, N = [], E = [], WE = [], aktiv = P, b = 0, h = 0, spiel = null, farben;
const cv = $('c'); let ctx = cv.getContext('2d');          // beim Export kurz durch die Bildfläche ersetzt
const radius = n => stil.punkt * (stil.gleich ? 5 : Math.min(15, 1.9 + .58 * Math.sqrt(n))), breite = n => stil.linie * Math.min(6, .5 * n ** .45);
const leseFarben = schema => { const t = el('i'); if (schema) t.style.colorScheme = schema; document.body.append(t);
  farben = Object.fromEntries(['bg', 'land', 'erde', 'wasser', 'grenzen', 'ink', 'leise', 'linien', 'schrift', 'ein', ...KAT.map((_, k) => 'k' + k)].map(n => { t.style.color = `var(--${n})`; return [n, getComputedStyle(t).color]; })); t.remove(); };

const neu = () => { rechne(); male(); };
function rechne() {           // Knoten und Kanten für Zeitraum + Zoomstufe
  const C = stufen[L], zu = stufen.zu[L], n = new Float64Array(C.length), intern = new Float64Array(C.length), K = new Map(), WK = new Map(), da = C.map(() => new Set()), kz = C.map(() => new Uint16Array(KAT.length));
  const mit = wahl?.typ === 'mit' ? wahl.a : null, M = C.length; if (mit !== null) wahl = { ...wahl, ids: [...new Set(aktiv.flatMap(p => [...stationen(p, mit)]))] };
  const ws = wahl?.typ === 'inst' ? new Set(wahl.ids) : null, heim = new Set();
  for (const p of aktiv) {
    const gk = new Set(p.inst.map(i => zu[i])); gk.forEach(c => { n[c]++; kz[c][p.kat]++; }); p.inst.forEach(i => da[zu[i]].add(i));
    const e = new Set(), we = new Set(), inn = new Set(), ko = mit !== null ? stationen(p, mit) : null; p.selbst?.forEach(i => heim.add(zu[i]));
    for (const [i, j] of p.paare) {
      const a = zu[i], c = zu[j]; if (a === c) { inn.add(a); continue; }
      const s = Math.min(a, c) * M + Math.max(a, c); e.add(s); if (ws ? ws.has(i) !== ws.has(j) : ko && (ko.has(i) && p.selbst.has(j) || ko.has(j) && p.selbst.has(i))) we.add(s);
    }
    e.forEach(s => K.set(s, (K.get(s) || 0) + 1)); we.forEach(s => WK.set(s, (WK.get(s) || 0) + 1)); inn.forEach(c => intern[c]++);
  }
  hover = null;
  N = []; C.forEach((c, i) => { if (n[i]) N.push(c.o = { c, i, n: n[i], intern: intern[i], inst: da[i], heim: heim.has(i), kz: kz[i], r: radius(n[i]), g: da[i].size > 1 }); });
  N.sort((x, y) => y.n - x.n);
  const mk = (K, ab) => [...K].filter(([, v]) => v >= ab).map(([s, v]) => ({ a: C[Math.floor(s / M)], b: C[s % M], n: v })).sort((x, y) => x.n - y.n);
  E = mk(K, minP); WE = mk(WK, 1);          // Auswahl zeigt immer alle ihre Linien
}
const sx = c => c.x * T.k + T.x, sy = c => c.y * T.k + T.y;
function bogen(e) { const x1 = sx(e.a), y1 = sy(e.a), x2 = sx(e.b), y2 = sy(e.b), d = stil.bogen ? .13 : 0; return [x1, y1, (x1 + x2) / 2 + (y2 - y1) * d * (x1 < x2 ? 1 : -1), (y1 + y2) / 2 - Math.abs(x2 - x1) * d, x2, y2]; }
const sicht = ([x1, y1, cx, cy, x2, y2]) => Math.max(x1, x2, cx) > 0 && Math.min(x1, x2, cx) < b && Math.max(y1, y2, cy) > 0 && Math.min(y1, y2, cy) < h;

let warte = 0;
const male = () => { if (!warte) warte = requestAnimationFrame(() => { warte = 0; zeichne(); }); };
function strich(l, farbe, stark) {
  ctx.strokeStyle = farbe; ctx.lineCap = 'round';
  for (const e of l) { const q = bogen(e); if (!sicht(q)) continue; const n = e.n; ctx.globalAlpha = Math.min(.85, stark * Math.min(.5, .1 + .055 * Math.sqrt(n))); ctx.lineWidth = breite(n); ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.quadraticCurveTo(q[2], q[3], q[4], q[5]); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
const gewaehlt = o => wahl && (wahl.typ === 'paar' ? wahl.a.concat(wahl.b) : wahl.ids).some(i => o.inst.has(i));
function zeichne(dpr = devicePixelRatio || 1, oben = 0, blass = true) {          // blass: bei Auswahl den Rest abschwächen
  ctx.setTransform(dpr, 0, 0, dpr, 0, oben * dpr); ctx.fillStyle = farben.wasser; ctx.fillRect(0, 0, b, h);
  ctx.save(); ctx.translate(T.x, T.y); ctx.scale(T.k, T.k); ctx.fillStyle = farben.erde; ctx.fill(landPfad); ctx.strokeStyle = farben.grenzen; ctx.lineWidth = 1 / T.k; if (stil.grenzen) ctx.stroke(grenzPfad); if (kueste()) ctx.stroke(kuestePfad); ctx.restore();
  const w = wahl && wahl.typ !== 'paar', pr = wahl && wahl.typ === 'paar';
  if (!wahl) strich(E, farben.linien, stil.linieA); if (w) strich(WE, farben.linien, 1.7 * stil.linieA);
  if (pr) { const z = stufen.zu[L], x = z[wahl.a[0]], y = z[wahl.b[0]]; if (x !== y) strich([{ a: stufen[L][x], b: stufen[L][y], n: wahl.n }], farben.ink, 2); }
  if (hover && hover.a) strich([hover], farben.ink, 2);
  const nb = new Set(); if (w) WE.forEach(e => { nb.add(e.a); nb.add(e.b); });
  ctx.textBaseline = 'middle';
  for (const o of N) {
    const x = sx(o.c), y = sy(o.c); if (x < -40 || y < -40 || x > b + 40 || y > h + 40) continue;
    ctx.globalAlpha = stil.punktA * (blass && wahl && !gewaehlt(o) && !nb.has(o.c) ? .25 : 1);
    const R = o.r + (o === hover ? 2.5 : 0); let w0 = -Math.PI / 2;          // Tortenstücke = Anteile der Filter
    if (!bunt) { ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fillStyle = farben.ein; ctx.fill(); }
    else for (let k = 0; k < KAT.length; k++) if (o.kz[k]) {
      const w1 = w0 + o.kz[k] / o.n * 2 * Math.PI; ctx.beginPath(); if (o.kz[k] < o.n) ctx.moveTo(x, y); ctx.arc(x, y, R, w0, w1); ctx.fillStyle = farben['k' + k]; ctx.fill(); w0 = w1;
    }
    if (o.heim) { ctx.beginPath(); ctx.arc(x, y, R + 3, 0, 7); ctx.strokeStyle = farben.ink; ctx.lineWidth = 2; ctx.stroke(); }          // Ring: hier arbeitet der gezeigte Autor
  }
  ctx.globalAlpha = 1; beschrifte(nb);
}
const haupt = o => { let m = -1, t = 0; for (const i of o.inst) if (gesamt[i] > m) { m = gesamt[i]; t = i; } return t; };
let schilder = new Map();   // Bündel -> Seite des zuletzt gezeigten Namens
function beschrifte(nb) {
  const voll = namen ? N.filter(o => { const x = sx(o.c), y = sy(o.c); return x > -20 && x < b + 20 && y > -20 && y < h + 20; }) : [];
  const kisten = voll.filter(o => o.r > (voll.length < 150 ? 0 : 5)).map(o => [sx(o.c) - o.r, sy(o.c) - o.r, sx(o.c) + o.r, sy(o.c) + o.r, o]);
  if (ctx.canvas === cv) kisten.push([0, 0, 62, 318, null], [0, 0, $('kopf').offsetLeft + $('kopf').offsetWidth + 6, 62, null], [b - 62, 0, b, 62, null]);          // Platz der Kartenknöpfe und der Suche
  const wert = o => gewaehlt(o) ? 1e6 : (nb.has(o.c) ? 1e4 : 0) + o.n * (schilder.has(o.c) ? 1.35 : 1);   // sichtbare Namen bleiben eher stehen
  const max = stil.menge * (b < 600 ? 7 : 16 + Math.max(0, stufe(T.k)) * 2), hh = stil.schrift * 8 / 13, neue = new Map(); let z = 0;
  ctx.textAlign = 'left'; ctx.lineJoin = 'round';
  const font = f => ctx.font = `${f ? 700 : 500} ${stil.schrift}px "Instrument Sans",sans-serif`;
  const ort = (o, br, s) => { const x = sx(o.c), y = sy(o.c), ab = o.r + 4; return [[x + ab, y], [x - ab - br, y], [x - br / 2, y + ab + hh], [x - br / 2, y - ab - hh]][s]; };
  for (const [o] of voll.map(o => [o, wert(o)]).sort((x, y) => y[1] - x[1])) {
    if (z >= max) break; if (wahl && !gewaehlt(o) && !nb.has(o.c)) continue;
    let t = S[haupt(o)][0]; if (t.length > 34) t = t.slice(0, 32).trimEnd() + '…'; if (o.g && stil.zahl) t += ' +' + (o.inst.size - 1);
    const f = wahl && gewaehlt(o); font(f); const br = ctx.measureText(t).width, vor = schilder.get(o.c), folge = [0, 1, 2, 3]; if (vor !== undefined) folge.sort((x, y) => (y === vor) - (x === vor));
    for (const s of folge) {
      const [x, y] = ort(o, br, s), k = [x - 2, y - hh, x + br + 2, y + hh]; if (k[0] < 0 || k[2] > b || k[1] < 0 || k[3] > h) continue;
      if (kisten.some(q => q[4] !== o && q[0] < k[2] && q[2] > k[0] && q[1] < k[3] && q[3] > k[1])) continue;
      kisten.push([...k, null]); neue.set(o.c, s); z++;
      ctx.lineWidth = 3.5; ctx.strokeStyle = farben.bg; ctx.strokeText(t, x, y); ctx.fillStyle = farben.schrift; ctx.fillText(t, x, y); break;
    }
  }
  schilder = neue;
}

// ---------- Zoom
const zoom = d3.zoom().clickDistance(6).on(          // bis 6 px Wackeln bleibt ein Klick ein Klick
  'zoom', e => { T = e.transform; const l = gruppe(T.k); if (l !== L) { L = l; rechne(); } male(); });
const sel = d3.select(cv).call(zoom).on('dblclick.zoom', null);
const welt = () => { const k = Math.min(b / 1000, h / (HOCH[1] - HOCH[0])) * (b < 600 ? 1.5 : 1); return d3.zoomIdentity.translate(b / 2 - (b < 600 ? 480 : 500) * k, h / 2 - (HOCH[0] + HOCH[1]) / 2 * k).scale(k); };
const flieg = (t, ms = 700) => (reduz || document.hidden ? sel : sel.transition().duration(ms)).call(zoom.transform, t);
function rahmen(ids, maxK) {
  const x = d3.extent(ids, i => XY[i][0]), y = d3.extent(ids, i => XY[i][1]), k = Math.max(welt().k, Math.min(maxK || 6000, .7 * Math.min(b / (x[1] - x[0] + 1e-9), h / (y[1] - y[0] + 1e-9))));
  flieg(d3.zoomIdentity.translate(b / 2, h / 2).scale(k).translate(-(x[0] + x[1]) / 2, -(y[0] + y[1]) / 2));
}
$('plus').onclick = () => (reduz ? sel : sel.transition().duration(250)).call(zoom.scaleBy, 2);
$('minus').onclick = () => (reduz ? sel : sel.transition().duration(250)).call(zoom.scaleBy, .5);
$('ganz').onclick = () => flieg(welt());
let erst = true;
function passt() {          // Fläche an die Größe der Karte anpassen; die ganze Welt bleibt ganz, sonst bleibt die Mitte stehen
  const bb = $('karte').clientWidth, hh = $('karte').clientHeight; if (!bb || !hh || (bb === b && hh === h)) return;
  const mitte = erst ? null : T.invert([b / 2, h / 2]), ganz = !erst && String(T) === String(welt()); b = bb; h = hh; const d = devicePixelRatio || 1; cv.width = b * d; cv.height = h * d;
  const w = welt(); zoom.extent([[0, 0], [b, h]]).scaleExtent([w.k * .8, 9000]).translateExtent([[-150, HOCH[0] - 200], [1150, HOCH[1] + 200]]);
  if (erst || ganz) { erst = false; sel.call(zoom.transform, w); } else sel.call(zoom.transform, d3.zoomIdentity.translate(b / 2, h / 2).scale(T.k).translate(-mitte[0], -mitte[1]));
}
const roK = new ResizeObserver(passt);

// ---------- Zeiger
function treffer(x, y) {
  let g = null, gd = 1e9; for (const o of N) { const d = Math.hypot(sx(o.c) - x, sy(o.c) - y); if (d < Math.max(o.r + 4, 12) && d - o.r < gd) { gd = d - o.r; g = o; } }
  if (g) return g; let best = null, bd = 1e9;
  for (const e of (!wahl ? E : wahl.typ !== 'paar' ? WE : [])) {
    const q = bogen(e); if (!sicht(q)) continue; const tol = Math.max(wahl ? 3 : 5, breite(e.n) / 2 + (wahl ? 1 : 2));
    if (x < Math.min(q[0], q[2], q[4]) - tol || x > Math.max(q[0], q[2], q[4]) + tol || y < Math.min(q[1], q[3], q[5]) - tol || y > Math.max(q[1], q[3], q[5]) + tol) continue;
    let vx = q[0], vy = q[1];
    for (let i = 1; i <= 24; i++) { const t = i / 24, u = 1 - t, nx = u * u * q[0] + 2 * u * t * q[2] + t * t * q[4], ny = u * u * q[1] + 2 * u * t * q[3] + t * t * q[5], dx = nx - vx, dy = ny - vy, f = Math.max(0, Math.min(1, ((x - vx) * dx + (y - vy) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(vx + f * dx - x, vy + f * dy - y); if (d < tol && d - Math.sqrt(e.n) < bd) { bd = d - Math.sqrt(e.n); best = e; } vx = nx; vy = ny; }
  }
  return best;
}
const punkt = k => { const i = el('i', { className: 'pkt' }); i.style.background = `var(--k${k})`; return i; };
const nameC = c => { const o = c.o, t = S[haupt(o)][0]; return o.g ? `${t} and ${o.inst.size - 1} more` : t; };
cv.addEventListener('pointermove', ev => {
  if (ev.buttons || ev.pointerType === 'touch') { $('tip').style.display = 'none'; return; }
  const n = treffer(ev.offsetX, ev.offsetY); if (n !== hover) { hover = n; male(); } cv.style.cursor = n ? 'pointer' : 'grab';
  const t = $('tip'); if (!n) { t.style.display = 'none'; return; }
  if (n.a) t.replaceChildren(el('b', { textContent: pl(n.n) + ' in common' }), nameC(n.a) + ' – ' + nameC(n.b));
  else t.replaceChildren(el('b', { textContent: nameC(n.c) }), n.g ? `${n.inst.size} institutes, ${pl(n.n)}, ${nf(n.intern)} of them with collaboration inside this cluster` : pl(n.n));
  if (n.kz) [...n.kz.keys()].filter(k => n.kz[k]).sort((x, y) => n.kz[y] - n.kz[x]).slice(0, 4).forEach(k => t.append(el('div', { className: 'tk' }, ...(bunt ? [punkt(k)] : []), `${KAT[k]}: ${n.kz[k]}`)));
  t.style.display = 'block'; t.style.left = Math.max(4, Math.min(b - t.offsetWidth - 4, ev.offsetX + 14)) + 'px'; t.style.top = (ev.offsetY + 18 + t.offsetHeight > h ? ev.offsetY - t.offsetHeight - 10 : ev.offsetY + 18) + 'px';
});
cv.addEventListener('pointerleave', () => { $('tip').style.display = 'none'; if (hover) { hover = null; male(); } });
cv.addEventListener('click', ev => { if (ev.detail > 1) return;          // zweiter Klick eines Doppelklicks
  const n = treffer(ev.offsetX, ev.offsetY); if (!n || n.c && wahl?.typ === 'inst' && wahl.ids.length === n.inst.size && wahl.ids.every(i => n.inst.has(i))) return waehle(null); const c = n.c;          // leere Stelle oder derselbe Punkt: Auswahl aufheben
  if (n.a) waehle({ typ: 'paar', a: [...n.a.o.inst], b: [...n.b.o.inst], n: n.n }); else waehle({ typ: 'inst', ids: [...n.inst] });
  if (c && (sx(c) < 30 || sx(c) > b - 30)) sel.call(zoom.translateBy, ((sx(c) < 30 ? 60 : b - 60) - sx(c)) / T.k, 0); });          // die Leiste nimmt Platz weg: Punkt in Sicht halten
cv.addEventListener('dblclick', ev => { const n = treffer(ev.offsetX, ev.offsetY); if (n && n.g) rahmen([...n.inst]); else sel.transition().duration(300).call(zoom.scaleBy, 2, [ev.offsetX, ev.offsetY]); });

// ---------- Seitenleiste
let offen = false;          // Leiste von Hand geöffnet; sonst erscheint sie nur mit einer Auswahl
function seite(an) { $('app').classList.toggle('ohneSeite', !an); $('details').setAttribute('aria-pressed', an); passt(); }
$('details').onclick = () => { offen = $('app').classList.contains('ohneSeite'); seite(offen); };
function waehle(w) { wahl = w; seite(!!w || offen); neu(); info(); }
function zeigeAutor(a) {          // null: wieder alle Paper
  stopp(); person = a; wahl = null; basis = a === null ? P : vonAutor(a); jk = proJahr(); if (eigen) eigen.autor = a ?? undefined;          // wird mit den Daten gespeichert, wenn sich die Filter ändern
  offen = a !== null; seite(offen); if (a !== null && !basis.some(p => AN_K.has(p.kat))) KAT.forEach((_, k) => AN_K.add(k)); zeit(Y0, Y1);
  const ids = a === null ? [] : [...new Set(basis.flatMap(p => p.inst))]; if (ids.length) rahmen(ids, 60); else flieg(welt());
}
// Klick auf einen Namen: in der Ansicht eines Autors die gemeinsamen Paper, sonst dessen eigene Ansicht
const geheAutor = a => { if (person === null) return zeigeAutor(a); if (a === person) return waehle(null); waehle({ typ: 'mit', a, ids: [] }); };
const zeile = (t, n, f) => { const z = el('button', { className: 'zeile' }, el('span', { textContent: t }), el('b', { textContent: n })); z.onclick = f; return z; };
function liste(titel, items, bau, start = 10) {
  const k = el('div'), m = el('button', { textContent: 'Show more' }); let z = 0; m.style.marginTop = '10px';
  const mehr = n => { items.slice(z, z + n).forEach(i => k.append(bau(i))); z += n; m.hidden = z >= items.length; }; mehr(start); m.onclick = () => mehr(30);
  return [el('h3', { textContent: titel }), k, m];
}
const paperZ = p => { const url = /^https?:/.test(p.d) ? p.d : 'https://doi.org/' + p.d; const au = p.a.slice(0, 4).map(a => A[a[0]].split(',')[0]).join(', ') + (p.a.length > 4 ? ' et al.' : '');
  return el('div', { className: 'paper' }, el('a', { href: url, target: '_blank', rel: 'noopener', textContent: p.t }), el('small', { textContent: `${au} · ${p.j}, ${p.y} · cited ${p.c === 1 ? 'once' : nf(p.c) + ' times'}` }), el('small', {}, punkt(p.kat), KAT[p.kat])); };
const sortP = l => l.slice().sort((x, y) => y.y - x.y || y.c - x.c);
const geheInst = i => { waehle({ typ: 'inst', ids: [i] }); rahmen([i], Math.max(T.k, 12)); };
const anw = ps => { const z = new Uint16Array(KAT.length); ps.forEach(p => z[p.kat]++); const b = el('div', { className: 'anteil' }), l = el('div'); [...z.keys()].filter(k => z[k]).sort((x, y) => z[y] - z[x]).forEach(k => { const i = el('i'); i.style.cssText = `flex:${z[k]};background:var(--k${k})`; b.append(i); l.append(el('div', { className: 'zeile' }, punkt(k), el('span', { textContent: KAT[k] }), el('b', { textContent: z[k] }))); }); return ps.length ? [el('h3', { textContent: gross(ARTEN) }), ...(bunt ? [b] : []), l] : []; };
// Zeile mit Balken je Jahr: wann es gemeinsame Paper gab, in den Farben der Filter
function verlauf(name, ps, f) {
  const [a, c] = d3.extent(basis, p => p.y), n = c - a + 1, B = 96, H = 22, st = B / n, z = new Map(), [y0, y1] = d3.extent(ps, p => p.y), g = sv('svg', { width: B, height: H, 'aria-hidden': true });
  ps.forEach(p => { if (!z.has(p.y)) z.set(p.y, new Uint16Array(KAT.length)); z.get(p.y)[p.kat]++; }); const max = Math.max(3, ...[...z.values()].map(v => d3.sum(v)));
  g.append(sv('rect', { x: 0, y: H - 1, width: B, height: 1, style: 'fill:var(--rand)' }));
  z.forEach((v, y) => { let yy = H - 1; const s = d3.sum(v); (bunt ? [...v] : [s]).forEach((m, k) => { if (!m) return; const h = m / max * (H - 1); yy -= h; g.append(sv('rect', { x: (y - a) * st, y: yy, width: Math.max(1.5, Math.min(st * .8, 12)), height: h, style: `fill:var(--${bunt ? 'k' + k : 'ein'})` })); }); });
  const r = el('button', { className: 'zeile verlauf' }, el('span', {}, name, el('small', { textContent: y0 === y1 ? y0 : `${y0} to ${y1}` })), g, el('b', { textContent: ps.length })); r.onclick = f; return r;
}
const sammle = (ps, f) => { const m = new Map(); ps.forEach(p => new Set(f(p)).forEach(k => m.has(k) ? m.get(k).push(p) : m.set(k, [p]))); return [...m].sort((x, y) => y[1].length - x[1].length || d3.max(y[1], p => p.y) - d3.max(x[1], p => p.y)); };
function infoAutor(zr, fl) {
  const heim = sammle(aktiv, p => p.selbst), ko = sammle(aktiv, p => p.a.map(x => x[0]).filter(a => a !== person)), pi = sammle(aktiv, p => p.paare.map(([i, j]) => p.selbst.has(i) ? p.selbst.has(j) ? [i, j] : [j] : [i]).flat()).filter(([i]) => !heim.some(h => h[0] === i)), out = [el('h2', { textContent: A[person] })], [a, c] = d3.extent(basis, p => p.y);
  if (!eigen?.nurAutor) out.push(el('div', { className: 'kn' }, el('button', { textContent: 'Show all papers', onclick: () => zeigeAutor(null) })));
  out.push(zahlen([[aktiv.length, 'papers'], [ko.length, 'co-authors'], [pi.length, 'partner institutes']]), el('p', { textContent: `Period ${zr}${fl}. Rings on the map mark the author’s own institutes, lines lead to the co-authors’. Bars show joint papers per year, ${a} to ${c}.` }));
  if (ko.length) out.push(...liste('Co-authors', ko, ([k, ps]) => verlauf(A[k], ps, () => geheAutor(k)), 10));
  if (pi.length) out.push(...liste('Partner institutes', pi, ([i, ps]) => verlauf(S[i][0], ps, () => geheInst(i)), 8));
  if (heim.length) out.push(...liste('Own institutes', heim, ([i, ps]) => verlauf(S[i][0], ps, () => geheInst(i)), 5));
  return [...out, ...anw(aktiv), ...(aktiv.length ? liste('Papers', sortP(aktiv), paperZ) : [])];
}
function infoMit(zr, fl) {
  const k = wahl.a, ps = aktiv.filter(p => p.a.some(x => x[0] === k)), wo = sammle(ps, p => stationen(p, k)), kn = el('div', { className: 'kn' }, el('button', { textContent: 'Clear selection', onclick: () => waehle(null) }));
  kn.append(el('button', { textContent: 'Show their collaborations', title: `Show the collaborations of ${A[k]}`, onclick: () => eigen?.nurAutor ? Q.autorSuche(A[k]) : zeigeAutor(k) }));
  return [el('h2', { textContent: `${A[person]} and ${A[k]}` }), el('p', { textContent: `${pl(ps.length)} in common, ${zr}${fl}` }), kn, ...(wo.length ? liste('Institutes of ' + A[k], wo, ([i, l]) => verlauf(S[i][0], l, () => geheInst(i)), 6) : []), ...anw(ps), ...(ps.length ? liste('Joint papers', sortP(ps), paperZ, 15) : [])];
}
const zahlen = l => el('div', { className: 'zahlen' }, ...l.map(([n, t]) => el('div', {}, el('b', { textContent: nf(n) }), t)));
function info() {
  const box = $('info'), zr = von === bis ? `${von}` : `${von} to ${bis}`, out = [], fl = AN_K.size < KAT.length ? ', filtered by ' + ART : '';
  if (person !== null && !wahl) out.push(...infoAutor(zr, fl));
  else if (wahl?.typ === 'mit') out.push(...infoMit(zr, fl));
  else if (!wahl) {
    const n = new Map(), k = new Map(); aktiv.forEach(p => { p.inst.forEach(i => n.set(i, (n.get(i) || 0) + 1)); p.paare.forEach(([i, j]) => { const s = i * S.length + j; k.set(s, (k.get(s) || 0) + 1); }); });
    out.push(zahlen([[aktiv.length, 'papers'], [n.size, 'institutes'], [k.size, 'links']]), el('p', { textContent: `Period ${zr}${fl}. Click a dot or line ${voll ? 'to see the papers behind it' : 'for details'}.` }));
    out.push(...liste('Institutes with the most papers', [...n].sort((x, y) => y[1] - x[1]), ([i, v]) => zeile(S[i][0], v, () => geheInst(i)), 8));
    out.push(...liste('Closest collaborations', [...k].sort((x, y) => y[1] - x[1]), ([s, v]) => { const i = Math.floor(s / S.length), j = s % S.length; return zeile(`${S[i][0]} – ${S[j][0]}`, v, () => { waehle({ typ: 'paar', a: [i], b: [j], n: v }); rahmen([i, j], 400); }); }, 8));
  } else if (wahl.typ === 'inst') {
    const ids = new Set(wahl.ids), ps = aktiv.filter(p => p.inst.some(i => ids.has(i))), pa = new Map(), au = new Map(), n = new Map();
    ps.forEach(p => { p.inst.forEach(i => ids.has(i) && n.set(i, (n.get(i) || 0) + 1)); const q = new Set(); p.paare.forEach(([i, j]) => { if (ids.has(i) !== ids.has(j)) q.add(ids.has(i) ? j : i); }); q.forEach(i => pa.set(i, (pa.get(i) || 0) + 1)); p.a.forEach(([a, st]) => { if (st.some(i => ids.has(i))) au.set(a, (au.get(a) || 0) + 1); }); });
    const s = S[wahl.ids.slice().sort((x, y) => gesamt[y] - gesamt[x])[0]];
    out.push(el('h2', { textContent: ids.size > 1 ? `${ids.size} institutes around ${s[0]}` : s[0] }));
    if (ids.size === 1) out.push(el('p', { textContent: (s[4] ? land.of(s[4]) + '. ' : '') + (s[3] ? 'Placed at the approximate site of the institute.' : 'Placed at city level.') }));
    const kn = el('div', { className: 'kn' }); if (ids.size > 1) kn.append(el('button', { textContent: 'Zoom in', onclick: () => rahmen(wahl.ids) })); kn.append(el('button', { textContent: 'Clear selection', onclick: () => waehle(null) }));
    out.push(kn, zahlen([[ps.length, 'papers'], ...(voll ? [[au.size, 'authors']] : []), [pa.size, 'partners']]), el('p', { textContent: `Period ${zr}${fl}` }), ...anw(ps));
    const so = m => [...m].sort((x, y) => y[1] - x[1]);
    if (ids.size > 1) out.push(...liste('Institutes in this selection', so(n), ([i, v]) => zeile(S[i][0], v, () => geheInst(i)), 8));
    if (pa.size) out.push(...liste('Most frequent partners', so(pa), ([i, v]) => zeile(S[i][0], v, () => geheInst(i)), 6));
    if (voll) out.push(...liste('Authors', so(au), ([a, v]) => zeile(A[a], v, () => geheAutor(a)), 6), ...liste('Papers', sortP(ps), paperZ));
  } else {
    const a = new Set(wahl.a), c = new Set(wahl.b), ps = aktiv.filter(p => p.paare.some(([i, j]) => a.has(i) && c.has(j) || a.has(j) && c.has(i))); wahl.n = ps.length || 1;
    const nm = l => { const t = S[l.slice().sort((x, y) => gesamt[y] - gesamt[x])[0]][0]; return l.length > 1 ? `${t} and ${l.length - 1} more` : t; };
    out.push(el('h2', { textContent: nm(wahl.a) + ' – ' + nm(wahl.b) }), el('p', { textContent: `${pl(ps.length)} in common, ${zr}${fl}` }), el('div', { className: 'kn' }, el('button', { textContent: 'Clear selection', onclick: () => waehle(null) })), ...anw(ps), ...(voll ? liste('Joint papers', sortP(ps), paperZ, 15) : []));
  }
  box.replaceChildren(...out);
}
// Suche
const ohne = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), SN = S.map(s => ohne(s[0])), AN = A.map(ohne), AZ = new Uint32Array(A.length); P.forEach(p => new Set(p.a.map(x => x[0])).forEach(a => AZ[a]++));
$('suche').oninput = () => {
  const q = ohne($('suche').value.trim()), r = []; if (q.length > 1) {
    SN.map((n, i) => i).filter(i => SN[i].includes(q)).sort((x, y) => gesamt[y] - gesamt[x]).slice(0, 12).forEach(i => r.push(zeile(S[i][0], gesamt[i], () => { zu(); geheInst(i); })));
    AN.map((n, i) => i).filter(i => AZ[i] && q.split(/[\s,.]+/).every(w => AN[i].includes(w))).sort((x, y) => AZ[y] - AZ[x]).slice(0, 8).forEach(a => r.push(zeile(`${A[a]} (author)`, pl(AZ[a]), () => { zu(); if (eigen?.nurAutor) geheAutor(a); else if (a !== person) zeigeAutor(a); })));
    if (!r.length) r.push(el('p', { textContent: 'No match', style: 'padding:8px' }));
  } $('treffer').replaceChildren(...r);
};
const zu = () => { $('treffer').replaceChildren(); $('suche').value = ''; };
addEventListener('pointerdown', e => { if (!$('suchbox').contains(e.target)) $('treffer').replaceChildren(); });
addEventListener('keydown', e => { if (e.key === 'Escape') { zu(); if (wahl) waehle(null); } });

// ---------- Zeitachse
for (const y of jahre) { $('von').append(new Option(y, y)); $('bis').append(new Option(y, y)); }
const proJahr = () => d3.rollup(basis, v => { const z = new Uint16Array(KAT.length); v.forEach(p => z[p.kat]++); return z; }, p => p.y); let jk = proJahr();
KAT.forEach((t, k) => { const c = el('button', { id: 'kat' + k }, punkt(k), el('span', { textContent: t, title: t || '' }), el('b')); c.hidden = !t; c.style.setProperty('--f', `var(--k${k})`); $('filter').append(c);
  c.onclick = () => { if (AN_K.size === KAT.length) { AN_K.clear(); AN_K.add(k); } else if (AN_K.has(k)) { AN_K.delete(k); } else AN_K.add(k);
    if (!AN_K.size || KAT.every((t, i) => !t || AN_K.has(i))) KAT.forEach((_, i) => AN_K.add(i));          // die letzte abgewählt oder alle benannten an: wieder alle
    zeit(von, bis); }; });
function chips() { const z = new Uint16Array(KAT.length); basis.forEach(p => { if (p.y >= von && p.y <= bis) z[p.kat]++; }); KAT.forEach((_, k) => { const c = $('kat' + k); c.setAttribute('aria-pressed', AN_K.has(k)); c.lastChild.textContent = z[k]; }); }
function zeit(a, c) { von = Math.min(a, c); bis = Math.max(a, c); aktiv = basis.filter(p => p.y >= von && p.y <= bis && AN_K.has(p.kat)); chips(); $('von').value = von; $('bis').value = bis; $('tip').style.display = 'none'; neu(); info(); achse(); }
const ax = $('achse'), ns = 'http://www.w3.org/2000/svg', sv = (t, a) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
let xb, balken = [], strichZ, knoepfe = [];
function achsePos() {      // Regler und Helligkeit der Balken
  if (!xb || !strichZ) return; const w = ax.clientWidth, st = xb.step(), x1 = (von - Y0) * st, x2 = (bis - Y0) * st + xb.bandwidth();
  strichZ.setAttribute('x1', x1); strichZ.setAttribute('x2', x2); [x1, x2].forEach((x, i) => knoepfe[i].setAttribute('cx', Math.max(6, Math.min(w - 6, x))));
  balken.forEach((g, i) => { const y = Y0 + i; g.style.opacity = y >= von && y <= bis ? 1 : .22; });
}
function achse() {
  const w = ax.clientWidth, H = 92, u = 70; if (!w) return; xb = d3.scaleBand(jahre, [0, w]).paddingInner(.14); balken = []; const o = [], bw = xb.bandwidth(), nur = bw < 40 ? Math.ceil(36 / bw) : 1;
  const maxJ = Math.max(1, d3.max(jahre, y => d3.sum(jk.get(y) || [], (v, k) => AN_K.has(k) ? v : 0)));
  for (const y of jahre) { const z = jk.get(y) || [], n = d3.sum(z, (v, k) => AN_K.has(k) ? v : 0);
    let yy = u; const hh = n / maxJ * (u - 18), g = sv('g', {});
    if (!bunt) g.append(sv('rect', { x: xb(y), y: u - hh, width: bw, height: hh, style: 'fill:var(--ein)' }));
    else z.forEach((v, k) => { if (!v || !AN_K.has(k)) return; const hk = v / maxJ * (u - 18); yy -= hk; g.append(sv('rect', { x: xb(y), y: yy, width: bw, height: hk, style: `fill:var(--k${k})` })); });
    const t = sv('title', {}); t.textContent = `${y}: ${pl(n)}` + [...z].map((v, k) => v && AN_K.has(k) ? `\n${KAT[k]}: ${v}` : '').join(''); g.append(t); o.push(g); balken.push(g);
    if (bw > 24 && n) { const z = sv('text', { x: xb(y) + bw / 2, y: u - hh - 5 }); z.textContent = n; o.push(z); }
    if ((y - Y0) % nur === 0) { const z = sv('text', { x: xb(y) + bw / 2, y: H - 5 }); z.textContent = nur > 1 && bw < 14 ? "'" + String(y).slice(2) : y; o.push(z); } }
  strichZ = sv('line', { y1: u + 1.5, y2: u + 1.5, style: 'stroke:var(--ink);stroke-width:3' }); knoepfe = [0, 1].map(() => sv('circle', { cy: u + 1.5, r: 6, style: 'fill:var(--ink);stroke:var(--bg);stroke-width:2' }));
  o.push(strichZ, ...knoepfe);
  ax.replaceChildren(...o); achsePos();
}
const jahrBei = ev => jahre[Math.max(0, Math.min(jahre.length - 1, Math.floor((ev.clientX - ax.getBoundingClientRect().left) / ax.clientWidth * jahre.length)))];
let zieh = null;
ax.onpointerdown = ev => { stopp(); ax.setPointerCapture(ev.pointerId); const x = ev.clientX - ax.getBoundingClientRect().left, d1 = Math.abs(x - xb(von)), d2 = Math.abs(x - xb(bis) - xb.bandwidth()), y = jahrBei(ev); zieh = Math.min(d1, d2) < 14 ? (d1 < d2 ? bis : von) : y; if (Math.min(d1, d2) >= 14) zeit(y, y); };
ax.onpointermove = ev => { if (zieh === null) return; const y = jahrBei(ev), n = [Math.min(y, zieh), Math.max(y, zieh)]; if (n[0] !== von || n[1] !== bis) zeit(...n); };
ax.onpointerup = ax.onpointercancel = () => zieh = null;
$('von').onchange = $('bis').onchange = () => { stopp(); zeit(+$('von').value, +$('bis').value); };
$('alles').onclick = () => { stopp(); zeit(Y0, Y1); };
const setzeNamen = an => { namen = an; $('namen').setAttribute('aria-pressed', an); male(); };
$('namen').onclick = () => { setzeNamen(!namen); einstellung.frisch(); };
const frisch = () => { leseFarben(); L = gruppe(T.k); legende(); neu(); info(); };
const einstellung = verbinde($('stil'), { bunt: () => bunt, namen: () => namen, setzeNamen, neu: frisch });
function farbig(an) {          // Farben je Anwendung oder alles in neutraler Farbe; der Filter gilt in beiden Fällen
  bunt = an; $('app').classList.toggle('einfarbig', !an); $('bunt').setAttribute('aria-pressed', an); legende(); einstellung.zu();
}
$('bunt').title = `Colour by ${ART} or use a neutral colour`; $('bunt').setAttribute('aria-label', 'Colour by ' + ART); $('bunt').onclick = () => { farbig(!bunt); male(); info(); achse(); };
const knopf = an => { const p = $('play'); p.classList.toggle('laeuft', an); p.title = an ? 'Pause' : 'Play'; p.setAttribute('aria-label', p.title); };
const takt = () => 1500 / +$('tempo').value;          // Millisekunden pro Jahr
function stopp() { clearTimeout(spiel); spiel = null; knopf(false); }
$('play').onclick = () => {
  if (spiel) return stopp(); const kum = () => $('modus').value === 'kum'; knopf(true);
  const s0 = kum() && von < Y1 ? von : Y0; let pause = 0;
  if (bis >= Y1) { zeit(s0, s0); pause = takt(); } else if (!kum() && von !== bis) { zeit(bis, bis); pause = takt(); }
  const weiter = () => { if (bis >= Y1) return stopp(); const t = takt(); zeit(kum() ? von : bis + 1, bis + 1); spiel = setTimeout(weiter, t); };
  spiel = setTimeout(weiter, pause);
};
$('tempo').onchange = () => { try { localStorage.setItem('smos-tempo', $('tempo').value); } catch (e) {} };
try { const t = localStorage.getItem('smos-tempo'); if (t && [...$('tempo').options].some(o => o.value === t)) $('tempo').value = t; } catch (e) {}
$('modus').onchange = () => { stopp(); if ($('modus').value === 'jahr') zeit(bis, bis); else zeit(Y0, bis); };
const roA = new ResizeObserver(achse);

// Filter bearbeiten: bei eigenen Daten ganz, sonst nur die Farben
$('filter-knopf').hidden = leer;
$('filter-knopf').onclick = async () => {
  const k = $('filter-knopf'); k.disabled = true;
  try { const D = await import('./filter.js'); if (eigen) D.bearbeite(eigen); else D.faerbe(KAT, KAT.map((_, i) => d3.sum(P, p => p.kat === i)), frisch); } catch (e) { console.error(e); } k.disabled = false;
};

// ---------- Export: friert den Stand der Karte ein; export.js wird erst beim Öffnen geladen
function aufnahme() {
  const z = { T, L, b, h, wahl, namen, minP, bunt, kat: new Set([...AN_K].filter(k => KAT[k])), von, bis }; let sch = new Map();
  const maleIn = (ziel, a, c, schema, dpr, oben, blass, farbe) => {          // ein Zeitraum auf eine fremde Fläche, die Seite bleibt unverändert
    const alt = { ctx, T, L, b, h, wahl, namen, minP, bunt, aktiv, hover, schilder, farben, N, E, WE };
    try {
      ({ T, L, b, h, wahl, namen, minP } = z); bunt = farbe; ctx = ziel; schilder = sch; leseFarben(schema);
      aktiv = basis.filter(p => p.y >= a && p.y <= c && z.kat.has(p.kat)); rechne(); zeichne(dpr, oben, blass); sch = schilder;
    } finally { ({ ctx, T, L, b, h, wahl, namen, minP, bunt, aktiv, hover, schilder, farben, N, E, WE } = alt); N.forEach(o => o.c.o = o); }
  };
  const farbenFuer = schema => { const alt = farben; leseFarben(schema); const f = farben; farben = alt; return f; };
  return { ...z, titel: person !== null ? 'Collaborations of ' + A[person] : eigen ? Q.titel(eigen) : 'SMOS research network', ring: person !== null, eigen: !!eigen, ART, ARTEN, Y0, Y1, KAT, jk, maleIn, farbenFuer, neueFolge: () => { sch = new Map(); }, modus: $('modus').value, tempo: $('tempo').value };
}
$('export').onclick = async () => {
  stopp(); $('export').disabled = true;
  try { (await import('./export.js')).oeffne(aufnahme()); } catch (e) { console.error(e); $('export').title = 'The export could not be loaded. Please try again.'; }
  $('export').disabled = false;
};

// ---------- Legende, Methode, Start
const legende = () => {
  const r = v => Math.min(10, v * stil.punkt).toFixed(1), kr = (x, v) => `<circle cx="${x}" cy="11" r="${r(v)}" fill="var(--k0)"/>`, R = r(8);
  $('legP').innerHTML = `<svg width="46" height="22" opacity="${stil.punktA}">${kr(8, stil.gleich ? 5 : 2.5)}${kr(31, stil.gleich ? 5 : 8)}${bunt && !stil.gleich ? `<path d="M31 11V${11 - R}a${R} ${R} 0 0 1 ${(R * .866).toFixed(2)} ${R * 1.5}z" fill="var(--k1)"/>` : ''}</svg>`;
  $('legL').innerHTML = `<svg width="46" height="16">${[1, 10, 40].map((n, i) => `<line x1="${i * 16 + 2}" x2="${i * 16 + 12}" y1="8" y2="8" stroke="var(--linien)" stroke-width="${breite(n)}"/>`).join('')}</svg>`;
  $('legT').textContent = stil.gleich ? 'Dots = institutes' : 'Size = # papers';
};
const genau = d3.sum(S, s => s[3]);
if (!voll) $('methode').remove();          // die Vorschau zeigt keine Angaben zu Daten und Methode
else $('meth').textContent = eigen ? Q.methode(eigen) : `Based on a Scopus export from 24 December 2026 with 1,410 articles. One article from 1978 without any affiliation is not on the map. Spelling variants of an institute are merged, as are departments of the same university. Institute names are shown in English where a translation was sensible. ${genau} of the ${S.length} institutes are placed near their real site, ${S.length - genau} only in the right city, slightly spread out so they do not cover each other. Sites were set by hand or come from ROR, Wikidata and © OpenStreetMap contributors (ODbL). If an author has several institutes, all of them count; a link only forms between institutes of different authors. Pure society affiliations such as IEEE and entries without a recognisable place are left out. In clusters, each paper counts once. The filters come from the author keywords, by the same rules as for an uploaded export, without methods and technical topics and with VTEC and solar flux as small topics, and each paper counts for one of them. Base map: Natural Earth.`;
leseFarben(); legende(); $('lade').remove(); L = gruppe(1); rechne();
const themaNeu = () => { leseFarben(); male(); };
const moT = new MutationObserver(themaNeu); moT.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', themaNeu); document.fonts?.ready.then(male);
const start = d => { if (d?.kat?.length) { AN_K.clear(); d.kat.forEach(k => AN_K.add(k)); } if (d && d.von) { zeit(d.von, d.bis); } else zeit(Y0, Y1); roK.observe($('karte')); roA.observe(ax); if (eigen?.autor != null && A[eigen.autor]) requestAnimationFrame(() => zeigeAutor(eigen.autor)); };
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ von, bis, kat: [...AN_K] })); if (hot?.ready) hot.ready(start); else start(hot?.data);
import('./tour.js').then(t => t.einrichten()).catch(e => console.error(e));
window.__karte = { zustand: () => ({ T, L, N, E, WE, aktiv, wahl }), waehle, zeit, S, P };
})();
