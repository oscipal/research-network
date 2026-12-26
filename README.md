# SMOS research network

An interactive world map of the institutes behind research papers on SMOS, ESA's Soil Moisture and Ocean Salinity satellite. Each dot is an institute, coloured by keyword, or in one neutral colour if you switch the colours off. Each line joins two institutes with papers in common, and gets thicker with more papers.

You can zoom in to split clusters of nearby institutes, choose or play a range of years, filter by keyword, and search for an institute.

The map is published at <https://oscipal.github.io/research-network/>.

## Data

The network comes from a Scopus export made on 24 December 2026 and shows 1,409 papers and 974 institutes. The map can load it in two forms:

- **Public data (default).** The files in `site/public/` hold only the year, filter and institutes of each paper. Paper titles, keywords, authors, journals, DOIs and citation counts are left out, because Scopus restricts republishing.
- **Full data.** With your own export, you can build the full files as described below and add `?data=local` to the address of your local copy. The side panel then also lists papers and authors, and you can search for authors. Git ignores these files.

## Showing your own papers

Buttons in the panel at the top replace the SMOS preview with other papers. The info button at the top right shows these instructions on the website.

### From Scopus

You need access to Scopus, for example through your university.

1. Search in Scopus and select the papers you want.
2. Choose **Export**, then **CSV**. Scopus asks you to sign in.
3. Tick these fields:

   | Group | Fields |
   |---|---|
   | Citation information | Author(s), Document title, Year, EID, Source title, Citation count, DOI |
   | Bibliographical information | **Affiliations** |
   | Abstract & keywords | **Author keywords** |

4. On the website, click **Upload Scopus CSV** and choose the file. If you exported in several parts, choose all the files at once. Papers that are in more than one file count once.

Affiliations and author keywords are not always ticked at first. The map cannot work without the affiliations. The colour filters are built from the author keywords; without them, they show journals instead. RIS and BibTeX files do not work. Do not save the CSV again in Excel, which can damage it. The file is read in your browser and is not sent anywhere.

### From OpenAlex

