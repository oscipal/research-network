// OpenAlex-Suche -> Karte. Die Abfragen gehen direkt vom Browser an api.openalex.org.
import { gruppiere, streue } from './netz.js';
import { ladeCampus } from './campus.js';

const API = 'https://api.openalex.org/', SUCHE = .001, LISTE = .0001, zahl = n => n.toLocaleString('en-GB');          // Preise je Abfrage in Dollar
const OHNE_KEY = 10000;          // mehr Treffer je Suche gibt OpenAlex nur mit Schlüssel heraus (cursor statt page)
const kurz = id => id.split('/').pop();
let JE = 200;          // Paper je Abfrage; dokumentiert sind 100, angenommen werden 200 zum selben Preis

// Eine Abfrage mit Wiederholung. o.rest ist das übrige Tageskontingent in Dollar, wie OpenAlex es meldet.
// ende: das Laden kann hier nicht weitergehen, schon geladene Paper bleiben aber brauchbar.
async function hole(pfad, werte, o) {
  for (let versuch = 0; ; versuch++) {
    const url = API + pfad + '?' + new URLSearchParams({ ...(pfad.includes('/') ? {} : { per_page: pfad === 'works' ? JE : 100 }), ...werte, ...(o.key ? { api_key: o.key } : {}) });
    let r, f = {}; try { r = await fetch(url, { signal: o.signal }); if (r.ok) { const d = await r.json(); o.rest = parseFloat(r.headers.get('X-RateLimit-Remaining-USD') ?? NaN); return d; } }
    catch (e) { if (e.name === 'AbortError') throw e; r = null; }
    if (r) f = await r.json().catch(() => ({}));
    const warte = +(f.retryAfter ?? r?.headers.get('Retry-After')) || 2 ** versuch, meldung = String(f.message || '');
    if (r?.status === 401) throw { text: o.key ? 'OpenAlex does not accept this API key.' : 'OpenAlex needs an API key for this search. Enter a free key below.' };
    if (r?.status === 400 && JE > 100 && /per.?page/i.test(meldung)) { JE = 100; continue; }
    if ((!r || r.status === 429 || r.status >= 500) && warte <= 60 && versuch < (o.da ? 8 : 4) && !o.halt?.aborted) {
      if (warte > 3) o.melde(`${r ? 'OpenAlex is busy' : 'No connection to OpenAlex'}. Trying again in ${Math.round(warte)} seconds …`, undefined, o.da > 0);
      await schlafe(warte * 1000 + Math.random() * 500, o); continue;
    }
    if (!r) throw { ende: 'connection lost', text: 'OpenAlex could not be reached. Please check your connection and try again.' };
    if (r.status === 429) throw { ende: warte <= 60 ? 'OpenAlex is too busy' : 'daily allowance used up', text: o.key ? 'The daily OpenAlex allowance of this API key is used up. It resets at midnight UTC.' : 'OpenAlex limits searches without an API key, and the limit is reached. Enter a free key below, or try again later.' };
    if (r.status >= 500) throw { ende: 'OpenAlex stopped answering', text: 'OpenAlex is not available right now. Please try again later.' };
    throw { text: `OpenAlex does not understand these filters. ${meldung.slice(0, 160)}` };
  }
}
const schlafe = (ms, { signal, halt }) => new Promise((ok, ab) => {
  const t = setTimeout(ok, ms); signal?.addEventListener('abort', () => { clearTimeout(t); ab(signal.reason); }, { once: true }); halt?.addEventListener('abort', () => { clearTimeout(t); ok(); }, { once: true });
});

// Orte der Institute: höchstens 100 Kennungen je Abfrage
const verorte = async (ids, o) => (await hole('institutions', { filter: 'id:' + ids.map(kurz).join('|'), select: 'id,ror,display_name,geo,country_code' }, o)).results;

export function filter({ worte, von, bis, typ, sprache, mehr }) {
  const f = [], w = worte.replace(/[,\s]+/g, ' ').trim();          // Kommas trennen bei OpenAlex die Filter
  if (w) f.push('title_and_abstract.search.exact:' + w);
  if (von || bis) f.push(`publication_year:${von || ''}-${bis || ''}`);
  if (typ) f.push('type:' + typ); if (sprache) f.push('language:' + sprache);
  if (mehr.trim()) f.push(mehr.trim().replace(/^,|,$/g, '')); return f.join(',');
}

