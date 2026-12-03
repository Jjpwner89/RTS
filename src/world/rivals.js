import { economyPolicy } from './economy-policy.js';
import { selective, operation, operationBudget, budgetFor, operationSpare, operationTake, setOperation, operationSources, unassignedNeed, raiseForOperation, releaseUnassigned } from './mobilization.js';
// The rival houses' minds. Each lord has a bent (raider, builder, turtler, schemer,
// merchant, hothead) that sets how soon they go to war and how they fight one.
//
// Every house climbs three stages (STAGES): Settling, when it builds up, clears outlaws and
// takes the free villages next door; Expanding, when it reaches further out, raids its
// weakest neighbour and strikes where a place is weakly held; and Contending, when it plays
// to win from where it stands: it goes for its enemies' places, joins leagues, besieges seats and
// pushes for Kingsbridge. A house moves up with time (sooner for hot-blooded lords, later
// for builders and turtlers, and by the campaign's Rivals option).
//
// A war builds up the way the creator wants: first raiding parties probe the enemy's
// villages, then the house gathers a great host at its nearest place (and the enemy
// hears of it), then the host marches with rams and ladders and lays siege.
import { FACTIONS, grace, fierceness, power, headcount, takeUnits, mergeInto, dist, recruit, roughly, unit, TAX, ARMY_CAP, armyCapOf, SKELETON, verb } from './world.js';
import { KINDS } from './realm.js';
import { SLOW } from './march.js';
import { devTax } from '../economy.js';
import { houseCall, rankOf, banCost } from './arriere.js';
import { protectedFrom, leagued, leagueHost, wantsBack, wouldJoin, callToArms } from './diplomacy.js';
import { illWill, OPINION_T } from './opinion.js';
import { lordsRivals, holdsOff, insult, sparesChild } from './ties.js';
import { lordOf } from './people.js';
import { ridersFor, board } from './captains.js';
import { rivalHire, wageBill } from './companies.js';
import { standDown, housing, keepAtWork, pressedAt, FED_MEMORY, heldBack, stewardSpare } from './holdings.js';
import { payOf, HOME_GUARD } from './treasury.js';
import { houseRuns } from './supply.js';
import { thinkWalls } from './walling.js';
import { thinkCourt, locksOn, breakWith, mendedLately } from './court.js';
import { siegeReady, siegeEstimate, takeTrain } from './siege.js';
import { alertAt, answerRaids, callHeard } from './threat.js';
import { housePeace, truceBetween } from './peace.js';
import { TYPES } from '../battle.js';
import { reckoned, fieldRelief, worthOf, tickPounce, openingFor, mayWarOn, needsEye, startEye, standDownEye, pounceOf, foughtOver } from './pounce.js';
import { tickNorth } from './north.js';
import { lodeWorth } from './wyrd.js';
import { mayHunt } from './outlaws.js';

export const STAGES = ['Settling', 'Expanding', 'Contending'];
const STAGE_AT = [1200, 2400];        // seconds into the campaign, before pace
const PACE = { hothead: 0.75, raider: 0.75, schemer: 1, merchant: 1, builder: 1.3, turtler: 1.3 };
const NEXT_DOOR = 420;                // a settling house reaches only this far by road
export const stageOf = h => (h.invader ? 2 : h.ai?.stage ?? 0);

const BENT = {
  raider:   { probe: 100, raidCd: 55,  war: 1.3, need: 1.4 },
  hothead:  { probe: 70,  raidCd: 85,  war: 1.5, need: 1.2 },
  schemer:  { probe: 160, raidCd: 110, war: 0.9, need: 1.6 },
  merchant: { probe: 170, raidCd: 125, war: 0.8, need: 1.5 },
  builder:  { probe: 240, raidCd: 160, war: 0.55, need: 1.7 },
  turtler:  { probe: 220, raidCd: 170, war: 0.5, need: 1.8 },
  invader:  { probe: 50,  raidCd: 32,  war: 2,   need: 1.15 },
};
const bent = h => BENT[h.trait] || BENT.schemer;

// Moves a house up a stage when its time comes. It never goes back down. (It used to move
// up early once you were nearly as strong as it, a rubber band, cut 2026-11-21: the creator
// wants houses to grow by the same rules as you, so a gap compounds.)
function climb(w, h) {
  const ai = h.ai;
  if (h.invader) { ai.stage = 2; return; }
  // A house sworn to you reaches for no crown: it goes no further than its own lands' neighbours,
  // gives up any march on Kingsbridge, and says nothing (King test: a sworn house "made for Kingsbridge").
  if (w.sworn(h.index)) {
    ai.stage = Math.min(ai.stage ?? 0, 1);
    if (ai.plan?.target?.kind === 'crown') ai.plan = null;
    return;
  }
  const k = (PACE[h.trait] ?? 1) * fierceness(w).stage;
  let s = w.time >= STAGE_AT[1] * k ? 2 : w.time >= STAGE_AT[0] * k ? 1 : 0;
  // A campaign saved before the stages: the house takes its stage quietly.
  if (ai.stage === undefined) { ai.stage = s; return; }
  if (s <= ai.stage) return;
  ai.stage = s;
  ai.stageAt = w.time;
  if (!w.knows(h.index)) return;
  if (s === 1) w.log(`${h.name} is reaching beyond its own lands. Its lord has an eye on the free villages further out, and on weak neighbours.`, 2);
  else {
    w.log(`${h.lord} means to win the realm. ${h.name} will reach further for its wars, and for Kingsbridge.`, 1);
    w.hooks.herald?.({ house: h, title: `${h.name} reaches for the crown`, text: `${h.lord} has stopped building and begun to conquer. Expect ${h.name} to press its wars, to look to its weaker and richer neighbours, and to make for Kingsbridge.` });
  }
}
const THINK = 8;
const CALM = 30;                      // seconds with no enemy host near before a drafted place gets its men back
const SETTLED_RESERVE = 30;           // men a settling house keeps in the field at most
const GROW = [1500, 900, 240];        // seconds a house rests after taking a free village, by stage

export function startHouseMinds(w) {
  for (const h of FACTIONS) startMind(w, h);
}

export function startMind(w, h) {
  h.ai = { stage: h.invader ? 2 : 0, think: 20 + h.index * 3, plan: null, cool: h.invader ? 20 : 60, raidCd: h.invader ? 40 : 120 + w.rand() * 80, warClock: 240 + w.rand() * 240 };
}

export function thinkHouses(w, dt) {
  tickPounce(w, dt);   // which borders stand open, and who has noticed (pounce.js)
  tickNorth(w, dt);    // the north's waves, one named host each, and the Duke's warband (north.js)
  for (const h of FACTIONS) {
    if (h.index === 0 || !h.alive) continue;
    h.ai.think -= dt;
    if (h.ai.think > 0) continue;
    h.ai.think = THINK;
    if (h.bandit) { banditMind(w, h); outlawMind(w, h); }
    else if (!h.invader) houseMind(w, h);   // (the north makes no war but its waves: north.js)
  }
}

const held = (w, h) => w.pois.filter(p => p.owner === h.index);
// A house's income a minute: its places' taxes as World.update and tickEconomy take them
// (trade aside), for what wages it can carry (rivalHire).
export const incomeOf = (w, h, mine = held(w, h)) => mine.reduce((n, p) => {
  const K = KINDS[p.kind] || {}, e = p.eco;
  if (!e || p.town) return n;
  if (!e.buildings) return n + e.pop * TAX * 60 * (K.gold ?? 1);
  return n + (devTax(e.pop, Object.entries(e.buildings), e.level) + w.duesOf(p)) * (K.gold ?? 1) * (h.trait === 'merchant' ? 1.5 : 1);
}, 0);
const spareAt = (w, p) => selective()?operationSpare(w,p):power(p.garrison)-w.keepHome(p);

// What a house drafts, as a good player would (Houses that thrive, 2026-11-28): only men it can feed and pay. Wages must stay
// under PAY_SHARE of its income (h.ai.purse, read each think), and no man goes into a garrison that went unfed in the last
// FED_MEMORY seconds; the home guard that draws no wage (treasury.js HOME_GUARD) is outside the first test. A place a foe's
// host presses drafts whatever it can, as ever.
const PAY_SHARE = 0.8, STAND_DOWN_STEP = 6;
export const canPay = h => !h.ai?.purse || h.ai.purse.bill < PAY_SHARE * h.ai.purse.income;
export function mayDraft(w, h, p, have = Infinity) {
  if (!h || h.bandit || h.invader) return true;
  const hungry = w.time - (p.eco?.unfedAt ?? -Infinity) < FED_MEMORY;
  // a foe that has just come: draft what it can. One that was already at hand when its men went hungry changes nothing.
  if (pressedAt(h, p) && !(hungry && p.eco.unfedThreatened)) return true;
  if (hungry) return false;
  // and only into a garrison its stores can feed for the next two minutes with six more men in it
  if (p.eco?.buildings && stewardSpare(p.eco) < (headcount(p.garrison) + 6) * 120 / 60) return false;
  return pressedAt(h, p) || have < HOME_GUARD || canPay(h);
}
// Wages past its income: its dearest surplus men go home first, before pay fails: soldiers beyond the home guard of a place no
// foe presses, a few each think.
function standDownDearest(w, h, mine) {
  const real = mine.filter(p => p.eco?.buildings && !p.town);
  const spare = new Map(real.map(p => [p, pressedAt(h, p) ? 0 : headcount(p.garrison) - HOME_GUARD]));
  const rows = real.flatMap(p => p.garrison.filter(u => !u.until && TYPES[u.key] && !TYPES[u.key].engine && !TYPES[u.key].giant && !TYPES[u.key].merc)
    .map(u => ({ p, u, pay: payOf(u.key, u.armour, u.elite) }))).sort((a, b) => b.pay - a.pay);
  let left = STAND_DOWN_STEP;
  for (const { p, u } of rows) {
    const k = Math.min(left, u.count, spare.get(p));
    if (k <= 0) continue;
    const gone = standDown(p.eco, p.garrison, k, real, { only: u, dismiss: true });
    spare.set(p, spare.get(p) - gone);
    if ((left -= gone) <= 0) break;
  }
}

