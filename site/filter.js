// Dialog "Edit filters": eigene Filter aus den Stichwörtern der geladenen Paper. Die Reihenfolge bestimmt Farbe und Vorrang.
import { el, zahl, dialog } from './quelle.js';
import { teiler, filtere, gross, HOECHSTENS, LEER } from './netz.js';

const gleich = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase(), VORRAT = 60;

export function bearbeite(d) {
  const W = d.W || LEER, t = teiler(d.P.map(p => p[1]), W), auto = d.W ? t.vorschlag() : null, ART = W.art === 'journal' ? 'journal' : 'keyword', kopie = l => l.map(f => ({ name: f.name, worte: [...f.worte] }));
  const automatisch = () => auto.map(l => ({ name: l[0], worte: [...l] }));
  let filter = d.eigen ? kopie(d.eigen) : auto ? automatisch() : d.KAT.slice(0, HOECHSTENS).filter(Boolean).map(w => ({ name: w, worte: [w] }));
  const liste = el('div'), rest = el('p'), vorrat = el('div', { className: 'vorrat' }), suche = el('input', { type: 'search', placeholder: 'Find a ' + ART, autocomplete: 'off' }), ziel = el('select');
  const neu = el('button', { type: 'button', textContent: 'Add filter', onclick: () => { filter.push({ name: '', worte: [] }); zeichne(); liste.lastChild.querySelector('input').focus(); } });
  const zurueck = el('button', { type: 'button', textContent: 'Use automatic filters', hidden: !auto, onclick: () => { filter = automatisch(); zeichne(); } });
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
    vorrat.replaceChildren(...alle.slice(0, VORRAT).map(i => el('button', { type: 'button', className: 'zeile', disabled: voll || belegt.has(i), onclick: () => { if (ziel.value === 'neu') filter.push({ name: W.namen[i], worte: [W.namen[i]] }); else dazu(filter[ziel.value], [W.namen[i]]); const oben = vorrat.scrollTop; zeichne(); vorrat.scrollTop = oben; } },
      el('span', { textContent: W.namen[i] }), el('b', { textContent: zahl(t.anzahl[i]) }))), el('p', { textContent: !W.namen.length ? 'These papers were loaded without keywords. Load them again to choose from a list.' : !alle.length ? 'No match' : alle.length > VORRAT ? `${zahl(alle.length - VORRAT)} more. Type above to find them.` : '' }));
  }
  function zeichne() {
    liste.replaceChildren(...filter.map((f, k) => {
      const punkt = el('i', { className: 'pkt' }), name = el('input', { value: f.name, placeholder: 'Name', maxLength: 60, ariaLabel: `Name of filter ${k + 1}` }), wort = el('input', { placeholder: 'Add word', ariaLabel: `Add a word to ${f.name || 'filter ' + (k + 1)}` }); punkt.style.background = `var(--k${k})`;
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
    neu.disabled = filter.length >= HOECHSTENS; zaehle(); zeigeVorrat();
  }
  suche.oninput = ziel.onchange = zeigeVorrat; suche.onkeydown = e => { if (e.key === 'Enter') e.preventDefault(); };

  const dlg = dialog('Edit filters', [
    el('p', { textContent: `Each filter finds papers by the words in their ${W.art === 'journal' ? 'titles, or by journal' : 'keywords and titles'}. Every paper counts for one filter; if several fit equally well, the lowest one gets it, so put broad filters at the top and specific ones below. You can have up to ${HOECHSTENS} filters plus Other.` }),
    el('div', { className: 'teile' }, el('div', {}, liste, rest, el('div', { className: 'knopfzeile' }, neu, zurueck)),
      el('div', {}, el('label', {}, `${gross(ART)}s in your papers`, suche), el('label', {}, 'Add to', ziel), vorrat))
  ], 'Apply', async () => {
    const l = filter.filter(f => f.worte.length); if (!l.length) throw { text: 'Please add at least one filter with a word.' }; l.forEach(benannt);
    const wieAuto = auto && l.length === auto.length && l.every((f, k) => f.name === auto[k][0] && f.worte.length === auto[k].length && f.worte.every((w, i) => w === auto[k][i]));
    return filtere(d, wieAuto ? null : l.map(f => ({ name: f.name.trim(), worte: f.worte })), t);
  });
  dlg.classList.add('breit'); zeichne();
}
