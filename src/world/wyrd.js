// Wyrdstone and the Academy (specs/V3_1_WYRDSTONE_AND_ACADEMY.md). The stone lies in a few places (wyrdmap.js puts it
// there); a lode is dug by a Wyrdstone pit beside its outcrop (economy.js wyrdpit), from the rank of Count,
// carried to the village's store like any good, and counted into one store for the whole side (w.wyrd[side]). It is spent on two things only: founding the Academy and training each mage.
// The same rules for every side. The numbers are all in WYRD_T.
import { tickSpellbook, choiceWords } from './spellbook.js';
import { WYRD_T, placeLodes } from './wyrdmap.js';
import { rankOfSide } from './charters.js';
import { keepLevel, KEEP_RAISE, BUILDINGS } from '../economy.js';
import { held } from './people.js';
import { makeMage, tickMages, mageWord, mageLevel } from './mages.js';
import { studiesAt, whereIs } from './schools.js';

export { WYRD_T, placeLodes };

const ORDER = ['Reeve', 'Lord', 'Count', 'Duke', 'King'];
export const reached = (w, side, rank) => ORDER.indexOf(rankOfSide(w, side)) >= ORDER.indexOf(rank);
// Bandits and the north dig nothing, found nothing and train nobody.
export const lordly = (w, side) => { const H = side === null || side === undefined ? null : w.houses[side]; return !!H && !H.bandit && !H.invader; };
export const digs = (w, side) => lordly(w, side) && reached(w, side, WYRD_T.digRank);
export const wyrdOf = (w, side) => w.wyrd?.[side] || 0;
export const lodes = w => w.pois.filter(p => p.wyrd);

const joined = list => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0] || '');

// Who holds a lode, as far as you have seen (the same fog as the map).
export function holderWord(w, p) {
  const owner = p.visible ? p.owner : p.seen ? p.known?.owner : undefined;
  return owner === 0 ? 'yours' : owner === null ? 'free' : owner === undefined ? 'unexplored'
    : owner === w.bandits ? 'outlaws' : w.houses[owner]?.name || 'unknown';
}
// Every lode by name, yours first (the Count herald, the top bar), or those not yours first (the Academy's rule).
export function lodeList(w, { notMineFirst = false, side = 0 } = {}) {
  const own = p => (p.owner === side ? 1 : 0), dir = notMineFirst ? 1 : -1;
  return [...lodes(w)].sort((a, b) => dir * (own(a) - own(b)));
}
export const lodeLine = w => lodeList(w).map(p => `${p.name} (${holderWord(w, p)})`).join(', ');

// The line on a lode's place card, in the viewer's words.
export function lodeCard(w, p) {
  if (!reached(w, 0, WYRD_T.digRank)) return 'Wyrdstone. The people here turn up a pale stone that hums when it is struck. Nobody has found a use for it.';
  const owner = p.visible ? p.owner : p.seen ? p.known?.owner : undefined;
  const who = owner === 0 ? 'Held by you' : owner === null ? 'Held by nobody' : owner === undefined ? 'Nobody of yours has seen who holds it' : `Held by ${owner === w.bandits ? 'outlaws' : w.houses[owner]?.name}`;
  return `Wyrdstone. ${who}. From the rank of ${WYRD_T.digRank} a Wyrdstone pit built beside the outcrop digs it, as a mine digs iron, far more slowly.`
    + (p.owner === 0 ? ' Enter the village and build one (the Gather tab).' : '');
}

// ---- digging ----

// The world's five-second tick: what a lode's pit has dug and carried to the store is counted into its holder's one
// store (yours, or anyone's holding), and the first lode to come into sight is told of.
export function tickWyrd(w) {
  for (const p of lodes(w)) {
    if (p.town?.hostile || !digs(w, p.owner)) continue;
    const stock = townOf(p) ? p.town.stock : holdingOf(p)?.stock;
    const n = Math.floor((stock?.wyrd || 0) + 1e-6);
    if (n <= 0) continue;
    stock.wyrd -= n;
    (w.wyrd ||= {})[p.owner] = wyrdOf(w, p.owner) + n;
    (w.wyrdTally ||= {})[p.owner] = (w.wyrdTally[p.owner] || 0) + n;   // (all ever dug, for checks and the simulator)
  }
  if (!w.wyrdSeen) {
    const p = lodes(w).find(q => q.seen);
    if (p) {
      w.wyrdSeen = true;
      w.log(`Your riders speak of ${p.name}, where the people turn up a pale stone that hums. Nobody has found a use for it.`);
    }
  }
}

