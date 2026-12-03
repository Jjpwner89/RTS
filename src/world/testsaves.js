// Test campaigns at each rank (creator, 2026-11-20): "a test save at each lord level" to
// try templates and diplomacy by playing on from there. Rather than stored files, which
// would go stale whenever the save format changes, each one is made fresh: a seed-7
// campaign is played forward quietly, taking a village every few minutes while the
// governor runs Ashford, then given gold and building stock and handed to the game as a
// loaded save. Test campaigns save to their own slot, never over the real one.
import { World, FACTIONS, headcount, unit, mergeInto } from './world.js';
import { removeHideout } from './outlaws.js';
import { beginQuest } from './quests.js';
import { markOn, sway, stale } from './opinion.js';
import { living } from './vassals.js';
import { fosterBar } from './court.js';
import { lordOf, familyOf, heirOf, youngKin, bornAt, age } from './people.js';
import { housing } from './holdings.js';
import { updateGoals, GOALS } from './goals.js';
import { tickPeople } from './people.js';
import { banCost } from './arriere.js';
import { newNorth, tickNorth, gateOf } from './north.js';
import { inHomeland, holds, throneOf } from './homeland.js';
import { makeMage, gainXp, xpFor } from './mages.js';
import { board, idleCaptain, makeCaptain, lodgePids } from './captains.js';
import { SCHOOL_T } from './schooltable.js';
import { prepareAshfordOpening } from './herotraining.js';
import { learnSpell, pathNext } from './spellbook.js';
import { takeCharter, chartersAt, owedRank } from './charters.js';

// `minutes`: how long the world is played here, you taking places as it runs. `at`: the minute a player really holds
// that rank, which the great houses are then brought to (HOUSES_AT) and the clock shows.
export const TEST_RANKS = {
  lord: { name: 'Lord', places: 2, minutes: 10, at: 30, gold: 800, people: 35,
    blurb: 'Two places, at minute 30: vassals, town templates and mustering a host.' },
  count: { name: 'Count', places: 5, minutes: 24, at: 75, gold: 2000, people: 60, vassals: 1,
    blurb: 'Five places, at minute 75, one held by a vassal: the knights\' hall, and the great houses take notice.' },
  duke: { name: 'Duke', places: 11, minutes: 42, at: 150, gold: 4000, people: 80, vassals: 3,
    blurb: 'Eleven places, at minute 150, three held by vassals, the great houses at their strength: the palace, and your claim to the crown.' },
  // The Duke save made ready for the Academy (specs/V3_1_WYRDSTONE_AND_ACADEMY.md, Done means).
  wyrdstone: { name: 'Wyrdstone', places: 11, minutes: 42, at: 150, gold: 4000, people: 150, vassals: 3, wyrd: true,
    blurb: 'A duke whose seat is a city with a cathedral and goods for the great works, two wyrdstone in store and one lode: win more, found the Academy, the Observatory and the Conclave, and school your mages. The houses keep the peace for half an hour.' },
  // Magic ready to play (the creator, 2026-11-29: "main goal for me is to play with magic"): the Wyrdstone save with
  // every school built, schooled mages in a host at the seat, an enemy village to storm and a raid coming.
  magic: { name: 'Magic', places: 11, minutes: 42, at: 150, gold: 6000, people: 150, vassals: 3, wyrd: true, magic: true,
    blurb: 'Magic ready to play: the four great works at your seat, a host with a wizard, a cleric and a sorcerer, an open enemy village with mages to storm, and a raid on its way to one of yours.' },
  // The Duke save, crowned at Kingsbridge and carried into Part 2 (UI, 2026-11-21: royal
  // decrees and the war in the north had no save to try them on).
  king: { name: 'King', places: 11, minutes: 42, at: 150, gold: 6000, people: 80, vassals: 3, crowned: true,
    blurb: 'Crowned at minute 150 with eleven places: royal decrees, every house your vassal, and the wall fallen in the north.' },
  // The King save with the war carried to Norrhold (specs/V3_6, Done means): the Gate just taken, or the Throne's walls.
  homeland: { name: 'Homeland', places: 11, minutes: 42, at: 150, gold: 6000, people: 80, vassals: 3, crowned: true, homeland: true,
    blurb: 'Every war camp broken and the Gate just taken: Norrhold lies open, with a host of 1,200 at the Gate, engines and six mages.' },
  throne: { name: 'Throne', places: 11, minutes: 42, at: 150, gold: 6000, people: 80, vassals: 3, crowned: true, homeland: true, throne: true,
    blurb: 'Every jarl’s hold yours, and a host of 1,200 with engines and six mages sat down before the Winter Throne.' },
};

// The host the homeland test worlds march with: about 1,200 men, four trebuchets, two rams.
const WAR_HOST = [['spear', 280, 'Spears'], ['maa', 160, 'Men-at-arms'], ['sword', 200, 'Swordsmen'], ['archer', 220, 'Bows'], ['crossbow', 100, 'Crossbows'],
  ['cav', 100, 'Horse'], ['knight', 50, 'Knights'], ['trebuchet', 12, 'Trebuchet'], ['trebuchet', 12, 'Trebuchet'], ['trebuchet', 12, 'Trebuchet'], ['trebuchet', 12, 'Trebuchet'], ['ram', 10, 'Ram'], ['ram', 10, 'Ram']];

