# The fields of mathematics, what each looks at, and what is left out on the way to the next. Heights are counted, never given.
import json,re,random,math,subprocess
from PIL import ImageFont
N={ # id: name, what it looks at, {parent: what is left out}
'stat':('Statistics','what a few observations can tell',{'prob':'the data'}),
'info':('Information theory','how much a message says',{'prob':'the message'}),
'stoch':('Stochastic calculus','things that jump at random',{'prob':'time'}),
'prob':('Probability','chance',{'measure':'a total of one'}),
'calc':('Calculus','tiny pieces and rates of change',{'measure':'slopes','difftop':'the flat page'}),
'integral':('Integral geometry','shapes known by their sums along lines',{'measure':'lines'}),
'opt':('Optimisation','the best of many possibilities',{'game':'being alone'}),
'game':('Social choice and games','people who want different things',{'order':'the players'}),
'ode':('Differential equations','the future worked out from the present change',{'dyn':'the formula'}),
'pde':('Partial differential equations','change in time and space together',{'func':'single points'}),
'num':('Numerical analysis','unsolvable equations taken in steps',{'func':'rounding'}),
'fourier':('Fourier analysis','waves',{'func':'waves','rep':'the circle'}),
'geom':('Geometry','distance, angle and shape',{'proj':'parallels','riem':'flatness'}),
'graph':('Graph theory','points and lines',{'comb':'links','topology':'corners'}),
'number':('Number theory','whole numbers, above all primes',{'commalg':'counting'}),
'galois':('Galois theory','numbers that can be exchanged unnoticed',{'commalg':'dividing'}),
'knot':('Knot theory','closed loops of string',{'topology':'the string'}),
'lie':('Lie groups','turns that can be as small as you like',{'group':'smoothness','difftop':'combining'}),
'comput':('Computability','what a machine can work out',{'logic':'the machine'}),
'dyn':('Dynamical systems','rules applied again and again',{'topology':'motion','monoid':'the place'}),
'func':('Functional analysis','spaces whose points are functions',{'lin':'limits','metric':'adding'}),
'proj':('Projective geometry','what survives in perspective',{'alggeo':'straight lines'}),
'riem':('Riemannian geometry','curved spaces',{'metric':'smoothness','difftop':'lengths'}),
'comb':('Combinatorics','ways to count and arrange',{'set':'an end'}),
'rep':('Representation theory','symmetries written as matrices',{'module':'the symmetry','group':'the matrices'}),
'measure':('Measure theory','size of any kind',{'order':'size'}),
'alggeo':('Algebraic geometry','shapes given by equations',{'commalg':'the picture','topology':'the equations'}),
'difftop':('Differential topology','smooth shapes of any size',{'topology':'smoothness'}),
'metric':('Metric spaces','how far apart things are',{'topology':'distance'}),
'lin':('Linear algebra','things that can be added and stretched',{'module':'dividing'}),
'topology':('Topology','what stays when a shape is bent',{'homotopy':'thickness','order':'points','set':'nearness'}),
'module':('Module theory','adding, with multiples',{'homalg':'elements','group':'multiples'}),
'commalg':('Commutative algebra','sums and products in any order',{'ring':'swapping'}),
'homotopy':('Homotopy theory','ways round, and ways between them',{'cat':'the way back'}),
'order':('Order theory','what lies above what',{'cat':'a single way'}),
'set':('Set theory','collections and nothing else',{'cat':'standing still','logic':'the subject'}),
'ring':('Ring theory','sums and products',{'group':'products','monoid':'sums'}),
'homalg':('Homological algebra','chains of maps',{'cat':'adding'}),
'group':('Group theory','moves that can be undone',{'monoid':'undoing'}),
'logic':('Logic','what follows from what',{}),
'monoid':('Monoids','one move after another',{'cat':'one fixed place'}),
'cat':('Category theory','arrows',{}),
}
import os,pathlib
js="import('%s').then(m=>console.log(JSON.stringify(m.F)))"%(pathlib.Path(os.path.abspath(__file__)).parents[2]/'public'/'maths'/'data.js').as_uri()
F=json.loads(subprocess.run(['node','--input-type=module','-e',js],capture_output=True,text=True,encoding='utf-8').stdout)
MOVE={('repair','algebra'):'galois',('secret','algebra'):'alggeo',('crystals','algebra'):'group'}   # "groups and finite fields" is three fields here
U={k:(v[0],{MOVE.get((k,t),t):p for t,p in v[1].items()}) for k,v in F.items()}
up={**{k:list(v[1]) for k,v in U.items()},**{k:list(v[2]) for k,v in N.items()}}
for k in up:
    for p in up[k]: assert p in N,(k,p)
down={k:[c for c in up if k in up[c]] for k in up}
from functools import lru_cache
@lru_cache(None)
def lev(k): return 0 if k in U else 1+max([lev(c) for c in down[k]] or [0])
@lru_cache(None)
def cover(k): return frozenset([k]) if k in U else frozenset().union(*[cover(c) for c in down[k]])
if __name__=='__main__':
    L={}
    for k in up: L.setdefault(lev(k),[]).append(k)
    for l in sorted(L): print(l,[(k,len(cover(k))) for k in L[l]])