// The men a house could put in the field: those its places can spare, and as many more as it
// has both kit for and people it could draft now, above the floor World.raiseFromPeople keeps.
// Kit in the stores is not men (Orchestrator, 2026-11-21: it was counted as men, so a house
// with 218 sets of kit and 63 men to spare thought it had 281).
export function fieldOf(w, h, mine = held(w, h)) {
  const spare = mine.reduce((n, p) => n + Math.max(0, spareAt(w, p)), 0);
  const draft = mine.reduce((n, p) => n + (!p.eco ? 0 : Math.max(0, p.eco.pop - (p.eco.buildings ? keepAtWork(p.eco, pressedAt(h, p)) : pressedAt(h, p) ? 12 : w.popCap(p) * 0.45))), 0);
  return spare + Math.min(Math.max(0, h.arms), draft);
}
// The men a house has tied up in the wars it is in: enemy hosts within a march of its places,
// which it must answer, and the host it is gathering against an enemy's place.
function committed(w, h, mine, B) {
  let n = 0;
  for (const a of w.armies) if (!a.gone && !a.wagon && a.side != null && a.side !== h.index && a.side !== w.bandits && w.atWar(h.index, a.side) && mine.some(p => dist(a, p) < 400)) n += headcount(a.units);
  const P = h.ai?.plan, T = P?.target;
  if (T && P.phase !== 'march' && T.owner !== null && T.owner !== w.bandits) n += reckoned(w, T, h.index) * B.need + 20;
  return n;
}

// A foe's host in the field, met as you would meet it (Orchestrator, 2026-11-23): a house at war
// whose places a foe's host presses, and which could put at least MEET_AT of that host's
// strength in the field, gathers at the place the host is headed for (its places keep a
// skeleton and send the rest; its arrière-ban comes there), then marches out on the road the
// host is coming by, with all it has gathered up to what a host of its rank holds, and the
// two fight where they meet (World.checkMeetings). Once that host is gone, beaten or turned
// back, its own comes home. It gives up gathering if the host is on it first. Returns the place
// it gathers at while it gathers (h.ai.meet).
//
// Coalitions meet as one (Orchestrator, 2026-11-23): a house's partners against that foe
// (partnersOf: its league, or your allies and sworn houses in your wars, and you) count with
// it. The foe's host pressing any of them, the one whose place it is headed for (or nearest)
// leads; the others send what their places near it can spare, above a skeleton, to wait
// outside it (joinMeet), and march out with its host when it marches, so they meet the foe's
// host together and fight as one (World.wing). Your armies there count, but you lead your own.
export const MEET_AT = 1, MEET_WAIT = Math.round(300 * SLOW);   // (even odds or better: Orchestrator, 2026-11-23)
const WING_REACH = 600;               // a partner's places this near the gathering send their men
export function partnersOf(w, h, s) {
  const i = h.index;
  const L = (w.leagues || []).find(L => L.target === s && L.members.includes(i));
  if (L) return L.members.filter(j => j !== i && FACTIONS[j]?.alive);
  if (s === 0 && leagued(w, i)) return w.coalition.members.filter(j => j !== i);
  const yours = j => !!(w.dip?.[j]?.allied || w.dip?.[j]?.vassal);
  if (s !== 0 && yours(i) && w.atWar(0, s)) return [0, ...FACTIONS.filter(o => o.index !== i && o.index !== 0 && o.alive && !o.bandit && yours(o.index) && w.atWar(o.index, s)).map(o => o.index)];
  return [];
}
// What a place keeps while its men go to a partner's host: a skeleton, unless a foe's host presses it.
const skeletonOf = (w, h, p) => !p.eco || pressedAt(h, p) ? w.keepHome(p) : Math.min(w.keepHome(p), SKELETON + 4 * (p.eco.level || 0));
const wingSpare = (w, j, G) => w.pois.filter(p => p.owner === j && p.kind !== 'camp' && dist(p, G) < WING_REACH)
  .reduce((n, p) => n + Math.max(0, power(p.garrison) - skeletonOf(w, FACTIONS[j], p)), 0);
// Your armies at or near the gathering (counted, never moved).
const yoursNear = (w, G) => w.armies.filter(x => x.side === 0 && !x.gone && !x.wagon && !x.retreating && dist(x, G) < 120).reduce((n, x) => n + power(x.units), 0);
// The partners' men waiting outside G for the host against F.
const wingsAt = (w, G, F) => w.armies.filter(x => !x.gone && x.wing?.foe === F.id && x.wing.at === G.id && x.at === G && !x.path.length);
export function meetHost(w, h, mine, foeHosts, plan) {
  const ai = h.ai, M = ai.meet, byId = id => w.armies.find(a => a.id === id && !a.gone);
  if (ai.wing) tendWing(w, h, byId);
  if (M) {
    const F = byId(M.foe), G = w.byId[M.at], host = M.host != null ? byId(M.host) : null;
    const pals = F ? partnersOf(w, h, F.side) : [];
    const ours = p => p.owner === h.index || pals.includes(p.owner);
    const over = !F || F.retreating || !((F.target && ours(F.target)) || w.pois.some(p => ours(p) && dist(p, F) < 500));
    if (M.host != null) {
      if (!host) { ai.meet = null; return null; }
      if (over && !host.retreating) { if (!(G?.owner === h.index && w.order(host, G))) w.retreat(host); ai.meet = null; }
      return null;
    }
    const wings = G && F ? wingsAt(w, G, F) : [];
    const need = F ? power(F.units) * MEET_AT : 0, spare = G ? spareAt(w, G) : 0, joined = wings.reduce((n, x) => n + power(x.units), 0) + (pals.includes(0) && G ? yoursNear(w, G) : 0);
    // Short of men with the host at its gates, or gathered too long: it gives up, and the
    // partners' men waiting outside go home rather than meet it alone at the gate. Gathered
    // enough, it goes out even then, and all there fight it together.
    if (over || G?.owner !== h.index || w.time - M.since > MEET_WAIT || (dist(F, G) < 40 && (spare + joined < need || spare <= 0))) {
      for (const x of wings) w.retreat(x);
      ai.meet = null; return null;
    }
    if (spare + joined < need || spare <= 0) return G;
    // It waits for its partners' men on the road, or yet to be sent, while the foe is not at its gates.
    const coming = w.armies.some(x => !x.gone && !x.retreating && x.wing?.foe === F.id && x.wing.at === G.id && x.at !== G);
    const unsent = w.time - M.since < 2 * THINK && pals.some(j => j && wingSpare(w, j, G) >= 10);
    if (!selective() && (coming || unsent) && dist(F, G) > 120) return G;
    const cap = armyCapOf(w, h.index, rankOf(mine.filter(p => p.kind !== 'camp').length)) || ARMY_CAP.Reeve;
    const units = selective()?operationTake(G.garrison,Math.max(Math.min(...G.garrison.filter(u=>u.count>0).map(u=>power([{...u,count:1}]))),need-joined),w.keepHome(G),cap):takeUnits(G.garrison,Math.min(spare,cap*power(G.garrison)/Math.max(1,headcount(G.garrison))));
    if (!units.length) return G;
    const a = w.spawnArmy(h.index, units, G, `The ${h.short} host`, 'march');
    // Out by the road it comes on, toward where it came from: marching on the same road, they meet.
    // At its gates already, it stands there with its partners' men and they meet it together.
    const to = F.at && F.at !== G ? F.at : F.last && F.last !== G ? F.last : F.path[0], gates = dist(F, G) < 60;
    if (!gates && (!to || to === G || !w.order(a, to))) { w.removeArmy(a); mergeInto(G.garrison, units); ai.meet = null; return null; }
    a.meets = F.id;
    M.host = a.id;
    // Its partners' men march with it, on the same road at the same pace.
    for (const x of wings) if (gates || w.order(x, to)) x.meets = F.id;
    const men = headcount(a.units) + wings.reduce((n, x) => n + headcount(x.units), 0);
    const who = wings.length ? `${a.name}, with ${[...new Set(wings.map(x => FACTIONS[x.side].short))].join(' and ')},` : a.name;
    if (G.visible || a.visible || F.side === 0) w.log(`${who} marches out of ${G.name} to meet ${F.name}: about ${roughly(men)} men.`, F.side === 0 ? 1 : 2);
    return null;
  }
  if (plan?.phase === 'march') return null;
  // A house arming leads; any house may send its men to a partner's host (joinMeet).
  const field = ai.stance === 'war' && !ai.wing ? fieldOf(w, h, mine) : 0;
  let best = null;
  for (const F of field ? foeHosts : []) {
    if (F.retreating || F.halted || F.mode === 'raid' || headcount(F.units) < 40) continue;
    const pals = partnersOf(w, h, F.side);
    const ours = w.pois.filter(p => p.kind !== 'camp' && (p.owner === h.index || pals.includes(p.owner)));
    // Near, or marching on one of theirs (its scouts see it set out).
    if (!ours.includes(F.target) && !ours.some(p => dist(p, F) < 400)) continue;
    let G = ours.includes(F.target) ? F.target : ours.sort((p, q) => dist(p, F) - dist(q, F))[0];
    // You gather your own; a partner's place it is headed for is that partner's to lead from (joinMeet).
    if (G.owner === 0) G = mine.filter(p => p.kind !== 'camp').sort((p, q) => dist(p, F) - dist(q, F))[0];
    if (!G || G.owner !== h.index || dist(F, G) < 60 || (G !== F.target && dist(F, G) > 500)) continue;
    const joined = pals.reduce((n, j) => n + (j === 0 ? yoursNear(w, G) : wingSpare(w, j, G)), 0);
    if (field + joined < power(F.units) * MEET_AT) continue;
    if (!best || power(F.units) > power(best.F.units)) best = { F, G };
  }
  if (!best) return joinMeet(w, h, foeHosts, plan);
  ai.meet = { foe: best.F.id, at: best.G.id, since: w.time };
  return best.G;
}
// A partner gathering against a foe's host: the house sends what its places near the gathering
// can spare above a skeleton to wait outside it (World.arrive), once.
function joinMeet(w, h, foeHosts, plan) {
  const ai = h.ai;
  if (ai.wing || plan?.phase === 'march') return null;
  for (const F of foeHosts) {
    for (const j of partnersOf(w, h, F.side)) {
      const M = j ? FACTIONS[j].ai?.meet : null, G = M && w.byId[M.at];
      if (!M || M.foe !== F.id || M.host != null || G?.owner !== j) continue;
      let sent = 0;
      // By its own and friendly places only: a free or enemy place on the way would stop it and set it on alone.
      const safe = w.roadOf(h.index);
      for (const p of w.pois.filter(p => p.owner === h.index && p.kind !== 'camp' && dist(p, G) < WING_REACH).sort((a,b)=>selective()?w.route(a,G,safe).length-w.route(b,G,safe).length:0)) {
        const left=selective()?budgetFor(w,FACTIONS[j],{kind:'meet',from:G.id,target:F.id,need:power(F.units)*MEET_AT}).remaining:Infinity;
        if(left<=0)break;
        if(selective()&&!Number.isFinite(w.route(p,G,safe).length))continue;
        const units = selective()?operationTake(p.garrison,left,w.keepHome(p)):takeUnits(p.garrison,power(p.garrison)-skeletonOf(w,h,p));
        if (headcount(units) < 10) { mergeInto(p.garrison, units); continue; }
        const x = w.spawnArmy(h.index, units, p, `The ${h.short} host`, 'march');
        x.wing = { foe: F.id, at: G.id, lead: j };
        if (!w.order(x, G, safe)) { w.removeArmy(x); mergeInto(p.garrison, units); continue; }
        sent += headcount(units);
      }
      if (!sent) continue;
      ai.wing = { foe: F.id, at: G.id, lead: j, since: w.time };
      if (G.visible || F.side === 0) w.log(`${h.name} sends about ${roughly(sent)} men to ${G.name} to meet ${F.name} with ${FACTIONS[j].name}.`, F.side === 0 ? 1 : 2);
      return null;
    }
  }
  return null;
}
// Its men sent to a partner's host: home once that host has marched without them, gathered for
// nothing, been beaten, or its foe is gone or turned back.
function tendWing(w, h, byId) {
  const W = h.ai.wing, M = FACTIONS[W.lead]?.ai?.meet, F = byId(W.foe);
  const gathering = M && M.foe === W.foe && M.host == null;
  const host = M && M.foe === W.foe && M.host != null ? byId(M.host) : null;
  const mine = w.armies.filter(x => x.side === h.index && !x.gone && x.wing?.foe === W.foe);
  for (const x of mine) {
    if (x.retreating) continue;
    if (!F || F.retreating) { w.retreat(x); continue; }
    if (x.meets != null ? !host || host.retreating : !gathering) w.retreat(x);
  }
  if (!mine.some(x => !x.retreating)) h.ai.wing = null;
}

