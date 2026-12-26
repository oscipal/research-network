// Eigene Daten: Leiste über der Karte, Dialoge für Scopus-CSV und OpenAlex, Ablage im Browser.
// Der fertige Datensatz liegt in IndexedDB, die Seite lädt ihn mit ?data=own. Ohne den Zusatz erscheint immer die SMOS-Karte, mit ?data=none bleibt die Karte leer.
export const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
export const zahl = n => n.toLocaleString('en-GB'), adresse = daten => { const u = new URL(location.href); u.search = daten ? '?data=' + daten : ''; u.hash = ''; return u.href; };

function ablage(modus, tu) {
  return new Promise((ok, ab) => {
    const auf = indexedDB.open('research-network', 1); auf.onupgradeneeded = () => auf.result.createObjectStore('daten'); auf.onerror = () => ab(auf.error);
    auf.onsuccess = () => { const db = auf.result, t = db.transaction('daten', modus), r = tu(t.objectStore('daten')); t.oncomplete = () => { db.close(); ok(r.result); }; t.onerror = t.onabort = () => { db.close(); ab(t.error); }; };
  });
}
export const gespeichert = () => ablage('readonly', s => s.get('karte')).catch(() => null);
const merke = { lies: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, setze: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ohne Speicher geht es auch */ } } };

// Name, eigene Filter und Farben bleiben, wenn dieselbe Datei oder Suche noch einmal geladen wird
async function behalte(d) {
  const alt = await gespeichert(); if (alt?.quelle !== d.quelle || (alt.herkunft ?? alt.name) !== d.name) return d;
  if (alt.herkunft) d = { ...d, name: alt.name, herkunft: alt.herkunft };
  if (alt.eigen) d = (await import('./netz.js')).filtere(d, alt.eigen); return alt.farben && alt.KAT.slice(0, 9).every((t, k) => t === d.KAT[k]) ? { ...d, farben: alt.farben } : d;
}
const speichere = d => ablage('readwrite', s => s.put(d, 'karte'));
async function zeige(d) {
  try { await speichere(d); } catch (e) { console.error(e); throw { text: 'This browser could not store the data for the map. Private windows and full storage can cause this.' }; }
  location.href === adresse('own') ? location.reload() : location.assign(adresse('own'));
}

// Dialog mit Fortschritt: arbeite(signal, melde, genug, frage) liefert den Datensatz oder nichts, wenn die Karte bleibt.
// frage(element, knopf) zeigt eine Rückfrage unter den Feldern und wartet, bis der Knopf unten wieder gedrückt wird.
export function dialog(titel, felder, knopf, arbeite) {
  let lauf = null, antwort = null; const text = el('p', { role: 'status' }), fehler = el('p', { className: 'fehler', role: 'alert' }), balken = el('progress', { max: 1, hidden: true });
  const rueckfrage = el('div', { hidden: true }), halt = el('button', { type: 'button', textContent: 'Show loaded papers', hidden: true });          // große Suchen vorzeitig beenden
  const los = el('button', { className: 'los', textContent: knopf }), ab = el('button', { type: 'button', textContent: 'Cancel', onclick: () => dlg.close() });
  const form = el('form', { method: 'dialog' }, el('h2', { textContent: titel }), ...felder, rueckfrage, balken, text, fehler, el('div', { className: 'fuss' }, ab, halt, los)), dlg = el('dialog', { className: 'dlg' }, form);
  dlg.setAttribute('aria-label', titel);
  form.onsubmit = async ev => {
    ev.preventDefault(); if (antwort) return antwort(); if (lauf) return; const l = lauf = new AbortController(), genug = new AbortController(), sperre = (an, art = an) => { form.querySelectorAll('input,select,textarea,.los').forEach(e => e.disabled = an); form.querySelectorAll('.art button').forEach(e => e.disabled = art); balken.hidden = !an; };
    sperre(true); fehler.textContent = ''; balken.removeAttribute('value');
    halt.onclick = () => { genug.abort(); halt.hidden = true; };
    const melde = (t, anteil, teilweise = false) => { if (l.signal.aborted) throw l.signal.reason; text.textContent = t; if (anteil !== undefined) balken.value = anteil; if (teilweise !== !halt.hidden && !genug.signal.aborted) halt.hidden = !teilweise; };
    const frage = (was, name) => new Promise((ok, nein) => {
      sperre(false, true); text.textContent = ''; rueckfrage.replaceChildren(was); rueckfrage.hidden = false; los.textContent = name; l.signal.addEventListener('abort', () => nein(l.signal.reason), { once: true });
      antwort = () => { antwort = null; sperre(true); balken.removeAttribute('value'); rueckfrage.hidden = true; los.textContent = knopf; ok(); };
    });
    try { const d = await arbeite(l.signal, melde, genug.signal, frage); if (!d) return dlg.close(); melde('Drawing the map …', 1); await zeige(d); return; }
    catch (e) { if (!l.signal.aborted) { console.error(e); fehler.textContent = e.text || 'This did not work. Please try again.'; } l.abort(); }
    lauf = antwort = null; sperre(false); halt.hidden = rueckfrage.hidden = true; los.textContent = knopf; text.textContent = '';
  };
  dlg.onkeydown = e => e.stopPropagation(); dlg.onclose = () => { lauf?.abort(); dlg.remove(); };
  document.body.append(dlg); dlg.showModal(); return dlg;
}

