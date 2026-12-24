// Dialog "Edit filters": eigene Filter aus den Stichwörtern der geladenen Paper. Die Reihenfolge bestimmt den Vorrang. In der Vorschau sind nur die Farben wählbar.
import { VORGABE, hex, filterfarben } from './stil.js';
import { el, zahl, dialog } from './quelle.js';
import { teiler, filtere, gross, HOECHSTENS, LEER } from './netz.js';

const farbwahl = (f, name, setze) => { const e = el('input', { type: 'color', value: hex(f), title: 'Change the colour', ariaLabel: `Colour of ${name}` }); e.oninput = () => setze(e.value); return e; };
const eigene = l => l.some((f, k) => f !== VORGABE[k]) ? l : null;          // null: alles wie vorgegeben

// Vorschau: feste Filter, nur Farben
export function faerbe(KAT, anzahl, frisch) {
  let farben = [...filterfarben.vorschau() || VORGABE]; const liste = el('div', { className: 'farben' });
  const zeichne = () => liste.replaceChildren(...KAT.map((t, k) => el('label', {}, farbwahl(farben[k], t, f => { farben[k] = f; }), el('span', { textContent: t }), el('b', { textContent: zahl(anzahl[k]) }))));
  const dlg = dialog('Edit filters', [el('p', { textContent: 'Here you can change the colours. The filters of the SMOS preview are fixed, because its keywords are not published. To choose your own filters, load your own papers.' }), liste,
    el('div', { className: 'knopfzeile' }, el('button', { type: 'button', textContent: 'Reset colours', onclick: () => { farben = [...VORGABE]; zeichne(); } }))], 'Apply', async () => { filterfarben.merke(eigene(farben)); frisch(); });
  dlg.classList.add('breit'); dlg.style.width = 'min(640px,calc(100vw - 24px))'; zeichne();
}

const VORRAT = 50, MEHR = 500, schmal = matchMedia('(max-width:860px)');

