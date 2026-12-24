// Dialog "Edit filters": eigene Filter aus den Stichwörtern der geladenen Paper. Die Reihenfolge bestimmt den Vorrang. In der Vorschau sind nur die Farben wählbar.
import { VORGABE, hex, filterfarben } from './stil.js';
import { el, zahl, dialog } from './quelle.js';
import { teiler, filtere, gross, HOECHSTENS, LEER } from './netz.js';

const farbwahl = (f, name, setze) => { const e = el('input', { type: 'color', value: hex(f), title: 'Change the colour', ariaLabel: `Colour of ${name}` }); e.oninput = () => setze(e.value); return e; };
const eigene = l => l.some((f, k) => f !== VORGABE[k]) ? l : null;          // null: alles wie vorgegeben

// Vorschau: feste Anwendungen, nur Farben
export function faerbe(KAT, anzahl, frisch) {
  let farben = [...filterfarben.vorschau() || VORGABE]; const liste = el('div', { className: 'farben' });
  const zeichne = () => liste.replaceChildren(...KAT.map((t, k) => el('label', {}, farbwahl(farben[k], t, f => { farben[k] = f; }), el('span', { textContent: t }), el('b', { textContent: zahl(anzahl[k]) }))));
  const dlg = dialog('Edit filters', [el('p', { textContent: 'Here you can change the colours. The applications of the SMOS papers are fixed; to choose your own filters, load your own papers.' }), liste,
    el('div', { className: 'knopfzeile' }, el('button', { type: 'button', textContent: 'Reset colours', onclick: () => { farben = [...VORGABE]; zeichne(); } }))], 'Apply', async () => { filterfarben.merke(eigene(farben)); frisch(); });
  dlg.classList.add('breit'); dlg.style.width = 'min(640px,calc(100vw - 24px))'; zeichne();
}

const gleich = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase(), VORRAT = 60;