const csvDaten = async (dateien, melde) => ({ ...await (await import('./scopus.js')).lies(dateien, melde), name: dateien.length > 1 ? `${dateien.length} CSV files` : dateien[0].name.replace(/\.csv$/i, '') });
function scopus() {
  const datei = el('input', { type: 'file', accept: '.csv,text/csv', multiple: true, required: true });
  dialog('Upload Scopus CSV', [
    el('p', { textContent: 'In Scopus, select your papers and choose Export, then CSV. Tick these fields: authors, title, year, source title, citation count, DOI, affiliations and author keywords. The colour filters are built from the author keywords.' }),
    el('label', {}, 'CSV file', datei), el('p', { textContent: 'The file is read in your browser and is not sent anywhere.' })
  ], 'Show on map', async (signal, melde) => {
    return behalte(await csvDaten([...datei.files], melde));
  });
}

function openalex() {
  const alt = merke.lies('openalex-suche') || {}, wahl = (werte, w) => { const s = el('select', {}, ...werte.map(([v, t]) => new Option(t, v))); s.value = w; return s; };
  const jahr = (w, p) => el('input', { type: 'number', min: 1500, max: 2100, step: 1, placeholder: p, value: w || '' });
  const f = {
    worte: el('textarea', { rows: 2, value: alt.worte || '', placeholder: 'smos AND ("soil moisture" OR salinity)' }), von: jahr(alt.von, 'any'), bis: jahr(alt.bis, 'any'),
    typ: wahl([['article', 'Articles'], ['article|review', 'Articles and reviews'], ['', 'All types']], alt.typ ?? 'article'), sprache: wahl([['en', 'English'], ['', 'All languages']], alt.sprache ?? 'en'),
    mehr: el('input', { type: 'text', value: alt.mehr || '', placeholder: 'cited_by_count:>10,institutions.country_code:ch', autocomplete: 'off', spellcheck: false })
  }, key = el('input', { type: 'text', value: merke.lies('openalex-key') || '', autocomplete: 'off', spellcheck: false });
  f.worte.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.worte.form.requestSubmit(); } };
  const link = (t, href) => el('a', { textContent: t, href, target: '_blank', rel: 'noopener' });
  dialog('Search OpenAlex', [
    el('label', {}, 'Words in title or abstract', f.worte), el('p', { textContent: 'Combine words with AND, OR and NOT, put phrases in quotes, and use * for word endings.' }),
    el('div', { className: 'felder' }, el('label', {}, 'From year', f.von), el('label', {}, 'To year', f.bis), el('label', {}, 'Type', f.typ), el('label', {}, 'Language', f.sprache)),
    el('details', { open: !!(alt.mehr || key.value) }, el('summary', { textContent: 'More filters and API key' }),
      el('label', {}, 'More filters in OpenAlex syntax, separated by commas', f.mehr),
      el('label', {}, 'OpenAlex API key (optional)', key), el('p', {}, 'Without a key, OpenAlex gives at most 10,000 papers per search, and about 20,000 a day. You can ', link('get a free key', 'https://openalex.org/settings/api'), ' to load more. It is stored only in this browser and sent only to OpenAlex.'))
  ], 'Search', async (signal, melde, halt) => {
    const O = await import('./openalex.js'), werte = Object.fromEntries(Object.entries(f).map(([k, e]) => [k, e.value.trim()]));
    if (!werte.worte && !werte.mehr) throw { text: 'Please enter at least one word or filter.' };
    if (werte.von && werte.bis && +werte.von > +werte.bis) throw { text: 'The first year is later than the last year.' };
    merke.setze('openalex-suche', werte); merke.setze('openalex-key', key.value.trim());
    return behalte({ ...await O.suche(werte, { key: key.value.trim(), signal, halt, melde }), name: werte.worte || werte.mehr, filter: O.filter(werte) });
  });
}

