"""Erzeugt aus ../site/*.json eine reduzierte Fassung in ../site/public.

Übrig bleiben je Paper: Jahr, Filter und die Institute je Autor, ohne Reihenfolge.
Titel, Autorennamen, Zeitschrift, DOI und Zitate fallen weg.
paper.json: [Jahr, Filter 0-9 (Namen in filter.json), [[Institute eines Autors], ...]]
"""
import collections, json
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / 'site'
lies = lambda n: json.loads((SITE / f'{n}.json').read_text(encoding='utf-8'))


def main():
    S, P = lies('institute'), lies('paper')
    folge = sorted(range(len(S)), key=lambda i: S[i])       # nach Name statt nach Reihenfolge im Export
    neu = {alt: n for n, alt in enumerate(folge)}
    kurz = []
    for y, _, _, _, _, autoren, kat in P:
        # Für die Linien zählt nur, ob zwei Institute verschiedene Autoren haben: je Kombination genügen zwei
        z = collections.Counter(tuple(sorted(neu[i] for i in st)) for _, st in autoren if st)
        kurz.append([y, kat, [list(k) for k in sorted(z) for _ in range(min(z[k], 2))]])
    kurz.sort()
    ziel = SITE / 'public'
    ziel.mkdir(exist_ok=True)
    for name, l in (('institute', [S[i] for i in folge]), ('paper', kurz)):
        (ziel / f'{name}.json').write_text('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in l) + '\n]\n', encoding='utf-8')
    print(len(kurz), 'Paper,', len(S), 'Institute')


if __name__ == '__main__':
    main()
