// Your dealings with the other houses: the treaties between you. Peace, alliances, gifts,
// tribute, marriage and vassals, and in the end the great houses backing your claim to the
// crown, which is a way to win.
//
// What each lord thinks of you runs from -100 (hatred) to 100 (devotion), and is summed from
// reasons (opinion.js): his temper, the state of things between you, and what he remembers.
import { lordsDeal, oathbroken } from './lordsheet.js';
import { married, matches, match, canWed, familyOf, personOf, lordOf, relationTo, firstName, age, lifeWord, PEOPLE_T, joined } from './people.js';

// How one of yours is named in a match: "yourself", or "your sister Aelis".
export const matchName = (w, p) => (p === lordOf(w, 0) ? 'yourself' : `your ${relationTo(w, p, lordOf(w, 0))} ${firstName(p.name)}`);
// One side of a match, told so that it can be weighed: whose they are to their lord, and where in life
// ("Sabina Carrow, Lady Carrow's granddaughter, a young woman"; "yourself, in your prime"). Played QC, 2026-11-29.
export function matchWords(w, p) {
  const she = p.sex === 'f', a = age(w, p) ?? 30, man = she ? 'woman' : 'man';
  const life = a < PEOPLE_T.bands[2] ? `a young ${man}` : a < PEOPLE_T.bands[3] ? lifeWord(w, p) : `an old ${man}`;
  if (p === lordOf(w, 0)) return `yourself, ${life.replace(/\b(her|his) prime/, 'your prime')}`;
  if (p.family === 0) return `${matchName(w, p)}, ${life}`;
  const L = lordOf(w, p.family), H = FACTIONS[p.family], title = L?.name.match(/^(Lord|Lady|Sir|Dame|Baron|Baroness|Count|Countess|Duke|Duchess) /)?.[1];
  const whose = p === L ? `head of ${H.name}` : L ? `${title ? `${title} ${H.short}` : L.name}'s ${relationTo(w, p, L)}` : `of ${H.name}`;
  return `${p.name}, ${whose}, ${life}`;
}
import { pounceOf, standDownEye } from './pounce.js';
import { FACTIONS, power, headcount, takeUnits, mergeInto, roughly, unit as unitOf, armyCapOf } from './world.js';
import { ARRIERE, houseBan, banCost, unmarched } from './arriere.js';
import { chartered } from './charters.js';
import { SLOW, armyStep } from './march.js';
import { oddsOn } from './rivals.js';
import { leagueTrain } from './siege.js';
import { assignCaptain, ridersFor, ridersOfArmy, board, alight } from './captains.js';
import { WAR_SCORE, warOf, warScore } from './warbook.js';
import { CARRY, EAT, WINTER_EAT, mouths, capacity, fedAt } from './supply.js';
import { stewardSpare } from './holdings.js';
import { honoured, honourLeft } from './trial.js';
import { CROWN_T, warOn, tickCrown, deedDone, keepsPeace, pressed, turned, claimOf, claimStand, greatHouses } from './crown.js';
import { proposal, proposalWords, acceptProposal } from './peace.js';
import { ENVOY, WORDS, OPINION_T, houseOpinion, sway, swayTo, grudge, wantsBack, pruneMarks, stale, illWill, markOn } from './opinion.js';
import { lordsFriends, lordsRivals, holdsOff, endFriendship, rivals, tiedWith, endRivalry, sparesChild } from './ties.js';
import { wardName, wardsHomeForClaim, brokeFree, locksOn, breakWith, wardsOf, giftPerson } from './court.js';

// (the one opinion model: opinion.js. Passed on, so that what asked diplomacy for them still may)
export { BASE, GRUDGES, ENVOY, houseOpinion, grudge, grudgeWeight, grudgeLines, wantsBack, tauntFor, illWill } from './opinion.js';

const SIEGE = new Set(['ram', 'ladder', 'mangonel', 'trebuchet']);

const GIFT = 100;
const DOWRY = 150;
// Coalitions, after Europa Universalis: when you hold too much of the realm, the houses
// that don't love you band together, make peace among themselves and come for you, and
// fall apart again when the threat has passed.
const LEAGUE_BORDER = 420;   // a place this near one of theirs: they border you
const LEAGUE_LONG = 2400;    // seconds a coalition holds together at most
const LEAGUE_REST = 1800;    // and before another can form

export function startDiplomacy(w) {
  w.dip = FACTIONS.map(() => ({ truceUntil: 0, allied: false,
    backs: false, vassal: false, broken: 0, warSince: 0, offerCd: 240 + w.rand() * 200,
    claim: { stand: null, deed: null, done: null, broken: false } }));   // (claim: your claim to the crown, crown.js)
  w.dipClock = 10;
}

export const mood = o => (o >= 60 ? 'Devoted' : o >= 30 ? 'Friendly' : o >= 10 ? 'Warm' : o > -10 ? 'Neutral' : o > -40 ? 'Cold' : 'Hostile');

export function thinkDiplomacy(w, dt) {
  w.dipClock -= dt;
  if (w.dipClock > 0) return;
  w.dipClock = 10;
  pruneMarks(w);
  tendEnvoy(w);
  thinkCoalition(w);
  for (const H of FACTIONS) {
    const h = H.index;
    if (h === 0 || H.bandit || H.invader || !H.alive) continue;
    const d = w.dip[h];
    if (w.atWar(0, h) && !d.warSince) d.warSince = w.time;
    if (d.warSince) d.refused = false;   // (an old demand is lost in the war: refusalOdds)
    if (!w.atWar(0, h)) { if (d.warSince) d.peaceAt = w.time; d.warSince = 0; }
    // Allies join your wars.
    if (d.allied || d.vassal) for (const o of FACTIONS) if (o.index !== h && o.index !== 0 && !o.bandit && o.alive && w.atWar(0, o.index) && !w.atWar(h, o.index) && !w.dip[o.index]?.allied) w.declareWar(h, o.index);
    d.offerCd -= 10;
    if (d.offerCd <= 0) { d.offerCd = 150 + w.rand() * 150; offerFrom(w, H, d); }
  }
}

const great = () => FACTIONS.filter(H => H.index !== 0 && !H.bandit && !H.invader && H.alive);
// Why a house would league against a side (Orchestrator, 2026-11-21: on real reasons, never
// on who leads): that side borders it, has made war on it or wronged it, or holds a place it
// claims; and the house is arming and can pay its own arrière-ban. The same for you and for a
// house that runs away with the realm. A border is a reason only when the side over it holds
// more places than the house does (Orchestrator, 2026-11-21: a league against the one that
// borders and threatens): a bigger neighbour, not any neighbour.
// Grudges and claims count against a house as against you (Orchestrator, 2026-11-21), and the
// reasons rank: a war the side started, then a claim, then a wrong, then a bigger neighbour.
// Returns { why, n, d }: the reason as the coalition's herald says it to you, its rank, and
// how near the side's lands are; or nothing.
const LEAGUE_WHY = [null, 'your lands border theirs', 'you have wronged them', 'you hold what they claim', 'you made war on them'];
// A cornered house's call to arms (rivals.js cornered): for its time, a reason to league
// against the side it names, ranked with a wrong, for the caller and any house that answers.
export function callToArms(w, h, R, secs) {
  w.calls = (w.calls || []).filter(c => c.until > w.time && c.by !== h.index);
  w.calls.push({ by: h.index, against: R.index, until: w.time + secs });
  if (R.index === 0 || w.knows(h.index)) w.log(`${h.name} calls on the other houses to rise against ${R.index === 0 ? 'you' : R.name}.`, R.index === 0 ? 1 : 2);
}
const called = (w, side) => (w.calls || []).find(c => c.against === side && c.until > w.time && FACTIONS[c.by]?.alive);
function leagueReason(w, H, side) {
  const theirs = w.pois.filter(p => p.owner === side && p.kind !== 'camp'), mine = w.pois.filter(p => p.owner === H.index && p.kind !== 'camp');
  if (!theirs.length || !mine.length) return null;
  if (lordsFriends(w, H.index, side)) return null;   // (nobody leagues against a friend: F1)
  if (joined(w, H.index, side)) return null;   // (nor against a house it is married to)
  if (sparesChild(w, H.index, side)) return null;   // (nor, unless it is rash, where its child is being raised)
  let d = Infinity;
  for (const p of theirs) for (const q of mine) d = Math.min(d, Math.hypot(p.x - q.x, p.z - q.z));
  // A war is a reason when the side started it; one the house started itself is not (a
  // war from a save that didn't record who started it still counts).
  const n = w.atWar(side, H.index) && (w.warBy?.[w.warKey(side, H.index)] ?? side) === side ? 4
    : theirs.some(p => wantsBack(w, H, p)) ? 3
    : illWill(w, H.index, side) > 0 ? 2
    : called(w, side) ? -2
    : theirs.length > mine.length && d < LEAGUE_BORDER ? 1 : 0;
  if (n === -2) { const c = called(w, side); return { why: c.by === H.index ? 'they called the houses to arms against you' : `they answer ${FACTIONS[c.by].name}'s call to arms`, n: 2, d }; }
  return n ? { why: LEAGUE_WHY[n], n, d } : null;
}
// Whether a house would answer a call to arms against a side (rivals.js cornered weighs its
// allies so): free of any league, arming and able to pay, and not a friend of yours if the call
// is against you. The call itself is its reason (leagueReason).
const friendlyToYou = (w, H) => {
  const d = w.dip[H.index];
  if (lordsRivals(w, H.index, 0)) return false;   // (a rival is never friendly to you, whatever else: ties.js R1)
  return lordsFriends(w, H.index, 0) || d.allied || married(w, H.index) || d.vassal || d.backs || houseOpinion(w, H.index) >= 25 || d.paidUntil > w.time;
};
export const wouldJoin = (w, H, side) => !leagued(w, H.index) && !(w.leagues || []).some(L => L.members.includes(H.index))
  && leagueReady(w, H) && !(side === 0 && friendlyToYou(w, H));
