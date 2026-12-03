import { economyPolicy } from './economy-policy.js';
import { allocationOn, demandOn, equipmentNeeds, EQUIPMENT_GOODS } from './equipment.js';
import { boundedLances, lancePlan, lanceBudget } from './lances.js';
// Food for armies in the field. A man eats one food every two minutes; an army sets out
// with ten minutes' worth (four when foot marched at 6 a second: scaled by the march, so it reaches as far) on its carts and fills them again near its own places (yours
// from the village stores, a rival's from its holdings). Out of food, men desert. The
// wounded of a fight walk with the army, eat its food, and rejoin when it rests fed in
// its own lands. Wagons carry food from your villages to an army far from home, and can
// be caught on the road. In your own lands an army never deserts for hunger: once the carts
// are empty it is fed from the nearest village with food to spare, or lives off the farms
// round about, which the villagers resent. An army sitting down to a blockade forages the
// fields round the place and eats a quarter of its usual.

import { HOMELAND as HOMELAND_T } from './homelandt.js';
import { TYPES, manned } from '../battle.js';
import { FACTIONS, power, headcount, verb } from './world.js';
import { housing, kits, takeKit, stewardSpare, AT_WORK, stewardNeeds } from './holdings.js';
import { priceShare, glut, noteTrade, sameCall, GOODS, BUILDINGS } from '../economy.js';
import { chartered } from './charters.js';
import { workDone } from './works.js';
import { materialNeeds } from './industry.js';
import { rankOf } from './arriere.js';
import { SLOW } from './march.js';
import { robbedCart, joinOutlaws } from './outlaws.js';
import { armyHonour, hallHonour, hallN } from './honours.js';

export const EAT = 1 / 120;        // food per man per second
export const WINTER_EAT = 1.5;     // in winter, outside its own lands, an army eats half again as much (the creator approved seasons, 2026-11-23)
export const CARRY = 2 * SLOW;     // food per man the carts hold: ten minutes (four, at the old pace)
const NEAR = 70;                   // this close to one of its own places, an army is fed
const REST = 1 / 45;               // share of the wounded back on their feet each second
const DESERT = 0.04;               // share of a starving army lost every ten seconds
export const HOMELAND = 220;       // this close to one of its own places, an army is in its own lands
const FORAGE = 0.25;               // what a blockading army eats, living off the fields round the place
export const QUARTERED = { mood: -8, secs: 90 };   // a village whose farms feed soldiers who brought nothing
const WAGON_SPEED = 8 / SLOW;       // a cart drives a third faster than foot marches (8 against 6 before the slower march)

export const fit = a => a.units.reduce((n, u) => n + u.count, 0);
export const hurt = a => (a.wounded || []).reduce((n, u) => n + u.count, 0);
export const mouths = a => fit(a) + hurt(a);
export const capacity = a => Math.ceil(mouths(a) * CARRY * (a.cartBoost || 1));   // (cartBoost: filled where someone Feeds the host)

// Full carts for a new army, or `food` if given.
export function provision(a, food = null) {
  a.food = food ?? capacity(a);
  a.wounded = a.wounded || [];
  a.starving = 0;
}

// Winter and away from its own lands: the army that eats half again as much (inside them, nothing changes).
export const winterAbroad = (w, a) => w.winter && !homeland(w, a);
// Food per man per second now: a blockading army forages, a winter army abroad eats more.
// (a blockading army forages and eats a quarter, but nothing grows round the Winter Throne: specs/V3_6 rule 40)
const foraging = (w, a) => !!a.siege && !w.byId?.[a.siege.p]?.frozen;
export const eatRate = (w, a) => EAT * (foraging(w, a) ? FORAGE : 1) * (winterAbroad(w, a) ? WINTER_EAT : 1) * leanRations(w, a);
// (Lean rations: a fifth less outside its own lands)
const leanRations = (w, a) => { const e = armyHonour(w, a, 'lean'); return e && !homeland(w, a) ? e.n : 1; };

// Seconds of food left at the army's present size (Infinity when it is being fed).
export function foodLeft(w, a) {
  if (fedAt(w, a)) return Infinity;
  const n = mouths(a);
  return n ? a.food / (n * eatRate(w, a)) : Infinity;
}