// From Count a scholar names the stone and the places, once (after the rank's own herald, in the same tick).
export function wyrdNews(w) {
  if (w.wyrdTold || !reached(w, 0, WYRD_T.digRank) || !lodes(w).length) return;
  w.wyrdTold = true;
  w.wyrdSeen = true;
  const names = joined(lodeList(w).map(p => p.name));
  const later = reached(w, 0, WYRD_T.academyRank) ? 'The Academy is a duke\'s to raise, in a seat grown into a city.' : 'The Academy itself waits until you are a duke.';
  w.hooks.herald?.({ house: w.houses[0], title: 'The humming stone', text: `A scholar has come to your court. The pale stone at ${names} is wyrdstone, she says, and with it a great city can raise an Academy and make mages. To have it, take one of those places, enter it and build a Wyrdstone pit beside the pale stone (the Gather tab): your people dig it and carry it to the store. ${later}` });
  w.chron('A scholar told you what wyrdstone is.');
}

// ---- cities ----

// A place as it is run: your village's town, or the numbers of anyone else's (a place being stormed is still its
// owner's: the numbers it was laid out from).
const townOf = p => (p.town && !p.town.hostile ? p.town : null);
const holdingOf = p => (p.town ? p.town.hostile?.eco || null : p.eco || null);
export const popOf = p => (townOf(p) ? p.town.population : p.town?.hostile ? p.town.hostile.pop : p.eco?.pop) || 0;

// A real city: the castle keep. Yours by its keep's level. Anyone else's by the castle keep its lord paid for (the same
// price as yours: houseKeeps), or a level that already says so.
export function isCity(p) {
  const t = townOf(p);
  if (t) return keepLevel(t) >= WYRD_T.cityLevel;
  const e = holdingOf(p);
  return !!e && ((e.keepBought || 0) >= WYRD_T.cityLevel - 3 || (e.level || 0) >= WYRD_T.cityLevel);
}

// Everyone living with magic who is the side's, whatever their kind (a mage raised to lord keeps it); the north's aside.
// One held by someone else (people.js held) frees their place in the count meanwhile.
export const magesOf = (w, side) => w.people.filter(m => m.alive && m.magic && !m.magic.north && m.side === side && held(w, m) === null);
export const mageCount = (w, side) => magesOf(w, side).length;

// ---- the Academy ----

export const seatOf = (w, side) => (side === 0 ? w.home : w.houses[side]?.seat) || null;
const holdsAcademy = p => (p.town ? p.town.buildings.some(b => b.kind === 'academy' && b.state !== 'ruined') : (p.eco?.buildings?.academy || 0) > 0);
// Standing or building, anywhere of the side's.
export const academiesOf = (w, side) => w.pois.filter(p => p.owner === side && holdsAcademy(p));

// Finished and able to teach (a house's takes as long to raise as yours: p.academy.ready).
export function academyStands(w, p) {
  const t = townOf(p);
  if (t) return t.buildings.some(b => b.kind === 'academy' && b.state === 'active');
  if (p.town) return false;   // being fought over: nothing is taught
  return (p.eco?.buildings?.academy || 0) > 0 && (p.academy?.ready || 0) <= w.time;
}

// Why side may not lay an Academy's first stone at p, or null: the first thing it lacks (town.greatRule; the steward).
export function academyRule(w, p, side) {
  if (!lordly(w, side)) return 'Not your village';
  if (!reached(w, side, WYRD_T.academyRank)) return `From the rank of ${WYRD_T.academyRank}`;
  if (p !== seatOf(w, side)) return 'Only in your seat';
  if (!isCity(p)) return 'Your seat must be a city first (a castle keep)';
  if (academiesOf(w, side).length) return 'Your realm has its Academy';
  const have = wyrdOf(w, side);
  if (have < WYRD_T.academyWyrd) return `Needs ${WYRD_T.academyWyrd} wyrdstone (you have ${have}). It lies at ${lodeList(w, { notMineFirst: true, side }).slice(0, 3).map(q => q.name).join(', ') || 'no place on this map'}`;
  return null;
}

export function spendWyrd(w, side, n) {
  (w.wyrd ||= {})[side] = Math.max(0, wyrdOf(w, side) - n);
}

// The Academy's own record, kept on the place (so it is the same for a village of yours and anyone's holding): whose
// it is and the training in hand.
export function academyState(p) {
  if (!p.academy) p.academy = { side: p.owner, left: null };
  return p.academy;
}

