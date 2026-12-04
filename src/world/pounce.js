// Houses that pounce, and that you can see coming (specs/POUNCE.md). One rule for every side, the player included:
// - A place is reckoned by its own defence and its lord's field armies near enough to relieve it (reckoned).
// - When a third or more of a lord's field strength is out of relief range of a border place, it stands open:
//   the neighbours that could act think again within about a minute (tickPounce).
// - Before a house strikes an open place it spends a while eyeing it (startEye; rivals.js tendEye ends the look).
//   Close the opening in that time and its riders turn for home (standDownEye).
// Every number is in POUNCE; the campaign's Rivals option picks the row.
import { FACTIONS, headcount, power, dist, WALLED, walledPlace } from './world.js';
import { armyStep } from './march.js';
import { protectedFrom, leagued, houseOpinion } from './diplomacy.js';
import { truceBetween } from './peace.js';
import { honoured } from './trial.js';
import { THREAT } from './threat.js';
import { TYPES } from '../battle.js';
import { insultWaiting, holdsOff, kinByBirth, sparesChild } from './ties.js';
import { joined } from './people.js';

const SHARP = {
  relief: 110,    // seconds of march within which a lord's army counts in full toward a place; none at twice this
  share: 1 / 3,   // this share of a lord's field strength out of relief range opens a border place
  field: 40,      // and at least this much strength (the units power() counts): a few men gone is no host gone
  cut: 60,        // a neighbour's war and raid clocks are cut to this
  rest: 600,      // seconds before the same lord opens the same neighbour's eyes again, or a place turned from is eyed again
  eye: { watched: 100, held: 70, empty: 45 },   // seconds of the look, by what watches the place
  held: 10,       // men at which a garrison watches for itself
  scout: 250,     // a mounted band of the lord's this near a place is its scouts
  heart: 1.2,     // the riders turn for home if the place has grown this much stronger since they came
  window: 240,    // seconds after a look in which its blow may fall without another
  thin: 100,      // you are told a neighbour's place lies thin under this strength
  pay: 150,       // gold that sends the riders home
  paid: 600,      // seconds of truce it buys, if you were at peace
};
export const POUNCE = {
  sharp: SHARP,
  gentle: { ...SHARP, relief: 150, share: 1 / 2, field: 60, cut: 120, rest: 900, eye: { watched: 150, held: 110, empty: 70 }, heart: 1.15 },
};
export const pounceOf = w => (w.options?.aggression === 'gentle' ? POUNCE.gentle : POUNCE.sharp);

const state = w => (w.pounce ||= { clock: 0, open: {}, rest: {}, told: {}, news: [] });

// ---- what a neighbour reckons ----

const roads = new WeakMap();
function road(w, from, to) {
  let m = roads.get(w);
  if (!m) roads.set(w, m = new Map());
  const key = `${from.id}>${to.id}`;
  if (!m.has(key)) m.set(key, w.route(from, to).length);
  return m.get(key);
}
// Seconds of march for army `a` to reach place `p` (Infinity once it is past counting).
function reach(w, a, p, far) {
  if (a.at === p) return 0;
  const step = armyStep(w, a);
  if (dist(a, p) / step >= far) return Infinity;   // (no road is shorter than the crow's)
  let best = Infinity;
  for (const e of a.at ? [a.at] : [a.last, a.path[0]].filter(Boolean)) best = Math.min(best, dist(a, e) + road(w, e, p));
  return best / step;
}
// A column of men being moved, or a raiding party: on its errand, and nobody turns it round.
const onErrand = a => (a.mode === 'column' || a.mode === 'raid') && a.path.length > 0;
// How much of army `a` counts toward relieving `p`: all within the relief time, half at one and a half times it, none at
// twice it; none while it is pinned in a siege or a fight. Men falling back, or on an errand, relieve only where they
// are bound: passing by is no help.
export function reliefWeight(w, a, p) {
  if (a.gone || a.wagon || a.siege || a.halted || ((a.retreating || onErrand(a)) && a.path.at(-1) !== p)) return 0;
  const T = pounceOf(w).relief, t = reach(w, a, p, 2 * T);
  return t <= T ? 1 : t >= 2 * T ? 0 : 2 - t / T;
}
// A place's own strength: World.defence, and your village's finished walls by the rule a besieger goes by (siege.js).
export const ownStrength = (w, p) => w.defence(p) * (p.town && walledPlace(p) ? WALLED : 1);
export function fieldRelief(w, p) {
  if (p.owner === null || p.owner === w.bandits) return 0;
  let n = 0;
  for (const a of w.armies) if (a.side === p.owner && !a.gone && !a.wagon) n += power(a.units) * reliefWeight(w, a, p);
  return n;
}
// A place's strength as the side `bySide` reckons it when it weighs a blow: the same for every side, the player's places
// as any other's. (A side weighing its own place gets the place alone: its armies are its own to move.)
export const reckoned = (w, p, bySide) => ownStrength(w, p) + (p.owner === bySide ? 0 : fieldRelief(w, p));

