// The north as a host you can see (specs/NORTH.md): Part 2 is a run of named, announced
// hosts on a fixed, rising schedule. Each wave is one army (two when the table splits it)
// under a jarl, mustering at a war camp (the Gate when none stands), told with its target
// and its time before it marches, and marching down a road you can see. Its size comes from
// NORTH_WAVES by the wave number and the war camps still standing, and nothing else: never
// from your strength, your places or your gold. A war camp taken is gone from every later
// wave; every camp and the Gate taken ends the invasion.
//
// State, saved with the campaign (w.north):
//   { wave, next: when the next wave marches, hosts: [the waves now afoot], past: [how the
//     earlier ones went], broken: [war camps taken, for good], took: [places the north has
//     taken since the last wave was told], winterYear, raidAt }
import { sweepCaptives } from './captains.js';
import { FACTIONS, headcount, dist, unit, recruit, roughly, power, takeUnits } from './world.js';
import { makeCaptain, ridersOfArmy, alight, board, seatRiders } from './captains.js';
import { rename, addPerson, roll, personOf, held, hurtLeft, armyOf, hostOfRider, fightOf } from './people.js';
import { TYPES } from '../battle.js';
import { GIANT } from '../spells.js';
import { armyStep } from './march.js';
import { winterNow, YEAR_LEN } from '../economy.js';
import { unseal } from './works.js';
import { HOMELAND, HOMELAND_WAVES, NORTH_SPELLS } from './homelandt.js';
import { xpFor } from './mages.js';
import { mageWorth } from '../economy.js';
import { inHomeland, standingHolds, holds, throneOf, openHomeland, tickHomeland, homelandNote, homelandLine, magesAt } from './homeland.js';
export { HOMELAND };

export const NORTH_WAVES = {
  first: 0,            // seconds after the wall falls until the first wave is told
  gap: 600,            // seconds from one wave's telling to the next one's: the schedule, whatever the roads
  muster: 480,         // the allowance for your muster: a wave stands this long at the least before it sets out, longer if your seat's road to its target is the longer (warning, below)
  near: 3,             // waves up to this number go only for places your host, from your seat, reaches no later than theirs: far corners come after
  waves: [             // by wave number (the last row repeats): the Gate's own men, and what each standing war camp adds
    // giant, frost (wizards, of frostLevel) and shaman (of level 1): from the Gate's share, each in place of its worth
    // in men (specs/V3_6 rule 21), so a wave is as strong as it was before the north had them.
    { gate: 100, camp: 100, frost: 0, frostLevel: 3, shaman: 1, giant: 0 },   // 400 with three camps
    { gate: 140, camp: 140, frost: 1, frostLevel: 3, shaman: 1, giant: 0 },   // 560
    { gate: 200, camp: 190, frost: 1, frostLevel: 4, shaman: 2, giant: 0 },   // 770
    { gate: 320, camp: 260, frost: 2, frostLevel: 4, shaman: 2, giant: 1 },   // 1,100
    { gate: 450, camp: 350, frost: 2, frostLevel: 5, shaman: 2, giant: 2 },   // 1,500: two hosts
    { gate: 600, camp: 450, frost: 3, frostLevel: 5, shaman: 3, giant: 2 },   // 1,950: two hosts
  ],
  hostMax: 1200,       // no one host is bigger (your own army's cap): a bigger wave comes as two hosts on two roads, so a field holds about 2,400
  gateStores: 1200,    // seconds the Gate's stores last a siege (then the hunger every besieged place has before it yields)
  relief: 180,         // seconds a wave stands mustering when it marches to break a siege of yours: your host is there already
  reliefReach: 360,    // a relief musters at a war camp or the Gate within this many seconds' march of the besieged place; else it comes from beyond it
  beyond: 200,         // how far beyond the besieged place such a relief stands up
  gateFloor: 450,      // the Gate's own guard, never less and never sent anywhere (about what it starts with; behind its walls it counts for far more)
  campGuard: 240,      // a war camp's own guard as the wall falls: about 900 of a mustered host will likely take it, 1,100 take it losing a third
  raid: { men: [30, 35, 40, 50, 60], every: [100, 160] },   // winter raiding bands between waves: size by wave number, seconds between them
  warband: { men: [150, 250], warn: 90 },                   // before the crowning, the Duke's one winter warband (and its warning)
};

export const JARLS = ['Hrolf', 'Skuld', 'Ulfr', 'Torvald', 'Ketil', 'Ragna', 'Eirik', 'Asa', 'Orm', 'Sigrun', 'Ivar', 'Gunnar', 'Halla', 'Steinar', 'Yrsa', 'Bodvar'];

// The units a table's `n` giants are, for every reader of a table. gate: the row has a gate to break (it then gets one
// ram when giants are cut: HOMELAND.giants false, specs/V3_6 rule 15, each giant then 30 Norrhold axemen).
export function giantsOrNot(w, n, level = 1, { gate = false } = {}) {
  if (!(n > 0)) return [];
  if (HOMELAND.giants) return [{ key: 'giant', count: n, name: 'Frost giants' }];
  const axes = Array.from({ length: n }, () => ({ key: 'axeman', count: GIANT.worth, name: 'Norrhold axemen' }));
  return gate ? [...axes, { key: 'ram', count: TYPES.ram.count, name: TYPES.ram.name }] : axes;
}

export const row = n => NORTH_WAVES.waves[Math.min(Math.max(1, n), NORTH_WAVES.waves.length) - 1];
// The table the war is on (the one wave machine, specs/V3_6 rule 37), and its row for wave n.
export const waveTable = w => (inHomeland(w) ? { ...NORTH_WAVES, ...HOMELAND_WAVES } : NORTH_WAVES);
export const rowNow = (w, n) => { const T = waveTable(w).waves; return T[Math.min(Math.max(1, n), T.length) - 1]; };
// Wave n's men and giants as the war stands. In the realm giants take the place of their worth in the Gate's men; in
// the homeland they are on top.
export function waveNow(w, n) {
  const R = rowNow(w, n);
  if (inHomeland(w)) {
    const t = throneOf(w), throne = t?.owner === w.invader, j = standingHolds(w).length;
    const any = throne || j;
    return { men: (throne ? R.throne : 0) + j * R.jarl, giants: any ? R.giant : 0, frost: any ? R.frost : 0, shaman: any ? R.shaman : 0 };
  }
  const gate = gateHeld(w), camps = campsStanding(w).length, giants = gate ? R.giant : 0, frost = gate ? R.frost : 0, shaman = gate ? R.shaman : 0;
  const worth = Math.round(giants * GIANT.worth + frost * mageWorth(R.frostLevel) + shaman * mageWorth(1));
  return { men: Math.max(0, waveSize(n, camps, gate) - worth), giants, frost, shaman };
}

