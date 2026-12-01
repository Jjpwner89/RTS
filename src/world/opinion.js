// The one opinion model (specs/V2_3_RELATIONSHIPS.md). What one person thinks of another is never stored: it is summed
// each time from how they meet the world (nature), the facts between their two sides (standing) and what they remember
// of the other (marks). opinionOf is the only way any code reads an opinion, and markOn (with mark in vassals.js and
// grudge below) the only way one is written.
//
// A mark is { of, n, text, at, fade, kind?, place? } on the person who holds it (p.marks): `of` is who it is about,
// and it fades evenly from n to nothing over `fade` seconds. A mark whose `kind` is a key of GRUDGES is a grievance:
// the wrongs the houses decide wars, leagues and the pounce on.
//
// Until V2-6 writes the real rule of succession, a house's marks go with the house when its lord changes (people.js
// setHouseLord).
import { wayWithPeople, traitReactions, hasLordTrait } from './lordsheet.js';
import { OPINION_T, BASE, NATURE_WORDS, GRUDGES, grievanceWords, ENVOY, WORDS } from './opinion-table.js';
import { COURT_T } from './court.js';
import { personOf, lordOf, married, age, familyOf, heirOf, relationTo, oldTie, firstName } from './people.js';
import { TAUNTS } from './realm.js';
import { vassalReasons, vassalPride, seatPower, kinWarmth, living, prisoners } from './vassals.js';
import { chartered } from './charters.js';
import { CROWN_T } from './crown.js';
import { tieReasons, courtVoices, slighted, makeRivals, rivals, friends, tieRecord } from './ties.js';

export { OPINION_T, BASE, GRUDGES, ENVOY, WORDS };

const person = (w, x) => (x === null || x === undefined ? null : typeof x === 'object' ? x : personOf(w, x));
const you = w => lordOf(w, 0);
// The side p is the lord of, or null.
export const sideLed = (w, p) => (p && p.side !== null && p.side !== undefined && w.houses[p.side]?.lordPid === p.pid ? p.side : null);
// How much of a mark is left at time `at`.
const left = (m, at) => (m.fade === Infinity ? 1 : Math.max(0, 1 - (at - m.at) / m.fade));
const lower = s => s[0].toLowerCase() + s.slice(1);

// ---- the cache ----
// A house reads its opinion of you many times a think. Kept a second, and dropped at once when a mark or tie is written,
// or anything else calls stale() (a war, a treaty, a dealing of yours: a paused game must not show yesterday's number).
// A vassal's is summed fresh each time, as it always was.
const caches = new WeakMap();
export function stale(w) { w.opinionStamp = (w.opinionStamp | 0) + 1; }
function cacheOf(w) {
  let C = caches.get(w);
  if (!C || C.stamp !== (w.opinionStamp | 0) || w.time - C.at >= 1 || w.time < C.at) caches.set(w, C = { at: w.time, stamp: w.opinionStamp | 0, map: new Map() });
  return C.map;
}

// ---- reading ----

// Reasons as a hover says them: "+40 Your houses are joined by marriage · -10 Your lands press on theirs".
export const reasonsTip = why => why.map(([n, text]) => `${n > 0 ? '+' : '−'}${Math.abs(n)} ${text}`).join(' · ');

// House h's lord as a person (checks).
export const houseLord = (w, h) => lordOf(w, h);

// What `a` thinks of `b` (people, or their pids): { total, why: [[n, text], ...] }, biggest first; total is their sum,
// held to -100 ... 100. `at` looks ahead (marks fade, wants and feuds weigh more).
export function opinionOf(w, a, b, at = w.time) {
  const p = person(w, a), q = person(w, b);
  if (!p || !q) return { total: 0, why: [] };
  if (at !== w.time || p.kind === 'vassal') return sum(w, p, q, at);
  const map = cacheOf(w), key = `${p.pid}:${q.pid}`;
  let out = map.get(key);
  if (!out) map.set(key, out = sum(w, p, q, at));
  return out;
}
// What the lord of house h thinks of the lord of side `of` (you, when not given): the number the houses decide by.
export function houseOpinion(w, h, of = 0) {
  const a = lordOf(w, h), b = lordOf(w, of);
  return a && b ? opinionOf(w, a, b).total : 0;
}
// And why, as a hover says it.
export const houseWhy = (w, h) => (lordOf(w, h) ? reasonsTip(opinionOf(w, lordOf(w, h), you(w)).why) : '');