// What a place is worth to a taker: its people, who pay the taxes and fill the levies; a seat and Kingsbridge more.
export function worthOf(p) {
  const people = p.town ? p.town.population : p.eco?.pop ?? 0;
  return Math.min(5, (people + 10) / 60) * (p.seat !== undefined ? 1.3 : 1) * (p.kind === 'crown' ? 1.5 : 1);
}

// ---- openings ----

const lords = () => FACTIONS.filter(h => h.alive && !h.bandit && !h.invader);
const placesOf = (w, i) => w.pois.filter(p => p.owner === i && p.kind !== 'camp' && !p.falling);
const near = (w, i, p) => w.pois.some(q => q.owner === i && q.kind !== 'camp' && dist(p, q) < THREAT.border);
// (a place already being fought for is past looking over)
export const foughtOver = p => !!p.town?.underAttack;
const borderPlaces = (w, i) => placesOf(w, i).filter(p => !foughtOver(p) && lords().some(o => o.index !== i && near(w, o.index, p)));

// The lord's armies and how much of their strength is away from `p`.
function away(w, field, p) {
  let n = 0, x = 0, z = 0;
  for (const a of field) {
    const gone = power(a.units) * (1 - reliefWeight(w, a, p));
    n += gone; x += a.x * gone; z += a.z * gone;
  }
  return { n, x: n ? x / n : p.x, z: n ? z / n : p.z };
}
const fieldArmies = (w, i) => w.armies.filter(a => a.side === i && !a.gone && !a.wagon);
// The lord's border places that stand open.
export function openPlaces(w, i) {
  if (i === null || i === w.bandits || !FACTIONS[i]?.alive || FACTIONS[i].invader) return [];
  const S = pounceOf(w), field = fieldArmies(w, i), total = field.reduce((n, a) => n + power(a.units), 0);
  if (total < S.field) return [];
  return borderPlaces(w, i).filter(p => { const gone = away(w, field, p).n; return gone >= S.field && gone >= total * S.share; });
}

