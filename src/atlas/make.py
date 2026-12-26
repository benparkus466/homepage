# make.py [years]: a sheet of the table as the file the atlas reads: arcs shared by the states on their two sides, on today's borders where they run along them
import sys,json,gzip,importlib,math,re
from concurrent.futures import ProcessPoolExecutor
from scipy.spatial import cKDTree
import base; from base import *
PARTS='europe,asia,africa,america,ocean'.split(',')
def thin(p,e):   # the fewest points that stay within e of the line
    n=len(p); keep=np.zeros(n,bool); keep[0]=keep[-1]=True; st=[(0,n-1)]
    while st:
        a,b=st.pop()
        if b-a<2: continue
        d=p[b]-p[a]; q=p[a+1:b]-p[a]; L=math.hypot(*d); h=np.abs(d[0]*q[:,1]-d[1]*q[:,0])/L if L>1e-8 else np.hypot(q[:,0],q[:,1]); i=int(h.argmax())
        if h[i]>e: keep[a+1+i]=True; st+=[(a,a+1+i),(a+1+i,b)]
    return p[keep]
OUT=AT+'years/'
SEA=10   # cells: how far a state reaches out over its coast, so that its coast is that of the sheet
def inland():   # today's borders on land: dense points, with the arc and the place on it
    A=[np.array(a[1:],float).reshape(-1,2).cumsum(0)/100 for a in data()['arcs'] if a[0]!=0]; p=[];k=[];t=[]
    for i,a in enumerate(A):
        w=np.hypot(*np.diff(a,axis=0).T); c=np.r_[0,w.cumsum()]
        if c[-1]==0: continue
        q=np.unique(np.r_[c,np.arange(0,c[-1],.02)]); p.append(np.c_[np.interp(q,c,a[:,0]),np.interp(q,c,a[:,1])]); k+=[i]*len(q); t.append(q)
        A[i]=(a,c)
    return A,cKDTree(np.concatenate(p)),np.concatenate(p),np.array(k),np.concatenate(t)
def tidy(lab,land):   # crumbs at the joints of two outlines go to the land they lie in; the smallest states and the islands stay
    out=lab.copy(); L=np.where(land,lab.astype(np.int32)+1,0); size=np.bincount(L.ravel()); box=ndimage.find_objects(L)
    for i in range(1,len(size)):
        if not size[i]: continue
        w=tuple(slice(max(0,u.start-1),u.stop+1) for u in box[i-1]); m=L[w]==i; q,n=ndimage.label(m); s=np.bincount(q.ravel()); own=np.bincount(q.ravel(),weights=base.KEEP[w].ravel()); top=s[1:].argmax()+1; lim=160 if i==1 else 45
        ob=ndimage.find_objects(q)
        for j in range(1,n+1):
            if s[j]>=lim or (i>1 and (j==top or own[j]*2>s[j])): continue
            b=ob[j-1]; b=tuple(slice(max(0,u.start-1),u.stop+1) for u in b); c=q[b]==j; ring=ndimage.binary_dilation(c)&~c; v=L[w][b][ring]; v=v[(v>0)&(v!=i)]
            if v.size*3<ring.sum(): continue   # an island, or nearly one
            o=out[w][b]; o[c]=np.bincount(v).argmax()-1
    return out
def chains(P):   # the edges between unlike cells, joined from one meeting place to the next
    h,w=P.shape; r,c=np.nonzero(P[1:]!=P[:-1]); r+=1; n=w+1; a=r*n+c; b=a+1; lf=P[r-1,c]; rt=P[r,c]; r2,c2=np.nonzero(P[:,1:]!=P[:,:-1]); c2+=1; a2=r2*n+c2; b2=a2+n
    A=np.r_[a,a2]; Bb=np.r_[b,b2]; LF=np.r_[lf,P[r2,c2]]; RT=np.r_[rt,P[r2,c2-1]]; E=len(A); ends=np.r_[A,Bb]; o=np.argsort(ends,kind='stable'); u,st,ct=np.unique(ends[o],return_index=True,return_counts=True)
    ia=np.searchsorted(u,A).tolist(); ib=np.searchsorted(u,Bb).tolist(); o=o.tolist(); st=st.tolist(); ct=ct.tolist(); used=bytearray(E); out=[]
    def walk(e,start):
        path=[start]; f=ia[e]==start; l,r=(LF[e],RT[e]) if f else (RT[e],LF[e]); at=start
        while True:
            used[e]=1; at=ib[e] if ia[e]==at else ia[e]; path.append(at)
            if ct[at]!=2 or at==start: break
            x,y=o[st[at]]%E,o[st[at]+1]%E; e=y if x==e else x
            if used[e]: break
        out.append((path,int(l),int(r)))
    for i in range(len(u)):
        if ct[i]!=2:
            for k in range(st[i],st[i]+ct[i]):
                e=o[k]%E
                if not used[e]: walk(e,i)
    for e in range(E):
        if not used[e]: walk(e,ia[e])
    y,x=np.divmod(u,n); return out,np.c_[(x-1)/S-180,90-(y-1)/S],np.array(ct)