// A partner's attack (Orchestrator, 2026-11-23, (ii): "the road to the 1,200+ battles"): a house
// whose league partner, or fellow sworn house of yours, gathers a host at its muster against
// their common foe's place sends what its places near the muster can spare above a skeleton to
// wait outside it, once (h.ai.joins); when that host marches, they march on the place too, and
// the two fight it as one (World.arrive, World.autoAssault). Read only from the leader's plan:
// the leader marches when its own men are ready, as ever. The men go home if the host gathers
// for nothing, is beaten or turns back, or they have waited JOIN_WAIT.
const JOIN_WAIT = Math.round(400 * SLOW);
export function joinMarch(w, h, plan) {   // (exported for checks())
  const ai = h.ai;
  if (ai.joins || ai.wing || ai.meet || plan?.phase === 'march') return;
  const foes = FACTIONS.filter(o => o !== h && o.alive && !o.bandit && w.atWar(h.index, o.index));
  for (const o of foes) for (const j of partnersOf(w, h, o.index)) {
    const P = j ? FACTIONS[j].ai?.plan : null, S = P?.staging, T = P?.target;
    if (!P || P.phase !== 'muster' || S?.owner !== j || T?.owner !== o.index || P.skirmish) continue;
    let sent = 0;
    const safe = w.roadOf(h.index);
    for (const p of w.pois.filter(p => p.owner === h.index && p.kind !== 'camp' && dist(p, S) < WING_REACH).sort((a,b)=>selective()?w.route(a,S,safe).length-w.route(b,S,safe).length:0)) {
      const left=selective()?budgetFor(w,FACTIONS[j],{kind:'attack',from:S.id,target:T.id,need:targetNeed(w,FACTIONS[j],P)}).remaining:Infinity;
      if(left<=0)break;
      if(selective()&&!Number.isFinite(w.route(p,S,safe).length))continue;
      const units = selective()?operationTake(p.garrison,left,w.keepHome(p)):takeUnits(p.garrison,power(p.garrison)-skeletonOf(w,h,p));
      if (headcount(units) < 10) { mergeInto(p.garrison, units); continue; }
      const x = w.spawnArmy(h.index, units, p, `The ${h.short} host`, T.owner === 0 ? 'siege' : 'assault');
      x.joins = { lead: j, from: S.id, to: T.id, host: null };
      if (!w.order(x, S, safe)) { w.removeArmy(x); mergeInto(p.garrison, units); continue; }
      sent += headcount(units);
    }
    if (!sent) continue;
    ai.joins = { lead: j, from: S.id, to: T.id, since: w.time };
    w.hooks.join?.({ by: h.index, lead: j, at: T.id, men: sent, time: w.time });
    if (T.owner === 0 || S.visible || w.knows(h.index)) w.log(`${h.name} sends about ${roughly(sent)} men to ${S.name} to march with ${FACTIONS[j].name} on ${T.name}.`, T.owner === 0 ? 1 : 2);
    return;
  }
}
export function tendMarch(w, h) {
  const J = h.ai.joins, P = FACTIONS[J.lead]?.ai?.plan, T = w.byId[J.to];
  const same = P && P.target?.id === J.to && P.staging?.id === J.from;
  const host = same && P.phase === 'march' && P.host && !P.host.gone && !P.host.retreating ? P.host : null;
  const mine = w.armies.filter(x => x.side === h.index && !x.gone && x.joins?.to === J.to && !x.retreating);
  for (const x of mine) {
    if (x.joins.host != null) { if (!w.armies.some(a => a.id === x.joins.host && !a.gone && !a.retreating)) w.retreat(x); continue; }
    if (host) {
      x.joins.host = host.id;
      if (!w.order(x, T)) w.retreat(x);
      else if (T.owner === 0 || T.visible) w.log(`${x.name} ${verb(x.name, 'marches', 'march')} with ${host.name} on ${T.name}.`, T.owner === 0 ? 1 : 2);
      continue;
    }
    if (!same || P.phase !== 'muster' || w.time - J.since > JOIN_WAIT) w.retreat(x);
  }
  if (!w.armies.some(x => x.side === h.index && !x.gone && x.joins?.to === J.to && !x.retreating)) h.ai.joins = null;
}

// The house's own place nearest to `target` by road.
function nearestOwn(w, h, target) {
  let best = null, bd = Infinity;
  for (const p of held(w, h)) {
    const d = p === target ? 0 : w.route(p, target).length;
    if (d < bd) { bd = d; best = p; }
  }
  return { place: best, length: bd };
}

// Build up or arm and march (creator, 2026-11-21: "make NPCs choose between econ and war
// the same way the player does"), from what a player would read: the house's temper, the
// wars it is in, enemies near its lands, something weak in reach, and its larder. Men under
// arms are people taken from work, eat from the stores and, if elite, draw wages, so a
// house that arms grows less and one that builds is weaker in the field.
export const STANCE = { war: 'is arming', build: 'is building' };
const LEAN = { raider: 0.6, hothead: 0.5, schemer: 0.1, merchant: -0.3, builder: -0.4, turtler: -0.2, invader: 2 };
// Ambition (Orchestrator, 2026-11-21, after M&B and Pendor): a lord at peace with full stores
// and nothing left to settle goes looking for land. Past its first stage, from the moment no
// free place is in reach, nobody goes hungry and its places are manned, a house leans toward
// arming, a point every AMBITION seconds up to AMBITION_MAX: raiders and hotheads soon,
// schemers and steady turtlers later, merchants and builders slowly, but not never (even a
// thin larder's lean against war, stanceScore, is overcome in time).
const AMBITION = { raider: 300, hothead: 300, schemer: 600, turtler: 600, merchant: 1100, builder: 1100 };
const AMBITION_MAX = 2.5;
export const ambitionOf = (temper, idle) => Math.min(AMBITION_MAX, Math.max(0, idle) / (AMBITION[temper] ?? 600));
export function stanceScore({ temper, wars, threat, prey, larder, stage, ambition = 0, broke = false }) {
  return (LEAN[temper] ?? 0) + (wars ? 0.5 : 0) + (threat ? 1 : 0) + (prey ? 0.5 : 0) - (larder < 3 ? 0.8 : 0) - (broke ? 0.5 : 0) - (stage === 0 ? 0.3 : 0) + ambition;
}
function chooseStance(w, h, B, stage, mine) {
  const wars = FACTIONS.some(o => o !== h && o.alive && !o.bandit && w.atWar(h.index, o.index));
  const threat = w.armies.some(a => !a.gone && !a.wagon && a.side !== h.index && a.side !== w.bandits && w.atWar(h.index, a.side) && mine.some(p => dist(a, p) < 300));
  // Something weak in reach: a free place or an enemy's, held by fewer than the house could put in the field.
  const field = fieldOf(w, h, mine);
  const prey = w.pois.some(p => p.owner !== h.index && p.owner !== w.bandits && (p.owner === null || w.atWar(h.index, p.owner)) && w.canAttack(h.index, p)
    && mine.some(q => dist(p, q) < 600) && reckoned(w, p, h.index) * B.need + 20 < field);
  const eco = mine.filter(p => p.eco?.buildings), mouths = eco.reduce((n, p) => n + p.eco.pop + headcount(p.garrison), 0);
  const larder = eco.reduce((n, p) => n + (p.eco.stock.food || 0) + (p.eco.stock.bread || 0), 0) / Math.max(1, mouths);
  // Nothing left to settle: no free place in reach it could hope to take with the men it has
  // to spare (twice them; kit in the stores is not men, and not Kingsbridge, a prize of its
  // own), nobody hungry, or stores enough to feed them, and its places at least half manned.
  const men = mine.reduce((n, p) => n + Math.max(0, spareAt(w, p)), 0);
  const free = w.pois.some(p => p.owner === null && p.kind !== 'camp' && p.kind !== 'crown' && w.canAttack(h.index, p) && mine.some(q => dist(p, q) < 600) && reckoned(w, p, h.index) * B.need + 20 < men * 2);
  const fed = larder >= 3 || !eco.some(p => p.eco.hungry);
  const manned = mine.reduce((n, p) => n + headcount(p.garrison), 0) >= mine.reduce((n, p) => n + w.keepHome(p), 0) * 0.5;
  const idle = stage > 0 && !free && fed && manned;
  // A hungry spell or a free place in reach wears ambition down, twice as fast as it grew.
  const since = h.ai.idleSince;
  h.ai.idleSince = idle ? since ?? w.time : since != null && since + 3 * THINK < w.time ? since + 3 * THINK : null;
  const ambition = h.ai.idleSince != null ? ambitionOf(h.trait, w.time - h.ai.idleSince) : 0;
  // A house that cannot pay a call of its ban, or runs at a loss, leans to building, as one with a thin larder does.
  const P = h.ai.purse, broke = !h.bandit && !h.invader && (h.gold < banCost(w, h) || (!!P && P.bill > P.income));
  const score = stanceScore({ temper: h.trait, wars, threat, prey, larder, stage, ambition, broke });
  return score > (h.ai.stance === 'war' ? 0.2 : 0.5) ? 'war' : 'build';
}

