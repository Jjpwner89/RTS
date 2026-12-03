// The Muster (specs/MUSTER.md): one decision, how large a host, from where and at what
// price, that makes one army that stays one army.
//
// musterPlan reckons it row by row without moving anyone: the muster place's garrison, your
// villages' spare men (World.bannerPlan), your vassals' shares, each place's arrière-ban
// (arriere.js) and, from Duke, your armies in the field. musterHost carries out that same plan.
//
// Everything one call raises is one host. Its record is in w.hosts:
//   { id, name, at: the place it gathers or last went into (id), marched: it has left once }
// and every man of it carries marks, through villages, garrisons, armies and saves (economy.js
// marks): hostId; src, the place he was raised from; vas, the vassal whose man he is. An army
// on its way to join (a column) says so itself: a.musterFor. Men going home after a disband
// march as armies with a.parted.
import { rideNote } from './court.js';
import { forLife, levyService } from '../economy.js';
import { takesUp } from './names-kept.js';
import { risingMan } from './folk.js';
import { CAPTAIN_TRAITS, TYPES, VET_RANKS, vetRank } from '../battle.js';
import { comeHome, beaten } from './homecoming.js';
import { FACTIONS, headcount, dist, power, takeUnits, mergeInto, guardOf, keepRank, BANNER_GUARD, verb, LORD_HERE } from './world.js';
import { canCall, answered, houseOpinion } from './diplomacy.js';
import { arrierePlan, banState, banColumn, sendBanHome, banArrived, banPer, banServe, unmarched, waiting, ARRIERE } from './arriere.js';
import { mark, remember as recall, boundWords } from './vassals.js';
import { armyStep } from './march.js';
import { EAT, heal } from './supply.js';
import { arriveHome } from './relief.js';
import { callHeard } from './threat.js';
import { lordOf, familyOf, isGrown, hostOfRider, personOf } from './people.js';
import { whyNotRide, ridingElsewhere, riderAdds, ride, ridersFor, ridersOfArmy, board, alight, lodgePids, leaveHosts, seatRiders, assignCaptain, idleCaptain } from './captains.js';
import { vassalOf, holdingsOf, living } from './vassals.js';
import { vassalRivals } from './ties.js';
import { waitingAt, mageLevel, mageWord, isMage } from './mages.js';
import { studyWords } from './schools.js';
import { choiceWords } from './spellbook.js';

const AGAIN = 600;   // a vassal called to arms again within this many seconds minds it (unless they want a war)
const num = n => Math.round(n).toLocaleString('en-GB');
const list = xs => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0]);
const mins = s => Math.max(1, Math.round(s / 60));
const count = u => u.count ?? u.alive ?? 0;
export const hostById = (w, id) => (w.hosts || []).find(h => h.id === id) || null;

// ---- where the men of a host are ----

// Every man of yours: { u (an army's unit, a garrison's or a village's regiment), army | place, town, wounded },
// a village you are storming among them.
export function* yours(w) {
  for (const a of w.armies) {
    if (a.gone || a.side !== 0 || a.wagon) continue;
    for (const u of a.units) yield { u, army: a };
    for (const u of a.wounded || []) yield { u, army: a, wounded: true };
  }
  for (const p of w.pois) {
    if (p.owner === 0) for (const u of p.garrison || []) yield { u, place: p };
    if (p.town) for (const r of p.town.garrison()) yield { u: r, place: p, town: p.town };
  }
}
const ofHost = (w, id) => [...yours(w)].filter(x => x.u.hostId === id);
export const hostMen = (w, id) => ofHost(w, id).reduce((n, x) => n + (x.wounded ? 0 : count(x.u)), 0);
// The hosts with men at a place, or in an army.
export function hostsAt(w, p) {
  const ids = new Set();
  for (const u of [...(p.garrison || []), ...(p.town && !p.town.hostile ? p.town.garrison() : [])]) if (u.hostId !== undefined) ids.add(u.hostId);
  for (const a of w.armies) if (!a.gone && a.side === 0 && a.at === p && !a.path.length) for (const u of a.units) if (u.hostId !== undefined) ids.add(u.hostId);
  return [...ids].map(id => hostById(w, id)).filter(Boolean);
}
export const hostsIn = (w, a) => [...new Set(a.units.map(u => u.hostId).filter(id => id !== undefined))].map(id => hostById(w, id)).filter(Boolean);

// Road still to go for an army, in seconds.
function timeLeft(w, a) {
  let d = 0, x = a.x, z = a.z;
  for (const p of a.path) { d += Math.hypot(p.x - x, p.z - z); x = p.x; z = p.z; }
  return d / armyStep(w, a);
}
// How a host stands: the men at its place, those still marching (and when the last comes in), and those anywhere else.
export function hostStatus(w, H) {
  const at = w.byId[H.at];
  const S = { at, here: 0, coming: 0, eta: 0, away: 0, awayAt: new Map(), heldAt: new Map(), total: 0, ban: 0, banLeft: Infinity, banFrom: new Set() };
  for (const x of ofHost(w, H.id)) {
    if (x.wounded) continue;
    const n = count(x.u);
    S.total += n;
    if (x.u.until && x.u.sworn === undefined) { S.ban += n; if (!waiting(x.u)) S.banLeft = Math.min(S.banLeft, x.u.until - w.time); if (x.u.src !== undefined) S.banFrom.add(x.u.src); }
    if (x.army?.musterFor === H.id && x.army.held) { const q = w.byId[x.army.held]; S.heldAt.set(q, (S.heldAt.get(q) || 0) + n); }
    else if (x.army?.musterFor === H.id) { S.coming += n; S.eta = Math.max(S.eta, timeLeft(w, x.army)); }
    else if (x.place === at || (x.army && x.army.at === at && !x.army.path.length)) S.here += n;
    else {
      S.away += n;
      const where = x.place || (x.army.path.length ? null : x.army.at);
      if (where) S.awayAt.set(where, (S.awayAt.get(where) || 0) + n);
    }
  }
  return S;
}

// A host with no men left is a host no longer, and whoever was waiting with it is home.
export function pruneHosts(w) {
  if (!w.hosts?.length) return;
  const gone = w.hosts.filter(H => !ofHost(w, H.id).length);
  if (!gone.length) return;
  w.hosts = w.hosts.filter(H => !gone.includes(H));
  for (const H of gone) for (const pid of H.riders || []) { const p = w.people.find(q => q.pid === pid); if (p && !w.armies.some(a => !a.gone && a.riders?.includes(pid))) alight(w, p); }
}

// ---- who rides (specs/V2_5_CHARACTERS_IN_ARMIES.md rules 1 and 2) ----
// A host's riders are H.riders (pids). While no army of it is in the field they wait at the place it gathers; once one is,
// they ride with it (tickHostRiders). Your lord, ticked onto a host that is not where he is, waits (H.lordWaits).

const riskWords = (w, p) => (p === lordOf(w, 0) ? 'beaten, you are likely taken; you fall only if your guard is cut down to the last man'
  : p.kind === 'kin' ? 'if beaten, may be taken' : 'may be taken or fall');
const myName = (w, p) => (p === lordOf(w, 0) ? 'You' : p.kind === 'mage' ? `${p.name}, ${mageWord(p)}, level ${mageLevel(p)}` : p.kind === 'captain' ? `Captain ${p.name}, level ${p.level}${p.traits?.length ? `, ${p.traits.filter(k => !k.startsWith('hated:')).map(k => CAPTAIN_TRAITS[k]?.name || k).join(', ')}` : ''}` : p.name);
export const hostArmy = (w, id) => fieldHost(w, id);

