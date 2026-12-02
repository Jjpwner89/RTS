// Usage: node --experimental-vm-modules tools/headless/wall-campaign.mjs --out /absolute/audit/path
// Defaults: real passive campaigns, seeds 11,29,73, snapshots at 0,15,30,60,90,120 minutes.
// Smoke: add --seeds 11 --minutes 0,0.1. No server or browser storage is opened.
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2), get = (key, fallback) => { const i = args.indexOf(key); return i < 0 ? fallback : args[i + 1]; };
if (args.includes('--help')) {
  console.log('node --experimental-vm-modules tools/headless/wall-campaign.mjs --out DIRECTORY [--root CHECKOUT] [--seeds 11,29,73] [--minutes 0,15,30,60,90,120]');
  process.exit(0);
}
const root = path.resolve(get('--root', fileURLToPath(new URL('../../', import.meta.url))));
const out = get('--out', null);
if (!out) throw Error('--out is required; use a disposable audit directory, never the served game or campaign-save directory');
const output = path.resolve(out), seeds = get('--seeds', '11,29,73').split(',').map(Number);
const minutes = [...new Set([0, ...get('--minutes', '0,15,30,60,90,120').split(',').map(Number)])].sort((a, b) => a - b);
if (![...seeds, ...minutes].every(n => Number.isFinite(n) && n >= 0)) throw Error('Invalid seeds or snapshot minutes');
if (!vm.SourceTextModule) throw Error('Run node with --experimental-vm-modules');
await fs.mkdir(output, { recursive: true });

// Only presentation modules are replaced. Town, terrain heights/trees, Walls, planner, AI and economy are real.
const stubs = {
  'src/audio.js': 'export const audio = new Proxy({}, {get: () => () => {}});',
  'src/nature.js': 'export const TREES=null,TREE_LOD={}; export function paint(){} export function bare(){} export function nearAndFar(){}',
  'src/scenery.js': 'export function groundMaterial(){} export function treeMaterial(){} export function tick(){}',
  'src/look.js': 'export function year(){return 0;}',
};
const sourceFiles = new Map();
function git(...args) { try { return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } }
const commit = git('rev-parse', 'HEAD'), status = git('status', '--short');
const summary = [];
let interrupted = false;
process.on('SIGTERM', () => { interrupted = true; });
for (const seed of seeds) {
  const messages = [], modules = new Map(), began = performance.now();
  const log = (level, values) => { const text = values.map(v => v?.stack || String(v)).join(' '); messages.push({ level, text }); if (level === 'error') console.error(text); };
  const ctx = vm.createContext({ console: { log: (...v) => log('log', v), warn: (...v) => log('warn', v), error: (...v) => log('error', v) },
    URL, URLSearchParams, structuredClone, performance, setTimeout, clearTimeout, location: { search: '' } });
  async function moduleFor(file) {
    if (!modules.has(file)) modules.set(file, (async () => {
      const real = await fs.readFile(path.join(root, file), 'utf8');
      sourceFiles.set(file, createHash('sha256').update(real).digest('hex'));
      return new vm.SourceTextModule(stubs[file] ?? real, { context: ctx, identifier: file,
        initializeImportMeta(meta) { meta.url = pathToFileURL(path.join(root, file)).href; } });
    })());
    return modules.get(file);
  }
  const main = await moduleFor('tools/headless/wall-campaign.js');
  await main.link((spec, parent) => moduleFor(spec === 'three' ? 'vendor/three/build/three.module.js'
    : spec.startsWith('three/addons/') ? 'vendor/three/examples/jsm/' + spec.slice(13)
    : spec.startsWith('/') ? spec.slice(1) : path.posix.normalize(path.posix.join(path.posix.dirname(parent.identifier), spec))));
  await main.evaluate();
  const sim = main.namespace, filename = path.join(output, `study-seed-${seed}.json`);
  async function persist(complete) {
    const result = sim.result();
    result.runner = { commit, status, seconds:(performance.now()-began)/1000, complete, presentationStubs:Object.keys(stubs), sourceSHA256:Object.fromEntries(sourceFiles) };
    result.console = messages;
    await fs.writeFile(filename + '.tmp', JSON.stringify(result));
    await fs.rename(filename + '.tmp', filename);
    return result;
  }
  console.log(`Seed ${seed}: starting normal campaign`);
  console.log(JSON.stringify(sim.start(seed)));
  await persist(false);
  for (const minute of minutes.filter(n => n > 0)) {
    let state;
    do { state = sim.run(minute * 60, 4000); console.log(`Seed ${seed}: ${(state.time / 60).toFixed(1)} minutes, ${state.events} events`); await new Promise(setImmediate); } while (!state.done && !interrupted);
    console.log(JSON.stringify(sim.snapshot()));
    await persist(false);
    if (interrupted) break;
  }
  const result = await persist(!interrupted);
  const row = { seed, file: filename, minutes: result.time / 60, seconds: result.runner.seconds, snapshots: result.history.length,
    projects: result.events.filter(e => e.event === 'project-started').length, events: result.events.length,
    errors: result.errors, consoleErrors: messages.filter(m => m.level === 'error'), warnings: messages.filter(m => m.level === 'warn').length };
  summary.push(row); console.log(JSON.stringify(row));
  await fs.writeFile(path.join(output, seeds.length === 1 ? `summary-${seed}.json` : 'summary.json'), JSON.stringify(summary, null, 2));
  if (row.errors.length || row.consoleErrors.length) process.exitCode = 1;
  if (interrupted) { process.exitCode = 130; break; }
}