// Every war camp broken and the Gate taken, so the homeland has opened (north.js northFalls); `throne`: every jarl's
// hold yours too, and the host sat down before the Winter Throne.
function readyForHomeland(w, throne) {
  w.north ||= newNorth(w);
  for (const c of w.pois.filter(p => p.beyond && p.kind === 'warcamp')) { c.owner = null; c.garrison = []; w.north.broken.push(c.id); }
  const gate = gateOf(w);
  // (a place taken for a test world had its fight: its own wizards and shamans fell with it, and do not walk on to the
  // Throne as the living would)
  const fell = p => { for (const m of w.people) if (m.magic?.north && m.post === p.id) { m.alive = false; m.died = { at: Math.round(w.time), how: 'battle', where: p.name }; p.riders = (p.riders || []).filter(pid => pid !== m.pid); } };
  fell(gate);
  take(w, gate);
  tickNorth(w, 2);
  if (!inHomeland(w)) { console.warn('[testsaves] the homeland did not open'); return; }
  const host = (at, name) => {
    const a = w.spawnArmy(0, WAR_HOST.map(([key, count, n]) => ({ key, count, name: n })), at, name);
    for (let k = 0; k < 6; k++) { const m = makeMage(w, w.home, 0); if (m) board(w, a, m); }
    return a;
  };
  if (!throne) { host(gate, 'The host of the north road'); return; }
  // (their stores as a land a while held: enough to send wagons from)
  for (const p of holds(w)) { fell(p); take(w, p); if (p.town) p.town.put(p.town.keep, 'food', 1500); }
  const t = throneOf(w), a = host(t, 'The king’s host');
  a.last = w.pois.find(p => p.homeland && p.kind === 'jarldom') || gate;
  tickNorth(w, 2);
  w.blockade({ army: a, poi: t });
}

// What the great houses are at each of those minutes, measured, not guessed (build-crown, 2026-11-28):
// `python3 tools/housesim/run.py --seed 7 21 377328 --minutes 150`, the player passive, mild winters, the mean over the
// runs a house is in. Per place held (camps aside): [people, standing soldiers (arrière-ban levies not counted),
// food in store, gold in the house's purse]. `all` is for a house those seeds did not hold.
//
//   per house at the mean     minute 30        minute 75        minute 150
//   places                    3.7              4.4              5.2
//   people                    182              190              332
//   standing soldiers         60               148              211
//   gold                      576              717              1,282
export const HOUSES_AT = {
  30: { Varn: [49, 13, 249, 160], Penhallow: [50, 15, 140, 146], Stonemere: [36, 19, 140, 131], Dunmore: [52, 14, 109, 168], Wyndham: [49, 18, 249, 189], Carrow: [52, 23, 163, 125], all: [49, 16, 171, 154] },
  75: { Varn: [45, 27, 699, 138], Penhallow: [53, 34, 326, 265], Stonemere: [44, 30, 404, 124], Dunmore: [30, 41, 95, 83], Wyndham: [36, 34, 630, 206], Carrow: [47, 40, 429, 109], all: [43, 34, 454, 163] },
  150: { Varn: [73, 31, 1161, 208], Penhallow: [67, 49, 1173, 516], Stonemere: [63, 35, 633, 124], Dunmore: [42, 38, 113, 99], Wyndham: [61, 45, 1973, 222], Carrow: [64, 45, 615, 166], all: [64, 41, 971, 247] },
};

// The world's places live on to minute `at` by their own rules (their stewards build, people come, men are raised),
// with nobody marching; then each great house is set to what the simulator measured: people, stores, standing
// soldiers and purse. Wars and leagues from the short run are over, and every countryside's ban is ready.
function grow(w, at) {
  const T = HOUSES_AT[at];
  // (their families live those minutes too: born, grown, married and dead as in play, people.js)
  for (let t = w.time + 5; t <= at * 60; t += 5) { w.time = t; w.tickHoldings(5); tickPeople(w, h => banCost(w, FACTIONS[h])); }
  w.time = at * 60;
  for (const H of FACTIONS) {
    const h = H.index;
    if (!h || H.bandit || H.invader || !H.alive) continue;
    if (w.atWar(0, h)) w.makePeace(0, h);
    for (const o of FACTIONS) if (o.index > h && !o.bandit && w.atWar(h, o.index)) w.makePeace(h, o.index);
    const places = w.pois.filter(p => p.owner === h && p.kind !== 'camp' && p.eco?.buildings && !p.town);
    if (!places.length) continue;
    const [people, soldiers, food, gold] = T[H.short] || T.all, n = places.length;
    const had = places.reduce((k, p) => k + p.eco.pop, 0);
    for (const p of places) {
      const e = p.eco;
      e.pop = Math.round(people * n * (had ? e.pop / had : 1 / n));
      e.maxPop = Math.max(e.maxPop || 0, e.pop);
      while (housing(e) < e.pop + 2) e.buildings.house = (e.buildings.house || 0) + 1;
      e.stock.food = food;
      e.hungry = false;
      delete p.banState;
    }
    // Their hosts of the short run are home again; standing soldiers, in the companies they keep, scaled to the number.
    const near = a => places.reduce((b, p) => (Math.hypot(p.x - a.x, p.z - a.z) < Math.hypot(b.x - a.x, b.z - a.z) ? p : b));
    for (const a of w.armies.filter(a => !a.gone && !a.wagon && a.side === h)) { mergeInto(near(a).garrison, a.units.filter(u => !u.until)); w.removeArmy(a); }
    const standing = () => places.reduce((k, p) => k + headcount(p.garrison.filter(u => !u.until)), 0);
    for (const p of places) p.garrison = p.garrison.filter(u => !u.until);   // (the levies went home long ago)
    const want = soldiers * n, now = standing();
    if (now) for (const p of places) for (const u of p.garrison) u.count = Math.max(1, Math.round(u.count * want / now));
    const short = want - standing();
    if (short >= n) places.forEach(p => mergeInto(p.garrison, [unit('spear', Math.floor(short / n), `${H.short} spearmen`)]));
    H.gold = gold * n;
    // (the clock jumped: what its lord last did is as of now, or checks() reads a muster stalled for an hour)
    if (H.ai) H.ai.raisedAt = w.time;
  }
  w.coalition = { members: [], since: w.time, rest: w.time };
  w.leagues = [];
  w.seasonSeen = w.season;
  w.yearStart = undefined;
}
const SEED = 7;
const STOCK = { wood: 250, stone: 200, planks: 80, iron: 30, food: 400, flax: 20, string: 20 };
// Arms for the barracks racks: a regiment of spears and one of bows. The hall's kit is on top.
const ARMS = { spears: 24, shields: 24, bows: 12, arrows: 120 };
const HALL_ARMS = { mail: 12, swords: 12, shields: 12, armour: 6, lances: 6, horses: 6 };
// From Lord, veterans drill at the barracks (economy.js DRILLED): ten of them, and the mail and
// leather for a batch of serjeants and one of yeomen.
const DRILL_ARMS = { mail: 10, leatherarmour: 10 }, DRILL_VETERANS = 10;