// The remembered man who would be named to command what `picks` calls to `dest`, when there is no captain of yours idle
// to take it (captains.js assignCaptain, folk.js risingMan); or null.
export function commanderToBe(w, dest, picks) {
  if (idleCaptain(w, 0)) return null;
  const units = [];
  for (const r of musterRows(w, dest).filter(r => r.ok && picks.has(r.key))) {
    if (r.group === 'here') units.push(...standing(dest).filter(g => !picks.has(leftKey(dest, `g${g.id}`))).map(g => ({ called: g.called, count: g.alive })));
    if (r.group === 'villages') units.push(...r.village.send.filter(c => c.reg && !picks.has(leftKey(r.place, c.rid))).map(c => ({ called: c.reg.called, count: c.reg.alive })));
    if (r.group === 'armies') units.push(...r.army.units);
  }
  return risingMan(w, 0, units);
}

// The rows of "Who rides with this host": one per person of yours who could. For a host (or the one a muster at `dest`
// would make), or for one army already standing (`army`).
export function riderRows(w, { host = null, army = null, dest = null } = {}) {
  const me = lordOf(w, 0), rows = [];
  const on = p => (army ? !!army.riders?.includes(p.pid) || (p === me && !!army.lordWaits) : !!host?.riders?.includes(p.pid));
  const add = (p, { needs = null, why = null } = {}) => {
    const isOn = on(p);
    why ??= isOn ? '' : whyNotRide(w, p);
    if (!why && army && !isOn && (!army.at || army.at.owner !== 0)) why = 'Only where the army stands in a place of yours';
    let move = !why && !isOn ? ridingElsewhere(w, p, { host, army }) : '';
    const notes = [riderAdds(w, p), riskWords(w, p)];
    const beside = (army ? army.riders : host?.riders) || (me ? [me.pid] : []);
    const tie = rideNote(w, p, beside.map(pid => personOf(w, pid)).filter(Boolean));
    if (tie) notes.push(tie);
    if (p === me) {
      const at = w.lordAt();
      if (at && at.owner === 0) notes.push(`${at.name} loses its +${LORD_HERE} while you are away`);
      const there = army ? army.at : host ? hostArmy(w, host.id)?.at || w.byId[host.at] : null;
      const waits = army ? army.lordWaits : host?.lordWaits;
      if (isOn && waits && at) move = `Joins when the ${army ? 'army' : 'host'} passes ${at.name}`;
      else if (!why && !isOn && at && there && there !== at) notes.push(`joins when the ${army ? 'army' : 'host'} passes ${at.name}`);
    }
    // (a mage waiting elsewhere: how long they take to come, or that they are on the way)
    let eta = 0;
    if (p.kind === 'mage' && !army) {
      const there = host ? w.byId[host.at] : dest;
      if (p.walking) move = `On the road from ${w.byId[p.walking.from]?.name}`;
      else if (there && !why && waitingAt(w, p) && waitingAt(w, p) !== there) { eta = walkSecs(w, p, there); notes.push(`comes from ${waitingAt(w, p).name}: about ${mins(eta)} min`); }
    }
    if (p.kind === 'mage' && !p.walking) notes.push(studyWords(w, p));
    if (isMage(p) && choiceWords(w, p)) notes.push(`✦ ${choiceWords(w, p)}`);
    // (the Muster's mage line: who waits at this place, and who waits elsewhere; one riding with another host is neither)
    const mage = p.kind === 'mage', there = army ? army.at : host ? w.byId[host.at] : dest;
    const here = mage && !why && !move && (isOn || !there || waitingAt(w, p) === there);
    rows.push({ key: `r:${p.pid}`, group: 'riders', person: p, name: myName(w, p), needs, men: 0, eta, ok: !why, why, on: isOn, move, note: notes.join(' · '),
      here, away: mage && !why && !move && !here ? waitingAt(w, p) : null });
  };
  if (me?.alive) add(me);
  for (const p of familyOf(w, 0)) {
    if (p === me || !isGrown(w, p)) continue;
    if (p.kind === 'kin') add(p);
    else if (p.kind === 'vassal' && !p.gone) {
      // (a kin vassal rides as any vassal does, with their men)
      const place = holdingsOf(w, p)[0];
      if (!army && w.vassals.includes(p)) continue;   // (their row comes with their men, below)
      add(p, { why: on(p) ? '' : `Holds ${place?.name || 'a place'} for you` });
    }
  }
  for (const c of w.captains) if (c.alive && c.side === 0 && (!c.army || c.army === army?.id || on(c))) add(c);
  // Your mages, the best first. With an army already standing, only those waiting where it stands may join it.
  for (const m of myMages(w)) {
    if (m.army && m.army !== army?.id && !on(m)) continue;
    const at = waitingAt(w, m), away = army && !on(m) && at !== army.at;
    add(m, away ? { why: whyNotRide(w, m) || `Waiting at ${at?.name || 'home'}` } : {});
  }
  if (army) {
    // A vassal whose men march in it may ride with them.
    for (const v of living(w)) if (on(v) || army.units.some(u => u.vas === v.id)) add(v);
  } else {
    for (const v of living(w)) add(v, { needs: `vas:${v.id}`, why: on(v) ? '' : whyNotRide(w, v) });
  }
  return rows;
}

// Your mages (not those raised to lord, who ride as vassals do), the best first.
export const myMages = w => w.people.filter(m => m.alive && m.kind === 'mage' && m.side === 0).sort((a, b) => mageLevel(b) - mageLevel(a) || a.pid - b.pid);
// Your mages free to march from `place` (anywhere, with none): who the Muster ticks there, and who March out takes.
export const freeMagesAt = (w, place) => myMages(w).filter(m => !m.army && !hostOfRider(w, m.pid) && !whyNotRide(w, m) && (!place || waitingAt(w, m) === place));
// Ticked as it starts: for a host already standing, whoever rides with it; for a new one, the commander (the best idle
// captain). And every free mage of yours waiting at the muster place (V3-4 rule 20); those elsewhere are taken with the
// mage line's "Take all", and none is ever taken from another host.
export function defaultRiders(w, host = null, dest = null) {
  const there = host ? w.byId[host.at] : dest;
  const free = freeMagesAt(w, there).map(m => `r:${m.pid}`);
  if (host) return new Set([...(host.riders || []).map(pid => `r:${pid}`), ...free]);
  const c = bestCaptain(w);
  return new Set([...(c ? [`r:${c.pid}`] : []), ...free]);
}

// ---- mages on the road to a muster ----
// Those waiting elsewhere set out when called, at a column's pace by your own roads, and join when they arrive.

const homeOfMage = (w, m) => waitingAt(w, m) || w.home;
export function walkSecs(w, m, dest) {
  const from = homeOfMage(w, m);
  if (from === dest) return 0;
  const road = w.route(from, dest, w.friendlyRoad()).length, len = Number.isFinite(road) && road ? road : dist(from, dest);
  return len / armyStep(w, { side: 0, units: [{ key: 'spear', count: 1 }] });
}
function setOut(w, m, dest, H) {
  const from = homeOfMage(w, m), secs = walkSecs(w, m, dest);
  alight(w, m);
  m.walking = { from: from.id, to: dest.id, host: H.id, at: w.time + secs };
}
function turnBack(w, m) {
  const from = w.byId[m.walking.from];
  delete m.walking;
  if (from?.owner === m.side) lodgePids(w, [m.pid], from);
}
// "2 mages still on the road from Stowe", or ''.
export function onTheRoad(w, H) {
  const list_ = (H.riders || []).map(pid => w.people.find(p => p.pid === pid)).filter(p => p?.walking);
  if (!list_.length) return '';
  const from = [...new Set(list_.map(p => w.byId[p.walking.from]?.name).filter(Boolean))];
  return `${list_.length === 1 ? `${list_[0].name} is` : `${list_.length} mages are`} still on the road from ${list(from)}`;
}
// The best captain of yours free to command (but `not` these keys).
export function bestCaptain(w, not = new Set()) {
  return w.captains.filter(c => c.side === 0 && !c.army && !c.king && !not.has(`r:${c.pid}`) && !whyNotRide(w, c) && !hostOfRider(w, c.pid)).sort((a, b) => b.xp - a.xp)[0] || null;
}

