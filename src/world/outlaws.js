// Outlaws in three sizes (specs/OUTLAWS.md): bands, hideouts, the outlaw king. The bands are the first winter's
// (rivals.js outlawMind) and a company's deserters; this file is the two bigger sizes.
//
// A hideout is a place on the map like an outlaw camp (kind 'camp', held by the bandits), so it is marched on and
// stormed by the same code. It differs in three ways: it springs up in country nobody watches, it lives by plunder,
// and, cleared, it is razed rather than held. It is no part of the road net: its own links lead out to the nearest
// places, nothing links back, and a road never runs through it (world.js route).
//
// One rule for every side, the player included. Every number is in OUTLAWS_T; the campaign's Rivals option picks
// the row (gentle, or normal for the rest), as pounce.js does. World state in w.brigands (saved).
import { sweepCaptives } from './captains.js';
import { splitName } from './names.js';
import { FACTIONS, headcount, unit, placeSight, mergeInto } from './world.js';
import { REALM_RADIUS } from './realm.js';
import { makeHeight } from '../terrain.js';
import { fbm } from '../noise.js';
import { menAt, tower } from './pounce.js';
import { wardenWatches } from './charters.js';
import { honoured } from './trial.js';
import { addLoot } from './relief.js';
import { approach, planApproach, tracks, project } from './roadmarch.js';
import { caravanSpeed } from './supply.js';
import { armyStep } from './march.js';
import { makeCaptain, ridersOfArmy, alight, board } from './captains.js';
import { rename } from './people.js';
import { reckoned, worthOf } from './pounce.js';
import { power } from '../economy.js';
import { sway } from './opinion.js';

const NORMAL = {
  // ---- where and when a hideout springs up ----
  first: 1200,                 // none before this second (about minute 20)
  every: [150, 270],           // seconds between chances
  chance: 0.7,                 // a hideout springs up at a chance this often (if there is room and a spot)
  max: { small: 3, normal: 3, large: 4 },   // at most this many at once, by the realm's size
  men: [15, 25],               // the outlaws it starts with
  cap: 80,                     // and the most it grows to
  watch: {                     // no hideout springs up within:
    garrison: 20,              //   a place with this many men under arms (anyone's)...
    reach: 150,                //   ... this far off
    tower: 250,                //   a place with a watchtower, this far off
    army: 150,                 //   an army on the road
  },
  fromPlace: 90,               // wild country: at least this far from every place
  fromRoad: 45,                //   and from every road
  apart: 220,                  //   and from every other hideout
  wild: { woods: 0.52, hills: 5 },   // it wants woods (the map's own, terrain.js plantTrees) or ground this high
  tradeReach: 130,             // a spot this near a way that carries wagons and caravans...
  tradePull: 3,                // ... is this many times as likely again
  // ---- how a hideout lives ----
  raidEvery: [140, 240],       // seconds between its looks for something to take
  reach: 360,                  // how far from its lair it takes things
  raidShare: 0.6,              // this share of its men go out...
  stay: 6,                     //   ... never leaving fewer than this at the camp...
  band: 8,                     //   ... and never fewer than this in a band
  raidOdds: 1.0,               // a village is taken for prey while its men under arms are worth at most this much of the band
  goodsWorth: 0.5,             // gold a unit of plundered goods counts for
  goldPerMan: 10,              // plunder that draws one more outlaw
  hungryAfter: 480,            // seconds without plunder before it goes hungry
  starve: 2.5,                 // men a hungry hideout loses a minute
  breakUp: 8,                  // under this many it breaks up
  joinReach: 450,              // routed men and deserters with nowhere to go reach a hideout this near
  // ---- clearing one ----
  cheer: 6,                    // mood in the villages round about...
  cheerSecs: 600,              //   ... for this long
  cheerReach: 280,             //   ... this near
  safe: 720,                   // seconds the country there stays quiet (no new hideout, no raids)
  safeReach: 230,
  houseReach: 320,             // a house goes for a hideout it knows of within this of its places
  king: {                      // ---- the outlaw king ----
    first: 1800,               // none before this second
    hideouts: 3, after: 900,   // he rises when this many hideouts have stood together this long...
    men: 180,                  //   ... or when this many outlaws live in hideouts
    every: [240, 360],         // seconds he rests between marches
    reach: 700,                // how far from his lair he marches
    dares: 1.0,                // he marches on a place whose strength (with its relief) is at most this much of his
    answer: 90,                // seconds a lord has to pay before he marches
    tribute: { base: 60, perMan: 0.6 },   // gold he asks: by his own host, never by what you have
    spared: 900,               // seconds the lord who pays is left alone
    cap: 600,                  // the most plunder can swell his host to
    hungryAfter: 900,          // seconds without plunder or tribute before his men slip away
    min: 40,                   // under this many his host melts away
    broken: 0.5,               // a host that gets away from a village with under this share of its men is broken
    thanks: 12,                // every house thinks this much better of you for breaking him
    rest: 3600,                // seconds after he falls before another king can rise
  },
};
export const OUTLAWS_T = {
  normal: NORMAL,
  gentle: {                    // fewer hideouts, later
    ...NORMAL, first: 1500, every: [220, 360], chance: 0.6, max: { small: 2, normal: 2, large: 3 },
    king: { ...NORMAL.king, first: 2700, after: 1200, men: 150, rest: 4800 },
  },
};
export const outlawsT = w => (w.options?.aggression === 'gentle' ? OUTLAWS_T.gentle : OUTLAWS_T.normal);

