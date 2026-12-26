# The past as a table: every piece of land with the dates on which it changed hands. A sheet is the state of the table on one day.
import json,os,re,tempfile,numpy as np
from functools import lru_cache
from PIL import Image,ImageDraw
from scipy import ndimage
GAP=65535
S=int(os.environ.get('HZ','20')); W,H=360*S,180*S
HERE=os.path.dirname(os.path.abspath(__file__))+'/'; AT=HERE+'../../public/lightweight-globe/atlas/'
# the day of each sheet, as a year with a fraction: the end of the year, but the eve of the two wars
DAY={1914:1914.55,1939:1939.66,1991:1991.99}; YEARS=[1279,1500,1530,1600,1650,1700,1783,1815,1880,1900,1914,1923,1939,1945,1949,1953,1960,1975,1991]
day=lambda y:DAY.get(y,y+.99)
class M:   # a mask with a window: x, y of its corner and the cells
    __slots__=('x','y','a')
    def __init__(s,x,y,a): s.x,s.y,s.a=x,y,a
    def cut(s,x,y,w,h):
        o=np.zeros((h,w),bool); X0,Y0=max(x,s.x),max(y,s.y); X1,Y1=min(x+w,s.x+s.a.shape[1]),min(y+h,s.y+s.a.shape[0])
        if X1>X0 and Y1>Y0: o[Y0-y:Y1-y,X0-x:X1-x]=s.a[Y0-s.y:Y1-s.y,X0-s.x:X1-s.x]
        return o
    def __and__(s,o):
        X0,Y0=max(o.x,s.x),max(o.y,s.y); X1,Y1=min(o.x+o.a.shape[1],s.x+s.a.shape[1]),min(o.y+o.a.shape[0],s.y+s.a.shape[0]); w,h=max(0,X1-X0),max(0,Y1-Y0)
        return M(X0,Y0,s.cut(X0,Y0,w,h)&o.cut(X0,Y0,w,h))
    def __sub__(s,o): return M(s.x,s.y,s.a&~o.cut(s.x,s.y,s.a.shape[1],s.a.shape[0]))
    def __or__(s,o):
        if not s.a.size: return o
        if not o.a.size: return s
        X0,Y0=min(o.x,s.x),min(o.y,s.y); X1,Y1=max(o.x+o.a.shape[1],s.x+s.a.shape[1]),max(o.y+o.a.shape[0],s.y+s.a.shape[0])
        return M(X0,Y0,s.cut(X0,Y0,X1-X0,Y1-Y0)|o.cut(X0,Y0,X1-X0,Y1-Y0))
def fill(rings):
    r=[np.asarray(q,float) for q in rings]; lo=np.min([q.min(0) for q in r],0); hi=np.max([q.max(0) for q in r],0)
    a,b=max(0,int((lo[0]+180)*S)-1),min(W,int((hi[0]+180)*S)+2); c,d=max(0,int((90-hi[1])*S)-1),min(H,int((90-lo[1])*S)+2); m=np.zeros((d-c,b-a),bool)
    for q in r:
        x0,x1=max(a,int((q[:,0].min()+180)*S)-1),min(b,int((q[:,0].max()+180)*S)+2); y0,y1=max(c,int((90-q[:,1].max())*S)-1),min(d,int((90-q[:,1].min())*S)+2)
        im=Image.new('1',(x1-x0,y1-y0)); ImageDraw.Draw(im).polygon([((x+180)*S-.5-x0,(90-y)*S-.5-y0) for x,y in q],fill=1); m[y0-c:y1-c,x0-a:x1-a]^=np.asarray(im)
    return M(a,c,m)
@lru_cache(None)
def data(): return json.load(open(AT+'data.json',encoding='utf8'))
@lru_cache(None)
def arcs(): return [np.array(a[1:],float).reshape(-1,2).cumsum(0)/100 for a in data()['arcs']]
@lru_cache(None)
def countries():
    out={}
    for c in data()['countries']:
        R=[]
        for refs in c[7]:
            R.append(np.concatenate([arcs()[abs(i)-1][::1 if i>0 else -1] for i in refs]))
        out[c[0]]=R
    return out