// The place feeding this army, if it is close enough to one of its own (for you, a
// vassal's or an ally's will do).
export function fedAt(w, a) {
  let best = null, bd = NEAR;
  for (const p of w.pois) {
    if (p.town?.hostile) continue;
    const ours = p.owner === a.side || (a.side === 0 && p.owner !== null && (w.dip?.[p.owner]?.vassal || w.dip?.[p.owner]?.allied));
    if (!ours) continue;
    const d = Math.hypot(p.x - a.x, p.z - a.z);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

// The nearest of its own places within its own lands (for you, a vassal's or an ally's too).
export function homeland(w, a) {
  let best = null, bd = HOMELAND;
  for (const p of w.pois) {
    if (p.town?.hostile) continue;
    const ours = p.owner === a.side || (a.side === 0 && p.owner !== null && (w.dip?.[p.owner]?.vassal || w.dip?.[p.owner]?.allied));
    if (!ours) continue;
    const d = Math.hypot(p.x - a.x, p.z - a.z);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

// Out of food in its own lands: a village of yours with food to spare sends what it eats,
// or else the nearest village's farms feed it and the people mind. Returns the place.
function liveOffTheLand(w, a, land, need) {
  if (a.side !== 0) return land;
  const giver = w.pois.filter(p => p.owner === 0 && p.town && !p.town.hostile && spareFood(p.town) >= need && Math.hypot(p.x - a.x, p.z - a.z) < HOMELAND * 1.5)
    .sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z))[0];
  if (giver) { takeFood(giver.town, Math.ceil(need)); a.quartered = null; a.fedBy = giver.name; return giver; }
  const t = land.town && land.owner === 0 ? land.town : null;
  if (t) t.quarteredUntil = t.time + QUARTERED.secs;
  if (!a.quarterTold) w.log(`${a.name} ${verb(a.name, 'has', 'have')} eaten ${verb(a.name, 'its', 'their')} carts bare and ${verb(a.name, 'lives', 'live')} off the farms round ${land.name}. The people there go short.`, 1);
  a.quartered = land.name;
  a.quarterTold = true;   // once until the carts are filled again
  a.fedBy = null;
  return land;
}

// Food and bread in a village's keep and storehouses, keeping back one meal for the villagers.
// A loaf is a meal on the march as at home (playtest, 2026-11-21: a village with its stores in
// bread loaded nothing on the carts).
const MEALS = ['food', 'bread'];
export function spareFood(town) {
  const have = town.stores().reduce((n, b) => n + MEALS.reduce((m, g) => m + (b.store[g] || 0), 0), 0);
  return Math.max(0, Math.floor(have - town.population / 2));
}

// Grain first, then bread.
export function takeFood(town, n) {
  let left = Math.min(n, spareFood(town));
  const got = left;
  for (const g of MEALS) for (const b of town.stores()) {
    if (left <= 0) break;
    const k = Math.min(left, b.store[g] || 0);
    if (k > 0) { town.put(b, g, -k); left -= k; }
  }
  return got;
}

// After a fight: a third of the fallen were only wounded, and follow the army.
export function wound(a, before) {
  a.wounded = a.wounded || [];
  for (const u of before) {
    if (TYPES[u.key]?.giant) continue;   // (a giant is never wounded: he stands or he is dead)
    const now = a.units.filter(o => o.key === u.key && o.name === u.name && sameCall(o, u)).reduce((n, o) => n + o.count, 0);
    // (a captain's Bring them home adds a quarter of the fallen of his regiment: its survivors carry `mend`)
    const mend = a.units.find(o => o.key === u.key && o.name === u.name && sameCall(o, u))?.mend || 0;
    const lost = Math.max(0, u.count - now), n = Math.round(lost * (0.35 + mend));
    if (n < 1) continue;
    const w = a.wounded.find(o => o.key === u.key && o.name === u.name && sameCall(o, u));
    if (w) w.count += n; else a.wounded.push({ ...u, count: n });
  }
}

// The wounded rejoin their companies: `share` of them, all of them at 1.
export function heal(a, share = 1) {
  for (const w of a.wounded || []) {
    const n = share >= 1 ? w.count : Math.min(w.count, Math.ceil(w.count * share));
    if (n < 1) continue;
    w.count -= n;
    const u = a.units.find(o => o.key === w.key && o.name === w.name && sameCall(o, w));
    if (u) u.count += n;
    else { const { count, ...rest } = w; a.units.push({ ...rest, count: n }); }
  }
  a.wounded = (a.wounded || []).filter(w => w.count > 0);
}

// An army draws on a place's stores only what leaves its people's year safe (holdings.js stewardSpare): a host that ate the autumn's harvest left
// the place hungry in the fallow winter.
const fromStores = (e, n) => {
  let got = 0, spare = stewardSpare(e);
  for (const g of ['bread', 'food']) { const k = Math.min(n - got, spare, e.stock[g] || 0); e.stock[g] = (e.stock[g] || 0) - k; got += k; spare -= k; }
  return got;
};

// Once a second.
// Before the Winter Throne a host sends for its own wagons when its food and what is on the road would not fill half
// its carts, a few at most on the road at once (specs/V3_6 rule 40). With no village able to send, its card says so.
function sendForItself(w, a) {
  if (!a.siege || !w.byId[a.siege.p]?.frozen) { delete a.ownWagons; return; }
  const coming = w.armies.filter(x => !x.gone && x.wagon?.to === a);
  const food = () => a.food + coming.reduce((n, x) => n + (x.wagon.food || 0), 0);
  let none = false;
  if (food() < capacity(a) / 2 && coming.length < HOMELAND_T.wagonsOut) {
    const sent = sendWagon(w, a);
    if (sent) coming.push(sent);
    else none = true;
  }
  a.ownWagons = { n: coming.length, food: Math.round(food() - a.food), none };
}

export function supplyArmies(w, dt) {
  tickOrders(w);
  for (const a of [...w.armies]) {
    if (a.gone || a.wagon) continue;
    if (a.food === undefined) provision(a);
    const n = mouths(a);
    if (!n) continue;
    const home = fedAt(w, a);
    // A hired company on its way to its employer keeps itself: it eats nothing of his, and no man leaves it for hunger,
    // until it first stands in his lands (creator, 2026-11-30: "They shouldn't require food until they arrive at your land").
    if (a.hired) { if (home || homeland(w, a)) delete a.hired; else continue; }
    if (home) {
      // (Feeds the host: carts filled here carry a third more)
      const feeds = hallHonour(w, home, 'feeds')?.n;
      if (feeds) a.cartBoost = feeds;
      else delete a.cartBoost;
      const want = capacity(a) - a.food;
      if (want > 0) {
        const rate = Math.ceil(n * 0.25 * dt);
        // A house's army at home eats from that place's stores, as yours does from your village's.
        a.food += home.town && home.owner === 0 ? takeFood(home.town, Math.min(want, rate)) : home.eco?.buildings ? fromStores(home.eco, Math.min(want, rate)) : Math.min(want, rate);
      }
      if (a.food > 0) heal(a, REST * dt * hallN(w, home, 'physicians'));
    } else a.food = Math.max(0, a.food - n * eatRate(w, a) * dt);
    if (a.side === 0) sendForItself(w, a);
    if (a.food > 0) { a.starving = 0; a.quartered = a.fedBy = null; a.quarterTold = false; continue; }
    const land = homeland(w, a);
    if (land) { liveOffTheLand(w, a, land, n * EAT * dt * (foraging(w, a) ? FORAGE : 1)); a.starving = 0; continue; }
    a.quartered = a.fedBy = null;
    // Starving: the wounded die first, then whole files slip away in the night.
    a.starving = (a.starving || 0) + dt;
    if (a.starving < 10) continue;
    a.starving = 0.001;
    if (!a.warnedHunger) {
      a.warnedHunger = true;
      if (a.side === 0) w.log(`${a.name} ${verb(a.name, 'has', 'have')} run out of food. Men are deserting.`, 1);
      else if (a.visible) w.log(`${a.name} ${verb(a.name, 'is', 'are')} starving; ${verb(a.name, 'its', 'their')} men are deserting.`, 2);
    }
    for (const u of a.wounded || []) u.count = Math.floor(u.count * 0.85);
    a.wounded = (a.wounded || []).filter(u => u.count > 0);
    const before = mouths(a);
    for (const u of a.units) u.count -= Math.max(1, Math.round(u.count * DESERT));
    a.units = a.units.filter(manned);
    if (a.side !== w.bandits && a.side !== w.invader) joinOutlaws(w, a, before - mouths(a));   // (some take to the woods: outlaws.js)
    if (!a.units.length) {
      if (a.side === 0) w.log(`${a.name} ${verb(a.name, 'has', 'have')} melted away from hunger.`, 1);
      w.removeArmy(a);
    }
  }
}

// ---- wagons ----

// The nearest village of yours with food to spare, and how much it can send.
export function wagonFrom(w, a) {
  const towns = w.pois.filter(p => p.owner === 0 && p.town && !p.town.hostile && !p.town.underAttack && spareFood(p.town) >= 20);
  const p = towns.sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z))[0];
  if (!p) return null;
  return { p, load: Math.floor(Math.min(spareFood(p.town), Math.max(40, capacity(a) - a.food), 600)) };   // whole meals: stores run fractional
}

export function sendWagon(w, a) {
  const src = wagonFrom(w, a);
  if (!src) return null;
  const food = takeFood(src.p.town, src.load);
  const wag = w.spawnArmy(0, [], src.p, `Supply wagon from ${src.p.name}`, 'wagon');
  wag.wagon = { food, to: a, from: src.p };
  wag.at = null;
  w.log(`A wagon with ${food} food sets out from ${src.p.name} for ${a.name}.`);
  w.hooks.sound?.('cart'); // audio
  return wag;
}

// ---- trade caravans ----
// Every few minutes a market town (and Kingsbridge) sends a caravan of gold to another
// market whose lord is not at war with its own. It pays both lords when it arrives. An
// enemy or outlaw army that meets it on the road takes the gold, unless an escort is
// with it and holds them off. Caravans are wagons with W.gold and W.trade.
const TRADE_EVERY = [240, 380];
const markets = w => w.pois.filter(p => (p.kind === 'market' || p.kind === 'crown') && p.owner !== w.bandits && p.owner !== w.invader && !p.town?.hostile && !p.town?.underAttack);

export function tickTrade(w, dt) {
  for (const p of markets(w)) {
    p.tradeCd = (p.tradeCd ?? TRADE_EVERY[0] * w.rand()) - dt;
    if (p.tradeCd > 0) continue;
    p.tradeCd = TRADE_EVERY[0] + w.rand() * (TRADE_EVERY[1] - TRADE_EVERY[0]);
    const to = markets(w).filter(q => q !== p && !w.atWar(p.owner, q.owner))
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 3);
    const dest = to[Math.floor(w.rand() * to.length)];
    if (!dest) continue;
    const people = p.town ? p.town.population : p.eco?.pop ?? 20;
    const gold = Math.round((20 + people * 0.6) * (p.kind === 'crown' && workDone(w, 'market') ? 2 : 1));
    const side = p.owner;   // free markets have no lord to send a caravan
    if (side === null || side === undefined) continue;
    const cart = w.spawnArmy(side, [], p, `Caravan from ${p.name}`, 'wagon');
    cart.wagon = { gold, to: dest, from: p, trade: true };
    noteTrade(p, gold);   // trade done at its market, for its dues (World.duesOf)
    cart.at = null;
    if (side === 0) w.log(`A caravan with ${gold} gold sets out from ${p.name} for ${dest.name}.`);
  }
}

