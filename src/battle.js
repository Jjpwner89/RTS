// Battle simulation: regiments of individual soldiers, melee, arrows and morale;
// walls that soldiers stand on and attackers must breach; siege engines; captains.
// No rendering here; view.js and siegeview.js draw whatever this state holds.
import { rng } from './noise.js';
import { HALF, HOMES } from './terrain.js';
import { audio } from './audio.js';
import { Walls, toSegment } from './walls.js';
import { Nav } from './nav.js';
import { FILE_PASS, filePass, passingSlot } from './filepass.js';
import { walkSpeed } from './pace.js';
import { MAGE, BOLT_TYPE, GIANT } from './spells.js';
import { GIANTS, giantTakes } from './giant.js';
import { MAGIC } from './magic.js';
import { TREE_MAGIC } from './spelltrees.js';
import { RIDE_T, presenceEffects } from './world/ridet.js';
import { SUCCESSION_T } from './world/people.js';
import { lordTraitName } from './world/lordt.js';
import { HONOUR_T, reachesKind } from './world/honourst.js';

// role: what the unit is for, shown on its card. kit: goods each man needs to be raised
// (the Realm side decides where they come from). gold: the price per man for hired and
// household troops, who cost no villagers. engine: a siege engine worked by the regiment.
// look: the model (and banner icon) to borrow when the unit has none of its own; dress: what a drilled kind wears
// over that model's armour, so it reads apart from the levies who wear it (models.js unitLook).
export const TYPES = {
  spear: { key: 'spear', armour: 'none', name: 'Spearmen', role: 'Hold the line and stop horse from the front. 30% more likely to hit mounted targets.', count: 80, files: 20, spacing: 1.6, speed: 3.0, hp: 12, atk: 3, def: 5, dmg: 4, reach: 2.4, cooldown: 1.4, morale: 65, shield: true, vsMounted: 0.3, braces: true,
    kit: { spears: 1, shields: 1 } },
  sword: { key: 'sword', armour: 'none', name: 'Swordsmen', role: 'Win the melee against other foot', count: 72, files: 18, spacing: 1.5, speed: 3.3, hp: 12, atk: 6, def: 3, dmg: 5, reach: 1.8, cooldown: 1.1, morale: 70, shield: true,
    kit: { swords: 1, shields: 1 } },
  archer: { key: 'archer', armour: 'none', name: 'Archers', role: 'Loose fast at range; weak against armour', count: 60, files: 20, spacing: 1.7, speed: 3.3, hp: 8, atk: 2, def: 1, dmg: 3, reach: 1.6, cooldown: 1.3, morale: 50, range: 85, reload: 4.5, arrowDmg: 5, quiver: 24,
    kit: { bows: 1, arrows: 10 } },
  crossbow: { key: 'crossbow', armour: 'none', name: 'Crossbowmen', role: 'Slow, heavy bolts that punch through armour', count: 60, files: 20, spacing: 1.7, speed: 3.0, hp: 10, atk: 2, def: 3, dmg: 3, reach: 1.6, cooldown: 1.3, morale: 55, range: 100, reload: 8, arrowDmg: 9, pierce: 0.7, quiver: 16, look: 'archer',
    kit: { crossbows: 1, bolts: 10 } },
  lightcav: { key: 'lightcav', armour: 'none', name: 'Light cavalry', role: 'Fast: flank, chase routers, hunt archers and engines', count: 40, files: 20, spacing: 2.4, depth: 3.2, speed: 9.5, hp: 14, atk: 4, def: 2, dmg: 4, reach: 2.3, cooldown: 1.2, morale: 60, mounted: true, charge: true, chargeMul: 1.5, look: 'cav',
    kit: { horses: 1, spears: 1 } },
  cav: { key: 'cav', armour: 'mail', name: 'Heavy cavalry', role: 'Charge into flanks and rear; avoid braced spears', count: 40, files: 20, spacing: 2.6, depth: 3.4, speed: 7.5, hp: 20, atk: 5, def: 4, dmg: 5, reach: 2.4, cooldown: 1.3, morale: 70, mounted: true, charge: true,
    kit: { horses: 1, mail: 1, swords: 1, shields: 1 } },
  maa: { key: 'maa', armour: 'mail', name: 'Men-at-arms', role: 'Armoured foot: storm walls, anchor the line', count: 60, files: 15, spacing: 1.5, speed: 2.8, hp: 18, atk: 6, def: 6, dmg: 6, reach: 2.0, cooldown: 1.3, morale: 85, shield: true, look: 'sword',
    kit: { mail: 1, swords: 1, shields: 1 } },
  knight: { key: 'knight', armour: 'plate', name: 'Knights', role: 'Elite: the charge that breaks armies', count: 24, files: 12, spacing: 2.6, depth: 3.4, speed: 7.0, hp: 30, atk: 8, def: 7, dmg: 7, reach: 2.5, cooldown: 1.2, morale: 95, mounted: true, charge: true, chargeMul: 2.5, shield: true, look: 'cav',
    kit: { horses: 1, armour: 1, lances: 1, swords: 1, shields: 1 } },
  // Drilled at a barracks from veterans (economy.js DRILLED), from the rank of Lord: serjeants
  // are spearmen in mail who hold where levies break; yeomen shoot further and harder than
  // levy bowmen. Earned, not raised: only men who have fought may drill (creator, 2026-11-22).
  serjeant: { key: 'serjeant', armour: 'mail', dress: 'tabard', name: 'Serjeants', role: 'Drilled spearmen who hold where levies break. 30% more likely to hit mounted targets.', count: 60, files: 15, spacing: 1.6, speed: 3.0, hp: 15, atk: 5, def: 6, dmg: 5, reach: 2.4, cooldown: 1.3, morale: 80, shield: true, vsMounted: 0.3, braces: true, look: 'spear',
    kit: { spears: 1, shields: 1, mail: 1 } },
  yeoman: { key: 'yeoman', armour: 'leather', dress: 'yeoman', name: 'Yeoman archers', role: 'Drilled archers: shoot further, faster and harder than levies', count: 60, files: 20, spacing: 1.7, speed: 3.3, hp: 10, atk: 3, def: 2, dmg: 3.5, reach: 1.6, cooldown: 1.3, morale: 65, range: 100, reload: 3.8, arrowDmg: 6, quiver: 30, look: 'archer',
    kit: { bows: 1, arrows: 12, leatherarmour: 1 } },
  // Villagers with spears and no armour: what a free village can turn out.
  militia: { key: 'militia', armour: 'none', name: 'Militia', role: 'Cheap spears; break easily', count: 40, files: 14, spacing: 1.6, speed: 3.2, hp: 10, atk: 3, def: 3, dmg: 3.5, reach: 2.3, cooldown: 1.4, morale: 45, braces: true,
    kit: { spears: 1 } },
  bandit: { key: 'bandit', armour: 'none', name: 'Bandits', role: 'Raiders', count: 20, files: 10, spacing: 1.7, speed: 3.5, hp: 10, atk: 4, def: 2, dmg: 4, reach: 1.9, cooldown: 1.2, morale: 40 },
  // A village's whole people called out when it is attacked (economy.js muster): axes,
  // flails and pitchforks, no armour and no drill. Weaker than any levy and quick to break.
  folk: { key: 'folk', armour: 'none', name: 'Village militia', role: 'Everyone called out: improvised weapons, no armour, break easily', count: 40, files: 14, spacing: 1.7, speed: 3.2, hp: 9, atk: 2, def: 2, dmg: 3, reach: 1.8, cooldown: 1.4, morale: 35, militia: true, value: 0.35, look: 'militia' },
  // Hired and household troops: paid in gold, no villagers. Mercenaries lose heart quickly when a fight goes badly.
  sellsword: { key: 'sellsword', armour: 'leather', name: 'Sellswords', role: 'Hired swordsmen with shields, in leather: good fighters, quick to quit', count: 60, files: 15, spacing: 1.5, speed: 3.3, hp: 14, atk: 6, def: 4, dmg: 5, reach: 1.9, cooldown: 1.1, morale: 60, shield: true, merc: true, gold: 6, look: 'sword' },
  hiredxbow: { key: 'hiredxbow', armour: 'leather', name: 'Hired crossbows', role: 'Hired crossbowmen behind big shields', count: 50, files: 17, spacing: 1.7, speed: 2.9, hp: 11, atk: 2, def: 4, dmg: 3, reach: 1.6, cooldown: 1.3, morale: 50, range: 105, reload: 7.5, arrowDmg: 9, pierce: 0.7, quiver: 16, shield: true, merc: true, gold: 8, look: 'crossbow' },
  // The dearer and cheaper ends of the hiring market (Orchestrator, 2026-11-23: from hired bandits to knights): an outlaw
  // band that runs first, free companions in plate, and lances of hired knights.
  hiredband: { key: 'hiredband', armour: 'none', name: 'Hired bandits', role: 'Cut-throats for hire: cheap, quick, first to run', count: 50, files: 12, spacing: 1.7, speed: 3.5, hp: 10, atk: 4, def: 2, dmg: 4, reach: 1.9, cooldown: 1.2, morale: 35, merc: true, gold: 3, look: 'bandit' },
  hiredmaa: { key: 'hiredmaa', armour: 'plate', name: 'Free companions', role: 'Hired men-at-arms in plate with shields: steady, and dear', count: 40, files: 12, spacing: 1.5, speed: 2.8, hp: 18, atk: 6, def: 6, dmg: 6, reach: 2.0, cooldown: 1.3, morale: 75, shield: true, merc: true, gold: 12, look: 'maa' },
  hiredlance: { key: 'hiredlance', armour: 'plate', name: 'Mercenary lances', role: 'Hired knights in plate: a charge bought with gold', count: 24, files: 12, spacing: 2.6, depth: 3.4, speed: 7.0, hp: 30, atk: 8, def: 7, dmg: 7, reach: 2.5, cooldown: 1.2, morale: 85, mounted: true, charge: true, chargeMul: 2.5, shield: true, merc: true, gold: 25, look: 'knight' },
  northhire: { key: 'northhire', armour: 'mail', name: 'Fjord free axes', role: 'Northern mercenary foot in leather and mail. Their long axes break shields.', count: 40, files: 12, spacing: 1.7, speed: 3.2, hp: 16, atk: 6, def: 3, dmg: 7, reach: 2.1, cooldown: 1.4, morale: 68, shieldbreak: true, merc: true, gold: 12, look: 'axeman' },
  // Norrhold, the north's own host for Part 2 (norrhold: true; not raised in the south).
  // Axemen with long two-handed axes and no shields, who break shield walls; javelin men
  // who throw a few heavy javelins at close range and then fight; and war dogs, fast and
  // savage, that unsettle men and run down the broken.
  axeman: { key: 'axeman', armour: 'mail', name: 'Norrhold axemen', role: 'Long axes that break shield walls; no shields of their own', count: 60, files: 15, spacing: 1.7, speed: 3.3, hp: 17, atk: 6, def: 3, dmg: 7, reach: 2.1, cooldown: 1.4, morale: 80, shieldbreak: true, norrhold: true, look: 'sword',
    kit: { axes: 1 } },
  javelin: { key: 'javelin', armour: 'none', name: 'Norrhold javelin men', role: 'A few heavy javelins at close range, then spears', count: 50, files: 17, spacing: 1.7, speed: 3.6, hp: 10, atk: 3, def: 2, dmg: 3.5, reach: 2.2, cooldown: 1.3, morale: 60, range: 38, reload: 3, arrowDmg: 8, pierce: 0.4, quiver: 4, javelin: true, norrhold: true, look: 'militia',
    kit: { javelins: 4, spears: 1 } },
  wardog: { key: 'wardog', armour: 'none', name: 'War dogs', role: 'Fast and savage: unsettle men, run down the broken', count: 24, files: 12, spacing: 1.5, depth: 1.6, speed: 8, hp: 8, atk: 5, def: 1, dmg: 3, reach: 1.4, cooldown: 0.9, morale: 50, dog: true, norrhold: true, look: 'bandit',
    kit: { dogs: 1 } },
  household: { key: 'household', armour: 'mail', name: 'Household guard', role: "The lord's own men: steady and well armed", count: 30, files: 15, spacing: 1.5, speed: 3.2, hp: 16, atk: 7, def: 5, dmg: 6, reach: 1.9, cooldown: 1.1, morale: 95, shield: true, retinue: true, gold: 10, look: 'maa' },
  // A mage: a regiment of one (magic.js). He bolts as an archer shoots, never runs out, has no nerve of his own, and
  // is mobbed as a lone man (specs/V3_3_SPELLS.md). `lone`: TUNING crowd doesn't apply to him.
  mage: { key: 'mage', armour: 'none', name: 'Mage', role: 'Bolts and spells at range; weak in melee and to a charge', count: 1, files: 1, spacing: 2, speed: 3.0, hp: MAGE.hp, atk: 3, def: 1, dmg: 3, reach: 1.8, cooldown: 1.4, morale: 100, ...BOLT_TYPE, mage: true, person: true, lone: true, look: 'mage_wizard' },
  // A mage raised to lord rides (specs/V3_2_THE_MAGE.md rule 17): the same, on a horse, quicker and harder to kill. His
  // look is set on the man (his school's, mounted).
  magelord: { key: 'magelord', armour: 'none', name: 'Mage', role: 'A mage on horseback: bolts and spells; spears and light horse can still take him', count: 1, files: 1, spacing: 2.6, depth: 3.4, speed: 7, hp: MAGE.hp + 25, atk: 3, def: 1, dmg: 3, reach: 2.3, cooldown: 1.4, morale: 100, ...BOLT_TYPE, mage: true, person: true, lone: true, mounted: true, look: 'mage_wizard_horse' },
  // A lord, a captain or a kinsman standing on the field on his own (addRiderHero): one mounted man, strong in a fight and
  // easy to lose in a crowd (`lone`: mobbed like a mage). He has no spell and no order of his own to give: what he adds to
  // the men near him is passive (world/ridet.js presenceEffects). His hit points and blows are set from the person.
  hero: { key: 'hero', armour: 'plate', name: 'Hero', role: 'A lord or captain on his own: strong in a fight, and steadies the regiments near him', count: 1, files: 1, spacing: 2.6, depth: 3.4, speed: 7.0, hp: 40, atk: 8, def: 7, dmg: 7, reach: 2.5, cooldown: 1.2, morale: 100, mounted: true, hero: true, person: true, lone: true, look: 'lord' },
  // A frost giant: a regiment of one, like the mage (giant.js; specs/V3_6 Part A). A living siege engine: dmg 0 because
  // he never strikes as a man does; giant.js sweeps the men in front of him and batters gates. `radius`: his body.
  giant: { key: 'giant', armour: 'none', name: 'Frost giant', role: 'Batters gates and timber walls; sweeps men aside; spears and stones bring him down', count: 1, files: 1, spacing: 4, depth: 4, speed: GIANT.speed, hp: GIANT.hp, atk: 5, def: 2, dmg: 0, reach: GIANT.reach, cooldown: GIANT.swing, morale: 100, lone: true, giant: true, big: true, siege: true, norrhold: true, radius: GIANT.radius, tall: GIANT.tall, body: GIANT.body, look: 'frostgiant' },
  // Siege engines: the regiment is its crew; the engine goes where they push it.
  ladder: { key: 'ladder', armour: 'none', name: 'Ladder men', role: 'Raise ladders against a wall, then climb', count: 12, files: 6, spacing: 1.7, speed: 2.9, hp: 9, atk: 3, def: 1, dmg: 3, reach: 1.8, cooldown: 1.3, morale: 45, look: 'militia',
    engine: { kind: 'ladder', per: 4, raise: 4 }, cost: { planks: 3 } },
  ram: { key: 'ram', armour: 'none', name: 'Battering ram', role: 'Breaks gates; the roof keeps off arrows', count: 10, files: 2, spacing: 2.8, depth: 1.1, engineLen: 0.6, speed: 1.6, hp: 10, atk: 2, def: 2, dmg: 3, reach: 1.8, cooldown: 1.4, morale: 55, look: 'militia',
    engine: { kind: 'ram', hp: 700, dmg: 110, reload: 3.2, roof: 0.25 }, cost: { wood: 30, planks: 10, iron: 2 } },
  mangonel: { key: 'mangonel', armour: 'none', name: 'Mangonel', role: 'Throws stones at walls, towers and packed men', count: 8, files: 4, spacing: 1.7, engineLen: 3.5, speed: 1.3, hp: 9, atk: 2, def: 1, dmg: 3, reach: 1.6, cooldown: 1.4, morale: 45, look: 'militia',
    engine: { kind: 'mangonel', hp: 320, range: 150, min: 25, reload: 9, dmg: 120, splash: 2.8, sdmg: 14, setup: 3, spread: 0.022 }, cost: { planks: 25, string: 6, iron: 2 } },
  trebuchet: { key: 'trebuchet', armour: 'none', name: 'Trebuchet', role: 'Long range; smashes stone walls; must set up', count: 12, files: 4, spacing: 1.7, engineLen: 6, speed: 0.9, hp: 9, atk: 2, def: 1, dmg: 3, reach: 1.6, cooldown: 1.4, morale: 45, look: 'militia',
    engine: { kind: 'trebuchet', hp: 480, range: 250, min: 60, reload: 15, dmg: 340, splash: 3.6, sdmg: 20, setup: 12, spread: 0.014 }, cost: { wood: 40, planks: 40, string: 10, iron: 6 } },
};

// Armour is worn by the regiment, apart from its type: the type sets the weapon, attack and
// nerve; the armour sets protection. def is added to the type's defence in melee; arrows is
// the share of arrows that still wound (bolts and javelins go through some of what is left);
// pace and tire slow and weary the men who wear it. A type's numbers are for its usual armour
// (armour on the type: what its kit holds, as economy.js baseArmour), so only a change from
// that moves its melee, pace and wind. kit: the good each man wears out of the racks.
export const ARMOUR = {
  none:    { name: 'No armour', def: 0, arrows: 0.9,  pace: 1,    tire: 1,    kit: {} },
  leather: { name: 'Leather',   def: 1, arrows: 0.75, pace: 1,    tire: 1.05, kit: { leatherarmour: 1 } },
  mail:    { name: 'Mail',      def: 2, arrows: 0.55, pace: 0.95, tire: 1.15, kit: { mail: 1 } },
  plate:   { name: 'Plate',     def: 4, arrows: 0.38, pace: 0.9,  tire: 1.3,  kit: { armour: 1 } },
};
export const ARMOURS = Object.keys(ARMOUR);
// Shields: the types that carry one now (shield on the type) may go with or without.
// In front they turn blows and most arrows; from the flank or rear they do nothing.
export const GUARD_ARMS = {
  sword: { name: 'Sword and shield', troop: 'household' },
  spear: { name: 'Spear and shield', troop: 'serjeant' },
  archer: { name: 'War bow', troop: 'yeoman' },
  knight: { name: 'Mounted lance', troop: 'knight' },
};

export function guardProfile(weapon) {
  const guard = TYPES.household;
  if (!weapon || weapon === 'sword') return guard;
  const role = TYPES[GUARD_ARMS[weapon].troop];
  return { ...role, key: guard.key, name: guard.name, gold: guard.gold, hp: guard.hp,
    morale: guard.morale, count: guard.count, retinue: true, armour: guard.armour };
}

export const canShield = key => !!TYPES[key]?.shield;

// A regiment's armour and shield, read live so a refit tells at once (r.armour, r.shield;
// missing means the type's usual). Its defence, arrow guard and the pace and wind it costs
// are measured against the armour the type's numbers were set for.
const wornBy = r => ARMOUR[r.armour] || ARMOUR[r.T.armour] || ARMOUR.none;
const usual = T => ARMOUR[T.armour] || ARMOUR.none;
export const hasShield = r => r.shield !== false && !!r.T.shield;
export const defOf = r => r.T.def + wornBy(r).def - usual(r.T).def;
export const arrowGuard = r => wornBy(r).arrows;
const kitPace = r => wornBy(r).pace / usual(r.T).pace;
const kitTire = r => wornBy(r).tire / usual(r.T).tire;

// How much stronger (above 1) or weaker a regiment is for its armour and shield than its
// type usually is, for fights nobody watches: about 8% a point of defence, 10% a shield.
// Contract kit is issued by the company, including when loading a previously hired band.
export const regimentArmour=(T,requested)=>T?.merc?T.armour:requested??T?.armour??'none';
export function armourValue(key, armour, shield) {
  const T = TYPES[key];
  if (!T) return 1;
  const A = ARMOUR[regimentArmour(T,armour)] || usual(T), base = usual(T);
  const off = T.shield && shield === false ? 1 : 0;
  return Math.max(0.5, 1 + (A.def - base.def) * 0.08 + (base.arrows - A.arrows) * 0.15 - off * 0.1);
}

// Which model each unit borrows until it has its own, in order of preference.
export function lookChain(key) {
  // A frost giant falls back to a man drawn at GIANT.scale (view.js) if his own model is missing (specs/V3_6 rule 14).
  if (key === 'giant' || key === 'frostgiant') return [...(key === 'giant' ? ['giant'] : []), 'frostgiant', 'axeman'];
  const chain = [key];
  let T = TYPES[key];
  if (key === 'captain') return ['captain', 'knight', 'cav'];
  if (key === 'lord') return ['lord', 'captain', 'knight', 'cav'];
  if (key === 'lady') return ['lady', 'lord', 'captain', 'knight', 'cav'];
  while (T?.look && !chain.includes(T.look)) { chain.push(T.look); T = TYPES[T.look]; }
  return chain;
}

// How hard a fight is, in a few dials. F is the game (the creator's pick of 2026-11-23, "F it is!"); the other settings
// tried on the way are gone (creator, 2026-11-30).
//   defStep: hit chance a point of attack over defence is worth.
//   soak: the share of a blow's damage each point of the armour worn turns aside (leather 1, mail 2, plate 4 points).
//   dmg: every blow's damage in melee; arrow: every arrow's, bolt's and javelin's (a missile's own dial, so slowing the
//   melee need not slow the shooting).
//   room: spacing between files and ranks, times the type's own.
//   crowd: most men who may go for one foe at once, so a front stays a front and doesn't mob.
//   rank: how many ranks fight when lines meet (one fewer for men with a short reach: swords fight from the front rank,
//   spears over a second's shoulders); the rest keep their places in their files close behind, step up into gaps and
//   never stand off. The men of the end `wrap` files of a line still go for a foe, so a line that overlaps the enemy's
//   wraps its flank. A big regiment onto a small band is not held to this: it still closes round it (`swarm`, with the
//   `crowd` cap).
//   shock: how hard a regiment breaking shakes the ones beside it, and breakAt: the share of an army still standing
//   under which, if the foe has clearly more, the whole army breaks at once.
export const TUNING = {
  F: { key: 'F', name: 'The game', defStep: 0.065, soak: 0.09, dmg: 0.5, arrow: 1, rank: 2, wrap: 1, room: 1.12, crowd: 2, shock: 0.5, breakAt: 0.4 },
};

// Formations: spacing and depth multiply the unit's own; the rest change the fight.
// What one man of a kind is worth in a fight, against a spearman's 1: the strength the world
// reckons with (economy.js power) and a village militia weighs its chances by (checkHeart).
const VALUE = { spear: 1, sword: 1.25, archer: 0.9, cav: 2.2, militia: 0.7, bandit: 0.7,
  crossbow: 1.1, lightcav: 1.6, heavycav: 2.6, maa: 1.5, knight: 3.2,
  // hired companies, by the men they copy (a sellsword is a swordsman with more hit points and defence; the hired
  // ones keep less nerve than your own)
  hiredband: 0.65, sellsword: 1.3, hiredxbow: 1.15, hiredmaa: 1.45, northhire: 1.45, hiredlance: 3.1,
  mage: MAGE.worth, giant: GIANT.worth };
export const value = key => TYPES[key]?.value ?? VALUE[key] ?? 1;

// A unit list's rows as the battle seats them: giants come as `count` regiments of one (specs/V3_6 rule 1).
export const seated = units => units.flatMap(u => (TYPES[u.key]?.giant && u.count > 1 ? Array.from({ length: u.count }, () => ({ ...u, count: 1 })) : [u]));
// Whether what is left of a unit is still a unit: a company of under three men is not, one giant is.
export const manned = u => u.count >= (TYPES[u.key]?.giant ? 1 : 3);
// Seated survivors back as one row a kind: a side's giants are counted together.
export const gathered = units => units.reduce((out, u) => {
  const o = TYPES[u.key]?.giant && out.find(x => x.key === u.key && x.name?.replace(/ \d+$/, '') === u.name?.replace(/ \d+$/, ''));
  if (o) o.count += u.count; else out.push(TYPES[u.key]?.giant ? { ...u } : u);
  return out;
}, []);

// Swarming a smaller band (Battle.swarmFoe): its front under `narrower` of the regiment's;
// once in blows or within `near` m (plus half its front); men go up to `reach` m for a foe (`band` m for a band
// still standing, so a big regiment keeps its ranks and doesn't converge on a few men and pop out when they fall;
// `reach` is for a routing foe, who is run down), counting each mate already on one as `crowd` m further off.
const SWARM = { narrower: 0.6, near: 30, reach: 40, band: 40, crowd: 3 };
// A wooden wall takes this share of the damage men hacking at it deal (a palisade went down in seconds under a few
// regiments: creator, 2026-11-22).
const WOOD_HACK = 0.6;
// A chase gives up once nobody is within SWARM.reach of a router for `lost` s, or after `most` s.
const CHASE = { lost: 3, most: 30 };

// How many files a regiment of `count` men of type T stands in.
export const filesFor = (T, count) => count > T.count ? Math.min(count, Math.max(T.files, Math.round(Math.sqrt(count * T.files * T.files / T.count))))
  : Math.min(T.files, Math.max(T.engine ? 1 : 4, Math.ceil(count / 2)));

export const FORMATIONS = {
  line: { name: 'Line', key: 'n', spacing: 1, depth: 1, speed: 1, def: 0, morale: 1 },
  tight: { name: 'Tight', key: 't', spacing: 0.78, depth: 0.85, speed: 0.85, def: 0.08, morale: 0.8, desc: 'Shoulder to shoulder: harder to break, slower, an easy target for arrows' },
  loose: { name: 'Loose', key: 'l', spacing: 1.75, depth: 1.5, speed: 1.1, def: -0.05, morale: 1.1, desc: 'Spread out: arrows and stones find fewer men' },
  wedge: { name: 'Wedge', key: 'v', spacing: 1, depth: 0.9, speed: 1, def: -0.03, morale: 1, charge: 1.35, desc: 'A point that drives into the enemy line: a stronger charge' },
  square: { name: 'Schiltron', key: 'x', spacing: 1.05, depth: 1, speed: 0.35, def: 0.04, morale: 0.75, desc: 'A ring facing out: no flanks to turn, spears braced all round' },
};

// Each side deploys this line; the scale setting stacks extra lines behind it.
const MAX_LINE = 360;   // metres: the widest a line of regiments gets before an order makes a second line (orderMove)
const LAYOUT = [
  ['spear', -70, 0], ['maa', -35, 0], ['spear', 0, 0], ['sword', 35, 0], ['spear', 70, 0],
  ['archer', -30, -22], ['crossbow', 30, -22],
  ['cav', -120, -10], ['knight', 120, -10], ['lightcav', -165, -24], ['lightcav', 165, -24],
];
// A Norrhold host: axemen in the line, javelin men in front, dogs on the wings.
const NORRHOLD = [
  ['axeman', -70, 0], ['axeman', -25, 0], ['spear', 20, 0], ['axeman', 65, 0], ['axeman', 0, -24],
  ['javelin', -45, 14], ['javelin', 45, 14], ['archer', -40, -22], ['archer', 40, -22],
  ['wardog', -120, -6], ['wardog', 120, -6], ['lightcav', -160, -20], ['lightcav', 160, -20],
];

// A line attack order from more than `from` regiments is spread along the enemy within `near` metres of the one
// clicked (orderPlayerAttack).
export const LINE_ATTACK = { from: 3, near: 80 };
// The most men who may go for one man of this kind at once: a lone man is mobbed (specs/V3_3 rule 4, V3_6 rule 3).
const capOn = (T, crowd) => (T.lone ? (T.giant ? GIANT.mobbed : MAGE.mobbed) : crowd);
const CELL = 4, GSPAN = HALF + 60, GN = Math.ceil(GSPAN * 2 / CELL), CLIMB = { tower: 2, gate: 2, ladder: 3.5 }, POUR_REACH = 3.9;
const ORDINAL = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

export const angleDiff = (a, b) => {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
const turnToward = (a, b, maxStep) => {
  const d = angleDiff(b, a);
  return Math.abs(d) <= maxStep ? b : a + Math.sign(d) * maxStep;
};
const live = s => s.alive && !s.gone;

// sight: how far anyone sees (metres), where the weather limits it.
export const WEATHER = {
  clear: { name: 'Clear' },
  rain: { name: 'Rain', say: 'Rain: bows fall short and miss more, and the ground is heavy for horses.' },
  fog: { name: 'Fog', sight: 70, say: 'Fog: nobody can see more than 70 m.' },
  night: { name: 'Night', sight: 45, say: 'Night: nobody sees beyond 45 m, and bows miss more in the dark.' },
};
const MINE_WORK = 9000, COUNTER_WORK = 1500;   // man-seconds to dig a mine, and to break into one

// The ground's height, cached on a 1 m grid and blended between points: the terrain's
// own function is noise and costs too much to call for every soldier every step.
function cachedHeight(heightAt) {
  if (heightAt.cached) return heightAt;
  const SPAN = HALF + 60, N = SPAN * 2 + 1, grid = new Float32Array(N * N).fill(NaN);
  const at = (i, j) => {
    const k = j * N + i;
    let v = grid[k];
    if (v !== v) v = grid[k] = heightAt(i - SPAN, j - SPAN);
    return v;
  };
  const f = (x, z) => {
    const fx = x + SPAN, fz = z + SPAN;
    if (fx < 0 || fz < 0 || fx >= N - 1 || fz >= N - 1) return heightAt(x, z);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
  f.cached = true;
  f.raw = heightAt;
  return f;
}

// What a person's Champion honours (reach: himself) do to him: hit points, blows and damage taken, the nerve of enemies beside
// him, and a double blow on enemy lords and captains. 1 for each where he has none.
export function selfOf(effects) {
  const S = { hp: 1, dmg: 1, take: 1, fear: null, duel: 1, footRecovery: 1 };
  for (const e of effects || []) {
    if (!e.honour || e.reach !== 'self') continue;
    if (e.key === 'hardy') S.hp *= e.n;
    else if (e.key === 'heavy') { S.dmg *= e.n; S.heavy = true; }
    else if (e.key === 'mail') S.take *= e.n;
    else if (e.key === 'fearsome') S.fear = { rate: e.n, m: e.n2 };
    else if (e.key === 'duelist') S.duel = e.n;
    else if (e.key === 'mountain') { S.hp *= e.n; S.dmg *= e.n2; S.footRecovery = HONOUR_T.mountainFootRecovery; }
  }
  return S;
}
export const captainLevel = xp => 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 40));

// Captains' traits, earned in battle (captainReport) and felt in the next ones, by the
// regiment the captain rides with. 'hated:<house>' is a grudge an enemy house holds.
export const CAPTAIN_TRAITS = {
  steady: { name: 'steady under arrows', does: 'his men shrug off arrows' },
  stubborn: { name: 'stubborn', does: 'his men hold longer' },
  skittish: { name: 'quick to fall back', does: 'his men break sooner' },
  reckless: { name: 'reckless in the charge', does: 'his charges hit harder' },
  killer: { name: 'a hard killer', does: 'his men fight a little better' },
};
export const traitName = k => k.startsWith('hated:') ? `hated by ${k.slice(6)}` : CAPTAIN_TRAITS[k]?.name || lordTraitName(k) || k;   // (a captain's or a lord's)

// Veterans: a regiment's experience (kept on its unit spec as `xp`, carried home with the
// men) gives a rank. A battle fought and survived is worth 0.5, a win 0.5 more, killing
// well up to 1: one good battle blooded, about three seasoned, six or so a veteran.
export const VET_RANKS = ['Green', 'Blooded', 'Seasoned', 'Veteran'];
export const vetRank = xp => (xp >= 6 ? 3 : xp >= 3 ? 2 : xp >= 1 ? 1 : 0);