// Sets who rides with host H: `pids`, from the ticks. Those left off go home.
function setHostRiders(w, H, pids) {
  const me = lordOf(w, 0), was = H.riders || [];
  for (const pid of was) if (!pids.includes(pid)) { const p = w.people.find(q => q.pid === pid); if (p) { for (const a of w.armies) if (a.riders?.includes(pid)) { alight(w, p); if (!a.captain) assignCaptain(w, a, p); } if (p.walking) turnBack(w, p); else if (p.kind !== 'mage' || !waitingAt(w, p)) alight(w, p); } }
  if (me && !pids.includes(me.pid)) H.lordWaits = false;
  const mine = pids.filter(pid => !was.includes(pid));
  H.riders = [];
  for (const pid of mine) {
    const p = w.people.find(q => q.pid === pid);
    if (!p) continue;
    leaveHosts(w, p);
    const army = hostArmy(w, H.id), there = army ? army.at : w.byId[H.at];
    if (p === me && w.lordAt() !== there) { alight(w, p); H.lordWaits = true; }
    else if (p.kind === 'mage' && there && !p.walking && waitingAt(w, p) && waitingAt(w, p) !== there) setOut(w, p, there, H);
    else alight(w, p);
  }
  H.riders = pids;
  placeHostRiders(w, H);
}
// Ticks one person onto or off a standing host (its card's "Who rides…").
export function tickHostRider(w, H, pid, on) {
  const pids = (H.riders || []).filter(x => x !== pid);
  if (on) pids.push(pid);
  setHostRiders(w, H, pids);
}
// Puts the host's riders where the host is: with its army in the field, or waiting at the place it gathers.
export function placeHostRiders(w, H) {
  const me = lordOf(w, 0)?.pid, army = hostArmy(w, H.id), p = w.byId[H.at];
  for (const pid of H.riders || []) {
    if (pid === me && H.lordWaits) continue;
    const q = w.people.find(o => o.pid === pid);
    if (!q || q.walking) continue;   // (on the road yet)
    if (army) { if (!army.riders?.includes(pid)) board(w, army, q); }
    else if (p && p.owner === 0 && !w.armies.some(a => !a.gone && a.riders?.includes(pid)) && !p.riders?.includes(pid)) lodgePids(w, [pid], p);
  }
}
export function tickHostRiders(w) {
  // Mages arriving at a muster. A host that marched before them leaves them waiting where it gathered.
  for (const m of w.people) {
    const k = m.walking;
    if (!k || w.time < k.at) continue;
    delete m.walking;
    if (!m.alive) continue;
    const to = w.byId[k.to], H = hostById(w, k.host), army = H && fieldHost(w, H.id);
    if (to?.owner === m.side) lodgePids(w, [m.pid], to);
    if (H && (army ? army.at !== to || army.path.length : H.at !== k.to)) H.riders = (H.riders || []).filter(x => x !== m.pid);
  }
  for (const H of w.hosts || []) if (H.riders?.length) placeHostRiders(w, H);
}
// Each step: your lord joins the host he was ticked onto when it stands where he is.
export function tickHostLord(w) {
  for (const H of w.hosts || []) {
    if (!H.lordWaits) continue;
    const me = lordOf(w, 0), at = w.lordAt(), army = hostArmy(w, H.id), there = army ? army.at : w.byId[H.at];
    if (!me || !at || at !== there || whyNotRide(w, me)) continue;
    H.lordWaits = false;
    placeHostRiders(w, H);
    w.log(`You join ${H.name.replace(/^The /, 'the ')} at ${at.name}.`);
  }
}

// ---- sworn houses ----
// A house sworn to you sends half the men of each of its places, as a row of its own; they keep
// its name and march in your host, marked `sworn` (the house). They serve a term like anyone's
// (arriere.js: the ban's length from their host's march), then go home, and the house rests as a
// place's ban does before it may be called again.
const swornHouses = w => FACTIONS.filter(h => h.index && w.sworn(h.index));
const swornPlaces = (w, h) => w.pois.filter(p => p.owner === h && p.kind !== 'camp' && !p.town?.hostile);
const halfOf = p => takeUnits(p.garrison.map(u => ({ ...u })), power(p.garrison) * 0.5);   // (reckoned on a copy)

function swornMen(w, h, p, to, hostId) {
  const units = takeUnits(p.garrison, power(p.garrison) * 0.5).map(u => ({ ...u, hostId, src: p.id, sworn: h, until: unmarched(w) }));
  if (!units.length) return 0;
  const n = headcount(units), a = w.spawnArmy(0, units, p, `${FACTIONS[h].short} men`);
  a.musterFor = hostId;
  a.column = true;
  if (!w.order(a, to, w.friendlyRoad())) {
    console.warn(`[muster] no road from ${p.name} to ${to.name}: ${FACTIONS[h].short}'s men stay`);
    for (const u of units) { delete u.hostId; delete u.src; delete u.sworn; delete u.until; }
    mergeInto(p.garrison, units);
    w.removeArmy(a);
    return 0;
  }
  return n;
}

// Their men of a disbanded host march home under their own banner: from an army (`along`), a village or a garrison
// at `at`. A house with no place left to go to leaves them with you.
function swornHome(w, units, at, along = null) {
  for (const h of new Set(units.map(u => u.sworn))) {
    const theirs = units.filter(u => u.sworn === h), src = w.byId[theirs[0].src];
    const home = src?.owner === h ? src : FACTIONS[h]?.seat?.owner === h ? FACTIONS[h].seat : w.pois.find(p => p.owner === h);
    for (const u of theirs) { delete u.hostId; delete u.sworn; delete u.src; delete u.until; }
    if (w.dip[h]) w.dip[h].swornRest = w.time + ARRIERE.rest;
    const a = w.spawnArmy(home && w.sworn(h) ? h : 0, theirs, along ? along.at || along.last : at, home && w.sworn(h) ? `${FACTIONS[h].short} men going home` : 'Men of the host');
    if (along) Object.assign(a, { x: along.x, z: along.z, at: along.at, last: along.last, path: [...along.path] });
    if (a.side === 0) continue;
    if (a.at === home) { mergeInto(home.garrison, a.units); w.removeArmy(a); }
    else if (!w.order(a, home, w.roadOf(h))) w.retreat(a);
  }
}

// Sworn men whose term is up go home under their own banner: from armies not in a fight, garrisons and villages
// not being fought over (those go when it is over).
export function tickSworn(w) {
  const over = u => u.sworn !== undefined && u.until && u.until <= w.time;
  const went = new Map(), tally = units => { for (const u of units) went.set(u.sworn, (went.get(u.sworn) || 0) + count(u)); };
  for (const a of [...w.armies]) {
    if (a.gone || a.side !== 0 || a.wagon || a.halted) continue;
    const out = [...a.units, ...(a.wounded || [])].filter(over);
    if (!out.length) continue;
    a.units = a.units.filter(u => !out.includes(u));
    a.wounded = (a.wounded || []).filter(u => !out.includes(u));
    tally(out);
    swornHome(w, out, a.at || a.last, a);
    if (!a.units.length) w.removeArmy(a);
  }
  for (const p of w.pois) {
    const t = p.town;
    if (t?.underAttack || t?.hostile) continue;
    if (t) {
      const regs = t.garrison().filter(r => over(r) && !r.routing);
      if (regs.length) { const units = t.takeTroops(regs); tally(units); swornHome(w, units, p); }
    }
    const held = (p.garrison || []).filter(over);
    if (held.length) { p.garrison = p.garrison.filter(u => !held.includes(u)); tally(held); swornHome(w, held, p); }
  }
  for (const [h, n] of went) w.log(`${FACTIONS[h].short} men have served their term: ${num(n)} go home.`, 1);
}

