# Use the same image geometry, WebP encoder and edge treatment as tools/leaders/photos.py.
import json,datetime,requests,time,concurrent.futures,io
from pathlib import Path
import cv2,numpy as np,hashlib

from PIL import Image,ImageOps
cv2.setNumThreads(1)
cascade=cv2.CascadeClassifier(cv2.data.haarcascades+'haarcascade_frontalface_default.xml')
def asset(root,im):
 out=cv2.imencode('.webp',im,[cv2.IMWRITE_WEBP_QUALITY,84])[1].tobytes()
 name=hashlib.sha256(out).hexdigest()[:24]+'.webp'
 path=root/name
 if not path.exists():
  temp=path.with_suffix('.tmp')
  temp.write_bytes(out)
  temp.replace(path)
 return '/data/national-animals/'+name

def portrait(m,root,manual):
 img=ImageOps.exif_transpose(Image.open(Path('originals')/m['sha1'])).convert('RGB')
 im=np.asarray(img)[:,:,::-1].copy()
 h,w=im.shape[:2]

 if manual:
  x,y,r=manual[:3]
  x,y,r=x*w,y*h,r*w
  if len(manual)>3:
   left,right=[int(v*w) for v in manual[3:]]
   im=im[:,left:right]
   w=right-left
   x-=left
 else:
  boxes=cascade.detectMultiScale(cv2.cvtColor(im,cv2.COLOR_BGR2GRAY),1.08,5,minSize=(22,22))
  if len(boxes)!=1:raise ValueError('Needs crop review')
  a,b,s,_=boxes[0]
  x,y,r=a+s/2,b+s/2,s
 # Largest available 3:2 window, keeping the face centred where possible.
 def crop(width,height,size):
  scale=min(size/width,w/width,h/height)
  left=max(0,min(w-width*scale,x-width*scale/2))
  top=max(0,min(h-height*scale,y-height*scale/2))
  transform=np.float32([[scale,0,left],[0,scale,top]])
  pic=cv2.warpAffine(im,transform,(width,height),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
  return pic,[(x-left)/(scale*width),(y-top)/(scale*height),r/(scale*width)]
 popup,_=crop(498,332,r*2.7)
 pic,face=crop(240,240,r*2.5)
 return asset(root,popup),pic,[round(float(v),4) for v in face]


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
root=Path('data/national-animals')
root.mkdir(exist_ok=True)
Path('originals').mkdir(exist_ok=True)
cfg=json.loads(Path('.github/animals/framing.json').read_text())
data=json.loads(Path('data/national-animals.geojson').read_text())
rows=[f['properties'] for f in data['features']]
assert len(rows)==len(set(p['id'] for p in rows))==165
photos={p['id']:p['image'] for p in rows}
heads={}
for p in rows:
 k=p['id']
 p['image']=photos[cfg['aliases'].get(k,k)]
 if k in cfg['heads']:heads[p['image']]=cfg['heads'][k]
def fetch(media):
 key=hashlib.sha1(media.encode()).hexdigest()
 filename=media.split('/')[-1]
 path=Path('originals')/key
 for size in (330,500,960,0):
  suffix=f'thumb/{media}/{size}px-{filename}' if size else media
  try:
   time.sleep(.85)
   r=requests.get('https://upload.wikimedia.org/wikipedia/commons/'+suffix,headers={'User-Agent':'MoreMapsAnimals/1.0 (https://moremaps.org; animal photo atlas)'},timeout=18)
   if r.status_code==429:time.sleep(min(90,int(r.headers.get('Retry-After','15'))))
   r.raise_for_status()
   im=ImageOps.exif_transpose(Image.open(io.BytesIO(r.content)))
   w,h=im.size
   im.load()
   path.write_bytes(r.content)
   return key,w,h
  except Exception as e:print(filename,str(e)[:100],flush=True)
 return None
media=list(dict.fromkeys(p['image'] for p in rows))
with concurrent.futures.ThreadPoolExecutor(3) as pool:
 files=dict(zip(media,pool.map(fetch,media)))
missing=[m for m in files if not files[m]]
if missing:raise RuntimeError(missing)
for base in range(0,len(rows),100):
 sheet=np.zeros((3200,3200,3),np.uint8)
 group=rows[base:base+100]
 for i,p in enumerate(group):
  m=p['image']
  key,w,h=files[m]
  x,y,d=heads.get(m,[50,50,0])
  if d:
   p['art'],pic,p['face']=portrait({'sha1':key},root,[x/100,y/100,d/100*max(w,h)/w])
  else:
   im=np.asarray(ImageOps.exif_transpose(Image.open(Path('originals')/key)).convert('RGB'))[:,:,::-1].copy()
   def fit(a,b):
    scale=max(w/a,h/b)
    return cv2.warpAffine(im,np.float32([[scale,0,(w-a*scale)/2],[0,scale,(h-b*scale)/2]]),(a,b),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
   p['art']=asset(root,fit(498,332))
   pic=fit(240,240)
   p['face']=[.5,.5,1.05]
  p['anchor']=cfg['anchors'][p['id']]
  p['cell']=i
  u,v=i%10*320,i//10*320
  sheet[v:v+320,u:u+320],p['tone']=soften(pic)
 url=asset(root,sheet)
 for p in group:p['atlas']=url
data['date']=datetime.date.today().isoformat()
for p in rows:
 for field in ('atlas','art'):assert Path(p[field][1:]).is_file()
(root/'current.geojson').write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False))
print(len(rows),len(media))