@lru_cache(None)
def cid():   # every cell of today's land belongs to one country: the smaller of two that touch
    f=os.path.join(tempfile.gettempdir(),f'atlas-cid{S}.npy'); names=list(countries())
    if os.path.exists(f): return np.load(f)
    g=np.zeros((H,W),np.uint16); m={n:raw(n) for n in names}
    for n in sorted(names,key=lambda n:-m[n].a.sum()): q=m[n]; g[q.y:q.y+q.a.shape[0],q.x:q.x+q.a.shape[1]][q.a]=names.index(n)+1
    np.save(f,g); return g
@lru_cache(None)
def one(n):
    q=raw(n); i=list(countries()).index(n)+1; return M(q.x,q.y,cid()[q.y:q.y+q.a.shape[0],q.x:q.x+q.a.shape[1]]==i)
@lru_cache(None)
def raw(n):   # each ring by itself, so that a small island does not make the window large in vain
    m=None
    for r in countries()[n]: q=fill([r]); m=q if m is None else M((u:=m|q).x,u.y,m.cut(u.x,u.y,u.a.shape[1],u.a.shape[0])^q.cut(u.x,u.y,u.a.shape[1],u.a.shape[0]))
    return m
def N(*names):
    m=one(names[0])
    for n in names[1:]: m=m|one(n)
    return m
def P(s): return fill([[tuple(map(float,q.split(','))) for q in s.split()]])
def B(a,b,c,d): return P(f'{a},{b} {c},{b} {c},{d} {a},{d}')
@lru_cache(None)
def LAND(): return N(*[n for n in countries() if n!='Antarctica'])
def L(s): return P(s)&LAND()
@lru_cache(None)
def source(y):
    out={}
    for f in json.load(open(HERE+'historical-basemaps.json',encoding='utf8'))[str(y)]:
        g=f['geometry']; n=(f['properties'].get('NAME') or '').strip()
        if g:
            for poly in (g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]): out.setdefault(n,[]).append([np.array([q[:2] for q in r],float) for r in poly])
    return out
def SRC(y,*names):
    m=None
    for n in names:
        for poly in source(y)[n]: q=fill(poly); m=q if m is None else m|q
    return m
# names that are the same wherever they are used: $XX
LINES={
 'UK':'0 England|UK;1707.4 Great Britain|UK;1801 United Kingdom|UK','FR':'0 France|FR','ES':'0 Castile|ES;1516 Spain|ES','PT':'0 Portugal|PT;1580.7 Portugal|ES;1640.9 Portugal|PT','NL':'0 Holy Roman Empire|HR;1581.6 Dutch Republic|NL;1815 Netherlands|NL',
 'HR':'0 Holy Roman Empire|HR;1745 Small German states|HR','PR':'0 Duchy of Prussia|PR;1701 Prussia|PR;1871 German Empire|DE;1918.9 Germany|DE','DE':'0 Prussia|PR;1871 German Empire|DE;1918.9 Germany|DE',
 'AT':'0 Holy Roman Empire|HR;1745 Habsburg Monarchy|AT;1804.6 Austrian Empire|AT;1867.4 Austria-Hungary|AT;1918.9 Austria|AT;1938.2 Germany|DE;1945.3 Austria|AT','HU':'0 Hungary|HU;1526.7 Royal Hungary|AT;1699 Hungary|AT;1745 Habsburg Monarchy|AT;1804.6 Austrian Empire|AT;1867.4 Austria-Hungary|AT;1918.9 Hungary|HU',
 'PL':'0 Polish duchies|PL;1320 Poland|PL;1569.5 Poland-Lithuania|PL;1918.9 Poland|PL','LT':'0 Lithuania|LT;1386 Lithuania|PL;1569.5 Poland-Lithuania|PL',
 'RU':'0 Rus principalities|RP;1300 Moscow|RU;1547 Russia|RU;1721 Russian Empire|RU;1917.9 Soviet Russia|RU;1922.98 Soviet Union|RU;1991.98 Russia|RU','OT':'0 Ottoman Empire|OT;1923.8 Turkey|OT',
 'DK':'0 Denmark|DK;1397.5 Kalmar Union|DK;1523.5 Denmark-Norway|DK;1814 Denmark|DK','NO':'0 Norway|NO;1397.5 Kalmar Union|DK;1523.5 Denmark-Norway|DK;1814.8 Sweden-Norway|SE;1905.5 Norway|NO','SE':'0 Sweden|SE;1397.5 Kalmar Union|DK;1523.5 Sweden|SE;1814.8 Sweden-Norway|SE;1905.5 Sweden|SE',
 'IT':'0 Italy|IT','YU':'0 Kingdom of the Serbs, Croats and Slovenes|YU;1929 Yugoslavia|YU','CN':'0 Yuan Empire|MO;1368 Ming Empire|CN;1644 Qing Empire|CN;1912.1 China|CN;1949.75 People’s Republic of China|CN','JP':'0 Japan|JP',
 'IR':'0 Ilkhanate|IL;1467 Aq Qoyunlu|AQ;1501.5 Safavid Empire|IR;1736 Persia|IR;1935.2 Iran|IR','AF':'0 Durrani Empire|AF;1823 Afghanistan|AF','IN':'0 East India Company|UK;1858.5 British India|UK;1947.6 India|IN','SI':'0 Siam|SI;1939.48 Thailand|SI;1945.7 Siam|SI;1949.36 Thailand|SI',
 'NEI':'0 Dutch East Indies|NL;1949.985 Indonesia|ID','FWA':'0 French West Africa|FR','FEA':'0 French Congo|FR;1910 French Equatorial Africa|FR','IC':'0 French Indochina|FR','MU':'0 Mughal Empire|MU','DS':'0 Delhi Sultanate|DS'}
