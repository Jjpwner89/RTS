// Passive campaigns using the real World and its normal economy. No balance edits or free stores.
// Browser: import('/__headless/wall-campaign.js'); Node: wall-campaign.mjs (see its usage).
import { World, FACTIONS, headcount } from '../../src/world/world.js';
import { layoutOf, remember, checkPlaces } from '../../src/world/places.js';
import { BUILDINGS } from '../../src/economy.js';

let w, seed, history, events, endings, last, settings, timing;
const copy = value => value == null ? value : structuredClone(value);
const rounded = n => Math.round(n * 1000) / 1000;
const resources = p => ({ stock: copy(p.eco?.stock || p.town?.stock || {}), gold: FACTIONS[p.owner]?.gold ?? null, pop: p.eco?.pop ?? p.town?.population ?? null });
const jobOf = p => p.eco?.walling || null;
// Scalar stage fields detect installment/upgrade changes without copying a full frozen plan every frame.
const stageOf = job => job ? JSON.stringify(Object.entries(job).filter(([k, v]) => (v == null || typeof v !== 'object') && !['done', 'progress', 'work', 'wait', 'elapsed', 'signature'].includes(k))) : '';
const wallFields = p => Object.fromEntries(Object.entries(p.eco || {}).filter(([k]) => /wall/i.test(k)).map(([k, v]) => [k, copy(v)]));
const pieceKey = (L, q) => {
  const a = L.nodes[q.a], b = L.nodes[q.b];
  return [`${a.x},${a.z}`, `${b.x},${b.z}`].sort().join('|');
};

function wallsOf(L) {
  const totals = { pieces: L.pieces.length, sites: 0, broken: 0, gates: 0, towers: 0, materials: {}, paidCost: {} };
  for (const q of L.pieces) {
    if (q.state === 'site') totals.sites++;
    if (q.broken || q.state === 'broken') totals.broken++;
    if (q.gate) totals.gates++;
    const a = L.nodes[q.a], b = L.nodes[q.b], m = totals.materials[q.material] ||= { pieces: 0, length: 0, sites: 0 };
    m.pieces++; m.length += Math.hypot(a.x - b.x, a.z - b.z); if (q.state === 'site') m.sites++;
    for (const [g, n] of Object.entries(q.paidCost || {})) totals.paidCost[g] = (totals.paidCost[g] || 0) + n;
  }
  for (const n of L.nodes) if (n.tower) {
    totals.towers++;
    for (const [g, v] of Object.entries(n.tower.paidCost || {})) totals.paidCost[g] = (totals.paidCost[g] || 0) + v;
  }
  for (const m of Object.values(totals.materials)) m.length = rounded(m.length);
  return totals;
}

function record(p, event, extra = {}) {
  const entry = { at: rounded(w.time), minute: rounded(w.time / 60), id: p.id, name: p.name, owner: p.owner,
    house: FACTIONS[p.owner]?.name ?? null, event, ...extra, resources: resources(p) };
  events.push(entry);
  return entry;
}

function observe() {
  for (const p of w.pois) {
    const prior = last.get(p.id);
    if (!p.eco?.buildings && !prior) continue;
    const job = jobOf(p), stage = stageOf(job), revision = p.eco?.wallRevision ?? p.wallRevision ?? null;
    if (prior) {
      if (p.owner !== prior.owner) record(p, 'owner-changed', { from: prior.owner, project: copy(job) });
      if (job && (!prior.job || job !== prior.job)) record(p, 'project-started', { project: copy(job), previousMaterial: prior.material });
      if (!job && prior.job) record(p, p.eco?.wallLast?.started === prior.job.started && p.eco?.wallLast?.finished >= prior.job.started ? 'project-completed' : 'project-interrupted', { previousProject: copy(prior.job), material: p.eco?.walls, wallState: wallFields(p) });
      if (job && prior.job === job && stage !== prior.stage) record(p, 'project-stage', { project: copy(job) });
      if (revision !== prior.revision || p.eco?.walls !== prior.material) {
        const L = p.town ? remember(p.town, p.town.hostile ? 1 : 0, w.time, { keepSites:true }) : p.mem || layoutOf(p), previousPieces = prior.pieces || new Map(), currentPieces = new Map();
        const changed = [];
        for (const q of L.pieces) {
          const key = pieceKey(L, q), state = q.state || (q.broken ? 'broken' : 'up'), old = previousPieces.get(key);
          const current = { material: q.material, state, gate: !!q.gate, paidCost: copy(q.paidCost || {}) };
          currentPieces.set(key, current);
          if (!old || old.material !== current.material || old.state !== state || old.gate !== current.gate)
            changed.push({ key, ...current, was: old || null });
        }
        const removed=[...previousPieces].filter(([key])=>!currentPieces.has(key)).map(([key,old])=>({key,...old}));
        if (changed.length || removed.length || p.eco?.walls !== prior.material) record(p, 'wall-changed', { revision, material: p.eco?.walls, walls: wallsOf(L), changed, removed, wallState: wallFields(p) });
        prior.pieces = currentPieces;
      }
    }
    last.set(p.id, { job, stage, revision, owner: p.owner, material: p.eco?.walls, pieces: prior?.pieces });
  }
}