// Whether the thing a 'holds' mark stands for is still p's (succession.js): the place (a vassal's, or a sworn house's),
// or the title.
const stillHeld = (w, p, m) => (m.title ? (p.title || 0) >= m.title : m.site === undefined ? true
  : p.kind === 'vassal' ? !p.gone && w.byId[m.site]?.vassal === p.id : w.byId[m.site]?.owner === p.side);

function sum(w, p, q, at) {
  const why = [];
  const add = (n, text) => { n = Math.round(n); if (n) why.push([n, text]); };
  const mine = you(w), led = sideLed(w, p), theirs = sideLed(w, q), toYou = !!mine && q.pid === mine.pid;
  const vassal = p.kind === 'vassal' && toYou;
  if (led !== null && led > 0) {
    // A house's lord: his temper, and what stands between the two sides.
    const H = w.houses[led];
    if (H.invader) add(OPINION_T.northWar, 'At war with the whole realm');
    else {
      add(BASE[H.trait] ?? 0, NATURE_WORDS[H.trait]);
      if (theirs !== null && theirs !== led) standing(w, led, theirs, add);
      // (a child of theirs being raised at that side's court: court.js)
      if (theirs !== null && theirs !== led) for (const x of w.people) if (x.alive && x.ward && x.family === led && x.ward.by === theirs) add(x.ward.forced ? COURT_T.wardForced : COURT_T.fosterParent, `${firstName(x.name)} is ${x.ward.forced ? 'held at' : 'at'} ${theirs === 0 ? 'your' : `${w.houses[theirs].short}'s`} court`);
      // (one of theirs held as surety by that side weighs on the lord while it lasts: court.js)
    }
  } else if (vassal) vassalReasons(w, p, at, add);
  else if (p.family > 0 && p.side === p.family && theirs !== null && theirs !== p.family) family(w, p, q, theirs, at, add);
  if (led !== null && led > 0 && toYou && !w.houses[led].invader) courtVoices(w, p, add);
  marks(w, p, q, at, add);
  tieReasons(w, p, q, add);
  // A member of a house's family with no memory or tie of their own takes a little of their lord's warmth.
  if (led === null && !vassal && p.family > 0 && p.side === p.family && theirs !== null && theirs !== p.family && !p.marks?.some(m => m.of === q.pid) && !tieRecord(w, p, q)) {
    const L = lordOf(w, p.family), warm = L && L !== p ? sum(w, L, q, at).total : 0;
    const gap = warm - why.reduce((n, [k]) => n + k, 0);
    if (warm >= 10 && gap > 0) add(gap * OPINION_T.kinLean, `Hears ${firstName(L.name)} speak well of ${toYou ? 'you' : q.name}`);
  }
  add(wayWithPeople(w, q), 'A way with people');   // (a lord's diplomacy, to anyone: lordsheet.js)
  for (const [n, text] of traitReactions(w, p, q, led, vassal)) add(n, text);   // (their traits: lordsheet.js)
  if (vassal) vassalPride(w, add);
  why.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]));
  return { total: Math.max(-100, Math.min(100, why.reduce((n, [k]) => n + k, 0))), why };
}

// Marks fade evenly to nothing; those of the same words add up.
function marks(w, p, q, at, add) {
  const by = new Map();
  for (const m of p.marks || []) {
    if (m.of !== q.pid || m.kind === 'holds' && !stillHeld(w, p, m)) continue;
    const k = left(m, at);
    if (k > 0) by.set(m.text, (by.get(m.text) || 0) + m.n * k);
  }
  for (const [text, n] of by) add(n, text);
}

// A member of a house's family who is not its lord, about the lord of another side: the house's standing in full, none
// of the lord's nature, and half the house's wrongs. Young children have no view.
function family(w, p, q, s, at, add) {
  const h = p.family, H = w.houses[h], a = age(w, p);
  if (!H || H.alive === false || H.bandit || H.invader || (a !== null && a < OPINION_T.kinAge)) return;
  standing(w, h, s, add);
  const L = lordOf(w, h);
  const by = new Map();
  for (const m of L?.marks || []) {
    if (m.of !== q.pid || !GRUDGES[m.kind]) continue;
    const k = left(m, at);
    if (k > 0) by.set(m.text, (by.get(m.text) || 0) + m.n * k * OPINION_T.kinShare);
  }
  for (const [text, n] of by) add(n, `Their house: ${lower(text)}`);
}

