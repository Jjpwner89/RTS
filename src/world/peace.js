// Peace is made on terms (specs/WARS.md), chosen by the side that proposes. Each needs a
// score, and the other side takes it by one rule, wouldAccept, used for your offers, the
// houses' answers and the peace between houses alike. The score is warbook.js; every
// number is its WAR_SCORE.
//
// A term is { kind, place } (place: a place's id, where one changes hands):
//   white    each keeps what it holds
//   tribute  the other pays gold
//   back     the other returns a place it took from the proposer
//   place    the other gives up a place on the proposer's border
//   knee     the other becomes the proposer's vassal (only to you)
//   claim    the other acknowledges your claim to the crown (only to you: crown.js)
//   ward     the other is made to send a child to the proposer's court, until grown (court.js)
//   return   the proposer gives back a place it took, for a peace
//   pay      the proposer offers the tribute itself
//   buy      you pay their price (the side behind)
import { FACTIONS } from './world.js';
import { WAR_SCORE, warOf, warScore, realSide } from './warbook.js';
import { act, peacePrice } from './diplomacy.js';
import { claimShows, acknowledgeBar, deedDone, handedBack, tickCrown } from './crown.js';
import { lordsRivals } from './ties.js';
import { COURT_T, wardFrom, canGiveWard, wardName, giveWard } from './court.js';

const T = WAR_SCORE;
const nameOf = i => (i === 0 ? 'you' : FACTIONS[i]?.name || 'them');
const short = i => (i === 0 ? 'you' : FACTIONS[i]?.short || 'them');
export const lordOf = i => (i === 0 ? 'You' : FACTIONS[i]?.lord || 'They');
const placeName = (w, id) => w.byId[id]?.name || 'that place';
const seatOf = (w, i) => (FACTIONS[i]?.seat?.owner === i ? FACTIONS[i].seat : null);
const minutes = s => `${['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][Math.round(s / 60)] || Math.round(s / 60)} minute${Math.round(s / 60) === 1 ? '' : 's'}`;

// ---- truces ----
// Yours with a house is dip[h].truceUntil; two houses' are kept in w.truces.
export function truceBetween(w, a, b) {
  if (a === 0 || b === 0) return (w.dip?.[a === 0 ? b : a]?.truceUntil ?? 0) > w.time;
  return (w.truces?.[w.warKey(a, b)] ?? 0) > w.time;
}
function setTruce(w, a, b) {
  const until = w.time + T.truce;
  if (a === 0 || b === 0) { const d = w.dip[a === 0 ? b : a]; d.truceUntil = Math.max(d.truceUntil, until); }
  else (w.truces ||= {})[w.warKey(a, b)] = until;
}

// ---- what can change hands ----

const borders = (w, p, side) => p.links.some(q => q.owner === side) || w.pois.some(q => q.owner === side && q.kind !== 'camp' && Math.hypot(p.x - q.x, p.z - q.z) < T.border);
// A place can be given up: not a seat, not a camp, and not while it is being fought over.
const givable = (w, p, from) => p.owner === from && p.kind !== 'camp' && seatOf(w, from) !== p && !p.town?.hostile && !(p.town?.underAttack);
// The loser's places a winner may ask for: on its border.
export const cedable = (w, loser, winner) => w.pois.filter(p => givable(w, p, loser) && borders(w, p, winner));
// The places `holder` took from `from` in this war and still holds.
export function takenFrom(w, holder, from) {
  return (warOf(w, holder, from)?.taken || []).filter(t => t.from === from).map(t => w.byId[t.place]).filter(p => p && givable(w, p, holder));
}

// ---- weariness ----

// A side wearies of a war as it runs and as it bleeds.
export function weariness(w, side, foe) {
  const R = warOf(w, side, foe), W = T.weary;
  if (!R) return 0;
  const long = Math.max(0, (w.time - R.since) / 60 - W.after) * W.perMinute;
  const bled = Math.min(1, (R.lost[side] || 0) / Math.max(1, R.men[side])) * W.losses;
  const poor = (FACTIONS[side]?.gold ?? 0) < W.purse ? W.empty : 0;
  return Math.min(W.most, (long + bled + poor) * (side === 0 ? 1 : W.temper[FACTIONS[side].trait] ?? 1));
}

