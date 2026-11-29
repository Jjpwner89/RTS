// The in-page half of tools/housesim (README.md): it runs a campaign with the player doing nothing and keeps
// the books of the rival houses. It reads the game from outside: nothing in src/ knows it is watched. Gold and
// people are watched by accessors on the houses and the places' economies, which note the name of the function
// that wrote them.
import { World, FACTIONS, headcount, power } from '/src/world/world.js';
import { ownStrength, fieldRelief, reliefWeight } from '/src/world/pounce.js';
import { loadGame } from '/src/world/save.js';
import { migrate } from '/src/world/saveslots.js';
import { housing } from '/src/world/holdings.js';
import { wagesOf } from '/src/world/treasury.js';
import { incomeOf, STAGES } from '/src/world/rivals.js';
import { banCost } from '/src/world/arriere.js';
import { BUILDINGS, ELITE, DRILLED } from '/src/economy.js';
import * as DIP from '/src/world/diplomacy.js';
import { married } from '/src/world/people.js';

let w = null, L = null, rows = [], logs = [], fell = null;
// Wars declared and places changing hands (between lords, and in all), and what pounce.js did, looked for every 5 s.
let tally = null, seenWars = new Set(), owners = new Map(), seenLeagues = new Set();
// What a house thinks of you: V1's one number, or (from V2-3) the sum of its reasons.
const opinionOfYou = h => (DIP.houseOpinion ? DIP.houseOpinion(w, h) : w.dip?.[h]?.opinion) ?? null;
function count() {
  for (const k of w.wars) if (!seenWars.has(k)) tally.wars++;
  seenWars = new Set(w.wars);
  // Leagues as they form: against you (the coalition) and against a house.
  const C = w.coalition, yours = C?.members?.length ? `you:${C.since}` : null;
  const all = [yours, ...(w.leagues || []).map(L => `${L.target}:${L.since}`)].filter(Boolean);
  for (const k of all) if (!seenLeagues.has(k)) { seenLeagues.add(k); tally.leagues.push({ t: Math.round(w.time), on: k.split(':')[0] === 'you' ? 0 : +k.split(':')[0] }); }
  for (const p of w.pois) {
    const was = owners.get(p), now = p.owner;
    if (was !== now && p.kind !== 'camp') { tally.changes++; if (was != null && now != null && was !== w.bandits && now !== w.bandits) tally.taken++; }
    owners.set(p, now);
  }
}
const add = (o, k, v) => (o[k] = (o[k] || 0) + v);
const house = h => h.index > 0 && h.ai && !h.bandit && !h.invader;

