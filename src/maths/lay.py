# Puts the fields in columns by their height, finds an order with few crossings, and lets every line run straight where it passes a column.
import sys,json,random,math,os
sys.path.insert(0,os.path.dirname(__file__)); from tree import *
import numpy as np
B=ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',100); R=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',100)
H=float(sys.argv[2]) if len(sys.argv)>2 else 800; seed=int(sys.argv[1]) if len(sys.argv)>1 else 1; random.seed(seed)
size={k:17 if k in U else round(16.5+30*(len(cover(k))/18)**2,1) for k in up}
def rows(k):
    n=(U.get(k) or N[k])[0]; w=n.split(' ')
    if lev(k)<2 and k!='pde' or len(w)==1: return [n]
    if len(w)==2: return w
    best=min(range(1,len(w)),key=lambda i:max(len(' '.join(w[:i])),len(' '.join(w[i:])))); return [' '.join(w[:best]),' '.join(w[best:])]
line={k:rows(k) for k in up}
def wide(k): f=R if size[k]<24 else B; return max(f.getlength(t) for t in line[k])/100*size[k]*(.98 if size[k]<24 else .955)
W={k:wide(k) for k in up}; T={k:len(line[k])*size[k]*1.04 for k in up}
M=max(lev(k) for k in up)
# lanes: every line into one field from further away shares one lane through each column between
lanes={}; seg=set()
for t in N:
    far=[c for c in down[t] if lev(c)<lev(t)-1]
    if far:
        lo=min(lev(c) for c in far)
        for l in range(lo+1,lev(t)): lanes[(t,l)]=1
        for l in range(lo+1,lev(t)-1): seg.add(((t,l),(t,l+1)))
        seg.add(((t,lev(t)-1),t))
        for c in far: seg.add((c,(t,lev(c)+1)))
    for c in down[t]:
        if lev(c)==lev(t)-1: seg.add((c,t))
col=[[k for k in up if lev(k)==l]+[k for k in lanes if k[1]==l] for l in range(M+1)]
lv=lambda k:k[1] if isinstance(k,tuple) else lev(k)
R_={}; L_={}
for a,b in seg: R_.setdefault(a,[]).append(b); L_.setdefault(b,[]).append(a)
allk=[k for c in col for k in c]
for c in col: random.shuffle(c)
def need(a,b): # the least distance between two neighbours of a column
    ha,hb=(6 if isinstance(q,tuple) else T[q]/2+(6.4 if lv(q)<2 else 9) for q in(a,b)); return ha+hb
pos={}
def spread():
    for c in col:
        n=sum(need(a,b) for a,b in zip(c,c[1:])); y=(H-n)/2
        for i,k in enumerate(c):
            if i: y+=need(c[i-1],k)
            pos[k]=y
def cross():
    t=0
    for l in range(M):
        e=[(pos[a],pos[b]) for a,b in seg if lv(a)==l]
        a=np.array(e); d=(a[:,None,0]-a[None,:,0])*(a[:,None,1]-a[None,:,1]); t+=int((d<0).sum())//2
    return t
best=None
for restart in range(14):
    for c in col: random.shuffle(c)
    spread()
    for it in range(40):
        order=range(M+1) if it%2 else range(M,-1,-1)
        for l in order:
            j={}
            for k in col[l]:
                q=(L_.get(k,[]) if it%2 else R_.get(k,[])) if it<30 else L_.get(k,[])+R_.get(k,[])
                j[k]=sorted(pos[x] for x in q)[len(q)//2] if q and it%4<2 else sum(pos[x] for x in q)/len(q) if q else pos[k]
                j[k]+=random.gauss(0,14*(1-it/40))
            col[l].sort(key=j.get); spread()
        s=cross()+.0004*sum(abs(pos[a]-pos[b]) for a,b in seg)
        if best is None or s<best[0]: best=(s,[list(c) for c in col])
col=best[1]; spread(); cur=cross()
# neighbours change places while it helps
def total(): return cross()+.004*sum(abs(pos[a]-pos[b]) for a,b in seg)
cur=total(); go=True; n=0
while go and n<6:
    go=False; n+=1
    for c in col:
        for i in range(len(c)-1):
            for j in range(i+1,min(len(c),i+4)):
                c[i],c[j]=c[j],c[i]; spread(); s=total()
                if s<cur-1e-9: cur=s; go=True
                else: c[i],c[j]=c[j],c[i]
spread()
def fit(want,c): # the nearest places to those wanted that keep the order and the distances
    off=[0]
    for a,b in zip(c,c[1:]): off.append(off[-1]+need(a,b))
    v=[[w-o,1] for w,o in zip(want,off)]; st=[]
    for x,w in v:
        st.append([x,w,1])
        while len(st)>1 and st[-2][0]>st[-1][0]: b=st.pop(); a=st.pop(); st.append([(a[0]*a[1]+b[0]*b[1])/(a[1]+b[1]),a[1]+b[1],a[2]+b[2]])
    o=[x for x,w,n in st for _ in range(n)]; lo=0; hi=H-off[-1]; return [min(max(x,lo),max(hi,0))+f for x,f in zip(o,off)]
for it in range(400):
    for l in (range(M+1) if it%2 else range(M,-1,-1)):
        c=col[l]; want=[]
        for k in c:
            q=[(pos[x],4 if isinstance(x,tuple) and isinstance(k,tuple) else 1) for x in L_.get(k,[])+R_.get(k,[])]; want.append((sum(a*w for a,w in q)/sum(w for a,w in q))*.75+pos[k]*.25 if q else pos[k])
        for k,y in zip(c,fit(want,c)): pos[k]=y
print('crossings',cross(),'length',round(sum(abs(pos[a]-pos[b]) for a,b in seg)),'widths',[round(max([W[k] for k in c if k in W] or [0])) for c in col])
json.dump(dict(score=total(),pos={(k if isinstance(k,str) else f'{k[0]}@{k[1]}'):round(v,1) for k,v in pos.items()}),open(os.path.join(os.path.dirname(__file__),f'pos{seed}.json'),'w'))
