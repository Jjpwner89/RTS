// What you do with people (specs/V2_4_ACTIONS.md): the feast, the gift to any person, freeing a captive for nothing,
// marriages between houses, hostages given in a peace, and the houses doing the same among themselves and to you
// (thinkCourt). Every number is in COURT_T. A house's court
// decisions draw no w.rand(): their rolls are the lord's own (people.js roll).
import { FACTIONS } from './world.js';
import { OPINION_T } from './opinion-table.js';
import { personOf, lordOf, familyOf, heirOf, age, isGrown, relationTo, firstName, roll, married, matches, match, armyOf } from './people.js';
import { opinionOf, markOn, met, stale, sway, grudge } from './opinion.js';
import { GRUDGES } from './opinion-table.js';
import { rivals, bond, endRivalry, lordsRivals } from './ties.js';
import { holdingsOf, living, GIFT } from './vassals.js';
import { banCost } from './arriere.js';
import { freeCaptive, beset, captiveName, holdPlace, alight, leaveHosts, assignCaptain } from './captains.js';
import { dowryFor } from './diplomacy.js';

export const COURT_T = {
  // the feast: gold and food a guest, the warmth it leaves, how often
  feastBase: 50, feastGold: 8, feastFood: 3,
  feastWarm: 10, feastHosted: 1.5, feastFade: 1800,
  feastEvery: 900, feastEveryHouse: 1800,
  feastDecline: -10,             // a house's lord this cold to the host declines
  rivalsAtTable: -5,             // rivals at one table: each holds this of the other, and their warmth halves
  gift: 15, giftFade: 900,       // a gift to a person (the vassal's price and mark)
  courtEvery: 60,                // how often a house's court thinks
  // marriage between houses. The spec's lines were V1's 45 and 25: at those, houses all but never wed (its bar failed),
  // as the pairs that think that well of each other are mostly married already.
  propose: 15, accept: 10, proposeChance: 0.5,
  // the hostage: the war score the term needs, how long, what they and their lord hold against the holder
  hostageScore: 40, hostageTime: 1800, hostageResent: -15, hostageLord: -5,
  hostageHome: 10, hostageHomeFade: 1800,     // their lord, when you send one home early
  spouseWar: -20,                // a married-in spouse of yours whose family you make war on
  brokeOthers: -10,              // what a broken word costs with every other lord
};

const FEASTED = 'Feasted at your table', RIVAL_FEAST = 'Feasted beside';
const cap = t => t[0].toUpperCase() + t.slice(1);
const you = w => lordOf(w, 0);
const grownEnough = (w, p) => (age(w, p) ?? 99) >= OPINION_T.kinAge;
const mins = s => Math.max(1, Math.ceil(s / 60));

// ---- the feast ----

// Where side h feasts: its seat; yours, else your home.
export function feastSeat(w, h) {
  const s = FACTIONS[h]?.seat;
  if (s?.owner === h) return s;
  return h === 0 && w.home?.owner === 0 ? w.home : null;
}
export const stored = seat => (seat?.town ? seat.town.free('food') + seat.town.free('bread') : (seat?.eco?.stock?.food || 0) + (seat?.eco?.stock?.bread || 0));
function spendFood(seat, n) {
  const t = seat.town, from = g => (t ? t.free(g) : seat.eco.stock[g] || 0);
  const food = Math.min(n, from('food')), bread = Math.min(n - food, from('bread'));
  if (t) t.spend({ food, bread });
  else { seat.eco.stock.food = (seat.eco.stock.food || 0) - food; seat.eco.stock.bread = (seat.eco.stock.bread || 0) - bread; }
}

