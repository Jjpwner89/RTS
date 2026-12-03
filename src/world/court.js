// What you do with people (specs/V2_4_ACTIONS.md): the feast, the one gift to anyone, freeing a captive for nothing,
// marriages between houses, wards (a child raised at another court, in friendship, or because a beaten house or a
// vassal of yours was made to give one), and the houses doing the same among themselves and to you (thinkCourt). Every
// number is in COURT_T. A house's court decisions draw no w.rand(): their rolls are the lord's own (people.js roll).
import { FACTIONS } from './world.js';
import { OPINION_T } from './opinion-table.js';
import { personOf, lordOf, familyOf, heirOf, isHeir, age, isGrown, relationTo, firstName, roll, married, matches, match, armyOf, youngKin, childFor, grownIn, ensureHeir } from './people.js';
import { opinionOf, markOn, met, stale, sway, grudge, giftTo } from './opinion.js';
import { GRUDGES } from './opinion-table.js';
import { rivals, friends, bond, blood, tieOf, makeRivals, betray, befriendNow, endRivalry, lordsRivals, hasInsulted, insult, takeBackInsult } from './ties.js';
import { LORD_T, skill, lordsDeal, diplomacyFrom } from './lordsheet.js';
import { holdingsOf, living, vassalGift, GIFT } from './vassals.js';
import { banCost } from './arriere.js';
import { warScore } from './warbook.js';
import { freeCaptive, beset, captiveName, alight, leaveHosts, assignCaptain } from './captains.js';
import { dowryFor, offerResting, offerDeclined } from './diplomacy.js';
import { thinkPlot } from './plots.js';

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
  // a ward made to be given: the war score the peace term needs, what the child holds against the keeper, what their
  // lord holds while the child is there, and what he feels if you send them home unasked
  wardScore: 40, wardResent: -15, wardResentFade: 1800, wardForced: -5, wardForcedHome: 10, wardForcedFade: 1800,
  // who is sent: a child under suretyTo years, so they stay a while (about 9 to 16 minutes); with none, a young cousin
  // of sentAge years is sent for. A vassal has at most vassalChildren children for this; the others mind it.
  suretyTo: 10, sentAge: 6, vassalChildren: 3, houseChildren: 3, wardOthers: -3, wardOthersFade: 1200,
  // what every other lord holds against a keeper who marches on the family of a child he keeps
  dishonour: -15, dishonourFade: 3600,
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

// ---- the one gift: to anyone, from their page (a house's card asks the same of its lord) ----

