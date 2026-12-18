# Use the same image geometry, WebP encoder and edge treatment as tools/leaders/photos.py.
import json,datetime,requests,time,concurrent.futures,io
from pathlib import Path
import cv2,numpy as np,hashlib

from PIL import Image,ImageOps
cv2.setNumThreads(1)
def asset(root,im):
 out=cv2.imencode('.webp',im,[cv2.IMWRITE_WEBP_QUALITY,84])[1].tobytes()
 name=hashlib.sha256(out).hexdigest()[:24]+'.webp'
 path=root/name
 if not path.exists():
  temp=path.with_suffix('.tmp')
  temp.write_bytes(out)
  temp.replace(path)
 return '/data/national-plants/'+name

def soften(pic):
 # Continue only the peripheral colours into long peninsulas and remote islands.
 pad=40
 a=cv2.copyMakeBorder(pic,pad,pad,pad,pad,cv2.BORDER_REPLICATE)
 y,x=np.indices(a.shape[:2])
 dist=np.maximum(abs(y-159.5),abs(x-159.5))
 avg=a.mean(axis=(0,1))
 for start,end,dim in [(105,130,21),(126,149,6),(140,157,0)]:
  other=cv2.resize(cv2.resize(a,(dim,dim),interpolation=cv2.INTER_AREA),(320,320)) if dim else avg
  alpha=np.clip((dist-start)/(end-start),0,1)[:,:,None]
  a=(a*(1-alpha)+other*alpha).astype(np.uint8)
 return a,'#%02x%02x%02x'%tuple(avg.astype(int)[::-1])
root=Path('data/national-plants')
root.mkdir(exist_ok=True)
Path('originals').mkdir(exist_ok=True)
from urllib.parse import quote
import html,re,unicodedata
cfg=json.loads(Path('.github/national-plants/sites.json').read_text())
features=json.loads(Path('data/leaders/current.geojson').read_text())['features']
assert len(features)==len(cfg)==200 and set(cfg)=={f['properties']['id'] for f in features}
headers={'User-Agent':'MoreMapsNationalPlants/1.0 (https://moremaps.org; plant map)'}
def filename(name):
 return unicodedata.normalize('NFC',name.replace(' ','_'))
def media_path(name):
 digest=hashlib.md5(name.encode()).hexdigest()
 return digest[0]+'/'+digest[:2]+'/'+quote(name,safe=".,_'-")
def clean(s):
 return ' '.join(html.unescape(re.sub('<[^>]*>',' ',s)).split())[:300]
names=list(dict.fromkeys(filename(v['file']) for v in cfg.values()))
info={}
for i in range(0,len(names),20):
 batch=names[i:i+20]
 params=dict(action='query',format='json',formatversion=2,redirects=1,prop='imageinfo',iiprop='url|extmetadata',iiextmetadatafilter='Artist|LicenseShortName|LicenseUrl|Attribution',titles='|'.join('File:'+n for n in batch))
 for attempt in range(3):
  try:
   time.sleep(1)
   response=requests.get('https://commons.wikimedia.org/w/api.php',params=params,headers=headers,timeout=25)
   response.raise_for_status()
   q=response.json()['query']
   for page in q['pages']:
    if not page.get('imageinfo'):continue
    item=page['imageinfo'][0]
    meta=item.get('extmetadata',{})
    def val(k):return clean(meta.get(k,{}).get('value',''))
    key=filename(page['title'][5:])
    info[key]=(key,dict(author=val('Attribution') or val('Artist'),license=val('LicenseShortName'),licenseUrl=val('LicenseUrl')))
   for alias in q.get('redirects',[]):
    target=filename(alias['to'][5:])
    if target in info:info[filename(alias['from'][5:])]=info[target]
   break
  except Exception as e:
   print('Commons metadata',i,str(e)[:90],flush=True)
   time.sleep(5*(attempt+1))
for f in features:
 original=f['properties']
 k=original['id']
 site=cfg[k]
 key=filename(site['file'])
 name,credit=info.get(key,(key,{}))
 credit['source']='https://commons.wikimedia.org/wiki/File:'+quote(name)
 f['properties']=dict(id=k,name=original['name'],anchor=original['anchor'],plant=site['name'],taxon=site['taxon'],source=site['source'],kind=site['kind'],credit=credit,image=media_path(name))
rows=[f['properties'] for f in features]
def fetch(media):
 key=hashlib.sha1(media.encode()).hexdigest()
 filename=media.split('/')[-1]
 path=Path('originals')/key
 for size in (500,330,960,0):
  suffix=f'thumb/{media}/{size}px-{filename}' if size else media
  try:
   time.sleep(1.5)
   r=requests.get('https://upload.wikimedia.org/wikipedia/commons/'+suffix,headers=headers,timeout=18)
   if r.status_code==429:time.sleep(max(15,int(r.headers.get('Retry-After','15'))))
   r.raise_for_status()
   im=ImageOps.exif_transpose(Image.open(io.BytesIO(r.content)))
   w,h=im.size
   im.load()
   path.write_bytes(r.content)
   return key,w,h
  except Exception as e:print(filename,str(e)[:100],flush=True)
 return None
media=list(dict.fromkeys(p['image'] for p in rows))
with concurrent.futures.ThreadPoolExecutor(1) as pool:
 files=dict(zip(media,pool.map(fetch,media)))
missing=[m for m in files if not files[m]]
if missing:raise RuntimeError(missing)
for base in range(0,200,100):
 sheet=np.zeros((3200,3200,3),np.uint8)
 group=rows[base:base+100]
 for i,p in enumerate(group):
  key,w,h=files[p.pop('image')]
  im=np.asarray(ImageOps.exif_transpose(Image.open(Path('originals')/key)).convert('RGB'))[:,:,::-1].copy()
  def fit(a,b):
   scale=max(w/a,h/b)
   return cv2.warpAffine(im,np.float32([[scale,0,(w-a*scale)/2],[0,scale,(h-b*scale)/2]]),(a,b),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
  p['art']=asset(root,fit(498,332))
  pic=fit(240,240)
  p['face']=[.5,.5,.92]
  p['cell']=i
  u,v=i%10*320,i//10*320
  sheet[v:v+320,u:u+320],p['tone']=soften(pic)
 url=asset(root,sheet)
 for p in group:p['atlas']=url
for p in rows:
 for field in ('atlas','art'):assert Path(p[field][1:]).is_file()
assert len(set(p['atlas'] for p in rows))==2
data=dict(type='FeatureCollection',date=datetime.date.today().isoformat(),features=features)
(root/'current.geojson').write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False))