// ---- the north's mages (specs/V3_6 rules 17 to 25) ----

// Frost wizards and shamans: persons like any mage (world/mages.js), with the one flag magic.north, which carries all
// that is theirs alone: no house trains them, they learn nothing, a shaman cannot be captured. Their spells are fixed
// by kind and level (homelandt.js NORTH_SPELLS), and in battle they cast by themselves as any mage left alone does.
export const NORTH_NAMES = {
  // (enough for every living caster to have a name of their own: the homeland alone opens with about twenty)
  m: ['Brand', 'Hakon', 'Vidar', 'Sten', 'Rurik', 'Grim', 'Kol', 'Aslak', 'Torkel', 'Einar', 'Frode', 'Leif', 'Snorri', 'Arne', 'Bjorn', 'Dag', 'Egil', 'Floki', 'Geir', 'Hallvard', 'Ingvar', 'Jorund', 'Njal', 'Olvir', 'Ragnvald', 'Skeggi', 'Starkad', 'Thrand', 'Ulfar', 'Vemund'],
  f: ['Sigrun', 'Groa', 'Ylva', 'Heid', 'Svala', 'Thyra', 'Runa', 'Alfhild', 'Gudrun', 'Hervor', 'Bera', 'Dalla', 'Eydis', 'Freydis', 'Gerd', 'Hild', 'Jorunn', 'Oddny', 'Saga', 'Thora'],
};
// 'frost' or 'shaman' for one of the north's, else null.
export const northKind = m => (m?.magic?.north ? (m.magic.school === 'cleric' ? 'shaman' : 'frost') : null);

export function makeNorthMage(w, kind, level, at, side = w.invader) {
  const pid = w.personId, sex = kind === 'frost' && roll(w, pid, 9301) < 0.4 ? 'f' : 'm';
  const used = new Set(w.people.filter(p => p.alive && p.magic?.north).map(p => p.called));
  const free = NORTH_NAMES[sex].filter(n => !used.has(n)), list = free.length ? free : NORTH_NAMES[sex];
  let first = list[Math.floor(roll(w, pid, 9302) * list.length)];
  // (every name in use: told apart by where they were made)
  if (!free.length) first = `${first} of ${at.name.replace(/^The /, '')}`;
  const magic = { level, xp: xpFor(level), spells: NORTH_SPELLS[kind](level), school: kind === 'shaman' ? 'cleric' : 'wizard', north: true,
    made: { at: Math.round(w.time), place: at.id }, from: null, casts: {} };
  const m = addPerson(w, { name: kind === 'shaman' ? `Old ${first} the shaman` : `${first} Rime-caller`, called: first, sex, side, magic }, 'mage');
  (at.riders ||= []).push(m.pid);
  return m;
}

// A place's own (the Gate at the wall's fall, the holds and the Throne at the homeland's opening): they stay and
// defend it, and none is made good when lost. T: { frost, frostLevel, shaman, shamanLevel }.
export function northMages(w, p, T) {
  const out = [];
  for (let i = 0; i < (T.frost || 0); i++) out.push(makeNorthMage(w, 'frost', T.frostLevel || 1, p));
  for (let i = 0; i < (T.shaman || 0); i++) out.push(makeNorthMage(w, 'shaman', T.shamanLevel || 1, p));
  for (const m of out) m.post = p.id;
  return out;
}

// One of the north's free to march: alive, fit, waiting in a place that is not under your siege, and not that place's own.
function freeNorth(w, m, held_) {
  if (!m.alive || m.gone || !m.magic?.north || m.side !== w.invader || held(w, m) !== null || hurtLeft(w, m) || m.walking) return null;
  if (armyOf(w, m.pid) || hostOfRider(w, m.pid) || fightOf(w, m.pid)) return null;
  const q = w.pois.find(p => p.riders?.includes(m.pid));
  if (!q || q.town || held_.includes(q) || (m.post === q.id && q.owner === w.invader)) return null;
  return q;
}

// A wave's host takes its row's mages (rule 22): those free at the muster place first, highest level first, then from
// other places, nearest first; the rest are made new there. n: { frost, shaman }, T: the row (for the levels).
function waveMages(w, a, at, n, T) {
  const shut = besieged(w);
  for (const kind of ['frost', 'shaman']) {
    if (!n[kind]) continue;
    const far = q => (q === at ? -1 : w.route(at, q).length);
    const free = w.people.filter(m => m.magic?.north && northKind(m) === kind)
      .map(m => ({ m, q: freeNorth(w, m, shut) })).filter(x => x.q)
      .sort((x, y) => (y.m.nextHost ? 1 : 0) - (x.m.nextHost ? 1 : 0) || far(x.q) - far(y.q) || y.m.magic.level - x.m.magic.level);
    const list = free.slice(0, n[kind]).map(x => x.m);
    while (list.length < n[kind]) list.push(makeNorthMage(w, kind, (kind === 'frost' ? T.frostLevel : T.shamanLevel) || 1, at));
    for (const m of list) { delete m.nextHost; delete m.post; board(w, a, m); }
  }
}

// A shaman cannot be captured (rule 20): where another would be taken, they walk into the snow, to mend at the north's
// nearest place; with the north holding none, they are gone.
export function intoTheSnow(w, p, near, rest) {
  const from = near?.links ? near : near?.at || near?.last || near || w.pois[0];
  const theirs = w.pois.filter(q => q.owner === p.side && q.kind !== 'camp' && q !== from)
    .map(q => ({ q, d: from.links ? w.route(from, q).length : dist(from, q) })).sort((a, b) => a.d - b.d);
  p.hurtUntil = Math.max(p.hurtUntil || 0, w.time + rest);
  alight(w, p);
  delete p.post;
  if (theirs[0]) (theirs[0].q.riders ||= []).push(p.pid);
  else p.gone = true;
  const text = `The shaman ${p.name.replace(/ the shaman$/, '')} walked off into the snow.`;
  w.log(text);
  return text.slice(0, -1);
}