export class Battle {
  // homes: where each side's broken regiments run to. disbandAtHome: sides whose
  // routers leave the fight once they get there (raiders going back to camp).
  // hosts: which layout each side deploys ('south' or 'norrhold').
  constructor(heightAt, seed, { scale = 1, deploy = true, homes = HOMES, disbandAtHome = [false, false], hosts = ['south', 'south'] } = {}) {
    this.heightAt = cachedHeight(heightAt);
    this.rand = rng(seed + 99);
    this.time = 0;
    this.regs = [];
    this.soldiers = [];
    this.arrows = [];
    this.stones = [];
    this.gStart = new Int32Array(GN * GN + 1);
    this.gItems = [];
    this.winner = null;
    this.losses = [0, 0];
    this.lostKit = [{}, {}];   // the dead of each side by armour level, and their shields
    this.events = [];          // short messages for the HUD, e.g. a regiment routing
    this.homes = homes;
    this.disbandAtHome = disbandAtHome;
    this.hosts = [...hosts];
    this.checkWinner = deploy;
    this.counts = [{}, {}];
    this.version = 0;          // bumped when men leave, combine or refit, so their models are regrouped
    this.fileDistances = { ...FILE_PASS };
    this.tuning = TUNING.F;    // how hard a fight is (TUNING)
    this.walls = new Walls(heightAt);
    this.nav = new Nav(this.walls);
    this.walls.onBreak = s => this.onWallBreak(s);
    this.riders = [];          // captains, lords, kin and vassals riding with a regiment (setCaptain, setLord, addRider)
    this.generals = [null, null]; // who commands each side, { name, trait }: the AI's temper (ai.js general)
    // Hooks for a town: structures() lists buildings engines can hit; onRuin(b) when one falls.
    this.structures = null;
    this.onRuin = null;
    this.buildingSide = 0;
    this.masons = 1;           // crews raising wall sites (a village sets this from its people)
    this.trees = null;         // the field's trees, for woods (setWoods)
    this.woods = null;         // how wooded each 4 m cell is, 0..1
    this.viewer = 0;           // the side whose eyes the view uses: enemies it can't see are not drawn
    this.river = null;         // battlefield.js makeRiver(): water, fords and bridges
    this.weather = 'clear';    // 'clear', 'rain' or 'fog' (setWeather)
    this.weatherSaid = true;
    this.mines = [];           // mines dug under walls (orderMine), for the view and the AI
    this.duel = null;          // champions in single combat (challenge / acceptDuel)
    this.duelOffer = null;     // a challenge waiting for the player's answer
    this.pours = [];           // boiling oil poured: { x, z, y, time }, for the view
    this.hunger = [0, 0];      // 0 fed .. 1 starving (setHunger)
    this.termsAllowed = false; // a garrison may ask for terms (checkTerms)
    this.grit = [1, 1];        // how hard each side holds out before asking for terms (militia.js GRIT)
    this.holder = null;        // the side holding a place, walled or not: { side, hopeless() } (world.js)
    this.terms = null;         // { side, time } while an offer waits for an answer
    this.surrendered = null;   // the side that yielded on terms
    this.initMagic();   // (magic.js; nothing of it happens with no mage on the field)
    if (deploy) for (let side = 0; side < 2; side++) this.deploy(side, scale, hosts[side] === 'norrhold' ? NORRHOLD : LAYOUT);
  }

  event(side, text) { this.events.push({ time: this.time, side, text }); }

  // ---- woods and sight ----

  setWoods(trees) { this.trees = trees; this.woodsAt = -Infinity; }

  // ---- rivers ----

  setRiver(river) { this.river = river; }

  // 0 dry, 1 shallow, 2 deep.
  waterAt(x, z) { return this.river ? this.river.depthAt(x, z) : 0; }

  // Where a man stands: the ground, or the deck of a bridge he is on.
  groundY(x, z) {
    const b = this.river?.onBridge(x, z);
    return b ? Math.max(this.heightAt(x, z), this.river.deckY(b)) : this.heightAt(x, z);
  }

  // A regiment bound for the far bank goes by the best ford or bridge, not through deep water,
  // unless the crossing is more than about 70 m out of its way: then it swims, and r.swim says so
  // (its card reads Swimming, and its men may step into the channel). A man out of his ranks
  // follows his regiment: over by the crossing, or swimming with it.
  riverWay(r, tx, tz) {
    const R = this.river, a = R.bank(r.x, r.z), b = R.bank(tx, tz);
    // Over: straight on out of the water before turning, so the tail doesn't wade.
    if (r.exit) {
      if (R.bank(r.exit.x, r.exit.z) === b && Math.hypot(r.exit.x - r.x, r.exit.z - r.z) > 2) return r.exit;
      r.exit = null;
    }
    if (r.soldiers) r.crossingBy = null;   // the card's "Crossing by the ford", while it goes round
    if (a === b) return null;
    if (!r.soldiers && r.reg.swim) return null;
    // A regiment that has started to swim, chasing a foe that moves, swims on rather than
    // turning back for a crossing with its men in the water.
    if (r.soldiers && r.swim && Math.abs(R.across(r.x, r.z)) < R.half + 8) return null;
    // A man pushed off the side of a bridge or ford into deep water steps back onto it.
    if (!r.soldiers && R.depthAt(r.x, r.z) === 2) {
      for (const c of R.crossings()) {
        const h = (c.ref.half || 3) - 0.8;
        if (Math.abs(r.x - c.x) < h + 6) return { x: Math.max(c.x - h, Math.min(c.x + h, r.x)), z: r.z + b * 0.5 };
      }
    }
    // Wading straight over is fine where the way crosses at a ford or bridge.
    const cx = r.x + (tx - r.x) * Math.abs(R.across(r.x, r.z)) / (Math.abs(R.across(r.x, r.z)) + Math.abs(R.across(tx, tz)) || 1);
    const m = r.soldiers ? 3 : 0.5;          // a regiment needs room for its files either side
    if (R.depthAt(cx - m, R.zAt(cx - m)) < 2 && R.depthAt(cx + m, R.zAt(cx + m)) < 2) { if (r.soldiers) r.swim = false; return null; }
    let best = null, bs = Infinity;
    for (const c of R.crossings()) {
      const p = c.end(a), q = c.end(b);
      const cost = Math.hypot(p.x - r.x, p.z - r.z) + Math.hypot(q.x - p.x, q.z - p.z) + Math.hypot(tx - q.x, tz - q.z);
      if (cost < bs) { bs = cost; best = c; }
    }
    // A river with no ford or bridge left (its bridges burnt) is swum, and the game says so.
    if (!best) {
      if (!this.saidNoCrossing) { this.saidNoCrossing = true; console.warn('riverWay: no ford or bridge left on this river, so regiments swim the deep channel'); this.event(0, 'No ford or bridge is left: men must swim the deep water.'); }
      if (r.soldiers) { r.swim = true; r.swimTo = b; }
      return null;
    }
    if (r.soldiers) {
      r.swim = Math.hypot(tx - r.x, tz - r.z) + R.half * 2 * 5 < bs;
      if (r.swim) { r.swimTo = b; return null; }
    }
    // A regiment lines up on the middle of the crossing first, so its outer files don't step off.
    const tol = (best.ref.half || 3) * 0.7, lined = Math.abs(r.x - best.x) < (r.soldiers ? Math.min(tol, 1.6) : tol) && Math.abs(R.across(r.x, r.z)) < R.half + 6;
    if (r.soldiers) r.crossingBy = best.kind;
    if (!lined) return best.end(a);
    // A regiment marches its whole column clear; a man only needs to get his feet dry.
    r.exit = { x: best.x, z: R.zAt(best.x) + b * (R.half + (r.soldiers ? 16 : 3)) };
    return r.exit;
  }

  // Send regiments to set a bridge alight from their own bank.
  orderBurnBridge(regs, bridge) {
    for (const r of regs) {
      if (!this.usable(r) || r.engine || r.T.giant || bridge.state !== 'up') continue;
      this.clearPosts(r);
      r.targetReg = null;
      r.burnBridge = bridge;
      const side = this.river.bank(r.cx, r.cz), end = { x: bridge.x, z: this.river.zAt(bridge.x) + side * (this.river.half + 5) };
      r.dest = { ...end, angle: side > 0 ? Math.PI : 0 };
    }
  }

  // The bridge nearest (x, z) within `within` m, if it still stands.
  bridgeNear(x, z, within = 40) {
    let best = null, bd = within;
    for (const b of this.river?.bridges || []) {
      const d = Math.hypot(b.x - x, b.z - z);
      if (b.state === 'up' && d < bd) { bd = d; best = b; }
    }
    return best;
  }

  // Once a second: men at a bridge with orders to burn it set it going; it burns down in a while.
  riverTick() {
    for (const r of this.regs) {
      const b = r.burnBridge;
      if (!b) continue;
      if (r.gone || r.routing || b.state !== 'up' || r.targetReg) { r.burnBridge = null; continue; }
      if (r.engaged > 0 || Math.hypot(r.cx - b.x, r.cz - b.z) > this.river.half + 12) continue;
      b.burning = Math.max(b.burning, 1);
      b.hp -= Math.min(12, 1 + r.alive * 0.4);
    }
    for (const b of this.river?.bridges || []) {
      if (b.state !== 'up' || b.burning <= 0) continue;
      b.hp -= 2;           // once alight it keeps burning
      if (b.hp <= 0) {
        b.state = 'burnt';
        b.burning = 0;
        this.event(0, 'The bridge has burned down.');
        for (const r of this.regs) if (r.burnBridge === b) r.burnBridge = null;
      }
    }
  }

  // How wooded the ground is at (x, z): 0 open, 1 thick wood. Rebuilt now and then, as trees fall.
  woodAt(x, z) {
    if (!this.trees) return 0;
    if (this.time - this.woodsAt > 10) this.buildWoods();
    const i = Math.floor((x + GSPAN) / CELL), j = Math.floor((z + GSPAN) / CELL);
    if (i < 0 || j < 0 || i >= GN || j >= GN) return 0;
    return this.woods[j * GN + i];
  }

