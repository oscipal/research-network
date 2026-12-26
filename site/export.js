// Export der Karte als Bild (PNG) oder Animation über die Jahre (MP4/WebM, GIF), dazu die Paper pro Jahr als Liniendiagramm (PNG). Alles entsteht im Browser.
// karte.js liefert mit aufnahme() den eingefrorenen Stand; die Encoder werden erst bei Bedarf geladen.
const VIDEO = 'https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/dist/bundles/mediabunny.min.mjs';
const GIF = 'https://cdn.jsdelivr.net/npm/gifenc@1.0.3/dist/gifenc.esm.js';
const BPS = 10, HALT = 2000, KOPF = 46, ACHSE = 66;          // Bilder pro Sekunde im Video, ms Standzeit am Ende, Höhe von Titelzeile und Zeitachse
const SCHRIFT = '"Instrument Sans",system-ui,sans-serif';

const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const feld = (text, werte, wert) => { const s = el('select', {}, ...werte.map(([v, t]) => new Option(t, v))); s.value = wert; return { s, l: el('label', {}, text, s) }; };
const zeitraum = (a, c) => a === c ? `${a}` : `${a} to ${c}`;
const sortiert = m => [...m].sort((x, y) => x - y), zahl = K => K.KAT.filter(Boolean).length, gefiltert = K => K.kat.size < zahl(K);
const pause = () => new Promise(r => setTimeout(r));

// Titel links, Zeitraum rechts; ein langer Titel wird erst kleiner, dann gekürzt
function kopfzeile(ctx, farben, titel, jahre, B) {
  ctx.textBaseline = 'middle'; ctx.fillStyle = farben.ink; ctx.font = `700 18px ${SCHRIFT}`; ctx.textAlign = 'right'; ctx.fillText(jahre, B - 16, KOPF / 2);
  const platz = B - 56 - ctx.measureText(jahre).width, br = ctx.measureText(titel).width; let t = titel;
  if (br > platz) ctx.font = `700 ${Math.max(13, 18 * platz / br)}px ${SCHRIFT}`;
  while (t && ctx.measureText(t === titel ? t : t + '…').width > platz + .5) t = [...t].slice(0, -1).join('');
  ctx.textAlign = 'left'; ctx.fillText(t === titel ? t : t.trimEnd() + '…', 16, KOPF / 2);
}

// Legende auf die Breite umbrechen: [Text, Farbe, x, Zeile]
function legende(ctx, K, farben, bunt) {
  ctx.font = `500 13px ${SCHRIFT}`;
  const teile = bunt ? sortiert(K.kat).map(k => [K.KAT[k], farben['k' + k]]) : gefiltert(K) ? [['Only ' + (K.kat.size < 4 ? sortiert(K.kat).map(k => K.KAT[k]).join(' · ') : `${K.kat.size} of ${zahl(K)} ${K.ARTEN}`), null]] : [];
  if (K.ring) teile.push(['Ring = the author’s institute', null]);
  return umbrich(ctx, teile, K.b);
}
function umbrich(ctx, teile, breite) {
  let x = 16, z = 0;
  return teile.map(([t, f]) => { const br = ctx.measureText(t).width + (f ? 17 : 0); if (x > 16 && x + br > breite - 16) { x = 16; z++; } const r = [t, f, x, z]; x += br + 20; return r; });
}

// Schmale Zeitachse: gezeigte Jahre in Farbe, alle übrigen grau, bis sie an der Reihe sind; die Zahl steht nur beim laufenden Jahr c
function zeitachse(ctx, K, farben, y0, a, c, bunt) {
  const n = K.Y1 - K.Y0 + 1, st = (K.b - 32) / n, bw = st * .7, u = y0 + 44, x = y => 16 + (y - K.Y0 + .15) * st, jedes = Math.ceil(44 / st), start = K.von === K.bis ? K.Y0 : K.von;
  const jahre = Array.from({ length: n }, (_, i) => { const z = [...K.jk.get(K.Y0 + i) || []].map((v, k) => K.kat.has(k) ? v : 0); return { y: K.Y0 + i, z, summe: z.reduce((p, q) => p + q, 0) }; });
  const mass = 26 / Math.max(1, ...jahre.map(j => j.summe));
  ctx.globalAlpha = 1; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = `500 11px ${SCHRIFT}`;
  for (const { y, z, summe } of jahre) {
    const dran = y >= start && y <= c; let yy = u;
    if (!bunt || !dran) { yy -= summe * mass; ctx.fillStyle = dran ? farben.ein : farben.land; ctx.fillRect(x(y), yy, bw, u - yy); } else z.forEach((v, k) => { if (v) { yy -= v * mass; ctx.fillStyle = farben['k' + k]; ctx.fillRect(x(y), yy, bw, v * mass); } });
    ctx.fillStyle = farben.leise; if (y === c && summe) ctx.fillText(summe, x(y) + bw / 2, yy - 4);
    if ((y - K.Y0) % jedes === 0) ctx.fillText(y, x(y) + bw / 2, u + 15);
  }
  ctx.fillStyle = farben.land; ctx.fillRect(16, u, K.b - 32, 1); ctx.fillStyle = farben.leise; ctx.fillRect(x(a), u, x(c) + bw - x(a), 2);
}

