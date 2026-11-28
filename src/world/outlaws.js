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
import { FACTIONS, headcount, unit, placeSight } from './world.js';
import { REALM_RADIUS } from './realm.js';
import { makeHeight } from '../terrain.js';
import { fbm } from '../noise.js';
import { menAt, tower } from './pounce.js';
import { wardenWatches } from './charters.js';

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
