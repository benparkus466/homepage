# For every line between two fields: what is left out is in tree.py; here is what stays, and what may come in because of it
S='''stat prob | the chances | dice that nobody has thrown yet
info prob | how likely each sign is | chances that carry no message
stoch prob | chance | a single throw
prob measure | sizes that add up | lengths, areas and weights
calc measure | the adding of tiny pieces | functions too rough to have a slope
calc difftop | smooth change | calculus on a globe
integral measure | sums over a shape | sets with no outline at all
opt game | wanting the best | rivals who want it too
game order | what is preferred to what | any ranking at all
ode dyn | how the present makes the next state | rules that jump from year to year
pde func | the function as a whole | every other function beside it
num func | coming closer and closer | answers that no computer can hold
fourier func | directions at right angles to each other | building blocks other than waves
fourier rep | the splitting into simplest parts | turns of a ball and shuffles of cards
geom proj | straight lines | the far point where two rails meet
geom riem | lengths and angles | the surface of the earth
graph comb | how many there are | hands of cards and seats at a table
graph topology | how it hangs together | surfaces and solids
number commalg | sums and products | expressions with x in them
galois commalg | sums and products | whole numbers, where a half is missing
knot topology | what no bending can change | every other shape
lie group | doing and undoing | shuffles, which have no in-between
lie difftop | the smooth shape | the surface of a ball, whose points cannot be combined smoothly
comput logic | steps that follow a rule | truths that no machine can reach
dyn topology | the space it moved in | shapes in which nothing moves
dyn monoid | one step after another | steps of any kind, such as typed letters
func lin | adding and stretching | arrows with no idea of near and far
func metric | distance | words, set apart by the letters that differ
proj alggeo | shapes given by equations | curves of every degree
riem metric | distance | walking distance in a city of blocks
riem difftop | smoothness | skins that stretch as far as you like
comb set | what belongs together | collections without end
rep module | adding, and something that multiplies | multipliers that are not symmetries
rep group | how symmetries combine | symmetries that no matrix can show
measure order | which part lies in which | family trees
alggeo commalg | the functions on the shape | sums and products that were never a shape
alggeo topology | the shape | shapes that no equation describes
difftop topology | what lies near what | corners and crumples
metric topology | what lies near what | stretching, so that a cup becomes a ring
lin module | adding and multiples | the hours on a clock, which cannot always be halved
topology homotopy | the ways round | a solid ball that counts as a point
topology order | which region lies in which | spaces that have no points at all
topology set | which points there are | collections with no shape
module homalg | the maps between them | things known only by their maps
module group | adding and taking away | moves whose order matters
commalg ring | sums and products | matrices, where a times b is not b times a
homotopy cat | paths, one after another | one-way streets
order cat | getting from one to another | several ways between the same two
set cat | the things | arrows from one thing to another
set logic | what follows from what | sentences about anything else
ring group | sums and differences | moves that are not numbers
ring monoid | products | words written end to end
homalg cat | one map after another | maps that cannot be added
group monoid | one move after another | moves with no way back
monoid cat | one move after another | journeys between many places'''
STEP={}
for l in S.split('\n'):
    a,k,n=[x.strip() for x in l.split('|')]; STEP[tuple(a.split())]=(k,n)
if __name__=='__main__':
    from tree import N
    want={(k,p) for k in N for p in N[k][2]}; print('lines',len(want),'missing',want-set(STEP),'extra',set(STEP)-want)
