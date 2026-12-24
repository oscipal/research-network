// Export der Karte als Bild (PNG) oder Animation über die Jahre (MP4/WebM, GIF). Alles entsteht im Browser.
// karte.js liefert mit aufnahme() den eingefrorenen Stand; die Encoder werden erst bei Bedarf geladen.
const VIDEO = 'https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/dist/bundles/mediabunny.min.mjs';
const GIF = 'https://cdn.jsdelivr.net/npm/gifenc@1.0.3/dist/gifenc.esm.js';
const BPS = 10, HALT = 2000, KOPF = 46, ACHSE = 104;          // Bilder pro Sekunde im Video, ms Standzeit am Ende, Höhe von Titelzeile und Zeitachse
const SCHRIFT = '"Instrument Sans",system-ui,sans-serif';

const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const feld = (text, werte, wert) => { const s = el('select', {}, ...werte.map(([v, t]) => new Option(t, v))); s.value = wert; return { s, l: el('label', {}, text, s) }; };
const zeitraum = (a, c) => a === c ? `${a}` : `${a} to ${c}`;
const pause = () => new Promise(r => setTimeout(r));

// Legende auf die Breite umbrechen: [Text, Farbe, x, Zeile]
function legende(ctx, K, farben) {
  ctx.font = `500 13px ${SCHRIFT}`;
  const linien = K.wahl?.typ === 'inst' ? 1 : K.minP, teile = [...K.kat].sort().map(k => [K.KAT[k], farben['k' + k]]);
  teile.push(['Dot size = papers', null]);
  if (linien < Infinity) teile.push(['Line width = joint papers' + (linien > 1 ? ` (${linien} or more)` : ''), null]);
  let x = 16, z = 0;
  return teile.map(([t, f]) => { const br = ctx.measureText(t).width + (f ? 17 : 0); if (x > 16 && x + br > K.b - 16) { x = 16; z++; } const r = [t, f, x, z]; x += br + 20; return r; });
}

// Zeitachse wie auf der Seite, aber alle Jahre in voller Farbe; Strich und Knöpfe zeigen den Zeitraum a bis c
function zeitachse(ctx, K, farben, y0, a, c) {
  const n = K.Y1 - K.Y0 + 1, st = (K.b - 32) / (n - .14), bw = st * .86, u = y0 + 76, x = y => 16 + (y - K.Y0) * st, jedes = bw < 40 ? Math.ceil(36 / bw) : 1;
  const jahre = Array.from({ length: n }, (_, i) => { const z = [...K.jk.get(K.Y0 + i) || []].map((v, k) => K.kat.has(k) ? v : 0); return { y: K.Y0 + i, z, summe: z.reduce((p, q) => p + q, 0) }; });
  const mass = 54 / Math.max(1, ...jahre.map(j => j.summe));
  ctx.globalAlpha = 1; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = `500 13px ${SCHRIFT}`;
  for (const { y, z, summe } of jahre) {
    let yy = u; z.forEach((v, k) => { if (v) { yy -= v * mass; ctx.fillStyle = farben['k' + k]; ctx.fillRect(x(y), yy, bw, v * mass); } });
    ctx.fillStyle = farben.leise; if (bw > 24 && summe) ctx.fillText(summe, x(y) + bw / 2, yy - 5);
    if ((y - K.Y0) % jedes === 0) ctx.fillText(bw < 14 ? "'" + String(y).slice(2) : y, x(y) + bw / 2, u + 19);
  }
  const x1 = x(a), x2 = x(c) + bw; ctx.fillStyle = farben.ink; ctx.fillRect(x1, u, x2 - x1, 3); ctx.strokeStyle = farben.bg; ctx.lineWidth = 2;
  for (const p of [x1, x2]) { ctx.beginPath(); ctx.arc(p, u + 1.5, 6, 0, 7); ctx.fill(); ctx.stroke(); }
}