// Fläche mit längster Seite `lang`; bild(a, c) malt den Zeitraum a bis c darauf
function flaeche(K, { lang, schema, rahmen, achse, blass, bunt, titel }, cv = el('canvas')) {
  const ctx = cv.getContext('2d', { willReadFrequently: true }), farben = K.farbenFuer(schema), leg = rahmen ? legende(ctx, K, farben, bunt) : [];
  const oben = rahmen ? KOPF : 0, mitte = achse ? ACHSE : 0, unten = mitte + (leg.length ? leg.at(-1)[3] * 20 + 40 : 0), H = K.h + oben + unten, s = lang / Math.max(K.b, H);
  cv.width = Math.round(K.b * s / 2) * 2; cv.height = Math.round(H * s / 2) * 2;          // H.264 braucht gerade Maße
  K.neueFolge();
  return { cv, ctx, farben, bild(a, c) {
    K.maleIn(ctx, a, c, schema, s, oben, blass, bunt);
    if (!rahmen && !achse) return;
    ctx.setTransform(s, 0, 0, s, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = farben.bg; ctx.fillRect(0, 0, K.b + 2, oben); ctx.fillRect(0, oben + K.h, K.b + 2, unten + 2);
    if (achse) zeitachse(ctx, K, farben, oben + K.h, a, c, bunt);
    if (!rahmen) return;
    kopfzeile(ctx, farben, titel, zeitraum(a, c), K.b);
    ctx.textAlign = 'left'; ctx.font = `500 13px ${SCHRIFT}`;
    maleLegende(ctx, leg, farben, oben + K.h + mitte + 20);
  } };
}
function maleLegende(ctx, leg, farben, y0) {
  for (const [t, f, x, z] of leg) { const y = y0 + z * 20; if (f) { ctx.fillStyle = f; ctx.beginPath(); ctx.arc(x + 5.5, y, 5.5, 0, 7); ctx.fill(); } ctx.fillStyle = farben.leise; ctx.fillText(t, x + (f ? 17 : 0), y); }
}

const diagrammTitel = (K, kat, einzeln) => kat.size === 1 ? 'Papers per year: ' + K.KAT[[...kat][0]] : einzeln ? 'Papers per year by ' + K.ART : kat.size < zahl(K) ? `Papers per year, ${kat.size} of ${zahl(K)} ${K.ARTEN}` : 'Papers per year';

// Liniendiagramm: Paper pro Jahr von a bis c, insgesamt oder je Anwendung, für die Anwendungen in `kat`
function diagramm(K, a, c, { lang, schema, rahmen, einzeln, kat: menge, titel }, cv = el('canvas')) {
  const B = 960, H = 540, s = lang / B, farben = K.farbenFuer(schema), ctx = cv.getContext('2d'), kat = sortiert(menge);
  cv.width = B * s; cv.height = H * s; ctx.setTransform(s, 0, 0, s, 0, 0); ctx.fillStyle = farben.bg; ctx.fillRect(0, 0, B, H);
  const jahre = Array.from({ length: c - a + 1 }, (_, i) => a + i), wert = (y, k) => K.jk.get(y)?.[k] || 0;
  const reihen = einzeln ? kat.map(k => [farben['k' + k], jahre.map(y => wert(y, k))]) : [[farben.ink, jahre.map(y => kat.reduce((n, k) => n + wert(y, k), 0))]];
  ctx.font = `500 13px ${SCHRIFT}`; const leg = rahmen && einzeln && kat.length > 1 ? umbrich(ctx, kat.map(k => [K.KAT[k], farben['k' + k]]), B) : [];
  const hoch = Math.max(1, ...reihen.flatMap(r => r[1])), roh = hoch / 5, zehn = 10 ** Math.floor(Math.log10(roh)), schritt = Math.max(1, [1, 2, 5, 10].find(f => f * zehn >= roh) * zehn), max = Math.ceil(hoch / schritt) * schritt;
  const x0 = 56, x1 = B - 28, y0 = rahmen ? 72 : 28, y1 = H - 36 - (leg.length ? leg.at(-1)[3] * 20 + 34 : 0), x = i => jahre.length > 1 ? x0 + i / (jahre.length - 1) * (x1 - x0) : (x0 + x1) / 2, y = v => y1 - v / max * (y1 - y0);
  ctx.textBaseline = 'middle'; ctx.lineWidth = 1;
  for (let v = 0; v <= max; v += schritt) { ctx.fillStyle = v ? farben.land : farben.leise; ctx.fillRect(x0, y(v) - .5, x1 - x0, 1); ctx.fillStyle = farben.leise; ctx.textAlign = 'right'; ctx.fillText(v, x0 - 10, y(v)); }
  const jedes = Math.ceil(44 / ((x1 - x0) / Math.max(1, jahre.length - 1))); ctx.textAlign = 'center'; jahre.forEach((j, i) => { if (i % jedes === 0) ctx.fillText(j, x(i), y1 + 18); });
  ctx.lineJoin = ctx.lineCap = 'round';
  for (const [f, w] of reihen) {
    ctx.strokeStyle = ctx.fillStyle = f; ctx.lineWidth = einzeln ? 2 : 2.5; ctx.beginPath(); w.forEach((v, i) => ctx.lineTo(x(i), y(v))); ctx.stroke();
    if (!einzeln || jahre.length === 1) w.forEach((v, i) => { ctx.beginPath(); ctx.arc(x(i), y(v), 4, 0, 7); ctx.fill(); });
  }
  if (rahmen) kopfzeile(ctx, farben, titel, zeitraum(a, c), B);
  ctx.textAlign = 'left'; ctx.font = `500 13px ${SCHRIFT}`; maleLegende(ctx, leg, farben, y1 + 50);
  return cv;
}

async function alsVideo(F, schritte, ms, weiter) {
  const M = await import(VIDEO), mass = { width: F.cv.width, height: F.cv.height };
  let format, codec = await M.getFirstEncodableVideoCodec(['avc'], mass);          // MP4, wo möglich, sonst WebM
  if (codec) format = new M.Mp4OutputFormat({ fastStart: 'in-memory' });
  else if (codec = await M.getFirstEncodableVideoCodec(['vp9', 'vp8', 'av1'], mass)) format = new M.WebMOutputFormat();
  else throw { text: 'This browser cannot create videos. Please choose GIF.' };
  const ziel = new M.BufferTarget(), aus = new M.Output({ format, target: ziel }), quelle = new M.CanvasSource(F.cv, { codec, quality: M.QUALITY_HIGH });
  aus.addVideoTrack(quelle, { frameRate: BPS });
  try {
    await aus.start(); let n = 0;
    for (const [i, [a, c]] of schritte.entries()) {
      weiter(i); F.bild(a, c);
      const ende = Math.round(((i + 1) * ms + (i === schritte.length - 1 ? HALT : 0)) / 1000 * BPS);
      for (; n < ende; n++) { await quelle.add(n / BPS, 1 / BPS); }
      await pause();
    }
    weiter(schritte.length); await aus.finalize();
  } catch (e) { if (aus.state !== 'finalized') await aus.cancel().catch(() => {}); throw e; }
  return [new Blob([ziel.buffer], { type: codec === 'avc' ? 'video/mp4' : 'video/webm' }), codec === 'avc' ? 'mp4' : 'webm'];
}

async function alsGif(F, schritte, ms, weiter) {
  const { GIFEncoder, quantize, applyPalette } = await import(GIF), { width: w, height: h } = F.cv;
  const lies = ([a, c]) => { F.bild(a, c); return F.ctx.getImageData(0, 0, w, h).data; };
  // eine Palette für alle Bilder, damit nichts flackert: die Farben der Karte exakt, dazu die Kantenglättung aus drei Bildern
  const proben = [...new Set([0, schritte.length >> 1, schritte.length - 1])], px = new Uint8Array(proben.length * w * h * 4);
  weiter(0); proben.forEach((i, n) => px.set(lies(schritte[i]), n * w * h * 4)); await pause();
  const fest = Object.values(F.farben).map(f => f.match(/[\d.]+/g).slice(0, 3).map(Number)), palette = [...fest, ...quantize(px, 256 - fest.length)];
  const gif = GIFEncoder();
  for (const [i, s] of schritte.entries()) {
    weiter(i); gif.writeFrame(applyPalette(lies(s), palette), w, h, { palette: i ? null : palette, delay: ms + (i === schritte.length - 1 ? HALT : 0) }); await pause();
  }
  gif.finish(); return [new Blob([gif.bytes()], { type: 'image/gif' }), 'gif'];
}

function lade(blob, name) {
  const url = URL.createObjectURL(blob), a = el('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}

const eigeneTitel = {};
export function oeffne(K) {
  let was = 0, animation = false, laeuft = null;          // was: 0 Bild, 1 Animation, 2 Liniendiagramm
  const dunkel = getComputedStyle(document.documentElement).colorScheme === 'dark' || (document.documentElement.dataset.theme !== 'light' && matchMedia('(prefers-color-scheme:dark)').matches);
  const art = ['Image', 'Animation', 'Line chart'].map((t, i) => el('button', { type: 'button', textContent: t, onclick: () => { was = i; animation = i === 1; zeige(); } }));
  const groesse = feld('Size', [[1920, '1920 px'], [3840, '3840 px']], 1920), gross = feld('Size', [[1280, '1280 px'], [1920, '1920 px']], 1280);
  const format = feld('Format', [['video', 'Video'], ['gif', 'GIF']], 'video'), modus = feld('Years', [['kum', 'Cumulative'], ['jahr', 'Year by year']], K.modus);
  const tempo = feld('Speed', [[.5, '0.5×'], [1, '1×'], [2, '2×'], [4, '4×']], K.tempo), grund = feld('Background', [['light', 'Light'], ['dark', 'Dark']], dunkel ? 'dark' : 'light');
  const linien = feld('Lines', [['alle', 'Total'], ['einzeln', 'One per ' + K.ART]], 'alle'), farbe = feld('Colours', [['bunt', 'By ' + K.ART], ['ein', 'Neutral']], K.bunt ? 'bunt' : 'ein');
  // Auswahl für das Liniendiagramm, bedient wie die Filter der Seite: der erste Klick wählt allein aus, weitere kommen dazu
  const alleK = [...K.KAT.keys()].filter(k => K.KAT[k]), kat = new Set(K.kat); let linienFrei = true;
  const setze = f => { f(); if (!kat.size) alleK.forEach(k => kat.add(k)); if (linienFrei) linien.s.value = kat.size < alleK.length ? 'einzeln' : 'alle'; zeige(); };
  const wahlK = alleK.map(k => { const p = el('i', { className: 'pkt' }); p.style.background = `var(--k${k})`; return el('button', { type: 'button', onclick: () => setze(() => { if (kat.size === alleK.length) { kat.clear(); kat.add(k); } else if (!kat.delete(k)) kat.add(k); }) }, p, K.KAT[k]); });
  const auswahl = el('div', { className: 'auswahl' }, ...wahlK);
  auswahl.setAttribute('role', 'group'); auswahl.setAttribute('aria-label', 'Show ' + K.ARTEN); linien.s.onchange = () => { linienFrei = false; }; if (kat.size < alleK.length) linien.s.value = 'einzeln';
  // Titel: leer gelassen gilt der vorgeschlagene; ein eigener bleibt bis zum Neuladen, getrennt für Karte und Diagramm
  const vorschlag = () => was === 2 ? diagrammTitel(K, kat, linien.s.value === 'einzeln') : K.titel, artT = () => was === 2 ? 'diagramm' : 'karte';
  const titel = el('input', { type: 'text', maxLength: 200, autocomplete: 'off' }), zeileT = el('label', { className: 'titel' }, 'Title', titel); titel.oninput = () => { eigeneTitel[artT()] = titel.value; zeige(); };
  const haken = el('input', { type: 'checkbox', checked: true }), hakenA = el('input', { type: 'checkbox', checked: true }), zeileA = el('label', { className: 'haken' }, hakenA, 'Timeline with papers per year'), vor = el('canvas'), text = el('p'), fehler = el('p'), balken = el('progress', { hidden: true });
  vor.setAttribute('role', 'img'); vor.setAttribute('aria-label', 'Preview'); fehler.setAttribute('role', 'alert');
  const los = el('button', { type: 'button', className: 'los', textContent: 'Download' }), ab = el('button', { type: 'button', textContent: 'Cancel', onclick: () => laeuft ? laeuft.ab = true : dlg.close() });
  const felder = el('div', { className: 'felder' }, format.l, modus.l, tempo.l, groesse.l, gross.l, grund.l, farbe.l, linien.l);
  const dlg = el('dialog', { id: 'exp' }, el('h2', { textContent: 'Download' }), el('div', { className: 'art' }, ...art), vor, felder, auswahl, el('label', { className: 'haken' }, haken, 'Title and legend'), zeileT, zeileA, text, balken, fehler, el('div', { className: 'fuss' }, ab, los));
  dlg.setAttribute('aria-label', 'Download');

  const spanne = () => K.von === K.bis ? [K.Y0, K.Y1] : [K.von, K.bis];          // ein einzelnes Jahr lässt sich nicht abspielen
  const schritte = () => { const [a, c] = spanne(); return Array.from({ length: c - a + 1 }, (_, i) => [modus.s.value === 'kum' ? a : a + i, a + i]); };
  const ms = () => 1500 / +tempo.s.value, optionen = lang => ({ lang, schema: grund.s.value, rahmen: haken.checked, achse: animation && hakenA.checked, blass: !animation, einzeln: linien.s.value === 'einzeln', bunt: farbe.s.value === 'bunt', kat, titel: titel.value.trim() || vorschlag() });
  function zeige() {
    art.forEach((k, i) => k.setAttribute('aria-pressed', was === i)); [format, modus, tempo, gross].forEach(f => f.l.hidden = !animation); groesse.l.hidden = animation; zeileA.hidden = !animation; linien.l.hidden = auswahl.hidden = was !== 2; farbe.l.hidden = was === 2; dlg.classList.toggle('linie', was === 2); wahlK.forEach((b, i) => b.setAttribute('aria-pressed', kat.has(alleK[i]))); fehler.textContent = '';
    titel.placeholder = vorschlag(); if (titel.value !== (eigeneTitel[artT()] || '')) titel.value = eigeneTitel[artT()] || ''; zeileT.hidden = !haken.checked;
    const klein = Math.min(1400, 520 * (devicePixelRatio || 1));
    if (was === 2) { diagramm(K, ...spanne(), optionen(klein), vor); text.textContent = 'Uses the years you have chosen on the page.'; return; }
    const S = schritte(), F = flaeche(K, optionen(klein), vor); F.bild(...(animation ? S.at(-1) : [K.von, K.bis]));
    text.textContent = animation ? `${zeitraum(...spanne())}, ${Math.round((S.length * ms() + HALT) / 1000)} seconds. Uses the map section, filters and names you see now.` : 'Uses the map section, years, filters and names you see now.';
  }
  dlg.onchange = zeige;
  los.onclick = async () => {
    const lauf = laeuft = { ab: false }, S = schritte(), sperre = an => { for (const e of [...art, los, haken, titel, hakenA, ...wahlK, ...felder.querySelectorAll('select')]) e.disabled = an; balken.hidden = !an; };
    const weiter = i => { if (lauf.ab) throw lauf; balken.max = S.length; balken.value = i; };
    sperre(true); balken.removeAttribute('value'); fehler.textContent = '';
    try {
      await document.fonts?.load(`700 18px ${SCHRIFT}`).catch(() => {}); await pause();
      const o = optionen(+(animation ? gross : groesse).s.value), F = was === 2 ? null : flaeche(K, o); let blob, endung = 'png', jahre = was ? spanne() : [K.von, K.bis];
      if (animation) { [blob, endung] = await (format.s.value === 'gif' ? alsGif : alsVideo)(F, S, ms(), weiter); }
      else { if (F) F.bild(...jahre); const cv = F ? F.cv : diagramm(K, ...jahre, o); blob = await new Promise(r => cv.toBlob(r)); if (!blob) throw { text: 'The image is too large for this browser. Please choose a smaller size.' }; }
      if (lauf.ab) throw lauf;
      lade(blob, `${was === 2 ? 'papers-per-year' : K.eigen ? 'research-network' : 'smos-network'}-${[...new Set(jahre)].join('-')}.${endung}`); laeuft = null; dlg.close();
    } catch (e) { if (e !== lauf) { console.error(e); fehler.textContent = e.text || 'The export did not work. Please try again.'; } }
    laeuft = null; sperre(false);
  };
  dlg.onkeydown = e => e.stopPropagation();          // Escape schließt nur den Dialog, die Auswahl auf der Karte bleibt
  dlg.onclose = () => { if (laeuft) laeuft.ab = true; dlg.remove(); };
  document.body.append(dlg); zeige(); dlg.showModal();
}
