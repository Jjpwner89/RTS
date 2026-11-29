#!/usr/bin/env node
// Turns a run log (the game menu's "Download run log"; src/world/runlog.js) into tables. Plain Node, no packages.
//
//   node tools/runlog/report.mjs <log.json>               one run: tables over time, flags, fights and captures
//   node tools/runlog/report.mjs <log.json> <other.json>  two runs side by side, to compare them
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const BROKE = 25;      // gold at or under this, two snapshots running: bankrupt
const SHRUNK = 0.05;   // this share of its people gone since the last snapshot, or any place lost: shrunk
const PEOPLE = 5;      // ... and at least this many people

const MEASURES = [
  ['People', s => s.people],
  ['Soldiers', s => s.soldiers.total],
  ['Soldiers: levy/trained/veterans/knights/hired', s => ['levy', 'trained', 'veterans', 'knights', 'hired'].map(k => s.soldiers.garrison[k] + s.soldiers.field[k]).join('/')],
  ['Gold', s => s.gold],
  ['Places', s => s.places],
  ['Food, minutes', s => s.foodMin],
  ['People without work', s => s.idle],
  ['Taxes, gold a minute', s => Math.round(s.flows.taxes)],
  ['Wages, gold a minute (soldiers and hired)', s => Math.round(s.flows.wages + s.flows.hired)],
];

