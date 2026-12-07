"""Rebuild the Bangladesh atlas, aligning hazard to native GHSL population cells."""
import argparse
import base64
import csv
import hashlib
import json
import math
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from osgeo import gdal, ogr
from PIL import Image

gdal.UseExceptions()
ogr.UseExceptions()
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/data"
PERIODS = (10, 100, 500)
TILES = ("ID192_N30_E80", "ID200_N30_E90")
JRC = "https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/CEMS-GLOFAS/flood_hazard"
GHS = "https://s3.eu-central-1.amazonaws.com/eu-central-1.opendata.source.coop/wfp/jrc-ghsl-pop/r2023"
NAMES = {"Chittagong": "Chattogram", "Rajshani": "Rajshahi", "Barisal": "Barishal"}
CLASSES = ["No mapped inundation", ">0 to <1 m", "1 to <2 m", "2 to <4 m",
           "4 to <8 m", "8 m or more", "Permanent water", "Flagged depth area"]


def inputs(cache):
    sources = {}
    manifest = json.loads((ROOT / "inputs/checksums.json").read_text()) if (ROOT / "inputs/checksums.json").exists() else {}
    def obtain(url):
        file = cache / url.rsplit("/", 1)[1]
        if not file.exists():
            partial = file.with_suffix(".part")
            subprocess.run(["curl", "--fail", "--location", "--retry", "3", "--output", str(partial), url], check=True)
            partial.replace(file)
        digest = hashlib.file_digest(file.open("rb"), "sha256").hexdigest()
        if file.name in manifest and digest != manifest[file.name]["sha256"]:
            raise ValueError(f"Checksum mismatch: {file.name}")
        sources[file.name] = {"url": url, "sha256": digest}
        return str(file)
    layers = {p: [obtain(f"{JRC}/RP{p}/{t}_RP{p}_depth.tif") for t in TILES] for p in PERIODS}
    for key, folder, suffix in (("water", "Permanent_WaterBodies", "permanent_water"),
                                ("flag", "Spurious_Depths", "spurious_depth_areas")):
        layers[key] = [obtain(f"{JRC}/{folder}/{t}_{suffix}.tif") for t in TILES]
    layers["population"] = [obtain(f"{GHS}/GHS_POP_E2025_GLOBE_R2023A_4326_3ss_V1_0_R7_C{c}.tif") for c in (27, 28)]
    return layers, sources


def cell_areas(lat, dy, dx):
    """Ellipsoidal area between adjacent meridians and parallels (square km)."""
    eccentricity = math.sqrt(6.6943799901413165e-3)
    def primitive(degree):
        s = np.sin(np.deg2rad(degree))
        return s / (1 - (eccentricity*s)**2) + np.arctanh(eccentricity*s)/eccentricity
    factor = 6378137**2 * (1-eccentricity**2) * math.radians(dx) / 2e6
    return factor * (primitive(lat) - primitive(lat+dy))