// Of a house's reasons, the one it acts on: the strongest, and of equals the nearer side.
// The same for you and every house: nobody comes first for being you.
export const strongestReason = rs => rs.filter(Boolean).sort((a, b) => b.n - a.n || a.d - b.d)[0] || null;
// Arming and able to pay for its ban. A ban out or resting no longer keeps it out (Battles,
// 2026-11-23: houses call theirs whenever a foe's host presses, so it rested two minutes in
// three and no league formed in three hours); it sends fewer levies to a league's host (houseBan).
const leagueReady = (w, H) => H.ai?.stance === 'war' && H.gold >= banCost(w, H);
export const leagued = (w, h) => !!w.coalition?.members.includes(h);

// The league raises one host (Duke batch, 2026-11-21): every member sends two men in five from
// each of its places to the leader's place nearest your best one, it gathers there for a while (strike
// it before it marches), then marches on that place. One big danger with a clear end: the host
// beaten means the league is broken, and its lords sue for peace. A host that takes the place
// stays there as its garrison, and the league gathers another.
export const HOST_GATHER = Math.round(120 * SLOW);   // seconds the host waits at its muster before it marches (two minutes when foot marched at 6 a second: scaled by the march, so those at a distance can come and the strike window is as long a march)
const gatherWords = s => ['', 'a minute', 'two minutes', 'three minutes', 'four minutes', 'five minutes', 'six minutes', 'seven minutes'][Math.round(s / 60)] || `${Math.round(s / 60)} minutes`;
const HOST_AGAIN = 300;      // and after a place taken, before the next host gathers
const HOST_SHARE = 0.4;      // of each member place's garrison (a house's own banners leave half)
const hostOf = w => w.armies.find(a => a.id === w.coalition?.host?.id && !a.gone) || null;
// A host gone into a storm or a blockade of one of your villages is still fighting there.
const atWalls = w => { const P = w.byId[w.coalition?.host?.near]; return P?.owner === 0 && !!(P.town?.underAttack || P.town?.hostile); };
// The league's host is in the field or at your walls.
export const leagueHost = w => !!w.coalition?.host?.id && ((hostOf(w) && !hostOf(w).retreating) || atWalls(w));
// Your best place: your seat if you have one, else your biggest village.
function bestOf(w) {
  const mine = w.pois.filter(p => p.owner === 0 && p.kind !== 'camp');
  const seat = FACTIONS[0].seat;
  if (seat?.owner === 0) return seat;
  return mine.sort((a, b) => (b.town?.population ?? b.eco?.pop ?? 0) - (a.town?.population ?? a.eco?.pop ?? 0))[0] || null;
}
// What the league's host marches on: your best place, and under a pressed claim Kingsbridge while you hold it.
const aimOf = w => (w.coalition?.claim && w.crown.owner === 0 ? w.crown : bestOf(w));
// A member's garrisons send their share to the muster, into `units`. Returns how many men.
function sendShare(w, h, units) {
  let n = 0;
  for (const p of w.pois.filter(q => q.owner === h)) {
    const got = takeUnits(p.garrison, power(p.garrison) * HOST_SHARE);
    n += headcount(got);
    mergeInto(units, got);
  }
  return n;
}
// No host could be mustered. Under a pressed claim, three times running ends the league: each member then fights its
// own war, resolved by the war term, the knee or the loss of every place (specs/CROWN.md rule 4).
function noMuster(w, C) {
  C.host = { id: null, again: w.time + HOST_AGAIN };
  const bid = w.crownBid;
  if (!C.claim || !bid) return;
  bid.fails = (bid.fails || 0) + 1;
  w.log(`The league against your claim could not muster a host (${bid.fails} of ${CROWN_T.musters}).`, 1);
  if (bid.fails < CROWN_T.musters) return;
  const names = C.members.map(h => FACTIONS[h].short).join(', ');
  bid.alone = true;
  endLeague(w, C, 'can raise no host and comes apart');
  w.hooks.herald?.({ house: FACTIONS[0], title: 'The league comes apart', text: `${names} could raise no host between them. Each fights its own war now: bring them to your claim, take their knee, or take every place they hold.` });
}
function raiseHost(w) {
  const C = w.coalition, T = aimOf(w);
  if (!T) return;
  // It gathers at the member's place nearest its target, and that place's lord leads it; with no road from any, it
  // tries again later. (A realm coming for your city gathers toward it: it used to be the strongest member's nearest.)
  const near = w.pois.filter(p => C.members.includes(p.owner) && !p.falling).map(p => ({ p, d: w.route(p, T).length }))
    .filter(o => o.d < Infinity).sort((a, b) => a.d - b.d)[0];
  if (!near) return noMuster(w, C);
  const lead = FACTIONS[near.p.owner];
  const S = near.p, units = [], from = [], share = {};   // share: each member's men in it (leaveLeague)
  for (const h of C.members) {
    const n = sendShare(w, h, units);
    if (n) from.push(`${FACTIONS[h].short} ${n}`);
    share[h] = n;
  }
  if (headcount(units) < 30) { for (const u of units) S.garrison.push(u); return noMuster(w, C); }
  if (w.crownBid) w.crownBid.fails = 0;
  units.push(...leagueTrain(w, C.members, T));   // the engines its members built (siege.js)
  // Each member calls its own arrière-ban on your rules (Orchestrator, 2026-11-21: no free
  // men): its rank's levy from each of its places, 3 gold a man from its purse, carts from
  // its stores, ten minutes from the march, and not again until its countryside has rested
  // (arriere.js houseBan). A house that cannot pay sends fewer. The host is one army, within
  // a duke's cap, as yours is.
  let room = Math.max(0, armyCapOf(w, lead.index, 'Duke') - headcount(units)), levy = 0;
  // (the levy stands at the muster at once, but its term waits for the host's march, as everyone's does, arriere.js)
  for (const i of C.members) {
    const n = houseBan(w, FACTIONS[i], room, w.time + HOST_GATHER, S).reduce((k, c) => k + c.n, 0);
    levy += n; room -= n; share[i] += n;
  }
  if (levy) { mergeInto(units, [{ ...unitOf(ARRIERE.key, levy, 'League levies'), until: unmarched(w) }]); from.push(`levies ${levy}`); }
  const a = w.spawnArmy(lead.index, units, S, 'The league host', 'siege');
  a.league = true;
  // Each member's lord and grown kin ride with it by the rules a house's own great host goes by, on its own share of it.
  for (const i of C.members) for (const p of ridersFor(w, i, a, { kin: true, men: i === lead.index ? headcount(units) : share[i] })) board(w, a, p);
  C.host = { id: a.id, at: S.id, target: T.id, marchAt: w.time + HOST_GATHER, men: headcount(units.filter(u => !SIEGE.has(u.key))), lead: lead.index, share,
    theirs: w.pois.filter(p => C.members.includes(p.owner)).map(p => p.id), members: [...C.members] };   // (members: who raised it, and is broken with it under a pressed claim)
  callIn(w);   // (a pressed claim's members bring their men already in the field)
  w.meet(lead.index);
  S.seen = true;
  w.log(`The league gathers one host at ${S.name}: about ${roughly(C.host.men)} men (${from.join(', ')}). It means to march on ${T.name}.`, 1);
  w.chron(`The league against you gathered its host at ${S.name}, ${C.host.men} strong.`);
  w.hooks.herald?.({ house: lead, title: C.members.length > 1 ? 'The league raises its host' : `${lead.name} raises its host`, text: `${C.host.men} men gather at ${S.name} under ${lead.lord}, to march on ${T.name} in ${gatherWords(HOST_GATHER)}. Strike them there, or meet them on the road: break this host and ${C.claim ? 'every house in it is broken, and fights your claim no more' : 'each house will offer you a separate peace'}.` });
}
// The league's members share their food so their host does not starve on its march (the creator, 2026-11-28: "lords in a
// league should be able to share food to avoid starvation when they march against me"). One pool: what each of their
// places can spare after its people's year (as a ban's carts are loaded: holdings.js stewardSpare), so a member with
// food to spare covers one that is short. It is their own food moving; with every member short, the host goes hungry.
// While it musters its carts are kept full; as it marches they are loaded for the length of the road; and on the road
// short of it, its members send supply wagons as any army abroad is sent them (supply.js), which can be caught.
const ROAD_MARGIN = 1.15;                  // for the halts and the turns of the road
const WAGON = { least: 40, most: 600, each: 2 };   // a wagon's load, and how many one member has on the road at once
const larders = (w, at) => w.pois.filter(p => p.eco?.stock && !p.town && w.coalition.members.includes(p.owner))
  .sort((p, q) => Math.hypot(p.x - at.x, p.z - at.z) - Math.hypot(q.x - at.x, q.z - at.z));