export function academyDone(w, p) {
  Object.assign(academyState(p), { side: p.owner, left: null });
  w.hooks.sound?.('bells'); // audio
  w.log(`The Academy at ${p.name} is finished.`);
  w.chron(`The Academy at ${p.name} opened its doors.`);
  w.hooks.herald?.({ house: w.houses[0], title: `An Academy at ${p.name}`, text: `Its doors are open. Every stone of wyrdstone and ${WYRD_T.mageGold} gold sent to it buys a mage when you choose to train one (open the Academy): a villager of ${p.name} who walks out with a name.` });
}

// ---- training ----

// How a mage is made (mages.js makeMage: one villager of the place, and the new person with p.magic, or null). A check may
// put another in its place; with none, no training starts and the Academy says so.
export const MAGE_MAKER = { make: makeMage };

// Why no training can start at p now, or null.
export function trainWhy(w, p) {
  const side = p.owner;
  if (!MAGE_MAKER.make) return 'No masters to teach';
  if (!academyStands(w, p)) return 'The Academy is not finished';
  if ((p.academy?.left ?? null) !== null) return 'One is in training';
  if (wyrdOf(w, side) < WYRD_T.mageWyrd) return 'Waiting for wyrdstone';
  if (w.houses[side].gold < WYRD_T.mageGold) return 'Waiting for gold';
  if (popOf(p) < WYRD_T.minFolk) return 'No villager to spare';
  return null;
}

// The world's five-second tick, every side's Academy the same.
export function tickAcademies(w, dt) {
  for (const p of w.pois) {
    const A = p.academy;
    if (A && A.side !== p.owner) {
      if ((A.left ?? null) !== null && A.side === 0) w.log(`The training at ${p.name} is lost with the place: the stone and the gold are gone.`, 1);
      Object.assign(A, { side: p.owner, left: null });
    }
    if (p.town?.hostile) continue;   // (being fought over: it waits)
    if (!academyStands(w, p)) {
      if (A && (A.left ?? null) !== null) { A.left = null; if (p.owner === 0) w.log(`The Academy at ${p.name} is gone, and the training with it.`, 1); }
      continue;
    }
    if (!lordly(w, p.owner)) continue;
    const S = academyState(p);
    if ((S.left ?? null) !== null) {
      S.left -= dt;
      if (S.left > 1e-6) continue;
      S.left = null;
      const m = MAGE_MAKER.make?.(w, p, p.owner);
      if (m) firstMage(w, p.owner, m, p);
      else { console.warn(`[wyrd] the training at ${p.name} ended with nobody to spare: it waits`); S.left = 1; continue; }
    }
    // (a house presses the button the moment it can; yours waits until you do)
    if (p.owner !== 0) startTraining(w, p);
  }
  tickMages(w, dt, q => academyStands(w, q), (m, q) => studiesAt(w, m, q));
  tickSpellbook(w);   // picks, forms and the path (spellbook.js)
}

// The one way a training starts: your button, and every house's.
export function startTraining(w, p) {
  const why = trainWhy(w, p);
  if (why) return { ok: false, why };
  spendWyrd(w, p.owner, WYRD_T.mageWyrd);
  w.houses[p.owner].gold -= WYRD_T.mageGold;
  academyState(p).left = WYRD_T.mageTime;
  return { ok: true };
}

// What the Academy's panel says.
export function academyView(w, p) {
  const side = p.owner, S = academyState(p), busy = (S.left ?? null) !== null;
  return {
    count: mageCount(w, side),
    wyrd: wyrdOf(w, side),
    // (the tick is every five seconds: the clock shown runs between them)
    left: busy ? Math.max(0, S.left - Math.max(0, 5 - (w.ecoClock || 0))) : null,
    why: busy ? null : trainWhy(w, p),
  };
}

// Every mage a side has, of any school, held or away included: what the Academy lists. Highest level first.
export function mageList(w, side) {
  return w.people.filter(m => m.alive && !m.gone && m.magic && !m.magic.north && m.side === side)
    .sort((a, b) => mageLevel(b) - mageLevel(a) || a.pid - b.pid)
    .map(m => ({ pid: m.pid, name: m.name, word: mageWord(m), level: mageLevel(m), where: whereIs(w, m), choose: choiceWords(w, m) }));
}

// ---- the first mage ----

