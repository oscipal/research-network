// Einstellungen für Punkte und Linien, dazu die Farben der Filter. Punkte und Linien (über die Legende) sowie Grundkarte und Namen (Knopf auf der Karte). Werte bleiben im Browser gespeichert und gelten auch für den Export.
const VOR = { punkt: 1, punktA: 1, gleich: 0, schrift: 13, menge: 1, buendel: 0, zahl: 1, linie: 1, linieA: 1, bogen: 1, grund: 'grau', grenzen: 1 };
// Grundkarten aus Natural Earth, ohne fremden Kartendienst: [Name, Land, Wasser, Grenzen, Küstenlinie?]
const GRUND = {
  grau: ['Grey', 'light-dark(#c0c6bf,#3b4a46)', 'var(--bg)', 'var(--bg)', 0],
  dunkel: ['Dark grey', 'light-dark(#98a29c,#5a6a65)', 'var(--bg)', 'var(--bg)', 0],
  blau: ['Blue sea', 'light-dark(#f6f3ea,#33403c)', 'light-dark(#bdd8e8,#12303f)', 'light-dark(#b3ad9c,#6b7a75)', 1],
  gruen: ['Green land', 'light-dark(#c5dab2,#37573f)', 'light-dark(#e2eff6,#10232d)', 'light-dark(#fff,#0e1514)', 0],
  umriss: ['Outlines', 'var(--bg)', 'var(--bg)', 'light-dark(#87918e,#64756f)', 1],
};
const GRENZEN = { punkt: [.4, 2.5], punktA: [.2, 1], gleich: [0, 1], schrift: [9, 24], menge: [.25, 4], buendel: [-2, 99], zahl: [0, 1], linie: [.3, 4], linieA: [.3, 3], bogen: [0, 1], grenzen: [0, 1] };
const FARBEN = /^(ein|schrift|linien|erde|wasser)$/, HEX = /^#[0-9a-f]{6}$/i, wurzel = document.documentElement;

export const stil = { ...VOR };
const farben = {};
const setzeFarbe = (n, w) => { if (w) { farben[n] = w; wurzel.style.setProperty('--' + n, w); } else { delete farben[n]; wurzel.style.removeProperty('--' + n); } };
const setzeGrund = g => { stil.grund = g; ['erde', 'wasser', 'grenzen'].forEach((n, i) => { delete farben[n]; wurzel.style.setProperty('--' + n, GRUND[g][i + 1]); }); };
// Farben der zehn Filter: "p0" bis "p9" aus der Vorgabe in index.html oder #rrggbb; null = alle wie vorgegeben. In der Vorschau hier gemerkt, bei eigenen Daten im Datensatz.
let vorschau = null;
export const VORGABE = Array.from({ length: 10 }, (_, k) => 'p' + k), css = f => HEX.test(f) ? f : `var(--${f})`;
export const filterfarben = {
  vorschau: () => vorschau,
  zeige: l => VORGABE.forEach((p, k) => { const f = l?.[k]; if (f && f !== p && (HEX.test(f) || VORGABE.includes(f))) wurzel.style.setProperty('--k' + k, css(f)); else wurzel.style.removeProperty('--k' + k); }),
  merke: l => { vorschau = l; merke(); filterfarben.zeige(l); },
};
export const kueste = () => GRUND[stil.grund][4];
setzeGrund(stil.grund);
try {
  const g = JSON.parse(localStorage.getItem('smos-stil')) || {};
  if (Object.hasOwn(GRUND, g.grund)) setzeGrund(g.grund);
  for (const k in GRENZEN) { const w = g[k], [a, b] = GRENZEN[k]; if (typeof w === 'number' && w >= a && w <= b) stil[k] = w; }
  for (const n in g.farben) if (FARBEN.test(n) && HEX.test(g.farben[n])) setzeFarbe(n, g.farben[n]);
  const alt = VORGABE.map((p, k) => g.filter?.[k] ?? g.farben?.['k' + k] ?? p); if (alt.some((f, k) => f !== VORGABE[k])) vorschau = alt;          // früher standen sie bei den Punkten
} catch (e) { /* ohne Speicher gelten die Vorgaben */ }
const merke = () => { try { localStorage.setItem('smos-stil', JSON.stringify({ ...stil, farben, filter: vorschau })); } catch (e) { /* dann nur bis zum Neuladen */ } };

const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
export const hex = n => { const t = el('i'); t.style.color = css(n); document.body.append(t); const f = getComputedStyle(t).color; t.remove(); return '#' + f.match(/[\d.]+/g).slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join(''); };

