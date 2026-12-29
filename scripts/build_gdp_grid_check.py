import os, urllib.request, numpy as np, rasterio
from rasterio.windows import Window
B='https://zenodo.org/records/18429133/files/'
W=os.environ.get('RUNNER_TEMP','/tmp')+'/'
def dl(n):
    p=W+n
    if not os.path.exists(p):
        with urllib.request.urlopen(urllib.request.Request(B+n+'?download=1',headers={'User-Agent':'moremaps-build'}),timeout=300) as s,open(p,'wb') as d:
            while b:=s.read(1<<20): d.write(b)
    return p
pts=[('Male',4.17,73.51),('Praha',50.08,14.43),('Malta',35.89,14.5),('Bermuda',32.3,-64.78),('Honolulu',21.3,-157.85),('Funafuti',-8.52,179.2),('Tenerife',28.46,-16.27),('Singapore',1.3,103.85),('Mauritius',-20.2,57.5),('HongKong',22.3,114.17)]
for n in ['rast_adm0_gdp_perCapita_1990_2024.tif','rast_adm2_gdp_perCapita_1990_2024.tif']:
    with rasterio.open(dl(n)) as r:
        a=r.read(r.count); h=a.shape[0]; print(n,a.shape,r.bounds)
        t=r.bounds.top
        for p,la,lo in pts:
            y,x=int((t-la)*12),int((lo+180)*12); w=a[max(0,y-1):y+2,max(0,x-1):x+2]
            print('  ',p,'center',a[y,x],'3x3 max',np.nanmax(w) if np.isfinite(w).any() else None)
        print('  valid cells',np.isfinite(a).sum())
for n in ['rast_gdpTot_1990_2024_30arcsec.tif']:
    with rasterio.open(dl(n)) as r:
        print(n,r.count,r.descriptions,r.shape,r.bounds,r.nodata)
        k=r.count; tot=0; cell=np.zeros((720,1440)); top=round((90-r.bounds.top)*120)
        for y in range(0,r.height,30):
            hh=min(30,r.height-y); q=r.read(k,window=Window(0,y,43200,hh)).astype('f8'); q=np.where(np.isfinite(q)&(q>0),q,0)
            rows=(np.arange(hh)+y+top)//30; c=q.reshape(hh,1440,30).sum(2)
            np.add.at(cell,rows,c)
        print('world',cell.sum())
        for p,la,lo in pts:
            y,x=int((90-la)*4),int((lo+180)*4); print('  ',p,'%.3g'%cell[y,x],'3x3 %.3g'%cell[y-1:y+2,x-1:x+2].sum())
        print('Maldives %.4g'%cell[330:364,1008:1017].sum())
    with rasterio.open(dl('rast_gdpTot_1990_2024_5arcmin.tif')) as r:
        for b in (31,33,35):
            print(r.descriptions[b-1],'world %.4g'%np.nansum(r.read(b).astype('f8')))
import csv,io
with open(dl('tabulated_adm0_gdp_perCapita.csv')) as f:
    R=list(csv.reader(f)); print(R[0][:6],R[0][-2:])
    for r in R[1:]:
        if any(x in ('CZE','USA','CHN','IND','MDV','DEU','JPN') for x in r): print(r[:4],r[-2:])
