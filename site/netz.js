// Gemeinsames für eigene Daten: Einteilung der Paper in so viele Farbgruppen wie Anwendungen, Streuung von Instituten am selben Ort.

// Anwendung nach Stichwörtern im Titel, dieselben Regeln wie pipeline/klass.py
const MEEREIS = /sea[- ]?ice|ice thickness|thin ice|arctic ice|ice concentration|ice (edge|cover|extent|drift|age|volume|draft)|polynya|lead fraction|ice-ocean|icepack|pack ice|\bmarginal ice|pan-arctic ice|ice development|level ice|fast ice|cryosat|ice-covered (sea|ocean)|sit\b|iceberg|\bseasonal ice|first-year ice/;
const SCHNEE = /freez|froz|thaw|permafrost|snow|ice sheet|antarctic(a)? (plateau|ice)|dome.?c\b|greenland|firn|ice shel|glaci|subglacial|geothermal heat|\bice temperature|ice stream|lake ice|east antarctic|antarctic|concordia|tundra|melt/;
const OZEAN = /salin|\bsss\b|ocean|\bsea\b|sea surface|seawater|marine|plume|\bwinds?\b|hurricane|cyclone|typhoon|storm|mediterran.*(sea|eddy|water)|gulf|eddies|eddy|upwelling|atlantic|pacific|barrier layer|coastal|foam|rossby|el ni[nñ]o|la ni[nñ]a|aquarius(?!.*soil)|carbon dioxide|\bco2\b|alkalinity|phytoplankton|chlorophyll|argo\b|salty|ocean currents?|surface currents?|\bestuar|river discharge|amazon river|density-compens|water mass|freshwater|fresh(er|ening) /;
const WASSER = /drought|flood|runoff|streamflow|discharge|\brain|precipitation|irrigat|crop|yield|agricult|evapotransp|evaporation|hydrolog|water (balance|storage|cycle|resource|budget)|groundwater|landslide|locust|\bfire|wildfire|basin|watershed|catchment|root.?zone|heat ?wave|dust|weather|forecast|land surface model|\bnwp\b|wetland|inundation|food|pest/;
const PFLANZEN = /vegetation|\bvod\b|optical depth|biomass|forest|canopy|canopies|\blai\b|leaf|phenolog|carbon|tree|grass(land)?s?\b|litter|photosynth|gross primary|plant|ndvi|savanna|woody|shrub/;
const GERAET = /calibrat|interferomet|\brfi\b|radio.?frequency interference|interference|antenna|aperture|image reconstruction|reconstruction|\bmiras\b|receiver|instrument|sun\b|solar|galactic|galaxy|faraday|ionospher|polarimet|correlat(or|ion)|radiometer|visibilit|mission|synthesis|payload|array|bias mitigation|noise|super-?resolution|spatial resolution|stability|validation of brightness|brightness temperature|l1c|angular|demonstrat|satellite|imaging|gnss|reflectom|radiometry|electron content/;
export const ANWENDUNGEN = ['Soil moisture', 'Salinity and ocean', 'Sea ice', 'Snow, frost, land ice', 'Vegetation', 'Hydrology and crops', 'Instrument', 'VTEC, ionosphere', 'Solar flux, Sun effects', 'Other'];
export function anwendung(titel) {
  let t = titel.normalize('NFKD').toLowerCase().replace(/[‐–‑]/g, '-');
  t = t.replace(/soil moisture (and|&) ocean salinity|soil moisture ocean salinity|ocean salinity and soil moisture/g, 'smos').replace(/soil moisture active[ /,-]*(and )?passive/g, 'smap').replace(/nonfrozen|non-frozen/g, '');
  const h = r => r.test(t);
  if (h(/\bvtec\b|\btec\b|electron content|ionospher|plasmaspher|faraday rotation/) && !h(/ice.?sheet/)) return 7;
  if (h(/solar.{0,12}(flux|radio|burst|flare|activity|observation|radiation.{0,12}seen)|space weather|\bsun\b(?!-induced)|sun-?glint|f10\.7/)) return 8;
  if (h(/electroacoustic|light-emitting|ontology-based/)) return 9;
  if (h(/soil salin|salini[sz]ation|saline soil/) && !h(/sea surface/)) return 0;
  if (h(/vegetation/) && h(/aquarius/)) return 4;
  if (h(/salin(?!e (lake|soil))|\bsss\b/) && !h(/soil salin|salinization/)) return h(/sea ice/) && !h(/sea surface salin/) ? 2 : 1;
  if (h(MEEREIS)) return 2;
  if (h(SCHNEE)) return 3;
  if (h(/soil.{0,3}moisture|soil water|soil wetness|\bssm\b/)) {          // Bodenfeuchte als Mittel zum Zweck zählt zur Anwendung
    if (h(/drought|flood|runoff|streamflow|rainfall (estim|correct|product|accum)|precipitation|irrigat|crop|yield|agricultur|evapotransp|landslide|locust|\bfires?\b|wildfire|hydrolog|groundwater|water balance|forecast|discharge|heat ?wave|dust/)) return 5;
    if (h(/(vod\b|vegetation optical depth|biomass|carbon)/) && !h(/^(soil moisture|smos soil)/)) return 4;
    return h(/radio.?frequency interference|\brfi\b/) ? 6 : 0;
  }
  if (h(OZEAN) && !h(/windsat|wind farm|window/)) return 1;
  if (h(PFLANZEN) && !h(/emissivity|emission|roughness|irrig|crop|drought|burn/)) return 4;
  if (h(WASSER) && !h(/reconstruction|interferom/) && !(h(/brightness/) && !h(/drought|flood|hydrolog|runoff|river|groundwater|streamflow/))) return 5;
  if (h(/calibrat|interferomet|\brfi\b|interference|antenna|aperture|reconstruction|\bmiras\b|receiver|visibilit|faraday|ionospher|galactic|\barray/)) return 6;
  if (h(/moisture|\bssm\b|soils?\b|smap(?!.*salin)|roughness|dielectric|emissivity|emission|\blmeb\b|l-meb|land surface/)) return 0;
  if (h(PFLANZEN)) return 4;
  if (h(GERAET) || h(/apodi[sz]ation|\brfis?\b|\bl1a\b|level 1c|fibre-optic|flat target|quantum|resolution|15-km|trihex|operations|errors? at/)) return 6;
  if (h(/aquifer|river/)) return 5;
  return h(/downscal|assimilat|heterogeneity|land parameter|elbara|topograph|passes over|geos-5|cosmos/) ? 0 : 9;
}

