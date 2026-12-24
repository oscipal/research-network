// Weltweite Institutsliste für eigene Daten: findet ein Institut nach Name und Land oder nach ROR-Kennung.
// Die Tabellen campus.json (Wikidata) und campus-osm.json (OpenStreetMap) schreibt pipeline/campus.py.

const KLEIN = new Set(['the', 'of', 'and', 'for']), WEIT = 45;
// wie norm() in pipeline/campus.py
export const norm = s => (s.replace(/\([^)]*\)/g, ' ').normalize('NFKD').replace(/['’`]/g, '').replace(/[^\x00-\x7f]/g, '').toLowerCase().replaceAll('&', ' and ').replace(/\buniv\b/g, 'university').match(/[a-z0-9]+/g) || []).filter(w => !KLEIN.has(w)).join(' ');
// Schreibweisen vom ganzen Namen bis zum Teil vor einem Gedankenstrich: “University of Campinas – UNICAMP”, “Diamond Light Source Ltd.”
const formen = name => { const n = norm(name); return new Set([n, n.replace(/ (ltd|limited|inc|llc|gmbh|corp|corporation|co ltd)$/, ''), n.replace(/^(us|u s) /, ''), norm(name.split(/\s[-–—]\s/)[0])].filter(x => x.length > 3)); };
export function abstand(a, b, c, d) { const p = Math.PI / 180, x = Math.sin((c - a) * p / 2) ** 2 + Math.cos(a * p) * Math.cos(c * p) * Math.sin((d - b) * p / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); }

// Ohne die Liste geht es auf Stadtebene weiter
export const ladeCampus = () => Promise.all(['campus', 'campus-osm'].map(f => fetch(new URL(f + '.json', import.meta.url)).then(r => r.ok ? r.json() : {}).catch(() => ({})))).then(campus);

export function campus(listen) {
  const laender = new Map(); let kennung = null;
  const eintraege = cc => listen.flatMap(L => L[cc] || []).map(z => { const [ror, la, lo, name, ...neben] = z.split('|'), dach = ror[0] === '*'; return { ror: dach ? ror.slice(1) : ror, dach, la: +la, lo: +lo, name, neben }; });
  const namen = cc => {          // je Land erst bei Bedarf
    if (!laender.has(cc)) {
      const m = new Map(); laender.set(cc, m);
      for (const e of eintraege(cc)) for (const n of new Set([norm(e.name), ...e.neben])) if (n.length > 3) { if (!m.has(n)) m.set(n, []); m.get(n).push(e); }
    }
    return laender.get(cc);
  };
  return {
    // staedte: alle Orte, die die Affiliation nennen könnte. Ein Standort weit weg von ihnen gehört zu einem anderen Institut oder Campus.
    // ohneDach: Träger wie CNRS nicht nehmen, weil ihr Sitz nichts über das einzelne Institut sagt
    nachName(name, cc, staedte = [], ohneDach = false) {
      const m = namen(cc), nah = e => staedte.some(s => abstand(e.la, e.lo, s.la, s.lo) <= WEIT);
      for (const n of [...staedte.slice(0, 1).map(s => norm(name + ' ' + s.name)), ...formen(name)]) {          // “University of California” + Davis
        let l = (m.get(n) || []).filter(e => !ohneDach || !e.dach); if (staedte.length) l = l.filter(nah); else if (l.length > 1) continue;
        if (l.length) return l.find(e => norm(e.name) === n) || l[0];          // eigener Name vor Nebennamen, sonst das größte Institut
      }
      return null;
    },
    nachRor(ror) {
      if (!ror) return null;
      kennung ??= new Map(listen.flatMap(L => Object.keys(L)).flatMap(eintraege).map(e => [e.ror, e])); return kennung.get(ror.split('/').pop()) || null;
    }
  };
}
