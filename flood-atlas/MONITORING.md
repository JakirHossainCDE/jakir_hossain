# Multi-hazard sources and interpretation

Data snapshot through 8 December 2026. Data availability differs by layer. The five lookbacks use inclusive calendar years: 2022–2026, 2017–2026, 2002–2026, 1977–2026 and 1927–2026. The final year is partial. Static risk, land cover and modelled flood scenarios have no historical window. Online earthquake refresh queries the USGS FDSN catalogue and filters to Bangladesh. On failure it preserves the loaded records.

| Layer | Source and unit | Important interpretation |
| --- | --- | --- |
| Disaster Risk Index | User-supplied national graphic, digitised to 64 BBS/OCHA districts via geoBoundaries | Ordinal classes from very low to very high. No underlying scores, breakpoints or source year supplied. The poster describes the INFORM approach; this digitisation is not a verified official INFORM dataset. |
| Drought, riverbank erosion, cyclone severity, landslide, salinity | Md. Jakir Hossain, *Between Flood and Cyclone: Living with Disasters in Bangladesh*, division severity chart | Transcribed index points. Display classes are 0, 1–3, 4–7, 8–12 and 13–20. Mymensingh has no independent chart row. These thematic layers represent comparative susceptibility, not locations of live incidents. |
| Cyclone tracks | NOAA IBTrACS North Indian Ocean v4r01 | Unique non-spur tropical systems intersecting the national polygon. Includes tropical depressions. A track intersection does not establish a coastal landfall. Early tropical-system observations are incomplete. |
| Earthquakes | USGS ComCat/FDSN, epicentres inside Bangladesh and magnitude ≥4 | Radius increases with magnitude. Depth and event link available in each popup. Shaking from epicentres abroad is outside scope. |
| Flood locations | Rosvold & Buhaug, GDIS; historical gazetteers, World Bank, BWDB, UN and named relief reports | All GDIS rows identified as country Bangladesh and type flood, including historical ISO variants. Several locations can refer to one event. Centroids represent reported administrative units. Other reports use a point inside each named district. Repeated coordinates use a small spiral offset only on the map. Country-only reports have no dot. |
| Flood scenarios | JRC GloFAS v2.1.2; projected residents from GHSL 2025 | See DATA.md. National flood extent represents pointwise return levels. |
| Land cover and cropland | ESA WorldCover 2021 v200, original 10 m data | The 300 m overview is for display. Class 40 is binarised at source resolution and area-averaged onto the aligned hazard grid. NoData within source tiles contributes zero mapped crop. |
| Rivers | Natural Earth 1:10m rivers and lake centre lines | Generalised context, clipped to Bangladesh and nearby headwaters. |
| Basemaps | CARTO Positron with OpenStreetMap; Esri World Imagery; Natural Earth offline context | External tile providers require network access. Imagery dates vary. |

## District risk transcription

The input graphic and its legend are under inputs/risk-reference.webp. We sample each swatch, align the national outline to geographic district geometry, erode district edges by four image pixels, exclude the legend box and take the most frequent matching colour in each district. The minimum winning vote share among classified interior pixels was 93.6%. This measures transcription consistency, not accuracy of the original risk model. District boundaries are cartographically simplified for display. Sources: Bangladesh Bureau of Statistics / OCHA ROAP / geoBoundaries (CC BY 3.0 IGO, see inputs/district-boundary-metadata.json).

## Crop production loss

For the selected return period, division and minimum flood depth, sum crop-fraction-weighted ellipsoidal cell hectares across included depth classes. Potential single-harvest paddy loss in tonnes equals those hectares × assumed share planted to rice × expected paddy yield (t/ha) × assumed yield loss fraction. The starting planted share (100%) and loss fraction (50%) are illustrative. National paddy yield defaults to 5.29 t/ha (FAOSTAT, Bangladesh, 2024). Change parameters to represent local calendars and conditions. Crop mix, flood timing and duration are not supplied by the return-period rasters. The result is a sensitivity scenario, not an observed loss, a local calibrated damage curve, or monetary loss.

## Rebuild

Run the existing flood-data workflow first. Install SciPy in the same GDAL/NumPy/Pillow Python environment. Run `python scripts/build_cropland.py` and `python scripts/build_monitor.py`. Each accepts `--cache PATH`. The latter downloads base datasets and calls digitize_risk.py. Original archive URLs are embedded in the script. Provider updates can revise historical records. The repository bundles the published outputs. Each supplemental flood row and its source URL is in inputs/flood-reports.json. Reported event totals apply to their stated scopes; summing local markers multiplies counts. Source coverage is uneven, particularly before 1960, and a missing record does not imply a flood-free period.

## Credits and access

- [GDIS, Rosvold & Buhaug](https://doi.org/10.7910/DVN/7UW1YK), CC BY 4.0. Selected Bangladesh observations, regrouped by disaster ID.
- [NOAA NCEI IBTrACS](https://www.ncei.noaa.gov/products/international-best-track-archive), Knapp et al.; North Indian Ocean v4r01. [USGS earthquake catalogue](https://earthquake.usgs.gov/fdsnws/event/1/).
- [ESA WorldCover 2021 v200](https://doi.org/10.5281/zenodo.7254221), © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021), CC BY 4.0. Map resampled, crop fraction overlaid and summarised.
- [FAOSTAT crop and livestock products](https://www.fao.org/faostat/en/#data/QCL), rice (paddy), Bangladesh, 2024; [published yield cross-check](https://husfarm.com/production/rice/bangladesh/).
- [Natural Earth](https://www.naturalearthdata.com/), public domain. [OSM attribution](https://www.openstreetmap.org/copyright), [CARTO attribution](https://carto.com/attributions), [Esri World Imagery](https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer).