export const state = w => (w.brigands ||= { n: 0, next: null, safe: [] });
export const hideouts = w => w.pois.filter(p => p.hideout);
export const maxHideouts = w => { const T = outlawsT(w); return T.max[w.options?.size || 'normal'] ?? T.max.normal; };

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const between = ([a, b], r) => a + (b - a) * r;
function segDist(q, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz;
  const t = L ? Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.z - a.z) * dz) / L)) : 0;
  return Math.hypot(q.x - a.x - dx * t, q.z - a.z - dz * t);
}

// ---- the sight rule ----

// What keeps outlaws from `spot`: the place, army or side that watches it, or null. A garrisoned place, a
// watchtower, an army passing by, and a warden of the roads' places (charters.js).
export function watchedBy(w, spot) {
  const T = outlawsT(w).watch;
  for (const p of w.pois) {
    if (p.hideout || p.owner === w.bandits) continue;
    const d = dist(p, spot);
    if (d < T.reach && menAt(p) >= T.garrison) return p;
    if (d < T.tower && tower(p)) return p;
  }
  for (const a of w.armies) if (!a.gone && !a.wagon && a.side !== w.bandits && dist(a, spot) < T.army) return a;
  for (const side of Object.keys(w.charters || {})) if (wardenWatches(w, +side, spot)) return FACTIONS[+side];
  return null;
}

// Wild country: off the roads, away from the places, in woods or hills.
const heights = new WeakMap();
function wildSpot(w, T, q) {
  if (Math.hypot(q.x, q.z) > REALM_RADIUS - 30) return false;
  if (w.pois.some(p => dist(p, q) < (p.hideout ? T.apart : T.fromPlace))) return false;
  if (w.roads.some(r => segDist(q, r.a, r.b) < T.fromRoad)) return false;
  if (fbm(q.x * 0.012, q.z * 0.012, w.seed + 71, 3) >= T.wild.woods) return true;
  return heightOf(w, q) >= T.wild.hills;
}
function heightOf(w, q) {
  let h = heights.get(w);
  if (!h) heights.set(w, h = makeHeight(w.seed, w.pois.filter(p => !p.hideout).map(p => ({ x: p.x, z: p.z }))));
  return h(q.x, q.z);
}

// The ways wagons and caravans go (they drive straight): between market towns, your standing orders, and every
// cart on the road now.
export function tradeWays(w) {
  const ways = [];
  const markets = w.pois.filter(p => (p.kind === 'market' || p.kind === 'crown') && p.owner !== null && p.owner !== w.bandits);
  for (const m of markets) for (const to of markets.filter(q => q !== m && !w.atWar(m.owner, q.owner)).sort((a, b) => dist(a, m) - dist(b, m)).slice(0, 3)) ways.push([m, to]);
  for (const o of w.orders || []) if (o.from && o.to) ways.push([o.from, o.to]);
  for (const a of w.armies) if (!a.gone && a.wagon?.to && a.wagon.from) ways.push([a.wagon.from, a.wagon.to]);
  return ways;
}

// Somewhere for a hideout to spring up, or null: wild, unwatched, and out of your sight (it is hidden until
// something of yours sees it). Likelier by the ways the carts go.
export function findSpot(w) {
  const T = outlawsT(w), ways = tradeWays(w), eyes = yourEyes(w), safe = state(w).safe.filter(s => s.until > w.time);
  const spots = [];
  let total = 0;
  for (let k = 0; k < 500 && spots.length < 60; k++) {
    const a = w.rand() * Math.PI * 2, r = Math.sqrt(w.rand()) * (REALM_RADIUS - 30);
    const q = { x: Math.round(Math.sin(a) * r), z: Math.round(Math.cos(a) * r) };
    if (!wildSpot(w, T, q) || safe.some(s => dist(s, q) < s.r) || eyes.some(e => dist(e, q) < e.r) || watchedBy(w, q)) continue;
    const pull = 1 + (ways.some(([x, y]) => segDist(q, x, y) < T.tradeReach) ? T.tradePull : 0);
    spots.push([q, pull]);
    total += pull;
  }
  let at = w.rand() * total;
  for (const [q, pull] of spots) if ((at -= pull) <= 0) return q;
  return spots.at(-1)?.[0] || null;
}
const yourEyes = w => [
  ...w.pois.filter(p => w.sightOf(p.owner)).map(p => ({ x: p.x, z: p.z, r: placeSight(p) })),
  ...w.armies.filter(a => !a.gone && w.sightOf(a.side)).map(a => ({ x: a.x, z: a.z, r: 190 })),
];

// ---- adding and removing one ----

const WOODS = ['Brack', 'Cold', 'Rook', 'Fox', 'Grey', 'Sedge', 'Black', 'Thorn', 'Raven', 'Hart', 'Wether', 'Ember', 'Gar', 'Wol', 'Fen', 'Elm', 'Crow', 'Adder', 'Hag', 'Mire'];
function woodName(w, q) {
  const used = new Set(hideouts(w).map(p => p.wood));
  const hilly = fbm(q.x * 0.012, q.z * 0.012, w.seed + 71, 3) < outlawsT(w).wild.woods;
  const free = WOODS.map(n => (hilly ? `the ${n} Hills` : `the ${n}wood`)).filter(n => !used.has(n));
  return free[Math.floor(w.rand() * free.length)] || (hilly ? 'the far hills' : 'the deep wood');
}

// The place a hideout's track leads out to (its two nearest).
const spursFor = (w, q) => w.pois.filter(p => !p.hideout).sort((a, b) => dist(a, q) - dist(b, q)).slice(0, 2).map(p => p.id);

