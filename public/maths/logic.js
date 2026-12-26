// The web said twice, in words and in signs. ^{} is raised and _{} is lowered. Every line of signs stands under the words it belongs to
export const BELIEFS = [
  {t: 'There is only one parallel through a point', by: 'Lobachevsky gave it up in 1829.', f: '∀ℓ ∀P∉ℓ ∃!m (P ∈ m ∧ m ∥ ℓ)', g: '∃ℓ ∃P∉ℓ ∃m ∃n (m ≠ n ∧ P ∈ m ∧ P ∈ n ∧ m ∥ ℓ ∧ n ∥ ℓ)', hit: {
    geom: [['the angles of a triangle', 'no longer make 180°'], ['α + β + γ < π']],
    riem: [['curved space', 'becomes a subject'], ['∫ K dA = α + β + γ − π']],
    gps: [['clocks in orbit need', 'curved space and time'], ['dτ/dt ≈ 1 − GM/rc^{2} − v^{2}/2c^{2}']],
    group: [['each geometry', 'has its own group'], ['Isom(E^{2}) ≇ Isom(H^{2})']]}},
  {t: 'The order of multiplying does not matter', by: 'Hamilton gave it up in 1843.', f: '∀a ∀b (ab = ba)', g: '∃a ∃b (ab ≠ ba)', hit: {
    ring: [['has rings where', 'the rule fails'], ['∃R ∃a,b∈R (ab ≠ ba)']],
    lin: [['tables of numbers', 'can be multiplied'], ['(AB)_{ik} = ∑_{j} a_{ij} b_{jk}']],
    film: [['turns are computed', 'with Hamilton’s numbers'], ['v ↦ qvq^{−1}']],
    func: [['in quantum physics, what is', 'measured first matters'], ['XP − PX = iħ']]}},
  {t: 'Every statement is true or false', by: 'Brouwer gave it up in 1908, and intuitionism began.', f: 'φ ∨ ¬φ', g: '⊬ φ ∨ ¬φ', hit: {
    logic: [['to say that a thing exists', 'is to be able to make it'], ['⊢ ∃x φ(x)  ⇒  ⊢ φ(t)']],
    calc: [['no general way to find', 'where a curve crosses zero'], ['⊬ f(0) < 0 < f(1) → ∃x (f(x) = 0)']],
    order: [['not not yes is no longer', 'the same as yes'], ['a ≤ ¬¬a ≰ a']],
    comput: [['every proof', 'is a program'], ['λx.t : φ → ψ']],
    set: [['choosing one from every', 'set has to go too'], ['AC ⊢ φ ∨ ¬φ']],
    cat: [['has worlds', 'in which it fails'], ['Sh(ℝ) ⊭ φ ∨ ¬φ']]}},
  {t: 'One can be chosen from each of any number of sets', by: 'Gödel in 1938 and Cohen in 1963 showed that it may be kept or given up.', f: '∀X (∅ ∉ X → ∃f ∀A∈X (f(A) ∈ A))', g: '∃X (∅ ∉ X ∧ ¬∃f ∀A∈X (f(A) ∈ A))', hit: {
    set: [['two sizes cannot', 'always be compared'], ['∃A ∃B (|A| ≰ |B| ∧ |B| ≰ |A|)']],
    lin: [['some space', 'has no axes'], ['∃V ∀B ¬Basis(B, V)']],
    topology: [['compact spaces can multiply', 'to one that is not'], ['∃X (∀i Comp(X_{i}) ∧ ¬Comp(∏X_{i}))']],
    commalg: [['in some ring every', 'ideal can still grow'], ['∃R≠0 ∀I⊊R ∃J (I ⊊ J ⊊ R)']],
    func: [['a map on a part may', 'not extend to the whole'], ['ZF ⊬ ∀f ∃F (F|_{S} = f ∧ ‖F‖ = ‖f‖)']],
    measure: [['it may be that every set', 'of points has a size'], ['ZF ⊬ ∃A⊆ℝ (A ∉ dom μ)']]}},
  {t: 'There are infinite collections', by: 'Finitists do without them.', f: '∃I (∅ ∈ I ∧ ∀x∈I (x ∪ {x} ∈ I))', g: '¬∃I (∅ ∈ I ∧ ∀x∈I (x ∪ {x} ∈ I))', hit: {
    set: [['only finite sets', 'are left'], ['∀x ∀f : x ↣ x (f[x] = x)']],
    calc: [['no finished line, only', 'closer and closer fractions'], ['∀n ∃q∈ℚ (|q^{2} − 2| < 1/n)']],
    topology: [['only finite spaces', 'are left'], ['∀X ∃n (|X| = n)']],
    measure: [['measuring becomes', 'adding up'], ['μ(A) = ∑_{x∈A} μ({x})']],
    number: [['that primes never end now', 'means there is always another'], ['∀n ∃p (p > n ∧ Prime(p))']]}}];
