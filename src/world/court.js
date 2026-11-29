// What you do with people (specs/V2_4_ACTIONS.md): the feast, the gift to any person, freeing a captive for nothing,
// marriages between houses, hostages given in a peace, and the houses doing the same among themselves and to you
// (thinkCourt). Every number is in COURT_T. A house's court
// decisions draw no w.rand(): their rolls are the lord's own (people.js roll).
import { FACTIONS } from './world.js';
import { OPINION_T } from './opinion-table.js';
import { personOf, lordOf, familyOf, heirOf, isHeir, age, isGrown, relationTo, firstName, roll, married, matches, match, armyOf, pairKey } from './people.js';
import { opinionOf, markOn, met, stale, sway, grudge } from './opinion.js';
import { GRUDGES } from './opinion-table.js';
import { rivals, friends, bond, blood, tieOf, makeRivals, betray, befriendNow, endRivalry, lordsRivals, hasInsulted, insult, childThere, gaveSurety, tieSetAside, takeBackInsult } from './ties.js';
import { LORD_T, skill, lordsDeal, diplomacyFrom } from './lordsheet.js';
import { holdingsOf, living, GIFT } from './vassals.js';
import { banCost } from './arriere.js';
import { warScore } from './warbook.js';
import { freeCaptive, beset, captiveName, holdPlace, alight, leaveHosts, assignCaptain } from './captains.js';
import { dowryFor, offerResting, offerDeclined } from './diplomacy.js';