// May house `h` go to war on side `i` as things stand? Truces, tribute peace, protection and leagues hold (thinkWars).
// (`friend`: asked while a lord weighs a friend's side, where only the friendship itself and his good opinion would stop
// him: what he finds there decides whether he insults them, rivals.js.)
// `locked`: weighing a side a breakable lock keeps it from (court.js locksOn), to see whether to break free.
export function mayWarOn(w, h, i, { locked = false } = {}) {
  const o = FACTIONS[i];
  if (!o?.alive || i === h.index || i === w.bandits || o.bandit) return false;
  if (joined(w, h.index, i)) return false;   // (married houses cannot war)
  if (sparesChild(w, h.index, i)) return false;   // (it will not risk its child: ties.js)
  if (honoured(w, i)) return false;   // (the truce of honour after a trial of arms: trial.js)
  if (locked ? kinByBirth(w, h.index, i) || insultWaiting(w, h.index, i) : holdsOff(w, h.index, i)) return false;
  if (leagued(w, h.index) && leagued(w, i)) return false;
  if (i !== 0 && truceBetween(w, h.index, i)) return false;
  if (i === 0 && protectedFrom(w, 0, h.index, { locked })) return false;
  return !(o.vassalOf === 0 && houseOpinion(w, h.index) > -20);
}
// A neighbour that could act on an opening: at war with the lord already, or past settling, free to go to war, and arming
// or of a temper that needs no arming to try (raider, hothead, schemer).
const EAGER = ['raider', 'hothead', 'schemer'];
export function couldAct(w, h, i) {
  if (!h.ai || h.index === 0 || h.index === i || !h.alive || h.bandit || h.invader) return false;
  if (w.atWar(h.index, i)) return true;
  return h.ai.stage > 0 && mayWarOn(w, h, i) && (h.ai.stance === 'war' || EAGER.includes(h.trait));
}
export const openingFor = (w, h) => (h.ai.opening?.until > w.time && EAGER.includes(h.trait) ? h.ai.opening : null);

function cutClocks(w, h, i) {
  const S = pounceOf(w), ai = h.ai;
  ai.warClock = Math.min(ai.warClock, S.cut);
  ai.opening = { on: i, until: w.time + S.cut + S.window };
  if (!w.atWar(h.index, i)) return;
  ai.warRaidCd = Math.min(ai.warRaidCd ?? S.cut, S.cut);
  ai.cool = Math.min(ai.cool, S.cut);
  if (ai.plan?.target.owner === i) ai.raidCd = Math.min(ai.raidCd, S.cut);
}

const compass = (p, to) => (Math.abs(to.x - p.x) > Math.abs(to.z - p.z) ? (to.x > p.x ? 'east' : 'west') : (to.z > p.z ? 'south' : 'north'));
function news(w, text, p, level) {
  const P = state(w);
  P.news = P.news.filter(n => n.until > w.time);
  P.news.push({ text, at: p.id, level, until: w.time + 90 });
}
// The marshal says once, per opening, that a neighbour's border you can see lies thin.
function tell(w, i, open) {
  const P = state(w), H = FACTIONS[i];
  if ((P.told[i] ?? 0) > w.time || w.sworn(i) || w.dip?.[i]?.allied) return;
  const p = open.find(q => q.visible && near(w, 0, q) && reckoned(w, q, 0) < pounceOf(w).thin);
  if (!p) return;
  P.told[i] = w.time + pounceOf(w).rest;
  const gone = away(w, fieldArmies(w, i), p), text = `${H.short}'s host has marched ${compass(p, gone)}: ${p.name} lies thin.`;
  w.meet(i);
  w.log(text);
  news(w, text, p, 2);
  w.hooks.pounce?.({ kind: 'told', on: i, at: p.id, time: w.time });
}

// Every few seconds: which border places stand open; each newly open one turns its neighbours' heads, once per opening,
// with a rest before the same lord can turn the same neighbour's again.
export function tickPounce(w, dt) {
  const P = state(w);
  if ((P.clock -= dt) > 0) return;
  P.clock = 5;
  const S = pounceOf(w);
  for (const L of lords()) {
    const i = L.index, open = openPlaces(w, i), was = P.open[i] || [];
    P.open[i] = open.map(p => p.id);
    for (const p of open) {
      if (was.includes(p.id)) continue;
      for (const h of lords()) {
        const key = `${i}:${h.index}`;
        if ((P.rest[key] ?? 0) > w.time || !couldAct(w, h, i) || !near(w, h.index, p)) continue;
        P.rest[key] = w.time + S.rest;
        cutClocks(w, h, i);
        w.hooks.pounce?.({ kind: 'opening', by: h.index, on: i, at: p.id, time: w.time });
      }
    }
    if (i !== 0 && open.length) tell(w, i, open);
  }
}

// ---- the look before the blow ----

