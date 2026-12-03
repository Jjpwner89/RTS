// Every number of magic in one place (specs/V3_3_SPELLS.md). All drafts of 2026-11-28: the sandbox's Magic mode tunes
// them, and nothing else in the game holds a spell number. Battle behaviour is magic.js.

// Friendly fire (the creator, 2026-11-30; DESIGN_NOTES, Spells). share: what a harmful spell does to the caster's own
// side of everything it would do to the enemy. odds: left alone, a mage casts where he would catch his own only if the
// enemy's loss is at least this many times his side's (counted at the share): at 3 and a half, the enemy caught is worth
// at least one and a half times his own caught. (At 2, lines locked cost each side about 10 of its own a fight; at 3, 4.)
// lean: the most a burst put on an enemy's middle is moved back from his own men (m; never more than half its radius).
export const OWN = { share: 0.5, odds: 3, lean: 4 };
// Every spell reaches this many times as far as its row's range (the creator, 2026-11-30: "25% more range").
export const REACH = 1.25;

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
  hp: 340,            // health (draft 360; 380 was a little too much: the creator, 2026-11-29)
  hide: 0.28,         // share of every blow his hide turns (draft 0.3; not arrows: below; not stones, fire or spells)
  arrowHide: 0.82,    // share of an arrow, bolt or javelin his hide turns (2026-11-29: massed bows fell him, not one regiment)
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
  // Horsemen in plate were a free answer (2026-11-29). Bar: 24 knights alone lose about a third killing him; under 16 cannot.
  plateDmg: 2.5,    // × dmg on a horseman in plate: thrown in all that iron, he does not get up
  plateRoom: 1.5,   // men's room such a horse and rider take in a sweep: two a sweep
  plateShake: 7,    // morale a plated regiment loses for each of its riders a sweep fells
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
  firebolt: { name: 'Firebolt', kills: true, kind: 'strike', fx: ['dmg', 'morale'], wide: 'area', aim: 'enemy', mana: 25, cd: 8, wind: 0.8, range: 100, area: 3, dmg: 20, morale: 6, ai: 1, color: '#ff9a3c',
    knock: 1,        // m: men inside are knocked out from the centre
    speed: 45,       // m/s in flight
    least: 5,        // casting by himself: men it must catch
    sounds: { wind: 'chargefire', loose: 'flyfire', land: 'burst' },
    desc: 'A burst of fire on one regiment. It harms all who stand in it; yours take half' },
  fireball: { name: 'Fireball', kills: true, kind: 'strike', fx: ['dmg', 'tick', 'morale', 'burnMorale'], wide: 'area', great: true, aim: 'ground', mana: 55, cd: 30, wind: 1.5, range: 90, area: 8.75, dmg: 10, burn: 8, tick: 3, morale: 10, burnMorale: 1.5, ai: 1.4, color: '#ff6a1f',
    flight: 2,       // s in the air
    least: 15,       // the test: enemy men it must catch
    sounds: { wind: 'chargefire', loose: 'flyfire', land: 'burst' },
    desc: 'A great ball of fire; the ground burns after. It harms all who stand in it; yours take half' },
  shield: { name: 'Shield', kind: 'aid', fx: ['cut', 'morale'], muls: ['cut'], wide: 'spread', aim: 'ours', mana: 30, cd: 20, wind: 0.6, range: 60, cut: 0.8, lasts: 30, morale: 5, ai: 0.9, color: '#ffd35c',
    struck: 3,       // the test: hit by arrows this recently (s)
    sounds: { loose: 'ward', land: 'enchant' },
    desc: 'One of our regiments takes less harm from everything' },
  mend: { name: 'Mend', kind: 'aid', fx: ['heal', 'morale'], wide: 'spread', aim: 'ours', mana: 35, cd: 15, wind: 1, range: 60, men: 25, heal: 8, morale: 4, ai: 0.8, color: '#cfe88a',
    leastHurt: 10,   // the test: hurt men
    leastHealth: 60, // the test: health missing among them
    sounds: { loose: 'heal' },
    desc: 'Heals the most hurt men of one of our regiments' },
  // Terror (creator, 2026-11-29: it must plainly decide that part of the line). blow: the share of a regiment's full
  // nerve it takes at once, so one already shaken breaks; the rest cower (cower s: no blows, no advance), fall back
  // `back` m and hit worse (falter) for `lasts`. floor: what no *other* spell's nerve damage goes below.
  terror: { name: 'Terror', kind: 'break', fx: ['blow', 'drain', 'cower', 'falter'], wide: 'spread', great: true, aim: 'enemy', mana: 60, cd: 45, wind: 2.5, range: 80, floor: 0.3, blow: 0.75, drain: 2, cower: 5, back: 4, falter: 0.2, lasts: 15, ai: 1.6, color: '#8a4fd0',
    near: 40,        // the test: this near one of ours
    sounds: { wind: 'chargedread', loose: 'dread', land: 'curse' },
    desc: 'One enemy regiment cowers and falls back; one already shaken breaks and runs' },
  raise: { name: 'Raise the fallen', kind: 'aid', fx: ['men', 'morale', 'dread'], wide: 'spread', great: true, aim: 'ours', mana: 60, cd: 60, wind: 4, range: 50, men: 6, morale: 6, dread: 4, ai: 1.2, color: '#fff0c0',
    within: 30,      // m round the regiment's middle where its dead may be raised (15 held almost never in a real fight)
    health: 0.5,     // the share of their health they stand up with
    dreadAt: 40,     // m: enemies this near are shaken
    sounds: { wind: 'raising', loose: 'raised', land: 'vigil' },
    desc: 'Fallen men of one of our regiments stand up again' },
  // The sorcerer's basic, and one of the three every mage starts with (V3-2 rule 7). Last in the table, so no spell's
  // key on the bar moved; at Firebolt's mana it comes after it (the table's order breaks the tie).
  wither: { name: 'Wither', kills: true, kind: 'strike', fx: ['dps', 'morale'], wide: 'spread', aim: 'enemy', mana: 25, cd: 10, wind: 0.8, range: 80, men: 12, dps: 1.5, lasts: 10, morale: 0.5, ai: 0.9, color: '#8fae3c',
    near: 50,        // the hand's test: this near one of ours, or in blows
    sounds: { loose: 'curse' },
    desc: 'A rot on one enemy regiment: some of its men weaken for a while, armour or none' },

  // ---- the trees (specs/V3_5_SPELL_TREES.md): every value a draft ----
  // kind: 'strike', 'break' or 'aid'. fx: what Potent, Wide, Swift and the power dial scale; muls: those of fx that are
  // multipliers (moved away from 1, not scaled); wide: what Wide widens. least, near and the like are the hand's tests.

  // The cleric
  renew: { name: 'Renew', kind: 'aid', fx: ['heal', 'morale'], wide: 'spread', aim: 'ours', mana: 50, cd: 40, wind: 1.2, range: 60, men: 30, heal: 0.4, lasts: 30, morale: 3, ai: 1, color: '#d8ec9a',
    leastHurt: 10, sounds: { loose: 'heal', land: 'renewing' }, desc: 'The hurt men of one of our regiments heal over half a minute' },
  spellward: { name: 'Spell ward', kind: 'aid', fx: ['cut', 'short', 'morale'], muls: ['cut', 'short'], wide: 'spread', aim: 'ours', mana: 40, cd: 30, wind: 0.8, range: 60, cut: 0.4, short: 0.5, lasts: 40, morale: 3, ai: 0.9, color: '#cfe6ff',
    sounds: { loose: 'ward', land: 'enchant' }, desc: 'Enemy spells and bolts do far less to one of our regiments' },
  sanctuary: { name: 'Sanctuary', kind: 'aid', fx: ['lasts', 'morale'], wide: 'area', aim: 'ground', mana: 80, cd: 90, wind: 2, range: 60, area: 10, lasts: 25, morale: 5, ai: 1.3, color: '#ffd35c',
    sounds: { wind: 'raising', loose: 'ward', land: 'vigil' }, desc: 'Ours inside the circle will not break of their own nerve' },
  vigour: { name: 'Vigour', kind: 'aid', fx: ['fast', 'rest', 'morale'], muls: ['fast', 'rest'], wide: 'spread', aim: 'ours', mana: 25, cd: 20, wind: 0.6, range: 60, fast: 1.2, rest: 2, lasts: 30, morale: 4, ai: 0.6, color: '#ffe27a',
    sounds: { loose: 'quickening' }, desc: 'One of our regiments goes quicker and tires less' },
  zeal: { name: 'Zeal', kind: 'aid', fx: ['hits', 'sure', 'morale'], muls: ['hits'], wide: 'spread', aim: 'ours', mana: 50, cd: 40, wind: 1.2, range: 60, hits: 1.25, sure: 0.05, lasts: 25, morale: 6, ai: 1.1, color: '#ffb35c',
    sounds: { loose: 'enchant', land: 'warcry' }, desc: 'The blows of one of our regiments land harder and oftener' },
  hallowed: { name: 'Hallowed ground', kind: 'aid', fx: ['sure', 'hits', 'steady', 'weaken'], muls: ['hits', 'weaken'], wide: 'area', aim: 'ground', mana: 90, cd: 100, wind: 2.5, range: 60, area: 14, lasts: 40, sure: 0.05, hits: 1.1, steady: 0.5, weaken: 0.5, ai: 1.2, color: '#fff6d8',
    sounds: { wind: 'raising', loose: 'vigil', land: 'bells' }, desc: 'Ground where ours fight better and enemy spells are weak' },

  // The wizard
  flamewall: { name: 'Wall of flame', kind: 'strike', fx: ['tick', 'morale', 'burnMorale'], wide: 'length', aim: 'line', mana: 85, cd: 80, wind: 2.5, range: 80, length: 30, width: 3, lasts: 20, tick: 4, morale: 8, burnMorale: 2, ai: 1.3, color: '#ff5a14',
    near: 60, sounds: { wind: 'chargefire', loose: 'flyfire', land: 'burst' }, desc: 'A line of fire: it harms all who stand in it or cross (yours take half) and takes wood. Steady men push through; shaken men halt short' },
  chill: { name: 'Chill', kind: 'strike', fx: ['dmg', 'slow', 'stiff', 'morale'], muls: ['slow', 'stiff'], wide: 'spread', aim: 'enemy', mana: 25, cd: 10, wind: 0.8, range: 85, men: 15, dmg: 5, slow: 0.6, stiff: 1.25, lasts: 10, morale: 3, ai: 0.9, color: '#a8dcff',
    near: 60, sounds: { wind: 'chargeice', loose: 'launchice', land: 'shatter' }, desc: 'Frost on one enemy regiment: it slows, and strikes and shoots more slowly' },
  icewall: { name: 'Ice wall', kind: 'strike', fx: ['hp', 'lasts'], wide: 'length', aim: 'line', mana: 70, cd: 70, wind: 2, range: 70, length: 44, width: 2, lasts: 30, hp: 300, chill: 5, slow: 0.6, stiff: 1.25, blows: 0.2, ai: 1, color: '#d4f0ff',
    near: 80, sounds: { wind: 'chargeice', loose: 'flyice', land: 'shatter' }, desc: 'A wall of ice: men and spells cannot pass. It shoves and chills all who stand where it rises (yours are chilled half as hard). Blows break it; fire and earth at once' },
  blizzard: { name: 'Blizzard', kills: true, kind: 'strike', great: true, fx: ['slow', 'tick', 'burnMorale'], muls: ['slow'], wide: 'area', aim: 'ground', mana: 90, cd: 90, wind: 2.5, range: 80, area: 16, lasts: 20, slow: 0.5, tick: 2.2, burnMorale: 1, ai: 1.2, color: '#eaf6ff',
    least: 20, sounds: { wind: 'chargeice', loose: 'flyice', land: 'squall' }, desc: 'Driving snow in a wide circle: it slows and bites all who stand in it (yours take half) and puts fires out' },
  boulder: { name: 'Boulder', kind: 'strike', fx: ['dmg', 'down', 'morale', 'wallDmg'], wide: 'area', aim: 'enemy', mana: 30, cd: 12, wind: 1, range: 90, area: 2.5, push: 5, knock: 3, down: 1.5, dmg: 10, flight: 1.5, morale: 6, wallDmg: 340, unbraced: 5, ai: 1, color: '#c8a060',
    least: 8, sounds: { wind: 'creak', loose: 'catapult', land: 'stone' }, desc: 'A great stone breaks a hole in a formation and batters what is built. It harms all who stand in it; yours take half' },
  tremor: { name: 'Tremor', kind: 'strike', fx: ['dmg', 'down', 'unhorse', 'morale'], wide: 'area', aim: 'ground', mana: 55, cd: 40, wind: 1.8, range: 70, area: 8, dmg: 3, down: 2.5, unhorse: 6, morale: 8, ai: 1.3, color: '#b08850',
    least: 10, sounds: { wind: 'creak', land: 'boom' }, desc: 'The ground heaves: all who stand in it are thrown down, and a charge stops. Yours take half' },
  earthquake: { name: 'Earthquake', kind: 'strike', great: true, fx: ['dmg', 'down', 'morale', 'wallDmg'], wide: 'area', aim: 'ground', mana: 80, cd: 120, wind: 4, range: 70, area: 18, pulses: 4, every: 1, dmg: 2, down: 1.5, morale: 3, wallDmg: 205, ai: 1.5, color: '#8a6a3a',
    least: 25, sounds: { wind: 'creak', land: 'collapse' }, desc: 'The earth shakes four times: all who stand in it fall, and walls, gates and towers break. Yours take half' },
  strike: { name: 'Strike', kills: true, kind: 'strike', fx: ['dmg', 'splash', 'morale'], wide: 'men', aim: 'enemy', mana: 25, cd: 9, wind: 0.6, range: 130, dmg: 22, splash: 4, near: 1.5, men: 1, morale: 3, ai: 1, color: '#e8f4ff',
    sounds: { wind: 'chargezap', loose: 'zap', land: 'thunder' }, desc: 'Lightning on one man, a mage first, from further than anything else reaches. It scorches whoever is at his side; yours take half' },
  chain: { name: 'Chain', kind: 'strike', fx: ['dmg', 'morale'], wide: 'jumps', aim: 'enemy', mana: 55, cd: 35, wind: 1.4, range: 100, dmg: 14, jumps: 8, reach: 2.5, fall: 0.85, morale: 6, ai: 1.3, color: '#dcecff',
    sounds: { wind: 'chargezap', loose: 'zap', land: 'crackle' }, desc: 'Lightning that leaps from man to man, to yours if they stand close (at half). Loose order breaks the chain' },
  storm: { name: 'Storm', kills: true, kind: 'strike', great: true, fx: ['dmg', 'splash', 'burnMorale'], wide: 'area', aim: 'ground', mana: 95, cd: 100, wind: 3, range: 100, area: 20, lasts: 12, every: 0.5, dmg: 18, splash: 4, near: 1.5, burnMorale: 1.5, ai: 1.4, color: '#c8dcff',
    least: 25, sounds: { wind: 'chargezap', loose: 'zap', land: 'thunder' }, desc: 'Lightning strikes again and again inside a wide circle. It harms all who stand in it; yours take half' },

  // The sorcerer
  rot: { name: 'Rot', kills: true, kind: 'strike', fx: ['dps', 'morale'], wide: 'spreads', aim: 'enemy', mana: 50, cd: 35, wind: 1.5, range: 80, men: 20, dps: 1.2, lasts: 20, morale: 0.5, every: 4, touch: 3, spreads: 3, ai: 1.2, color: '#5a7a3a',
    sounds: { wind: 'chargedread', loose: 'rot' }, desc: 'A sickness that passes to anyone standing close; yours take it half as hard' },
  doom: { name: 'Doom', kind: 'strike', fx: ['harm', 'morale'], muls: ['harm'], wide: 'spread', aim: 'enemy', mana: 75, cd: 70, wind: 2, range: 80, harm: 1.35, lasts: 25, morale: 5, ai: 1.4, color: '#a03030',
    sounds: { wind: 'chargedread', loose: 'dread', land: 'gasp' }, desc: 'Everything that harms one enemy regiment harms it more' },
  dread: { name: 'Dread', kind: 'break', fx: ['drain', 'morale'], wide: 'spread', aim: 'enemy', mana: 25, cd: 12, wind: 1, range: 80, drain: 4, lasts: 12, morale: 10, slow: 0.5, stiff: 1.6, ai: 0.9, color: '#9a6ad8',
    near: 40, above: 0, sounds: { loose: 'dread', land: 'curse' }, desc: 'Fear that eats an enemy regiment’s nerve: it slows, strikes half-heartedly, and in a fight soon breaks' },
  despair: { name: 'Despair', kind: 'break', draft: true, fx: ['loss'], muls: ['loss'], wide: 'spread', aim: 'enemy', mana: 80, cd: 90, wind: 3, range: 70, lasts: 20, loss: 2, ai: 1.3, color: '#6a3a9a',
    sounds: { wind: 'chargedread', loose: 'dread', land: 'drain' }, desc: 'Its nerve cannot recover, and every man it loses costs it twice' },
  snare: { name: 'Snare', kind: 'break', fx: ['lasts', 'morale'], wide: 'spread', aim: 'enemy', mana: 30, cd: 15, wind: 1, range: 80, lasts: 6, morale: 2, ai: 1, color: '#5a8a3a',
    near: 60, sounds: { loose: 'rustle', land: 'curse' }, desc: 'Holds an enemy regiment where it stands; a charge stops dead' },
  blind: { name: 'Blind', kind: 'break', fx: ['weak', 'morale'], muls: ['weak'], wide: 'spread', aim: 'enemy', mana: 55, cd: 45, wind: 1.5, range: 80, weak: 0.5, lasts: 15, morale: 4, ai: 1.3, color: '#9a90aa',
    sounds: { wind: 'chargedread', loose: 'drain' }, desc: 'Everything an enemy regiment’s men strike or shoot does half' },
  madness: { name: 'Madness', kind: 'break', great: true, fx: ['lasts', 'morale', 'shock'], wide: 'spread', aim: 'enemy', mana: 100, cd: 100, wind: 3, range: 70, lasts: 8, ally: 30, mill: 4, morale: 10, shock: 6, ai: 1.5, color: '#c03878',
    sounds: { wind: 'chargedread', loose: 'dread', land: 'mob' }, desc: 'A regiment locked with ours turns on its neighbour' },
};