export function houseMind(w, h) {   // (exported for checks())
  const mine = held(w, h);
  if (!mine.length) return;
  const B = bent(h), ai = h.ai;
  ai.cool -= THINK;
  climb(w, h);
  tendEye(w, h, B);       // a look that has ended: the blow, or home again (pounce.js)
  const plan = ai.plan;   // (after climb and tendEye, which may drop or set it)
  const stage = stageOf(h);
  if (!h.seat || h.seat.owner !== h.index) h.seat = mine[0];
  let muster = plan?.staging?.owner === h.index ? plan.staging : h.seat;

  // Its purse, as it reads it: what its places pay a minute and what its soldiers and companies draw (mayDraft, chooseStance).
  if (!h.bandit && !h.invader) {
    ai.purse = { income: incomeOf(w, h, mine), bill: wageBill(w, h.index) };
    if (ai.purse.bill > ai.purse.income) standDownDearest(w, h, mine);
  }

  // Build up or arm, as you choose (chooseStance). Arming, it raises men at the muster place
  // while the people can spare them; building, it keeps a modest field reserve and sends men
  // beyond it home to work, with their weapons back in the stores.
  ai.stance = chooseStance(w, h, B, stage, mine);
  // How deep it drafts (holdings.js keepAtWork): its places with an enemy host, outlaws aside,
  // within 400 (a border alone is no danger until an army shows up, as you would read it:
  // Orchestrator, 2026-11-21); and a muster still short of what its target needs, which draws
  // deeper from the places nearest the target, as many as it is short.
  const foe = s => s != null && s !== h.index && s !== w.bandits && w.atWar(h.index, s);
  const foeHosts = w.armies.filter(a => !a.gone && !a.wagon && foe(a.side));
  ai.pressed = mine.filter(p => foeHosts.some(a => dist(p, a) < 400)).map(p => p.id);
  // A foe's host near: it gathers where that host is headed and marches out to meet it (meetHost).
  const meetAt = !h.bandit && !h.invader ? meetHost(w, h, mine, foeHosts, plan) : null;
  if (meetAt) muster = meetAt;
  // A call it heard and reckons is against it: it gathers at the place the caller could reach
  // (threat.js), unless its own host is out.
  const alert = !h.bandit && !h.invader && !meetAt && plan?.phase !== 'march' ? alertAt(w, h) : null;
  if (alert) muster = alert;
  ai.muster = plan?.phase === 'muster' && plan.staging?.owner === h.index
    ? { at: plan.target.id, from: plan.staging.id, short: Math.max(0, Math.ceil(reckoned(w, plan.target, h.index) * B.need + 20 - spareAt(w, plan.staging))) } : null;
  // Its rear: places with no enemy place or army within a short march (World.keepHome).
  const foes = w.pois.filter(p => p.owner !== null && p.owner !== h.index && w.atWar(h.index, p.owner));
  const hosts = w.armies.filter(a => !a.gone && !a.wagon && a.side !== h.index && w.atWar(h.index, a.side));
  ai.rear = mine.filter(p => !foes.some(q => dist(p, q) < 400) && !hosts.some(a => dist(p, a) < 400)).map(p => p.id);
  if(selective()){muster=refreshOperation(w,h,muster,plan,meetAt,alert,foeHosts,mine);const b=operationBudget(w,h);ai.muster=b?{at:b.target,from:b.from,short:b.remaining}:null;}
  const arming = ai.stance === 'war';
  // Its arrière-ban, on your rules (arriere.js houseCall): against a host that is really coming (one it goes to meet, or one
  // pressing a place of its own) or a war it means to fight (its muster against a house's place, not a free village or a camp).
  // Answering a call, at peace or not, it calls its own once past Settling (and that call answers, threat.js).
  if (!h.bandit && !h.invader && (arming || alert)) {
    const near = mine.filter(p => ai.pressed.includes(p.id)).sort((p, q) => Math.min(...foeHosts.map(a => dist(p, a))) - Math.min(...foeHosts.map(a => dist(q, a))))[0];
    const staging = plan?.phase === 'muster' && plan.staging?.owner === h.index ? plan.staging : null;
    const war = staging && plan.target.owner !== null && plan.target.owner !== w.bandits ? staging : null;
    const to = meetAt || (stage > 0 ? alert : null) || war || near;
    const callTo=selective()?w.byId[ai.operation?.from]:to;
    if (callTo) houseCall(w,h,callTo,callTo!==staging);
  }
  const labPeace=!!economyPolicy()?.dynamicMobilization && !labMilitaryNeed(w,h),labQuiet=labMilitaryQuiet(w,h);
  const labDeficit=labPeace?Math.max(0,w.keepHome(muster)+(economyPolicy().peaceReserve??12)-headcount(muster.garrison)):Infinity;
  const labMobilize=selective()?unassignedNeed(w,h)>0:economyPolicy()?.dynamicMobilization?(!labPeace||labDeficit>0):(arming||alert||spareAt(w,muster)<SETTLED_RESERVE);
  if (h.arms >= 6 && labMobilize && w.raiseFromPeople(h,muster,Math.min(12,Math.floor(h.arms),labDeficit))) ai.raisedAt=w.time;
  // Building with nothing planned, it keeps a modest field reserve and sends the rest home.
  const real = mine.filter(p => p.eco?.buildings && !p.town);
  if (!selective() && !labPeace && !arming && !plan && muster.eco?.buildings) {
    const over = headcount(muster.garrison) - (w.keepHome(muster) + SETTLED_RESERVE);
    if (over > 0) standDown(muster.eco, muster.garrison, Math.min(over, 6), real);
  }
  // Once the threat is gone, men stand down to work (Orchestrator, 2026-11-21), at war or not:
  // a place drafted below its floor, calm for half a minute (no enemy host near it for CALM
  // seconds, so a host passing by doesn't send men home to call them up again), gets its men
  // back: in every calm place, the muster place among them, men above what it keeps at home
  // stand down, home to the places that raised them. Never the men a muster in progress
  // counts on, nor a host that has marched.
  const last = ai.lastPressed ||= {};
  for (const id of ai.pressed) last[id] = w.time;
  const calm = p => !pressedAt(h, p) && w.time - (last[p.id] ?? -Infinity) >= CALM;
  const gathering = plan?.phase === 'muster' || !!meetAt || !!alert;   // (its places keep a skeleton and send the rest: World.keepHome)
  if (!selective() && !labPeace && !gathering && real.some(p => calm(p) && p.eco.pop < keepAtWork(p.eco, false) - 6)) {
    for (const p of real.filter(calm)) {
      if (plan?.phase === 'muster' && p === plan.staging) continue;
      const over = headcount(p.garrison) - w.keepHome(p);
      if (over > 0) standDown(p.eco, p.garrison, Math.min(over, 6), real);
    }
  }

  if(labQuiet) for(const p of real) {
    const guard=w.keepHome(p)+(p===muster?(economyPolicy().peaceReserve??12):0);
    const room=Math.max(0,Math.floor(housing(p.eco)-p.eco.pop))+real.filter(q=>q!==p).reduce((n,q)=>n+Math.max(0,Math.min(Math.floor(housing(q.eco)-q.eco.pop),Math.floor(q.eco.raised||0))),0);
    const excess=Math.min(6,room,headcount(p.garrison)-guard);
    if(excess>0)standDown(p.eco,p.garrison,excess,real);
  }
  if(selective())releaseUnassigned(w,h,real,calm);
  // Food, and kit for an unarmed guard, from its fullest larder to its emptiest (supply.js).
  houseRuns(w, h);
  // Walls where it is threatened, stone at its seat, as it can pay for them (walling.js).
  thinkWalls(w, h, mine);

  // A rich lord at war hires a mercenary company rather than sit on his gold, and pays
  // its wages from then on (companies.js). Not while the house is still settling.
  if (!h.bandit && stage > 0 && rivalHire(w, h, muster, incomeOf(w, h, mine))) ai.hiredAt = w.time;

  // Send men beyond what each place keeps at home to the muster place: while a host gathers,
  // all but its skeleton (World.keepHome), as you would.
  const starved = !pressedAt(h, muster) && w.time - (muster.eco?.unfedAt ?? -Infinity) < FED_MEMORY;   // (they would only go home again)
  if(selective()){
    for(const p of starved?[]:operationSources(w,h)){
      const budget=operationBudget(w,h);
      if(!budget||budget.remaining<=0||budget.freeMen<=0)break;
      if(p===budget.at||pressedAt(h,p))continue;
      if(w.armies.some(a=>a.side===h.index&&!a.gone&&a.mode==='column'&&a.last===p&&!a.at))continue;
      const extra=operationTake(p.garrison,budget.remaining,w.keepHome(p),budget.freeMen);
      if(!extra.length)continue;
      const col=w.spawnArmy(h.index,extra,p,`${h.short} column`,'column');
      if(!w.order(col,budget.at,w.roadOf(h.index))){w.removeArmy(col);mergeInto(p.garrison,extra);}
    }
  }else{
  for (const p of starved ? [] : mine) {
    const keep = w.keepHome(p);
    if (p === muster || headcount(p.garrison) < (gathering ? keep + 6 : keep * (stage === 2 ? 1.1 : 1.3) + 8)) continue;
    if (w.armies.some(a => a.side === h.index && a.mode === 'column' && a.last === p && !a.at)) continue;
    const extra = takeUnits(p.garrison, spareAt(w, p) - 6);
    if (!extra.length) continue;
    const col = w.spawnArmy(h.index, extra, p, `${h.short} column`, 'column');
    if (!w.order(col, muster, w.roadOf(h.index))) { w.removeArmy(col); for (const u of extra) p.garrison.push(u); }   // (by its own and friendly places: World.roadOf)
  }

  }

  thinkWars(w, h, B, stage);
  thinkCourt(w, h);   // (what it does with people: court.js)
  if (stage > 0 && arming) warRaids(w, h, B, plan);
  // A partner's host against a common foe: its men march with it (joinMarch).
  if (!h.bandit && !h.invader) { if (ai.joins) tendMarch(w, h); else joinMarch(w, h, plan); }
  // Bands coming at its places: relief from its others; raided again and again by one side, a
  // host goes for that side's place nearest the raids, unless it is already set on a war (threat.js).
  const punish = !h.bandit && !h.invader ? answerRaids(w, h, p => skeletonOf(w, h, p)) : null;
  if (punish && (!ai.plan || ai.plan.phase === 'probe' || ai.plan.skirmish) && punish.home !== ai.plan?.target) {
    const S = nearestOwn(w, h, punish.home).place;
    if (S) {
      ai.plan = { target: punish.home, staging: S, phase: 'muster', t: 0, waited: 0, host: null, raids: 0, punish: punish.side };
      w.hooks.threat?.({ kind: 'punish', by: punish.side, on: h.index, at: punish.home.id, time: w.time });
      const told = punish.side === 0 && punish.home.owner === 0;
      if (told) {
        w.log(`${h.lord} has had enough of your raiders: ${h.name} gathers a host at ${S.name} to march on ${punish.home.name}.`, 1);
        w.meet(h.index);
      }
      callHeard(w, h.index, S, { kind: 'host', told });
      return;
    }
  }

  // Drop a plan whose target is ours now, or no longer an enemy.
  if (plan && (plan.target.owner === h.index || !w.canAttack(h.index, plan.target))) {
    if (plan.host && !plan.host.gone && plan.host.side === h.index && !plan.host.retreating) w.retreat(plan.host);
    // A free village taken: the house settles it before reaching for the next.
    ai.cool = plan.free && plan.target.owner === h.index ? GROW[stage] * (0.8 + w.rand() * 0.4) : 40;
    ai.plan = null;
    return;
  }
  if (!ai.plan) {
    // Building, a house takes only what it can win with the men it has (free places and
    // outlaw camps); a war on a house is for when it arms.
    if (ai.cool <= 0) ai.plan = choosePlan(w, h, B, stage, arming);
    return;
  }
  runPlan(w, h, B, ai.plan);
}