// Zeilen zum Ankreuzen: [{ wert, name, neben, n }]; mehrere: Kästchen statt Auswahl von genau einem. gewaehlt() liefert die Werte
function ankreuzen(eintraege, mehrere, gewaehlt) {
  const an = new Set(gewaehlt), LANG = 60, liste = el('div', { className: 'personen' }), suche = el('input', { type: 'search', autocomplete: 'off', placeholder: 'Find a name in the file', ariaLabel: 'Find a name in the file', hidden: eintraege.length <= 25 });
  const glatt = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const zeichne = () => {
    const q = glatt(suche.value.trim()), passt = eintraege.filter(e => glatt(e.name).includes(q));
    if (!mehrere && passt.length && !passt.some(e => an.has(e.wert))) { an.clear(); an.add(passt[0].wert); }          // nie einen Namen gewählt lassen, den man nicht sieht
    liste.replaceChildren(...passt.slice(0, LANG).map(e => {
      const k = el('input', { type: mehrere ? 'checkbox' : 'radio', name: 'person', checked: an.has(e.wert) }); k.onchange = () => { if (!mehrere) an.clear(); k.checked ? an.add(e.wert) : an.delete(e.wert); };
      return el('label', {}, k, el('span', {}, e.name, ...(e.neben ? [el('small', { textContent: e.neben })] : [])), el('b', { textContent: zahl(e.n) + (e.n === 1 ? ' paper' : ' papers') }));
    }), ...(passt.length > LANG ? [el('p', { textContent: `${zahl(passt.length - LANG)} more. Type a name to find them.` })] : passt.length ? [] : [el('p', { textContent: 'No match' })]));
  };
  suche.oninput = zeichne; suche.onkeydown = e => { if (e.key === 'Enter') e.preventDefault(); }; zeichne(); return { feld: el('div', {}, suche, liste), gewaehlt: () => [...an] };
}