// Takes up to `want` of a place's spare food and bread. Returns what it took.
function draft(p, want) {
  const e = p.eco;
  let got = 0, spare = stewardSpare(e);
  for (const g of ['bread', 'food']) {
    const k = Math.max(0, Math.min(want - got, spare, Math.floor(e.stock[g] || 0)));
    if (k) { e.stock[g] -= k; got += k; spare -= k; }
  }
  return got;
}
function fill(w, a, want) {
  for (const p of larders(w, a)) {
    if (want <= 0) break;
    const got = draft(p, Math.ceil(want));
    a.food = (a.food || 0) + got;
    want -= got;
  }
}
// What the rest of its road will ask of an army, from where it is.
function roadFood(w, a) {
  let len = 0, at = a;
  for (const p of a.path) { len += Math.hypot(p.x - at.x, p.z - at.z); at = p; }
  const secs = len / Math.max(0.1, armyStep(w, a));
  const winter = w.winter || Math.floor(((w.time + secs) % 1200) / 300) === 3;
  return Math.ceil(mouths(a) * EAT * (winter ? WINTER_EAT : 1) * secs * ROAD_MARGIN);
}
export const loadForRoad = (w, a) => fill(w, a, roadFood(w, a) - (a.food || 0));
// On the road, with less in its carts and on the way to it than the road asks: members send wagons.
export function leagueWagons(w, a) {
  if (!a.path.length || fedAt(w, a)) return;
  const coming = w.armies.filter(o => !o.gone && o.wagon?.to === a);
  let want = roadFood(w, a) - (a.food || 0) - coming.reduce((n, o) => n + (o.wagon.food || 0), 0);
  for (const p of larders(w, a)) {
    if (want < WAGON.least) break;
    if (coming.filter(o => o.side === p.owner).length >= WAGON.each) continue;
    const load = draft(p, Math.min(want, WAGON.most));
    if (load < WAGON.least) { p.eco.stock.food = (p.eco.stock.food || 0) + load; continue; }
    const wag = w.spawnArmy(p.owner, [], p, `${FACTIONS[p.owner].short} supply wagon from ${p.name}`, 'wagon');
    wag.wagon = { food: load, to: a, from: p };
    wag.at = null;
    coming.push(wag);
    want -= load;
  }
}
function tickHost(w) {
  const C = w.coalition, H = C.host;
  if (!H) return raiseHost(w);
  if (!H.id) { if (w.time >= H.again) raiseHost(w); return; }
  const a = hostOf(w), T = w.byId[H.target];
  if (a && !a.retreating) {
    callIn(w);
    if (H.marchAt) fill(w, a, capacity(a) - (a.food || 0));
    else leagueWagons(w, a);
    H.near = (a.at || a.path[0])?.id ?? H.near;   // where it is, or the next place on its road
    if (H.marchAt && w.time >= H.marchAt && a.at && !a.path.length && !a.halted) {
      const to = C.claim ? aimOf(w) : T?.owner === 0 ? T : bestOf(w), from = a.at;
      // (and the engines its members have built while it gathered)
      if (to) mergeInto(a.units, leagueTrain(w, C.members, to));
      if (to && w.order(a, to)) {
        H.marchAt = 0; H.target = to.id;
        loadForRoad(w, a);
        w.log(`The league host marches from ${from.name} on ${to.name}!`, 1);
        w.hooks.sound?.('warcry'); // audio
      }
    }
    return 'alive';
  }
  // Gone: into a storm of one of your villages (still fighting), into the place it took (its
  // garrison now), or beaten.
  if (!a && atWalls(w)) return 'alive';
  const took = [T, w.byId[H.near]].some(p => p && C.members.includes(p.owner) && !H.theirs?.includes(p.id));
  if (!a && took) { C.host = { id: null, again: w.time + HOST_AGAIN }; return; }
  return 'broken';
}
// A member that makes peace with you (or is made to) leaves the league, and takes its own men home out of the
// league's host: its share of the men, whether the host is on the map or already fighting in your village. If it
// led the host, the strongest member left leads it. The league itself goes on, and breaks only by its own rules
// (its host beaten; fewer than two members; worn out). Without this the host, still in the leaver's name, was
// turned back by the peace and read as beaten, which made peace with every member.
export function leaveLeague(w, h) {
  const C = w.coalition;
  if (!C?.members.includes(h) || C.ending) return;
  C.members = C.members.filter(m => m !== h);
  sendHome(w, a => a.side === h);
  const H = C.host, next = C.members.filter(m => FACTIONS[m].alive).sort((x, y) => w.strength(y) - w.strength(x))[0];
  if (H?.id) {
    const mine = H.share?.[h] ?? 1, all = H.share ? C.members.reduce((n, m) => n + (H.share[m] || 0), mine) : C.members.length + 1;
    const part = all > 0 ? mine / all : 0;
    if (H.share) delete H.share[h];
    const a = hostOf(w);
    if (a && !a.retreating) {
      if (next === undefined) w.retreat(a);
      else splitHost(w, a, H, h, next, part);
    } else if (!a) splitAssault(w, H, h, next, part);
  }
  if (next === undefined) endLeague(w, C, 'has fallen apart');   // (one left is ended by thinkCoalition)
}
// The leaver's share of a host on the map goes home as its own army.
function splitHost(w, a, H, h, next, part) {
  const short = FACTIONS[h].short, got = part > 0 ? takeUnits(a.units, power(a.units) * part) : [];
  const theirs = ridersOfArmy(w, a).filter(p => p.side === h);
  for (const p of theirs) alight(w, p);   // (the leaver's people leave with its men)
  if (got.length) {
    const back = w.spawnArmy(h, got, a.at || a.last, `${short}'s men`, 'march', theirs.map(p => p.pid));
    Object.assign(back, { x: a.x, z: a.z, at: a.at, last: a.last, path: [...a.path] });
    w.log(`${headcount(got)} of ${short}'s men leave the league's host for home.`);
    w.retreat(back);
  }
  if (a.side === h) { a.side = next; H.lead = next; assignCaptain(w, a); }
  H.men = headcount(a.units.filter(u => !SIEGE.has(u.key)));
}
// A host already fighting in one of your villages: whole companies of it, as near the leaver's share as may be,
// are its own again and walk out under the peace (World.standOff); the rest go on under the next lord.
function splitAssault(w, H, h, next, part) {
  const P = w.byId[H.near], t = P?.owner === 0 ? P.town : null;
  for (const g of (t?.attackers || []).filter(g => g.league && !g.truce && g.mode !== 'hold')) {
    if (next === undefined) { g.house = h; continue; }   // the last of the league: all of it goes with them
    if (g.house === h) { g.house = next; H.lead = next; }
    const foot = g.regs.filter(r => !r.gone && r.alive > 0 && !r.engine).sort((x, y) => x.alive - y.alive);
    const want = foot.reduce((n, r) => n + r.alive, 0) * part, theirs = [];
    let n = 0;
    for (const r of foot) {
      if (part <= 0 || theirs.length >= foot.length - 1 || (theirs.length && n + r.alive / 2 > want)) break;
      theirs.push(r);
      n += r.alive;
    }
    if (!theirs.length) continue;
    const short = FACTIONS[h].short;
    g.regs = g.regs.filter(r => !theirs.includes(r));
    t.attackers.push({ ...g, regs: theirs, house: h, losses: [...g.losses], loot: null,
      onLeave: left => { if (left.length) w.retreat(w.spawnArmy(h, left, P, `${short}'s men`)); } });
    w.log(`${n} of ${short}'s men at ${P.name} leave the league's attack.`);
  }
}

// A league's army that goes home is its house's men again, not "The league host".
function homeNames(w) {
  for (const a of w.armies) if (!a.gone && a.name === 'The league host') a.name = `${FACTIONS[a.side].short}'s men`;
}

function endLeague(w, C, over) {
  sendHome(w, () => true);
  homeNames(w);
  w.log(`The coalition against you ${over}.`, 1);
  w.chron(`The coalition against you ${over}.`);
  w.coalition = { members: [], since: C.since, rest: w.time + LEAGUE_REST };
}