export function addHideout(w, q, men, wood = woodName(w, q)) {
  const S = state(w), n = ++S.n, spurs = spursFor(w, q);
  const name = `${wood.replace(/^the /, '')} hideout`;
  const p = {
    id: `hide${n}`, name, wood, x: q.x, z: q.z, kind: 'camp', hideout: true, seed: w.seed + 7000 + n * 31, owner: w.bandits,
    garrison: [unit('bandit', men, outlawName(wood))], eco: { pop: 0, level: 1, arms: 0 }, town: null, seen: false, visible: false,
    spurs, born: w.time, fed: w.time, hoard: 0, raidAt: w.time + 60 + w.rand() * 60, knownTo: {},
  };
  p.links = spurs.map(id => w.byId[id]);
  w.pois.push(p);
  w.byId[p.id] = p;
  return p;
}
export const outlawName = wood => `Outlaws of ${wood}`;

// A save's hideout, put back where it stood in the list before anything pointing at it is read (save.js).
export function restoreHideout(w, saved, i) {
  const p = { id: saved.id, hideout: true, kind: 'camp', x: saved.x, z: saved.z, seed: saved.seed, town: null, garrison: [] };
  p.links = (saved.spurs || []).map(id => w.pois.find(q => q.id === id)).filter(Boolean);
  if (!p.links.length) { console.warn(`[outlaws] ${saved.id}: none of its tracks found; led to the nearest place`); p.links = spursFor(w, p).map(id => w.pois.find(q => q.id === id)); }
  w.pois.splice(i, 0, p);
  w.byId[p.id] = p;
}

// The hideout is gone from the map: nothing may go on pointing at it.
export function removeHideout(w, p) {
  const i = w.pois.indexOf(p);
  if (i < 0) { console.warn(`[outlaws] ${p.id} is not on the map to remove`); return; }
  w.pois.splice(i, 1);
  delete w.byId[p.id];
  p.gone = true;
  p.garrison = [];
  const near = p.links[0];
  const home = [];
  for (const a of w.armies) {
    if (a.gone) continue;
    if (a.ambush?.from === p || a.ambush?.to === p) a.ambush = null;
    if (a.approach?.from === p || a.approach?.to === p) a.approach = null;
    if (a.roadEnd === p) a.roadEnd = null;
    const bound = a.path.includes(p) || a.target === p || a.at === p || a.siege?.p === p.id || a.hide === p.id;
    if (!bound) { if (a.last === p) a.last = near; continue; }
    const there = a.at === p;
    a.path = a.path.filter(q => q !== p);
    if (a.at === p) a.at = null;
    if (a.last === p) a.last = near;
    if (a.target === p) a.target = null;
    if (a.siege?.p === p.id) delete a.siege;
    if (a.hide === p.id) delete a.hide;
    a.halted = false;
    home.push({ a, there });
  }
  for (const { a, there } of home) {
    if (a.wagon) continue;
    // Follow a surviving track out of the clearing. An army still on the approach can turn back.
    if (there || !a.path.length) {
      const junction = there ? p.links.find(q => !w.canAttack(a.side, q)) || near : a.last || near;
      a.last = junction;
      a.path = [junction];
      a.at = null;
      a.target = junction;
    }
    if (a.side !== 0) w.retreat(a);
  }
  for (const h of FACTIONS) if (h.ai?.plan && (h.ai.plan.target === p || h.ai.plan.staging === p)) { h.ai.plan = null; h.ai.cool = 60; }
  if (w.spies) w.spies = w.spies.filter(s => s.at !== p.id);
  if (w.encounter?.poi === p) w.encounter = null;
}

// ---- time ----

// Every couple of seconds (World.update).
export function tickOutlaws(w, dt) {
  const S = state(w);
  if ((S.clock = (S.clock ?? 0) - dt) > 0) return;
  S.clock = 2;
  spring(w);
  for (const p of hideouts(w)) tend(w, p, 2);
  rising(w);
  reign(w);
}

function spring(w) {
  const T = outlawsT(w), S = state(w);
  S.next ??= Math.max(T.first, w.time) + w.rand() * T.every[0];
  if (w.time < S.next) return;
  S.next = w.time + between(T.every, w.rand());
  S.safe = S.safe.filter(s => s.until > w.time);
  if (hideouts(w).length >= maxHideouts(w) || w.rand() >= T.chance) return;
  const q = findSpot(w);
  if (!q) return;   // every corner is watched: the garrisons are doing their work
  addHideout(w, q, Math.round(between(T.men, w.rand())));
}

// ---- a hideout's life ----

const lords = () => FACTIONS.filter(h => h.index && h.alive && !h.bandit && !h.invader);
const bandsOf = (w, p) => w.armies.filter(a => !a.gone && a.hide === p.id);
export const menOf = (w, p) => headcount(p.garrison) + bandsOf(w, p).reduce((n, a) => n + headcount(a.units), 0);

