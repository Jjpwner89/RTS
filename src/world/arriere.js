import { selective, operation, operationBudget, budgetFor, operationSpare, operationTake, setOperation, operationSources, unassignedNeed, raiseForOperation, releaseUnassigned } from './mobilization.js';
// The arrière-ban (ruling, 2026-11-21): from the rank of Lord, every place you hold calls up
// men from its countryside, beyond its village people, so no villager is taken. Gold to call
// them, food to keep them (they eat like any army, supply.js EAT, and are fed in your own
// lands), and home they go after ten minutes. Mass, not quality: spears, no armour, quick
// to break. Each unit carries the time it goes home (u.until, r.until in a village) and the
// place whose countryside it is (src), through joins, garrisons, fights and saves. The houses
// raise them on the same rules (houseBan, houseCall, and the league's levy, diplomacy.js).
// Each place keeps its own ban (specs/MUSTER.md): p.banState = { until, rest }. A call leaves
// the places it does not call ready. A man's term begins when his host marches, not when he is
// called (2026-11-28: waiting at the muster does not use up the ban, though he is off his fields
// from the call): until then his u.until is UNMARCHED plus the time he was called. He then serves
// `serve` seconds and goes home, and the place rests `rest` seconds. A host that never marches
// starts its men's term `stand` seconds after the call, so a ban can't be kept as a free garrison.
// Sworn houses' men carry the same term (world/muster.js).
import { FACTIONS, power, headcount, unit, mergeInto, roughly, armyCapOf } from './world.js';
import { chartered } from './charters.js';
import { EAT, capacity, takeFood } from './supply.js';
import { takeRoster, returnToRoster, fromReg, armedIn } from './ban.js';
import { callHeard } from './threat.js';
import { stewardSpare } from './holdings.js';
import { wageBill } from './companies.js';
import { hallN } from './honours.js';

export const ARRIERE = { per: { Lord: 30, Count: 45, Duke: 60, King: 60 }, gold: 3, serve: 800, rest: 300, stand: 1200, key: 'militia' };
export const UNMARCHED = 1e9;
export const waiting = u => u.until >= UNMARCHED;   // called, and his term not yet begun
export const unmarched = w => UNMARCHED + w.time;   // the until of a man called now
// What a place of `side` sends at its rank, and how long they serve: a marcher lord's more, and longer (charters.js).
export const banPer = (w, side, rank) => (ARRIERE.per[rank] ? ARRIERE.per[rank] + (chartered(w, side, 'marcher')?.men || 0) : 0);
export const banServe = (w, side) => ARRIERE.serve + (chartered(w, side, 'marcher')?.serve || 0);
export const isLevy = u => !!u.until;
const isBan = u => !!u.until && u.sworn === undefined;   // (a sworn house's men go home by their own road, world/muster.js tickSworn)
const due = w => u => isBan(u) && u.until <= w.time;
const mins = s => Math.max(1, Math.ceil(s / 60));

// The places that answer: every place you hold, a vassal's too, that is not fighting.
const answering = w => w.pois.filter(p => p.owner === 0 && p.kind !== 'camp' && !p.town?.hostile && !p.town?.underAttack && !p.town?.revolt);

// A place's ban: 'out' (its men serve: secs until they go home), 'resting' (secs until it
// answers again) or 'ready'. `waiting`: its men are called and their term has not begun.
export function banState(w, p) {
  const S = p.banState;
  if (S?.until >= UNMARCHED) return { is: 'out', waiting: true, secs: Infinity };
  if (S?.until > w.time) return { is: 'out', secs: S.until - w.time };
  if (S?.rest > w.time) return { is: 'resting', secs: S.rest - w.time };
  return { is: 'ready', secs: 0 };
}
const setOut = (p, until) => { p.banState = { until, rest: until + ARRIERE.rest }; };

