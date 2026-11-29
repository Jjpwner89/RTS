// Wyrdstone and the Academy (specs/V3_1_WYRDSTONE_AND_ACADEMY.md). The stone lies in a few places (wyrdmap.js puts it
// there); a lode is dug for whoever holds it, from the rank of Count, into one store for the whole side (w.wyrd[side]):
// no building, hauling, trade or upkeep. It is spent on two things only: founding the Academy and training each mage.
// The same rules for every side. The numbers are all in WYRD_T.
import { WYRD_T, placeLodes } from './wyrdmap.js';
import { rankOfSide } from './charters.js';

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
  const owner = p.visible ? p.owner : p.known?.owner;
  const who = owner === 0 ? 'you' : owner === null || owner === undefined ? 'nobody' : owner === w.bandits ? 'outlaws' : w.houses[owner]?.name;
  return `Wyrdstone. Held by ${who}. It is dug for its holder from the rank of ${WYRD_T.digRank}.`
    + (p.owner === 0 ? ` It gives you a stone every ${WYRD_T.digEvery / 60} minutes.` : '');
}

// ---- digging ----

// The world's five-second tick: each lode adds to its holder's store, and the first one to come into sight is told of.
export function tickWyrd(w, dt) {
  for (const p of lodes(w)) {
    if (!digs(w, p.owner)) continue;
    p.wyrdDug = (p.wyrdDug || 0) + dt / WYRD_T.digEvery;
    while (p.wyrdDug >= 1 - 1e-6) {
      p.wyrdDug = Math.max(0, p.wyrdDug - 1);
      (w.wyrd ||= {})[p.owner] = wyrdOf(w, p.owner) + 1;
      (w.wyrdTally ||= {})[p.owner] = (w.wyrdTally[p.owner] || 0) + 1;   // (all ever dug, for checks and the simulator)
    }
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
  w.hooks.herald?.({ house: w.houses[0], title: 'The humming stone', text: `A scholar has come to your court. The pale stone at ${names} is wyrdstone, she says, and with it a great city can raise an Academy and make mages. From today the stone is dug for you at any of those places you hold. ${later}` });
  w.chron('A scholar told you what wyrdstone is.');
}