def mean(p,k,loop):   # each point the mean of k points to both sides, fewer near an end
    n=len(p)
    if loop and n>2*k+3: q=np.vstack([p[-k-1:-1],p,p[1:k+1]]); c=np.vstack([[0,0],q.cumsum(0)]); return (c[2*k+1:]-c[:-2*k-1])/(2*k+1)
    c=np.vstack([[0,0],p.cumsum(0)]); i=np.arange(n); j=np.minimum(np.minimum(i,n-1-i),k); return (c[i+j+1]-c[i-j])/(2*j+1)[:,None]
def runs(f):
    d=np.flatnonzero(np.diff(np.r_[0,f.astype(np.int8),0])); return d[::2],d[1::2]
def sheet(y):
    for f in PARTS: importlib.import_module(f)
    A,tree,TP,TK,TT=inland(); lab,kn,names,fam=paint(y); la=LAND(); land=la.cut(0,0,W,H); lab=tidy(np.where(land,lab,0),land)
    far,near=ndimage.distance_transform_edt(~land,return_indices=True); ext=np.where(far<=SEA,lab[near[0],near[1]],0); k2=kn[near[0],near[1]]
    pad=np.pad(ext,1); ch,XY,deg=chains(pad); fr=np.pad(far,1,constant_values=99)
    d,j=tree.query(XY,distance_upper_bound=.085,p=np.inf); hit=np.isfinite(d); node=XY.copy(); nd=deg!=2; f=nd&hit; node[f]=TP[j[f]]
    cy=np.clip(((90-XY[:,1])*S).round().astype(int),0,H); cx=np.clip(((XY[:,0]+180)*S).round().astype(int),0,W)
    wet=np.min([fr[cy+a,cx+b] for a in(0,1) for b in(0,1)],0)>2.3; seam=(np.abs(np.abs(XY[:,0])-180)<1e-6)|(cy<=0)|(cy>=H)
    arcs=[]; use={}
    for path,l,r in ch:
        p=np.array(path); loop=p[0]==p[-1]; s=wet[p]|seam[p]; s=s[:-1]&s[1:]   # by edges
        if loop and s.any() and not s.all():   # start a ring at a coast
            c=np.flatnonzero(s!=np.roll(s,1))[0]; q=np.roll(p[:-1],-c); p=np.r_[q,q[0]]; s=np.roll(s,-c); loop=False
        cut=np.r_[0,np.flatnonzero(np.diff(s.astype(np.int8)))+1,len(s)]
        for a,b in zip(cut[:-1],cut[1:]):
            q=p[a:b+1]; pts=XY[q].copy(); ring=loop and len(cut)==2; pts[0],pts[-1]=node[q[0]],node[q[-1]]
            if s[a]:
                z=thin(pts,.11 if not seam[q].any() else .02) if not ring else np.vstack([thin(pts[:len(pts)//2+1],.11),thin(pts[len(pts)//2:],.11)[1:]]); lev=0
            else:
                g=hit[q].copy(); 
                for u,v in zip(*runs(~g)):
                    if v-u<5 and u>0 and v<len(g): g[u:v]=np.isfinite(d[q[u:v]])|(tree.query(XY[q[u:v]],p=np.inf)[0]<.14)
                for u,v in zip(*runs(g)):
                    if v-u<9 and v-u<len(g): g[u:v]=False
                ck=np.minimum(k2[np.clip(cy[q],0,H-1),np.clip(cx[q],0,W-1)],k2[np.clip(cy[q]-1,0,H-1),np.clip(cx[q]-1,0,W-1)]); lev=int(np.clip(np.median(ck),1,3))
                if l==0 or r==0: lev=1 if y<1880 else min(lev,2)
                if g.mean()>.8 and y>=1815 and l and r: lev=3
                raw=mean(pts,min({1:11,2:6,3:3}[lev],max(2,len(q)//14)),ring); raw[0],raw[-1]=pts[0],pts[-1]; z=[]
                m=0
                while m<len(q):
                    n=m
                    while n<len(q) and g[n]==g[m]: n+=1
                    if not g[m]: z.append(raw[m:n])
                    else:   # along today's border: take its own points
                        jj=tree.query(pts[m:n],p=np.inf)[1]; ks,ts=TK[jj],TT[jj]; e=0
                        while e<len(ks):
                            f=e
                            while f<len(ks) and ks[f]==ks[e] and (f==e or abs(ts[f]-ts[f-1])<min(.4,.45*A[ks[e]][1][-1])): f+=1
                            v,c=A[ks[e]]; t0,t1=ts[e],ts[f-1]; lo,hi=min(t0,t1),max(t0,t1); mid=v[(c>lo)&(c<hi)]; pt=lambda t:[np.interp(t,c,v[:,0]),np.interp(t,c,v[:,1])]
                            z.append(np.array([pt(t0),*(mid if t0<=t1 else mid[::-1]),pt(t1)])); e=f
                    m=n
                z=np.vstack(z); z[0],z[-1]=pts[0],pts[-1]
                if ring: h=len(z)//2; z=np.vstack([thin(z[:h+1],.012),thin(z[h:],.012)[1:]])
                else: z=thin(z,.012)
            v=np.rint(z*100).astype(int); dd=np.vstack([v[:1],np.diff(v,axis=0)]); keep=np.ones(len(dd),bool); keep[1:]=(dd[1:]!=0).any(1); dd=dd[keep]
            if len(dd)<2: continue
            arcs.append([lev,*dd.ravel().tolist()]); n=len(arcs)
            for side,sg in((l,n),(r,-n)):
                if side: use.setdefault(side,[]).append((q[0],q[-1],sg) if sg>0 else (q[-1],q[0],sg))
    states=[]
    for i,n in enumerate(names):
        L=use.get(i+1)
        if not L: continue
        go={}
        for a,b,sg in L: go.setdefault(int(a),[]).append((int(b),sg))
        rings=[]
        while go:
            a=next(iter(go)); at=a; R=[]
            while at in go:
                b,sg=go[at].pop()
                if not go[at]: del go[at]
                R.append(sg); at=b
                if at==a: break
            rings.append(R)
        states.append([n,fam[n],rings])
    # who touches whom
    near=set()
    for sh,ax in((1,0),(1,1),(3,0),(3,1)):
        a=ext; b=np.roll(ext,sh,ax); m=(a!=b)&(a>0)&(b>0); near|={(min(u,v),max(u,v)) for u,v in zip(*np.unique(np.c_[a[m],b[m]],axis=0).T.tolist())}
    touch={tuple(sorted((fam[names[u-1]],fam[names[v-1]]))) for u,v in near if fam[names[u-1]]!=fam[names[v-1]]}
    folk=[[p[2],*(round(v*100) for v in p[3:])] for p in base.PEOPLES if p[0]<=y<=p[1]]
    return y,arcs,states,sorted(touch),folk
PREF={'UK':1,'FR':4,'ES':2,'PT':3,'NL':5,'OT':3,'RU':6,'DE':7,'PR':7,'US':3,'DK':5,'IT':3,'AT':1,'CN':2,'MO':2,'JP':4,'IN':5}
LIKE=lambda a,b:1 if a==b else {(2,7):.5,(2,5):.12,(3,7):.2,(5,7):.12,(1,5):.12,(4,6):.1}.get((min(a,b),max(a,b)),0)   # the gold and the olive are hard to tell apart
if __name__=='__main__':
    ys=list(map(int,sys.argv[1:])) or YEARS
    with ProcessPoolExecutor(6) as ex: R=list(ex.map(sheet,ys))
    near={}
    for y,_,st,to,_ in R:
        for n,f,_ in st: near.setdefault(f,{})
        for a,b in to: near[a][b]=near[a].get(b,0)+1; near[b][a]=near[b].get(a,0)+1
    ink={}
    if len(ys)<len(YEARS): ink=json.load(open(HERE+'ink.json'))
    left=[f for f in near if f not in ink]
    while left:   # one colour for each power through the years, and neighbours unlike
        f=max(left,key=lambda f:(f in PREF,len({ink[g] for g in near[f] if g in ink}),len(near[f]),f)); left.remove(f); c=[0]*8
        for g,w in near[f].items():
            if g in ink:
                for k in range(1,8): c[k]+=w*LIKE(k,ink[g])
        ink[f]=min(range(1,8),key=lambda k:(c[k],k!=PREF.get(f),sum(1 for v in ink.values() if v==k)))
    json.dump(ink,open(HERE+'ink.json','w'))
    for y,arcs,st,to,folk in R:
        mine=dict(ink); hard=0
        for a,b in to:
            if mine[a]==mine[b]:   # still alike in this year: the smaller one takes another
                s=min((a,b),key=lambda f:sum(len(r) for n,g,q in st if g==f for r in q)); nb={mine[p] if q==s else mine[q] for p,q in to if s in(p,q)}; free=[k for k in range(1,8) if k not in nb]
                if free: mine[s]=min(free,key=lambda k:sum(LIKE(k,v) for v in nb))
                else: hard+=1
        s=json.dumps({'arcs':arcs,'states':[[n,mine[f],r] for n,f,r in st],'peoples':folk},ensure_ascii=False,separators=(',',':')); open(OUT+f'{y}.json','w',encoding='utf8',newline='').write(s)
        print(y,len(st),'states',len(arcs),'arcs',len(s.encode())//1024,'KB gz',len(gzip.compress(s.encode()))//1024,'alike',hard,'near alike',sum({mine[a],mine[b]}=={2,7} for a,b in to))
