// Rundgang beim ersten Besuch: erklärt die Bedienung Schritt für Schritt, jeweils mit einem Ausschnitt um das Ziel und einer Karte daneben.
const GESEHEN = 'tour-seen', RAND = 12, LUFT = 5;
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const merke = { gesehen: () => { try { return localStorage.getItem(GESEHEN) === '1'; } catch { return true; } }, setze: () => { try { localStorage.setItem(GESEHEN, '1'); } catch { /* ohne Speicher nur über den Knopf oben */ } } };

// [Ziele, Überschrift, Text]; was es auf der Seite nicht gibt oder nicht sichtbar ist, entfällt
const SCHRITTE = [
  ['#karte', 'The map', 'Dots are institutes and lines are joint papers. Select a dot or a line to see what is behind it. Drag to move the map, and scroll or pinch to zoom.'],
  ['#laden', 'Show your own papers', 'Upload a CSV file exported from Scopus. It is read in your browser and not sent anywhere.'],
  ['#suchen', 'Search OpenAlex', 'Find papers by words, years and more, and show them on the map. You don’t need an account.'],
  ['#autor', 'Find author', 'See who an author worked with over the years. Search by name, or upload the author’s papers from Scopus.'],
  ['#export', 'Download', 'Save the map as an image or animation, or the papers per year as a chart.'],
  ['#stand', 'Your papers', 'Click the name to change it. It is also the title of your downloads. The bin next to Download removes the papers from this browser.'],
  ['#filter', 'Filter', 'Choose one or more colours to show only those papers. The numbers are papers.'],
  ['#filter-knopf', 'Edit filters', 'Change the colours. For your own papers, you can also choose the filters, from their keywords or your own words.'],
  ['#suche', 'Search the map', 'Type a name to find an institute. In your own papers, you can also find an author and see their collaborations.'],
  ['#plus,#minus,#ganz', 'Zoom', 'Zoom in and out. The arrows show the whole world again.'],
  ['#namen,#bunt', 'Names and colours', 'Show or hide the names, and switch between one colour and a colour for each group.'],
  ['#grundkarte', 'Base map', 'Change the look of the map and of the names.'],
  ['#details', 'Lists', 'See the top institutes and the closest partners.'],
  ['#achse', 'Years', 'Drag across the years to choose a period.'],
  ['#play,#tempo,#modus', 'Play the years', 'Watch the map change over time. Choose the speed, and whether the years add up or show one at a time.'],
  ['#leg-punkte,#leg-linien', 'Dots and lines', 'Click the legend to change the size and style of the dots and lines.'],
  ['#vorschau', 'Preview', 'Show or hide the SMOS example.'],
  ['#tour-knopf,#info-knopf', 'Help', 'Start this walkthrough again, or read how to export from Scopus and search OpenAlex.']
];

const sichtbar = ziel => [...document.querySelectorAll(ziel)].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height; });
function lage(ziele) {          // gemeinsames Rechteck der Ziele, auf das Fenster beschnitten
  const r = ziele.map(e => e.getBoundingClientRect()), x = Math.max(3, Math.min(...r.map(r => r.left)) - LUFT), y = Math.max(3, Math.min(...r.map(r => r.top)) - LUFT);
  return { x, y, b: Math.min(innerWidth - 3, Math.max(...r.map(r => r.right)) + LUFT) - x, h: Math.min(innerHeight - 3, Math.max(...r.map(r => r.bottom)) + LUFT) - y };
}
function platz(z, b, h) {       // Karte unter, über oder neben das Ziel; passt sie nirgends, in dessen Mitte
  const B = innerWidth, H = innerHeight, klemme = (v, max) => Math.max(RAND, Math.min(max - RAND, v)), x = klemme(z.x + z.b / 2 - b / 2, B - b), y = klemme(z.y + z.h / 2 - h / 2, H - h);
  if (z.y + z.h + RAND + h <= H - RAND) return [x, z.y + z.h + RAND];
  if (z.y - RAND - h >= RAND) return [x, z.y - RAND - h];
  if (z.x + z.b + RAND + b <= B - RAND) return [z.x + z.b + RAND, y];
  if (z.x - RAND - b >= RAND) return [z.x - RAND - b, y];
  return [x, y];
}

export function zeige() {
  if (document.getElementById('tour')) return;
  const schritte = SCHRITTE.filter(([ziel]) => sichtbar(ziel).length); let n = 0;
  const loch = el('div', { className: 'loch' }), titel = el('h2', { id: 'tour-titel' }), text = el('p'), stand = el('span', { className: 'stand' });
  const zurueck = el('button', { textContent: 'Back' }), weiter = el('button', { className: 'los' }), ende = el('button', { className: 'ende', textContent: 'Skip walkthrough' });
  const karte = el('div', { className: 'schritt' }, el('div', { ariaLive: 'polite' }, titel, text), el('div', { className: 'fuss' }, stand, zurueck, weiter), ende), dlg = el('dialog', { id: 'tour' }, loch, karte);
  dlg.setAttribute('aria-labelledby', 'tour-titel');
  const lege = () => {
    const z = lage(sichtbar(schritte[n][0])), [x, y] = platz(z, karte.offsetWidth, karte.offsetHeight);
    Object.assign(loch.style, { left: z.x + 'px', top: z.y + 'px', width: z.b + 'px', height: z.h + 'px' }); Object.assign(karte.style, { left: x + 'px', top: y + 'px' });
  };
  const gehe = k => {
    n = k; const [ziel, t, was] = schritte[n], letzter = n === schritte.length - 1;
    titel.textContent = t; text.textContent = was; stand.textContent = `${n + 1} of ${schritte.length}`; zurueck.hidden = !n; weiter.textContent = letzter ? 'Done' : 'Next'; ende.hidden = letzter;
    sichtbar(ziel)[0].scrollIntoView({ block: 'center', inline: 'nearest' }); lege(); weiter.focus();
  };
  const vor = () => n < schritte.length - 1 ? gehe(n + 1) : dlg.close();
  weiter.onclick = vor; zurueck.onclick = () => gehe(n - 1); ende.onclick = () => dlg.close();
  dlg.onkeydown = e => { e.stopPropagation(); if (e.key === 'ArrowRight' && n < schritte.length - 1) gehe(n + 1); if (e.key === 'ArrowLeft' && n) gehe(n - 1); };
  dlg.onclose = () => { removeEventListener('resize', lege); removeEventListener('scroll', lege); dlg.remove(); scrollTo(0, 0); merke.setze(); };
  document.body.append(dlg); dlg.showModal(); gehe(0); addEventListener('resize', lege); addEventListener('scroll', lege); document.fonts?.ready.then(() => dlg.isConnected && lege());
}

export function einrichten() {
  document.getElementById('tour-knopf').onclick = zeige;
  if (!merke.gesehen()) zeige();
}