// An army of yours guards a caravan of yours: it rides alongside until the caravan arrives.
export function escort(w, a, cart) {
  if (!(cart?.wagon?.trade || cart?.wagon?.run) || cart.gone || a.side !== 0 || cart.side !== 0) return false;
  a.pursue = a.approach = null;
  a.escort = cart.id;
  a.path = [];
  a.siege = null;
  w.log(`${a.name} rides with the ${cart.name.replace(/^(Caravan|Supply)/, m => m.toLowerCase())}.`);
  return true;
}
export function followCart(w, a) {
  const cart = w.armies.find(o => o.id === a.escort && !o.gone);
  if (!cart) { a.escort = null; return; }
  a.x = cart.x + 3; a.z = cart.z + 3; a.heading = cart.heading; a.at = null;
}
// Caravans of yours on the road within reach of an army, for its panel.
export const cartsNear = (w, a) => w.armies.filter(o => (o.wagon?.trade || o.wagon?.run) && o.side === 0 && !o.gone && Math.hypot(o.x - a.x, o.z - a.z) < 220 && !w.armies.some(e => e.escort === o.id));

// ---- supply runs ----
// One of your villages sends a wagon of its spare goods, and a few villagers, to another:
// mostly to put a place back on its feet after it was taken or burned, or to feed one
// village's workshops from another's stores. Half of each good stays at home. A raider who
// meets the wagon seizes it.
// (2026-11-20) Raised from 40 food, 20 bread, 40 wood, 20 planks, 30 stone and 10 iron, which
// fed a village of sixty for under a minute; still half of what is spare.
// (Creator, 2026-11-22: "one settlement had all the iron... maybe do building goods and
// crafting goods separately"; Orchestrator: arms too, since a house's carts carry kit.) What
// one wagon carries at most of each good, before better wagons (WAGONS): arms for thirty men.
export const RUN_GOODS = {
  food: 120, bread: 60, wood: 80, planks: 30, stone: 60,
  ore: 60, iron: 40, flax: 40, hides: 30, feathers: 40, string: 30, leather: 30, flour: 40,
  spears: 30, swords: 30, shields: 30, bows: 30, arrows: 300, crossbows: 30, bolts: 300, lances: 10, leatherarmour: 20, mail: 20, armour: 10, horses: 10,
};
const RUN_PEOPLE = 4;
// What a run carries (the Realm screen lets you choose). Everything is all but arms, which
// go only when you send them.
export const RUN_GROUPS = {
  food: ['food', 'bread'],
  build: ['wood', 'planks', 'stone'],
  craft: ['ore', 'iron', 'flax', 'hides', 'feathers', 'string', 'leather', 'flour'],
  arms: ['spears', 'swords', 'shields', 'bows', 'arrows', 'crossbows', 'bolts', 'lances', 'leatherarmour', 'mail', 'armour', 'horses'],
};
RUN_GROUPS.all = [...RUN_GROUPS.food, ...RUN_GROUPS.build, ...RUN_GROUPS.craft];
export const RUN_KINDS = { all: 'Everything but arms', food: 'Food', build: 'Building goods', craft: 'Crafting goods', arms: 'Arms and armour' };
// Better wagons for the whole realm, bought once each (Realm > Supplies), the same for a
// house (houseRuns): bigger loads, and from great wagons two out from a village at once.
// A bigger load is a bigger prize for a raider.
export const WAGONS = [
  { name: 'Carts', size: 1, out: 1 },
  { name: 'Wagons', size: 2, out: 1, gold: 400, planks: 40, iron: 20, rank: 'Lord' },
  { name: 'Great wagons', size: 3, out: 2, gold: 1200, planks: 80, iron: 40, rank: 'Count' },
];
const RANK_ORDER = ['Reeve', 'Lord', 'Count', 'Duke', 'King'];
export const wagonsOf = side => WAGONS[FACTIONS[side]?.wagons || 0] || WAGONS[0];
// How many wagons may be out from one village: a steward of the roads sends one more; and their pace (charters.js).
export const outFrom = (w, side) => wagonsOf(side).out + (chartered(w, side, 'roads')?.wagons || 0);
export const wagonPace = (w, side) => 1 + (chartered(w, side, 'roads')?.faster || 0);
export const runCap = (side, g) => Math.floor((RUN_GOODS[g] || 0) * wagonsOf(side).size);
// A village's wagons spoken for: those out on a run, and its single-good orders (which hold theirs until they end).
export const runsFrom = (w, p) => w.armies.filter(a => a.wagon?.run && !a.wagon.bought && !a.wagon.order && a.wagon.from === p && !a.gone).length
  + ordersOf(w).filter(o => o.from === p).length;
const busy = (w, p) => (outFrom(w, 0) > 1 ? `${p.name} already has ${['', 'one', 'two', 'three'][outFrom(w, 0)]} wagons on the road` : `${p.name} already has a wagon on the road`);
// The next better wagons for a side: the price, and where the planks and iron come from
// (`at`, then the seat). { ok, next, src, why }.
export function wagonPlan(w, side, at) {
  const H = FACTIONS[side], next = WAGONS[(H?.wagons || 0) + 1];
  if (!next) return { ok: false, why: 'The best wagons there are' };
  const rank = side === 0 ? w.rank : rankOf(w.pois.filter(p => p.owner === side && p.kind !== 'camp').length);
  if (RANK_ORDER.indexOf(rank) < RANK_ORDER.indexOf(next.rank)) return { ok: false, next, why: `From the rank of ${next.rank}` };
  if (H.gold < next.gold) return { ok: false, next, why: `Needs ${next.gold} gold` };
  const store = p => (side === 0 ? p?.town?.stock : p?.eco?.stock);
  const src = [at, side === 0 ? w.home : H.seat].find(p => p && p.owner === side && store(p) && (store(p).planks || 0) >= next.planks && (store(p).iron || 0) >= next.iron);
  if (!src) return { ok: false, next, why: `Needs ${next.planks} planks and ${next.iron} iron in ${side !== 0 ? 'one place' : at && at !== w.home ? `${at.name} or your seat` : 'your seat'}` };
  return { ok: true, next, src };
}
export function buyWagons(w, side, at) {
  const c = wagonPlan(w, side, at);
  if (!c.ok) return c;
  const H = FACTIONS[side], { next, src } = c;
  H.gold -= next.gold;
  if (side === 0) src.town.spend({ planks: next.planks, iron: next.iron });
  else { src.eco.stock.planks -= next.planks; src.eco.stock.iron -= next.iron; }
  H.wagons = (H.wagons || 0) + 1;
  if (side === 0) w.log(`Your realm now drives ${next.name.toLowerCase()}, for ${next.gold} gold, with ${next.planks} planks and ${next.iron} iron from ${src.name}.`);
  return { ok: true, next, src };
}
export function runLoad(from, what = 'all', families = true) {
  const t = from.town, have = t.stock, goods = {}, side = from.owner ?? 0;
  for (const g of RUN_GROUPS[what] || RUN_GROUPS.all) {
    const k = Math.min(runCap(side, g), Math.floor((have[g] || 0) / 2));
    if (k > 0) goods[g] = k;
  }
  return { goods, people: families && t.population > 20 ? RUN_PEOPLE : 0 };
}
export function runCheck(w, from, to, what, families) {
  if (!from?.town || !to?.town || from.owner !== 0 || to.owner !== 0 || from === to) return { ok: false, why: 'Both ends must be villages of yours' };
  if (from.town.hostile || from.town.underAttack) return { ok: false, why: `${from.name} is being fought over` };
  if (runsFrom(w, from) >= outFrom(w, 0)) return { ok: false, why: busy(w, from) };
  const load = runLoad(from, what, families);
  if (!Object.keys(load.goods).length && !load.people) return { ok: false, why: `${from.name} has nothing to spare` };
  return { ok: true, load, eta: runTime(w, from, to) };
}
// Seconds a run takes on the road (they drive straight, as caravans do).
// How fast a caravan or a supply run drives (and so where a band of outlaws can head it off: outlaws.js).
export const caravanSpeed = (w, cart) => WAGON_SPEED * 0.8 * (cart.side === 0 && w.decrees?.on?.roads ? 1.2 : 1) * wagonPace(w, cart.side);
export const runTime = (w, from, to) => Math.hypot(to.x - from.x, to.z - from.z) / (WAGON_SPEED * 0.8 * (w.decrees?.on?.roads ? 1.2 : 1) * wagonPace(w, 0));
export function sendRun(w, from, to, what, families) {
  const c = runCheck(w, from, to, what, families);
  if (!c.ok) return c;
  const t = from.town;
  t.spend(c.load.goods);
  const passengers = [];
  c.load.people = takePeople(t, c.load.people, to, passengers);
  const wag = w.spawnArmy(0, [], from, `Supply run from ${from.name}`, 'wagon');
  wag.wagon = { run: true, goods: c.load.goods, people: c.load.people, passengers, to, from, tier: FACTIONS[0].wagons || 0 };
  wag.at = null;
  w.log(`A supply run sets out from ${from.name} for ${to.name}: ${loadText(wag.wagon)}.`);
  w.hooks.sound?.('cart'); // audio
  return { ok: true, wagon: wag };
}