// ---- the trees (specs/V3_5_SPELL_TREES.md rules 1 to 3) ----
export const FEAR_THIRD = false;   // Despair learnable (the creator to confirm)
export const TREES = {
  cleric: { healing: ['mend', 'renew', 'raise'], wards: ['shield', 'spellward', 'sanctuary'], blessings: ['vigour', 'zeal', 'hallowed'] },
  wizard: { fire: ['firebolt', 'fireball', 'flamewall'], frost: ['chill', 'icewall', 'blizzard'], earth: ['boulder', 'tremor', 'earthquake'], lightning: ['strike', 'chain', 'storm'] },
  sorcerer: { curses: ['wither', 'rot', 'doom'], fear: FEAR_THIRD ? ['dread', 'terror', 'despair'] : ['dread', 'terror'], control: ['snare', 'blind', 'madness'] },
};
// A spell's school, branch and tier (1 to 3), or null (the bolt; Despair while it is off).
export function placeOf(k) {
  for (const [school, branches] of Object.entries(TREES)) for (const [branch, list] of Object.entries(branches)) if (list.includes(k)) return { school, branch, tier: list.indexOf(k) + 1 };
  return null;
}
// Casting by himself (rule 16): which spells protect and which attack. The order within each is AUTO.order (under
// 'cheap' and 'dear' the protecting ones go in this list's order).
export const PLAIN = {
  protect: ['sanctuary', 'spellward', 'shield', 'hallowed', 'zeal', 'renew', 'mend', 'raise', 'vigour'],
  attack: ['earthquake', 'storm', 'blizzard', 'tremor', 'fireball', 'boulder', 'firebolt', 'flamewall', 'icewall', 'madness', 'despair', 'doom', 'blind', 'terror', 'rot', 'chain', 'dread', 'chill', 'snare', 'strike', 'wither'],
  inBlows: ['dread', 'terror', 'despair', 'snare', 'blind', 'madness'],   // fear and control: only at men already in blows
};
// How area damage lands (creator, 2026-11-29: not spread evenly). The same on average, but a man either is taken
// outright (share: the part of the damage dealt that way, as a chance of dying) or is hurt by a rolled amount, from
// low to high times the figure (skew > 1: more small than large; mean 1). A blow that would kill him anyway is not rolled.
export const ROLL = { share: 0.5, low: 0.3, high: 1.9, skew: 1.2857, beat: 4 };   // beat: s between a Blizzard's gusts
export const FLAME = { sear: 2, nerve: 0.6 };   // sear: s of its burning taken at once on first touching a Wall of flame; nerve: the share of full nerve above which a regiment crosses it
export const FIRE_WOOD = { hp: 6, secs: 20, near: 2 };