// Of a host's men, how many march under each house's banner.
export function swornIn(w, id) {
  const by = new Map();
  for (const x of ofHost(w, id)) if (x.u.sworn !== undefined && !x.wounded) by.set(x.u.sworn, (by.get(x.u.sworn) || 0) + count(x.u));
  return [...by].map(([h, men]) => ({ house: FACTIONS[h], men }));
}

// ---- the plan ----

const term = (w, side) => `serves ${Math.round(banServe(w, side) / 60)} minutes from the march`;

// The place columns with no friendly road to dest gather at instead: the village of yours that
// most of them can reach through friendly land, nearest dest.
export function stageFor(w, froms, dest) {
  if (!froms.length) return null;
  const safe = w.friendlyRoad(), reach = q => froms.filter(p => p === q || Number.isFinite(w.route(p, q, safe).length)).length;
  return w.pois.filter(q => q.owner === 0 && q !== dest && q.town && !q.town.hostile)
    .map(q => [q, reach(q), w.route(q, dest).length]).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1] || x[2] - y[2])[0]?.[0] || null;
}

// Your armies in the field that may be gathered to dest (from the rank of Duke).
export const gathers = w => ['Duke', 'King'].includes(w.rank);
export const freeArmies = w => w.armies.filter(a => a.side === 0 && !a.gone && !a.wagon && !a.halted && !a.retreating && !a.siege && !a.escort && !a.musterFor && !a.parted && a.units.length);

// The garrison and levies of your village at dest, as "Muster the garrison" takes them.
export const standing = p => (p.town && !p.town.hostile ? p.town.garrison().filter(r => r.alive > 0 && !r.routing && !r.regrouping && !r.T.militia) : []);
const unitsOf = regs => regs.map(r => ({ key: r.T.key, count: r.alive }));

// The host already standing at dest, if one is: a call there adds to it.
const hostStanding = (w, dest) => hostsAt(w, dest).find(H => H.at === dest.id) || null;

// Every row of the Muster to dest, whether or not it may be ticked. A row: { key, group
// ('here' | 'villages' | 'vassals' | 'sworn' | 'ban' | 'armies'), name, men, gold, food (a minute), eta
// (seconds), to (where they march), ok, why, note }.
export function musterRows(w, dest, picks = null) {
  const rows = [], safe = w.friendlyRoad();
  if (!dest || dest.owner !== 0 || w.rank === 'Reeve') return rows;
  const reach = (p, q) => (p === q ? 0 : w.route(p, q, safe).length);
  const secs = (len, units) => (len ? len / armyStep(w, { side: 0, units }) : 0);
  const B = w.bannerPlan(dest), per = banPer(w, 0, w.rank), ban = arrierePlan(w, dest);
  const vassalPlaces = B.vassals.map(x => x.p);
  // Sources with no friendly road to dest gather at one stage (as far as they can).
  const sworn = swornHouses(w).map(h => ({ h, places: swornPlaces(w, h.index) }));
  const sources = [...B.villages.map(v => v.p), ...vassalPlaces, ...sworn.flatMap(x => x.places), ...ban.all].filter(p => p !== dest && !Number.isFinite(reach(p, dest)));
  const stage = stageFor(w, [...new Set(sources)], dest);
  const road = p => {
    if (Number.isFinite(reach(p, dest))) return { to: dest, len: reach(p, dest) };
    if (stage && Number.isFinite(reach(p, stage))) return { to: stage, len: reach(p, stage) };
    return null;
  };
  const noRoad = `No friendly road to ${dest.name}: they stay at home`;
  const via = to => (to !== dest ? `Gather at ${to.name}: no friendly road to ${dest.name}` : '');

  const here = standing(dest), n = here.reduce((k, r) => k + r.alive, 0);
  if (n) rows.push({ key: 'here', group: 'here', place: dest, name: `${dest.name}: its garrison and levies`, men: n, eta: 0, to: dest, ok: true, note: '',
    regs: here.map(g => ({ rid: `g${g.id}`, name: g.name, kind: g.T.name, service: VET_RANKS[vetRank(g.xp || 0)], men: g.alive })) });

  // Each regiment of a village, or fresh levy, may be ticked off on its own (musterPlan). Those already of the host
  // standing at dest are counted with it, not again.
  const H = hostStanding(w, dest);
  for (const v of B.villages) {
    const p = v.p, t = p.town;
    const available = v.raised ? new Set(t.levyHands()) : null;
    let names = t.oldNames || [];
    const line = c => {
      const kind = TYPES[c.key].name, row = { rid: c.rid, kind, men: c.men };
      if (c.reg) return { ...row, name: c.reg.name, service: VET_RANKS[vetRank(c.reg.xp || 0)] };
      const men = t.levyMen(c.key, c.levy.b, c.men, available, names);
      const again = takesUp({ oldNames: names }, c.key, men);
      if (!picks || comes(picks, p, c.rid)) {
        for (const man of men) available.delete(man);
        if (again) names = names.filter(o => o !== again);
      }
      return { ...row, name: again?.name || `Levy ${kind.toLowerCase()}`, service: levyService(men) };
    };
    if (p === dest) {
      if (v.raised) rows.push({ key: `v:${p.id}`, group: 'villages', place: p, village: v, name: p.name, men: v.raised, eta: 0, to: dest, ok: true, note: `${v.raised} levies raised here`,
        regs: v.send.filter(c => c.levy).map(line) });
      continue;
    }
    const send = v.send.filter(c => !(H && c.reg?.hostId === H.id));
    const men = send.reduce((k, c) => k + c.men, 0);
    if (!men) continue;
    const R = road(p), units = send.map(c => ({ key: c.key, count: c.men }));
    const note = v.raised ? `raises ${v.raised} levies` : '';
    rows.push({ key: `v:${p.id}`, group: 'villages', place: p, village: v, name: p.name, men, eta: R ? secs(R.len, units) : 0, to: R?.to,
      ok: !!R, why: !R ? noRoad : '', note: [R ? via(R.to) : '', note].filter(Boolean).join(' · '), regs: send.map(line) });
  }

  const byVassal = new Map();
  for (const x of B.vassals) (byVassal.get(x.v) || byVassal.set(x.v, []).get(x.v)).push(x);
  for (const [v, xs] of byVassal) {
    const kin = xs.find(x => x.kin)?.kin, refusing = xs.some(x => x.refusing);
    const going = [], cut = [];
    for (const x of xs) {
      if (x.refusing || !x.men) continue;
      const R = road(x.p);
      if (R) going.push({ p: x.p, men: x.men, to: R.to, eta: secs(R.len, [{ key: 'spear', count: x.men }]) });
      else cut.push(x.p.name);
    }
    const men = going.reduce((k, g) => k + g.men, 0);
    const why = kin ? `${v.name} won't march against ${boundWords(w, v, kin.index)}, ${kin.name}` : refusing ? `${v.name} refuses to send anyone` : cut.length ? noRoad : 'They have too few men to spare';
    const again = v.want !== 'glory' && w.time - (v.calledAt ?? -1e9) < AGAIN;
    rows.push({ key: `vas:${v.id}`, group: 'vassals', vassal: v, going, name: v.name, men, eta: Math.max(0, ...going.map(g => g.eta)), to: going[0]?.to, ok: men > 0, why: men ? '' : why,
      note: men ? [`from ${list(going.map(g => g.p.name))}`, ...[...new Set(going.map(g => g.to))].map(via), again ? 'called lately: they will grumble (−6)' : '', cut.length ? `${list(cut)}: no road` : ''].filter(Boolean).join(' · ') : '' });
  }

  for (const { h, places } of sworn) {
    const c = canCall(w, h.index), going = [], cut = [];
    for (const p of places) {
      const units = halfOf(p), men = headcount(units);
      if (!men) continue;
      const R = road(p);
      if (R) going.push({ p, men, to: R.to, eta: secs(R.len, units) });
      else cut.push(p.name);
    }
    const men = going.reduce((k, g) => k + g.men, 0);
    // (a house's men out serve their term, and then it rests, as a place's ban does)
    const theirs = [...yours(w)].filter(x => x.u.sworn === h.index), left = Math.min(...theirs.map(x => (waiting(x.u) || !x.u.until ? Infinity : x.u.until - w.time)));
    const rest = (w.dip[h.index]?.swornRest ?? 0) - w.time;
    const held = theirs.length ? (Number.isFinite(left) ? `Out: home in ${mins(left)} min` : 'Out: their term begins when they march') : rest > 0 ? `Resting: again in ${mins(rest)} min` : '';
    const ok = c.ok && men > 0 && !held;
    rows.push({ key: `sw:${h.index}`, group: 'sworn', house: h, going, name: h.name, men, eta: Math.max(0, ...going.map(g => g.eta)), to: going[0]?.to, ok,
      why: ok ? '' : held || c.why || (cut.length ? noRoad : 'They have too few men to spare'),
      note: ok ? [`from ${list(going.map(g => g.p.name))}`, ...[...new Set(going.map(g => g.to))].map(via), term(w, h.index), `they cool a little toward you (−${houseOpinion(w, h.index) > 30 ? 2 : 5})`, cut.length ? `${list(cut)}: no road` : ''].filter(Boolean).join(' · ') : '' });
  }

  for (const p of ban.all) {
    if (!per) break;
    const S = banState(w, p), R = road(p), units = [{ key: ARRIERE.key, count: per }];
    const outMen = [...yours(w)].filter(x => !x.wounded && x.u.until && x.u.src === p.id).reduce((k, x) => k + count(x.u), 0);
    rows.push({ key: `ban:${p.id}`, group: 'ban', place: p, name: p.name, men: per, gold: per * ARRIERE.gold, food: Math.round(per * EAT * 60), state: S.is, secs: S.secs, out: outMen,
      eta: R ? secs(R.len, units) : 0, to: R?.to, ok: S.is === 'ready' && !!R,
      why: S.is === 'out' ? (S.waiting ? 'Out: their term begins when they march' : `Out: home in ${mins(S.secs)} min`) : S.is === 'resting' ? `Resting: again in ${mins(S.secs)} min` : !R ? noRoad : '', note: R && S.is === 'ready' ? [term(w, 0), via(R.to)].filter(Boolean).join(' · ') : '' });
  }

  if (gathers(w)) for (const a of freeArmies(w)) {
    const there = a.at === dest && !a.path.length;
    let len = there ? 0 : Infinity;
    if (!there) for (const e of a.at ? [a.at] : [a.last, a.path[0]].filter(Boolean)) len = Math.min(len, dist(a, e) + reach(e, dest));
    rows.push({ key: `a:${a.id}`, group: 'armies', army: a, name: a.name, men: headcount(a.units), eta: Number.isFinite(len) ? secs(len, a.units) : 0, to: dest, ok: Number.isFinite(len),
      why: Number.isFinite(len) ? '' : `No friendly road to ${dest.name}`, note: a.path.length ? `marching to ${a.path.at(-1).name}` : a.at ? `at ${a.at.name}` : '' });
  }
  rows.unshift(...riderRows(w, { host: hostStanding(w, dest), dest }));
  return rows;
}