// A called man's term begins: he serves from now, and his place's ban with him.
export function startTerm(w, u) {
  if (!waiting(u)) return;
  const p = w.byId[u.src];
  u.until = w.time + banServe(w, u.sworn ?? p?.owner ?? 0);
  if (u.sworn === undefined && p?.banState && u.until < p.banState.until) setOut(p, u.until);
}
// Has this man's host marched since he was called?
const hostMarched = (w, u) => u.hostId !== undefined && w.hosts?.find(H => H.id === u.hostId)?.marchedAt >= u.until - UNMARCHED;
// Men reaching a muster or its stage: only those whose host has marched on without them start their term.
export function banArrived(w, units) {
  for (const u of units) if (waiting(u) && hostMarched(w, u)) startTerm(w, u);
}
// An army on the march: not a column on its way to a muster or home, nor a house's column of men between its places.
const marching = a => !a.gone && !a.wagon && a.path.length > 0 && (a.side === 0 ? !a.musterFor && !a.parted : a.mode !== 'column');
// Every unit and village regiment in the world that carries a term.
function* called(w) {
  for (const a of w.armies) if (!a.gone && !a.wagon) for (const u of [...a.units, ...(a.wounded || [])]) if (u.until) yield u;
  for (const p of w.pois) {
    for (const u of p.garrison || []) if (u.until) yield u;
    if (p.town && !p.town.hostile) for (const r of p.town.garrison()) if (r.until) yield r;
  }
}
// Starts the terms that are due to start: men on the march, the rest of a host that has marched, and any who have
// stood `stand` seconds since their call. A place whose waiting men are all gone (killed before they marched) rests.
export function tickTerms(w) {
  for (const a of w.armies) {
    if (!marching(a)) continue;
    for (const u of [...a.units, ...(a.wounded || [])]) startTerm(w, u);
    if (a.side === 0) for (const H of w.hosts || []) if (a.units.some(u => u.hostId === H.id)) H.marchedAt = w.time;
  }
  const columns = new Set(w.armies.filter(a => !a.gone && a.musterFor).flatMap(a => [...a.units, ...(a.wounded || [])]));
  const out = new Set();
  for (const u of called(w)) {
    if (!waiting(u)) continue;
    if (w.time - (u.until - UNMARCHED) >= ARRIERE.stand || (!columns.has(u) && hostMarched(w, u))) startTerm(w, u);
    else if (u.sworn === undefined) out.add(u.src);
  }
  // (not while men are in a fight and out of sight)
  if (w.encounter || w.pois.some(p => p.town && (p.town.underAttack || p.town.hostile))) return;
  for (const p of w.pois) if (p.banState?.until >= UNMARCHED && !out.has(p.id)) setOut(p, w.time);
}

// Who would come and what it costs, without moving anyone: every place that answers and is
// ready, or of those only the ones in `only` (places).
export function arrierePlan(w, dest, only = null) {
  const per = banPer(w, 0, w.rank), all = answering(w);
  const places = all.filter(p => banState(w, p).is === 'ready' && (!only || only.includes(p)));
  const men = per * places.length;
  const armed = places.reduce((n, p) => n + Math.min(per, armedIn(p)), 0);
  const plan = { dest, per, all, places, men, armed, gold: men * ARRIERE.gold, food: Math.round(men * EAT * 60), mins: banServe(w, 0) / 60, ok: true, why: '' };
  const soonest = is => Math.min(...all.map(p => banState(w, p)).filter(s => s.is === is).map(s => s.secs));
  if (!per) Object.assign(plan, { ok: false, why: 'From the rank of Lord' });
  else if (!dest || dest.owner !== 0) Object.assign(plan, { ok: false, why: 'Call them to a place of yours' });
  else if (!all.length) Object.assign(plan, { ok: false, why: 'No place of yours can answer' });
  else if (!men) {
    const out = soonest('out'), rest = soonest('resting');
    Object.assign(plan, { ok: false, why: Number.isFinite(out) ? `The arrière-ban is out: home in ${mins(out)} min`
      : all.some(p => banState(w, p).waiting) ? 'The arrière-ban is out: its term begins when it marches'
      : Number.isFinite(rest) ? `The countryside is back at its fields: again in ${mins(rest)} min` : 'No place of yours can answer' });
  } else if (FACTIONS[0].gold < plan.gold) Object.assign(plan, { ok: false, why: `Needs ${plan.gold} gold` });
  return plan;
}

