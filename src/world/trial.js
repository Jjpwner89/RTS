// A trial of arms (specs/CROWN.md rule 3): the deed of a house that would be beaten in the field. You ask it from the
// Claim box before pressing your claim. The house names a field on the road between its seat and your nearest place
// and a time, brings everything as one host, and you bring what you choose. An ordinary field battle, with no war:
// no place changes hands. Win and it backs you; do not come, or lose, and it will not hear of it again for a while.
//
// State (saved): w.trial = { h, field, due, start, host, men, target, go, ready, over } while one is set, and
// w.honour = { sides, until }, the truce of honour that follows a battle. Every number is CROWN_T.trial (crown.js).
//
// TWO DELIBERATE EXCEPTIONS to "rivals play by the player's rules", both cleared by the creator on 2026-11-28 (as
// relayed by the orchestrator). Do not "fix" them, and do not copy them anywhere else:
//  1. The ban for this battle. "It should always be able to call its ban for this battle... im certain on the buff
//     for this specific battle." The house calls its arrière-ban in every place whatever its purse holds: it pays
//     what it can and the rest is waived (arriere.js houseBan `waived`). The men are real and go home after.
//  2. The truce of honour. "Maybe nobody new will attack them for like 5 minutes after the battle so they have time
//     to get their units back. so a minor cheat, but also this is like an honor thing in the realm." The player gets
//     the same by the same rule.
import { splitName } from './names.js';
import { FACTIONS, headcount, mergeInto, unit, armyCapOf } from './world.js';
import { CROWN_T, claimOf, claimShows, deedOf, deedDone, pressed } from './crown.js';
import { houseBan, banState, banPer, rankOf, unmarched, ARRIERE } from './arriere.js';
import { menOf } from './warbook.js';
import { musterRows, musterPlan } from './muster.js';

const ENGINES = new Set(['ram', 'ladder', 'mangonel', 'trebuchet']);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const mins = s => Math.max(1, Math.ceil(s / 60));
const T = () => CROWN_T.trial;

// ---- the truce of honour ----

// Whether `side` stands under the truce of honour: nobody new moves against it.
export const honoured = (w, side) => !!w.honour && w.time < w.honour.until && w.honour.sides.includes(side);
export const honourLeft = w => Math.max(0, (w.honour?.until ?? 0) - w.time);

// ---- who would come ----

// Your total force, counted once, when the challenge is accepted: what a muster to `dest` could call now, and never
// less than every man you have under arms (so calling your men before you ask does not shrink what they come with).
export function yourMuster(w, dest) {
  const rows = musterRows(w, dest?.town && dest.owner === 0 ? dest : w.home);
  return Math.max(rows.filter(r => r.ok).reduce((n, r) => n + r.men, 0), menOf(w, 0));
}
// About how long a full muster to `dest` would take, in seconds.
const musterTime = (w, dest) => {
  const d = dest?.town && dest.owner === 0 ? dest : w.home, rows = musterRows(w, d);
  return musterPlan(w, d, new Set(rows.filter(r => r.ok).map(r => r.key))).eta || 0;
};

// The field: open ground on the road between its seat and your nearest place.
export function fieldBetween(w, h) {
  const H = FACTIONS[h], mine = w.pois.filter(p => p.owner === 0 && p.kind !== 'camp'), theirs = w.pois.filter(p => p.owner === h && p.kind !== 'camp');
  if (!mine.length || !theirs.length) return null;
  const seat = H.seat?.owner === h ? H.seat : theirs[0];
  const near = [...mine].sort((a, b) => dist(a, seat) - dist(b, seat))[0];
  const road = [seat, ...w.route(seat, near).path];
  if (road.length < 2) return null;
  const legs = road.slice(1).map((b, i) => ({ a: road[i], b, len: dist(road[i], b) }));
  const half = legs.reduce((n, l) => n + l.len, 0) / 2;
  // (the middle of the road leg nearest its halfway point that is long enough to be open ground)
  let along = 0, best = null;
  for (const l of legs) {
    const off = Math.abs(along + l.len / 2 - half) + (l.len < 80 ? 1e4 : 0);
    if (!best || off < best.off) best = { l, off };
    along += l.len;
  }
  const { a, b } = best.l;
  return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, name: `the field between ${a.name} and ${b.name}`, trialField: true, near: near.id };
}

const fieldArmies = (w, h) => w.armies.filter(a => a.side === h && !a.gone && !a.wagon && !a.halted && a.units.length);