  buildWoods() {
    this.woodsAt = this.time;
    const w = this.woods ||= new Float32Array(GN * GN);
    w.fill(0);
    for (const t of this.trees.spots) {
      if (!t.standing) continue;
      const i = Math.floor((t.x + GSPAN) / CELL), j = Math.floor((t.z + GSPAN) / CELL);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = i + di, jj = j + dj;
        if (ii >= 0 && jj >= 0 && ii < GN && jj < GN) w[jj * GN + ii] += di || dj ? 0.2 : 0.45;
      }
    }
    for (let k = 0; k < w.length; k++) w[k] = Math.min(1, w[k]);
  }

  // Once a second: who the enemy can see. A regiment in woods is hidden until an enemy comes
  // within 30 m, it shoots, or it fights. A regiment that was hidden strikes as an ambush.
  updateSight() {
    const all = this.regs.filter(r => !r.gone);
    for (const r of all) {
      let near = Infinity;
      for (const o of all) if (o.side !== r.side) near = Math.min(near, Math.hypot(o.cx - r.cx, o.cz - r.cz));
      let inWood = 0, n = 0;
      for (const m of r.soldiers) if (m.alive && !m.gone) { n++; if (this.woodAt(m.x, m.z) > 0.3) inWood++; }
      const cover = n > 0 && inWood >= n * 0.6 && near > 30;
      const busy = r.engaged > 0 || this.time - (r.lastShot ?? -99) < 3 || r.routing;
      // In fog or at night nobody sees far; only cover in the woods makes an ambush.
      const sight = WEATHER[this.weather].sight;
      // (`openGround`: a village's own land, where nobody raiding it is hidden from its people, economy.js)
      const og = this.openGround, open = og && r.side !== this.viewer && Math.hypot(r.cx - og.x, r.cz - og.z) < og.r;
      const hidden = !open && (cover || (sight && near > sight)) && !busy;
      // An ambush is laid by men who have lain hidden a while (5 s), and sprung once a battle.
      if (hidden && cover) { r.hiddenSince ??= this.time; if (this.time - r.hiddenSince >= 5) r.hiddenAt = this.time; }
      else r.hiddenSince = null;
      r.seen = !hidden;
      r.unseen = hidden && r.side !== this.viewer;
      r.hiddenBy = hidden ? (cover ? 'woods' : this.weather) : null;   // for its card (doingLabel)
    }
  }

  // Whether `side` can see regiment o (its own always).
  sees(side, o) { return o.side === side || o.seen !== false; }

  // Light weather, the same for both sides. Rain: bows fall short, wet strings miss more,
  // and the ground is heavy, worst for horses. Fog: nobody sees far (updateSight).
  // The player is told of it once the fighting starts.
  setWeather(kind = 'clear') {
    this.weather = WEATHER[kind] ? kind : 'clear';
    this.weatherSaid = !WEATHER[this.weather].say;
    this.updateSight();
  }
  // The defence the armour a regiment wears adds (for what strikes outside strike(): giant.js).
  wornDef(r) { return wornBy(r).def; }

  label(r) { return r.side ? `Enemy ${r.name.replace(/^The /, '')}` : r.name; }   // ("Enemy Rookdale Spears": a named regiment, world/names.js)

  // Side 0 (the player) deploys on +z facing -z; side 1 on -z facing +z.
  deploy(side, scale, layout = LAYOUT) {
    const dir = side === 0 ? -1 : 1;
    for (let line = 0; line < scale; line++) {
      for (const [key, x, back] of layout) {
        this.addRegiment(side, key, side === 0 ? -x : x, -dir * (70 - back + line * 50), side === 0 ? Math.PI : 0);
      }
    }
  }

  // A new regiment with its front centre at (x, z). `from` gives start positions,
  // e.g. the villagers who were just called up, who then walk into formation.
  // Counts can run well past the type's usual size; big regiments get a wider front.
  addRegiment(side, key, x, z, angle, { count, name, from, xp = 0, armour, shield, guardWeapon } = {}) {
    const T = key === 'household' ? guardProfile(guardWeapon) : TYPES[key];
    count = Math.max(1, Math.round(count || T.count));
    const n = this.counts[side][key] = (this.counts[side][key] || 0) + 1;
    if (T.giant && count > 1) console.warn(`addRegiment: ${count} giants asked for as one regiment; each is a regiment of one (use addLone or seated).`);
    const files = filesFor(T, count);
    const r = {
      id: this.regs.length, side, T, name: name || (T.engine || T.lone ? `${T.name} ${n}` : `${ORDINAL(n)} ${T.name}`),
      x, z, angle, files, dest: null, targetReg: null, morale: T.morale, routing: false, routedAt: 0, rallied: false, regrouping: false,
      gone: false, disbanded: false, soldiers: [], initial: count, alive: count, engaged: 0, contacts: 0, contactOffset: 0, lag: 0,
      cx: x, cz: z, lastHit: -99, firingAt: null, fleeDir: 0,
      formation: 'line', hold: false, fireAtWill: true, chargeUntil: 0, column: false, via: null, viaCd: 0,
      posts: null, access: null, targetWall: null, captain: null, kills: 0, fatigue: 0, xp, vet: vetRank(xp), fought: false,
      ammo: T.range ? count * (T.quiver || 20) : 0, maxAmmo: T.range ? count * (T.quiver || 20) : 0,
      engine: T.engine ? { ...T.engine, hp: T.engine.hp || 0, maxHp: T.engine.hp || 0, cd: 2, ready: 0, ladders: [], raising: 0 } : null,
    };
    if (key === 'household' && guardWeapon) r.guardWeapon = guardWeapon;
    this.setArmour(r, armour, shield);
    for (let i = 0; i < count; i++) {
      const s = this.makeSoldier(r, i, angle);
      const p = from?.[i] || this.slotPos(r, i);
      s.x = p.x + (this.rand() - 0.5) * 0.4;
      s.z = p.z + (this.rand() - 0.5) * 0.4;
      s.lx = s.x; s.lz = s.z;
      s.y = this.heightAt(s.x, s.z);
      r.soldiers.push(s);
      this.soldiers.push(s);
    }
    if (from) this.assignSlots(r);
    if (T.mage) this.makeMage(r);
    if (T.giant) this.makeGiant(r);
    this.regs.push(r);
    return r;
  }

  makeSoldier(r, slot, angle) {
    const T = r.T;
    return {
      reg: r, slot, x: 0, z: 0, y: 0, yaw: angle, hp: T.hp, alive: true, gone: false,
      cd: this.rand() * T.cooldown, fireCd: this.rand() * (T.reload || 1), target: null, searchCd: this.rand() * 0.3,
      v: 0, vx: 0, vz: 0, phase: this.rand() * 6, fall: 0, lunge: 0, charged: false, idleFor: 0,
      jitter: (this.rand() - 0.5) * 0.5, level: 0, perch: null, climb: 0, via: null, viaCd: this.rand() * 0.4, lx: 0, lz: 0,
    };
  }

  // `b`'s living men join `a`'s ranks and `b` is no more (economy.js combine): one bigger regiment, its ammunition and
  // tally added together.
  absorb(a, b) {
    const moved = b.soldiers.filter(s => live(s));
    for (const s of moved) s.reg = a;
    b.soldiers = b.soldiers.filter(s => !moved.includes(s));
    a.soldiers = a.soldiers.concat(moved);
    a.soldiers.forEach((s, i) => { s.slot = i; });
    a.alive = a.initial = a.soldiers.filter(s => live(s) && !s.captain).length;
    a.files = filesFor(a.T, a.alive);
    for (const k of ['ammo', 'maxAmmo', 'kills']) a[k] = (a[k] || 0) + (b[k] || 0);
    this.disband(b);
    this.assignSlots(a);
    this.version++;
  }

  // Send a regiment home: its living soldiers leave the battle. Returns where they stood.
  disband(r) {
    const left = [];
    for (const s of r.soldiers) {
      if (!live(s)) continue;
      left.push({ x: s.x, z: s.z });
      s.gone = true;
      s.target = null;
    }
    r.gone = true;
    r.disbanded = true;
    r.routing = r.regrouping = false;
    this.clearPosts(r);
    for (const o of this.regs) if (o.targetReg === r) o.targetReg = null;
    return left;
  }

  // A village's battle runs for the whole campaign. Men who left and bodies that have
  // lain a while are dropped so the lists stay short.
  prune() {
    const keep = this.soldiers.filter(s => !s.gone && (s.alive || this.time - s.diedAt < 90));
    if (keep.length === this.soldiers.length) return;
    this.soldiers = keep;
    this.version++;
  }

  // ---- formations ----

  // Where slot k stands, from the front centre (r.x, r.z); ranks stack behind it.
  // A schiltron is a ring around the anchor instead, each man facing out.
  slotPos(r, k) {
    const T = r.T, F = FORMATIONS[r.formation] || FORMATIONS.line;
    const sp = T.spacing * F.spacing * this.tuning.room, dp = (T.depth || T.spacing) * F.depth * this.tuning.room;
    let lx, lz, face = 0;
    if (r.formation === 'square') {
      const ring = this.ringSlot(r, k, sp);
      lx = ring.x; lz = ring.z; face = ring.a;
    } else if (r.formation === 'wedge') {
      const i = Math.floor(Math.sqrt(k)), j = k - i * i;
      lx = (j - i) * sp * 0.75; lz = -i * dp;
    } else {
      const files = Math.max(1, Math.min(r.files, r.alive));
      // Keep an incomplete rear rank under the same feet when it becomes the front.
      const index = r.rearFirst ? r.alive - 1 - k : k;
      const rank = Math.floor(index / files), f = index % files;
      const lastRank = Math.floor((r.alive - 1) / files);
      const inRank = rank === lastRank ? r.alive - rank * files : files;
      lx = (f - (inRank - 1) / 2) * sp;
      if (r.rearFirst) lx = -lx;
      lz = -(r.rearFirst ? lastRank - rank : rank) * dp;
    }
    lz -= T.engineLen || 0;
    const facing = r.formation === 'square' && r.reverseRing ? r.angle + Math.PI : r.angle;
    const sin = Math.sin(facing), cos = Math.cos(facing);
    return { x: r.x + cos * lx + sin * lz, z: r.z - sin * lx + cos * lz, face: facing + face };
  }

  // Concentric rings, outermost first, sized so three or four rings hold everyone.
  ringSlot(r, k, sp) {
    const n = r.alive;
    if (!r._rings || r._rings.n !== n || r._rings.sp !== sp) {
      let R = sp * 2, rings;
      for (;;) {
        rings = [];
        let total = 0;
        for (let rr = R; rr >= sp * 1.2 && rings.length < 4; rr -= sp) { const c = Math.floor(Math.PI * 2 * rr / sp); rings.push({ r: rr, c }); total += c; }
        if (total >= n) break;
        R += sp * 0.5;
      }
      r._rings = { n, sp, rings };
    }
    let i = k;
    for (const ring of r._rings.rings) {
      if (i < ring.c) {
        const a = i / ring.c * Math.PI * 2;
        return { x: Math.sin(a) * ring.r, z: Math.cos(a) * ring.r - ring.r, a };
      }
      i -= ring.c;
    }
    return { x: 0, z: 0, a: 0 };
  }

  // Frontmost soldiers take the front rank, so reforming never sends men across the block.
  assignSlots(r) {
    if (!this.previewing) r.marchDress = null;
    const list = r.soldiers.filter(s => live(s) && !s.captain);
    const sin = Math.sin(r.angle), cos = Math.cos(r.angle);
    for (const s of list) {
      const dx = s.x - r.x, dz = s.z - r.z;
      s._f = dx * sin + dz * cos;
      s._l = dx * cos - dz * sin;
    }
    list.sort((a, b) => b._f - a._f);
    const files = Math.max(1, Math.min(r.files, list.length));
    for (let i = 0; i < list.length;) {
      let count = files;
      if (r.formation === 'wedge') count = 2 * Math.floor(Math.sqrt(i)) + 1;
      else if (!i && r.rearFirst) count = list.length % files || files;
      const rank = list.slice(i, i + count).sort((a, b) => a._l - b._l);
      rank.forEach((s, j) => { s.slot = i + j; });
      i += count;
    }
    r.alive = list.length;
  }

  // On an oblique march, the men step off together from where they actually stand.
  // Choose nearby files on the new bearing. For each metre marched, the farthest
  // soldier adjusts half a metre toward his file, so both wings keep moving forward.
  dressOnMarch(r, bearing) {
    r.angle = bearing;
    r.rearFirst = false;
    this.assignSlots(r);
    const offsets = [];
    let farthest = 0;
    for (const s of r.soldiers) {
      if (!live(s) || s.captain) continue;
      const p = this.slotPos(r, s.slot), x = s.x - p.x, z = s.z - p.z;
      offsets[s.slot] = { x, z };
      farthest = Math.max(farthest, Math.hypot(x, z));
    }
    if (farthest > 0) r.marchDress = { offsets, distance: 2 * farthest, left: 1 };
  }

  // Reverse the ranks across their footprint. Individual facings catch up before the next step.
  aboutFace(r, want, onSpot = false) {
    if (r.alive < 2 || r.engine || r.posts || r.pinch || Math.abs(angleDiff(want, r.angle)) <= 2.2) return false;
    let x = r.x, z = r.z;
    if (r.formation === 'wedge') {
      // Mirror around the wedge's centre of mass so the new point forms out of nearby men.
      for (let k = 0; k < r.alive; k++) {
        const p = this.slotPos(r, k);
        x += 2 * (p.x - r.x) / r.alive; z += 2 * (p.z - r.z) / r.alive;
      }
    } else if (r.formation !== 'square') {
      const files = Math.max(1, Math.min(r.files, r.alive));
      const depth = Math.floor((r.alive - 1) / files) * (r.T.depth || r.T.spacing) * FORMATIONS[r.formation].depth * this.tuning.room;
      x -= Math.sin(r.angle) * depth; z -= Math.cos(r.angle) * depth;
    }
    if ((this.nav.any && !this.nav.clear(r.side, r.x, r.z, x, z)) || (this.river && !r.swim && this.deepAt(x, z))) return false;
    const dest = r.dest;
    if (dest && !r.targetReg && !r.targetWall && !r.via && (onSpot || Math.hypot(dest.x - r.cx, dest.z - r.cz) <= 0.4)) {
      dest.x = x; dest.z = z;
    }
    r.marchDress = null;
    r.x = x; r.z = z; r.angle = angleDiff(r.angle + Math.PI, 0);
    if (r.formation === 'square') r.reverseRing = !r.reverseRing;  // An outward-facing ring keeps its posts.
    else {
      if (r.formation === 'wedge') this.assignSlots(r);
      else {
        r.rearFirst = !r.rearFirst;
        for (const s of r.soldiers) if (live(s) && !s.captain) s.slot = r.alive - 1 - s.slot;
      }
      r.pivoting = true;
    }
    r.viaCd = 0;
    return true;
  }

  // ---- squeezing through a gap ----
  //
  // A regiment marching through a gate, breach or bridge narrower than its front keeps its
  // formation. Only the men who meet the gap change step: the files that fit walk straight
  // through, and the outer files fall in behind them, rank by rank, the middle men first.
  // Past the gap each man goes back to his own place, so the block fills out again from
  // the front. A pinch is { key, x, z, ux, uz (the way through), tx, tz (across), len, half }.

  // Finds the gap the regiment is passing, if one is too narrow for it, and lines up its men.
  pinchFor(r) {
    const old = r.pinch;
    // Men still on their way through keep the gap they started at.
    if (old && r.soldiers.some(s => live(s) && !s.captain && s.pinchOf === old && s.pPassed !== old && this.pinchU(old, this.slotPos(r, s.slot)) > -old.len)) {
      this.pinchLanes(r, old);
      return;
    }
    const P = this.findPinch(r);
    r.pinch = P && this.pinchLanes(r, P) ? P : null;
  }

  pinchU(P, p) { return (p.x - P.x) * P.ux + (p.z - P.z) * P.uz; }
  pinchAt(P, u, v) { return { x: P.x + P.ux * u + P.tx * v, z: P.z + P.uz * u + P.tz * v }; }

  findPinch(r) {
    const A = { x: r.x, z: r.z }, C = { x: r.cx, z: r.cz }, D = r.dest, V = r.via;
    let best = null, bd = Infinity;
    // Which way a stretch of the march goes through a frame's line, if it does so within `w` of its middle.
    const through = (c, ux, uz, tx, tz, w) => {
      for (const [P, Q] of [[C, A], [A, V], [A, D]]) {
        if (!P || !Q) continue;
        const uP = (P.x - c.x) * ux + (P.z - c.z) * uz, uQ = (Q.x - c.x) * ux + (Q.z - c.z) * uz;
        if ((uP < 0) === (uQ < 0)) continue;
        const vP = (P.x - c.x) * tx + (P.z - c.z) * tz, vQ = (Q.x - c.x) * tx + (Q.z - c.z) * tz;
        if (Math.abs(vP + (vQ - vP) * uP / (uP - uQ)) < w) return uQ > uP ? 1 : -1;
      }
      return 0;
    };
    if (this.nav.any) {
      for (const p of this.walls.pieces) {
        if (!(p.state === 'broken' || (p.gate && p.state === 'up' && (p.side === r.side || p.forced)))) continue;
        const len = Math.hypot(p.b.x - p.a.x, p.b.z - p.a.z) || 1, tx = (p.b.x - p.a.x) / len, tz = (p.b.z - p.a.z) / len;
        const ux = -tz, uz = tx, c = { x: p.x, z: p.z };
        const uA = (A.x - c.x) * ux + (A.z - c.z) * uz, vA = (A.x - c.x) * tx + (A.z - c.z) * tz;
        if (Math.abs(uA) > 30 || Math.abs(vA) > len / 2 + 25 || Math.abs(uA) >= bd) continue;
        const dir = through(c, ux, uz, tx, tz, len / 2 + 3);
        if (!dir) continue;
        // How wide the way through really is: walk the wall's line out from the middle till it is blocked.
        let lo = 0, hi = 0;
        while (lo < len / 2 + 3 && !this.nav.blockedAt(r.side, c.x - tx * (lo + 0.25), c.z - tz * (lo + 0.25))) lo += 0.25;
        while (hi < len / 2 + 3 && !this.nav.blockedAt(r.side, c.x + tx * (hi + 0.25), c.z + tz * (hi + 0.25))) hi += 0.25;
        const mid = (hi - lo) / 2;
        bd = Math.abs(uA);
        best = { key: p, x: c.x + tx * mid, z: c.z + tz * mid, ux: ux * dir, uz: uz * dir, tx: tx * dir, tz: tz * dir,
          len: p.M.thick / 2 + 1.8, half: Math.max(0.3, (lo + hi) / 2 - 0.6) };
      }
    }
    const R = this.river;
    if (R && !best) {
      for (const c of R.crossings()) {
        if (Math.abs(A.x - c.x) > c.ref.half + 10) continue;
        const z = R.zAt(c.x), k = Math.sqrt(1 + R.slope(c.x) ** 2), tx = 1 / k, tz = R.slope(c.x) / k;
        const ux = -tz, uz = tx, at = { x: c.x, z };
        if (Math.abs(R.across(A.x, A.z)) > R.half + 30) continue;
        const dir = through(at, ux, uz, tx, tz, c.ref.half + 4);
        if (!dir || Math.abs(A.x - c.x) >= bd) continue;
        bd = Math.abs(A.x - c.x);
        best = { key: c.ref, x: c.x, z, ux: ux * dir, uz: uz * dir, tx: tx * dir, tz: tz * dir, len: R.half + 3, half: c.ref.half - 1.2 };
      }
    }
    return best;
  }

  // Shares the men out among the lanes the gap has room for, each lane in the order they go
  // through: front rank first, and within a rank the men nearest the middle. False if the
  // whole front fits anyway.
  pinchLanes(r, P) {
    const T = r.T, F = FORMATIONS[r.formation] || FORMATIONS.line, sp = T.spacing * F.spacing;
    const G = Math.max(1, Math.floor(2 * P.half / sp) + 1), sin = Math.sin(r.angle), cos = Math.cos(r.angle);
    const flip = cos * P.tx - sin * P.tz < 0 ? -1 : 1;
    const list = r.soldiers.filter(s => live(s) && !s.captain);
    let wide = 0;
    for (const s of list) {
      const q = this.slotPos(r, s.slot), dx = q.x - r.x, dz = q.z - r.z;
      s._l = dx * cos - dz * sin;
      s._f = dx * sin + dz * cos;
      wide = Math.max(wide, Math.abs(s._l));
    }
    if (wide <= P.half + 0.1 && P !== r.pinch) return false;
    const lanes = Array.from({ length: G }, () => []);
    for (const s of list) {
      const j = Math.max(0, Math.min(G - 1, Math.round(s._l / sp + (G - 1) / 2)));
      s.pinchOf = P;
      s.pPos = (G === 1 ? 0 : Math.max(-P.half, Math.min(P.half, (j - (G - 1) / 2) * sp))) * flip;
      s.pL = s._l * flip;                       // his file, across the gap
      s.pRank = Math.round(-s._f * 2);          // his rank, by how far back it stands
      s._k = s.pRank * 100 + Math.abs(s._l);
      lanes[j].push(s);
    }
    for (const l of lanes) l.sort((a, b) => a._k - b._k);
    P.lanes = lanes;
    P.share = Math.min(1, G / Math.max(1, Math.min(r.files, list.length)));
    return true;
  }

  // Each frame: which ranks still wait before the gap, and how many men of his own rank wait
  // ahead of each man in his lane.
  queuePinch(r) {
    const P = r.pinch, waiting = new Set();
    let left = 0;
    for (const lane of P.lanes) for (const s of lane) {
      s.pIn = false;
      if (!live(s) || s.pPassed === P) continue;
      const u = this.pinchU(P, s);
      if (u >= P.len) { s.pPassed = P; continue; }
      // Bound through: his place is in or past the gap.
      if (this.pinchU(P, this.slotPos(r, s.slot)) <= -P.len) continue;
      s.pIn = true;
      left++;
      s.pWaiting = u < -P.len + 0.3 && !s.target;
      if (s.pWaiting) waiting.add(s.pRank);
    }
    const ranks = [...waiting].sort((a, b) => a - b);
    for (const lane of P.lanes) {
      const seen = new Map();
      for (const s of lane) {
        if (!s.pIn) continue;
        s.pWait = Math.max(0, ranks.indexOf(s.pRank));
        s.pAhead = seen.get(s.pRank) || 0;
        if (s.pWaiting) seen.set(s.pRank, s.pAhead + 1);
      }
    }
    P.left = left;
    if (!left && this.pinchU(P, { x: r.cx, z: r.cz }) > 0) {
      r.pinch = null;
      // Through a gate or breach on the way to a foe that isn't at it: form up out here, with the others sent with
      // them, before closing, so they arrive as a block and not strung out one after another.
      const t = r.targetReg;
      if (!r.goingHome && P.key?.wall && (r.dest || t) && !(t && !t.gone && Math.hypot(t.cx - P.x, t.cz - P.z) < 30)) { r.gatherUntil = this.time + 12; r.gatherAt = P; }
    }
  }

  // Is one of the regiments sent with r still on the far side of the gap r has come through?
  matesStillIn(r) {
    const P = r.gatherAt;
    return !!P && !!r.band && r.band.regs.some(o => o !== r && !o.gone && !o.routing && this.pinchU(P, { x: o.cx, z: o.cz }) < -P.len * 0.5 && Math.hypot(o.cx - P.x, o.cz - P.z) < 25);
  }

  // The front walks on past the gap only as fast as men come through it to fill out behind.
  pinchPace(r) {
    const P = r.pinch;
    // (men marching home keep no ranks: waiting at a gap for stragglers who could not follow, they never got out)
    if (r.goingHome || !(P.left && this.pinchU(P, r) > P.len)) return 1;
    // Out the far side with men still coming through: the front waits just outside, a block's depth beyond the gap,
    // for the rest to come out and take their places, rather than walk on with the men strung out behind it in a
    // single file (creator, 2026-11-23). Unless the foe is right at the gap: then there is no time.
    const t = r.targetReg, F = FORMATIONS[r.formation] || FORMATIONS.line;
    const near = t && !t.gone && Math.hypot(t.cx - P.x, t.cz - P.z) < 30;
    const ranks = Math.ceil(r.alive / Math.max(1, Math.min(r.files, r.alive)));
    if (!near && Math.hypot(r.x - P.x, r.z - P.z) > P.len + 3 + ranks * (r.T.depth || r.T.spacing) * F.depth) return 0;
    return Math.max(0.25, P.share);
  }

  // Where a man bound through the gap heads. The ranks behind stand in their files, a rank's
  // depth back from it for each rank still waiting in front. The front rank closes in on its
  // lanes as its turn comes, the men nearest the middle first, and each in turn walks
  // straight through. Once through he steps out to the side, along the far face of the wall
  // or the far bank, until his place has come clear of the gap; then he goes to it.
  pinchGoal(s, slot) {
    const P = s.reg.pinch;
    if (s.pinchOf !== P) return null;
    if (s.pPassed === P) {
      const su = this.pinchU(P, slot);
      if (su <= -P.len || su >= P.len + 1.5) return null;
      const p = this.pinchAt(P, P.len + 1.5, (slot.x - P.x) * P.tx + (slot.z - P.z) * P.tz);
      return { x: p.x, z: p.z, perch: null, face: slot.face };
    }
    if (!s.pIn) return null;
    const u = this.pinchU(P, s), v = (s.x - P.x) * P.tx + (s.z - P.z) * P.tz;
    const dp = (s.reg.T.depth || s.reg.T.spacing) * (FORMATIONS[s.reg.formation] || FORMATIONS.line).depth;
    const front = s.pWait === 0;
    if (u > -P.len + 0.3 || (front && s.pAhead === 0 && u > -P.len - 1.5 && Math.abs(v - s.pPos) < 0.6)) {
      const p = this.pinchAt(P, P.len + 1.5, s.pPos);
      return { x: p.x, z: p.z, perch: null };
    }
    // He starts closing in early enough to be there when his turn comes.
    const K = Math.max(1, Math.abs(s.pL - s.pPos) / (dp * 1.5));
    const lat = front ? s.pPos + (s.pL - s.pPos) * Math.min(1, s.pAhead / K) : s.pL;
    // Up to his rank's place, but no stepping back to it.
    const at = Math.min(-P.len, Math.max(u, -P.len - s.pWait * dp));
    const p = this.pinchAt(P, at, lat);
    return { x: p.x, z: p.z, perch: null, face: Math.atan2(P.ux, P.uz) };
  }

  // ---- orders ----

  usable(r) { return !r.gone && !r.routing && !r.regrouping; }

  // The middle of a side's walls: where "inside" is. Usually its home, but a garrison
  // that flees out of the far side of its town has a home apart from its walls.
  fortHome(side) { return this.walls.centre[side] || this.homes[side]; }

  // Any new order takes a regiment off the walls and off whatever wall it was attacking.
  clearPosts(r) {
    if (r.posts) this.walls.release(r);
    r.posts = null;
    r.access = null;
    r.targetWall = null;
    r.after = null;
  }

  // ---- deployment ----

  // A short deployment before a battle: time stands still while `side` places its
  // regiments anywhere on its own ground (around where they stand, short of the enemy),
  // sets formations and picks targets. beginBattle() starts the fight.
  // A storm passes its own ground instead: from `at` (the place stormed) out along the
  // road it came by (`toward`, an angle), `near` to `far` metres out and `width` either
  // side, and a `limit` of seconds after which the assault goes in anyway.
  startDeployment(side = 0, { at = null, toward = 0, near = 0, far = 0, width = 80, limit = 0 } = {}) {
    const mine = this.regs.filter(r => r.side === side && !r.gone), theirs = this.regs.filter(r => r.side !== side && !r.gone);
    if (!mine.length || !theirs.length) return;
    if (at) {
      this.deploying = { side, frame: { x: at.x, z: at.z, a: toward }, x0: -width, x1: width, z0: near, z1: far, limit, waited: 0 };
      // Stand them side by side in the middle of it, facing in.
      const mid = this.zoneToWorld(0, (near + far) / 2);
      this.orderMove(mine, mid.x, mid.z, toward + Math.PI);
      this.updateSight();
      return;
    }
    const dir = Math.sign(theirs.reduce((n, r) => n + r.z, 0) / theirs.length - mine.reduce((n, r) => n + r.z, 0) / mine.length) || -1;
    const zs = mine.map(r => r.z), xs = mine.map(r => Math.abs(r.x));
    const front = dir < 0 ? Math.min(...zs) : Math.max(...zs), back = dir < 0 ? Math.max(...zs) : Math.min(...zs);
    const foe = dir < 0 ? Math.max(...theirs.map(r => r.z)) : Math.min(...theirs.map(r => r.z));
    // Forward up to 25 m, but never past a point well short of the enemy's front.
    const fore = dir < 0 ? Math.max(front - 25, foe + 70) : Math.min(front + 25, foe - 70);
    const rear = Math.max(-HALF + 10, Math.min(HALF - 10, back - dir * 45));
    const w = Math.min(HALF - 10, Math.max(120, Math.max(...xs) + 60));
    this.deploying = { side, x0: -w, x1: w, z0: Math.min(fore, rear), z1: Math.max(fore, rear) };
    this.updateSight();
  }

  // The deployment ground's own frame: x across, z out from the place stormed (or the
  // map's own axes for a field battle).
  zoneLocal(x, z) {
    const F = this.deploying?.frame;
    if (!F) return { x, z };
    const dx = x - F.x, dz = z - F.z, c = Math.cos(F.a), s = Math.sin(F.a);
    return { x: dx * c - dz * s, z: dx * s + dz * c };
  }
  zoneToWorld(lx, lz) {
    const F = this.deploying?.frame;
    if (!F) return { x: lx, z: lz };
    const c = Math.cos(F.a), s = Math.sin(F.a);
    return { x: F.x + lx * c + lz * s, z: F.z - lx * s + lz * c };
  }

  inZone(x, z) {
    const D = this.deploying;
    if (!D) return false;
    const p = this.zoneLocal(x, z);
    return p.x >= D.x0 && p.x <= D.x1 && p.z >= D.z0 && p.z <= D.z1;
  }

  beginBattle() {
    if (!this.deploying) return;
    const side = this.deploying.side;
    this.deploying = null;
    this.event(side, 'The battle begins!');
  }

  // A regiment set down at once at its destination, formed up, the whole block inside the zone.
  placeNow(r) {
    const D = this.deploying, d = r.dest;
    r.x = d.x; r.z = d.z; r.angle = d.angle;
    r.dest = null; r.via = null; r.pinch = null;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const s of r.soldiers) {
      if (!live(s) || s.captain) continue;
      const q = this.slotPos(r, s.slot), p = this.zoneLocal(q.x, q.z);
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z);
    }
    const shift = (lo, hi, a, b) => hi - lo > b - a ? (a + b - lo - hi) / 2 : Math.max(0, a - lo) - Math.max(0, hi - b);
    const sx = shift(x0, x1, D.x0, D.x1), sz = shift(z0, z1, D.z0, D.z1);
    const o = this.zoneToWorld(0, 0), m = this.zoneToWorld(sx, sz);
    r.x += m.x - o.x; r.z += m.z - o.z;
    let cx = 0, cz = 0, n = 0;
    const put = (s, p) => {
      s.x = s.lx = p.x; s.z = s.lz = p.z; s.v = s.vx = s.vz = 0;
      s.y = this.river ? this.groundY(s.x, s.z) : this.heightAt(s.x, s.z);
    };
    for (const s of r.soldiers) {
      if (!live(s) || s.captain) continue;
      const p = this.slotPos(r, s.slot);
      put(s, p); s.yaw = p.face;
      cx += s.x; cz += s.z; n++;
    }
    if (n) { r.cx = cx / n; r.cz = cz / n; }
    for (const cap of r.soldiers) if (cap.captain && live(cap)) { put(cap, this.goalOf(cap)); cap.yaw = r.angle; }
  }

  // Place the regiments side by side along a front line centred on (x, z), facing `angle`.
  // Your own move order to mages and no one else puts them where you want them, and they stay (magic.js keepPlace);
  // sent along with the army, or set out before a battle, they keep their place behind its line again.
  placeMages(regs) {
    if (this.deploying) return;
    const alone = regs.every(r => r.T.mage);
    for (const r of regs) if (r.T.mage) r.placed = alone;
  }

  orderMove(regs, x, z, angle, width = null) {
    regs = regs.filter(r => this.usable(r));
    if (!regs.length) return;
    if (!this.previewing) this.dropCast(regs);
    for (const r of regs) { this.clearPosts(r); r.runOnce = false; r.cover = null; r.hold = false; r.pressOn = false; }
    const gap = 4;
    const sin = Math.sin(angle), cos = Math.cos(angle);
    if (width) {
      const total = regs.reduce((n, r) => n + r.alive, 0);
      for (const r of regs) {
        const share = Math.max(4, (width - gap * (regs.length - 1)) * r.alive / total);
        r.files = Math.max(r.T.engine ? 1 : 4, Math.min(r.alive, Math.round(share / r.T.spacing) + 1));
      }
    }
    // Keep the regiments in their current left-to-right order relative to the new facing.
    regs.sort((a, b) => ((a.cx - x) * cos - (a.cz - z) * sin) - ((b.cx - x) * cos - (b.cz - z) * sin));
    // Over a river, the line keeps to the bank its middle stands on (or the army does, if
    // its middle is in the water); see keepDry.
    const R = this.river, mid = R && Math.abs(R.across(x, z)) > R.half + 1 ? { x, z } : regs.length && { x: regs.reduce((n, r) => n + r.cx, 0) / regs.length, z: regs.reduce((n, r) => n + r.cz, 0) / regs.length };
    const bank = R ? R.bank(mid.x, mid.z) : 0;
    const widths = new Map(regs.map(r => [r, (Math.min(r.files, r.alive) - 1) * r.T.spacing + 2]));
    // A big order (30 or 50 regiments) would make one line more than a quarter of a kilometre wide: past MAX_LINE it
    // becomes several lines, one behind another, melee in front and shooters and engines behind, each
    // regiment keeping its own frontage and its place from left to right.
    const lineOf = new Map(), lines = [[]];
    {
      let used = 0;
      const order = [...regs].sort((a, b) => (a.T.range || a.T.engine ? 1 : 0) - (b.T.range || b.T.engine ? 1 : 0) || regs.indexOf(a) - regs.indexOf(b));
      for (const r of order) {
        const w = widths.get(r) + gap;
        if (used && used + w > MAX_LINE && !(regs.length <= 4)) { lines.push([]); used = 0; }
        lines.at(-1).push(r); used += w;
      }
      lines.forEach((l, k) => { l.sort((a, b) => regs.indexOf(a) - regs.indexOf(b)); for (const r of l) lineOf.set(r, k); });
    }
    let back = 0;
    const lineBack = lines.map(l => { const at = back; back += Math.max(...l.map(r => (Math.ceil(r.alive / Math.max(1, Math.min(r.files, r.alive))) - 1) * (r.T.depth || r.T.spacing) + 1)) + 8; return at; });
    const lineStart = lines.map(l => -(l.reduce((n, r) => n + widths.get(r) + gap, -gap)) / 2);
    const lineAt = lines.map(() => 0);
    regs.forEach((r) => {
      const k = lineOf.get(r), w = widths.get(r);
      const off = lineStart[k] + lineAt[k] + w / 2;
      lineAt[k] += w + gap;
      r.dest = { x: x + cos * off - sin * lineBack[k], z: z - sin * off - cos * lineBack[k], angle };
      if (r.T.mounted && r.T.charge) r.dest.rideThrough = true;
      const open = this.openDestination?.(r, r.dest.x, r.dest.z);
      if (open) Object.assign(r.dest, open);
      if (R && !r.T.engine) this.keepDry(r, bank);
      r.targetReg = null;
      r.viaCd = 0;
      // Slots belong to the current formation while it wheels. Assigning them against the
      // final bearing made opposite wings cross through each other as soon as the order landed.
      if (width) this.assignSlots(r);
      if (!this.previewing) {
        r.pivoting = false;
        r.filePass = null;
        const leaving = new Set();
        const mx = r.dest.x - r.cx, mz = r.dest.z - r.cz;
        for (const foe of r.leavingFoes || []) if (mx * (foe.cx - r.cx) + mz * (foe.cz - r.cz) < 0) leaving.add(foe);
        for (const s of r.soldiers) {
          const t = s.target;
          if (t && live(t) && mx * (t.x - s.x) + mz * (t.z - s.z) < 0) leaving.add(t.reg);
        }
        // A mounted hero sent out of a melee breaks with everyone around the horse.
        // Keeping only his own current opponent let the other regiment pull him straight back in.
        if (r.T.hero && Math.hypot(mx, mz) > r.T.reach) {
          const rider = r.soldiers[0];
          this.forNear(rider.x, rider.z, 4.5, foe => {
            if (live(foe) && foe.reg.side !== r.side && foe.level === rider.level &&
                Math.hypot(foe.x - rider.x, foe.z - rider.z) <= 4.5 &&
                (foe.target === rider || rider.target === foe || r.leavingFoes?.has(foe.reg))) leaving.add(foe.reg);
          });
          if (leaving.size) {
            r.runOnce = true;
            r.x = rider.x; r.z = rider.z;
          }
        }
        r.leavingFoes = leaving.size ? leaving : null;
        for (const s of r.soldiers) {
          s.via = null; s.viaCd = 0;
          if (leaving.has(s.target?.reg)) { s.target = null; s.swarm = false; }
        }
      }
      if (this.deploying?.side === r.side) this.placeNow(r);
    });
    if (this.deploying) this.updateSight();
    // A spot inside the enemy's walls with no way in: break one first, then go on there, as an
    // attack order does (breachFor). It used to stand outside for good with no word why.
    // Sent into the place itself (the spot clicked is inside), the whole order goes in, even the
    // regiments whose places in the line fall outside the walls: they'd stand there to be shot.
    else if (!this.previewing) {
      const into = regs.some(r => r.side === 0 && this.behindEnemyWalls(r, { x, z }));
      let gate = null;   // one way in for the whole order, so nobody breaks through alone
      for (const r of this.footFirst(regs)) if (r.side === 0 && r.dest && (into || this.behindEnemyWalls(r, r.dest))) {
        if (!this.behindEnemyWalls(r, r.dest)) r.dest = { x, z, angle };
        const d = r.dest, t = { cx: d.x, cz: d.z, name: 'a spot inside the walls', move: { x: d.x, z: d.z, angle: d.angle } };
        if (this.breachFor(r, t, gate)) gate = r.targetWall || gate;
        else if (gate && this.shoots(r)) this.coverGate(r, gate, t);
      }
    }
  }

  // Is (at) inside a ring of enemy walls that r can't get through yet? (A rough ring test: nearer
  // the enemy's walled home than its nearest stretch of wall, and no path there.)
  behindEnemyWalls(r, at) {
    const side = 1 - r.side, ring = this.walls.pieces.filter(p => p.side === side && p.state === 'up');
    if (!ring.length) return false;
    const h = this.fortHome(side), d = Math.hypot(at.x - h.x, at.z - h.z);
    if (d >= Math.min(...ring.map(p => Math.hypot(p.x - h.x, p.z - h.z)))) return false;
    return !this.nav.reachable(r.side, r.cx, r.cz, at.x, at.z);
  }

  // A regiment's place in a line that strays over a river: if any of its block would stand
  // in the water or across it, it steps back (or forward), square to the line, onto dry
  // ground on the line's own bank. A long line drawn along a winding river then bends
  // with the bank instead of sending a few regiments wading, or over a bridge in column.
  keepDry(r, bank) {
    const R = this.river, d = r.dest, T = r.T;
    const files = Math.max(1, Math.min(r.files, r.alive)), w = (files - 1) * T.spacing / 2 + 1.5;
    const back = (Math.ceil(r.alive / files) - 1) * (T.depth || T.spacing) + 1.5;
    const sin = Math.sin(d.angle), cos = Math.cos(d.angle);
    const dry = (x, z) => [[-w, 1.5], [w, 1.5], [-w, -back], [w, -back], [0, -back / 2]].every(([lx, lz]) => {
      const px = x + cos * lx + sin * lz, pz = z - sin * lx + cos * lz;
      return R.bank(px, pz) === bank && Math.abs(R.across(px, pz)) > R.half + 2;
    });
    if (dry(d.x, d.z)) return;
    for (let k = 2; k <= 120; k += 2) {
      for (const s of [1, -1]) {
        const nx = d.x + sin * k * s, nz = d.z + cos * k * s;
        if (dry(nx, nz)) { d.x = nx; d.z = nz; return; }
      }
    }
  }

  // Slots are assigned against the destination so each soldier walks to the nearest place.
  reform(r) {
    const { x, z, angle } = r;
    if (r.dest) { r.x = r.dest.x; r.z = r.dest.z; r.angle = r.dest.angle; }
    this.assignSlots(r);
    r.x = x; r.z = z; r.angle = angle;
  }

  // The formation outline as it will stand at its destination, for previews.
  plannedSlots(regs, x, z, angle, width) {
    const saved = regs.map(r => ({ r, dest: r.dest, files: r.files, targetReg: r.targetReg, posts: r.posts, access: r.access, targetWall: r.targetWall, after: r.after, runOnce: r.runOnce, slots: r.soldiers.map(s => s.slot) }));
    const claims = regs.map(r => r.posts && r.posts.map(p => [p, p.perch.claims.get(p.i)]));
    // A preview must not give up anyone's posts, so stash them first.
    for (const r of regs) r.posts = null;
    this.previewing = true;
    this.orderMove(regs, x, z, angle, width);
    this.previewing = false;
    const plan = regs.filter(r => r.dest).map(r => ({ r, ...r.dest, files: r.files }));
    saved.forEach((s, i) => {
      Object.assign(s.r, { dest: s.dest, files: s.files, targetReg: s.targetReg, posts: s.posts, access: s.access, targetWall: s.targetWall, after: s.after, runOnce: s.runOnce });
      s.r.soldiers.forEach((o, j) => { o.slot = s.slots[j]; });
      if (claims[i]) for (const [p, owner] of claims[i]) p.perch.claims.set(p.i, owner);
    });
    return plan;
  }

  orderAttack(regs, target) {
    this.dropCast(regs);
    let gate = null;   // one way in for the whole order, so nobody breaks through alone
    for (const r of this.footFirst(regs)) {
      if (!this.usable(r) || target.side === r.side || r.truce) continue;
      if (target.truce) { this.tell(r, 'We are at peace with them now; we let them go'); continue; }
      this.clearPosts(r);
      r.focusedFoe = null;
      r.targetReg = target;
      r.pivoting = false;
      r.leavingFoes = null;
      r.dest = null; r.viaCd = 0;
      r.runOnce = false; r.cover = null; r.hold = false;   // a new order ends a Hold
      if (this.nav.any && this.breachFor(r, target, gate)) gate = r.targetWall || gate;
      else if (gate && this.shoots(r) && !this.reaches(r, target) && Math.hypot(target.cx - r.cx, target.cz - r.cz) > this.rangeOf(r)) this.coverGate(r, gate, target);
    }
    // Foot sent together at one foe wait for each other outside a gate they all come through (matesStillIn).
    const foot = regs.filter(r => this.usable(r) && r.targetReg === target && !r.engine && !this.shoots(r) && !r.T.mounted);
    for (const r of regs) r.band = foot.length > 1 && foot.includes(r) ? { regs: foot } : null;
  }

  // A direct order focuses the clicked company. Shift lets a large body engage the whole line.
  orderPlayerAttack(regs, target, spread = false) {
    if (!spread) {
      this.orderAttack(regs, target);
      for (const r of regs) if (r.targetReg === target && !target.truce) {
        r.pressOn = false;
        r.focusedFoe = target;
        for (const s of r.soldiers) if (s.target && s.target.reg !== target) {
          s.target = null;
          s.swarm = false;
          s.searchCd = 0;
        }
      }
      return;
    }
    const mine = regs.filter(r => this.usable(r) && r.side !== target.side);
    if (mine.length <= LINE_ATTACK.from || this.walls.any || target.truce) return this.orderAttack(regs, target);
    const cx = mine.reduce((n, r) => n + r.cx, 0) / mine.length, cz = mine.reduce((n, r) => n + r.cz, 0) / mine.length;
    const dx = target.cx - cx, dz = target.cz - cz, d = Math.hypot(dx, dz) || 1;
    const across = r => (r.cx - cx) * dz / d - (r.cz - cz) * dx / d;
    const foes = this.regs.filter(o => o.side === target.side && !o.gone && !o.routing && !o.truce && o.alive > 0 && this.sees(mine[0].side, o)
      && Math.hypot(o.cx - target.cx, o.cz - target.cz) <= LINE_ATTACK.near).sort((a, b) => across(a) - across(b));
    if (!foes.includes(target)) return this.orderAttack(regs, target);
    // (foot, horse and bows each spread along the enemy line in their own left-to-right order)
    const groups = [mine.filter(r => !this.shoots(r) && !r.engine && !r.T.mounted), mine.filter(r => !this.shoots(r) && !r.engine && r.T.mounted), mine.filter(r => this.shoots(r) || r.engine)];
    for (const g of groups) {
      g.sort((a, b) => across(a) - across(b));
      const to = new Map();
      g.forEach((r, i) => { const f = foes[Math.min(foes.length - 1, Math.floor((i + 0.5) * foes.length / g.length))]; (to.get(f) || to.set(f, []).get(f)).push(r); });
      for (const [f, rs] of to) this.orderAttack(rs, f);
    }
    for (const r of mine) r.pressOn = true;
  }

  // The enemy gate r can walk to from inside, best placed on the way to `to`, and the spot just within it where
  // standing men throw it open (wallsTick). Null if r can reach none.
  gateOut(r, to) {
    let gate = null, best = Infinity, spot = null;
    for (const p of this.walls.pieces) {
      if (!p.gate || p.side === r.side || p.state !== 'up' || p.forced) continue;
      const out = this.walls.outward(p, this.fortHome(p.side)), q = { x: p.x - out.x * 5, z: p.z - out.z * 5, angle: Math.atan2(out.x, out.z) };
      if (!this.nav.reachable(r.side, r.cx, r.cz, q.x, q.z)) continue;
      const sc = Math.hypot(q.x - r.cx, q.z - r.cz) + Math.hypot(to.x - p.x, to.z - p.z);
      if (sc < best) { best = sc; gate = p; spot = q; }
    }
    return gate && { gate, spot };
  }

  // Where an attack (or charge) on t heads, chosen afresh each tick as men die or move: the middle
  // of the men of t that r can get at (on its own bank of a river, and not behind a wall it can't
  // pass), which is the regiment's middle while it stands together. Not the middle of them all:
  // the last few men of a broken regiment, some over a river, have their middle in the water or
  // on the far bank while a man of theirs stands on this one, and the attack went off round by a
  // ford past him (creator, 2026-11-21). With nobody to get at, its nearest man, by the crossing
  // or the breach.
  aimPoint(r, t) {
    const R = this.river, bank = R && R.bank(r.cx, r.cz), walled = this.nav.any;
    let sx = 0, sz = 0, n = 0, near = null, nd = Infinity;
    for (const s of t.soldiers) {
      if (!live(s) || s.captain) continue;
      if ((!R || R.bank(s.x, s.z) === bank) && (!walled || this.nav.reachable(r.side, r.cx, r.cz, s.x, s.z))) { sx += s.x; sz += s.z; n++; }
      const d = Math.hypot(s.x - r.cx, s.z - r.cz);
      if (d < nd) { nd = d; near = s; }
    }
    return n ? { x: sx / n, z: sz / n } : near ? { x: near.x, z: near.z } : { x: t.cx, z: t.cz };
  }

  // Can r walk to t (a regiment, or a spot to move to)? Men manning a wall are got at from inside
  // it, wherever the middle of their line along the walk happens to fall: so, can r get inside?
  reaches(r, t) {
    const p = t.move || (t.posts ? this.fortHome(t.side) : { x: t.cx, z: t.cz });
    return this.nav.reachable(r.side, r.cx, r.cz, p.x, p.z);
  }

  // Foot before bowmen, so the bowmen know which gate the order breaks (coverGate).
  footFirst(regs) { return [...regs].sort((a, b) => this.shoots(a) - this.shoots(b)); }

  // Bowmen sent at (or into) a place behind walls they can't get into: they stand off the gate
  // the foot are breaking, in bowshot of the men on the walls above it, and shoot at will till
  // the way in opens; then on to where they were sent (r.after). Not up to the gate to be shot.
  coverGate(r, gate, t) {
    const out = this.walls.outward(gate, this.fortHome(gate.side)), off = Math.min(40, this.rangeOf(r) * 0.45);
    r.targetReg = null;
    r.dest = { x: gate.x + out.x * off, z: gate.z + out.z * off, angle: Math.atan2(-out.x, -out.z) };
    r.cover = gate; r.after = t; r.reachCd = 1;
    if (r.side === 0 && !(this.time - this.saidCover < 3)) { this.saidCover = this.time; this.event(0, `${this.label(r)} cover the gate from outside until there is a way in.`); }
  }

  // A foe behind walls with every gate on the way shut can't be walked to: rams and foot go
  // for the nearest gate they can reach, ladder men raise ladders on the nearest wall, and
  // once through they go on at the foe (r.after). Horse and bowmen are told why. False when
  // the foe can be reached after all.
  breachFor(r, t, prefer = null) {
    if (r.ai === 'siege' || r.posts || this.reaches(r, t)) return false;
    const E = r.engine, ladders = E?.kind === 'ladder' && !E.ladders.length;
    const up = E?.kind === 'ladder' && E.ladders.find(l => !l.down && l.piece.state === 'up');
    if (up) { this.orderMan([r], up.piece, up.x, up.z); return true; }   // up their own ladders
    if (this.shoots(r) || (E && !ladders && E.kind !== 'ram')) return false;   // they shoot over
    let best = null, bs = Infinity;
    if (!r.T.mounted) for (const p of this.walls.pieces) {
      if (p.side === r.side || p.state !== 'up' || !!p.gate === ladders) continue;
      const f = this.faceSpot(r, p, 0, 1);
      if (!this.nav.reachable(r.side, r.cx, r.cz, f.x, f.z)) continue;
      const mx = (p.a.x + p.b.x) / 2, mz = (p.a.z + p.b.z) / 2;
      const sc = (p === prefer ? -1e6 : 0) + Math.hypot(f.x - r.cx, f.z - r.cz) + Math.hypot(t.cx - mx, t.cz - mz);
      if (sc < bs) { bs = sc; best = p; }
    }
    const say = r.side === 0 && !(this.time - this.saidBreach < 3);
    if (say) this.saidBreach = this.time;
    // Inside the walls already (over the ladders) with the foe outside: out by the nearest gate.
    // Men standing just within it throw it open (the gate loop in wallsTick), then go on (r.after).
    // They used to stand where they were, with only "can't find a way" (QC, 2026-11-21, a storm).
    if (!best && !E) {
      const way = this.gateOut(r, { x: t.cx, z: t.cz });
      if (way) {
        r.targetReg = null;
        r.dest = way.spot;
        r.after = t;
        if (say) this.event(0, `${this.label(r)} make for the gate, to throw it open from inside.`);
        return true;
      }
    }
    if (!best) {
      if (say) this.event(0, r.T.mounted ? `${this.label(r)} can't ride ${t.move ? 'in' : 'at men'} behind a wall: break a gate first.` : `${this.label(r)} can't find a way in${t.move ? '' : ' to them'}.`);
      // Once for each foe, not again every second the order is tried.
      if (!r.T.mounted && r.noWayTo !== t) console.warn(`breachFor: no gate or wall ${r.name} can reach on the way to ${t.name}`);
      r.noWayTo = t;
      r.targetReg = null;
      return true;
    }
    this.orderAttackWall([r], best, (best.a.x + best.b.x) / 2, (best.a.z + best.b.z) / 2);
    r.after = t;
    if (say) this.event(0, `${this.label(r)} can't reach ${t.move ? 'there' : 'them'} inside the walls: ${ladders ? 'raising ladders' : 'breaking a gate'} first.`);
    return true;
  }

  // Foot that have been hacking at a wall have gone ahead of the regiment's anchor (the men run to their places at the
  // wall; the anchor only walks), so when the wall falls they come together where they stand. Otherwise every man is
  // called back to places round an anchor left behind, and the regiment about-faces, walks back, and trickles in.
  gather(r) {
    if (r.engine || r.gone || !r.soldiers) return;
    r.x = r.cx; r.z = r.cz;
    this.assignSlots(r);
  }

  orderHalt(regs) {
    this.dropCast(regs);
    for (const r of regs) {
      if (!this.usable(r) || r.posts) continue;
      r.after = null; r.cover = null;
      r.dest = null;
      r.targetReg = null;
      r.targetWall = null;
      r.x = r.cx; r.z = r.cz;
      this.assignSlots(r);
    }
  }

  setFormation(regs, f) {
    for (const r of regs) {
      if (!this.usable(r) || r.T.engine || r.T.giant || r.posts) continue;
      if (f === 'square' && r.T.mounted) continue;
      if (r.formation === f) continue;
      // A schiltron forms round the middle of the block; other shapes keep the front where it was.
      if (f === 'square') { r.x = r.cx; r.z = r.cz; if (r.dest) r.dest = { ...r.dest }; }
      else if (r.formation === 'square') { r.x = r.cx + Math.sin(r.angle) * 4; r.z = r.cz + Math.cos(r.angle) * 4; }
      r.formation = f;
      r.rearFirst = r.reverseRing = r.pivoting = false;
      r._rings = null;
      this.assignSlots(r);
    }
  }

  setHold(regs, on) { if (on) this.dropCast(regs); for (const r of regs) r.hold = on; }
  // Run: the toggle keeps a regiment running on every order until turned off; hurry runs
  // the order just given (a double-click), and walks again once it is done.
  setRun(regs, on) { for (const r of regs) r.run = on; }
  hurry(regs) { for (const r of regs) if (this.usable(r) && (r.dest || r.targetReg || r.targetWall)) r.runOnce = true; }
  setFireAtWill(regs, on) {
    for (const r of regs) {
      r.fireAtWill = on;
      if (!on && r.casting?.by === 'self') this.endCast(r);   // (a mage told to hold keeps what he was winding up)
    }
  }

  // Charge: at the ordered target, or the nearest enemy ahead. Horse and foot both hit harder for it.
  orderCharge(regs) {
    for (const r of regs) {
      if (!this.usable(r) || r.T.engine || r.T.mage || this.shoots(r)) continue;
      let t = r.targetReg && !r.targetReg.gone ? r.targetReg : null;
      if (!t) {
        let bd = 90;
        for (const o of this.regs) {
          if (o.side === r.side || o.gone || o.routing || o.truce) continue;
          const d = Math.hypot(o.cx - r.cx, o.cz - r.cz);
          const ahead = Math.abs(angleDiff(Math.atan2(o.cx - r.cx, o.cz - r.cz), r.angle)) < 1.2;
          if (ahead && d < bd) { bd = d; t = o; }
        }
      }
      // Nobody ahead: the nearest foe anywhere in reach (60 m), rather than an order that does
      // nothing; beyond that the charge is refused with a word, not run alone across the field.
      if (!t) {
        let bd = 60;
        for (const o of this.regs) {
          if (o.side === r.side || o.gone || o.routing || o.truce) continue;
          const d = Math.hypot(o.cx - r.cx, o.cz - r.cz);
          if (d < bd) { bd = d; t = o; }
        }
      }
      if (!t) { if (r.side === 0 && !(this.time - this.saidCharge < 3)) { this.saidCharge = this.time; this.event(0, `${this.label(r)} has nobody near enough to charge.`); } continue; }
      if (r.hold && r.side === 0) this.event(0, `${this.label(r)} leave off holding and charge.`);
      this.orderAttack([r], t);
      r.chargeUntil = this.time + 10;
      r.charges = (r.charges || 0) + 1;
      for (const s of r.soldiers) s.charged = false;
    }
  }

  // ---- walls: manning, attacking, ladders ----

  // Send regiments onto a stretch of wall (their own, or an enemy's by their ladders).
  // Each soldier takes a post along the walkway, spreading out from where you clicked.
  orderMan(regs, struct, x, z) {
    this.dropCast(regs);
    const owner = struct.side, home = this.fortHome(owner);
    let start = struct;
    for (const r of regs) {
      if (!this.usable(r) || r.T.mounted || r.T.engine || r.T.giant) continue;   // (a giant can't climb or stand on a wall)
      if (start.state !== 'up') continue;
      const access = this.accessUp(r.side, start).filter(a => this.nav.reachable(r.side, r.cx, r.cz, a.ground.x, a.ground.z));
      if (!access.length) { if (r.side === 0) this.event(0, owner === r.side ? 'No tower, gate or stair leads up to that wall.' : 'Raise ladders against that wall first.'); continue; }
      this.clearPosts(r);
      r.dest = null; r.targetReg = null;
      const men = r.soldiers.filter(s => live(s) && !s.captain).length;
      const posts = this.walls.claimPosts(r, start, x, z, men, home);
      if (!posts.length) continue;
      r.access = access;
      r.x = posts.reduce((n, p) => n + p.x, 0) / posts.length;
      r.z = posts.reduce((n, p) => n + p.z, 0) / posts.length;
      const out = posts[0].perch.kind === 'tower' ? { x: posts[0].x - home.x, z: posts[0].z - home.z } : this.walls.outward(posts[0].perch, home);
      r.angle = Math.atan2(out.x, out.z) + (owner === r.side ? 0 : Math.PI);
      // The nearest soldiers take the nearest posts.
      const list = r.soldiers.filter(s => live(s) && !s.captain);
      const order = posts.map((p, i) => i);
      list.sort((a, b) => Math.hypot(a.x - posts[0].x, a.z - posts[0].z) - Math.hypot(b.x - posts[0].x, b.z - posts[0].z));
      list.forEach((s, i) => { s.slot = order[i] ?? i; });
      r.alive = list.length;
      // Several regiments sent together fill the wall one after another.
      start = posts.at(-1).perch;
      x = posts.at(-1).x; z = posts.at(-1).z;
    }
  }

  // Ways up onto the wall network that contains `struct`, for one side:
  // its own towers and gates, and its own ladders.
  accessUp(side, struct) {
    const out = [];
    const net = this.network(struct);
    for (const s of net) {
      if (s.state !== 'up') continue;
      // Any tower's stairs, from inside; an enemy's only once you are in.
      if (s.kind === 'tower') out.push({ kind: 'tower', ground: this.towerFoot(s, side), top: { x: s.x, z: s.z, perch: s } });
      if (s.side === side && s.gate) out.push({ kind: 'gate', ground: { x: s.x, z: s.z }, top: { x: s.x, z: s.z, perch: s } });
    }
    for (const l of this.walls.ladders) if (l.side === side && net.has(l.piece)) out.push({ kind: 'ladder', ladder: l, ground: l.foot, top: { x: l.x, z: l.z, perch: l.piece } });
    return out;
  }

  // Ways down from the walls for a soldier of `side`: any tower (its stairs run inside),
  // its own gates, and its own ladders (back outside).
  accessDown(side, perch) {
    const out = [];
    const net = this.network(perch);
    for (const s of net) {
      if (s.state !== 'up') continue;
      if (s.kind === 'tower') out.push({ kind: 'tower', ground: this.towerFoot(s, side), top: { x: s.x, z: s.z, perch: s } });
      if (s.side === side && s.gate) out.push({ kind: 'gate', ground: { x: s.x, z: s.z }, top: { x: s.x, z: s.z, perch: s } });
    }
    for (const l of this.walls.ladders) if (l.side === side && net.has(l.piece)) out.push({ kind: 'ladder', ladder: l, ground: l.foot, top: { x: l.x, z: l.z, perch: l.piece } });
    return out;
  }

  // Where men step on and off a tower's stairs: at its inner foot, toward its owner's home.
  towerFoot(t, side) {
    const h = this.fortHome(t.side), dx = h.x - t.x, dz = h.z - t.z, d = Math.hypot(dx, dz) || 1;
    return { x: t.x + dx / d * (t.M.towerR + 2), z: t.z + dz / d * (t.M.towerR + 2) };
  }

  // Every standing piece and tower joined to this one along the walkway.
  network(struct) {
    if (struct._net && struct._netV === this.walls.version) return struct._net;
    const seen = new Set([struct]), q = [struct];
    while (q.length) {
      const s = q.pop();
      for (const o of this.walls.neighbours(s)) if (!seen.has(o) && o.state === 'up') { seen.add(o); q.push(o); }
    }
    for (const s of seen) { s._net = seen; s._netV = this.walls.version; }
    return seen;
  }

  // Attack a wall, gate, tower or building. Engines work it; ladder men raise ladders;
  // foot soldiers climb friendly ladders nearby, or hack at it (wood and gates give way, stone barely).
  orderAttackWall(regs, struct, x, z) {
    this.dropCast(regs);
    for (const r of regs) {
      if (!this.usable(r) || struct.side === r.side) continue;
      const E = r.engine;
      if (E?.kind === 'ladder' && !E.ladders.length) {
        if (!struct.wall || struct.kind !== 'piece' || struct.gate) { if (r.side === 0) this.event(0, 'Ladders go against a stretch of wall, not a gate or tower.'); continue; }
        this.clearPosts(r); r.dest = null; r.targetReg = null;
        r.targetWall = struct; r.wallPoint = { x, z };
        continue;
      }
      if (!E && struct.wall && struct.kind === 'piece' && !r.T.mounted && !r.T.giant) {
        const ladder = this.walls.ladders.find(l => l.side === r.side && this.network(l.piece).has(struct)
          && Math.hypot(l.x - x, l.z - z) < 60);
        if (ladder) { this.orderMan([r], ladder.piece, ladder.x, ladder.z); continue; }
        // Swords barely mark stone: say so once, the first time men are sent at it bare-handed.
        if (r.side === 0 && struct.M.melee < 0.1 && !this.saidStone) { this.saidStone = true; this.event(0, 'Swords do little against stone. Raise ladders, bring a ram, or break it with stones first.'); }
      }
      this.clearPosts(r);
      r.dest = null; r.targetReg = null; r.cover = null;
      r.targetWall = struct; r.wallPoint = { x, z };
      if (E) E.ready = 0;
      if (r.T.giant) this.giantOrdered(r, struct);
    }
  }

  // A point on a structure's outer face for soldier k of n to stand and strike at.
  faceSpot(r, struct, k, n) {
    const home = this.fortHome(struct.side);
    if (struct.wall && struct.kind === 'piece') {
      const out = this.walls.outward(struct, home);
      const w = struct.gate ? 0.5 : 0.8;
      const t = n <= 1 ? 0.5 : 0.5 - w / 2 + w * (k % Math.max(1, Math.floor(struct.len / 1.2))) / Math.max(1, Math.floor(struct.len / 1.2) - 1);
      const rank = Math.floor(k / Math.max(1, Math.floor(struct.len / 1.2)));
      const off = struct.M.thick / 2 + 1 + rank * 1.2;
      return { x: struct.a.x + (struct.b.x - struct.a.x) * t + out.x * off, z: struct.a.z + (struct.b.z - struct.a.z) * t + out.z * off, front: rank === 0 };
    }
    const R = struct.wall ? struct.M.towerR : struct.B.radius;
    const base = Math.atan2(r.cx - struct.x, r.cz - struct.z);
    const a = base + ((k % 12) - 5.5) * 0.18, rr = R + 1.2 + Math.floor(k / 12) * 1.2;
    return { x: struct.x + Math.sin(a) * rr, z: struct.z + Math.cos(a) * rr, front: k < 12 };
  }

  structGone(s) { return !s || s.removed || s.state === 'broken' || s.state === 'ruined' || (!s.wall && s.hp <= 0); }

  hitStructure(s, dmg, kind) {
    // (Stout gates: the gate is as if half as strong again)
    if (s.wall) return this.walls.damage(s, s.gate && this.hallFor ? dmg / (this.hall(s.side, 'gates')?.n || 1) : dmg, kind);
    // A town building: stone and rams knock it about; swords do little.
    if (s.state === 'ruined' || s.removed) return false;
    s.hp -= dmg * (kind === 'melee' ? 0.3 : 0.6);
    if (s.hp <= 0) { s.hp = 0; this.onRuin?.(s); return true; }
    return false;
  }

  onWallBreak(s) {
    const what = s.kind === 'tower' ? 'tower' : s.gate ? 'gate' : 'wall';
    this.event(s.side, `${s.side === 0 ? 'Our' : 'The enemy'} ${what} has been broken!`);
    audio.play('gate', s, this); // audio
    // Men on it come down with it.
    for (const o of this.soldiers) {
      if (!live(o) || o.perch !== s) continue;
      o.level = 0; o.perch = null; o.climb = 0; o.route = null;
      o.y = this.heightAt(o.x, o.z);
      this.hurt(o, 5);
    }
    // Regiments posted along it look for posts again, or stand down where they are.
    for (const r of this.regs) {
      if (!r.posts || !r.posts.some(p => p.perch === s)) continue;
      const keep = r.posts.find(p => p.perch !== s && p.perch.state === 'up');
      if (keep) this.orderMan([r], keep.perch, keep.x, keep.z);
      else { this.clearPosts(r); r.x = r.cx; r.z = r.cz; this.assignSlots(r); }
    }
  }

  // ---- siege extras: boiling oil, mines, terms, hunger ----

  // Men up on a gate or tower pour boiling oil on whoever is at its foot, every 20 s:
  // a scald that gets under a ram's roof and shakes the men it falls on.
  pourOil() {
    const manned = new Map();
    for (const s of this.soldiers) {
      const p = s.perch;
      if (!live(s) || s.level !== 1 || !p || p.side !== s.reg.side || p.state !== 'up' || !(p.gate || p.kind === 'tower')) continue;
      manned.set(p, s.reg.side);
    }
    for (const [p, side] of manned) {
      if (this.time < (p.oilAt || 0)) continue;
      const home = this.fortHome(side), out = Math.hypot(p.x - home.x, p.z - home.z);
      let at = null, bd = Infinity;
      this.forNear(p.x, p.z, 7, o => {
        if (o.reg.side === side || o.reg.truce || o.level !== 0 || o.climb > 0) return;
        const d = Math.hypot(o.x - p.x, o.z - p.z);
        if (d < 7 && Math.hypot(o.x - home.x, o.z - home.z) > out - 1 && d < bd) { bd = d; at = o; }
      });
      if (!at) continue;
      p.oilAt = this.time + (this.hall(side, 'oil')?.n || 20);   // (Oil and pitch)
      const x = at.x, z = at.z, shaken = new Set();
      this.forNear(x, z, 3.5, o => {
        if (o.reg.side === side || o.reg.truce || o.level !== 0 || Math.hypot(o.x - x, o.z - z) > 3.2) return;
        shaken.add(o.reg);
        this.hurt(o, 9, null, null, 'oil');
      });
      for (const r of shaken) { r.morale -= 6; if (r.engine?.maxHp) r.engine.hp -= 40; }
      this.pours.push({ x, z, y: this.heightAt(x, z), time: this.time });
      if (this.pours.length > 20) this.pours.shift();
      if (!(this.oiled ||= [false, false])[side]) { this.oiled[side] = true; this.event(side, side ? 'Boiling oil pours down from the walls!' : 'Our men pour boiling oil on the attackers!'); }
    }
  }

  // Attackers dig under a stretch of wall from a sap 45 m out; when the mine is done the
  // stretch and its neighbours come down. A third of the way in, the defenders hear it and
  // can dig a counter-mine from inside to break into it first.
  orderMine(regs, piece) {
    regs = regs.filter(r => this.usable(r) && !r.engine && !r.T.mounted && !r.T.giant && !r.T.mage && r.side !== piece.side);
    if (!regs.length || piece.state !== 'up' || !piece.wall) return null;
    const side = regs[0].side;
    let m = this.mines.find(m => m.piece === piece && m.side === side && !m.done && !m.lost);
    const home = this.fortHome(piece.side), dx = piece.x - home.x, dz = piece.z - home.z, d = Math.hypot(dx, dz) || 1;
    if (!m) {
      m = { side, piece, x: piece.x + dx / d * 45, z: piece.z + dz / d * 45, ix: piece.x - dx / d * 10, iz: piece.z - dz / d * 10, progress: 0, counter: 0, heard: false, done: false, lost: false };
      this.mines.push(m);
      this.event(side, side ? 'The enemy is digging somewhere outside the walls.' : 'Our men start digging a mine.');
    }
    this.orderMove(regs, m.x, m.z, Math.atan2(-dx, -dz));
    for (const r of regs) { r.mine = m; r.mineAt = r.dest && { x: r.dest.x, z: r.dest.z }; }
    return m;
  }

  // Defenders dig toward a mine they have heard, from inside the wall.
  orderCounterMine(regs, m) {
    regs = regs.filter(r => this.usable(r) && !r.engine && !r.T.mounted && !r.T.giant && !r.T.mage && r.side !== m.side);
    if (!regs.length || m.done || m.lost) return;
    this.orderMove(regs, m.ix, m.iz, Math.atan2(m.x - m.ix, m.z - m.iz));
    for (const r of regs) { r.mine = m; r.mineAt = r.dest && { x: r.dest.x, z: r.dest.z }; }
  }

  // The nearest mine `side` has heard under its own walls.
  heardMine(side, x = 0, z = 0) {
    let best = null, bd = Infinity;
    for (const m of this.mines) {
      if (m.side === side || !m.heard || m.done || m.lost) continue;
      const d = Math.hypot(m.x - x, m.z - z);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }

  minesTick() {
    if (!this.mines.length) return;
    const work = new Map(), counter = new Map();
    for (const r of this.regs) {
      const m = r.mine;
      if (!m) continue;
      if (m.done || m.lost || !this.usable(r) || r.targetReg || r.posts || r.targetWall) { r.mine = null; continue; }
      // Each regiment works from its own place along the sap (where it was sent).
      const own = m.side === r.side, at = r.mineAt || (own ? m : { x: m.ix, z: m.iz });
      if (r.dest && Math.hypot(r.dest.x - at.x, r.dest.z - at.z) > 3) { r.mine = null; continue; }
      if (r.dest || r.engaged > 0 || Math.hypot(r.x - at.x, r.z - at.z) > 6) continue;
      (own ? work : counter).set(m, ((own ? work : counter).get(m) || 0) + r.alive);
    }
    for (const m of this.mines) {
      if (m.done || m.lost) continue;
      if (m.piece.state !== 'up') { m.lost = true; continue; }
      m.progress = Math.min(1, m.progress + (work.get(m) || 0) / MINE_WORK);
      if (m.heard) m.counter += counter.get(m) || 0;
      if (!m.heard && m.progress > 0.35) {
        m.heard = true;
        this.event(1 - m.side, m.side ? 'Digging is heard under our wall! Send men to counter-mine (U).' : 'The defenders have heard our mine.');
      }
      if (m.counter >= COUNTER_WORK) {
        // The counter-miners break in: a fight in the dark, and the mine is lost.
        m.lost = true;
        const miners = this.regs.filter(r => r.mine === m && r.side === m.side);
        for (const r of miners) {
          let n = Math.ceil(r.alive * 0.25);
          for (const s of r.soldiers) if (n > 0 && live(s) && !s.captain) { this.kill(s); n--; }
          r.morale -= 15; r.mine = null;
        }
        for (const r of this.regs) if (r.mine === m) r.mine = null;
        this.event(1 - m.side, m.side ? 'Our counter-miners broke into the mine and collapsed it!' : 'They broke into our mine; it is lost.');
        continue;
      }
      if (m.progress >= 1) {
        m.done = true;
        const near = this.walls.structures().filter(s => s.side === m.piece.side && s.state === 'up' && Math.hypot(s.x - m.piece.x, s.z - m.piece.z) < 9);
        for (const s of near) this.walls.damage(s, s.hp + 1e4, 'stone');
        for (const r of this.regs) if (r.mine === m) r.mine = null;
        this.event(m.side, m.side ? 'A mine is fired under our wall: it comes down!' : 'Our mine is fired: the wall comes down!');
      }
    }
  }

  // A starving garrison: lower spirits and men who tire fast. h 0 (fed) .. 1 (starving).
  setHunger(side, h) {
    this.hunger[side] = Math.max(0, Math.min(1, h));
    if (h >= 0.3) this.event(side, side ? 'The garrison is starving.' : 'Our men are starving.');
  }

  // A garrison (the side with walls) that can't win asks for terms: few men left against
  // many with the walls breached, or hunger. The side holding a place (this.holder, walled
  // or not) also asks when its hopeless() says so: under a third of the other's strength
  // (economy.js HOPELESS). Only where termsAllowed. onTerms(offer) lets the campaign
  // attach conditions; the player answers with acceptTerms or refuseTerms.
  checkTerms() {
    this.dropStaleTerms();
    if (this.terms || this.winner !== null || this.surrendered !== null) return;
    for (const side of [0, 1]) {
      const walled = this.walls.structures().some(s => s.side === side), H = this.holder?.side === side ? this.holder : null;
      if (!walled && !H) continue;
      if (this.holder?.side === side && this.holder.pressed && !this.holder.pressed()) continue;
      if (this.time < ((this.termsWait ||= [0, 0])[side])) continue;
      const men = k => this.regs.filter(r => r.side === k && this.usable(r) && !r.truce).reduce((n, r) => n + r.alive, 0);
      const mine = men(side), theirs = men(1 - side);
      // (a held place with no soldiers left can still yield: its people are spared)
      if (!theirs || (!mine && !H)) continue;
      const breached = this.walls.pieces.some(p => p.side === side && (p.state === 'broken' || p.forced));
      const h = this.hunger[side], odds = mine / theirs;
      const hopeless = H?.hopeless();
      const grit = this.grit[side];
      if (hopeless || (walled && odds < (0.2 + h * 0.4) * grit && (breached || h >= 0.5 || odds < 0.1 * grit))) {
        this.terms = { side, time: this.time };
        this.event(side, side ? 'The garrison asks for terms.' : 'Our garrison cannot hold: we could yield on terms.');
        this.onTerms?.(this.terms);
        return;
      }
    }
  }

  // An offer is only as good as the attack that brought it: with nobody pressing the holder
  // any more (relieved, gone, at peace), it is off (QC, 2026-11-28: it was accepted at peace).
  dropStaleTerms() {
    const T = this.terms, H = this.holder;
    if (T && H?.side === T.side && H.pressed && !H.pressed()) this.terms = null;
    return !this.terms;
  }

  // The garrison yields and marches out; the battle is won by the other side.
  acceptTerms() {
    const T = this.terms;
    if (!T) return;
    this.terms = null;
    this.surrendered = T.side;
    for (const r of this.regs) if (r.side === T.side && !r.gone) this.disband(r);
    this.winner = 1 - T.side;
    this.event(this.winner, T.side ? 'The garrison yields and marches out.' : 'Our garrison yields and marches out.');
  }

  // Fight on: the garrison takes heart from defiance; no new offer for 90 s.
  refuseTerms() {
    const T = this.terms;
    if (!T) return;
    this.terms = null;
    (this.termsWait ||= [0, 0])[T.side] = this.time + 90;
    for (const r of this.regs) if (r.side === T.side && this.usable(r)) r.morale += 10;
  }

  // ---- riders ----
  // Captains and vassals in person command; lords and kin are blood (specs/V2_5_CHARACTERS_IN_ARMIES.md). Any number
  // ride on a side. An entry: { person, kind: 'command' | 'blood', lord (the person for a lord, else false), captain (the
  // person, for a command rider), house (an ally's lord's house; null: the side's own), side, reg, soldier, effects,
  // startXp, startHp, died }. `person` is plain data: { name, level, alive, ... }. The battle never writes that he died:
  // what became of him is the world's to say, from the reports.

  // The first captain and the first lord of each side, for those that look for one a side.
  get captains() { return [0, 1].map(side => this.riders.find(R => R.side === side && R.captain) || null); }
  get lords() { return [0, 1].map(side => this.riders.find(R => R.side === side && R.lord) || null); }
  ridersOf(side) { return this.riders.filter(R => R.side === side); }

  // A named captain rides with one regiment. Plain data, so armies can save it: { name, level, xp, alive, battles }.
  setCaptain(side, captain, reg, opts = {}) { return this.addRider(side, captain, 'command', reg, opts); }

  // One more soldier in a regiment, hard to kill. kind: 'command' (captains, vassals), 'lord' or 'kin'. opts: effects
  // (presence, captains.js; worked out from the person if not given), house (an ally's), level (a vassal's).
  addRider(side, person, kind, reg, { effects = null, house = null, level = person?.level ?? 1 } = {}) {
    if (!person || person.alive === false || !reg || reg.gone) return null;
    // (seated again, as in a village that has been fought over before: the old seat goes)
    this.riders = this.riders.filter(R => R.person !== person);
    const lord = kind === 'lord', command = kind === 'command';
    effects ||= presenceEffects(kind, { level, traits: person.traits });
    const lvl = effects.find(e => e.key === 'command' && e.reach === 'own')?.n ?? level;
    const s = this.makeSoldier(reg, -1, reg.angle);
    s.captain = person;                  // rides apart from the ranks
    if (lord) { s.lordOf = side; s.prowess = person.prowess || 0; }   // (how good they are in a duel: lordsheet.js)
    // A woman lord or kin (lady: true, sex 'f', or a name starting "Lady") has her own model.
    s.look = command ? 'captain' : person.lady || person.sex === 'f' || /^Lady\b/.test(person.name || '') ? 'lady' : lord ? 'lord' : 'captain';
    const fx = selfOf(effects);
    s.hp = (lord ? RIDE_T.lordHp : command ? RIDE_T.captainHp + lvl * RIDE_T.hpPerLevel : RIDE_T.kinHp) * fx.hp;
    s.championHonours = fx;
    // Where beside the others he rides: the captain behind the middle, the lord to one side, the rest further out.
    const taken = new Set(this.riders.filter(R => R.reg === reg && !R.died).map(R => R.soldier.rideOff));
    s.rideOff = [lord ? 5 : 0, 0, 5, -5, 10, -10, 15, -15, 20, -20].find(o => !taken.has(o)) ?? 0;
    if (command) {
      s.x = reg.cx - Math.sin(reg.angle) * 6 + Math.cos(reg.angle) * s.rideOff; s.z = reg.cz - Math.cos(reg.angle) * 6 - Math.sin(reg.angle) * s.rideOff;
      s.lx = s.x; s.lz = s.z;
    } else {
      // Behind the last rank, where the lord and the bannerman beside him show clearly.
      const g = this.goalOf(s);
      s.x = s.lx = g.x; s.z = s.lz = g.z;
    }
    s.y = this.heightAt(s.x, s.z);
    reg.soldiers.push(s);
    this.soldiers.push(s);
    if (command) reg.captain ||= person;
    this.riders.push({ person, kind: command ? 'command' : 'blood', lord: lord ? person : false, ...(command ? { captain: person } : {}),
      house, side, reg, soldier: s, effects, self: fx, startXp: person.xp, startHp: s.hp, died: false });
    if (effects.some(e => e.honour)) this.hasHonours = true;
    if (fx.fear) this.hasFear = true;
    return s;
  }

  // A person who stands as a regiment of one, mage or hero (magic.js addRiderMage, addRiderHero): one soldier with his own
  // name, health and look, entered as a rider so he is reported like anyone who rides. `rider`: what marks his entry
  // (mage: true, hero: true, his kind, effects, house...). The one base both are made on.
  placeRiderUnit(side, person, key, { name, hp, look, at, rider }) {
    // (seated again, as in a village fought over before: the old regiment goes)
    this.removeRiderUnit(person);
    const reg = this.addRegiment(side, key, at.x, at.z, at.angle ?? (side === 0 ? Math.PI : 0), { name });
    const s = reg.soldiers[0];
    reg.T = { ...reg.T, hp };   // (his own health: what Mend measures against)
    s.hp = hp;
    s.look = look;
    this.riders.push({ person, side, reg, soldier: s, startHp: hp, startXp: person.xp, died: false, ...rider });
    return reg;
  }
  // His regiment off the field (he has gone home, or is seated again).
  removeRiderUnit(person) {
    for (const R of this.riders.filter(R => (R.mage || R.hero) && R.person === person)) if (!R.reg.gone) this.disband(R.reg);
    this.riders = this.riders.filter(R => !((R.mage || R.hero) && R.person === person));
  }

  // A lord, a captain or kin on the field on his own (the creator, 2026-12-01): a regiment of one, mounted, with his own
  // hit points and blows, entered as a rider so he is reported like anyone who rides. His help (effects) reaches the
  // regiments near him. The one way a person who is not a mage takes the field: fieldRiders, the practice battle and
  // every fight use it. opts: effects, house, level, at ({ x, z, angle }).
  addRiderHero(side, person, kind, { effects = null, house = null, level = person?.level ?? 1, at = null, quiet = false } = {}) {
    if (!person || person.alive === false) return null;
    const lord = kind === 'lord', command = kind === 'command';
    effects ||= presenceEffects(kind, { level, traits: person.traits });
    const lvl = effects.find(e => e.key === 'command' && e.reach === 'own')?.n ?? level, body = effects.find(e => e.key === 'body')?.n ?? 0;
    // (a little behind the middle of the line, 7 m apart, as mages stand: mageSpots)
    const before = this.riders.filter(R => R.side === side && R.hero && !R.died).length;
    const spot = at || this.mageSpots(side, before + 1, null, null, RIDE_T.heroApart, RIDE_T.heroBehind)[before];
    const fx = selfOf(effects), hp = (lord ? RIDE_T.lordHp : command ? RIDE_T.captainHp + lvl * RIDE_T.hpPerLevel : RIDE_T.kinHp) * fx.hp;
    const reg = this.placeRiderUnit(side, person, 'hero', { name: person.name, hp, at: spot,
      look: command ? 'captain' : person.lady || person.sex === 'f' || /^Lady\b/.test(person.name || '') ? 'lady' : lord ? 'lord' : 'captain',
      rider: { kind: command ? 'command' : 'blood', lord: lord ? person : false, ...(command ? { captain: person } : {}), hero: true, house, effects, self: fx } });
    const s = reg.soldiers[0];
    // (his blows grow with his level; a lord's with his prowess: lordsheet.js)
    reg.T = { ...reg.T, dmg: (reg.T.dmg + (lord ? (person.prowess || body) : body || lvl) * 0.5) * fx.dmg };
    s.championHonours = fx;
    if (fx.fear) this.hasFear = true;
    if (lord) { s.lordOf = side; s.prowess = person.prowess || 0; }
    reg.heroRider = person.pid ?? null;
    reg.captain = person;
    if (effects.some(e => e.honour)) this.hasHonours = true;
    if (lord && !quiet) this.event(side, side ? `${person.name} rides with the enemy.` : `${person.name} takes the field.`);
    return reg;
  }
  removeHero(person) { this.removeRiderUnit(person); }

  // Fearsome: the enemy regiments beside him lose heart, a little each second.
  fearTick(dt) {
    for (const R of this.riders) {
      const f = R.self?.fear;
      if (!f || R.died || !R.soldier?.alive) continue;
      for (const r of this.regs) if (r.side !== R.side && this.usable(r) && !r.T.lone && !r.T.engine && Math.hypot(R.soldier.x - r.cx, R.soldier.z - r.cz) <= f.m) r.morale -= f.rate * dt;
    }
  }

  // ---- joining and leaving a regiment (the creator, 2026-12-01) ----
  // A hero joins a regiment and rides seated with it as a lord or captain always did (his help is then its own, or the
  // army's); he leaves it and stands beside it on his own. Both keep his hit points, his help and his record.

  // The regiment a hero would join: the nearest of his side's that stands and is a body of men. null: none.
  joinCandidate(hero) {
    let best = null, bd = Infinity;
    for (const r of this.regs) {
      if (r.side !== hero.side || !this.usable(r) || r.T.lone || r.T.engine || r.alive < 1) continue;
      const d = Math.hypot(r.cx - hero.cx, r.cz - hero.cz);
      if (d < bd) { best = r; bd = d; }
    }
    return best;
  }
  // The hero rides to the regiment and joins it on arrival (right-click on it, or his Join button); any other order of his
  // cancels it.
  orderJoin(heroes, reg) {
    for (const h of heroes) {
      if (!h.T.hero || !this.usable(h) || !reg || reg.side !== h.side || reg.T.lone || reg === h) continue;
      h.joinTarget = reg;
      h.joinAt = -99;
      this.updateJoin(h);
    }
  }
  updateJoin(h) {
    const reg = h.joinTarget;
    if (!reg) return;
    // (another order, or the regiment gone: he stays as he is)
    if (!this.usable(reg) || !this.usable(h) || h.targetReg || h.hold || (h.dest && h.dest !== h.joinDest && this.time - h.joinAt > 0.2)) { h.joinTarget = h.joinDest = null; return; }
    let near = Infinity;
    for (const s of reg.soldiers) if (live(s) && !s.captain) near = Math.min(near, Math.hypot(s.x - h.cx, s.z - h.cz));
    if (near <= RIDE_T.joinAt) { h.joinTarget = h.joinDest = null; this.joinHero(h, reg); return; }
    if (this.time - h.joinAt >= 1) {
      h.joinAt = this.time;
      this.orderMove([h], reg.cx, reg.cz, Math.atan2(reg.cx - h.cx, reg.cz - h.cz));
      this.hurry([h]);   // (he rides: a joining is not a stroll)
      h.joinDest = h.dest;
    }
  }
  // Seats the hero (his regiment of one) among the men of `reg`. { ok, why }.
  joinHero(hero, reg) {
    const R = this.riders.find(o => o.reg === hero && o.hero && !o.died);
    if (!R) return { ok: false, why: 'He is not standing on his own' };
    if (!this.usable(reg) || reg.side !== R.side || reg.T.lone || reg.T.engine) return { ok: false, why: 'He cannot join that' };
    const hp = R.soldier.hp, kind = R.lord ? 'lord' : R.kind === 'command' ? 'command' : 'kin', copy = { startHp: R.startHp, startXp: R.startXp, melee: R.melee, dueled: R.dueled, duelWon: R.duelWon };
    this.disband(hero);
    this.riders = this.riders.filter(o => o !== R);
    const s = this.addRider(R.side, R.person, kind, reg, { effects: R.effects, house: R.house });
    const N = this.riders.find(o => o.person === R.person);
    if (!s || !N) return { ok: false, why: 'He could not take a place there' };
    s.hp = hp;
    Object.assign(N, copy);
    this.event(R.side, `${R.person.name} joins the ${reg.name}.`);
    return { ok: true };
  }
  // The rider seated in `reg` steps out and stands beside it. { ok, why }.
  leaveRegiment(R) {
    if (!R || R.hero || R.mage || R.died || !R.soldier?.alive) return { ok: false, why: 'He is not riding with a regiment' };
    const reg = R.reg, s = R.soldier, hp = s.hp, kind = R.lord ? 'lord' : R.kind === 'command' ? 'command' : 'kin', copy = { startHp: R.startHp, startXp: R.startXp, melee: R.melee, dueled: R.dueled, duelWon: R.duelWon };
    // (out of the ranks without a trace: he did not fall)
    s.gone = true;
    reg.soldiers = reg.soldiers.filter(o => o !== s);
    this.soldiers = this.soldiers.filter(o => o !== s);
    this.version++; // Replacing the mounted soldier keeps the count steady but changes the model list.
    this.riders = this.riders.filter(o => o !== R);
    if (reg.captain === R.person) reg.captain = this.riders.find(o => o.reg === reg && o.captain && !o.died)?.person || null;
    // (beside the regiment, a little behind its middle)
    const side = reg.angle + Math.PI / 2, half = reg.files * (reg.T.spacing || 1.5) / 2 + 6, n = this.riders.filter(o => o.hero && o.reg && Math.hypot(o.reg.cx - reg.cx, o.reg.cz - reg.cz) < half + 12).length;
    const dir = n % 2 ? -1 : 1;
    const at = { x: reg.cx + Math.sin(side) * half * dir - Math.sin(reg.angle) * 6, z: reg.cz + Math.cos(side) * half * dir - Math.cos(reg.angle) * 6, angle: reg.angle };
    const h = this.addRiderHero(R.side, R.person, kind, { effects: R.effects, house: R.house, at, quiet: true });
    if (!h) return { ok: false, why: 'He could not stand there' };
    h.soldiers[0].hp = hp;
    Object.assign(this.riders.find(o => o.reg === h), copy);
    this.event(R.side, `${R.person.name} leaves the ${reg.name} and stands on his own.`);
    return { ok: true };
  }
  // The rider seated with a regiment who would leave it first: the lord, then the captain, then kin.
  seatedIn(reg) {
    const list = this.riders.filter(R => R.reg === reg && !R.hero && !R.mage && !R.died && R.soldier?.alive);
    return list.find(R => R.lord) || list.find(R => R.captain) || list[0] || null;
  }

  // The honour `key` reaching regiment r from a rider of its side, or null: the whole army, the kinds it names
  // (honourst.js). One of a key counts once.
  honourIn(r, key) {
    if (!this.hasHonours) return null;
    for (const R of this.riders) {
      if (R.side !== r.side || R.died || R.person.alive === false) continue;
      // (a Captain honour reaches only the regiment he leads, a Champion's only himself, a General's the whole army)
      for (const e of R.effects) if (e.honour && e.key === key && e.reach !== 'self' && (e.reach !== 'own' || R.reg === r) && reachesKind(e.only, r.T)) return e;
    }
    return null;
  }

  // The Walls honour `key` of the place that side holds here, or null (world.js sets hallFor).
  hall(side, key) { return this.hallFor?.(side, key) || null; }

  // The best of one kind of help reaching a regiment, from any living rider of its side.
  reaching(r, key) {
    let best = 0;
    for (const R of this.riders) {
      if (R.side !== r.side || R.died || R.person.alive === false) continue;
      for (const e of R.effects) {
        if (e.key !== key || e.n <= best) continue;
        // (one reach each, ridet.js REACH_WORDS: 'self' reaches no regiment, and 'own' only the one he leads: seated, or himself alone)
        if (e.reach === 'army' || (e.reach === 'own' ? R.reg === r : e.reach === 'near' && Math.hypot(R.soldier.x - r.cx, R.soldier.z - r.cz) < e.m)) best = e.n;
      }
    }
    return best;
  }
  // Morale and fighting help: the best command within reach, and the best blood.
  captainBonus(r) { return this.riders.length ? this.reaching(r, 'command') : 0; }
  lordBonus(r) { return this.riders.length ? this.reaching(r, 'blood') : 0; }

  // Whether soldier t is a lord with a man of their guard still alive in their regiment.
  guarded(t) {
    const R = this.riders.find(R => R.soldier === t);
    return !!R?.lord && !R.died && t.reg.soldiers.some(s => !s.captain && s.alive);
  }
  // The guard thinning is said once, to both sides (rule 1.2). With nobody left to guard a lord, fallen to the last man
  // where they stood (not run off the field), they are struck down.
  watchGuard(r) {
    for (const R of this.riders) {
      if (R.reg !== r || !R.lord || R.died || R.hero) continue;
      if (!r.routing && !r.soldiers.some(s => !s.captain && s.alive) && live(R.soldier) && !R.soldier.duel) { this.kill(R.soldier); continue; }
      if (R.warned || r.alive >= r.initial * SUCCESSION_T.guardWarn) continue;
      R.warned = true;
      const yours = R.side === 0 && R.person.side === 0;
      this.event(R.side, yours ? 'Your guard is thinning: pull them back, or you may fall.'
        : R.side === 1 ? `${R.person.name}'s guard is breaking: cut them down and ${R.person.sex === 'f' ? 'she' : 'he'} is yours.`
        : `${R.person.name}'s guard is thinning.`);
    }
  }

  // A rider's hit points are spent: he is off the field, and both armies feel it.
  riderDown(R) {
    if (R.died) return;
    R.died = true;
    // (a mage is a regiment of his own: what his fall does to both armies is magic.js mageDied's)
    if (R.mage) { this.onRiderDown?.(R); return; }
    const side = R.side, name = R.person.name;
    const [own, foe] = RIDE_T.shock[R.lord ? 'lord' : R.kind === 'command' ? 'command' : 'kin'];
    this.event(side, R.lord ? (side ? `The enemy lord, ${name}, has fallen!` : `${name} has fallen!`)
      : R.kind === 'command' ? `${side ? 'The enemy captain' : 'Our captain'}, ${name}, has fallen!`
      : `${name}${side ? ', of the enemy\'s blood,' : ''} has fallen!`);
    // (a lord's own house feels his fall in full, the other houses of his side by half)
    const part = r => (!R.lord || (r.spec?.sworn ?? r.rideHouse ?? null) === R.house ? 1 : RIDE_T.allyShock);
    for (const r of this.regs) if (r.side === side && this.usable(r)) r.morale -= own * part(r);
    for (const r of this.regs) if (r.side !== side && this.usable(r)) r.morale = Math.min(r.T.morale + 10, r.morale + foe);
    if (R.kind === 'command') R.reg.captain = this.riders.find(o => o !== R && o.reg === R.reg && o.captain && !o.died)?.person || null;
    this.onRiderDown?.(R);
  }
  captainDied(c) { this.riderDown(c); }

  // ---- champion duels ----

  // One side's champion challenges the other to single combat before or during a battle
  // (Dunmore's challenge). champion: { name, level }. The player answers acceptDuel() or
  // refuseDuel(); a challenge from the player is taken up at once. decides: the duel
  // settles the whole battle.
  challenge(side, champion, { decides = false } = {}) {
    if (this.duel || this.winner !== null) return;
    this.duelOffer = { side, champion, decides };
    this.event(0, side ? `${champion.name} challenges you to single combat${decides ? ' to settle the battle' : ''}!` : `${champion.name} challenges the enemy to single combat.`);
    if (side === 0) this.acceptDuel();
  }

  // Who fights for a side: its lord, else its captain, else a champion stepping out of
  // its best foot regiment. Their hurt is real, and so is a fall.
  champion(side, data) {
    const fit = R => R.side === side && !R.died && live(R.soldier);
    const R = this.riders.find(R => R.lord && fit(R)) || this.riders.find(R => R.captain && fit(R));
    if (R) return R.soldier;
    const reg = this.regs.filter(r => r.side === side && this.usable(r) && !r.engine && !r.T.range && !r.posts)
      .sort((a, b) => (b.T.atk + defOf(b) + b.vet * 2) - (a.T.atk + defOf(a) + a.vet * 2))[0];
    if (!reg) return null;
    const lvl = data?.level || 2;
    const s = this.makeSoldier(reg, -1, reg.angle);
    s.captain = { name: data?.name || (side ? 'The enemy champion' : 'Our champion'), level: lvl, alive: true, champion: true };
    s.look = 'captain';
    s.hp = 40 + lvl * 6;
    const g = this.goalOf(s);
    s.x = s.lx = g.x; s.z = s.lz = g.z; s.y = this.heightAt(s.x, s.z);
    reg.soldiers.push(s);
    this.soldiers.push(s);
    return s;
  }

  acceptDuel() {
    const O = this.duelOffer;
    if (!O) return;
    this.duelOffer = null;
    const ch = [0, 1].map(side => this.champion(side, side === O.side ? O.champion : null));
    if (!ch[0] || !ch[1]) return;
    const c = side => { const m = this.regs.filter(r => r.side === side && !r.gone); return { x: m.reduce((n, r) => n + r.cx, 0) / m.length, z: m.reduce((n, r) => n + r.cz, 0) / m.length }; };
    const a = c(0), b = c(1);
    this.duel = { a: ch[0], b: ch[1], x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, decides: O.decides, over: false, winner: null, start: this.time };
    // (who of the riders came to it: their report says so)
    for (const R of this.riders) if (ch.includes(R.soldier)) R.dueled = true;
    // Both enter at full duel health, including their personal health honours.
    for (const s of ch) { s.duel = this.duel; s.target = null; s.hp = (40 + this.duelLevel(s) * 6) * (s.championHonours?.hp ?? 1); }
    this.event(0, 'The champions ride out; both armies stand and watch.');
  }

  // Refused: the challengers jeer and take heart; the refusers lose a little.
  refuseDuel() {
    const O = this.duelOffer;
    if (!O) return;
    this.duelOffer = null;
    for (const r of this.regs) if (this.usable(r)) r.morale += r.side === O.side ? 6 : -6;
    this.event(0, O.side ? 'You refuse the challenge; the enemy jeers.' : 'The enemy refuses the challenge.');
  }

  duelLevel(s) {
    const person = s.reg.T.hero ? s.reg.captain : s.captain;
    return person?.level ?? (s.lordOf !== undefined ? 3 + (s.prowess || 0) : 2);
  }

  // A champion walks to the middle, then fights the other one.
  duelStep(s, dt) {
    const D = s.duel, o = D.a === s ? D.b : D.a, side = s.reg.side;
    s.lunge = Math.max(0, s.lunge - dt * 3);
    if (!live(o) || D.over) { s.duel = null; return; }
    const dx = o.x - s.x, dz = o.z - s.z, d = Math.hypot(dx, dz) || 1;
    const met = Math.hypot(D.a.x - D.b.x, D.a.z - D.b.z) < 12;
    const spot = met ? { x: o.x - dx / d * 1.8, z: o.z - dz / d * 1.8 } : { x: D.x, z: D.z + (s.z > D.z ? 4 : -4) };
    if (Math.hypot(spot.x - s.x, spot.z - s.z) > 0.3) this.groundMove(s, spot.x, spot.z, s.reg.T.speed * (met ? 1 : 1.2), dt);
    s.yaw = turnToward(s.yaw, Math.atan2(dx, dz), dt * 6);
    if (!met || d > 2.6 || s.cd > 0) return;
    // Champion against champion: only their own skill counts (a lord is level 3 unless given one).
    const lvl = c => this.duelLevel(c);
    s.cd = 1.2 * (0.8 + this.rand() * 0.4);
    s.lunge = 1;
    s.struckAt = this.time; // anim
    if (this.rand() < 0.5 + (lvl(s) - lvl(o)) * 0.06) {
      audio.play('clash', s, this); // audio
      this.hurt(o, this.blowDamage(s, o, 5 + lvl(s)));
    }
  }

  duelTick() {
    const D = this.duel, a = live(D.a), b = live(D.b);
    if (a && b) return;
    D.over = true;
    const won = a ? D.a : D.b, lost = a ? D.b : D.a;
    D.winner = won.reg.side;
    won.duel = null;
    for (const R of this.riders) if (R.soldier === won) R.duelWon = true;
    for (const r of this.regs) if (this.usable(r)) r.morale += r.side === D.winner ? 15 : -20;
    this.event(D.winner, `${won.captain?.name || 'The champion'} has won the duel!`);
    // (who of the world's people fought it, for what they hold against one another after: ties.js)
    const rider = s => this.riders.find(R => R.soldier === s)?.person?.pid;
    this.duelResult = rider(won) !== undefined && rider(lost) !== undefined ? { won: rider(won), lost: rider(lost) } : null;
    if (lost.captain?.champion) lost.captain.alive = false;
    if (D.decides) {
      this.winner = D.winner;
      this.event(D.winner, D.winner === 0 ? 'Victory: the duel settles the battle.' : 'Defeat: the duel settles the battle.');
    }
  }

  // ---- your lord in person ----

  // A side's lord rides with a regiment (usually his household). While he lives every
  // regiment of his fights a little better and holds a little longer, more so near him;
  // if he falls the whole army is shaken. lord: plain data, { name, alive }. A second call
  // for a side adds a second lord.
  setLord(side, lord, reg, opts = {}) {
    const s = this.addRider(side, lord, 'lord', reg, opts);
    if (s) this.event(side, side ? `${lord.name} rides with the enemy.` : `${lord.name} takes the field.`);
    return s;
  }
  lordDied(L) { this.riderDown(L); }

  // After a battle: what became of one rider. Call once for each when it ends. For a command rider it also gives him his
  // xp, level, perhaps a trait and a line of memory ({ at, text }, as vassals keep theirs), writing the person's own
  // record; a vassal riding in person gets the line only. where: the battle's name ("Hollin Ford"); foe: the enemy
  // house's name, for a grudge; at: the campaign clock.
  // (`won`: said by the world where the battle has no winner of its own, a village's fight)
  riderReport(R, { where = null, foe = null, at = 0, won: said = null } = {}) {
    const won = said ?? this.winner === R.side;
    const rep = { person: R.person, kind: R.kind, lord: !!R.lord, died: R.died, hurt: !R.died && R.soldier.hp < R.startHp * RIDE_T.hurtShare, won,
      melee: !!R.melee, duel: !!R.dueled, duelWon: !!R.duelWon };
    // (what a mage did, for his experience: world/mages.js battleXp)
    if (R.mage) Object.assign(rep, { mage: true, kills: R.reg.kills || 0, healed: Math.round(R.reg.healed || 0), casts: { ...(R.reg.casts || {}) } });
    if (R.kind !== 'command') {
      // (a lord or a mage picks up a trait as a captain does: the world writes it, from rep.earned)
      const t = R.died ? null : this.earnedTrait(R, R.person.traits || [], won, foe);
      if (t) rep.earned = t;
      return rep;
    }
    const C = R.person, r = R.reg, grows = C.kind !== 'vassal' && typeof C.xp === 'number';
    const gained = R.died || !grows ? 0 : Math.round(this.losses[1 - R.side] * 0.5 + (won ? 40 : 10));
    const before = C.level;
    let trait = null;
    if (!R.died && grows) {
      C.xp += gained;
      C.level = captainLevel(C.xp);
      C.battles = (C.battles || 0) + 1;
      C.traits ||= [];
      trait = this.earnedTrait(R, C.traits, won, foe);
      if (trait) C.traits.push(trait);
    }
    const place = where ? ` at ${where}` : '';
    const text = R.died ? `Fell${place}.`
      : `${won ? 'Won' : this.surrendered === R.side ? 'Yielded' : 'Lost'}${place}${trait ? `; ${traitName(trait)}` : ''}.`;
    (C.memory ||= []).push({ at, text });
    if (C.memory.length > 20) C.memory.shift();
    return { ...rep, captain: C, gained, levelled: C.level > before, trait, traitName: trait && traitName(trait) };
  }

  // The trait a rider earned in this battle, or null (the five of CAPTAIN_TRAITS, once each; captains, lords and mages alike):
  // by what the regiment he led did, or what he did himself if he stood alone (a hero, a mage).
  earnedTrait(R, have, won, foe) {
    const r = R.reg, solo = R.hero || R.mage;
    const enemyChief = this.riders.some(o => o.side !== R.side && o.died && (o.captain || o.lord));
    return [
      [foe ? `hated:${foe}` : null, won && foe && enemyChief && R.kind === 'command'],
      ['steady', (r.arrowHits || 0) >= 25 && !r.routedOnce],
      ['stubborn', !r.routedOnce && (solo ? R.soldier.hp < R.startHp * 0.5 : r.alive < r.initial * 0.5) && r.fought],
      ['reckless', (r.charges || 0) >= 2 || (r.braced || 0) >= 3],
      ['killer', r.kills >= (solo ? RIDE_T.heroKiller : r.initial * 0.8)],
      ['skittish', r.routedOnce && !won],
    ].map(([k, yes]) => (k && yes ? k : null)).find(k => k && !have.includes(k) && !(k === 'skittish' && have.includes('stubborn')) && !(k === 'stubborn' && have.includes('skittish'))) || null;
  }

  // The side's first captain's report, as riderReport.
  captainReport(side, about = {}) {
    const c = this.captains[side];
    return c ? this.riderReport(c, about) : null;
  }

  // Whether a side's first lord came through. wounded: under half of 70 hit points.
  lordReport(side) {
    const L = this.lords[side];
    if (!L) return null;
    return { lord: L.person, died: L.died, wounded: !L.died && L.soldier.hp < 35, won: this.winner === side };
  }

  // After a battle: each regiment's experience to carry home on its unit spec as `xp`.
  // Men who fought and lived learn; a win teaches more; so does killing well (vetRank).
  veterans(side) {
    const won = this.winner === side;
    return this.regs.filter(r => r.side === side && !r.T.engine && !r.T.person).map(r => {
      const gained = (r.fought && r.alive > 0 ? 0.5 + (won ? 0.5 : 0) + Math.min(1, r.kills / Math.max(1, r.initial)) : 0) * (this.hasHonours ? this.honourIn(r, 'seasoned')?.n || 1 : 1);   // (Seasoned)
      const xp = Math.round((r.xp + gained) * 10) / 10;
      return { reg: r, spec: r.spec, mend: this.hasHonours ? this.honourIn(r, 'bringhome')?.n || 0 : 0, alive: r.alive, xp, gained, rank: vetRank(xp), promoted: vetRank(xp) > r.vet, armour: r.armour, shield: r.shield };
    });
  }

  // The armour the side's dead lay down in, for whoever holds the field to strip:
  // { none, leather, mail, plate, shields } counts (levels with no dead left out).
  lostArmour(side) { return { ...this.lostKit[side] }; }

  // A trait of a command rider riding with this regiment (CAPTAIN_TRAITS).
  hasTrait(r, key) {
    return this.riders.some(R => R.reg === r && R.side === r.side && !R.died && R.effects.some(e => e.key === key));
  }

  // ---- simulation ----

  step(dt) {
    // Time stands still while an army deploys (a storm's men only so long, then they go in).
    // That wait is the player's own time, so it counts real seconds whatever the game speed
    // (a pause stops it: nothing is stepped then, and the first step after adds at most 1 s).
    if (this.deploying) {
      const D = this.deploying, now = performance.now() / 1000;
      if (D.limit) {
        if (D.clock !== undefined) D.waited += Math.min(1, now - D.clock);
        D.clock = now;
        if (D.waited >= D.limit) this.beginBattle();
      }
      return;
    }
    if (!this.weatherSaid) { this.weatherSaid = true; this.event(0, WEATHER[this.weather].say); }
    if (this.winner !== null) dt *= 0.3;
    this.time += dt;
    if (this.walls.sites && !this.pauseWallConstruction) this.walls.build(dt, this.masons, 0);
    this.nav.sync();
    this.buildGrid();
    // Where each man stood as the step began, before anyone moves or knocks him about:
    // constrain() puts him back there if he ends the step in a wall or the deep channel.
    for (const s of this.soldiers) { s.lx = s.x; s.lz = s.z; }
    if (this.tuning.crowd) {   // how many go for each man (findTarget keeps to TUNING crowd)
      for (const s of this.soldiers) s.onMe = 0;
      for (const s of this.soldiers) if (s.target && live(s) && live(s.target)) s.target.onMe++;
    }
    for (const r of this.regs) {
      this.updateRegiment(r, dt);
      r.attackFace = this.attackFront(r);
      // The simulation moves men individually below. Remember who stood in each file when
      // this line met its ordered foe, so a reserve can follow the man immediately ahead.
      if (r.metReg && r.metReg === r.targetReg && !r.hold && !r.metReg.routing && !r.routing &&
          !r.posts && !r.pinch && !r.targetWall && !r.filePass && !r.engine && !r.T.lone && !r.T.mounted && !this.shoots(r) &&
          (r.formation === 'line' || r.formation === 'tight' || r.formation === 'loose')) {
        const seats = r.meleeFiles ||= [];
        seats.length = 0;
        for (const s of r.soldiers) if (live(s) && !s.captain && !s.level && !s.climb) seats[s.slot] = s;
      } else r.meleeFiles = null;
      r.metReg = null;
    }
    if (this.hasFear) this.fearTick(dt);
    for (const r of this.regs) if (r.joinTarget) this.updateJoin(r);
    for (const r of this.regs) { r.engagedWas = r.engaged; r.engaged = 0; r.contacts = 0; r.contactOffset = 0; r._lagSum = 0; r._lagN = 0; if (r.pinch) this.queuePinch(r); }
    for (const s of this.soldiers) if (live(s)) this.updateSoldier(s, dt);
    else if (!s.alive && s.fall < 1) s.fall = Math.min(1, s.fall + dt * 2.5);
    for (const r of this.regs) if (r.T.giant) this.updateGiant(r);   // giant.js: his sweep, his blows on gates, his step
    this.separate();
    if (this.walls.any || this.river || this.ice.length) this.constrain();
    for (const r of this.regs) {
      r.lag = r._lagN ? r._lagSum / r._lagN : 0;
      // A swim is over once nobody is left in the deep water and the regiment isn't still
      // bound for the far bank. Halted mid-swim (arrived too near the bank, or stopped by an
      // order), it swims on out until its back rank is dry.
      if (r.swim && (!r.dest || this.river.bank(r.x, r.z) === this.river.bank(r.dest.x, r.dest.z))) {
        if (!r.soldiers.some(s => live(s) && this.deepAt(s.x, s.z))) r.swim = false;
        else if (!r.dest && !r.routing) r.dest = this.swimOut(r, r.angle);
      }
      this.updateMorale(r, dt);
      this.updateFatigue(r, dt);
      if (r.T.range) this.updateArchers(r, dt);
      if (r.engine && !r.gone) this.updateEngine(r, dt);
      if (r.T.mage) this.updateMage(r, dt);   // magic.js
    }
    this.updateArrows(dt);
    this.updateStones(dt);
    this.updateMissiles(dt);
    this.updateSpellFires();
    this.updateWithers();
    this.updateTrees(dt);   // spelltrees.js: circles, lines, states that run on
    if (Math.floor(this.time) !== Math.floor(this.time - dt)) {
      this.checkBreak();
      this.checkHeart();
      this.checkVictory();
      this.updateSight();
      if (this.river) this.riverTick();
      this.answerFoes();
      if (this.duel && !this.duel.over) this.duelTick();
      if (this.walls.any) this.wallsTick();
      else if (this.termsAllowed && this.holder) this.checkTerms();   // (an unwalled place may yield too)
    }
  }

  // Soldiers sorted into 4 m cells (a counting sort into flat arrays), for finding who is near.
  buildGrid() {
    const start = this.gStart, list = this.soldiers;
    start.fill(0);
    const cells = this._cells && this._cells.length >= list.length ? this._cells : (this._cells = new Int32Array(list.length * 2 + 64));
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (!s.alive || s.gone) { cells[i] = -1; continue; }
      const c = this.cell(s.x, s.z);
      cells[i] = c;
      start[c + 1]++;
    }
    for (let c = 0; c < GN * GN; c++) start[c + 1] += start[c];
    const fill = this._fill && this._fill.length === start.length ? this._fill : (this._fill = new Int32Array(start.length));
    fill.set(start);
    const items = this.gItems;
    items.length = start[GN * GN];
    for (let i = 0; i < list.length; i++) if (cells[i] >= 0) items[fill[cells[i]]++] = list[i];
  }

  cell(x, z) {
    const cx = Math.max(0, Math.min(GN - 1, Math.floor((x + GSPAN) / CELL))), cz = Math.max(0, Math.min(GN - 1, Math.floor((z + GSPAN) / CELL)));
    return cz * GN + cx;
  }

  forNear(x, z, radius, fn) {
    const x0 = Math.max(0, Math.floor((x - radius + GSPAN) / CELL)), x1 = Math.min(GN - 1, Math.floor((x + radius + GSPAN) / CELL));
    const z0 = Math.max(0, Math.floor((z - radius + GSPAN) / CELL)), z1 = Math.min(GN - 1, Math.floor((z + radius + GSPAN) / CELL));
    const start = this.gStart, items = this.gItems;
    for (let cz = z0; cz <= z1; cz++) for (let c = cz * GN + x0, e = cz * GN + x1; c <= e; c++) {
      for (let i = start[c], n = start[c + 1]; i < n; i++) fn(items[i]);
    }
  }

  nearestEnemy(s, radius) {
    let best = null, bestD = radius * radius;
    this.forNear(s.x, s.z, radius, o => {
      if (o.reg.side === s.reg.side) return;
      const d = (o.x - s.x) ** 2 + (o.z - s.z) ** 2;
      if (d < bestD) { bestD = d; best = o; }
    });
    return best;
  }

  // Villagers called out (folk) who break and run have thrown down their tools: nobody cuts them
  // down or shoots after them, so taking a place doesn't empty it of its people.
  spared(r) { return !!r.truce || (r.routing && r.T.key === 'folk'); }

  // Peace made while these men are in the fight (economy.js Town.makeTruce): they lay it down. Every
  // order they had is dropped, a rout or a regrouping ends so they leave in their ranks, and from
  // now on they neither strike, shoot nor can be struck (spared). Whoever was at them lets go.
  callTruce(regs) {
    const these = new Set(regs.filter(r => !r.gone));
    for (const r of these) {
      this.clearPosts(r);
      r.truce = true;
      r.routing = r.regrouping = r.losingHeart = false;
      r.targetReg = r.targetWall = r.wallPoint = r.burnTarget = r.after = r.cover = r.mine = r.shotBy = r.firingAt = r.dest = null;
      r.raidTarget = r.ai = r.note = null;
      r.hold = r.runOnce = false;
      r.engaged = 0;
      r.x = r.cx; r.z = r.cz;
      this.reform(r);
    }
    for (const s of this.soldiers) {
      if (these.has(s.reg)) { s.target = null; s.duel = null; s.swarm = false; }
      else if (s.target && these.has(s.target.reg)) { s.target = null; s.swarm = false; }
      if (s.duel && (these.has(s.duel.a?.reg) || these.has(s.duel.b?.reg))) s.duel = null;
    }
    if (this.duel && (these.has(this.duel.a?.reg) || these.has(this.duel.b?.reg))) this.duel = null;
    for (const r of this.regs) if (!these.has(r)) {
      if (r.targetReg && these.has(r.targetReg)) { r.targetReg = null; r.dest = null; r.x = r.cx; r.z = r.cz; this.reform(r); }
      if (r.after && these.has(r.after)) r.after = null;
    }
  }

  // A regiment sent at a band much narrower than itself, once it is at it (in blows, or within
  // ~30 m), wraps round and swarms it rather than hold its slots and let the few men nearest
  // do the fighting: a man with nobody in reach goes for the nearest man of that band within
  // 40 m, one fewer of his mates are already on. Against a line about as wide as its own it
  // fights as a line; when the band dies or routs, the men fall back in on their regiment.
  swarmFoe(s) {
    const r = s.reg, t = r.targetReg;
    if (!t || t.gone || t.posts || this.spared(t) || this.shoots(r)) return null;
    // (a routing foe is chased by everyone, whatever its size, until it has outrun us)
    const front = g => Math.max(1, Math.min(g.files, g.alive)) * g.T.spacing;
    if (!t.routing && front(t) > front(r) * SWARM.narrower) return null;
    if (!t.routing && !(r.engagedWas > 0) && Math.hypot(r.cx - t.cx, r.cz - t.cz) > SWARM.near + front(t) / 2) return null;
    if (r._onAt !== this.time) {
      r._onAt = this.time; r._on = new Map();
      for (const o of r.soldiers) if (o.target && live(o)) r._on.set(o.target, (r._on.get(o.target) || 0) + 1);
    }
    let best = null, bs = Infinity;
    const reach = t.routing ? SWARM.reach : SWARM.band, crowd = this.tuning.crowd;
    for (const e of t.soldiers) {
      if (!live(e) || e.level !== 0 || e.climb) continue;
      const d = Math.hypot(e.x - s.x, e.z - s.z);
      if (d > reach || (crowd && e.onMe >= capOn(t.T, crowd))) continue;
      const score = d + SWARM.crowd * (r._on.get(e) || 0);
      if (score < bs) { bs = score; best = e; }
    }
    if (!best || (this.nav.any && !this.nav.clear(r.side, s.x, s.z, best.x, best.z))) return null;
    r._on.set(best, (r._on.get(best) || 0) + 1);
    return best;
  }

  // Who a soldier can come to blows with. On the ground: men on the ground, with no wall between.
  // On the wall: men on the walkway, climbers on ladders, and anyone at the foot of the wall.
  findTarget(s, radius) {
    if (s.reg.truce) return null;
    const mad = s.reg.mad;   // Madness: his foes are the neighbour it fell on, and whoever strikes him
    if (mad && !mad.foe) return null;
    let best = null, bestD = radius * radius, low = null, lowD = POUR_REACH * POUR_REACH;
    const up = s.level === 1, crowd = this.tuning.crowd;
    this.forNear(s.x, s.z, radius, o => {
      if ((mad ? o.reg !== mad.foe && o !== s.hitBy : o.reg.side === s.reg.side) || this.spared(o.reg) || s.reg.leavingFoes?.has(o.reg)) return;
      if (crowd && !s.reg.T.giant && o.onMe >= capOn(o.reg.T, crowd) && o !== s.target) return;   // enough already on him: look for another (a giant takes whoever is nearest)
      const d = (o.x - s.x) ** 2 + (o.z - s.z) ** 2;
      // A blocker can fight in touching distance. Only the ordered regiment draws men out of line.
      if (s.reg.focusedFoe && s.reg.focusedFoe === s.reg.targetReg && o.reg !== s.reg.focusedFoe && !up &&
          d > (s.reg.T.reach + (o.reg.T.radius || 0)) ** 2) return;
      if (up) {
        if (o.level === 1 && !o.climb) { if (d < bestD) { bestD = d; best = o; } }
        else if (d < lowD) { lowD = d; low = o; }
        return;
      }
      if (o.level === 1 || o.climb) return;
      if (d < bestD && (!this.nav.any || this.nav.clear(s.reg.side, s.x, s.z, o.x, o.z))) { bestD = d; best = o; }
    });
    return best || low;
  }

  updateRegiment(r, dt) {
    if (r.gone) return;
    let sx = 0, sz = 0, n = 0;
    for (const s of r.soldiers) if (live(s) && !s.captain) { sx += s.x; sz += s.z; n++; }
    if (this.riders.length) this.watchGuard(r);
    if (n === 0) {
      r.gone = true; r.routing = false;
      this.clearPosts(r);
      for (const s of r.soldiers) if (s.captain && live(s)) { s.gone = true; }
      return;
    }
    r.cx = sx / n; r.cz = sz / n;
    if (!r.dest || r.routing || r.targetWall || r.posts) r.filePass = null;
    if (r.marchDress && (!r.dest || r.engaged || r.routing || r.posts || r.targetWall || r.marchDress.offsets.length !== n)) r.marchDress = null;
    if (!r.dest || r.targetReg || r.routing) r.leavingFoes = null;
    if (r.routing) { r.alive = n; this.updateRout(r); return; }
    const T = r.T, F = FORMATIONS[r.formation] || FORMATIONS.line;
    if (r.posts) { r.pivoting = false; return; }
    if (r.pivoting) {
      r.pivoting = !r.casting && r.soldiers.some(s => live(s) && !s.captain && !s.target && !s.climb && !s.duel && !s.knock &&
        !s.level && !(s.downUntil > this.time) && Math.abs(angleDiff(s.yaw, r.angle)) > 0.01);
      if (r.pivoting) return;
    }

    // Through the wall (or ladders up): on at the foe it was sent for. And a foe that has
    // gone behind walls is looked for a way in to, once a second.
    // Villagers who have thrown down their tools (spared) are let go, whoever sent the attack.
    if (r.targetReg && this.spared(r.targetReg)) { this.tell(r, r.targetReg.truce ? 'We are at peace with them now; we let them go' : "They've thrown down their arms; we let them go"); r.targetReg = null; r.dest = null; }
    // A chase (an attack on a routing foe: the whole regiment runs after it, swarmFoe) ends once
    // they have outrun us, nobody of ours within reach of any of them for a few seconds, or
    // after a long run; the men re-form where they stand.
    if (r.targetReg?.routing && !r.targetReg.gone) {
      const t = r.targetReg;
      r.chaseFrom ??= this.time;
      const close = r.soldiers.some(m => live(m) && t.soldiers.some(e => live(e) && (e.x - m.x) ** 2 + (e.z - m.z) ** 2 < SWARM.reach ** 2));
      if (close) r.chaseLost = null; else r.chaseLost ??= this.time;
      if (this.time - r.chaseFrom > CHASE.most || (r.chaseLost != null && this.time - r.chaseLost > CHASE.lost)) {
        r.targetReg = null; r.dest = null; r.chaseFrom = r.chaseLost = null;
        this.tell(r, "They've outrun us");
      }
    } else r.chaseFrom = r.chaseLost = null;
    if (r.runOnce && !r.dest && !r.targetReg && !r.targetWall && !r.after) r.runOnce = false;   // that run is over
    // Covering a gate (coverGate): until it is down, or some other way in opens.
    if (r.cover && (r.reachCd = (r.reachCd || 0) - dt) <= 0) {
      r.reachCd = 1;
      if (!r.after || r.cover.state !== 'up' || this.reaches(r, r.after)) { r.cover = null; r.dest = null; }
    }
    if (r.after && !r.cover && !r.targetWall && !r.targetReg && !r.dest) { const t = r.after, hurry = r.runOnce; r.after = null; if (t.move) { this.orderMove([r], t.move.x, t.move.z, t.move.angle); r.runOnce = hurry; } else if (this.usable(t)) { this.orderAttack([r], t); r.runOnce = hurry; } }
    if (r.targetReg && !r.targetReg.gone && this.nav.any && (r.reachCd = (r.reachCd || 0) - dt) <= 0) { r.reachCd = 1; this.breachFor(r, r.targetReg); }
    // Breaking a gate only to get at someone (r.after): once another way in has opened (a breach,
    // a gate down elsewhere), go on by it rather than finish this one.
    else if (r.after && r.targetWall && this.nav.any && (r.reachCd = (r.reachCd || 0) - dt) <= 0) {
      r.reachCd = 1;
      if (this.reaches(r, r.after)) { r.targetWall = null; r.wallPoint = null; r.dest = null; this.gather(r); }
    }
    if (r.targetWall) this.aimAtWall(r, dt);
    else if (r.targetReg) {
      const t = r.targetReg;
      if (t.gone) { r.targetReg = null; r.x = r.cx; r.z = r.cz; this.assignSlots(r); }
      else {
        const p = this.aimPoint(r, t), dx = p.x - r.cx, dz = p.z - r.cz, d = Math.hypot(dx, dz) || 1;
        const ang = Math.atan2(dx, dz);
        const range = this.shoots(r) ? T.range * (this.honourIn(r, 'longshafts')?.n || 1) : r.engine?.range;
        // In range mid-swim, bowmen swim on out of the water onto the far bank before they halt.
        if (range && d <= range * 0.9 && r.swim) r.dest = this.swimOut(r, ang);
        else if (range && d <= range * 0.9 && d >= (r.engine?.min || 0)) r.dest = null;
        else if (range) r.dest = { x: p.x - dx / d * range * 0.8, z: p.z - dz / d * range * 0.8, angle: ang };
        else r.dest = { x: p.x, z: p.z, angle: ang };
        if (!r.dest && !this.aboutFace(r, ang)) r.angle = turnToward(r.angle, ang, dt * 1.2);
      }
    }

    const foeBehind = r.targetReg && r.dest && Math.cos(r.dest.angle - r.angle) < 0;
    if (r.contacts > 0 && !foeBehind && !this.shoots(r) && !r.hold && !r.engine && !r.targetReg?.routing) {
      // The supporting ranks close the gap to the men actually trading blows. Measure
      // from the front, so a man from the rear stepping up cannot push it through the foe.
      const gap = r.contactOffset / r.contacts, step = Math.sign(gap) * Math.min(Math.abs(gap), this.gaitPace(r) * dt);
      const x = r.x + Math.sin(r.angle) * step, z = r.z + Math.cos(r.angle) * step;
      if (!this.nav.blockedAt(r.side, x, z)) { r.x = x; r.z = z; }
    } else if (r.dest) {
      let tx = r.dest.x, tz = r.dest.z;
      // Round the walls: steer for the next point on the way. The regiment keeps its
      // formation; at a gate, breach or bridge too narrow for it, only the files that don't
      // fit squeeze in behind the others (see pinchFor).
      if (this.nav.any || this.river || this.aroundBuildings) {
        r.viaCd -= dt;
        if (r.viaCd <= 0) {
          r.viaCd = 0.5;
          r.via = this.groundWay(r, r.side, tx, tz);
          if (!T.engine) this.pinchFor(r);
          r.filePass = filePass(this, r, tx, tz, F);
          if (r.filePass?.coversCentre) r.via = null;
        }
        if (r.via) {
          tx = r.via.x; tz = r.via.z;
          if (Math.hypot(tx - r.x, tz - r.z) < 1.5) r.viaCd = 0;
        }
      }
      const dx = tx - r.x, dz = tz - r.z, d = Math.hypot(dx, dz);
      const left = Math.hypot(r.dest.x - r.x, r.dest.z - r.z);
      // The outer file must be able to walk its arc. A wide line cannot spin at the
      // same angular speed as one rider while marching away from its own rear ranks.
      const files = Math.max(1, Math.min(r.files, r.alive));
      const spacing = T.spacing * F.spacing * this.tuning.room, depth = (T.depth || T.spacing) * F.depth * this.tuning.room;
      let radius;
      if (r.formation === 'square') {
        this.ringSlot(r, 0, spacing);
        radius = 2 * r._rings.rings[0].r;
      } else if (r.formation === 'wedge') {
        radius = Math.floor(Math.sqrt(Math.max(0, r.alive - 1))) * Math.hypot(spacing * 0.75, depth);
      } else {
        radius = Math.hypot((files - 1) * spacing / 2, (Math.ceil(r.alive / files) - 1) * depth + (T.engineLen || 0));
      }
      const wheel = Math.min(T.mounted ? 1.6 : T.engine ? 0.5 : 1, this.gaitPace(r) * this.paceOf(r) / Math.max(1, radius));
      if (d > 0.4) {
        // A short shift of a line that will face the same way at the end: the men step
        // across (or back) in formation, a little slower, rather than wheeling to march off
        // and wheeling back again on arrival.
        const shuffle = left < 40 && !r.via && !r.pinch && !r.targetReg && !r.targetWall && Math.abs(angleDiff(r.dest.angle, r.angle)) < 0.6;
        const want = shuffle ? r.dest.angle : left > 12 || r.via ? Math.atan2(dx, dz) : r.dest.angle;
        let turn = Math.abs(angleDiff(want, r.angle));
        const openMarch = !r.via && !r.pinch && !r.filePass && !r.swim && !r.targetWall && !r.engaged &&
          !r.engine && r.alive > 1 && r.formation !== 'square';
        if (!openMarch) r.marchDress = null;
        if (openMarch && !shuffle && turn >= Math.PI / 4 && turn < 7 * Math.PI / 8 &&
            left > spacing && Math.hypot(tx - r.cx, tz - r.cz) > spacing &&
            dx * Math.sin(want) + dz * Math.cos(want) > d / 2) {
          this.dressOnMarch(r, want);
          turn = 0;
        } else if (this.aboutFace(r, want)) return;
        r.angle = turnToward(r.angle, want, dt * wheel);
        // Gentle wheels follow the arc of the outside file. Men still gathering shorten their step.
        const sideways = shuffle ? Math.abs(angleDiff(Math.atan2(dx, dz), r.angle)) : 0;
        const gathering = r.gatherUntil > this.time && (r.lag > 2.5 || this.matesStillIn(r)) ? 0 : 1;   // (out of a gate: waiting to form up)
        const pace = this.gaitPace(r) * F.speed * gathering * (shuffle ? 1 : Math.max(0, Math.cos(turn))) * (r.lag > 4 ? 0.45 : 1) * (sideways > 2 ? 0.6 : sideways > 0.6 ? 0.75 : 1)
          * (r.pinch ? this.pinchPace(r) : 1)
          * (r.targetReg && left < 25 ? 1.35 : 1) * (this.time < r.chargeUntil ? 1.25 : 1) * (r.engine && !this.crewed(r) ? 0 : 1) * this.paceOf(r);
        const stepLen = Math.min(d, pace * dt);
        const ox = r.x, oz = r.z;
        const nx = ox + dx / d * stepLen, nz = oz + dz / d * stepLen;
        // Never march the anchor into a wall; one already stuck in one (or an engine
        // left without its crew) falls back to where its men are. The last few metres to
        // a wall it is attacking are allowed: a ram or ladder has to touch it.
        const walled = this.nav.any && !r.filePass?.coversCentre && !(r.targetWall && left < 4);
        if (walled && this.nav.blockedAt(r.side, r.x, r.z) || (r.engine && !this.crewed(r))) {
          const k = Math.min(1, dt * 0.8);
          r.x += (r.cx - r.x) * k; r.z += (r.cz - r.z) * k; r.viaCd = 0;
        } else if (!(walled && this.nav.blockedAt(r.side, nx, nz))) { r.x = nx; r.z = nz; }
        else {
          // Caught on the corner of a wall's cell (the straight-line test samples past corners):
          // slide along it, as the men do, rather than stand at a gate post for good.
          const sx = r.x + Math.sign(dx) * stepLen * 0.7, sz = r.z + Math.sign(dz) * stepLen * 0.7;
          if (Math.abs(dx) >= Math.abs(dz) ? !this.nav.blockedAt(r.side, r.x, sz) : !this.nav.blockedAt(r.side, sx, r.z)) {
            if (Math.abs(dx) >= Math.abs(dz)) r.z = sz; else r.x = sx;
          } else if (!this.nav.blockedAt(r.side, sx, r.z)) r.x = sx;
          else if (!this.nav.blockedAt(r.side, r.x, sz)) r.z = sz;
          r.viaCd = 0;
        }
        if (r.marchDress) {
          r.marchDress.left -= Math.hypot(r.x - ox, r.z - oz) / r.marchDress.distance;
          if (r.marchDress.left <= 0) r.marchDress = null;
        }
      } else if (!r.via) {
        if (this.aboutFace(r, r.dest.angle, true)) return;
        r.angle = turnToward(r.angle, r.dest.angle, dt * wheel);
        if (!r.targetReg && !r.targetWall && Math.abs(angleDiff(r.angle, r.dest.angle)) < 0.01) {
          if (r.dest.passedEnemy) r.hold = true;  // Gather at the ordered point after a pass.
          r.dest = null;
        }
      }
    }
  }

  // Engines (and soldiers attacking a structure) move up to it: rams and hackers to its face,
  // throwing engines to within range.
  aimAtWall(r, dt) {
    const s = r.targetWall, E = r.engine;
    if (this.structGone(s) || (E?.kind === 'ladder' && E.ladders.length)) { r.targetWall = null; r.dest = null; this.gather(r); return; }
    const p = s.wall && s.kind === 'piece' ? (() => {
      const h = toSegment(r.wallPoint?.x ?? r.cx, r.wallPoint?.z ?? r.cz, s.a.x, s.a.z, s.b.x, s.b.z);
      const t = s.gate ? 0.5 : Math.max(0.2, Math.min(0.8, h.t));
      return { x: s.a.x + (s.b.x - s.a.x) * t, z: s.a.z + (s.b.z - s.a.z) * t };
    })() : { x: s.x, z: s.z };
    const dx = p.x - r.cx, dz = p.z - r.cz, d = Math.hypot(dx, dz) || 1, ang = Math.atan2(dx, dz);
    if (E && E.range) {
      if (d > E.range * 0.92) { r.dest = { x: p.x - dx / d * E.range * 0.82, z: p.z - dz / d * E.range * 0.82, angle: ang }; E.ready = 0; }
      else if (d < E.min) { r.dest = { x: p.x - dx / d * E.min * 1.4, z: p.z - dz / d * E.min * 1.4, angle: ang }; E.ready = 0; }
      else { r.dest = null; r.angle = turnToward(r.angle, ang, dt * 0.6); }
      return;
    }
    // Rams, ladders and foot go to the outer face.
    let fx = p.x, fz = p.z, face = ang;
    if (s.wall && s.kind === 'piece') {
      const out = this.walls.outward(s, this.fortHome(s.side));
      const off = s.M.thick / 2 + (E?.kind === 'ram' ? 0.6 : r.T.giant ? 1.6 : 2.2);
      fx = p.x + out.x * off; fz = p.z + out.z * off; face = Math.atan2(-out.x, -out.z);
    } else {
      const R = s.wall ? s.M.towerR : s.B.radius;
      fx = p.x - dx / d * (R + (r.T.giant ? 1.8 : 1)); fz = p.z - dz / d * (R + (r.T.giant ? 1.8 : 1));
    }
    if (E?.kind === 'ram' || E?.kind === 'ladder' || r.T.giant) {
      if (Math.hypot(r.x - fx, r.z - fz) > 1.2) {
        if (!r.dest || Math.hypot(r.dest.x - fx, r.dest.z - fz) > 1) r.dest = { x: fx, z: fz, angle: face };
      } else { r.dest = null; r.angle = turnToward(r.angle, face, dt * 0.8); }
    } else if (Math.hypot(r.cx - fx, r.cz - fz) > 12) {
      if (!r.dest || Math.hypot(r.dest.x - fx, r.dest.z - fz) > 2) r.dest = { x: fx, z: fz, angle: face };
    } else r.dest = null;
  }

  // An engine works only while some of its crew are at it.
  crewed(r) {
    let n = 0;
    for (const s of r.soldiers) if (live(s) && Math.hypot(s.x - r.x, s.z - r.z) < 12) n++;
    return n >= Math.max(1, Math.ceil(r.initial * 0.25));
  }

  updateEngine(r, dt) {
    const E = r.engine;
    if (r.routing || r.regrouping) return;
    if (E.maxHp && E.hp <= 0) return;
    const crew = r.soldiers.filter(live).length;
    const work = Math.min(1, crew / (r.initial * 0.6));
    if (E.kind === 'ladder') {
      const s = r.targetWall;
      if (!s || E.ladders.length) return;
      if (!r.dest && Math.hypot(r.cx - r.x, r.cz - r.z) < 4 && !this.structGone(s)) {
        E.raising += dt * work;
        if (E.raising >= E.raise) this.raiseLadders(r, s);
      }
      return;
    }
    E.cd -= dt * work;
    const moving = !!r.dest;
    if (moving) { E.ready = 0; return; }
    E.ready += dt;
    if (E.kind === 'ram') {
      const s = r.targetWall;
      if (!s || this.structGone(s) || E.cd > 0) return;
      E.cd = E.reload * (this.honourIn(r, 'siegemaster')?.n || 1);
      E.swing = this.time;
      audio.play('gate', s, this); audio.play('ramwood', s, this); // audio: the ram strikes
      if (this.hitStructure(s, E.dmg, 'ram')) { r.targetWall = null; this.event(r.side, `${this.label(r)} broke through!`); }
      return;
    }
    // Throwing engines: at the structure ordered, or at a regiment.
    if (E.ready < E.setup || E.cd > 0) return;
    let aim = null, struct = null;
    if (r.targetWall && !this.structGone(r.targetWall)) {
      struct = r.targetWall;
      aim = struct.wall && struct.kind === 'piece' ? (() => {
        const h = toSegment(r.wallPoint?.x ?? r.cx, r.wallPoint?.z ?? r.cz, struct.a.x, struct.a.z, struct.b.x, struct.b.z);
        const t = Math.max(0.15, Math.min(0.85, h.t));
        return { x: struct.a.x + (struct.b.x - struct.a.x) * t, z: struct.a.z + (struct.b.z - struct.a.z) * t };
      })() : { x: struct.x, z: struct.z };
    } else if (r.targetReg && !r.targetReg.gone) aim = { x: r.targetReg.cx, z: r.targetReg.cz };
    if (!aim) return;
    const d = Math.hypot(aim.x - r.x, aim.z - r.z);
    if (d > E.range * 1.05 || d < E.min * 0.9) return;
    E.cd = E.reload * (this.honourIn(r, 'siegemaster')?.n || 1);
    E.swing = this.time;
    const spread = 1 + d * E.spread;
    const x1 = aim.x + (this.rand() - 0.5) * 2 * spread, z1 = aim.z + (this.rand() - 0.5) * 2 * spread;
    const y0 = this.heightAt(r.x, r.z) + (E.kind === 'trebuchet' ? 9 : 4);
    audio.play('catapult', { x: r.x, z: r.z }, this); // audio
    this.stones.push({ x0: r.x, y0, z0: r.z, x1, z1, y1: this.heightAt(x1, z1), t: 0, T: 1.6 + d / 55, h: 8 + d * 0.22, side: r.side, E, struct, kind: E.kind });
  }

  raiseLadders(r, s) {
    const E = r.engine, home = this.fortHome(s.side);
    const n = Math.max(1, Math.round(r.initial / E.per));
    const pt = r.wallPoint || { x: r.cx, z: r.cz };
    const h = toSegment(pt.x, pt.z, s.a.x, s.a.z, s.b.x, s.b.z);
    // Spread along this piece and the ones beside it.
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * 3.5;
      let t = h.t + off / s.len, piece = s;
      if (t < 0.1 || t > 0.9) {
        const nb = this.walls.neighbours(s).find(o => o.kind === 'piece' && !o.gate && o.state === 'up' && (t < 0.1 ? (o.a === s.a || o.b === s.a) : (o.a === s.b || o.b === s.b)));
        if (!nb) continue;
        piece = nb;
        const x = s.a.x + (s.b.x - s.a.x) * t, z = s.a.z + (s.b.z - s.a.z) * t;
        const l = this.walls.raiseLadder(piece, x, z, r.side, home);
        if (l) { l.raisedAt = this.time; E.ladders.push(l); }
        continue;
      }
      const l = this.walls.raiseLadder(piece, s.a.x + (s.b.x - s.a.x) * t, s.a.z + (s.b.z - s.a.z) * t, r.side, home);
      if (l) { l.raisedAt = this.time; E.ladders.push(l); }
    }
    r.targetWall = null;
    r.dest = null;
    this.event(r.side, `${this.label(r)} have raised ${E.ladders.length} ladder${E.ladders.length === 1 ? '' : 's'}!`);
    // Then up they go themselves.
    if (E.ladders.length) this.orderMan([r], E.ladders[0].piece, E.ladders[0].x, E.ladders[0].z);
  }

  updateStones(dt) {
    let w = 0;
    for (const st of this.stones) {
      st.t += dt;
      if (st.t < st.T) { this.stones[w++] = st; continue; }
      const E = st.E;
      // Walls and towers in the way take the blow; a miss lands among whoever is there.
      const hitWall = this.walls.structureAt(st.x1, st.z1, 1 - st.side);
      if (hitWall) this.hitStructure(hitWall, E.dmg, 'stone');
      else if (this.structures) {
        for (const b of this.structures()) {
          if (b.state === 'ruined' || b.removed || (b.side ?? this.buildingSide) === st.side) continue;
          if (Math.hypot(b.x - st.x1, b.z - st.z1) < (b.B?.radius || 4) + 1) { this.hitStructure(b, E.dmg, 'stone'); break; }
        }
      }
      this.forNear(st.x1, st.z1, Math.max(E.splash, GIANT.body), o => {
        const d = Math.hypot(o.x - st.x1, o.z - st.z1);
        // A stone landing on a giant hits him for its blow on walls, in part; his hide does nothing against it.
        const onGiant = o.reg.T.giant && d <= o.reg.T.body;
        if (d > E.splash && !onGiant) return;
        this.hurt(o, onGiant ? E.dmg * GIANT.stone : E.sdmg * (1 - d / E.splash * 0.6), null, null, st.kind);
        o.reg.morale -= 0.6;
        o.reg.lastHit = this.time;
        if (o.reg.engine?.maxHp && d < 3) o.reg.engine.hp -= E.dmg * 0.4;
      });
      this.impacts = this.impacts || [];
      this.impacts.push({ x: st.x1, z: st.z1, time: this.time, big: E.kind === 'trebuchet' });
      if (this.impacts.length > 40) this.impacts.shift();
      audio.play('stone', { x: st.x1, z: st.z1 }, this); // audio
    }
    this.stones.length = w;
    for (const r of this.regs) {
      const E = r.engine;
      if (E?.maxHp && E.hp <= 0 && !E.wrecked) {
        E.wrecked = true;
        r.targetWall = null; r.dest = null;
        this.event(r.side, `${this.label(r)} has been wrecked!`);
        this.startRout(r);
      }
    }
  }

  // Once a second: ladders pushed down, gates forced from inside, the walls' own business.
  wallsTick() {
    const W = this.walls;
    this.pourOil();
    this.minesTick();
    if (this.termsAllowed) this.checkTerms();
    for (const l of [...W.ladders]) {
      if (l.piece.state !== 'up') { W.pushDown(l); continue; }
      let def = 0, att = 0, climbing = 0, below = 0;
      this.forNear(l.x, l.z, 4, o => {
        if (Math.hypot(o.x - l.x, o.z - l.z) > 3.5) return;
        if (o.level === 1 && o.reg.side !== l.side) def++;
        if (o.level === 1 && o.reg.side === l.side) att++;
      });
      this.forNear(l.foot.x, l.foot.z, 5, o => { if (o.level === 0 && !o.climb && o.reg.side === l.side && !o.reg.routing) below++; });
      for (const o of this.soldiers) if (o.climbVia === l && o.climb > 0) climbing++;
      // Defenders shove an unheld ladder away from the wall; men at its foot, waiting to
      // climb, hold it against the wall and make that much harder.
      if (def > 0 && att === 0 && this.time - l.raisedAt > 5 && this.rand() < Math.min(0.5, 0.1 * def) * (climbing ? 0.5 : 1) * (below ? 0.25 : 1)) {
        W.pushDown(l);
        this.event(l.piece.side, `${l.piece.side === 0 ? 'Our men' : 'The defenders'} pushed a ladder off the wall!`);
        for (const o of this.soldiers) if (o.climbVia === l && o.climb > 0) this.fallFrom(o, 7);
      }
    }
    // A gate is thrown open when attackers stand inside it and no defender is near.
    for (const p of W.pieces) {
      if (!p.gate || p.state !== 'up') continue;
      const home = this.fortHome(p.side), out = W.outward(p, home);
      let inside = 0, owners = 0;
      this.forNear(p.x, p.z, 12, o => {
        if (o.level !== 0 || Math.hypot(o.x - p.x, o.z - p.z) > 12) return;
        if (o.reg.side === p.side) owners++;
        else if ((o.x - p.x) * out.x + (o.z - p.z) * out.z < -1) inside++;
      });
      if (!p.forced && inside >= 3 && owners === 0) {
        p.forcing = (p.forcing || 0) + 1;
        if (p.forcing >= 4) { p.forced = true; p.forcing = 0; W.changed(); this.event(p.side, p.side === 0 ? 'The enemy has thrown our gate open!' : 'Our men have thrown the gate open!'); }
      } else if (p.forced && owners >= 3 && inside === 0) {
        p.forcing = (p.forcing || 0) + 1;
        if (p.forcing >= 5) { p.forced = false; p.forcing = 0; W.changed(); this.event(p.side, p.side === 0 ? 'We have shut the gate again.' : 'The enemy has shut the gate again.'); }
      } else p.forcing = 0;
    }
  }

  fallFrom(s, dmg) {
    s.climb = 0; s.climbVia = null; s.level = 0; s.perch = null; s.route = null;
    if (s.climbFrom) { s.x = s.climbFrom.x; s.z = s.climbFrom.z; }
    s.y = this.heightAt(s.x, s.z);
    this.hurt(s, dmg);
  }

  // The outside of the living men, in walking order. A wedge, a ring or a line with
  // casualties has a different edge. Regiments attacking the same foe share this outline.
  contactOutline(t) {
    if (t.outlineAt === this.time) return t.outline;
    t.outlineAt = this.time;
    const men = t.soldiers.filter(s => live(s) && !s.captain && !s.level && !s.climb)
      .sort((a, b) => a.x - b.x || a.z - b.z);
    if (men.length < 2) return t.outline = null;
    const half = points => {
      const out = [];
      for (const p of points) {
        while (out.length >= 2) {
          const a = out[out.length - 2], b = out[out.length - 1];
          if ((b.x - a.x) * (p.z - a.z) > (b.z - a.z) * (p.x - a.x)) break;
          out.pop();
        }
        out.push(p);
      }
      out.pop();
      return out;
    };
    const ring = [...half(men), ...half(men.reverse())], edges = [];
    let length = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      if (!len) continue;
      edges.push({ x: a.x, z: a.z, tx: dx / len, tz: dz / len, start: length, len });
      length += len;
    }
    return t.outline = edges.length ? { edges, length } : null;
  }

  attackFront(r) {
    const t = r.targetReg;
    if (!t || r.metReg !== t || !this.usable(r) || r.hold || r.truce || r.pinch || r.posts || r.targetWall ||
        r.engine || this.shoots(r) || r.T.lone || t.gone || t.routing || t.posts || t.T.lone || this.spared(t)) return null;
    const F = FORMATIONS[r.formation], spacing = r.T.spacing * F.spacing * this.tuning.room;
    let width = (Math.min(r.files, r.alive) - 1) * spacing, ringRadius = 0;
    if (r.formation === 'wedge') width = Math.floor(Math.sqrt(r.alive - 1)) * 1.5 * spacing;
    if (r.formation === 'square') {
      this.ringSlot(r, 0, spacing);
      ringRadius = r._rings.rings[0].r; width = 2 * ringRadius;
    }
    const sx = Math.sin(r.angle), sz = Math.cos(r.angle);
    const across = Math.abs((r.x - t.cx) * sz - (r.z - t.cz) * sx);
    const enemyWidth = (Math.min(t.files, t.alive) - 1) * t.T.spacing * FORMATIONS[t.formation].spacing * this.tuning.room;
    // A straight front with every file already opposite theirs uses ordinary melee.
    if (t.formation !== 'square' && t.formation !== 'wedge' && Math.abs(Math.sin(r.angle - t.angle)) * width <= r.T.reach &&
        across + width / 2 <= enemyWidth / 2 + r.T.reach) return null;
    const outline = this.contactOutline(t);
    if (!outline) return null;
    // Project our middle file onto the face it actually meets. Changes at the far side
    // of the enemy's outline must not send our fighting files sideways along the near side.
    let distance = Infinity, start;
    for (const e of outline.edges) {
      const toward = sz * e.tx - sx * e.tz;
      if (toward <= 0) continue;
      const across = (r.x - e.x) * sz - (r.z - e.z) * sx;
      const along = Math.max(0, Math.min(e.len, across / toward));
      const miss = Math.abs(across - along * toward);
      if (miss >= distance) continue;
      distance = miss;
      start = e.start + along;
    }
    if (start === undefined) return null;
    return { t, outline, start, sx, sz, spacing, ringRadius,
      spread: Math.min(1, outline.length / (width + spacing)), depth: (r.T.depth || r.T.spacing) * F.depth * this.tuning.room };
  }

  attackSlot(r, slot, p) {
    const f = r.attackFace, { edges, length } = f.outline;
    const rx = p.x - r.x, rz = p.z - r.z, lateral = rx * f.sz - rz * f.sx;
    let behind = Math.max(0, -rx * f.sx - rz * f.sz);
    // The leading rider in each wedge file is on its sloping edge. A ring's leading
    // soldier in each lane is on the front half of its circumference.
    if (r.formation === 'wedge') {
      const row = Math.floor(Math.sqrt(slot)), column = slot - row * row - row;
      behind = (row - Math.abs(column)) * f.depth;
    } else if (f.ringRadius) {
      const radius = f.ringRadius;
      behind = Math.max(0, behind - radius + Math.sqrt(Math.max(0, radius * radius - lateral * lateral)));
    }
    const at = ((f.start + lateral * f.spread) % length + length) % length;
    const e = edges.find(edge => at < edge.start + edge.len) || edges[edges.length - 1];
    const along = at - e.start, outside = r.T.reach * 0.85 + behind;
    return { x: e.x + e.tx * along + e.tz * outside, z: e.z + e.tz * along - e.tx * outside,
      face: Math.atan2(-e.tz, e.tx) };
  }

  // Where this soldier is trying to be, when not fighting: { x, z, perch } (perch null: the ground).
  goalOf(s) {
    const r = s.reg;
    if (s.captain) {
      // The captain rides just behind his regiment's middle.
      const d = r.posts ? 10 : (Math.ceil(r.alive / Math.max(1, r.files)) * (r.T.depth || r.T.spacing)) / 2 + 4;
      const side = s.rideOff ?? (s.lordOf !== undefined ? 5 : 0);   // a lord (and bannerman) rides beside the captain
      return { x: r.cx - Math.sin(r.angle) * d + Math.cos(r.angle) * side, z: r.cz - Math.cos(r.angle) * d - Math.sin(r.angle) * side, perch: null };
    }
    if (r.posts) {
      const p = r.posts[s.slot];
      if (p && p.perch.state === 'up') return p;
      const a = r.access?.[0];
      return a ? { x: a.ground.x + s.jitter * 6, z: a.ground.z - s.jitter * 6, perch: null } : { x: s.x, z: s.z, perch: null };
    }
    if (r.targetWall && !r.engine && !r.T.giant && !this.structGone(r.targetWall)) {
      const p = this.faceSpot(r, r.targetWall, s.slot, r.alive);
      return { x: p.x, z: p.z, perch: null, strike: r.targetWall, front: p.front };
    }
    const p = this.slotPos(r, s.slot);
    if (r.meleeFiles && this.heldBack(s)) {
      const files = Math.max(1, Math.min(r.files, r.alive));
      const first = r.rearFirst ? r.alive % files || files : files;
      const row = first + Math.floor((s.slot - first) / files) * files;
      const prev = Math.max(0, row - files), width = Math.min(files, r.alive - row);
      const column = Math.round(s.slot - row + (row - prev - width) / 2);
      const slot = prev + Math.max(0, Math.min(row - prev - 1, column)), ahead = r.meleeFiles[slot];
      if (row > 0 && ahead && ahead.slot === slot && live(ahead)) {
        const post = this.slotPos(r, slot);
        return { x: ahead.x + p.x - post.x, z: ahead.z + p.z - post.z, face: r.angle };
      }
    }
    if (r.attackFace && r.attackFace.t === r.targetReg && !r.pinch && !s.level) return this.attackSlot(r, s.slot, p);
    const dress = r.marchDress, offset = dress?.offsets[s.slot];
    if (offset && !r.filePass && !r.pinch) {
      p.x += offset.x * dress.left;
      p.z += offset.z * dress.left;
    }
    return (r.pinch && this.pinchGoal(s, p)) || (r.filePass && !r.pinch && !s.level ? passingSlot(this, s, p) : p);
  }

  updateSoldier(s, dt) {
    const r = s.reg, T = r.T;
    s.lunge = Math.max(0, s.lunge - dt * 3);
    s.cd -= dt;
    const px = s.x, pz = s.z;

    if (s.climb > 0) this.climbStep(s, dt);
    else if (s.knock) this.knockStep(s, dt);   // thrown by a giant's sweep (giant.js)
    else if (s.duel) this.duelStep(s, dt);
    else if (s.downUntil > this.time && !r.routing) { s.target = null; s.hurtAt = this.time; }   // thrown off his feet (spelltrees.js)
    else if (r.casting && r.casting.t0 != null && !r.routing) { s.target = null; s.yaw = turnToward(s.yaw, r.angle, dt * 8); }   // winding up a spell
    else if (r.routing) {
      s.target = null;
      if (this.walls.any) {
        const h = this.homes[r.side];
        this.travel(s, { x: h.x + s.jitter * 20, z: h.z, perch: null }, T.speed * 1.3, dt);
      } else {
        const dir = r.fleeDir + s.jitter;
        s.x += Math.sin(dir) * T.speed * 1.3 * dt;
        s.z += Math.cos(dir) * T.speed * 1.3 * dt;
        s.yaw = turnToward(s.yaw, dir, dt * 6);
      }
      s.x = Math.max(-HALF, Math.min(HALF, s.x));
      s.z = Math.max(-HALF, Math.min(HALF, s.z));
    } else {
      s.searchCd -= dt;
      const ridingThrough = r.dest?.rideThrough && !r.targetReg && !r.hold && !r.targetWall && !r.posts && !s.captain && s.level === 0;
      // A rider on a ground order only fights in passing distance.
      const engageR = ridingThrough ? T.reach : this.shoots(r) ? 2.5 : r.hold || r.posts ? (s.level === 1 ? 3 : 2.8) : r.targetReg ? 9 : 4.5;
      // (a man who went for a smaller band's man (swarmFoe) keeps after him further, until that band routs)
      const otherInContact = r.focusedFoe && r.targetReg === r.focusedFoe && s.target && s.target.reg !== r.focusedFoe && !s.level;
      if (otherInContact && Math.hypot(s.x - s.target.x, s.z - s.target.z) > T.reach + (s.target.reg.T.radius || 0)) s.target = null;
      const holdR = s.swarm ? (s.target?.reg.routing ? SWARM.reach : SWARM.band) : engageR;
      if (s.target && (!live(s.target) || this.spared(s.target.reg) || (s.swarm && s.target.reg.routing && s.target.reg !== r.targetReg) || (s.target.x - s.x) ** 2 + (s.target.z - s.z) ** 2 > (holdR + 2) ** 2
        || (s.level === 0 && (s.target.level === 1 || s.target.climb)))) s.target = null;
      // Behind the fighting ranks (TUNING rank): he keeps his place in his file, close behind, till a gap opens ahead.
      const breakingContact = T.hero && r.dest && !r.targetReg && r.leavingFoes?.size;
      const held = breakingContact || (!s.swarm && this.heldBack(s));
      if (held && s.target) s.target = null;
      if (s.searchCd <= 0) {
        s.searchCd = 0.25 + this.rand() * 0.15;
        // A foe who has got behind a wall (or a wall that has gone up between them) can't be fought: let him go,
        // rather than stand pressing at the wall trying to get at him.
        if (s.target && s.level === 0 && s.target.level === 0 && this.nav.any && !this.nav.clear(r.side, s.x, s.z, s.target.x, s.target.z)) s.target = null;
        const planted = s.target && Math.hypot(s.target.x - s.x, s.target.z - s.z) <= T.reach + (s.target.reg.T.radius || 0);
        let search = engageR;
        if (r.attackFace && !held && !planted && !s.level) {
          const file = this.goalOf(s);
          // On the way round, keep to the file unless a foe is close. At its place,
          // seek the next free opponent across any gap in a loose or depleted line.
          if (Math.hypot(file.x - s.x, file.z - s.z) > T.spacing) search = Math.min(search, T.reach + T.spacing);
        }
        const near = held || planted ? null : this.findTarget(s, Math.max(search, s.level === 1 ? POUR_REACH : 0));
        if (near) { if (near !== s.target) near.onMe = (near.onMe || 0) + 1; s.target = near; s.swarm = false; }
        else if (!planted && s.target && s.level === 1 && s.target.level !== 1) s.target = null;
        else if (!s.target && r.targetReg && !r.hold && !r.posts && !s.captain && s.level === 0) { const t = this.swarmFoe(s); if (t) { s.target = t; s.swarm = true; } }
      }
      if (ridingThrough && s.target) {
        const t = s.target;
        // A presented spear catches the horse. Other opponents cannot draw it off its route.
        if (Math.hypot(t.x - s.x, t.z - s.z) > T.reach || !this.bracedAgainst(t, this.flankOf(s.x, s.z, t))) s.target = null;
      }
      // (no fighting across a line of fire)
      if (s.target && this.spellFires.length && this.fireBetween(s, s.target)) s.target = null;
      if (s.target) {
        r.engaged++;
        s.idleFor = 0;
        const t = s.target, dx = t.x - s.x, dz = t.z - s.z, d = Math.hypot(dx, dz);
        const below = s.level === 1 && (t.level !== 1 || t.climb > 0);
        const wide = t.reg.T.radius || 0;   // (a giant's body: men stand off it and strike it from there)
        const reach = (below ? POUR_REACH : T.reach) + wide;
        if (!s.captain && !below && !s.swarm && !t.reg.routing && d <= reach) {
          if (t.reg === r.targetReg) r.metReg = t.reg;
          r.contacts++;
          r.contactOffset += (s.x - r.x) * Math.sin(r.angle) + (s.z - r.z) * Math.cos(r.angle);
        }
        const charging = (T.charge && !s.charged) || this.time < r.chargeUntil;
        // (not for the half second after a blow: he stands to it, rather than strike on the move)
        if (!below && d > T.reach * 0.85 + wide && !(this.time - (s.struckAt ?? -9) < 0.5) && !(T.giant && this.giantBusy(r))) {
          const sp = charging || s.swarm || T.mounted ? T.speed * (charging ? 1.5 : 1.15) : this.gaitPace(r) * 1.15;
          if (s.level === 1) { this.moveToward(s, t.x, t.z, sp, dt); this.keepOnWall(s); }
          // A man still closing breaks off his chase to clear burning ground.
          else if (d > reach && this.spellFires.length && this.avoidFire(s, t, dt)) s.target = null;
          else this.groundMove(s, t.x, t.z, sp, dt);
        }
        if (s.target) s.yaw = turnToward(s.yaw, Math.atan2(dx, dz), dt * 8);
        if (r.hex && this.hex(r, 'cower')) s.hurtAt = this.time;   // Terror: he flinches and strikes no blow
        else if (d <= reach && s.cd <= 0 && !T.giant) {   // (a giant sweeps instead: giant.js)
          s.cd = T.cooldown * (0.8 + this.rand() * 0.4) * this.hexStiff(r);
          this.strike(s, t);
        }
      } else if (r.pivoting && !s.captain && !s.level) {
        s.yaw = turnToward(s.yaw, r.angle, dt * 6);
      } else {
        s.idleFor += dt;
        if (s.idleFor > 3) s.charged = false;
        const goal = this.goalOf(s);
        const d = Math.hypot(goal.x - s.x, goal.z - s.z);
        const onGoal = (goal.perch || null) === (s.perch || null) || (goal.perch && s.level === 1 && s.perch === goal.perch);
        if (onGoal) { r._lagSum += d; r._lagN++; }
        else { r._lagSum += 6; r._lagN++; }
        // Far off, he hurries to his place. Near it he keeps step with it as it moves (on the
        // march or in a wheel), closing what gap is left smoothly, so he never halts a step to
        // let it catch up; only a place that stands still lets him stop just short of it.
        const gv = s.gpx === undefined || !(dt > 0) ? 0 : Math.min(20, Math.hypot(goal.x - s.gpx, goal.z - s.gpz) / dt);
        s.gpx = goal.x; s.gpz = goal.z;
        // While the regiment walks, a man catches up at no more than twice the walk (a jog on
        // foot, a trot on horseback), not at a gallop inside a walking block.
        const full = Math.min(T.speed, this.gaitPace(r) * 2) * (FORMATIONS[r.formation]?.speed || 1) * 1.35;
        const sp = d > 2 || !onGoal ? full : Math.min(full, gv / Math.max(0.2, this.paceOf(r)) + d * 2 + 0.05);
        // (out of burning ground first, and not back into it: magic.js)
        if (T.giant && this.giantBusy(r)) { /* he stands to his swing */ }
        else if (this.spellFires.length && s.level === 0 && this.avoidFire(s, goal, dt)) { /* done */ }
        else if (!onGoal || d > (gv > 0.05 ? 0.01 : 0.15)) this.travel(s, goal, goal.stride ? Math.min(sp, this.gaitPace(r) * goal.stride * (FORMATIONS[r.formation]?.speed || 1)) : sp, dt);
        if (onGoal && d < 0.8) {
          const face = goal.face ?? (r.posts ? r.angle : r.angle);
          s.yaw = turnToward(s.yaw, face, dt * 4);
        }
        if (ridingThrough && s.cd <= 0 && (px !== s.x || pz !== s.z) && !(r.hex && this.hex(r, 'cower'))) {
          const foe = this.findTarget(s, T.reach);
          if (foe && !(this.spellFires.length && this.fireBetween(s, foe))) {
            s.idleFor = 0;
            s.cd = T.cooldown * (0.8 + this.rand() * 0.4) * this.hexStiff(r);
            r.dest.passedEnemy = true;
            this.strike(s, foe);
            if (this.bracedAgainst(foe, this.flankOf(s.x, s.z, foe)) && live(foe)) s.target = foe;
          }
        }
        // Men at a wall's face hack at it; the ranks behind wait their turn.
        if (goal.strike && goal.front && d < 1.6 && s.cd <= 0) {
          s.cd = T.cooldown * (0.8 + this.rand() * 0.4);
          s.lunge = 1;
          s.struckAt = this.time; // anim
          s.yaw = turnToward(s.yaw, Math.atan2(goal.strike.x - s.x, goal.strike.z - s.z), 1);
          if (this.hitStructure(goal.strike, this.blowDamage(s) * (goal.strike.material === 'wood' ? WOOD_HACK : 1), 'melee')) { r.targetWall = null; this.gather(r); this.event(r.side, `${this.label(r)} broke through!`); }
          r.engaged++;
        }
      }
    }
    s.vx = (s.x - px) / dt; s.vz = (s.z - pz) / dt;
    s.v = Math.hypot(s.vx, s.vz);
    if (s.climb <= 0) s.y = s.level === 1 ? this.walls.walkY(s.perch, s.x, s.z) : this.river ? this.groundY(s.x, s.z) : this.heightAt(s.x, s.z);
    s.phase += s.v * dt * 2.2;
  }

  // Is this man in the ranks behind the fighting ones? Only foot in line, tight or loose order are held, and not the men
  // of a line's end files, who may go round the foe's flank.
  heldBack(s) {
    const rank = this.tuning.rank, r = s.reg;
    if (!rank || s.level !== 0 || s.captain || r.T.mounted || r.T.engine || r.posts || this.shoots(r) || !(r.formation === 'line' || r.formation === 'tight' || r.formation === 'loose')) return false;
    // (long spears fight over a second rank's shoulders; swords and the like only from the front)
    const ranks = r.T.reach >= 2.2 ? rank : Math.max(1, rank - 1);
    const files = Math.max(1, Math.min(r.files, r.alive)), wrap = this.tuning.wrap;
    const slot = s.slot + (r.rearFirst ? (files - r.alive % files) % files : 0);
    return Math.floor(slot / files) >= ranks && slot % files >= wrap && slot % files < files - wrap;
  }

  // Getting somewhere, on the ground or along the walls, climbing up or down on the way.
  travel(s, goal, speed, dt) {
    const want = goal.perch || null;
    if (s.level === 0) {
      if (!want) { this.groundMove(s, goal.x, goal.z, speed, dt); return; }
      // Up onto the wall: the best way up for this goal.
      const a = this.pickAccess(s, s.reg.access && s.reg.posts ? s.reg.access : this.accessUp(s.reg.side, want), goal);
      if (!a) return;
      const d = Math.hypot(a.ground.x - s.x, a.ground.z - s.z);
      if (d > 1.4) { this.groundMove(s, a.ground.x, a.ground.z, speed, dt); return; }
      this.startClimb(s, a, true);
      return;
    }
    // On the wall.
    if (want) {
      if (s.routeGoal !== goal || s.routeV !== this.walls.version) {
        s.route = this.walls.route(s.perch, s.x, s.z, want, goal.x, goal.z);
        s.routeGoal = goal; s.routeV = this.walls.version;
      }
      this.walkRoute(s, speed, dt);
      return;
    }
    // Down to the ground: the nearest way down that leads toward the goal.
    if (!s.down || !s.downGoal || Math.hypot(s.downGoal.x - goal.x, s.downGoal.z - goal.z) > 6 || s.downV !== this.walls.version || this.time > s.downAt + 4) {
      const list = this.accessDown(s.reg.side, s.perch);
      let best = null, bs = Infinity;
      for (const a of list) {
        const sc = Math.hypot(a.top.x - s.x, a.top.z - s.z) + Math.hypot(a.ground.x - goal.x, a.ground.z - goal.z)
          + (this.nav.reachable(s.reg.side, a.ground.x, a.ground.z, goal.x, goal.z) ? 0 : 1000);
        if (sc < bs) { bs = sc; best = a; }
      }
      s.down = best; s.downGoal = goal; s.downV = this.walls.version; s.downAt = this.time;
      s.route = best ? this.walls.route(s.perch, s.x, s.z, best.top.perch, best.top.x, best.top.z) : null;
      s.routeGoal = null;
    }
    const a = s.down;
    if (!a) return;
    if (Math.hypot(a.top.x - s.x, a.top.z - s.z) < 0.9) { this.startClimb(s, a, false); return; }
    this.walkRoute(s, speed, dt);
  }

  pickAccess(s, list, goal) {
    let best = null, bs = Infinity;
    for (const a of list) {
      if (a.ladder && (a.ladder.down || !this.walls.ladders.includes(a.ladder))) continue;
      const sc = Math.hypot(a.ground.x - s.x, a.ground.z - s.z) + Math.hypot(a.top.x - goal.x, a.top.z - goal.z) * 0.6;
      if (sc < bs) { bs = sc; best = a; }
    }
    return best;
  }

  startClimb(s, a, up) {
    const W = this.walls;
    const time = CLIMB[a.kind] * (up ? 1 : 0.7);
    const top = { x: a.top.x, z: a.top.z, y: W.walkY(a.top.perch, a.top.x, a.top.z), perch: a.top.perch };
    const ground = { x: a.ground.x, z: a.ground.z, y: this.heightAt(a.ground.x, a.ground.z) };
    s.climbFrom = up ? ground : top;
    s.climbTo = up ? top : ground;
    s.climbUp = up;
    s.climbDur = time;
    s.climb = time;
    s.climbVia = a.ladder || null;
    s.target = null;
    s.down = null;
  }

  climbStep(s, dt) {
    if (s.climbVia && (s.climbVia.down || !this.walls.ladders.includes(s.climbVia))) { this.fallFrom(s, 6); return; }
    const to = s.climbTo, from = s.climbFrom;
    if (to.perch && to.perch.state !== 'up') { this.fallFrom(s, 4); return; }
    s.climb -= dt;
    const k = 1 - Math.max(0, s.climb) / s.climbDur;
    s.x = from.x + (to.x - from.x) * k; s.z = from.z + (to.z - from.z) * k;
    s.y = from.y + (to.y - from.y) * k;
    s.yaw = Math.atan2(to.x - from.x, to.z - from.z) || s.yaw;
    if (s.climb > 0) return;
    s.climb = 0; s.climbVia = null;
    s.level = s.climbUp ? 1 : 0;
    s.perch = s.climbUp ? to.perch : null;
    s.route = null; s.routeGoal = null; s.via = null; s.viaCd = 0;
  }

  walkRoute(s, speed, dt) {
    const route = s.route;
    if (!route || !route.length) return;
    const p = route[0];
    const d = Math.hypot(p.x - s.x, p.z - s.z);
    if (d < 0.35 && route.length > 1) { s.perch = p.perch; route.shift(); return; }
    if (route.length === 1 && d < 0.4) s.perch = p.perch;
    this.moveToward(s, p.x, p.z, speed, dt);
    if (d < 1.2) s.perch = p.perch;
  }

  // Turn toward the river crossing first, then find a walkable leg to it. The captain
  // and the men use the same corners. Clamp temporary formation slots that land indoors.
  groundWay(walker, side, tx, tz) {
    const dest = this.openDestination?.(walker, tx, tz);
    const goalX = dest?.x ?? tx, goalZ = dest?.z ?? tz;
    const river = this.river ? this.riverWay(walker, goalX, goalZ) : null;
    const x = river?.x ?? goalX, z = river?.z ?? goalZ;
    const wall = this.nav.any ? this.nav.steer(side, walker.x, walker.z, x, z) : null;
    if (this.aroundBuildings) {
      const legX = wall?.x ?? x, legZ = wall?.z ?? z;
      const p = this.aroundBuildings(walker, legX, legZ, goalX, goalZ);
      if (p.x !== legX || p.z !== legZ) {
        return (this.nav.any && this.nav.steer(side, walker.x, walker.z, p.x, p.z)) || p;
      }
    }
    return wall || river || dest;
  }

  // On the ground, round the walls when they are in the way.
  groundMove(s, tx, tz, speed, dt) {
    if (this.nav.any || this.river || this.aroundBuildings) {
      s.viaCd -= dt;
      if (s.viaCd <= 0 || (s.via && Math.hypot(s.via.x - s.x, s.via.z - s.z) < 0.8)) {
        s.viaCd = 0.35 + this.rand() * 0.25;
        s.via = this.groundWay(s, s.reg.side, tx, tz);
      }
      if (s.via) { tx = s.via.x; tz = s.via.z; }
    }
    this.moveToward(s, tx, tz, speed, dt);
  }

  // For anyone walking about who is not a soldier (villagers): the point to head for next on
  // the way to (tx, tz), round the walls. Remembers its choice on the walker for a moment.
  steerWalker(w, side, tx, tz, dt) {
    if (!this.nav.any) return { x: tx, z: tz };
    w.navCd = (w.navCd || 0) - dt;
    if (w.navCd <= 0 || (w.navVia && Math.hypot(w.navVia.x - w.x, w.navVia.z - w.z) < 0.8)) {
      w.navCd = 0.5;
      w.navVia = this.nav.steer(side, w.x, w.z, tx, tz);
    }
    return w.navVia || { x: tx, z: tz };
  }

  // A soldier on the wall stays on its walkway; stepping off the end of a piece takes him onto the next.
  keepOnWall(s) {
    if (!s.perch) return;
    const W = this.walls;
    let best = s.perch, p = W.clampTo(s.perch, s.x, s.z), bd = Math.hypot(p.x - s.x, p.z - s.z);
    if (bd > 0.05) {
      for (const o of W.neighbours(s.perch)) {
        if (o.state !== 'up') continue;
        const q = W.clampTo(o, s.x, s.z), d = Math.hypot(q.x - s.x, q.z - s.z);
        if (d < bd) { bd = d; best = o; p = q; }
      }
    }
    s.perch = best;
    s.x = p.x; s.z = p.z;
  }

  moveToward(s, tx, tz, speed, dt) {
    const dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz);
    if (d < 0.01) return;
    if (s.level === 0 && !s.climb) speed *= this.groundPace(s, dx / d, dz / d);
    speed *= this.paceOf(s.reg);
    const stepLen = Math.min(d, speed * dt);
    let ux = dx / d, uz = dz / d;
    // Nobody on dry ground, a ford or a bridge steps off into the deep channel, chasing a foe
    // or cutting a corner: he slides along the bank instead, or holds at the edge. (A man
    // already in it can always climb out; a swimming regiment's men go in.)
    if (this.river && s.level === 0 && !s.reg.swim && this.deepAt(s.x + ux * stepLen, s.z + uz * stepLen) && !this.deepAt(s.x, s.z)) {
      const R = this.river, tz = R.zAt(s.x + 1) - R.zAt(s.x - 1), tl = Math.hypot(2, tz);
      const along = Math.sign(ux * 2 + uz * tz) || 1, ax = along * 2 / tl, az = along * tz / tl;
      if (this.deepAt(s.x + ax * stepLen, s.z + az * stepLen)) return;
      ux = ax; uz = az;
    }
    s.x += ux * stepLen;
    s.z += uz * stepLen;
    if (d > 0.3) s.yaw = turnToward(s.yaw, Math.atan2(dx, dz), dt * 6);
  }

  // Where a swimming regiment halts: the nearest spot ahead or behind, on the bank it was
  // swimming for, where its whole block is out of the water (keepDry).
  swimOut(r, angle) {
    const was = r.dest;
    r.dest = { x: r.x, z: r.z, angle };
    this.keepDry(r, r.swimTo);
    const out = r.dest;
    r.dest = was;
    return out;
  }

  // The deep channel, where nobody walks: not a ford's shelf, nor a bridge's deck.
  deepAt(x, z) { return this.river.depthAt(x, z) >= 2 && !this.river.onBridge(x, z); }

  // How fast the ground lets a man walk in direction (ux, uz): slower uphill, a little
  // quicker down. Horses feel the slope more.
  groundPace(s, ux, uz) {
    const grade = (this.heightAt(s.x + ux * 1.5, s.z + uz * 1.5) - this.heightAt(s.x, s.z)) / 1.5;
    const k = s.reg.T.mounted ? 1.6 : 1.1;
    const wood = this.trees ? this.woodAt(s.x, s.z) * (s.reg.T.mounted ? 0.5 : 0.3) : 0;
    const water = this.river ? [1, 0.6, 0.35][this.river.depthAt(s.x, s.z)] : 1;
    if (this.river?.onBridge(s.x, s.z)) return 1;
    const mud = this.weather === 'rain' ? (s.reg.T.mounted ? 0.88 : 0.95) : 1;
    return Math.max(0.55, Math.min(1.15, 1 - grade * k)) * (1 - wood) * water * mud;
  }

  // Fatigue, 0 (fresh) to 1 (spent): fighting, charging and running wear men out; a
  // march wears them a little; standing still they get their breath back. Same for both sides.
  updateFatigue(r, dt) {
    if (r.gone || r.engine) return;
    const T = r.T, n = Math.max(1, r.alive);
    // About 30 s of hard fighting spends a regiment; a long march tells too.
    let gain = Math.min(1, r.engaged / n * 1.5) * (T.mounted ? 0.04 : 0.033);
    if (this.time < r.chargeUntil) gain += 0.03;
    if (r.routing) gain += 0.01;
    else if (r.dest && this.running(r)) gain += (T.mounted ? 0.004 : 0.0025) * (r.targetReg ? 1.6 : 1);
    else if (r.dest) gain += 0.0003;   // a walk hardly tells
    if (this.time - (r.lastShot ?? -99) < 2) gain += 0.004;
    if (r.engaged > 0 || this.time - (r.lastShot ?? -99) < 2) r.fought = true;
    const quick = (r.hex && this.hex(r, 'vigour')?.rest) || 1;   // Vigour
    if (gain === 0) r.fatigue = Math.max(0, r.fatigue - 0.012 * quick * dt);
    else r.fatigue = Math.min(1, r.fatigue + gain / quick * dt * kitTire(r) * (1 - r.vet * 0.08) * (1 + this.hunger[r.side] * 0.8));
  }

  // Walking pace B (the creator, 2026-11-21): a regiment walks unless it runs: charging,
  // routing, closing the last 30 m on a foe, or told to (the Run toggle, r.run, or a
  // double-clicked order, r.runOnce). T.speed is the run; the walk is a type's own T.walk, or
  // its kind's pace in pace.js (about 1.6 m/s on foot, 1.8 on horseback), never faster than its run.
  running(r) {
    const t = r.targetReg;
    return !!(r.run || r.runOnce || r.routing || this.time < r.chargeUntil || (t && !t.gone && Math.hypot(t.cx - r.cx, t.cz - r.cz) < 30));
  }
  gaitPace(r) { const T = r.T; return this.running(r) ? T.speed : T.walk ?? walkSpeed(T); }

  // How much a regiment's tiredness and armour slow it.
  // (`hurry`: men running to catch up, as a village's militia following its soldiers in, economy.js)
  paceOf(r) { return (1 - (r.fatigue || 0) * 0.3) * kitPace(r) * (r.hurry || 1) * (r.hex || r.mad ? this.hexPace(r) : 1); }

  // Put a regiment in an armour level (none, leather, mail, plate) and with or without shields;
  // left out, it wears what its type usually does. Changing r.armour or r.shield later works too.
  setArmour(r, armour, shield) {
    const level = regimentArmour(r.T, ARMOUR[armour] ? armour : undefined);
    const shielded = (shield ?? true) && canShield(r.T.key);
    if (r.armour !== undefined && (level !== r.armour || shielded !== r.shield)) this.version++;
    r.armour = level;
    r.shield = shielded;
  }

  vetLabel(r) { return r.vet ? VET_RANKS[r.vet] : ''; }

  fatigueLabel(r) {
    const f = r.fatigue || 0;
    return f < 0.3 ? '' : f < 0.6 ? 'Tiring' : f < 0.85 ? 'Tired' : 'Exhausted';
  }

  // Bowmen get more arrows back at their own camp, or from the stores behind their own walls.
  restock(r, dt) {
    if (r.ammo >= r.maxAmmo || r.T.javelin || r.T.mage) return;
    const h = this.fortHome(r.side);
    const own = r.posts && r.posts[0]?.perch.side === r.side;
    const home = Math.hypot(r.cx - h.x, r.cz - h.z) < 45;
    if (!own && !home) return;
    const was = r.ammo;
    r.ammo = Math.min(r.maxAmmo, r.ammo + r.maxAmmo * (home ? 0.04 : 0.012) * dt);
    if (was < 1 && r.ammo >= 1 && home) this.event(r.side, `${this.label(r)} have fresh arrows.`);
  }

  arrowsLabel(r) {
    if (!r.T.range || r.gone || r.T.mage) return '';   // (a bolt never runs out)
    const each = r.ammo / Math.max(1, r.alive), what = r.T.javelin ? 'javelins' : 'arrows';
    return each < 1 ? `Out of ${what}` : `${Math.floor(each)} ${what}`;
  }

  // Still a shooting regiment: javelin men who have thrown theirs fight as foot.
  shoots(r) { return !!r.T.range && !(r.T.javelin && r.ammo < 1); }

  // How steeply a stands above b, from -1 to 1: a grade of 1 in 5 counts fully. For men
  // at close quarters, where a metre or two apart the height itself hardly differs.
  downhill(a, b) {
    const d = Math.max(1, Math.hypot(a.x - b.x, a.z - b.z));
    return Math.max(-1, Math.min(1, (this.heightAt(a.x, a.z) - this.heightAt(b.x, b.z)) / d / 0.2));
  }

  // Height advantage of a over b, from -1 (well below) to 1 (well above): 6 m counts as fully.
  above(a, b) {
    const dh = this.heightAt(a.x, a.z) - this.heightAt(b.x, b.z);
    return Math.max(-1, Math.min(1, dh / 6));
  }

  // Soldiers keep a little room; friend and foe alike, so battle lines press rather than merge.
  // Men on the wall only jostle men on the wall.
  separate() {
    const start = this.gStart, items = this.gItems;
    for (const s of this.soldiers) {
      if (!live(s) || s.climb > 0) continue;
      const sm = s.reg.T.mounted, lvl = s.level, R = s.reg, big = R.T.radius || 0;
      const rs = big ? 0.55 + big : sm ? 1.1 : 0.55;
      // A man planted where he stands (striking at a foe, a spear braced as view.js shows it, a rider
      // in the melee) plays no step for a shove: he gives only a little along the way he faces and
      // hardly at all across it, so his feet don't skate under the strike or brace.
      const meleeReach = s.target && R.T.reach + (s.target.reg.T.radius || 0);
      const planted = (s.target && (sm || big || Math.hypot(s.target.x - s.x, s.target.z - s.z) <= meleeReach)) || (R.T.braces && (R.formation === 'square' || R.hold || R.engaged > 0) && s.v < 0.4);
      const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
      const x0 = Math.max(0, Math.floor((s.x - 2.4 + GSPAN) / CELL)), x1 = Math.min(GN - 1, Math.floor((s.x + 2.4 + GSPAN) / CELL));
      const z0 = Math.max(0, Math.floor((s.z - 2.4 + GSPAN) / CELL)), z1 = Math.min(GN - 1, Math.floor((s.z + 2.4 + GSPAN) / CELL));
      for (let cz = z0; cz <= z1; cz++) for (let c = cz * GN + x0, e = cz * GN + x1; c <= e; c++) {
        for (let i = start[c], n = start[c + 1]; i < n; i++) {
          const o = items[i];
          if (o === s || o.level !== lvl || o.climb > 0) continue;
          const om = o.reg.T.mounted, ob = o.reg.T.radius || 0, min = rs + (ob ? 0.55 + ob : om ? 1.1 : 0.55);
          const dx = s.x - o.x, dz = s.z - o.z, d2 = dx * dx + dz * dz;
          if (d2 >= min * min || d2 === 0) continue;
          const d = Math.sqrt(d2), push = (min - d) * (lvl === 1 ? 0.15 : 0.25);
          // Horses shove infantry aside more than the other way round.
          // (a giant is hardly shoved at all, and shoves everyone)
          const w = big && !ob ? 0.08 : ob && !big ? 1.9 : sm && !om ? 0.3 : !sm && om ? 1.7 : 1;
          let px = dx / d * push * w, pz = dz / d * push * w;
          if (planted) { const a = px * fx + pz * fz; px = fx * a * 0.12 + (px - fx * a) * 0.06; pz = fz * a * 0.12 + (pz - fz * a) * 0.06; }
          s.x += px;
          s.z += pz;
        }
      }
    }
  }

  // Nobody walks through a wall; men on the walkway stay on it. Nobody is walked or shoved
  // off a bank, ford or bridge into the deep channel either (routers aside, who run blind, and
  // a swimming regiment's men, who mean to): he stays where he stood this step.
  constrain() {
    const nav = this.nav, walls = this.walls.any || this.ice.length, R = this.river;
    for (const s of this.soldiers) {
      if (!live(s) || s.climb > 0 || s.lx === undefined) continue;
      if (s.level === 1) { this.keepOnWall(s); s.y = this.walls.walkY(s.perch, s.x, s.z); continue; }
      if (R && !s.reg.routing && !s.reg.swim && this.deepAt(s.x, s.z) && !this.deepAt(s.lx, s.lz)) { s.x = s.lx; s.z = s.lz; continue; }
      if (!walls) continue;
      const side = s.reg.side;
      if (nav.blockedAt(side, s.x, s.z) && !nav.blockedAt(side, s.lx, s.lz)) {
        // Slide along the wall rather than stop dead.
        if (!nav.blockedAt(side, s.x, s.lz)) s.z = s.lz;
        else if (!nav.blockedAt(side, s.lx, s.z)) s.x = s.lx;
        else { s.x = s.lx; s.z = s.lz; }
      }
    }
  }

  // Which way the blow lands on the target's formation: 0 front, 1 flank, 2 rear.
  // A schiltron and men on a wall have no flanks to turn.
  flankOf(attX, attZ, t) {
    if (t.reg.formation === 'square' || t.level === 1) return 0;
    // While dressing on the move, a shield still faces the way its bearer has actually turned.
    const face = t.reg.marchDress ? t.yaw : t.reg.angle;
    const rel = Math.abs(angleDiff(Math.atan2(attX - t.x, attZ - t.z), face));
    return rel > 2.2 ? 2 : rel > 1.1 ? 1 : 0;
  }

  // A lone hero’s unit already includes his own strength. With a regiment he uses its weapon,
  // and in a duel he uses his skill. In both cases his personal honours apply to his own blow.
  blowDamage(s, target = null, duelBase = null) {
    const fx = s.championHonours;
    let damage = duelBase ?? s.reg.T.dmg;
    if (!fx) return damage;
    if (duelBase !== null || !s.reg.T.hero) damage *= fx.dmg;
    if (fx.duel > 1 && target && s.reg.side !== target.reg.side && (target.reg.T.hero || target.captain)) damage *= fx.duel;
    return damage;
  }

  bracedAgainst(t, flank) {
    const r = t.reg;
    return r.T.braces && (flank === 0 || r.formation === 'square') && !r.routing && !(r.unbracedUntil > this.time);
  }

  strike(s, t) {
    const A = s.reg.T, D = t.reg.T, tr = t.reg, ar = s.reg;
    const FA = FORMATIONS[ar.formation] || FORMATIONS.line, FD = FORMATIONS[tr.formation] || FORMATIONS.line;
    s.lunge = 1;
    s.struckAt = this.time; // anim
    // Among trees no formation holds together and no charge gathers pace.
    // Water does the same, and men standing in it fight badly.
    const wetA = this.river ? this.river.depthAt(s.x, s.z) : 0, wetD = this.river ? this.river.depthAt(t.x, t.z) : 0;
    const wood = Math.max(this.trees ? Math.max(this.woodAt(t.x, t.z), this.woodAt(s.x, s.z)) : 0, Math.max(wetA, wetD) * 0.4);
    let flank = tr.routing ? 0 : this.flankOf(s.x, s.z, t);
    const tn = this.tuning;
    let chance = 0.42 + (A.atk - defOf(tr)) * tn.defStep - FD.def * (1 - wood) + this.captainBonus(ar) * RIDE_T.cmdHit + (wetD - wetA) * 0.07;
    // Tired arms strike slower and guard worse.
    chance += (tr.fatigue || 0) * 0.03 - (ar.fatigue || 0) * 0.06;
    // Old soldiers fight better, and better still with their lord in the field.
    chance += (ar.vet - tr.vet) * 0.025 + this.lordBonus(ar) * RIDE_T.bloodHit + (this.hasTrait(ar, 'killer') ? 0.02 : 0) + (this.hasHonours ? this.honourIn(ar, 'drilled')?.n || 0 : 0);   // (Drilled)
    if (ar.terrorUntil > this.time) chance -= ar.terrorFalter;   // Terror (magic.js)
    const blessed = ar.hex || this.zones.length ? this.blessing(ar, s) : null;   // Zeal, Hallowed ground (spelltrees.js)
    if (blessed) chance += blessed.sure;
    if (tr.mad) t.hitBy = s;   // (a maddened man strikes back at whoever of the other side strikes him)
    // Out of hiding: the first blows of an ambush shake the men they fall on.
    if (!ar.ambushed && this.time - (ar.hiddenAt ?? -99) < 6 && ar.side !== tr.side) {
      ar.ambushed = true;
      tr.morale -= 12;
      chance += 0.1;
      this.event(tr.side, `${tr.name} is ambushed!`);
      this.event(ar.side, `${ar.name} springs an ambush!`);
    }
    if (tr.routing) chance += this.honourIn(ar, 'ridedown')?.n ?? 0.35;   // (Ride them down)
    chance += [0, 0.15, 0.3][flank];
    if (hasShield(tr) && flank === 0) chance -= A.shieldbreak ? -0.05 : 0.05;   // long axes hook shields aside
    if (A.dog) { tr.morale -= 0.4; if (tr.routing) chance += 0.15; }
    // From the walkway, men strike down at climbers and those at the foot of the wall.
    // Most of all at a man on a ladder; the men at the foot can at least raise a shield.
    if (s.level === 1 && (t.level !== 1 || t.climb > 0)) chance += t.climb > 0 ? 0.25 : 0.1;
    if (t.climb > 0) chance += 0.15;
    // Fighting up a slope is hard work; down it, men put their weight behind each blow.
    const slope = s.level === 0 && t.level === 0 ? this.downhill(s, t) : 0;
    chance += slope * 0.08;
    let dmg = this.blowDamage(s, t) * tn.dmg * (1 - tn.soak * wornBy(tr).def) * (blessed ? blessed.hits : 1);
    if (s.championHonours?.heavy && !t.captain && !D.mounted && !D.lone && !D.engine && !D.dog) {
      dmg *= HONOUR_T.heavyFootDamage;
      s.cd *= s.championHonours.footRecovery;
    }
    if (flank === 0 && this.hasHonours) dmg *= (this.honourIn(tr, 'shieldwall')?.n || 1) * (this.honourIn(tr, 'closeranks')?.n || 1);   // (Shield-wall, Close ranks)
    const braced = this.bracedAgainst(t, flank);
    if (A.charge && !s.charged && s.v > A.speed * 0.7) {
      s.charged = true;
      if (braced) {
        chance -= 0.1;
        this.hurt(s, this.honourIn(tr, 'sethorse')?.n || 4);   // riding onto braced spears
        ar.braced = (ar.braced || 0) + 1;
        s.braceImpactAt = t.braceImpactAt = this.time;
        audio.play('axeshield', t, this);
        if (ar.dest?.rideThrough && !ar.dest.braceReported) {
          ar.dest.braceReported = true;
          this.event(ar.side, tr.name + ' caught the charge on their spears!');
        }
      } else {
        const full = (A.chargeMul || 2) * (FA.charge || 1) * (1 + Math.max(0, slope) * 0.3) * (1 - (ar.fatigue || 0) * 0.4) * (this.hasTrait(ar, 'reckless') ? 1.15 : 1);
        const mul = 1 + (full - 1) * (this.honourIn(ar, 'knee')?.n || 1) * (this.honourIn(ar, 'followme')?.n || 1) * (1 - wood * 0.8);   // (Knee to knee, Follow me)
        chance += 0.35 * (1 - wood * 0.7);
        dmg *= mul;
        tr.morale -= 0.8 * (FA.charge || 1) * (1 - wood * 0.7) * (this.honourIn(ar, 'thunder')?.n || 1);   // (Thunder of hooves)
        if (wood < 0.5 && !D.giant) {   // (a charge doesn't push a giant back)
          const dx = t.x - s.x, dz = t.z - s.z, d = Math.hypot(dx, dz) || 1;
          t.x += dx / d * 1.5; t.z += dz / d * 1.5;
        }
      }
    } else if (!A.charge && this.time < ar.chargeUntil && !s.charged) {
      // Foot charging in: one hard first blow.
      s.charged = true;
      chance += 0.15;
      dmg *= 1.5 * (FA.charge || 1);
      tr.morale -= 0.3;
    }
    if (A.vsMounted && (D.mounted || D.big)) {
      const bonus = A.vsMounted + (this.honourIn(ar, 'sethorse')?.n2 || 0);
      // Horse: multiply the ordinary chance for this blow, including charge, shields and facing.
      // Giants use the existing flat anti-giant bonus.
      chance = D.mounted ? Math.max(0.05, chance) * (1 + bonus) : chance + bonus;
    }
    if (this.rand() < Math.max(0.05, Math.min(0.95, chance))) {
      tr.lastHit = this.time;
      if (D.mage) { tr.struckBy = ar; tr.blowAt = this.time; }   // a blow breaks a cast; his own foot answer for him
      tr.morale -= [0, 0.3, 0.6][flank] * FD.morale;
      audio.play('clash', s, this); // audio
      // Hacking at an engine's crew wrecks the engine too.
      if (tr.engine?.maxHp) tr.engine.hp -= dmg * 2;
      // A landed blow has a direction, including a blow from the flank. The renderer
      // rocks the body about its feet. Combat positions and reach stay on the simulation.
      const away = Math.atan2(t.x - s.x, t.z - s.z) - t.yaw;
      const weight = Math.min(0.22, 0.08 + dmg / D.hp * 0.26) * (D.giant ? 0.25 : D.mounted ? 0.55 : 1);
      t.impactAt = this.time;
      t.impactPitch = Math.cos(away) * weight;
      t.impactRoll = -Math.sin(away) * weight;
      const before = t.hp;
      this.hurt(t, dmg, ar, null, null, s);
      // A regiment sees a fearsome champion bleed. Count only the injury this blow caused.
      if (t.championHonours?.fear && ar.side !== tr.side && !ar.routing && !A.lone && !A.engine) {
        const wound = Math.max(0, before - Math.max(0, t.hp));
        ar.morale = Math.min(this.moraleTop(ar), ar.morale + wound * HONOUR_T.couragePerWound);
      }
      // (a lord whose own regiment fights hand to hand learns from it: prowess)
      for (const R of this.riders) if (R.lord && !R.melee && !R.died && (R.reg === ar || R.reg === tr)) R.melee = true;
    }
  }

  // cause: 'bolt' or a spell's key when magic did it (magic.js). how: 'arrow', 'oil', 'trebuchet' or 'mangonel' when it
  // was one of those; neither means a blow. A giant takes each differently (giant.js giantTakes).
  hurt(t, dmg, by = null, cause = null, how = null, attacker = null) {
    if (!t.alive || t.reg.truce) return;
    if (t.championHonours) dmg *= t.championHonours.take;   // Mail beneath
    if (t.reg.shieldUntil > this.time) dmg *= t.reg.shieldCut;   // Shield: every blow, arrow, bolt and spell
    if (t.reg.hex || by?.hex) dmg = this.hexHarm(t, dmg, by, cause);   // Doom, Blind, Spell ward (spelltrees.js)
    if (t.reg.T.giant && !t.captain) { dmg = giantTakes(dmg, cause, how); this.giantHurt(t, dmg, by, cause, how); }
    t.hp -= dmg;
    t.hurtAt = this.time;   // anim: he flinches (view.js soldierClip)
    // A lord is the last of their regiment to fall (specs/V2_6 rule 1.1): while any of their guard lives they keep their feet.
    // Not in a duel, which nobody could otherwise lose.
    if (t.captain && t.hp < 1 && !t.duel && this.guarded(t)) t.hp = 1;
    if (t.hp <= 0) {
      this.kill(t, by, cause);
      const record = attacker?.villager?.record;
      if (record && by && by.side !== t.reg.side) {
        record.kills++;
        const service = record.service.at(-1);
        if (service && (t.captain || t.reg.T.hero)) {
          (service.deeds ||= []).push({ at: this.time, name: t.captain?.name || t.reg.name });
        }
      }
    }
  }

  // A casualty opens a hole in a fighting line. Pass that hole down its own file,
  // then close the incomplete row sideways by one place. Index from the full end
  // so the same rule works when the former rear rank is at the front.
  closeFile(r, fallen) {
    const n = r.alive, files = Math.max(1, Math.min(r.files, n)), seats = new Array(n);
    const index = s => r.rearFirst ? n - 1 - s.slot : s.slot;
    for (const s of r.soldiers) if (live(s) && !s.captain) seats[index(s)] = s;
    let hole = index(fallen);
    for (let row = (Math.floor(hole / files) + 1) * files; row < n; row += files) {
      const width = Math.min(files, n - row);
      const column = Math.round(hole % files - (files - width) / 2);
      const next = row + Math.max(0, Math.min(width - 1, column));
      seats[hole] = seats[next];
      hole = next;
    }
    seats.splice(hole, 1);
    seats.forEach((s, i) => { s.slot = r.rearFirst ? seats.length - 1 - i : i; });
  }

  kill(t, by = null, cause = null) {
    const r = t.reg;
    t.alive = false;
    audio.play('death', t, this); // audio
    t.diedAt = this.time;
    t.fall = 0.001;
    t.target = null;
    if (t.captain) {
      const R = this.riders.find(R => R.soldier === t);
      if (R) this.riderDown(R);
      return;
    }
    // (a hero is a person, not a man lost: his fall shakes both armies like any rider's, and he is the whole of his unit)
    if (r.T.hero) {
      const R = this.riders.find(R => R.soldier === t);
      if (R) this.riderDown(R);
      r.alive = 0;
      return;
    }
    this.losses[r.side]++;
    const lost = this.lostKit[r.side];
    lost[r.armour] = (lost[r.armour] || 0) + 1;
    if (hasShield(r)) lost.shields = (lost.shields || 0) + 1;
    if (cause) {   // what magic killed, for the sandbox's results
      const M = this.magicTally();
      M.dead[r.side][r.formation] = (M.dead[r.side][r.formation] || 0) + 1;
      if (by && by.side !== r.side) M.kills[by.side][cause] = (M.kills[by.side][cause] || 0) + 1;
      else M.own[r.side]++;
    }
    if (r.T.mage) {
      this.mageDied(r, by, cause);
      const R = this.riders.find(R => R.soldier === t);
      if (R) this.riderDown(R);
    }
    if (r.T.giant) this.giantDied(r);
    if (by && !(cause && by.side === r.side)) by.kills++;
    if (r.mad && by && !cause && by.side === r.side) r.mad.log.dead++;   // (Madness: killed by his own side)
    const F = FORMATIONS[r.formation] || FORMATIONS.line;
    r.morale -= 60 / r.initial * F.morale * (1 - Math.min(RIDE_T.cmdSteadyMax, this.captainBonus(r) * RIDE_T.cmdSteady)) * (this.hasHonours ? this.honourIn(r, 'steel')?.n ?? 1 : 1) * ((r.hex && this.hex(r, 'despair')?.loss) || 1);
    if (!r.routing && r.meleeFiles) this.closeFile(r, t);
    else if (!r.routing) {
      // Outside a formed melee line, the rearmost man takes the open place.
      let back = null;
      for (const o of r.soldiers) if (live(o) && !o.captain && o.slot > t.slot && (!back || o.slot > back.slot)) back = o;
      if (back) back.slot = t.slot;
    }
    r.alive--;
  }

  updateMorale(r, dt) {
    if (r.gone || r.routing || r.truce || r.T.lone) return;   // (a mage or a giant has no nerve of his own: he runs only when his army breaks)
    const T = r.T, top = this.moraleTop(r);
    if (r.regrouping) {
      r.morale += 1.5 * dt;
      if (r.morale >= T.morale * 0.6) {
        r.regrouping = false;
        this.event(r.side, `${this.label(r)} have regrouped at the keep.`);
      }
      return;
    }
    // (Stand fast: foot lose heart from their losses only when a third are left)
    if (r.engaged > 0 && r.alive < r.initial * (this.honourIn(r, 'standfast')?.n ?? 0.5)) r.morale -= 1.2 * dt * (T.merc ? 1.6 : 1);
    if (T.merc && r.alive < r.initial * 0.6) r.morale -= 0.4 * dt;
    if (r.losingHeart) { r.morale -= T.morale / 3 * dt; if (r.morale <= 0) this.startRout(r); return; }
    // Men on their own walls take heart from them.
    const walled = r.posts && r.posts[0]?.perch.side === r.side;
    if (!(r.hex && this.hex(r, 'despair')) && !(r.terrorUntil > this.time) && !(r.hex && this.hex(r, 'dread'))) {   // (no nerve comes back under fear)
      if (r.engaged === 0 && this.time - r.lastHit > 4) r.morale = Math.min(top, r.morale + 2 * dt);
      else if (walled) r.morale = Math.min(top, r.morale + 0.5 * dt);
    }
    if (r.morale <= 0) {
      if (r.steadfast || (this.zones.length && this.sheltered(r))) r.morale = 1;   // Sanctuary; the practice ground's stand
      else this.startRout(r);
    }
  }

  // The most nerve a regiment can have just now.
  moraleTop(r) {
    return r.T.morale * (1 + r.vet * 0.06) * (1 - this.hunger[r.side] * 0.3) + this.captainBonus(r) * RIDE_T.cmdMorale + this.lordBonus(r) * RIDE_T.bloodMorale
      + (this.hasTrait(r, 'stubborn') ? 8 : 0) - (this.hasTrait(r, 'skittish') ? 8 : 0)
      + (this.hallFor && r.posts && r.posts[0]?.perch.side === r.side ? this.hall(r.side, 'tolast')?.n || 0 : 0);   // (To the last)
  }

  // What one man of a regiment's kind is worth (value above).
  worthOf(r) { return value(r.T.key); }

  startRout(r, { quiet = false } = {}) {
    r.routedOnce = true;
    r.routs = (r.routs || 0) + 1;
    r.routing = true;
    r.routedAt = this.time;
    r.dest = null;
    r.targetReg = null;
    r.morale = 0;
    this.clearPosts(r);
    r.pinch = null;
    for (const s of r.soldiers) { s.target = null; s.down = null; }
    if (!quiet) {
      this.event(r.side, `${this.label(r)} are routing!`);
      audio.play('rout', { x: r.cx, z: r.cz }, this); // audio
    }
    for (const o of this.regs) {
      if (o === r || o.gone || o.routing) continue;
      const d = Math.hypot(o.cx - r.cx, o.cz - r.cz);
      if (o.side === r.side && d < 50) o.morale -= 8 * this.tuning.shock * (FORMATIONS[o.formation]?.morale || 1);
      if (o.side !== r.side && d < 60) o.morale = Math.min(o.T.morale + 10, o.morale + 5);
    }
    for (const o of this.regs) if (o.targetReg === r && o.T.range) o.targetReg = null;
    this.updateRout(r);
  }

  updateRout(r) {
    // Run for the keep, swerving away from any enemy close behind.
    let nearest = null, nd = Infinity;
    for (const o of this.regs) {
      if (o.side === r.side || o.gone || o.routing) continue;
      const d = Math.hypot(o.cx - r.cx, o.cz - r.cz);
      if (d < nd) { nd = d; nearest = o; }
    }
    const h = this.homes[r.side];
    const home = Math.atan2(h.x - r.cx, h.z - r.cz);
    let dir = home;
    if (nearest && nd < 30) {
      const away = Math.atan2(r.cx - nearest.cx, r.cz - nearest.cz);
      dir = away + angleDiff(home, away) * 0.6;
    }
    r.fleeDir = dir;
    if (Math.hypot(h.x - r.cx, h.z - r.cz) < 45) { this.regroup(r); return; }
    // A rally on the way is rare: only the first rout, half the men left, a long way from
    // any enemy, after a good while running, and never once the army has broken.
    if (!r.rallied && r.routs === 1 && !this.broken?.[r.side] && this.time - r.routedAt > 25 && nd > 70 && r.alive >= r.initial * 0.5 && !r.engine?.wrecked) {
      r.routing = false;
      r.rallied = true;
      r.morale = 30;
      r.x = r.cx; r.z = r.cz;
      r.angle = nearest ? Math.atan2(nearest.cx - r.cx, nearest.cz - r.cz) : r.angle;
      this.assignSlots(r);
      this.event(r.side, `${this.label(r)} have rallied.`);
    }
  }

  // Safe at the keep: form up in front of it and recover before taking orders again.
  regroup(r) {
    const spent = !this.walls.any && !this.structures && (r.routs > 1 || r.alive < r.initial * 0.4 || this.broken?.[r.side]);
    if (this.disbandAtHome[r.side] || spent) {
      r.ranOff = true;   // (gone running, not walked away: a raid of such men is beaten, economy.js weighBand)
      this.disband(r);
      this.event(r.side, `${this.label(r)} have fled the field.`);
      return;
    }
    const h = this.homes[r.side], toField = r.side === 0 ? -1 : 1;
    const k = this.regs.filter(o => o.side === r.side && o.regrouping).length;
    r.routing = false;
    r.regrouping = true;
    r.x = r.cx; r.z = r.cz;
    const angle = r.side === 0 ? Math.PI : 0;
    r.dest = { x: h.x + ((k % 4) - 1.5) * 42, z: h.z + toField * (40 + Math.floor(k / 4) * 24), angle };
    if (this.walls.any) {
      // Inside the walls, form up close round the keep instead.
      r.dest = { x: h.x + ((k % 4) - 1.5) * 14, z: h.z + toField * (14 + Math.floor(k / 4) * 10), angle };
    }
    this.reform(r);
    // (a village's militia don't regroup: the village sends them home to shelter, economy.js hide)
    if (!(r.T.militia && r.levy)) this.event(r.side, `${this.label(r)} reached the keep and are regrouping.`);
  }

  // How far this regiment's bows reach: further from a wall, furthest from a tower.
  rangeOf(r) {
    const T = r.T, wet = this.weather === 'rain' ? (T.pierce ? 0.9 : 0.8) : 1, long = this.honourIn(r, 'longshafts')?.n || 1;
    if (!r.posts) return T.range * wet * long;
    const towers = r.posts.filter(p => p.perch.kind === 'tower').length;
    return T.range * wet * long * (towers > r.posts.length / 2 ? 1.5 : 1.3);
  }

  updateArchers(r, dt) {
    r.firingAt = null;
    if (r.gone || r.routing || r.truce || (r.engaged > 0 && !r.posts) || r.casting || r.mad) return;
    this.restock(r, dt);
    if (r.ammo < 1) return;
    const T = r.T, base = this.rangeOf(r);
    let tgt = null;
    const dist = o => Math.hypot(o.cx - r.cx, o.cz - r.cz);
    // Shooting down from a hill carries further; shooting up falls short.
    const reach = o => {
      if (r.posts) return base;
      const up = this.above({ x: r.cx, z: r.cz }, { x: o.cx, z: o.cz });
      return base * (1 + up * (up > 0 ? 0.3 : 0.15));
    };
    let range = base;
    if (r.targetReg && !r.targetReg.gone) {
      range = reach(r.targetReg);
      if (dist(r.targetReg) <= range && this.sees(r.side, r.targetReg)) tgt = r.targetReg;
    } else if (!r.dest && r.fireAtWill) {
      // Loose at will: the nearest enemy in range, sparing anyone already in melee with friends.
      // From a wall, engines and ladder men come first.
      let bd = Infinity;
      for (const o of this.regs) {
        // (a mage's bolt is aimed at one man and strikes only foes: he takes a regiment in melee when no other is in reach)
        if (o.side === r.side || o.gone || this.spared(o) || (o.engaged > 0 && !o.posts && !T.mage) || !this.sees(r.side, o)) continue;
        // (men on the walls stand all round the ring: by the nearest of them, not its middle)
        const d = o.posts ? Math.min(...o.soldiers.filter(live).map(m => Math.hypot(m.x - r.cx, m.z - r.cz))) : dist(o), R = reach(o);
        if (d > R) continue;
        const score = d / R * (r.posts && o.engine ? 0.6 : 1) + (T.mage && o.engaged > 0 && !o.posts ? 2 : 0);
        if (score < bd) { bd = score; tgt = o; range = R; }
      }
    }
    if (!tgt) return;
    r.firingAt = tgt;
    if (!r.posts && !r.pivoting) {
      const aim = Math.atan2(tgt.cx - r.cx, tgt.cz - r.cz);
      if (!r.dest && this.aboutFace(r, aim)) return;
      r.angle = turnToward(r.angle, aim, dt * 1.5);
    }
    for (const s of r.soldiers) {
      if (!live(s) || s.target || s.climb > 0 || s.captain) continue;
      // Men still climbing to their posts don't shoot yet.
      if (r.posts && s.level !== 1) continue;
      s.fireCd -= dt;
      if (s.fireCd > 0) continue;
      s.fireCd = T.reload * (0.75 + this.rand() * 0.5) * this.hexStiff(r) * (this.honourIn(r, 'loose')?.n || 1);   // (Loose together)
      r.lastShot = this.time;
      if (T.mage) { this.looseBolt(s, tgt); continue; }   // magic.js: no ammunition
      this.loose(s, tgt, range);
      if (--r.ammo < 1) { if (!r.T.javelin) this.event(r.side, `${this.label(r)} are out of arrows.`); break; }
    }
  }

  loose(s, tgtReg, range) {
    let o = null;
    for (let i = 0; i < 6 && !o; i++) {
      const c = tgtReg.soldiers[Math.floor(this.rand() * tgtReg.soldiers.length)];
      if (live(c)) o = c;
    }
    if (!o) return;
    const d = Math.hypot(o.x - s.x, o.z - s.z);
    if (d > range * 1.15) return;
    const T = 0.6 + d / 48;
    const spread = 0.8 + d * 0.025 * (s.reg.T.pierce ? 0.8 : 1);
    const x1 = o.x + o.vx * T + (this.rand() - 0.5) * 2 * spread;
    const z1 = o.z + o.vz * T + (this.rand() - 0.5) * 2 * spread;
    s.yaw = Math.atan2(o.x - s.x, o.z - s.z);
    s.lunge = 0.6;
    s.shotAt = this.time; // anim
    this.arrows.push({
      x0: s.x, y0: s.y + 1.6, z0: s.z, x1, z1, y1: (o.level === 1 ? o.y : this.heightAt(x1, z1)) + (o.reg.T.tall ? o.reg.T.tall * 0.55 : 0.9),
      t: 0, T, h: 2 + d * (s.reg.T.pierce ? 0.08 : 0.16), shooter: s, dmg: s.reg.T.arrowDmg, pierce: s.reg.T.pierce || 0, side: s.reg.side, from: s.reg,
      bolt: !!s.reg.T.pierce && !s.reg.T.javelin, javelin: !!s.reg.T.javelin,
    });
    audio.play('bow', s, this); // audio
  }

  // The chance an arrow that has found a man wounds him: a is its start (x0, z0) and pierce. A mage's bolt is judged
  // by the same (magic.js).
  arrowChance(a, hit) {
    const pierce = a.pierce || 0, guard = arrowGuard(hit.reg);
    // Armour stops a share of arrows; bolts and javelins punch through much of it.
    let chance = 0.68 * (guard + (1 - guard) * pierce);
    if (hasShield(hit.reg) && !hit.reg.routing && this.flankOf(a.x0, a.z0, hit) === 0) chance *= 1 - 0.45 * (1 - pierce);
    // Merlons cover men on a wall; a ram's roof covers its crew.
    if (hit.level === 1 && hit.perch) chance *= hit.perch.material === 'stone' ? 0.45 : 0.7;
    if (hit.reg.engine?.roof && !hit.reg.routing) chance *= hit.reg.engine.roof;
    // Ladders carried overhead are a roof of sorts for the men under them.
    if (hit.reg.engine?.kind === 'ladder' && hit.reg.targetWall && !hit.reg.routing) chance *= 0.25;
    if (this.weather === 'rain') chance *= pierce ? 0.9 : 0.75;
    if (this.weather === 'night') chance *= 0.8;
    // Miners at work are under the cover of their sap.
    if (hit.reg.mine && !hit.reg.dest) chance *= 0.3;
    return chance;
  }

  updateArrows(dt) {
    let w = 0;
    for (const a of this.arrows) {
      a.t += dt;
      if (a.t < a.T) { this.arrows[w++] = a; continue; }
      let hit = null, hd = Infinity;
      this.forNear(a.x1, a.z1, GIANT.body, o => {
        const d = (o.x - a.x1) ** 2 + (o.z - a.z1) ** 2;
        const rad = o.reg.T.body || (o.reg.T.mounted ? 1.3 : 0.75);   // (a giant is a big target)
        if (d < rad * rad && d < hd) { hd = d; hit = o; }
      });
      if (!hit) continue;
      if (this.rand() < this.arrowChance(a, hit)) {
        hit.reg.morale -= (this.hasTrait(hit.reg, 'steady') ? 0.12 : 0.25) * ((a.from && this.honourIn(a.from, 'galling')?.n) || 1);   // (Galling fire)
        hit.reg.arrowHits = (hit.reg.arrowHits || 0) + 1;
        audio.play('arrowhit', hit, this); // audio
        hit.reg.lastHit = hit.reg.arrowAt = this.time;
        hit.reg.shotBy = a.from;
        this.hurt(hit, a.dmg * this.tuning.arrow, a.from, null, 'arrow', a.shooter);
      }
    }
    this.arrows.length = w;
  }

  // Melee regiments left standing with no orders don't stand and take it: they go for
  // a foe who comes within 25 m, or for the bowmen shooting them from up to 60 m.
  // Hold, the walls, engines and the siege AI's men keep to what they were doing.
  answerFoes() {
    for (const r of this.regs) {
      if (!this.usable(r) || r.truce || this.shoots(r) || r.engine || r.hold || r.posts || r.dest || r.targetReg || r.targetWall || r.burnTarget || r.ai === 'siege') continue;
      const ok = o => o.side !== r.side && this.usable(o) && !o.truce && !o.posts && !o.gone && o.alive > 0 && this.sees(r.side, o)
        && (!this.nav.any || this.nav.reachable(r.side, r.cx, r.cz, o.cx, o.cz));
      let best = null, bd = r.pressOn ? LINE_ATTACK.near : 25;   // (sent forward in a line attack, they go on to the next)
      for (const o of this.regs) {
        if (!ok(o)) continue;
        const d = Math.hypot(o.cx - r.cx, o.cz - r.cz);
        if (d < bd) { bd = d; best = o; }
      }
      const shooter = r.shotBy;
      if (!best && shooter && this.time - r.lastHit < 3 && ok(shooter) && Math.hypot(shooter.cx - r.cx, shooter.cz - r.cz) < 60) best = shooter;
      if (!best && !r.T.mounted) best = this.regs.find(m => m.side === r.side && m.T.mage && !m.gone && this.time - (m.blowAt ?? -99) < 3
        && Math.hypot(m.cx - r.cx, m.cz - r.cz) <= MAGE.guard && m.struckBy && ok(m.struckBy))?.struckBy || null;   // whoever is striking our mage
      if (best) this.orderAttack([r], best);
    }
  }

  // In the open field an army breaks, as in Mount & Blade, rather than fighting to its last
  // man: once few of its men still stand (under half of those it brought, and the enemy has
  // clearly more standing), or almost none do, every regiment runs, none rallies, and the
  // routers leave the field at their keep. Not behind walls or round a village.
  checkBreak() {
    if (this.walls.any || this.structures || this.deploying) return;
    const standing = [0, 0], start = [0, 0];
    for (const r of this.regs) {
      if (r.T.engine || r.T.lone) continue;
      start[r.side] += r.initial;
      if (!r.gone && !r.routing && !r.regrouping) standing[r.side] += r.alive;
    }
    for (const side of [0, 1]) {
      if (this.broken?.[side] || !start[side] || !start[1 - side]) continue;
      const own = standing[side] / start[side];
      if (!((own < this.tuning.breakAt && standing[1 - side] > standing[side] * 1.25) || own < 0.15)) continue;
      (this.broken ||= [false, false])[side] = true;
      this.event(side, side === 0 ? 'Your army breaks and flees the field!' : 'The enemy army breaks and flees the field!');
      for (const r of this.regs) if (r.side === side && !r.gone) {
        if (r.regrouping) { r.ranOff = true; this.disband(r); continue; }
        if (!r.routing) this.startRout(r, { quiet: true });
      }
    }
  }

  // Villagers called out (militia) fight on beside soldiers, but once no soldier of their side
  // still stands and the enemy still standing clearly outweighs them (2:1 or more, by worth),
  // they lose heart and break within a few seconds: they run and live (spared). A fair fight,
  // or a garrison still holding beside them, keeps them to the usual morale.
  checkHeart() {
    const worth = rs => rs.reduce((n, r) => n + r.alive * value(r.T.key), 0);
    for (const side of [0, 1]) {
      const own = this.regs.filter(r => r.side === side && this.usable(r) && !r.T.engine && !r.T.lone);
      const folk = own.filter(r => r.T.militia), foe = this.regs.filter(r => r.side !== side && this.usable(r) && !r.T.engine && !r.truce);
      const lost = folk.length && folk.length === own.length && worth(foe) >= worth(folk) * 2;
      for (const r of folk) {
        if (lost && !r.losingHeart) this.event(side, `${this.label(r)} see nobody left to stand with them, and lose heart.`);
        r.losingHeart = lost;
      }
    }
  }

  checkVictory() {
    if (this.winner !== null || !this.checkWinner) return;
    for (let side = 0; side < 2; side++) {
      // A side with only its mages and giants left standing has lost (and they run). One that brought nothing else
      // fights on while any of them stands.
      const brought = this.regs.some(r => r.side === side && !r.T.lone && !r.disbanded);
      const standing = this.regs.some(r => r.side === side && !r.gone && !r.routing && !r.regrouping && !(brought && r.T.lone));
      if (!standing) {
        for (const r of this.regs) if (r.side === side && r.T.lone && !r.gone && !r.routing) this.startRout(r, { quiet: true });
        this.winner = 1 - side;
        this.event(this.winner, this.winner === 0 ? 'Victory: the enemy army has broken.' : 'Defeat: your army has broken.');
        return;
      }
    }
  }

  moraleLabel(r) {
    if (r.gone) return r.engine?.wrecked ? 'Wrecked' : r.soldiers.some(s => s.alive) ? 'Fled' : r.T.giant ? 'Fallen' : 'Destroyed';
    if (r.routing) return 'Routing';
    if (r.regrouping) return 'Regrouping';
    if (r.T.giant) return 'Knows no fear';
    const m = r.morale / r.T.morale;
    return m > 0.75 ? 'Steady' : m > 0.4 ? 'Shaken' : 'Wavering';
  }

  // What a regiment is up to, for its card.
  // A word on a regiment's card for a few seconds, and in the events: why it stopped.
  tell(r, text) {
    r.note = { text, until: this.time + 8 };
    if (r.side === this.viewer) this.event(r.side, `${this.label(r)}: ${text.charAt(0).toLowerCase() + text.slice(1)}.`);
  }

  doingLabel(r) {
    if (r.gone || r.routing || r.regrouping) return '';
    if (r.note && this.time < r.note.until) return r.note.text;
    const E = r.engine;
    if (E?.kind === 'ladder' && r.targetWall) return E.raising > 0 ? 'Raising ladders' : 'Carrying ladders';
    if (E && r.targetWall) return r.dest ? 'Moving up' : E.ready < (E.setup || 0) ? 'Setting up' : 'Battering';
    if (r.T.giant) { const doing = this.giantDoing(r); if (doing) return doing; }
    if (r.posts) return r.posts[0]?.perch.side === r.side ? 'On the walls' : 'Storming the walls';
    if (r.targetWall) return 'Attacking the wall';
    if (r.burnBridge) return 'Burning the bridge';
    if (r.swim) return 'Swimming';
    if (r.crossingBy && r.dest && r.via) return `Crossing by the ${r.crossingBy}`;
    if (r.mine && !r.mine.done && !r.mine.lost) return r.mine.side === r.side ? `Digging a mine ${Math.floor(r.mine.progress * 100)}%` : 'Counter-mining';
    if (r.seen === false) return r.hiddenBy === 'woods' ? 'Hidden in the woods' : r.hiddenBy === 'night' ? 'Hidden by the dark' : `Hidden by the ${r.hiddenBy}`;   // the enemy can't see them: said from our side
    if (r.hold) return 'Holding';
    return '';
  }
}

// A giant's sweep, his blows on gates and timber, and his fall (giant.js).
Object.assign(Battle.prototype, GIANTS);
// A mage's bar, bolt, spells and casting (magic.js).
Object.assign(Battle.prototype, MAGIC, TREE_MAGIC);