// Go to war with a neighbour now and then, more often for hot-blooded lords. A war
// between two houses ends on terms, by the rule yours do (peace.js housePeace); wars with
// you last until diplomacy ends them.
function thinkWars(w, h, B, stage) {
  const ai = h.ai;
  if (h.invader) return;   // at war with everyone, always
  ai.warClock -= THINK;
  const enemies = FACTIONS.filter(o => !o.bandit && o.alive && o !== h && w.atWar(h.index, o.index));
  for (const o of enemies) if (o.index !== 0 && !o.invader) housePeace(w, h.index, o.index);
  // (an opening brings an eager temper to think of war though it is not arming: pounce.js)
  const opening = openingFor(w, h);
  if (ai.warClock > 0 || (ai.stance !== 'war' && !opening)) return;
  ai.warClock = (260 + w.rand() * 220) / B.war;
  // A settling house makes no wars. (An expanding one made one at a time and a contending
  // one two at most, a cap only the houses had, cut 2026-11-21: now a house in a war takes on
  // another only when it has the men for it, below.)
  if (stage === 0) return;
  // Prey (Orchestrator, 2026-11-21): the same inputs for every target, the player too: a
  // border, weakness, worth and claims, never who leads. Each neighbour's places within reach
  // of ours (further once the house contends) are weighed by the men the house could field
  // against the men and walls there, by what the place is worth, by a claim on it, and, for
  // any side, by a lord's grudge against it; a full purse draws any house, and a neighbour holding more places
  // than it does is a threat as well as a prize (the league's reason, diplomacy.js
  // leagueReason). The best place names the war.
  const mine = held(w, h), reach = stage === 2 ? 700 : 420;
  const count = i => w.pois.filter(p => p.owner === i && p.kind !== 'camp').length, own = count(h.index), bigger = {};
  const field = fieldOf(w, h, mine);
  const best = new Map(), dear = new Map(), locks = new Map();   // (dear: a side a lock keeps it from, weighed only to see whether it is worth breaking free)
  for (const p of w.pois) {
    const i = p.owner;
    // (a side a lock keeps it from is weighed too, to see whether it is wanted badly enough to break free: court.js)
    let locked = false;
    if (i !== null && i !== h.index) { if (!locks.has(i)) locks.set(i, locksOn(w, h.index, i).length > 0); locked = locks.get(i); }
    if (i === null || p.kind === 'camp' || w.atWar(h.index, i) || !mayWarOn(w, h, i, { locked }) || ai.passed?.[p.id] > w.time) continue;
    if (ai.stance !== 'war' && i !== opening.on) continue;
    if (!mine.some(q => dist(p, q) < reach)) continue;
    bigger[i] ??= count(i) > own;
    const score = preyScore(w, h, B, p, field) * (1 + Math.min(0.5, illWill(w, h.index, i) / 40)) * (FACTIONS[i].gold > 5000 ? 1.2 : 1) * (bigger[i] ? THREAT : 1)
      * (lordsRivals(w, h.index, i) ? OPINION_T.rivalPrey : 1);   // (a rival's places weigh more: ties.js R2)
    const into = locked ? dear : best;
    if (score > (into.get(i)?.score ?? 0)) into.set(i, { i, p, score });
  }
  // The odds (creator, 2026-11-21: "declare war if it thinks it can win, but it's okay if it's
  // pretty even; aggressive at times, never suicidal"): the men it has free, its field less
  // what its wars already tie up, against what holds the place, its men and walls. It goes to
  // war where it expects to win or the odds are about even, the line set by its temper (a
  // raider takes somewhat worse than even, a merchant or turtler wants a clear edge); now and
  // then, rarely and by temper, on a long shot, but never a hopeless one. Of those, the best
  // prize names the war. The same for you as for any house.
  const free = field - committed(w, h, mine, B);
  const worth = [...best.values()].filter(o => o.score * B.war > PREY_BAR).map(o => ({ ...o, odds: oddsAt(w, free, o.p, h.index) })).sort((a, b) => b.score - a.score);
  const line = ODDS.line[h.trait] ?? 1;
  // (war on a rival is made at worse odds, though never on a hopeless one)
  const lineFor = i => (lordsRivals(w, h.index, i) ? Math.max(ODDS.longShot, line - OPINION_T.rivalOdds) : line);
  let pick = worth.find(o => o.odds >= lineFor(o.i)), kind = pick && (pick.odds >= ODDS.win ? 'win' : 'even');
  // A side a lock keeps him from, wanted well beyond an ordinary war's want, at odds he expects to win: he breaks free
  // openly instead of declaring (a friend he insults, ties.js F1a; court.js breakWith), and may not march until the
  // wait is out.
  const sore = [...dear.values()].filter(o => o.score * B.war >= OPINION_T.insultPrey * PREY_BAR).map(o => ({ ...o, odds: oddsAt(w, free, o.p, h.index) }))
    .filter(o => o.odds >= ODDS.win).sort((a, b) => b.score - a.score)[0];
  if (sore && (!pick || sore.score >= pick.score) && !(sore.i === 0 && mendedLately(w, h.index))) {
    // (a friendship alone is the insult, with its own words; anything more is told as one break)
    const only = locksOn(w, h.index, sore.i);
    if (only.length === 1 && only[0] === 'friend') {
      if (insult(w, lordOf(w, h.index), lordOf(w, sore.i), { place: sore.p.name })) {
        ai.insulted = { on: sore.i, at: w.time, kinds: ['friend'] };
        ai.broke = { on: sore.i, at: w.time };
        w.hooks.insult?.({ by: h.index, on: sore.i, at: w.time });
        return;
      }
    } else if (breakWith(w, h.index, sore.i, { place: sore.p.name })) return;
  }
  if (!pick && w.rand() < (ODDS.bold[h.trait] ?? 0.03)) { pick = worth.find(o => o.odds >= ODDS.longShot); kind = 'bold'; }
  if (pick && (kind === 'bold' || w.rand() < 0.7)) {
    // An open place is looked over first; the war comes when the look ends, if it still looks good (pounce.js).
    if (needsEye(w, h, pick.p)) { startEye(w, h, pick.p, 'war', kind === 'bold' ? ODDS.longShot : lineFor(pick.i)); return; }
    w.declareWar(h.index, pick.i, false, oddsLine(h, kind, pick.odds));
    w.hooks.war?.({ by: h.index, on: pick.i, kind, odds: pick.odds, at: w.time });
    return;
  }
  if (!pick) cornered(w, h, mine, free, own, count);
}

// Odds of winning a place (thinkWars): free men against its men and walls, so 1 is even.
export const ODDS = {
  line: { raider: 0.8, hothead: 0.8, schemer: 1, merchant: 1.3, builder: 1.2, turtler: 1.3 },
  bold: { raider: 0.1, hothead: 0.12, schemer: 0.04, merchant: 0.02, builder: 0.02, turtler: 0.02 },
  win: 1.25,         // better than this, it expects to win
  longShot: 0.5,     // worse than this is hopeless, and no house goes
  hope: 0.5,         // a cornered house goes only with this much, allies counted
  call: 600,         // seconds its call to arms stands
  again: 900,        // before a cornered house calls again
};
const oddsAt = (w, free, p, by) => Math.max(0, free) / (reckoned(w, p, by) + 20);
const ratio = r => (r >= 1 ? `${(Math.round(r * 2) / 2).toFixed(1).replace('.0', '')} to 1` : `1 to ${(Math.round(2 / Math.max(0.01, r)) / 2).toFixed(1).replace('.0', '')}`);
function oddsLine(h, kind, r) {
  if (kind === 'win') return `${h.lord} reckons on winning, at about ${ratio(r)}.`;
  if (kind === 'even') return `${h.lord} reckons the odds about even.`;
  if (kind === 'bold') return r < 0.1 ? `${h.lord} goes against heavy odds.` : r >= 0.8 ? `${h.lord} chances it, with the odds about even.` : `${h.lord} takes a long shot, at about ${ratio(r)}.`;   // ("1 to 22.5" is no number to read, "a long shot at 1 to 1" no long shot)
  return '';
}