// ---- the knee ----

// A seat under siege by the other side: besieged, stormed, or attacked.
function seatBesieged(w, loser, winner) {
  const s = seatOf(w, loser);
  if (!s) return false;
  if (w.armies.some(a => !a.gone && a.side === winner && a.siege?.p === s.id)) return true;
  if (winner === 0 && s.town?.hostile) return true;
  return loser === 0 && !!s.town?.attackers.some(g => g.house === winner && !g.leaving && !g.truce && g.mode !== 'hold');
}
// No kneeling to an army it hasn't met: its seat taken or under siege, or half the places it
// held when the war began lost.
export function kneeBroken(w, loser, winner) {
  const R = warOf(w, loser, winner);
  if (!R) return false;
  const seat = w.byId[R.seats[loser]];
  if (seat?.owner === winner || seatBesieged(w, loser, winner)) return true;
  const held = R.held[loser] || [], gone = held.filter(id => w.byId[id]?.owner === winner).length;
  return held.length > 0 && gone * 2 >= held.length;
}

// ---- may it be proposed ----

// Whether `from` may propose `term` to `to` at all: the score, and what it names.
export function termCheck(w, from, to, term) {
  const no = why => ({ ok: false, why });
  if (!realSide(w, from) || !realSide(w, to) || !w.atWar(from, to)) return no('You are not at war');
  const S = warScore(w, from, to), score = n => `Needs a war score of ${n}: yours is ${Math.round(S)}`;
  const k = term.kind;
  if (k === 'white' && from === 0 && warOf(w, from, to)?.leaguePeace) return { ok: true, offered: true };
  if (k === 'buy') {
    if (from !== 0) return no('Only you buy a peace');
    if (S >= 0) return no('Only the side losing the war pays for peace');
    const price = buyPrice(w, to);
    return FACTIONS[0].gold >= price ? { ok: true } : no(`Needs ${price} gold`);
  }
  if (k === 'pay') return S < 0 ? { ok: true } : no('Only the side losing the war pays');
  if (k === 'return') {
    if (!takenFrom(w, from, to).some(p => p.id === term.place)) return no('You hold no such place of theirs');
    // (the side behind offers a place back; one ahead only to a house that fights on for it)
    if (S >= 0 && freshLoss(w, to, from)?.id !== term.place) return no('Only the side behind offers a place back');
    return S >= T.need.white - T.returnWorth ? { ok: true } : no(score(T.need.white - T.returnWorth));
  }
  if (!(k in T.need)) return no('No such term');
  if (S < T.need[k] && !(k === 'knee' && from !== 0 && to === 0)) return no(score(T.need[k]));
  if (k === 'tribute' && !(FACTIONS[to].gold >= 0)) return no('They have no purse');
  if (k === 'ward' && !canGiveWard(w, to)) return no('They have no child to send');
  if (k === 'back' && !takenFrom(w, to, from).some(p => p.id === term.place)) return no(`${nameOf(to)} holds no place taken from you in this war`);
  if (k === 'place' && !cedable(w, to, from).some(p => p.id === term.place)) return no('It must be a place on your border, not their seat');
  if (k === 'claim') {
    if (from !== 0 || to === 0) return no('Only you claim the crown');
    if (!claimShows(w)) return no('From the rank of Duke');
    const bar = acknowledgeBar(w, to);
    if (bar) return no(bar);
  }
  if (k === 'knee') {
    // (a house's own offer to kneel is put to you as its proposal: from it, to you)
    if (from !== 0 && to === 0) return warScore(w, to, from) >= T.need.knee && kneeBroken(w, from, to) ? { ok: true } : no('It no longer offers its knee');
    if (from !== 0) return no('Houses do not kneel to one another');
    if (to === 0) return no('You kneel to nobody');
    if (!kneeBroken(w, to, from)) return no('Their seat must be taken or under siege, or half their places lost');
  }
  return { ok: true };
}