// A house's lord and every member of its family old enough who is at its court.
export const houseGuests = (w, h) => {
  const L = lordOf(w, h);
  const out = familyOf(w, h).filter(p => p.side === h && !p.hold && p !== L && grownEnough(w, p));
  return L && !L.hold ? [L, ...out] : out;
};
// Your own people, who always come: your family at court, your free vassals with land, and your free captains.
function yourPeople(w) {
  const me = you(w);
  const vassals = living(w).filter(v => !v.hold && holdingsOf(w, v).length);
  const court = familyOf(w, 0).filter(p => p !== me && p.side === 0 && !p.hold && !p.gone && p.kind !== 'vassal' && grownEnough(w, p));
  const captains = w.captains.filter(c => c.alive && c.side === 0 && !c.hold && !court.includes(c) && c !== me);
  return { court, vassals, captains };
}
// The houses you (or house `host`) may ask: known great houses at peace with the host, whose lord is not its lord's rival.
export function askable(w, host) {
  const L = lordOf(w, host), out = [];
  for (const H of w.houses) {
    const h = H.index;
    if (h === host || H.bandit || H.invader || H.alive === false || (h && !FACTIONS[h]?.alive)) continue;
    if (host === 0 && !w.knows(h)) continue;
    const them = lordOf(w, h);
    if (!them || !L || w.atWar(host, h) || rivals(w, L, them)) continue;
    out.push(h);
  }
  return out;
}
// Whether house h's lord comes to the host's feast.
export const declines = (w, h, host) => opinionOf(w, lordOf(w, h), lordOf(w, host)).total < COURT_T.feastDecline;

// The feast side `h` could hold now, asking these houses: who comes, what it costs, what it gives, and why not.
export function feastPlan(w, h, ask = []) {
  const seat = feastSeat(w, h), host = lordOf(w, h);
  const own = h === 0 ? yourPeople(w) : { court: houseGuests(w, h).filter(p => p !== host), vassals: [], captains: w.captains.filter(c => c.alive && c.side === h && !c.hold) };
  const may = askable(w, h);
  const houses = ask.filter(x => may.includes(x)).map(x => ({ h: x, declines: h === 0 && declines(w, x, h), people: x === 0 ? [you(w), ...familyOf(w, 0).filter(p => p !== you(w) && p.side === 0 && !p.hold && !p.gone && p.kind !== 'vassal' && grownEnough(w, p))].filter(p => p && !p.hold) : houseGuests(w, x) }));
  const guests = [...new Set([...own.court, ...own.vassals, ...own.captains, ...houses.filter(x => !x.declines).flatMap(x => x.people)])].filter(p => p && p !== host);
  const cost = { gold: COURT_T.feastBase + COURT_T.feastGold * guests.length, food: COURT_T.feastFood * guests.length };
  const hosted = !!host && !host.hold && !w.armies.some(a => !a.gone && a.lord === h);
  const warm = COURT_T.feastWarm * (hosted ? COURT_T.feastHosted : 1);
  // Rivals at one table, the host among them.
  const table = [host, ...guests].filter(Boolean), foes = [];
  for (let i = 0; i < table.length; i++) for (let j = i + 1; j < table.length; j++) if (rivals(w, table[i], table[j])) foes.push([table[i], table[j]]);
  const P = { h, seat, host, ...own, houses, guests, cost, have: stored(seat), hosted, warm, rivals: foes, ok: false, why: '' };
  const every = h === 0 ? COURT_T.feastEvery : COURT_T.feastEveryHouse, since = w.time - (w.feasts?.[h] ?? -Infinity);
  const purse = FACTIONS[h].gold;
  P.why = !seat || !host ? 'You have no seat to feast at'
    : host.hold ? 'A prisoner holds no feast'
    : beset(w, seat, h) || seat.town?.hostile || seat.town?.underAttack ? `${seat.name} is being fought over`
    : since < every ? `You feasted ${mins(since)} min ago: again in ${mins(every - since)} min`
    : !guests.length ? 'There is nobody to ask'
    : purse < cost.gold ? `Needs ${cost.gold} gold; you have ${Math.floor(purse)}`
    : P.have < cost.food ? `Needs ${cost.food} food; ${seat.name} has ${Math.floor(P.have)}`
    : '';
  P.ok = !P.why;
  return P;
}