// "a frost wizard, two shamans and a giant": what a host brings besides its men, as words.
const some = (n, one, many) => (n === 1 ? one : `${['no', 'one', 'two', 'three', 'four', 'five', 'six'][n] || n} ${many}`);
export const extraWords = (n, lead = ', ') => {
  const list = [n.frost ? some(n.frost, 'a frost wizard', 'frost wizards') : '', n.shaman ? some(n.shaman, 'a shaman', 'shamans') : '',
    n.giants ? some(n.giants, 'a giant', 'giants') : ''].filter(Boolean);
  if (!list.length) return '';
  return `${lead}${list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`}`;
};
// The size of wave n with `camps` war camps standing, the Gate still the north's or not.
export const waveSize = (n, camps, gate = true) => (gate ? row(n).gate : 0) + camps * row(n).camp;

export const newNorth = w => ({ wave: 0, next: w.time + NORTH_WAVES.first, hosts: [], past: [], broken: [], took: [] });

const inv = w => (w.part === 2 && w.invader != null ? w.invader : null);
export const gateOf = w => w.pois.find(p => p.beyond && p.kind === 'pass') || null;
const allCamps = w => w.pois.filter(p => p.beyond && p.kind === 'warcamp');
export const campsStanding = w => allCamps(w).filter(p => p.owner === w.invader && !(w.north?.broken || []).includes(p.id));
const gateHeld = w => gateOf(w)?.owner === w.invader;
export const nextSize = w => waveNow(w, (w.north?.wave || 0) + 1).men;
const feeders = (w, n) => (inHomeland(w) ? `${standingHolds(w).length} of ${holds(w).length} holds stand` : campWords(n, campsStanding(w).length));
const campWords = (n, camps) => (camps ? `${camps} war camp${camps === 1 ? ' stands' : 's stand'}: +${camps * row(n).camp}` : 'no war camp stands');

export const clock = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const about = n => roughly(n).toLocaleString('en-GB');

// ---- the men ----

// A northern host of n men: spears, axemen, bows and riders (knights among them from the fourth wave).
export function northUnits(n, wave = 1) {
  const heavy = TYPES.maa ? 'maa' : 'sword', horse = TYPES.knight && wave >= 4 ? 'knight' : TYPES.lightcav ? 'lightcav' : 'cav';
  const out = [];
  let left = Math.round(n);
  const kinds = [[heavy, 0.27, 'Northern axemen'], ['archer', 0.2, 'Northern bows'], [horse, 0.15, 'Northern riders'], ['spear', 1, 'Northern spears']];
  for (const [key, share, name] of kinds) {
    let k = key === 'spear' ? left : Math.min(left, Math.round(n * share));
    left -= k;
    while (k > 0) { const m = Math.min(160, k); out.push(unit(key, m, name)); k -= m; }
  }
  return out;
}

// ---- where a wave goes ----

const isPrize = (w, p) => p.owner !== null && p.owner !== w.invader && p.owner !== w.bandits && p.kind !== 'camp';

// The first place on `from`'s road to Kingsbridge that is not the north's, nor outlaws', nor a free village (and
// that the last wave did not take). Failing that, the nearest such place by road. null: no road to any (the wall is whole).
export function northTarget(w, from, skip = [], ok = () => true) {
  const free = p => isPrize(w, p) && !skip.includes(p.id) && ok(p);
  const t = w.route(from, w.crown).path.find(free);
  if (t && Number.isFinite(w.route(from, t).length)) return t;
  const reach = p => w.route(from, p).length;
  return w.pois.filter(p => free(p) && Number.isFinite(reach(p))).sort((a, b) => reach(a) - reach(b))[0] || null;
}

// ---- the warning: a wave you are told of is a wave you can meet ----

const FOOT = [{ key: 'spear', count: 1 }];
const footStep = (w, winter) => armyStep({ march: w.march, winter }, { side: -1, units: FOOT });
export const seatOf = w => (w.home?.owner === 0 ? w.home : w.pois.find(p => p.owner === 0 && p.kind !== 'camp')) || null;

// The road your host would take from your seat to `to`: through friendly land where there is a way.
export function yourRoad(w, to) {
  const s = seatOf(w);
  if (!s || s === to) return 0;
  const friendly = w.route(s, to, w.friendlyRoad()).length, d = Number.isFinite(friendly) ? friendly : w.route(s, to).length;
  return Number.isFinite(d) ? d : 0;
}

// Seconds a wave stands mustering at `from`, told, before it sets out for `to`: NORTH_WAVES.muster, and more by as much
// as your march from your seat is the longer (yours reckoned in snow, theirs on clear roads). So the wave is at `to`
// no sooner than its own march and your muster allowance, and never before a host mustered in that allowance can be.
export const warning = (w, from, to) => waveTable(w).muster + Math.max(0, yourRoad(w, to) / footStep(w, true) - w.route(from, to).length / footStep(w, false));

// Can your host be at `to` as soon as theirs from `from`? (A friendly road, and no longer than theirs.)
export function inReach(w, from, to) {
  const s = seatOf(w);
  return !!s && (s === to || Number.isFinite(w.route(s, to, w.friendlyRoad()).length)) && yourRoad(w, to) <= w.route(from, to).length;
}

// Where wave n from `from` goes. The first waves (NORTH_WAVES.near) take the rule's place among those in your reach,
// and the one nearest your seat when none is.
export function waveTarget(w, n, from, skip = []) {
  // (past the Gate the north's hosts come for your road home first, while you hold it: specs/V3_6 rules 37 and 38)
  if (inHomeland(w)) { const t = northTarget(w, from, skip); if (t && t === gateOf(w)) return t; }
  if (n > waveTable(w).near) return northTarget(w, from, skip);
  const near = northTarget(w, from, skip, p => inReach(w, from, p));
  if (near) return near;
  return w.pois.filter(p => isPrize(w, p) && !skip.includes(p.id) && Number.isFinite(w.route(from, p).length)).sort((a, b) => yourRoad(w, a) - yourRoad(w, b))[0] || null;
}

// Every road south is shut: the north tears down a mended stretch (works.js) and says so.
function breakThrough(w) {
  const br = w.wall?.breaches?.find(b => b.sealed);
  if (!br) { console.warn('[north] a wave has no road to any place of the realm, and no mended wall to break'); return false; }
  unseal(w, br);
  w.log(`The northern host tears down the new stone above ${br.to.name}: the road is open again.`, 1);
  w.hooks.herald?.({ house: FACTIONS[w.invader], title: 'The wall is breached', text: `With every road shut, the north has torn down the mended wall above ${br.to.name}.` });
  return true;
}

// ---- sieges of yours, and their relief ----

// Your army sitting before p, if one is.
export const besiegerAt = (w, p) => w.armies.find(a => !a.gone && a.side === 0 && a.siege?.p === p.id && !a.retreating && !a.path.length) || null;
// The northern places you are besieging: the Gate first, then the war camps, the longest besieged first.
export const besieged = w => [...new Set(w.armies.filter(a => !a.gone && a.side === 0 && a.siege && !a.retreating)
  .sort((a, b) => (w.byId[b.siege.p].kind === 'pass') - (w.byId[a.siege.p].kind === 'pass') || a.siege.since - b.siege.since)
  .map(a => w.byId[a.siege.p]).filter(p => p.owner === w.invader && ((p.beyond && (p.kind === 'pass' || p.kind === 'warcamp')) || (p.homeland && (p.kind === 'jarldom' || p.kind === 'throne')))))];

// Where a relief of p stands up: the nearest of the war camps and the Gate that you are not besieging, if it is near
// enough to come in time; else null: it comes from beyond p.
function reliefMuster(w, p) {
  const held = besieged(w), step = footStep(w, w.winter);
  // (in the homeland, from a standing hold; with none near enough, out of the snow beyond the place)
  const near = inHomeland(w) ? standingHolds(w) : [...campsStanding(w), gateHeld(w) ? gateOf(w) : null];
  const best = near.filter(q => q && !held.includes(q))
    .map(q => ({ q, secs: w.route(q, p).length / step })).sort((a, b) => a.secs - b.secs)[0];
  return best && best.secs <= NORTH_WAVES.reliefReach ? best.q : null;
}

// A relief host reaching the place you besiege: it falls on your army there (World.arrive). Returns whether it did.
export function breakSiege(w, a, p) {
  const H = w.north?.hosts.find(h => h.army === a.id);
  const mine = H?.relief === p.id && besiegerAt(w, p);
  if (!mine) return false;
  if (!w.encounter) w.ask({ kind: 'field', army: mine, enemy: a, poi: p });   // (a card already up: it asks again next think)
  return true;
}

// ---- a wave ----

// The war camps a wave may muster at, the one with the shortest road to Kingsbridge first (waves take the camps'
// roads in turn); the Gate when none stands.
export function musters(w) {
  const road = p => w.route(p, w.crown).length;
  const held = besieged(w), free = p => p && !held.includes(p);   // (nothing musters inside a siege)
  if (inHomeland(w)) {
    const t = throneOf(w);
    const jarls = standingHolds(w).filter(free).sort((a, b) => road(a) - road(b));
    return [...jarls, ...(t?.owner === w.invader ? [t].filter(free) : [])];
  }
  const camps = campsStanding(w).filter(free).sort((a, b) => road(a) - road(b));
  return camps.length ? camps : [gateHeld(w) ? gateOf(w) : null].filter(free);
}

function jarlName(w) {
  const used = new Set([...w.north.hosts.map(h => h.jarl), ...w.people.filter(p => p.alive && (p.jarlOf || p.heirTo)).map(p => (p.jarlOf ? p.name : `Jarl ${p.name}`))]);
  const free = JARLS.map(n => `Jarl ${n}`).filter(n => !used.has(n));
  return free[Math.floor(w.rand() * free.length)];
}

// One host of a wave, standing up at `at`.
function raiseHost(w, wave, at, target, men, giants = 0, own = null, magic = { frost: 0, shaman: 0 }) {
  const march = w.time + warning(w, at, target);
  const jarl = own?.name || jarlName(w);
  const a = w.spawnArmy(w.invader, [...northUnits(men, wave), ...giantsOrNot(w, giants, wave)], at, `The host of ${jarl}`);
  // (a jarl of his own, with a captain's record: an idle captain of an earlier host keeps his own name)
  // (the northern king does not ride with every jarl, and an idle captain of an earlier host stays behind)
  for (const p of ridersOfArmy(w, a)) alight(w, p);
  let c = own;
  if (!c) {
    c = makeCaptain(w, w.invader);
    rename(c, jarl);
    Object.assign(c, { jarl: true, level: Math.min(5, 1 + Math.floor(wave / 2)) });
  }
  board(w, a, c);
  waveMages(w, a, at, magic, rowNow(w, wave));
  a.wave = wave;
  a.jarl = jarl;
  const H = { wave, army: a.id, jarl, name: a.name, men, giants, frost: magic.frost, shaman: magic.shaman, from: at.id, to: target.id, march, phase: 'muster' };   // (`at`, later: the village it is storming)
  w.north.hosts.push(H);
  return { H, a };
}

// A relief stands a shorter while; one from beyond stands off the road, behind the place it comes to save.
function reliefStands(w, { H, a }, x) {
  H.relief = x.relief;
  H.march = w.time + waveTable(w).relief;
  if (!x.beyond) return;
  H.beyond = true;
  const p = x.to, out = Math.hypot(p.x, p.z) || 1, k = (out + NORTH_WAVES.beyond) / out;
  Object.assign(a, { x: p.x * k, z: p.z * k, at: null, last: p, path: [] });
}

// A war camp's share walks to the muster as its own column, if it can be there in time.
function sendShare(w, camp, host, men, wave, by) {
  const { H, a: army } = host, at = w.byId[H.from];
  const col = w.spawnArmy(w.invader, northUnits(men, wave), camp, `${camp.name.replace(/ War Camp$/, '')} men for ${H.jarl}`, 'column');
  for (const p of ridersOfArmy(w, col)) if (p.kind === 'captain') alight(w, p);
  seatRiders(w, col);
  col.northJoin = H.army;
  const road = w.route(camp, at, w.roadOf(w.invader));
  if (road.path.length && road.length / armyStep(w, col) < by - w.time - 10 && w.order(col, at, w.roadOf(w.invader))) return;
  // (too far to walk in time: they are counted in at the muster)
  army.units.push(...col.units);
  w.removeArmy(col);
}

// A column bound for a muster reaches a northern place: into its host if that still stands there.
export function joinArrive(w, a, p) {
  const host = w.armies.find(x => x.id === a.northJoin && !x.gone);
  a.northJoin = undefined;
  if (host && !host.retreating && dist(host, p) < 60) {
    host.units.push(...a.units);
    host.food = (host.food || 0) + (a.food || 0);
  } else for (const u of a.units) recruit(p.garrison, u.key, u.count, u.name);
  w.removeArmy(a);
}

// Tells of the next wave and stands it up. Returns the hosts raised.
export function musterWave(w) {
  const N = w.north, n = N.wave + 1, camps = inHomeland(w) ? [] : campsStanding(w);
  const { men: total, giants, frost, shaman } = waveNow(w, n), gap = waveTable(w).gap;
  const at = musters(w), sieges = besieged(w);
  if (!total || (!at.length && !sieges.length)) { console.warn(`[north] wave ${n} has no men or nowhere to muster`); N.next = Math.max(N.next, w.time) + gap; return []; }
  const parts = total > NORTH_WAVES.hostMax ? 2 : 1;
  // No two hosts for one place: none bound for, or at, a place an earlier wave is still on (a field holds two sides
  // of about 1,200, not three or four).
  const busy = N.hosts.flatMap(H => [H.to, H.at].filter(Boolean));
  const skip = [...N.took, ...busy];
  const plan = [];
  for (let i = 0; i < parts; i++) {
    // A wave that musters while you besiege the Gate or a war camp marches on your besiegers first.
    const p = sieges[i];
    if (p) {
      const near = reliefMuster(w, p);
      plan.push({ from: near || p, to: p, relief: p.id, beyond: !near });
      skip.push(p.id);
      continue;
    }
    if (!at.length) continue;
    // A jarl you sold back marches on the place you held him, from his own hold (rule 33).
    const V = i === 0 && N.vengeance, vfrom = V && w.byId[V.from], vto = V && w.byId[V.to], vjarl = V && w.people.find(p => p.pid === V.pid && p.alive && !p.hold);
    if (vjarl && at.includes(vfrom) && vto.owner !== w.invader && Number.isFinite(w.route(vfrom, vto).length)) {
      plan.push({ from: vfrom, to: vto, jarl: vjarl });
      skip.push(vto.id);
      N.vengeance = null;
      continue;
    }
    const from = at[(n - 1 + i) % at.length];
    let to = waveTarget(w, n, from, skip);
    if (!to && breakThrough(w)) to = waveTarget(w, n, from, skip);
    // (the last wave's taking left aside only when there is nothing else)
    to ||= waveTarget(w, n, from, [...busy, ...plan.map(x => x.to.id)]) || waveTarget(w, n, from, plan.map(x => x.to.id)) || waveTarget(w, n, from);
    if (!to) continue;
    plan.push({ from, to });
    skip.push(to.id);
  }
  if (!plan.length) { console.warn(`[north] wave ${n} found no place to march on`); N.next = Math.max(N.next, w.time) + gap; return []; }
  N.wave = n;
  N.next = Math.max(N.next, w.time) + gap;
  N.took = [];
  // The camps' shares not mustering in place walk to the nearer muster.
  const split = plan.length > 1 ? [Math.ceil(total / 2), Math.floor(total / 2)] : [total];
  // (a besieged camp's share is counted in at the muster, and so is all of a wave that comes from beyond)
  const bound = plan.map((x, i) => i).filter(i => !plan[i].beyond);
  const walking = bound.length ? camps.filter(c => !sieges.includes(c) && !plan.some(x => x.from === c)) : [];
  const raised = plan.map((x, i) => {
    const away = walking.filter((c, k) => bound[k % bound.length] === i).length * rowNow(w, n).camp || 0;
    // (giants dealt alternately between two hosts, the first taking the odd one)
    const share = k => (plan.length > 1 ? Math.floor((k + (i ? 0 : 1)) / 2) : k);
    const R = raiseHost(w, n, x.from, x.to, split[i] - away, share(giants), x.jarl, { frost: share(frost), shaman: share(shaman) });
    R.H.men = split[i];
    if (x.relief) reliefStands(w, R, x);
    return R;
  });
  walking.forEach((c, k) => { const R = raised[bound[k % bound.length]]; sendShare(w, c, R, row(n).camp, n, R.H.march); });
  announce(w, n, raised.map(r => r.H), total);
  return raised.map(r => r.H);
}

// "8 minutes", for a time said in words.
export const inMins = s => (s < 60 ? 'under a minute' : `${Math.round(s / 60)} minute${Math.round(s / 60) === 1 ? '' : 's'}`);
// Seconds of road still to go for an army, or from `from` to `to` for one that has not set out.
function roadSecs(w, army, from, to) {
  if (!army.path.length) return w.route(from, to).length / armyStep(w, army);
  let d = 0, x = army.x, z = army.z;
  for (const p of army.path) { d += Math.hypot(p.x - x, p.z - z); x = p.x; z = p.z; }
  return d / armyStep(w, army);
}

function announce(w, n, hosts, total) {
  const home = inHomeland(w), thin = feeders(w, n), G = H => extraWords(H);
  const h = FACTIONS[w.invader], T = H => w.byId[H.to].name, M = H => (H.beyond ? `beyond ${T(H)}` : `at ${w.byId[H.from].name}`);
  const army = H => w.armies.find(a => a.id === H.army);
  const leg = H => (H.beyond ? NORTH_WAVES.beyond / armyStep(w, army(H)) : roadSecs(w, army(H), w.byId[H.from], w.byId[H.to]));
  const line = H => (H.relief ? `${H.jarl} marches to break the siege of ${T(H)}: about ${about(H.men)} men${G(H)}, setting out in ${inMins(H.march - w.time)} and there about ${inMins(leg(H))} later`
    : `The host of ${H.jarl}, about ${about(H.men)}${G(H)}, sets out in ${inMins(H.march - w.time)} for ${T(H)}, and reaches it about ${inMins(leg(H))} later`);
  const say = H => (H.relief ? `${H.jarl} gathers about ${about(H.men)} men${G(H)} ${M(H)} and marches to break the siege of ${T(H)}. They set out in ${inMins(H.march - w.time)} and fall on your army about ${inMins(leg(H))} later.`
    : `${H.jarl} gathers about ${about(H.men)} men${G(H)} ${M(H)}. They set out in ${inMins(H.march - w.time)} and reach ${T(H)} about ${inMins(leg(H))} later.`);
  const title = hosts.length === 1 && hosts[0].relief ? `Wave ${n}: ${hosts[0].jarl} marches to break the siege of ${T(hosts[0])}`
    : hosts.length > 1 ? `Wave ${n}: two hosts muster` : `Wave ${n}: the host of ${hosts[0].jarl}`;
  w.meet(w.invader);
  w.log(`Wave ${n}. ${hosts.map(line).join('. ')}. (${thin}.)`, 1);
  w.chron(`${hosts.map(H => (H.relief ? `${H.jarl} gathered a northern host to break the siege of ${T(H)}` : `${H.jarl} gathered a northern host ${M(H)} to march on ${T(H)}`)).join('; ')}.`);
  w.hooks.herald?.({ house: h, title,
    text: `${hosts.map(say).join(' ')} ${thin[0].toUpperCase()}${thin.slice(1)}${home ? '' : ` of the ${about(total)}`}. ${hosts.some(H => H.relief) ? 'Beat the relief and hold your siege, or draw off.' : `Meet them on the road or at the walls, or take a ${home ? 'jarl’s hold' : 'war camp'} to thin the hosts that follow.`}` });
  w.hooks.sound?.('horn'); // audio: a northern wave musters
}

// The village whose walls the host is at now (its target, or one of yours that stood in its way), if any.
const atTheWalls = (w, H) => w.pois.find(p => p.town?.attackers.some(g => g.house === w.invader && g.name === H.name && !g.leaving)) || null;

// A place that was not its target, taken on the way (World.tookBy): the host leaves a few men there and goes on
// to what it said it would take. Returns whether it was so.
export function passOn(w, a, p) {
  const H = a.wave && w.north?.hosts.find(h => h.army === a.id);
  if (!H || H.to === p.id) return false;
  p.garrison = takeUnits(a.units, power(a.units) * 0.08);
  a.at = a.last = p;
  a.path = [];
  w.log(`${H.name} takes ${p.name} in its way, and goes on for ${w.byId[H.to].name}.`, 1);
  return true;
}

function endHost(w, H, how) {
  const N = w.north;
  N.hosts = N.hosts.filter(x => x !== H);
  N.past.push({ wave: H.wave, jarl: H.jarl, men: H.men, to: w.byId[H.to].name, how });
  if (N.past.length > 24) N.past.shift();
}

function marchOut(w, H, a) {
  let T = w.byId[H.to];
  if (H.beyond && H.relief) {   // (from beyond: straight down on the place)
    Object.assign(a, { mode: 'march', path: [T], target: T });
    H.phase = 'march';
    w.log(`${H.name}, about ${about(headcount(a.units))}, comes down on your siege of ${T.name}.`, 1);
    return;
  }
  a.mode = T.owner === 0 ? 'siege' : 'march';   // (before your walls it sits down and besieges, as a house's host does)
  if (!w.order(a, T) && !(breakThrough(w) && w.order(a, T))) {
    if (!retarget(w, H, a) || !w.order(a, w.byId[H.to])) { console.warn(`[north] ${H.name} has no road to ${T.name}`); return; }
    T = w.byId[H.to];
  }
  H.phase = 'march';
  w.log(H.relief ? `${H.name}, about ${about(headcount(a.units))}, marches to break the siege of ${T.name}.` : `${H.name}, about ${about(headcount(a.units))}, marches on ${T.name}.`, 1);
}

// The target has fallen to the north already (or, `why`, a relief's siege is over): the host takes the next, and says so.
function retarget(w, H, a, why = '') {
  const from = a.at || a.last;
  const next = waveTarget(w, H.wave, from, [H.to, ...w.north.hosts.filter(x => x !== H).flatMap(x => [x.to, x.at].filter(Boolean))]) || waveTarget(w, H.wave, from, [H.to]);
  if (!next) return false;
  const was = w.byId[H.to].name;
  H.to = next.id;
  // (still mustering: the new target gets its full warning)
  if (H.phase === 'muster') H.march = Math.max(H.march, w.time + warning(w, from, next));
  const when = H.phase === 'muster' ? `, and sets out in ${inMins(H.march - w.time)}` : '';
  w.log(`${why || `${was} has fallen already`}: ${H.name} turns for ${next.name}${when}.`, 1);
  if (H.phase === 'march') { a.mode = next.owner === 0 ? 'siege' : 'march'; w.order(a, next); }
  return true;
}

function tickHosts(w) {
  for (const H of [...w.north.hosts]) {
    const a = w.armies.find(x => x.id === H.army && !x.gone), T = w.byId[H.to];
    // The siege it came to break is over: on it goes, to a place of the realm.
    if (H.relief && a && !a.retreating && !a.halted && !besiegerAt(w, T)) {
      const over = H.relief;
      delete H.relief;
      if (!retarget(w, H, a, `The siege of ${w.byId[over].name} is over`)) H.relief = over;
      continue;
    }
    if (H.phase === 'muster') {
      if (!a || a.retreating) endHost(w, H, 'broken before it marched');
      else if (!H.relief && T.owner === w.invader && retarget(w, H, a)) continue;
      else if (w.time >= H.march && !a.halted) marchOut(w, H, a);
      continue;
    }
    if (a && !a.retreating) {
      H.phase = 'march';
      if (a.halted) continue;
      if (!H.relief && T.owner === w.invader && a.at !== T) retarget(w, H, a);
      else if (!a.path.length) {   // stopped short (a fight on the road put off, a road shut): on it goes
        if (a.at === T) w.arrive(a, T, a.last); else w.order(a, T);
      }
      continue;
    }
    const at = !a && atTheWalls(w, H);
    if (at) { H.phase = 'fight'; H.at = at.id; continue; }
    const stopped = H.at && H.at !== H.to ? ` at ${w.byId[H.at].name}` : '';
    endHost(w, H, H.relief ? `beaten off ${T.name}` : T.owner === w.invader ? `took ${T.name}` : `beaten back${stopped}`);
  }
}

// ---- the Gate ----

// The Gate keeps its guard: made good while no enemy stands at it or sits before it.
export function guardGate(w) {
  const G = gateOf(w);
  if (!G || G.owner !== w.invader || G.siegeFood !== undefined || G.town) return;
  if (w.armies.some(a => !a.gone && !a.wagon && a.side !== w.invader && dist(a, G) < 60)) return;
  const short = NORTH_WAVES.gateFloor - headcount(G.garrison);
  if (short > 0) for (const u of northUnits(short, w.north.wave)) recruit(G.garrison, u.key, u.count, 'Gate guard');
}

// ---- war camps ----

// The camps' guards as the wall falls, by the table.
export function guardCamps(w) {
  for (const c of allCamps(w)) c.garrison = northUnits(NORTH_WAVES.campGuard);
}

// A war camp lost to anyone is gone from every later wave, whoever holds it after.
export function campTaken(w, p, owner) {
  if (inv(w) === null || !w.north || !p.beyond || inHomeland(w)) return;
  if (owner === w.invader) { w.north.took.push(p.id); return; }
  if (p.kind === 'warcamp' && !w.north.broken.includes(p.id)) {
    const n = w.north.wave + 1, before = waveNow(w, n).men + row(n).camp;   // (p is already out of its hands)
    w.north.broken.push(p.id);
    const left = campsStanding(w).length;
    w.log(`${p.name} is broken: no more men come from it. The next wave will be about ${about(nextSize(w))}, not ${about(before)} (${campWords(n, left)}).`, 1);
    w.chron(`${p.name} was broken, and the north's next host was the weaker for it.`);
  }
  if (p.kind === 'pass') w.log(`${p.name} is taken: no more men come through it.`, 1);
}