const FACH = /\bsmos\b|\bsmap\b|soil.{0,3}moisture|salinity|sea[- ]?ice|brightness temperature|radiomet|\bl-band\b/i;
// paper: [{ t: Titel, themen: [...], worte: [...], j: Zeitschrift }], themen aus OpenAlex, worte = Stichwörter.
// Liefert Gruppennamen (null = leer, die letzte ist Other), Art und je Paper die Gruppe.
export function gruppiere(paper) {
  // Passt der Datensatz zum Fachgebiet der SMOS-Karte, gelten deren Anwendungen, sonst die häufigsten Themen
  if (paper.filter(p => FACH.test(p.t)).length >= .4 * paper.length) return { art: 'application', namen: ANWENDUNGEN, kat: paper.map(p => anwendung(p.t)) };
  const klein = s => s.trim().toLowerCase(), zaehle = l => { const z = new Map(); l.forEach(ts => new Set(ts.map(klein)).forEach(t => t && z.set(t, (z.get(t) || 0) + 1))); return z; };
  const REST = ANWENDUNGEN.length - 1, haeufigstes = l => Math.max(0, ...zaehle(l).values());
  let themen = paper.map(p => p.themen), art = 'topic';
  if (!haeufigstes(themen) || haeufigstes(themen) > .5 * paper.length) { themen = paper.map(p => p.worte); art = 'keyword'; }          // eine enge Suche hat nur ein Thema
  if (themen.filter(t => t.length).length < .4 * paper.length) { themen = paper.map(p => p.j ? [p.j] : []); art = 'journal'; }
  if (art === 'keyword') { const z = zaehle(themen); themen = themen.map(ts => ts.filter(t => z.get(klein(t)) <= .5 * paper.length)); }          // ein Stichwort fast aller Paper trennt nichts
  const kat = new Array(paper.length).fill(REST), namen = new Array(REST + 1).fill(null);
  for (let k = 0; k < REST; k++) {          // jeweils das häufigste Thema unter den noch nicht eingeteilten Papern
    const z = zaehle(themen.filter((_, i) => kat[i] === REST)); let best = null; for (const [t, n] of z) if (!best || n > best[1]) best = [t, n]; if (!best) break;
    themen.forEach((ts, i) => { if (kat[i] !== REST) return; const t = ts.find(t => klein(t) === best[0]); if (t) { kat[i] = k; namen[k] ??= t.trim(); } });
    namen[k] = namen[k][0].toUpperCase() + namen[k].slice(1);
  }
  if (kat.includes(REST)) namen[REST] = 'Other';
  return { art, namen, kat };
}

// Institute mit denselben Koordinaten spiralförmig verteilen, damit sie sich nicht verdecken (wie pipeline/data.py)
export function streue(S) {
  const ort = new Map(); S.forEach((s, i) => { const k = s[1].toFixed(3) + ',' + s[2].toFixed(3); if (!ort.has(k)) ort.set(k, []); ort.get(k).push(i); });
  for (const l of ort.values()) if (l.length > 1) { const f = Math.cos(S[l[0]][1] * Math.PI / 180) || 1; l.forEach((i, m) => { const r = .012 * Math.sqrt(m), t = m * 2.39996; S[i][1] += r * Math.sin(t); S[i][2] += r * Math.cos(t) / f; }); }
}

// Hält die Seite bei langen Rechnungen bedienbar
export function atmer() { let t = performance.now(); return async () => { if (performance.now() - t > 40) { await new Promise(r => setTimeout(r)); t = performance.now(); } }; }