// ---- learning, and a spell's upgrade by use (the campaign: specs/V3_5 rules 4 to 12; world/spellbook.js) ----
export const LEARN = { top: 5, thirdAt: 4 };   // a pick at each level from 2 to top; a branch's third spell from thirdAt
export const UPG = { casts: [0, 15, 12, 6] };  // casts before a spell of tier 1, 2, 3 is ready for its form
// Each school's default path: its picks in order, levels 2 to 5. Every second wizard or sorcerer a side schools takes
// the other (alt), so that no strong spell is only ever the player's choice.
export const PATHS = {
  cleric: { main: ['shield', 'renew', 'raise', 'spellward'] },
  wizard: { main: ['fireball', 'strike', 'chain', 'storm'], alt: ['boulder', 'tremor', 'fireball', 'earthquake'] },
  sorcerer: { main: ['dread', 'snare', 'terror', 'blind'], alt: ['snare', 'blind', 'dread', 'madness'] },
};
// The form the path gives each spell (a plain Mage's three basics: Swift).
export const PATH_FORMS = {
  mend: 'swift', renew: 'potent', raise: 'potent', shield: 'wide', spellward: 'wide', sanctuary: 'potent', vigour: 'wide', zeal: 'potent', hallowed: 'wide',
  firebolt: 'swift', fireball: 'wide', flamewall: 'wide', chill: 'swift', icewall: 'potent', blizzard: 'wide', boulder: 'potent', tremor: 'wide', earthquake: 'potent', strike: 'potent', chain: 'wide', storm: 'potent',
  wither: 'swift', rot: 'wide', doom: 'potent', dread: 'swift', terror: 'potent', snare: 'swift', blind: 'potent', madness: 'potent', despair: 'potent',
};   // fire on a wooden wall, gate, tower or an engine: a second, how long, how near