// The functions on the stack above the accessor, nearest first.
const callers = () => (new Error().stack || '').split('\n').slice(3, 7)
  .map(l => (l.match(/^\s*at (?:async )?(?:new )?(?:[\w$]+\.)*([\w$<>]+) \(/) || [])[1] || '?');

// Gold by what it went on.
const GOLD = {
  tickEconomy: 'taxMarket', tickHoldings: 'taxCamps', strongbox: 'strongbox', buyFood: 'food', payElites: 'wages',
  rivalShop: 'wares', trainAt: 'training', houseBan: 'ban', hire: 'companies', tickCompanies: 'companies',
  begin: 'walls', buyWagons: 'wagons', catchWagons: 'robbery', pay: 'caravans', autoRaid: 'raids', tookBy: 'captures',
};
function wrapGold(h) {
  let g = h.gold;
  Object.defineProperty(h, 'gold', { configurable: true, enumerable: true, get: () => g, set: v => {
    const d = v - g;
    g = v;
    if (d && w) add(L.gold[h.index] ||= {}, GOLD[callers()[0]] || callers()[0], d);
  } });
}
// People by what moved them: drafted (arm), stood down, newcomers, starved.
function wrapPop(p) {
  const e = p.eco;
  if (!e || Object.getOwnPropertyDescriptor(e, 'pop')?.get) return;
  let v = e.pop;
  Object.defineProperty(e, 'pop', { configurable: true, enumerable: true, get: () => v, set: x => {
    const d = x - v;
    v = x;
    if (!d || p.owner == null || p.eco !== e) return;
    const c = callers();
    const what = c[0] === 'runEconomy' ? (d > 0 ? 'newcomers' : 'starved')
      : c[0] === 'standDown' ? 'stoodDown'
      : d < 0 && (c[0] === 'arm' || c[0] === 'take' || c[0] === 'raiseFromPeople') ? 'drafted'
      : `other:${c[0]}`;
    add(L.pop[p.owner] ||= {}, what, Math.abs(d));
    add(L.by[p.owner] ||= {}, `${what} ${c[0]}<${c[1]}`, Math.abs(d));   // which path did it
  } });
}

// What a looked-over place holds: its own strength, its garrison and people, and each army of its lord's that counts
// toward it, so a look that ends can say what changed.
function holding(p) {
  const armies = w.armies.filter(a => a.side === p.owner && !a.gone && !a.wagon).map(a => ({ id: a.id, name: a.name, mode: a.mode, men: headcount(a.units),
    weight: +reliefWeight(w, a, p).toFixed(2), n: Math.round(power(a.units) * reliefWeight(w, a, p)), to: a.target?.name || null, at: a.at?.name || null })).filter(a => a.n > 0);
  return { own: Math.round(ownStrength(w, p)), relief: Math.round(fieldRelief(w, p)), men: p.town ? null : headcount(p.garrison), pop: Math.round(p.eco?.pop || 0),
    keep: p.eco ? w.keepHome(p) : 0, power: Math.round(power(p.garrison || [])), armies };
}
// One row a look: how it started, and how it ended.
function look(e) {
  const p = w.byId[e.at];
  if (e.kind === 'eye') (tally.looks ||= []).push({ min: +(e.time / 60).toFixed(1), by: FACTIONS[e.by].short, on: e.on ? FACTIONS[e.on].short : 'you', at: p.name, how: e.how, secs: e.secs, start: holding(p) });
  else if (e.kind === 'standdown' || e.kind === 'blow') {
    const row = (tally.looks || []).findLast(r => r.at === p.name && r.by === FACTIONS[e.by].short && !r.end);
    if (row) Object.assign(row, { end: e.kind === 'blow' ? 'blow' : e.why, stop: holding(p) });
  }
}

const hooks = () => new Proxy({
  pounce: e => {
    const k = e.kind === 'standdown' ? `standdown:${e.why}` : e.kind === 'eye' ? `eye:${e.how}` : e.kind;
    add(tally.pounce, k, 1);
    look(e);
    // one house striking another: the first few, to read
    if (e.kind === 'blow' && e.on !== 0 && (tally.blows ||= []).length < 6) tally.blows.push(`${(e.time / 60).toFixed(1)} min: ${FACTIONS[e.by].short} on ${FACTIONS[e.on].short} at ${w.byId[e.at].name} (${e.how})`);
  },
  ask: enc => w.autoResolve(enc),
  choice: ev => { ev.choices.at(-1).run(); },
  // A house lord insulting a friend before he marches (V2-3b), and whether war followed the wait.
  insult: e => (tally.insults ||= []).push({ t: Math.round(e.time ?? e.at), by: e.by, on: e.on }),
  court: e => (tally.court ||= []).push({ ...e, at: Math.round(e.at) }),
  offer: o => o.decline?.(),
}, { get: (o, k) => (k in o ? o[k] : () => {}) });

function begin(world) {
  everTied?.clear(); married90 = null;
  w = world; L = { gold: {}, pop: {}, by: {} }; rows = []; logs = []; fell = null;
  for (const h of FACTIONS) if (h.index) wrapGold(h);
  for (const p of w.pois) wrapPop(p);
  tally = { wars: 0, changes: 0, taken: 0, pounce: {}, declared: [], leagues: [] };
  seenWars = new Set(w.wars); owners = new Map(w.pois.map(p => [p, p.owner])); seenLeagues = new Set();
  // Every war as it is declared: who, on whom, and when.
  const declare = w.declareWar.bind(w);
  w.declareWar = (a, b, ...rest) => {
    const was = w.atWar(a, b), out = declare(a, b, ...rest);
    if (!was && w.atWar(a, b)) tally.declared.push({ t: Math.round(w.time), by: a, on: b });
    return out;
  };
  const log = w.log.bind(w);
  w.log = (m, l) => { logs.push(`${(w.time / 60).toFixed(1)} ${m}`); return log(m, l); };
  record();
  return { time: w.time, seed: w.seed, options: w.options };
}
export function fresh(seed, options) {
  w = null;
  const world = new World(seed, {}, options);
  world.hooks = hooks();
  return begin(world);
}
export function load(text, options = {}) {
  w = null;
  const data = migrate(JSON.parse(text));
  Object.assign(data.world.options ||= {}, options);
  const world = loadGame(data, {});
  world.hooks = hooks();
  return begin(world);
}

function soldiers(i) {
  const companies = new Set((w.companies || []).filter(c => c.employer === i && !c.gone).map(c => c.name));
  const by = {};
  const put = (u, n, where) => {
    if (!(n > 0)) return;
    const cat = companies.has(u.name) ? 'company' : u.until ? 'levy' : (u.elite || ELITE[u.key]) ? 'elite' : DRILLED[u.key] ? 'drilled' : 'regular';
    add(by, `${where}:${cat}`, n);
  };
  for (const p of w.pois) {
    if (p.owner !== i) continue;
    if (p.town && !p.town.hostile) { for (const r of p.town.battle.regs) if (r.side === 0 && !r.gone && r.alive > 0) put({ name: r.name, until: r.until, elite: r.elite, key: r.T.key }, r.alive, 'garrison'); }
    else for (const u of p.garrison) put(u, u.count, 'garrison');
    for (const slot of ['training', 'drilling']) if (p.eco?.[slot]) add(by, 'garrison:training', p.eco[slot].n);
  }
  for (const a of w.armies) if (a.side === i && !a.gone && !a.wagon) for (const u of a.units) put(u, u.count, 'field');
  return by;
}
const total = by => Object.values(by).reduce((n, v) => n + v, 0);
function snapshot() {
  const houses = FACTIONS.filter(house).map(h => {
    const mine = w.pois.filter(p => p.owner === h.index), places = mine.filter(p => p.kind !== 'camp'), real = mine.filter(p => p.eco?.buildings && !p.town);
    const by = soldiers(h.index);
    const jobs = real.reduce((n, p) => n + Object.entries(p.eco.buildings).reduce((k, [q, c]) => k + (BUILDINGS[q]?.jobs || 0) * c, 0), 0);
    return {
      i: h.index, house: h.short, alive: h.alive, places: places.length, camps: mine.length - places.length,
      people: Math.round(mine.reduce((n, p) => n + (p.eco?.pop || 0), 0)), homes: real.reduce((n, p) => n + housing(p.eco), 0), jobs,
      food: Math.round(real.reduce((n, p) => n + (p.eco.stock.food || 0) + (p.eco.stock.bread || 0), 0)),
      soldiers: total(by), field: Object.entries(by).filter(([k]) => k.startsWith('field:')).reduce((n, [, v]) => n + v, 0), by,
      gold: Math.round(h.gold), banCost: banCost(w, h), income: Math.round(incomeOf(w, h)), wages: Math.round(wagesOf(w, h.index).gold),
      stance: h.ai.stance || null, stage: STAGES[h.ai.stage ?? 0], opinion: opinionOfYou(h.index),
      wars: FACTIONS.filter(o => o !== h && o.alive && !o.bandit && w.atWar(h.index, o.index)).map(o => (o.index === 0 ? 'you' : o.short)),
    };
  });
  const mine = w.pois.filter(p => p.owner === 0);
  return { t: Math.round(w.time), houses, you: { places: mine.length, gold: Math.round(FACTIONS[0].gold), soldiers: total(soldiers(0)) } };
}
function record() { rows.push({ ...snapshot(), ledger: JSON.parse(JSON.stringify(L)) }); }

// Steps the world as the game does (0.05 s) up to `until` seconds, a row each `every` seconds; returns after
// `budget` ms of real time so the page answers. A passive player is conquered in some runs: the minute is
// noted and the world run on, since the houses are what is measured.
export function run(until, every = 60, budget = 20000) {
  const t0 = performance.now();
  while (w.time < until - 1e-6) {
    if (performance.now() - t0 > budget) return { done: false, time: w.time };
    if (w.winner !== null) {
      if (fell === null) { fell = +(w.time / 60).toFixed(1); logs.push(`${fell} ## the campaign was won by side ${w.winner}; run on for measurement`); }
      w.winner = null;
    }
    const before = w.time;
    w.update(0.05);
    if (w.encounter) w.autoResolve(w.encounter);
    if (w.time === before) return { done: true, time: w.time, stuck: true };
    if (Math.floor(w.time / 5) !== Math.floor(before / 5)) { for (const p of w.pois) wrapPop(p); count(); ties(); }
    if (Math.floor((w.time + 1e-6) / every) !== Math.floor((before + 1e-6) / every)) record();
  }
  return { done: true, time: w.time };
}
// The friendships and rivalries standing at the end, and any that ever stood between people of the great houses.
const everTied = new Map();
// Binding marriages between houses standing at minute 90, and wards between houses ever taken.
let married90 = null;
function ties() {
  if (married90 === null && w.time >= 5400) {
    const g = w.houses.filter(H => H.index && !H.bandit && !H.invader && H.alive !== false).map(H => H.index);
    married90 = [];
    for (const a of g) for (const b of g) if (a < b && married(w, a, b)) married90.push([a, b]);
  }
  for (const t of w.ties || []) {
    const side = pid => { const p = w.people.find(q => q.pid === pid); return p ? p.side ?? p.family ?? null : null; };
    const a = side(t.a), b = side(t.b);
    if (a > 0 && b > 0) everTied.set(`${t.a}:${t.b}:${t.kind}`, { kind: t.kind, t: t.at, a, b });
  }
}
export const results = () => ({ rows, logs, fell, tally, ties: [...everTied.values()], married90 });
export const world = () => w;
