import zipfile,glob,os,gzip,json
import geopandas as gpd,pandas as pd,numpy as np
from rasterio.features import rasterize
from rasterio.transform import from_origin
zipfile.ZipFile('spatial.zip').extractall('sp')
zipfile.ZipFile('gadm.zip').extractall('sp')
for r,_,fs in os.walk('sp'):
    for f in fs:
        if f.endswith('.py') or f.endswith('.md'): print(open(os.path.join(r,f)).read())
        print(os.path.join(r,f),os.path.getsize(os.path.join(r,f)))
d=pd.read_csv('dose.csv',low_memory=False);print(d.columns.tolist());print(d.head(3).T.to_string())
ids=[];T=from_origin(-180,90,1/12,1/12);out=np.zeros((2160,4320),'uint16')
files=[f for f in glob.glob('sp/**/*',recursive=True) if f.lower().endswith(('.gpkg','.shp','.geojson'))]
for f in sorted(files,key=os.path.getsize,reverse=True):
    import pyogrio
    for layer in pyogrio.list_layers(f)[:,0]:
        if 'gadm' in f.lower() and not layer.lower().endswith(('level1','adm_1','adm1')): print('skip',layer); continue
        g=gpd.read_file(f,layer=layer,engine='pyogrio');print(f,layer,len(g),g.columns.tolist(),g.crs)
        key=next((c for c in g.columns if c.upper() in('GID_1','GID1')),None)
        if not key or len(g)<2: continue
        shapes=[]
        for a,b in zip(g[key],g.geometry):
            if b is None or b.is_empty: continue
            if a not in ids: ids.append(a)
            shapes.append((b,ids.index(a)+1))
        x=rasterize(shapes,out.shape,transform=T,dtype='uint16');out[x>0]=x[x>0]
os.makedirs('dose',exist_ok=True)
gzip.open('dose/raster.gz','wb').write(out.tobytes());json.dump(ids,open('dose/ids.json','w'))
y=[c for c in d.columns if c.lower()=='year'][0]
d=d[d[y]>=2012];d.to_csv('dose/dose.csv.gz',index=False);print(len(ids),(out>0).sum(),len(d))
