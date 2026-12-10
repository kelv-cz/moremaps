"""Build the rolling public-domain NOAA GFS cloud cache, without website credentials."""
import concurrent.futures
import datetime as dt
import json
import pathlib
import sys
import time
import urllib.request
import numpy as np
from eccodes import codes_new_from_message, codes_get, codes_get_array, codes_release

UTC=dt.timezone.utc
H=dt.timedelta(hours=1)
BASE='https://noaa-gfs-bdp-pds.s3.amazonaws.com'
OUT=pathlib.Path(sys.argv[1])
OUT.mkdir(parents=True,exist_ok=True)
def get(url,span=None):
    req=urllib.request.Request(url,headers={'User-Agent':'Moremaps NOAA GFS cloud cache','Accept-Encoding':'identity',**({'Range':span} if span else {})})
    with urllib.request.urlopen(req,timeout=20) as r:
        if span and r.status!=206: raise ValueError('Expected range response')
        return r.read()
def floor(t,h):
    return t.replace(hour=t.hour//h*h,minute=0,second=0,microsecond=0)
now=dt.datetime.now(UTC)
anchor=floor(now,3)
latest=floor(now-6*H,6)
def iso(t): return t.strftime('%Y-%m-%dT%H:%M:%SZ')
def stamp(t): return t.strftime('%Y%m%d%H')
def read_field(valid,cycle):
    lead=int((valid-cycle)/H)
    if lead<0 or lead>384 or lead%3: raise ValueError('Invalid forecast lead')
    url=f'{BASE}/gfs.{cycle:%Y%m%d}/{cycle:%H}/atmos/gfs.t{cycle:%H}z.pgrb2.1p00.f{lead:03d}'
    lines=[x.split(':') for x in get(url+'.idx').decode().splitlines() if x]
    matches=[i for i,x in enumerate(lines) if len(x)>5 and x[3]=='TCDC' and x[4]=='entire atmosphere']
    if not matches: raise ValueError('Missing total cloud cover')
    i=matches[-1]
    if i+1>=len(lines): raise ValueError('Missing next GRIB offset')
    start,end=int(lines[i][1]),int(lines[i+1][1])-1
    if not 0<end-start<2_000_000: raise ValueError('Unexpected cloud message length')
    msg=get(url,f'bytes={start}-{end}')
    if len(msg)!=end-start+1 or msg[:4]!=b'GRIB' or msg[-4:]!=b'7777': raise ValueError('Incomplete GRIB message')
    gid=codes_new_from_message(msg)
    try:
        if int(codes_get(gid,'validityDate'))!=int(valid.strftime('%Y%m%d')) or int(codes_get(gid,'validityTime'))!=int(valid.strftime('%H%M')): raise ValueError('Wrong valid time')
        lat=np.asarray(codes_get_array(gid,'latitudes'))
        lon=np.asarray(codes_get_array(gid,'longitudes'))
        values=np.asarray(codes_get_array(gid,'values'))
        if len(values)!=65160 or not np.isfinite(values).all() or np.min(values)<0 or np.max(values)>100.01: raise ValueError('Invalid cloud grid')
        y=np.rint(90-lat).astype(int);x=np.rint(lon).astype(int)%360
        flat=y*360+x
        if np.min(y)<0 or np.max(y)>180 or len(np.unique(flat))!=65160: raise ValueError('Invalid cloud grid coordinates')
        out=np.zeros(65160,dtype=np.uint8);out[flat]=np.rint(values).astype(np.uint8)
        return out.tobytes()
    finally: codes_release(gid)
def frame(valid):
    # For older observations use the most recent completed model run at that valid time.
    cycle=min(floor(valid,6),latest)
    errors=[]
    for offset in range(4):
        try:
            data=read_field(valid,cycle-offset*6*H)
            name=stamp(valid)+'.bin'
            (OUT/name).write_bytes(data)
            return name
        except Exception as e: errors.append(str(e))
    raise RuntimeError(f'{iso(valid)}: {errors[-1]}')
valids=[anchor+i*3*H for i in range(-10,59)]
good=[];bad=[]
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
    future={pool.submit(frame,v):v for v in valids}
    for task in concurrent.futures.as_completed(future):
        try: good.append(task.result())
        except Exception as e: bad.append(str(e))
for error in bad: print(error,flush=True)
required={stamp(anchor+i*3*H)+'.bin' for i in range(-8,57)}
if not required.issubset(good):
    raise SystemExit(f'Incomplete required window: {len(good)}/{len(valids)} frames; cache not published')
(OUT/'manifest.json').write_text(json.dumps({'source':'NOAA GFS 1 degree TCDC','anchor':iso(anchor),'frames':sorted(good)}))
(OUT/'README.md').write_text('Generated Moremaps NOAA GFS cloud cache. One byte per 1-degree cell, north to south, longitude 0 to 359. Do not edit.\n')
print(f'Validated {len(good)} global cloud frames: {iso(valids[0])} to {iso(valids[-1])}',flush=True)