// ---- a basket ----
// (Creator, 2026-11-30: "you can send a general purpose basket of goods... If you want to customize your basket of goods,
// you have to select just one.") Several goods at once, a quarter, half, three quarters or all of what the village can
// spare of each (orderSpare), with four villagers if wanted. It goes as a one-good order does: one wagon, up to runCap
// of each good a trip, there and back until it has all arrived. The villagers ride the first trip.
export const BASKETS = {
  basics: { name: 'Basics', words: 'food and building supplies', goods: ['food', 'flour', 'bread', 'wood', 'stone'], show: ['food', 'wood', 'stone'] },
  food: { name: 'Food', words: 'raw food, flour, bread', goods: ['food', 'flour', 'bread'], show: ['food', 'flour', 'bread'] },
  build: { name: 'Building supplies', words: 'wood, stone', goods: ['wood', 'stone'], show: ['wood', 'stone'] },
  materials: { name: 'Materials', words: 'ore, planks, iron, leather', goods: ['ore', 'planks', 'iron', 'leather', 'flax', 'hides', 'feathers', 'string'], show: ['ore', 'planks', 'iron', 'leather'] },
  arms: { name: 'Arms and armour', words: 'weapons, shields, mail, horses', goods: RUN_GROUPS.arms, show: ['spears', 'swords', 'shields', 'bows', 'mail', 'horses'] },
};
export const PARTS = [0.25, 0.5, 0.75, 1];
// What `part` of the basket comes to at a village now: { good: amount }.
export function basketLoad(from, key, part = 1) {
  const goods = {};
  for (const g of BASKETS[key]?.goods || []) { const n = Math.floor(orderSpare(from.town, g) * part); if (n > 0) goods[g] = n; }
  return goods;
}
// Whether these goods (and four villagers) can go: { ok, why, trips, eta, people }.
export function basketCheck(w, from, to, goods, families = false) {
  if (!yours(from) || !yours(to) || from === to) return { ok: false, why: 'Both ends must be villages of yours' };
  if (from.town.hostile || from.town.underAttack) return { ok: false, why: `${from.name} is being fought over` };
  if (runsFrom(w, from) >= outFrom(w, 0)) return { ok: false, why: busy(w, from) };
  const people = families && from.town.population > 20 ? RUN_PEOPLE : 0, rows = Object.entries(goods).filter(([, n]) => n >= 1);
  if (families && !people) return { ok: false, why: `${from.name} has too few people to part with ${RUN_PEOPLE}` };
  if (!rows.length && !people) return { ok: false, why: `${from.name} has none of this to spare` };
  const trips = Math.max(1, ...rows.map(([g, n]) => Math.ceil(n / runCap(0, g)))), leg = runTime(w, from, to);
  return { ok: true, trips, leg, eta: leg * (2 * trips - 1), people };
}
export function sendBasket(w, from, to, goods, families = false) {
  const c = basketCheck(w, from, to, goods, families);
  if (!c.ok) return c;
  const want = Object.fromEntries(Object.entries(goods).filter(([, n]) => n >= 1).map(([g, n]) => [g, Math.floor(n)]));
  const o = { id: (w.nextOrder = (w.nextOrder || 0) + 1), from, to, goods: want, got: {}, want: Object.values(want).reduce((a, b) => a + b, 0), delivered: 0, lost: 0, people: c.people, cart: null, after: 0 };
  (w.orders ||= []).push(o);
  loadOrder(w, o);
  const cart = orderWagon(w, o);
  w.log(`A wagon sets out from ${from.name} for ${to.name}: ${cart ? loadText(cart.wagon) : 'nothing'}${c.trips > 1 ? `, the first of ${c.trips} trips` : ''}.`);
  w.hooks.sound?.('cart'); // audio
  return { ok: true, order: o };
}

// ---- one good, any amount ----
// (Creator, 2026-11-28: "If you can send as many of a good as you want, then you don't need to send multiple trips on a
// schedule.") One of a village's wagons carries one good to another village of yours, a wagon-load a trip (runCap), and
// shuttles until the amount asked for has arrived, then stops. The goods leave the sender at each loading. A lost wagon
// loses its load and the order goes on with the next. It holds a wagon slot while it runs. Orders are kept on the world,
// apart from their wagon: { id, from, to, good, want, delivered, lost, cart (the army's id), after, cancelled }.
export const ordersOf = w => w.orders || [];
const orderWagon = (w, o) => w.armies.find(a => a.id === o.cart && !a.gone) || null;
const goodName = g => GOODS[g].name.toLowerCase();
const whatOf = o => (o.goods ? 'goods' : goodName(o.good));
const orderName = o => `${whatOf(o)} from ${o.from.name} to ${o.to.name}`;
const tally = o => (o.want ? `${o.delivered} of ${o.want} delivered` : o.cancelled ? 'no delivery made' : 'the villagers sent');
// What the next trip of an order would load: one good, or each of a basket's that is still owed.
function tripLoad(o) {
  const t = o.from.town, load = {};
  for (const [g, owed] of o.goods ? Object.entries(o.goods).map(([g, n]) => [g, n - (o.got[g] || 0)]) : [[o.good, o.want - o.delivered]]) {
    const n = Math.min(owed, runCap(0, g), orderSpare(t, g));
    if (n >= 1) load[g] = n;
  }
  return load;
}
const total = goods => Object.values(goods).reduce((a, b) => a + b, 0);
// Takes villagers off a village's roll to ride a wagon: as many as it can spare of `n`.
function takePeople(t, n, to, passengers) {
  for (let i = 0; i < n; i++) {
    const v = t.leaver();
    if (!v) return i;
    t.release(v);
    if (v.pid) {
      passengers.push(v.pid);
      t.deed?.('moved', v, { to });
    }
    t.villagers = t.villagers.filter(o => o !== v);
  }
  return n;
}
function arrive(t, n) {
  for (let i = 0; i < n; i++) { const a = t.rand() * Math.PI * 2; t.addVillager(Math.sin(a) * 14, Math.cos(a) * 14); }
}
// What a village can load: all it holds (stores, yards, workshops, racks), less what building sites still wait for.
export const orderSpare = (t, g) => Math.max(0, Math.floor(t.holders().reduce((n, b) => n + (b.state === 'site' ? 0 : b.store[g] || 0), 0) - t.owed(g) + 1e-6));
const yours = p => p?.owner === 0 && p.town && !p.vassal;