// The odds line for a war a house makes outside thinkWars, a refused tribute: its free men
// against your place nearest it, so every war reads as a choice (Orchestrator, 2026-11-21).
export function oddsOn(w, h, side) {
  const mine = held(w, h), theirs = w.pois.filter(p => p.owner === side && p.kind !== 'camp');
  if (!mine.length || !theirs.length) return '';
  let t = theirs[0], bd = Infinity;
  for (const p of theirs) for (const q of mine) if (dist(p, q) < bd) { bd = dist(p, q); t = p; }
  const r = oddsAt(w, fieldOf(w, h, mine) - committed(w, h, mine, bent(h)), t, h.index);
  return oddsLine(h, r >= ODDS.win ? 'win' : r >= ODDS.line.raider ? 'even' : 'bold', r);
}

// Cornered (creator, 2026-11-21: "an AI cornered, out of options, declares war and tries to
// get allies to join it"): with no war worth making, a house squeezed by a bigger neighbour,
// one holding half as many places again on its border that has wronged it (a place taken, a
// claim) or has a host at its places, makes a desperate war on it and calls the other houses
// to arms against it (diplomacy.js callToArms, a reason formLeagues weighs). Not suicidal: only
// when its own odds, with the men of the houses that would answer, give it some hope.
function cornered(w, h, mine, free, own, count) {
  const ai = h.ai;
  if (w.time < (ai.calledAt ?? -Infinity) + ODDS.again) return false;
  const near = (i, d) => w.pois.some(p => p.owner === i && p.kind !== 'camp' && mine.some(q => dist(p, q) < d));
  const hosts = i => w.armies.some(a => a.side === i && !a.gone && !a.wagon && mine.some(p => dist(a, p) < 400));
  const R = FACTIONS.filter(o => o !== h && o.alive && !o.bandit && !o.invader && count(o.index) >= own * 1.5 && near(o.index, 420)
    && !(o.index === 0 && protectedFrom(w, 0, h.index)) && !(o.index !== 0 && truceBetween(w, h.index, o.index)) && !holdsOff(w, h.index, o.index) && !sparesChild(w, h.index, o.index) && (illWill(w, h.index, o.index) > 0 || hosts(o.index)))
    .sort((a, b) => count(b.index) - count(a.index))[0];
  if (!R) return false;
  const target = w.pois.filter(p => p.owner === R.index && p.kind !== 'camp').sort((a, b) => Math.min(...mine.map(q => dist(a, q))) - Math.min(...mine.map(q => dist(b, q))))[0];
  const allies = FACTIONS.filter(o => o !== h && o !== R && o.alive && !o.bandit && !o.invader && o.index !== 0 && wouldJoin(w, o, R.index));
  const hope = oddsAt(w, free + allies.reduce((n, o) => n + fieldOf(w, o), 0), target, h.index);
  if (hope < ODDS.hope) return false;
  if (!w.atWar(h.index, R.index) && needsEye(w, h, target)) { startEye(w, h, target, 'cornered'); return false; }
  ai.calledAt = w.time;
  if (!w.atWar(h.index, R.index)) {
    w.declareWar(h.index, R.index, false, `Hard pressed by ${R.index === 0 ? 'you' : R.name}, ${h.lord} calls on the other houses to join the fight.`);
  }
  callToArms(w, h, R, ODDS.call);
  w.hooks.war?.({ by: h.index, on: R.index, kind: 'cornered', odds: oddsAt(w, free, target, h.index), hope, allies: allies.length, at: w.time });
  return true;
}

// How tempting a place is: the men the house could field against what it would take to win
// it (its men and walls, as World.defence), times its worth, times a claim (a place the lord
// wants back). Worth goes with its people, who pay the taxes and fill the levies: a town of
// two hundred is worth four villages of fifty (a seat and Kingsbridge a little more).
const PREY_BAR = 0.6, THREAT = 1.6;
function preyScore(w, h, B, p, field) {
  const weak = field / (reckoned(w, p, h.index) * B.need + 20);
  return weak * worthOf(p) * (wantsBack(w, h, p) ? 1.5 : 1) * lodeWorth(w, h.index, p);
}

// Raiders against an enemy the plan is not about, so a war is felt even while the house's
// host is busy elsewhere (creator, 2026-11-21: two houses at war with you from minute 24
// and 45 sent nothing, as every plan went for a free village). You first, if you are a foe.
function warRaids(w, h, B, plan) {
  const ai = h.ai, aim = plan?.target.owner;
  const foes = FACTIONS.filter(o => o !== h && o.alive && !o.bandit && o.index !== aim && w.atWar(h.index, o.index))
    .sort((a, b) => (a.index === 0 ? -1 : b.index === 0 ? 1 : 0));
  if (!foes.length) return;
  ai.warRaidCd = (ai.warRaidCd ?? B.raidCd) - THINK;
  if (ai.warRaidCd > 0) return;
  ai.warRaidCd = B.raidCd * 1.5 * (0.8 + w.rand() * 0.4);
  // From whichever place has men to spare (sendRaid finds a mark within a day's march).
  const froms = held(w, h).filter(p => spareAt(w, p) >= 28).sort((a, b) => spareAt(w, b) - spareAt(w, a));
  for (const o of foes) for (const from of froms) if (sendRaid(w, h, { target: { owner: o.index }, staging: from, raids: 0 })) return;
}

// What a house goes for next. Settling: free villages next door and outlaw camps, and only
// raids on an enemy. Expanding: free villages further out, and an enemy's place only where
// it is weakly held. Contending: anything, an enemy's places and Kingsbridge first.
function choosePlan(w, h, B, stage, arming = true) {
  const options = [], ours = w.strength(h.index);
  let skirmish = null;
  for (const p of w.pois) {
    if (!w.canAttack(h.index, p) || h.ai.passed?.[p.id] > w.time) continue;
    if (p.hideout && !mayHunt(w, h, p)) continue;   // (one it knows of, near its lands: outlaws.js)
    const enemy = p.owner !== null && p.owner !== w.bandits;
    if (enemy && !arming) continue;
    if (p.kind === 'crown' && w.sworn(h.index)) continue;   // sworn to you: Kingsbridge is not for it
    if (p.owner === 0 && stage === 0) { if (!protectedFrom(w, 0, h.index)) skirmish ??= p; continue; }
    // The free villages around your start are yours to win first, for the first twenty
    // minutes. Kept when the rubber bands were cut (Orchestrator, 2026-11-21): it is a fixed
    // opening, the same every game, not something that adapts to how you are doing, and the
    // sims put the point of no return at minute 20 to 30, so without it there is no climb.
    if (p.owner === null && w.time < grace(w) && w.byId.ashford && dist(p, w.byId.ashford) < 260) continue;
    const from = nearestOwn(w, h, p);
    if (!from.place || from.length > (stage === 0 && p.owner === null ? NEXT_DOOR : 900)) continue;
    const def = reckoned(w, p, h.index);
    if (enemy && stage === 0) { if (!skirmish || from.length < 600) skirmish = p; continue; }
    if (enemy && stage === 1 && (def > ours * 0.25 || p.seat !== undefined || p.kind === 'crown')) { skirmish ??= p; continue; }
    // Free villages and bandit camps are easy pickings; enemy places are a war aim.
    let prize = p.kind === 'crown' ? (stage === 2 ? 0.45 : 0.7) : p.seat !== undefined ? 0.8 : 1;
    if (h.invader && p.owner === 0) prize *= 0.6;   // the north comes for the king first
    if (p.owner === 0 && leagued(w, h.index)) prize *= 0.7;   // a coalition is about you
    if (wantsBack(w, h, p)) prize *= 0.6;    // and a lord wants back what was taken from him
    if (enemy && stage === 2) prize *= 0.6;   // a war is fought for, yours or a house's
    options.push({ p, staging: from.place, score: (def + from.length * 0.15) * prize });
  }
  // Nothing to take: a house at war with a place it can't yet take only skirmishes there.
  if (!options.length) {
    if (!skirmish) return null;
    const from = nearestOwn(w, h, skirmish);
    return from.place ? { target: skirmish, staging: from.place, phase: 'probe', t: B.probe, waited: 0, host: null, raids: 0, skirmish: true } : null;
  }
  options.sort((a, b) => a.score - b.score);
  const o = options[0];
  const war = o.p.owner !== null && o.p.owner !== w.bandits;
  return { target: o.p, staging: o.staging, phase: war ? 'probe' : 'muster', t: war ? B.probe : 0, waited: 0, host: null, raids: 0, free: o.p.owner === null };
}