// Casting by himself (plain), and the sandbox's hand.
export const AUTO = {
  full: 0.9,         // plain: he casts only with at least this share of manaMax
  rotClear: 45,      // m: left alone he puts no Rot on a regiment with one of his own this near: it passes on for 20 s
  close: 15,         // plain: an ally with a foe this near (m) is threatened
  hurt: 3,           // plain: an ally hit in the last this many s is threatened
  bowshot: 85,       // m: he casts at no enemy that hasn't come within an archer's shot of our line
  mendHurt: 0.25,    // plain: Mend only when this share of a regiment's living men are below half their health
  quick: 1,          // plain, when pressed: only spells that wind up in this many s or less
  horse: 100,        // m: horse coming at him from this near press him (as does any enemy within MAGE.near)
  hand: 4,           // the sandbox's hand: seconds between its cast orders (a player's pace)
  // The order he takes his spells in (specs/V3_5 rule 16; the orchestrator's ruling of 2026-11-29): 'turns' (the one
  // he has gone longest without, the dearest of those not cast yet, waiting for the mana if need be). 'cheap' and 'dear'
  // are kept to measure against: both left most of a mage's spells uncast for a whole long fight.
  order: 'turns',
  // He lets his mana build (creator, 2026-11-29): a small spell (this much mana or less) never takes the bar below what
  // his dearest spell costs, counted as at most this share of the bar, except to save a regiment about to break or die.
  small: 40,
  reserve: 0.6,
  save: { nerve: 0.3, men: 0.4 },   // about to break (nerve under this share of its top) or to die (men under this share)
};