export function bearbeite(d) {
  const W = d.W || LEER, t = teiler(d.P.map(p => p[1]), W), auto = d.W ? t.vorschlag() : null, ART = W.art === 'journal' ? 'journal' : 'keyword', kopie = l => l.map((f, k) => ({ name: f.name, worte: [...f.worte], farbe: d.farben?.[k] || VORGABE[k] }));
  const vonAuto = () => auto.map(l => ({ name: l[0], worte: l })), frei = () => VORGABE.find(p => p !== other && !filter.some(f => f.farbe === p)) || VORGABE[0];
  let other = d.farben?.[HOECHSTENS] || VORGABE[HOECHSTENS], filter = kopie(d.eigen || (auto ? vonAuto() : d.KAT.slice(0, HOECHSTENS).filter(Boolean).map(w => ({ name: w, worte: [w] }))));
  const stand = el('p', { className: 'anzahl', role: 'status' }), grenze = el('p', { textContent: 'More colours would be hard to tell apart. To cover more, combine several keywords in one filter, or remove a filter first.' }), hinweis = el('p', { textContent: `All ${HOECHSTENS} filters are in use. Choose one under “Add to” to add a keyword to it.` }), liste = el('div'), rest = el('span'), restFarbe = el('p', { className: 'rest' }), vorrat = el('div', { className: 'vorrat' }), suche = el('input', { type: 'search', placeholder: 'Find a ' + ART, autocomplete: 'off' }), ziel = el('select');
  const neu = el('button', { type: 'button', textContent: 'Add filter', onclick: () => { filter.push({ name: '', worte: [], farbe: frei() }); zeichne(); liste.lastChild.querySelector('input').focus(); } });
  const zurueck = el('button', { type: 'button', textContent: 'Use automatic filters', hidden: !auto, onclick: () => { other = VORGABE[HOECHSTENS]; filter = vonAuto().map((f, k) => ({ name: f.name, worte: [...f.worte], farbe: VORGABE[k] })); zeichne(); } });
  const reihenfolge = W.namen.map((_, i) => i).sort((x, y) => t.anzahl[y] - t.anzahl[x]);

  const benannt = f => { if (!f.name.trim() && f.worte.length) f.name = gross(f.worte[0]); };
  const dazu = (f, worte) => { for (const w of worte.map(w => w.trim()).filter(Boolean)) if (!f.worte.some(x => gleich(x, w))) f.worte.push(w); benannt(f); };
  const beschrifteZiel = () => [...ziel.options].forEach(o => { if (o.value !== 'neu') o.textContent = filter[o.value].name || `Filter ${+o.value + 1}`; });
  function zaehle() {
    const n = new Array(HOECHSTENS + 1).fill(0); t.ordne(filter.map(f => f.worte)).forEach(k => n[k]++);
    [...liste.children].forEach((z, k) => z.querySelector('b').textContent = zahl(n[k])); rest.textContent = `Other: ${zahl(n[HOECHSTENS])} of ${zahl(d.P.length)} papers fit no filter.`;
  }
  function zeigeVorrat() {
    const q = suche.value.trim().toLowerCase(), belegt = new Set(filter.flatMap(f => f.worte.map(t.nummer))), alle = reihenfolge.filter(i => !q || W.namen[i].toLowerCase().includes(q)), voll = ziel.value === 'neu' && filter.length >= HOECHSTENS;
    hinweis.hidden = !voll; vorrat.replaceChildren(...alle.slice(0, VORRAT).map(i => el('button', { type: 'button', className: 'zeile', disabled: voll || belegt.has(i), onclick: () => { if (ziel.value === 'neu') filter.push({ name: W.namen[i], worte: [W.namen[i]], farbe: frei() }); else dazu(filter[ziel.value], [W.namen[i]]); const oben = vorrat.scrollTop; zeichne(); vorrat.scrollTop = oben; } },
      el('span', { textContent: W.namen[i] }), el('b', { textContent: zahl(t.anzahl[i]) }))), el('p', { textContent: !W.namen.length ? 'These papers were loaded without keywords. Load them again to choose from a list.' : !alle.length ? 'No match' : alle.length > VORRAT ? `${zahl(alle.length - VORRAT)} more. Type above to find them.` : '' }));
  }
  function zeichne() {
    liste.replaceChildren(...filter.map((f, k) => {
      const punkt = farbwahl(f.farbe, f.name || 'filter ' + (k + 1), w => { f.farbe = w; }), name = el('input', { value: f.name, placeholder: 'Name', maxLength: 60, ariaLabel: `Name of filter ${k + 1}` }), wort = el('input', { placeholder: 'Add word', ariaLabel: `Add a word to ${f.name || 'filter ' + (k + 1)}` });
      name.oninput = () => { f.name = name.value; beschrifteZiel(); };
      name.onchange = () => { if (!f.worte.length && f.name.trim()) { dazu(f, [f.name]); setTimeout(zeichne); } };
      const nimm = () => { if (!wort.value.trim()) return false; dazu(f, wort.value.split(/[,;]/)); return true; };
      wort.onchange = () => { if (nimm()) setTimeout(() => zeichne()); };
      name.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); name.blur(); } };
      wort.onkeydown = e => { if (e.key !== 'Enter' && e.key !== ',') return; e.preventDefault(); if (nimm()) { wort.value = ''; zeichne(); liste.children[k].querySelector('.worte input').focus(); } };
      const hoch = el('button', { type: 'button', textContent: '↑', title: 'Move up', ariaLabel: `Move ${f.name} up`, disabled: !k, onclick: () => { filter.splice(k - 1, 2, f, filter[k - 1]); zeichne(); } });
      const weg = el('button', { type: 'button', textContent: '×', title: 'Remove filter', ariaLabel: `Remove ${f.name}`, onclick: () => { filter.splice(filter.indexOf(f), 1); zeichne(); } });
      return el('div', { className: 'eintrag' }, punkt, name, el('div', { className: 'worte' }, ...f.worte.map(w => el('button', { type: 'button', textContent: w + ' ×', title: 'Remove this word', onclick: () => { f.worte.splice(f.worte.indexOf(w), 1); zeichne(); } })), wort), el('b'), hoch, weg);
    }));
    const w = ziel.value; ziel.replaceChildren(new Option('New filter', 'neu'), ...filter.map((_, k) => new Option('', k))); beschrifteZiel(); ziel.value = w && ziel.querySelector(`[value="${w}"]`) ? w : 'neu';
    restFarbe.replaceChildren(farbwahl(other, 'Other', w => { other = w; }), rest); const voll = filter.length >= HOECHSTENS; neu.disabled = voll; grenze.hidden = !voll;
    stand.replaceChildren(el('b', { textContent: `${filter.length} of ${HOECHSTENS} filters` }), ', plus Other for all papers that fit none'); zaehle(); zeigeVorrat();
  }
  suche.oninput = ziel.onchange = zeigeVorrat; suche.onkeydown = e => { if (e.key === 'Enter') e.preventDefault(); };

  const dlg = dialog('Edit filters', [
    el('p', { textContent: `Each filter finds papers by the words in their ${W.art === 'journal' ? 'titles, or by journal' : 'keywords and titles'}. Every paper counts for one filter; if several fit equally well, the lowest one gets it, so put broad filters at the top and specific ones below.` }),
    el('div', { className: 'teile' }, el('div', {}, stand, grenze, liste, restFarbe, el('div', { className: 'knopfzeile' }, neu, zurueck)),
      el('div', {}, el('label', {}, `${gross(ART)}s in your papers`, suche), el('label', {}, 'Add to', ziel), hinweis, vorrat))
  ], 'Apply', async () => {
    const l = filter.filter(f => f.worte.length); if (!l.length) throw { text: 'Please add at least one filter with a word.' }; l.forEach(benannt);
    const wieAuto = auto && l.length === auto.length && l.every((f, k) => f.name === auto[k][0] && f.worte.length === auto[k].length && f.worte.every((w, i) => w === auto[k][i]));
    const farben = [...VORGABE]; l.forEach((f, k) => farben[k] = f.farbe); farben[HOECHSTENS] = other;
    return { ...filtere(d, wieAuto ? null : l.map(f => ({ name: f.name.trim(), worte: f.worte })), t), farben: eigene(farben) };
  });
  dlg.classList.add('breit'); zeichne();
}