export function orderCheck(w, from, to, good, n) {
  if (!yours(from) || !yours(to) || from === to) return { ok: false, why: 'Both ends must be villages of yours' };
  if (from.town.hostile || from.town.underAttack) return { ok: false, why: `${from.name} is being fought over` };
  if (!GOODS[good]) return { ok: false, why: `${from.name} has nothing to send` };
  const cap = runCap(0, good), spare = orderSpare(from.town, good);
  if (runsFrom(w, from) >= outFrom(w, 0)) return { ok: false, why: busy(w, from), cap, spare };
  if (!spare) return { ok: false, why: `${from.name} has no ${goodName(good)} to spare`, cap, spare };
  if (!(n >= 1)) return { ok: false, why: 'Say how much to send', cap, spare };
  const trips = Math.ceil(n / cap), leg = runTime(w, from, to);
  return { ok: true, cap, spare, trips, eta: leg * (2 * trips - 1) };
}

export function sendOrder(w, from, to, good, n) {
  const c = orderCheck(w, from, to, good, n);
  if (!c.ok) return c;
  const o = { id: (w.nextOrder = (w.nextOrder || 0) + 1), from, to, good, want: Math.floor(n), delivered: 0, lost: 0, cart: null, after: 0 };
  (w.orders ||= []).push(o);
  w.log(`An order of ${o.want} ${orderName(o)} begins: a wagon takes ${c.cap} a trip.`);
  loadOrder(w, o);
  w.hooks.sound?.('cart'); // audio
  return { ok: true, order: o };
}

// Armies riding with a wagon that is leaving the map stay where it left them.
function release(w, cart, p) {
  for (const a of w.armies) if (a.escort === cart.id) { a.escort = null; a.at = p; a.x = p.x; a.z = p.z; a.last = p; }
  w.removeArmy(cart);
}
function endOrder(w, o, why, at = null) {
  const cart = orderWagon(w, o);
  if (cart) release(w, cart, at || cart.wagon.to);
  w.orders = ordersOf(w).filter(q => q !== o);
  const lost = o.lost ? `, ${o.lost} lost on the road` : '';
  if (!why) w.log(`The order of ${orderName(o)} is done: ${tally(o)}${lost}.`);
  else w.log(`The order of ${orderName(o)} ${why === 'cancelled' ? 'is cancelled' : `ends, ${why}`}: ${tally(o)}${lost}.`, why === 'cancelled' ? 0 : 1);
}

// Loads the next trip at the sender, on the wagon that has come home or a fresh one.
function loadOrder(w, o, cart = null) {
  const t = o.from.town, load = tripLoad(o), passengers = [];
  const people = takePeople(t, o.people || 0, o.to, passengers);
  o.people = 0;
  if (!total(load) && !people) return endOrder(w, o, `${o.from.name} having no more ${whatOf(o)} to give`, o.from);
  t.spend(load);
  if (!cart) {
    cart = w.spawnArmy(0, [], o.from, `Supply run from ${o.from.name}`, 'wagon');
    cart.at = null;
  }
  cart.wagon = { run: true, order: o.id, goods: load, people, passengers, to: o.to, from: o.from, tier: FACTIONS[0].wagons || 0 };
  o.cart = cart.id;
}

// An order's wagon at the end of a leg: unloads and turns back empty, or loads again at home.
function orderArrives(w, cart) {
  const W = cart.wagon, o = ordersOf(w).find(q => q.id === W.order);
  if (!o) { console.warn(`[supply] ${cart.name} had no order (${W.order}): taken off the road`); return w.removeArmy(cart); }
  const n = total(W.goods);
  if (W.empty) {
    if (o.cancelled) return endOrder(w, o, 'cancelled', o.from);
    if (!yours(o.from)) return endOrder(w, o, `${o.from.name} being lost`, o.from);
    if (!yours(o.to)) return endOrder(w, o, `${o.to.name} being lost`, o.from);
    // A village being fought over loads nothing: the order waits (tickOrders).
    if (o.from.town.hostile || o.from.town.underAttack) { release(w, cart, o.from); o.cart = null; return; }
    return loadOrder(w, o, cart);
  }
  if (W.to === o.from) {
    if (!yours(o.from)) return endOrder(w, o, `${o.from.name} being lost with the returning load`, o.from);
    unload(w, cart, o.from);
    return endOrder(w, o, o.cancelled ? 'cancelled' : `${o.to.name} being lost`, o.from);
  }
  if (!yours(o.to)) {
    if (!yours(o.from)) return endOrder(w, o, `${o.to.name} and ${o.from.name} being lost`);
    W.to = o.from;
    w.log(`${o.to.name} is lost; the wagon with ${whatOf(o)} turns back.`, 1);
    return;
  }
  deliverCargo(W, o.to);
  if (o.goods) for (const [g, k] of Object.entries(W.goods)) o.got[g] = (o.got[g] || 0) + k;
  o.delivered += n;
  if (o.delivered >= o.want) return endOrder(w, o, null, o.to);
  W.goods = {};
  W.people = 0;
  W.passengers = [];
  W.empty = true;
  W.to = o.from;
}

// A raided wagon's load is lost; the next trip loads once the news is home.
function orderLost(w, cart, by) {
  const W = cart.wagon, o = ordersOf(w).find(q => q.id === W.order), n = o ? total(W.goods) : 0;
  const had = n || W.people ? (o?.goods ? loadText(W) : `${n} ${whatOf(o)}`) : '';
  w.log(had ? `${by.name} seized your wagon from ${W.from.name} with ${had}${o.cancelled ? '' : '; the order goes on'}.` : `${by.name} seized your empty wagon from ${W.from.name}.`, 1);
  if (!o) return;
  o.lost += n;
  o.cart = null;
  o.after = w.time + runTime(w, cart, o.from);
}

// A loaded wagon keeps its cargo and escort until it physically reaches home.
function turnHome(w, cart) {
  const W = cart.wagon;
  W.to = W.from;
  const text = `The wagon is returning to ${W.from.name}${W.empty ? ' empty' : ' with ' + loadText(W)}.`;
  w.log(text);
  return { ok: true, text };
}
export function cancelOrder(w, id) {
  const o = ordersOf(w).find(q => q.id === id);
  if (!o) return { ok: false, why: 'That order has already ended' };
  const cart = orderWagon(w, o);
  if (!cart) { endOrder(w, o, 'cancelled'); return { ok: true }; }
  if (o.cancelled && cart.wagon.to === o.from) return { ok: true };
  o.cancelled = true;
  return turnHome(w, cart);
}
export function canRecallRun(w, cart) {
  const W = cart?.wagon;
  if (!W?.run || cart.gone || cart.side !== 0 || W.bought || W.house) return false;
  if (W.order) return ordersOf(w).some(o => o.id === W.order && o.cart === cart.id && !o.cancelled);
  return W.to !== W.from;
}
export function recallRun(w, cart) {
  if (!canRecallRun(w, cart)) return { ok: false, why: 'That supply run can no longer be recalled' };
  return cart.wagon.order ? cancelOrder(w, cart.wagon.order) : turnHome(w, cart);
}

// Orders with no wagon out: start the next trip, or end. Once a second (supplyArmies).
export function tickOrders(w) {
  for (const o of [...ordersOf(w)]) {
    if (orderWagon(w, o)) continue;
    if (o.cart) { console.warn(`[supply] the wagon of the ${orderName(o)} order is gone from the map`); o.cart = null; }
    if (o.cancelled) endOrder(w, o, 'cancelled');
    else if (!yours(o.from)) endOrder(w, o, `${o.from.name} being lost`);
    else if (!yours(o.to)) endOrder(w, o, `${o.to.name} being lost`);
    else if (!o.from.town.hostile && !o.from.town.underAttack && w.time >= (o.after || 0)) loadOrder(w, o);
  }
}