// What a war camp's or the Gate's own card says of the waves.
export function northNote(w, p) {
  if (inv(w) === null || !w.north) return '';
  if (p.homeland || (p.kind === 'pass' && inHomeland(w))) return homelandNote(w, p);
  if (!p.beyond || (p.kind !== 'warcamp' && p.kind !== 'pass')) return '';
  const n = w.north.wave + 1;
  if (p.kind === 'warcamp') return campsStanding(w).includes(p) ? `Sends ${row(n).camp} men to wave ${n}. Take it and its men are gone from every wave after. A wave that musters while you besiege it marches on your army.` : 'Broken: it sends no more men.';
  return p.owner === w.invader ? `Sends ${row(n).gate} men to wave ${n}, and keeps a guard of ${NORTH_WAVES.gateFloor} at home. Stores for a ${NORTH_WAVES.gateStores / 60}-minute siege; a wave that musters while you besiege it marches on your army. Break every war camp and take it to march into Norrhold.${extraWords(magesAt(w, p), ' Its own: ') ? `${extraWords(magesAt(w, p), ' Its own: ')} on its walls.` : ''} Beyond it: Norrhold’s own land, unseen.` : 'The Gate is out of their hands: no more men come through it.';
}

// Every war camp broken and the Gate out of its hands: the realm's side of the wall is free, and the way into Norrhold
// opens (homeland.js openHomeland). In the homeland, the Winter Throne out of its hands: the north goes home, and what
// it held is free (checkEnd then names you the winner). Returns whether the war ended or turned.
export function northFalls(w) {
  if (inv(w) === null || !w.north) return false;
  if (!inHomeland(w)) {
    const gate = gateOf(w);
    if (!gate || gate.owner === w.invader || allCamps(w).some(c => !w.north.broken.includes(c.id))) return false;
    openHomeland(w);
    return true;
  }
  const t = throneOf(w);
  if (!t || t.owner === w.invader) return false;
  const held = w.pois.filter(p => p.owner === w.invader), armies = w.armies.filter(a => !a.gone && a.side === w.invader);
  if (!held.length && !armies.length) return false;
  for (const p of held) { p.owner = null; p.garrison = []; delete p.seat; }
  sweepCaptives(w);   // (the north's prisons empty)
  for (const a of armies) w.removeArmy(a);
  w.north.hosts = [];
  w.log('The Winter Throne has fallen: the jarls’ men go home to their halls.', 1);
  return true;
}