// Who the house brings: its field armies, its ban in every place not already out, and at least half of every
// garrison; short of `target` men, more from each garrison, never more than the cap of any. Within one army's size.
export function trialPlan(w, h, target) {
  const H = FACTIONS[h], t = T();
  const places = w.pois.filter(p => p.owner === h && !p.town && !p.falling && p.garrison.length).map(p => {
    const c = headcount(p.garrison.filter(u => !ENGINES.has(u.key)));
    const most = Math.floor(c * t.most);
    return { p, c, take: Math.min(Math.ceil(c * t.half), most), most };
  }).filter(x => x.most > 0);
  const armies = fieldArmies(w, h);
  const away = armies.reduce((n, a) => n + headcount(a.units), 0);
  const held = w.pois.filter(p => p.owner === h && p.kind !== 'camp' && !p.falling);
  let ban = banPer(w, h, rankOf(held.length)) * held.filter(p => banState(w, p).is !== 'out').length;
  const cap = armyCapOf(w, h, 'Duke');
  let garrisons = places.reduce((n, x) => n + x.take, 0);
  let extra = Math.max(0, Math.min(target - (away + ban + garrisons), places.reduce((n, x) => n + x.most - x.take, 0), cap - (away + ban + garrisons)));
  const spare = places.reduce((n, x) => n + x.most - x.take, 0);
  if (extra > 0) {
    let left = extra;
    for (const x of places) { const k = Math.min(x.most - x.take, Math.floor(extra * (x.most - x.take) / spare)); x.take += k; left -= k; }
    for (const x of places) while (left > 0 && x.take < x.most) { x.take++; left--; }
  }
  garrisons = places.reduce((n, x) => n + x.take, 0);
  ban = Math.max(0, Math.min(ban, cap - away - garrisons));
  return { h, H, places, armies, away, ban, garrisons, target, total: away + ban + garrisons };
}

// ---- asking ----

// Whether you may ask house h to meet you in the field now: { ok, why }.
export function trialOffer(w, h) {
  const no = why => ({ ok: false, why });
  if (w.crowned || w.part === 2 || !claimShows(w)) return no('From the rank of Duke');
  if (pressed(w)) return no('Your claim is pressed: they are in the league against you');
  const c = claimOf(w, h);
  if (c.done) return no('Their deed is done');
  if (deedOf(w, h) !== 'host') return no('That is not what they ask');
  if (w.trial) return no(w.trial.h === h ? 'The field is set' : `${FACTIONS[w.trial.h]?.short || 'Another house'} has the field first`);
  if (w.atWar(0, h)) return no('Make peace first: no war may stand between you');
  if (c.rest > w.time) return no(`They will not hear of it for ${mins(c.rest - w.time)} min`);
  if (!fieldBetween(w, h)) return no('No road lies between you');
  return { ok: true, why: '' };
}

// The card that asks you to confirm it, with why you would choose it said in the rules' own terms.
export function trialCard(w, h) {
  const H = FACTIONS[h], field = fieldBetween(w, h), t = T();
  const muster = yourMuster(w, w.byId[field?.near]), plan = trialPlan(w, h, Math.floor(muster * t.floor));
  return { kind: 'confirm', title: `Meet ${H.lord} in the field?`,
    text: `${H.lord} will come with all their strength as one host, about ${plan.total} men: every army in the field, the ban of every place, and half or more of every garrison. You bring what you choose (your whole force is about ${muster}). Be at ${field.name} within ${mins(t.gather)} minutes${musterTime(w, w.byId[field.near]) > t.gather * 0.6 ? `. A full muster now would take about ${mins(musterTime(w, w.byId[field.near]))} minutes: call your men first` : ''}.\n\nWin, and ${H.name} backs your claim and thinks better of you. It is one battle against their whole strength at once; their lands and the rest of their people are left whole, so they send fewer die-hards than a house beaten into it by war. No war is declared, no grudge is kept for the dead, and no other house learns to fear you.\n\nDo not come, or lose, and they will not hear of it again for ${mins(t.rest)} minutes. The realm will honour the day: none will move against either of you for ${mins(t.truce)} minutes after.`,
    yes: 'Meet them', no: 'Not yet', run: () => acceptTrial(w, h) };
}

// Takes `n` men of a garrison, from every company in its turn (engines stay).
function draw(garrison, n) {
  const out = [], foot = garrison.filter(u => !ENGINES.has(u.key) && u.count > 0), all = headcount(foot);
  let left = Math.min(n, all);
  const took = new Map(), take = (u, k) => { if (k > 0) { u.count -= k; left -= k; took.set(u, (took.get(u) || 0) + k); } };
  foot.forEach((u, i) => take(u, Math.min(u.count, left, i === foot.length - 1 ? left : Math.round(n * u.count / all))));
  for (const u of foot) take(u, Math.min(u.count, left));
  for (const [u, k] of took) { const part = { ...u, count: k }; splitName(u, part); out.push(part); }
  for (let i = garrison.length - 1; i >= 0; i--) if (!(garrison[i].count > 0)) garrison.splice(i, 1);
  return out;
}