// ---- what each costs ----

export const tributeGold = (w, payer, receiver) => Math.round(T.tribute.base + T.tribute.per * Math.max(0, warScore(w, receiver, payer)));
export const buyPrice = (w, h) => peacePrice(w, h) + Math.round(T.buyPer * Math.max(0, -warScore(w, 0, h)));

// ---- would they take it ----

// The best a score of `s` buys: what a side ahead by it settles for.
function worth(s, knee) {
  const N = T.need;
  return knee && s >= N.knee ? N.knee : s >= N.place ? N.place : s >= N.tribute ? N.tribute : 0;
}
const VALUE = { white: 0, return: T.returnWorth, pay: T.need.tribute, tribute: T.need.tribute, back: T.need.back, place: T.need.place, knee: T.need.knee, get ward() { return T.need.ward; } };

// A house that has lost a place in this war, at about the other's strength, will not make
// peace on it until it has tried to win it back: the place it still means to have, or null.
export function freshLoss(w, side, foe, returned = null) {
  const R = warOf(w, side, foe);
  if (!R || warScore(w, foe, side) >= T.fresh.gives) return null;
  const r = w.strength(side) / Math.max(1, w.strength(foe));
  if (r < T.fresh.low || r > T.fresh.high) return null;
  for (const t of R.taken) {
    if (t.from !== side || t.failed || t.place === returned) continue;
    const p = w.byId[t.place];
    if (!p || p.owner !== foe) continue;
    // Eight minutes with nothing marching on it: it cannot win it back.
    const trying = w.armies.some(a => !a.gone && !a.wagon && a.side === side && !a.retreating && (a.target === p || a.path.at(-1) === p || a.siege?.p === p.id))
      || p.town?.attackers.some(g => g.house === side && !g.leaving && !g.truce && g.mode !== 'hold');
    if (!trying && w.time - t.at > T.fresh.wait) continue;
    return p;
  }
  return null;
}