// A pressed claim (crown.js): every house that stands against it leagues at once, one house or five, and rejoins
// when a truce it bought or made runs out. `force` (the moment of pressing) sets truces aside. Joining is forced; what
// a house sends is its levy, paid for as ever.
export function claimLeague(w, force = false) {
  const bid = w.crownBid;
  if (!bid || w.crowned || bid.alone) return;
  const against = greatHouses(w).map(H => H.index).filter(h => claimStand(w, h).stand === 'against');
  let C = w.coalition;
  const old = !!C?.members.length;
  if (old && !C.claim) C.claim = true;   // (a league already standing becomes the league against your claim)
  const join = against.filter(h => !married(w, h) && !(old && C.members.includes(h)) && (force || w.time >= w.dip[h].truceUntil));
  if (!join.length) return callIn(w);
  if (!old) C = w.coalition = { members: [], since: w.time, claim: true };
  const me = lordOf(w, 0), parted = [], homed = [];
  for (const h of join) {
    const d = w.dip[h], L = lordOf(w, h);
    if (L && endFriendship(w, L, me)) parted.push(L);
    for (const m of C.members) if (w.atWar(h, m)) w.makePeace(h, m);
    Object.assign(d, { truceUntil: 0, allied: false });
    claimOf(w, h).stand = 'against';
    homed.push(...wardsHomeForClaim(w, h));   // (before the war: a claim breaks no one's word)
    w.forced = true;   // (a claim's league is forced: no tie holds it back)
    if (!w.atWar(h, 0)) w.declareWar(h, 0, true);
    w.forced = false;
    C.members.push(h);
  }
  // One herald for what the claim ends between you: friendships, and the wards going home.
  if (parted.length || homed.length) {
    const names = parted.map(L => L.name).join(', ');
    const text = [parted.length && `${names} will not have you for king. Your ${parted.length > 1 ? 'friendships end' : 'friendship ends'} with the claim.`,
      homed.length && `Wards go home: ${homed.join(', ')}. Neither side has broken its word.`].filter(Boolean).join(' ');
    w.log(text, 1);
    w.hooks.herald?.({ house: FACTIONS[parted[0]?.side ?? join[0]], person: parted[0], title: parted.length ? 'Friends no longer' : 'Wards go home', text });
  }
  // Rivals made to stand together in it remember it of one another.
  for (const a of C.members) for (const b of C.members) {
    const x = lordOf(w, a), y = lordOf(w, b);
    if (a === b || !x || !y || !rivals(w, x, y) || x.marks?.some(m => m.of === y.pid && m.text.startsWith('Made to stand beside'))) continue;
    markOn(w, x, y, OPINION_T.madeBeside[0], `Made to stand beside ${y.name}`, OPINION_T.madeBeside[1]);
  }
  const names = join.map(h => FACTIONS[h].name).join(', ');
  w.log(`${names} ${join.length > 1 ? 'have' : 'has'} taken up arms against your claim!`, 1);
  w.chron(`${names} took up arms against your claim.`);
  w.hooks.sound?.('boom'); // audio
  if (!old) {
    const one = C.members.length === 1;
    w.hooks.herald?.({ house: FACTIONS[C.members[0]], title: one ? 'A house against your claim' : 'A league against your claim', text: `${names} will not have you for king. ${one ? 'It raises its own host' : 'They raise one host'}, and while your claim stands this does not wear out. Break the host and ${one ? 'the house is' : 'its houses are'} broken.` });
    return raiseHost(w);
  }
  // (taken over at the press while still gathering, it gathers afresh: it used to march seconds later, and neither
  // the newcomers' levies nor anyone's men in the field could reach it)
  const H = C.host;
  if (force && H?.id && H.marchAt && hostOf(w)?.at?.id === H.at) H.marchAt = w.time + HOST_GATHER;
  for (const h of join) reinforce(w, h);
  callIn(w);
}
// Under a pressed claim, a member's men already under arms in the field (its own hosts, raiders, a ban it had
// called) are part of what it sends: they march to the muster, or after the host once it has gone, and fall in with it.
// (They used to stay on their own errands, so a league of five houses fielded a third of what it had.)
const FALL_IN = 40;   // an army this near the host falls in with it
function callIn(w) {
  const C = w.coalition, H = C?.host, host = C?.claim && H?.id ? hostOf(w) : null;
  if (!host || host.retreating) {
    // (the host gone into a storm, or gone: a contingent waiting where it was bound goes in, others go home)
    for (const a of [...w.armies]) if (!a.gone && a.toLeague !== undefined && !a.path.length && !a.halted) {
      delete a.toLeague;
      if (a.at && w.canAttack(a.side, a.at)) w.arrive(a, a.at, a.last); else w.retreat(a);
    }
    return;
  }
  // (what is already in the host or on its way to it: no army is called that it has no room for)
  let room = armyCapOf(w, H.lead, 'Duke') - headcount(host.units) - w.armies.reduce((n, a) => n + (a.toLeague === host.id ? headcount(a.units) : 0), 0);
  for (const a of [...w.armies]) {
    if (a.gone || a === host || a.wagon || a.league || !C.members.includes(a.side) || !a.units.length) continue;
    if (a.toLeague === host.id) {
      // (still bound for a muster the host has left, waiting, or its road run out: on after the host)
      if (!joinLeagueHost(w, a) && !a.gone && !a.halted && (!a.path.length ? a.at?.id !== (H.marchAt ? H.at : H.target) : !H.marchAt && a.path.at(-1).id === H.at)) sendTo(w, a);
      continue;
    }
    const n = headcount(a.units);
    if (a.siege || a.halted || n > room) continue;
    room -= n;
    Object.assign(a, { toLeague: host.id, joins: null, wing: null, meets: null, chasing: null, retreating: false });
    const ai = FACTIONS[a.side].ai;
    if (ai) ai.plan = ai.meet = ai.wing = ai.joins = null;   // (its own campaigns are off)
    if (!joinLeagueHost(w, a)) sendTo(w, a);
  }
}
function sendTo(w, a) {
  const H = w.coalition.host, to = w.byId[H.marchAt ? H.at : H.target];
  a.retreating = false;
  if (!to || (!w.order(a, to, w.roadOf(a.side)) && !w.order(a, to))) { delete a.toLeague; w.retreat(a); }
}
// A member's army reaching the league's host falls in with it, as far as one army may hold. True when it has.
export function joinLeagueHost(w, a) {
  const C = w.coalition, H = C?.host, host = H?.id ? hostOf(w) : null;
  if (!host || host.retreating || a.toLeague !== host.id || !C.members.includes(a.side)) { delete a.toLeague; return false; }
  if (Math.hypot(a.x - host.x, a.z - host.z) > FALL_IN) return false;
  const n = headcount(a.units), room = armyCapOf(w, H.lead, 'Duke') - headcount(host.units);
  if (n > room) { delete a.toLeague; w.log(`${FACTIONS[a.side].short}'s ${n} men find the league's host full.`); w.retreat(a); return false; }
  mergeInto(host.units, a.units);
  host.food = (host.food || 0) + (a.food || 0);
  w.removeArmy(a);
  H.share[a.side] = (H.share[a.side] || 0) + n;
  H.men = headcount(host.units.filter(u => !SIEGE.has(u.key)));
  if (!H.members.includes(a.side)) H.members.push(a.side);
  w.log(`${n} of ${FACTIONS[a.side].short}'s men fall in with the league's host: about ${roughly(H.men)} now.`, 1);
  return true;
}
// Its league gone, or its house out of it: a contingent on the road goes home.
function sendHome(w, which) {
  for (const o of w.armies) if (!o.gone && o.wagon?.to && !o.wagon.to.gone && o.wagon.to.league && which(o)) o.wagon.to = { gone: true, name: 'home' };
  for (const a of [...w.armies]) if (!a.gone && a.toLeague !== undefined && which(a)) { delete a.toLeague; w.retreat(a); }
}
// A house joining while the league's host still gathers sends its share to the muster, and is broken with it.
function reinforce(w, h) {
  const C = w.coalition, H = C.host, a = hostOf(w);
  if (!H?.id || !a || a.retreating || !H.marchAt || a.at?.id !== H.at) return;
  const units = [];
  let n = sendShare(w, h, units);
  const room = Math.max(0, armyCapOf(w, H.lead, 'Duke') - headcount(a.units) - n);
  const levy = houseBan(w, FACTIONS[h], room, Math.max(w.time, H.marchAt), a.at).reduce((k, c) => k + c.n, 0);
  if (levy) mergeInto(units, [{ ...unitOf(ARRIERE.key, levy, 'League levies'), until: unmarched(w) }]);
  n += levy;
  mergeInto(a.units, units);
  a.food = (a.food || 0) + Math.ceil(n * CARRY);   // (their carts full, as the host's own were at the muster)
  H.share[h] = n;
  H.members.push(h);
  H.men = headcount(a.units.filter(u => !SIEGE.has(u.key)));
  w.log(`${FACTIONS[h].short} sends ${n} men to the league's host: about ${roughly(H.men)} now.`, 1);
}
// The host beaten under a pressed claim: every house that raised it is broken. It makes peace, declares no war on you
// and joins no league until you are crowned. One that joined after the host had marched fights on.
function breakClaimLeague(w) {
  const C = w.coalition, raised = C.host.members || C.members;
  const lords = C.members.filter(h => raised.includes(h)).map(h => FACTIONS[h]);
  const a = w.armies.find(x => x.id === C.host.id);
  if (a && !a.gone && a.retreating) a.league = false;
  C.ending = true;
  for (const H of lords) {
    claimOf(w, H.index).broken = true;
    w.makePeace(0, H.index);
    w.dip[H.index].truceUntil = w.time + WAR_SCORE.truce;
    w.chron(`${H.name} was broken: its host beaten, it fights your claim no more.`);
  }
  C.members = C.members.filter(h => !lords.some(H => H.index === h));
  C.ending = false;
  const names = lords.map(H => H.name).join(', ');
  if (C.members.length) C.host = { id: null, again: w.time + HOST_AGAIN };
  else endLeague(w, C, 'is broken: its host is beaten');
  w.hooks.sound?.('fanfare'); // audio
  w.hooks.herald?.({ house: FACTIONS[0], title: 'The league is broken', text: `With its host beaten, ${names} ${lords.length > 1 ? 'are' : 'is'} broken. ${lords.length > 1 ? 'They' : 'It'} will not fight your claim, make war on you or league against you again.${C.members.length ? ` ${C.members.map(h => FACTIONS[h].short).join(', ')} fight on.` : ''}` });
  tickCrown(w);
}

// A league against a house, on the same reasons: those with one go to war on it together
// and make peace among themselves. There is no one host: each marches its own (rivals.js).
// The league holds LEAGUE_LONG, then the house may be leagued against again after a rest.
function rivalLeague(w, R, join) {
  const ids = join.map(H => H.index);
  for (const a of ids) for (const b of ids) if (a < b && w.atWar(a, b)) w.makePeace(a, b);
  for (const h of ids) if (!w.atWar(h, R.index)) w.declareWar(h, R.index);
  w.leagues.push({ target: R.index, members: ids, since: w.time });
  R.ai.leagueRest = w.time + LEAGUE_LONG + LEAGUE_REST;
  w.log(`${join.map(H => H.name).join(', ')} have leagued together against ${R.name}.`, 2);
}