// An order as the Realm screen lists it: trips still to arrive, seconds till the last does, and what it is doing.
export function orderStatus(w, o) {
  const cart = orderWagon(w, o), W = cart?.wagon, leg = runTime(w, o.from, o.to);
  if (o.cancelled || (W && !W.empty && W.to === o.from)) {
    return { cart, returning: true, trips: 0, eta: cart ? runTime(w, cart, o.from) : 0, doing: cart ? `returning to ${o.from.name}${W.empty ? ' empty' : ' with ' + loadText(W)}` : 'cancelled' };
  }
  const owed = o.goods ? Object.entries(o.goods).map(([g, n]) => [g, n - (o.got[g] || 0)]) : [[o.good, o.want - o.delivered]];
  const trips = Math.max(W && !W.empty ? 1 : 0, ...owed.map(([g, n]) => Math.ceil(n / runCap(0, g))));
  let first, doing;
  if (!W) {
    first = Math.max(0, (o.after || 0) - w.time) + leg;
    doing = o.from.town?.underAttack || o.from.town?.hostile ? `waiting: ${o.from.name} is being fought over` : 'the next wagon is being made ready';
  } else if (W.empty) { first = runTime(w, cart, o.from) + leg; doing = 'wagon coming back empty'; }
  else { first = runTime(w, cart, W.to); doing = `wagon on its way with ${o.goods ? loadText(W) : W.goods[o.good]}`; }
  if (!o.goods) {
    const left = o.want - o.delivered - (W && !W.empty ? W.goods[o.good] || 0 : 0), spare = o.from.town ? orderSpare(o.from.town, o.good) : 0;
    if (spare < left) doing += ` · ${o.from.name} has ${spare} more to give now`;
  }
  return { cart, trips, eta: trips ? first + (trips - 1) * 2 * leg : runTime(w, cart || o.from, o.from), doing };
}
// A house's own carts (Orchestrator, 2026-11-21: a house's economy on your rules): every
// minute it looks over its places, and sends a cart from the one with the most to spare to
// the one that wants it most, as your Realm > Supplies wagons do: food to the hungriest, or
// failing that, kit to a place short of its guard that has people to arm and nothing to arm
// them with. It takes the road's real time, and an enemy who meets it takes the food.
// (Houses' places with a real economy only: holdings.js; camps and the north keep their ways.)
export const HOUSE_RUN = { every: 60, carts: 2, short: 3, spare: 6, keep: 4, fill: 8, most: 600, kitMen: 30 };   // minutes of food, but most and kitMen
const meals = st => (st.food || 0) + (st.bread || 0);
export function houseRuns(w, h) {
  if(economyPolicy()?.materialSharing)return labIndustryHouseRuns(w,h);
  const ai = h.ai;
  if (!ai || w.time < (ai.cartAt ?? 0)) return null;
  ai.cartAt = w.time + HOUSE_RUN.every;
  // Better wagons, on your rules and at your price (WAGONS), once it can spare twice that.
  const buy = wagonPlan(w, h.index, w.pois.filter(p => p.owner === h.index && p.eco?.stock).sort((a, b) => (b.eco.stock.iron || 0) - (a.eco.stock.iron || 0))[0]);
  if (buy.ok && h.gold-lanceBudget(w,h) >= buy.next.gold * 2) buyWagons(w, h.index, buy.src);
  if (w.armies.filter(a => a.side === h.index && a.wagon?.run && !a.gone).length >= HOUSE_RUN.carts) return null;
  const busy = new Set(w.armies.filter(a => a.wagon?.run && !a.gone).map(a => a.wagon.to)), out = outFrom(w, h.index);
  const safe = p => p.owner === h.index && p.eco?.buildings && !p.town && !p.falling && !busy.has(p) && runsFrom(w, p) < out && !w.armies.some(a => !a.gone && a.siege === p);
  const mine = w.pois.filter(safe).map(p => {
    const men = headcount(p.garrison), perMin = p.eco.pop + men;   // a head a minute, people and men alike (holdings.js)
    return { p, perMin, mins: meals(p.eco.stock) / Math.max(1, perMin), short: w.keepHome(p) - men, kits: kits(p.eco) };
  });
  let to = mine.filter(o => o.mins < HOUSE_RUN.short || o.p.eco.hungry).sort((a, b) => a.mins - b.mins)[0], from, goods = {};
  if (to) {
    from = mine.filter(o => o !== to && o.mins > HOUSE_RUN.spare).sort((a, b) => b.mins - a.mins)[0];
    if (!from) return null;
    const st = from.p.eco.stock;
    let food = Math.floor(Math.min(HOUSE_RUN.most, Math.min(meals(st) - from.perMin * HOUSE_RUN.keep, meals(st) - from.p.eco.pop*(economyPolicy()?.reserve||0)), to.perMin * HOUSE_RUN.fill - meals(to.p.eco.stock)));
    if (food < 20) return null;
    for (const g of ['food', 'bread']) { const k = Math.min(food, Math.floor(st[g] || 0)); if (k > 0) { st[g] -= k; goods[g] = k; food -= k; } }
  } else if (economyPolicy()?.internalSupply && labMaterialShipment(mine)) {
    const shipment=labMaterialShipment(mine); from=shipment.from;to=shipment.to;goods=shipment.goods;
    for(const [g,n] of Object.entries(goods))from.p.eco.stock[g]-=n;
  } else {
    const arms = o => o.p.eco.pop - housing(o.p.eco) * AT_WORK.guard;
    to = mine.filter(o => o.short > 6 && !o.kits && arms(o) > 6).sort((a, b) => b.short - a.short)[0];
    from = to && mine.filter(o => o !== to && o.kits - Math.max(0, o.short) > 10).sort((a, b) => b.kits - a.kits)[0];
    if (!from) return null;
    goods = takeKit(from.p.eco, Math.min(HOUSE_RUN.kitMen, to.short, Math.floor(arms(to)), from.kits - Math.max(0, from.short)));
    if (!Object.keys(goods).length) return null;
  }
  // A wagon's load, as yours is (RUN_GOODS by its wagons); what it can't take stays home.
  const st = from.p.eco.stock;
  for (const g of Object.keys(goods)) { const k = Math.min(goods[g], runCap(h.index, g)); st[g] = (st[g] || 0) + goods[g] - k; if (k > 0) goods[g] = k; else delete goods[g]; }
  if (!Object.keys(goods).length) return null;
  const cart = w.spawnArmy(h.index, [], from.p, `${h.short} supply cart from ${from.p.name}`, 'wagon');
  cart.wagon = { run: true, house: true, goods, people: 0, to: to.p, from: from.p, tier: h.wagons || 0 };
  cart.at = null;
  return cart;
}
// A house's cart in: into the stores of the place, if the house still holds it.
function unloadHouse(cart, p) {
  const st = p.eco.stock;
  for (const [g, n] of Object.entries(cart.wagon.goods)) st[g] = (st[g] || 0) + n;
}

export const loadText = W => [...Object.entries(W.goods).map(([g, n]) => `${n} ${g}`), W.people ? `${W.people} villagers` : ''].filter(Boolean).join(', ') || 'nothing';
function deliverCargo(W, p) {
  const t = p.town;
  for (const [g, n] of Object.entries(W.goods)) t.put(t.keep, g, n);
  arrive(t, W.people);
  if (p === W.from) for (const pid of W.passengers || []) t.deed?.('moved', { pid }, { to: p });
}
function unload(w, cart, p) {
  const W = cart.wagon, t = p.town;
  deliverCargo(W, p);
  if (W.bought) { t.event?.(`The goods bought at ${W.from.name} have come in: ${loadText(W)}.`); w.log(`The cart from ${W.from.name} reached ${p.name}: ${loadText(W)}.`); return; }
  if (p === W.from) {
    const text = `The wagon returned to ${p.name} with ${loadText(W)}.`;
    t.event?.(text);
    w.log(text);
  } else {
    t.event?.(`A supply run from ${W.from.name} has come in: ${loadText(W)}.`);
    w.log(`The supply run reached ${p.name}: ${loadText(W)}.`);
  }
}

