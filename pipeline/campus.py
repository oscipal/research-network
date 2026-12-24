"""Schreibt die weltweite Institutsliste, mit der die Seite Institute aus eigenen Daten an ihren Standort setzt.

../site/campus.json:     Standorte aus Wikidata (CC0)
../site/campus-osm.json: Standorte aus OpenStreetMap (ODbL), nur für Institute ohne Standort in Wikidata.
                         Eigene Datei, damit die ODbL nur für sie gilt.
Beide: { Land: ["ROR|Breite|Länge|Name|weitere Namen …", …] }, die meistpublizierenden Institute zuerst.
                         * vor der ROR-Kennung: Träger mit vielen eigenen Instituten, etwa CNRS

Namen, Städte und ROR-Kennungen kommen aus dem Institutsverzeichnis von OpenAlex (CC0), das auf ROR (CC0) beruht.
Ein Standort zählt nur, wenn er zur Stadt des Instituts passt. Die Downloads bleiben in campus-quellen/ liegen;
zum Auffrischen den Ordner löschen und das Skript neu ausführen. Braucht pyarrow, fsspec und aiohttp.
"""
import collections, csv, gzip, io, json, re, time, unicodedata, urllib.parse, urllib.request
from math import asin, cos, radians, sin, sqrt
from pathlib import Path

HIER = Path(__file__).resolve().parent
SITE, QUELLEN = HIER.parent / 'site', HIER / 'campus-quellen'
S3 = 'https://openalex.s3.amazonaws.com/'
WIKIDATA = 'https://query.wikidata.org/sparql'
OVERTURE = 'https://overturemaps-us-west-2.s3.amazonaws.com/'
MIN_ARBEITEN = 10          # Institute mit weniger Arbeiten in OpenAlex entfallen
MAX_KM = 40                # so weit darf ein Standort von der Stadt des Instituts entfernt sein
MAX_NAMEN = 8
TRAEGER = 5                # ab so vielen Tochterinstituten; Hochschulen und Kliniken ausgenommen


def hole(datei, url, daten=None):
    ziel = QUELLEN / datei
    if not ziel.exists():
        r = urllib.request.Request(url, urllib.parse.urlencode(daten).encode() if daten else None,
                                   {'User-Agent': 'research-network-map/1.0', 'Accept': 'text/csv, */*'})
        inhalt = urllib.request.urlopen(r, timeout=600).read()
        ziel.parent.mkdir(parents=True, exist_ok=True)
        ziel.write_bytes(inhalt)
    return ziel.read_bytes()


def km(a, b, c, d):
    x = sin(radians(c - a) / 2) ** 2 + cos(radians(a)) * cos(radians(c)) * sin(radians(d - b) / 2) ** 2
    return 12742 * asin(sqrt(x))


def norm(s):
    """Wie norm() in site/campus.js."""
    s = unicodedata.normalize('NFKD', re.sub(r'\([^)]*\)', ' ', s)).encode('ascii', 'ignore').decode().lower()
    s = re.sub(r'\buniv\b', 'university', re.sub(r"['’`]", '', s).replace('&', ' and '))
    return ' '.join(w for w in re.findall(r'[a-z0-9]+', s) if w not in {'the', 'of', 'and', 'for'})


def institute():
    """ROR -> Eintrag; bei Doppelten gilt der zuletzt geänderte."""
    liste = hole('liste.xml', S3 + '?list-type=2&prefix=data/jsonl/institutions').decode()
    D = {}
    for k in sorted(re.findall(r'<Key>([^<]*\.gz)</Key>', liste)):
        for z in gzip.decompress(hole(k.split('institutions/')[1], S3 + k)).splitlines():
            r = json.loads(z)
            g = r.get('geo') or {}
            if r.get('ror') and g.get('latitude') is not None and (r.get('works_count') or 0) >= MIN_ARBEITEN:
                D[r['ror'].split('/')[-1]] = dict(
                    name=r['display_name'], la=g['latitude'], lo=g['longitude'], cc=g.get('country_code') or r.get('country_code') or '',
                    n=r['works_count'], namen=r.get('display_name_alternatives') or [], kurz=r.get('display_name_acronyms') or [],
                    dach=r.get('type') not in ('education', 'healthcare') and sum(a.get('relationship') == 'child' for a in r.get('associated_institutions') or []) >= TRAEGER,
                    wd=((r.get('ids') or {}).get('wikidata') or '').split('/')[-1])
    return D


