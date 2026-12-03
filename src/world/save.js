// Saving and loading a campaign. The map itself comes back from its seed; what is saved
// is everything that has happened since: who holds what, the armies on the roads, the
// houses' gold, moods and plans, and each of your villages as it stands (buildings,
// goods, people, regiments and walls). A save is made only between fights, so no battle
// is ever half-saved. One slot, kept in the browser, and a second for test campaigns
// (testsaves.js), so trying one never overwrites the real campaign.
import { joinHomeland } from './homeland.js';
import { tidyRiders } from './captains.js';
import { World, FACTIONS, formHouseRegiments } from './world.js';
import { attachFolk } from './folk.js';
import { prepareAshfordOpening } from './herotraining.js';
import { restoreWorks } from './works.js';
import { relayOld } from './places.js';
import { cancelOrder } from './supply.js';
import { restoreRoadMarch } from './roadmarch.js';
import { restoreHideout } from './outlaws.js';
import { vassalOf } from './vassals.js';
import { adoptWars } from './warbook.js';
import { settleOpinion } from './opinion.js';
import { BUILDINGS, restoreDrill, plainLevy, setWinter, winterFromUrl, marks, startOff, GOODS } from '../economy.js';

import { KEY, TEST_KEY, VERSION, store, inspect, migrate, keepStorage } from './saveslots.js';
export { TEST_KEY };
const keyOf = test => (test ? TEST_KEY : KEY);

// ---- what can be saved ----

export function canSave(w, { busy = false } = {}) {
  if (w.winner !== null) return { ok: false, reason: 'The campaign is over' };
  if (busy || w.encounter) return { ok: false, reason: 'Finish the fight first' };
  if (w.pois.some(p => p.town && (p.town.hostile || (p.town.underAttack && !p.town.quietSiege())))) return { ok: false, reason: 'A village is being fought over' };
  if (w.pois.some(p => p.town?.revolt)) return { ok: false, reason: 'A village is in revolt' };
  return { ok: true };
}