export function holdFeast(w, h, ask = []) {
  const P = feastPlan(w, h, ask);
  if (!P.ok) return { ok: false, text: `${P.why}.` };
  FACTIONS[h].gold -= P.cost.gold;
  spendFood(P.seat, P.cost.food);
  (w.feasts ||= {})[h] = w.time;
  const L = P.host, text = h === 0 ? FEASTED : `Feasted at ${L.name}'s table`;
  const foe = new Set(P.rivals.flat().map(p => p.pid));
  for (const g of P.guests) {
    // (one feast's warmth at most)
    if (g.marks) g.marks = g.marks.filter(m => !(m.kind === 'feast' && m.of === L.pid));
    markOn(w, g, L, Math.round(P.warm * (foe.has(g.pid) ? 0.5 : 1)), text, COURT_T.feastFade, { kind: 'feast', at: w.time });
  }
  for (const [a, b] of P.rivals) {
    markOn(w, a, b, COURT_T.rivalsAtTable, `${RIVAL_FEAST} ${b === you(w) ? 'you' : b.name}`, COURT_T.feastFade);
    markOn(w, b, a, COURT_T.rivalsAtTable, `${RIVAL_FEAST} ${a === you(w) ? 'you' : a.name}`, COURT_T.feastFade);
  }
  stale(w);
  tellFeast(w, P);
  return { ok: true, text: h === 0 ? `The feast is held at ${P.seat.name}: ${P.guests.length} guests.` : '', plan: P };
}
function tellFeast(w, P) {
  const { h, seat } = P;
  if (h === 0) {
    const asked = P.houses.filter(x => !x.declines).map(x => FACTIONS[x.h].name);
    const text = `You feasted ${asked.length ? `your court and ${asked.join(' and ')}` : 'your court'} at ${seat.name}: ${P.guests.length} guests.`;
    w.log(text, 1);
    w.chron?.(text);
    return;
  }
  const H = FACTIONS[h], me = you(w), mine = P.houses.find(x => x.h === 0);
  if (mine) {
    const kin = mine.people.filter(p => p !== me);
    const who = kin.length ? `Your ${relationTo(w, kin[0], me)} ${firstName(kin[0].name)} was among ${P.host.sex === 'f' ? 'her' : 'his'} guests.` : `You were among ${P.host.sex === 'f' ? 'her' : 'his'} guests.`;
    const text = `${H.lord} feasted the realm at ${seat.name}. ${who}`;
    w.log(text, 1);
    w.chron?.(text);
  } else if (w.knows?.(h)) {
    const text = `${H.lord} held a feast at ${seat.name}.`;
    w.log(text, 2);
    w.chron?.(text);
  }
  w.hooks?.court?.({ kind: 'feast', by: h, guests: P.guests.length, houses: P.houses.map(x => x.h), at: w.time });
}

// ---- a gift to anyone ----

// Why `p` cannot be sent a gift from their page ('' if they can); null if the button does not apply to them at all.
export function giftBar(w, p) {
  const me = you(w);
  if (!p?.alive || p === me || p.gone || p.kind === 'vassal') return null;   // (a vassal's page has its own gift)
  const h = p.family ?? p.side;
  if (h > 0 && lordOf(w, h) === p) return null;   // (a house's lord is given his gifts on the house's card)
  if (!met(w, me, p)) return null;
  const side = p.side;
  if (side !== null && side !== 0 && w.atWar(0, side)) return 'You are at war with them';
  if (p.hold && p.hold.by !== 0) return 'Nothing reaches them where they are held';
  return FACTIONS[0].gold < GIFT ? `Needs ${GIFT} gold` : '';
}
export function giftPerson(w, pid) {
  const p = personOf(w, pid), bar = giftBar(w, p);
  if (bar === null || bar) return { ok: false, text: `${bar || 'No gift can be sent them'}.` };
  FACTIONS[0].gold -= GIFT;
  markOn(w, p, you(w), COURT_T.gift, 'Your gifts', COURT_T.giftFade);
  return { ok: true, text: `${p.name} accepts your gift.` };
}

