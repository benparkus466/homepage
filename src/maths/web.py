# The same fields in rings instead of columns: the uses at the edge, and a field the nearer to the middle the more has been left out
import sys,json,random,math,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
_a=sys.argv; sys.argv=['x','1']; exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'lay.py'),encoding='utf-8').read().split("best=None\n")[0],'lay','exec')); sys.argv=_a
seed=int(sys.argv[1]); random.seed(seed)
# theorems that tie two fields to each other, across or against the direction of the map
THEOREMS=[('topology','group','The loops round the holes of a shape make a group','Poincaré, 1895'),('galois','group','An equation can be solved by roots only if its group allows it','Galois, 1831'),('number','calc','Primes are counted with infinite sums','Riemann, 1859'),('number','alggeo','Fermat’s last theorem is proved with curves','Wiles, 1995'),('order','topology','Every algebra of yes and no is a space in disguise','Stone, 1936'),('prob','pde','Heat spreads like a walk at random','Einstein, 1905'),('graph','prob','Chance proves that a graph exists, without drawing it','Erdős, 1947'),('difftop','pde','The shape of a space counts the solutions of its equations','Atiyah and Singer, 1963'),('riem','topology','Flowing curvature shows which spaces are spheres','Perelman, 2003'),('knot','func','Operators tell knots apart','Jones, 1985'),('comput','number','No machine can tell which equations have whole-number solutions','Matiyasevich, 1970'),('comput','group','No machine can tell whether two words are the same move','Novikov, 1955'),('geom','group','A geometry is what its moves leave alone','Klein, 1872'),('lie','pde','Every smooth symmetry of a law keeps some quantity constant','Noether, 1918'),('game','topology','Every game has a balance, as every stirred cup has a still point','Nash, 1950'),('opt','lin','The best plan is found at a corner','Dantzig, 1947'),('measure','set','Some sets of points have no size','Vitali, 1905')]
TOLD=[('set','logic','The rules for sets are sentences of logic','Zermelo, 1908, and Skolem, 1922'),('logic','set','When a sentence is true is explained with sets','Tarski, 1933'),('cat','logic','The rules for arrows are sentences of logic too','Lawvere, 1966'),('logic','cat','A theory is itself a category','Lawvere, 1963'),('set','cat','Sets can be described by their arrows alone','Lawvere, 1964'),('cat','set','A category was first defined as a collection of things and arrows','Eilenberg and Mac Lane, 1945')]
CX,CY,RX,RY=1000,425,875,392; RR=[1,.85,.70,.565,.445,.335,.235,.145,0]
S={k:(15 if k in U else round(15+12*(len(cover(k))/18)**2,1)) for k in up}
w={k:max((B if S[k]>=20 else R).getlength(t) for t in line[k])/100*S[k]*.97 for k in up}; h={k:len(line[k])*S[k]*1.06 for k in up}
E_=[(k,p) for k in up for p in up[k]]+[(a,b) for a,b,*_ in THEOREMS]+[(a,b) for a,b,*_ in TOLD]
ring=[[k for k in up if lev(k)==l] for l in range(M+1)]
def arc(n,rx,ry,off): # n places at equal distances round an ellipse
    t=np.linspace(0,2*np.pi,1441); x,y=rx*np.cos(t),ry*np.sin(t); s=np.concatenate([[0],np.cumsum(np.hypot(np.diff(x),np.diff(y)*1.7))]); a=np.interp((np.arange(n)/n+off)%1*s[-1],s,t); return [(CX+rx*math.cos(q),CY+ry*math.sin(q)) for q in a]
near={k:[] for k in up}
for a,b in E_: near[a].append(b); near[b].append(a)
off=[random.random() for _ in ring]; pos={}
def place(l):
    for k,p in zip(ring[l],arc(len(ring[l]),RX*RR[l],RY*RR[l],off[l])): pos[k]=p
def clash(a,b):
    dx=(w[a]+w[b])/2+12-abs(pos[a][0]-pos[b][0]); dy=(h[a]+h[b])/2+5-abs(pos[a][1]-pos[b][1]); return dx*dy if dx>0 and dy>0 else 0
allk=list(up)
TT=sorted({tuple(sorted((a,b))) for a,b,*_ in THEOREMS+TOLD}); NI={k:i for i,k in enumerate(allk)}; TA=np.array([NI[a] for a,b in TT]); TB=np.array([NI[b] for a,b in TT]); HW=np.array([w[k]/2+3 for k in allk]); HH=np.array([h[k]/2+1 for k in allk])
OWN=np.zeros((len(TT),len(allk)),bool); OWN[np.arange(len(TT)),TA]=1; OWN[np.arange(len(TT)),TB]=1; TRI=[('set','logic'),('logic','cat'),('set','cat')]
def through():
    P=np.array([pos[k] for k in allk]); A=P[TA][:,None]; D_=(P[TB]-P[TA])[:,None]; D_=np.where(np.abs(D_)<1e-6,1e-6,D_); H=np.stack([HW,HH],1)[None]
    u=(P[None]-H-A)/D_; v=(P[None]+H-A)/D_; lo=np.maximum(np.minimum(u,v).max(2),0); hi=np.minimum(np.maximum(u,v).min(2),1); return (hi>lo)&~OWN
def apart():
    s=0
    for a,b in TRI:
        dx,dy=abs(pos[a][0]-pos[b][0]),abs(pos[a][1]-pos[b][1]); n=math.hypot(dx,dy)+1e-6; cut=lambda k:min(w[k]/2/(dx/n+1e-9),h[k]/2/(dy/n+1e-9)); s+=max(0,60-(n-cut(a)-cut(b)))
    return s
extra=lambda:9*int(through().sum())+apart()/3
def part(l): # what one ring costs
    s=0
    for k in ring[l]:
        x,y=pos[k]
        for n in near[k]: s+=math.hypot(x-pos[n][0],(y-pos[n][1])*1.6)/90*(.5 if lev(n)==l else 1)
        for o in allk:
            if o!=k: s+=clash(k,o)/60*(.5 if lev(o)==l else 1)
    return s
for l in range(M+1): random.shuffle(ring[l]); place(l)
EX=extra(); import time; t0=time.time(); LIM=float(sys.argv[2]) if len(sys.argv)>2 else 40; T0=6
while time.time()-t0<LIM:
    T=T0*(1-(time.time()-t0)/LIM)**2+.01
    for _ in range(60):
        l=random.choices(range(M),[6,6,4,3,2,3,1,1])[0]; old=(list(ring[l]),off[l]); a=part(l)+EX
        if random.random()<.7 and len(ring[l])>1: i,j=random.sample(range(len(ring[l])),2); ring[l][i],ring[l][j]=ring[l][j],ring[l][i]
        else: off[l]=(off[l]+random.gauss(0,.05))%1
        place(l); ex=extra(); b=part(l)+ex
        if b>a and random.random()>math.exp((a-b)/T): ring[l],off[l]=old; place(l)
        else: EX=ex
bad=[(a,b) for i,a in enumerate(allk) for b in allk[i+1:] if clash(a,b)>0]; tot=sum(part(l) for l in range(M+1))
print(seed,'cost',round(tot),'overlaps',bad,'behind names',[(TT[i],allk[j]) for i,j in zip(*np.nonzero(through()))],'apart',round(apart()))
json.dump(dict(cost=tot,pos={k:[round(v,1) for v in p] for k,p in pos.items()},size=S,theorems=THEOREMS,told=TOLD,box=[2*CX,2*CY]),open(os.path.join(os.path.dirname(os.path.abspath(__file__)),f'web{seed}.json'),'w',encoding='utf-8'),ensure_ascii=False)
