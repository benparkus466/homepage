import cdp,base64,json,os
from PIL import Image,ImageChops
import numpy as np
v=dict(mode='straight',angle=0,spacing=8,wlen=16,amp=2.28,tamp=0,maxw=.84,hair=.6,cut=0,continuous=True,cross=False,dots=False,outline=False,taper=False,detail=.6,contrast=1.05,mid=1,bright=0,smooth=0,frame='none')
def job(src,name):
    b='data:image/png;base64,'+base64.b64encode(open(src,'rb').read()).decode()
    return [{'js':"__p.loadURL(%r)"%b},{'wait':1},{'js':"(()=>{const v=%s;for(const k in v){const e=document.getElementById(k);if(e.type==='range'){e.min=0;e.max=999;e.step='any'}__p.setVal(e,v[k])}const r=document.getElementById('res');r.add(new Option('1920','1920'));r.value='1920';__p.render();return __p.stat.textContent})()"%json.dumps(v)},{'save':[name,"document.querySelector('canvas').ownerDocument&&(()=>{const o=[...document.querySelectorAll('canvas')].find(c=>c.width===2400);return o?o.toDataURL('image/png'):[...document.querySelectorAll('canvas')].map(c=>c.width+'x'+c.height).join()})()"]}]
cdp.run([{'go':'file:///'+os.path.abspath('press-test.html').replace('\\','/')},{'wait':2}]+job('bachsrc.png','p1.txt')+job('bachneg.png','p2.txt'))
fig=np.asarray(Image.open('bachfig.png'),float)/255; halo=np.asarray(Image.open('bachhalo.png'),float)/255
# the ground: the site's own tile, y = 2 - 1.14 sin(pi x/4), 1.05 px, in phase from the top left (drawn 4 times larger)
Y,X=np.mgrid[0:800,0:1920]+.5; x=X/4; y=Y/4
f=(y-2+1.14*np.sin(np.pi*x/4)+2)%4-2; sl=1.14*np.pi/4*np.cos(np.pi*x/4); dist=np.abs(f)/np.sqrt(1+sl**2)
ground=np.clip((.525-dist)*4+.5,0,1)*(1-halo)*.45
import io
for t,n in(('p1.txt','bach'),('p2.txt','bach-dark')):
    d=open(t).read(); 
    if not d.startswith('data:'): print(d[:200]); continue
    im=Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('L').resize((1920,800),Image.LANCZOS)
    a=np.asarray(im,float); a=(np.percentile(a,99.5)-a)/(np.percentile(a,99.5)-np.percentile(a,.5)); a=np.clip(a,0,1)
    al=Image.fromarray((np.clip(a*fig+ground,0,1)*255).astype('uint8')); o=Image.new('RGBA',al.size,(0,0,0,0)); o.putalpha(al); o.save(n+'.webp',quality=60,alpha_quality=70,method=6); print(n,os.path.getsize(n+'.webp')//1024,'KB')
C='-webkit-mask:url(%s) center/100%% 100%%;mask:url(%s) center/100%% 100%%'
open('bv.html','w').write('<style>body{margin:8px;background:#fafafa}div{width:470px;height:196px;margin-bottom:8px}</style><div style="background:#2E6F40;%s"></div><div style="background:#1b1b17"><div style="background:#6fae82;%s"></div></div>'%(C.replace('%s','bach.webp').replace('%%','%'),C.replace('%s','bach-dark.webp').replace('%%','%')))
import http.server,threading,functools
h=http.server.ThreadingHTTPServer(('127.0.0.1',8791),functools.partial(http.server.SimpleHTTPRequestHandler,directory='.')); threading.Thread(target=h.serve_forever,daemon=True).start()
cdp.run([{'go':'http://127.0.0.1:8791/bv.html'},{'wait':1},{'shot':'bv.png'}],(490,420),False,2.5); h.shutdown()