export const COURT_T = {
  // the feast: gold and food a guest, the warmth it leaves, how often
  feastBase: 50, feastGold: 8, feastFood: 3,
  feastWarm: 10, feastHosted: 1.5, feastFade: 1800,
  feastEvery: 900, feastEveryHouse: 1800,
  feastDecline: -10,             // a house's lord this cold to the host declines
  rivalsAtTable: -5,             // rivals at one table: each holds this of the other, and their warmth halves
  gift: 15, giftFade: 900,       // a gift to a person (the vassal's price and mark)
  courtEvery: 60,                // how often a house's court thinks
  // marriage between houses. The spec's lines were V1's 45 and 25: at those, houses all but never wed (its bar failed).
  // At 20 and 10, one to three marriages bind a realm at minute 90 (measured over 10 seeds; ruled 2026-11-29).
  propose: 20, accept: 10, proposeChance: 0.5,
  // the hostage: the war score the term needs, how long, what they and their lord hold against the holder
  hostageScore: 40, hostageTime: 1800, hostageResent: -15, hostageLord: -5,
  hostageHome: 10, hostageHomeFade: 1800,     // their lord, when you send one home early
  spouseWar: -20,                // a married-in spouse of yours whose family you make war on
  brokeOthers: -10,              // what a broken word costs with every other lord
  // fostering: the parent's opinion needed (more for an heir), the child's fondness while with you and kept when grown
  childFrom: 4, fosterAsk: 25, fosterHeir: 40, fosterGrow: 2, fosterMax: 30, fosterLasting: 20, fosterParent: 10,
  fosterHome: 5, fosterHomeFade: 900, trusted: 10, turnedAway: -3, harmWar: 20, harmWarFade: 3600,
  // backing a friend against his rival: what he holds of it; a house backs a friend if it thinks this little of the other
  backWarm: 15, backFade: 2400, backAt: 10, backAgainst: -15,
  // breaking free openly (ruled 2026-11-29): each lock's slight, what every other lord holds of each, and how long
  // goodwill no longer holds a house that has broken off
  breakSlight: -10, breakFade: 3600, breakOthers: -5, brokeFree: 1800,
  mendHolds: 600,                // once mended, the house does not break off with you again for this long
  illLive: [0.9, 0.6],           // a sick child's chances, by the choice made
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
    if (h === 0 && host > 0 && hasInsulted(w, host)) continue;   // (your people go to no table that has insulted you)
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
  const asked = h === 0 ? (w.nextGuests || []).map(pid => personOf(w, pid)).filter(p => p?.alive && !p.hold) : [];   // (asked ahead: an event)
  const guests = [...new Set([...own.court, ...own.vassals, ...own.captains, ...asked, ...houses.filter(x => !x.declines).flatMap(x => x.people)])].filter(p => p && p !== host);
  const cost = { gold: COURT_T.feastBase + COURT_T.feastGold * guests.length, food: COURT_T.feastFood * guests.length };
  const hosted = !!host && !host.hold && !w.armies.some(a => !a.gone && a.lord === h);
  // (hosted in person, more still for a lord with a way with people: V2-7)
  const warm = COURT_T.feastWarm * (hosted ? COURT_T.feastHosted * (1 + LORD_T.dip.feastIn * skill(w, h, 'diplomacy')) : 1);
  // Rivals at one table, the host among them.
  const table = [host, ...guests].filter(Boolean), foes = [];
  for (let i = 0; i < table.length; i++) for (let j = i + 1; j < table.length; j++) if (rivals(w, table[i], table[j])) foes.push([table[i], table[j]]);
  const P = { h, seat, host, ...own, houses, guests, cost, have: stored(seat), hosted, warm, rivals: foes, ok: false, why: '' };
  // (a feast of yours is for more than your own family at court: V2 QC)
  P.familyOnly = h === 0 && guests.every(p => own.court.includes(p));
  const every = h === 0 ? COURT_T.feastEvery : COURT_T.feastEveryHouse, since = w.time - (w.feasts?.[h] ?? -Infinity);
  const purse = FACTIONS[h].gold;
  P.why = !seat || !host ? 'You have no seat to feast at'
    : host.hold ? 'A prisoner holds no feast'
    : beset(w, seat, h) || seat.town?.hostile || seat.town?.underAttack ? `${seat.name} is being fought over`
    : since < every ? `You feasted ${mins(since)} min ago: again in ${mins(every - since)} min`
    : !guests.length ? 'There is nobody to ask'
    : P.familyOnly ? 'A feast needs a guest beyond your own family: a vassal, a captain, or a house that will come'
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
  diplomacyFrom(w, h, 'feast', 'table', 'a feast held');
  if (h === 0) w.nextGuests = [];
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
  // (a lord who broke off with you and sits at your table within the wait: mended, as by a gift)
  if (h === 0) for (const x of P.houses) if (!x.declines && x.people.includes(lordOf(w, x.h)) && takeBackInsult(w, x.h)) w.log(`At your table ${FACTIONS[x.h].lord} thinks again: the matter is mended.`, 1);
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
    // (said as an invitation honoured, not as your people taken)
    const kin = mine.people.filter(p => p !== me);
    const who = kin.length ? `Your ${relationTo(w, kin[0], me)} ${firstName(kin[0].name)}${kin.length > 1 ? ` and ${kin.length > 2 ? 'others of your family' : `your ${relationTo(w, kin[1], me)} ${firstName(kin[1].name)}`}` : ''}` : 'You';
    const text = `${who} rode to ${H.lord}'s feast at ${seat.name}.`;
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
  const best = w.houses.filter(o => o.index && o.index !== h && !o.bandit && !o.invader && o.alive !== false && lordOf(w, o.index) && !w.atWar(h, o.index) && !married(w, h, o.index) && !lordsRivals(w, h, o.index) && !brokeFree(w, h, o.index) && !brokeFree(w, o.index, h))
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
  lordsDeal(w, h, b, 'marry', 'a marriage made');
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
function home(w, p, why = '', quiet = false) {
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
// A pressed claim (diplomacy.js claimLeague, F1b): every hostage between you and house h goes home, both ways, with no
// broken word on either side. Returns who, for the one herald the claim gives.
export function hostagesHomeForClaim(w, h) {
  const theirs = hostagesOf(w, h, 0), mine = hostagesOf(w, 0, h), said = [...mine.map(p => hostageName(w, p)), ...theirs.map(p => p.name)];
  for (const p of [...mine, ...theirs]) home(w, p, '', true);
  return said;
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

// ---- fostering (a ward is child.ward = { by, since, at }: side and family stay their own) ----

const FOSTERED = 'Raised at your court';
export const isWard = p => !!p?.alive && !!p.ward;
export const wardsOf = (w, by) => w.people.filter(p => isWard(p) && p.ward.by === by);
const sonOr = p => (p.sex === 'f' ? 'daughter' : 'son');
const young = (w, p) => { const a = age(w, p); return a !== null && a >= COURT_T.childFrom && !isGrown(w, p); };
const courtOfName = h => (h === 0 ? 'your' : `${FACTIONS[h]?.name}'s`);
// Whether side `by` has a child of house h at its court.
export const hasWard = (w, by, h) => w.people.some(p => isWard(p) && p.ward.by === by && p.family === h);
// Why `p` cannot come to side `by`'s court as a ward ('' if they can); null if it does not apply to them at all.
export function fosterBar(w, by, p) {
  const h = p?.family;
  if (!p?.alive || h === null || h === undefined || h === by || !young(w, p) || p === lordOf(w, h) || p.ward || p.hold || p.gone) return null;
  if (h > 0 && (!FACTIONS[h]?.alive || (by === 0 && !w.knows(h)))) return null;
  const L = lordOf(w, h), H = lordOf(w, by);
  if (!L || !H || !feastSeat(w, by)) return null;
  if (w.atWar(by, h)) return 'You are at war with their house';
  if (h > 0 && brokeFree(w, h, by)) return `${FACTIONS[h].lord} has broken off with you`;   // (no new bond for a while)
  const need = isHeir(w, p) ? COURT_T.fosterHeir : COURT_T.fosterAsk;
  return opinionOf(w, L, H).total >= need ? '' : `${FACTIONS[h].lord} would not trust you with ${L.sex === 'f' ? 'her' : 'his'} ${relationTo(w, p, L) || sonOr(p)}`;
}
// The child goes to side `by`'s seat.
export function startFoster(w, by, p) {
  const seat = feastSeat(w, by), L = lordOf(w, by);
  if (!seat || !L || !p?.alive || p.ward) return false;
  const army = armyOf(w, p.pid);
  alight(w, p);
  leaveHosts(w, p);
  if (army && !army.gone) assignCaptain(w, army);
  p.ward = { by, since: Math.round(w.time), at: seat.id };
  markOn(w, p, L, 0, by === 0 ? FOSTERED : `Raised at ${L.name}'s court`, Infinity, { kind: 'ward' });
  stale(w);
  const h = p.family, child = p.name;
  if (by === 0 || h === 0) {
    const text = by === 0 ? `${child} comes to ${seat.name} to be raised at your court.` : `Your ${relationTo(w, p, you(w))} ${firstName(child)} goes to be raised at ${FACTIONS[by].name}'s court.`;
    w.log(text, 1);
    w.chron?.(text);
  } else if (w.knows?.(by) || w.knows?.(h)) {
    const text = `${child} of ${FACTIONS[h].name} goes to be raised at ${FACTIONS[by].name}'s court.`;
    w.log(text, 2);
    w.chron?.(text);
  }
  w.hooks?.court?.({ kind: 'foster', by, on: h, at: w.time });
  return true;
}
// A ward goes home: why ('' when grown); the fondness stays as it stands unless `lasting` is given.
export function wardHome(w, p) {
  const by = p.ward.by;
  const m = (p.marks || []).find(x => x.kind === 'ward' && x.of === lordOf(w, by)?.pid);
  p.ward = null;
  if (m) { m.fade = COURT_T.fosterHomeFade * 4; m.at = w.time; }   // (a childhood cut short is remembered a while)
  stale(w);
  return m;
}
const wardWords = (w, p, by) => (p.family === 0 ? `Your ${relationTo(w, p, you(w))} ${firstName(p.name)}` : p.name);
// You send your ward home, or a house sends its own: no cost; their lord is glad of it.
export function sendWardHome(w, pid) {
  const p = personOf(w, pid);
  if (!isWard(p) || p.ward.by !== 0) return { ok: false, text: 'They are not your ward.' };
  const L = lordOf(w, p.family), name = p.name;
  wardHome(w, p);
  if (L && L !== p) markOn(w, L, you(w), COURT_T.fosterHome, 'Sent home in good health', COURT_T.fosterHomeFade);
  w.log(`${name} rides home to ${FACTIONS[p.family]?.name || 'their house'}.`, 0);
  return { ok: true, text: `${name} rides home.` };
}
// Grown: home, with the fondness kept for good; a child fond enough is a friend at once.
function comeOfAge(w, p) {
  const by = p.ward.by, L = lordOf(w, by);
  const m = (p.marks || []).find(x => x.kind === 'ward' && x.of === L?.pid);
  p.ward = null;
  if (m) Object.assign(m, { n: COURT_T.fosterLasting, fade: Infinity });
  stale(w);
  const friend = L && opinionOf(w, p, L).total >= OPINION_T.friendAt && befriendNow(w, p, L, by === 0 ? 'since you raised them' : `since they were raised at ${L.name}'s court`);
  const home = p.family === 0 ? 'you' : p.family > 0 ? `${p.sex === 'f' ? 'her' : 'his'} house` : 'home';
  if (by === 0) {
    const text = `**${p.name} is grown,** and rides home to ${home}. ${p.sex === 'f' ? 'She' : 'He'} will remember your hall.${friend ? ` ${p.sex === 'f' ? 'She' : 'He'} is your friend.` : ''}`;
    w.log(text.replace(/\*\*/g, ''), 1);
    w.chron?.(text.replace(/\*\*/g, ''));
    w.hooks?.herald?.({ house: FACTIONS[p.family] || FACTIONS[0], person: p, title: `${firstName(p.name)} is grown`, text });
  } else if (p.family === 0) {
    const text = `${wardWords(w, p)} is grown, and comes home from ${FACTIONS[by].name}.${friend ? ` ${p.sex === 'f' ? 'She' : 'He'} and ${L.name} are friends.` : ''}`;
    w.log(text, 1);
    w.chron?.(text);
    w.hooks?.herald?.({ house: FACTIONS[0], person: p, title: `${firstName(p.name)} comes home`, text });
  } else if (w.knows?.(by) || w.knows?.(p.family)) w.log(`${p.name} is grown, and rides home from ${FACTIONS[by].name}.`, 2);
}
// A ward who dies at their foster court: their lord holds it for good (the family at half, as with any wrong).
function wardDied(w, p) {
  const by = p.ward.by, h = p.family;
  p.ward = null;
  if (by === h || h === null) return;
  const L = lordOf(w, h), K = lordOf(w, by);
  if (!L || !K) return;
  if (h > 0) grudge(w, h, 'harm', p.name, by);
  else markOn(w, L, K, -GRUDGES.harm.n, `${p.name} died in their keeping`, GRUDGES.harm.fade, { kind: 'harm', slight: true, why: `since ${p.name} died in their keeping` });
  stale(w);
}
// Every few seconds (World.update): fondness grows, the grown go home, a child at a seat that changed hands goes home
// free, and a ward who has died is mourned.
export function tickWards(w) {
  for (const p of w.people) {
    if (!p.ward) continue;
    if (!p.alive) { wardDied(w, p); continue; }
    const by = p.ward.by, seat = w.byId[p.ward.at];
    if (!FACTIONS[by]?.alive || !seat || seat.owner !== by) {
      wardHome(w, p);
      if (by === 0 || p.family === 0) w.log(`${wardWords(w, p)} comes home: the court they were raised at has fallen.`, 1);
      continue;
    }
    if (isGrown(w, p)) { comeOfAge(w, p); continue; }
    const m = (p.marks || []).find(x => x.kind === 'ward' && x.of === lordOf(w, by)?.pid);
    if (m) { const n = Math.min(COURT_T.fosterMax, Math.floor((w.time - p.ward.since) / 60 * COURT_T.fosterGrow)); if (n !== m.n) { m.n = n; stale(w); } }
  }
}
// Side i has declared war on j (World.declareWar). A ward of j's at i's court goes home at once, and j holds it; a child
// of i's at j's court comes home, and i has broken the word it gave by leaving them there.
export function wardWar(w, i, j) {
  for (const p of wardsOf(w, i).filter(p => p.family === j)) {
    const K = lordOf(w, i), L = lordOf(w, j);
    wardHome(w, p);
    if (L && K) markOn(w, L, K, -COURT_T.harmWar, `Made war while ${L.sex === 'f' ? 'her' : 'his'} child was at their table`, COURT_T.harmWarFade, { kind: 'harm', slight: true, why: `since the war on the child's house` });
    if (L && K) betray(w, K, L);
    if (i === 0 || j === 0) w.log(`${p.name} goes home: there is war between the houses.`, 1);
  }
  const mine = wardsOf(w, j).filter(p => p.family === i);
  for (const p of mine) {
    wardHome(w, p);
    if (i === 0 || j === 0) w.log(`${wardWords(w, p)} is brought home from ${j === 0 ? 'your court' : FACTIONS[j].name}.`, 1);
  }
  if (mine.length) brokeWord(w, i, j);
}
// A league forced on a house by your pressed claim is not its choice: its child at your court goes home first, quietly.
export function wardsHomeForClaim(w, h) {
  for (const p of w.people.filter(p => isWard(p) && ((p.family === h && p.ward.by === 0) || (p.family === 0 && p.ward.by === h)))) {
    wardHome(w, p);
    w.log(`${wardWords(w, p)} goes home before the claim is fought.`, 1);
  }
}
// A house that has come to think ill of the court its child is raised at asks the child back.
function askBack(w, H) {
  const h = H.index, L = lordOf(w, h);
  const p = w.people.find(p => isWard(p) && p.family === h && opinionOf(w, L, lordOf(w, p.ward.by)).total < 0);
  if (!p) return false;
  const by = p.ward.by;
  wardHome(w, p);
  if (by === 0) w.log(`${FACTIONS[h].lord} asks for ${p.name} back. The child rides home.`, 1);
  else if (w.knows?.(h) || w.knows?.(by)) w.log(`${FACTIONS[h].name} takes ${p.name} back from ${FACTIONS[by].name}.`, 2);
  return true;
}
const near = (w, a, b) => w.pois.some(p => p.owner === a && w.pois.some(q => q.owner === b && q.kind !== 'camp' && Math.hypot(p.x - q.x, p.z - q.z) < 450));
// A house with no ward offers to raise the youngest child of the strongest neighbour at peace with it, whose lord would
// trust it. Yours is asked by a card.
function offerFoster(w, H) {
  const h = H.index, L = lordOf(w, h);
  if (!L || wardsOf(w, h).length) return false;
  const sides = w.houses.map(o => o.index).filter(j => j !== h && !brokeFree(w, h, j) && (j === 0 || (FACTIONS[j]?.alive && !FACTIONS[j].bandit && !FACTIONS[j].invader)) && !w.atWar(h, j) && near(w, h, j))
    .sort((a, b) => w.strength(b) - w.strength(a));
  for (const j of sides) {
    const parent = lordOf(w, j);
    if (!parent || opinionOf(w, parent, L).total < COURT_T.fosterAsk) continue;
    const child = familyOf(w, j).filter(p => young(w, p) && !p.ward && !p.hold && p !== parent && (!isHeir(w, p) || opinionOf(w, parent, L).total >= COURT_T.fosterHeir))
      .sort((a, b) => b.born - a.born)[0];
    if (!child) continue;
    if (j !== 0) return startFoster(w, h, child);
    const kind = `foster:${child.pid}`;
    if (offerResting(w, h, kind) || !w.hooks?.offer) return false;
    w.hooks.offer({ house: H, title: `${H.lord} asks to raise your ${sonOr(child)}`,
      text: `Send your ${relationTo(w, child, you(w))} ${firstName(child.name)} to be raised at ${H.name}'s court? While the child is there you may not march on them without breaking your word.`,
      accept: () => {
        if (!child.alive || child.ward || w.atWar(0, h) || !young(w, child) || !startFoster(w, h, child)) return { text: 'It can no longer be done.' };
        markOn(w, L, you(w), COURT_T.trusted, 'Trusted us with your child', OPINION_T.jumpFade * 6);
        return { text: `${child.name} goes to ${H.name}.` };
      },
      decline: () => { sway(w, h, COURT_T.turnedAway, 'Turned away'); return offerDeclined(w, h, kind); } });
    return true;
  }
  return false;
}
// Your offer to raise a house's child, from their page.
export function askFoster(w, pid) {
  const p = personOf(w, pid), bar = fosterBar(w, 0, p);
  if (bar === null || bar) return { ok: false, text: `${bar || 'They cannot be fostered now'}.` };
  startFoster(w, 0, p);
  return { ok: true, text: `${p.name} comes to your court.` };
}

// ---- backing a friend against his rival ----

const backKey = (by, x, y) => `${by}:${x.pid}:${y.pid}`;
// Why lord `backer` cannot take x's side against y ('' if they can); null: it does not apply.
export function backBar(w, backer, x, y) {
  if (!backer || !x || !y || backer === x || backer === y || !x.alive || !y.alive || !rivals(w, x, y) || rivals(w, backer, x) || x.hold) return null;
  if (blood(backer, y) === 'spouse') return null;
  const side = x.side ?? x.family;
  if (backer === you(w) && side !== null && side !== 0 && w.atWar(0, side)) return null;
  if (w.backed?.[backKey(backer.pid, x, y)]) return `You have taken ${x.sex === 'f' ? 'her' : 'his'} side already`;
  return '';
}
const callName = (w, p) => (p === you(w) ? 'you' : p.name);
// `backer` takes x's side against y: a favour between the two, and y is the backer's rival.
export function back(w, backer, x, y) {
  if (backBar(w, backer, x, y) !== '') return false;
  (w.backed ||= {})[backKey(backer.pid, x, y)] = Math.round(w.time);
  const was = w.backing;
  w.backing = true;   // (the rivalry this makes backs nobody further)
  bond(w, x, backer, 'Stood with {name}');
  markOn(w, x, backer, COURT_T.backWarm, `Took my side against ${callName(w, y)}`, COURT_T.backFade);
  makeRivals(w, backer, y, backer === you(w) ? `since you took ${x.name}'s side` : `since ${backer.name} took ${callName(w, x)}'s side`, { quiet: true });
  markOn(w, y, backer, COURT_T.backAgainst, `Took ${callName(w, x)}'s side`, COURT_T.backFade, { slight: true, why: `since ${callName(w, backer)} took ${callName(w, x)}'s side` });
  w.backing = was;
  stale(w);
  w.hooks?.court?.({ kind: 'back', by: backer.side, on: y.side, at: w.time });
  return true;
}
// Your button on x's page.
export function backByYou(w, x, y) {
  const a = personOf(w, x), b = personOf(w, y);
  if (!back(w, you(w), a, b)) return { ok: false, text: 'That cannot be done now.' };
  const text = `You take ${a.name}'s side against ${b.name}.`;
  w.log(text, 1);
  w.chron?.(text);
  return { ok: true, text };
}
// A rivalry has formed between a and b (ties.js): every house lord who is a friend of one and thinks little of the other
// takes his friend's side, once.
export function onRivalry(w, a, b) {
  if (w.backing || !a || !b) return;
  for (const H of w.houses) {
    if (!H.index || H.bandit || H.invader || H.alive === false) continue;
    const L = lordOf(w, H.index);
    if (!L || L === a || L === b) continue;
    for (const [x, y] of [[a, b], [b, a]]) {
      if (!friends(w, L, x) || opinionOf(w, L, y).total > COURT_T.backAt) continue;
      if (!back(w, L, x, y)) continue;
      if (y === you(w)) {
        const text = `**${L.name} takes ${x.name}'s side.** ${L.sex === 'f' ? 'She' : 'He'} is your rival now.`;
        w.log(text.replace(/\*\*/g, ''), 1);
        w.hooks?.herald?.({ house: H, person: L, title: `${L.name} takes ${x.name}'s side`, text });
      } else if (w.knows?.(H.index)) w.log(`${L.name} takes ${callName(w, x)}'s side against ${callName(w, y)}.`, 2);
    }
  }
}

// ---- riding together: what a ride beside someone would make (V2-5's Muster row) ----

export function rideNote(w, p, others = []) {
  const out = [];
  for (const q of others) {
    if (!q || q === p || !q.alive) continue;
    if (rivals(w, p, q)) { out.push(`Rivals with ${callName(w, q)}`); continue; }
    if (tieOf(w, p, q)) continue;
    const bonds = (x, y) => (x.marks || []).filter(m => m.kind === 'bond' && m.of === y.pid && w.time - m.at < m.fade).length;
    if (bonds(p, q) === OPINION_T.friendBonds - 1 && opinionOf(w, p, q).total + OPINION_T.bond >= OPINION_T.friendAt && opinionOf(w, q, p).total + OPINION_T.bond >= OPINION_T.friendAt)
      out.push(q === you(w) ? 'One more battle beside you and you are friends' : p === you(w) ? `One more battle beside ${q.name} and you are friends` : `One more battle beside ${q.name} and they are friends`);
  }
  return out[0] || '';
}

// The line under a house's family: children raised away from home.
export function wardLine(w, h) {
  const out = [...wardsOf(w, 0).filter(p => p.family === h).map(p => `${firstName(p.name)}, your ward`),
    ...wardsOf(w, h).filter(p => p.family === 0).map(p => `Your ${relationTo(w, p, you(w))} ${firstName(p.name)}, raised there`)];
  return out.join(' · ');
}

// ---- the people the events are about (events.js) ----

const here = (w, p) => !!p && p.alive && !p.gone && !p.hold && !p.ward && !armyOf(w, p.pid);
// Every way an event could be about someone now: a list of its `extra`, one drawn by the event.
export function eventPeople(w, id) {
  const me = you(w);
  if (!me) return [];
  if (id === 'feudFlares') {
    const court = w.people.filter(p => p !== me && here(w, p) && p.side === 0 && isGrown(w, p));
    const out = [];
    for (let i = 0; i < court.length; i++) for (let j = i + 1; j < court.length; j++) if (rivals(w, court[i], court[j])) out.push({ a: court[i], b: court[j] });
    return out;
  }
  if (id === 'suitor') return askable(w, 0).flatMap(h => {
    const pair = matches(w, h, 0)[0];
    return pair && here(w, pair[0]) && here(w, pair[1]) && pair[1] !== me ? [{ h, theirs: pair[0], mine: pair[1] }] : [];
  });
  if (id === 'childIll') return w.people.filter(p => p.alive && !p.hold && p.born !== null && !isGrown(w, p) && (p.family === 0 && !p.ward || p.ward?.by === 0)).map(child => ({ child }));
  if (id === 'friendAsks') return w.houses.filter(H => H.index && !H.bandit && !H.invader && H.alive !== false).flatMap(H => {
    const L = lordOf(w, H.index);
    if (!L || L.hold || !friends(w, L, me)) return [];
    return w.houses.filter(o => o.index && o.index !== H.index && w.atWar(H.index, o.index) && warScore(w, H.index, o.index) < 0).map(o => ({ h: H.index, lord: L, foe: o.index }));
  });
  if (id === 'brotherWord') return w.houses.filter(H => H.index && !H.bandit && !H.invader && H.alive !== false && w.knows(H.index)).flatMap(H => {
    const L = lordOf(w, H.index);
    if (!L) return [];
    const cold = opinionOf(w, L, me).total;
    return familyOf(w, H.index).filter(p => p !== L && here(w, p) && p.side === H.index && isGrown(w, p) && !friends(w, p, me) && opinionOf(w, p, me).total >= cold + 15).map(p => ({ h: H.index, p, lord: L }));
  });
  if (id === 'challenge') return w.houses.filter(H => H.index && H.alive !== false && w.atWar(0, H.index)).flatMap(H => {
    const L = lordOf(w, H.index);
    return L && !L.hold && rivals(w, L, me) && isGrown(w, L) ? [{ h: H.index, lord: L }] : [];
  });
  return [];
}

// ---- the open way out of every lock (orchestrator's ruling, 2026-11-29, for the creator to confirm) ----
// A friendship holds a house off war, "but if they want to attack you bad enough, they insult you to end the
// friendship": the same for a ward, a hostage, a marriage tie made in play, an alliance and goodwill. Truces, a trial's
// honour, a knee, your claim's answers and born kin are not locks of this kind.
export function locksOn(w, h, s) {
  const a = lordOf(w, h), b = lordOf(w, s), out = [];
  if (!a || !b || h === s) return out;
  if (friends(w, a, b)) out.push('friend');
  if (childThere(w, h, s)) out.push('ward');
  if (gaveSurety(w, h, s)) out.push('hostage');
  if (married(w, h, s) || (a.spouse === b.pid && a.wedAt > 0 && !tieSetAside(w, h, s))) out.push('marriage');
  if ((h === 0 || s === 0) && w.dip?.[h || s]?.allied) out.push('alliance');
  if (s === 0 && h > 0 && opinionOf(w, a, b).total > 30 && !brokeFree(w, h, 0)) out.push('goodwill');
  return out;
}
// A house that has broken off with side s, and not been mended, is held by its goodwill no longer for a while.
export const mendedLately = (w, h) => w.time - (w.houses[h]?.ai?.mendedAt ?? -1e9) < COURT_T.mendHolds;
export const brokeFree = (w, h, s) => w.houses[h]?.ai?.broke?.on === s && w.time < w.houses[h].ai.broke.at + COURT_T.brokeFree;

// Side h breaks openly with side s: every lock between them at once, one wait, one telling. Nothing here counts as a
// broken word: it is done in the open and before any blow. Returns the locks broken, or null if there were none.
export function breakWith(w, h, s, { place = null } = {}) {
  const a = lordOf(w, h), b = lordOf(w, s), locks = locksOn(w, h, s);
  if (!a || !b || (h > 0 && s === 0 && mendedLately(w, h))) return null;
  const theirWards = wardsOf(w, h).filter(p => p.family === s), ownWards = wardsOf(w, s).filter(p => p.family === h);
  const theirKin = hostagesOf(w, s, h), ownKin = hostagesOf(w, h, s);
  const kinds = [...new Set([...locks, ...(theirWards.length ? ['ward'] : []), ...(theirKin.length ? ['hostage'] : [])])];
  if (!kinds.length) return null;
  const mine = s === 0, byYou = h === 0, said = [];
  const she = a.sex === 'f', his = she ? 'her' : 'his', them = mine ? 'you' : b.name;
  const named = p => (mine && p.family === 0 ? `your ${relationTo(w, p, you(w))} ${firstName(p.name)}` : p.name);
  const slight = (n, text, more = {}) => markOn(w, b, a, n, text, COURT_T.breakFade, { slight: true, brk: true, why: 'since the break', ...more });
  if (locks.includes('friend')) {
    insult(w, a, b, { place, quiet: true });
    said.push(mine ? 'ends your friendship' : `ends ${his} friendship with ${them}`);
  }
  for (const p of theirWards) { said.push(`sends ${named(p)} home`); wardHome(w, p); }
  for (const p of ownWards) { said.push(`takes ${mine ? firstName(p.name) : p.name} back${mine ? ' from your court' : ''}`); wardHome(w, p); }
  for (const p of theirKin) { said.push(`sends ${named(p)} home`); home(w, p, '', true); }
  for (const p of ownKin) { said.push(`asks for ${mine ? firstName(p.name) : p.name} back`); home(w, p, '', true); }
  if (theirWards.length || ownWards.length) slight(COURT_T.breakSlight, 'Ended the fostering with a cold word');
  if (theirKin.length || ownKin.length) slight(COURT_T.breakSlight, 'Gave up the surety between us');
  if (locks.includes('marriage')) {
    if (h > 0 && s > 0) (w.betrayed ||= {})[pairKey(h, s)] = true;
    else if (w.dip?.[h || s]) w.dip[h || s].betrayed = true;
    markOn(w, b, a, -GRUDGES.spurned.n, 'Set aside our marriage tie', GRUDGES.spurned.fade, { kind: 'spurned', slight: true, brk: true, why: 'since the break' });
    said.push(`sets aside the marriage between ${mine ? 'your houses' : 'the houses'}`);
  }
  if (locks.includes('alliance') && w.dip?.[h || s]) {
    w.dip[h || s].allied = false;
    slight(COURT_T.breakSlight, 'Ended our alliance');
    said.push('ends the alliance');
  }
  if (locks.includes('goodwill')) {
    slight(COURT_T.breakSlight, 'Turned from our goodwill');
    said.push('turns from your goodwill');
  }
  // (every other lord holds each of them, but the friendship's own insult, which stays as it was)
  const cost = kinds.filter(k => k !== 'friend').length;
  if (cost) for (const o of w.houses) {
    if (!o.index || o.index === h || o.index === s || o.bandit || o.invader || o.alive === false) continue;
    const lord = lordOf(w, o.index);
    if (lord) markOn(w, lord, a, COURT_T.breakOthers * cost, `Broke off with ${mine ? 'you' : w.houses[s].name}`, COURT_T.breakFade);
  }
  const mins4 = Math.round(OPINION_T.insultWait / 60);
  if (byYou) {
    if (w.dip?.[s]) w.dip[s].youInsulted = w.time;
    const text = `You break openly with ${FACTIONS[s].name}: you ${said.join(', ').replace(/ends your/g, 'end your')}.`;
    w.log(`You have broken openly with ${FACTIONS[s].name}. You may march on them in ${mins4} minutes.`, 1);
    w.chron?.(text);
  } else {
    const ai = w.houses[h].ai ||= {};
    ai.insulted = { on: s, at: w.time, kinds };
    ai.broke = { on: s, at: w.time };
    const what = said.length > 1 ? `${said.slice(0, -1).join(', ')} and ${said.at(-1)}` : said[0];
    if (mine) {
      const text = `**${a.name} ${what}.** ${she ? 'She' : 'He'} means to be free of you. In ${mins4} minutes ${his} house may come for you as any house may. A gift sent in that time may yet mend it.`;
      w.log(text.replace(/\*\*/g, ''), 1);
      w.chron?.(`${a.name} broke openly with you.`);
      w.hooks?.herald?.({ house: FACTIONS[h], person: a, title: `${a.name} means to be free of you`, text });
    } else if (w.knows?.(h) || w.knows?.(s)) w.log(`${a.name} breaks openly with ${FACTIONS[s].name}.`, 2);
    w.hooks?.insult?.({ by: h, on: s, at: w.time });
  }
  stale(w);
  w.hooks?.court?.({ kind: 'break', by: h, on: s, locks: kinds, at: w.time });
  return kinds;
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
  // By need, one thing a think: a child at a court it has come to mistrust comes home first; then a feast gone an hour
  // overdue; then a match; then a child to raise, if it has none (that costs no gold, so it never takes a feast's); then
  // any feast it can.
  if (askBack(w, H)) return;
  const overdue = w.time - (w.feasts?.[H.index] ?? 0) >= 3600;
  if (overdue && houseFeast(w, H)) return;
  if (proposeMarriage(w, H)) return;
  if (offerFoster(w, H)) return;
  houseFeast(w, H);
}