// The game quietly answers everything itself: fights are reckoned, offers and news pass,
// and settlers are taken in when there is room.
function quietHooks(w) {
  const known = {
    ask: enc => w.autoResolve(enc),
    // (a rank's charter is yours to choose: it waits for you, charters.js)
    choice: ev => { if (ev.id === 'charter') return; const c = ev.choices.find(o => o.ok) || ev.choices.at(-1); c.run(); },
  };
  return new Proxy(known, { get: (o, k) => (k in o ? o[k] : () => {}) });
}

// The nearest place worth taking: a free village first, then an outlaw camp, then a
// rival's weakly held place (never a seat or Kingsbridge).
function nextTarget(w, skip = () => false) {
  const home = w.home;
  const near = list => list.filter(p => !skip(p)).sort((a, b) => w.route(home, a).length - w.route(home, b).length)[0] || null;
  return near(w.pois.filter(p => p.owner === null && p.kind !== 'camp'))
    || near(w.pois.filter(p => p.owner === w.bandits))
    || near(w.pois.filter(p => p.owner !== 0 && p.owner !== null && p.kind !== 'crown' && p.seat === undefined));
}

function take(w, p) {
  const a = w.spawnArmy(0, [{ key: 'spear', count: 24, name: 'Test spears' }, { key: 'archer', count: 12, name: 'Test bows' }], w.home, 'Test host', 'column');
  a.last = w.home;
  w.capture(p, a);
  delete p.undecided;   // (a test world's places are already yours to run: no "Rule it yourself" left standing)
}

// Puts up a finished building near the keep (only to give the test village room to live).
function raise(t, kind) {
  for (let r = 22; r < 120; r += 4) for (let a = 0; a < Math.PI * 2; a += 0.3) {
    const x = t.keep.x + Math.cos(a) * r, z = t.keep.z + Math.sin(a) * r;
    if (t.canPlace(kind, x, z, { free: true }).ok && t.place(kind, x, z, { ready: true, free: true }).ok) return true;
  }
  return false;
}

// The seat a city of 150 with its castle keep and the Academy's goods, one lode yours, one a house's, the rest free
// (one of them far in the north), and two wyrdstone in store.
function readyForWyrd(w) {
  const t = w.home.town;
  t.keepBought = 2;
  t.keepPeak = 5;
  while (t.housing < 158 && raise(t, 'house'));
  for (let k = 0; k < 5; k++) raise(t, 'farm');
  for (let i = t.population; i < 150; i++) { const a = i * 2.4; t.addVillager(t.keep.x + Math.sin(a) * 28, t.keep.z + Math.cos(a) * 28); }
  raise(t, 'cathedral');   // (so clerics can be schooled the day the Academy stands: V3-4)
  // (goods for the Academy, the Observatory and the Conclave)
  for (const [g, n] of Object.entries({ food: 1500, wood: 300, stone: 700, planks: 420, iron: 170 })) t.put(t.keep, g, Math.max(0, n - (t.keep.store[g] || 0)));
  t.mood = Math.max(t.mood, 55);
  t.misery = 0;
  t.hungry = false;
  const L = w.pois.filter(p => p.wyrd).sort((a, b) => b.z - a.z);   // nearest the middle first, then ever farther north
  const near = L[0], north = L.slice(1);
  if (near && near.owner !== 0) take(w, near);
  const house = FACTIONS.find(h => h.index > 0 && h.alive && !h.bandit && !h.invader);
  const theirs = north.find(p => p.owner > 0 && p.owner !== w.bandits) || north[0];
  const give = (p, owner) => {
    if (p.town) w.stopRunning(p);
    w.takePlace(p, owner, true);
    p.vassal = null;
    if (p.kind === 'camp') p.kind = 'village';
    if (!p.eco?.buildings) w.seedHolding(p);
    if (!headcount(p.garrison)) p.garrison = [unit('militia', 18, `${p.name} militia`)];
  };
  if (theirs && house && !(theirs.owner > 0 && theirs.owner !== w.bandits)) give(theirs, house.index);
  for (const p of north) if (p !== theirs && p.owner !== null) give(p, null);
  // Still a duke, whatever was given away above.
  for (let i = 0; i < 20 && w.pois.filter(p => p.owner === 0).length < 11; i++) { const p = nextTarget(w, q => q.wyrd); if (!p) break; take(w, p); }
  while (w.encounter) w.autoResolve(w.encounter);
  // A duke has had word of every lode: each is on the map as last seen (a place just given away has no sighting of its own).
  for (const p of L) if (p.owner !== 0) Object.assign(p, { seen: true, known: { owner: p.owner, men: headcount(p.garrison), level: p.eco?.level ?? null, at: w.time } });
  (w.wyrd ||= {})[0] = 2;
  // Room to try it: every house keeps the peace for half an hour, and no league stands against you meanwhile (the Duke
  // save's league marched on the seat within minutes).
  const truce = w.time + 1800;
  w.coalition = { members: [], since: w.time, rest: truce };
  for (const H of FACTIONS) if (H.index > 0 && !H.bandit && !H.invader && w.dip[H.index]) w.dip[H.index].truceUntil = truce;
}
// A mage of `side` at place p: schooled (or plain), of a level, with the spells their path gives by then.
function readyMage(w, p, side, school, level, path = 'main') {
  const m = makeMage(w, p, side);
  if (!m) return null;
  if (school !== 'mage') Object.assign(m.magic, { school, path, spells: ['bolt', SCHOOL_T.keeps[school]] });
  gainXp(w, m, xpFor(level), { quiet: true });
  for (let k = pathNext(m); k && learnSpell(w, m.pid, k, { by: 'path' }).ok; k = pathNext(m));
  return m;
}