// Where the arrière-ban gathers when you don't pick a place (Orchestrator, 2026-11-21: not
// always at your seat): the place of yours nearest your biggest army in the field; with none
// out, the one nearest an enemy, place or army; at peace, your seat.
const isLevyHost = a => a.units.length > 0 && a.units.every(isLevy);   // the arrière-ban itself on its way
export function musterPlace(w) {
  const mine = w.pois.filter(p => p.owner === 0 && p.kind !== 'camp' && !p.town?.hostile && !p.town?.underAttack && !p.town?.revolt);
  if (!mine.length) return w.home;
  const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), nearest = to => mine.reduce((b, p) => (d(p, to) < d(b, to) ? p : b));
  const army = w.armies.filter(a => a.side === 0 && !a.gone && !a.wagon && !a.musterFor && !a.parted && !isLevyHost(a)).sort((a, b) => headcount(b.units) - headcount(a.units))[0];
  if (army) return nearest(army);
  // Outlaws are not a front.
  const foe = s => s !== null && s !== 0 && s !== w.bandits && w.atWar(0, s);
  const foes = [...w.pois.filter(p => foe(p.owner) && p.kind !== 'camp'), ...w.armies.filter(a => !a.gone && !a.wagon && foe(a.side))];
  if (!foes.length) return w.home?.owner === 0 ? w.home : mine[0];
  let best = mine[0], bd = Infinity;
  for (const p of mine) for (const q of foes) if (d(p, q) < bd) { bd = d(p, q); best = p; }
  return best;
}

// One place's call, for your host (world/muster.js): its men go straight in if the host gathers
// there, else march for `to` by friendly roads as a column. Returns how many.
export function banColumn(w, p, n, to, hostId) {
  setOut(p, unmarched(w));
  const units = banUnits(w, p, n, `Arrière-ban of ${p.name}`, p.banState.until).map(u => ({ ...u, hostId }));
  const men = headcount(units);
  if (p === to) { home(w, p, units); return men; }
  const a = w.spawnArmy(0, units, p, `Arrière-ban of ${p.name}`);
  if (hostId !== undefined && hostId !== null) a.column = true;
  // Their carts are loaded from the place's stores, as far as they go; a vassal's feeds its own.
  if (p.town) a.food = takeFood(p.town, capacity(a));
  a.musterFor = hostId;
  if (!w.order(a, to, w.friendlyRoad())) { console.warn(`[muster] no road from ${p.name} to ${to.name}: its levies wait at home`); a.musterFor = null; w.waitAt(a, p); }
  return men;
}

// Send your levies of these places home now (or, `units` given, just those): they go as when
// their time is up (an armed man back into his roster), and the place's rest starts now. Men
// in a village under attack go when the fight is over.
export function sendBanHome(w, places, units = null) {
  const from = new Set(places.map(p => p.id));
  const theirs = u => u.until && from.has(u.src) && (!units || units.includes(u));
  for (const u of yourLevies(w)) if (theirs(u)) u.until = w.time;
  for (const p of places) if (!units || !yourLevies(w).some(u => u.src === p.id && u.until > w.time)) p.banState = { until: w.time, rest: w.time + ARRIERE.rest };
  tickArriere(w, true);
}
// Every unit and village regiment of yours that serves in the arrière-ban.
export function yourLevies(w) {
  const out = [];
  for (const a of w.armies) if (!a.gone && a.side === 0 && !a.wagon) out.push(...a.units.filter(isBan), ...(a.wounded || []).filter(isBan));
  for (const p of w.pois) {
    if (p.owner === 0) out.push(...(p.garrison || []).filter(isBan));
    if (p.town && !p.town.hostile) out.push(...p.town.garrison().filter(isBan));
  }
  return out;
}

// The men a place sends at a call: its armed roster first (world/ban.js), the best kit first, then plain
// militia to make up `n`. The armed ones carry their place, and go back into its roster when their time is up.
function banUnits(w, p, n, name, until) {
  const armed = takeRoster(p, n, until).map(u => ({ ...u, src: p.id })), fill = n - armed.reduce((k, u) => k + u.count, 0);
  const units = fill > 0 ? [...armed, { ...unit(ARRIERE.key, fill, name), until, src: p.id }] : armed;
  const xp = hallN(w, p, 'blooded', 0);   // (Blooded at home: honours.js)
  return xp ? units.map(u => ({ ...u, xp: Math.max(u.xp || 0, xp) })) : units;
}

// Levies into a place: into its village, or its garrison if nobody of yours runs it.
function home(w, p, units) {
  if (p.town) p.town.addTroops(units, 0);
  else for (const u of units) p.garrison.push(u);
}

// A rank by places held, the same for you (World.rank) and for a house.
export const rankOf = n => (n >= 11 ? 'Duke' : n >= 5 ? 'Count' : n >= 2 ? 'Lord' : 'Reeve');