// Whether your lands and house h's touch.
function bordering(w, h) {
  const mine = w.pois.filter(p => p.owner === 0), theirs = w.pois.filter(p => p.owner === h);
  return mine.some(p => p.links.some(q => q.owner === h)) || theirs.some(p => mine.some(q => Math.hypot(p.x - q.x, p.z - q.z) < 300));
}

// The facts between house h and side s, worked out each time. What only you have (treaties, a league, charters, an envoy)
// counts only toward you.
export function standing(w, h, s, add) {
  const H = w.houses[h];
  if (s > 0 && married(w, h, s)) add(40, 'Your houses are joined by marriage');
  else if (s > 0 && oldTie(w, h, s)) add(OPINION_T.oldTie, 'Kin by an old marriage');
  if (s === 0) {
    const d = w.dip?.[h];
    if (!d) return;
    const tie = married(w, h);
    if (tie) add(40, 'Your houses are joined by marriage');
    if (d.allied) add(20, 'Allied with you');
    if (d.vassal) add(10, 'Sworn to you');
    add(chartered(w, 0, 'kingmaker')?.opinion || 0, 'The kingmaker\'s word');
    if (d.claim?.done?.warm) add(CROWN_T.warm, `You handed back ${w.byId?.[d.claim.done.place]?.name || 'their wall'}`);
    if (w.atWar(0, h)) add(-40, 'At war with you');
    if (w.coalition?.members.includes(h)) add(-15, 'Leagued against you');
    else if (!d.allied && !tie && bordering(w, h)) add(-10, 'Your lands press on theirs');
    // (an oathbreaker's name is what this reason goes by: no second penalty, V2-7 rule 4)
    if (d.broken) add(-d.broken * 15, `${hasLordTrait(lordOf(w, 0), 'oathbreaker') ? 'An oathbreaker: you' : 'You'} broke your word (${d.broken} time${d.broken === 1 ? '' : 's'})`);
    add(kinWarmth(w, h), 'Their kin are your vassals');
    add(seatPower(w, 'envoy'), 'Your envoy\'s smooth words');
    const ratio = w.strength(0) / Math.max(1, w.strength(h));
    if (ratio > 2) add(H.trait === 'schemer' || H.trait === 'merchant' ? 15 : H.trait === 'hothead' ? -5 : 5, 'Your strength');
  } else if (w.atWar(s, h)) add(-40, `At war with ${w.houses[s].name}`);
  // A lord likes you more when you fight the house he hates: so between any two.
  for (const o of w.houses) if (o.index !== h && o.index !== s && !o.bandit && w.atWar(h, o.index) && w.atWar(s, o.index)) add(10, o.index === 0 ? 'Both fight you' : `You both fight ${o.name}`);
}

// ---- writing ----