// The Wyrdstone save carried on to magic: the great works at the seat, mages of every school with the spells of their
// levels, a host with three of them ready to march, an enemy village with mages of its own to storm, and a raid with a
// mage on its way to a village of yours where two more wait. The charters are already taken: nothing stands in the way.
function readyForMagic(w) {
  const t = w.home.town;
  for (let rank = owedRank(w, 0); rank; rank = owedRank(w, 0)) takeCharter(w, 0, chartersAt(rank)[0].key);
  w.wyrd[0] = 12;
  for (const kind of ['academy', 'observatory', 'conclave']) if (!raise(t, kind)) console.warn(`[testsaves] no room for the ${kind}`);
  const mage = (p, side, school, level, path) => readyMage(w, p, side, school, level, path);
  const host = [mage(w.home, 0, 'wizard', 5), mage(w.home, 0, 'cleric', 4), mage(w.home, 0, 'sorcerer', 4)];
  mage(w.home, 0, 'wizard', 3, 'alt');
  mage(w.home, 0, 'mage', 2);
  mage(w.home, 0, 'mage', 1);
  w.wyrd[0] = 3;
  const army = w.spawnArmy(0, [unit('spear', 90, 'Ashford spears'), unit('sword', 80, 'Ashford swords'), unit('archer', 60, 'Ashford bows')], w.home, 'The magic host', 'column');
  army.last = w.home;
  for (const m of host) if (m) board(w, army, m);
  // The enemy: the nearest place by road that is not yours, the crown or a camp, given to the nearest great house.
  const road = p => w.route(w.home, p).length || 1e9;
  const target = w.pois.filter(p => p.owner !== 0 && p.kind !== 'crown' && p.kind !== 'camp' && p.seat === undefined && !p.wyrd).sort((a, b) => road(a) - road(b))[0];
  const foe = (target?.owner > 0 && target.owner !== w.bandits && target.owner !== w.invader ? FACTIONS[target.owner] : null)
    || FACTIONS.find(h => h.index > 0 && h.alive && !h.bandit && !h.invader);
  if (!target || !foe) return console.warn('[testsaves] no enemy village for the magic world');
  if (target.owner !== foe.index) {
    if (target.town) w.stopRunning(target);
    w.takePlace(target, foe.index, true);
    target.vassal = null;
  }
  if (!target.eco?.buildings) w.seedHolding(target);
  target.eco.pop = Math.max(target.eco.pop, 40);
  // (open ground: the first try at magic should not need a ram; walls come later in a campaign)
  target.eco.walls = 'none';
  target.mem = null;
  delete target.walls;
  target.garrison = [unit('spear', 36, `${foe.short} spearmen`), unit('archer', 16, `${foe.short} archers`)];
  target.riders = [];
  for (const [school, level] of [['wizard', 3], ['sorcerer', 3]]) mage(target, foe.index, school, level);
  Object.assign(target, { seen: true, known: { owner: foe.index, men: headcount(target.garrison), level: target.eco.level ?? null, at: w.time } });
  // War with that house alone; everyone else keeps the peace (readyForWyrd), and no league stands. Their purse is empty:
  // they raise nothing more while magic is being tried.
  foe.gold = 0;
  if (w.dip[foe.index]) w.dip[foe.index].truceUntil = 0;
  w.declareWar(foe.index, 0, true);
  // A raid on its way: from the enemy village to your nearest village that is not the seat.
  const mine = w.pois.filter(p => p.owner === 0 && p !== w.home && p.town && !p.vassal).sort((a, b) => w.route(target, a).length - w.route(target, b).length)[0];
  if (!mine) return;
  for (const [school, level] of [['cleric', 3], ['mage', 2]]) mage(mine, 0, school, level);
  const raiders = mage(target, foe.index, 'wizard', 2, 'alt');
  const raid = w.spawnArmy(foe.index, [unit('spear', 60, `${foe.short} raiders`), unit('sword', 30, `${foe.short} swords`)], target, `${foe.short} raiding party`, 'assault', raiders ? [raiders.pid] : []);
  raid.last = target;
  if (raiders) board(w, raid, raiders);
  if (!w.order(raid, mine)) w.removeArmy(raid);
  else w.log(`The magic host waits at ${w.home.name}. ${target.name} is held by ${foe.short} with mages of its own: select it and attack. A raid is on its way to ${mine.name}.`, 0);
}

// ---- feature quests (world/quests.js) ----
// Their worlds are made the same way as the test ones, then the stage is set: what the quest's steps need and no more
// (KNOWN_ISSUES.md C). `quest` worlds are test campaigns, and keep to their own slot.
export const QUEST_WORLDS = {
  heroes: { name: 'The Stand at Ashford', places: 4, minutes: 5, at: 30, gold: 900, people: 35, quest: readyForHeroes },
  sorcerer: { name: 'From stone to sorcerer', places: 11, minutes: 24, at: 150, gold: 2000, people: 150, quest: readyForSorcerer },
  knights: { name: 'From levies to knights', places: 5, minutes: 20, at: 75, gold: 1700, people: 90, quest: readyForKnights },
  north: { name: 'Break the north', places: 11, minutes: 24, at: 150, gold: 3000, people: 80, crowned: true, quest: readyForNorth },
  vassals: { name: 'Win round your vassals', places: 11, minutes: 24, at: 150, gold: 900, people: 80, quest: readyForVassals },
  heir: { name: 'An heir and a match', places: 5, minutes: 20, at: 75, gold: 2400, people: 80, quest: readyForHeir },
};

// The charters a rank is owed, taken (the first of each), so no cards stand between you and the quest.
function takeCharters(w) { for (let rank = owedRank(w, 0); rank; rank = owedRank(w, 0)) takeCharter(w, 0, chartersAt(rank)[0].key); }

