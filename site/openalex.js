// OpenAlex-Suche -> Karte. Die Abfragen gehen direkt vom Browser an api.openalex.org.
import { gruppiere, streue } from './netz.js';
import { ladeCampus } from './campus.js';

const API = 'https://api.openalex.org/', JE = 100, zahl = n => n.toLocaleString('en-GB');
export const HOECHSTENS = 5000;          // ohne Schlüssel reicht das Tageskontingent für etwa 100 Seiten zu 100 Papern
const kurz = id => id.split('/').pop();

async function hole(pfad, werte, { key, signal, melde }) {
  const url = API + pfad + '?' + new URLSearchParams({ ...werte, per_page: JE, ...(key ? { api_key: key } : {}) });
  for (let versuch = 0; ; versuch++) {
    let r; try { r = await fetch(url, { signal }); } catch (e) { if (e.name === 'AbortError') throw e; throw { text: 'OpenAlex could not be reached. Please check your connection and try again.' }; }
    if (r.ok) return r.json();
    const f = await r.json().catch(() => ({})), warte = +(f.retryAfter ?? r.headers.get('Retry-After')) || 2 ** versuch;
    if (r.status === 401) throw { text: 'OpenAlex does not accept this API key.' };
    if ((r.status === 429 || r.status >= 500) && warte <= 60 && versuch < 4) {
      if (warte > 3) melde(`OpenAlex is busy. Trying again in ${warte} seconds …`);
      await new Promise((ok, ab) => { const t = setTimeout(ok, warte * 1000 + Math.random() * 500); signal?.addEventListener('abort', () => { clearTimeout(t); ab(signal.reason); }, { once: true }); }); continue;
    }
    if (r.status === 429) throw { text: key ? 'The daily OpenAlex allowance of this API key is used up. It resets at midnight UTC.' : 'OpenAlex limits searches without an API key, and the limit is reached. Enter a free key below, or try again later.' };
    throw { text: r.status < 500 ? `OpenAlex does not understand these filters. ${(f.message || '').slice(0, 160)}` : 'OpenAlex is not available right now. Please try again later.' };
  }
}
async function alle(aufgaben, zugleich = 3) {          // Reihenfolge bleibt erhalten
  const aus = []; let n = 0; await Promise.all(Array.from({ length: zugleich }, async () => { while (n < aufgaben.length) { const i = n++; aus[i] = await aufgaben[i](); } })); return aus;
}

export function filter({ worte, von, bis, typ, sprache, mehr }) {
  const f = [], w = worte.replace(/[,\s]+/g, ' ').trim();          // Kommas trennen bei OpenAlex die Filter
  if (w) f.push('title_and_abstract.search.exact:' + w);
  if (von || bis) f.push(`publication_year:${von || ''}-${bis || ''}`);
  if (typ) f.push('type:' + typ); if (sprache) f.push('language:' + sprache);
  if (mehr.trim()) f.push(mehr.trim().replace(/^,|,$/g, '')); return f.join(',');
}

export async function suche(eingabe, { key, signal, melde }) {
  const o = { key, signal, melde }, werte = { filter: filter(eingabe), sort: 'cited_by_count:desc,publication_date:desc', select: 'id,doi,title,publication_year,authorships,cited_by_count,primary_location,primary_topic,keywords' };
  melde('Searching OpenAlex …');
  const erste = await hole('works', { ...werte, page: 1 }, o), gesamt = erste.meta.count, soll = Math.min(gesamt, HOECHSTENS); if (!gesamt) throw { text: 'OpenAlex found no papers for these filters.' };
  let da = erste.results.length; const stand = () => melde(`Loading ${zahl(da)} of ${zahl(soll)} papers …`, .9 * da / soll); stand();
  const seiten = await alle(Array.from({ length: Math.ceil(soll / JE) - 1 }, (_, i) => async () => { const d = await hole('works', { ...werte, page: i + 2 }, o); da += d.results.length; stand(); return d.results; }));
  const werke = [...new Map([erste.results, ...seiten].flat().map(w => [w.id, w])).values()];

  // Je Autor nur die genaueste Angabe: Träger wie CNRS oder ESA entfallen neben ihrem eigenen Institut
  const inst = new Map(), eigene = a => { const l = a.institutions.filter(i => i.id); return l.filter(i => !l.some(k => k !== i && k.id !== i.id && k.lineage?.includes(i.id) && !i.lineage?.includes(k.id))); };
  const roh = werke.map(w => w.authorships.map(a => ({ id: a.author.id || a.raw_author_name, name: a.author.display_name || a.raw_author_name || 'Unknown', st: eigene(a).map(i => { inst.set(i.id, i); return i.id; }) })));
  const ids = [...inst.keys()], geo = new Map(), liste = ladeCampus(); melde(`Locating ${zahl(ids.length)} institutes …`, .92);
  (await alle(Array.from({ length: Math.ceil(ids.length / JE) }, (_, i) => () => hole('institutions', { filter: 'id:' + ids.slice(i * JE, (i + 1) * JE).map(kurz).join('|'), select: 'id,ror,display_name,geo,country_code' }, o)))).forEach(d => d.results.forEach(i => geo.set(i.id, i)));

  const C = await liste, S = [], nr = new Map(), autor = new Map(), A = [], paper = [];
  const stelle = id => { if (!nr.has(id)) { const i = geo.get(id), g = i?.geo, w = C.nachRor(i?.ror); if (!w && (!g || g.latitude == null || g.longitude == null)) nr.set(id, null); else { nr.set(id, S.length); S.push([i.display_name, w?.la ?? g.latitude, w?.lo ?? g.longitude, w ? 1 : 0, i.country_code || g?.country_code || '']); } } return nr.get(id); };
  werke.forEach((w, n) => {
    const a = roh[n].map(({ id, name, st }) => { if (!autor.has(id)) { autor.set(id, A.length); A.push(name); } return [autor.get(id), st.map(stelle).filter(i => i !== null)]; });
    if (w.publication_year && a.some(([, st]) => st.length)) paper.push({ y: w.publication_year, t: w.title || 'Untitled', j: w.primary_location?.source?.display_name || '', d: w.doi || w.id, c: w.cited_by_count || 0, a, themen: w.primary_topic ? [w.primary_topic.display_name] : [], worte: (w.keywords || []).map(k => k.display_name) });
  });
  if (!paper.length) throw { text: 'OpenAlex found papers, but none of them names an institute that can be placed on the map.' };
  streue(S); const g = gruppiere(paper);
  return { quelle: 'OpenAlex', gesamt, geladen: werke.length, S, A, P: paper.map((p, i) => [p.y, p.t, p.j, p.d, p.c, p.a, g.kat[i]]), KAT: g.namen, gruppe: g.art };
}
