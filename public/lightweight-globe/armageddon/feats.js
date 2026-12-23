// One hundred achievements. No page, no pictures: only what counts as done, so that all of them can be checked without a browser.
// An event e is { t: what happened, id: the weapon, p: its dials, r: what physics says, ll: [lon, lat], c: country code or '' at sea }.
import { HIRO, POWER } from './physics.js';
export const PALACE = [116.3972, 39.9163], TOWER = [-73.9857, 40.7484];   // where the two buildings really stand
const RAD = Math.PI / 180, KM = 6371.0088, HITS = ['asteroid', 'atom', 'hydrogen', 'satellite', 'palace', 'tower'];
export const arc = (a, b) => { const x = Math.sin((b[1] - a[1]) * RAD / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin((b[0] - a[0]) * RAD / 2) ** 2; return 2 * KM * Math.asin(Math.min(1, Math.sqrt(x))); };
const by = (x, goal, share) => Math.abs(x / goal - 1) <= share, rock = f => e => e.id === 'asteroid' && f(e.r, e.p, e), only = (id, f) => e => e.id === id && f(e.r, e.p, e), bomb = f => e => (e.id === 'atom' || e.id === 'hydrogen') && f(e.r, e.p, e);
const at = (lo, la, km) => e => !!e.ll && arc(e.ll, [lo, la]) <= km, beam = f => e => e.t === 'beam' && f(e.r, e.p, e), D = r => r.crater ? r.crater.D : 0, trees = r => Math.PI * (r.trees / 1e3) ** 2;
const inside = (q, t) => { const s = t.map((a, i) => { const b = t[(i + 1) % 3]; return (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0; }); return s[0] === s[1] && s[1] === s[2]; };
const PACIFIC = e => e.c === '' && Math.abs(e.ll[1]) < 60 && (e.ll[0] > 145 || e.ll[0] < -78) && !(e.ll[1] > 9 && e.ll[0] > -98 && e.ll[0] < 0);
const on = (t, f = () => true) => (e, s) => e.t === t && f(e, s);

// [key, picture, name, what to do, test, 1 when it stays secret]
export const FEATS = [
  ['tunguska', 'asteroid', 'Tree Surgeon', 'Repeat Tunguska. Flatten more than 1,000 km² of forest and leave no crater.', rock(r => r.air && trees(r) > 1000)],
  ['barringer', 'asteroid', 'Gift Shop Sold Separately', 'Repeat Barringer Crater in Arizona: 1.2 km wide, a tenth more or less.', rock(r => by(D(r), 1190, .1))],
  ['rude', 'asteroid', 'Small but Rude', 'Dig a crater more than 10 km wide with a body of 200 m or less.', rock((r, p) => D(r) > 1e4 && p.L <= 200.5)],
  ['dinosaurs', 'asteroid', 'Not Again, Say the Birds', 'End the age of the dinosaurs. The crater must be at least 150 km wide.', rock(r => D(r) > 1.5e5)],
  ['zoning', 'tower', 'Zoning Violation', 'Match the Hiroshima bomb with a skyscraper, a tenth more or less.', only('tower', r => by(r.E, HIRO, .1))],
  ['ring', 'moon', 'She Said Yes', 'Give the Earth a ring.', only('moon', r => r.how === 'ring')],
  ['may', 'corona', 'May Contain Auroras', 'Repeat the storm of May 2024: a disturbance between 380 and 440 nT.', only('corona', r => -r.dst > 380 && -r.dst < 440)],
  ['crust', 'laser', 'Crust Removed', 'Cut through the crust, 35 km deep.', beam(r => r.depth > 35e3)],
  ['parking', 'satellite', 'Parking Space Found', 'Bring down the International Space Station in the empty South Pacific.', only('satellite', (r, p, e) => p.m > 400 && e.ll[1] < -25 && e.ll[1] > -62 && (e.ll[0] < -90 || e.ll[0] > 175))],

  ['first', 'asteroid', 'It Was Like That When I Got Here', 'Drop your first asteroid.', rock(() => true)],
  ['tiny', 'asteroid', 'Is That All?', 'Drop the smallest asteroid there is.', rock((r, p) => p.L <= 5.2)],
  ['huge', 'asteroid', 'The Slider Ends Here', 'Drop an asteroid 100 km wide.', rock((r, p) => p.L >= 99e3)],
  ['late', 'asteroid', 'Running Late', 'Come in at the full 72 km/s.', rock((r, p) => p.v >= 71.9)],
  ['snowball', 'asteroid', 'Snowball Fight, One Side Only', 'Get a ball of ice all the way to the ground.', rock((r, p) => p.kind === 0 && D(r) > 0)],
  ['villain', 'asteroid', 'Worst Villain Ever', 'Drop an asteroid that knocks over no house and no tree and leaves no crater.', rock(r => !D(r) && !r.houses && !r.trees)],
  ['downstairs', 'asteroid', 'Downstairs Has Complained', 'Cause an earthquake above magnitude 10.', rock(r => r.M > 10)],
  ['jacket', 'asteroid', 'Bring a Jacket', 'Dim the Sun over the whole Earth with dust.', rock(r => r.E > 4e21)],
  ['dente', 'asteroid', 'Al Dente', 'Boil the oceans away with an asteroid. They are already salted.', rock(r => r.E > 4e27)],
  ['sequel', 'asteroid', 'The Sequel Nobody Asked For', 'Hit Chicxulub in Mexico, where the asteroid of the dinosaurs came down.', rock((r, p, e) => at(-89.5, 21.3, 300)(e))],
  ['twice', 'asteroid', 'Lightning Does Strike Twice', 'Drop an asteroid on Tunguska in Siberia. It is used to it.', rock((r, p, e) => at(101.9, 60.9, 300)(e))],
  ['bogo', 'asteroid', 'Buy One, Get One Free', 'Dig a second crater within 50 km of Barringer Crater in Arizona.', e => e.t === 'hit' && D(e.r) > 0 && at(-111.02, 35.03, 50)(e)],
  ['cannonball', 'asteroid', 'Cannonball!', 'Drop an asteroid of 1 km or more into the sea.', rock((r, p, e) => p.L >= 1e3 && e.c === '')],
  ['pool', 'asteroid', 'Olympic Pool, No Water', 'Dig a hole 50 m wide, a tenth more or less. Any tool will do.', e => e.t === 'hit' && by(D(e.r), 50, .1)],

  ['kola', 'laser', 'Twenty Years in a Minute', 'Dig deeper than the deepest hole ever drilled, 12.3 km. The Soviets took about twenty years.', beam(r => r.depth > 12262)],
  ['core', 'laser', 'Getting to the Core of It', 'Reach the core, 2,900 km down.', beam(r => r.depth > 2.9e6)],
  ['backdoor', 'laser', 'Out the Back Door', 'Cut right through the Earth.', beam(r => r.depth >= 12.7e6)],
  ['cat', 'laser', 'Very Expensive Cat Toy', 'Fire the laser at its lowest power.', beam((r, p) => p.P <= 1.05e12)],
  ['bill', 'laser', 'The Electricity Bill', 'Use more energy than all the power stations on Earth make in a year.', beam(r => r.E > POWER)],
  ['unsubtle', 'laser', 'Unsubtle', 'Fire a beam 100 km wide.', beam((r, p) => p.d >= 99e3)],
  ['keyhole', 'laser', 'Keyhole Surgery', 'Dig 10 km deep with a beam no wider than 100 m.', beam((r, p) => p.d <= 101 && r.now > 1e4)],
  ['pen', 'laser', 'Do Not Lift the Pen', 'Cut a line 5,000 km long without letting go.', beam((r, p, e) => e.len > 5000)],
  ['dotted', 'laser', 'Cut Along the Dotted Line', 'Drag the beam across the equator.', beam((r, p, e) => !!e.crossed)],
  ['twentysix', 'laser', 'This One Goes to Twenty-Six', 'Fire the laser with all 10²⁶ watts.', beam((r, p) => p.P >= 9.8e25)],

  ['amore', 'moon', 'That’s Amore', 'Let the Moon hit the Earth.', only('moon', r => r.how === 'hit')],
  ['missed', 'moon', 'Missed Me', 'Let the Moon fall and miss.', only('moon', r => r.how === 'miss')],
  ['space', 'moon', 'Personal Space', 'Let the Moon pass closer than 25,000 km and stay in one piece.', only('moon', r => r.how === 'miss' && r.peri < 25e6)],
  ['fullstop', 'moon', 'Full Stop', 'Take all its speed away from the Moon.', only('moon', (r, p) => p.f < .001)],
  ['barely', 'moon', 'I Barely Touched It', 'Slow the Moon down by only 1%.', only('moon', (r, p) => p.f > .9895)],
  ['shave', 'moon', 'Close Shave', 'Make a ring out of a Moon that was heading to within 10,000 km of the centre of the Earth.', only('moon', r => r.how === 'ring' && r.peri < 1e7)],
  ['growsback', 'moon', 'It Grows Back', 'Slow the Moon down five times.', (e, s) => e.id === 'moon' && s.by.moon >= 5],

  ['telegraph', 'corona', 'The Telegraph Office Is Closed', 'Beat the storm of 1859, when telegraph paper caught fire.', only('corona', r => -r.dst > 800)],
  ['address', 'corona', 'Return to Sender', 'Send a storm with no southward field at all. The Earth does not answer the door.', only('corona', (r, p) => p.B < .05)],
  ['beach', 'corona', 'Aurora at the Beach', 'Bring polar light down to 45° magnetic latitude.', only('corona', r => r.lat < 45.5)],
  ['sameday', 'corona', 'Same-Day Delivery', 'Get a storm from the Sun to the Earth in less than 15 hours.', only('corona', r => r.days * 24 < 15)],

  ['worry', 'atom', 'How I Learned to Stop Worrying', 'Set off your first bomb.', bomb(() => true)],
  ['warroom', 'atom', 'No Fighting in the War Room', 'Set off ten bombs.', (e, s) => bomb(() => true)(e) && (s.by.atom || 0) + (s.by.hydrogen || 0) >= 10],
  ['tsar', 'hydrogen', 'The Tsar’s New Clothes', 'Repeat Tsar Bomba: 50 megatons, a twentieth more or less.', bomb((r, p) => by(p.kt, 5e4, .05))],
  ['nervous', 'hydrogen', 'The Designers Got Nervous', 'Set off 100 megatons. Tsar Bomba was made for this, and then they halved it.', bomb((r, p) => p.kt > 98e3)],
  ['penguins', 'atom', 'The Penguins Voted Against', 'Set off a bomb in Antarctica.', bomb((r, p, e) => e.c === 'ATA')],
  ['cloud', 'hydrogen', 'Cloud Storage', 'Raise a mushroom cloud more than 60 km high.', bomb(r => r.cloud > 60e3)],
  ['invoice', 'hydrogen', 'Same Thing, Bigger Invoice', 'Set off a nuclear and a hydrogen bomb of the same yield, a tenth more or less.', (e, s) => bomb(() => true)(e) && !!s.kt.atom && !!s.kt.hydrogen && by(s.kt.atom, s.kt.hydrogen, .1)],

  ['littering', 'satellite', 'Fined for Littering', 'Drop Skylab on Australia again. After the first time a town there sent NASA a fine of 400 dollars.', only('satellite', (r, p, e) => p.m >= 30 && p.m < 100 && e.c === 'AUS')],
  ['tacos', 'satellite', 'Free Tacos', 'Drop Mir into the Pacific. In 2001 a restaurant chain promised every American a taco if a piece hit its raft.', only('satellite', (r, p, e) => p.m >= 100 && p.m < 250 && PACIFIC(e))],
  ['blurry', 'satellite', 'Blurry Again', 'Bring down the Hubble telescope.', only('satellite', (r, p) => p.m >= 9 && p.m < 30)],

  ['loud', 'tower', 'Loudest Office in the World', 'Make a skyscraper break the sound barrier.', only('tower', r => r.vi > 343)],
  ['elevator', 'tower', 'Lift Out of Order', 'Drop the Empire State Building from only 1 km.', only('tower', (r, p) => p.h <= 1015)],
  ['penthouse', 'tower', 'Penthouse with a View of the Moon', 'Drop the Empire State Building from as far away as the Moon.', only('tower', (r, p) => p.h >= 3.7e8)],
  ['parachute', 'palace', 'The Largest Parachute in the World', 'Let the Forbidden City fall from more than 100,000 km. The air still slows it down to the speed of a racing car.', only('palace', (r, p) => p.h > 1e8 && r.vi < 120)],
  ['frozen', 'palace', 'Forbidden Even to Penguins', 'Drop the Forbidden City on Antarctica.', only('palace', (r, p, e) => e.c === 'ATA')],
  ['santa', 'tower', 'Santa Needed Office Space', 'Drop the Empire State Building within 500 km of the North Pole.', only('tower', (r, p, e) => at(0, 90, 500)(e))],
  ['beijing', 'palace', 'There Is No Place Like Home', 'Drop the Forbidden City on Beijing.', only('palace', (r, p, e) => at(...PALACE, 60)(e))],
  ['squared', 'palace', 'Forbidden City Squared', 'Drop the Forbidden City on the Forbidden City. Zoom in to aim.', only('palace', (r, p, e) => at(...PALACE, 1.2)(e))],
  ['newyork', 'tower', 'Homesick', 'Drop the Empire State Building on New York.', only('tower', (r, p, e) => at(...TOWER, 30)(e))],
  ['strikes', 'tower', 'The Empire Strikes Itself', 'Drop the Empire State Building on the Empire State Building. Zoom in to aim.', only('tower', (r, p, e) => at(...TOWER, .8)(e))],
  ['planning', 'palace', 'Urban Planning', 'Drop both buildings within 100 km of each other.', (e, s) => e.t === 'hit' && !!s.last.palace && !!s.last.tower && arc(s.last.palace, s.last.tower) <= 100],

  ['null', 'earth', 'Null Island', 'Hit 0° north, 0° east, where all the lost rows of all spreadsheets live.', at(0, 0, 200)],
  ['wrongpole', 'earth', 'Wrong Pole for Penguins', 'Hit the North Pole, give or take 300 km.', at(0, 90, 300)],
  ['found', 'earth', 'Found Him', 'Hit Point Nemo, the place in the ocean furthest from any land.', at(-123.39, -48.88, 400)],
  ['case', 'earth', 'Case Closed', 'Make something vanish in the Bermuda Triangle, for once with a known cause.', e => !!e.ll && inside(e.ll, [[-80.2, 25.8], [-64.8, 32.3], [-66.1, 18.5]])],
  ['deep', 'earth', 'It Was Deep Enough Already', 'Hit the Mariana Trench.', at(142.2, 11.35, 250)],
  ['everest', 'earth', 'New Highest Mountain Wanted', 'Hit Mount Everest. You will have to zoom in.', at(86.93, 27.99, 60)],
  ['ness', 'earth', 'She Did Come Up in the End', 'Hit Loch Ness.', at(-4.45, 57.3, 50)],
  ['statues', 'earth', 'They Did Not Even Blink', 'Hit Easter Island.', at(-109.35, -27.12, 150)],
  ['pieces', 'earth', 'We Come in Pieces', 'Hit Area 51.', at(-115.81, 37.24, 60)],
  ['poke', 'earth', 'Do Not Poke', 'Hit Yellowstone.', at(-110.6, 44.5, 80)],
  ['atlantis', 'earth', 'Sorry, Atlantis', 'Hit the middle of the North Atlantic.', at(-38, 31, 700)],
  ['yesterday', 'earth', 'Yesterday’s News', 'Hit the 180° meridian, where it is today and yesterday.', e => !!e.ll && Math.abs(e.ll[0]) > 179],
  ['sandwich', 'earth', 'Earth Sandwich', 'Hit two places on opposite sides of the Earth, give or take 500 km.', (e, s) => !!e.ll && s.spots.some(q => arc(q, e.ll) > Math.PI * KM - 500)],
  ['naming', 'earth', 'Someone Mixed Up the Names', 'Hit both Iceland and Greenland, and see which one has the ice.', (e, s) => e.t === 'hit' && s.land.includes('ISL') && s.land.includes('GRL')],
  ['flyer', 'earth', 'Frequent Flyer', 'Hit 10 different countries.', (e, s) => e.t === 'hit' && s.land.length >= 10],
  ['tour', 'earth', 'World Tour, No Encore', 'Hit 30 different countries.', (e, s) => e.t === 'hit' && s.land.length >= 30],
  ['splash', 'earth', '71% of the Time, Every Time', 'Land in the sea ten times in a row. The Earth is 71% water.', (e, s) => e.t === 'hit' && s.wet >= 10],

  ['everything', 'cup', 'One of Everything, Please', 'Use all nine.', (e, s) => Object.keys(s.by).length >= 9],
  ['golf', 'cup', 'Eighteen Holes', 'Have 18 craters on the Earth at the same time.', on('holes')],
  ['hole', 'cup', 'Hole in One', 'Hit the inside of a crater you made before.', (e, s) => !!e.inside],
  ['sorry', 'cup', 'Sorry About That', 'Repair the Earth.', on('repair', e => e.broken)],
  ['offandon', 'cup', 'Have You Tried Turning It Off and On Again', 'Repair the Earth ten times.', on('repair', (e, s) => s.repairs >= 10)],
  ['broken', 'cup', 'If It Is Not Broken', 'Repair an Earth that had nothing wrong with it.', on('repair', e => !e.broken), 1],
  ['taste', 'cup', 'Getting a Taste for It', 'Drop 10 things.', (e, s) => s.n >= 10],
  ['outside', 'cup', 'Please Go Outside', 'Drop 250 things.', (e, s) => s.n >= 250],
  ['peace', 'cup', 'World Peace', 'Do nothing at all for two minutes.', on('peace'), 1],
  ['company', 'cup', 'Misery Loves Company', 'Share a disaster with your friends.', on('share')],
  ['secondhand', 'cup', 'Secondhand Apocalypse', 'Watch a disaster that a friend has sent you.', on('friend')],
  ['manual', 'cup', 'You Read the Manual', 'Scroll down to the formulas.', on('read')],
  ['dot', 'cup', 'Not My Planet Anymore', 'Zoom out until the Earth is a dot.', on('far')],
  ['pick', 'cup', 'Just Pick One', 'Move the dials 40 times without dropping anything.', on('dial', (e, s) => s.dials >= 40), 1],
  ['bed', 'cup', 'The End Is Nigh, Go to Bed', 'Drop something between 2 and 4 in the morning.', e => e.t === 'hit' && e.hour >= 2 && e.hour < 4, 1],
  ['fan', 'cup', 'The Fan Is Doing Its Best', 'Drop something with high detail and no limit on frames.', e => e.t === 'hit' && !!e.full],
  ['halfway', 'cup', 'Halfway to the End of the World', 'Unlock 50 achievements.', (e, s) => Object.keys(s.won).length >= 50],
  ['whatnow', 'cup', 'So, What Now?', 'Unlock the other 99.', (e, s) => Object.keys(s.won).length >= 99]
].map(([key, art, name, how, test, secret]) => ({ key, art, name, how, test, secret: !!secret }));

export const fresh = () => ({ won: {}, n: 0, by: {}, kt: {}, last: {}, land: [], spots: [], wet: 0, repairs: 0, holes: [], dials: 0 });
// Take in what happened and return the achievements it unlocked. s is changed in place and can be written down as JSON.
export function note(s, e, now = Date.now()) {
  if (e.t === 'hit') { s.n++; s.dials = 0; s.by[e.id] = (s.by[e.id] || 0) + 1; if (e.id === 'atom' || e.id === 'hydrogen') s.kt[e.id] = e.p.kt;
    if (HITS.includes(e.id) && e.ll) { e.inside = s.holes.some(h => arc(h, e.ll) * 1e3 < h[2] / 2); if (e.id === 'palace' || e.id === 'tower') s.last[e.id] = e.ll; if (e.c === '') s.wet++; else { s.wet = 0; if (e.c && !s.land.includes(e.c)) s.land.push(e.c); } } }
  else if (e.t === 'beam') { s.by.laser ||= 1; s.dials = 0; } else if (e.t === 'dial') s.dials++; else if (e.t === 'repair') s.repairs++;
  const won = []; for (let more = true; more;) { more = false; for (const f of FEATS) if (!s.won[f.key] && f.test(e, s)) { s.won[f.key] = now; won.push(f); more = true; } }
  if (e.t === 'hit' && e.ll && HITS.includes(e.id)) { s.spots.push(e.ll); if (s.spots.length > 60) s.spots.shift(); if (e.r.crater) { s.holes.push([...e.ll, e.r.crater.D]); if (s.holes.length > 40) s.holes.shift(); } if (s.holes.length >= 18) won.push(...note(s, { t: 'holes' }, now)); }
  if (e.t === 'repair') { s.holes = []; } return won; }