function runPlan(w, h, B, plan) {
  const ai = h.ai, T = plan.target;
  if(selective()&&plan.phase==='muster'&&operation(w,h)?.kind!=='attack')return;
  if (plan.phase === 'probe') {
    plan.t -= THINK;
    ai.raidCd -= THINK;
    if (ai.raidCd <= 0) {
      ai.raidCd = B.raidCd * (0.8 + w.rand() * 0.4);
      sendRaid(w, h, plan);
    }
    if (plan.t <= 0) {
      // A skirmish ends with its raids: the house thinks again.
      if (plan.skirmish) { ai.plan = null; ai.cool = 60; return; }
      plan.phase = 'muster';
      plan.staging = nearestOwn(w, h, T).place || h.seat;
      hostGathers(w, h, plan);
    }
    return;
  }
  if (plan.phase === 'muster') {
    plan.waited += THINK;
    // Raiders keep the enemy busy while the host gathers, but less often.
    ai.raidCd -= THINK * 0.5;
    if (ai.raidCd <= 0 && T.owner !== null && T.owner !== w.bandits) { ai.raidCd = B.raidCd * 1.5; sendRaid(w, h, plan); }
    const S = plan.staging;
    if (!S || S.owner !== h.index) { plan.staging = nearestOwn(w, h, T).place; return; }
    // A house in a league against you sends its men to the league's one host, not its own.
    if (T.owner === 0 && leagued(w, h.index) && leagueHost(w)) return;
    // (walls count ×1.4 until it has built engines to take, siege.js)
    const D = siegeReady(w, h, T, S) + fieldRelief(w, T), need = D * B.need + 20, spare = spareAt(w, S);
    // A house whose lord has just fallen mourns before it marches again (world/captains.js).
    const available=spare+(selective()?(operationBudget(w,h)?.alliedHere||0):0);
    const ready = (h.mourning ?? 0) < w.time && (available >= need || (plan.waited > 420 && available >= D * 1.1));
    plan.seen = { ready, at: w.time };   // what it saw at this think (musterProblems)
    if (!ready) {
      // Given up: it looks elsewhere for a while, not straight back at the same place.
      if (plan.waited > 600) { (h.ai.passed ||= {})[T.id] = w.time + 900; h.ai.plan = null; h.ai.cool = 90; }
      return;
    }
    // An open place is looked over before the host marches on it (pounce.js).
    if (h.ai.eye?.at === T.id || needsEye(w, h, T)) { startEye(w, h, T, 'host'); plan.seen = { ready: false, at: w.time }; return; }
    // A house marches with all it has gathered, as you would, up to what a host of its rank
    // holds (Orchestrator, 2026-11-22; ARMY_CAP): its hosts are the realm's danger.
    const cap = armyCapOf(w, h.index, rankOf(w.pois.filter(p => p.owner === h.index && p.kind !== 'camp').length)) || ARMY_CAP.Reeve;
    const want = Math.min(spare, selective()?Math.max(Math.min(...S.garrison.filter(u=>u.count>0).map(u=>power([{...u,count:1}]))),need-(operationBudget(w,h)?.alliedHere||0)):Infinity, cap * power(S.garrison) / Math.max(1, headcount(S.garrison)));   // (cap in men, at their worth)
    // Men it can't take out or a host with no road: it looks elsewhere, as when it gives up.
    const pass = () => { (h.ai.passed ||= {})[T.id] = w.time + 900; h.ai.plan = null; h.ai.cool = 90; };
    const units = selective()?operationTake(S.garrison,Math.min(spare,want),w.keepHome(S),cap):takeUnits(S.garrison,Math.min(spare,want));
    if (!units.length) { pass(); return; }
    const besiege = T.owner === 0;
    units.push(...takeTrain(w, h, S, T));   // the engines it built, crewed by S's people (siege.js)
    const host = w.spawnArmy(h.index, units, S, `The ${h.short} host`, besiege ? 'siege' : 'assault');
    for (const p of ridersFor(w, h.index, host, { kin: true })) board(w, host, p);   // (its lord and grown kin ride with its great host)
    // No road after all: the men go back into the garrison (they used to vanish with the host).
    if (!w.order(host, T)) { w.removeArmy(host); mergeInto(S.garrison, host.units); pass(); return; }
    plan.phase = 'march';
    plan.host = host;
    // Word of a host on the march: as big as rumour makes it, not the true count.
    if (T.owner === 0 || S.visible) w.log(`${host.name} ${verb(host.name, 'marches', 'march')} from ${S.name} on ${T.name}: about ${roughly(headcount(host.units))} men, they say.`, T.owner === 0 ? 1 : 2);
    return;
  }
  if (plan.phase === 'march') {
    if (plan.host.gone || plan.host.retreating || (plan.host.at && plan.host.at !== T)) {
      h.ai.plan = null;
      h.ai.cool = 120;
    }
  }
}

function hostGathers(w, h, plan) {
  const T = plan.target;
  if (T.owner === 0 && !(leagued(w, h.index) && leagueHost(w))) {
    w.log(`Scouts report that ${h.lord} is gathering a host at ${plan.staging.name}. They mean to march on ${T.name}.`, 1);
    w.meet(h.index);
    w.hooks.herald?.({ house: h, title: `${h.name} gathers a host`, text: `At ${plan.staging.name}, against ${T.name}. Strike their raiders and their muster before it marches, or make ready your walls.` });
  }
  // A host gathering is news to the houses around it, and to you if you border it (threat.js).
  if (plan.staging) callHeard(w, h.index, plan.staging, { kind: 'host', told: T.owner === 0 });
}

// The end of a look (pounce.js): the blow goes only if the reckoning still favours it. The riders turn for home if the
// place has grown much stronger since they came, or the odds no longer reach what the house wanted, or peace now holds.
export function tendEye(w, h, B = bent(h)) {   // (exported for checks())
  const E = h.ai.eye;
  if (!E) return;
  const p = w.byId[E.at], war = w.atWar(h.index, E.on);
  if (!p || p.owner !== E.on || !FACTIONS[E.on]?.alive) { h.ai.eye = null; return; }
  if (!war && (E.kind === 'raid' || E.kind === 'host' || !mayWarOn(w, h, E.on))) return standDownEye(w, h, 'peace');
  if (foughtOver(p)) { h.ai.eye = null; return; }   // (someone else got there first)
  if (w.time < E.until) return;
  const now = reckoned(w, p, h.index);
  if (now >= E.seen * pounceOf(w).heart) return standDownEye(w, h, 'held');
  const mine = held(w, h);
  const strike = () => {
    h.ai.eye = null;
    (h.ai.cleared ||= {})[p.id] = w.time + pounceOf(w).window;
    w.hooks.pounce?.({ kind: 'blow', by: h.index, on: E.on, at: p.id, how: E.kind, time: w.time });
  };
  if (E.kind === 'cornered') { strike(); h.ai.warClock = 0; return; }   // (thinkWars goes on to it)
  if (E.kind === 'war') {
    // It sets out from its nearest place, or, that one having nobody to spare, from where its men are.
    const near = nearestOwn(w, h, p).place, S = near && spareAt(w, near) >= RAID_MIN ? near : raidFrom(w, h, p) || near;
    if (!S) return standDownEye(w, h, 'men');
    if (!war) {
      const odds = oddsAt(w, fieldOf(w, h, mine) - committed(w, h, mine, B), p, h.index);
      // (the place no stronger than they counted: it is their own men that are wanted elsewhere)
      if (odds < E.bar) return standDownEye(w, h, now > E.seen * 1.05 ? 'odds' : 'men');
      strike();
      w.declareWar(h.index, E.on, false, `${h.lord} has counted the men at ${p.name}, and likes the odds.`);
      w.hooks.war?.({ by: h.index, on: E.on, kind: 'pounce', odds, at: w.time });
    } else strike();
    // The blow itself: raiders at once, and a host gathering behind them.
    if (!h.ai.plan || h.ai.plan.phase !== 'march') h.ai.plan = { target: p, staging: S, phase: 'muster', t: 0, waited: 0, host: null, raids: 0 };
    if (h.ai.plan.target === p) { hostGathers(w, h, h.ai.plan); h.ai.raidCd = B.raidCd; }
    const from = raidFrom(w, h, p);
    if (from) sendRaid(w, h, { target: p, staging: from, raids: 0 }, p);
    return;
  }
  if (E.kind === 'raid') {
    const from = raidFrom(w, h, p);
    if (!from) return standDownEye(w, h, 'men');
    strike();
    sendRaid(w, h, { target: p, staging: from, raids: 0 }, p);
    return;
  }
  const plan = h.ai.plan;
  if (plan?.target !== p || plan.phase !== 'muster' || plan.staging?.owner !== h.index) return standDownEye(w, h, 'odds');
  const D = siegeReady(w, h, p, plan.staging) + fieldRelief(w, p), spare = spareAt(w, plan.staging);
  if (spare < D * B.need + 20 && !(plan.waited > 420 && spare >= D * 1.1)) return standDownEye(w, h, 'odds');
  strike();   // (runPlan marches it at this think)
}

// The place a raid on a looked-over `p` would set out from: of those within reach by road, the one with most to spare, if
// that makes a party. (Further than a chance raid goes: they came to look, they mean it.)
const POUNCE_ROAD = 1200;
function raidFrom(w, h, p) {
  const from = held(w, h).filter(q => w.route(q, p).length < POUNCE_ROAD).sort((a, b) => spareAt(w, b) - spareAt(w, a))[0];
  return from && raidParty(w, h, from, p) >= RAID_MIN ? from : null;
}
// A raid's party: half what a place can spare, no more than its mark calls for.
const RAID_MIN = 14;
const raidParty = (w, h, from, mark) => Math.min(spareAt(w, from) * 0.5, reckoned(w, mark, h.index) * 0.55 + 12);

// A raid goes for the weak place: of the foe's within a day's march, the one least strongly held (as reckoned) for what
// it is worth; one its riders lately turned from is let be.
export function raidMark(w, h, foe, from) {   // (exported for checks())
  const marks = w.pois.filter(p => p.owner === foe && p.kind !== 'camp' && !foughtOver(p) && !(h.ai.passed?.[p.id] > w.time) && w.route(from, p).length < 800);
  const soft = p => reckoned(w, p, h.index) / Math.max(0.1, worthOf(p));
  return marks.map(p => ({ p, n: soft(p) })).sort((a, b) => a.n - b.n)[0]?.p;
}

// A small party to burn and steal from one of the enemy's places (`given`: the one already looked over).
function sendRaid(w, h, plan, given = null) {
  const from = plan.staging && plan.staging.owner === h.index ? plan.staging : nearestOwn(w, h, plan.target).place;
  if (!from) return;
  const foe = plan.target.owner;
  const mark = given || raidMark(w, h, foe, from);
  if (!mark) return;
  const size = raidParty(w, h, from, mark);
  if (size < RAID_MIN) return;
  // An open place is looked over first: the raid goes when the look ends (pounce.js). True, so no other is sent meanwhile.
  if (needsEye(w, h, mark)) { startEye(w, h, mark, 'raid'); return true; }
  const units = takeUnits(from.garrison, size);
  if (!units.length) return;
  const a = w.spawnArmy(h.index, units, from, `${h.short} raiders`, 'raid');
  if (!w.order(a, mark)) { w.removeArmy(a); for (const u of units) from.garrison.push(u); return; }
  plan.raids++;
  if (foe === 0) w.log(`${h.short} raiders are on the road toward ${mark.name}: about ${headcount(units)} men.`, 1);
  return true;
}

// For checks(): a house that has sat in muster for three minutes and, at its last think, saw
// it could march and did not; or that has kit and people and raises nobody.
export function musterProblems(w) {
  const out = [];
  for (const h of FACTIONS) {
    const P = h.ai?.plan;
    if (!h.alive || h.index === 0 || h.bandit || P?.phase !== 'muster' || P.waited <= 180 || !P.staging || P.staging.owner !== h.index) continue;
    if (P.target.owner === 0 && leagued(w, h.index) && leagueHost(w)) continue;
    // Judged on what the house saw at its last think, not now: men can reach the muster
    // between thinks (every 8 s), and it marches at the next (seed 21, minute 49).
    if (P.seen?.ready) out.push(`${h.name} saw it could march on ${P.target.name} at its last think and did not (waited ${P.waited} s)`);
    const people = w.pois.some(p => p.owner === h.index && p.eco?.buildings && p.eco.pop - keepAtWork(p.eco, pressedAt(h, p)) - (pressedAt(h, p) ? 0 : heldBack(p.eco, w.time)) >= 6);   // as World.raiseFromPeople keeps
    if (h.ai.stance === 'war' && h.arms >= 12 && people && mayDraft(w, h, P.staging, headcount(P.staging.garrison)) && w.time - (h.ai.raisedAt ?? -Infinity) > 60) out.push(`${h.name} has ${Math.round(h.arms)} arms and people to spare, and raised nobody for ${P.target.name}`);
  }
  return out;
}