// Wagons drive straight for their army, and home again if it is gone.
export function moveWagon(w, wag, dt) {
  const W = wag.wagon;
  if (W.trade || W.run) return moveCaravan(w, wag, dt);
  const to = W.to.gone ? W.from : W.to;
  const d = Math.hypot(to.x - wag.x, to.z - wag.z), step = WAGON_SPEED * dt * wagonPace(w, wag.side);
  wag.heading = Math.atan2(to.x - wag.x, to.z - wag.z);
  if (d > Math.max(step, 6)) { wag.x += (to.x - wag.x) / d * step; wag.z += (to.z - wag.z) / d * step; return; }
  if (to === W.from) {
    if (W.from.town && W.from.owner === 0) W.from.town.put(W.from.town.keep, 'food', W.food);
    else if (W.from.eco?.stock && W.from.owner === wag.side) W.from.eco.stock.food = (W.from.eco.stock.food || 0) + W.food;   // (a house's wagon back with its load)
  } else {
    W.to.food = (W.to.food || 0) + W.food;
    W.to.warnedHunger = false;
    if (wag.side === 0) w.log(`The wagon from ${W.from.name} has reached ${W.to.name} with ${W.food} food.`);   // (a house's own wagons go unannounced)
  }
  w.removeArmy(wag);
}

function moveCaravan(w, cart, dt) {
  const W = cart.wagon, to = W.to;
  const d = Math.hypot(to.x - cart.x, to.z - cart.z), step = caravanSpeed(w, cart) * dt;
  cart.heading = Math.atan2(to.x - cart.x, to.z - cart.z);
  if (d > Math.max(step, 6)) { cart.x += (to.x - cart.x) / d * step; cart.z += (to.z - cart.z) / d * step; return; }
  if (W.run && W.house) {
    if (to.owner === cart.side && to.eco?.stock) unloadHouse(cart, to);
    else if (to !== W.from && W.from.owner === cart.side && W.from.eco?.stock) { W.to = W.from; return; }
    return w.removeArmy(cart);
  }
  if (W.run && W.order) return orderArrives(w, cart);
  if (W.run) {
    // Still yours: unloaded. Lost on the way: it turns for home, and failing that is gone.
    if (to.owner === 0 && to.town) unload(w, cart, to);
    else if (to !== W.from && W.from.owner === 0 && W.from.town) { W.to = W.from; w.log(`${to.name} is lost; the supply run turns back.`); return; }
    else w.log(W.bought ? `The cart from ${W.from.name} had nowhere to go, and its goods were lost.` : `The supply run had nowhere to go, and its people scattered.`);
    return release(w, cart, to);
  }
  // Both lords profit: the sender its gold, the market at the other end half as much again.
  // A market that has had many caravans pays less for the next (economy.js GLUT), so trade
  // spreads across the markets; W.gold becomes what this one paid.
  const more = (side, n) => Math.round(n * (1 + (chartered(w, side, 'merchant')?.markets || 0)));   // a merchant prince's (charters.js)
  const pay = (side, n) => { if (side !== null && side !== undefined && FACTIONS[side]) FACTIONS[side].gold += more(side, n); };
  const full = W.gold;
  W.gold = Math.round(full * priceShare(to.glut, 'caravan', w.time));
  glut(to.glut ??= {}, 'caravan', full, w.time);
  noteTrade(to, W.gold);
  pay(cart.side, W.gold);
  if (to.owner !== cart.side) pay(to.owner, Math.round(W.gold / 2));
  if (cart.side === 0) w.log(`The caravan from ${W.from.name} reached ${to.name}: ${more(0, W.gold)} gold.`);
  else if (to.owner === 0) w.log(`A caravan from ${W.from.name} trades at ${to.name}: ${more(0, Math.round(W.gold / 2))} gold for you.`);
  if (cart.side === 0 || to.owner === 0) w.hooks.sound?.('coins'); // audio
  for (const a of w.armies) if (a.escort === cart.id) { a.escort = null; a.at = to; a.x = to.x; a.z = to.z; a.last = to; }
  w.removeArmy(cart);
}

// Enemy armies that run into a wagon take its food, or a caravan's gold. An escort
// stands in the way: a raider weaker than it is driven off; a stronger one beats it
// (in a fight you are asked about, if the escort is yours) and then takes the cart.
export function catchWagons(w, meet) {
  for (const wag of w.armies) {
    if (!wag.wagon || wag.gone) continue;
    const e = w.armies.find(o => !o.gone && !o.halted && !o.retreating && !o.wagon && !o.escort && o.side !== wag.side && w.atWar(o.side, wag.side) && Math.hypot(o.x - wag.x, o.z - wag.z) < meet);
    if (!e) continue;
    const guard = w.armies.find(o => o.escort === wag.id && !o.gone);
    if (guard) {
      if (power(e.units) < power(guard.units) * 0.8) { w.retreat(e); if (guard.side === 0) w.log(`${guard.name} drove ${e.name} off the caravan.`); continue; }
      if (guard.side === 0 && !w.encounter) { guard.escort = null; w.ask({ kind: 'field', army: guard, enemy: e, poi: null }); }
      continue;
    }
    if (e.hide) robbedCart(w, e, wag);   // (a hideout's band carries the load home: outlaws.js)
    if (wag.wagon.house) {
      const food = (wag.wagon.goods.food || 0) + (wag.wagon.goods.bread || 0);
      if (!e.hide) e.food = (e.food || 0) + food;
      if (e.side === 0) w.log(`${e.name} caught a ${FACTIONS[wag.side]?.short || ''} supply cart from ${wag.wagon.from.name} and took its ${food} food.`);
      w.removeArmy(wag);
      continue;
    }
    if (wag.wagon.run && wag.wagon.order) {
      orderLost(w, wag, e);
      w.removeArmy(wag);
      continue;
    }
    if (wag.wagon.run) {
      w.log(wag.wagon.bought ? `${e.name} robbed the cart of goods you bought at ${wag.wagon.from.name}.` : `${e.name} seized your supply run from ${wag.wagon.from.name}.`, 1);
      w.removeArmy(wag);
      continue;
    }
    if (wag.wagon.trade) {
      if (!e.hide && FACTIONS[e.side]) FACTIONS[e.side].gold += wag.wagon.gold;
      if (wag.side === 0) w.log(`${e.name} robbed your caravan from ${wag.wagon.from.name} of ${wag.wagon.gold} gold.`, 1);
      else if (e.side === 0) w.log(`${e.name} took ${wag.wagon.gold} gold from a ${FACTIONS[wag.side]?.short || ''} caravan.`);
      w.removeArmy(wag);
      continue;
    }
    if (!e.hide) e.food = (e.food || 0) + wag.wagon.food;
    w.log(`${e.name} caught the ${wag.name.toLowerCase()} on the road and took its food.`, 1);
    w.removeArmy(wag);
  }
}