// Every league that forms this tick, against you or a house, on one rule (Orchestrator,
// 2026-11-21: no player-first order): each free house that is arming and can pay weighs its
// reason against every side it could league against, and joins against the one its
// strongest reason names (strongestReason). A side two or more houses choose is leagued
// against. A house whose choice found no partner tries its next reason.
function formLeagues(w, C) {
  w.leagues = (w.leagues || []).filter(L => w.time - L.since < LEAGUE_LONG && FACTIONS[L.target]?.alive);
  const busy = H => leagued(w, H.index) || w.leagues.some(L => L.members.includes(H.index));
  // (once your claim is pressed, only the houses that stand against it league against you: tickClaimLeague)
  const you = !C?.members.length && !w.crowned && !pressed(w) && w.time >= (C?.rest ?? 1200);
  // Peace, a marriage, an alliance or tribute keeps a house out of a league against you, as before.
  const friendly = H => friendlyToYou(w, H);
  const open = R => !honoured(w, R.index) && (R.index === 0 ? you : !w.leagues.some(L => L.target === R.index) && (R.ai?.leagueRest ?? 1200) <= w.time);
  const free = great().filter(H => !busy(H) && leagueReady(w, H));
  const sides = [FACTIONS[0], ...great()].filter(open);
  const reasons = new Map(free.map(H => [H, sides.filter(R => R !== H && !(R.index === 0 && friendly(H)))
    .map(R => { const r = leagueReason(w, H, R.index); return r && { ...r, R }; }).filter(Boolean)]));
  for (let round = 0; round < 6; round++) {
    const pick = new Map();
    for (const [H, rs] of reasons) { const r = strongestReason(rs); if (r) (pick.get(r.R) || pick.set(r.R, []).get(r.R)).push([H, r]); }
    let formed = false, dropped = false;
    for (const [R, list] of pick) {
      // (two rivals never stand in one league: the later of them is dropped, R1)
      const apart = list.reduce((kept, x) => (kept.some(k => lordsRivals(w, x[0].index, k[0].index)) ? kept : [...kept, x]), []);
      if (apart.length < 2) { const [H, r] = list[list.length - 1]; reasons.get(H).splice(reasons.get(H).indexOf(r), 1); dropped = true; continue; }
      const join = apart.map(([H]) => H);
      if (R.index === 0) leagueAgainstYou(w, join, new Map(apart.map(([H, r]) => [H, r.why])));
      else rivalLeague(w, R, join);
      for (const H of join) reasons.delete(H);
      for (const rs of reasons.values()) for (let i = rs.length - 1; i >= 0; i--) if (rs[i].R === R) rs.splice(i, 1);
      formed = true;
    }
    if (!formed && !dropped) break;
  }
}

function thinkCoalition(w) {
  if (!tickLeague(w)) return;
  claimLeague(w);
  // Leagues against houses still form while one is against you, from the houses not in it.
  formLeagues(w, w.coalition);
}
// The league against you, if there is one: its members, its host, and whether it has ended. False once it has ended
// here. (Also read at the moment a claim is pressed, so a league already beaten ends by the old rules first.)
export function tickLeague(w) {
  const C = w.coalition;
  if (C?.members.length) {
    // A house that makes peace with you, or is broken, has left it.
    C.members = C.members.filter(h => FACTIONS[h].alive && w.atWar(0, h));
    if (C.members.length && tickHost(w) === 'broken') {
      if (C.claim) { breakClaimLeague(w); return false; }
      const members = [...C.members];
      for (const h of members) {
        const war = warOf(w, 0, h);
        if (war) war.leaguePeace = true;
      }
      const a = w.armies.find(x => x.id === C.host.id);
      endLeague(w, C, `broke when you defeated its host. Your wars with ${members.map(h => FACTIONS[h].short).join(', ')} continue. Each house offers peace on the current borders`);
      if (a && !a.gone && a.retreating) a.league = false;
      w.hooks.sound?.('fanfare'); // audio
      w.hooks.leagueVictory?.(members);
      return false;
    }
    // (a league against a pressed claim stands with one member, and does not wear out)
    const over = C.members.length < (C.claim ? 1 : 2) ? 'has fallen apart' : !C.claim && w.time - C.since > LEAGUE_LONG ? 'has worn itself out' : null;
    if (over) {
      // Its host goes home with it.
      const a = hostOf(w);
      if (a && !a.retreating) w.retreat(a);
      endLeague(w, C, over);
      return false;
    }
  }
  return true;
}

// Houses with a reason against you, arming and able to pay, league together (formLeagues).
function leagueAgainstYou(w, join, why) {
  const ids = join.map(H => H.index);
  for (const a of ids) for (const b of ids) if (a < b) w.makePeace(a, b);
  for (const h of ids) { w.dip[h].truceUntil = 0; w.declareWar(h, 0, true); }
  w.coalition = { members: ids, since: w.time };
  const names = join.map(H => H.name).join(', ');
  w.log(`${names} have leagued together against you!`, 1);
  w.hooks.sound?.('boom'); // audio
  w.chron(`${names} leagued together against you.`);
  const quarrels = join.map(H => `${H.short}: ${why.get(H)}.`).join('\n');
  w.hooks.herald?.({ house: join[0], title: 'A coalition against you', text: `Each has a quarrel with you:\n${quarrels}\n\nThey have made peace among themselves, declared war on you together, and will raise one host. Defeat that host to break the league. You can then keep fighting or make peace with each house individually. You can also buy off the league or outlast it.` });
  raiseHost(w);
}

// ---- the first envoy (specs/FIRST_HOUR.md rule 2) ----
// With no great house met by the quarter hour, the nearest one sends a greeting in the first
// quiet stretch (by minute twenty whatever is going on), with a small choice. Your answer is
// remembered for about an hour. `w.envoy` is { h, done }, saved; false once it is not needed.
export const envoyLine = (w, h) => {
  const you = lordOf(w, 0);
  const m = you && lordOf(w, h)?.marks?.find(x => x.of === you.pid && (x.text === WORDS.envoyWarm || x.text === WORDS.envoyCool) && w.time - x.at < x.fade);
  return m ? `${m.text}.` : '';
};
const VOICE = {
  raider: ['I like to know who keeps the stores near me.', 'a raiding house, quick to take what is not guarded'],
  builder: ['I build for a hundred years, and I would know who builds next door.', 'a house of builders, slow to war and hard to break'],
  turtler: ['My walls are old and I mean to keep them so. Leave them be and we need not quarrel.', 'an old, patient house behind strong walls'],
  schemer: ['A new house is always interesting. I wonder what yours will be worth.', 'a scheming house that backs whoever is winning'],
  merchant: ['Good neighbours trade. I would far rather sell to you than fight you.', 'a merchant house, fonder of gold than of war'],
  hothead: ['So someone new holds the next village. I hope you can fight: I am bored.', 'a hot-tempered house, quick to a challenge'],
};
const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const pointOf = (from, to) => POINTS[(Math.round(Math.atan2(to.x - from.x, from.z - to.z) / (Math.PI / 4)) + 8) % 8];
// The house whose seat (or nearest place) is closest to your home.
function nearestHouse(w) {
  const far = p => Math.hypot(p.x - w.home.x, p.z - w.home.z);
  return great().map(H => ({ H, p: H.seat?.owner === H.index ? H.seat : w.pois.filter(p => p.owner === H.index).sort((a, b) => far(a) - far(b))[0] }))
    .filter(o => o.p).sort((a, b) => far(a.p) - far(b.p))[0] || null;
}
// A stretch with nothing pressing: no fight waiting, no village of yours attacked, no band on the road.
const quiet = w => !w.encounter && !w.pois.some(p => p.owner === 0 && p.town && (p.town.underAttack || p.town.hostile))
  && !w.armies.some(a => !a.gone && (a.outlaws || (a.side === 0 && (a.halted || a.siege))));
// Until then a house you have never met sends no demand ahead of it: in two campaigns played,
// Varn's tribute demand at minute eleven was the first word from any house, and no envoy could follow.
export const awaitingEnvoy = w => w.envoy !== false && !w.envoy?.done && w.time <= ENVOY.over && (!!w.envoy || !great().some(H => w.knows(H.index)));
export function tendEnvoy(w) {
  if (w.envoy === false || w.envoy?.done || !w.home || !w.dip) return;
  if (!w.envoy) {
    if (w.part === 2 || w.time > ENVOY.over || great().some(H => w.knows(H.index))) { if (w.time >= 60) w.envoy = false; return; }
    if (w.time < ENVOY.from || (w.time < ENVOY.by && !quiet(w))) return;
  }
  if (w.envoyAsked) return;   // the card is up, or waiting its turn (not saved: a load asks again)
  const o = w.envoy ? { H: FACTIONS[w.envoy.h], p: null } : nearestHouse(w);
  if (!o?.H?.alive) { console.warn('[envoy] no great house with a place to send from'); w.envoy = false; return; }
  const H = o.H, h = H.index, S = o.p || H.seat || w.pois.find(p => p.owner === h);
  w.envoy ||= { h, done: false };
  w.envoyAsked = true;
  w.offerAt = w.time;   // no other house's proposal on its heels
  w.meet(h);
  // the envoy says where they live: their seat is known from then on
  if (S && !S.visible) { S.seen = true; S.known = { owner: S.owner, men: headcount(S.garrison), level: S.eco?.level ?? null, at: w.time - 1 }; }
  const [greeting, temper] = VOICE[H.trait] || VOICE.builder;
  const t = w.home.owner === 0 ? w.home.town : null;
  const answer = (n, said) => {
    w.envoy.done = true;
    if (n) sway(w, h, n, n > 0 ? WORDS.envoyWarm : WORDS.envoyCool, ENVOY.fade);
    w.log(said);
    return { ok: true, text: said };
  };
  const gift = (what, paid) => { if (!paid()) { console.warn(`[envoy] not enough ${what} for the gift`); return answer(0, `There was not enough ${what}: ${H.lord}'s envoy leaves with nothing.`); } return answer(ENVOY.warmth, `${H.lord}'s envoy takes your gift of ${what} home. ${H.name} thinks better of you.`); };
  const food = () => Math.floor(t?.free('food') || 0);
  w.hooks.sound?.('scroll'); // audio
  w.hooks.offer?.({
    house: H, title: `An envoy from ${H.name}`,
    text: `“${greeting}”\n\n${H.lord} sends greetings. ${H.name} is ${temper}.${S ? ` Their seat, ${S.name}, lies to the ${pointOf(w.home, S)}.` : ''}`,
    answers: [
      { label: `Send ${ENVOY.gold} gold`, sub: 'Warmer to you for a long while', ok: FACTIONS[0].gold >= ENVOY.gold, why: `Needs ${ENVOY.gold} gold`,
        run: () => gift('gold', () => FACTIONS[0].gold >= ENVOY.gold && (FACTIONS[0].gold -= ENVOY.gold, true)) },
      { label: `Send ${ENVOY.food} food`, sub: 'Warmer to you for a long while', ok: food() >= ENVOY.food, why: `Needs ${ENVOY.food} food at ${w.home.name}`,
        run: () => gift('food', () => food() >= ENVOY.food && (t.spend({ food: ENVOY.food }), true)) },
      { label: 'Send nothing', sub: 'They think no better or worse', ok: true, run: () => answer(0, `${H.lord}'s envoy rides home.`) },
      { label: 'Answer coolly', sub: 'Colder to you for a long while', ok: true, run: () => answer(-ENVOY.warmth, `${H.lord}'s envoy leaves with a cool answer. ${H.name} thinks the less of you.`) },
    ],
  });
}