// ---- between waves ----

// Winter: the north raids hardest in the snow. Each winter is announced; while it lasts, bands of war dogs and javelin
// men come out of a standing war camp at your nearer places.
function winterRaids(w) {
  const N = w.north, R = NORTH_WAVES.raid;
  if (!w.winter) return;
  const year = Math.floor(w.time / 1200);
  if (N.winterYear !== year) {
    N.winterYear = year;
    N.raidAt = w.time + 30;
    w.log('Winter has come. The north raids hardest in the snow.', 1);
    w.chron('Winter came, and the north raided in the snow.');
    w.hooks.herald?.({ house: FACTIONS[w.invader], title: 'Winter', text: 'Snow lies on the roads and every army marches slower. Norrhold loves the cold: its war dogs and javelin men will come raiding out of the camps until the thaw.' + (winterNow() === 'hard' && w.time >= YEAR_LEN ? ' Your fields rest until spring.' : '') });
  }
  if (w.time < (N.raidAt ?? Infinity)) return;
  N.raidAt = w.time + R.every[0] + w.rand() * (R.every[1] - R.every[0]);
  const marks = from => w.pois.filter(q => q.owner === 0 && w.route(from, q).length < 1400);
  const held = besieged(w), o = [...campsStanding(w), ...w.pois.filter(p => p.owner === w.invader && p.kind !== 'pass' && p.kind !== 'warcamp')]
    .filter(p => !held.includes(p)).map(p => ({ p, marks: marks(p) })).filter(o => o.marks.length)[0];
  if (!o) return;
  const mark = o.marks[Math.floor(w.rand() * o.marks.length)];
  const n = R.men[Math.min(Math.max(1, N.wave), R.men.length) - 1], dogs = Math.round(n * 0.4);
  const a = w.spawnArmy(w.invader, [unit(TYPES.wardog ? 'wardog' : 'lightcav', dogs, 'War dogs'), unit(TYPES.javelin ? 'javelin' : 'archer', n - dogs, 'Northern javelin men')], o.p, 'Winter raiders', 'raid');
  if (!w.order(a, mark)) { w.removeArmy(a); return; }
  w.log(`Winter raiders from ${o.p.name} are coming for ${mark.name}: about ${about(n)} dogs and men.`, 1);
}

