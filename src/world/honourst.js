// Honours for those who lead (specs/V3_7_UPGRADES.md): the numbers, the 21 honours and the paths. Apart from honours.js,
// which hands them on, because battle.js reads them and must not import the world. No imports.
// A person's honours are the keys in p.upgrades, in the order taken.

export const HONOUR_T = {
  most: 10,                     // honours in a life (a captain's; a lord's come by points, one a level of command or stewardship)
  captainAt: [2, 3, 4, 5, 6, 7, 8, 10, 12, 14],   // the captain level each of a captain's ten honours comes at: the later, the harder
  take: 0.9,                    // Hard to kill: the share of the fallen who are taken, not killed
  fearAt: 25, fear: 2,          // Fearsome: enemies within this many metres lose this much morale a second
  heavyFootDamage: 2.5, mountainFootRecovery: 4 / 3,   // stronger blows against ordinary foot; the capstone takes longer to swing
  couragePerWound: 2,        // morale regained per point of injury inflicted in melee on a Fearsome champion
  perSkills: 3,                 // a lord's standing: 1 + his four skill levels' sum / this
  auto: [0.03, 0.04, 0.05],     // tiers 1 to 3: a Field or Walls honour's share in a settled fight, on the power it reaches
};

// tree: 'field' works while the holder rides with a host; 'hall' where they stay. only: the kinds a Field honour reaches
// (REACHES). n (and n2): its number. line: what the tile says. shows: where it is seen.
// grp: its line (LINES). reach: where it reaches (ridet.js REACH_WORDS): 'army' for the General line, 'own' his regiment for the
// Captain line, 'self' himself for the Champion line, 'place' his home place for the Steward line.
export const LINES = { captain: 'Captain', champion: 'Champion', general: 'General', steward: 'Steward' };
const GROUP = { captain: 'captain', champion: 'champion', foot: 'general', bows: 'general', horse: 'general', march: 'general', stores: 'steward', walls: 'steward', muster: 'steward' };
const REACH = { captain: 'own', champion: 'self', general: 'army', steward: 'place' };
const H = (key, branch, tier, name, line, shows, n, extra = {}) => ({ key, branch, tier, name, line, shows, n, tree: ['stores', 'walls', 'muster'].includes(branch) ? 'hall' : 'field', grp: GROUP[branch], reach: REACH[GROUP[branch]], ...extra });
export const HONOURS = [
  // The Captain line: his own regiment (reach: his regiment; a captain on his own is a regiment of one). Each in its order.
  H('drilled', 'captain', 1, 'Drilled', '{His} regiment: +5% to hit', "in {his} regiment's blows", 0.05),
  H('closeranks', 'captain', 2, 'Close ranks', '{His} regiment: 15% less damage from the front', "in {his} regiment's losses", 0.85),
  H('steel', 'captain', 3, 'Steel in them', '{His} regiment: half the morale lost as men fall', 'in how long {his} regiment holds', 0.5),
  H('followme', 'captain', 4, 'Follow me', '{His} regiment: charges 30% harder', "in {his} regiment's charges", 1.3),
  H('seasoned', 'captain', 5, 'Seasoned', '{His} regiment: gains experience 50% faster', "in {his} regiment's veterans", 1.5),
  H('bringhome', 'captain', 6, 'Bring them home', '{His} regiment: a quarter of the fallen come home wounded', 'in the wounded who come home', 0.25),
  // The Champion line: himself (reach: himself). Each in its order; the last is the creator's "mad strong".
  H('hardy', 'champion', 1, 'Hardy', '{Himself}: +30% hit points', 'in {his} hit points', 1.3),
  H('heavy', 'champion', 2, 'Heavy blows', '{Himself}: +30% damage, with heavier blows against foot soldiers', 'in {his} blows', 1.3),
  H('mail', 'champion', 3, 'Mail beneath', '{Himself}: 20% less damage taken', 'in what {he} takes', 0.8),
  H('fearsome', 'champion', 4, 'Fearsome', '{Himself}: enemies near {him} lose heart, and regain courage when they wound {him} in melee', 'in the nerve of enemies beside {him}', 2, { n2: 25 }),
  H('duelist', 'champion', 5, 'Duelist', '{Himself}: double damage on enemy heroes', 'in what {he} does to enemy lords and captains', 2),
  H('hardtokill', 'champion', 6, 'Hard to kill', '{Himself}: when {he} falls {he} is taken, and rarely killed', "in {his} fate on falling", 0.9),
  H('mountain', 'champion', 7, 'Mountain of a man', '{Himself}: +50% hit points and damage. Heavy blows against foot take a third longer to repeat.', 'in {his} hit points and blows', 1.5, { n2: 1.5 }),
  // The General line (the whole army): Foot, Bows, Horse and March. The Steward line (his home place): Stores, Walls, Muster.
  H('shieldwall', 'foot', 1, 'Shield-wall', 'Foot: blows from the front −10%', "on the host card's hover, and in the losses of {his} foot", 0.9, { only: 'foot' }),
  H('sethorse', 'foot', 2, 'Set for horse', 'Spears: deal 8 damage to a rider charging their brace. The 30% bonus to hit horse rises to 40%.', 'in the losses of horse that charge {his} spears', 8, { only: 'brace', n2: 0.1 }),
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
export const BRANCHES = [['captain', 'Captain', 'flag'], ['champion', 'Champion', 'swords'], ['foot', 'Foot', 'spears'], ['bows', 'Bows', 'bows'], ['horse', 'Horse', 'horses'], ['march', 'March', 'caravan'], ['stores', 'Stores', 'storehouse'], ['walls', 'Walls', 'keep'], ['muster', 'Muster', 'barracks']];

// A line or a "shows" as it reads of person p: {His}, {his}, {he}.
export const wordsFor = (text, p) => { const f = p?.sex === 'f'; return text.replace(/\{Himself\}/g, f ? 'Herself' : 'Himself').replace(/\{him\}/g, f ? 'her' : 'him').replace(/\{His\}/g, f ? 'Her' : 'His').replace(/\{his\}/g, f ? 'her' : 'his').replace(/\{he\}/g, f ? 'she' : 'he'); };

const BY_KEY = new Map(HONOURS.map(h => [h.key, h]));
export const honourRow = k => BY_KEY.get(k) || null;
// The lines a person may take honours in: captains the Captain, Champion and General lines; a lord spends points in General or Steward.
export const CAPTAIN_LINES = ['captain', 'champion', 'general'];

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
  captain: ['drilled', 'closeranks', 'steel', 'followme', 'seasoned', 'bringhome'],
  champion: ['hardy', 'heavy', 'mail', 'fearsome', 'duelist', 'hardtokill', 'mountain'],
  foot: ['shieldwall', 'sethorse', 'standfast', 'forced'],
  bows: ['loose', 'longshafts', 'galling', 'shieldwall'],
  horse: ['knee', 'ridedown', 'thunder', 'forced'],
  march: ['forced', 'lean', 'siegemaster', 'shieldwall'],
  hold: ['gates', 'oil', 'tolast', 'granary'],
  stores: ['granary', 'laidup', 'feeds', 'physicians'],
  muster: ['drill', 'physicians', 'blooded', 'gates'],
};
export const PATH_NAMES = { captain: 'The captain', champion: 'The champion', foot: 'The foot', bows: 'The bows', horse: 'The horse', march: 'The march', hold: 'The walls', stores: 'The stores', muster: 'The muster' };
// Whose nature leads where (rule 11).
export const PATH_BY = {
  bent: { command: 'foot', stewardship: 'stores', diplomacy: 'muster', prowess: 'horse' },
  leaning: { raider: 'horse', hothead: 'horse', turtler: 'hold', builder: 'stores', merchant: 'march', schemer: 'bows' },
  temper: { loyal: 'hold', proud: 'horse', ambitious: 'march', content: 'stores' },
  trait: { reckless: 'champion', steady: 'captain', stubborn: 'captain', killer: 'champion', skittish: 'march' },
};
