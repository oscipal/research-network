# SMOS research network

An interactive world map of the institutes behind research papers on SMOS, ESA's Soil Moisture and Ocean Salinity satellite. Each dot is an institute, coloured by application. Each line joins two institutes with papers in common, and gets thicker with more papers.

You can zoom in to split clusters of nearby institutes, choose or play a range of years, filter by application, and search for an institute or author.

The map is published at <https://oscipal.github.io/research-network/>.

## Data

The map can show two datasets:

- **OpenAlex preview (default).** It is in `site/preview/` and built only from [OpenAlex](https://openalex.org), whose data is free to reuse (CC0).
- **Your own Scopus export.** To load it, build the files as described below and add `?data=local` to the address of your local copy. The files are not in this repository, because Scopus restricts republishing, and Git ignores them.

## Repository layout

| Path | Contents |
|---|---|
| `site/` | The static page: `index.html`, `karte.js` (all map logic) and `welt.json` (country outlines from Natural Earth) |
| `site/preview/` | The OpenAlex dataset |
| `pipeline/` | Python scripts that build the data files from OpenAlex or from a Scopus CSV export |
| `.github/workflows/pages.yml` | Publishes `site/` to GitHub Pages when a push to `main` changes it |

Code comments and identifiers are mostly German. The page itself is in English.

## Viewing the map

The page needs no build step, but it must be served over HTTP, because browsers block its data requests on `file://`:

```bash
cd site
python3 -m http.server
```

Then open <http://localhost:8000>, or <http://localhost:8000/?data=local> for your own Scopus data. D3 and topojson-client load from a CDN, so you need an internet connection.

## Rebuilding the OpenAlex preview

You need Python 3 and an internet connection. No packages or API key are required, but you can set `OPENALEX_API_KEY` if you have one.

```bash
cd pipeline
python3 openalex.py
```

This overwrites the files in `site/preview/`.

## Building from a Scopus export

You need Python 3 and your own Scopus CSV export, with affiliations included. Save it as `pipeline/s.csv`, then run:

```bash
cd pipeline
pip install geonamescache==3.0.2
python3 data.py
```

This writes three files to `site/`. Git ignores them, along with all CSV files. The files in `site/preview/` have the same format:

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

## Browser test

`test_page.py` checks the page with Scopus data: it opens the page in Chrome, compares its paper and link counts with the pipeline's, and saves screenshots. Build that data first. The script expects Chrome at `/usr/bin/google-chrome`.

```bash
cd pipeline
pip install playwright
npm install --no-save d3@7.8.5 topojson-client@3.1.0
python3 test_page.py
```

## How papers are counted

- If an author has several institutes, all of them count. A link only forms between institutes of different authors.
- Each paper counts once within a cluster.
- Each paper has exactly one application, assigned from keywords in its title.

The datasets treat institutes differently:

- **OpenAlex:** institutes and coordinates are taken from OpenAlex. A parent body such as CNRS is left out where the author's laboratory is listed.
- **Scopus:** departments of one university and spelling variants of a name are merged. Society affiliations such as IEEE, and affiliations without a recognisable place, are left out.

## Known limitations

- Applications are based on titles alone, so some papers may be in the wrong group.
- **OpenAlex:** institutes are placed at city level, many keep their original-language names, and a university sometimes appears alongside its own laboratory.
- **Scopus:** the coordinates in `pipeline/rules.txt` are approximate. They were not taken from a reference source, only checked against the city in each affiliation. Small institutes may be duplicated or assigned wrongly, and some English institute names are our own translations.