// A great house's own arrière-ban, on your rules: from each of its places whose ban is ready,
// the nearest `to` first, its rank's men, as many as its purse pays for at 3 gold a man and
// the host has room for (whole places, as yours are called: only a first call, with none of its
// ban out, may take part of one, so a house short of gold doesn't dribble them out a handful at
// a time); their carts loaded from its stores as far as they go. Their term
// waits for their march, as yours does; `from` (the league's host, which says when it marches)
// fixes when the places' ban is taken to start.
// Takes the gold and food; returns who comes: [{ p, n }].
const holdings = (w, h) => w.pois.filter(p => p.owner === h.index && p.kind !== 'camp' && !p.falling);
export const banCost = (w, h) => {
  const n = holdings(w, h).length;
  return banPer(w, h.index, rankOf(n)) * n * ARRIERE.gold;
};
// `waived`: THE ONE DELIBERATE EXCEPTION to the price of a ban, for the trial of arms only (trial.js; cleared by the
// creator 2026-11-28: "it should always be able to call its ban for this battle"). Every place not already out
// answers, resting or not, whatever the purse holds: the house pays what it can and the rest is waived. Do not copy
// this anywhere else.
export function houseBan(w, h, room, from = null, to = null, { waived = false, powerBudget = Infinity, sources = null } = {}) {
  const places = holdings(w, h), per = banPer(w, h.index, rankOf(places.length)), serve = banServe(w, h.index);
  const ready = places.filter(p => (!sources||sources.includes(p.id)) && (waived ? banState(w,p).is!=='out':banState(w,p).is==='ready'));
  if (to) ready.sort((p, q) => Math.hypot(p.x - to.x, p.z - to.z) - Math.hypot(q.x - to.x, q.z - to.z));
  // (a call leaves a minute's wages in the purse)
  const purse = Math.max(0, h.gold - wageBill(w, h.index));
  let left = Math.max(0, Math.min(Math.floor(room), waived ? Infinity : Math.floor(purse / ARRIERE.gold)));
  const called = [], out = places.some(p => banState(w, p).is === 'out');
  for (const p of ready) {
    let n = Math.min(per,left);
    if(Number.isFinite(powerBudget)){
      if(powerBudget<=0)break;
      for(let k=1;k<=n;k++)if(power(previewBan(w,p,k))>=powerBudget){n=k;break;}
    }
    if (n <= 0 || (!waived && n < per && (out || called.length))) break;
    left -= n;
    if(Number.isFinite(powerBudget))powerBudget-=power(previewBan(w,p,n));
    called.push({ p, n });
    setOut(p, from === null ? unmarched(w) : from + serve);
  }
  const men = called.reduce((k, c) => k + c.n, 0);
  if (!men) return [];
  h.gold -= waived ? Math.min(purse, men * ARRIERE.gold) : men * ARRIERE.gold;
  let food = men * EAT * serve;
  // (only what leaves each place's people their year, holdings.js stewardSpare)
  for (const { p } of called) {
    let spare = p.eco?.stock ? stewardSpare(p.eco) : 0;
    for (const g of ['bread', 'food']) {
      const st = p.eco?.stock, k = st ? Math.min(food, spare, st[g] || 0) : 0;
      if (k) { st[g] -= k; food -= k; spare -= k; }
    }
  }
  return called;
}