// The realm holds still: every house at peace with you, no league, no warband, nobody planning a march. What comes at
// you in a quest is what its story sends. Your governor is off and your market sells no wood or stone, so what is in the
// stores stays yours to spend. (Called once the stage's captures are done: a capture can start a war.)
function quietRealm(w, secs = 3600) {
  w.coalition = { members: [], since: w.time, rest: w.time + secs };
  w.leagues = [];
  for (const H of FACTIONS) {
    if (H.index === 0 || !H.ai) continue;
    H.ai.think = 1e9;
    if (H.bandit || H.invader) continue;
    H.ai.stage = 2;
    if (w.atWar(0, H.index)) w.makePeace(0, H.index);
    if (w.dip[H.index]) w.dip[H.index].truceUntil = w.time + secs;
  }
  for (const a of [...w.armies]) if (!a.gone && a.side !== 0 && a.side !== w.invader) w.removeArmy(a);
  w.warband = { to: w.home.id, at: 0, men: 0, sent: true };
  // (no hideouts spring up, and no outlaw king rises)
  for (const p of w.pois.filter(p => p.hideout)) removeHideout(w, p);
  w.brigands = { n: 0, safe: [], ...w.brigands, next: 1e12, king: null };
  // Every village of yours opens at peace and fed: no raid left over from the years it took to make, no warning of it.
  for (const p of w.pois) {
    const o = p.town;
    if (p.owner !== 0 || !o) continue;
    for (const g of [...o.attackers]) { for (const r of g.regs) if (!r.gone) o.battle.disband(r); o.attackers = o.attackers.filter(x => x !== g); }
    o.put(o.keep, 'food', Math.max(0, 1500 - Math.floor(o.free('food'))));
    o.hungry = false; o.misery = 0; o.mood = Math.max(o.mood, 55);
  }
  const t = w.home.town;
  t.governor = false;
  for (const i of [0, 1]) if (!t.defaultOff('market').has(i)) t.toggleDefault('market', i);
}

function readyForHeroes(w) {
  takeCharters(w);
  quietRealm(w);
  for (const a of [...w.armies]) if (a.side === 0) w.removeArmy(a);
  const home = w.home, town = home.town;
  for (const r of town.garrison()) if (!town.disband(r, true)) town.battle.disband(r);
  const lord = lordOf(w, 0), captain = idleCaptain(w, 0) || makeCaptain(w, 0), wizard = makeMage(w, home, 0);
  for (const k of Object.keys(lord.skills)) lord.skills[k] = 0;
  lord.tally.start = { ...lord.skills };
  Object.assign(lord, { upgrades: [], honourNext: null });
  Object.assign(captain, { level: 1, xp: 0, upgrades: [], honourNext: null });
  Object.assign(wizard.magic, { school: 'wizard', spells: ['bolt', SCHOOL_T.keeps.wizard] });
  const party = { lord: lord.pid, captain: captain.pid, wizard: wizard.pid };
  lodgePids(w, Object.values(party), home);
  w.options.manualHonours = Object.values(party);
  w.byPath = false;

  // The host sets out at a real settlement. Its scouts have already found the way to our seat.
  const from = w.pois.filter(p => p.owner !== 0 && ['village', 'castle'].includes(p.kind)).sort(byRoad(w, home))[0];
  const host = w.spawnArmy(w.bandits, [unit('militia', 48, 'The levy'), unit('spear', 36, 'Road spears'),
    unit('sword', 18, 'Free swords'), unit('archer', 18, 'Hill bows')], from, 'The Red Company', 'march');
  Object.assign(host, { at: null, last: from, target: home, path: [home] });
  const angle = w.angle(home, from);
  const guards = town.addTroops([['spear', 24, 'Ashford spears'], ['sword', 18, 'Keep guard'], ['archer', 18, 'Ashford bows']]
    .map(([key, count, name]) => ({ key, count, name, armour: key === 'archer' ? 'leather' : 'mail', shield: key !== 'archer', retinue: true })), angle);
  for (const r of guards) if (r.dest) { town.placeBlock(r, r.dest, angle); r.dest = null; }
  const lands = w.pois.filter(p => w.canGrant(p).ok).sort(byRoad(w, home));
  if (lands.length < 2) throw new Error('Ashford needs two holdings to grant');
  w.updateVision();
  seen(w, from);
  w.rankSeen = w.rank;
  beginQuest(w, 'heroes', { party, training: { lord: 6, captain: 7, wizard: 4 }, lands: { captain: lands[0].id, wizard: lands[1].id }, from: from.id, host: host.id });
  prepareAshfordOpening(w);
}

// Exactly this much of each good in the village (everything of it elsewhere in the village cleared first).
function stockExactly(t, goods) {
  for (const [g, n] of Object.entries(goods)) {
    for (const b of t.buildings) if (b.store?.[g]) b.store[g] = 0;
    t.keep.store[g] = 0;
    t.stockCache = null;
    if (n) t.put(t.keep, g, n);
  }
}

// A held place given to `owner` with a garrison of numbers (a village of yours stops being one).
function handOver(w, p, owner, units) {
  if (p.town) w.stopRunning(p);
  w.takePlace(p, owner, true);
  p.vassal = null;
  delete p.undecided;
  if (!p.eco?.buildings) w.seedHolding(p);
  p.eco.walls = 'none';
  p.mem = null;
  delete p.walls;
  p.garrison = units;
  p.riders = [];
}

const byRoad = (w, from) => (a, b) => (w.route(from, a).length || 1e9) - (w.route(from, b).length || 1e9);
const seen = (w, p) => Object.assign(p, { seen: true, known: { owner: p.owner, men: headcount(p.garrison), level: p.eco?.level ?? null, at: w.time } });

