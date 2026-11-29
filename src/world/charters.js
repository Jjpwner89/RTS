// A charter at each rank (specs/CHARTERS.md): at Lord, Count and Duke you choose one of three
// ways of ruling, and it lasts the campaign. The trade-off is the two you pass over.
//
// One table, one lookup. CHARTERS holds each charter's rank, name, lean and numbers; its text
// is written from those numbers (charterText), so no number is written twice. Every formula a
// charter touches asks chartered(w, side, key) where the formula lives and reads the number
// off the row it gets back. A village (economy.js) asks through town.charter, set by the world.
//
// Kept in w.charters = { [side]: { Lord: key, Count: key, Duke: key } }, yours and the houses'
// alike. The houses take theirs at the same ranks by places held (rankOf), by temper (LEAN).
// V2 "Heroes" will add the lord's own skills beside these: a new row is a key, a rank, a lean,
// its numbers and its text; a new kind of holder is another entry in w.charters.
import { FACTIONS, placeSight } from './world.js';
import { rankOf } from './arriere.js';
import { cutCost } from '../walls.js';
import { stale } from './opinion.js';

const part = f => (Math.abs(f - 1 / 3) < 0.01 ? 'a third' : { 0.2: 'a fifth', 0.25: 'a quarter', 0.5: 'half' }[f] || `${Math.round(f * 100)}%`);
const pct = f => `${Math.round(f * 100)}%`;

export const CHARTER_RANKS = ['Lord', 'Count', 'Duke'];
const ORDER = ['Reeve', 'Lord', 'Count', 'Duke', 'King'];

// lean: what kind of ruling it is, for a house's temper to choose by (LEAN).
export const CHARTERS = {
  marcher: { rank: 'Lord', name: 'Marcher lord', as: 'a marcher lord', lean: 'war', icon: 'spears', men: 10, serve: 180,
    text: C => `The countryside sends ${C.men} more men a place when you muster, and serves ${C.serve / 60} minutes longer.` },
  roads: { rank: 'Lord', name: 'Steward of the roads', as: 'a steward of the roads', lean: 'trade', icon: 'caravan', wagons: 1, faster: 0.2,
    text: C => `A second wagon may be out from every village at once; your haulers, wagons and carts go ${part(C.faster)} faster.` },
  castellan: { rank: 'Lord', name: 'Castellan', as: 'a castellan', lean: 'build', icon: 'keep', cut: 0.3,
    text: C => `Walls, towers, gates and keep levels cost ${pct(C.cut)} less; hired masons come free.` },

  tourney: { rank: 'Count', name: 'Lord of the tourney', as: 'a lord of the tourney', lean: 'war', icon: 'crown', fees: 0.5, pay: 1 / 3,
    text: C => `Drill and knights' hall fees are ${pct(C.fees)} less; drilled and elite men draw ${part(C.pay)} less pay.` },
  merchant: { rank: 'Count', name: 'Merchant prince', as: 'a merchant prince', lean: 'trade', icon: 'gold', markets: 0.3, hire: 0.25,
    text: C => `Your markets and caravans earn ${pct(C.markets)} more; a sellsword company's hire price is ${part(C.hire)} less.` },
  warden: { rank: 'Count', name: 'Warden of the roads', as: 'a warden of the roads', lean: 'build', icon: 'village', mood: 8, settle: 1 / 3,
    text: C => `No outlaw hideout springs up within sight of your places; your villages are ${C.mood} happier and draw newcomers ${part(C.settle)} faster.` },

  kingmaker: { rank: 'Duke', name: 'Kingmaker', as: 'a kingmaker', lean: 'court', icon: 'crown', opinion: 10, vassals: 0.5,
    text: C => `Every house thinks ${C.opinion} better of you; your vassals send ${pct(C.vassals)} more men.` },
  iron: { rank: 'Duke', name: 'Iron duke', as: 'an iron duke', lean: 'war', icon: 'spears', cap: 300, engines: 0.5,
    text: C => `Your armies hold ${C.cap} more men; siege engines cost ${pct(C.engines)} less.` },
  cities: { rank: 'Duke', name: 'Builder of cities', as: 'a builder of cities', lean: 'build', icon: 'keep', level: 1, homes: 0.25,
    text: C => `Every building in your seat works as one level higher, and its homes hold ${part(C.homes)} more.` },
};
for (const [key, C] of Object.entries(CHARTERS)) C.key = key;

