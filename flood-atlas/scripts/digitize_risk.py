"""Transcribe the five supplied map colours using district-interior majority votes.
Run build_monitor.py first to fetch ADM2, then run this file with the same cache.
"""
import argparse
from pathlib import Path
parser=argparse.ArgumentParser()
parser.add_argument("--cache",type=Path,required=True)
cache=parser.parse_args().cache
root=Path(__file__).resolve().parents[1]
import json,numpy as np
from osgeo import ogr
from scipy import ndimage,optimize
from PIL import Image,ImageDraw
from collections import Counter
import warnings
warnings.filterwarnings('ignore',category=FutureWarning)
im=np.asarray(Image.open(root/'inputs/risk-reference.webp').convert('RGB')).astype('int16')
pal=np.array([np.median(im[1129:1140,x:x+12],axis=(0,1)) for x in (350,430,515,585,675)])
diff=np.sqrt(((im[:,:,None,:]-pal)**2).sum(axis=3));match=diff.min(2)<22
match[1070:1200,300:745]=False # legend below mainland; only used for coastline fit
country=ndimage.binary_fill_holes(ndimage.binary_closing(match,iterations=2))
edge=country ^ ndimage.binary_erosion(country)
distance=ndimage.distance_transform_edt(~edge)
ds=ogr.Open(str(cache/'adm2b.json')); features=[]
for f in ds.GetLayer():
 g=f.GetGeometryRef().Clone()
 features.append((f['shapeName'],g))
un=ogr.Geometry(ogr.wkbMultiPolygon)
for _,g in features:
 if g.GetGeometryName()=='POLYGON':un.AddGeometry(g)
 else:
  for p in g:un.AddGeometry(p)
shape=un.UnionCascaded().Simplify(.009)
points=[]
for poly in (list(shape) if shape.GetGeometryName()=='MULTIPOLYGON' else [shape]):
 ring=poly.GetGeometryRef(0);points.extend((x,y) for x,y,*_ in ring.GetPoints())
xy=np.array(points);xy=xy[xy[:,1]>22.3]
def project(p,xy):
 s,t,r,q,c,d=p;X,Y=(xy-[90,24]).T
 return np.stack((s*X+r*Y+c,q*X-t*Y+d),axis=1)
def obj(p):
 pixels=project(p,xy);dist=ndimage.map_coordinates(distance,[pixels[:,1],pixels[:,0]],order=1,mode='nearest')
 return np.mean(np.minimum(dist,18)**1.4)
p=optimize.minimize(obj,[192,185,0,0,426,610],method='Powell',bounds=[(175,210),(175,210),(-12,12),(-12,12),(395,455),(565,655)],options={'maxiter':90}).x
print('fit',p,'error',obj(p))
classmap=diff.argmin(2)+1
features_out=[]
for name,g in features:
 mask=Image.new('1',(im.shape[1],im.shape[0]));draw=ImageDraw.Draw(mask)
 polys=[g] if g.GetGeometryName()=='POLYGON' else list(g)
 for poly in polys:
  for j,ring in enumerate(poly):
   xy=np.array(ring.GetPoints())[:,:2]
   draw.polygon([tuple(pt) for pt in project(p,xy)],fill=int(j==0))
 valid=ndimage.binary_erosion(np.asarray(mask),iterations=4)&(diff.min(2)<22)
 # drop the legend box alone
 valid[1110:1160,340:730]=False
 votes=Counter(classmap[valid]);k,count=votes.most_common(1)[0]
 frac=count/sum(votes.values())
 if frac<.8:print('review',name,k,round(frac,2),votes)
 features_out.append({'type':'Feature','properties':{'name':name,'risk':int(k),'agreement':round(frac,3)},'geometry':json.loads(g.SimplifyPreserveTopology(.003).ExportToJson())})
open(cache/'districts.json','w').write(json.dumps({'type':'FeatureCollection','features':features_out},separators=(',',':')))