export function bearbeite(d) {
  const W = d.W || LEER, t = teiler(d.P.map(p => p[1]), W), auto = d.W ? t.vorschlag() : null, ART = W.art === 'journal' ? 'journal' : 'keyword', kopie = l => l.map((f, k) => ({ name: f.name, worte: [...f.worte], farbe: d.farben?.[k] || VORGABE[k] }));
  const vonAuto = () => auto.map(l => ({ name: l[0], worte: l })), frei = () => VORGABE.find(p => p !== other && !filter.some(f => f.farbe === p)) || VORGABE[0];
  let other = d.farben?.[HOECHSTENS] || VORGABE[HOECHSTENS], filter = kopie(d.eigen || (auto ? vonAuto() : d.KAT.slice(0, HOECHSTENS).filter(Boolean).map(w => ({ name: w, worte: [w] }))));
  // Links die Filter, rechts die Stichwörter des gewählten Filters; auf schmalen Seiten stehen sie direkt unter ihm
  const stand = el('p', { className: 'anzahl', role: 'status' }), grenze = el('p', { textContent: `More colours would be hard to tell apart. To cover more, give a filter several ${ART}s, or remove a filter first.` }), liste = el('div'), rest = el('span'), restFarbe = el('p', { className: 'rest' });
  const kopf = el('h3'), suche = el('input', { type: 'search', autocomplete: 'off', placeholder: 'Search or type your own words', ariaLabel: `Search ${ART}s or type your own words` }), vorrat = el('div', { className: 'vorrat' }), wahl = el('div', { className: 'wahl' }, kopf, suche, vorrat), spalte = el('div', { className: 'spalte' });
  const neu = el('button', { type: 'button', textContent: '+ New filter', onclick: () => { filter.push({ name: '', worte: [], farbe: frei() }); waehle(filter.at(-1)); suche.focus(); wahl.scrollIntoView({ block: 'nearest' }); } });
  const zurueck = el('button', { type: 'button', textContent: 'Use automatic filters', hidden: !auto, onclick: () => { other = VORGABE[HOECHSTENS]; filter = vonAuto().map((f, k) => ({ name: f.name, worte: [...f.worte], farbe: VORGABE[k] })); waehle(filter[0]); } });
  const reihenfolge = W.namen.map((_, i) => i).sort((x, y) => t.anzahl[y] - t.anzahl[x]);
  let aktiv = filter[0], menge = VORRAT;

  const benannt = f => { if (!f.name.trim() && f.worte.length) f.name = gross(f.worte[0]); }, gleich = (a, b) => a.toLowerCase() === b.toLowerCase() || t.nummer(a) !== undefined && t.nummer(a) === t.nummer(b);
  const hat = (f, w) => f.worte.some(x => gleich(x, w));
  const waehle = f => { aktiv = f; suche.value = ''; menge = VORRAT; vorrat.scrollTop = 0; zeichne(); vorrat.scrollTop = 0; };
  // Ein Wort gehört zu höchstens einem Filter: gewählt, wieder entfernt oder von einem anderen herübergeholt
  function schalte(w) { const an = !hat(aktiv, w); filter.forEach(f => { f.worte = f.worte.filter(x => !gleich(x, w)); }); if (an) { aktiv.worte.push(W.namen[t.nummer(w)] ?? w); benannt(aktiv); } zeichne(); }
  function zaehle() {
    const n = new Array(HOECHSTENS + 1).fill(0); t.ordne(filter.map(f => f.worte)).forEach(k => n[k]++);
    [...liste.children].forEach((z, k) => { z.querySelector('b').textContent = zahl(n[k]); }); rest.textContent = `Other: ${zahl(n[HOECHSTENS])} of ${zahl(d.P.length)} papers fit no filter.`;
  }
  const ueberschrift = () => { kopf.textContent = !aktiv ? `Add a filter to choose its ${ART}s` : `${gross(ART)}s for ${aktiv.name.trim() ? `“${aktiv.name.trim()}”` : 'the new filter'}`; };
  function zeigeVorrat() {
    const eingabe = suche.value.trim(), q = eingabe.toLowerCase(), alle = reihenfolge.filter(i => !q || W.namen[i].toLowerCase().includes(q)), oben = vorrat.scrollTop;
    const zeile = (w, anzahl, text = w) => { const an = hat(aktiv, w), woanders = !an && filter.find(f => hat(f, w)), b = el('button', { type: 'button', className: 'zeile', title: an ? 'Remove from this filter' : woanders ? `Move here from “${woanders.name}”` : 'Add to this filter', onclick: () => schalte(w) }, el('i', { className: 'kreuz', textContent: an ? '✓' : '' }), el('span', { textContent: text }, ...(woanders ? [el('small', { textContent: `in ${woanders.name}` })] : [])), el('b', { textContent: zahl(anzahl) })); b.setAttribute('aria-pressed', an); return b; };
    ueberschrift(); suche.hidden = vorrat.hidden = !aktiv; if (!aktiv) return;
    const eigenes = q && !alle.some(i => gleich(W.namen[i], eingabe)) ? [zeile(eingabe, t.treffer(eingabe), `“${eingabe}” in any title${ART === 'keyword' ? ' or keyword' : ''}`)] : [], uebrig = alle.length - menge;
    vorrat.replaceChildren(...eigenes, ...alle.slice(0, menge).map(i => zeile(W.namen[i], t.anzahl[i])),
      ...(uebrig > 0 ? [el('button', { type: 'button', className: 'mehr', textContent: `Show more (${zahl(uebrig)} left)`, onclick: () => { const n = menge + eigenes.length; menge += MEHR; zeigeVorrat(); vorrat.children[n]?.focus({ preventScroll: true }); } })] : []),
      el('p', { textContent: !W.namen.length ? 'These papers were loaded without keywords. Load them again to choose from a list, or type your own words above.' : '' })); vorrat.scrollTop = oben;
  }
  function zeichne() {
    const oben = vorrat.scrollTop, fokus = document.activeElement;
    liste.replaceChildren(...filter.map((f, k) => {
      const wer = f.name || 'the new filter', farbe = farbwahl(f.farbe, wer, w => { f.farbe = w; }), name = el('input', { value: f.name, placeholder: 'Name', maxLength: 60, ariaLabel: `Name of filter ${k + 1}` });
      name.oninput = () => { f.name = name.value; ueberschrift(); }; name.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); name.blur(); } };
      const hoch = el('button', { type: 'button', textContent: '↑', title: 'Move up', ariaLabel: `Move ${wer} up`, disabled: !k, onclick: () => { filter.splice(k - 1, 2, f, filter[k - 1]); zeichne(); } });
      const weg = el('button', { type: 'button', textContent: '×', title: 'Remove filter', ariaLabel: `Remove ${wer}`, onclick: () => { filter.splice(k, 1); if (f === aktiv) waehle(filter[Math.min(k, filter.length - 1)]); else zeichne(); } });
      const mehr = el('button', { type: 'button', className: 'plus', textContent: `+ ${gross(ART)}`, title: `Choose ${ART}s for this filter`, onclick: () => { waehle(f); suche.focus(); } });
      const z = el('div', { className: 'eintrag' + (f === aktiv ? ' aktiv' : '') }, farbe, name, el('div', { className: 'worte' }, ...f.worte.map(w => el('button', { type: 'button', textContent: w + '\u00a0×', title: `Remove this ${ART}`, onclick: () => { f.worte = f.worte.filter(x => x !== w); zeichne(); } })), mehr), el('b', { title: 'Papers' }), hoch, weg);
      z.onclick = e => { if (f !== aktiv && !e.target.closest('button,input')) waehle(f); }; name.onfocus = () => { if (f !== aktiv) { waehle(f); liste.children[k].querySelector('input:not([type=color])').focus(); } };
      return z;
    }));
    if (schmal.matches && aktiv) liste.children[filter.indexOf(aktiv)].append(wahl); else spalte.append(wahl);
    restFarbe.replaceChildren(farbwahl(other, 'Other', w => { other = w; }), rest); const voll = filter.length >= HOECHSTENS; neu.disabled = voll; grenze.hidden = !voll;
    stand.replaceChildren(el('b', { textContent: `${filter.length} of ${HOECHSTENS} filters` }), ', plus Other for all papers that fit none'); zaehle(); zeigeVorrat(); vorrat.scrollTop = oben; if (fokus === suche) suche.focus();
  }
  suche.oninput = () => { menge = VORRAT; zeigeVorrat(); vorrat.scrollTop = 0; };
  suche.onkeydown = e => { if (e.key !== 'Enter') return; e.preventDefault(); const w = suche.value.trim(); if (w && aktiv && !hat(aktiv, w)) { schalte(w); suche.value = ''; zeigeVorrat(); } };

  const dlg = dialog('Edit filters', [
    el('p', { textContent: `Click a filter, then tick the ${ART}s it should cover. Every paper counts for one filter. If several fit equally well, the lowest one gets it, so put broad filters at the top.` }),
    el('div', { className: 'teile' }, el('div', {}, stand, grenze, liste, restFarbe, el('div', { className: 'knopfzeile' }, neu, zurueck)), spalte)
  ], 'Apply', async () => {
    const l = filter.filter(f => f.worte.length); if (!l.length) throw { text: `Please add at least one filter with a ${ART}.` }; l.forEach(benannt);
    const wieAuto = auto && l.length === auto.length && l.every((f, k) => f.name === auto[k][0] && f.worte.length === auto[k].length && f.worte.every((w, i) => w === auto[k][i]));
    const farben = [...VORGABE]; l.forEach((f, k) => farben[k] = f.farbe); farben[HOECHSTENS] = other;
    return { ...filtere(d, wieAuto ? null : l.map(f => ({ name: f.name.trim(), worte: f.worte })), t), farben: eigene(farben) };
  });
  dlg.classList.add('breit'); schmal.addEventListener('change', zeichne); dlg.addEventListener('close', () => schmal.removeEventListener('change', zeichne)); zeichne();
}