// Zusammenarbeit eines Autors: über den Namen aus OpenAlex oder aus einer Scopus-CSV
export function autorSuche(vorgabe = '') {
  let ausDatei = false; const name = el('input', { type: 'text', value: vorgabe, autocomplete: 'off', placeholder: 'Name or ORCID', required: true }), datei = el('input', { type: 'file', accept: '.csv,text/csv', multiple: true });
  const typ = el('select', {}, ...[['article|review', 'Articles and reviews'], ['article', 'Articles'], ['', 'All types']].map(([v, t]) => new Option(t, v))), key = el('input', { type: 'text', value: merke.lies('openalex-key') || '', autocomplete: 'off', spellcheck: false });
  const ueber = el('div', {}, el('label', {}, 'Author', name), el('label', {}, 'Type', typ), el('p', { textContent: 'The author’s papers come from OpenAlex, a free catalogue of research papers. The name is sent to OpenAlex.' }), el('details', { open: !!key.value }, el('summary', { textContent: 'API key' }), el('label', {}, 'OpenAlex API key (optional)', key)));
  const csv = el('div', { hidden: true }, el('label', {}, 'CSV file from Scopus', datei), el('p', { textContent: 'Export the author’s papers from Scopus as CSV, with affiliations and author keywords. The file can also hold papers by many authors; you then choose one. It is read in your browser and is not sent anywhere.' }));
  const art = ['Search by name', 'Upload Scopus CSV'].map((t, i) => el('button', { type: 'button', textContent: t, onclick: () => stelle(!!i) })), stelle = d => { ausDatei = d; ueber.hidden = d; csv.hidden = !d; name.required = !d; datei.required = d; art.forEach((k, i) => k.setAttribute('aria-pressed', !!i === d)); };
  const wahl = el('div', { className: 'art' }, ...art); wahl.setAttribute('role', 'group'); wahl.setAttribute('aria-label', 'Source'); stelle(false);
  dialog('Show an author’s collaborations', [wahl, ueber, csv], 'Continue', async (signal, melde, halt, frage) => {
    if (ausDatei) {
      const d = await csvDaten([...datei.files], melde), n = new Map(); d.P.forEach(p => new Set(p[5].map(a => a[0])).forEach(a => n.set(a, (n.get(a) || 0) + 1)));
      const l = [...n].sort((x, y) => y[1] - x[1]); let autor = l[0][0];
      if (l[0][1] < .95 * d.P.length || l[1]?.[1] === l[0][1]) {          // sonst ist es der Export eines Autors
        const K = ankreuzen(l.map(([a, n]) => ({ wert: a, name: d.A[a], n })), false, [autor]); await frage(el('div', {}, el('h3', { textContent: 'Choose the author' }), K.feld), 'Show on map'); autor = K.gewaehlt()[0];
      }
      return { ...await behalte(d), autor };
    }
    const O = await import('./openalex.js'), schluessel = key.value.trim(), o = { key: schluessel, signal, melde }; merke.setze('openalex-key', schluessel);
    for (;;) {
      const q = name.value.trim(); if (!q) throw { text: 'Please enter a name.' };
      melde('Searching authors …'); const l = await O.autoren(q, o); if (!l.length) throw { text: 'OpenAlex knows no author with this name.' };
      const K = ankreuzen(l.map(a => ({ wert: a.id, name: a.name, neben: [a.wo, a.themen].filter(Boolean).join(' · '), n: a.n })), true, [l[0].id]);
      await frage(el('div', {}, el('h3', { textContent: 'Choose the author' }), el('p', { textContent: 'OpenAlex sometimes lists one person several times. Tick all entries that are the same person.' }), K.feld), 'Show on map');
      if (name.value.trim() !== q) continue;          // anderer Name: neu suchen
      const ids = l.filter(a => K.gewaehlt().includes(a.id)); if (!ids.length) throw { text: 'Please tick at least one author.' };
      const werte = { worte: '', von: '', bis: '', typ: typ.value, sprache: '', mehr: 'author.id:' + ids.map(a => a.id.split('/').pop()).join('|') };
      return behalte({ ...await O.suche(werte, { ...o, halt, person: ids.map(a => a.id) }), name: ids[0].name, filter: O.filter(werte) });
    }
  });
  name.select();
}

// herkunft: Datei oder Suche, wenn der Name geändert wurde
export const titel = d => d.herkunft ? d.name : 'Research network: ' + (d.name.length > 48 ? d.name.slice(0, 46).trimEnd() + '…' : d.name);          // Vorschlag beim Herunterladen
export function methode(d) {
  const genau = d.S.filter(s => s[3]).length, n = d.P.length, fehlt = (d.geladen ?? d.gesamt) - n, von = d.quelle === 'Scopus' ? `Based on your Scopus export “${d.name}” with ${zahl(d.gesamt)} papers, read in your browser.` : `Based on an OpenAlex search (${d.filter}) that found ${zahl(d.gesamt)} papers.${d.geladen < d.gesamt ? ` It loaded ${zahl(d.geladen)} of them, the most cited first${d.ende ? ` (${d.ende})` : ''}.` : ''}${d.gekuerzt ? ` ${zahl(d.gekuerzt)} papers with very many authors show only the first 100 of them.` : ''}`;
  const art = d.eigen ? 'Filters and colours are your own choice. They find papers by keywords and titles, and each paper counts for one of them.' : { application: 'Each paper has exactly one application, assigned automatically from keywords in its title.', topic: 'Colours show the most frequent primary topics in OpenAlex.', keyword: 'Filters and colours come from the most frequent keywords of these papers. Similar keywords are merged, and each paper counts for one of them.', journal: 'Colours show the most frequent journals.' }[d.gruppe];
  return `${von} ${fehlt ? `${zahl(fehlt)} papers are not on the map because no institute with a known place is given. ` : ''}${d.quelle === 'Scopus' ? 'Institutes are recognised automatically from the affiliations, so a few may be duplicated or misplaced. ' : 'Institutes come from OpenAlex. '}${zahl(genau)} of the ${zahl(d.S.length)} institutes are placed near their real site, the others only in the right city. Sites: ROR, Wikidata and © OpenStreetMap contributors (ODbL). Cities: ${d.quelle === 'Scopus' ? 'GeoNames (CC BY 4.0)' : 'OpenAlex'}. If an author has several institutes, all of them count; a link only forms between institutes of different authors. In clusters, each paper counts once. ${art} Base map: Natural Earth.`;
}

