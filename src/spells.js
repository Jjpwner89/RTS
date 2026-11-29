// Every number of magic in one place (specs/V3_3_SPELLS.md). All drafts of 2026-11-28: the sandbox's Magic mode tunes
// them, and nothing else in the game holds a spell number. Battle behaviour is magic.js.

// The mage in battle.
export const MAGE = {
  hp: 40,            // health at level 1 (V3-2 adds a little a level). 45 in the spec's draft; tuned for the charge bar
  mana: 100,         // the bar
  refill: 1.2,       // mana a second (empty to full in about 83 s)
  struck: 4,         // s after being struck during which it refills at half that
  mobbed: 6,         // most men on him at once (TUNING.crowd does not apply to a lone man)
  near: 25,          // m: an enemy melee regiment this close and coming makes him step back
  back: 30,          // m: how far he steps back
  backEvery: 6,      // s: at most this often
  guard: 40,         // m: his own foot this near answer whoever strikes him
  behind: 30,        // m: where he stands behind the foot line
  apart: 12,         // m: between mages side by side
  deathRange: 60,    // m: who feels his fall
  deathLoss: 8,      // morale his own side loses
  deathCheer: 4,     // morale the enemy gains
  bows: 0.6,         // the battle AI's bows weigh him at this share of his distance (a soft target)
  worth: 40,         // auto-resolve: spearmen one level-1 mage is worth. Set when the bolt was 10 every 3 s; the sandbox's
                     // "their worth" runs decide it, and it will likely fall
  perLevel: 0.15,    // auto-resolve: worth added a level, as a share
};

// The frost giant in battle (specs/V3_6_NORRHOLD_AND_THE_HOMELAND.md Part A; draft, the combat sandbox's G1 to G5 tune
// these). Behaviour: giant.js.
export const GIANT = {
  hp: 380,            // health (draft 360)
  hide: 0.28,         // share of every blow and arrow his hide turns (draft 0.3; not stones, fire or spells)
  mobbed: 10,       // most men on him at once
  speed: 2.6,       // m/s in battle (spearmen 3.0)
  body: 1.6,        // m: an arrow, bolt or stone landing this near him hits him
  swing: 4.7,         // s between sweeps (draft 3.5)
  reach: 4,         // m
  arc: 2.1,         // radians in front of him (120 degrees)
  most: 3,            // men's room in one sweep (draft 4)
  dmg: 25,            // to each man struck, after armour, not halved by F (draft 8): a common man or a horse and rider falls to it
  knock: 3,         // m each man struck is thrown
  knockHorse: 3,    // m a horse and rider are thrown
  horseRoom: 3,       // men's room a horse and rider take in a sweep (new: G3's 4 to 8 riders)
  stun: 1,          // s a man struck cannot strike
  shake: 1,           // morale his regiment loses for each man struck (draft 2: spears broke before he fell)
  batter: 150,      // a blow on a structure, through hitStructure(…, 'ram')
  batterEvery: 4,   // s
  fire: 2,          // fire and boiling oil on him
  frost: 0.5,       // frost spells' damage on him; they never slow him
  stone: 0.56,        // share of a thrown stone's dmg he takes on a direct hit (draft 0.55; two trebuchet stones still kill him)
  worth: 30,        // spearmen, in auto-resolve and the battle's strength
  deathRange: 60,   // m: who feels his fall
  shock: [10, 6],   // morale to his side / the foe when he falls
  scale: 3.2,       // drawing only, for the plain fallback look
  // Not in the spec's table (the builder's, 2026-11-29):
  radius: 1.1,      // m: how far his body reaches beyond a man's, for standing off him and striking him
  tall: 5.7,        // m: his height, for banners, arrows' flight and the view
  swingAt: 0.88,    // s into the Swing clip that the blow lands (assets/anim.json 'strike')
  batterAt: 1.8,    // s into the Batter clip that it lands ('batter')
};