export const menAt = p => (p.town ? p.town.garrison().reduce((n, r) => n + r.alive, 0) : headcount(p.garrison));
export const tower = p => (p.town ? p.town.buildings.some(b => b.kind === 'watchtower' && b.state === 'active') : (p.eco?.buildings?.watchtower || 0) > 0);
const scouts = (w, p) => fieldArmies(w, p.owner).some(a => dist(a, p) < pounceOf(w).scout && a.units.some(u => TYPES[u.key]?.mounted && u.count > 0));
// What watches a place: 'watched' (a watchtower, or scouts out near it), 'held' (a garrison) or 'empty'.
export const watchOf = (w, p) => (tower(p) || scouts(w, p) ? 'watched' : menAt(p) >= pounceOf(w).held ? 'held' : 'empty');

// Must house `h` look before it strikes `p`? Only at an open place of another lord, and not within the window after a look.
export function needsEye(w, h, p) {
  if (h.bandit || h.invader || p.owner === null || p.owner === w.bandits || p.owner === h.index) return false;
  if ((h.ai.cleared?.[p.id] ?? 0) > w.time) return false;
  return openPlaces(w, p.owner).includes(p);
}
export const minutes = s => (s < 75 ? 'about a minute' : `about ${Math.round(s / 30) / 2} minutes`);

// The house's outriders go to count the men at `p`, before a blow of `kind` ('war', 'raid', 'host' or 'cornered'); `bar` is
// the odds a war wants. One look at a time: while it is out on another, the blow waits.
export function startEye(w, h, p, kind, bar = 0) {
  if (h.ai.eye) return;
  const S = pounceOf(w), watch = watchOf(w, p), secs = S.eye[watch];
  h.ai.eye = { kind, at: p.id, on: p.owner, since: w.time, until: w.time + secs, watch, seen: reckoned(w, p, h.index), bar };
  w.hooks.pounce?.({ kind: 'eye', by: h.index, on: p.owner, at: p.id, how: kind, watch, secs, time: w.time });
  if (p.owner === 0) {
    w.meet(h.index);
    w.log(`${h.short}'s outriders are counting the men at ${p.name}. You have ${minutes(secs)} to reinforce it or pay them off before their lord decides whether to attack.`, 1);
    w.hooks.sound?.('boom'); // audio
  } else if (p.visible && w.knows(h.index)) w.log(`${h.short}'s outriders are counting the men at ${p.name}.`, 2);
}

const WHY = { held: 'it is held too well now', odds: 'they do not like what they counted', paid: 'you have paid them off', peace: 'the peace holds', men: 'they cannot spare the men' };
// The look is over and no blow comes: they turn for home, and leave that place be for a while.
export function standDownEye(w, h, why) {
  const E = h.ai.eye;
  if (!E) return;
  h.ai.eye = null;
  const p = w.byId[E.at], ai = h.ai;
  (ai.passed ||= {})[E.at] = w.time + pounceOf(w).rest;
  if (ai.plan?.target === p && ai.plan.phase !== 'march') { ai.plan = null; ai.cool = Math.max(ai.cool, 60); }
  w.hooks.pounce?.({ kind: 'standdown', by: h.index, on: E.on, at: E.at, why, time: w.time });
  const text = `${h.short}'s riders have turned for home from ${p.name}`;
  if (E.on === 0) {
    const full = `${text}: ${why === 'held' || why === 'odds' || why === 'paid' || why === 'peace' ? WHY[why] : WHY.men}.`;
    w.log(full);
    news(w, full, p, 2);
  } else if (p.visible && w.knows(h.index)) w.log(`${text}.`, 2);
}

// The eyes on a place: the houses whose outriders are there.
export const eyesOn = (w, p) => lords().filter(h => h.ai?.eye?.at === p.id && h.ai.eye.on === p.owner);
export const eyesOnYou = w => lords().filter(h => h.ai?.eye?.on === 0 && w.byId[h.ai.eye.at]?.owner === 0)
  .map(h => ({ h, p: w.byId[h.ai.eye.at], left: Math.max(0, h.ai.eye.until - w.time), eye: h.ai.eye }))
  .sort((a, b) => a.left - b.left);