// Leiste oben: eigene Daten laden, SMOS-Karte ein- und ausschalten (aus: zuletzt geladene eigene Daten, sonst leere Karte); bei eigenen Daten steht in der Mitte ihr Name
export function leiste(d, leer) {
  const $ = i => document.getElementById(i); $('laden').onclick = scopus; $('suchen').onclick = openalex; $('autor').onclick = () => autorSuche();
  const an = !d && !leer; $('vorschau').setAttribute('aria-pressed', an); $('vorschau').title = an ? 'Hide the SMOS map' : 'Show the SMOS map';
  $('vorschau').onclick = async () => location.assign(adresse(an ? await gespeichert() ? 'own' : 'none' : ''));
  if (!d) return;
  // Mitte: Name, darunter die Zahl der Paper, neben „Download“ das Entfernen
  const n = d.P.length, stand = $('stand'), bild = pfad => { const h = el('span'); h.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${pfad}"/></svg>`; return h.firstChild; };
  const text = el('span'), name = el('button', { className: 'name', title: 'Change the name', onclick: aendere }, text, bild('M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19zM14 6.5l3.5 3.5'));
  const zahlen = el('small', { textContent: n < d.gesamt ? `${zahl(n)} of ${zahl(d.gesamt)} papers${d.ende ? ', ' + d.ende : ''}` : `${zahl(n)} papers` }), mitte = el('div', { className: 'mitte' }, name, zahlen);
  const beschrifte = () => { text.textContent = d.name; zahlen.title = `${d.quelle}: ${d.herkunft ?? d.name}\n${methode(d)}`; $('meth').textContent = methode(d); };
  function aendere() {
    const feld = el('input', { value: d.name, maxLength: 120, ariaLabel: 'Name of these papers' }); let fertig = false;
    const ende = async nimm => {
      if (fertig) return; fertig = true; const alt = { name: d.name, herkunft: d.herkunft }, original = d.herkunft ?? d.name, neu = feld.value.trim() || original;          // leer: wieder der ursprüngliche Name
      feld.replaceWith(name); if (!nimm || neu === d.name) return;
      Object.assign(d, { name: neu, herkunft: neu === original ? undefined : original }); beschrifte();
      try { await speichere(d); } catch (e) { console.error(e); Object.assign(d, alt); beschrifte(); zahlen.textContent = 'The new name could not be saved.'; }
    };
    feld.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); ende(e.key === 'Enter'); name.focus(); } }; feld.onblur = () => ende(true);
    const { width, height } = name.getBoundingClientRect(); Object.assign(feld.style, { width: width + 'px', height: height + 'px' });          // das Feld ist genau so groß wie der Name
    name.replaceWith(feld); feld.select(); feld.focus();
  }
  const weg = el('button', { className: 'weg', title: 'Remove these papers', ariaLabel: 'Remove these papers', onclick: () => dialog('Remove these papers?', [
    el('p', { textContent: `“${d.name}” and its filters will be deleted from this browser.${d.quelle === 'Scopus' ? ' The CSV file on your computer stays.' : ''}` })
  ], 'Remove', async () => { await ablage('readwrite', s => s.delete('karte')); location.assign(adresse('')); }) }, bild('M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10.3 10.5v5.5M13.7 10.5v5.5'));
  stand.append(mitte); $('export').after(weg); beschrifte(); stand.hidden = false;
}