// Once a side, never again after a load. Yours is the big event; a house's is a herald to you.
export function firstMage(w, side, m, p) {
  w.firstMage ||= {};
  if (w.firstMage[side]) return false;
  w.firstMage[side] = { at: Math.round(w.time), pid: m.pid };
  const H = w.houses[side];
  if (side !== 0) {
    w.hooks.herald?.({ house: H, title: `${H.name} has a mage`, text: `${m.name}, a villager of ${p.name}, walked out of their Academy today. Their hosts will have a mage in them.` });
    return true;
  }
  const [sub, pos, obj, self, was] = m.sex === 'f' ? ['she', 'her', 'her', 'herself', 'was'] : m.sex === 'm' ? ['he', 'his', 'him', 'himself', 'was'] : ['they', 'their', 'them', 'themselves', 'were'];
  const realm = H.name === 'Your house' ? 'your house' : H.name;
  w.hooks.sound?.('bells'); // audio
  // (`card`: yours has a card of its own, ui/moments.js)
  w.hooks.herald?.({ card: 'first-mage', house: H, person: m, title: `The first mage of ${realm}`, text: `${m.name} walks out of the Academy at ${p.name} with a light between ${pos} hands. Until today ${sub} ${was} a villager of ${p.name}. Every house in the realm will hear of it by the week's end.<br><br>Take ${obj} into a host from the Muster. In battle ${sub} ${sub === 'they' ? 'fight' : 'fights'} by ${self}: you need press nothing. ${sub[0].toUpperCase() + sub.slice(1)} ${sub === 'they' ? 'start' : 'starts'} with Fire at will on. Pressing R switches it off, and then ${sub} ${sub === 'they' ? 'neither bolt nor cast' : 'neither bolts nor casts'} by ${self} until you press R again. To choose a spell yourself, select ${obj} and use the spell bar.` });
  w.chron(`${m.name} became the first mage of ${realm}.`);
  w.log(`Word of ${m.name} has reached every court.`);
  w.mageNews = { pid: m.pid, p: p.id, at: w.time };   // (on the Needs-you list for a while: alerts.js)
  w.hooks.mageOut?.(p, m);
  return true;
}
export const MAGE_NEWS = 300;   // seconds "is ready" stays on the Needs-you list

// ---- the houses, by the same rules ----

// The castle keep a house must pay for before a place of theirs is a city: the same two raises as yours (economy.js
// KEEP_RAISE: the people, the gold from its purse, the goods from the place's stores). They raise it only for a reason:
// a duke's seat, for the Academy.
const nextRaise = (w, p, side) => {
  const e = p.eco;
  if (!e || p.town || side === 0 || !lordly(w, side) || !reached(w, side, WYRD_T.academyRank) || isCity(p)) return null;
  if (p !== seatOf(w, side)) return null;
  const K = KEEP_RAISE[e.keepBought || 0];
  return K && e.pop >= K.pop ? K : null;
};

// Before a house's place runs its tick (World.tickEconomy): what its steward may build and is saving for.
export function houseWants(w, p, side) {
  const e = p.eco;
  e.wantAcademy = p === seatOf(w, side) && side !== 0 && academyRule(w, p, side) === null;
  const K = e.wantAcademy ? null : nextRaise(w, p, side);
  const saving = e.wantAcademy ? BUILDINGS.academy.cost : K?.cost;
  if (saving) e.saveFor = saving; else delete e.saveFor;
}

// After it: an Academy founded takes its wyrdstone and takes as long to raise as yours; a keep that can be paid is.
export function houseBuilt(w, p, side) {
  const e = p.eco, H = w.houses[side];
  if (e.founded === 'academy') {
    spendWyrd(w, side, WYRD_T.academyWyrd);
    p.academy = { side, left: null, ready: w.time + WYRD_T.academyBuild };
    w.log(`${H.name} has laid the first stone of an Academy at ${p.name}.`, 1);
    (w.academiesFounded ||= []).push({ side, p: p.id, at: Math.round(w.time) });
  }
  delete e.founded;
  delete e.wantAcademy;
  const K = nextRaise(w, p, side);
  if (K && H.gold >= K.gold && Object.entries(K.cost).every(([g, n]) => (e.stock[g] || 0) >= n)) {
    H.gold -= K.gold;
    for (const [g, n] of Object.entries(K.cost)) e.stock[g] -= n;
    e.keepBought = (e.keepBought || 0) + 1;
    delete e.saveFor;
    if (isCity(p) && p.seen) w.log(`${H.name} has raised a castle keep at ${p.name}.`, 2);
  }
}

// How much more a house wants a place for its wyrdstone, from Count (rivals.js preyScore): it reads the map as you do.
export const lodeWorth = (w, side, p) => (p.wyrd && reached(w, side, WYRD_T.digRank) ? WYRD_T.aiLode : 1);
