# Bangladesh disaster monitoring data and methods

## District indicators

The six hazard choropleths use the published 0–10 component values in the **INFORM District** sheet of the Bangladesh 2022 ADM2 workbook. The Government of Bangladesh and UN partners developed the model. We joined 64 source rows to 64 mapped districts using names and six explicit spelling aliases. The download includes district name, division, geocode and all six component scores. Map colours use five equal-width intervals (0–<2, 2–<4, 4–<6, 6–<8 and 8–10). Thresholds are display choices. The separate composite layer uses the supplied five-class graphic. [INFORM workbook and technical report](https://drmkc.jrc.ec.europa.eu/inform-index/INFORM-Subnational-Risk/Bangladesh)

Flood combines riverine and flash flood in the workbook. All districts receive the national earthquake value of 9.2 because localized exposure was unavailable. Riverbank erosion contains 33 numeric scores and 31 nonnumeric entries marked x in the source. Those entries have grey fill and empty CSV cells. Numeric zero retains its published value.

## Map layers

- The eight headquarters points use GeoNames Bangladesh PPLA and PPLC city locations. Each popup links to its gazetteer entry. Coordinates represent the city, rather than a particular government building. [GeoNames country files, CC BY 4.0](https://download.geonames.org/export/dump/)
- USGS earthquake observations have epicentres inside Bangladesh and magnitude of at least four. The bundled snapshot runs through 8 December 2026. A refresh queries USGS through the current date. [USGS catalogue](https://earthquake.usgs.gov/fdsnws/event/1/)
- Historical drought and landslide locations come from GDIS (1960–2018). Lookback windows count inclusive calendar years and may extend beyond source coverage. GDIS points represent named administrative locations. [GDIS, Rosvold & Buhaug, CC BY 4.0](https://doi.org/10.7910/DVN/7UW1YK)
- Land cover, cropland and river context use ESA WorldCover 2021 v200 and Natural Earth. The default local basemap is bundled. Esri World Imagery streams online. [WorldCover, CC BY 4.0](https://doi.org/10.5281/zenodo.7254221) · [Natural Earth](https://www.naturalearthdata.com/) · [Esri](https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer)
- The separate JRC flood explorer maps modelled water depth and summarises population and cropland exposure by division. Its return periods are independent of historical windows. [Flood methods](DATA.md)

## District risk transcription

The input graphic and its legend are under inputs/risk-reference.webp. We sample each swatch, align the national outline to geographic district geometry, erode district edges by four image pixels, exclude the legend box and take the most frequent matching colour in each district. The minimum winning vote share among classified interior pixels was 93.6%. This measures transcription consistency, not accuracy of the original risk model. District boundaries are cartographically simplified for display. Sources: Bangladesh Bureau of Statistics / OCHA ROAP / geoBoundaries (CC BY 3.0 IGO, see inputs/district-boundary-metadata.json).

## Crop production loss

For the selected return period, division and minimum flood depth, sum crop-fraction-weighted ellipsoidal cell hectares across included depth classes. Potential single-harvest paddy loss in tonnes equals those hectares × assumed share planted to rice × expected paddy yield (t/ha) × assumed yield loss fraction. The starting planted share (100%) and loss fraction (50%) are illustrative. National paddy yield defaults to 5.29 t/ha (FAOSTAT, Bangladesh, 2024). Change parameters to represent local calendars and conditions. Crop mix, flood timing and duration are not supplied by the return-period rasters. The result is a sensitivity scenario, not an observed loss, a local calibrated damage curve, or monetary loss.

## Rebuild

Download the Bangladesh 2022 Admin Level 2 Excel file from INFORM. With openpyxl installed, run `python scripts/build_district_indicators.py /path/to/workbook.xlsx`. This validates the district join, preserves missing values and writes both browser and CSV data. The bundled district geometry and river network can be regenerated with `python scripts/build_monitor.py` in the documented GDAL environment with SciPy. Run `python scripts/build_cropland.py` after the original flood workflow to regenerate agricultural outputs.