// Whether `side` takes `term` from `from`: { ok, why }, the why in its lord's words.
export function wouldAccept(w, side, from, term) {
  const check = termCheck(w, from, side, term);
  if (!check.ok || check.offered) return check;
  const no = why => ({ ok: false, why });
  const k = term.kind;
  if (k === 'buy') return { ok: true };
  const S = warScore(w, from, side);   // how far the one proposing is ahead
  // A rival takes no white peace and no place handed back unless he is behind (ties.js R2).
  if (side !== 0 && (k === 'white' || k === 'return') && S <= 0 && lordsRivals(w, side, from)) return no('“Not while you live.”');
  // A fresh loss at even strength: no white peace and no tribute while the place is not offered back.
  if (['white', 'tribute', 'pay', 'return'].includes(k)) {
    const p = freshLoss(w, side, from, k === 'return' ? term.place : null);
    if (p) return no(`“Not while ${p.name} flies ${from === 0 ? 'your' : `${short(from)}'s`} banner.”`);
  }
  // A side behind takes what the score buys against it (termCheck has weighed that).
  if (S > 0 && ['white', 'tribute', 'back', 'place', 'knee', 'claim', 'ward'].includes(k)) return { ok: true };
  // The one who declared has not finished before it has begun.
  const R = warOf(w, side, from);
  if (k === 'white' && R.by === side && w.time - R.since < T.declarerWaits) return no('“I have only just begun.”');
  // A side ahead accepts nothing less than its score buys, less its weariness. (Only you take
  // a knee; with nothing on its border to ask for, a place's worth is gold.)
  let want = worth(-S - weariness(w, side, from), side === 0 && kneeBroken(w, from, side));
  if (want === T.need.place && !cedable(w, from, side).length && !takenFrom(w, from, side).length) want = T.need.tribute;
  if (VALUE[k] >= want) return { ok: true };
  return no(want >= T.need.place ? '“I am winning this war. Give me a place, or fight on.”' : '“I am winning this war. Pay me, or fight on.”');
}

// ---- making it ----

// What the peace says, to you or of two houses.
function words(w, from, to, term) {
  const truce = minutes(T.truce), p = term.place ? placeName(w, term.place) : '';
  const k = term.kind;
  // (a ward not yet named is a young cousin, sent for when the peace is made)
  const kid = k === 'ward' ? wardFrom(w, to) : null, child = kid ? kid.name : 'a young cousin of theirs';
  if (from !== 0 && to !== 0) {
    const A = short(from), B = short(to);
    const what = { white: 'each keeps what it holds', tribute: `${B} pays ${tributeGold(w, to, from)} gold`, pay: `${A} pays ${tributeGold(w, from, to)} gold`,
      back: `${B} returns ${p} to ${A}`, place: `${B} gives ${p} to ${A}`, return: `${A} returns ${p} to ${B}`, ward: `${B} sends ${child} to ${A}'s court as a ward` }[k];
    return `Peace between ${FACTIONS[from].name} and ${FACTIONS[to].name}: ${what}. Neither may attack the other for ${truce}.`;
  }
  const h = from === 0 ? to : from, you = from === 0;
  // (gold the payer's purse can't cover now comes over the minutes that follow)
  const gold = (n, payer) => { const now = Math.max(0, Math.min(n, Math.floor(FACTIONS[payer].gold || 0))); return `${n} gold${now < n ? ` (${now} at once, the rest over ${T.tribute.minutes} minutes)` : ''}`; };
  const what = {
    white: 'each keeps what it holds',
    tribute: you ? `they pay ${gold(tributeGold(w, h, 0), h)}` : `you pay ${gold(tributeGold(w, 0, h), 0)}`,
    pay: you ? `you pay ${gold(tributeGold(w, 0, h), 0)}` : `they pay ${gold(tributeGold(w, h, 0), h)}`,
    buy: you ? `you pay ${buyPrice(w, h)} gold` : '',
    back: you ? `they return ${p} to you` : `you return ${p} to them`,
    place: you ? `they give you ${p}` : `you give them ${p}`,
    return: you ? `you return ${p} to them` : `they return ${p} to you`,
    claim: 'they acknowledge your claim to the crown',
    ward: k !== 'ward' ? '' : you ? `they send ${child} to your court as a ward, until grown` : `you send ${kid ? wardName(w, kid) : 'a young cousin'} to their court as a ward, until grown`,
  }[k];
  return `Peace with ${FACTIONS[h].name}: ${what}. Neither side may attack for ${truce}.`;
}

// Tribute: as far as the loser's purse goes now, and the rest as a due every minute.
function payTribute(w, payer, receiver, amount) {
  const P = FACTIONS[payer], now = Math.max(0, Math.min(amount, Math.floor(P.gold || 0)));
  P.gold -= now;
  FACTIONS[receiver].gold += now;
  const rest = amount - now;
  if (rest > 0) (w.dues ||= []).push({ payer, to: receiver, left: rest, each: Math.ceil(rest / T.tribute.minutes), times: T.tribute.minutes, next: w.time + 60 });
  return { now, rest };
}
// Each minute, what is still owed. War between them again ends it.
export function tickDues(w) {
  for (const d of [...(w.dues || [])]) {
    const gone = !FACTIONS[d.payer]?.alive || !FACTIONS[d.to]?.alive, war = !gone && w.atWar(d.payer, d.to);
    const done = () => { w.dues.splice(w.dues.indexOf(d), 1); };
    const yours = d.payer === 0 || d.to === 0, other = d.payer === 0 ? d.to : d.payer;
    if (gone || war) {
      if (yours) w.log(war ? `The dues with ${nameOf(other)} stop: you are at war again.` : `The dues with ${nameOf(other)} end with the house.`, d.to === 0 ? 1 : 0);
      done();
      continue;
    }
    if (w.time < d.next) continue;
    d.next += 60;
    d.times--;
    const pay = Math.max(0, Math.min(d.each, d.left, Math.floor(FACTIONS[d.payer].gold || 0)));
    FACTIONS[d.payer].gold -= pay;
    FACTIONS[d.to].gold += pay;
    d.left -= pay;
    if (d.left <= 0 || d.times <= 0) {
      if (yours && d.left > 0) w.log(d.to === 0 ? `${FACTIONS[d.payer].name} could not pay the last ${d.left} gold it owed you.` : `You could not pay the last ${d.left} gold you owed ${FACTIONS[d.to].name}.`, 1);
      else if (yours) w.log(d.to === 0 ? `${FACTIONS[d.payer].name} has paid all it owed you.` : `You have paid ${FACTIONS[d.to].name} all you owed.`);
      done();
    }
  }
}

// Makes the peace on `term`: what the words say happens. Call it once wouldAccept (or you)
// has said yes. Returns the words.
export function makeTerms(w, from, to, term) {
  const yours = from === 0 || to === 0, h = from === 0 ? to : from;
  if (term.kind === 'knee') return act(w, to, 'vassal', true).text;
  const text = words(w, from, to, term);
  const gold = term.kind === 'tribute' ? tributeGold(w, to, from) : term.kind === 'pay' ? tributeGold(w, from, to) : term.kind === 'buy' ? buyPrice(w, h) : 0;
  const p = term.place ? w.byId[term.place] : null;
  // (peace first: it calls the men home from the place before it changes hands, World.standOff)
  w.makePeace(from, to, text);
  setTruce(w, from, to);
  if (term.kind === 'tribute') payTribute(w, to, from, gold);
  else if (term.kind === 'pay') payTribute(w, from, to, gold);
  else if (term.kind === 'buy') { FACTIONS[0].gold -= gold; FACTIONS[h].gold += gold; }
  else if (term.kind === 'claim') deedDone(w, to, 'claim');
  else if (term.kind === 'back' || term.kind === 'place') w.cede(p, from);
  else if (term.kind === 'ward') giveWard(w, to, from);
  else if (term.kind === 'return') w.cede(p, to);
  // A wall you took for your claim, handed back at this peace: they back you warmly (crown.js).
  if (term.kind === 'return' && from === 0) handedBack(w, to, p);
  if (term.kind === 'back' && to === 0) handedBack(w, from, p);
  if (yours) tickCrown(w);
  if (yours) {
    w.hooks.herald?.({ house: FACTIONS[h], title: `Peace with ${FACTIONS[h].name}`, text });
    w.hooks.sound?.('seal'); // audio
  }
  return text;
}

// You (or a house) propose `term` to `to`: refused with the reason, or made.
export function offerTerms(w, from, to, term) {
  const check = termCheck(w, from, to, term);
  const a = check.ok && to !== 0 ? wouldAccept(w, to, from, term) : check;
  if (!a.ok) {
    const text = check.ok ? `${lordOf(to)} refuses. ${a.why}` : `${a.why}.`;
    console.info(`peace refused (${nameOf(from)} to ${nameOf(to)}, ${term.kind}): ${a.why}`);
    return { ok: false, text };
  }
  return { ok: true, text: makeTerms(w, from, to, term) };
}

// ---- what a side may ask, best first ----

const people = p => p.town?.population ?? p.eco?.pop ?? 0;
// The terms `from` could demand of `to` now, the dearest first, each with its place.
export function demands(w, from, to) {
  const out = [];
  for (const p of cedable(w, to, from).sort((a, b) => people(b) - people(a))) out.push({ kind: 'place', place: p.id });
  for (const p of takenFrom(w, to, from)) out.push({ kind: 'back', place: p.id });
  if (canGiveWard(w, to)) out.push({ kind: 'ward' });
  out.push({ kind: 'tribute' });
  return out.filter(t => termCheck(w, from, to, t).ok);
}

// The peace between two houses (rivals.js thinkWars), by the one rule: a house ahead asks for
// the best the other will take; one weary of a war it is not winning asks for a white peace.
export function housePeace(w, a, b) {
  const S = warScore(w, a, b);
  if (S >= T.ask) for (const t of demands(w, a, b)) if (wouldAccept(w, b, a, t).ok) return makeTerms(w, a, b, t);
  const W = weariness(w, a, b);
  if (S >= T.need.white && W >= T.tired && S - W < T.ask && wouldAccept(w, b, a, { kind: 'white' }).ok) return makeTerms(w, a, b, { kind: 'white' });
  return null;
}

// ---- your list ----

// The terms you could put to house h now, each with what it needs and whether they would
// take it: { term, label, ok, why }. A place is a row each, so you pick the one.
export function termsFor(w, h) {
  const S = warScore(w, 0, h), out = [];
  const row = (term, label, need) => {
    const c = termCheck(w, 0, h, term), a = c.ok ? wouldAccept(w, h, 0, term) : c;
    out.push({ term, label, ok: a.ok, why: a.ok ? '' : a.why, need, may: c.ok });
  };
  // A term with no place to name yet still shows, with what it needs.
  const none = (kind, label, why) => out.push({ term: { kind }, label, ok: false, why: S < T.need[kind] ? `Needs a war score of ${T.need[kind]}: yours is ${Math.round(S)}` : why, may: false });
  row({ kind: 'white' }, warOf(w, 0, h)?.leaguePeace ? 'Accept white peace · each keeps their land' : 'White peace', T.need.white);
  row({ kind: 'tribute' }, `Tribute: they pay ${tributeGold(w, h, 0)} gold`, T.need.tribute);
  const mine = takenFrom(w, h, 0);
  for (const p of mine) row({ kind: 'back', place: p.id }, `They return ${p.name}`, T.need.back);
  // (never more than a handful of rows: the richest on your border)
  const theirs = cedable(w, h, 0).filter(p => !mine.includes(p)).sort((a, b) => people(b) - people(a)).slice(0, 3);
  for (const p of theirs) row({ kind: 'place', place: p.id }, `They give you ${p.name}`, T.need.place);
  if (!theirs.length && !mine.length) none('place', 'They give you a place', 'No place of theirs but their seat is on your border');
  if (canGiveWard(w, h)) row({ kind: 'ward' }, `They send a ward: ${wardFrom(w, h)?.name || 'a young cousin'}`, T.need.ward);
  else none('ward', 'They send a ward', 'They have no child to send');
  row({ kind: 'knee' }, 'They bend the knee', T.need.knee);
  if (claimShows(w) && !acknowledgeBar(w, h)) row({ kind: 'claim' }, 'Acknowledge my claim', T.need.claim);
  // (offered where it can matter: you are behind, or they fight on for that place)
  for (const p of takenFrom(w, 0, h)) if (S < 0 || freshLoss(w, h, 0)?.id === p.id) row({ kind: 'return', place: p.id }, `Give ${p.name} back for peace`, T.need.white - T.returnWorth);
  row({ kind: 'buy' }, `Buy peace: ${buyPrice(w, h)} gold`, null);
  return out;
}

// What a house would settle for now, in a line.
export function settleLine(w, h) {
  const lord = lordOf(h), mine = warScore(w, 0, h);
  if (mine > 0) {
    const give = demands(w, 0, h).find(t => wouldAccept(w, h, 0, t).ok);
    if (give) return give.kind === 'tribute' ? `${lord} would pay you tribute.` : give.kind === 'back' ? `${lord} would return ${placeName(w, give.place)}.` : `${lord} would give up ${placeName(w, give.place)}.`;
    if (wouldAccept(w, h, 0, { kind: 'white' }).ok) return `${lord} would take a white peace.`;
  } else {
    if (wouldAccept(w, h, 0, { kind: 'white' }).ok) return `${lord} would take a white peace.`;
    const back = takenFrom(w, 0, h).find(p => wouldAccept(w, h, 0, { kind: 'return', place: p.id }).ok);
    if (back) return `${lord} would make peace if you return ${back.name}.`;
    if (mine < 0) return `${lord} would sell you peace for ${buyPrice(w, h)} gold.`;
  }
  const p = freshLoss(w, h, 0);
  if (p) return `${lord} wants ${p.name} back first.`;
  const W = wouldAccept(w, h, 0, { kind: 'white' });
  return `${lord} will not hear of peace: ${W.why}`;
}

// ---- what a house puts to you ----

// What house h would put to you now, or null: { rest (offerResting's kind), title, quote, term }.
// Ahead, its terms; broken, its knee; far behind or weary, a peace it is ready to pay for.
export function proposal(w, h) {
  const H = FACTIONS[h], theirs = warScore(w, h, 0), yours = -theirs;
  if (!w.atWar(0, h)) return null;
  if (yours >= T.need.knee && kneeBroken(w, h, 0) && !w.dip[h].vassal) return { rest: 'kneel', title: `${H.lord} offers to bend the knee`, quote: 'I am beaten. Let my house serve yours.', term: { kind: 'knee' } };
  if (warOf(w, 0, h)?.leaguePeace) return null;   // Their standing offer is already in the house panel.
  if (theirs >= T.ask) {
    // (a house still after a place it lost asks for no gold)
    const term = demands(w, h, 0).find(t => !(t.kind === 'tribute' && freshLoss(w, h, 0)));
    if (!term) return null;
    const p = term.place ? placeName(w, term.place) : '';
    const mine = term.kind === 'ward' ? wardFrom(w, 0) : null, kin = mine ? wardName(w, mine).replace(/^your (\S+) .*/, '$1') : 'young cousin';
    const quote = term.kind === 'tribute' ? 'I am winning this war. Pay me, and my men go home.' : term.kind === 'ward' ? `Send me your ${kin}, and we are done.` : term.kind === 'back' ? `Give me back ${p}, and we are done.` : `Give me ${p}, and there will be peace.`;
    return { rest: 'terms', title: `${H.lord} sets terms`, quote, term };
  }
  const weak = w.strength(h) < w.strength(0) * T.weak && yours >= T.sue;
  if (!weak && weariness(w, h, 0) < T.tired) return null;
  if (freshLoss(w, h, 0)) return null;
  const sue = term => ({ rest: 'peace', title: `${H.lord} sues for peace`, term,
    quote: term.kind === 'pay' ? 'Take my gold, and let us have done.' : term.kind === 'return' ? `Take ${placeName(w, term.place)} back, and let us have done.` : 'Enough blood has been spilled. Let there be peace between our houses.' });
  if (yours >= T.ask || !termCheck(w, h, 0, { kind: 'white' }).ok) {
    const give = takenFrom(w, h, 0)[0];
    return sue(give && termCheck(w, h, 0, { kind: 'return', place: give.id }).ok ? { kind: 'return', place: give.id } : { kind: 'pay' });
  }
  return sue({ kind: 'white' });
}

// What accepting it does, in words.
export const proposalWords = (w, h, term) => (term.kind === 'knee' ? `${FACTIONS[h].name} becomes your vassal: peace, a share of its taxes and its backing for your claim.` : words(w, h, 0, term).replace(/^Peace with [^:]+: (.)/, (m, c) => c.toUpperCase()));

// You accept it. The war may have changed since it was put: then it no longer stands.
export function acceptProposal(w, h, term) {
  const c = termCheck(w, h, 0, term);
  if (!c.ok) {
    const text = `${FACTIONS[h].lord}'s terms no longer stand: ${c.why.toLowerCase()}.`;
    console.info(`peace refused (${FACTIONS[h].name}'s terms): ${c.why}`);
    w.log(text, 1);
    return { ok: false, text };
  }
  return { ok: true, text: term.kind === 'knee' ? act(w, h, 'vassal', true).text : makeTerms(w, h, 0, term) };
}