// From stone to sorcerer: a duke whose seat is a city, with the goods for the Academy and the Conclave, five of the six
// wyrdstone, and one lode a short march off in a house's hands. A host ready at the seat; nothing of magic yet.
function readyForSorcerer(w) {
  const t = w.home.town;
  takeCharters(w);
  t.keepBought = 2;
  t.keepPeak = 5;
  while (t.housing < 160 && raise(t, 'house'));
  for (let k = 0; k < 5; k++) raise(t, 'farm');
  for (let i = t.population; i < 150; i++) { const a = i * 2.4; t.addVillager(t.keep.x + Math.sin(a) * 28, t.keep.z + Math.cos(a) * 28); }
  stockExactly(t, { food: 1500, wood: 300, stone: 440, planks: 300, iron: 80 });
  t.mood = Math.max(t.mood, 60); t.misery = 0; t.hungry = false;
  // the lode: a place about four minutes' march off, given to the great house nearest it
  const far = p => w.route(w.home, p).length || 1e9;
  const lode = w.pois.filter(p => p !== w.home && p.kind !== 'crown' && p.kind !== 'camp' && p.seat === undefined && !p.vassal && far(p) > 320).sort(byRoad(w, w.home))[0];
  const houses = FACTIONS.filter(h => h.index > 0 && h.alive && !h.bandit && !h.invader);
  const seatDist = h => w.route(lode, h.seat || lode).length || 1e9;
  const foe = (lode.owner > 0 && houses.includes(FACTIONS[lode.owner]) ? FACTIONS[lode.owner] : null) || [...houses].sort((a, b) => seatDist(a) - seatDist(b))[0];
  for (const p of w.pois) if (p.wyrd) { delete p.wyrd; delete p.wyrdAt; }
  handOver(w, lode, foe.index, [unit('spear', 48, `${foe.short} spearmen`), unit('archer', 24, `${foe.short} archers`)]);
  lode.wyrd = true;
  // (no pit there yet: building one is the first thing the quest teaches)
  if (lode.eco) delete lode.eco.buildings.wyrdpit;
  // a second place of theirs to try magic on, the next along the road
  const mark = w.pois.filter(p => p !== lode && p.owner === foe.index && p.kind !== 'camp' && p.kind !== 'crown').sort(byRoad(w, lode))[0];
  // still a duke, whatever was given away
  for (let i = 0; i < 20 && w.pois.filter(p => p.owner === 0).length < 11; i++) { const p = nextTarget(w, q => q === lode || q === mark || q.wyrd); if (!p) break; take(w, p); }
  while (w.encounter) w.autoResolve(w.encounter);
  quietRealm(w);
  if (mark) handOver(w, mark, foe.index, [unit('spear', 36, `${foe.short} spearmen`), unit('archer', 18, `${foe.short} archers`)]);
  (w.wyrd ||= {})[0] = 5;
  w.wyrdTold = w.wyrdSeen = true;   // (the quest's own words say what the stone is)
  const army = w.spawnArmy(0, [unit('spear', 70, 'Ashford spears'), unit('sword', 40, 'Ashford swords'), unit('archer', 40, 'Ashford bows')], w.home, 'Your host', 'column');
  army.last = w.home;
  army.food = 600;
  foe.gold = 0;   // (they raise no more while the quest runs)
  w.dip[foe.index].truceUntil = 0;
  w.declareWar(foe.index, 0, true);
  w.updateVision();
  seen(w, lode);
  if (mark) seen(w, mark);
  w.rankSeen = w.rank;
  beginQuest(w, 'sorcerer', { lode: lode.id, foe: foe.index, mark: mark?.id });
}

// From levies to knights: a count with veterans, iron and hides, a barracks and a levy of swords home from the wars,
// and no armoury: no armourer, tanner, weaponsmith, stable or hall, and no mail, swords, lances or horses. The outlaw
// camp is 110 strong: six knights alone lose to it, and knights with the rest of your trained men win (tools/headless).
function readyForKnights(w) {
  const t = w.home.town;
  takeCharters(w);
  quietRealm(w);
  for (const b of [...t.buildings]) if (['hall', 'armourer', 'weaponsmith', 'tanner', 'stable'].includes(b.kind)) t.demolish(b);
  t.keepPeak = Math.max(t.keepPeak || 1, 3);
  for (const r of t.battle.regs.filter(r => r.side === 0 && ['knight', 'maa', 'serjeant', 'cav'].includes(r.T.key))) { t.battle.disband(r); }
  while (t.housing < 100 && raise(t, 'house'));
  for (let i = t.population; i < 90; i++) { const a = i * 2.4; t.addVillager(t.keep.x + Math.sin(a) * 26, t.keep.z + Math.cos(a) * 26); }
  stockExactly(t, { food: 900, wood: 120, stone: 130, planks: 100, iron: 90, leather: 10, hides: 40,
    mail: 0, armour: 0, swords: 0, lances: 0, horses: 0, leatherarmour: 0, spears: 24, shields: 36, bows: 12, arrows: 120 });
  t.mood = Math.max(t.mood, 60); t.misery = 0; t.hungry = false;
  // 28 veterans: ten for serjeants, six each for men-at-arms and knights, and a few over
  const free = t.villagers.filter(v => v.state !== 'soldier');
  free.forEach((v, i) => { v.xp = i < 28 ? Math.max(v.xp || 0, 1) : 0; });
  const camp = w.pois.filter(p => p.owner === w.bandits && p.kind === 'camp' && !p.hideout).sort(byRoad(w, w.home))[0];
  camp.garrison = [unit('spear', 50, 'Outlaw pikes'), unit('sword', 30, 'Outlaws of the greenwood'), unit('archer', 30, 'Outlaw bows')];
  camp.raidCd = 1e9;   // (this camp stays home: the quest's own raid is the one that comes)
  w.updateVision();
  seen(w, camp);
  w.rankSeen = w.rank;
  beginQuest(w, 'knights', { camp: camp.id });
}

// (no quarrel of the dice among your vassals while the quest runs: its own story is trouble enough)
const noFeuds = w => { for (const v of living(w)) { v.feud = null; v.feudSince = w.time + 3600; } };

// Win round your vassals: a duke with three vassals and one seat empty. The sullen one holds three places by your seat.
function readyForVassals(w) {
  takeCharters(w);
  quietRealm(w);
  const near = w.pois.filter(p => p.owner === 0 && p !== w.home && p.town && !p.vassal && w.canGrant(p).ok).sort(byRoad(w, w.home));
  const first = w.grant(near[0], null);
  for (const p of near.slice(1, 3)) w.grant(p, first);
  const second = w.grant(near[3], null), third = w.grant(near[4], null);
  Object.assign(first, { temper: 'ambitious', want: 'seat', wantSince: w.time, dues: 1, levy: 1 });
  Object.assign(second, { temper: 'greedy', want: 'gold', wantSince: w.time });
  Object.assign(third, { temper: 'loyal', want: 'dues', wantSince: w.time });
  for (const v of w.vassals) { v.council = false; v.seat = null; v.since = w.time - 600; }
  for (const q of w.people) if (q.family === 0 && q.council) { q.council = false; q.seat = null; }
  for (const [v, seat] of [[second, 'steward'], [third, 'marshal']]) { v.council = true; v.seat = seat; }
  // (what the places given them earned you is long spent: each starts from what they think now)
  for (const v of [first, second, third]) v.marks = [];
  markOn(w, first, lordOf(w, 0), -60, 'Passed over for the marches', 5400);
  markOn(w, second, lordOf(w, 0), -18, 'Has waited long for what was promised', 3600);
  markOn(w, third, lordOf(w, 0), -30, 'Their men died for your quarrels', 3600);
  stale(w);
  FACTIONS[0].gold = 900;
  stockExactly(w.home.town, { food: 1200 });
  noFeuds(w);
  w.faction = null;
  w.petitionAt = w.time + 600;
  w.rankSeen = w.rank;
  beginQuest(w, 'vassals', { sullen: first.id });
}