function tend(w, p, dt) {
  const T = outlawsT(w);
  // the houses learn of it as you do: by something of theirs seeing it (or being robbed by it)
  for (const h of lords()) if (!p.knownTo[h.index] && (w.pois.some(q => q.owner === h.index && dist(p, q) < 250) || w.armies.some(a => !a.gone && a.side === h.index && dist(p, a) < 190))) p.knownTo[h.index] = true;
  if (p.town) return;   // being stormed
  // It eats: with nothing taken for a while its men slip away, and a small one breaks up.
  if (w.time - p.fed > (p.lair ? T.king.hungryAfter : T.hungryAfter)) {
    p.starved = (p.starved || 0) + T.starve * dt / 60;
    while (p.starved >= 1) { p.starved -= 1; takeMen(p.garrison, 1); }
    if (!p.lair && menOf(w, p) < T.breakUp) {   // (a king's men melt away by reign's own rule)
      if (p.seen) w.log(`The outlaws of ${p.wood} have broken up: there was nothing left to eat.`);
      removeHideout(w, p);
      return;
    }
  }
  if (!p.lair && w.time >= p.raidAt) {   // (a king's lair sends no bands: he marches himself)
    p.raidAt = w.time + between(T.raidEvery, w.rand());
    sendBand(w, p);
  }
}

// Takes `n` men out of a camp's regiments, the last first; returns them as regiments.
export function takeMen(units, n) {
  const out = [];
  for (let i = units.length - 1; i >= 0 && n > 0; i--) {
    const u = units[i], k = Math.min(n, u.count);
    u.count -= k; n -= k;
    const part = { ...u, count: k };
    splitName(u, part);   // (two companies never bear one name: names.js)
    out.push(part);
    if (!u.count) units.splice(i, 1);
  }
  return out;
}

// Paid off, or the king's peace: your places and carts are left alone, as by the camps (rivals.js banditMind).
// (and a side under the truce of honour after a trial of arms, whoever it is: trial.js)
const spared = (w, side) => honoured(w, side) || (side === 0 && ((w.banditPeace || 0) > w.time || !!w.decrees?.on?.peace));
export const sparedBy = spared;   // (for checks())
const quiet = (w, q) => state(w).safe.some(s => s.until > w.time && dist(s, q) < s.r);

// A band goes out: after a cart on the roads, or failing that the weakest village in reach, anyone's.
export function sendBand(w, p) {
  const T = outlawsT(w), have = headcount(p.garrison);
  const n = Math.min(Math.round(have * T.raidShare), have - T.stay);
  if (n < T.band || bandsOf(w, p).length) return null;
  const worth = n * power([unit('bandit', 1)]);
  const prey = cartFor(w, p, n, worth) || villageFor(w, p, worth);
  if (!prey) return null;
  const band = w.spawnArmy(w.bandits, takeMen(p.garrison, n), p, outlawName(p.wood), 'raid');
  band.hide = p.id;
  if (prey.wagon) {
    band.stalk = prey.id;
  } else {
    if (!w.order(band, prey)) { mergeInto(p.garrison, band.units); w.removeArmy(band); return null; }
    if (prey.owner === 0) {
      preysOnYou(w, p, `raiding ${prey.name}`, prey);
      w.log(`Outlaws from ${p.wood} are heading for ${prey.name}!`, 1);
      w.hooks.sound?.('outlaws'); // audio: outlaws on the road
    }
  }
  return band;
}

// What is yours is robbed: your people follow the tracks, so the hideout is found, and it needs you.
function preysOnYou(w, p, doing, near) {
  p.preys = { doing, at: w.time, near: near?.id };
  if (!p.seen) {
    p.seen = true;
    p.known = { owner: p.owner, men: menOf(w, p), level: 1, at: w.time };
    w.log(`Your people have followed the outlaws' tracks: their camp is in ${p.wood}.`, 1);
  }
}

// A band's speed on the march, and where it can head a cart off: the first point on the cart's way it can reach no
// later than the cart does, or null.
export function intercept(w, band, cart) {
  const dest = cart.wagon.to, d = dist(cart, dest);
  if (!d) return null;
  const speed = armyStep(w, band), wagonSpeed = caravanSpeed(w, cart);
  const reach = outlawsT(w).reach, roads = tracks(w).filter(({ a, b }) =>
    segDist(band, a, b) <= reach && (a.hideout ? a === band.at || a.id === band.hide : true));
  // Find the earliest reachable crossing. Wagons can cross country, but the band waits on a road.
  for (let t = 0; t * wagonSpeed <= d; t += 3) {
    const k = t * wagonSpeed / d, q = { x: cart.x + (dest.x - cart.x) * k, z: cart.z + (dest.z - cart.z) * k };
    if (dist(band, q) > Math.min(reach, t * speed + 10)) continue;
    for (const { a, b } of roads) {
      const mark = project(q, a, b);
      if (dist(mark, q) > 9) continue;
      const plan = planApproach(w, band, mark);
      if (plan && plan.length <= t * speed + 2) return mark;
    }
  }
  return null;
}

// The richest cart a band of `n` can head off within the hideout's reach: trade caravans and supply runs.
function cartFor(w, p, n, worth) {
  const T = outlawsT(w);
  let best = null, most = 0;
  for (const c of w.armies) {
    if (c.gone || !(c.wagon?.trade || c.wagon?.run) || c.side === w.bandits || c.wagon.empty || spared(w, c.side)) continue;
    const q = intercept(w, { at: p, x: p.x, z: p.z, units: [unit('bandit', n)], side: w.bandits }, c);
    if (!q || dist(q, p) > T.reach || quiet(w, q)) continue;
    // not past an escort clearly stronger than the band
    const guard = w.armies.find(o => o.escort === c.id && !o.gone);
    if (guard && power(guard.units) > worth * 1.25) continue;
    const load = c.wagon.trade ? c.wagon.gold : Object.values(c.wagon.goods || {}).reduce((m, k) => m + k, 0) * T.goodsWorth;
    if (load > most) { most = load; best = c; }
  }
  return best;
}

