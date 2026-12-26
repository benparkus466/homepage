import sys,os,json; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); from steps import STEP; sys.argv=['x',sys.argv[1],'625']; src=open(os.path.join(os.path.dirname(__file__),'lay.py'),encoding='utf-8').read().split("best=None\n")[0]; exec(compile(src,'lay','exec'))
P=json.load(open(os.path.join(HERE,f'pos{seed}.json')))['pos']
gap=[96,96,62,52,46,40,44,46]; X=[0]
for l in range(M): X.append(round(X[-1]+max(W[k] for k in up if lev(k)==l)+gap[l]))
one=[P[k] for k in up if lev(k)==1]; uses=sorted(U,key=P.get)
for i,k in enumerate(uses): P[k]=round(min(one)+(max(one)-min(one))*i/(len(uses)-1),1)   # the uses stand evenly
o={'X':X,'H':H,'W':round(X[-1]+W['cat']+4),'f':{}}
for k in up:
    n=U.get(k) or N[k]; o['f'][k]=dict(name=n[0],rows=line[k],size=size[k],lev=lev(k),n=len(cover(k)),y=P[k],up={p:(t if k in U else [t,*STEP[(k,p)]]) for p,t in (n[1] if k in U else n[2]).items()},**({} if k in U else {'what':n[1]}))
o['lane']={k:v for k,v in P.items() if '@' in k}
dst=os.path.join(HERE,'..','..','public','maths','fields.js')
open(dst,'w',encoding='utf-8',newline='\n').write('// Made by a script: heights are counted, places are worked out\nexport default '+json.dumps(o,ensure_ascii=False,separators=(',',':'))+';\n'); print(o['W'],X)