def table(s): return [(float(d),v) for d,v in (e.strip().split(' ',1) for e in s.split(';') if e.strip())]
LINES={k:table(v) for k,v in LINES.items()}
def at(t,when):
    v='.'
    for d,x in t:
        if d<=when: v=x
    if v[0]=='$': v=at(LINES[v[1:]],when)
    return v
ALL=[]
def T(m,s,k=3,tag=''): ALL.append((m,table(s),k,tag))   # k: how well its borders are known, 1-3
PEOPLES=[]   # (first year, last year, name, lon, lat, half width, half height): peoples without a state, and without a border
def F(a,b,*items):
    for i in items: n,p=i.rsplit(' ',1); PEOPLES.append((a,b,n,*map(float,p.split(','))))
KEEP=np.zeros((H,W),bool)   # small pieces that have a line of their own in the table, and are no crumbs
def paint(y):   # the sheet of one year: labels, how well known, names, families
    lab=np.zeros((H,W),np.uint16); kn=np.zeros((H,W),np.uint8); names=[]; fam={}; when=day(y)
    for m,t,k,tag in ALL:
        v=at(t,when)
        if v=='.' or not m.a.size: continue
        if v=='-': i=0
        elif v=='?': i=GAP   # between the outlines: the nearest one takes it
        else:
            n,_,f=v.partition('|')
            if n not in fam: names.append(n); fam[n]=f or n
            i=names.index(n)+1
        w=(slice(m.y,m.y+m.a.shape[0]),slice(m.x,m.x+m.a.shape[1])); lab[w][m.a]=i; kn[w][m.a]=k if y>=1815 else min(k,2); KEEP[w][m.a]=m.a.sum()<450
    q=lab==GAP
    if q.any():
        ys,xs=np.nonzero(q); b=(slice(max(0,ys.min()-40),ys.max()+40),slice(max(0,xs.min()-40),xs.max()+40)); y0,x0=b[0].start,b[1].start; dry=LAND().cut(x0,y0,q[b].shape[1],q[b].shape[0]); out=~dry|q[b]
        near=ndimage.distance_transform_edt(out,return_distances=False,return_indices=True); l=lab[b]; k=kn[b]; l[q[b]]=l[near[0],near[1]][q[b]]; k[q[b]]=np.minimum(k,2)[near[0],near[1]][q[b]]
    return lab,kn,names,fam