const armedAt = p => power(p.town ? p.town.garrison().map(r => ({ key: r.T.key, count: r.alive })) : p.garrison);
function villageFor(w, p, worth) {
  const T = outlawsT(w);
  return w.pois.filter(q => !q.hideout && q.kind !== 'camp' && q.kind !== 'crown' && q.owner !== w.bandits && !q.falling && !q.town?.hostile && !q.town?.underAttack
    && dist(p, q) <= T.reach && !spared(w, q.owner) && !quiet(w, q) && armedAt(q) <= worth * T.raidOdds)
    .sort((a, b) => armedAt(a) - armedAt(b) || dist(p, a) - dist(p, b))[0] || null;
}

// Every frame for a band after a cart: it heads for where it can cut the cart off (supply.js catchWagons does the
// taking), and gives up when the cart is gone, past catching, or leading it too far from home.
export function stalkCart(w, a, dt) {
  const cart = w.armies.find(o => o.id === a.stalk && !o.gone), p = w.byId[a.hide];
  if (cart && p && (!a.ambush || a.ambush.dest !== cart.wagon.to)) {
    const mark = intercept(w, a, cart);
    a.ambush = mark && { ...mark, dest: cart.wagon.to };
  }
  const mark = a.ambush;
  if (!cart || !p || !mark || mark.from.gone || mark.to.gone || dist(cart, mark.dest) + 14 < dist(mark, mark.dest) ||
      !approach(w, a, mark, armyStep(w, a) * dt)) {
    a.ambush = a.stalk = null;
    w.retreat(a);
  }
}

// A band of a hideout met a cart (supply.js catchWagons): the load goes onto its back, and it makes for home.
export function robbedCart(w, band, cart) {
  const W = cart.wagon, p = w.byId[band.hide];
  const goods = W.run ? W.goods : W.food ? { food: W.food } : {};
  band.loot = addLoot(band.loot, goods, W.trade ? W.gold : 0);
  band.stalk = null;
  if (!p) return;
  if (cart.side === 0) preysOnYou(w, p, 'taking your wagons', W.from);
  else if (cart.side !== null) p.knownTo[cart.side] = true;
  w.retreat(band);
}

// Home to the camp along its tracks and roads (World.retreat). False if there is no camp left to go to.
export function bandHome(w, a) {
  const p = w.byId[a.hide];
  a.ambush = a.stalk = null;
  if (!p || p.owner !== w.bandits) { delete a.hide; return false; }
  a.halted = false;
  if (a.at === p) { arrivedHome(w, a, p); return true; }
  a.retreating = false;
  if (!w.order(a, p)) return false;
  a.retreating = true;
  return true;
}

export const plunderWorth = (w, L) => (L ? L.gold + Object.values(L.goods).reduce((n, k) => n + k, 0) * outlawsT(w).goodsWorth : 0);

// What a band (or a king's host) brings home feeds the camp, swells its hoard and draws more men to it.
export function takeIn(w, p, value, cap) {
  if (value <= 0) return;
  const T = outlawsT(w);
  const K = p.lair ? state(w).king : null;
  if (K) K.hoard += Math.round(value); else p.hoard += Math.round(value);
  p.fed = w.time;
  p.starved = 0;
  p.drawn = (p.drawn || 0) + value / T.goldPerMan;
  const n = Math.max(0, Math.min(Math.floor(p.drawn), cap - menOf(w, p)));
  p.drawn -= Math.floor(p.drawn);
  if (n) mergeInto(p.garrison, [unit('bandit', n, outlawName(p.wood))]);
}

// Anything of the bandits' arriving at a hideout stays there (World.arrive).
export function arrivedHome(w, a, p) {
  const value = plunderWorth(w, a.loot);
  a.loot = null;
  mergeInto(p.garrison, a.units.map(u => ({ ...u, key: 'bandit', name: outlawName(p.wood) })));
  w.removeArmy(a);
  takeIn(w, p, value, p.lair ? outlawsT(w).king.cap : outlawsT(w).cap);
}

// Men with nowhere to go (a scattered army, deserters from hungry carts) make for the nearest hideout.
export function joinOutlaws(w, at, n) {
  const T = outlawsT(w);
  const p = hideouts(w).filter(q => !q.town && !q.lair && dist(q, at) < T.joinReach).sort((a, b) => dist(a, at) - dist(b, at))[0];
  const k = p ? Math.min(n, T.cap - menOf(w, p)) : 0;
  if (k > 0) mergeInto(p.garrison, [unit('bandit', k, outlawName(p.wood))]);
  return k;
}

// ---- clearing one ----

// May house `h` go for this hideout? One it knows of, near its own lands (then weighed as a camp is: rivals.js).
export const mayHunt = (w, h, p) => !!p.knownTo[h.index] && w.pois.some(q => q.owner === h.index && q.kind !== 'camp' && dist(p, q) < outlawsT(w).houseReach);

