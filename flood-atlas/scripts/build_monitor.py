"""Rebuild national context and event layers from published archives; Python 3, GDAL, SciPy, Pillow."""
import argparse
import csv
import datetime
import io
import json
import subprocess
import sys
import zipfile
from pathlib import Path
from osgeo import ogr
from build_data import ROOT, OUT
ogr.UseExceptions()
URLS={
    'adm2b.json':'https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/gbOpen/BGD/ADM2/geoBoundaries-BGD-ADM2_simplified.geojson',
    'rivers.zip':'https://naturalearth.s3.amazonaws.com/10m_physical/ne_10m_rivers_lake_centerlines.zip',
    'gdis.zip':'https://cdn.cloud.prio.org/files/cffb60dc-5978-4eec-a1d2-14551067d84d/gdis-1960-2018-disasterlocations-csv.zip?inline=true',
    'quakes.json':'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=1927-01-01&endtime=2026-12-09&minlatitude=20.5&maxlatitude=26.7&minlongitude=88&maxlongitude=92.8&minmagnitude=4',
}
def point(x,y):
    p=ogr.Geometry(ogr.wkbPoint);p.AddPoint_2D(x,y);return p
def compact(obj):
    if isinstance(obj,list):return [compact(v) for v in obj]
    if isinstance(obj,dict):return {k:compact(v) for k,v in obj.items()}
    return round(obj,4) if isinstance(obj,float) else obj
def build(cache):
    cache.mkdir(parents=True,exist_ok=True)
    for name,url in URLS.items():
        dest=cache/name
        if not dest.exists():
            subprocess.run(['curl','-fLsS','--retry','2','-o',str(dest.with_suffix('.part')),url],check=True)
            dest.with_suffix('.part').replace(dest)
    subprocess.run([sys.executable,str(ROOT/'scripts/digitize_risk.py'),'--cache',str(cache)],check=True)
    districts=json.loads((cache/'districts.json').read_text()); national=ogr.Geometry(ogr.wkbMultiPolygon)
    for f in districts['features']:
        geom=ogr.CreateGeometryFromJson(json.dumps(f['geometry']))
        for poly in ([geom] if geom.GetGeometryName()=='POLYGON' else list(geom)):national.AddGeometry(poly)
    national=national.UnionCascaded()
    quakes=[]
    for f in json.loads((cache/'quakes.json').read_text())['features']:
        x,y,depth=f['geometry']['coordinates'];p=f['properties']
        if national.Intersects(point(x,y)) and p['type']=='earthquake':
            quakes.append([datetime.datetime.fromtimestamp(p['time']/1000,datetime.timezone.utc).date().isoformat(),x,y,p['mag'],depth,p['url']])
    other_records=[]
    with zipfile.ZipFile(cache/'gdis.zip') as z:
        with z.open(next(n for n in z.namelist() if n.endswith('disasterlocations.csv'))) as file:
            for r in csv.DictReader(io.TextIOWrapper(file)):
                if r['country']!='Bangladesh':continue
                if r['disastertype'] in ('drought','landslide'):
                    other_records.append([r['disastertype'],r['disasterno'],int(r['year']),r['geolocation'],float(r['latitude']),float(r['longitude'])])
    (cache/'streams.json').unlink(missing_ok=True)
    subprocess.run(['ogr2ogr','-f','GeoJSON',str(cache/'streams.json'),'/vsizip/'+str((cache/'rivers.zip').resolve()),'-clipsrc','87.6','20.25','93.15','26.95','-select','name,scalerank','-simplify','.001','-lco','COORDINATE_PRECISION=4'],check=True)
    result={'districts':districts,'rivers':json.loads((cache/'streams.json').read_text()),'quakes':quakes,'otherRecords':other_records}
    (OUT/'monitor.js').write_text('window.MONITOR = '+json.dumps(compact(result),separators=(',',':'))+';\n')
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--cache',type=Path,default=ROOT/'.cache/monitor')
    build(parser.parse_args().cache)