// The first winter's outlaws: twice in the first twenty minutes a small band comes out of
// the woods for the stores of your home village. Its size follows what is worth taking
// and what guards it. A gentle game has them too (creator, 2026-11-28: "there should
// be a raider early"), in smaller bands, and the second only if the first was beaten off.
// None while outlaws are paid off or the king's peace holds.
// The village begins with 25 people and nobody under arms (world.js OPENING; creator, 2026-11-30), so the two bands
// are set by what its people can do, measured with tools/headless over 20 seeds each on open ground:
//   the first, 6 or 7 men against 25 villagers called out: the village wins every time and loses about 3;
//   the second, about 13: with no weapons made it wins 19 of 20 and loses about 8; with ten spears among them it
//   wins every time and loses 1 or 2. So the second band asks whether weapons were made, and it comes four minutes
//   later than it did ("push that second raid back by a few minutes so you have some time"). The creator on these
//   numbers: "you're not gonna lose your village no matter what, but it's gonna be hard."
//   `most`: a rich village draws a few more, but never more than the opening was measured for. (The creator's first
//   play of this opening, 2026-11-30: with full stores the second band came about twenty strong and "killed my whole
//   militia"; the rule let wealth swell any band to 18.)
export const OUTLAWS = [{ at: 300, spread: 60, men: 5, most: 7 }, { at: 960, spread: 120, men: 9, most: 13 }];
export const GENTLE_BAND = 0.7;   // a gentle game's band, against the same village's in a normal one
// Whether another band is still to be expected (a gentle game's second waits on the first being beaten off).
export const outlawsToCome = w => {
  const o = w.outlaws, wave = o?.wave ?? 0;
  if (wave >= OUTLAWS.length) return false;
  return !(w.options?.aggression === 'gentle' && wave > 0 && !o.beaten);
};
// A band of them was beaten off, in your village or on the road (world.js).
export function outlawsBeaten(w) { if (w.outlaws) w.outlaws.beaten = true; }
export function outlawMind(w, h) {
  // (a save from before the outlaws, or a test campaign, skips the bands whose time is past)
  const o = w.outlaws ??= { wave: 0, at: null };
  while (o.wave < OUTLAWS.length && o.at === null && w.time > OUTLAWS[o.wave].at + OUTLAWS[o.wave].spread) o.wave++;
  if (o.wave >= OUTLAWS.length) return;
  const gentle = w.options?.aggression === 'gentle';
  const W = OUTLAWS[o.wave];
  o.at ??= W.at + w.rand() * W.spread;
  if (w.time < o.at) return;
  const home = w.home;
  o.wave++;
  o.at = null;
  // A gentle game sends its second band only to a village that saw the first one off.
  if (gentle && o.wave > 1 && !o.beaten) return;
  if (!home || home.owner !== 0 || !home.town || home.town.underAttack || w.banditPeace > w.time || w.decrees?.on?.peace) return;
  const t = home.town;
  const armed = t.garrison().reduce((n, r) => n + r.alive, 0);
  const worth = ['food', 'wood', 'gold'].reduce((n, g) => n + Math.max(0, +t.free?.(g) || 0), 0) + (FACTIONS[0].gold || 0);
  const n = Math.round(Math.min(W.most, Math.round(W.men + armed * 0.2 + worth / 150)) * (gentle ? GENTLE_BAND : 1));
  // They come down the road from the woods, a minute or so out.
  const from = home.links[Math.floor(w.rand() * home.links.length)];
  if (!from) return;
  const a = w.spawnArmy(h.index, [unit('bandit', n, 'Outlaws of the greenwood')], home, 'Outlaws', 'raid');
  const d = dist(home, from), k = Math.min(1, 300 / Math.max(1, d));
  Object.assign(a, { x: home.x + (from.x - home.x) * k, z: home.z + (from.z - home.z) * k, at: null, last: from, path: [home], target: home, outlaws: true });
  const first = o.wave === 1;
  // a band is small enough to count: its true size (QC, 2026-11-21: "about 20" for 15)
  w.log(`Outlaws out of the greenwood are on the road to ${home.name}: ${n} men, come for your stores.${armed ? ' When they reach the village, select your men and choose Attack.' : ' Nobody in the village is under arms.'}`, 1);
  w.hooks.sound?.('outlaws'); // audio: outlaws on the road
  if (first) w.hooks.herald?.({ house: h, title: 'Outlaws on the road', text: `A band of ${n} outlaws is coming for ${home.name}'s stores. ${armed ? 'When the band reaches the village, select your men, choose Attack and click the outlaws, or muster the militia to meet them.' : 'Nobody in the village is under arms: when the band reaches it, muster the militia and your people will meet them.'} Beaten off, they take nothing; let them be, and they leave with a share of the stores and the purse. A bigger band will follow: have spears or swords made before it does.` });
}

// Outlaws in their camps raid whatever is near, yours included once you are settled.
// The opening is scripted: its two outlaw bands and nothing else. Once the second band has come and is dealt with, the
// country is a sandbox and the camps raid by their own rule (who is near, who is weak), with no cap and no rest.
// The creator, 2026-11-30: "there's a portion of the game that we kind of don't want sandbox, we want a little scripted,
// and that's kind of your starting two raids... sandbox opens after the second raiding party"; "I don't want there to
// be a cap." (Before this a camp could raid your places from second 200, and with nobody under arms your village was
// the weakest place in its reach: about twenty raiders came with the first band.)
export const openingOver = w => (w.outlaws?.wave ?? 0) >= OUTLAWS.length && !w.armies.some(a => a.outlaws && !a.gone) && !w.home?.town?.underAttack;
export function banditMind(w, h) {
  for (const camp of held(w, h)) {
    if (camp.hideout) continue;   // (a hideout raids by its own rules: outlaws.js)
    if (camp.kind === 'crown' && w.crownBid?.stand && !w.crownBid.stand.over) continue;   // (a pretender holding the city sends no raiders: crown.js)
    camp.raidCd = (camp.raidCd ?? 150 + w.rand() * 120) - THINK;
    if (camp.raidCd > 0 || headcount(camp.garrison) < 30) continue;
    camp.raidCd = 170 + w.rand() * 130;
    const marks = w.pois.filter(p => p !== camp && p.kind !== 'camp' && p.kind !== 'crown'
      && (p.owner !== 0 || (openingOver(w) && !(w.banditPeace > w.time) && !w.decrees?.on?.peace)) && w.route(camp, p).length < 520);
    if (!marks.length) continue;
    const mark = marks.sort((p, q) => w.defence(p) - w.defence(q))[Math.floor(w.rand() * Math.min(3, marks.length))];
    const units = takeUnits(camp.garrison, power(camp.garrison) * 0.6);
    if (!units.length) continue;
    const a = w.spawnArmy(h.index, units, camp, 'Bandit raiders', 'raid');
    if (!w.order(a, mark)) { w.removeArmy(a); continue; }
    if (mark.owner === 0) w.log(`Outlaws from ${camp.name} are heading for ${mark.name}!`, 1);
  }
}

// Separate military need from the delay before returning workers.
export function labMilitaryNeed(w,h) {
  if(!h?.ai||h.index===0||h.bandit||h.invader)return true;
  const A=h.ai,mine=w.pois.filter(p=>p.owner===h.index);
  const inbound=a=>{let length=0,at=a;for(const p of a.path||[]){length+=dist(at,p);at=p;if(length>500)return false;if(p.owner===h.index)return true;}return false;};
  const danger=w.armies.some(a=>!a.gone&&!a.wagon&&!a.retreating&&a.side!==h.index&&(a.side===w.bandits||w.atWar(h.index,a.side))&&
    (mine.some(p=>dist(p,a)<400)||(a.mode==='raid'&&inbound(a))));
  const ownHost=w.armies.some(a=>!a.gone&&!a.wagon&&a.side===h.index&&!a.retreating&&['assault','siege','raid','march'].includes(a.mode));
  const allyMuster=FACTIONS.some(j=>j!==h&&j.ai?.plan?.phase==='muster'&&partnersOf(w,h,j.ai.plan.target?.owner).includes(j.index));
  return !!(A.plan||A.meet||A.eye||A.wing||A.joins||(A.alert?.until>w.time)||leagued(w,h.index)||allyMuster||danger||ownHost);
}
export function labMilitaryQuiet(w,h) {
  if(!economyPolicy()?.dynamicMobilization||!h?.ai||h.index===0||h.bandit||h.invader)return false;
  const A=h.ai;
  if(labMilitaryNeed(w,h)){A._labQuietAfter=w.time+(economyPolicy().peaceDelay??60);A._labQuiet=false;return false;}
  return A._labQuiet=w.time>=(A._labQuietAfter??(economyPolicy().peaceDelay??60));
}

export function targetNeed(w,h,plan){return (siegeEstimate(w,h,plan.target,plan.staging)+fieldRelief(w,plan.target))*bent(h).need+20;}
function refreshOperation(w,h,muster,plan,meetAt,alert,foeHosts,mine){
  let description=null;
  const F=meetAt&&foeHosts.find(a=>a.id===h.ai.meet?.foe);
  const urgent=mine.filter(p=>pressedAt(h,p)).map(p=>({p,foes:foeHosts.filter(a=>dist(p,a)<400)})).sort((a,b)=>b.foes.reduce((n,x)=>n+power(x.units),0)-a.foes.reduce((n,x)=>n+power(x.units),0))[0];
  if(F)description={kind:'meet',from:meetAt.id,target:F.id,need:power(F.units)*MEET_AT};
  else if(urgent?.foes.length){muster=urgent.p;description={kind:'defend',from:muster.id,target:urgent.foes[0].id,need:urgent.foes.reduce((n,a)=>n+power(a.units),0)*MEET_AT};}
  else if(alert)description={kind:'alert',from:alert.id,target:h.ai.alert.by,need:power([unit('militia',Math.max(0,h.ai.alert.men||0))])*MEET_AT};
  else if(plan?.phase==='muster'&&plan.staging?.owner===h.index)description={kind:'attack',from:plan.staging.id,target:plan.target.id,need:targetNeed(w,h,plan)};
  if(description)description.cap=armyCapOf(w,h.index,rankOf(mine.filter(p=>p.kind!=='camp').length))||ARMY_CAP.Reeve;
  const b=setOperation(w,h,description);
  return b?.at||muster;
}