// A hideout taken is razed, not held: its plunder to the victor, a cheer in the villages round about, and the country
// there quiet for a while. `army` is the victor's, if one is left standing at it.
export function razed(w, p, side, army = null) {
  const T = outlawsT(w), hoard = Math.round(p.hoard || 0);
  const king = p.lair && state(w).king && !kingHost(w) && !kingFighting(w) ? state(w).king : null;   // (they were at home in it)
  if (hoard && FACTIONS[side]) FACTIONS[side].gold += hoard;
  state(w).safe.push({ x: p.x, z: p.z, r: T.safeReach, until: w.time + T.safe });
  let cheered = 0;
  for (const q of w.pois) {
    if (q.hideout || q.owner === w.bandits || dist(p, q) > T.cheerReach) continue;
    if (q.town) q.town.cheerUntil = q.town.time + T.cheerSecs;
    else if (q.eco) q.eco.cheerUntil = w.time + T.cheerSecs;
    if (q.owner === 0) cheered++;
  }
  p.hoard = 0;
  if (king) kingFalls(w, side, p);
  if (side === 0) {
    w.log(`The outlaws of ${p.wood} are broken and their camp burned${hoard ? `: ${hoard} gold of their plunder is yours` : ''}.${cheered ? ' The villages round about cheer.' : ''}`);
    w.chron(`You razed the outlaw hideout in ${p.wood}.`);
    w.hooks.sound?.('coins'); // audio
  } else if (p.seen) w.log(`${FACTIONS[side].name} ${FACTIONS[side].bandit ? 'have' : 'has'} cleared the outlaws out of ${p.wood}.`, 2);
  // (the victor walks back down the track, so it is not left standing in a camp that is gone)
  if (army && !army.gone) delete army.hide;
  if (p.lair && state(w).king) newLair(w, p);   // (they were away: theirs is another camp, and their hoard went with them)
  removeHideout(w, p);
  sweepCaptives(w);   // (whoever they held there walks free)
}

// ---- the outlaw king ----

// (none of the camp chiefs' names, events.js CHIEFS: two Black Mauds were met in play)
const KINGS = ['Wat Tanner', 'Jack Straw', 'Madge Wildfire', 'Hob Carter', 'Grey Wenna', 'Adam Thresher', 'Moll Cutpurse', 'Robin Mallory'];
const KING_COLOUR = '#7a2f22';
const chunk = (n, wood, size = 40) => Array.from({ length: Math.ceil(n / size) }, (_, i) => unit('bandit', Math.min(size, n - i * size), outlawName(wood)));
const herald = (w, K, title, text) => w.hooks.herald?.({ house: { name: K.name, lord: K.name, color: KING_COLOUR }, title, text });
export const about = n => (n < 100 ? Math.max(10, Math.round(n / 10) * 10) : Math.round(n / 50) * 50);

export const kingOf = w => state(w).king || null;
// His host on the road, if it is out.
export const kingHost = w => w.armies.find(a => !a.gone && a.king) || null;
export const lairOf = w => (kingOf(w) ? w.byId[kingOf(w).lair] || null : null);
// While the host fights in a village of yours it is no army on the map but the village's attackers (world.js attackTown).
export const kingFighting = w => (kingOf(w) ? w.pois.find(p => p.town?.attackers.some(g => g.king && !g.truce)) || null : null);
const fightingMen = w => w.pois.reduce((n, p) => n + (p.town?.attackers || []).filter(g => g.king && !g.truce).reduce((m, g) => m + g.regs.reduce((k, r) => k + (r.gone ? 0 : r.alive), 0), 0), 0);
// All the men he has: those at his lair, on the march, and still coming in.
export function kingMen(w) {
  const K = kingOf(w);
  if (!K) return 0;
  const lair = lairOf(w);
  return (lair ? headcount(lair.garrison) : 0) + fightingMen(w) + w.armies.filter(a => !a.gone && a.side === w.bandits && (a.king || a.hide === K.lair)).reduce((n, a) => n + headcount(a.units), 0);
}
// The line the goals panel keeps while he lives.
export function kingLine(w) {
  const K = kingOf(w), lair = lairOf(w);
  if (!K) return '';
  const host = kingHost(w), to = host?.target && !host.retreating ? host.target.name : null, at = kingFighting(w)?.name;
  return `The outlaw king ${K.name}, about ${about(kingMen(w))} men, ${at ? `is at ${at}` : to ? `is marching on ${to}` : `holds ${lair?.wood || K.wood}`}.`;
}

// Does one rise? By the table's rule only: hideouts together long enough, or outlaws enough in them.
function rising(w) {
  const T = outlawsT(w).king, S = state(w), all = hideouts(w);
  S.together = all.length >= T.hideouts ? S.together ?? w.time : null;
  if (S.king || w.time < T.first || w.time < (S.rest || 0) || !all.length || all.some(p => p.town)) return;
  const men = all.reduce((n, p) => n + menOf(w, p), 0);
  if ((S.together !== null && w.time - S.together >= T.after) || men >= T.men) crownKing(w);
}

// The hideouts' men march to the largest, under one name.
export function crownKing(w) {
  const S = state(w), all = hideouts(w).sort((a, b) => menOf(w, b) - menOf(w, a)), lair = all[0];
  if (!lair || S.king) return null;
  const name = KINGS[Math.floor(w.rand() * KINGS.length)];
  const c = makeCaptain(w, w.bandits);
  rename(c, name);
  Object.assign(c, { level: 3, king: true });
  const K = S.king = { name, lair: lair.id, wood: lair.wood, captain: c.id, since: w.time, next: w.time + 60, spared: {}, demand: null, hoard: 0, gathered: all.reduce((n, p) => n + menOf(w, p), 0) };
  lair.lair = true;
  lair.fed = w.time;
  K.hoard += lair.hoard; lair.hoard = 0;
  for (const p of all.slice(1)) {
    K.hoard += p.hoard; p.hoard = 0;
    for (const a of bandsOf(w, p)) a.hide = lair.id;
    const units = p.garrison;
    p.garrison = [];
    if (headcount(units)) {
      const a = w.spawnArmy(w.bandits, units, p, outlawName(p.wood), 'march');
      Object.assign(a, { hide: lair.id, at: null, path: [lair], target: lair, retreating: true });
    }
    removeHideout(w, p);
  }
  // Everyone who can hear of it knows where he is.
  for (const h of lords()) lair.knownTo[h.index] = true;
  if (!lair.seen) { lair.seen = true; lair.known = { owner: lair.owner, men: headcount(lair.garrison), level: 1, at: w.time }; }
  w.log(`The outlaws have a king: ${name} holds ${lair.wood}.`, 1);
  w.chron(`The outlaws gathered under ${name}, and named them king in ${lair.wood}.`);
  w.hooks.sound?.('boom'); // audio
  herald(w, K, `An outlaw king: ${name}`, `The outlaws of the woods have gathered under ${name} in ${lair.wood}, about ${about(K.gathered)} men. ${name} will demand tribute of whom they please, and plunder whoever will not pay. Pay, keep out of the way, or beat them: their hoard goes to whoever does.`);
  return K;
}