// A declined offer, of any kind, is not made again for a long while, unless the war between you has changed since:
// a battle or a place won or lost (warbook.js warEvent). A house had offered to bend the knee six times in 25 minutes.
export const DECLINED_REST = 900;
export function offerResting(w, h, kind) {
  const d = w.dip?.[h], x = d?.declined?.[kind];
  return !!x && w.time < x.until && (d.deeds || 0) === x.deeds;
}
export function offerDeclined(w, h, kind) {
  const d = w.dip?.[h];
  if (d) (d.declined ||= {})[kind] = { until: w.time + DECLINED_REST, deeds: d.deeds || 0 };
}

// The AI's own proposals, which you accept or turn down.
const OFFER_GAP = 120;        // seconds between any two houses' proposals
const TRIBUTE_EVERY = 1800;   // one house's tribute demands, at most this often
const TRIBUTE_PEACE = 900;    // and none this soon after making peace with you
const TRIBUTE_GAP = 600;      // nor this soon after any house's demand
// (120 from 150 when taxes came to follow a place's buildings, 2026-11-22: the opening purse
// fills more slowly, and a demand waits on it.)
export const VASSAL_TRIBUTE = 36;   // gold a minute a vassal house pays you while its coffers last (world.js)
export const TRIBUTE = { gold: 120, buys: 1200 };   // what a demand asks, and the peace paying it buys
export function offerFrom(w, H, d) {   // (exported for checks())
  const h = H.index, mine = w.strength(0), theirs = w.strength(h);
  if (lordsRivals(w, h, 0)) return;   // (a rival makes you no proposal of any kind: R1)
  // One house's proposal at a time across the realm: a second waits for its next turn.
  const ask = (kind, title, text, accept, decline, more = {}) => {
    if (w.time - (w.offerAt ?? -Infinity) < OFFER_GAP || offerResting(w, h, kind)) return;
    w.offerAt = w.time;
    w.meet(h); w.hooks.offer?.({ house: H, title, text, accept, decline: () => { offerDeclined(w, h, kind); return decline(); }, ...more });
  };
  if (w.atWar(0, h)) {
    // Its terms, its knee or its suit for peace (peace.js proposal), to accept, refuse or answer.
    const P = proposal(w, h);
    if (!P) return;
    const mine = Math.round(warScore(w, 0, h));
    ask(P.rest, P.title, `“${P.quote}”\n\n${proposalWords(w, h, P.term)}\nYour war score against them: ${mine > 0 ? '+' : ''}${mine}.`,
      () => acceptProposal(w, h, P.term),
      () => { if (P.rest !== 'kneel') sway(w, h, -5, 'Turned away'); },
      { term: P.term, no: 'Refuse', counter: () => offerDeclined(w, h, P.rest) });
    return;
  }
  // (the draw is made as before whether or not there is anyone to match; with nobody, they do not ask)
  // (a house that has broken off asks for no new bond: court.js breakWith)
  const warmth = houseOpinion(w, h), wants = !brokeFree(w, h, 0) && !married(w, h) && !(pressed(w) && !w.dip[h].backs) && warmth >= 45 && (H.trait === 'schemer' || w.rand() < 0.5), pair = wants && matches(w, h, 0)[0];
  if (pair) {
    const [theirs, mine] = pair;
    ask('marriage', `${H.lord} proposes a marriage`, `A match between your houses: ${matchWords(w, theirs)}, to ${matchWords(w, mine)}. It costs no dowry when they ask, and while the couple live there can be no war between your houses.`,
      () => act(w, h, `marry:${mine.pid}:${theirs.pid}`, true), () => { sway(w, h, -5, 'Turned away'); },
      // (what the offer card shows: the two it concerns, and what it would change)
      { heading: 'A match is offered', quote: '“A match between our houses. It would bind us to you.”', pair: [mine.pid, theirs.pid],
        marks: [{ text: `${H.short} +40`, tone: 'pos', tip: 'Your houses are joined by marriage' }, { text: 'no war while it lasts', tone: 'pos' }, { text: 'no dowry', tip: 'They ask, so it costs you nothing' }] });
  } else if (!brokeFree(w, h, 0) && !d.allied && warmth >= 40) {
    ask('alliance', `${H.lord} proposes an alliance`, `${H.name} will join your wars, and you theirs.`, () => act(w, h, 'ally', true), () => { sway(w, h, -3, 'Turned away'); },
      { heading: 'An alliance is offered', marks: [{ text: 'they join your wars', tone: 'pos' }, { text: 'you join theirs', tone: 'neg' }] });
  } else if ((H.trait === 'raider' || H.trait === 'schemer') && !keepsPeace(w, h) && theirs > mine * 1.8 && w.time > 600 && w.knows(h) && !awaitingEnvoy(w) && FACTIONS[0].gold >= TRIBUTE.gold && w.time > (d.demanded ?? 0)
    && w.time - (d.peaceAt ?? -Infinity) > TRIBUTE_PEACE && w.time - (w.tributeAt ?? -Infinity) > TRIBUTE_GAP) {
    // Paid, they keep the peace they sold: a truce no war choice of theirs breaks, and no
    // league against you takes them in while it lasts.
    const mins = Math.round(TRIBUTE.buys / 60);
    d.demanded = w.time + TRIBUTE_EVERY;   // they do not ask again for a long while
    w.tributeAt = w.time;
    // Why you cannot pay, or '' (the card can wait behind others while the purse empties).
    const short = () => (FACTIONS[0].gold >= TRIBUTE.gold ? '' : `You have only ${Math.floor(FACTIONS[0].gold)} of the ${TRIBUTE.gold} gold`);
    const refuse = () => {
      sway(w, h, -15, 'Refused my demand');
      const odds = refusalOdds(w, d);
      d.refused = true;
      if (odds && w.rand() < odds) w.declareWar(h, 0, false, `Tribute refused. ${oddsOn(w, H, 0)}`);
    };
    ask('tribute', `${H.lord} demands tribute`, `“Pay me ${TRIBUTE.gold} gold and my men will stay home.” ${H.name} is ${strengthWords(w, h)}. Paying buys ${mins} minutes of peace with ${H.name}. ${refusalWords(H, refusalOdds(w, d))}`,
      () => {
        // Never a card closed on nothing: what cannot be paid is refused, by the ordinary rule (QC, 2026-11-28).
        if (short()) {
          const said = `${short()}: ${H.lord} takes it as a refusal.`;
          w.log(said, 1);
          offerDeclined(w, h, 'tribute');
          refuse();
          return { ok: false, text: said };
        }
        FACTIONS[0].gold -= TRIBUTE.gold; sway(w, h, 15, 'Paid what I asked');
        d.refused = false;
        d.truceUntil = d.paidUntil = Math.max(d.truceUntil, w.time + TRIBUTE.buys);
        w.log(`You paid ${H.name} ${TRIBUTE.gold} gold: ${mins} minutes of peace.`, 1);
        return { ok: true, text: `${H.name} will keep the peace for ${mins} minutes.` };
      },
      refuse, { short, heading: 'Tribute is demanded', quote: `“Pay me ${TRIBUTE.gold} gold and my men will stay home.”`,
        marks: [{ text: `-${TRIBUTE.gold} gold`, tone: 'neg' }, { text: `${mins} min of peace`, tone: 'pos' }, { text: strengthWords(w, h), tip: `${H.name} is ${strengthWords(w, h)}` },
          { text: refusalOdds(w, d) ? 'Refuse: war, even odds' : 'Refuse: held against you', tone: 'neg', tip: refusalWords(H, refusalOdds(w, d)) }] });
  }
}

// What refusing a demand risks: the chance of war at once. On Gentle rivals a first refusal is only held
// against you; one more while it is still remembered (not paid since, no war since) may bring war.
export const REFUSE_WAR = 0.5;
export const refusalOdds = (w, d) => (w.options?.aggression === 'gentle' && !d.refused ? 0 : REFUSE_WAR);
const refusalWords = (H, odds) => (odds
  ? `Refuse, and it is an even chance ${H.lord} goes to war with you at once; war or not, they will think the worse of you.`
  : `Refuse, and ${H.lord} will hold it against you, but will not go to war over it today. Refuse them again and it may come to war.`);

// A house in figures, as its panel on the map says them and the run log records them.
export const houseFigures = (w, h) => ({ places: w.pois.filter(p => p.owner === h.index).length, gold: Math.floor(h.gold), strength: h.alive ? strengthWords(w, h.index) : '' });

// A house's strength against yours in words, from the same sums the demand test uses
// (strengthOf): a tribute box shows who is asking without a table of numbers.
export const STRENGTH_BANDS = [[0.4, 'far weaker than you'], [0.8, 'weaker than you'], [1.25, 'about your match'], [1.8, 'a little stronger than you'], [3, 'stronger than you'], [5, 'far stronger than you']];
export function strengthWords(w, h) {
  const r = w.strength(h) / Math.max(1, w.strength(0));
  return (STRENGTH_BANDS.find(([top]) => r <= top)?.[1]) || 'far stronger than you: you are badly outmatched';
}