// Fläche mit längster Seite `lang`; bild(a, c) malt den Zeitraum a bis c darauf
function flaeche(K, { lang, schema, rahmen, achse, blass }, cv = el('canvas')) {
  const ctx = cv.getContext('2d', { willReadFrequently: true }), farben = K.farbenFuer(schema), leg = rahmen ? legende(ctx, K, farben) : [];
  const oben = rahmen ? KOPF : 0, mitte = achse ? ACHSE : 0, unten = mitte + (rahmen ? leg.at(-1)[3] * 20 + 40 : 0), H = K.h + oben + unten, s = lang / Math.max(K.b, H);
  cv.width = Math.round(K.b * s / 2) * 2; cv.height = Math.round(H * s / 2) * 2;          // H.264 braucht gerade Maße
  K.neueFolge();
  return { cv, ctx, farben, bild(a, c) {
    K.maleIn(ctx, a, c, schema, s, oben, blass);
    if (!rahmen && !achse) return;
    ctx.setTransform(s, 0, 0, s, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = farben.bg; ctx.fillRect(0, 0, K.b + 2, oben); ctx.fillRect(0, oben + K.h, K.b + 2, unten + 2);
    if (achse) zeitachse(ctx, K, farben, oben + K.h, a, c);
    if (!rahmen) return;
    ctx.textBaseline = 'middle'; ctx.fillStyle = farben.ink; ctx.font = `700 18px ${SCHRIFT}`;
    ctx.textAlign = 'left'; ctx.fillText(K.titel, 16, oben / 2); ctx.textAlign = 'right'; ctx.fillText(zeitraum(a, c), K.b - 16, oben / 2);
    ctx.textAlign = 'left'; ctx.font = `500 13px ${SCHRIFT}`;
    for (const [t, f, x, z] of leg) { const y = oben + K.h + mitte + 20 + z * 20; if (f) { ctx.fillStyle = f; ctx.beginPath(); ctx.arc(x + 5.5, y, 5.5, 0, 7); ctx.fill(); } ctx.fillStyle = farben.leise; ctx.fillText(t, x + (f ? 17 : 0), y); }
  } };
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

export function oeffne(K) {
  let animation = false, laeuft = null;
  const dunkel = getComputedStyle(document.documentElement).colorScheme === 'dark' || (document.documentElement.dataset.theme !== 'light' && matchMedia('(prefers-color-scheme:dark)').matches);
  const art = ['Image', 'Animation'].map((t, i) => el('button', { type: 'button', textContent: t, onclick: () => { animation = !!i; zeige(); } }));
  const groesse = feld('Size', [[1920, '1920 px'], [3840, '3840 px']], 1920), gross = feld('Size', [[1280, '1280 px'], [1920, '1920 px']], 1280);
  const format = feld('Format', [['video', 'Video'], ['gif', 'GIF']], 'video'), modus = feld('Years', [['kum', 'Cumulative'], ['jahr', 'Year by year']], K.modus);
  const tempo = feld('Speed', [[.5, '0.5×'], [1, '1×'], [2, '2×'], [4, '4×']], K.tempo), grund = feld('Background', [['light', 'Light'], ['dark', 'Dark']], dunkel ? 'dark' : 'light');
  const haken = el('input', { type: 'checkbox', checked: true }), hakenA = el('input', { type: 'checkbox', checked: true }), zeileA = el('label', { className: 'haken' }, hakenA, 'Timeline with papers per year'), vor = el('canvas'), text = el('p'), fehler = el('p'), balken = el('progress', { hidden: true });
  vor.setAttribute('role', 'img'); vor.setAttribute('aria-label', 'Preview'); fehler.setAttribute('role', 'alert');
  const los = el('button', { type: 'button', className: 'los', textContent: 'Download' }), ab = el('button', { type: 'button', textContent: 'Cancel', onclick: () => laeuft ? laeuft.ab = true : dlg.close() });
  const felder = el('div', { className: 'felder' }, format.l, modus.l, tempo.l, groesse.l, gross.l, grund.l);
  const dlg = el('dialog', { id: 'exp' }, el('h2', { textContent: 'Export map' }), el('div', { className: 'art' }, ...art), vor, felder, el('label', { className: 'haken' }, haken, 'Title and legend'), zeileA, text, balken, fehler, el('div', { className: 'fuss' }, ab, los));
  dlg.setAttribute('aria-label', 'Export map');

  const spanne = () => K.von === K.bis ? [K.Y0, K.Y1] : [K.von, K.bis];          // ein einzelnes Jahr lässt sich nicht abspielen
  const schritte = () => { const [a, c] = spanne(); return Array.from({ length: c - a + 1 }, (_, i) => [modus.s.value === 'kum' ? a : a + i, a + i]); };
  const ms = () => 1500 / +tempo.s.value, optionen = lang => ({ lang, schema: grund.s.value, rahmen: haken.checked, achse: animation && hakenA.checked, blass: !animation });
  function zeige() {
    art.forEach((k, i) => k.setAttribute('aria-pressed', animation === !!i)); [format, modus, tempo, gross].forEach(f => f.l.hidden = !animation); groesse.l.hidden = animation; zeileA.hidden = !animation;
    const S = schritte(), F = flaeche(K, optionen(Math.min(1400, 520 * (devicePixelRatio || 1))), vor); F.bild(...(animation ? S.at(-1) : [K.von, K.bis])); fehler.textContent = '';
    text.textContent = animation ? `${zeitraum(...spanne())}, ${Math.round((S.length * ms() + HALT) / 1000)} seconds. Uses the map section, filters and names you see now.` : 'Uses the map section, years, filters and names you see now.';
  }
  dlg.onchange = zeige;
  los.onclick = async () => {
    const lauf = laeuft = { ab: false }, S = schritte(), sperre = an => { for (const e of [...art, los, haken, hakenA, ...felder.querySelectorAll('select')]) e.disabled = an; balken.hidden = !an; };
    const weiter = i => { if (lauf.ab) throw lauf; balken.max = S.length; balken.value = i; };
    sperre(true); balken.removeAttribute('value'); fehler.textContent = '';
    try {
      await document.fonts?.load(`700 18px ${SCHRIFT}`).catch(() => {}); await pause();
      const F = flaeche(K, optionen(+(animation ? gross : groesse).s.value)); let blob, endung = 'png', jahre = [K.von, K.bis];
      if (animation) { [blob, endung] = await (format.s.value === 'gif' ? alsGif : alsVideo)(F, S, ms(), weiter); jahre = spanne(); }
      else { F.bild(...jahre); blob = await new Promise(r => F.cv.toBlob(r)); if (!blob) throw { text: 'The image is too large for this browser. Please choose a smaller size.' }; }
      if (lauf.ab) throw lauf;
      lade(blob, `${K.eigen ? 'research' : 'smos'}-network-${[...new Set(jahre)].join('-')}.${endung}`); laeuft = null; dlg.close();
    } catch (e) { if (e !== lauf) { console.error(e); fehler.textContent = e.text || 'The export did not work. Please try again.'; } }
    laeuft = null; sperre(false);
  };
  dlg.onkeydown = e => e.stopPropagation();          // Escape schließt nur den Dialog, die Auswahl auf der Karte bleibt
  dlg.onclose = () => { if (laeuft) laeuft.ab = true; dlg.remove(); };
  document.body.append(dlg); zeige(); dlg.showModal();
}