export const SIGNS = {
  'topology group': 'π_{1}(S^{1}) ≅ ℤ', 'galois group': 'Rad(f) ↔ Solv(Gal(f))', 'number calc': '∑ n^{−s} = ∏ (1 − p^{−s})^{−1}', 'number alggeo': '∀n>2 ¬∃a,b,c>0 (a^{n} + b^{n} = c^{n})',
  'order topology': 'B ≅ Clop(Spec B)', 'prob pde': 'u(x, t) = E[f(x + W_{t})] → ∂_{t}u = ½ ∂_{x}^{2}u', 'graph prob': 'P(φ(G)) > 0 → ∃G φ(G)', 'difftop pde': 'dim ker D − dim coker D = ind(D)',
  'riem topology': 'π_{1}(M^{3}) = 1 → M^{3} ≅ S^{3}', 'knot func': 'V(K) ≠ V(L) → K ≇ L', 'comput number': '¬∃M ∀P (M(P) = 1 ↔ ∃x∈ℤ^{n} (P(x) = 0))', 'comput group': '∃G ¬∃M ∀u,v (M(u, v) = 1 ↔ u =_{G} v)',
  'geom group': '∀g∈G (φ(F) ↔ φ(gF))', 'lie pde': 'δS = 0 → dQ/dt = 0', 'game topology': '∃s ∀i ∀t (u_{i}(s) ≥ u_{i}(t, s_{−i}))', 'opt lin': 'max_{P} c·x = max_{corners} c·x', 'measure set': 'AC → ∃A⊆ℝ (A ∉ dom μ)',
  'set logic': '∀x ∀y (∀z (z ∈ x ↔ z ∈ y) → x = y)', 'logic set': 'M ⊨ ∃x φ ↔ ∃a∈M (M ⊨ φ[a])', 'cat logic': '∀f ∀g ∀h (h(gf) = (hg)f)', 'logic cat': 'Mod(T) ≃ Fun(T, Set)', 'set cat': 'x ∈ A ↔ x : 1 → A', 'cat set': 'C = (Ob, Hom, ∘, 1)'};