// The rows ticked until you say otherwise: what you already have, but neither the countryside nor your armies.
export const defaultPicks = (rows, w = null, host = null, dest = null) => new Set([...rows.filter(r => r.ok && ['here', 'villages', 'vassals'].includes(r.group)).map(r => r.key), ...(w ? defaultRiders(w, host, dest) : [])]);
// A vassal rides only with their men: their row off, they are off.
export const ridesWith = (r, picks) => r.group !== 'riders' || !r.needs || r.on || picks.has(r.needs);

// A regiment's tick: a pick `no:<place>:<rid>` leaves it at home. Everything comes until you say otherwise.
export const leftKey = (place, rid) => `no:${place.id}:${rid}`;
const comes = (picks, place, rid) => !picks.has(leftKey(place, rid));
// The plan for the rows in `picks` (a Set of row keys): totals, the cap and whether it may be called.
export function musterPlan(w, dest, picks) {
  const rows = musterRows(w, dest, picks);
  // A place's row counts only the regiments left ticked; with none, it stays at home.
  for (const r of rows) if (r.regs) {
    for (const g of r.regs) g.on = comes(picks, r.place, g.rid);
    r.all = r.men;
    r.men = r.regs.reduce((n, g) => n + (g.on ? g.men : 0), 0);
  }
  const picked = rows.filter(r => r.ok && picks.has(r.key) && ridesWith(r, picks) && !(r.regs && !r.men));
  keepApart(w, picked, dest?.owner === 0 ? hostStanding(w, dest) : null);
  const sum = f => picked.reduce((n, r) => n + (r[f] || 0), 0);
  const H = dest?.owner === 0 ? hostStanding(w, dest) : null;
  const already = H ? hostStatus(w, H).here + hostStatus(w, H).coming : 0;
  // (the garrison of a host standing there is in that count already)
  const again = H && picked.some(r => r.key === 'here') ? standing(dest).filter(r => r.hostId === H.id && comes(picks, dest, `g${r.id}`)).reduce((n, r) => n + r.alive, 0) : 0;
  const men = sum('men'), total = men + already - again, cap = w.armyCap, gold = sum('gold');
  const plan = { dest, rows, picked, host: H, men, total, cap, over: Math.max(0, total - cap), gold, food: Math.round(total * EAT * 60), eta: Math.max(0, ...picked.map(r => r.eta)), ok: true, why: '' };
  if (!dest || dest.owner !== 0) Object.assign(plan, { ok: false, why: 'Muster at a place of yours' });
  else if (w.rank === 'Reeve') Object.assign(plan, { ok: false, why: 'From the rank of Lord' });
  else if (dest.town?.hostile || dest.town?.underAttack || dest.town?.revolt) Object.assign(plan, { ok: false, why: `${dest.name} is being fought over` });
  else if (!men) Object.assign(plan, { ok: false, why: 'Tick who should come' });
  else if (FACTIONS[0].gold < gold) Object.assign(plan, { ok: false, why: `Needs ${num(gold)} gold; you have ${num(Math.floor(FACTIONS[0].gold))}` });
  return plan;
}