export const charterText = key => CHARTERS[key].text(CHARTERS[key]);
// The three a rank offers, in the table's order.
export const chartersAt = rank => Object.values(CHARTERS).filter(C => C.rank === rank);

// A house chooses by its lord's temper: the charter of its lean at that rank, or the nearest
// lean the rank has (no rank offers all four).
export const LEAN = {
  raider: ['war'], hothead: ['war'], merchant: ['trade', 'build'], builder: ['build'], turtler: ['build'], schemer: ['court', 'trade'],
};
export function charterFor(trait, rank) {
  const at = chartersAt(rank);
  for (const lean of LEAN[trait] || []) { const C = at.find(c => c.lean === lean); if (C) return C; }
  return null;
}

// ---- the lookup ----

// What a side holds: { Lord: key, ... } and, in order of rank, the rows.
export const heldBy = (w, side) => w.charters?.[side] || {};
export const charterOf = (w, side) => CHARTER_RANKS.map(r => CHARTERS[heldBy(w, side)[r]]).filter(Boolean);
// The one question every formula asks: this side's row for `key` if it holds that charter, else null.
export function chartered(w, side, key) {
  const C = CHARTERS[key];
  if (!C) { console.warn(`[charters] no charter called "${key}"`); return null; }
  return side !== null && side !== undefined && w?.charters?.[side]?.[C.rank] === key ? C : null;
}

// A side's rank: yours as the realm panel gives it, a house's by places held.
export const rankOfSide = (w, side) => (side === 0 ? w.rank : rankOf(w.pois.filter(p => p.owner === side && p.kind !== 'camp').length));
const reached = (w, side, rank) => ORDER.indexOf(rankOfSide(w, side)) >= ORDER.indexOf(rank);
// The lowest rank a side has reached without taking its charter.
export const owedRank = (w, side) => CHARTER_RANKS.find(r => reached(w, side, r) && !heldBy(w, side)[r]) || null;
// The next rank's three, to look forward to: the first charter rank not yet reached.
export const nextRank = (w, side) => CHARTER_RANKS.find(r => !reached(w, side, r)) || null;

// Take a charter: once a rank, at a rank reached, never changed.
export function takeCharter(w, side, key) {
  const C = CHARTERS[key];
  if (!C) return { ok: false, why: 'No such charter' };
  const mine = heldBy(w, side);
  if (mine[C.rank]) return { ok: false, why: `The charter of ${CHARTERS[mine[C.rank]].as} is already taken: a charter lasts the campaign` };
  if (!reached(w, side, C.rank)) return { ok: false, why: `From the rank of ${C.rank}` };
  ((w.charters ??= {})[side] ??= {})[C.rank] = key;
  stale(w);   // (a kingmaker's word weighs at once: opinion.js)
  if (side === 0) {
    w.chron(`You took the charter of ${C.as}.`);
    w.log(`You took the charter of ${C.as}. ${charterText(key)}`, 0);
  } else if (w.time > 30 && w.knows?.(side)) w.log(`${FACTIONS[side].name} has taken the charter of ${C.as}.`, 2);
  return { ok: true, C };
}