// `holder` remembers `about` for a while (fade Infinity: for good). `extra`: kind, place, at...
export function markOn(w, holder, about, n, text, fade = OPINION_T.jumpFade, extra = {}) {
  const p = person(w, holder), q = person(w, about);
  if (!p || !q) { console.warn(`[opinion] a mark with nobody to hold it or to be about: ${text}`); return null; }
  const { why, ...kept } = extra;
  const m = { of: q.pid, n, text, at: w.time, fade, ...kept };
  (p.marks ||= []).push(m);
  stale(w);
  // A slight that leaves them thinking badly enough makes rivals (ties.js).
  if (m.slight) slighted(w, p, q, why || `since ${text[0].toLowerCase()}${text.slice(1)}`, m.place || null);
  return m;
}
// A great house you can sway: not you, the bandits or the north (nothing moves its mind).
const swayable = (w, h) => h > 0 && !!w.houses[h] && !w.houses[h].bandit && !w.houses[h].invader && !!lordOf(w, h);
// Something house h's lord will remember of you for a while: what was once a jump of the house's opinion.
export function sway(w, h, n, text, fade = OPINION_T.jumpFade, extra = {}) {
  if (!n || !swayable(w, h) || !you(w)) return null;
  return markOn(w, lordOf(w, h), you(w), n, text, fade, extra);
}
// Lifts (or, `over`, lowers) the lord's opinion of you to `line`, if it is not past it already.
export function swayTo(w, h, line, text, fade, over = false) {
  stale(w);
  const now = houseOpinion(w, h);
  if (over ? now > line : now < line) sway(w, h, line - now, text, fade);
}
// A memory of you let go (the respect of a trial won, once you make war on them).
export function unsway(w, h, text) {
  const L = lordOf(w, h), mine = you(w);
  if (L?.marks && mine) L.marks = L.marks.filter(m => m.of !== mine.pid || m.text !== text);
  stale(w);
}
// A gift to a house: all the gifts it remembers never weigh more than the cap.
export function giftTo(w, h) {
  const held = (lordOf(w, h)?.marks || []).filter(m => m.of === you(w)?.pid && m.text === WORDS.gift).reduce((n, m) => n + m.n * left(m, w.time), 0);
  sway(w, h, Math.min(OPINION_T.giftHouse, OPINION_T.giftCap - held), WORDS.gift);
}
// Marks that have faded out are dropped (grievances are kept: they are counted, ten against a side).
export function pruneMarks(w) {
  for (const p of w.people) {
    if (p.marks?.length && p.marks.some(m => !GRUDGES[m.kind] && left(m, w.time) <= 0)) p.marks = p.marks.filter(m => GRUDGES[m.kind] || left(m, w.time) > 0);
  }
}

// ---- grievances ----
// A wrong held against a side (you, when `by` is not given): the lord of house h remembers it of that side's lord.
export function grudge(w, h, kind, place = '', by = 0, more = null) {
  const H = w.houses[h];
  if (!H || h === 0 || H.bandit || H.invader || !GRUDGES[kind] || by === h || (by && (!w.houses[by] || w.houses[by].bandit || w.houses[by].invader))) return;
  const holder = lordOf(w, h), about = lordOf(w, by);
  if (!holder || !about) { console.warn(`[opinion] no lord to hold or answer for a ${kind} grievance (${h}, ${by})`); return; }
  // A town taken, a village burned, a father killed, a broken word: slights. (Nothing of a trial of arms is.)
  const trial = !!w.trial?.fighting && h === w.trial.h, text = grievanceWords(kind, place, more, by ? w.houses[by].short : null);
  const since = `since ${by ? text : text[0].toLowerCase() + text.slice(1)}`;
  markOn(w, holder, about, -GRUDGES[kind].n, text, GRUDGES[kind].fade, { kind, place, at: Math.round(w.time), ...more, ...(!trial && SLIGHTS.has(kind) ? { slight: true, why: since } : {}) });
  // A lord who fell: the heir is his killer's rival, whatever he thought of him.
  if (kind === 'father' && !trial) makeRivals(w, holder, about, since, { place });
  // Ten at most against any one side.
  const theirs = holder.marks.filter(m => m.of === about.pid && GRUDGES[m.kind]);
  if (theirs.length > OPINION_T.grievancesMax) holder.marks.splice(holder.marks.indexOf(theirs.find(m => m.kind !== 'father')), 1);
}
const SLIGHTS = new Set(['took', 'burned', 'father', 'broke', 'harm', 'spurned']);
// The live grievances house h's lord holds against side `by`'s lord, each with what it weighs now.
function live(w, h, by = 0) {
  const L = lordOf(w, h), about = lordOf(w, by);
  if (!L?.marks || !about) return [];
  return L.marks.filter(m => m.of === about.pid && GRUDGES[m.kind] && w.time - m.at < m.fade)
    .map(m => ({ ...m, weight: -m.n * (m.fade === Infinity ? 1 : 1 - (w.time - m.at) / m.fade) }));
}
export const grudgeWeight = (w, H, by = 0) => live(w, H.index, by).reduce((n, g) => n + g.weight, 0);
export const grudgeLines = (w, H) => live(w, H.index).sort((a, b) => b.weight - a.weight).map(g => GRUDGES[g.kind].why(g.place, g));
// Whether house h's lord holds a grievance of this kind against a side, live or not.
export const holdsGrievance = (w, h, kind, by = 0) => {
  const about = lordOf(w, by);
  return !!about && !!lordOf(w, h)?.marks?.some(m => m.of === about.pid && m.kind === kind);
};
// A house's older grievances for a lord fallen are let go (captains.js, before the new one is written).
export function dropFathers(w, h) {
  const L = lordOf(w, h);
  if (L?.marks) L.marks = L.marks.filter(m => m.kind !== 'father');
  stale(w);
}
// Grievances against you written since `since` are struck out (a trial of arms keeps no grudge for its dead).
export function forgiveSince(w, h, since) {
  const L = lordOf(w, h), mine = you(w);
  if (L?.marks && mine) L.marks = L.marks.filter(m => m.of !== mine.pid || !GRUDGES[m.kind] || m.at < Math.floor(since));
  stale(w);
}
// A lord still sore over a place he lost goes back for it first, from you or from a house.
export const wantsBack = (w, H, p) => p.owner !== null && live(w, H.index, p.owner).some(g => g.kind === 'took' && g.place === p.name);
// A taunt: one of his two heaviest grudges more often than not, else one of his house's sayings.
export function tauntFor(w, H) {
  // (a rival's taunt comes from the rivalry first: ties.js R2)
  const L = lordOf(w, H.index), mine = you(w);
  if (L && mine && rivals(w, L, mine)) {
    const at = live(w, H.index).sort((a, b) => b.at - a.at).find(g => g.place)?.place;
    return at ? `We will meet, you and I, as at ${at}.` : 'We will meet, you and I.';
  }
  const top = live(w, H.index).sort((a, b) => b.weight - a.weight).slice(0, 2), g = top[Math.floor(w.rand() * top.length)];
  if (g && w.rand() < 0.75) return GRUDGES[g.kind].line(g.place, g);
  const says = TAUNTS[H.trait] || H.taunts;   // (the north has its own)
  return says?.[Math.floor(w.rand() * says.length)];
}
// What house h's lord holds against side `of` when he weighs a war, a league or bad terms: his grievances, and a rivalry.
export const illWill = (w, h, of = 0) => grudgeWeight(w, w.houses[h], of) + (rivals(w, lordOf(w, h), lordOf(w, of)) ? OPINION_T.rivalIll : 0);