// Autosave held off for minutes (a village fought over, a revolt) is said on screen, once for each such spell: it used
// to skip in silence. `overdue`: seconds of play past when it should have saved; `at`: wall-clock of the last save.
export const OVERDUE = 180;
export function unsavedNotice(overdue, reason, at) {
  if (overdue < OVERDUE) return null;
  const when = at ? `since ${new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'yet';
  return `Not saved ${when}: ${reason[0].toLowerCase()}${reason.slice(1)}.`;
}

export function hasSave(test = false) {
  try { return !!localStorage.getItem(keyOf(test)); } catch { return false; }
}

export function saveInfo(test = false) {
  try { const s = JSON.parse(localStorage.getItem(keyOf(test))); return s && { at: s.savedAt, time: s.world.time, seed: s.seed, part: s.world.part }; } catch { return null; }
}

export function readSave(test = false) {
  const r = loadSlot(test);
  return r.status === 'ok' ? r.data : null;
}

// The saved campaign ready to load, or why not: { status: 'none' | 'ok' | 'damaged' | 'newer' | 'failed', data?, reason? }.
// A save of an older version is migrated here. Nothing is ever deleted or replaced by looking at it.
export function loadSlot(test = false) {
  let raw = null;
  try { raw = localStorage.getItem(keyOf(test)); } catch { return { status: 'failed', reason: 'The browser would not let the game read its saved data' }; }
  if (raw === null) return { status: 'none' };
  const i = inspect(raw);
  if (i.status === 'damaged' || i.status === 'newer') return { status: i.status, reason: i.reason, raw };
  try { return { status: 'ok', data: migrate(JSON.parse(raw)), raw }; } catch (e) { return { status: 'failed', reason: `it could not be brought up to date (${e.message})`, raw }; }
}

// What tells one campaign from another, given to it the first time it is asked for.
export const idOf = w => (w.campaignId ||= Math.random().toString(36).slice(2, 10));

// The campaign as save data, without storing it.
export function snapshot(w) {
  idOf(w);
  return { version: VERSION, id: w.campaignId, seed: w.seed, savedAt: Date.now(), boxed: true, ...pack(w) };
}

export function saveGame(w) {
  let raw;
  try { raw = JSON.stringify(snapshot(w)); } catch (e) { console.error('save: the campaign would not turn into a save', e); return { ok: false, reason: "The campaign couldn't be written down (this is a bug: nothing was overwritten)" }; }
  const r = store(raw, { test: !!w.options.test });
  if (r.ok) { markClean(w, Date.now()); keepStorage(); w.runLog?.flush(); }
  return r;
}

// The campaign as a file's worth of text: now if it can be saved this moment, else the last save in the browser.
// { ok, text, live, info } or { ok: false, reason }.
export function exportCurrent(w, { busy = false } = {}) {
  if (canSave(w, { busy }).ok) { const text = JSON.stringify(snapshot(w)); return { ok: true, text, live: true, info: inspect(text) }; }
  let text = null;
  try { text = localStorage.getItem(keyOf(w.options.test)); } catch { /* nothing */ }
  return text ? { ok: true, text, live: false, info: inspect(text) } : { ok: false, reason: `Nothing to save to a file yet: ${canSave(w, { busy }).reason.toLowerCase()}` };
}

// ---- unsaved progress ----
// What the game menu asks about before it quits (ui/menu.js): is the campaign now any different
// from its last save, or from the moment it was loaded or begun? markClean takes that picture
// (`at`: when it was saved, wall-clock, or null if never); unsaved compares the campaign to it.
const stamp = w => JSON.stringify({ ...snapshot(w), savedAt: 0 });
let clean = null, cleanAt = null;
export function markClean(w, at = null) { clean = stamp(w); cleanAt = at; }
export const lastSaved = () => cleanAt;
export const unsaved = w => clean !== null && stamp(w) !== clean;

export function clearSave(test = false) { try { localStorage.removeItem(keyOf(test)); } catch { /* nothing to clear */ } }

// ---- turning live objects into plain data and back ----

const SKIP_POI = new Set(['town', 'links', 'roadAngles', 'heightAt', 'trees', 'onRoad']);

function encoder(w) {
  const pois = new Map(w.pois.map((p, i) => [p, i]));
  const armies = new Set(w.armies);
  const houses = new Set(FACTIONS);
  const enc = (v, depth = 0) => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : { $n: String(v) };
    if (v === null || typeof v !== 'object') return typeof v === 'function' ? undefined : v;
    if (pois.has(v) && depth > 0) return { $p: pois.get(v) };
    if (v.hideout && v.links && !pois.has(v)) { console.warn(`[save] something still points at the razed hideout ${v.id}; saved as nothing`); return null; }
    if (armies.has(v) && depth > 0) return { $a: v.id };
    if (houses.has(v) && depth > 0) return { $h: v.index };
    if (v instanceof Set) return { $set: [...v].map(x => enc(x, depth + 1)) };
    if (Array.isArray(v)) return v.map(x => enc(x, depth + 1));
    const o = {};
    for (const [k, x] of Object.entries(v)) {
      if (depth === 0 && pois.has(v) && SKIP_POI.has(k)) continue;
      const e = enc(x, depth + 1);
      if (e !== undefined) o[k] = e;
    }
    return o;
  };
  return enc;
}

function decoder(w, armyById) {
  const dec = v => {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(dec);
    if ('$n' in v) return Number(v.$n);
    if ('$p' in v) return w.pois[v.$p];
    if ('$a' in v) return armyById.get(v.$a) || null;
    if ('$h' in v) return FACTIONS[v.$h];
    if ('$set' in v) return new Set(v.$set.map(dec));
    const o = {};
    for (const [k, x] of Object.entries(v)) o[k] = dec(x);
    return o;
  };
  return dec;
}

const WORLD_KEYS = ['backed', 'nextGuests', 'challenged', 'betrayed', 'feasts', 'ties', 'time', 'nextArmy', 'winner', 'victory', 'crowned', 'wars', 'met', 'half', 'dip', 'dipClock', 'ecoClock', 'sightClock', 'supplyClock', 'goals', 'armed', 'neighbour', 'envoy', 'spies', 'people', 'personId', 'vassalId', 'faction', 'coalition', 'eventClock', 'lastEvent', 'banditPeace', 'rankSeen', 'companies', 'captainId', 'chronicle', 'cairns', 'works', 'options', 'decrees', 'elitePay', 'settlerClock', 'lastSettlers', 'settlerSeen', 'petitionAt', 'uiSeen', 'outlaws', 'tributeAt', 'seasonSeen', 'leagues', 'warBy', 'eventAt', 'calls', 'fought', 'heard', 'hosts', 'nextHost', 'quiet', 'orders', 'nextOrder', 'warBook', 'truces', 'dues', 'pounce', 'charters', 'namesGiven', 'yearStart', 'brigands', 'north', 'warband', 'northHeard', 'crownBid', 'runNews', 'trial', 'honour', 'lodesPlaced', 'wyrd', 'wyrdSeen', 'moments', 'record', 'stormed', 'broke', 'wyrdTold', 'wyrdTally', 'firstMage', 'mageNews', 'academiesFounded', 'firstSchool', 'schoolTurn', 'schoolsFounded', 'realmForms', 'byPath', 'spellAsked', 'plots', 'plotCount'];

function pack(w) {
  const enc = encoder(w);
  const world = { part: w.part, events: enc(w.events.slice(-200)), wallFallen: w.wall.fallen };
  for (const k of WORLD_KEYS) if (w[k] !== undefined) world[k] = enc(w[k], 1);
  return {
    world,
    houses: FACTIONS.map(h => enc({ ...h }, 1)),
    pois: w.pois.map(p => enc(p)),
    armies: [...w.armies.filter(a => !a.gone), ...besiegers(w)].map(a => enc({ ...a }, 1)),
    towns: w.pois.map((p, i) => p.town ? { i, ...packTown(p.town) } : null).filter(Boolean),
  };
}

// The hosts camped about your walls, as armies at the place: on loading they sit down before it again. (The captain
// rides with the army, not among its men.)
const besiegers = w => w.pois.flatMap(p => (p.town?.underAttack && p.town.quietSiege() ? p.town.attackers.filter(g => !g.truce) : []).map(g => ({
  ...g.army, gone: false, camped: p.id, came: g.came, loot: g.loot || g.army.loot,
  units: p.town.survivorsOf({ regs: g.regs.map(r => ({ ...r, soldiers: r.soldiers.filter(s => !s.captain) })) }),
  siegeProvisions: g.provisions === undefined ? undefined : Math.max(0, g.provisions - g.time),
})).filter(a => a.units.length));

// ---- a village ----

function packTown(t) {
  // (saved with a host at the walls, those called out are people of the village again)
  const sieged = t.underAttack, calledOut = v => sieged && v.state === 'soldier' && v.soldier?.reg.T.militia;
  const W = t.battle.walls, idx = new Map();
  const nodes = W.nodes.filter(n => n.side === 0).map((n, i) => { idx.set(n, i); return { x: n.x, z: n.z, tower: n.tower ? { material: n.tower.material, hp: n.tower.hp, paidCost: n.tower.paidCost, state:n.tower.state, progress:n.tower.progress } : null }; });
  const pieces = W.pieces.filter(p => p.side === 0 && idx.has(p.a) && idx.has(p.b))
    .map(p => ({ a: idx.get(p.a), b: idx.get(p.b), material: p.material, gate: p.gate, hp: p.hp, broken: p.state === 'broken', paidCost: p.paidCost, state:p.state, progress:p.progress }));
  return {
    kind: t.kind,
    keep: { store: t.keep.store, hp: t.keep.hp },
    recipes: Object.fromEntries(Object.entries(t.recipeDefault).map(([k, off]) => [k, { off: [...off], n: BUILDINGS[k].recipes.length }])),
    buildings: t.buildings.map(b => ({ kind: b.kind, x: b.x, z: b.z, state: b.state, progress: b.progress, level: b.level || 1, style: b.style, angle: b.angle,
      off: [...b.off], hand: b.hand || undefined, nrec: b.B.recipes?.length, paused: b.paused, store: b.store, hp: b.hp, status: b.status, training: b.training || null, policy: b.policy || null, staff: b.staff ?? null, ripeAt: b.ripeAt ?? null, dry: b.dry ? b.dryWhy : null })),
    people: t.villagers.filter(v => v.state !== 'soldier' || calledOut(v)).length,
    vets: t.villagers.filter(v => (v.state !== 'soldier' || calledOut(v)) && v.xp).map(v => (v.of ? [v.xp, v.of] : v.xp)),   // (of: a named regiment's old man, names-kept.js)
    regiments: t.battle.regs.filter(r => r.side === 0 && !r.gone && !r.T.person && (sieged ? !r.T.militia : !r.routing)).map(r => ({
      key: r.T.key, count: r.soldiers.filter(s => s.alive && !s.gone && !s.captain).length, name: r.name, levy: r.levy || null, retinue: !!r.retinue, x: r.cx, z: r.cz, angle: r.angle,
      xp: r.xp || 0, elite: !!r.elite, hall: r.hall || null, armour: r.armour ?? null, shield: r.shield ?? null, battles: r.battles || 0, askedWeak: !!r.askedWeak, ...marks(r),
    })).filter(r => r.count > 0),
    felled: t.trees.spots.filter(s => !s.standing).map(s => s.i),
    leaving: t.leavingMen(),
    deposits: [...t.nodes.rock, ...t.nodes.ore].map(n => n.left),
    roads: t.roads,
    lanes: t.lanes || null,
    walls: { nodes, pieces, centre: W.centre[0] },
    state: { taxes: t.taxes, mood: t.mood, grief: t.grief, governor: t.governor, hungry: t.hungry, time: t.time, territory: t.territory,
      nextMeal: t.nextMeal, nextArrival: t.nextArrival, earned: t.earned, keepLevel: t.keepLevel, keepPeak: t.keepPeak, keepBought: t.keepBought, feastAt: t.feastAt, feastUntil: t.feastUntil, masonsUntil: t.masonsUntil, flagColor: t.flagColor, misery: t.misery, rebelCool: t.rebelCool,
      settling: t.settling, fled: t.fled, fledBack: t.fledBack, game: t.game, cold: t.cold, lastRaid: t.lastRaid, oldNames: t.oldNames, menHomeUntil: t.menHomeUntil, cheerUntil: t.cheerUntil, attackCount: t.attackCount },
  };
}

function unpackTown(w, p, s) {
  const t = w.makeTown(p, { kind: s.kind, villagers: 0, retinue: false, stock: {} });
  Object.assign(t, s.state);
  // Saved before keeps were raised for gold: a keep past level 3 stays as it was.
  if (s.state.keepBought === undefined) t.keepBought = Math.max(0, (s.state.keepPeak || 1) - 3);
  t.keep.store = { ...s.keep.store };
  t.keep.hp = s.keep.hp;
  for (const i of s.felled) { const spot = t.trees.spots[i]; if (spot?.standing) t.trees.fell(spot); }
  for (const r of s.roads || []) { t.roads.push(r); t.pave(r); }
  t.roadsVersion++;
  if (s.lanes) t.lanes = s.lanes;
  // What is left in each outcrop and deposit (saved before they ran out: all of it).
  (s.deposits || []).forEach((left, i) => {
    const n = [...t.nodes.rock, ...t.nodes.ore][i];
    if (n && left !== null && left !== undefined) { n.left = left; if (left <= 0) n.standing = false; }
  });
  for (const [k, d] of Object.entries(s.recipes || {})) {
    if (!BUILDINGS[k]?.recipes) { console.warn(`[save] ${p.name}: dropped the recipe switches of a '${k}'`); continue; }
    t.recipeDefault[k] = new Set([...d.off, ...startOff(k).filter(i => i >= d.n)]);
  }
  for (const b of s.buildings) {
    if (!BUILDINGS[b.kind] && RENAMED[b.kind]) b.kind = RENAMED[b.kind];
    if (!BUILDINGS[b.kind]) { console.warn(`[save] ${p.name}: dropped a '${b.kind}', not a building`); continue; }
    const r = t.place(b.kind, b.x, b.z, { ready: true });
    const nb = r.building;
    if (!nb) continue;
    Object.assign(nb, { state: b.state, progress: b.progress, level: b.level, style: b.style, angle: b.angle ?? nb.angle, off: new Set(b.off), paused: b.paused, store: { ...b.store }, hp: b.hp, status: b.status || '', training: b.training || null, policy: b.policy || undefined, hand: b.hand || undefined });
    // Recipes added since the save (a market's buying) start as the game makes them, not on.
    const first = nb.B.recipes?.findIndex(r => r.buy) ?? -1, had = b.nrec ?? (first < 0 ? Infinity : first);
    nb.B.recipes?.forEach((r, i) => { if (i >= had && (r.off || r.start === 'off')) nb.off.add(i); });
    // Older saves: a barracks' raw leather was its leather armour; it is now the good it is made into (one for one).
    if (nb.kind === 'barracks' && nb.store.leather) { nb.store.leatherarmour = (nb.store.leatherarmour || 0) + nb.store.leather; delete nb.store.leather; }
    if (b.staff !== null && b.staff !== undefined) nb.staff = b.staff;
    if (b.ripeAt) nb.ripeAt = b.ripeAt;
    if (b.dry) { nb.dry = t.time || 1; nb.dryWhy = b.dry; }   // worked out: its people don't go back
  }
  // Saved before villages kept recipe switches: second-step goods off, said once (Town.adoptRecipes).
  if (!s.recipes) { const stopped = t.adoptRecipes(); if (stopped.length) (w.stopped ||= new Set()), stopped.forEach(g => w.stopped.add(g)); }
  for (let i = 0; i < s.people; i++) {
    const a = t.rand() * Math.PI * 2;
    t.addVillager(Math.sin(a) * 16, Math.cos(a) * 16);
  }
  t.clearVillagers();   // (the ring they stand on at first can cross a building: Town.clearVillagers sets them just outside it)
  (s.vets || []).forEach((v, i) => { const [xp, of] = Array.isArray(v) ? v : [v]; if (t.villagers[i]) Object.assign(t.villagers[i], { xp }, of ? { of } : {}); });
  // Regiments stand where they stood; a levy's men are villagers again if it disbands.
  for (const saved of s.regiments) {
    let r = restoreDrill(saved);
    // (an old save's levy of men-at-arms or knights is a plain levy now, its spare kit racked)
    const plain = plainLevy(r);
    if (plain) {
      r = { ...r, key: plain.key, name: plain.name, levy: plain.key, armour: plain.armour, shield: plain.shield };
      const racks = t.buildings.find(b => b.kind === 'barracks' && b.state === 'active') || t.keep;
      for (const [g, n] of Object.entries(plain.spare)) t.put(racks, g, n * r.count);
      w.madePlain = (w.madePlain || 0) + r.count;
    }
    const gear = { ...(r.armour ? { armour: r.armour, shield: !!r.shield } : {}), battles: r.battles || 0 };
    const reg = Object.assign(t.battle.addRegiment(0, r.key, r.x, r.z, r.angle, { count: r.count, name: r.name, xp: r.xp || 0, ...gear }), gear);
    reg.retinue = r.retinue;
    reg.askedWeak = !!r.askedWeak;
    reg.elite = !!r.elite;
    reg.hall = r.hall || null;
    Object.assign(reg, marks(r));
    if (r.levy) {
      reg.levy = r.levy;
      for (const sol of reg.soldiers) {
        const v = t.addVillager(sol.x, sol.z);
        v.state = 'soldier'; v.soldier = sol; sol.villager = v; v.xp = r.xp || 0;
      }
    }
  }
  // Walls, towers and gates, as built and as damaged.
  const W = t.battle.walls;
  if (s.walls.pieces.length || s.walls.nodes.some(n => n.tower)) {
    const nodes = s.walls.nodes.map(n => W.node(n.x, n.z, 0, { snap: false }));
    for (const q of s.walls.pieces) {
      const piece = W.addPiece(nodes[q.a], nodes[q.b], 0, q.material, true);
      if (q.gate) W.makeGate(piece, { ready: true });
      if (q.paidCost) piece.paidCost = { ...q.paidCost };
      if(q.state==='site') Object.assign(piece,{state:'site',progress:q.progress||0,hp:q.hp});
      else if (q.broken) Object.assign(piece, { hp: 0, state: 'broken', open: true });
      else piece.hp = Math.min(piece.maxHp, q.hp);
    }
    s.walls.nodes.forEach(n => {
      if (!n.tower) return;
      const r = W.placeTower(n.x, n.z, 0, n.tower.material, { ready: true });
      if (r.ok) { r.tower.hp = n.tower.hp; if(n.tower.state)r.tower.state=n.tower.state;if(n.tower.progress!==undefined)r.tower.progress=n.tower.progress; if (n.tower.paidCost) r.tower.paidCost = { ...n.tower.paidCost }; }
    });
    if (s.walls.centre) W.centre[0] = s.walls.centre;
    W.changed();
  }
  t.stockCache = null;
  attachFolk(w, p);   // (each remembered man at home is one of its villagers again, folk.js)
  return t;
}

// ---- loading ----

// A place's building numbers hold BUILDINGS kinds only. Saves from before 2026-11-21 may hold
// a vassal's 'chapel' (the chapel is `monastery`), which froze the map on every frame.
const RENAMED = { chapel: 'monastery' };
export function fixKinds(tally, where) {
  for (const k of Object.keys(tally)) {
    if (BUILDINGS[k]) continue;
    const to = RENAMED[k], n = tally[k];
    delete tally[k];
    if (to) tally[to] = (tally[to] || 0) + n;
    console.warn(`[save] ${where}: building kind '${k}' ${to ? `is now '${to}'` : 'is not a building; dropped'} (${n})`);
  }
}

export function loadGame(data, hooks) {
  // The map from its seed, quietly: no heralds while it is being put back.
  const quiet = { ...hooks, herald: () => {}, offer: () => {}, ask: () => {}, townAttacked: () => {} };
  const w = new World(data.seed, quiet, data.world.options);
  w.campaignId = data.id || `seed${data.seed}`;
  if (data.world.part === 2) w.beginPart2();
  // (Norrhold, if it had opened: its places back on the map before the save's own are laid over them)
  if (data.world.north?.stage === 'homeland') joinHomeland(w);
  for (const p of w.pois) p.town = null;
  // Armies first as empty shells, so anything pointing at one finds it.
  const armyById = new Map(data.armies.map(a => [a.id, {}]));
  w.armies = [...armyById.values()];
  // Hideouts are not on the seed's map: put back where they stood in the list, so what points at places still does (outlaws.js).
  data.pois.forEach((p, i) => { if (p.hideout) restoreHideout(w, p, i); });
  const dec = decoder(w, armyById);
  // Houses, then places, then armies, then the world's own state.
  data.houses.forEach((h, i) => {
    const live = FACTIONS[i];
    if (!live) return;
    for (const k of Object.keys(live)) if (!(k in h)) delete live[k];
    Object.assign(live, dec(h));
  });
  const DYNAMIC = ['seat', 'mem', 'known', 'falling', 'eco', 'intel', 'vassal', 'epithet', 'free', 'siegeFood', 'undecided'];
  // The save's lodes are the lodes once it has them. One from before wyrdstone keeps those the new map was just
  // given from its seed, and is saved with them from now on.
  const lodesKept = !!data.world.lodesPlaced;
  data.pois.forEach((p, i) => {
    const live = w.pois[i];
    if (!live) return;
    for (const k of DYNAMIC) if (!(k in p)) delete live[k];
    if (lodesKept && !p.wyrd) delete live.wyrd;
    Object.assign(live, dec(p));
  });
  for (const p of w.pois) if (p.eco?.buildings) fixKinds(p.eco.buildings, p.name);
  for (const a of data.armies) Object.assign(armyById.get(a.id), dec(a));
  // Fights waiting on a decision are not saved; their armies are free to move again.
  for (const a of w.armies) a.halted = false;
  const W = data.world;
  for (const k of WORLD_KEYS) if (W[k] !== undefined) w[k] = dec(W[k]);
  // The winter (economy.js WINTERS): the address's choice, if it names one, over what the save kept, and then kept in the save.
  // (a save from before winters were chosen was played in the mild one, and keeps it)
  w.options.winter = setWinter(winterFromUrl() || data.world.options?.winter || 'mild');
  w.part = W.part;
  w.wall.fallen = W.wallFallen;
  w.events = dec(W.events);
  // Older saves let cancelled wagons finish the outbound leg. Honour the recall on load.
  for (const o of w.orders || []) if (o.cancelled) cancelOrder(w, o.id);
  w.home = FACTIONS[0].seat || w.home;
  for (const a of w.armies) restoreRoadMarch(w, a);
  if (w.works) restoreWorks(w);
  for (const s of data.towns) unpackTown(w, w.pois[s.i], s);
  // places remembered under the old layout rule are laid out anew, once (places.js)
  relayOld(w);
  // A place keeps only its strongbox, as the first tick would leave it: a save made before
  // strongboxes (no `boxed`) may hold thousands. A newer one loads as it was, a few heads'
  // gold over where men were armed after the tick's count, and its next tick settles it.
  if (!data.boxed) for (const p of w.pois) if (p.eco?.buildings && !p.town) w.strongbox(p.eco, p.owner === null ? null : FACTIONS[p.owner], vassalOf(w, p));
  // Levies of trained kinds in armies on the map, as in the villages above: plain levies now,
  // their spare kit sent to the racks at home.
  for (const a of w.armies) for (const [i, saved] of (a.units || []).entries()) {
    const u = a.units[i] = restoreDrill(saved);
    const plain = plainLevy(u);
    if (!plain) continue;
    const home = w.home?.town;
    if (home) for (const [g, n] of Object.entries(plain.spare)) home.put(home.buildings.find(b => b.kind === 'barracks' && b.state === 'active') || home.keep, g, n * u.count);
    w.madePlain = (w.madePlain || 0) + u.count;
    Object.assign(u, { key: plain.key, name: plain.name, levy: plain.key, armour: plain.armour, shield: plain.shield });
  }
  for (const p of w.pois) for (const roster of [p.garrison, p.ban?.units]) {
    if (!roster) continue;
    roster.forEach((u, i) => { roster[i] = restoreDrill(u); });
    formHouseRegiments(p.owner, roster);
  }
  for (const a of w.armies) {
    a.wounded?.forEach((u, i) => { a.wounded[i] = restoreDrill(u); });
    formHouseRegiments(a.side, a.units);
  }
  w.encounter = null;
  // A host saved camped about one of your walled villages sits down before it again (quiet hooks: no card on loading).
  w.hooks = { watching: () => null, ...w.hooks, townAttacked: () => {} };
  for (const a of w.armies.filter(a => a.camped !== undefined)) {
    const p = w.byId[a.camped], came = a.came || p?.links[0];
    delete a.camped; delete a.came;
    if (p?.town && p.owner === 0) w.attackTown(a, p, came);
    else console.warn(`[save] ${a.name} was besieging a place no longer yours; left on the road`);
  }
  w.hooks = hooks;
  // Men who were walking out of a village after a peace are on the road home.
  for (const s of data.towns) for (const l of s.leaving || []) {
    const a = w.spawnArmy(l.house, l.units, w.pois[s.i], l.name, 'march', l.riders);
    if (l.loot) a.loot = l.loot;
    w.retreat(a);
  }
  prepareAshfordOpening(w);
  tidyRiders(w);   // (men put back on the road by the load, and any army grown past needing a commander, get theirs)
  adoptWars(w);   // (a save made before the war book: its wars written in, the old score seeding them)
  w.opinionCarry = data.world.opinionCarry;
  settleOpinion(w);   // (a save from before opinion had reasons: each house's number is what it was, opinion.js)
  w.updateVision();
  w.log('Campaign loaded.');
  if (w.madePlain) w.log(`${w.madePlain} levied men-at-arms and knights are plain levies now: those are trained in a knights' hall, from veterans. Their spare kit is in the racks.`);
  delete w.madePlain;
  if (w.stopped) w.log(`Workshops no longer make second-step goods until asked: ${[...w.stopped].map(g => GOODS[g].name.toLowerCase()).join(' and ')} stopped. Switch it on at a workshop, or in Holdings: pick the place, then Workshops.`);
  delete w.stopped;
  return w;
}