// The card put to you (the choice prompt, as the coronation's): three charters, each with its
// words; time stands still while you choose.
export function charterCard(w, rank) {
  const mine = charterOf(w, 0);
  const choices = chartersAt(rank).map(C => ({
    label: C.name, text: charterText(C.key), icon: C.icon, ok: true, why: '',
    run: () => { const r = takeCharter(w, 0, C.key); w.charterAsk = null; return r.ok ? `You took the charter of ${C.as}.` : { ok: false, text: `${r.why}.` }; },
  }));
  return { id: 'charter', rank, image: null, cards: true, at: w.home,
    title: `A ${rank.toLowerCase()}'s charter`,
    text: `${mine.length ? `You are ${list(mine.map(C => C.as))}. ` : ''}Choose how you will rule as a ${rank.toLowerCase()}. One of the three is yours for the rest of the campaign; the other two you pass over for good.`,
    choices };
}
const list = xs => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0]);

// Every few seconds: each house at a rank takes the charter that fits its temper, and you are
// offered the lowest one you are owed (a rank just reached, or a campaign loaded above a rank
// without one), one card at a time. `w.charterAsk` (not saved) is the card now out, so a reload
// offers it again; `w.charterDue` lets the rank's herald be read first.
export function tickCharters(w) {
  for (const H of FACTIONS) {
    if (!H.index || !H.alive || H.bandit || H.invader) continue;
    const rank = owedRank(w, H.index);
    if (!rank) continue;
    const C = charterFor(H.trait, rank);
    if (!C) { if (!(H.noCharter ??= {})[rank]) { H.noCharter[rank] = true; console.warn(`[charters] ${H.name} (${H.trait}) has no charter to take at ${rank}`); } continue; }
    takeCharter(w, H.index, C.key);
  }
  const rank = owedRank(w, 0);
  if (!rank || w.charterAsk || w.winner !== null || !w.hooks.choice || w.time < (w.charterDue || 0)) return;
  w.charterAsk = rank;
  w.hooks.choice(charterCard(w, rank));
}

// Warden of the roads: the outlaw hideouts' spawn rule (outlaws.js watchedBy) asks this before a hideout springs up at
// `spot` ({ x, z }): true where `side` holds the charter and the spot is within sight of one of its places, however
// thinly held (a lookout's sight, further than a garrison alone watches).
export function wardenWatches(w, side, spot) {
  return !!chartered(w, side, 'warden') && (w.pois || []).some(p => p.owner === side && !p.hideout && Math.hypot(p.x - spot.x, p.z - spot.z) < placeSight(p));
}

// ---- small sums the formulas share ----

// A cost with a share cut off (walls.js, which the battle loads without the world).
export { cutCost };
// A price in gold with a share cut off.
export const cutGold = (gold, f) => (f ? Math.round(gold * (1 - f)) : gold);

// The words for a panel: "Marcher lord · Merchant prince", each with its text for a tooltip ('' with none).
export const charterLine = (w, side) => charterOf(w, side).map(C => `<b title="${charterText(C.key)}">${C.name}</b>`).join(' · ');
// What a house's lord is known to rule as, in the scout's words ('' with none).
export const rulesAs = (w, side) => (charterOf(w, side).length ? `${FACTIONS[side].lord} rules as ${list(charterOf(w, side).map(C => C.as))}` : '');
// Yours, with the next rank's three in grey so the next choice is always in sight. `full`: their words written out
// under them (the Realm screen), not only on hover.
export function charterAhead(w, full = false) {
  const mine = charterLine(w, 0), next = nextRank(w, 0);
  const held = mine ? `<p class="charters">Your charter${charterOf(w, 0).length > 1 ? 's' : ''}: ${mine}</p>` : '';
  if (!next) return held;
  const three = chartersAt(next);
  return held + (full
    ? `<p class="charters next">At ${next}, one of:</p>${three.map(C => `<p class="charters next"><b>${C.name}.</b> ${charterText(C.key)}</p>`).join('')}`
    : `<p class="charters next">At ${next}: ${three.map(C => `<span title="${charterText(C.key)}">${C.name}</span>`).join(' · ')}</p>`);
}