// Each spell. aim: what you click ('enemy' or 'ours' regiment, or the 'ground'). mana, cd (cooldown, s), wind (wind-up,
// s), range (m), area (m radius), then its own effect numbers. ai: the battle AI's weight. color: its glow and rings.
// sounds (names in audio.js): wind as he winds up, loose as it leaves him, land where it takes.
export const SPELLS = {
  // An archer's shot (arrowDmg 5, reload 4.5), aimed: armour and shields turn it as they turn an arrow. Its bar is ten
  // mages on 80 spearmen for 60 s killing 15 to 40 (spec rule 19), never the charge: at 20 and through armour, thirty
  // mages killed about 600 men a minute. Measured: 23 without shields, 11 with them held from the front.
  bolt: { name: 'Bolt', mana: 0, cd: 4.5, wind: 0, range: 80, dmg: 5, ai: 0, color: '#9fd0ff',
    morale: 0.25,    // what a hit costs his regiment, as an arrow's
    spread: 0.4,     // m: how far off the man it can land
    hit: 1,          // m: the enemy this near the landing takes it
    speed: 55 },     // m/s in flight
  firebolt: { name: 'Firebolt', aim: 'enemy', mana: 25, cd: 8, wind: 0.8, range: 100, area: 3, dmg: 20, morale: 6, ai: 1, color: '#ff9a3c',
    knock: 1,        // m: men inside are knocked out from the centre
    speed: 45,       // m/s in flight
    least: 5,        // casting by himself: men it must catch
    sounds: { wind: 'chargefire', loose: 'flyfire', land: 'burst' },
    desc: 'A burst of fire on one regiment' },
  fireball: { name: 'Fireball', great: true, aim: 'ground', mana: 55, cd: 30, wind: 1.5, range: 90, area: 7, dmg: 10, burn: 8, tick: 3, morale: 10, burnMorale: 1.5, ai: 1.4, color: '#ff6a1f',
    flight: 2,       // s in the air
    least: 15,       // the test: enemy men it must catch
    sounds: { wind: 'chargefire', loose: 'flyfire', land: 'burst' },
    desc: 'A great ball of fire; the ground burns after. It burns friend and foe' },
  shield: { name: 'Shield', aim: 'ours', mana: 30, cd: 20, wind: 0.6, range: 60, cut: 0.8, lasts: 30, morale: 5, ai: 0.9, color: '#ffd35c',
    struck: 3,       // the test: hit by arrows this recently (s)
    sounds: { loose: 'ward', land: 'enchant' },
    desc: 'One of our regiments takes less harm from everything' },
  mend: { name: 'Mend', aim: 'ours', mana: 35, cd: 15, wind: 1, range: 60, men: 25, heal: 8, morale: 4, ai: 0.8, color: '#cfe88a',
    leastHurt: 10,   // the test: hurt men
    leastHealth: 60, // the test: health missing among them
    sounds: { loose: 'heal' },
    desc: 'Heals the most hurt men of one of our regiments' },
  terror: { name: 'Terror', great: true, aim: 'enemy', mana: 60, cd: 45, wind: 2.5, range: 80, floor: 0.3, falter: 0.08, lasts: 10, ai: 1.6, color: '#8a4fd0',
    near: 40,        // the test: this near one of ours
    above: 0.5,      // the test: morale above this share of its top
    sounds: { wind: 'chargedread', loose: 'dread', land: 'curse' },
    desc: 'Drives an enemy regiment to wavering; it does not break by this alone' },
  raise: { name: 'Raise the fallen', great: true, aim: 'ours', mana: 100, cd: 60, wind: 4, range: 50, men: 6, morale: 6, dread: 4, ai: 1.2, color: '#fff0c0',
    within: 15,      // m round the regiment's middle where its dead may be raised
    health: 0.5,     // the share of their health they stand up with
    dreadAt: 40,     // m: enemies this near are shaken
    sounds: { wind: 'raising', loose: 'raised', land: 'vigil' },
    desc: 'Fallen men of one of our regiments stand up again' },
  // The sorcerer's basic, and one of the three every mage starts with (V3-2 rule 7). Last in the table, so no spell's
  // key on the bar moved; at Firebolt's mana it comes after it (the table's order breaks the tie).
  wither: { name: 'Wither', aim: 'enemy', mana: 25, cd: 10, wind: 0.8, range: 80, men: 12, dps: 1.5, lasts: 10, morale: 0.5, ai: 0.9, color: '#8fae3c',
    near: 50,        // the hand's test: this near one of ours, or in blows
    sounds: { loose: 'curse' },
    desc: 'A rot on one enemy regiment: some of its men weaken for a while, armour or none' },
};

// Casting by himself (plain), and the sandbox's hand.
export const AUTO = {
  full: 0.9,         // plain: he casts only with at least this share of manaMax
  close: 15,         // plain: an ally with a foe this near (m) is threatened
  hurt: 3,           // plain: an ally hit in the last this many s is threatened
  bowshot: 85,       // m: he casts at no enemy that hasn't come within an archer's shot of our line
  mendHurt: 0.25,    // plain: Mend only when this share of a regiment's living men are below half their health
  quick: 1,          // plain, when pressed: only spells that wind up in this many s or less
  horse: 100,        // m: horse coming at him from this near press him (as does any enemy within MAGE.near)
  hand: 4,           // the sandbox's hand: seconds between its cast orders (a player's pace)
};