// Autoren zu einem Namen oder einer ORCID, die passendsten zuerst
export async function autoren(name, { key, signal, melde }) {
  const orcid = name.match(/\b\d{4}-\d{4}-\d{4}-\d{3}[\dX]\b/i)?.[0], o = { key, signal, melde, da: 0 };
  return (await hole('authors', { ...(orcid ? { filter: 'orcid:' + orcid } : { search: name }), per_page: 25, select: 'id,display_name,works_count,last_known_institutions,topics' }, o)).results.filter(a => a.works_count).map(a => ({
    id: a.id, name: a.display_name, n: a.works_count, wo: (a.last_known_institutions || []).slice(0, 2).map(i => i.display_name).join(', '), themen: (a.topics || []).slice(0, 2).map(t => t.display_name).join(', ') }));
}

const VOLLE = 100;          // so viele Paper mit gekürzter Autorenliste werden für einen Autor einzeln nachgeladen (kostet kein Kontingent)

// Lädt alle Treffer, die meistzitierten zuerst. halt: Signal, mit dem Geladenen aufzuhören.
// person: Kennungen eines Autors, die zusammen als eine Person zählen; der Datensatz nennt sie dann in autor.
export async function suche(eingabe, { key, signal, halt, melde, person = [] }) {
  const o = { key, signal, halt, melde, da: 0, rest: NaN }, grund = filter(eingabe), werte = { sort: 'cited_by_count:desc,publication_date:desc', select: 'id,doi,title,publication_year,authorships,cited_by_count,primary_location,keywords,is_authors_truncated' };
  let gesamt = 0, soll = 0, ende = '', nachgeladen = 0, gekuerzt = 0;
  const paper = new Map(), autor = new Map(), A = [], inst = new Map(), offen = [];          // inst: Kennung -> Nummer, offen: noch ohne Ort
  const instNr = id => { if (!inst.has(id)) { inst.set(id, inst.size); offen.push(id); } return inst.get(id); };
  // Je Autor nur die genaueste Angabe: Träger wie CNRS oder ESA entfallen neben ihrem eigenen Institut
  const eigene = a => { const l = a.institutions.filter(i => i.id); return l.filter(i => !l.some(k => k !== i && k.id !== i.id && k.lineage?.includes(i.id) && !i.lineage?.includes(k.id))); };
  // Listen kürzt OpenAlex auf 100 Autoren, dann fehlt der gesuchte vielleicht
  const ergaenze = async d => {
    if (person.length) for (const w of d.results) if (w.is_authors_truncated && !paper.has(w.id)) {
      if (nachgeladen++ < VOLLE) try { w.authorships = (await hole('works/' + kurz(w.id), { select: 'id,authorships' }, o)).authorships; continue; } catch (e) { if (!e.ende && !e.text) throw e; }
      gekuerzt++; if (!w.authorships.some(a => person.includes(a.author.id))) w.authorships.push({ author: { id: person[0] }, institutions: [] });
    }
    nimm(d);
  };
  const nimm = d => {          // sofort eindampfen, die Antworten selbst wären bei großen Suchen zu viel für den Speicher
    for (const w of d.results) if (!paper.has(w.id)) paper.set(w.id, { y: w.publication_year, t: w.title || 'Untitled', j: w.primary_location?.source?.display_name || '', d: w.doi || w.id, c: w.cited_by_count || 0,
      a: w.authorships.map(a => { const id = person.includes(a.author.id) ? person[0] : a.author.id || a.raw_author_name; if (!autor.has(id)) { autor.set(id, A.length); A.push(a.author.display_name || a.raw_author_name || 'Unknown'); } return [autor.get(id), eigene(a).map(i => instNr(i.id))]; }),
      worte: (w.keywords || []).map(k => k.display_name) });
    o.da = paper.size; const reicht = o.da + Math.floor(o.rest / SUCHE) * JE;
    melde(`Loading ${zahl(o.da)} of ${zahl(soll)} papers …${reicht < soll ? ` Your OpenAlex allowance for today covers about ${zahl(Math.round(reicht / 1000) * 1000)}.` : ''}`, .9 * o.da / soll, true);
  };
  const orte = new Map(), ohneHalt = { key, signal, melde, da: 1 }, reihe = [0, 1, 2].map(() => Promise.resolve()); let dran = 0, gefragt = 0, laufend = 0;          // läuft neben dem Laden her, damit das Kontingent dafür noch reicht
  const orteNach = mindestens => { while (offen.length && offen.length >= mindestens) { const ids = offen.splice(0, 100), k = dran++ % 3; reihe[k] = reihe[k].then(async () => { gefragt += ids.length; try { (await verorte(ids, ohneHalt)).forEach(i => orte.set(i.id, i)); } catch (e) { if (!e.ende) throw e; ende ||= e.ende; } }); reihe[k].catch(() => {}); } return Promise.all(reihe); };
  // false: aufhören, weil gewünscht oder weil der Rest des Kontingents für die Orte gebraucht wird
  const weiter = () => { if (!ende && halt?.aborted) ende = 'stopped early'; if (!ende && o.rest < SUCHE * (laufend + 1) + LISTE * ((inst.size - gefragt) / 100 + 6 * (laufend + 1))) ende = 'daily allowance used up'; return !ende; };
  const seite = async (mehr, extra = '') => { laufend++; let d; try { d = await hole('works', { ...werte, filter: grund + extra, ...mehr }, o); } finally { laufend--; } await ergaenze(d); orteNach(100); return d; };
  const versuche = async f => { try { await f(); } catch (e) { if (!e.ende || !o.da) throw e; ende ||= halt?.aborted ? 'stopped early' : e.ende; } };

  const liste = ladeCampus(); melde('Searching OpenAlex …');
  const erste = await hole('works', { ...werte, filter: grund, page: 1 }, o); gesamt = erste.meta.count; if (!gesamt) throw { text: 'OpenAlex found no papers for these filters.' };
  soll = key ? gesamt : Math.min(gesamt, OHNE_KEY);
  JE = Math.min(JE, erste.meta.per_page || JE); await ergaenze(erste); orteNach(100);
  if (soll <= OHNE_KEY) {          // so weit reichen Seitenzahlen
    const seiten = Math.ceil(soll / JE); let n = 2; await Promise.all(Array.from({ length: 4 }, () => versuche(async () => { while (n <= seiten && weiter()) await seite({ page: n++ }); })));
    if (soll < gesamt) ende ||= 'more needs an API key';
  } else await versuche(async () => {          // darüber geht es nur der Reihe nach: vier Reihen nach Jahren, jede beginnt mit den meistzitierten
    const jahre = (await hole('works', { filter: grund, group_by: 'publication_year', per_page: 200 }, o)).group_by.map(g => [+g.key, g.count]).filter(([y]) => y).sort((x, y) => x[0] - y[0]);
    const viertel = jahre.reduce((s, [, n]) => s + n, 0) / 4, reihen = []; let von = '', n = 0;
    jahre.forEach(([y, m], i) => { n += m; if (i === jahre.length - 1) reihen.push(`${von}-`); else if (n >= viertel && reihen.length < 3) { reihen.push(`${von}-${y}`); von = y + 1; n = 0; } });
    await Promise.all(reihen.map(r => versuche(async () => { let cursor = '*'; while (cursor && weiter()) { const d = await seite({ cursor }, r === '-' ? '' : ',publication_year:' + r); cursor = d.results.length ? d.meta.next_cursor : null; } })));
  });
  melde(`Locating ${zahl(inst.size)} institutes …`, .92); await orteNach(1);

  // Nur Institute mit Ort bekommen eine Nummer auf der Karte
  const C = await liste, S = [], nr = [...inst.keys()].map(id => { const i = orte.get(id), g = i?.geo, w = C.nachRor(i?.ror); if (!w && (!g || g.latitude == null || g.longitude == null)) return -1; S.push([i.display_name, w?.la ?? g.latitude, w?.lo ?? g.longitude, w ? 1 : 0, i.country_code || g?.country_code || '']); return S.length - 1; });
  const P = []; for (const p of paper.values()) { p.a.forEach(a => a[1] = a[1].map(i => nr[i]).filter(i => i >= 0)); if (p.y && p.a.some(a => a[1].length)) P.push(p); }
  if (!P.length) throw { text: 'OpenAlex found papers, but none of them names an institute that can be placed on the map.' };
  P.sort((x, y) => y.c - x.c); streue(S); const g = gruppiere(P);
  return { quelle: 'OpenAlex', gesamt, geladen: paper.size, ende: paper.size < gesamt ? ende : '', S, A, P: P.map((p, i) => [p.y, p.t, p.j, p.d, p.c, p.a, g.kat[i]]), KAT: g.namen, gruppe: g.art, W: g.W, ...(person.length ? { autor: autor.get(person[0]), nurAutor: true, gekuerzt } : {}) };
}
