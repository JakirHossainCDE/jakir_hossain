# Data and interpretation

## Inputs

- **River flood hazard.** Baugh, C., Colonese, J., D’Angelo, C., Dottori, F., Neal, J., Prudhomme, C. & Salamon, P. (2024). *Modelled flood inundation for different return period scenarios at the global scale*. European Commission, JRC, Copernicus Emergency Management Service. This project uses release 2.1.2, raw metre-depth grids for RP10, RP100 and RP500 and both auxiliary masks for tiles ID192_N30_E80 and ID200_N30_E90. [Official distribution, version history and documentation](https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/CEMS-GLOFAS/flood_hazard/)
- **Population.** Schiavina, M., Freire, S., Carioli, A. & MacManus, K. (2023). *GHS-POP R2023A*, projected 2025 residential population, WGS 84, 3 arc-seconds, cells containing estimated residents. European Commission, JRC. Original grid repackaged as COGs by WFP. [Dataset](https://doi.org/10.2905/2FF68A52-5B5B-4A22-8F40-C41DA8332CFE) · [Distribution](https://source.coop/wfp/jrc-ghsl-pop)
- **Boundaries.** geoBoundaries gbOpen, BGD ADM1, eight divisions, reference year 2015, boundary ID BGD-ADM1-32408957. The versioned source URL and original names are in inputs. Display names standardise Barishal and Chattogram and correct “Rajshani” to Rajshahi. Simplified coastlines and centre-based boundaries change national totals, especially along borders. [Source](https://www.geoboundaries.org/api/current/gbOpen/BGD/ADM1/)
- **Regional context.** Natural Earth 1:50m Admin 0 countries, clipped and simplified for display. City and river labels are approximate cartographic annotations. [Natural Earth](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/)
- **Visual inspiration.** Data Bandar’s *Bangladesh in a Hundred-Year Flood*, supplied by the user. The map and statistics in this project were independently computed.

## Analysis

1. Mosaic each pair of source tiles. Use the native 2025 GHSL mosaic as the analysis grid so resident counts retain their original cell support.
2. Rasterize the eight division polygons onto that grid using cell centres. Assign each cell to a single division. Country totals use the union of those cells. Population values outside these polygons are excluded. The bounded population total can differ from other national estimates.
3. Sample JRC flood depth and both masks by nearest neighbour at each analysis cell centre. Positive depth within an assessed cell indicates modelled inundation. Treat empty depth outside the modelled footprint as “no mapped inundation”. The source does not establish that these locations are flood-free.
4. Give permanent water precedence, then exclude all JRC flagged depth cells, then bin the remaining positive depths. Include only finite, positive 2025 population counts in sums. The flagged mask is shared across return periods.
5. Calculate cell areas from WGS 84 ellipsoidal latitude-strip areas multiplied by cell longitude width. Sum area and population separately by division, return period and class. Thresholds include their lower bound except the default, which requires positive depth. A resident is counted when their population cell meets the threshold.
6. For the map, resample to 300 projected metres in Web Mercator with nearest neighbour. The point inspector reports that displayed cell’s class. A narrow channel visible in the GIS raster can disappear from the overview. Statistics use the finer analysis grid. Depths below the selected threshold are hidden on the map, while the point inspector identifies their original class.

### Denominators

**Area share** divides inundated area above the selected threshold by total area in classes 0 through 5 inside the selected boundary. **Population share** divides exposed residents by the sum of all projected residents inside the boundary, including the two excluded hazard classes. This keeps the population reference fixed. Boundaries, modelling, aggregation and exclusion rules explain differences from other published Bangladesh figures.

## GeoTIFF and CSV classes

| Code | Interpretation |
| ---: | --- |
| 0 | No mapped inundation |
| 1 | Positive depth below 1 m |
| 2 | 1 m to below 2 m |
| 3 | 2 m to below 4 m |
| 4 | 4 m to below 8 m |
| 5 | 8 m or more |
| 6 | JRC permanent water, excluded from inundated area and exposure |
| 7 | JRC flagged depth area, excluded from inundated area and exposure |
| 255 | Outside division boundaries, GeoTIFF NoData |

Open the GeoTIFF as a categorical raster in QGIS or ArcGIS Pro using unique values and the table above. Class codes are categories, not metres. The CSV stores square kilometres and modelled people counts. Fractional population values are retained in the class-level CSV because the source is a gridded estimate.

## Scope

Return period refers to annual exceedance probability at a location under the reference conditions. Large river basins can experience different return levels during a single event. The national footprint combines local model scenarios. Hazard is static, and the 2025 population is a projection. The atlas excludes coastal storm surge and pluvial inundation and supplies no local defence or embankment adjustment. Use locally validated data for engineering or emergency decisions.

## Reuse and attribution

Contains modified Copernicus Emergency Management Service information, Global River Flood Hazard Maps v2.1.2, and modified GHS-POP R2023A data, © European Union. The JRC flood directory’s copyright notice specifies CC BY 4.0, while its README also names ODbL 1.0. Preserve attribution and both notices. The project makes the derived hazard database, full classification method and derived grids available under ODbL 1.0 wherever database rights apply. GHSL data are attributed under CC BY 4.0. Changes here include cropping, alignment, mask exclusions, classification, overview generation and aggregation. [JRC copyright](https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/CEMS-GLOFAS/flood_hazard/copyright.txt) · [JRC README](https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/CEMS-GLOFAS/flood_hazard/README.txt) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)

The division source identifies CC0 1.0. Natural Earth data are public domain. Leaflet 1.9.4 is distributed under BSD-2-Clause (docs/vendor/LICENSE). DM Sans and Instrument Serif are distributed under the SIL Open Font License (docs/fonts/).
