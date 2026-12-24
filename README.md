# SMOS research network

An interactive world map of the institutes behind research papers on SMOS, ESA's Soil Moisture and Ocean Salinity satellite. Each dot is an institute, coloured by application. Each line joins two institutes with papers in common, and gets thicker with more papers.

You can zoom in to split clusters of nearby institutes, choose or play a range of years, filter by application, and search for an institute or author.

**The paper data is not in this repository.** It comes from a Scopus export, and Scopus restricts republishing. Without it, the page only shows "The data could not be loaded".

## Repository layout

| Path | Contents |
|---|---|
| `site/` | The static page: `index.html`, `karte.js` (all map logic) and `welt.json` (country outlines from Natural Earth) |
| `pipeline/` | Python scripts that turn a Scopus CSV export into the page's data files |

Code comments and identifiers are mostly German. The page itself is in English.

## Building the data

You need Python 3 and your own Scopus CSV export, with affiliations included. Save it as `pipeline/s.csv`, then run:

```bash
cd pipeline
pip install geonamescache==3.0.2
python3 data.py
```

This writes three files to `site/`. Git ignores them, along with all CSV files:

| File | One entry per | Fields |
|---|---|---|
| `institute.json` | institute | name, latitude, longitude, `1` if placed near its real site or `0` if only in the right city, country code |
| `autoren.json` | author | name (the position in the list is the author ID) |
| `paper.json` | paper | year, title, journal, DOI or link, citations, authors with their institutes, application (0 to 7) |

**The pipeline is tuned to one export**, made on 24 December 2026. `data.py` merges some institutes by name (the `AL` table) and stops with an `AssertionError` if any of them is missing. For a different export, edit that table first.

<details>
<summary>Scopus search used for that export</summary>

```
TITLE-ABS-KEY(smos) AND (TITLE-ABS-KEY("soil moisture") OR TITLE-ABS-KEY(salinity) OR TITLE-ABS-KEY(ice)
OR TITLE-ABS-KEY(vegetation) OR TITLE-ABS-KEY(freeze) OR TITLE-ABS-KEY(snow) OR TITLE-ABS-KEY(radiometer)
OR TITLE-ABS-KEY(brightness)) AND LIMIT-TO(SRCTYPE,"j") AND LIMIT-TO(DOCTYPE,"ar") AND LIMIT-TO(LANGUAGE,"English")
```

</details>

## Viewing the map

The page needs no build step, but it must be served over HTTP, because browsers block its data requests on `file://`:

```bash
cd site
python3 -m http.server
```

Then open <http://localhost:8000>. D3 and topojson-client load from a CDN, so you need an internet connection.

## Browser test

`test_page.py` opens the page in Chrome, compares its paper and link counts with the pipeline's, and saves screenshots. Build the data first. The script expects Chrome at `/usr/bin/google-chrome`.

```bash
cd pipeline
pip install playwright
npm install --no-save d3@7.8.5 topojson-client@3.1.0
python3 test_page.py
```

## How papers are counted

- If an author has several institutes, all of them count. A link only forms between institutes of different authors.
- Departments of one university and spelling variants of a name are merged into one institute.
- Each paper counts once within a cluster.
- Each paper has exactly one application, assigned from keywords in its title.
- Society affiliations such as IEEE, and affiliations without a recognisable place, are left out.

## Known limitations

- The coordinates in `pipeline/rules.txt` are approximate. They were not taken from a reference source, only checked against the city in each affiliation.
- Small institutes may be duplicated or assigned wrongly.
- Applications are based on titles alone, because the export has no abstracts.
- Some English institute names are our own translations.