// The house whose lord `p` is, but yours (0: not one).
const houseLed = (w, p) => { const h = p.family ?? p.side; return h > 0 && lordOf(w, h) === p ? h : 0; };
// Why `p` cannot be sent a gift ('' if they can); null if it does not apply to them at all.
export function giftBar(w, p) {
  const me = you(w);
  if (!p?.alive || p === me || p.gone) return null;
  const h = houseLed(w, p), vassal = p.kind === 'vassal' && p.side === 0;
  if (h && (!FACTIONS[h]?.alive || !w.dip?.[h])) return null;
  if (!h && !vassal && !met(w, me, p)) return null;
  if (vassal && p.prison) return 'They are in your dungeon';
  const side = p.side;
  if (side !== null && side !== 0 && w.atWar(0, side)) return 'You are at war with them';
  if (p.hold && p.hold.by !== 0) return 'Nothing reaches them where they are held';
  return FACTIONS[0].gold < GIFT ? `Needs ${GIFT} gold` : '';
}
// What it does depends on who gets it: a house's lord takes it for his house (and it mends an insult), a vassal keeps the
// gold, anyone else thinks the better of you for a while.
export function giftPerson(w, pid) {
  const p = personOf(w, pid), bar = giftBar(w, p);
  if (bar === null || bar) return { ok: false, text: `${bar || 'No gift can be sent them'}.` };
  FACTIONS[0].gold -= GIFT;
  const h = houseLed(w, p);
  let text = `${p.name} accepts your gift.`;
  if (h) {
    const H = FACTIONS[h];
    giftTo(w, h);
    // A gift in the wait after his insult is the apology (ties.js F1a): the insult is gone and so is the wait.
    const sorry = takeBackInsult(w, h);
    if (sorry) w.log(sorry.friends ? `Your gift mends it with ${H.lord}: you are friends again.` : sorry.kinds.includes('friend') && sorry.kinds.length === 1 ? `Your gift answers ${H.lord}'s insult. The matter is closed, though you are friends no longer.` : `Your gift mends it: ${H.lord} will not march on you for this.`, 1);
    text = `${H.lord} accepts your gift.`;
  } else if (p.kind === 'vassal' && p.side === 0) text = vassalGift(w, p);
  else markOn(w, p, you(w), COURT_T.gift, 'Your gifts', COURT_T.giftFade);
  stale(w);
  return { ok: true, text };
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

// ---- wards (child.ward = { by, since, at, forced? }: side and family stay their own) ----
// A ward is a child raised at another's court: asked for in friendship, or made to be given by a beaten house (peace.js)
// or a vassal of yours, and staying until grown unless sent home. A great house's ward is no lock (creator, 2026-11-30:
// "ward can declare war, but if i have your ward, then others will think im dishonorable"): see wardWar. A vassal whose
// child you keep stays loyal in deed (ties.js holdsFaith).

const FOSTERED = 'Raised at your court', TAKEN = 'Taken from home as a ward';
export const isWard = p => !!p?.alive && !!p.ward;
export const wardsOf = (w, by) => w.people.filter(p => isWard(p) && p.ward.by === by);
const sonOr = p => (p.sex === 'f' ? 'daughter' : 'son');
const young = (w, p) => { const a = age(w, p); return a !== null && a >= COURT_T.childFrom && !isGrown(w, p); };
const courtOfName = h => (h === 0 ? 'your' : `${FACTIONS[h]?.name}'s`);
// Whether side `by` has a child of house h at its court.
export const hasWard = (w, by, h) => w.people.some(p => isWard(p) && p.ward.by === by && p.family === h);
// The vassal a ward is the child of, or null (a child of a great house).
export const wardVassal = (w, p) => (p.family === null || p.family === undefined ? w.vassals.find(v => p.parents?.includes(v.pid)) || null : null);
// Whose child they are: their house's lord, or their vassal father or mother.
const parentOf = (w, p) => wardVassal(w, p) || lordOf(w, p.family);
// "your sister Aelis" for one of yours, else their name.
export const wardName = (w, p) => (p.family === 0 ? `your ${relationTo(w, p, you(w))} ${firstName(p.name)}` : p.name);

const sendable = (w, p) => p.alive && !p.gone && !p.hold && !p.ward && young(w, p) && age(w, p) < COURT_T.suretyTo;
// The child house h would be made to give: the youngest of its blood who is not the heir, else the heir. null: it has
// none of an age to send, and sends for a cousin (giveWard).
export function wardFrom(w, h) {
  const L = lordOf(w, h), heir = heirOf(w, h);
  const kids = familyOf(w, h).filter(p => p !== L && p.side === h && p.bornOf === h && sendable(w, p)).sort((a, b) => b.born - a.born);
  return kids.find(p => p !== heir) || kids[0] || null;
}
// (a cousin is sent for however large the family, but not while it is full of children already)
export const canGiveWard = (w, h) => !!lordOf(w, h) && (!!wardFrom(w, h) || familyOf(w, h).filter(p => !isGrown(w, p)).length < COURT_T.houseChildren);

// The child goes to side `by`'s seat. `forced`: made to be given, not asked for in friendship.
export function startFoster(w, by, p, { forced = false } = {}) {
  const seat = feastSeat(w, by), L = lordOf(w, by);
  if (!seat || !L || !p?.alive || p.ward) return false;
  const army = armyOf(w, p.pid);
  alight(w, p);
  leaveHosts(w, p);
  if (army && !army.gone) assignCaptain(w, army);
  p.ward = { by, since: Math.round(w.time), at: seat.id, ...(forced ? { forced: true } : {}) };
  markOn(w, p, L, 0, by === 0 ? FOSTERED : `Raised at ${L.name}'s court`, Infinity, { kind: 'ward' });
  if (forced) markOn(w, p, L, COURT_T.wardResent, TAKEN, COURT_T.wardResentFade);
  stale(w);
  const h = p.family, child = p.name, left = mins(grownIn(w, p));
  if (by === 0 || h === 0) {
    const text = by === 0 ? `${child} comes to ${seat.name} ${forced ? `as your ward, and stays until grown (${left} min)` : 'to be raised at your court'}.`
      : forced ? `${cap(wardName(w, p))} goes to ${FACTIONS[by].name} as their ward, kept at ${seat.name} until grown (${left} min).`
      : `Your ${relationTo(w, p, you(w))} ${firstName(child)} goes to be raised at ${FACTIONS[by].name}'s court.`;
    w.log(text, 1);
    w.chron?.(text);
    if (forced && h === 0) w.hooks?.herald?.({ house: FACTIONS[by], person: p, title: `${firstName(child)} goes as a ward`, text });
  } else if (w.knows?.(by) || w.knows?.(h)) {
    const text = `${child} of ${FACTIONS[h].name} goes to be raised at ${FACTIONS[by].name}'s court.`;
    w.log(text, 2);
    w.chron?.(text);
  }
  w.hooks?.court?.({ kind: forced ? 'surety' : 'foster', by, on: h, at: w.time });
  return true;
}
// A beaten house `giver` is made to send a child to `holder`'s court (a peace's ward term).
export function giveWard(w, giver, holder) {
  const p = canGiveWard(w, giver) && feastSeat(w, holder) ? wardFrom(w, giver) || youngKin(w, giver, COURT_T.sentAge) : null;
  if (!p) { console.warn(`[court] ${FACTIONS[giver]?.name} has nobody, or ${FACTIONS[holder]?.name} no seat, for a ward`); return false; }
  return startFoster(w, holder, p, { forced: true });
}

// ---- a vassal's child ----

const vassalKid = (w, v) => w.people.filter(p => p.parents?.includes(v.pid) && sendable(w, p)).sort((a, b) => b.born - a.born)[0] || null;
// Why you cannot demand a ward of vassal v ('' if you can); null if it does not apply to them at all.
export function demandWardBar(w, v) {
  if (!v || v.gone || v.prison || v.family === 0) return null;
  if (v.landless || !holdingsOf(w, v).length) return 'They hold no land: they are at your court already';
  if (!feastSeat(w, 0)) return 'You have no seat to keep a child at';
  const kept = w.people.find(p => isWard(p) && p.ward.by === 0 && p.parents?.includes(v.pid));
  if (kept) return `${firstName(kept.name)} is your ward already`;
  if (!vassalKid(w, v) && w.people.filter(p => p.alive && p.parents?.includes(v.pid)).length >= COURT_T.vassalChildren) return 'They have no child young enough to send';
  return '';
}
// The stick: v's child at your seat holds v to their word (ties.js holdsFaith: dues, men, no faction, no rising) until
// grown. v minds it, and so do your other vassals.
export function demandWard(w, v) {
  const bar = demandWardBar(w, v);
  if (bar === null || bar) return { ok: false, text: `${bar || 'No child can be asked of them'}.` };
  const me = you(w), child = vassalKid(w, v) || childFor(w, v, COURT_T.sentAge);
  betray(w, me, v);   // (asking it of a friend betrays them)
  startFoster(w, 0, child, { forced: true });
  v.refusing = false;
  if (w.faction) w.faction.members = w.faction.members.filter(id => id !== v.id);
  markOn(w, v, me, COURT_T.wardResent, 'Took my child as a ward', COURT_T.wardResentFade);
  for (const o of living(w)) if (o !== v) markOn(w, o, me, COURT_T.wardOthers, `You took ${v.name}'s child`, COURT_T.wardOthersFade);
  v.memory?.push({ at: Math.round(w.time), text: `Made to send you their ${sonOr(child)} ${firstName(child.name)} as a ward` });
  stale(w);
  return { ok: true, text: `${v.name} sends ${child.name}. While the child is with you, ${v.sex === 'f' ? 'she' : 'he'} will pay, send men and stand in no faction.` };
}

// Why `p` cannot come to side `by`'s court as a ward in friendship ('' if they can); null if it does not apply to them.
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
// A ward goes home: why ('' when grown); the fondness stays as it stands unless `lasting` is given.
export function wardHome(w, p) {
  const by = p.ward.by;
  const m = (p.marks || []).find(x => x.kind === 'ward' && x.of === lordOf(w, by)?.pid);
  p.ward = null;
  if (m) { m.fade = COURT_T.fosterHomeFade * 4; m.at = w.time; }   // (a childhood cut short is remembered a while)
  stale(w);
  return m;
}
const wardWords = (w, p) => (p.family === 0 ? `Your ${relationTo(w, p, you(w))} ${firstName(p.name)}` : p.name);
// You send your ward home: no cost; their lord is glad of it, gladder for one he was made to give.
export function sendWardHome(w, pid) {
  const p = personOf(w, pid);
  if (!isWard(p) || p.ward.by !== 0) return { ok: false, text: 'They are not your ward.' };
  const L = parentOf(w, p), name = p.name, forced = !!p.ward.forced, where = wardVassal(w, p)?.name || FACTIONS[p.family]?.name || 'their house';
  wardHome(w, p);
  if (forced) bond(w, p, you(w), 'Sent home before their time');
  if (L && L !== p) markOn(w, L, you(w), forced ? COURT_T.wardForcedHome : COURT_T.fosterHome, forced ? 'Sent my child home unasked' : 'Sent home in good health', forced ? COURT_T.wardForcedFade : COURT_T.fosterHomeFade);
  w.log(`${name} rides home to ${where}.`, 0);
  return { ok: true, text: `${name} rides home.` };
}
// Grown: home, with the fondness kept for good; a child fond enough is a friend at once.
function comeOfAge(w, p) {
  const by = p.ward.by, L = lordOf(w, by), v = wardVassal(w, p);
  const m = (p.marks || []).find(x => x.kind === 'ward' && x.of === L?.pid);
  p.ward = null;
  if (m) Object.assign(m, { n: COURT_T.fosterLasting, fade: Infinity });
  stale(w);
  const friend = L && opinionOf(w, p, L).total >= OPINION_T.friendAt && befriendNow(w, p, L, by === 0 ? 'since you raised them' : `since they were raised at ${L.name}'s court`);
  const home = v ? v.name : p.family === 0 ? 'you' : p.family > 0 ? `${p.sex === 'f' ? 'her' : 'his'} house` : 'home';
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
  const by = p.ward.by, h = p.family, v = wardVassal(w, p);
  p.ward = null;
  if (by === h) return;
  const L = v || lordOf(w, h), K = lordOf(w, by);
  if (!L || !K) return;
  if (h > 0) grudge(w, h, 'harm', p.name, by);
  else markOn(w, L, K, -GRUDGES.harm.n, `${p.name} died in their keeping`, GRUDGES.harm.fade, { kind: 'harm', slight: true, why: `since ${p.name} died in their keeping` });
  stale(w);
}
// Every few seconds (World.update): fondness grows, the grown go home, a child at a seat that changed hands goes home
// free, as does a vassal's child once that vassal is yours no longer, and a ward who has died is mourned.
export function tickWards(w) {
  for (const p of w.people) {
    if (!p.ward) continue;
    if (!p.alive) { wardDied(w, p); continue; }
    // (a card not answered before the game was left: it is put again)
    if (p.ward.attacked && p.ward.by === 0 && !w.askedFate?.has(p.pid) && w.atWar(0, p.family)) askFate(w, p);
    const by = p.ward.by, seat = w.byId[p.ward.at];
    if (!FACTIONS[by]?.alive || !seat || seat.owner !== by) {
      wardHome(w, p);
      if (by === 0 || p.family === 0) w.log(`${wardWords(w, p)} comes home: the court they were raised at has fallen.`, 1);
      continue;
    }
    const v = wardVassal(w, p);
    if (v?.gone) { wardHome(w, p); w.log(`${p.name} leaves your court: ${v.name} is your vassal no longer.`, 0); continue; }
    if (isGrown(w, p)) { comeOfAge(w, p); continue; }
    const m = (p.marks || []).find(x => x.kind === 'ward' && x.of === lordOf(w, by)?.pid);
    if (m) { const n = Math.min(COURT_T.fosterMax, Math.floor((w.time - p.ward.since) / 60 * COURT_T.fosterGrow)); if (n !== m.n) { m.n = n; stale(w); } }
  }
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
// Side i has declared war on j (World.declareWar). A ward holds nobody back, but a war with one between the two costs
// (creator, 2026-11-30): the family that marches on its child's keeper leaves the child in the keeper's hands, who may put
// it to death with no loss of standing; a keeper who marches on the family of a child he keeps is dishonoured, and every
// lord thinks the less of him.
export function wardWar(w, i, j) {
  for (const p of wardsOf(w, j).filter(p => p.family === i)) attacked(w, p);
  const kept = wardsOf(w, i).filter(p => p.family === j);
  if (kept.length) dishonoured(w, i, j, kept);
}
// Houses whose lords put a ward to death when its family marches on them; the others send the child home.
const MERCILESS = ['hothead', 'raider', 'schemer'];
// The family of ward p has gone to war on whoever keeps them: the keeper chooses.
function attacked(w, p) {
  const by = p.ward.by;
  if (by === 0) { p.ward.attacked = true; askFate(w, p); return; }
  const H = FACTIONS[by];
  if (MERCILESS.includes(H.trait)) { putToDeath(w, p); return; }
  const text = `${wardWords(w, p)} comes home unharmed: ${H.name} will not make a child pay for the war.`;
  wardHome(w, p);
  if (p.family === 0) { w.log(text, 1); w.chron?.(text); w.hooks?.herald?.({ house: H, person: p, title: `${firstName(p.name)} is spared`, text }); }
}
// Your card: the child of a house that has marched on you.
export function askFate(w, p) {
  (w.askedFate ||= new Set()).add(p.pid);
  const h = p.family, child = p.name, him = p.sex === 'f' ? 'her' : 'him';
  const stale_ = () => !p.alive || p.ward?.by !== 0;
  const home = () => { if (stale_()) return `${child} is no longer in your hands.`; wardHome(w, p); const text = `You send ${child} home unharmed.`; w.log(text, 0); w.chron?.(text); return text; };
  w.hooks?.choice?.({
    id: `ward-${p.pid}`, unlit: true, at: feastSeat(w, 0) || w.home, title: `${firstName(child)} is in your hands`,
    text: `${FACTIONS[h].name} has gone to war on you while ${child} is your ward. No lord will think the less of you, whatever you do with ${him}.`,
    choices: [
      { label: `Put ${him} to death`, ok: true, why: null, run: () => { if (stale_()) return `${child} is no longer in your hands.`; if (!w.atWar(0, h)) { delete p.ward.attacked; return 'The war is over: the moment has passed.'; } putToDeath(w, p); return `${child} is put to death.`; } },
      { label: `Send ${him} home`, ok: true, why: null, run: home },
    ],
  });
}
export function putToDeath(w, p) {
  const by = p.ward.by, h = p.family, seat = w.byId[p.ward.at], whose = h === 0 ? `Your ${relationTo(w, p, you(w))} ${p.name}` : `${p.name} of ${FACTIONS[h].name}`;
  p.ward = null;
  p.alive = false;
  p.died = { at: Math.round(w.time), how: 'executed', ...(seat ? { where: seat.name } : {}) };
  stale(w);
  if (h !== null && FACTIONS[h]?.alive) ensureHeir(w, h);
  const text = `${whose} has been put to death${by === 0 ? ' at your word' : ` by ${FACTIONS[by].name}`}.`;
  if (by === 0 || h === 0 || w.knows?.(by) || w.knows?.(h)) { w.log(text, by === 0 || h === 0 ? 1 : 2); w.chron?.(text); }
  if (h === 0) w.hooks?.herald?.({ house: FACTIONS[by], person: p, title: `${firstName(p.name)} is dead`, text: `${text} ${FACTIONS[by].lord} had warned you by holding them: you marched.` });
}
// Keeper k has gone to war on house j while keeping its children: the child goes home, its family holds it, and every
// other lord thinks the less of the keeper.
function dishonoured(w, k, j, kept) {
  const K = lordOf(w, k), L = lordOf(w, j);
  for (const p of kept) wardHome(w, p);
  if (!K || !L) return;
  markOn(w, L, K, -COURT_T.harmWar, `Made war while ${L.sex === 'f' ? 'her' : 'his'} child was at their table`, COURT_T.harmWarFade, { kind: 'harm', slight: true, why: `since the war on the child's house` });
  betray(w, K, L);
  const lords = [...w.houses.filter(o => !o.bandit && !o.invader && o.alive !== false && o.index !== k && o.index !== j).map(o => lordOf(w, o.index)), ...(k === 0 ? living(w) : [])];
  for (const o of lords) if (o && o !== K) markOn(w, o, K, COURT_T.dishonour, 'Marched on a family whose child they kept', COURT_T.dishonourFade);
  stale(w);
  const names = kept.map(p => p.name).join(' and ');
  if (k === 0) w.log(`You march on ${FACTIONS[j].name} while ${names} is your ward: the child goes home, and every lord thinks you dishonourable.`, 1);
  else if (j === 0) w.log(`${FACTIONS[k].name} marches on you while keeping ${names}: the child comes home, and every lord thinks the less of ${K.name}.`, 1);
  else if (w.knows?.(k) || w.knows?.(j)) w.log(`${FACTIONS[k].name} marches on ${FACTIONS[j].name} while keeping its child: the lords think it dishonourable.`, 2);
}

// A pressed claim (diplomacy.js claimLeague): every ward between you and house h goes home first, with no broken word on
// either side. Returns who, for the one herald the claim gives.
export function wardsHomeForClaim(w, h) {
  const said = [];
  for (const p of w.people.filter(p => isWard(p) && ((p.family === h && p.ward.by === 0) || (p.family === 0 && p.ward.by === h)))) {
    said.push(wardName(w, p));
    wardHome(w, p);
  }
  return said;
}
// A house that has come to think ill of the court its child is raised at asks the child back (not one it was made to
// give).
function askBack(w, H) {
  const h = H.index, L = lordOf(w, h);
  const p = w.people.find(p => isWard(p) && !p.ward.forced && p.family === h && opinionOf(w, L, lordOf(w, p.ward.by)).total < 0);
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
      text: `Send your ${relationTo(w, child, you(w))} ${firstName(child.name)} to be raised at ${H.name}'s court? If you march on them while the child is there, they may put the child to death.`,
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
      }   // (a side taken between others is their quarrel, on their cards: not your news)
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
  const till = p => (p.ward.forced ? ` (made to be given: home in ${mins(grownIn(w, p))} min)` : '');
  const out = [...wardsOf(w, 0).filter(p => p.family === h).map(p => `${firstName(p.name)}, your ward${till(p)}`),
    ...wardsOf(w, h).filter(p => p.family === 0).map(p => `Your ${relationTo(w, p, you(w))} ${firstName(p.name)}, raised there${till(p)}`)];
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

// ---- the open way out of a lock ----
// A friendship holds a house off war, "but if they want to attack you bad enough, they insult you to end the
// friendship": the same for an alliance and goodwill. Truces, a trial's
// honour, a knee, your claim's answers and born kin are not locks of this kind.
export function locksOn(w, h, s) {
  const a = lordOf(w, h), b = lordOf(w, s), out = [];
  if (!a || !b || h === s) return out;
  if (friends(w, a, b)) out.push('friend');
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
  const kinds = [...locks];
  if (!kinds.length) return null;
  const mine = s === 0, byYou = h === 0, said = [];
  const she = a.sex === 'f', his = she ? 'her' : 'his', them = mine ? 'you' : b.name;
  const slight = (n, text, more = {}) => markOn(w, b, a, n, text, COURT_T.breakFade, { slight: true, brk: true, why: 'since the break', ...more });
  if (locks.includes('friend')) {
    insult(w, a, b, { place, quiet: true });
    said.push(mine ? 'ends your friendship' : `ends ${his} friendship with ${them}`);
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
    } else if ((w.knows?.(h) || w.knows?.(s)) && kinds.some(k => k !== 'friend')) w.log(`${a.name} breaks openly with ${FACTIONS[s].name}.`, 2);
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
  thinkPlot(w, H);   // (a plot is laid in secret: it takes the place of nothing else)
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
