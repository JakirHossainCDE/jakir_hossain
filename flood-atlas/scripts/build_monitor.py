"""Rebuild national context and event layers from published archives; Python 3, GDAL, SciPy, Pillow."""
import argparse
import csv
import datetime
import io
import json
import subprocess
import sys
import zipfile
from collections import defaultdict
from pathlib import Path
from osgeo import ogr
from build_data import ROOT, OUT
ogr.UseExceptions()
URLS={
    'adm2b.json':'https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/gbOpen/BGD/ADM2/geoBoundaries-BGD-ADM2_simplified.geojson',
    'rivers.zip':'https://naturalearth.s3.amazonaws.com/10m_physical/ne_10m_rivers_lake_centerlines.zip',
    'gdis.zip':'https://cdn.cloud.prio.org/files/cffb60dc-5978-4eec-a1d2-14551067d84d/gdis-1960-2018-disasterlocations-csv.zip?inline=true',
    'ibtracs.csv':'https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/ibtracs.NI.list.v04r01.csv',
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
    anchors={}
    for f in districts['features']:
        geom=ogr.CreateGeometryFromJson(json.dumps(f['geometry']));p=geom.PointOnSurface()
        anchors[f['properties']['name']]=[round(p.GetY(),4),round(p.GetX(),4)]
        for poly in ([geom] if geom.GetGeometryName()=='POLYGON' else list(geom)):national.AddGeometry(poly)
    national=national.UnionCascaded()
    quakes=[]
    for f in json.loads((cache/'quakes.json').read_text())['features']:
        x,y,depth=f['geometry']['coordinates'];p=f['properties']
        if national.Intersects(point(x,y)) and p['type']=='earthquake':
            quakes.append([datetime.datetime.fromtimestamp(p['time']/1000,datetime.timezone.utc).date().isoformat(),x,y,p['mag'],depth,p['url']])
    tracks=defaultdict(list)
    with (cache/'ibtracs.csv').open() as fo:
        for r in csv.DictReader(fo):
            if r['TRACK_TYPE'].strip() not in ('main','PROVISIONAL','US-PROVISIONAL') or not r['ISO_TIME'][:4].isdigit():continue
            if '1927'<=r['ISO_TIME'][:4]<='2026' and r['ISO_TIME'][:10]<='2026-12-08':
                tracks[r['SID']].append((r['ISO_TIME'],float(r['LON']),float(r['LAT']),r['NAME'].strip()))
    storms=[]
    for sid,obs in tracks.items():
        obs.sort()
        if len(obs)<2 or not any(86<=x<=95 and 18<=y<=28 for _,x,y,_ in obs):continue
        line=ogr.Geometry(ogr.wkbLineString)
        for _,x,y,_ in obs:line.AddPoint_2D(x,y)
        if line.Intersects(national):
            storms.append([sid,obs[0][0][:10],obs[-1][0][:10],obs[0][3],[[y,x] for _,x,y,_ in obs]])
    gdis={}
    other_records=[]
    with zipfile.ZipFile(cache/'gdis.zip') as z:
        with z.open(next(n for n in z.namelist() if n.endswith('disasterlocations.csv'))) as file:
            for r in csv.DictReader(io.TextIOWrapper(file)):
                if r['country']!='Bangladesh':continue
                if r['disastertype'] in ('drought','landslide'):
                    other_records.append([r['disastertype'],r['disasterno'],int(r['year']),r['geolocation'],float(r['latitude']),float(r['longitude'])])
                if r['disastertype']!='flood':continue
                key=r['disasterno'];e=gdis.setdefault(key,dict(id=key,year=int(r['year']),title='Recorded flood',source='GDIS',points=[],impact=None))
                q=[r['geolocation'],round(float(r['latitude']),4),round(float(r['longitude']),4)]
                if q not in e['points']:e['points'].append(q)
    records=json.loads((ROOT/'inputs/flood-reports.json').read_text())
    for r in records:
        if r['id'] in gdis:event=gdis[r['id']]
        else:event=gdis.setdefault(r['id'],{'points':[]})
        event.update({k:v for k,v in r.items() if k!='districts'})
        for name in r.get('districts',[]):
            if not any(p[0]==name for p in event['points']):event['points'].append([name,*anchors[name]])
    floods=sorted(gdis.values(),key=lambda r:(r['year'],r['id']),reverse=True)
    (cache/'streams.json').unlink(missing_ok=True)
    subprocess.run(['ogr2ogr','-f','GeoJSON',str(cache/'streams.json'),'/vsizip/'+str((cache/'rivers.zip').resolve()),'-clipsrc','87.6','20.25','93.15','26.95','-select','name,scalerank','-simplify','.001','-lco','COORDINATE_PRECISION=4'],check=True)
    result={'districts':districts,'rivers':json.loads((cache/'streams.json').read_text()),'quakes':quakes,'storms':storms,'floods':floods,'otherRecords':other_records}
    (OUT/'monitor.js').write_text('window.MONITOR = '+json.dumps(compact(result),separators=(',',':'))+';\n')
    with (OUT/'historical-floods.csv').open('w',newline='') as fo:
        wr=csv.writer(fo);wr.writerow(['id','year','event','reported_impact','documented_locations','source','reference'])
        for e in floods:wr.writerow([e['id'],e['year'],e['title'],e.get('impact') or '',', '.join(p[0] for p in e['points']),e['source'],e.get('url','https://doi.org/10.7910/DVN/7UW1YK')])
    print(len(floods),'flood events',len(quakes),'earthquakes',len(storms),'cyclone tracks')
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--cache',type=Path,default=ROOT/'.cache/monitor')
    build(parser.parse_args().cache)
