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
root.mkdir(exist_ok=True,parents=True)
im=cv2.imread('.github/linden/linden.png')
assert im.shape==(342,498,3)
pic=cv2.copyMakeBorder(cv2.resize(im,(240,164),interpolation=cv2.INTER_AREA),38,38,0,0,cv2.BORDER_REPLICATE)
tile,tone=soften(pic)
sheet=np.full((320,3200,3),tile[0,0],np.uint8)
sheet[:,:320]=tile
patch=dict(art=asset(root,im),atlas=asset(root,sheet),tone=tone,cell=0,credit={'generated':True,'tightLinden':True})
Path('linden.json').write_text(json.dumps(patch))