// A vassal sends no men to a host that their rival leads or rides with, or whose other men are their rival's (ties.js
// R1): their row says so and drops out of the plan.
function keepApart(w, picked, H) {
  // (who rides of their own: a vassal riding with their men comes or stays with their row)
  const riding = [...(H?.riders || []), ...picked.filter(r => r.group === 'riders' && !r.needs).map(r => r.person.pid)].map(pid => w.people.find(p => p.pid === pid)).filter(Boolean);
  const with_ = [...riding];
  for (const r of picked.filter(r => r.group === 'vassals')) {
    const foe = with_.find(p => p !== r.vassal && vassalRivals(w, r.vassal, p));
    if (foe) {
      const why = `${r.vassal.name} will not march beside ${foe.name}`;
      for (const x of [r, ...picked.filter(x => x.group === 'riders' && x.needs === r.key && !x.on)]) {
        Object.assign(x, { ok: false, why, note: '' });
        picked.splice(picked.indexOf(x), 1);
      }
    } else with_.push(r.vassal);
  }
}

// ---- the call ----

const newHost = (w, dest) => {
  const H = { id: (w.nextHost = (w.nextHost || 0) + 1), name: `The host of ${dest.name}`, at: dest.id, marched: false, riders: [], lordWaits: false };
  (w.hosts ||= []).push(H);
  return H;
};
// Marks a village's regiment as one of the host, raised from `p` unless he came from somewhere already.
const enrol = (r, H, p) => { r.hostId = H.id; if (r.src === undefined) r.src = p.id; };

// Sends a column on its way to join host H at `to`.
function march(w, a, H, to) {
  a.musterFor = H.id;
  if (w.order(a, to, w.friendlyRoad())) return;
  console.warn(`[muster] ${a.name} found no road to ${to.name}; it keeps its own way`);
  if (a.at) hostArrive(w, a, a.at); else a.musterFor = null;
}

export function musterHost(w, dest, picks) {
  const P = musterPlan(w, dest, picks);
  if (!P.ok) return { ok: false, why: P.why };
  const H = P.host || newHost(w, dest);
  FACTIONS[0].gold -= P.gold;
  // Who rides first, so no column is given your commander for its road.
  const ticked = P.picked.filter(r => r.group === 'riders').map(r => r.person.pid);
  const kept = (H.riders || []).filter(pid => !P.rows.some(r => r.group === 'riders' && r.person.pid === pid));
  setHostRiders(w, H, [...new Set([...kept, ...ticked])]);
  const from = new Set(), staged = new Map(), by = {};
  const tally = (r, n, p, to) => {
    by[r.group] = (by[r.group] || 0) + n;
    if (p && p !== dest) from.add(p);
    if (to && to !== dest) staged.set(to, (staged.get(to) || 0) + n);
  };
  // (the standing garrison first: a village's fresh levies are raised after it is counted)
  for (const r of P.picked.filter(r => r.group === 'here')) {
    const regs = standing(dest).filter(g => comes(picks, dest, `g${g.id}`));
    for (const g of regs) enrol(g, H, dest);
    tally(r, regs.reduce((n, g) => n + g.alive, 0), dest, dest);
  }
  for (const r of P.picked) {
    if (r.group === 'villages') {
      const v = r.village, p = v.p, t = p.town;
      const going = v.send.filter(c => comes(picks, p, c.rid) && (p === dest ? !!c.levy : !(P.host && c.reg?.hostId === P.host.id)));
      for (const c of going) if (c.levy) c.levy.reg = t.raise(c.levy.key, c.levy.b, c.levy.n).reg;
      const regs = going.map(c => c.reg || c.levy.reg).filter(g => g && !g.gone);
      for (const g of regs) enrol(g, H, p);
      tally(r, regs.reduce((n, g) => n + g.alive, 0), p, r.to);
      if (p === r.to || !regs.length) continue;
      const a = w.muster(p, regs, { quiet: true, name: `Banners of ${p.name}` });
      if (a) { a.column = true; march(w, a, H, r.to); }
    } else if (r.group === 'vassals') {
      const v = r.vassal;
      for (const g of r.going) tally(r, w.vassalMen(v, g.p, g.to, H.id), g.p, g.to);
      if (v.want !== 'glory' && w.time - (v.calledAt ?? -1e9) < AGAIN) mark(w, v, -6, 'Called to arms again so soon', 900);
      v.calledAt = w.time;
      recall(w, v, `Sent men to your host at ${dest.name}`);
    } else if (r.group === 'sworn') {
      // Their lord comes in person with a share big enough, by the house's own rule.
      const share = r.going.reduce((n, g) => n + g.men, 0);
      for (const p of ridersFor(w, r.house.index, { units: [], mode: 'march' }, { men: share })) setHostRiders(w, H, [...(H.riders || []), p.pid]);
      for (const g of r.going) tally(r, swornMen(w, r.house.index, g.p, g.to, H.id), g.p, g.to);
      answered(w, r.house.index);
    } else if (r.group === 'ban') {
      tally(r, banColumn(w, r.place, banPer(w, 0, w.rank), r.to, H.id), r.place, r.to);
    } else if (r.group === 'armies') {
      const a = r.army;
      // An army stays an army: its men are no longer any village's to take back (a vassal's and the ban's still are).
      for (const u of [...a.units, ...(a.wounded || [])]) { u.hostId = H.id; if (!u.until && u.vas === undefined && u.sworn === undefined) delete u.src; }
      tally(r, headcount(a.units), a.at, dest);
      if (a.at === dest && !a.path.length) { a.musterFor = H.id; hostArrive(w, a, dest); }
      else march(w, a, H, dest);
    }
  }
  const men = Object.values(by).reduce((n, k) => n + k, 0);
  const parts = [by.here && `${num(by.here)} of ${dest.name}'s own`, by.villages && `${num(by.villages)} from your villages`, by.vassals && `${num(by.vassals)} of your vassals'`, by.sworn && `${num(by.sworn)} of your sworn houses'`,
    by.ban && `${num(by.ban)} of the countryside for ${num(P.gold)} gold`, by.armies && `${num(by.armies)} from the field`].filter(Boolean);
  const late = P.eta >= 30 ? `all in about ${mins(P.eta)} min` : 'all in now';
  const stage = [...staged].map(([p, n]) => ` ${num(n)} with no friendly road to ${dest.name} gather at ${p.name}.`).join('');
  const no = P.rows.filter(r => r.group === 'vassals' && !r.ok && r.why).map(r => ` ${r.why}.`).join('');
  w.log(`${H.name} is mustered: ${num(men)} men (${list(parts)}); ${late}.${stage}${no}`, stage ? 1 : 0);
  w.hooks.notice?.(`${H.name} is mustering: ${num(men)} men, ${late}.`);
  w.chron(`You mustered a host at ${dest.name}: ${num(men)} men${by.ban ? `, ${num(by.ban)} of them the arrière-ban` : ''}.`);
  callHeard(w, 0, dest, { kind: by.ban === men ? 'arriere' : 'banners' });   // the houses around you hear of it (threat.js)
  return { ok: true, host: H, men, gold: P.gold, by, eta: P.eta };
}

// ---- arrivals ----

// The host's army in the field: not a column still on its way to it.
const fieldHost = (w, id, but = null) => w.armies.find(a => a !== but && !a.gone && a.side === 0 && !a.wagon && !a.musterFor && !a.parted && a.units.some(u => u.hostId === id)) || null;

// A column stays where it is: inside a village of yours, or waiting as one army with the others.
function settle(w, a, p, H) {
  a.musterFor = null;
  if (p.town && p.owner === 0 && !p.town.hostile) { w.enterTown(a, p, a.last, true); return; }
  const o = H && w.armies.find(x => x !== a && !x.gone && x.side === 0 && !x.wagon && x.at === p && !x.path.length && !x.halted && x.units.some(u => u.hostId === H.id));
  if (o) w.join(o, a, true);
  if (!a.gone && H) a.name = H.name;
}