// The forms a spell can take (a preview of V3-5's upgrades). effect: damage, healing, morale and the rest; area: size of
// the burst; spread: m round the target regiment that others are touched too.
export const FORMS = {
  plain: { name: 'Plain', effect: 1, mana: 1, cd: 1, area: 1, spread: 0 },
  potent: { name: 'Potent', effect: 1.6, mana: 1.5, cd: 1, area: 1, spread: 0, cdCapped: 1.5 },   // (cdCapped: a spell already at the whole bar is slower instead of dearer)
  wide: { name: 'Wide', effect: 0.7, mana: 1, cd: 1, area: 1.6, spread: 25 },
  swift: { name: 'Swift', effect: 0.85, mana: 0.65, cd: 0.6, area: 1, spread: 0 },
};

// Settings the sandbox swaps (Battle.magic); live is the game's.
//   power: every spell's damage, healing, morale effect and men raised; bolt: the bolt's damage; refill: how fast mana
//   comes back; cool: every spell's cooldown; auto: casting by himself ('off', 'plain', 'free': the sandbox's ceiling);
//   form. each (sandbox only): { spell: strength } on top of power, for one spell. general and blueHand (sandbox only): the hand (ai.js castHand) casts for red, and for blue, on top of their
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
// Who knows what (creator's school rule; V3-2 rule 6, V3-5). An unschooled mage knows the bolt and the three basics. A
// schooled one knows the bolt, his school's own basic and spells of its tree, and neither of the other basics. spells:
// what a sandbox mage of the school knows until its boxes are ticked otherwise; look: his robe (assets/models.glb).
export const SCHOOLS = {
  // glyph, mark and field: what a far-off school reads by (its banner's field and glyph, the mark before its name)
  mage: { name: 'Mage', spells: ['firebolt', 'mend', 'wither'], look: 'mage_wizard' },
  cleric: { name: 'Cleric', spells: ['shield', 'mend', 'raise'], look: 'mage_cleric', glyph: '☀', mark: '#b8860b', field: '#f4ecd6', ink: '#b8860b' },
  wizard: { name: 'Wizard', spells: ['firebolt', 'fireball'], look: 'mage_wizard', glyph: '★', mark: '#2f55b8', field: '#16245c', ink: '#bfe0ff' },
  sorcerer: { name: 'Sorcerer', spells: ['wither', 'terror'], look: 'mage_sorcerer', glyph: '◉', mark: '#6a3a8a', field: '#120c18', ink: '#b77ae0' },
};
// Every spell a school's mage can be given in the sandbox (Despair too, to try while it is off).
export const schoolSpells = school => (TREES[school] ? [...Object.values(TREES[school]).flat(), ...(school === 'sorcerer' && !FEAR_THIRD ? ['despair'] : [])] : SCHOOLS.mage.spells);
// Each spell's colour, for what draws it.
export const SPELL_COLORS = Object.fromEntries(Object.entries(SPELLS).map(([k, S]) => [k, S.color]));
// No spell's morale takes a regiment below this share of its top (rule 33).
export const FEAR_FLOOR = SPELLS.terror.floor;
// What the mage's own type needs of the bolt (battle.js TYPES.mage).
export const BOLT_TYPE = { range: Math.round(SPELLS.bolt.range * REACH), reload: SPELLS.bolt.cd };