// ---- before the crowning ----

// The Duke's one winter warband: over the old wall at the northernmost place of the realm, whoever holds it.
export function tickWarband(w) {
  const B = NORTH_WAVES.warband;
  if (w.part !== 1 || w.bandits === undefined) return;
  if (!w.warband) {
    if (w.rank !== 'Duke' || !w.winter) return;
    const p = w.pois.filter(p => !p.beyond && p.kind !== 'camp').sort((a, b) => a.z - b.z)[0];
    if (!p) return;
    const men = Math.round((B.men[0] + w.rand() * (B.men[1] - B.men[0])) / 10) * 10;
    w.warband = { to: p.id, at: w.time + B.warn, men };
    const who = p.owner === 0 ? 'yours' : p.owner === null ? 'a free place' : `held by ${FACTIONS[p.owner].name}`;
    w.log(`Northmen are seen on the old wall: a warband of about ${about(men)} will come over it at ${p.name} (${who}) within two minutes.`, 1);
    w.chron(`A winter warband of the north came over the old wall at ${p.name}.`);
    w.hooks.herald?.({ title: 'Northmen at the old wall', text: `A winter warband of about ${about(men)} men is coming over the wall at ${p.name} (${who}). They will be there within two minutes. A shaman walks with them: the north has magic, and has had it longer than we have. This is only a warband: what lies behind it is not yet known.` });
    return;
  }
  const W = w.warband;
  if (W.sent || w.time < W.at) return;
  W.sent = true;
  const p = w.byId[W.to], out = Math.hypot(p.x, p.z) || 1;
  const a = w.spawnArmy(w.bandits, northUnits(W.men), p, 'The northern warband', 'raid');
  board(w, a, makeNorthMage(w, 'shaman', HOMELAND.warbandShaman, p, w.bandits));   // (the first sight of northern magic: rule 24)
  const wall = w.wall?.points?.length ? [...w.wall.points].sort((q, r) => dist(q, p) - dist(r, p))[0] : { x: p.x * (out + 90) / out, z: p.z * (out + 90) / out };
  Object.assign(a, { x: wall.x, z: wall.z, at: null, last: p, path: [p], target: p, northern: true });
}

