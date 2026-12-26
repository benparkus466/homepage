# One photographed slice -> density in greys (white is air, black is dense), for the first model of /maths/
# usage: head.py 0540.png public/maths/head.webp 1370 78   The slice is cryo/tiff/0540.tiff.gz of the Additional Head Images of the Visible Human Project,
# https://data.lhncbc.nlm.nih.gov/public/Visible-Human/Additional-Head-Images/index.html. Courtesy of the U.S. National Library of Medicine
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
a=np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float); H,W=a.shape[:2]; k=H/764
R,G,B=[nd.gaussian_filter(a[...,i],1.2*k) for i in range(3)]
# The head: warm skin against grey ice. The outline is read along rays from the middle, from outside inwards, and smoothed
warm=nd.gaussian_filter(R-B,1.5*k); cy,cx=H*.52,W*.5; T=np.linspace(0,2*np.pi,720,endpoint=False); rad=[]
for t in T:
    r=np.arange(0,H*.62,.5); x=cx+r*np.cos(t); y=cy+r*np.sin(t); o=(x>=0)&(x<W-1)&(y>=0)&(y<H-1); w=np.where(o,nd.map_coordinates(warm,[np.clip(y,0,H-1),np.clip(x,0,W-1)],order=1),0)
    lo,hi=H*.30,H*.53; q=(r>lo)&(r<hi)&(w>27); best=lo
    if q.any():
        # the outermost band of skin at least 5 points thick
        z=nd.binary_opening(q,iterations=int(5*k)); best=r[z].max() if z.any() else r[q].max()
    rad.append(best)
rad=np.array(rad); med=nd.median_filter(rad,41,mode='wrap'); rad=np.where(abs(rad-med)>5*k,med,rad); rad=nd.gaussian_filter1d(nd.median_filter(rad,9,mode='wrap'),2.5,mode='wrap')
yy,xx=np.mgrid[0:H,0:W]; m=(np.hypot(xx-cx,yy-cy)<np.interp(np.arctan2(yy-cy,xx-cx)%(2*np.pi),np.r_[T,2*np.pi],np.r_[rad,rad[0]])).astype(float); m=nd.gaussian_filter(m,.6*k)
L=.35*a[...,0]+.5*a[...,1]+.15*a[...,2]
base=nd.gaussian_filter(L*(m>.5),60*k)/np.maximum(nd.gaussian_filter((m>.5).astype(float),60*k),.05); L=L-.35*(base-np.median(base[m>.5]))   # even light
L=L+.7*(L-nd.gaussian_filter(L,2.2*k))
lo,hi=np.percentile(L[m>.9],[1.5,97]); v=np.clip((hi-L)/(hi-lo),0,1); v=.09+.88*v**1.05; v=v*m
ys,xs=np.where(m>.3); o=np.asarray(Image.open(sys.argv[1]).convert('RGB')).copy(); o[abs(m-.5)<.3]=[0,60,255]; print('head',xs.min(),xs.max(),ys.min(),ys.max(),'of',W,H,'greys',lo,hi)
y0,y1=max(0,ys.min()-int(6*k)),min(H,ys.max()+int(6*k)); v=v[y0:y1]
im=Image.fromarray((255*(1-v)).round().astype('uint8')); h=int(sys.argv[3]); im=im.resize((round(im.width*h/im.height),h),Image.LANCZOS); im.save(sys.argv[2],quality=int(sys.argv[4]),method=6); print(im.size)
