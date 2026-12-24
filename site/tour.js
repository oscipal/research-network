// Durchsichtige Einführung: erklärt beim ersten Besuch die Knöpfe an ihrer Stelle, auf kleinen Bildschirmen als Liste.
const GESEHEN = 'tour-seen', LUFT = 6;
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const merke = { gesehen: () => { try { return localStorage.getItem(GESEHEN) === '1'; } catch { return true; } }, setze: () => { try { localStorage.setItem(GESEHEN, '1'); } catch { /* ohne Speicher nur über das Hilfefenster */ } } };

// [Ziele, Seite des Textes, Text, Name in der Liste, Ausschnitt des Ziels in der Breite]; was es auf der Seite nicht gibt, entfällt
const PUNKTE = [
  ['#laden', 'unten', 'Show your own Scopus papers', 'Upload Scopus CSV'],
  ['#suchen', 'unten', 'Find papers in OpenAlex', 'Search OpenAlex'],
  ['#export', 'unten', 'Save the map or a chart', 'Download'],
  ['#vorschau', 'unten', 'Return to the SMOS example', 'Show preview'],
  ['#info-knopf', 'links', 'Instructions and imprint', 'Help'],
  ['#filter button:nth-child(4)', 'unten', 'Show only the applications you choose', 'Applications'],
  ['#suche', 'rechts', 'Find an institute', 'Search'],
  ['#plus,#minus', 'rechts', 'Zoom in and out', 'Plus and minus'],
  ['#ganz', 'rechts', 'Show the whole world', 'Arrows'],
  ['#namen', 'rechts', 'Show or hide names', 'Label'],
  ['#bunt', 'rechts', 'One colour, or a colour for each application', 'Circle'],
  ['#grundkarte', 'rechts', 'Change the base map and the names', 'Layers'],
  ['#details', 'links', 'Top institutes and closest partners', 'Lists'],
  ['#achse', 'oben', 'Drag across the years to choose a period', 'Years', [.3, .54]],
  ['#play', 'oben', 'Play the years', 'Play'],
  ['#modus', 'oben', 'Add the years up, or show one at a time', 'Cumulative'],
  ['#leg-punkte', 'oben', 'Change colour and size of the dots', 'Dots'],
  ['#leg-linien', 'oben', 'Change colour and width of the lines', 'Lines']
];

function lage(ziel, [von, bis] = [0, 1]) {
  const r = [...document.querySelectorAll(ziel)].map(e => e.getBoundingClientRect()).filter(r => r.width && r.height); if (!r.length) return null;
  const x = Math.min(...r.map(r => r.left)), y = Math.min(...r.map(r => r.top)), b = Math.max(...r.map(r => r.right)) - x, h = Math.max(...r.map(r => r.bottom)) - y;
  return { x: x + von * b - 1, y: y - 1, b: (bis - von) * b + 2, h: h + 2 };
}
const stoesst = (p, q, luft) => p.x < q.x + q.b + luft && q.x < p.x + p.b + luft && p.y < q.y + q.h + luft && q.y < p.y + p.h + luft;