def build(cache, temp):
    layers, manifest = inputs(cache)
    mosaics = {key: gdal.BuildVRT(str(temp/f"{key}.vrt"), files) for key, files in layers.items()}
    pop = mosaics["population"]
    ox, dx, _, oy, _, dy = pop.GetGeoTransform()
    left = math.floor((87.95-ox)/dx)
    top = math.floor((26.7-oy)/dy)
    w = math.ceil((92.78-ox)/dx)-left
    h = math.ceil((20.55-oy)/dy)-top
    west, north = ox+left*dx, oy+top*dy
    bounds = (west, north+h*dy, west+w*dx, north)
    options = dict(outputBounds=bounds, width=w, height=h, dstSRS="EPSG:4326", resampleAlg="near")
    aligned = {key: gdal.Warp(str(temp/f"a{key}.vrt"), ds, format="VRT", **options) for key,ds in mosaics.items() if key != "population"}
    features = json.loads((ROOT/"inputs/divisions.geojson").read_text())["features"]
    for f in features:
        old = f["properties"]["shapeName"]
        f["properties"] = {"name": NAMES.get(old, old)}
    features.sort(key=lambda f:f["properties"]["name"])
    for idx,f in enumerate(features,1):
        f["properties"]["id"] = idx
    regions = {"type":"FeatureCollection", "features":features}
    (temp/"regions.json").write_text(json.dumps(regions))
    vec = ogr.Open(str(temp/"regions.json"))
    mem = gdal.GetDriverByName("MEM").Create("",w,h,1,gdal.GDT_Byte)
    geo = (west,dx,0,north,0,dy)
    mem.SetGeoTransform(geo)
    mem.SetProjection(pop.GetProjection())
    gdal.RasterizeLayer(mem,[1],vec.GetLayer(0),options=["ATTRIBUTE=id"])
    areas = cell_areas(north+np.arange(h)*dy,dy,dx)
    neighbours = json.loads((ROOT/"inputs/neighbours.geojson").read_text())
    atlas = {"regions":regions,"neighbours":neighbours,"classes":CLASSES,"periods":{}}
    csvrows = []
    for period in PERIODS:
        encoded = gdal.GetDriverByName("GTiff").Create(str(temp/f"encoded{period}.tif"),w,h,1,gdal.GDT_Byte,options=["COMPRESS=LZW","TILED=YES"])
        tif = gdal.GetDriverByName("GTiff").Create(str(OUT/f"bangladesh-rp{period}-classes.tif"),w,h,1,gdal.GDT_Byte,options=["COMPRESS=DEFLATE","TILED=YES"])
        for ds in (encoded,tif):
            ds.SetGeoTransform(geo)
            ds.SetProjection(pop.GetProjection())
        band = tif.GetRasterBand(1)
        band.SetNoDataValue(255)
        band.SetDescription(f"RP{period} depth class; see data dictionary")
        tif.SetMetadata({"CLASS_"+str(i):name for i,name in enumerate(CLASSES)})
        size = 9*8
        area_sum, people_sum = np.zeros(size),np.zeros(size)
        for y in range(0,h,192):
            rows = min(192,h-y)
            win = (0,y,w,rows)
            div = mem.ReadAsArray(*win)
            depth = aligned[period].ReadAsArray(*win)
            water = aligned["water"].ReadAsArray(*win)==1
            flag = aligned["flag"].ReadAsArray(*win)==1
            people = pop.ReadAsArray(left,top+y,w,rows)
            validpop = np.where(np.isfinite(people) & (people>0), people, 0)
            cls = np.where(depth>0,1+np.searchsorted([1,2,4,8],depth,side="right"),0).astype("uint8")
            cls[flag] = 7
            cls[water] = 6
            idx = (div*8+cls).ravel()
            pixel_area = np.broadcast_to(areas[y:y+rows,None],div.shape)
            area_sum += np.bincount(idx,weights=pixel_area.ravel(),minlength=size)
            people_sum += np.bincount(idx,weights=validpop.ravel(),minlength=size)
            encoded.GetRasterBand(1).WriteArray(np.where(div,div*8+cls,0),0,y)
            band.WriteArray(np.where(div,cls,255),0,y)
        encoded.FlushCache()
        tif.FlushCache()
        area = area_sum.reshape(9,8)
        people = people_sum.reshape(9,8)
        area[0],people[0] = area[1:].sum(axis=0),people[1:].sum(axis=0)
        merc = gdal.Warp("",encoded,format="MEM",dstSRS="EPSG:3857",xRes=300,yRes=300,resampleAlg="near")
        data = merc.ReadAsArray().astype("uint8")
        png = temp/f"map{period}.png"
        Image.fromarray(data).save(png,optimize=True)
        x,step,_,yy,_,sy=merc.GetGeoTransform()
        atlas["extent3857"]=[x,yy+sy*merc.RasterYSize,x+step*merc.RasterXSize,yy]
        atlas["periods"][period]={"area":area.round(5).tolist(),"people":people.round(4).tolist(),
                                  "image":"data:image/png;base64,"+base64.b64encode(png.read_bytes()).decode()}
        for i,name in enumerate(["Bangladesh"]+[f["properties"]["name"] for f in features]):
            for k,label in enumerate(CLASSES):
                csvrows.append([period,100/period,name,k,label,round(area[i,k],4),round(people[i,k],3)])
        print(period, "area km2:",area[0,1:6].sum(),"residents:",people[0,1:6].sum(),flush=True)
        band = tif = encoded = None
    with (OUT/"depth-class-summary.csv").open("w",newline="") as stream:
        writer=csv.writer(stream)
        writer.writerow(["return_period_years","annual_exceedance_pct","geography","class_code","class","area_km2","estimated_residents_2025"])
        writer.writerows(csvrows)
    (OUT/"atlas.js").write_text("window.ATLAS = "+json.dumps(atlas,separators=(",",":"))+";\n")
    (ROOT/"inputs/checksums.json").write_text(json.dumps(manifest,indent=2)+"\n")


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache",type=Path,default=ROOT/".cache")
    cache=parser.parse_args().cache.resolve()
    cache.mkdir(parents=True,exist_ok=True)
    OUT.mkdir(exist_ok=True,parents=True)
    with TemporaryDirectory() as work:
        build(cache,Path(work))