// Where he would march: the richest place in reach that is weak enough for him, anyone's, not paid for.
export function kingPrey(w) {
  const K = kingOf(w), lair = lairOf(w), T = outlawsT(w).king;
  if (!K || !lair) return null;
  const strength = power(lair.garrison);
  let best = null, most = 0;
  for (const p of w.pois) {
    if (p.hideout || p.kind === 'camp' || p.owner === w.bandits || p.falling || p.town?.hostile || p.town?.underAttack || dist(p, lair) > T.reach) continue;
    if (p.owner !== null && ((K.spared[p.owner] || 0) > w.time || (p.owner === 0 && w.decrees?.on?.peace))) continue;
    const str = reckoned(w, p, w.bandits);
    if (str > strength * T.dares) continue;
    const score = worthOf(p) / (1 + str / Math.max(1, strength));
    if (score > most) { most = score; best = p; }
  }
  return best;
}

export const tributeOf = w => Math.round(outlawsT(w).king.tribute.base + kingMen(w) * outlawsT(w).king.tribute.perMan);

function reign(w) {
  const K = kingOf(w), T = outlawsT(w).king;
  if (!K || kingFighting(w)) return;   // (a fight in a village is settled there first)
  if (kingMen(w) < T.min) { kingFalls(w, undefined, null); return; }
  const host = kingHost(w);
  if (host || w.armies.some(a => !a.gone && a.hide === K.lair)) return;   // out, or men still coming in
  let lair = lairOf(w);
  if (!lair) return;
  if (lair.town) return;
  const D = K.demand;
  if (D) {
    const p = w.byId[D.at];
    if (!p || p.owner !== D.side) { K.demand = null; K.next = w.time + 30; return; }
    if (D.side === 0 && w.kingAsked !== D) offerTribute(w);   // (a load puts the card out again)
    if (w.time >= D.until) kingMarch(w, p);
    return;
  }
  if (w.time < K.next || !headcount(lair.garrison)) return;
  const p = kingPrey(w);
  if (!p) { K.next = w.time + between(T.every, w.rand()); return; }
  demand(w, p);
}

// Before he strikes a lord's place he asks to be paid. Free folk have no lord to ask.
export function demand(w, p) {
  const K = kingOf(w), T = outlawsT(w).king, h = p.owner === null ? null : FACTIONS[p.owner];
  if (!h || h.bandit || h.invader) return kingMarch(w, p);
  K.demand = { at: p.id, side: p.owner, price: tributeOf(w), until: w.time + T.answer };
  if (p.owner === 0) return offerTribute(w);
  // A house pays if it can and does not trust its walls to hold; else it fights.
  const lair = lairOf(w), D = K.demand;
  if (h.gold >= D.price && reckoned(w, p, w.bandits) < power(lair.garrison) * 1.5) payTribute(w, p.owner);
  else {
    if (p.visible) w.log(`${h.name} refuses the outlaw king.`, 2);
    kingMarch(w, p);
  }
}

function offerTribute(w) {
  const K = kingOf(w), D = K.demand, p = w.byId[D.at], mins = Math.round(outlawsT(w).king.spared / 60);
  if (!w.hooks.offer) return;
  w.kingAsked = D;   // (not saved)
  w.hooks.sound?.('scroll'); // audio
  w.hooks.offer({
    house: { name: K.name, lord: K.name, color: KING_COLOUR, alive: true }, title: `${K.name} demands tribute`,
    text: `“Pay me ${D.price} gold, and ${p.name} sleeps soundly. Keep it, and I will come and take what I like.”\n\n${K.name}, king of the outlaws, has about ${about(kingMen(w))} men. Pay, and they leave your lands alone for ${mins} minutes. Refuse, and their host marches on ${p.name}.`,
    yes: `Pay ${D.price} gold`, no: 'Refuse',
    short: () => (FACTIONS[0].gold >= D.price ? '' : `You have only ${Math.floor(FACTIONS[0].gold)} of the ${D.price} gold`),
    accept: () => {
      if (kingOf(w)?.demand !== D) return { ok: false, text: 'Too late: the matter is settled.' };
      if (FACTIONS[0].gold < D.price) { kingMarch(w, p); return { ok: false, text: `You have ${Math.floor(FACTIONS[0].gold)} of the ${D.price} gold: ${K.name} marches on ${p.name}.` }; }
      payTribute(w, 0);
      return { ok: true, text: `${K.name} takes your gold. Your lands are left alone for ${mins} minutes.` };
    },
    decline: () => { if (kingOf(w)?.demand === D) kingMarch(w, p); },
  });
}