// The lexicon. What the letters of a line stand for, since the same line can be true of one kind of thing and false of another
export const LEXICON = {
  0: 'ℓ, m: lines; P: points; ∈: lies on; ∥: never meets', '0 now': 'ℓ, m, n: lines of Lobachevsky’s plane',
  1: 'a, b: numbers', '1 now': 'a, b: Hamilton’s numbers',
  2: 'φ: any sentence', '2 now': 'φ: some sentence; ⊬: has no proof in intuitionistic logic',
  3: 'X, A: sets; f: a function; ∅: the empty set', '3 now': 'X, A: sets; f: a function',
  4: 'I, x: sets; ∅: the empty set', '4 now': 'I, x: finite sets',
  '0 geom': 'α, β, γ: the angles of a triangle; π: 180°', '0 riem': 'K: curvature; dA: a small piece of the triangle; α, β, γ: its angles; π: 180°',
  '0 gps': 'τ: time on the clock; t: time far away; M: mass of the earth; r: distance from its centre; v: speed of the clock; G, c: constants of nature',
  '0 group': 'Isom: all moves that keep distances; E^{2}: Euclid’s plane; H^{2}: Lobachevsky’s plane',
  '1 ring': 'R: rings; a, b: elements of R', '1 lin': 'A, B: tables of numbers; a_{ij}, b_{jk}: their entries; i, j, k: rows and columns', '1 film': 'v: a point of the thing; q: the turn, one of Hamilton’s numbers', '1 func': 'X: measuring the place; P: measuring the momentum; ħ: Planck’s constant over 2π; i: the root of −1',
  '2 logic': 'x: things; φ: a property; t: a thing that can be named; ⊢: can be proved; ⇒: then also', '2 calc': 'f: a curve without jumps; x: numbers from 0 to 1', '2 order': 'a: a truth value; ≤: implies', '2 comput': 'λx.t: the program that turns x into t; φ, ψ: sentences',
  '2 set': 'AC: one can be chosen from each of any number of sets; φ: any sentence', '2 cat': 'Sh(ℝ): the world of sets that vary along a line; ⊭: does not make true; φ: some sentence',
  '3 set': 'A, B: sets; |A|: the size of A', '3 lin': 'V: vector spaces; Basis(B, V): B is a set of axes for V', '3 topology': 'X_{i}: spaces; Comp: is compact; ∏: the product of them all', '3 commalg': 'R: a ring; I, J: its ideals',
  '3 func': 'ZF: set theory without the choice; S: a part of the space; f: a linear map on S; F: a linear map on the whole; ‖f‖: the most that f stretches', '3 measure': 'A: sets of real numbers; dom μ: the sets that have a length; ZF: set theory without the choice',
  '4 set': 'x: sets; f : x ↣ x: maps of x into itself, no two to the same place; f[x]: all that f reaches', '4 calc': 'n: counting numbers; q: fractions', '4 topology': 'X: spaces; n: counting numbers', '4 measure': 'A: finite sets; x: elements of A; μ: size', '4 number': 'n, p: counting numbers; Prime: is prime',
  'topology group': 'S^{1}: the circle; π_{1}: its loops; ℤ: the whole numbers', 'galois group': 'f: an equation; Rad: is solved by roots; Gal: its group; Solv: is built from cyclic groups', 'number calc': 'n: all numbers from 1; p: all primes; s: a number above 1', 'number alggeo': 'a, b, c, n: whole numbers',
  'order topology': 'B: an algebra of yes and no; Spec B: its space; Clop: the parts with no boundary', 'prob pde': 'u: heat; x: place; t: time; f: heat at the start; W_{t}: the walk; E: the average', 'graph prob': 'G: graphs, drawn at random; P: chance; φ: what is asked of a graph', 'difftop pde': 'D: an equation on the space; ker, coker: its solutions and its obstacles; dim: how many of them are independent; ind: a number read from the shape',
  'riem topology': 'M^{3}: closed spaces of three dimensions; S^{3}: the sphere among them; π_{1}: loops', 'knot func': 'K, L: knots; V: Jones’s polynomial', 'comput number': 'M: machines that always stop; P: polynomials; x: a list of n whole numbers; ℤ^{n}: all such lists', 'comput group': 'G: groups with finitely many rules; M: machines that always stop; u, v: words',
  'geom group': 'G: the moves of the geometry; g: one of them; F: figures; φ: a property the geometry knows', 'lie pde': 'S: the action; δS: its change under the symmetry; Q: what stays constant; t: time', 'game topology': 's: a mixed plan for every player; i: players; t: another plan for i; u_{i}: what i gains', 'opt lin': 'P: the possible plans; x: a plan; c·x: its gain; corners: the corners of P', 'measure set': 'AC: the choice from any number of sets; A: sets of real numbers; dom μ: the sets that have a length',
  'set logic': 'x, y, z: sets; ∈: belongs to', 'logic set': 'M: a world, given as a set; x: anything in it; a: one thing in it; φ: a sentence about x; φ[a]: the same about a; ⊨: makes true', 'cat logic': 'f, g, h: arrows, each starting where the last one ends', 'logic cat': 'T: a theory; Mod: its models; Fun: the maps that respect T; Set: the sets and their maps', 'set cat': 'A: a set; 1: a set with one element; x: an element, and the arrow that points at it', 'cat set': 'C: a category; Ob: the things; Hom: the arrows; ∘: one after another; 1: staying put'};
// The signs of logic itself, which mean the same in every line
export const LOGIC = [['∀', 'for every'], ['∃', 'there is'], ['∃!', 'there is just one'], ['¬', 'not'], ['∧', 'and'], ['∨', 'or'], ['→', 'if, then'], ['↔', 'exactly when'], ['⊢', 'proves'], ['⊬', 'does not prove']];
const ROMAN = /^(dim|ker|coker|ind|Gal|Solv|Rad|Comp|Basis|Prime|Mod|Fun|Set|Hom|Ob|Clop|Spec|Isom|ZF|AC|Sh|dom|max|corners)$/;
export const parts = s => { const out = []; let m; const cut = (t, up) => { for (const w of t.match(/[A-Za-zα-ωℓħ]+|[^A-Za-zα-ωℓħ]+/g) ?? []) out.push({t: w.replace(/ /g, '\u00a0'), i: /^[A-Za-zα-ωℓħ]/.test(w) && !ROMAN.test(w), up}); }; const r = /([\^_])\{([^}]*)\}|\{x\}|[^\^_{}]+|[{}]/g; while (m = r.exec(s)) m[1] ? cut(m[2], m[1] === '^' ? 1 : -1) : cut(m[0], 0); return out; };
export const html = s => `<span class="f">${parts(s).map(p => { const t = p.i ? `<i>${p.t}</i>` : p.t; return p.up > 0 ? `<sup>${t}</sup>` : p.up < 0 ? `<sub>${t}</sub>` : t; }).join('')}</span>`;
export const lexicon = k => `<span class="lex">${LEXICON[k].split('; ').map(e => { const j = e.lastIndexOf(': '); return `${html(e.slice(0, j) + ':')} ${e.slice(j + 2)}`; }).join('; ')}</span>`;