// The forms a spell can take (a preview of V3-5's upgrades). effect: damage, healing, morale and the rest; area: size of
// the burst; spread: m round the target regiment that others are touched too.
export const FORMS = {
  plain: { name: 'Plain', effect: 1, mana: 1, cd: 1, area: 1, spread: 0 },
  potent: { name: 'Potent', effect: 1.6, mana: 1.5, cd: 1, area: 1, spread: 0 },
  wide: { name: 'Wide', effect: 0.7, mana: 1, cd: 1, area: 1.6, spread: 25 },
  swift: { name: 'Swift', effect: 0.85, mana: 0.65, cd: 0.6, area: 1, spread: 0 },
};

// Settings the sandbox swaps (Battle.magic); live is the game's.
//   power: every spell's damage, healing, morale effect and men raised; bolt: the bolt's damage; refill: how fast mana
//   comes back; cool: every spell's cooldown; auto: casting by himself ('off', 'plain', 'free': the sandbox's ceiling);
//   form. general and blueHand (sandbox only): the hand (ai.js castHand) casts for red, and for blue, on top of their
//   mages' own casting. Never in the live game.
export const MAGIC_SET = {
  live: { key: 'live', name: 'The game', power: 1, bolt: 1, refill: 1, cool: 1, auto: 'plain', form: 'plain', general: false },
  A: { key: 'A', name: 'As drafted', power: 1, bolt: 1, refill: 1, cool: 1, auto: 'plain', form: 'plain', general: false },
  B: { key: 'B', name: 'Stronger', power: 1.5, bolt: 1.5, refill: 1, cool: 1, auto: 'plain', form: 'plain', general: false },
  C: { key: 'C', name: 'Often', power: 1, bolt: 1, refill: 2, cool: 0.5, auto: 'plain', form: 'plain', general: false },
  D: { key: 'D', name: 'Weaker', power: 0.75, bolt: 0.5, refill: 1, cool: 1, auto: 'plain', form: 'plain', general: false },
};

// The six spells, in the order the bar shows them, and its keys by position.
export const SPELL_KEYS = Object.keys(SPELLS).filter(k => k !== 'bolt');
export const CAST_KEYS = ['y', 'i', 'o', 'p', 'j', 'k'];
// Who knows what, for the six spells here (creator's school rule; spec rule 13, V3-2 rule 6). An unschooled mage knows
// the bolt and the three basics and no school's spells. A schooled one knows the bolt, his school's own basic and his
// school's spells, and neither of the other basics. look: his robe (assets/models.glb).
export const SCHOOLS = {
  mage: { name: 'Mage', spells: ['firebolt', 'mend', 'wither'], look: 'mage_wizard' },
  cleric: { name: 'Cleric', spells: ['shield', 'mend', 'raise'], look: 'mage_cleric' },
  wizard: { name: 'Wizard', spells: ['firebolt', 'fireball'], look: 'mage_wizard' },
  sorcerer: { name: 'Sorcerer', spells: ['wither', 'terror'], look: 'mage_sorcerer' },
};
// Each spell's colour, for what draws it.
export const SPELL_COLORS = Object.fromEntries(Object.entries(SPELLS).map(([k, S]) => [k, S.color]));
// No spell's morale takes a regiment below this share of its top (rule 33).
export const FEAR_FLOOR = SPELLS.terror.floor;
// What the mage's own type needs of the bolt (battle.js TYPES.mage).
export const BOLT_TYPE = { range: SPELLS.bolt.range, reload: SPELLS.bolt.cd };

// A spell's numbers after the setting and its form. Nothing else reads SPELLS. The bolt takes only the bolt dial.
export function spellNumbers(magic, k) {
  const base = SPELLS[k], S = { ...base, key: k, base: base.mana };
  if (k === 'bolt') { S.dmg *= magic.bolt; return S; }
  const F = FORMS[magic.form] || FORMS.plain, E = magic.power * F.effect;
  S.mana = Math.min(MAGE.mana, S.mana * F.mana);   // (never more than the whole bar, or it could never be cast)
  S.cd *= F.cd * magic.cool;
  S.spread = F.spread;
  if (S.area) S.area *= F.area;
  for (const f of ['dmg', 'dps', 'tick', 'morale', 'burnMorale', 'heal', 'dread', 'falter']) if (S[f]) S[f] *= E;
  if (k === 'raise') S.men = Math.max(1, Math.round(S.men * E));
  if (S.cut) S.cut = Math.max(0.4, 1 - (1 - S.cut) * E);
  // (stronger forms strengthen Terror's falter, never its floor; weaker ones let the target keep more nerve)
  if (S.floor) S.floor = Math.min(0.9, S.floor / Math.min(1, E));
  return S;
}