// An heir and a match: an old lord with about nine minutes left, a grown unwed child as heir, three vassals who love
// the old lord more than the heir, and a house that would trust you with a child.
const OLD_LORD = 540;   // seconds the old lord has
function readyForHeir(w) {
  takeCharters(w);
  quietRealm(w);
  const me = lordOf(w, 0);
  me.born = bornAt(w, 63);
  me.span = age({ time: w.time + OLD_LORD }, me);
  me.oldSaid = false;
  const heir = youngKin(w, 0, 21);
  heir.parents = [me.pid];
  heir.grown = true;
  if (heirOf(w, 0) !== heir) heir.born = bornAt(w, 28);
  const H = FACTIONS.filter(h => h.index > 0 && h.alive && !h.bandit && !h.invader && w.knows(h.index))[0]
    || FACTIONS.find(h => h.index > 0 && h.alive && !h.bandit && !h.invader);
  w.met.add?.(H.index);
  if (!familyOf(w, H.index).some(p => p !== lordOf(w, H.index) && fosterBar(w, 0, p) !== null && age(w, p) < 12)) youngKin(w, H.index, 6);
  sway(w, H.index, 60, 'Old friends of your house', 3600);
  const spare = w.pois.filter(p => p.owner === 0 && p !== w.home && p.town && !p.vassal && w.canGrant(p).ok).sort(byRoad(w, w.home));
  for (const v of w.vassals) v.since = w.time - 900;
  while (living(w).length < 3 && spare.length) w.grant(spare.shift(), null);
  const tempers = ['proud', 'ambitious', 'content'];
  living(w).forEach((v, i) => {
    Object.assign(v, { temper: tempers[i % 3], want: 'gold', wantSince: w.time, council: true, seat: ['steward', 'marshal', 'envoy'][i % 3] });
    markOn(w, v, me, 18, 'Long years at your side', 3600);
  });
  stale(w);
  FACTIONS[0].gold = 2400;
  stockExactly(w.home.town, { food: 1200 });
  noFeuds(w);
  w.faction = null;
  w.petitionAt = w.time + 600;
  w.updateVision();
  w.rankSeen = w.rank;
  beginQuest(w, 'heir', { heir: heir.pid, old: me.pid, house: H.index });
}

// Break the north: a crowned king with the Gate just taken, one host there with engines and six schooled mages, and
// the north's first wave already gathering.
const KING_HOST = [['spear', 220, 'Spears'], ['maa', 160, 'Men-at-arms'], ['sword', 156, 'Swordsmen'], ['archer', 160, 'Bows'], ['crossbow', 80, 'Crossbows'], ['cav', 60, 'Horse'], ['knight', 48, 'Knights'],
  ...Array.from({ length: 8 }, () => ['trebuchet', 12, 'Trebuchet']), ['ram', 10, 'Ram'], ['ram', 10, 'Ram'], ['ram', 10, 'Ram']];
function readyForNorth(w) {
  takeCharters(w);
  quietRealm(w);
  readyForHomeland(w, false);
  if (!inHomeland(w)) return console.warn('[testsaves] no homeland for the north quest');
  const gate = gateOf(w);
  for (const a of w.armies.filter(a => !a.gone && a.side === 0)) w.removeArmy(a);
  for (const m of w.people) if (m.magic && m.side === 0) { m.alive = false; m.died = { at: Math.round(w.time), how: 'battle', where: gate.name }; }
  const army = w.spawnArmy(0, KING_HOST.map(([key, count, n]) => ({ key, count, name: n })), gate, 'The king’s host');
  army.food = 3000;
  for (const [school, level] of [['wizard', 5], ['wizard', 4], ['cleric', 5], ['cleric', 4], ['sorcerer', 5], ['sorcerer', 4]]) {
    const m = readyMage(w, w.home, 0, school, level);
    if (m) board(w, army, m);
  }
  // (your stores at home and at the Gate, for the wagons)
  for (const p of w.pois.filter(p => p.owner === 0 && p.town)) p.town.put(p.town.keep, 'food', 800);
  // (and bread in the jarls' own halls: a host that takes one fills its carts there, and does not starve on to the Throne)
  for (const p of holds(w)) if (p.eco) p.eco.stock = { ...p.eco.stock, food: 2500 };
  w.north.next = w.time;
  tickNorth(w, 2);
  const first = w.north.hosts[0];
  if (first) first.march = w.time + 60;   // (its muster is nearly done as you arrive)
  w.north.next = w.time + 1200;
  w.updateVision();
  w.rankSeen = w.rank;
  beginQuest(w, 'north');
}