// K: { bunt(), namen(), setzeNamen(an), neu() }; neu() zeichnet die Karte mit den neuen Werten
export function verbinde(kasten, K) {
  let offen = null;
  const zu = fokus => { if (!offen) return; const b = offen; offen = null; kasten.hidden = true; b.setAttribute('aria-expanded', false); if (fokus) b.focus(); };
  const geaendert = () => { merke(); K.neu(); };
  const regler = (text, k, schritt, zeige) => { const [min, max] = GRENZEN[k], wert = el('output', { textContent: zeige(stil[k]) }), r = el('input', { type: 'range', min, max, step: schritt, value: stil[k] });
    r.oninput = () => { stil[k] = +r.value; wert.textContent = zeige(stil[k]); geaendert(); }; return el('label', { className: 'zug' }, el('span', {}, text, wert), r); };
  const farbe = (text, n) => { const f = el('input', { type: 'color', value: hex(n) }); f.oninput = () => { setzeFarbe(n, f.value); geaendert(); }; return el('label', { className: 'farbe' }, f, text); };
  const haken = (text, an, f) => { const h = el('input', { type: 'checkbox', checked: an }); h.onchange = () => { f(h.checked); geaendert(); }; return el('label', { className: 'haken' }, h, text); };
  const wahl = (text, k, werte) => { const s = el('select', {}, ...werte.map(([w, t]) => new Option(t, w))); s.value = stil[k]; s.onchange = () => { stil[k] = +s.value; geaendert(); }; return el('label', { className: 'zug' }, el('span', {}, text), s); };
  const prozent = w => Math.round(w * 100) + '%';
  const TEILE = {
    punkte: { titel: 'Dots', werte: ['punkt', 'punktA', 'gleich', 'buendel'], farben: ['ein'], bau: () => [
      ...(K.bunt() ? [] : [farbe('Colour', 'ein')]),
      regler('Size', 'punkt', .1, prozent), regler('Opacity', 'punktA', .05, prozent), haken('Same size for all dots', !!stil.gleich, an => stil.gleich = +an),
      wahl('Group nearby institutes', 'buendel', [[-2, 'More'], [0, 'Normal'], [2, 'Less'], [99, 'Not at all']])] },
    linien: { titel: 'Lines', werte: ['linie', 'linieA', 'bogen'], farben: ['linien'], bau: () => [
      farbe('Colour', 'linien'), regler('Width', 'linie', .1, prozent), regler('Strength', 'linieA', .1, prozent), haken('Curved lines', !!stil.bogen, an => stil.bogen = +an)] },
    grund: { titel: 'Map and names', werte: ['grenzen', 'schrift', 'menge', 'zahl'], farben: ['schrift'], bau: () => [
      el('div', { className: 'karten' }, ...Object.entries(GRUND).map(([g, [t, land, wasser, grenze]]) => { const m = el('i'), b = el('button', { type: 'button', onclick: () => { setzeGrund(g); geaendert(); zeige(offen); kasten.querySelector('[aria-pressed=true]').focus(); } }, m, t);
        m.style.cssText = `background:linear-gradient(105deg,${land} 48%,${grenze} 48% 54%,${wasser} 54%)`; b.setAttribute('aria-pressed', g === stil.grund); return b; })),
      el('div', { className: 'paar' }, farbe('Land', 'erde'), farbe('Water', 'wasser')), haken('Country borders', !!stil.grenzen, an => stil.grenzen = +an),
      haken('Institute names', K.namen(), K.setzeNamen), farbe('Text colour', 'schrift'), regler('Text size', 'schrift', 1, w => w + ' px'), regler('Number of names', 'menge', .25, prozent), haken('Add +12 for grouped institutes', !!stil.zahl, an => stil.zahl = +an)] },
  };
  function zeige(b) {
    const T = TEILE[b.dataset.teil], weg = el('button', { type: 'button', className: 'weg', textContent: '×', onclick: () => zu(true) }); weg.setAttribute('aria-label', 'Close');
    const zurueck = el('button', { type: 'button', className: 'zurueck', textContent: 'Reset', onclick: () => { T.werte.forEach(k => stil[k] = VOR[k]); T.farben.forEach(n => setzeFarbe(n)); if (b.dataset.teil === 'grund') { setzeGrund(VOR.grund); K.setzeNamen(false); } geaendert(); zeige(b); kasten.querySelector('.zurueck').focus(); } });
    kasten.replaceChildren(el('div', { className: 'kopf' }, el('b', { textContent: T.titel }), zurueck, weg), ...T.bau());
    kasten.setAttribute('aria-label', T.titel); kasten.style.maxHeight = ''; kasten.hidden = false; offen = b; b.setAttribute('aria-expanded', true);
    const e = kasten.offsetParent.getBoundingClientRect(), r = b.getBoundingClientRect();          // über dem Eintrag, aber im Fenster
    if (b.dataset.teil === 'grund') { kasten.style.left = r.right + 8 - e.left + 'px'; kasten.style.bottom = Math.max(e.bottom - innerHeight + 8, e.bottom - r.top - kasten.offsetHeight) + 'px'; }
    else { kasten.style.maxHeight = `min(500px,${Math.max(200, r.top - 16)}px)`; kasten.style.left = Math.max(8 - e.left, Math.min(r.left, innerWidth - kasten.offsetWidth - 8) - e.left) + 'px'; kasten.style.bottom = e.bottom - r.top + 8 + 'px'; }
  }
  for (const b of document.querySelectorAll('[data-teil]')) b.onclick = () => { if (offen === b) return zu(); zu(); zeige(b); kasten.querySelector('[aria-pressed=true],input,select').focus({ preventScroll: true }); };
  addEventListener('pointerdown', e => { if (offen && !kasten.contains(e.target) && !offen.contains(e.target)) zu(); });
  addEventListener('resize', () => zu());
  kasten.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); zu(true); } });
  return { zu, frisch: () => { if (offen) zeige(offen); } };
}