// ---- time ----

export function tickNorth(w, dt) {
  if (w.part !== 2) { tickWarband(w); return; }
  if (inv(w) === null || !FACTIONS[w.invader]?.alive) return;
  const N = w.north ||= newNorth(w);
  N.think = (N.think || 0) - dt;
  if (N.think > 0) return;
  N.think = 1;
  if (northFalls(w)) { w.checkEnd(); return; }
  if (!inHomeland(w)) for (const c of allCamps(w)) if (c.owner !== w.invader) campTaken(w, c, c.owner);
  // (past the Gate it is your road home: if the north takes it back, the host that took it is its guard, and no more)
  if (inHomeland(w)) tickHomeland(w);
  else guardGate(w);
  tickHosts(w);
  // (a wave still storming does not hold back the next: the schedule rises by itself)
  if (w.time >= N.next && (inHomeland(w) ? musters(w).length || besieged(w).length : gateHeld(w) || campsStanding(w).length)) musterWave(w);
  winterRaids(w);
}

// ---- what to say ----

// The waves now afoot, each with its time: { H, army, to, secs, mustering, men, text }. `secs` is until it sets out
// while it musters, until it reaches its target after.
export function waveHosts(w) {
  if (inv(w) === null || !w.north) return [];
  return w.north.hosts.map(H => {
    const army = w.armies.find(x => x.id === H.army && !x.gone) || null, to = w.byId[H.to], mustering = H.phase === 'muster';
    const men = mustering ? H.men : army ? headcount(army.units) : H.men;
    const secs = mustering ? H.march - w.time : army?.path.length ? roadSecs(w, army, army, to) : 0;
    const walls = H.phase === 'fight' ? w.byId[H.at]?.name || to.name : '';
    // (what still marches with it: its giants, and its wizards and shamans)
    const g = extraWords(army ? { ...magesAt(w, army), giants: army.units.reduce((n, u) => n + (TYPES[u.key]?.giant ? u.count : 0), 0) } : H);
    const text = H.relief ? `${H.jarl}, about ${about(men)}${g}, ${mustering ? `sets out in ${clock(secs)} to break the siege of ${to.name}` : army?.path.length ? `reaches your siege of ${to.name} in about ${inMins(secs)}` : `falls on your siege of ${to.name}`}`
      : mustering ? `${H.jarl}, about ${about(men)}${g}, sets out in ${clock(secs)} for ${to.name}`
      : walls ? `${H.jarl} is at the walls of ${walls}`
        : `${H.jarl}, about ${about(men)}${g}, reaches ${to.name} in about ${inMins(secs)}`;
    return { H, army, to, secs, mustering, men, text };
  });
}

// "3 camps stand: +300", for the wave to come.
export function nextWords(w) {
  if (inv(w) === null || !w.north) return '';
  const n = w.north.wave + 1, now = waveNow(w, n), total = now.men;
  if (!total) return '';
  return `Wave ${n} musters in ${clock(w.north.next - w.time)}: about ${about(total)}${extraWords(now)} (${feeders(w, n)})`;
}

// The goal line: the waves afoot (or the one to come) and the war camps.
export function waveLine(w) {
  if (inv(w) === null || !w.north) return '';
  const hosts = waveHosts(w), camps = inHomeland(w) ? homelandLine(w) : `War camps: ${campsStanding(w).length} of ${allCamps(w).length} standing.`;
  if (!hosts.length) return `${nextWords(w) || 'No more waves can come'}. ${camps}`;
  return `Wave ${hosts[0].H.wave}: ${hosts.map(x => x.text).join('; ')}. ${camps}`;
}