// A house calls its arrière-ban as you call yours (Orchestrator, 2026-11-22): when its host
// gathers, to the muster place, or when a foe's host comes near, to the place it threatens
// (answer: to meet a threat, not to make one: threat.js callHeard).
// houseBan takes the gold and food; each place's men march to `dest` as a column and join
// its garrison there (a place with no road keeps its own at home); they go home when their
// time is up (tickArriere). As many as a host of its rank holds, less what stands at `dest`
// and what is already marching there.
export function houseCall(w, h, dest, answer = false) {
  const bound = w.armies.filter(a => a.side === h.index && !a.gone && a.target === dest).reduce((n, a) => n + headcount(a.units.filter(isLevy)), 0);
  const room = armyCapOf(w, h.index, rankOf(holdings(w, h).length)) - headcount(dest.garrison) - bound;
  const budget=selective()?operationBudget(w,h):null;
  if(selective()&&(!budget||budget.at!==dest||unassignedNeed(w,h)<=0))return 0;
  const called=houseBan(w,h,selective()?Math.min(room,budget.freeMen):room,null,dest,selective()?{powerBudget:unassignedNeed(w,h),sources:budget.sources}:{});
  const men = called.reduce((k, c) => k + c.n, 0);
  if (!men) return 0;
  for (const { p, n } of called) {
    const units = banUnits(w, p, n, `${h.short} arrière-ban`, p.banState.until);
    const stay = at => { banArrived(w, units); mergeInto(at.garrison, units.map(unmarked)); };
    if (p === dest) { stay(p); continue; }
    const col = w.spawnArmy(h.index, units, p, `${h.short} arrière-ban`, 'column');
    if (!w.order(col, dest, w.roadOf(h.index))) { w.removeArmy(col); stay(p); }   // (not through a foe's or a free place, which would stop it)
  }
  // News to its neighbours and foes, you among them (threat.js); otherwise word only if you know it.
  if (!callHeard(w, h.index, dest, { kind: 'arriere', answer, men }) && (dest.visible || w.knows(h.index))) w.log(`${h.name} calls its arrière-ban to ${dest.name}: about ${roughly(men)} men of the countryside.`, 2);
  return men;
}
// A house's levies in a garrison need no note of their place once their time has started (it
// never sends them home early), so they fall in with their like.
export const unmarked = u => { if (waiting(u)) return u; const { src, ...rest } = u; return rest; };   // (a man whose term waits keeps his place's mark till it starts)

// Every five seconds: levies whose time is up go home, from armies, garrisons and villages
// (`sent`: you have just sent them). A village under attack keeps its levies until the fight is over.
export function tickArriere(w, sent = false) {
  tickTerms(w);
  const gone = due(w);
  let n = 0;
  for (const a of [...w.armies]) {
    if (a.gone || a.wagon || !a.units.some(gone)) continue;
    const left = headcount(a.units.filter(gone));
    for (const u of a.units) if (gone(u)) returnToRoster(w, u);
    a.units = a.units.filter(u => !gone(u));
    a.wounded = (a.wounded || []).filter(u => !gone(u));
    if (a.side === 0) n += left;
    if (!a.units.length) w.removeArmy(a);
  }
  for (const p of w.pois) {
    if (p.garrison?.some(gone)) { if (p.owner === 0) n += headcount(p.garrison.filter(gone)); for (const u of p.garrison) if (gone(u)) returnToRoster(w, u); p.garrison = p.garrison.filter(u => !gone(u)); }
    const t = p.town;
    if (!t || t.underAttack || t.hostile) continue;
    for (const r of t.garrison()) if (gone(r)) { n += r.alive ?? 0; returnToRoster(w, fromReg(r)); if (!t.disband(r, true)) t.battle.disband(r); }   // (an armed man's kit stays with the ban, world/ban.js)
    // Levies in a village eat from its stores, as they would from their carts (a village feeds
    // only its own people). With nothing to spare, a regiment of them goes home hungry.
    const ls = t.garrison().filter(isBan);
    if (!ls.length) { t.levyMeal = 0; continue; }
    t.levyMeal = (t.levyMeal || 0) + ls.reduce((k, r) => k + r.alive, 0) * EAT * 5;
    t.levyMeal -= takeFood(t, Math.floor(t.levyMeal));
    if (t.levyMeal > 10) {
      const r = ls.sort((a, b) => a.alive - b.alive)[0];
      w.log(`${p.name} has no food to spare for the arrière-ban: ${r.alive} men go home hungry.`, 1);
      returnToRoster(w, fromReg(r));
      const src = r.src ?? p.id, theirs = r.sworn === undefined;
      if (!t.disband(r, true)) t.battle.disband(r);
      t.levyMeal = 0;
      // The last of a place's ban home: it rests from now, as when you send them (the Muster said "Out" for minutes more).
      if (theirs && w.byId[src]?.banState && !yourLevies(w).some(u => u.src === src && u.sworn === undefined && u.until > w.time)) w.byId[src].banState = { until: w.time, rest: w.time + ARRIERE.rest };
    }
  }
  if (n) w.log(sent ? `You send the arrière-ban home: ${n} men go back to their fields.` : `The arrière-ban has served its time: ${n} men go home to their fields.`, sent ? 0 : 1);
}

export function previewBan(w,p,n){
  const copy={...p,ban:p.ban?{...p.ban,units:(p.ban.units||[]).map(u=>({...u}))}:undefined};
  return banUnits(w,copy,n,'Preview',0);
}