[OpenAlex](https://openalex.org) is a free, open catalogue of research papers. You do not need an account.

1. Click **Search OpenAlex**.
2. Enter the words to find in titles and abstracts. Write `AND`, `OR` and `NOT` in capitals, put phrases in quotes, and use `*` for word endings. For example:

   ```
   smos AND ("soil moisture" OR salinity OR ionospher*)
   ```

3. Choose years, type and language if you like. **More filters and API key** accepts any other [OpenAlex filter](https://help.openalex.org/api/), for example `cited_by_count:>10`.
4. Click **Search**.

The map loads every paper the search finds, the most cited first. Without a key, OpenAlex gives at most 10,000 papers per search and about 20,000 a day. A [free API key](https://openalex.org/settings/api) lifts the limit per search and allows about 200,000 papers a day. If the allowance runs out, the map shows what was loaded, and **Show loaded papers** stops a long search early. The key is stored only in your browser and sent only to OpenAlex.

### Collaborations of one author

**Find author** shows who one author worked with over the years. There are two ways to load the papers:

- **Search by name** finds the author in OpenAlex, by name or ORCID. OpenAlex sometimes lists one person several times, so you can tick several entries. For papers with more than 100 authors, the full author list is loaded for the first 100 such papers; the others show only the first 100 authors.
- **Upload Scopus CSV** reads an export as described above. If one author is on nearly all the papers, the map shows that author. Otherwise you choose one from a list.

In papers that are already loaded, type a name in the search field on the map, or click an author in the list of an institute. **Show all papers** goes back.

The map then shows only this author's papers. Rings mark the author's own institutes. Lines join them only to the institutes of the co-authors, not the co-authors' institutes to each other. The side panel lists co-authors, partner institutes and the author's own institutes, each with a small chart of the joint papers per year. The timeline, **Play**, the filters and the downloads apply to this view too. Click a co-author to see the joint papers.

The SMOS preview has no author names, so an author can only be shown from OpenAlex or your own export.

### Where institutes are placed

Institutes in your own papers are looked up in a worldwide list, by name for Scopus and by ROR ID for OpenAlex, and placed near their real site. A match only counts if it is close to a city named in the affiliation. Institutes that are not in the list are placed in their city. The dot's details say which of the two applies.

### After loading

The loaded data stays in your browser and is shown at `?data=own`. Its name is in the centre of the top panel. Click the name to change it, also for downloads. The bin next to **Download** deletes the data from your browser. **Preview** returns to the SMOS map, and the plain address always opens it. Clicking **Preview** again hides the SMOS map: your own papers come back if you loaded any, otherwise the map is empty (`?data=none`).

The filters and colours come from the loaded papers: the nine most useful keywords, and Other for the rest. Scopus exports use the author keywords, OpenAlex searches the keywords OpenAlex assigns. Similar keywords are merged, such as singular and plural or an abbreviation and its long form, and keywords that most of the papers share, such as the search topic, or that say little about the content, such as "remote sensing" and names of instruments and satellites, are left out. Each paper counts for one keyword; if several fit, the more specific one, which fewer papers have, gets it. The SMOS preview uses the same rules, without filters for methods and technical topics, and with two for small topics (VTEC and solar flux).

**Edit filters**, next to the filters, changes them for the loaded papers. You can remove, rename and reorder filters, tick one or more keywords for each filter in a list with their number of papers, and add your own words, which are looked for in keywords and titles. A paper goes to the filter whose keyword it has, otherwise to the one with the longest match, and the lower filter wins a tie, so broad filters belong at the top and specific ones below. There can be nine filters plus Other, because more colours are hard to tell apart; the window shows how many are in use. They are stored in your browser with the papers, and are kept when you load the same file or search again. **Use automatic filters** brings the original ones back. Click a colour to change it. In the SMOS preview, the filters are fixed and only their colours can be changed.

## Repository layout

| Path | Contents |
|---|---|
| `site/` | The static page: `index.html`, `karte.js` (map logic), `export.js` (image, animation and line chart downloads), `stil.js` (settings for dots, names, lines and the base map) and `welt.json` (country outlines from Natural Earth) |
| `site/quelle.js`, `scopus.js`, `openalex.js`, `netz.js`, `filter.js` | Loading your own papers: buttons and dialogs including **Find author**, CSV reader, OpenAlex search, the grouping by keyword, and the **Edit filters** window |
| `site/regeln.json`, `site/orte.json` | Institute rules and places ([GeoNames](https://www.geonames.org/), CC BY 4.0) for the CSV reader, written by `pipeline/webdaten.py` |
| `site/campus.js`, `site/campus.json`, `site/campus-osm.json` | Lookup of institutes and the worldwide list of their sites, written by `pipeline/campus.py` |
| `site/tour.js` | The walkthrough that explains the controls step by step on the first visit |
| `site/icon.svg` | The symbol in the browser tab and next to the name |
| `site/public/` | The reduced public dataset |
| `pipeline/` | Python scripts that build the data files from a Scopus CSV export |
| `.github/workflows/pages.yml` | Publishes `site/` to GitHub Pages, only when started by hand |

Code comments and identifiers are mostly German. The page itself is in English.

## Viewing the map

The page needs no build step, but it must be served over HTTP, because browsers block its data requests on `file://`:

```bash
cd site
python3 -m http.server
```

Then open <http://localhost:8000>, or <http://localhost:8000/?data=local> for the full data, if you have built it. D3 and topojson-client load from a CDN, so you need an internet connection.

## Publishing the website

Merging into `main` does not change the website. To publish the current state of `main`, open [Publish website](https://github.com/oscipal/research-network/actions/workflows/pages.yml) under Actions, choose **Run workflow**, keep the branch `main`, and confirm.

## Building from a Scopus export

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
| `paper.json` | paper | year, title, journal, DOI or link, citations, authors with their institutes, filter (0 to 9, names in `public/filter.json`) |

To update the public files from them, run:

```bash
node genau.mjs
node filter.mjs
python3 reduziert.py
```

`genau.mjs` (Node.js) uses the [worldwide institute list](#updating-the-worldwide-institute-list) to move institutes from city level to their real site. A few of these sites come from OpenStreetMap (© OpenStreetMap contributors, ODbL). `filter.mjs` works out the filters from the author keywords in `s.csv`, by the same rules as for an uploaded export. It leaves out Data assimilation, Radio frequency interference, Downscaling and Land surface model, which are methods or technical topics, and adds two small topics: VTEC and ionosphere, and solar flux and effects of the Sun. It also writes their names to `site/public/filter.json`.

This writes `site/public/institute.json`, in the same format, and `site/public/paper.json`, which has one entry per paper: year, filter (0 to 9), and one list of institutes per author, without names and not in author order. Authors with the same institutes appear at most twice, which is all the links need.

The website reads Scopus exports with a JavaScript version of the same rules. After a change to `rules.txt`, `en.py` or `parse.py`, run `python3 webdaten.py` to update its tables.

**The pipeline is tuned to one export**, made on 24 December 2026. `data.py` merges some institutes by name (the `AL` table) and stops with an `AssertionError` if any of them is missing. For a different export, edit that table first.

<details>
<summary>Scopus search used for that export</summary>

```
TITLE-ABS-KEY(smos) AND (TITLE-ABS-KEY("soil moisture") OR TITLE-ABS-KEY(salinity) OR TITLE-ABS-KEY(ice)
OR TITLE-ABS-KEY(vegetation) OR TITLE-ABS-KEY(freeze) OR TITLE-ABS-KEY(snow) OR TITLE-ABS-KEY(radiometer)
OR TITLE-ABS-KEY(brightness)) AND LIMIT-TO(SRCTYPE,"j") AND LIMIT-TO(DOCTYPE,"ar") AND LIMIT-TO(LANGUAGE,"English")
```

</details>

## Updating the worldwide institute list

```bash
cd pipeline
pip install pyarrow fsspec aiohttp
python3 campus.py
```

This downloads about 1.4 GB and takes about 20 minutes. The downloads stay in `pipeline/campus-quellen/`, which Git ignores. Delete that folder to fetch newer data. The script writes two files:

| File | Sites from | Licence |
|---|---|---|
| `site/campus.json` | [Wikidata](https://www.wikidata.org) | CC0 |
| `site/campus-osm.json` | [OpenStreetMap](https://www.openstreetmap.org/copyright), through [Overture Maps](https://overturemaps.org), for institutes without a site in Wikidata | [ODbL](https://opendatacommons.org/licenses/odbl/), © OpenStreetMap contributors |

Names, cities and ROR IDs in both files come from [OpenAlex](https://openalex.org) (CC0), which takes them from [ROR](https://ror.org) (CC0). The list leaves out institutes with fewer than 10 papers in OpenAlex, and sites more than 40 km from the institute's city.

## Browser test

`test_page.py` checks the page with the full data: it opens the page in Chrome, compares its paper and link counts with the pipeline's, and saves screenshots. Build that data first. The script expects Chrome at `/usr/bin/google-chrome`.

```bash
cd pipeline
pip install playwright
npm install --no-save d3@7.8.5 topojson-client@3.1.0
python3 test_page.py
```

`test_campus.mjs` checks how affiliations are matched to the worldwide institute list. It needs only Node.js: `node pipeline/test_campus.mjs`.

## How papers are counted

- If an author has several institutes, all of them count. A link only forms between institutes of different authors.
- Each paper counts once within a cluster.
- Each paper counts for one filter, chosen from its author keywords and its title.
- Departments of one university and spelling variants of a name are merged. Society affiliations such as IEEE, and affiliations without a recognisable place, are left out.

## Known limitations

- Filters are worked out automatically, so some papers may be in the wrong one.
- The coordinates in `pipeline/rules.txt` are approximate. They were not taken from a reference source, only checked against the city in each affiliation. Small institutes may be duplicated or assigned wrongly, and some English institute names are our own translations.