// A column of a host reaches the end of its road. Its levies' time starts; it falls in with the
// host's army if that waits here, follows it if it has gone on through your own or peaceful
// land, and otherwise waits at the muster.
export function hostArrive(w, a, p) {
  a.path = [];
  if (a.loot) arriveHome(w, a, p);
  const H = hostById(w, a.musterFor);
  banArrived(w, a.units);
  if (!H) { settle(w, a, p, null); return; }
  const main = fieldHost(w, H.id, a);
  if (main) {
    const to = main.path.length ? main.path.at(-1) : main.at;
    if (to === p) {
      if (!main.path.length && !main.halted) { w.join(main, a, true); if (a.gone) return; }
      settle(w, a, p, H);
      return;
    }
    if (to && !w.canAttack(0, to) && w.order(a, to, w.friendlyRoad())) return;
  }
  const m = w.byId[H.at];
  if (m && m !== p && m.owner === 0 && w.order(a, m, w.friendlyRoad())) return;
  settle(w, a, p, H);
}

// An enemy's place `p` stands in the road of a column (or of men falling back). They never stop the game to ask about
// storming it (QC, 2026-11-28: three men asked to attack Rookley): they go round by `came` if a road allows, else wait
// outside (the Muster says so), else, where they were bound is itself lost, turn home.
export function columnBlocked(w, a, p, came) {
  const column = a.musterFor || a.parted, dest = a.target && a.target !== p ? a.target : null;
  a.at = a.last = p;
  a.held = null;
  if (!dest) {
    if (!column) { w.log(`${a.name} ${verb(a.name, 'waits', 'wait')} outside ${p.name}.`, 1); return; }
    a.musterFor = a.parted = null;
    w.log(`${a.name} cannot get into ${p.name}, which is not yours now, and ${verb(a.name, 'turns', 'turn')} for home.`, 1);
    w.retreat(a);
    return;
  }
  const round = came && came !== p && roundBy(w, came, dest);
  if (round) {
    Object.assign(a, { path: [came, ...round], at: null });
    w.log(`${a.name} ${verb(a.name, 'finds', 'find')} ${p.name} held against them and ${verb(a.name, 'goes', 'go')} round to ${dest.name}.`);
    return;
  }
  if (column) Object.assign(a, { held: p.id, heldFor: dest.id, heldFrom: came?.id ?? null });
  w.log(`${a.name} ${verb(a.name, 'waits', 'wait')} outside ${p.name}: no road round it to ${dest.name}.`, 1);
}
const roundBy = (w, from, to) => {
  if (w.canAttack(0, from)) return null;
  const r = w.route(from, to, w.friendlyRoad());
  return r.path.length && Number.isFinite(r.length) ? r.path : null;
};

// Columns waiting outside an enemy's place go on once it lets them by, or another road opens.
export function tickColumns(w) {
  for (const a of w.armies) {
    if (!a.held || a.gone) continue;
    const p = w.byId[a.held], dest = w.byId[a.heldFor], came = a.heldFrom != null && w.byId[a.heldFrom];
    if (a.path.length || a.at !== p || !(a.musterFor || a.parted)) { a.held = null; continue; }
    if (!w.canAttack(0, p)) { a.held = null; if (!w.order(a, dest, w.friendlyRoad())) w.arrive(a, p, a.last); continue; }
    const round = came && roundBy(w, came, dest);
    if (round) { a.held = null; Object.assign(a, { path: [came, ...round], target: dest, at: null }); }
  }
}

// A host's army comes to a halt: columns of it waiting there fall in with it.
export function gatherIn(w, a) {
  if (a.gone || a.side !== 0 || a.musterFor || a.parted || a.path.length || a.halted || !a.at) return;
  for (const H of hostsIn(w, a)) for (const o of [...w.armies]) {
    if (o !== a && !o.gone && o.side === 0 && !o.wagon && !o.parted && o.at === a.at && !o.path.length && !o.halted && o.units.some(u => u.hostId === H.id)) { o.musterFor = null; w.join(a, o, true); }
  }
}

// The host has gone into a place of yours: that is where it is now.
export function hostEntered(w, units, p) {
  for (const id of new Set(units.map(u => u.hostId))) { const H = hostById(w, id); if (H) H.at = p.id; }
}

// ---- marching out ----

// The regiments that would stay behind at p as a garrison of `want` men: the fewest whole
// regiments of the host that make it up with what stays there anyway, bows and spears first,
// as the banners' guard is reckoned. Your retinue goes with you, and the arrière-ban stays only
// when nobody else can make up the guard: it would go home and leave the place bare.
export function garrisonLeft(w, id, p, want) {
  const all = standing(p), going = all.filter(r => r.hostId === id);
  const need = want - p.town.garrison().filter(r => !going.includes(r) && !r.T.militia && !r.until).reduce((n, r) => n + r.alive, 0);
  if (need <= 0) return [];
  const can = going.filter(r => !r.retinue).map(r => ({ reg: r, men: r.alive, stays: false })).sort((x, y) => keepRank(x.reg) - keepRank(y.reg));
  const sworn = can.filter(c => !c.reg.until);
  return [...guardOf(sworn.reduce((n, c) => n + c.men, 0) >= need ? sworn : can, need)].map(c => c.reg);
}

// The garrison a host leaves unless you choose otherwise: none when first it musters, the
// banners' guard from any place it has marched into.
export const guardDefault = H => (H.marched ? BANNER_GUARD : 0);

// What "March the host" would take from p: { men, stay (men left as garrison), ok, why }.
export function marchPlan(w, H, p, leave = guardDefault(H)) {
  let men = 0, stay = 0;
  if (p.town && !p.town.hostile) {
    const kept = garrisonLeft(w, H.id, p, leave);
    for (const r of standing(p).filter(r => r.hostId === H.id)) if (kept.includes(r)) stay += r.alive; else men += r.alive;
  } else men += headcount((p.garrison || []).filter(u => u.hostId === H.id));
  const waiting = w.armies.filter(a => !a.gone && a.side === 0 && !a.wagon && a.at === p && !a.path.length && !a.halted && a.units.some(u => u.hostId === H.id));
  men += waiting.reduce((n, a) => n + headcount(a.units), 0);
  const fought = p.town && (p.town.underAttack || p.town.hostile);
  return { men, stay, waiting, ok: men > 0 && !fought, why: fought ? `${p.name} is being fought over` : !men ? (stay ? 'All of them are needed as its garrison' : 'None of the host is here') : '' };
}

// Every regiment of the host at p marches out as one army, as many as one army may hold.
export function marchHost(w, id, p, leave) {
  const riders = H => (H.riders || []).filter(pid => !(H.lordWaits && pid === lordOf(w, 0)?.pid));
  const H = hostById(w, id);
  if (!H) return null;
  const P = marchPlan(w, H, p, leave ?? guardDefault(H));
  if (!P.ok) return null;
  let army = null;
  if (p.town && !p.town.hostile) {
    const kept = garrisonLeft(w, id, p, leave ?? guardDefault(H));
    const regs = standing(p).filter(r => r.hostId === id && !kept.includes(r));
    if (regs.length) army = w.muster(p, regs, { name: H.name, riders: riders(H) });
  } else {
    const units = (p.garrison || []).filter(u => u.hostId === id);
    if (units.length) { p.garrison = p.garrison.filter(u => !units.includes(u)); army = w.spawnArmy(0, units, p, H.name, 'march', riders(H)); }
  }
  for (const o of P.waiting) {
    if (o.gone) continue;
    o.musterFor = null;
    if (!army) army = o; else if (o !== army) w.join(army, o, true);
  }
  if (army) { H.marched = true; H.at = p.id; for (const pid of riders(H)) if (!army.riders?.includes(pid)) { const q = w.people.find(o => o.pid === pid); if (q && !q.walking) board(w, army, q); } }
  return army;
}