// ---- freeing a captive ----

export const mayRelease = p => p?.hold?.by === 0 && p.hold.kind === 'captive' && p.alive;
// For nothing: a favour, and both remember it (ties.js bond).
export function releaseCaptive(w, pid) {
  const p = personOf(w, pid);
  if (!mayRelease(p)) return { ok: false, text: 'They are not yours to free.' };
  const name = captiveName(w, p);
  freeCaptive(w, p);
  bond(w, p, you(w), 'Freed without ransom');
  const text = `${cap(name)} goes free, with no ransom asked.`;
  w.log(text, 1);
  w.chron?.(text);
  return { ok: true, text };
}

// ---- marriage between houses ----

const nameOf = h => (h === 0 ? 'your house' : FACTIONS[h]?.name || 'a house');
// A wedding joins two houses: no league of one against the other stands, and their lords' rivalry ends.
export function wed(w, a, b) {
  const A = lordOf(w, a), B = lordOf(w, b);
  if (A && B) endRivalry(w, A, B);
  for (const L of w.leagues || []) L.members = L.members.filter(m => !((m === a && L.target === b) || (m === b && L.target === a)));
}
// A house proposes to the house whose lord its lord thinks best of (not yours: that is a card, diplomacy.js).
function proposeMarriage(w, H) {
  const h = H.index, L = lordOf(w, h);
  if (!L) return false;
  const best = w.houses.filter(o => o.index && o.index !== h && !o.bandit && !o.invader && o.alive !== false && lordOf(w, o.index) && !w.atWar(h, o.index) && !married(w, h, o.index) && !lordsRivals(w, h, o.index))
    .map(o => ({ o, n: opinionOf(w, L, lordOf(w, o.index)).total })).sort((x, y) => y.n - x.n)[0];
  if (!best || best.n < COURT_T.propose) return false;
  if (H.trait !== 'schemer' && roll(w, L.pid, 9000 + (H.ai.courtN = (H.ai.courtN || 0) + 1)) >= COURT_T.proposeChance) return false;   // (its lord's own roll)
  const b = best.o.index, them = lordOf(w, b), B = FACTIONS[b];
  if (opinionOf(w, them, L).total < COURT_T.accept) return false;
  const dowry = dowryFor(w, b);
  if (H.gold - dowry < banCost(w, H)) return false;
  const pair = matches(w, h, b)[0];
  if (!pair) return false;
  const [x, y] = pair, xn = x.name, yn = y.name;
  if (!match(w, x, y)) return false;
  H.gold -= dowry; B.gold += dowry;
  wed(w, h, b);
  const text = `${FACTIONS[h].name} and ${B.name} are joined: ${xn} weds ${yn}.`;
  if (w.knows?.(h) || w.knows?.(b)) { w.log(text, 2); w.chron?.(text); }
  w.hooks?.court?.({ kind: 'marriage', by: h, on: b, at: w.time });
  return true;
}
// Your war on a house married to you: every husband or wife at your court born of it holds it against you.
export function spousesMind(w, h) {
  const me = you(w);
  for (const p of w.people) if (p.alive && p.family === 0 && p.bornOf === h && p.spouse && p !== me) markOn(w, p, me, COURT_T.spouseWar, 'You made war on my family', 3600, { slight: true });
}

// ---- hostages ----