// The house takes the field: its garrisons' share and its ban muster at its place nearest the field and march there,
// and its armies already out march to join them.
export function acceptTrial(w, h) {
  const can = trialOffer(w, h);
  if (!can.ok) return can;
  const H = FACTIONS[h], t = T(), field = fieldBetween(w, h);
  const muster = yourMuster(w, w.byId[field.near]), plan = trialPlan(w, h, Math.floor(muster * t.floor));
  const S = w.pois.filter(p => p.owner === h).sort((a, b) => dist(a, field) - dist(b, field))[0];
  for (const a of plan.armies) if (a.siege) w.liftSiege(a, w.byId[a.siege.p]);
  const units = [];
  for (const x of plan.places) mergeInto(units, draw(x.p.garrison, x.take));
  // (the creator's exception for this battle: the ban whatever the purse holds)
  const called = houseBan(w, H, plan.ban, null, S, { waived: true }).reduce((n, c) => n + c.n, 0);
  if (called) mergeInto(units, [{ ...unit(ARRIERE.key, called, `${H.short} arrière-ban`), until: unmarched(w), trialLevy: true }]);
  const host = w.spawnArmy(h, units, S, `${H.short}'s trial host`, 'march');
  Object.assign(host, { trial: true, at: null, path: [field], target: field });
  for (const a of plan.armies) Object.assign(a, { toTrial: host.id, at: null, path: [field], target: field, retreating: false, joins: null, wing: null, meets: null, chasing: null });
  if (H.ai) H.ai.plan = H.ai.meet = H.ai.wing = H.ai.joins = null;
  const men = headcount(units) + plan.armies.reduce((n, a) => n + headcount(a.units), 0);
  w.trial = { h, field, due: Math.round(w.time + t.gather), start: w.time, host: host.id, men, target: plan.target, muster };
  w.meet(h);
  w.log(`${H.lord} takes the field: about ${men} men to ${field.name}, in ${mins(t.gather)} minutes.`, 1);
  w.chron(`You challenged ${H.name} to meet you in the field; they came out ${men} strong.`);
  w.hooks.sound?.('warcry'); // audio
  w.hooks.herald?.({ house: H, title: `${H.lord} will meet you`, text: `“Then come, and bring what you have.” ${men} men march to ${field.name}. Be there within ${mins(t.gather)} minutes.` });
  return { ok: true, text: `${H.name} takes the field with ${men} men.` };
}

// ---- the day ----

export const trialHost = w => (w.trial ? w.armies.find(a => a.id === w.trial.host && !a.gone) || null : null);
const yours = (w, f) => w.armies.filter(a => a.side === 0 && !a.gone && !a.wagon && !a.retreating && a.units.length && dist(a, f) <= T().near);

// An army come to the field: it stands there. (It is off every road: it sets out again by way of the nearest place.)
export function atField(w, a, field) {
  a.at = null;
  a.path = [];
  a.last = w.pois.filter(p => p.kind !== 'camp').reduce((b, p) => (dist(p, field) < dist(b, field) ? p : b));
}

// Their armies and levies go home: nothing of the trial is left in the field. `after`: the levies serve this much longer.
function sendHome(w, h, after) {
  const mark = u => { if (u.trialLevy) u.until = Math.round(w.time + after); };
  for (const a of [...w.armies]) {
    if (a.gone || a.side !== h || a.wagon) continue;
    a.units.forEach(mark);
    if (a.trial || a.toTrial !== undefined) {
      delete a.trial;
      delete a.toTrial;
      a.halted = false;
      a.path = [];
      w.retreat(a);
    }
  }
  for (const p of w.pois) p.garrison?.forEach(mark);
}

// The trial is over without a battle: refused (you did not come, or broke the peace of it), or void.
function callOff(w, how, why = '') {
  const S = w.trial, H = FACTIONS[S.h], t = T();
  w.trial = null;
  sendHome(w, S.h, t.truce);
  if (how === 'void') {
    w.log(`The trial of arms with ${H.name} is off${why ? `: ${why}` : ''}.`, 1);
    return;
  }
  const c = claimOf(w, S.h);
  c.rest = Math.round(w.time + t.rest);
  w.dip[S.h].opinion += t.refused;
  w.log(`${H.lord} waited at the field and you did not come.`, 1);
  w.chron(`You did not come to meet ${H.name} in the field.`);
  w.hooks.herald?.({ house: H, title: `${H.lord} goes home`, text: `You did not come to the field. They think the less of you, and will not hear of it again for ${mins(t.rest)} minutes.` });
}