// ---- who has met, and the people you know (specs/V2_3_RELATIONSHIPS.md 3.4 and 7.1) ----

const courtOf = p => p.family ?? p.side;
// Whether a and b have met: one court, a lord or a family the other's side knows (every house knows every house), or
// either remembers the other or is tied to them.
export function met(w, a, b) {
  const sa = courtOf(a), sb = courtOf(b);
  if (sa !== null && sa !== undefined && sa === sb) return true;
  const knows = (side, h) => (side === 0 ? h === 0 || w.knows(h) : side !== null && side !== undefined);
  const la = sideLed(w, a), lb = sideLed(w, b);
  if ((lb !== null && knows(sa, lb)) || (la !== null && knows(sb, la))) return true;
  if ((b.family !== null && b.family !== undefined && knows(sa, b.family)) || (a.family !== null && a.family !== undefined && knows(sb, a.family))) return true;
  return !!a.marks?.some(m => m.of === b.pid) || !!b.marks?.some(m => m.of === a.pid) || !!w.ties?.some(t => (t.a === a.pid && t.b === b.pid) || (t.a === b.pid && t.b === a.pid));
}

// A family member with no view yet: under kinAge, and not a lord.
export const tooYoung = (w, p) => sideLed(w, p) === null && p.born !== null && p.born !== undefined && age(w, p) < OPINION_T.kinAge;

