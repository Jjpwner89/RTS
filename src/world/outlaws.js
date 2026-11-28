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
import { FACTIONS, headcount, unit, placeSight, mergeInto } from './world.js';
import { REALM_RADIUS } from './realm.js';
import { makeHeight } from '../terrain.js';
import { fbm } from '../noise.js';
import { menAt, tower } from './pounce.js';
import { wardenWatches } from './charters.js';
import { addLoot } from './relief.js';
import { caravanSpeed } from './supply.js';
import { armyStep } from './march.js';
import { power } from '../economy.js';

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
};
export const OUTLAWS_T = {
  normal: NORMAL,
  gentle: {                    // fewer hideouts, later
    ...NORMAL, first: 1500, every: [220, 360], chance: 0.6, max: { small: 2, normal: 2, large: 3 },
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
  for (const { a } of home) {
    if (a.wagon) continue;
    // Yours walk on to the nearest place that will have them and wait there; everyone else goes home.
    if (a.side === 0) {
      if (!a.path.length) {
        const q = w.pois.filter(o => !o.hideout && !w.canAttack(0, o)).sort((x, y) => dist(x, a) - dist(y, a))[0];
        if (q) { a.path = [q]; a.target = q; a.at = null; }
      }
    } else w.retreat(a);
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
  if (w.time - p.fed > T.hungryAfter) {
    p.starved = (p.starved || 0) + T.starve * dt / 60;
    while (p.starved >= 1) { p.starved -= 1; takeMen(p.garrison, 1); }
    if (menOf(w, p) < T.breakUp) {
      if (p.seen) w.log(`The outlaws of ${p.wood} have broken up: there was nothing left to eat.`);
      removeHideout(w, p);
      return;
    }
  }
  if (w.time >= p.raidAt) {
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
    out.push({ ...u, count: k });
    if (!u.count) units.splice(i, 1);
  }
  return out;
}

// Paid off, or the king's peace: your places and carts are left alone, as by the camps (rivals.js banditMind).
const spared = (w, side) => side === 0 && ((w.banditPeace || 0) > w.time || !!w.decrees?.on?.peace);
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
  band.at = null;
  if (prey.wagon) {
    band.stalk = prey.id;
    if (prey.side === 0) preysOnYou(w, p, 'taking your wagons', prey.wagon.from);
  } else {
    // (straight over country: outlaws keep off the roads)
    Object.assign(band, { path: [prey], target: prey });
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
  const to = cart.wagon.to, d = dist(cart, to);
  if (!d) return null;
  const v = caravanSpeed(w, cart), s = armyStep(w, { units: band.units, side: band.side });
  for (let t = 0; t * v <= d; t += 3) {
    const q = { x: cart.x + (to.x - cart.x) / d * v * t, z: cart.z + (to.z - cart.z) / d * v * t };
    if (dist(q, band) <= s * t + 10) return q;
  }
  return null;
}

// The richest cart a band of `n` can head off within the hideout's reach: trade caravans and supply runs.
function cartFor(w, p, n, worth) {
  const T = outlawsT(w);
  let best = null, most = 0;
  for (const c of w.armies) {
    if (c.gone || !(c.wagon?.trade || c.wagon?.run) || c.side === w.bandits || c.wagon.empty || spared(w, c.side)) continue;
    const q = intercept(w, { x: p.x, z: p.z, units: [unit('bandit', n)], side: w.bandits }, c);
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
  const q = cart && p && dist(a, p) < outlawsT(w).reach * 1.3 ? intercept(w, a, cart) : null;
  if (!q) { a.stalk = null; w.retreat(a); return; }
  const d = dist(a, q), step = armyStep(w, a) * dt;
  a.heading = Math.atan2(q.x - a.x, q.z - a.z);
  a.at = null;
  if (d <= step) { a.x = q.x; a.z = q.z; } else { a.x += (q.x - a.x) / d * step; a.z += (q.z - a.z) / d * step; }
}

// A band of a hideout met a cart (supply.js catchWagons): the load goes onto its back, and it makes for home.
export function robbedCart(w, band, cart) {
  const W = cart.wagon, p = w.byId[band.hide];
  const goods = W.run ? Object.values(W.goods || {}).reduce((n, k) => n + k, 0) : W.trade ? 0 : W.food || 0;
  band.loot = addLoot(band.loot, goods ? { food: goods } : {}, W.trade ? W.gold : 0);
  band.stalk = null;
  if (!p) return;
  if (cart.side === 0) preysOnYou(w, p, 'taking your wagons', W.from);
  else if (cart.side !== null) p.knownTo[cart.side] = true;
  w.retreat(band);
}

// Home to the camp, straight over country (World.retreat). False if there is no camp left to go to.
export function bandHome(w, a) {
  const p = w.byId[a.hide];
  a.stalk = null;
  if (!p || p.owner !== w.bandits) { delete a.hide; return false; }
  a.halted = false;
  if (a.at === p) { arrivedHome(w, a, p); return true; }
  Object.assign(a, { path: [p], target: p, at: null, retreating: true });
  return true;
}

export const plunderWorth = (w, L) => (L ? L.gold + Object.values(L.goods).reduce((n, k) => n + k, 0) * outlawsT(w).goodsWorth : 0);

// What a band (or a king's host) brings home feeds the camp, swells its hoard and draws more men to it.
export function takeIn(w, p, value, cap) {
  if (value <= 0) return;
  const T = outlawsT(w);
  p.hoard += Math.round(value);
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
  takeIn(w, p, value, outlawsT(w).cap);
}

// Men with nowhere to go (a scattered army, deserters from hungry carts) make for the nearest hideout.
export function joinOutlaws(w, at, n) {
  const T = outlawsT(w);
  const p = hideouts(w).filter(q => !q.town && dist(q, at) < T.joinReach).sort((a, b) => dist(a, at) - dist(b, at))[0];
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
  if (side === 0) {
    w.log(`The outlaws of ${p.wood} are broken and their camp burned${hoard ? `: ${hoard} gold of their plunder is yours` : ''}.${cheered ? ' The villages round about cheer.' : ''}`);
    w.chron(`You razed the outlaw hideout in ${p.wood}.`);
    w.hooks.sound?.('coins'); // audio
  } else if (p.seen) w.log(`${FACTIONS[side].name} ${FACTIONS[side].bandit ? 'have' : 'has'} cleared the outlaws out of ${p.wood}.`, 2);
  // (the victor walks back down the track, so it is not left standing in a camp that is gone)
  if (army && !army.gone) delete army.hide;
  removeHideout(w, p);
}
