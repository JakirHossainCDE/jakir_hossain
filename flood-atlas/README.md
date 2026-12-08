# Bangladesh Multi-Hazard Atlas

**[Open the dashboard](https://jakirhossaincde.github.io/jakir_hossain/flood-atlas/docs/index.html)** · **[Flood exposure and crop scenarios](https://jakirhossaincde.github.io/jakir_hossain/flood-atlas/docs/flood.html)**

A national map of the supplied Disaster Risk Index for all 64 districts, flood depth, drought, riverbank erosion, cyclones, landslides, salinity, earthquakes and land cover. Switch between an offline basemap, a muted OSM/CARTO street map and Esri satellite imagery. Generalised river lines are optional.

The archive windows span 5, 10, 25, 50 and 100 calendar years through 2026 (cutoff 8 December). They apply to flood event locations, tropical-system tracks and earthquake epicentres. The USGS refresh button can update the earthquake catalogue in the browser. The other layers are source-dated snapshots. JRC flood scenarios retain their own modelled return periods.

The flood archive combines all 64 Bangladesh flood IDs in GDIS with separately documented reports, merging identified overlaps. Missing impacts and location gaps are explicit. The area and population scenario also calculates flooded cropland and potential one-harvest paddy loss from editable assumptions. See [multi-hazard methods and sources](MONITORING.md).

## Run or publish

Extract the entire project and open `docs/index.html` in a current desktop browser. Data, maps, fonts and Leaflet are bundled. For a local web server, run `python -m http.server 8000 --directory docs` from the project root and open http://localhost:8000.

To deploy the standalone project to GitHub Pages, push the contents of this folder to a repository and choose **Settings → Pages → Deploy from a branch → main → /docs → Save**. The portfolio deployment places this whole directory under `flood-atlas/`. Its root entry opens `docs/index.html`. Neither deployment needs API keys or a build service.

## Contents

| Path | Purpose |
| --- | --- |
| docs/flood.html, style.css, app.js | Interactive atlas and display logic |
| docs/data/atlas.js | Division geometry, regional context, classified map overviews and numeric summaries |
| docs/data/depth-class-summary.csv | 216 records covering three scenarios, nine geographies and eight classes |
| docs/data/bangladesh-rp*-classes.tif | Analysis-grid depth classes in WGS 84, one GeoTIFF per scenario |
| inputs/ | Boundary source, clipped basemap, boundary metadata and input raster URLs with SHA-256 checksums |
| scripts/build_data.py | Download, align, classify and summarise the data |
| DATA.md | Data dictionary, assumptions, calculations, licences and attribution |

The CSV button exports the current minimum depth and return period. A national export includes the country and all eight divisions. A division export contains that division. The Data & methods panel includes the unfiltered class-level CSV and the three GeoTIFFs.

## Rebuild the spatial data

Use Python 3.11 or newer, GDAL with its Python bindings, NumPy, Pillow and curl. A conda-forge environment can be created with:

```sh
conda create -n flood-atlas -c conda-forge python=3.12 gdal numpy pillow curl
conda activate flood-atlas
python scripts/build_data.py
```

The script verifies downloaded raster hashes, writes to `docs/data/` and caches source rasters in `.cache/`. Allow about 2 GB of free space. Optionally point `--cache` at a directory holding the named source files. A checksum mismatch means an upstream file has changed. Check the release and its documentation before updating the manifest.

## National results for any positive modelled depth

| Return period | Annual exceedance probability | Inundated area | Exposed 2025 residents |
| --- | ---: | ---: | ---: |
| 10 years | 10% | 41,928 km² | 33.7 million |
| 100 years | 1% | 67,571 km² | 71.5 million |
| 500 years | 0.2% | 77,372 km² | 89.1 million |

These are scenario estimates derived from the bundled data. The source graphic uses a different flood product and processing assumptions. National rows aggregate division rows. Adding the national and division rows together double counts the same geography.
