// Honours for those who lead (specs/V3_7_UPGRADES.md): the numbers, the 21 honours and the paths. Apart from honours.js,
// which hands them on, because battle.js reads them and must not import the world. No imports.
// A person's honours are the keys in p.upgrades, in the order taken.

export const HONOUR_T = {
  most: 4,                      // honours in a life
  perSkills: 3,                 // a lord's standing: 1 + his four skill levels' sum / this
  auto: [0.03, 0.04, 0.05],     // tiers 1 to 3: a Field or Walls honour's share in a settled fight, on the power it reaches
};

// tree: 'field' works while the holder rides with a host; 'hall' where they stay. only: the kinds a Field honour reaches
// (REACHES). n (and n2): its number. line: what the tile says. shows: where it is seen.
const H = (key, branch, tier, name, line, shows, n, extra = {}) => ({ key, branch, tier, name, line, shows, n, tree: ['stores', 'walls', 'muster'].includes(branch) ? 'hall' : 'field', ...extra });
export const HONOURS = [
  H('shieldwall', 'foot', 1, 'Shield-wall', 'Foot: blows from the front −10%', "on the host card's hover, and in the losses of {his} foot", 0.9, { only: 'foot' }),
  H('sethorse', 'foot', 2, 'Set for horse', 'Spears: a charge into them hurts each rider 8, not 4; +10% to hit horse', 'in the losses of horse that charge {his} spears', 8, { only: 'brace', n2: 0.1 }),
  H('standfast', 'foot', 3, 'Stand fast', 'Foot: lose heart only below a third left, not half', 'in how long {his} foot hold', 1 / 3, { only: 'foot' }),
  H('loose', 'bows', 1, 'Loose together', 'Bows: loose 15% sooner', 'in how fast {his} arrows fall', 0.85, { only: 'bows' }),
  H('longshafts', 'bows', 2, 'Long shafts', 'Bows: reach 10% further', 'in how far {his} bows shoot', 1.1, { only: 'bows' }),
  H('galling', 'bows', 3, 'Galling fire', 'Bows: each arrow that strikes shakes twice as much', 'in how soon those {his} bows shoot at break', 2, { only: 'bows' }),   // (raised from 1.5 to meet the notice bar)
  H('knee', 'horse', 1, 'Knee to knee', 'Horse: a charge hits a quarter harder', "in {his} charges' losses", 1.25, { only: 'horse' }),
  H('ridedown', 'horse', 2, 'Ride them down', 'Horse: +50% to hit the routing, not +35%', 'in what a routed enemy loses', 0.5, { only: 'horse' }),
  H('thunder', 'horse', 3, 'Thunder of hooves', 'Horse: a charge shakes half as much again', 'in how soon the charged break', 1.5, { only: 'horse' }),
  H('forced', 'march', 1, 'Forced march', '{His} host marches 10% faster', "in the march's minutes", 1.1),
  H('lean', 'march', 2, 'Lean rations', '{His} host eats 20% less outside its own lands', "in the host card's food", 0.8),
  H('siegemaster', 'march', 3, 'Siege-master', 'Engines reload 20% faster; a place {he} blockades eats its stores 25% faster', "in {his} engines' fire and a siege's minutes", 0.8, { only: 'engine', n2: 1.25 }),
  H('granary', 'stores', 1, 'Full granary', 'Farms there yield 15% more', "in the village's food", 1.15),
  H('laidup', 'stores', 2, 'Laid up for siege', 'A siege there lasts half as long again', 'in the besieged line', 1.5),
  H('feeds', 'stores', 3, 'Feeds the host', 'Armies filling their carts there carry a third more', "in the army card's food", 1.33),
  H('gates', 'walls', 1, 'Stout gates', 'Its gates are half as strong again', "in the walls line, and a gate's blows", 1.5),
  H('oil', 'walls', 2, 'Oil and pitch', 'Its gates and towers pour oil every 12 s, not 20', 'in a storm of the place', 12),
  H('tolast', 'walls', 3, 'To the last', 'On its walls: morale +10; +10% defence in a settled fight', 'in a storm and the odds against it', 10, { n2: 1.1 }),
  H('drill', 'muster', 1, 'Drillmaster', 'Drilling there takes a quarter less time', "in the barracks' drill time", 0.75),
  H('physicians', 'muster', 2, 'Physicians', 'Wounded resting there are on their feet twice as fast', "in the army card's wounded", 2),
  H('blooded', 'muster', 3, 'Blooded at home', 'Men called up there come Blooded', 'in the new regiment', 1),
];
export const BRANCHES = [['foot', 'Foot', 'spears'], ['bows', 'Bows', 'bows'], ['horse', 'Horse', 'horses'], ['march', 'March', 'caravan'], ['stores', 'Stores', 'storehouse'], ['walls', 'Walls', 'keep'], ['muster', 'Muster', 'barracks']];

// A line or a "shows" as it reads of person p: {His}, {his}, {he}.
export const wordsFor = (text, p) => { const f = p?.sex === 'f'; return text.replace(/\{His\}/g, f ? 'Her' : 'His').replace(/\{his\}/g, f ? 'her' : 'his').replace(/\{he\}/g, f ? 'she' : 'he'); };

const BY_KEY = new Map(HONOURS.map(h => [h.key, h]));
export const honourRow = k => BY_KEY.get(k) || null;

// The kinds of regiment a Field honour reaches, by its kind's record (battle.js TYPES). Never a mage, a mounted mage or a
// giant (lone).
export const REACHES = {
  foot: T => !T.mounted && !T.range && !T.engine && !T.lone,
  brace: T => !!T.braces && !T.lone,
  bows: T => !!T.range && !T.lone && !T.engine,
  horse: T => !!T.mounted && !T.lone,
  engine: T => !!T.engine && !T.lone,
};
export const reachesKind = (only, T) => !only || !!REACHES[only]?.(T);

export const HONOUR_PATHS = {
  foot: ['shieldwall', 'sethorse', 'standfast', 'forced'],
  bows: ['loose', 'longshafts', 'galling', 'shieldwall'],
  horse: ['knee', 'ridedown', 'thunder', 'forced'],
  march: ['forced', 'lean', 'siegemaster', 'shieldwall'],
  hold: ['gates', 'oil', 'tolast', 'granary'],
  stores: ['granary', 'laidup', 'feeds', 'physicians'],
  muster: ['drill', 'physicians', 'blooded', 'gates'],
};
export const PATH_NAMES = { foot: 'The foot', bows: 'The bows', horse: 'The horse', march: 'The march', hold: 'The walls', stores: 'The stores', muster: 'The muster' };
// Whose nature leads where (rule 11).
export const PATH_BY = {
  bent: { command: 'foot', stewardship: 'stores', diplomacy: 'muster', prowess: 'horse' },
  leaning: { raider: 'horse', hothead: 'horse', turtler: 'hold', builder: 'stores', merchant: 'march', schemer: 'bows' },
  temper: { loyal: 'hold', proud: 'horse', ambitious: 'march', content: 'stores' },
  trait: { reckless: 'horse', steady: 'bows', stubborn: 'foot', killer: 'foot', skittish: 'march' },
};