// A spell's numbers after the setting and its form. Nothing else reads SPELLS. The bolt takes only the bolt dial.
export function spellNumbers(magic, k) {
  const base = SPELLS[k], S = { ...base, key: k, base: base.mana, range: Math.round(base.range * REACH) };
  const own = magic.each?.[k] ?? 1, power = magic.power * own;
  if (k === 'bolt') { S.dmg *= magic.bolt * own; return S; }
  const F = FORMS[magic.form] || FORMS.plain, E = power * F.effect;
  S.mana = Math.min(MAGE.mana, S.mana * F.mana);   // (never more than the whole bar, or it could never be cast)
  S.cd *= F.cd * magic.cool * (F.cdCapped && base.mana >= MAGE.mana ? F.cdCapped : 1);
  S.spread = F.spread;
  if (S.area) S.area *= F.area;
  const muls = S.muls || [], counts = ['men', 'jumps', 'spreads'];
  for (const f of S.fx || []) {
    if (!S[f]) continue;
    S[f] = muls.includes(f) ? Math.max(0.2, Math.min(3, 1 + (S[f] - 1) * E)) : S[f] * E;
    if (counts.includes(f)) S[f] = Math.max(1, Math.round(S[f]));
  }
  // Wide widens the row's own thing: the circle (above), the regiments round it (spread), or a length or a count.
  if (F.area > 1 && S.wide === 'length') S.length *= F.area;
  if (F.area > 1 && counts.includes(S.wide)) S[S.wide] = Math.max(1, Math.round(S[S.wide] * F.area));
  if (k === 'shield') S.cut = Math.max(0.4, S.cut);
  if (S.blow) S.blow = Math.min(0.9, S.blow);   // (no form lets one Terror rout a regiment whose nerve is whole)
  // A spell that already kills all it catches would gain nothing from more strength alone: above 1 the dial also widens
  // what it catches, its circle by the square root of the dial, or its men in proportion.
  if (power > 1 && base.kills) {
    if (S.area) S.area *= Math.sqrt(power); else if (S.men) S.men = Math.round(S.men * power);
    if (base === SPELLS.storm) S.every /= power;   // (it kills by its strikes: a wider storm strikes as often over each yard)
  }
  // (stronger forms strengthen Terror's falter, never its floor; weaker ones let the target keep more nerve)
  if (S.floor) S.floor = Math.min(0.9, S.floor / Math.min(1, E));
  return S;
}