// Both are there: your columns at the field fight as one army, as far as one army holds.
function giveBattle(w) {
  const S = w.trial, host = trialHost(w);
  const mine = yours(w, S.field).sort((a, b) => headcount(b.units) - headcount(a.units));
  const lead = mine[0];
  for (const o of mine.slice(1)) w.join(lead, o, true);
  for (const a of [lead, host]) Object.assign(a, { path: [], halted: false });
  S.fighting = true;
  w.ask({ kind: 'field', army: lead, enemy: host, trial: S.h });
}

// The battle is settled (World.settle): `won`, by you.
export function trialFought(w, enc, won) {
  const S = w.trial, h = enc.trial, H = FACTIONS[h], d = w.dip[h], t = T();
  w.honour = { sides: [0, h], until: w.time + t.truce };
  // (grudges the battle raised are struck out a moment later too, once its captains are counted: tickTrial)
  w.trial = { h, start: S?.start ?? w.time, over: true, until: w.time + 3 };
  sendHome(w, h, t.truce);
  forgive(w, h, w.trial.start);
  const honour = `The realm honours the day: none will move against either of you for ${mins(t.truce)} minutes.`;
  if (won) {
    deedDone(w, h, 'deed', { respect: true });
    d.opinion = Math.min(100, d.opinion + t.respect);
    w.chron(`You met ${H.name} in the field and beat them, as ${H.lord} asked.`, { battle: true });
    w.hooks.herald?.({ house: H, title: `${H.lord} yields the day`, text: `“A better soldier. I'll follow.” ${H.name} will back your claim when you press it. ${honour}` });
  } else {
    claimOf(w, h).rest = Math.round(w.time + t.rest);
    w.chron(`${H.name} beat you in the field, and the realm heard of it.`, { battle: true });
    w.hooks.herald?.({ house: H, title: `${H.lord} holds the field`, text: `The realm hears of it. You may ask again in ${mins(t.rest)} minutes. ${honour}` });
  }
}
// No grudge for the dead of a trial.
function forgive(w, h, since) {
  const H = FACTIONS[h];
  if (H.grudges) H.grudges = H.grudges.filter(g => (g.by ?? 0) !== 0 || g.at < Math.floor(since));
}

// Called off by your own hand: pressing your claim ends a trial still set.
export function trialOff(w, why) { if (w.trial && !w.trial.over) callOff(w, 'void', why); }

export function tickTrial(w) {
  if (w.honour && w.time >= w.honour.until) w.honour = null;
  const S = w.trial;
  if (!S) return;
  if (S.over) {
    forgive(w, S.h, S.start);
    if (w.time >= S.until) w.trial = null;
    return;
  }
  if (w.encounter) return;
  const H = FACTIONS[S.h], host = trialHost(w);
  if (!H.alive || w.crowned) return callOff(w, 'void');
  if (w.atWar(0, S.h)) return callOff(w, 'refused');
  if (!host || host.retreating) return callOff(w, 'void', 'their host was broken on the road');
  S.fighting = false;
  // Their armies fall in as they reach the host; the host keeps to the field.
  for (const a of [...w.armies]) {
    if (a.gone || a.toTrial !== host.id) continue;
    if (dist(a, host) <= T().near) {
      if (headcount(host.units) + headcount(a.units) > armyCapOf(w, S.h, 'Duke')) continue;
      mergeInto(host.units, a.units);
      host.food = (host.food || 0) + (a.food || 0);
      w.removeArmy(a);
    } else if (!a.path.length && !a.halted) Object.assign(a, { path: [S.field], at: null, retreating: false });
  }
  const there = dist(host, S.field) <= T().near;
  if (!there && !host.path.length && !host.halted) Object.assign(host, { path: [S.field], target: S.field, at: null });
  const mine = yours(w, S.field);
  S.ready = there && mine.length > 0;
  // At the appointed time; or sooner, if you say so once both are there.
  if (S.ready && (S.go || w.time >= S.due)) return giveBattle(w);
  S.go = false;
  if (w.time >= S.due && !mine.length) return callOff(w, 'refused');
}

// The line about a trial still set, for the goals, Needs you and the map marker.
export function trialLine(w) {
  const S = w.trial;
  if (!S || S.over) return null;
  const H = FACTIONS[S.h], left = S.due - w.time;
  return { H, field: S.field, ready: !!S.ready, men: S.men, left, text: `Trial of arms with ${H.short}: about ${S.men} men, ${left > 0 ? `at the field in ${mins(left)} min` : 'at the field now'}` };
}
