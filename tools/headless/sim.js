// The in-page half of tools/headless (README.md): the game's own rules, run with nothing drawn. A battle is the
// same Battle the game fights, with both sides led by the game's own captains (ai.js unwatched); a campaign is the
// same World, stepped as the game steps it. Nothing in src/ knows it is being run this way.
import { Battle, TYPES } from '/src/battle.js';
import { unwatched } from '/src/ai.js';
import { World, FACTIONS, headcount } from '/src/world/world.js';

const FLAT = () => 0;
FLAT.cached = true; FLAT.raw = FLAT;
const HOMES = [{ x: 0, z: 240 }, { x: 0, z: -240 }];
const SCHOOL = { cleric: 'cleric', wizard: 'wizard', sorcerer: 'sorcerer', mage: 'mage' };

export const types = () => Object.keys(TYPES);

// One side's units in a line, 70 m from the middle, in the order given from its own left: foot and horse abreast,
// its mages behind, its giants at the end.
function field(b, side, units) {
  const line = units.filter(u => !SCHOOL[u.key] && !TYPES[u.key]?.giant);
  const z = side === 0 ? 70 : -70, angle = side === 0 ? Math.PI : 0, gap = 46;
  line.forEach((u, i) => {
    if (!TYPES[u.key]) throw new Error(`no such unit "${u.key}" (one of: ${types().join(', ')}, cleric, wizard, sorcerer)`);
    // (each side's line reads left to right from its own general's saddle, as the game's own deploy() lays it: a
    // mirror fight is then the same army on both sides, flank for flank)
    const x = (i - (line.length - 1) / 2) * gap;
    b.addRegiment(side, u.key, side === 0 ? -x : x, z, angle, { count: u.count });
  });
  for (const u of units) {
    if (SCHOOL[u.key]) b.addMages(side, u.count, { school: SCHOOL[u.key] });
    else if (TYPES[u.key]?.giant) b.addLone(side, u.key, u.count);
  }
}

const alive = (b, side) => b.regs.filter(r => r.side === side && !r.gone).reduce((n, r) => n + r.alive, 0);
// Everything that should be the same when the same fight is run twice.
function stamp(b) {
  let h = Math.round(b.time * 20);
  for (const r of b.regs) h = (h * 31 + r.alive * 7 + Math.round(r.x * 10) * 3 + Math.round(r.z * 10)) | 0;
  return h;
}
const bad = b => b.regs.some(r => ![r.x, r.z, r.morale].every(Number.isFinite)) || b.soldiers.some(s => !Number.isFinite(s.x) || !Number.isFinite(s.z) || !Number.isFinite(s.hp));

// spec: { seed, blue: [{ key, count }], red: [...], limit (seconds, 600), hold: [false, false] }
export function battle(spec) {
  const b = new Battle(FLAT, spec.seed ?? 1, { deploy: false, homes: HOMES });
  field(b, 0, spec.blue);
  field(b, 1, spec.red);
  b.step(0.001);
  const start = [alive(b, 0), alive(b, 1)];
  const by = side => Object.fromEntries(b.regs.filter(r => r.side === side).map(r => [r.name, { start: r.alive }]));
  const regs = [by(0), by(1)];
  const run = unwatched(b, { limit: spec.limit ?? 600, hold: spec.hold ?? [false, false] });
  const t0 = performance.now();
  while (!run.run(50)) { /* to the end, in one go */ }
  for (const r of b.regs) Object.assign(regs[r.side][r.name] ||= { start: 0 }, { left: r.gone ? 0 : r.alive, routed: !!r.routed || !!r.broken });
  const T = b.magicTally?.();
  const sumOf = o => Object.values(o || {}).reduce((n, v) => n + (typeof v === 'number' ? v : (v.hand || 0) + (v.self || 0)), 0);
  return {
    seed: spec.seed ?? 1, winner: b.winner, time: +b.time.toFixed(1), ended: b.winner !== null,
    start, left: [alive(b, 0), alive(b, 1)], lost: [b.losses[0], b.losses[1]], regs,
    magic: T ? { casts: [sumOf(T.casts[0]), sumOf(T.casts[1])], kills: [sumOf(T.kills[0]), sumOf(T.kills[1])] } : null,
    stamp: stamp(b), bad: bad(b), ms: Math.round(performance.now() - t0),
  };
}

// A campaign with the player doing nothing, stepped as the game does, armies that meet settled by auto-resolve.
// (tools/housesim keeps the houses' books over a long run; this is the short run the gate needs.)
let w = null;
export function campaign(seed, options = {}) {
  w = new World(seed, {}, { size: 'normal', aggression: 'normal', ironman: true, winter: 'mild', ...options });
  // The player who is not there: fights settled by auto-resolve, every choice answered with its last (the quiet)
  // answer, every offer declined, and anything else the world calls for done by nobody. (As tools/housesim does.)
  w.hooks = new Proxy({
    ask: enc => w.autoResolve(enc),
    choice: ev => { ev.choices.at(-1).run(); },
    offer: o => o.decline?.(),
  }, { get: (o, k) => (k in o ? o[k] : () => {}) });
  return { time: w.time, seed: w.seed };
}
export function run(until, budget = 15000) {
  const t0 = performance.now();
  while (w.time < until - 1e-6) {
    if (performance.now() - t0 > budget) return { done: false, time: w.time };
    if (w.winner !== null) w.winner = null;   // (a passive player may be conquered; the world is what is run)
    const before = w.time;
    w.update(0.05);
    if (w.encounter) w.autoResolve(w.encounter);
    if (w.time === before) return { done: true, time: w.time, stuck: true };
  }
  return { done: true, time: w.time };
}
export function state() {
  const sides = FACTIONS.filter(h => h.alive !== false && !h.bandit).map(h => {
    const mine = w.pois.filter(p => p.owner === h.index);
    return {
      i: h.index, name: h.index === 0 ? 'You' : h.short || h.name, places: mine.filter(p => p.kind !== 'camp').length, gold: Math.round(h.gold),
      // (a village that is being lived in, the player's own, keeps its people and garrison in its town)
      people: Math.round(mine.reduce((n, p) => n + (p.town && !p.town.hostile ? p.town.population || 0 : p.eco?.pop || 0), 0)),
      men: w.armies.filter(a => a.side === h.index && !a.gone && !a.wagon).reduce((n, a) => n + headcount(a.units), 0)
        + mine.reduce((n, p) => n + (p.town && !p.town.hostile ? p.town.battle.regs.filter(r => r.side === 0 && !r.gone).reduce((k, r) => k + r.alive, 0) : headcount(p.garrison || [])), 0),
    };
  });
  const numbers = [w.time, ...sides.flatMap(s => [s.gold, s.people, s.men]), ...w.armies.flatMap(a => [a.x, a.z])];
  let stamp = 0;
  for (const n of numbers) stamp = (stamp * 31 + Math.round(n * 10)) | 0;
  return { time: +w.time.toFixed(1), sides, armies: w.armies.filter(a => !a.gone).length, wars: [...(w.wars || [])].length, bad: !numbers.every(Number.isFinite), stamp };
}