// The people of your realm and of the houses you know, as the People tab groups them. Each person once.
export function peopleGroups(w) {
  const mine = you(w), seen = new Set();
  const take = list => list.filter(p => p && p.alive && !seen.has(p.pid) && seen.add(p.pid));
  const byBirth = (a, b) => (a.born ?? 0) - (b.born ?? 0) || a.pid - b.pid;
  const ordered = h => {
    const L = lordOf(w, h), heir = heirOf(w, h);
    return [L, heir, ...familyOf(w, h).filter(p => p !== L && p !== heir).sort(byBirth)];
  };
  const family = take(ordered(0));
  const low = new Map(living(w).map(v => [v, opinionOf(w, v, mine).total]));
  // (a vassal's child who is your ward stands under them: of no great house, they are listed nowhere else)
  const kept = w.people.filter(p => p.alive && p.ward?.by === 0 && p.family === null);
  const vassals = take(living(w).sort((a, b) => (troubled(w, b) ? 1 : 0) - (troubled(w, a) ? 1 : 0) || low.get(a) - low.get(b)).flatMap(v => [v, ...kept.filter(p => p.parents?.includes(v.pid))]));
  const dungeon = take(prisoners(w));
  const captains = take(w.captains.filter(c => c.side === 0).sort((a, b) => b.level - a.level || a.pid - b.pid));
  const magesOfSide = h => w.people.filter(p => p.kind === 'mage' && p.side === h).sort((a, b) => (b.magic?.level || 0) - (a.magic?.level || 0) || a.pid - b.pid);
  const mages = take(magesOfSide(0));
  const houses = w.houses.filter(H => H.index > 0 && !H.bandit && H.alive !== false && lordOf(w, H.index) && w.knows(H.index))
    .map(H => ({ H, members: take([...ordered(H.index), ...magesOfSide(H.index)]) })).filter(g => g.members.length);
  return { family, vassals, dungeon, captains, mages, houses };
}
export const allShown = G => [...G.family, ...G.vassals, ...G.dungeon, ...G.captains, ...(G.mages || []), ...G.houses.flatMap(g => g.members)];

// Trouble that hurts, and so "needs you": a faction forming, a feud unjudged, a ransom waiting, a vassal refusing.
export function troubled(w, p) {
  if (p.kind === 'vassal') return !p.gone && !p.prison && (!!w.faction?.members.includes(p.id) || !!p.feud || !!p.refusing);
  return p.side === 0 && !!p.hold;   // (a ransom waiting, yours too)
}
const isPlayer = (w, p) => p.pid === w.houses[0]?.lordPid;
// Whether a friendship or a rivalry of this kind holds between p and you (V2-3b writes them).
export const tiedTo = (w, p, kind) => !!w.ties?.some(t => t.kind === kind && ((t.a === p.pid && t.b === w.houses[0].lordPid) || (t.b === p.pid && t.a === w.houses[0].lordPid)));

// p's wife or husband, parents, children, brothers and sisters, living: [person]. (Grandparents and cousins are not kin.)
export function kinOf(w, p) {
  return w.people.filter(q => q !== p && q.alive && (p.spouse === q.pid || p.parents?.includes(q.pid) || q.parents?.includes(p.pid)
    || (!!p.parents && !!q.parents && p.parents.some(x => q.parents.includes(x)))));
}

// On a house's family line: those whose opinion of you is far from their lord's.
export function familyMark(w, h) {
  const L = lordOf(w, h), mine = you(w);
  if (!L || !mine) return () => '';
  const lord = opinionOf(w, L, mine).total;
  return p => {
    if (p !== L && friends(w, p, mine)) return 'your friend';
    if (p !== L && rivals(w, p, mine)) return 'your rival';
    if (p === L || tooYoung(w, p)) return '';
    // (marked only when their own view is warm or cold in itself, as well as far from their lord's)
    const own = opinionOf(w, p, mine).total, d = own - lord;
    return d >= OPINION_T.disagree && own >= 10 ? 'warm to you' : d <= -OPINION_T.disagree && own <= -10 ? 'cold to you' : '';
  };
}

// ---- an old save ----
// The drift is settled: what a house's one number was when the game was saved, less what the model sums now, becomes one
// mark that fades, so the loaded number is the saved one (saveslots.js leaves the old numbers in w.opinionCarry).
export function settleOpinion(w) {
  const carry = w.opinionCarry;
  delete w.opinionCarry;
  if (!carry) return;
  stale(w);
  carry.forEach((was, h) => {
    if (!was && was !== 0) return;
    const H = w.houses[h];
    if (!h || !swayable(w, h) || H.alive === false) return;
    const now = opinionOf(w, lordOf(w, h), you(w)).why.reduce((n, [k]) => n + k, 0);
    sway(w, h, Math.round(was) - now, WORDS.ofLate);
  });
}