// Strength of a house: its garrisons and armies.
export function strengthOf(w, i) {
  let n = 0;
  for (const p of w.pois) if (p.owner === i) n += w.defence(p);
  for (const a of w.armies) if (a.side === i) n += a.units.reduce((k, u) => k + u.count, 0);
  return n;
}

// What you can propose to a house right now, and why not when you can't.
export function actions(w, h) {
  const H = FACTIONS[h], d = w.dip[h], gold = FACTIONS[0].gold, war = w.atWar(0, h), truce = w.time < d.truceUntil;
  const ratio = w.strength(0) / Math.max(1, w.strength(h));
  const list = [];
  // Their outriders at a place of yours: pay them to go home (pounce.js).
  if (H.ai?.eye?.on === 0) { const pay = pounceOf(w).pay; list.push({ id: 'riders', label: `Pay their riders to turn back (${pay} gold)`, ok: gold >= pay, why: `Needs ${pay} gold` }); }
  if (war) {   // (the terms of a peace are peace.js termsFor, drawn by the house panel)
    if (leagued(w, h)) { const all = leaguePrice(w); list.push({ id: 'buyleague', label: w.coalition.claim ? `Buy ten minutes' truce from the whole league (${all} gold)` : `Buy off the whole coalition (${all} gold)`, ok: gold >= all, why: `Needs ${all} gold` }); }
  } else {
    list.push({ id: 'gift', label: `Send a gift (${GIFT} gold)`, ok: gold >= GIFT, why: `Needs ${GIFT} gold` });
    const off = brokeFree(w, h, 0) ? `${H.lord} has broken off with you` : '';   // (no new bond for a while: court.js breakWith)
    if (!d.allied) list.push({ id: 'ally', label: 'Propose an alliance', ok: !off && houseOpinion(w, h) >= 35, why: off || 'They are not friendly enough' });
    const dowry = dowryFor(w, h), tie = married(w, h);
    // The match is named: the one you would most likely make first, with the others behind "Choose who".
    if (!tie) {
      const pairs = matches(w, 0, h), line = ([a, b]) => ({ id: `marry:${a.pid}:${b.pid}`, words: `${matchWords(w, a)}, to ${matchWords(w, b)}` });
      const nobody = !pairs.length && !familyOf(w, 0).some(p => canWed(w, p)) ? 'You have nobody unwed of age' : !pairs.length ? 'They have nobody unwed of age to match' : '';
      const against = pressed(w) && !d.backs;   // (none who stands against your claim will marry into it)
      const warm = houseOpinion(w, h) >= 25, ok = !off && !nobody && !against && warm && gold >= dowry;
      list.push({ id: pairs.length ? line(pairs[0]).id : 'marry', label: `Propose a marriage${pairs.length ? `: ${line(pairs[0]).words}` : ''} (${dowry} gold)`, ok,
        why: off || nobody || (against ? 'They stand against your claim' : !warm ? 'They are not warm enough' : `Needs ${dowry} gold`), choose: ok && pairs.length > 1 ? pairs.map(line) : null });
    }
    list.push({ id: 'tribute', label: 'Demand tribute', ok: ratio > 2 && !d.allied && !tie, why: 'You are not strong enough to demand it' });
    if (d.vassal && H.alive) { const c = canCall(w, h); list.push({ id: 'host', label: 'Call their men to your host (Muster)', ok: c.ok, why: c.why }); }
    const wait = d.youInsulted !== undefined ? d.youInsulted + OPINION_T.insultWait - w.time : 0;
    // The open way out of what binds the two of you (court.js breakWith), pressed twice.
    const bound = openBonds(w, h);
    if (bound.length && wait <= 0) {
      const sure = w.time - (d.breakAsked ?? -1e9) < 20;
      list.push({ id: 'break', label: sure ? `Yes: end ${bound.join(', ')} openly` : `Break with them openly (ends ${bound.join(', ')})`, ok: true, warn: true });
    }
    if (married(w, h)) list.push({ id: 'war', label: 'Declare war', ok: false, why: 'Your houses are joined by marriage: no war while the couple live', warn: true });
    else if (wait > 0) list.push({ id: 'war', label: 'Declare war', ok: false, why: `You broke with ${H.lord}: you may march in ${Math.ceil(wait / 60)} min`, warn: true });
    else {
      // (one press, so the button itself says when it betrays a friend of yours there: ties.js F1)
      const friend = tiedWith(w, lordOf(w, 0), 'friend').find(f => (f.side ?? f.family) === h);
      const child = wardsOf(w, h).some(p => p.family === 0);   // (a child of yours at their court)
      const kept = wardsOf(w, 0).some(p => p.family === h);     // (a child of theirs at yours)
      list.push({ id: 'war', label: truce ? 'Declare war (breaks the truce)' : d.allied ? 'Declare war (betrays them)' : child ? 'Declare war (they may kill your child)' : kept ? 'Declare war (dishonours you: you keep their child)' : friend ? `Declare war (betrays your friend ${friend.name})` : 'Declare war', ok: !honoured(w, h), why: `The day is honoured: ${Math.ceil(honourLeft(w) / 60)} min`, warn: true });
    }
  }
  return list;
}

// A great house asks a bigger dowry than a small one.
export const dowryFor = (w, h) => Math.round((DOWRY + w.strength(h) * 0.5) / 50) * 50;
// What the whole league asks to go home at once: less than buying each house off.
export const leaguePrice = w => Math.round((w.coalition?.members || []).reduce((n, h) => n + peacePrice(w, h), 0) * 0.75 / 50) * 50;

// What a house at war asks to go home: more the stronger it is.
// A lord asks what you can pay: a twentieth of a purse beyond 2,000 on top of what his men are
// worth (Duke batch: a duke's treasury reached 40,000 with peace at 200 gold a house).
export function peacePrice(w, h) {
  const rich = Math.max(0, (FACTIONS[0].gold || 0) - 2000) * 0.05;
  return Math.min(4000, Math.max(150, Math.round((150 + w.strength(h) * 0.25 + rich) / 50) * 50));
}

// Carries out a proposal. `theirs` is true when the house proposed it and you accepted.
// Returns what happened, as a sentence.
// ---- calling a sworn house to war ----
// A house sworn to you (every house after the crowning) sends half the men of its places to
// your host, under its own banner: a row on the Muster sheet (muster.js, specs/NORTH.md rule 8).
// Once every ten minutes for each house; a house that is cold to you drags its feet.
const CALL_EVERY = 600, CALL_MIN = 30;
export const callable = (w, h) => w.pois.filter(p => p.owner === h).reduce((n, p) => n + Math.floor(headcount(p.garrison) / 2), 0);
export function canCall(w, h) {
  const d = w.dip[h];
  if (lordsRivals(w, h, 0)) return { ok: false, why: 'Your rival will not answer' };
  if (w.time < (d.calledAt ?? -Infinity) + CALL_EVERY) return { ok: false, why: `Their last host is barely home (${Math.ceil((d.calledAt + CALL_EVERY - w.time) / 60)} min)` };
  if (callable(w, h) < CALL_MIN) return { ok: false, why: 'They have too few men to spare' };
  if (houseOpinion(w, h) < -10) return { ok: false, why: 'They are too cold to you to answer' };
  return { ok: true };
}
// They have answered: the cooling for the call, and when they may be asked again.
export function answered(w, h) {
  const d = w.dip[h];
  d.calledAt = w.time;
  sway(w, h, houseOpinion(w, h) > 30 ? -2 : -5, 'Called to your host');
  w.chron(`${FACTIONS[h].lord} answered your call and sent men to your host.`);
}