function anDenKnoepfen(flaeche, fuss) {
  const B = innerWidth, H = innerHeight, ziele = PUNKTE.map(p => [p, lage(p[0], p[4])]).filter(([, z]) => z), karte = lage('#karte'), linien = [];
  const mitte = el('p', { className: 'mitte', textContent: 'Click a dot or a line to see what is behind it. Drag to move the map, scroll to zoom.' }); flaeche.append(mitte);
  mitte.style.left = karte.x + karte.b / 2 - mitte.offsetWidth / 2 + 'px'; mitte.style.top = karte.y + karte.h / 2 - mitte.offsetHeight / 2 + 'px';
  fuss.style.left = karte.x + karte.b / 2 - fuss.offsetWidth / 2 + 'px'; fuss.style.top = karte.y + karte.h / 2 + mitte.offsetHeight / 2 + 14 + 'px';
  const belegt = [...ziele.map(([, z]) => z), ...[mitte, fuss].map(e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, b: r.width, h: r.height }; })];
  // Platz neben dem Ziel auf der gewünschten Seite, notfalls weiter weg; nichts, wenn der Text oder sein Strich etwas anderes trifft
  const platz = (seite, z, b, h) => {
    const quer = seite === 'links' || seite === 'rechts', vz = seite === 'links' || seite === 'oben' ? -1 : 1, my = z.y + z.h - Math.min(z.h, 50) / 2;
    const k = { b, h, x: seite === 'rechts' ? z.x + z.b + 14 : seite === 'links' ? z.x - b - 14 : z.x + z.b / 2 - b / 2, y: seite === 'unten' ? z.y + z.h + 14 : seite === 'oben' ? z.y - h - 14 : my - h / 2 };
    if (!quer) k.x = Math.max(8, Math.min(B - b - 8, k.x));
    for (let n = 0; n < 60 && belegt.some(q => stoesst(k, q, LUFT)); n++) if (quer) k.x += vz * LUFT; else k.y += vz * LUFT;
    if (k.x < 0 || k.x + b > B || k.y < 0 || k.y + h > H) return null;
    const mx = Math.max(k.x + 8, Math.min(k.x + b - 8, z.x + z.b / 2));
    const l = quer ? (vz > 0 ? [z.x + z.b, my, k.x - 5, my] : [k.x + b + 5, my, z.x, my]) : (vz > 0 ? [mx, z.y + z.h, mx, k.y - 3] : [mx, k.y + h + 3, mx, z.y]);
    const strich = { x: l[0], y: l[1], b: l[2] - l[0], h: l[3] - l[1] };
    return belegt.some(q => q !== z && stoesst(strich, q, 0)) ? null : { k, l, strich };
  };
  for (const [[, seite, text], z] of ziele) {
    const e = el('p', { textContent: text }); flaeche.append(e);
    const zeilen = document.createRange(); zeilen.selectNodeContents(e); e.style.width = Math.ceil(zeilen.getBoundingClientRect().width) + 1 + 'px';          // Kasten so schmal wie der umbrochene Text
    let p = null; for (const s of [seite, 'rechts', 'links', 'oben', 'unten']) if (p = platz(s, z, e.offsetWidth, e.offsetHeight)) break;
    if (!p) { e.remove(); continue; }
    belegt.push(p.k, p.strich); linien.push(p.l); e.style.left = p.k.x + 'px'; e.style.top = p.k.y + 'px';
  }
  const loch = z => `M${z.x + 8} ${z.y}h${z.b - 16}a8 8 0 0 1 8 8v${z.h - 16}a8 8 0 0 1-8 8h${16 - z.b}a8 8 0 0 1-8-8v${16 - z.h}a8 8 0 0 1 8-8z`;
  flaeche.insertAdjacentHTML('afterbegin', `<svg width="${B}" height="${H}" aria-hidden="true"><path class="dunkel" fill-rule="evenodd" d="M0 0h${B}v${H}H0z${ziele.map(([, z]) => loch(z)).join('')}"/>${ziele.map(([, z]) => `<path class="rand" d="${loch(z)}"/>`).join('')}${linien.map(l => `<path class="rand" d="M${l[0]} ${l[1]}L${l[2]} ${l[3]}"/>`).join('')}</svg>`);
}

function alsListe(flaeche) {
  const bild = ziel => { const s = document.querySelector(ziel)?.querySelector('svg'); return s && ziel !== '#export' ? s.cloneNode(true) : null; };
  flaeche.append(el('ul', {}, ...PUNKTE.filter(p => lage(p[0])).map(([ziel, , text, name]) => el('li', {}, el('b', {}, bild(ziel) || name), el('span', { textContent: text })))), el('p', { textContent: 'Tap a dot or a line to see what is behind it. Drag to move the map, pinch to zoom.' }));
}

export function zeige() {
  if (document.getElementById('tour')) return;
  const fuss = el('form', { method: 'dialog' }, el('button', { textContent: 'Got it', autofocus: true })), flaeche = el('div'), dlg = el('dialog', { id: 'tour' }, flaeche, fuss); dlg.setAttribute('aria-label', 'What the buttons do');
  const male = () => { flaeche.replaceChildren(); fuss.removeAttribute('style'); const gross = innerWidth > 1000 && innerHeight >= 640; dlg.classList.toggle('liste', !gross); if (gross) anDenKnoepfen(flaeche, fuss); else alsListe(flaeche); };
  dlg.onclick = () => dlg.close(); dlg.onkeydown = e => e.stopPropagation(); dlg.onclose = () => { removeEventListener('resize', male); dlg.remove(); merke.setze(); };
  scrollTo(0, 0); document.body.append(dlg); dlg.showModal(); male(); addEventListener('resize', male); document.fonts?.ready.then(() => dlg.isConnected && male());
}

export function einrichten() {
  document.getElementById('tour-knopf').onclick = () => { document.getElementById('impressum').close(); zeige(); };
  if (!merke.gesehen()) zeige();
}