// Reuse house carts, capacity, arrival, capture and ownership rules; no instant transfer.
function labMaterialKeep(e,g,floor,uses) {
  const project=Math.max(e.saveFor?.[g]||0,e.wantHall?(BUILDINGS.hall.cost[g]||0):0,e.wantSchool?(BUILDINGS[e.wantSchool].cost[g]||0):0);
  const ordinary=g==='wood'?60+((e.buildings.house||0)+1)*1.5*3:g==='planks'?40:g==='iron'?10:0;
  return Math.max(project,ordinary,uses.some(k=>e.buildings[k])?floor:0);
}
function labMaterialShipment(mine) {
  const demand={hides:[20,['tanner']],leather:[10,['armourer']],iron:[20,['weaponsmith','armourer']],ore:[40,['smelter']],planks:[40,['weaponsmith','bowyer']],flax:[20,['ropemaker']],string:[20,['bowyer']],feathers:[30,['bowyer']],wood:[60,['smelter','bakery','carpenter']]};
  const choices=[];
  for(const to of mine)for(const [g,[floor,uses]] of Object.entries(demand)){
    const e=to.p.eco,need=Math.max(e.saveFor?.[g]||0,uses.some(k=>e.buildings[k])?floor:0),have=e.stock[g]||0;
    if(!need||have>=need*.5)continue;
    for(const from of mine){if(from===to)continue;
      const source=from.p.eco,keep=labMaterialKeep(source,g,floor,uses),spare=(source.stock[g]||0)-keep;
      const amount=Math.floor(Math.min(need-have,spare));
      if(amount<5)continue;
      const distance=Math.hypot(from.p.x-to.p.x,from.p.z-to.p.z);
      choices.push({from,to,goods:{[g]:amount},score:(need-have)/need/(1+distance/500)});
    }
  }
  return choices.sort((a,b)=>b.score-a.score)[0]||null;
}

function labIndustryHouseRuns(w, h) {
  const ai = h.ai;
  if (!ai || w.time < (ai.cartAt ?? 0)) return null;
  ai.cartAt = w.time + HOUSE_RUN.every;
  // Better wagons, on your rules and at your price (WAGONS), once it can spare twice that.
  const buy = wagonPlan(w, h.index, w.pois.filter(p => p.owner === h.index && p.eco?.stock).sort((a, b) => (b.eco.stock.iron || 0) - (a.eco.stock.iron || 0))[0]);
  const stores = w.pois.filter(p => p.owner === h.index && p.eco?.stock);
  for (const p of stores) delete p.eco.wagonNeeds;
  if (buy.ok && h.gold-lanceBudget(w,h) >= buy.next.gold * 2) buyWagons(w, h.index, buy.src);
  else if (buy.next && h.gold-lanceBudget(w,h) >= buy.next.gold * 2 && !buy.why?.startsWith('From the rank')) {
    const src = stores.sort((a,b) => (b.eco.stock.iron || 0) - (a.eco.stock.iron || 0))[0];
    if (src) src.eco.wagonNeeds = { side: h.index, cost: { planks: buy.next.planks, iron: buy.next.iron } };
  }
  if (w.armies.filter(a => a.side === h.index && a.wagon?.run && !a.gone).length >= HOUSE_RUN.carts) return null;
  const busy = new Set(w.armies.filter(a => a.wagon?.run && !a.gone).map(a => a.wagon.to)), out = outFrom(w, h.index);
  const safe = p => p.owner === h.index && p.eco?.buildings && !p.town && !p.falling && !busy.has(p) && runsFrom(w, p) < out && !w.armies.some(a => !a.gone && a.siege === p);
  const mine = w.pois.filter(safe).map(p => {
    const men = headcount(p.garrison), perMin = p.eco.pop + men;   // a head a minute, people and men alike (holdings.js)
    return { p, perMin, mins: meals(p.eco.stock) / Math.max(1, perMin), short: w.keepHome(p) - men, kits: kits(p.eco) };
  });
  let to = mine.filter(o => o.mins < HOUSE_RUN.short || o.p.eco.hungry).sort((a, b) => a.mins - b.mins)[0], from, goods = {};
  if (to) {
    from = mine.filter(o => o !== to && o.mins > HOUSE_RUN.spare).sort((a,b) => b.mins - a.mins)[0];
    if (from) {
      const st = from.p.eco.stock;
      let food = Math.floor(Math.min(HOUSE_RUN.most, meals(st) - from.perMin * HOUSE_RUN.keep, to.perMin * HOUSE_RUN.fill - meals(to.p.eco.stock)));
      if (food >= 20) for (const g of ['food','bread']) { const k = Math.min(food,Math.floor(st[g] || 0)); if (k > 0) { st[g] -= k; goods[g] = k; food -= k; } }
    }
  }
  if (!Object.keys(goods).length) {
    const arms = o => o.p.eco.pop - housing(o.p.eco) * AT_WORK.guard;
    to = mine.filter(o => o.short > 6 && !o.kits && arms(o) > 6).sort((a,b) => b.short - a.short)[0];
    from = to && mine.filter(o => o !== to && o.kits - Math.max(0,o.short) > 10).sort((a,b) => b.kits - a.kits)[0];
    if (from) goods = takeKit(from.p.eco, Math.min(HOUSE_RUN.kitMen,to.short,Math.floor(arms(to)),from.kits - Math.max(0,from.short)));
  }
  if (!Object.keys(goods).length) {
    const shipment = materialShipment(w,h,mine);
    if (!shipment) return null;
    ({ from, to, goods } = shipment);
    for (const [g,n] of Object.entries(goods)) from.p.eco.stock[g] -= n;
  }
  // A wagon's load, as yours is (RUN_GOODS by its wagons); what it can't take stays home.
  const st = from.p.eco.stock;
  for (const g of Object.keys(goods)) { const k = Math.min(goods[g], runCap(h.index, g)); st[g] = (st[g] || 0) + goods[g] - k; if (k > 0) goods[g] = k; else delete goods[g]; }
  if (!Object.keys(goods).length) return null;
  const cart = w.spawnArmy(h.index, [], from.p, `${h.short} supply cart from ${from.p.name}`, 'wagon');
  cart.wagon = { run: true, house: true, goods, people: 0, to: to.p, from: from.p, tier: h.wagons || 0 };
  cart.at = null;
  return cart;
}
// Same-town budgets prevent circulation for its own sake: a donor keeps its own
// projects, workshop inputs and four minutes of hearth fuel. Incoming live carts
// satisfy a recipient's need before another load is considered.
export function materialShipment(w,h,mine) {
  const needs = new Map(mine.map(o => [o,materialNeeds(o.p.eco,stewardNeeds(o.p.eco),HOUSE_RUN.keep)]));
  if(boundedLances()){const plan=lancePlan(w,h);for(const o of mine){const order=plan.orders.get(o.p.id),need=needs.get(o);need.lances=order?.goods||0;for(const [g,n]of Object.entries(order?.kit||{}))need[g]=(need[g]||0)+n;}}
  if(allocationOn())for(const o of mine){const need=needs.get(o);for(const[g,n]of Object.entries(equipmentNeeds(w,h,o.p)))need[g]=Math.max(need[g]||0,n);}
  const incoming = p => {
    const goods = {};
    for (const a of w.armies) if (!a.gone && a.side === h.index && a.wagon?.house && a.wagon.to === p)
      for (const [g,n] of Object.entries(a.wagon.goods)) goods[g] = (goods[g] || 0) + n;
    return goods;
  };
  let best = null;
  for (const to of mine) {
    const enRoute = incoming(to.p), want = needs.get(to);
    for (const from of mine) {
      if (from === to) continue;
      const keep = needs.get(from), goods = {};
      let benefit = 0;
      for (const g of [...new Set([...RUN_GROUPS.build,...RUN_GROUPS.craft,...(allocationOn()?EQUIPMENT_GOODS:[]),...(boundedLances()?['lances','horses','mail','armour','shields']:[])])]) {
        const deficit = (want[g] || 0) - (to.p.eco.stock[g] || 0) - (enRoute[g] || 0);
        const spare = (from.p.eco.stock[g] || 0) - (keep[g] || 0);
        const n = Math.floor(Math.min(deficit,spare,runCap(h.index,g)));
        if (n > 0) { goods[g] = n; benefit += n / Math.max(1,want[g]); }
      }
      if (!Object.keys(goods).length) continue;
      const score = benefit / Math.max(1,Math.hypot(from.p.x-to.p.x,from.p.z-to.p.z));
      if (!best || score > best.score) best = { from,to,goods,score };
    }
  }
  return best;
}