// Who side `side` would send as surety: its eldest grown, free kin of the blood at its court who is neither lord nor heir,
// else its heir at any age; null: nobody.
export function hostageOf(w, side) {
  const L = lordOf(w, side), heir = heirOf(w, side);
  const there = p => !!p && p.alive && !p.gone && !p.hold && p !== L && p.side === side && p.family === side && p.kind !== 'vassal';
  const kin = familyOf(w, side).filter(p => there(p) && p !== heir && p.bornOf === side && isGrown(w, p) && !armyOf(w, p.pid))
    .sort((a, b) => (a.born ?? 0) - (b.born ?? 0))[0];
  return kin || (there(heir) ? heir : null);
}
// "your sister Aelis" for one of yours, else their name.
export const hostageName = (w, p) => (p.family === 0 ? `your ${relationTo(w, p, you(w))} ${firstName(p.name)}` : p.name);
export const isHostage = p => !!p?.alive && p.hold?.kind === 'hostage';
export const hostagesOf = (w, side, by) => w.people.filter(p => isHostage(p) && p.side === side && p.hold.by === by);
// A peace's hostage term: `giver` sends one to `holder`'s seat.
export function giveHostage(w, giver, holder) {
  const p = hostageOf(w, giver);
  const seat = FACTIONS[holder]?.seat?.owner === holder ? FACTIONS[holder].seat : holdPlace(w, holder);
  if (!p || !seat) { console.warn(`[court] ${nameOf(giver)} has nobody, or ${nameOf(holder)} nowhere, for a hostage`); return false; }
  const name = hostageName(w, p), army = armyOf(w, p.pid);
  alight(w, p);
  leaveHosts(w, p);
  if (army && !army.gone) assignCaptain(w, army);
  if (p.council) { p.council = false; p.seat = null; }
  p.hold = { by: holder, at: seat.id, since: w.time, askedAt: null, kind: 'hostage', until: w.time + COURT_T.hostageTime, movedAt: -1e9 };
  markOn(w, p, lordOf(w, holder), COURT_T.hostageResent, 'Held as surety', COURT_T.hostageTime);
  stale(w);
  const long = mins(COURT_T.hostageTime);
  if (giver === 0) {
    const text = `${cap(name)} goes to ${FACTIONS[holder].name} as surety, held at ${seat.name} for ${long} minutes.`;
    w.log(text, 1);
    w.chron?.(text);
    w.hooks?.herald?.({ house: FACTIONS[holder], person: p, title: `${firstName(p.name)} goes as surety`, text });
  } else if (holder === 0) {
    w.log(`${name} comes to ${seat.name} as surety for ${long} minutes.`, 0);
    w.chron?.(`${name} came to you as surety from ${FACTIONS[giver].name}.`);
  } else if (w.knows?.(giver) || w.knows?.(holder)) w.log(`${name} of ${FACTIONS[giver].name} is held by ${FACTIONS[holder].name} as surety.`, 2);
  w.hooks?.court?.({ kind: 'hostage', by: holder, on: giver, at: w.time });
  return true;
}
// A hostage comes home: `why` ends the line ("" when their time is up).
function home(w, p, why = '') {
  const by = p.hold.by;
  p.hold = null;
  stale(w);
  const name = hostageName(w, p);
  if (p.side === 0) {
    const text = `${cap(name)} is home from ${FACTIONS[by]?.name || 'their keeping'}${why}.`;
    w.log(text, 1);
    w.chron?.(text);
    w.hooks?.herald?.({ house: FACTIONS[0], person: p, title: `${firstName(p.name)} is home`, text });
  } else if (by === 0) w.log(`${name} goes home to ${FACTIONS[p.side]?.name || 'their house'}${why}.`, 0);
}
// Every few seconds (World.update): a hostage whose time is up, or whose holder or house is gone, goes home.
export function tickHostages(w) {
  for (const p of w.people) {
    if (!isHostage(p)) continue;
    if (w.time >= p.hold.until || !FACTIONS[p.hold.by]?.alive || (p.side && !FACTIONS[p.side]?.alive)) home(w, p);
  }
}
// Your hostage, sent home before their time: a favour both remember, and their lord thinks the better of you.
export function sendHome(w, pid) {
  const p = personOf(w, pid);
  if (!isHostage(p) || p.hold.by !== 0) return { ok: false, text: 'They are not yours to send home.' };
  const side = p.side, name = p.name;
  home(w, p, ', sent before their time');
  bond(w, p, you(w), 'Sent home before their time');
  const L = lordOf(w, side);
  if (L && L !== p) markOn(w, L, you(w), COURT_T.hostageHome, 'Sent my kin home before time', COURT_T.hostageHomeFade);
  return { ok: true, text: `${name} rides home.` };
}
// `breaker` has broken its word to `wronged`, as breaking a truce does.
function brokeWord(w, breaker, wronged) {
  const L = lordOf(w, breaker);
  if (!L) return;
  if (breaker === 0) {
    if (w.wordCounted === wronged) return;   // (the war's own declaration has counted it: diplomacy.js)
    if (w.dip[wronged]) w.dip[wronged].broken++;
    grudge(w, wronged, 'broke');
    for (const o of FACTIONS) if (w.dip[o.index] && o.index !== 0 && o.index !== wronged) sway(w, o.index, COURT_T.brokeOthers, `Broke your word to ${FACTIONS[wronged].name}`);
    w.log('The realm marks that you broke your word.', 1);
    return;
  }
  if (wronged) grudge(w, wronged, 'broke', '', breaker);
  else markOn(w, you(w), L, -GRUDGES.broke.n, 'Broke their word to me', GRUDGES.broke.fade, { slight: true });
  for (const o of w.houses) {
    if (!o.index || o.index === breaker || o.index === wronged || o.bandit || o.invader || o.alive === false) continue;
    const them = lordOf(w, o.index);
    if (them) markOn(w, them, L, COURT_T.brokeOthers, `Broke their word to ${wronged ? FACTIONS[wronged].name : 'you'}`, OPINION_T.jumpFade);
  }
}
// Side i has declared war on j: a hostage between them (World.declareWar). The giver's war makes the hostage a captive
// to be ransomed; the holder's sends them home; either way the one who declared has broken its word.
export function hostageWar(w, i, j) {
  let broke = false;
  for (const p of hostagesOf(w, i, j)) {
    Object.assign(p.hold, { kind: 'captive', askedAt: w.time });
    delete p.hold.until;
    broke = true;
    if (i === 0 || j === 0) w.log(`${cap(hostageName(w, p))} is a surety no longer, but a prisoner.`, 1);
  }
  for (const p of hostagesOf(w, j, i)) { home(w, p, ', as the surety is broken'); broke = true; }
  if (broke) brokeWord(w, i, j);
}
// The line under a house's family: who of theirs you hold as surety, and who of yours they hold.
export function suretyLine(w, h) {
  const left = p => `${mins(p.hold.until - w.time)} min`;
  const out = [...hostagesOf(w, h, 0).map(p => `${firstName(p.name)}, held by you as surety (${left(p)})`),
    ...hostagesOf(w, 0, h).map(p => `Your ${relationTo(w, p, you(w))} ${firstName(p.name)}, held there as surety (${left(p)})`)];
  return out.join(' · ');
}

// ---- the houses' courts ----

// A house's feast: building, with a house at peace to ask that thinks no ill of it, and the price beyond its reserve.
function houseFeast(w, H) {
  const h = H.index;
  if (H.ai.stance !== 'build') return false;
  const L = lordOf(w, h);
  if (!L) return false;
  const ask = askable(w, h).filter(x => opinionOf(w, lordOf(w, x), L).total >= 0);
  if (!ask.length) return false;
  const P = feastPlan(w, h, ask);
  if (!P.ok || H.gold - P.cost.gold < banCost(w, H)) return false;
  return holdFeast(w, h, ask).ok;
}

// One decider for a great house, every courtEvery seconds (rivals.js houseMind): at most one thing a think.
export function thinkCourt(w, H) {
  if (!H.ai || H.index === 0 || H.bandit || H.invader || H.alive === false) return;
  const ai = H.ai;
  ai.courtAt ??= H.index * 7;
  if (w.time < ai.courtAt) return;
  ai.courtAt = w.time + COURT_T.courtEvery;
  if (proposeMarriage(w, H)) return;
  houseFeast(w, H);
}
