// Prüft die Zuordnung zur weltweiten Institutsliste (site/campus.js, site/scopus.js): node test_campus.mjs
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { campus, abstand } from '../site/campus.js'; import { verorter, baue } from '../site/scopus.js';
const J = f => JSON.parse(readFileSync(new URL(`../site/${f}.json`, import.meta.url))), C = campus([J('campus'), J('campus-osm')]), R = J('regeln'), O = J('orte'), ort = verorter(R, O, C);
const nah = (a, name, la, lo, km = 5) => { const p = ort(a); assert.equal(p?.name, name, a); assert.equal(p.genau, 1, a); assert.ok(abstand(p.la, p.lo, la, lo) < km, `${a}: ${p.la}, ${p.lo}`); };
const nurStadt = a => assert.equal(ort(a)?.genau, 0, a);

nah('Department of Biology, Uppsala University, Uppsala, Sweden', 'Uppsala University', 59.858, 17.63);
nah('School of Biology, University of Queensland, Brisbane, QLD, Australia', 'The University of Queensland', -27.497, 153.013);          // Artikel im Namen
nah('Universidad de la Habana, Havana, Cuba', 'University of Havana', 23.137, -82.382);                                                  // Nebenname
nah('Department of Biology, National University of Singapore, Singapore, Singapore', 'National University of Singapore', 1.296, 103.777); // nicht die Duke-NUS Medical School
nah('Department of Biology, Bangor University, Bangor, United Kingdom', 'Bangor University', 53.229, -4.13);                              // auch Bangor in Nordirland
nah('Rosenstiel School, University of Miami, Miami, Florida, United States', 'University of Miami', 25.72, -80.28, 8);
nurStadt('Universidad Nacional Autónoma de México, Cancún, Mexico');          // Standort in Mexiko-Stadt
nurStadt('Centre National de la Recherche Scientifique, Rennes, France');    // Sitz in Paris
nurStadt('Laboratory of Imaginary Things, Uppsala, Sweden');
assert.equal(ort('Laboratory of Imaginary Things, Nowhere, Sweden'), null);
assert.equal(C.nachRor('https://ror.org/048a87296').name, 'Uppsala University'); assert.equal(C.nachRor(null), null); assert.equal(C.nachRor('https://ror.org/000000000'), null);

// Schreibweisen desselben Instituts werden ein Punkt; ohne Liste geht es auf Stadtebene
const z = (a, y) => ({ Title: 'T' + y, Year: '2020', Affiliations: a, 'Authors with affiliations': `Doe J., ${a}` });
const zeilen = [z('Uppsala University, Uppsala, Sweden', 1), z('Uppsala Universitet, Uppsala, Sweden', 2)];
assert.deepEqual((await baue(zeilen, R, O, C)).S.map(s => [s[0], s[3]]), [['Uppsala University', 1]]);
assert.ok((await baue(zeilen, R, O, campus([{}, {}]))).S.every(s => s[3] === 0));
console.log('ok');