def wikidata():
    """ROR -> Standorte. Der eigene Standort (P625) steht vor dem des Hauptsitzes (P159)."""
    O = collections.defaultdict(list)
    for datei, pfad in (('wikidata-ort.csv', 'p:P625 ?s. ?s a wikibase:BestRank; psv:P625 ?v.'),
                        ('wikidata-sitz.csv', 'p:P159 ?s. ?s a wikibase:BestRank; pqv:P625 ?v.')):
        q = ('SELECT ?ror ?la ?lo ?g WHERE { ?i wdt:P6782 ?ror; ' + pfad +
             ' ?v wikibase:geoLatitude ?la; wikibase:geoLongitude ?lo. OPTIONAL { ?v wikibase:geoPrecision ?g } }')
        for z in csv.DictReader(io.StringIO(hole(datei, WIKIDATA, dict(query=q)).decode())):
            if float(z['g'] or 0) < .009: O[z['ror']].append((float(z['la']), float(z['lo'])))          # gröber als etwa 1 km: nur Stadt
    return O


def osm():
    """Name -> Mittelpunkte der Hochschul- und Forschungsgelände, dazu Wikidata-Kennung -> Mittelpunkte.

    Overture Maps veröffentlicht die Landnutzung aus OpenStreetMap monatlich als Parquet; gelesen werden nur die nötigen Spalten.
    """
    ziel = QUELLEN / 'osm.json'
    if not ziel.exists():
        import fsspec, pyarrow.compute as pc, pyarrow.parquet as pq
        from concurrent.futures import ThreadPoolExecutor
        schluessel = lambda p: re.findall('<(?:Key|Prefix)>([^<]+)<', urllib.request.urlopen(OVERTURE + '?list-type=2&' + p, timeout=60).read().decode())
        stand = max(k for k in schluessel('prefix=release/&delimiter=/') if k != 'release/')
        teile = [k for k in schluessel(f'prefix={stand}theme=base/type=land_use/') if k.endswith('.parquet')]
        fs = fsspec.filesystem('https', client_kwargs={'trust_env': True})

        def lies(k):
            t = pq.read_table(fs.open(OVERTURE + k, cache_type='none'), columns=['class', 'names', 'bbox', 'wikidata'], pre_buffer=True, use_threads=False,
                              filters=pc.field('class').isin(['university', 'college', 'research_institute', 'institute', 'school', 'education']))
            aus = []
            for r in t.to_pylist():
                if not r['names']: continue
                n = {r['names']['primary'], *(v for _, v in r['names']['common'] or []), *(x['value'] for x in r['names']['rules'] or [])}
                x = r['bbox']
                aus.append([r['class'], round((x['ymin'] + x['ymax']) / 2, 5), round((x['xmin'] + x['xmax']) / 2, 5), r['wikidata'], sorted(filter(None, n))])
            return aus
        with ThreadPoolExecutor(16) as p: ziel.write_text(json.dumps([z for l in p.map(lies, teile) for z in l], ensure_ascii=False))
    N, W = collections.defaultdict(list), collections.defaultdict(list)
    for art, la, lo, wd, namen in json.loads(ziel.read_text()):
        if wd: W[wd].append((la, lo))
        if art == 'school': continue          # Schulen heißen oft wie Institute, nur über Wikidata sicher
        for n in {norm(n) for n in namen}:
            if len(n) > 5: N[n].append((la, lo))
    return N, W


def schreibe(datei, D, orte):
    L = collections.defaultdict(list)
    for ror, i in sorted(D.items(), key=lambda x: -x[1]['n']):
        if ror not in orte: continue
        namen = []
        for n in map(norm, [i['name'], *i['namen'], *(k for k in i['kurz'] if len(k) > 3)]):
            if len(n) > 3 and n not in namen: namen.append(n)
        eigen = norm(i['name'])
        la, lo = orte[ror]
        L[i['cc']].append('|'.join(['*' * i['dach'] + ror, f'{la:.4f}', f'{lo:.4f}', i['name'].replace('|', ' '), *[n for n in namen if n != eigen][:MAX_NAMEN]]))
    (SITE / datei).write_text(json.dumps(L, ensure_ascii=False, separators=(',', ':'), sort_keys=True), encoding='utf-8')
    return sum(map(len, L.values()))


def main():
    D, W = institute(), wikidata()
    nah = lambda i, orte: min((o for o in orte if km(i['la'], i['lo'], o[0], o[1]) <= MAX_KM), key=lambda o: km(i['la'], i['lo'], o[0], o[1]), default=None)
    wd, luecke = {}, {}
    for ror, i in D.items():
        if o := next((o for o in W.get(ror, []) if km(i['la'], i['lo'], *o) <= MAX_KM), None): wd[ror] = o
    N, K = osm()
    for ror, i in D.items():
        if ror in wd: continue
        orte = K.get(i['wd'], []) or [o for n in {norm(i['name']), *map(norm, i['namen'])} for o in N.get(n, [])]
        if o := nah(i, orte): luecke[ror] = o
    print(len(D), 'Institute,', len(wd), 'aus Wikidata,', len(luecke), 'aus OpenStreetMap')
    print(schreibe('campus.json', D, wd), schreibe('campus-osm.json', D, luecke), time.strftime('%Y-%m-%d'))


if __name__ == '__main__':
    main()
