"""Schreibt die Tabellen, mit denen die Seite einen Scopus-Export im Browser auswertet (site/scopus.js).

../site/regeln.json: Regeln aus rules.txt mit Land (null = jedes Land), englische Namen, Zusammenlegungen
../site/orte.json:   Ländernamen und Orte ab 1000 Einwohnern (GeoNames, CC BY 4.0), Nebennamen ab 15000
Braucht keinen Export. Neu ausführen, wenn sich rules.txt, en.py oder parse.py ändern.
"""
import collections, json
from pathlib import Path
from b import R, cn, gc, na, rcc
from en import AL, C, CITYDE, D

SITE = Path(__file__).resolve().parent.parent / 'site'
# wie in b.rule(): diese Regeln gelten unabhängig vom Land
FREI = ('ARGANS, Plymouth', 'Université Cadi Ayyad, Marrakesch', 'INRAE Bordeaux (ISPA)')


def orte():
    z = collections.defaultdict(list)
    for c in gc.get_cities().values():
        if c['population'] < 1000: continue
        neben = {na(a) for a in c['alternatenames'] if a.isascii() or len(a) > 3} if c['population'] >= 15000 else set()
        neben = sorted(n for n in neben - {na(c['name'])} if len(n) > 2)
        staat = c['admin1code'] if c['countrycode'] == 'US' else ''
        z[c['countrycode']].append('|'.join([c['name'], f"{c['latitude']:.4f}", f"{c['longitude']:.4f}", str(c['population']), staat, *neben]))
    return z


def main():
    regeln = [[r[0], r[1], r[2], r[3].pattern, None if 'Sewast' in r[0] or 'Réunion' in r[0] or r[0] in FREI else rcc(r), rcc(r)] for r in R]
    for name, d in (('regeln', dict(regeln=regeln, en=D, stadt=C, zusatz=CITYDE, gleich=AL)), ('orte', dict(laender=cn, orte=orte()))):
        (SITE / f'{name}.json').write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':'), sort_keys=name == 'orte'), encoding='utf-8')


if __name__ == '__main__':
    main()