// ---- disbanding ----

// Where men of the host go home to: the place they were raised from while it is yours, else your nearest.
function homeOf(w, src, from) {
  const p = w.byId[src];
  if (p?.owner === 0) return p;
  const mine = w.pois.filter(q => q.owner === 0 && q.kind !== 'camp');
  return mine.sort((a, b) => dist(a, from) - dist(b, from))[0] || null;
}

// Men of yours reach home: levies go back to work, the rest stay in the garrison.
export function partedArrive(w, a, p) {
  heal(a);
  const units = a.units;
  w.removeArmy(a);
  if (p.town && !p.town.hostile) {
    if (a.food > 0) p.town.put(p.town.keep, 'food', Math.floor(a.food));
    const regs = p.town.addTroops(units, 0);
    comeHome(w, p, units, regs, 0);
    for (const r of regs) if (r.levy && !forLife(r) && r.vas === undefined) p.town.disband(r, true);   // (knights stay soldiers)
  } else { beaten(units); mergeInto(p.garrison, units); }   // (home to a place held by numbers: nobody to turn out)
}

const unmark = u => { delete u.hostId; delete u.vas; if (!u.until) delete u.src; };

// A band of the host at `at` (a place, with `along` the army it was marching in) goes to its home.
function sendBack(w, units, at, src, food, along = null, wounded = []) {
  const home = homeOf(w, src, at);
  const a = w.spawnArmy(0, units, along ? along.at || along.last : at, home ? `Men going home to ${home.name}` : 'Men of the host');
  if (along) Object.assign(a, { x: along.x, z: along.z, at: along.at, last: along.last, path: [...along.path] });
  a.food = food;
  a.wounded = wounded;
  for (const u of [...units, ...wounded]) unmark(u);
  a.parted = true;
  if (home && a.at === home) { partedArrive(w, a, home); return true; }
  if (home && w.order(a, home, w.friendlyRoad())) return true;
  a.parted = false;
  a.name = `Men of ${w.byId[src]?.name || 'the host'}`;
  return false;
}

// Sends each part of the host home by its own road: levies back to their villages as villagers,
// the rest of their garrisons with them (knights and other soldiers for life stay under arms, economy.js forLife), vassals' men to their lords' places, the ban home at
// once (arriere.js). Armies that were gathered stay armies.
export function disbandHost(w, id) {
  const H = hostById(w, id);
  if (!H) return { ok: false, why: 'That host is already gone' };
  const mine = ofHost(w, id);
  const fought = mine.find(x => x.town?.underAttack || x.town?.hostile || x.army?.halted);
  if (fought) return { ok: false, why: fought.army ? `${fought.army.name} is in battle` : `${fought.place.name} is being fought over` };
  const men = hostMen(w, id);

  // (sworn houses' men first, so nothing below sends them to a village of yours)
  const theirs = u => u.hostId === id && u.sworn !== undefined;
  for (const a of [...w.armies]) {
    if (a.gone || a.side !== 0 || a.wagon) continue;
    const out = [...a.units, ...(a.wounded || [])].filter(theirs);
    if (!out.length) continue;
    a.units = a.units.filter(u => !out.includes(u));
    a.wounded = (a.wounded || []).filter(u => !out.includes(u));
    swornHome(w, out, a.at || a.last, a);
    if (!a.units.length) w.removeArmy(a);
  }
  for (const p of w.pois) {
    if (p.town && !p.town.hostile) {
      const regs = p.town.garrison().filter(r => theirs(r) && !r.routing);
      if (regs.length) swornHome(w, p.town.takeTroops(regs), p);
    }
    const held = (p.garrison || []).filter(theirs);
    if (held.length) { p.garrison = p.garrison.filter(u => !held.includes(u)); swornHome(w, held, p); }
  }

  const ban = mine.filter(x => x.u.until && x.u.src !== undefined && x.u.sworn === undefined);
  if (ban.length) {
    for (const x of ban) delete x.u.hostId;
    sendBanHome(w, [...new Set(ban.map(x => w.byId[x.u.src]).filter(Boolean))], ban.map(x => x.u));
  }
  let stranded = 0;
  const back = (units, at, src, food, along, wounded) => { if (units.length && !sendBack(w, units, at, src, food, along, wounded)) stranded += headcount(units); };
  // (men of no village are picked out before any are sent off: sendBack takes the marks away)
  const comeOut = (units, p) => {
    const field = units.filter(u => u.src === undefined);
    for (const g of groups(units.filter(u => !field.includes(u)))) back(g, p, g[0].src, 0);
    if (field.length) { for (const u of field) unmark(u); w.spawnArmy(0, field, p, `Army of ${p.name}`); }
  };
  const groups = units => {
    const by = new Map();
    for (const u of units) { const k = `${u.vas ?? ''}:${u.src ?? ''}`; (by.get(k) || by.set(k, []).get(k)).push(u); }
    return [...by.values()];
  };

  // Armies: those with a home go to it; the rest stay as they are.
  for (const a of [...w.armies]) {
    if (a.gone || a.side !== 0 || a.wagon) continue;
    const theirs = [...a.units, ...(a.wounded || [])].filter(u => u.hostId === id);
    if (!theirs.length) continue;
    a.musterFor = null;
    const all = headcount(a.units);
    for (const g of groups(theirs.filter(u => u.src !== undefined))) {
      let units = g.filter(u => a.units.includes(u)), hurt = g.filter(u => !units.includes(u));
      if (!units.length) [units, hurt] = [hurt, []];   // (only wounded left of them: they are carried home)
      a.units = a.units.filter(u => !g.includes(u));
      a.wounded = (a.wounded || []).filter(u => !g.includes(u));
      const food = (a.food || 0) * headcount(units) / Math.max(1, all);
      a.food = (a.food || 0) - food;
      back(units, a.at || a.last, units[0].src, food, a, hurt);
    }
    for (const u of [...a.units, ...(a.wounded || [])]) if (u.hostId === id) unmark(u);
    if (!a.units.length) w.removeArmy(a);
  }

  // Villages: levies of the place go back to work where they stand; others set out for home,
  // and men of no village (an army that was gathered) come out as an army again.
  for (const p of w.pois) {
    const t = p.town;
    if (t && !t.hostile) {
      const regs = t.garrison().filter(r => r.hostId === id);
      const home = regs.filter(r => r.src === p.id && r.vas === undefined);
      for (const r of home) { unmark(r); if (r.levy && !forLife(r)) t.disband(r, true); }   // (knights stay soldiers)
      const away = regs.filter(r => !home.includes(r) && !r.routing);
      for (const r of regs) if (r.routing) unmark(r);
      if (away.length) comeOut(t.takeTroops(away), p);
    }
    const held = (p.garrison || []).filter(u => u.hostId === id);
    if (!held.length) continue;
    const stay = held.filter(u => u.src === p.id);
    for (const u of stay) unmark(u);
    const away = held.filter(u => !stay.includes(u));
    if (!away.length) continue;
    p.garrison = p.garrison.filter(u => !away.includes(u));
    comeOut(away, p);
  }
  // What is left of it in the field is an army again, and goes by one's name.
  for (const a of w.armies) if (!a.gone && a.side === 0 && a.name === H.name) a.name = `Army of ${w.byId[H.at]?.name || w.home.name}`;
  w.hosts = w.hosts.filter(h => h !== H);
  w.log(`${H.name} is disbanded: ${num(men)} men go their ways.${stranded ? ` ${num(stranded)} have no friendly road home and wait where they are.` : ''}`, stranded ? 1 : 0);
  return { ok: true, men, stranded };
}