export function payTribute(w, side) {
  const K = kingOf(w), T = outlawsT(w).king, D = K.demand, lair = lairOf(w);
  const price = D?.price ?? tributeOf(w);
  FACTIONS[side].gold -= price;
  K.hoard += price;
  if (lair) { lair.fed = w.time; lair.starved = 0; }
  K.spared[side] = w.time + T.spared;
  K.demand = null;
  K.next = w.time + between(T.every, w.rand());
  if (side === 0) { w.log(`You paid ${K.name} ${price} gold.`); w.chron(`You paid tribute to ${K.name}, the outlaw king.`); }
  else if (w.knows(side)) w.log(`${FACTIONS[side].name} has paid the outlaw king ${price} gold.`, 2);
}

// His whole host marches out along the same tracks as a smaller band.
export function kingMarch(w, p) {
  const K = kingOf(w), lair = lairOf(w), T = outlawsT(w).king;
  if (!K || !lair) return null;
  K.demand = null;
  K.next = w.time + between(T.every, w.rand());
  const men = headcount(lair.garrison);
  if (!men) return null;
  lair.garrison = [];
  const host = w.spawnArmy(w.bandits, chunk(men, lair.wood), lair, `${K.name}'s host`, 'raid');
  for (const p of ridersOfArmy(w, host)) alight(w, p);
  const c = (w.captains || []).find(c => c.id === K.captain);
  if (c) board(w, host, c);
  Object.assign(host, { hide: lair.id, king: true, kingName: K.name, marched: men });
  if (!w.order(host, p)) { arrivedHome(w, host, lair); return null; }
  if (p.owner === 0 || p.visible) w.log(`${K.name}'s host, about ${about(men)} men, is marching on ${p.name}.`, p.owner === 0 ? 1 : 2);
  if (p.owner === 0) w.hooks.sound?.('outlaws'); // audio
  return host;
}

// The lair razed while the king was away: they make another, elsewhere, and what was bound for the old goes there.
function newLair(w, old) {
  const K = state(w).king, q = findSpot(w) || { x: old.x + 70, z: old.z + 70 };
  const p = addHideout(w, q, 0);
  Object.assign(p, { garrison: [], lair: true });
  for (const a of w.armies) if (!a.gone && a.side === w.bandits && a.hide === old.id) {
    a.hide = p.id;
    if (a.path.includes(old) || a.at === old) bandHome(w, a);
  }
  Object.assign(K, { lair: p.id, wood: p.wood, demand: null });
}

// A fight the host lost, or its lair taken with the king in it: they are beaten. `side` who did it (null: free folk
// at the walls of `at`; undefined: nobody, they melt away of hunger), `at` where. The hoard to the victor, every house thinks better of you, the land remembers.
export function kingFalls(w, side, at) {
  const S = state(w), K = S.king, T = outlawsT(w).king;
  if (!K) return;
  S.king = null;
  S.rest = w.time + T.rest;
  S.together = null;
  const c = (w.captains || []).find(c => c.id === K.captain);
  if (c) { c.alive = false; c.died ||= { at: Math.round(w.time), how: 'broken' }; }
  const hoard = Math.round(K.hoard);
  const lair = w.byId[K.lair];
  for (const a of w.armies) if (!a.gone && a.side === w.bandits && (a.king || a.hide === K.lair)) { a.king = false; delete a.kingName; delete a.hide; }
  if (lair) { lair.lair = false; lair.hoard = 0; }
  if (side === undefined) {
    w.log(`${K.name}'s host has melted away: the outlaw king is no more.`);
    w.chron(`The outlaw king ${K.name}'s host melted away.`);
    herald(w, K, `The end of ${K.name}`, `With nothing left to eat, the outlaw king's men have gone their ways. The roads will be quieter for a long while.`);
    return;
  }
  // (free folk have no lord: the hoard stays in the place that broke them)
  const lord = side === null ? null : FACTIONS[side];
  if (lord) lord.gold += hoard;
  else if (at?.eco) at.eco.gold = (at.eco.gold || 0) + hoard;
  const near = at ? w.nearName(at) : null;
  // (a field battle has raised its cairn already: world.js settle)
  const raised = (w.cairns || []).some(c => c.at === Math.round(w.time) && c.text.includes(K.name));
  if (at && !raised) w.remember(at, `${K.name}'s host`, near);
  const who = side === 0 ? 'You' : lord ? lord.name : `The free folk of ${near}`;
  if (side === 0) {
    for (const h of lords()) if (w.dip?.[h.index]) sway(w, h.index, T.thanks, 'Broke the outlaw king');
    w.log(`${K.name}, the outlaw king, is beaten${hoard ? `: their hoard of ${hoard} gold is yours` : ''}. Every house thinks better of you.`);
    w.chron(`You broke the outlaw king ${K.name}${near ? ` near ${near}` : ''}.`, { battle: true });
    w.hooks.sound?.('coins'); // audio
  } else {
    w.log(`${who} ${lord ? 'has' : 'have'} broken the outlaw king ${K.name}.`, 2);
    w.chron(`${who} broke the outlaw king ${K.name}${near ? ` near ${near}` : ''}.`);
  }
  herald(w, K, `${K.name} is beaten`, side === 0 ? `You have broken the outlaw king${hoard ? ` and taken their hoard, ${hoard} gold` : ''}. The great houses speak well of you, and no outlaw will call themselves king for a long while.` : `${who} ${lord ? 'has' : 'have'} broken the outlaw king and taken their hoard. No outlaw will call themselves king for a long while.`);
}