export function start(s, options = {}) {
  seed = s; history = []; events = []; endings = []; last = new Map();
  timing = { steps:0, totalMs:0, maxMs:0, maxAt:0, slowStepCount:0, thresholdMs:50, longest:[] };
  settings = { size: 'normal', aggression: 'normal', ironman: true, winter: 'mild', ...options };
  w = new World(seed, {}, settings);
  w.hooks = new Proxy({ ask: e => w.autoResolve(e), choice: e => e.choices.at(-1).run(), offer: o => o.decline?.() },
    { get: (o, k) => k in o ? o[k] : () => {} });
  observe();
  return snapshot();
}

export function run(until, budget = 4000) {
  const began = performance.now();
  while (w.time < until - 1e-6 && performance.now() - began < budget) {
    // Like the existing housesim: record a passive player's loss, then keep observing the surviving realm.
    // This changes only the end-screen stop; no economy, population, stock, gold, or rival rules are changed.
    if (w.winner !== null) {
      const previous = endings.at(-1);
      if (!previous || previous.winner !== w.winner) endings.push({ at: rounded(w.time), winner: w.winner });
      w.winner = null;
    }
    const before = w.time;
    const dt = Math.min(0.05, until - w.time);
    // Observe every production step that can start or progress a project, plus ownership changes once/sec.
    // Do not round the simulation timestep or miss a section started immediately before an economy tick.
    const observeStep = w.ecoClock <= dt || FACTIONS.some(h => h.index !== 0 && h.alive && h.ai?.think <= dt)
      || Math.floor(before + dt) !== Math.floor(before);
    const stepBegan = performance.now();
    w.update(dt);
    if (w.encounter) w.autoResolve(w.encounter);
    const elapsed = performance.now() - stepBegan; timing.steps++; timing.totalMs += elapsed;
    if (elapsed > timing.maxMs) { timing.maxMs = elapsed; timing.maxAt = rounded(before); }
    if (elapsed >= timing.thresholdMs) {
      timing.slowStepCount++; timing.longest.push({ at:rounded(before), ms:rounded(elapsed), housesThinking:FACTIONS.filter(h=>h.ai?.think>=7.999&&h.ai?.think<=8).map(h=>h.name) });
      timing.longest.sort((a,b)=>b.ms-a.ms); timing.longest.length = Math.min(20,timing.longest.length);
    }
    if (w.time === before) throw Error(`Campaign stopped at ${w.time}`);
    if (observeStep) observe();
  }
  return { done: w.time >= until - 1e-6, time: rounded(w.time), events: events.length };
}

export function snapshot() {
  const minute = rounded(w.time / 60);
  const places = w.pois.filter(p => p.eco?.buildings && !p.town && p.kind !== 'camp').map(p => {
    const q = { id: p.id, name: p.name, x: p.x, z: p.z, seed: p.seed, kind: p.kind, seat: p.seat, owner: p.owner, wallManaged: !!p.wallManaged, wallRevision: p.wallRevision || 0,
      garrison: headcount(p.garrison || []), links: p.links.map(q => ({ x: q.x, z: q.z })), eco: copy(p.eco), mem: copy(p.mem || null) };
    const layout = copy(layoutOf(p)); delete layout.ms;
    const observed = last.get(p.id);
    if (observed && !observed.pieces) observed.pieces = new Map(layout.pieces.map(q => [pieceKey(layout, q), { material:q.material, state:q.state || (q.broken?'broken':'up'), gate:!!q.gate, paidCost:copy(q.paidCost || {}) }]));
    return { worldSeed: seed, minute, place: q, layout, house: FACTIONS[p.owner]?.name, trait: FACTIONS[p.owner]?.trait,
      resources: resources(p), walls: wallsOf(layout), wallState: wallFields(p) };
  });
  const ownedTowns = w.pois.filter(p => p.town && !p.town.hostile).map(p => ({ id: p.id, name: p.name, owner: p.owner,
    pop: p.town.population, stock: copy(p.town.stock), layout: remember(p.town, 0, w.time, { keepSites: true }) }));
  const problems = checkPlaces(w);
  for (const p of w.pois) for (const [good, amount] of Object.entries(p.eco?.stock || {}))
    if (!Number.isFinite(amount) || amount < -1e-6) problems.push(`${p.name}: ${good} stock ${amount}`);
  const houses = FACTIONS.map(h => ({ index: h.index, name: h.name, trait: h.trait, gold: h.gold,
    people: w.pois.filter(p => p.owner === h.index).reduce((n, p) => n + (p.eco?.pop ?? p.town?.population ?? 0), 0),
    holdings: w.pois.filter(p => p.owner === h.index).map(p => p.id),
    fielded: w.armies.filter(a => a.side === h.index && !a.gone && !a.wagon).reduce((n, a) => n + headcount(a.units), 0) }));
  history.push({ minute, places, ownedTowns, houses, errors: problems });
  return { minute, places: places.length, projects: places.filter(s => s.place.eco.walling).length, events: events.length, errors: problems };
}

export const world = () => w;
export function result() {
  return { schema: 1, seed, options: settings, time: rounded(w.time),
    policy: { player: 'passive; choices take last answer, offers declined, encounters auto-resolved',
      afterEnding: 'record ending then continue observing surviving realm', updateSeconds: 0.05, observation: 'every AI-think and economy tick; ownership at least once/sec', resourceChanges: 'none' },
    history, events, endings, timing, errors: [...new Set(history.flatMap(h => h.errors))],
    radii: Object.fromEntries(Object.entries(BUILDINGS).map(([k, b]) => [k, { radius: b.radius, name: b.name }])) };
}