export function act(w, h, id, theirs = false) {
  const out = dealt(w, h, id, theirs);
  stale(w);   // (a treaty changed: no cached opinion stands)
  return out;
}
function dealt(w, h, id, theirs) {
  const H = FACTIONS[h], d = w.dip[h], me = FACTIONS[0];
  const yes = text => { w.log(text); return { ok: true, text }; };
  const no = text => ({ ok: false, text });
  if (id === 'host') return no('Their men are called on the Muster sheet.');
  if (id === 'riders') {
    const S = pounceOf(w), war = w.atWar(0, h);
    if (H.ai?.eye?.on !== 0) return no(`${H.lord}'s riders are not at your borders.`);
    if (me.gold < S.pay) return no(`You have only ${Math.floor(me.gold)} gold.`);
    me.gold -= S.pay; H.gold += S.pay; sway(w, h, 5, 'Paid to turn back');
    if (!war) d.truceUntil = d.paidUntil = Math.max(d.truceUntil, w.time + S.paid);
    standDownEye(w, H, 'paid');
    return yes(`You paid ${H.name} ${S.pay} gold${war ? '' : `: ${Math.round(S.paid / 60)} minutes of peace`}.`);
  }
  if (id === 'buyleague') {
    const price = leaguePrice(w), members = [...(w.coalition?.members || [])];
    if (!members.length) return no('There is no coalition.');
    if (me.gold < price) return no(`You need ${price} gold.`);
    me.gold -= price;
    for (const m of members) {
      FACTIONS[m].gold += Math.round(price / members.length);
      w.makePeace(0, m);
      w.dip[m].truceUntil = w.time + WAR_SCORE.truce;
    }
    const host = hostOf(w);
    if (host && !host.retreating) w.retreat(host);
    homeNames(w);
    w.coalition = { members: [], since: w.coalition.since, rest: w.time + LEAGUE_REST };
    w.log(pressed(w) ? 'The league takes your gold: ten minutes of truce, and its houses still stand against your claim.' : 'The coalition against you is bought off.', 1);
    w.chron('You bought off the coalition against you.');
    return yes(`You paid the coalition ${price} gold. Its lords go home, and none may attack you for ten minutes.`);
  }
  if (id === 'vassal') {
    w.makePeace(0, h);
    Object.assign(d, { vassal: true, backs: true, truceUntil: Infinity });
    deedDone(w, h, 'knee');
    w.chron(`${H.lord} bent the knee, and ${H.name} became your vassal.`);
    swayTo(w, h, 20, 'Took your peace on their knees', 600);
    H.vassalOf = 0;
    w.updateVision?.();   // its places and armies light up now, not at the next half-second tick
    // Said plainly, wherever it shows (creator, 2026-11-22: a fast click on the offer left them unsure it had happened).
    const terms = `${H.name} is now your vassal: peace, a share of its taxes (${VASSAL_TRIBUTE} gold a minute while its coffers last), its backing for your claim, and its lands and host in your sight.`;
    w.log(terms, 1);
    w.hooks.herald?.({ house: H, title: `${H.name} is now your vassal`, text: `${H.lord} has bent the knee. ${terms}` });
    w.checkEnd();
    return yes(`${H.name} is now your vassal.`);
  }
  if (id === 'gift') {
    const r = giftPerson(w, H.lordPid);   // (the one gift: court.js)
    return r.ok ? yes(r.text) : no(r.text);
  }
  if (id === 'ally') {
    if (brokeFree(w, h, 0)) return no(`${H.lord} has broken off with you.`);
    if (!theirs && houseOpinion(w, h) < 35) return no(`${H.lord} declines. “I do not know you well enough.”`);
    d.allied = true;
    lordsDeal(w, 0, h, 'ally', 'an alliance made');
    w.chron(`You allied with ${H.name}.`);
    return yes(`You are now allied with ${H.name}.`);
  }
  if (id === 'marry' || id.startsWith('marry:')) {
    // The pair named in the id (yours, then theirs), else the default match. Who moves: people.js whoMoves.
    const [, x, y] = id.split(':').map(Number), dowry = dowryFor(w, h);
    let mine = personOf(w, x), them = personOf(w, y);
    if (!x) [mine, them] = (theirs ? matches(w, h, 0)[0]?.slice().reverse() : matches(w, 0, h)[0]) || [];
    if (!mine || !them || !canWed(w, mine) || !canWed(w, them)) return no('That match can no longer be made.');
    if (!theirs) {
      if (me.gold < dowry) return no('Not enough gold for the dowry.');
      if (houseOpinion(w, h) < 25 || brokeFree(w, h, 0) || (pressed(w) && !d.backs)) return no(`${H.lord} declines the match.`);
    }
    // (the one who asks comes first: they are the ones the other house's person goes to, when neither is lord or heir)
    const yours = matchName(w, mine), pairName = them.name;
    if (!(theirs ? match(w, them, mine) : match(w, mine, them))) return no('That match can no longer be made.');
    if (!theirs) { me.gold -= dowry; H.gold += dowry; }
    { const A = lordOf(w, 0), B = lordOf(w, h); if (A && B) endRivalry(w, A, B); }   // (a wedding ends a rivalry)
    const words = `${yours === 'yourself' ? 'You' : `${yours[0].toUpperCase()}${yours.slice(1)}`} and ${pairName}`;
    lordsDeal(w, 0, h, 'marry', 'a marriage made');
    w.chron(`Your house and ${H.name} were joined by marriage: ${words}.`);
    w.hooks.herald?.({ house: H, person: them, title: 'A marriage alliance', text: `${words} are wed, and your house and ${H.name} are joined by marriage. The realm takes note.` });
    return yes(`Your house is joined to ${H.name} by marriage.`);
  }
  if (id === 'tribute') {
    const ratio = w.strength(0) / Math.max(1, w.strength(h));
    sway(w, h, -20, 'You demanded tribute');
    if (ratio < 2 || w.rand() < (H.trait === 'hothead' ? 0.6 : 0.2)) {
      if (w.rand() < 0.5) w.declareWar(h, 0, false, `Tribute refused. ${oddsOn(w, H, 0)}`);
      return no(`${H.lord} refuses to pay. “Come and take it.”`);
    }
    const n = Math.round(Math.min(300, 60 + H.gold * 0.3));
    H.gold = Math.max(0, H.gold - n);
    me.gold += n;
    return yes(`${H.name} pays you ${n} gold in tribute.`);
  }
  if (id === 'break') {
    // (asked once, done on the second press)
    if (w.time - (d.breakAsked ?? -1e9) >= 20) { d.breakAsked = w.time; return yes(`Press again to break openly with ${H.name}. It is no broken word, but every house will think the less of you.`); }
    delete d.breakAsked;
    return breakWith(w, 0, h) ? yes(`You have broken openly with ${H.name}.`) : no('Nothing binds you to them now.');
  }
  if (id === 'war') {
    if (married(w, h)) return no('Your houses are joined by marriage: there can be no war while the couple live.');
    const wait = d.youInsulted !== undefined ? d.youInsulted + OPINION_T.insultWait - w.time : 0;
    if (wait > 0) return no(`You broke with ${H.lord}: you may march in ${Math.ceil(wait / 60)} min.`);
    if (honoured(w, h)) return no(`The realm honours the day: nobody moves against ${H.name} for ${Math.ceil(honourLeft(w) / 60)} min.`);
    if (w.time < d.truceUntil || d.allied) {
      d.broken++;
      oathbroken(w, 0, H.name);
      grudge(w, h, 'broke');
      for (const o of FACTIONS) if (w.dip[o.index] && o.index !== 0 && o.index !== h) sway(w, o.index, -10, `Broke your word to ${H.name}`);
      w.log('The realm marks that you broke your word.', 1);
    }
    const counted = w.time < d.truceUntil || d.allied;   // (your broken word is counted once)
    warOn(w, h);
    Object.assign(d, { allied: false, backs: false, vassal: false, truceUntil: 0 });
    H.vassalOf = undefined;
    w.wordCounted = counted ? h : null;
    w.declareWar(0, h);
    w.wordCounted = null;
    turned(w);
    return yes(`You are at war with ${H.name}.`);
  }
  return no('');
}

// What binds you and house h that you could end openly, in words.
function openBonds(w, h) {
  const out = [], kinds = locksOn(w, 0, h);
  if (kinds.includes('friend')) out.push('your friendship');
  if (kinds.includes('alliance')) out.push('the alliance');
  return out;
}

// What declaring war on house h would cost you, said before you do it: a list of plain
// lines (the march-on prompt and anything else that asks first).
export function warCost(w, h) {
  const H = FACTIONS[h], d = w.dip[h], out = [];
  const paid = d.paidUntil > w.time, truce = w.time < d.truceUntil, me = lordOf(w, 0);
  // (the honest way out is the insult, on their page of the People tab)
  for (const f of me ? tiedWith(w, me, 'friend') : []) if ((f.side ?? f.family) === h) out.push(`${f.name} is your friend: this ends it, and ${f.sex === 'f' ? 'she' : 'he'} becomes your rival`);
  if (married(w, h)) return [`there can be no war with ${H.name} while your houses are joined by marriage`];
  // (a child between you: court.js wardWar)
  for (const p of wardsOf(w, 0).filter(p => p.family === h)) out.push(`you keep ${p.name}: to march on ${p.sex === 'f' ? 'her' : 'his'} family dishonours you, and every lord will think the less of you`);
  for (const p of wardsOf(w, h).filter(p => p.family === 0)) out.push(`${wardName(w, p)} is at their court: they may put ${p.sex === 'f' ? 'her' : 'him'} to death`);
  if (paid) out.push(`it breaks the peace you paid them tribute for, and every house will think less of you`);
  else if (truce) out.push(`it breaks your truce with them (${Math.ceil((d.truceUntil - w.time) / 60)} min left), and every house will think less of you`);
  if (d.allied) out.push(`it betrays your alliance with ${H.name}, and every house will think less of you`);
  if (d.vassal) out.push(`${H.lord} is sworn to you, and will be no longer`);
  if (d.backs && !d.vassal) out.push(`${H.lord} will stop backing your claim to the crown`);
  else if (!pressed(w) && d.claim?.done && !d.vassal) out.push(`what you did for ${H.lord}'s backing will be lost`);
  const friends = FACTIONS.filter(o => o.index !== h && o.index !== 0 && !o.bandit && o.alive && (w.dip[o.index]?.allied || w.dip[o.index]?.vassal) && !w.atWar(h, o.index));
  if (friends.length) out.push(`${friends.map(o => o.name).join(' and ')} will join you against them`);
  out.push(`${H.name} has about ${Math.round(w.strength(h))} men under arms to your ${Math.round(w.strength(0))}: ${strengthWords(w, h)}`);
  return out;
}

// Houses at peace with you that may not be attacked yet, or that are bound to you.
export function protectedFrom(w, h, by, { locked = false } = {}) {
  if (!w.dip) return false;
  const [me, them] = by === 0 ? [0, h] : h === 0 ? [0, by] : [null, null];
  if (me === null) return false;
  const d = w.dip[them];
  // (`locked`: leaving aside what may be broken openly; a house that has broken off is not held by its goodwill)
  return w.time < d.truceUntil || d.vassal || married(w, them) || (!locked && d.allied)
    || (by !== 0 && ((!locked && ((houseOpinion(w, them) > 30 && !brokeFree(w, them, 0)) || holdsOff(w, them, 0))) || keepsPeace(w, them) || honoured(w, 0)));
}

// Houses backing your claim, vassals included.
export const backers = w => (w.dip ? FACTIONS.filter(h => w.dip[h.index]?.backs && h.alive) : []);