function load(file) {
  let log;
  try { log = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { fail(`${file}: ${e.message}`); }
  if (log?.head?.kind !== 'run log' || !Array.isArray(log.snapshots) || !log.snapshots.length) fail(`${file} is not a run log, or holds no snapshots`);
  return { file, head: log.head, snaps: log.snapshots };
}
function fail(why) {
  console.error(why);
  process.exit(1);
}

// ---- words and columns ----

const short = name => name.replace(/^House /, '');
const sidesOf = log => log.snaps.at(-1).sides.map(s => ({ id: s.id, name: short(s.name) }));
const nameIn = log => {
  const names = Object.fromEntries(sidesOf(log).map(s => [s.id, s.name]));
  return id => names[id] || { outlaws: 'outlaws', free: 'free folk', norrhold: 'Norrhold' }[id] || id;
};
const cell = (v, w) => String(v).padStart(w);
// A side's column in one run's table: wide enough for its name and its longest value.
const width = (log, side, f) => Math.max(7, side.name.length, ...log.snaps.map(s => String(value(s, side.id, f)).length));
const at = (s, id) => s.sides.find(x => x.id === id);
const value = (s, id, f) => { const side = at(s, id); return !side ? '' : !side.alive ? '-' : f(side); };

function table(title, rows) {
  console.log(`\n${title}`);
  for (const r of rows) console.log(r);
}

// One run's columns for a measure: a header and a line for each snapshot (none: blank).
function columns(log, f) {
  const sides = sidesOf(log).map(s => ({ ...s, w: width(log, s, f) }));
  return {
    head: `${cell('min', 6)} ${sides.map(s => cell(s.name, s.w)).join(' ')}`,
    line: s => (s ? `${cell(s.min, 6)} ${sides.map(x => cell(value(s, x.id, f), x.w)).join(' ')}` : null),
  };
}

// ---- what to look at ----

function flags(log) {
  const out = [], name = nameIn(log);
  log.snaps.forEach((s, i) => {
    const before = log.snaps[i - 1];
    for (const side of s.sides) {
      if (!side.alive) continue;
      const was = before && at(before, side.id), who = `min ${String(s.min).padStart(5)}  ${name(side.id).padEnd(10)}`;
      if (was && side.gold <= BROKE && was.gold <= BROKE) out.push(`${who} bankrupt: ${was.gold} then ${side.gold} gold`);
      // (the arrière-ban's men come from beyond the village people, and the hired from nowhere, so the flag says how many)
      if (side.soldiers.total > side.people) out.push(`${who} more soldiers than people: ${side.soldiers.total} to ${side.people} (${side.soldiers.ban} of the arrière-ban, ${side.soldiers.garrison.hired + side.soldiers.field.hired} hired)`);
      if (!was) continue;
      const lost = [];
      if (side.places < was.places) lost.push(`places ${was.places} to ${side.places}`);
      if (was.people - side.people >= Math.max(PEOPLE, was.people * SHRUNK)) lost.push(`people ${was.people} to ${side.people}`);
      if (lost.length) out.push(`${who} shrunk: ${lost.join(', ')}`);
    }
  });
  return out;
}

function news(log) {
  const name = nameIn(log), out = { battles: [], taken: [], wars: [] };
  const min = n => `min ${String(n).padStart(5)}`;
  for (const s of log.snaps) {
    const N = s.since;
    for (const b of N.battles) out.battles.push(`${min(b.min)}  ${b.kind.padEnd(7)} ${String(b.place).padEnd(18)} ${name(b.by)} ${b.attackers} against ${name(b.on)} ${b.defenders}: ${name(b.won === 'attacker' ? b.by : b.on)} won`);
    for (const t of N.taken) out.taken.push(`${min(t.min)}  ${t.place.padEnd(18)} ${name(t.from)} to ${name(t.to)}${t.how === 'taken' ? '' : ` (${t.how})`}`);
    for (const w of N.wars) out.wars.push(`${min(w.min)}  ${w.what === 'declared' ? `${name(w.by)} declared war on ${name(w.on)}` : `${name(w.by)} and ${name(w.on)} made peace`}`);
    for (const f of N.fell) out.wars.push(`${min(f.min)}  ${name(f.house)} fell`);
  }
  return out;
}

// Where each side stands at the last snapshot.
function standing(log) {
  const s = log.snaps.at(-1), name = nameIn(log);
  return s.sides.map(x => {
    if (!x.alive) return `  ${name(x.id).padEnd(10)} fallen`;
    const arms = Object.entries(x.soldiers.units).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`).join(', ');
    const field = Object.values(x.soldiers.field).reduce((a, b) => a + b, 0);
    return [`  ${name(x.id).padEnd(10)} ${x.rank}${x.stage ? `, ${x.stage.toLowerCase()}` : ''}: ${x.places} places (${x.walled} walled), ${field} men in the field${x.banOut ? ', ban called' : ''}`
      + `${x.charters.length ? `, charters ${x.charters.join(' ')}` : ''}${x.wars.length ? `, at war with ${x.wars.map(w => `${name(w.with)}${w.score === null ? '' : ` (${w.score})`}`).join(' ')}` : ''}`
      + `${x.opinion === null ? '' : `, thinks of you ${x.opinion}`}`,
    `             wood ${x.stores.wood}, stone ${x.stores.stone}, planks ${x.stores.planks}, iron ${x.stores.iron}; men: ${arms || 'none'}`].join('\n');
  });
}

function threats(log) {
  return log.snaps.map(s => {
    const o = s.outlaws, men = o.hideouts.reduce((n, h) => n + h.men, 0);
    const north = s.north ? `; north wave ${s.north.wave}, ${s.north.camps} camps, next ${s.north.nextSize} in ${Math.round(s.north.nextIn / 60)} min` : '';
    return `  min ${String(s.min).padStart(5)}  hideouts ${o.hideouts.length}, men ${men}${o.king ? `; outlaw king ${o.king.name}, ${o.king.men} men` : ''}${north}`;
  });
}

function about(log, label) {
  const first = log.snaps[0], last = log.snaps.at(-1), o = last.options;
  console.log(`${label}${basename(log.file)}: campaign ${log.head.id}, seed ${log.head.seed}${o.test ? `, ${o.test} test world` : ''}`);
  console.log(`  ${log.snaps.length} snapshots, minute ${first.min} to ${last.min}; ${o.size} realm, ${o.rivals} rivals (${o.aggression}), ${o.winter || 'mild'} winter${o.ironman ? ', ironman' : ''}, build ${last.build || 'unstamped'}`);
}

function lists(log, label) {
  const F = flags(log), N = news(log), none = list => (list.length ? list.map(l => `  ${l}`) : ['  none']);
  if (label) console.log(`\n======== ${label}${basename(log.file)} ========`);
  table(`Flags (bankrupt: ${BROKE} gold or less twice running; shrunk: a place lost, or ${SHRUNK * 100}% of its people)`, none(F));
  table('Fights', none(N.battles));
  table('Places that changed hands', none(N.taken));
  table('Wars and falls', none(N.wars));
  table(`Where each stands at minute ${log.snaps.at(-1).min}`, standing(log));
  table(`Your places at minute ${log.snaps.at(-1).min}`, log.snaps.at(-1).places.map(p => `  ${p.name.padEnd(18)} ${p.kind.padEnd(9)} ${String(p.people).padStart(4)} people, ${String(p.idle).padStart(3)} idle, food ${String(p.foodMin).padStart(5)} min, garrison ${String(p.garrison).padStart(3)}${p.run === 'you' ? '' : `, held by ${p.run}`}${p.held ? `: ${p.held}` : ''}`));
  table('Outlaws and the north', threats(log));
}

// ---- printing ----

const files = process.argv.slice(2);
if (files.length < 1 || files.length > 2) fail('usage: node tools/runlog/report.mjs <log.json> [other.json]');
const logs = files.map(load);

if (logs.length === 1) {
  const [log] = logs;
  about(log, '');
  for (const [title, f] of MEASURES) {
    const C = columns(log, f);
    table(title, [C.head, ...log.snaps.map(C.line)]);
  }
  lists(log, '');
} else {
  const [A, B] = logs;
  about(A, 'A: ');
  about(B, 'B: ');
  // Snapshots of the two runs are paired by the five minutes they fall in.
  const slot = (log, s) => Math.floor(s.min / log.head.every + 1e-6) * log.head.every;
  const slots = [...new Set(logs.flatMap(log => log.snaps.map(s => slot(log, s))))].sort((a, b) => a - b);
  const pick = (log, k) => log.snaps.filter(s => slot(log, s) === k).at(-1);
  for (const [title, f] of MEASURES) {
    const [a, b] = [columns(A, f), columns(B, f)], blank = ' '.repeat(a.head.length);
    table(title, [`${cell('A', 6)}${blank.slice(6)} | ${cell('B', 6)}`, `${a.head} | ${b.head}`,
      ...slots.map(k => `${a.line(pick(A, k)) ?? blank} | ${b.line(pick(B, k)) ?? ''}`)]);
  }
  lists(A, 'A: ');
  lists(B, 'B: ');
}
