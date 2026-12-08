"""Aggregate ESA WorldCover cropland onto the atlas grid and generate a map overview."""
import argparse
import json
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path
from tempfile import TemporaryDirectory
import numpy as np
from osgeo import gdal, ogr
from PIL import Image
from build_data import ROOT, OUT, PERIODS, cell_areas
gdal.UseExceptions()
PALETTE={10:'#347a4b',20:'#b29b52',30:'#bbcf7f',40:'#e2b65f',50:'#b75355',60:'#c0bdb3',70:'#e8f1ff',80:'#4c95ba',90:'#84bdb3',95:'#226f66',100:'#c5bd83'}
def build(cache,work):
    files=[]
    for y in (18,21,24):
        for x in (87,90):
            name=f'ESA_WorldCover_10m_2021_v200_N{y}E{x:03d}_Map.tif'
            dest=cache/name
            if not dest.exists():
                subprocess.run(['curl','-fLsS','--retry','2','-o',str(dest.with_suffix('.part')),'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/'+name],check=True)
                dest.with_suffix('.part').replace(dest)
            files.append(str(dest.resolve()))
    ds=gdal.BuildVRT(str(work/'cover.vrt'),files)
    ds=None
    # Convert land classes to binary crop cover before spatial averaging.
    tree=ET.parse(work/'cover.vrt')
    for el in tree.findall('.//VRTRasterBand'):
        for tag in ('ColorTable','NoDataValue','ColorInterp','CategoryNames'):
            node=el.find(tag)
            if node is not None:el.remove(node)
        for src in list(el.findall('ComplexSource'))+list(el.findall('SimpleSource')):
            src.tag='ComplexSource'
            for tag in ('NODATA','UseMaskBand'):
                node=src.find(tag)
                if node is not None:src.remove(node)
            ET.SubElement(src,'LUT').text='0:0,39:0,40:1,41:0,255:0'
    tree.write(work/'fraction.vrt')
    hazard={p:gdal.Open(str(OUT/f'bangladesh-rp{p}-classes.tif')) for p in PERIODS}
    ref=hazard[100];w,h=ref.RasterXSize,ref.RasterYSize
    x,dx,_,y,_,dy=ref.GetGeoTransform()
    bbox=(x,y+h*dy,x+w*dx,y)
    frac=gdal.Warp(str(work/'averaged.tif'),str(work/'fraction.vrt'),outputBounds=bbox,width=w,height=h,resampleAlg='average',overviewLevel='NONE',outputType=gdal.GDT_Float32,dstNodata=-1,creationOptions=['TILED=YES','COMPRESS=LZW'])
    atlas=json.loads((OUT/'atlas.js').read_text().split(' = ',1)[1].strip().rstrip(';'))
    (work/'regions.json').write_text(json.dumps(atlas['regions']))
    vec=ogr.Open(str(work/'regions.json'))
    mask=gdal.GetDriverByName('MEM').Create('',w,h,1,gdal.GDT_Byte)
    mask.SetProjection(ref.GetProjection());mask.SetGeoTransform(ref.GetGeoTransform())
    gdal.RasterizeLayer(mask,[1],vec.GetLayer(0),options=['ATTRIBUTE=id'])
    accum={p:np.zeros(9*8) for p in PERIODS}
    hectares=100*cell_areas(y+np.arange(h)*dy,dy,dx)
    for row in range(0,h,192):
        n=min(192,h-row);win=(0,row,w,n)
        part=frac.ReadAsArray(*win)
        div=mask.ReadAsArray(*win)
        if np.any((div>0)&(part<0)):raise ValueError('Missing land cover inside boundary')
        crop=part*hectares[row:row+n,None]
        for p,ds in hazard.items():
            cls=ds.ReadAsArray(*win);inside=(div>0)&(cls<8)
            accum[p]+=np.bincount((div[inside]*8+cls[inside]),weights=crop[inside],minlength=72)
    result={}
    for p,sums in accum.items():
        a=sums.reshape(9,8);a[0]=a[1:].sum(axis=0);result[p]=a.round(4).tolist()
    (OUT/'cropland.js').write_text('window.CROP_HA = '+json.dumps(result)+';\n')
    xmin,ymin,xmax,ymax=atlas['extent3857']
    overview=gdal.Warp('',str(work/'cover.vrt'),format='MEM',dstSRS='EPSG:3857',outputBounds=(xmin,ymin,xmax,ymax),xRes=300,yRes=300,resampleAlg='near')
    clip=gdal.Warp('',mask,format='MEM',dstSRS='EPSG:3857',outputBounds=(xmin,ymin,xmax,ymax),xRes=300,yRes=300,resampleAlg='near')
    classes=overview.ReadAsArray()
    img=Image.fromarray(np.where(clip.ReadAsArray()>0,classes,0).astype('uint8'),'P')
    pal=[0]*768
    for i,c in PALETTE.items():pal[3*i:3*i+3]=bytes.fromhex(c[1:])
    img.putpalette(pal);img.save(OUT/'landcover.png',transparency=0,optimize=True)
    print('RP500 >=8m cropland hectares:',result[500][0][5])
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--cache',type=Path,default=ROOT/'.cache');cache=ap.parse_args().cache
    cache.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory() as tmp:build(cache,Path(tmp))
