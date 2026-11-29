// What you do with people (specs/V2_4_ACTIONS.md): the feast, the gift to any person, freeing a captive for nothing,
// and the houses doing the same among themselves and to you (thinkCourt). Every number is in COURT_T. A house's court
// decisions draw no w.rand(): their rolls are the lord's own (people.js roll).
import { FACTIONS } from './world.js';
import { OPINION_T } from './opinion-table.js';
import { personOf, lordOf, familyOf, age, relationTo, firstName } from './people.js';
import { opinionOf, markOn, met, stale } from './opinion.js';
import { rivals, bond } from './ties.js';
import { holdingsOf, living, GIFT } from './vassals.js';
import { banCost } from './arriere.js';
import { freeCaptive, beset, captiveName } from './captains.js';

export const COURT_T = {
  // the feast: gold and food a guest, the warmth it leaves, how often
  feastBase: 50, feastGold: 8, feastFood: 3,
  feastWarm: 10, feastHosted: 1.5, feastFade: 1800,
  feastEvery: 900, feastEveryHouse: 1800,
  feastDecline: -10,             // a house's lord this cold to the host declines
  rivalsAtTable: -5,             // rivals at one table: each holds this of the other, and their warmth halves
  gift: 15, giftFade: 900,       // a gift to a person (the vassal's price and mark)
  courtEvery: 60,                // how often a house's court thinks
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
  houseFeast(w, H);
}