// Plays the campaign forward to `key`'s rank; `progress(minute)` is called now and then.
export async function makeTestCampaign(key, progress = () => {}) {
  const T = TEST_RANKS[key] || QUEST_WORLDS[key];
  const w = new World(SEED, {}, { size: 'normal', aggression: 'normal', test: T.quest ? `quest:${key}` : key });
  w.hooks = quietHooks(w);
  const ash = () => w.home.town;
  // (nothing else comes to the door while magic is tried: the Duke's one winter warband counts as been and gone)
  if (T.magic) w.warband = { to: w.home.id, at: 0, men: 0, sent: true };
  for (const [g, n] of Object.entries(STOCK)) ash().put(ash().keep, g, n / 2);
  const end = T.minutes * 60, first = 180, every = (end - first - 60) / Math.max(1, T.places - 1);
  let next = first;
  for (let t = 0; w.time < end; t++) {
    w.update(0.5);
    if (w.encounter) w.autoResolve(w.encounter);
    const owned = w.pois.filter(p => p.owner === 0).length;
    if (w.time >= next && owned < T.places) { next += every; const p = nextTarget(w); if (p) take(w, p); }
    if (t % 240 === 0) { progress(Math.floor(w.time / 60)); await new Promise(r => setTimeout(r, 0)); }
  }
  // Make sure of the rank, whatever the fights on the way did.
  for (let i = 0; i < 20 && w.pois.filter(p => p.owner === 0).length < T.places; i++) { const p = nextTarget(w); if (!p) break; take(w, p); }
  while (w.encounter) w.autoResolve(w.encounter);
  grow(w, T.at);
  // Gold for diplomacy and hiring, stock for templates, and people for the larger templates.
  FACTIONS[0].gold = Math.max(FACTIONS[0].gold, T.gold);
  const t = ash();
  for (const [g, n] of Object.entries(STOCK)) t.put(t.keep, g, n);
  while (t.housing < T.people + 4 && raise(t, 'house'));
  for (let i = t.population; i < Math.min(T.people, t.housing - 2); i++) { const a = i * 2.4; t.addVillager(t.keep.x + Math.sin(a) * 24, t.keep.z + Math.cos(a) * 24); } // clear of a grown keep
  // Every other place you run gets enough to build with too (Orchestrator, 2026-11-21: the
  // Lord test's Cranholm Castle had 11 people and 1 food, so templates there looked broken).
  for (const p of w.pois) {
    const o = p.town;
    if (p.owner !== 0 || !o || o === t) continue;
    for (const [g, n] of Object.entries(STOCK)) o.put(o.keep, g, Math.max(0, n / 2 - (o.keep.store[g] || 0)));
    while (o.housing < 24 && raise(o, 'house'));
    for (let i = o.population; i < Math.min(20, o.housing - 2); i++) { const a = i * 2.4; o.addVillager(o.keep.x + Math.sin(a) * 24, o.keep.z + Math.cos(a) * 24); }
    o.mood = Math.max(o.mood, 50); o.misery = 0; o.hungry = false;   // fed now: not still sulking over the hungry run-up
  }
  // What the rank opens, ready to try (Manager, 2026-11-21: the Count test had no barracks
  // or hall, so its tools could not be tried and the banners raised no levies). Every rank
  // gets a barracks in Ashford with arms in its racks, veterans and the kit to drill them;
  // Count and Duke also a knights' hall, more veterans, mail and plate, and the fees.
  if (raise(t, 'barracks')) {
    const b = t.buildings.find(o => o.kind === 'barracks' && o.state === 'active');
    for (const [g, n] of Object.entries({ ...ARMS, ...DRILL_ARMS })) t.put(b, g, n);
    for (const v of t.villagers.filter(o => o.state !== 'soldier').slice(-DRILL_VETERANS)) v.xp = Math.max(v.xp || 0, 1);
    // Men at home, as a played village has by now: a levy of twenty swordsmen raised the game's own way, with swords
    // and shields put on the racks for them first. (A campaign no longer begins with a retinue: world.js OPENING.)
    t.put(b, 'swords', 20); t.put(b, 'shields', 20);
    const men = t.raise('sword', b);
    if (!men.ok) console.warn(`[testsaves] no levy at home: ${men.reason}`);
  }
  if (T.vassals && !T.noHall && raise(t, 'hall')) {
    // The hall's kit sits in the hall itself: it counts as the village's, but nobody hauls it
    // to the barracks racks, where calling the banners would arm levies with it first (QC,
    // 2026-11-21: the Count save's hall was left short of swords, horses and lances).
    const hall = t.buildings.find(o => o.kind === 'hall' && o.state === 'active');
    for (const [g, n] of Object.entries(HALL_ARMS)) t.put(hall, g, n);
    t.keepPeak = Math.max(t.keepPeak || 1, 3);
    for (const v of t.villagers.filter(o => o.state !== 'soldier').slice(0, 12)) v.xp = Math.max(v.xp || 0, 1);
  }
  // Vassals to manage (2026-11-20): the furthest villages go to new lords, the first on
  // your council, so the Realm screen's vassals and council have someone in them.
  const far = w.pois.filter(p => p.owner === 0 && p.town && p.kind === 'village' && p !== w.home && w.canGrant(p).ok)
    .sort((a, b) => Math.hypot(b.x - w.home.x, b.z - w.home.z) - Math.hypot(a.x - w.home.x, a.z - w.home.z));
  for (const p of far.slice(0, T.vassals || 0)) {
    const v = w.grant(p, null);
    if (v && !w.vassals.some(o => o.council)) w.vassalAct(v, 'seat', 'steward');
  }
  if (T.crowned) {
    if (w.crown.owner !== 0) take(w, w.crown);
    // (a claim pressed and won: beginPart2 gives every house its record)
    Object.assign(w, { crowned: true, victory: 'sword', crownBid: { at: Math.round(w.time), crowned: Math.round(w.time) } });
    w.chron('Kingsbridge was yours and the realm knelt: you were crowned.');
    w.beginPart2();
  }
  if (T.wyrd) readyForWyrd(w);
  if (T.magic) readyForMagic(w);
  if (T.homeland) readyForHomeland(w, T.throne);
  w.update(0.5);
  if (T.quest) { T.quest(w); FACTIONS[0].gold = T.gold; }   // (the purse is what the quest's steps cost and a little over)
  w.charterAsk = null; w.charterDue = 0;   // the charters your rank is owed are offered when the world is opened
  w.armed = true;   // (a lord of any of these ranks has long since raised men: the goals panel shows the rank's own step)
  updateGoals(w, {});   // starts on the goal for its rank, the ones before ticked quietly
  if (T.quest) { w.goals = GOALS.length; w.events.length = 0; }   // (a quest keeps its own goals, and starts with a clean slate)
  return w;
}
