// Consistency checks (HOW_WE_BUILD.md section 4). Type checks() in the browser console on
// world.html, town.html, battle.html or muster.html: it looks over whatever is loaded and
// prints what passes and what fails. It only reads: nothing in the game is changed, and the
// save check reloads a copy of the campaign in a hidden frame, never the save slots.
//
// checks()                 everything, the asset and save checks included (a second or two)
// checks({ quick: true })  skips the asset and save checks
// checks({ quiet: true })  returns the results without printing
//
// Each page loads this with one marked line before its own script, so errors from the
// first frame on are counted. Add a check whenever you fix a bug one could have caught:
// write it with check(group, name, fn) below, fn returning a list of problems (strings) or
// { warn: [...] } for things that are suspect rather than wrong.

// ---- watching from the moment the page loads ----

// Errors, wherever they come from.
const errors = [];
const keep = text => { if (errors.length < 50) errors.push(String(text).slice(0, 300)); };
const consoleError = console.error.bind(console);
console.error = (...a) => { keep(a.map(x => x?.stack || x?.message || x).join(' ')); consoleError(...a); };
const unpainted = url => String(url || '').includes('/assets/art/moments/');   // (a card whose painting is not made yet shows none)
addEventListener('error', e => unpainted(e.target?.src) || keep(e.message ? `${e.message} (${e.filename?.split('/').pop()}:${e.lineno})` : `failed to load ${e.target?.src || e.target?.href || e.target?.tagName}`), true);
addEventListener('unhandledrejection', e => keep(`unhandled: ${e.reason?.stack || e.reason}`));
// Files that failed to load. The page's own resource list stops at 250 entries, so watch as they come.
const failedLoads = new Set();
try {
  new PerformanceObserver(list => { for (const e of list.getEntries()) if (e.responseStatus >= 400 && !unpainted(e.name)) failedLoads.add(`${e.responseStatus} ${e.name.replace(location.origin, '')}`); })
    .observe({ type: 'resource', buffered: true });
} catch { /* an older browser: the list below still catches the first 250 */ }

// Who has stood in the same spot while busy, sampled every two seconds of real time and
// measured in game time (a paused game is nobody's fault).
const STUCK = 60, SAMPLE = 2000, MOVED = 3;
const stand = new WeakMap();   // villager or regiment → { x, z, since }
const watchedFrom = new WeakMap();   // battle → game time it was first sampled
// Men in a river's deep channel, the most at once per regiment: standing there (no order) or
// fighting there short of a swim, and separately on the march though their regiment isn't
// swimming (battle.js r.swim: a long detour to the crossing, about 70 m, is swum).
const wetStand = new WeakMap(), wetMarch = new WeakMap();   // regiment → { n, at, x, z }
const WET = 3;   // one or two men a step off a ford's edge for a moment aren't a regiment in the water
function sampleStuck() {
  for (const { battle, town } of scenes()) {
    const now = battle.time;
    if (!watchedFrom.has(battle) || now < watchedFrom.get(battle)) watchedFrom.set(battle, now);
    const note = (o, x, z, busy) => {
      const k = stand.get(o);
      if (!busy || !k || Math.hypot(x - k.x, z - k.z) > MOVED || now < k.since) stand.set(o, { x, z, since: now, busy });
    };
    // villagers walking somewhere (walk() sets v.v) with a job to do
    for (const v of town?.villagers || []) note(v, v.x, v.z, !v.hidden && ['haul', 'build', 'work', 'flee', 'idle'].includes(v.state) && v.v > 0 && (v.state !== 'idle' || !!v.task));
    // regiments marching to an order and not fighting
    for (const r of battle.regs) note(r, r.cx, r.cz, !r.gone && !r.routing && !!r.dest && !(r.engaged > 0));
    // men in a river's deep channel (not on a bridge's deck), routers aside
    if (battle.river) for (const r of battle.regs) {
      if (r.gone || r.routing) continue;
      let stood = 0, marched = 0;
      for (const s of r.soldiers) if (live(s) && battle.waterAt(s.x, s.z) >= 2 && !battle.river.onBridge?.(s.x, s.z)) { if ((!r.dest && !r.targetReg) || (s.target && !r.swim)) stood++; else if (!r.swim) marched++; }
      if (stood > (wetStand.get(r)?.n || 0)) wetStand.set(r, { n: stood, at: now, x: r.cx, z: r.cz });
      if (marched > (wetMarch.get(r)?.n || 0)) wetMarch.set(r, { n: marched, at: now, x: r.cx, z: r.cz });
    }
  }
}
setInterval(() => { try { sampleStuck(); } catch { /* the checks never break the game */ } }, SAMPLE);
const stuckFor = (o, battle) => { const k = stand.get(o); return k?.busy ? battle.time - k.since : 0; };

// ---- throwaway worlds ----

// A throwaway world puts its own houses into the one global list. While they are there the page
// must neither run nor draw (both read the list: running checks() on the king world stopped the
// game, 2026-11-28), so every check that builds one does it in here: the page's loop holds while
// window.scratchHouses is up (campaign.js frame), and the real houses go back when it is done.
async function withScratchHouses(fn) {
  const { FACTIONS } = await import('./world/world.js'), mine = [...FACTIONS], E = await import('./economy.js'), winter = E.winterNow();
  window.scratchHouses = (window.scratchHouses || 0) + 1;
  try { return await fn(FACTIONS); }
  finally { FACTIONS.length = 0; FACTIONS.push(...mine); E.setWinter(winter); window.scratchHouses--; }
}

// ---- what is loaded ----

const page = location.pathname.split('/').pop() || 'index.html';

// Every running battle and village: the page's own, and on the world map every village
// that runs (held, stormed or looked round) and the field battle on screen.
function scenes() {
  const g = window.game, out = [], seen = new Set();
  const add = (battle, town, label, poi = null) => {
    if (!battle || seen.has(battle)) return;
    seen.add(battle);
    out.push({ battle, town, label, poi });
  };
  if (!g) return out;
  if (g.world) {
    const c = g.current;
    if (c?.town) add(c.town.battle, c.town, `${c.poi?.name || 'village'}${c.look ? ' (look-round)' : ''}`, c.poi);
    if (c?.battle) add(c.battle, null, 'field battle');
    for (const p of g.world.pois) if (p.town) add(p.town.battle, p.town, p.name, p);
  } else if (g.town) add(g.battle, g.town, 'village');
  else if (g.battle) add(g.battle, null, 'battle');
  return out;
}

// The village whose panels are on screen, if any.
function shownTown() {
  const g = window.game;
  return g?.world ? g.current?.town || null : g?.town || null;
}

// ---- the checks ----

const results = [];
let group = '';
async function check(name, fn) {
  try {
    const r = await fn();
    if (r === null) return results.push({ group, name, status: 'skip', detail: [] });
    const fails = Array.isArray(r) ? r : r?.fail || [], warns = r?.warn || [];
    results.push({ group, name, status: fails.length ? 'fail' : warns.length ? 'warn' : 'pass', detail: fails.length ? fails : warns });
  } catch (e) {
    results.push({ group, name, status: 'fail', detail: [`the check itself threw: ${e.message}`] });
  }
}
const bad = n => typeof n !== 'number' || !Number.isFinite(n);
const live = s => s.alive && !s.gone;
const sample = (list, n = 6) => (list.length > n ? [...list.slice(0, n), `… and ${list.length - n} more`] : list);
const at = o => `(${Math.round(o.x)}, ${Math.round(o.z)})`;

// Opinion is summed, never stored (world/opinion.js): what house h's lord remembers of you, mark by mark ...
const lordRec = (s, h) => s.people.find(p => p.pid === s.houses[h].lordPid);
const aboutYou = (s, h) => (lordRec(s, h)?.marks || []).filter(m => m.of === s.houses[0].lordPid);
const unclipped = (O, s, a, b) => O.opinionOf(s, a, b).why.reduce((n, [v]) => n + v, 0);
// ... and, for a check that wants him to think `n` of you (O: world/opinion.js), the one lasting mark that makes it so.
function setOpinion(O, s, h, n) {
  O.unsway(s, h, 'checks');
  O.sway(s, h, n - unclipped(O, s, lordRec(s, h), s.houses[0].lordPid), 'checks', Infinity);
}

// Stores: nothing negative or broken in any building's goods.
function storeProblems(holders, label) {
  const out = [];
  for (const b of holders) for (const part of ['store', 'incoming', 'reserved']) for (const [g, n] of Object.entries(b[part] || {})) {
    if (bad(n)) out.push(`${label}: ${b.B?.name || b.kind} ${part}.${g} is ${n}`);
    else if (n < -1e-6) out.push(`${label}: ${b.B?.name || b.kind} ${part}.${g} is ${n.toFixed(2)}`);
  }
  return out;
}

// Whether a place's numbers say it is walled. Mirrors World.storm() and campaign.js's
// warning; when the place generator gives one answer for every view, ask it instead.
let walledPlace = () => false;   // places.js, loaded with the world checks
const saysWalled = p => walledPlace(p);
const wallsOf = (battle, side) => battle.walls.pieces.filter(q => q.side === side && q.state !== 'site').length;

async function battleChecks({ battle, town, label }) {
  const regs = battle.regs.filter(r => !r.gone);
  const { ARMOUR, canShield } = await import('./battle.js');

  await check(`${label}: regiments add up`, () => {
    const out = [];
    for (const r of regs) {
      // a captain stands with his regiment but isn't one of its men
      const alive = r.soldiers.filter(s => live(s) && !s.captain).length;
      if (r.alive !== alive) out.push(`${r.name} (side ${r.side}): says ${r.alive} alive, has ${alive} soldiers standing`);
      if (r.alive < 0 || r.alive > Math.max(r.initial, r.soldiers.length)) out.push(`${r.name}: ${r.alive} alive of ${r.initial}`);
      if (!ARMOUR[r.armour]) out.push(`${r.name}: unknown armour "${r.armour}"`);
      if (r.shield && !canShield(r.T.key)) out.push(`${r.name}: a shield on ${r.T.key}, who can't carry one`);
      if (r.T.range && (bad(r.ammo) || r.ammo < 0 || r.ammo > r.maxAmmo + 1e-6)) out.push(`${r.name}: ammo ${r.ammo} of ${r.maxAmmo}`);
      if (r.engine && (bad(r.engine.hp) || r.engine.hp < 0)) out.push(`${r.name}: engine hp ${r.engine.hp}`);
      if (bad(r.morale)) out.push(`${r.name}: morale ${r.morale}`);
    }
    return sample(out);
  });

  // Each man standing has an instance in his look's meshes (view.js syncSoldiers), however late his regiment came.
  await check(`${label}: every living man on the field is drawn`, async () => {
    const view = (await import('./view.js')).viewOf.get(battle);
    if (!view) return null;
    view.syncSoldiers();   // (what the next frame does: a regiment that joined this moment is handed out first)
    const lost = {};
    for (const m of Object.values(view.meshes)) m.list.forEach((s, i) => { if (s.instance !== i) lost[s.reg.name] = (lost[s.reg.name] || 0) + 1; });
    for (const s of battle.soldiers) if (live(s) && !Object.values(view.meshes).some(m => m.list[s.instance] === s)) lost[s.reg.name] = (lost[s.reg.name] || 0) + 1;
    return sample(Object.entries(lost).map(([n, k]) => `${n}: ${k} men not drawn`));
  });

  await check(`${label}: nobody lost off the map`, () => {
    const out = [];
    for (const s of battle.soldiers) if (live(s) && (bad(s.x) || bad(s.z) || bad(s.y) || bad(s.hp))) out.push(`${s.reg.name}: a soldier at (${s.x}, ${s.z}) with ${s.hp} hp`);
    for (const r of regs) if (bad(r.cx) || bad(r.cz)) out.push(`${r.name}: centre at (${r.cx}, ${r.cz})`);
    for (const v of town?.villagers || []) if (bad(v.x) || bad(v.z)) out.push(`villager ${v.id} (${v.state}) at (${v.x}, ${v.z})`);
    return sample(out);
  });

  // A shooter shows his shot (loose, span, throw) only while he stands: one walking off mid-reload walks rather than
  // gliding in the pose (view.js soldierClip). Asked of a copy of each moving shooter, so nothing is changed.
  const anim = await import('./anim.js');
  if (anim.animReady()) await check(`${label}: nobody shoots on the move`, async () => {
    const out = [], { unitModel } = await import('./models.js'), { soldierClip } = await import('./view.js'), seen = {};
    for (const r of regs) {
      if (!r.T.range) continue;
      const info = unitModel(r.T.key)?.anim;
      if (!info || info.horse) continue;
      const shots = ['Bow_Loose', 'Crossbow_Span', 'Javelin_Throw'].map(n => anim.clipOf(info.rig, n)).filter(Boolean);
      let n = 0;
      for (const s of r.soldiers) if (live(s) && s.v >= 0.4 && shots.includes(soldierClip({ ...s }, battle, info, seen).c)) n++;
      if (n) out.push(`${r.name} (side ${r.side}): ${n} men walking or running in their shooting pose`);
    }
    return sample(out);
  });

  // The dead lie down: two seconds after he falls a man is flat, posed in the death he shows (view.js soldierClip;
  // measured: the top of the posed man under 0.9 m, and a rider's horse down too, its back under 1.2 m though it may
  // hold its head up) or toppled whole (view.js fallsInClip), never standing dead in his rest pose.
  await check(`${label}: every dead man lies down within 2 s`, async () => {
    const out = [], { unitModel } = await import('./models.js'), { lookChain } = await import('./battle.js'), { fallsInClip, soldierClip } = await import('./view.js');
    const tops = new Map(), standing = new Map(), shown = {}, H = anim.clipOf('horse', 'Death');
    const nameOf = (rig, c) => Object.entries(anim.clipNames(rig)).find(([, x]) => x.start === c?.start)?.[0];
    // the top of the posed man, and of his horse's middle (its back, not its head and neck: vertices within 0.6 m of
    // its length's middle)
    const topOf = (key, model, info, name, frame) => {
      const k = [key, name, frame].join('/');
      if (!tops.has(k)) {
        const p = anim.poseOf(model.gear, info.rig, name, 'Death', frame), B = model.gear.attributes.aBones;
        let man = -Infinity, horse = -Infinity;
        for (let i = 0; i < B.count; i++) {
          if (B.getX(i) < 128) man = Math.max(man, p[i * 3 + 1]);
          else if (Math.abs(p[i * 3 + 2]) < 0.6) horse = Math.max(horse, p[i * 3 + 1]);
        }
        tops.set(k, { man, horse });
      }
      return tops.get(k);
    };
    for (const s of battle.soldiers) {
      if (s.alive || s.gone || battle.time - (s.diedAt ?? battle.time) < 2) continue;
      const key = lookChain(s.reg.T.key).find(k => unitModel(k)), model = key && unitModel(key), info = anim.animReady() && model?.anim;
      let flat = s.fall >= 1;
      if (info && fallsInClip(info, s)) {
        const c = soldierClip(s, battle, info, shown).c, top = topOf(key, model, info, nameOf(info.rig, c), Math.min(c.frames - 1, Math.floor((battle.time - s.diedAt) * c.fps)));
        flat = top.man < 0.9 && (!info.horse || (H && top.horse < 1.2));
      }
      if (!flat) standing.set(s.reg.name, (standing.get(s.reg.name) || 0) + 1);
    }
    for (const [name, n] of standing) out.push(`${name}: ${n} dead still on their feet`);
    return sample(out);
  });

  await check(`${label}: nobody stuck for over a minute`, () => {
    const out = [];
    for (const r of regs) { const t = stuckFor(r, battle); if (t > STUCK) out.push(`${r.name} has had an order for ${Math.round(t)}s and not moved, at ${at({ x: r.cx, z: r.cz })}`); }
    for (const v of town?.villagers || []) { const t = stuckFor(v, battle); if (t > STUCK) out.push(`villager ${v.id} (${v.state}${v.task?.kind ? ', ' + v.task.kind : ''}${v.job ? ' at the ' + v.job.B.name : ''}) walking on the spot for ${Math.round(t)}s at ${at(v)}`); }
    const ran = Math.round(battle.time - (watchedFrom.get(battle) ?? battle.time));
    return out.length ? sample(out) : ran < STUCK ? { warn: [`watched for only ${ran}s of game time, so this can't see a minute's sticking yet`] } : [];
  });

  // Nobody stands or fights in a river's deep channel (battle.js keeps men from stepping or
  // being shoved off a bank, ford or bridge into it): now, and at any time since the page
  // loaded, sampled every two seconds. A bridge's deck is dry; routers run where they can; a
  // regiment caught mid-swim is swimming, not standing.
  if (battle.river) await check(`${label}: nobody standing or fighting in deep water`, () => {
    const out = [], deep = s => live(s) && battle.waterAt(s.x, s.z) >= 2 && !battle.river.onBridge?.(s.x, s.z);
    for (const r of regs) {
      if (r.routing) continue;
      const now = r.soldiers.filter(s => deep(s) && ((!r.dest && !r.targetReg) || (s.target && !r.swim))).length, k = wetStand.get(r);
      if (now) out.push(`${r.name} (side ${r.side}): ${now} of ${r.alive} men standing or fighting in deep water now, at ${at({ x: r.cx, z: r.cz })}`);
      else if (k && k.n >= WET) out.push(`${r.name} (side ${r.side}): ${k.n} men standing or fighting in deep water at ${Math.round(k.at)}s, ${at(k)}`);
    }
    return sample(out);
  });

  // Regiments cross by a ford or bridge (battle.js riverWay) unless it is a long detour and they
  // swim (r.swim): men in the deep channel on the march of a regiment that isn't swimming
  // strayed or were shoved in.
  if (battle.river) await check(`${label}: nobody in deep water on the march but a swim`, () => {
    const out = [];
    for (const r of battle.regs) {
      const k = wetMarch.get(r);
      if (k && k.n >= WET) out.push(`${r.name} (side ${r.side}): ${k.n} men in deep water at once on the march, not swimming, at ${Math.round(k.at)}s, ${at(k)}`);
    }
    return sample(out);
  });

  const solid = town ? town.buildings.filter(b => b.state === 'active' && b.B.radius) : [];
  if (town) await check(`${label}: nobody inside a building`, () => {
    const out = [];
    const inside = (o, what) => {
      for (const b of solid) {
        if (b.B.gather?.node === 'field' && o.job === b) continue;   // a farm's footprint is its field, worked by its own people
        if (Math.hypot(o.x - b.x, o.z - b.z) < b.B.radius * 0.6) { out.push(`${what} inside the ${b.B.name} at ${at(b)}`); return; }
      }
      const k = town.keep;
      if (Math.hypot(o.x - k.x, o.z - k.z) < k.B.radius * 0.6) out.push(`${what} inside the keep`);
    };
    for (const v of town.villagers) if (!v.hidden && v.state !== 'soldier') inside(v, `villager ${v.id} (${v.state})`);
    for (const r of regs) { const s = r.soldiers.find(s => live(s) && !s.perch); if (s) inside(s, r.name); }
    return sample(out);
  });

  // (2026-11-20) Walkers once followed a road into a wall and went round by the gate and back.
  if (town) await check(`${label}: no walker's road runs through a wall`, () => {
    const out = [], nav = battle.nav;
    if (!nav.any) return out;
    for (const v of town.villagers) {
      const r = v.roadWay;
      if (!r?.pts?.length || r.i >= r.pts.length) continue;
      let a = v;
      for (const b of [...r.pts.slice(r.i), { x: r.tx, z: r.tz }]) {
        if (!nav.clear(0, a.x, a.z, b.x, b.z)) { out.push(`villager ${v.id} (${v.state}) is taking a road through a wall near ${at(b)}`); break; }
        a = b;
      }
    }
    return sample(out);
  });

  if (town) await check(`${label}: villagers and levies add up`, () => {
    const out = [];
    if (town.atWork + town.underArms !== town.population) out.push(`${town.atWork} at work + ${town.underArms} under arms ≠ ${town.population} people`);
    for (const v of town.villagers) {
      if (v.state === 'soldier' && !v.soldier) out.push(`villager ${v.id} is a soldier in no regiment`);
      if (v.state === 'soldier' && v.soldier && !v.soldier.alive && !v.dead) out.push(`villager ${v.id} is a fallen soldier still counted`);
    }
    for (const b of town.buildings) {
      for (const w of b.workers || []) if (!town.villagers.includes(w)) out.push(`the ${b.B.name} at ${at(b)} lists a worker who isn't in the village`);
      if ((b.workers?.length || 0) > town.jobs(b)) out.push(`the ${b.B.name} at ${at(b)} has ${b.workers.length} workers for ${town.jobs(b)} jobs`);
    }
    for (const r of regs) {
      if (!r.levy || r.side !== 0) continue;
      const men = town.villagers.filter(v => v.soldier?.reg === r && v.soldier.alive).length;
      if (men !== r.alive) out.push(`${r.name}: ${r.alive} men standing, ${men} of them villagers`);
      // the militia learn nothing a hall would train (economy.js blooded, disband)
      if (r.T.militia && (r.xp || r.vet)) out.push(`${r.name} are militia but carry experience (xp ${r.xp}, rank ${r.vet || 0})`);
    }
    return sample(out);
  });

  // An army marching into a village forms up beside the road it came in by, each regiment on
  // its own ground (economy.js formUp): not inside another regiment, on a building, the
  // keep, a wall, a road or a lane. A Count's host of 270 men by every road, then a second
  // host after it, laid out on this village as it stands; nothing is added to it.
  if (town && !town.hostile) await check(`${label}: armies marching in form up, each regiment on its own ground`, async () => {
    const { TYPES, filesFor } = await import('./battle.js');
    const host = [['knight', 20], ['cav', 20], ['spear', 60], ['sword', 60], ['archer', 40], ['crossbow', 40], ['maa', 30]];
    const make = () => host.map(([key, count]) => ({ T: TYPES[key], name: `${count} ${TYPES[key].name.toLowerCase()}`, count, alive: count, files: filesFor(TYPES[key], count), formation: 'line', side: 0 }));
    const overlap = (a, b) => town.blockPoints(a).some(p => town.inBlock(b, p, 1)) || town.blockPoints(b).some(p => town.inBlock(a, p, 1));
    const out = [];
    for (const angle of town.roadAngles?.length ? town.roadAngles : [0]) {
      const road = `the road at ${Math.round(angle * 180 / Math.PI)}°`;
      let taken = town.takenGround([]);
      for (const n of [1, 2]) {
        const regs = make();
        town.formUp(regs, angle, 40, taken);
        const blocks = regs.map(r => town.block(r, r.dest.x, r.dest.z, r.dest.angle));
        blocks.forEach((k, i) => {
          const r = regs[i];
          if (town.groundCost(k, [], [], true) === Infinity) out.push(`host ${n} by ${road}: the ${r.name} stand on a building, the keep, a wall, a road or a lane`);
          if (taken.some(o => overlap(k, o))) out.push(`host ${n} by ${road}: the ${r.name} stand in a regiment already there`);
          for (let j = 0; j < i; j++) if (overlap(k, blocks[j])) out.push(`host ${n} by ${road}: the ${r.name} stand in the ${regs[j].name}`);
        });
        taken = taken.concat(blocks);
      }
    }
    return sample(out);
  });

  // At peace a save can be made, and a save keeps neither soldiers outside a regiment nor
  // a routing regiment (save.js snapshot): such villagers would be lost.
  if (town) await check(`${label}: at peace, every soldier villager stands in a regiment`, () => {
    if (town.underAttack || town.hostile) return null;
    const out = [];
    for (const v of town.villagers) {
      if (v.state !== 'soldier') continue;
      const r = v.soldier?.reg;
      if (!v.soldier || !live(v.soldier) || !r || r.gone) out.push(`villager ${v.id} is a soldier with no living place in a regiment`);
      else if (r.routing) out.push(`villager ${v.id} is a soldier in ${r.name}, still routing after the fight`);
    }
    return sample(out);
  });

  // Raiders on your village's own land can be seen, so they can be clicked and answered; in
  // the trees they were hidden from a retinue and a right-click alike (economy.js openGround).
  if (town) await check(`${label}: raiders on the village's land are never hidden`, () => {
    if (!town.underAttack || town.hostile) return null;
    const og = town.battle.openGround, out = [];
    if (!og) return [`no open ground is set while ${town.attackers.length} attacking band(s) are in the village`];
    for (const g of town.attackers) for (const r of g.regs) {
      if (!r.gone && r.unseen && Math.hypot(r.cx - og.x, r.cz - og.z) < og.r) out.push(`${r.name} are hidden ${Math.round(Math.hypot(r.cx - og.x, r.cz - og.z))} m from the keep`);
    }
    return out;
  });

  // The militia can only be called out while the village is attacked (townhud.js).
  if (town && town === shownTown()) await check(`${label}: no Muster or Stand down at peace`, () => {
    if (town.underAttack) return null;
    const shown = [...document.querySelectorAll('#stock [data-act="muster"], #stock [data-act="standdown"]')].filter(el => el.offsetParent !== null);
    return shown.map(el => `the "${el.firstChild?.textContent.trim()}" button shows with no attack on`);
  });

  // The stuck badges (townlabels.js): the strip's counts add up to the stuck buildings, and the badges show
  // one per stuck building until there are many.
  if (town && town === shownTown() && !town.hostile) await check(`${label}: the stuck strip counts the stuck buildings`, async () => {
    const { STUCK, AFTER, FEW, MANY } = await import('./townlabels.js');
    const stuck = [town.keep, ...town.buildings].filter(b => b.state !== 'ruined' && !b.removed && STUCK.test(b.status || '') && b.stuckSince != null && town.time - b.stuckSince >= AFTER);
    const strip = document.querySelector('.town-labels .stuck-strip'), chips = strip && !strip.hidden ? [...strip.querySelectorAll('[data-k] b')].reduce((n, e) => n + +e.textContent, 0) : 0;
    // (a building behind the camera has no badge to draw)
    const cam = window.game.stage?.camera, V = cam?.position.constructor;
    const seen = stuck.filter(b => !cam || new V(b.x, town.heightAt(b.x, b.z) + (b.B.radius || 4) * 1.4 + 3, b.z).project(cam).z <= 1);
    const badges = document.querySelectorAll('.town-labels .stuck:not(.prio)').length, out = [];
    if (chips !== (stuck.length > FEW ? stuck.length : 0)) out.push(`${stuck.length} buildings stuck, the strip counts ${chips}`);
    if (stuck.length <= MANY && badges !== seen.length) out.push(`${stuck.length} buildings stuck (${seen.length} in front of the camera), ${badges} badges`);
    if (stuck.length > MANY && badges > 1) out.push(`${stuck.length} stuck: only the badge under the pointer should show, ${badges} do`);
    return out;
  });

  if (town) await check(`${label}: nothing negative in any store`, () => {
    const out = storeProblems(town.holders(), label);
    for (const [g, n] of Object.entries(town.stock)) if (bad(n) || n < -1e-6) out.push(`stock of ${g} is ${n}`);
    if (bad(town.purse?.gold)) out.push(`purse holds ${town.purse?.gold} gold`);
    return sample(out);
  });
}

// ---- the world map ----

async function worldChecks(w) {
  const { FACTIONS } = await import('./world/world.js');
  const { builtCount } = await import('./world/holdings.js');
  const places = await import('./world/places.js');
  walledPlace = places.walledPlace;
  group = 'World';

  // The campaign screen files every need under a tab, with its few words (ui/campaignhud.js).
  await check('every need says which tab it stands under, in a few words', async () => {
    const { alerts } = await import('./world/alerts.js'), { NEEDS } = await import('./ui/campaignhud.js');
    return sample(alerts(w).filter(a => a.level > 0 && !(NEEDS[a.cat] && a.short && a.short.length < 60)).map(a => `"${a.text.slice(0, 60)}": ${a.cat || 'no tab'}, "${a.short || ''}"`));
  });

  // The top bar on the map shows the map's own line, not the last fight's numbers (QC audit, 2026-11-21).
  if (window.game.mode === 'world') await check('the map bar shows no battle numbers', () =>
    /men standing/.test(document.getElementById('strength')?.textContent || '') ? [`it reads "${document.getElementById('strength').textContent}"`] : []);

  // An army marches at the pace of its slowest unit's class (world/march.js): horse and dogs fastest, foot slower,
  // engines slowest, and the world's marching step uses it.
  await check('marching: an army goes at its slowest unit, horse fastest and engines slowest', async () => {
    const { MARCH_LIVE, marchClass, marchPace, armyStep } = await import('./world/march.js');
    const out = [], foot = [{ key: 'spear', count: 40 }], horse = [{ key: 'cav', count: 20 }], dogs = [{ key: 'wardog', count: 20 }], ram = [{ key: 'ram', count: 10 }];
    const f = marchPace(MARCH_LIVE, foot), h = marchPace(MARCH_LIVE, horse), e = marchPace(MARCH_LIVE, ram);
    if (!(h > f * 1.4 && f >= e)) out.push(`horse ${h}, foot ${f}, engines ${e}: horse is not clearly faster, or the order is wrong`);
    if (marchPace(MARCH_LIVE, [...horse, ...foot]) !== f || marchPace(MARCH_LIVE, [...foot, ...ram]) !== e || marchPace(MARCH_LIVE, [...horse, ...dogs]) !== h) out.push('a mixed army is not at its slowest unit\'s pace');
    if (marchClass([]) !== 'foot') out.push('an army with no units is not foot');
    if (Math.abs(armyStep(w, { units: foot, side: 1 }) - f * (w.winter ? 0.85 : 1)) > 1e-9) out.push('armyStep does not march at that pace');
    return out;
  });

  // Every timer that waits on marching is scaled to the pace the game runs on (world/march.js SLOW; the creator chose C
  // with the raid break-off at 30 s, 2026-11-23): partners can reach a meeting, a host's gathering and the herald's words
  // agree, a call-out of the ban leaves time in the field, carts feed an army as far as they used to, and wagons keep up.
  await check('marching: the timers that wait on it follow the pace', async () => {
    const { MARCH_LIVE, SLOW, marchPace } = await import('./world/march.js');
    const { HOST_GATHER } = await import('./world/diplomacy.js'), { MEET_WAIT } = await import('./world/rivals.js');
    const { ARRIERE } = await import('./world/arriere.js'), { CARRY, EAT } = await import('./world/supply.js'), { RELIEF } = await import('./economy.js');
    const out = [], foot = marchPace(MARCH_LIVE, [{ key: 'spear', count: 1 }]), tol = 0.98;
    if (HOST_GATHER < 120 * SLOW * tol) out.push(`the league's host gathers for ${HOST_GATHER} s: partners at 600 units need ${Math.round(600 / foot)} s and the strike window was 120 s of a 6-a-second march`);
    if (MEET_WAIT < 300 * SLOW * tol) out.push(`a meeting host waits ${MEET_WAIT} s: its partners' men at 600 units take ${Math.round(600 / foot)} s`);
    if (MEET_WAIT < 600 / foot * 1.5) out.push(`a meeting host waits ${MEET_WAIT} s, but its partners' men from 600 units take ${Math.round(600 / foot)} s to come`);
    const reach = CARRY / EAT * foot;
    if (reach < 1400) out.push(`an army's carts feed it ${Math.round(reach)} units of road; four minutes at the old pace was 1440`);
    const field = ARRIERE.serve - 2 * 400 / foot;
    if (field < 300) out.push(`a call-out of the ban lasts ${ARRIERE.serve} s, of which marching two places in and out takes ${Math.round(2 * 400 / foot)}: ${Math.round(field)} s in the field`);
    if (RELIEF.eta !== 30) out.push(`the raid break-off is ${RELIEF.eta} s, the creator's choice was 30`);
    return out;
  });

  // Winter food (seasons plan part 2, 2026-11-23): outside its own lands an army eats half again as much in winter, yours
  // and the houses' alike; in its own lands, or out of winter, nothing changes. The slow march with the snow's 0.85 still
  // gets a ram train to a place two roads off before the carts run dry.
  await check('winter: an army abroad eats half again as much, one at home does not', async () => {
    const Sup = await import('./world/supply.js'), { marchPace, MARCH_LIVE } = await import('./world/march.js');
    const out = [], was = w.time, home = w.pois.find(p => p.owner === 0 && !p.town?.hostile);
    if (!home) return ['no place of yours to test at'];
    const spot = (side, x, z) => ({ side, x, z, units: [{ key: 'spear', count: 40 }], food: 100, name: 'check host' });
    // Your army 150 units off one of your places (in your lands, not at its table), and a house's far from any road.
    const mk = () => {
      let homeA = null;
      for (let i = 0; i < 8 && !homeA; i++) {
        const t = spot(0, home.x + 150 * Math.cos(i * Math.PI / 4), home.z + 150 * Math.sin(i * Math.PI / 4));
        if (Sup.homeland(w, t) && !Sup.fedAt(w, t)) homeA = t;
      }
      return { homeA, away: spot(1, 1e5, 1e5) };
    };
    const burn = (a, winter) => {
      w.time = winter ? 900 : 100;
      const food = a.food, saved = w.armies;
      w.armies = [a];
      Sup.supplyArmies(w, 10);
      w.armies = saved;
      return (food - a.food) / (40 * 10 * Sup.EAT);
    };
    for (const winter of [false, true]) {
      const { homeA, away } = mk();
      if (!homeA) { out.push('found no spot in your lands away from the table'); continue; }
      const h = burn(homeA, winter), f = burn(away, winter);
      if (Math.abs(h - 1) > 0.01) out.push(`${winter ? 'winter' : 'summer'}: an army in its own lands burned ${h.toFixed(2)}x what it eats`);
      const want = winter ? Sup.WINTER_EAT : 1;
      if (Math.abs(f - want) > 0.01) out.push(`${winter ? 'winter' : 'summer'}: an army abroad burned ${f.toFixed(2)}x, wanted ${want}x`);
    }
    // A besieging army forages, and winter still costs it half again.
    w.time = 900;
    const sg = spot(1, 1e5, 1e5); sg.siege = true;
    const sf = burn(sg, true);
    if (Math.abs(sf - 0.25 * Sup.WINTER_EAT) > 0.01) out.push(`a besieging army abroad in winter burned ${sf.toFixed(3)}x, wanted ${0.25 * Sup.WINTER_EAT}x`);
    // foodLeft agrees with the burn, so the warnings tell the truth.
    const t = spot(1, 1e5, 1e5);
    w.time = 100; const summer = Sup.foodLeft(w, t);
    w.time = 900; const winter = Sup.foodLeft(w, t);
    if (Math.abs(summer / winter - Sup.WINTER_EAT) > 0.01) out.push(`foodLeft: ${Math.round(summer)} s in summer but ${Math.round(winter)} s in winter`);
    // A ram train marching two places (400 units) in winter arrives well before its carts are empty.
    const ram = [{ key: 'spear', count: 40 }, { key: 'ram', count: 2 }];
    const trip = 400 / (marchPace(MARCH_LIVE, ram) * 0.85), have = Sup.CARRY / (Sup.EAT * Sup.WINTER_EAT);
    if (trip > have * 0.8) out.push(`a winter ram march of two places takes ${Math.round(trip)} s; its carts last ${Math.round(have)} s abroad in winter`);
    w.time = was;
    return out;
  });

  // Every place's layout (places.js): its whole tally laid out, nothing overlapping, walls as its numbers say.
  await check('places: every layout holds its tally', () => sample(places.checkPlaces(w), 10));

  await check('places: numbers are sane', () => {
    const out = [];
    for (const p of w.pois) {
      const e = p.eco;
      if (p.owner !== null && !FACTIONS[p.owner]) out.push(`${p.name}: owned by house ${p.owner}, which doesn't exist`);
      if (e && (bad(e.pop) || e.pop < 0)) out.push(`${p.name}: ${e.pop} people`);
      for (const [g, n] of Object.entries(e?.stock || {})) if (bad(n) || n < -1e-6) out.push(`${p.name}: ${n} ${g} in store`);
      for (const [k, n] of Object.entries(e?.buildings || {})) if (bad(n) || n < 0 || n % 1) out.push(`${p.name}: ${n} × ${k}`);
      for (const u of p.garrison || []) if (bad(u.count) || u.count < 0 || u.count % 1) out.push(`${p.name}: garrison ${u.name} has ${u.count} men`);
    }
    return sample(out);
  });

  // The arrière-ban (world/arriere.js): the preview's men and price follow the rank, and a
  // levy's time home survives the trips between map, village and garrison.
  await check('the arrière-ban: preview and time home', async () => {
    const A = await import('./world/arriere.js'), { carry } = await import('./economy.js'), { mergeInto } = await import('./world/world.js');
    const out = [], P = A.arrierePlan(w, w.home), per = A.banPer(w, 0, w.rank);
    if (P.men !== per * P.places.length) out.push(`preview says ${P.men} men from ${P.places.length} places at ${per} each`);
    if (P.gold !== P.men * A.ARRIERE.gold) out.push(`preview asks ${P.gold} gold for ${P.men} men`);
    if (per && P.places.some(p => p.owner !== 0)) out.push('a place not yours would answer');
    const g = [];
    mergeInto(g, [{ key: 'militia', count: 50, name: 'test', until: 99 }, { key: 'militia', count: 10, name: 'test' }]);
    if (carry({ key: 'militia', until: 99 }).until !== 99) out.push('carry() drops the time home');
    if (g.filter(u => u.until === 99).reduce((n, u) => n + u.count, 0) !== 50) out.push('a garrison merges levies with men who stay');
    return out;
  });

  // Great vassals' claims (world/claims.js): each names a real place of yours they don't hold.
  await check('great vassals: every claim names a place of yours they do not hold', async () => (await import('./world/claims.js')).claimProblems(w));

  // Your vassals raise a host for a call as a house does (Orchestrator, 2026-11-22; World.
  // vassalDraft): their share of the people their place can spare, armed from its stores, on
  // top of their share of its guard; the banners' preview counts them and takes nothing.
  await check('the Muster lists every regiment of every village, all ticked, and an unticked one stays at home', () => musterWorld(3, async make => {
    const s = make(), M = await import('./world/muster.js'), out = [], q = s.held.find(p => p !== s.home);
    if (!q.town) s.makeTown(q, { kind: q.kind });
    q.town.addTroops([{ key: 'spear', count: 24, name: 'Check spears' }, { key: 'archer', count: 12, name: 'Check bows' }], 0);
    const rows = M.musterRows(s, s.home), row = rows.find(r => r.key === `v:${q.id}`);
    const names = row?.regs?.map(g => g.name) || [];
    if (!['Check spears', 'Check bows'].every(n => names.includes(n))) return [`${q.name}'s row lists ${names.join(', ') || 'nothing'}`];
    const picks = M.defaultPicks(rows, s, null, s.home), all = M.musterPlan(s, s.home, picks).picked.find(r => r.key === row.key);
    if (!all || all.men !== row.regs.reduce((n, g) => n + g.men, 0) || all.men < 36) out.push(`all ticked, ${all?.men} of its 36 men come`);
    const bows = row.regs.find(g => g.name === 'Check bows');
    picks.add(M.leftKey(q, bows.rid));
    const less = M.musterPlan(s, s.home, picks).picked.find(r => r.key === row.key);
    if (!less || less.men !== all.men - bows.men) out.push(`with the bows unticked ${less?.men} come, not ${all.men - bows.men}`);
    const r = M.musterHost(s, s.home, picks);
    if (!r.ok) return [...out, `could not muster: ${r.why}`];
    const left = q.town.garrison().filter(g => !g.gone).map(g => g.name);
    if (!left.includes('Check bows') || left.includes('Check spears')) out.push(`left at ${q.name}: ${left.join(', ') || 'nobody'}`);
    return out;
  }));
  await check('two regiments of a kind combine into one, gear and experience averaged by their men; unlike ones do not', () => musterWorld(3, async make => {
    const s = make(), E = await import('./economy.js'), out = [], t = s.home.town;
    for (const r of t.garrison()) t.battle.disband(r);
    const [a, b, c] = t.addTroops([{ key: 'spear', count: 30, name: 'Check A', xp: 3, armour: 'mail', shield: true }, { key: 'spear', count: 10, name: 'Check B', xp: 0, armour: 'none', shield: false }, { key: 'archer', count: 10, name: 'Check C' }], 0);
    if (t.combineWith(c)) out.push('archers would combine with spearmen');
    if (t.combineWith(a) !== b) return [...out, 'the two spear regiments may not combine'];
    const before = t.battle.version;
    t.combine(a);
    if (t.battle.version === before) out.push('the combined regiment still displays its old kit');
    const men = a.soldiers.filter(x => x.alive && !x.gone).length;
    if (a.alive !== 40 || men !== 40 || !b.gone) out.push(`joined: ${a.alive} and ${men} men, the other ${b.gone ? 'gone' : 'still standing'}`);
    if (Math.abs(a.xp - 2.25) > 0.01 || a.armour !== 'mail' || !a.shield) out.push(`averaged to xp ${a.xp}, ${a.armour}, shields ${a.shield}`);
    const units = [{ key: 'sword', count: 20, name: 'x', xp: 1 }, { key: 'sword', count: 20, name: 'y', xp: 3 }, { key: 'sword', count: 5, name: 'z', levy: 'sword' }];
    E.combineUnits(units);
    if (units.length !== 2 || units[0].count !== 40 || units[0].xp !== 2) out.push(`an army's units became ${JSON.stringify(units.map(u => [u.count, u.xp]))}`);
    return out;
  }));
  await check('vassals: a call raises their share of the people they can spare, and the preview counts them', async () => {
    const { vassalOf } = await import('./world/vassals.js'), { housing } = await import('./world/holdings.js'), { headcount } = await import('./world/world.js');
    const out = [], dest = w.home, plan = w.bannerPlan(dest);
    for (const p of w.pois.filter(p => p.vassal && p.owner === 0 && p !== dest && p.eco?.buildings)) {
      const v = vassalOf(w, p), e = p.eco, was = JSON.stringify([e.pop, e.stock, p.garrison]);
      const fresh = headcount(w.vassalDraft(v, p, true)), most = Math.round(w.vassalShare(v) * Math.max(0, e.pop - Math.max(12, housing(e) * 0.4)));
      if (JSON.stringify([e.pop, e.stock, p.garrison]) !== was) out.push(`counting ${v.name}'s men at ${p.name} took people or kit`);
      if (fresh > most) out.push(`${v.name} would raise ${fresh} at ${p.name}, more than their share ${most} of those who can be spared`);
      const row = plan.vassals.find(r => r.p === p);
      if (row && !row.refusing && row.men < fresh) out.push(`the banners' preview counts ${row.men} from ${v.name}, fewer than the ${fresh} they raise`);
    }
    return out;
  });

  // Rival hosts (world/rivals.js): no house's plan sits in muster past three minutes while
  // it could march, or while it has arms and people and raises nobody.
  await check('rival houses: no muster stalls with arms and men', async () => (await import('./world/rivals.js')).musterProblems(w));

  // A house plays by your rules (rivals.js chooseStance): a man raised is a person taken
  // from work, and its stance follows what it faces.
  await check('rival houses: raised men lower production', async () => {
    const H = await import('./world/holdings.js');
    const p = w.pois.find(p => p.owner > 0 && p.eco?.buildings && !p.vassal && p.eco.pop - 12 > 20);
    if (!p) return [];
    const run = n => {
      const q = { ...p, eco: structuredClone(p.eco) };
      const men = n ? H.arm(q.eco, n, 12).reduce((k, u) => k + u.count, 0) : 0;
      // what the hands made, leaving out the food the people eat
      const goods = () => H.worth(Object.fromEntries(Object.entries(q.eco.stock).filter(([g]) => g !== 'food' && g !== 'bread')));
      const pop = q.eco.pop, before = goods();
      H.runEconomy(q, 60);
      return { men, pop, made: goods() - before };
    };
    const a = run(0), b = run(20), out = [];
    if (b.men && Math.abs(a.pop - b.pop - b.men) > 0.01) out.push(`raising ${b.men} men left ${p.name} ${a.pop - b.pop} fewer people`);
    // (one or two men raised from a place already short of goods are noise: one mouth fewer can outweigh their work)
    if (b.men >= 5 && b.made > a.made + 1e-6) out.push(`${p.name} made more with ${b.men} men under arms (${b.made.toFixed(1)} against ${a.made.toFixed(1)})`);
    return out;
  });
  await check('rival houses: stance follows their situation', async () => {
    const R = await import('./world/rivals.js'), out = [];
    const say = (s, war) => { if ((R.stanceScore(s) > 0.5) !== war) out.push(`${s.temper} ${JSON.stringify(s)} should be ${war ? 'arming' : 'building'}`); };
    say({ temper: 'raider', wars: true, threat: true, prey: false, larder: 10, stage: 2 }, true);
    say({ temper: 'turtler', wars: false, threat: true, prey: false, larder: 10, stage: 1 }, true);
    say({ temper: 'builder', wars: false, threat: false, prey: false, larder: 1, stage: 2 }, false);
    say({ temper: 'merchant', wars: false, threat: false, prey: true, larder: 10, stage: 1 }, false);
    say({ temper: 'hothead', wars: false, threat: false, prey: true, larder: 10, stage: 1 }, true);
    // Ambition: a settled house with nothing left to take arms in time, a builder too, but not at once.
    say({ temper: 'builder', wars: false, threat: false, prey: false, larder: 1, stage: 2, ambition: R.ambitionOf('builder', 3000) }, true);
    say({ temper: 'raider', wars: false, threat: false, prey: false, larder: 1, stage: 2, ambition: R.ambitionOf('raider', 60) }, false);
    for (const h of FACTIONS) if (h.alive && h.index && !h.bandit && !h.invader && h.ai?.stance && !(h.ai.stance in R.STANCE)) out.push(`${h.name} has stance ${h.ai.stance}`);
    return out;
  });

  // Gold as a limit (Orchestrator, 2026-11-21): a glutted market pays less, and no place hoards
  // more coin than its strongbox holds.
  await check('treasury: markets glut and places keep only a strongbox', async () => {
    const E = await import('./economy.js'), { COFFER } = await import('./world/world.js'), out = [];
    // A glutted market pays less, and mends within a few minutes.
    const G = {};
    E.glut(G, 'wood', E.GLUT.half, 0);
    if (Math.abs(E.priceShare(G, 'wood', 0) - 0.5) > 1e-9) out.push(`a market that has just sold ${E.GLUT.half} wood pays ${E.priceShare(G, 'wood', 0).toFixed(2)} of the price, not half`);
    if (E.priceShare(G, 'wood', 300) !== 1) out.push('five minutes on, the glut has not mended');
    // The box is applied each economy step, so between steps a place can be a step's takings over it (296 against
    // 231 was seen while fast-forwarding): hoarding is twice the box and more, and the rule must empty it down.
    const full = { pop: 40, gold: 1e5 };
    w.strongbox(full, null, null);
    if (full.gold > full.pop * COFFER) out.push(`the strongbox rule leaves ${full.gold} gold with 40 people`);
    for (const p of w.pois) if (p.eco?.buildings && !p.town && (p.eco.gold || 0) > p.eco.pop * COFFER * 2 + 100) out.push(`${p.name} hoards ${Math.round(p.eco.gold)} gold, past its strongbox of ${Math.round(p.eco.pop * COFFER)}`);
    return out;
  });

  // Tax from development, not heads (creator, 2026-11-22: "think like ck2 taxes"): the starter
  // village pays 8 to 10 a minute, a built-up Lord's home 25 to 35, a built-up town of 160 with
  // a market 55 to 65; a bare village of 160 far less; each more of a kind adds half; a market
  // pays on its trade; and every village of yours pays what its buildings say.
  await check('treasury: tax comes from what a place has built, more than from its people', async () => {
    const E = await import('./economy.js'), { KINDS } = await import('./world/realm.js'), out = [];
    const rate = mood => Object.getOwnPropertyDescriptor(E.Town.prototype, 'taxRate').get.call({ taxes: 2, mood });
    const say = (what, gold, lo, hi) => { if (gold < lo || gold > hi) out.push(`${what} pays ${gold.toFixed(1)} a minute, not ${lo} to ${hi}`); };
    const LORD = [['woodcutter', 2], ['quarry', 1], ['mine', 1], ['hunter', 1], ['farm', 4], ['storehouse', 2], ['carpenter', 1], ['smelter', 1], ['weaponsmith', 1], ['mill', 1], ['bakery', 1], ['tanner', 1], ['bowyer', 1], ['market', 1], ['monastery', 1]];
    const TOWN = [['woodcutter', 3], ['quarry', 2], ['mine', 2], ['hunter', 1], ['farm', 8], ['flax', 1], ['storehouse', 3], ['carpenter', 2], ['ropemaker', 1], ['smelter', 2], ['bowyer', 1], ['tanner', 1], ['mill', 2], ['bakery', 2], ['weaponsmith', 2], ['armourer', 1], ['stable', 1], ['market', 1], ['monastery', 1]];
    say('the starter village (12 people, two houses, mood 60)', E.devTax(12, [], 1) * rate(60), 8, 10);
    say('a built-up Lord\'s home (60 people, keep 3, mood 70)', E.devTax(60, LORD, 3) * rate(70), 25, 35);
    say('a built-up town of 160 with a market (keep 4, mood 70)', E.devTax(160, TOWN, 4) * rate(70), 55, 65);
    if (!(E.devTax(160, [], 4) < E.devTax(160, TOWN, 4) * 0.6)) out.push('a bare village of 160 pays as much as a built-up one');
    if (Math.abs(E.devOf([['mill', 3]]) - 2 * E.DEV_TAX.mill) > 1e-9) out.push(`three mills add ${E.devOf([['mill', 3]])}, not twice one`);
    const p = {};
    E.noteTrade(p, 100); E.settleTrade(p, 60);
    if (!(p.tradeRate > 0)) out.push('trade done at a market leaves no trace for its dues');
    for (const q of w.pois) if (q.owner === 0 && q.town && !q.town.hostile) {
      const t = q.town, want = (E.devTax(t.population, t.devCounts(), E.keepLevel(t)) + w.duesOf(q)) / 60 * t.taxRate * KINDS[q.kind].gold;
      if (w.taxOf(q) + 1e-9 < want) out.push(`${q.name} pays ${(w.taxOf(q) * 60).toFixed(1)} a minute, under its development's ${(want * 60).toFixed(1)}`);
    }
    return out;
  });

  // A governor develops a place for tax (Orchestrator, 2026-11-22): one building every few
  // minutes from its own stores, by what is gathered there, a market only in a market town,
  // never a military one; a governed home of 160 ends near 45 a minute, under one built by hand.
  await check('governor: develops a place for tax, slowly, by what it gathers', async () => {
    const E = await import('./economy.js'), G = await import('./world/governor.js'), out = [];
    const rate = Object.getOwnPropertyDescriptor(E.Town.prototype, 'taxRate').get.call({ taxes: 2, mood: 70 });
    const GATHER = [['woodcutter', 4], ['quarry', 2], ['mine', 1], ['hunter', 2], ['farm', 10], ['storehouse', 3], ['market', 1], ['monastery', 1]];
    // A stand-in village run for two hours of governor turns: what it builds, and when.
    const stub = (kind, pop) => ({ kind, population: pop, time: 0, devCounts: E.Town.prototype.devCounts, stock: { wood: 200, ore: 80, hides: 40, food: 400, flour: 20 },
      buildings: GATHER.flatMap(([k, n]) => Array.from({ length: n }, () => ({ kind: k, state: 'active' }))) });
    const run = (kind, pop) => {
      const t = stub(kind, pop), built = [];
      for (; t.time < 7200; t.time += 15) { const k = G.develop(t); if (k) { built.push([k, t.time]); t.buildings.push({ kind: k, state: 'active' }); t.govDevAt = t.time; } }
      return { t, built };
    };
    const v = run('village', 160), m = run('market', 160);
    for (const [k, at] of [...v.built, ...m.built]) {
      if (E.BUILDINGS[k].group === 'Military' || ['weaponsmith', 'armourer', 'bowyer', 'barracks'].includes(k)) out.push(`it built a ${k}`);
      if (E.BUILDINGS[k].cost.gold) out.push(`a ${k} costs gold`);
    }
    const gaps = v.built.slice(1).map(([, at], i) => at - v.built[i][1]);
    if (gaps.some(g => g < 120)) out.push(`two buildings ${Math.min(...gaps)} s apart`);
    if (v.built.filter(([k]) => k === 'market').length) out.push('a village got a market');
    if (!m.built.length) out.push('a market town got nothing');
    const gold = E.devTax(160, v.t.devCounts(), 3) * rate;
    if (gold < 40 || gold > 50) out.push(`a governed village of 160 (keep 3) pays ${gold.toFixed(1)} a minute, not 40 to 50 (${v.built.map(b => b[0]).join(', ')})`);
    const busy = Object.assign(stub('village', 160), { time: 1000, govDevAt: 940 });
    if (G.develop(busy)) out.push('it builds again a minute after the last');
    if (!G.develop(Object.assign(busy, { govDevAt: 700 }))) out.push('it builds nothing in an undeveloped village');
    // A workshop only where it can be fed: no tannery without hunters, no more of one with nothing to work.
    const bare = stub('village', 160); bare.buildings = bare.buildings.filter(b => b.kind !== 'hunter' && b.kind !== 'mine'); bare.stock = {};
    for (let i = 0; i < 12; i++) { const k = G.develop(Object.assign(bare, { time: i * 200, govDevAt: i * 200 - 200 })); if (!k) break; if (['tanner', 'smelter'].includes(k) || bare.buildings.some(b => b.kind === k)) out.push(`with nothing to feed it, it built a ${k}`); bare.buildings.push({ kind: k, state: 'active' }); }
    for (const q of w.pois) if (q.owner === 0 && q.town && !q.town.hostile && !/^Governor: (on|off|building an? )/.test(G.govText(q.town))) out.push(`${q.name}'s keep says "${G.govText(q.town)}"`);
    return out;
  });

  // A hopeless place runs or yields and survives (creator, 2026-11-22: "they should run and
  // survive rather than all stay to get massacred"): one rule for your places, a rival's and
  // the free folk's. Played on throwaway worlds of seed 7; the houses of this one are put back.
  const scratch = async fn => {
    const { World } = await import('./world/world.js');
    return withScratchHouses(FACTIONS => {
      const make = () => { const s = new World(7, {}, { size: 'normal', aggression: 'normal' }); s.hooks = new Proxy({ watching: () => null }, { get: (o, k) => (k in o ? o[k] : () => {}) }); s.log = () => {}; return s; };
      return fn(make, FACTIONS);
    });
  };
  const HOST = () => [{ key: 'spear', count: 120, name: 'Ban' }, { key: 'maa', count: 20, name: 'Guard' }, { key: 'knight', count: 20, name: 'Lances' }, { key: 'crossbow', count: 30, name: 'Crossbows' }];
  const FAIR = () => [{ key: 'spear', count: 40, name: 'Spears' }, { key: 'archer', count: 12, name: 'Bows' }];
  const village60 = (s, name) => { const p = s.pois.find(q => q.name === name); p.eco.pop = 60; p.garrison = [{ key: 'spear', count: 20, name: `${name} spears` }]; return p; };

  // Norrhold holds out longer than a house before its garrisons ask for terms (creator, 2026-11-22).
  await check('Norrhold is slower to ask for terms than a house, and its sieges take longer to starve out', async () => {
    const M = await import('./world/militia.js'), { Battle } = await import('./battle.js'), { makeHeight } = await import('./terrain.js'), out = [];
    if (!(M.gritOf({ invader: true }) < 1)) out.push(`Norrhold's grit is ${M.gritOf({ invader: true })}, no stubborner than a house`);
    if (M.gritOf({ bandit: true }) !== 1 || M.gritOf(null) !== 1 || M.gritOf({}) !== 1) out.push('a house, outlaws or free folk hold out differently from the rules');
    const b = new Battle(makeHeight(4), 4, { deploy: false });
    if (!b.grit || b.grit.length !== 2 || b.grit.some(x => x !== 1)) out.push('a new battle does not start both sides at a house\'s grit');
    return out;
  });

  // A place taken sees its army march in in victory (parade.js; creator, 2026-11-22: "I want them to look sick as
  // they parade in in victory"): every regiment in column, together at one pace, onto its own ground, where it opens
  // out into its line and every man cheers, all within the show (about 15 s); and an order to any regiment ends it
  // at once, that regiment keeping its order and the rest going to their ground in their own lines. A walled castle
  // and an open village, with a host of eight kinds.
  await check('victory march: a place taken sees its army march onto its ground in column, cheer, and stop at an order', () => scratch(async make => {
    const { SHOW } = await import('./parade.js'), out = [];
    const host = () => [['knight', 20], ['serjeant', 40], ['spear', 60], ['sword', 50], ['archer', 40], ['yeoman', 30], ['maa', 30], ['cav', 20]].map(([key, count]) => ({ key, count, name: key }));
    const take = (s, name) => {
      const p = s.pois.find(q => q.name === name), a = s.spawnArmy(0, host(), p.links[0], 'Victors', 'march');
      a.last = p.links[0];
      s.capture(p, a, 'yielded', []);
      return p.town.battle;
    };
    for (const name of ['Greyley Castle', 'Brackholm']) {
      const s = make(), B = take(s, name), P = B.parade;
      if (!P) { out.push(`${name}: no march`); continue; }
      const go = P.list.filter(e => e.stage === 'wait');
      if (go.length < P.list.length / 2) out.push(`${name}: only ${go.length} of ${P.list.length} regiments march`);
      for (const e of go) if (e.r.files !== e.cf || e.cf >= e.files) out.push(`${name}: the ${e.r.name} wait in ${e.r.files} files, not a column narrower than their ${e.files}`);
      P.seen = true;
      const cheered = new Set();
      let t = 0;
      for (; t < SHOW + 5 && B.parade; t += 0.25) { s.update(0.25); for (const e of go) for (const q of e.r.soldiers) if (q.cheerAt != null) cheered.add(q); }
      if (B.parade) out.push(`${name}: the march still running after ${t} s`);
      else if (t > SHOW + 0.5) out.push(`${name}: the march took ${t} s`);
      for (const e of go) {
        const r = e.r, men = r.soldiers.filter(q => q.alive && !q.gone && !q.captain);
        if (Math.hypot(r.x - e.ground.x, r.z - e.ground.z) > 3) out.push(`${name}: the ${r.name} ended ${Math.hypot(r.x - e.ground.x, r.z - e.ground.z).toFixed(1)} m from their ground`);
        if (r.files !== e.files) out.push(`${name}: the ${r.name} stand in ${r.files} files, not their ${e.files}`);
        const quiet = men.filter(q => !cheered.has(q)).length;
        if (quiet) out.push(`${name}: ${quiet} of the ${r.name} never cheered`);
      }
    }
    // an order two seconds in
    const s = make(), B = take(s, 'Brackholm'), P = B.parade;
    P.seen = true;
    for (let t = 0; t < 2; t += 0.25) s.update(0.25);
    const e0 = P.list.find(e => e.stage === 'march'), r0 = e0.r;
    B.orderMove([r0], r0.x + 30, r0.z, 0);
    const order = r0.dest;
    s.update(0.05);
    if (B.parade) out.push('an order did not end the march');
    if (r0.dest !== order) out.push(`the ${r0.name}, ordered, did not keep the order`);
    for (const e of P.list) if (e !== e0 && e.stage !== 'done') out.push(`the ${e.r.name} are still marching after the order`);
    for (const e of P.list) if (e !== e0 && (e.r.files !== e.files || (e.r.dest && Math.hypot(e.r.dest.x - e.ground.x, e.r.dest.z - e.ground.z) > 0.5))) out.push(`after the order the ${e.r.name} were not sent to their ground in their own lines`);
    return out;
  }));

  await check('militia: a place\'s people turn out when outnumbered, and stay home against hopeless odds', async () => {
    const M = await import('./world/militia.js'), E = await import('./economy.js'), out = [];
    const p = { name: 'Testby', kind: 'village', eco: { pop: 60 }, garrison: [{ key: 'spear', count: 20 }] };
    const fair = M.turnOut(p, FAIR(), null), big = M.turnOut(p, HOST(), null);
    if (fair.reduce((n, u) => n + u.count, 0) !== 60) out.push(`against a fair fight ${fair.reduce((n, u) => n + u.count, 0)} of 60 turned out`);
    if (big.length) out.push(`against a host five times its strength ${big.reduce((n, u) => n + u.count, 0)} turned out`);
    if (!M.yields(p, HOST(), null) || M.yields(p, FAIR(), null)) out.push(`yields: ${M.yields(p, HOST(), null)} to the host, ${M.yields(p, FAIR(), null)} to a fair fight`);
    // Your own village by the same test: everyone who could be called out, and its soldiers.
    const regs = units => units.map(u => ({ T: { key: u.key }, alive: u.count, side: 1 }));
    const town = g => ({ attackers: [{ mode: 'assault', regs: regs(g) }], battle: { regs: [{ T: { key: 'spear' }, alive: 20, side: 0 }] }, musterCheck: () => ({ ok: true, n: 60 }), strength: E.Town.prototype.strength });
    if (!E.Town.prototype.hopeless.call(town(HOST())) || E.Town.prototype.hopeless.call(town(FAIR()))) out.push('your village\'s hopeless() does not match the rivals\' test');
    if (!/hopeless\(\)/.test((await import('./world/governor.js')).govern.toString())) out.push('the governor musters without asking whether it is hopeless');
    return out;
  });

  await check('yield: an unwalled place yields on terms against hopeless odds, yours too, and its garrison marches out', () => scratch(async (make, FACTIONS) => {
    const { headcount } = await import('./world/world.js'), out = [];
    // You storm an unwalled rival village: it asks for terms within a second of the fight.
    for (const [label, army, want] of [['a host', HOST, true], ['a fair force', FAIR, false]]) {
      const s = make(), p = village60(s, 'Redgate');
      p.owner = 1;
      const a = s.spawnArmy(0, army(), p.links[0], 'Host', 'march'); a.last = p.links[0];
      s.storm({ kind: 'assault', army: a, poi: p, defenders: p.garrison });
      const b = p.town.battle;
      if (b.walls.structures().some(q => q.side === 1)) { out.push('Redgate is walled: pick another'); break; }
      b.beginBattle();
      for (let i = 0; i < 30 && !b.terms; i++) b.step(0.05);
      if (!!b.terms !== want) out.push(`stormed by ${label}, Redgate ${b.terms ? 'asked' : 'did not ask'} for terms`);
      if (want && b.terms) {
        b.acceptTerms();
        for (let i = 0; i < 10 && p.owner !== 0; i++) { b.step(0.05); s.checkStorm(p); }
        if (p.owner !== 0) out.push('Redgate accepted terms but is not yours');
        if (!s.armies.some(x => x.side === 1 && headcount(x.units) >= 15)) out.push('its garrison did not march out to House ' + FACTIONS[1].name);
      }
    }
    // A rival's host on a rival's village: it yields, and its garrison marches out.
    {
      const s = make(), p = village60(s, 'Hollwick');
      p.owner = 2;
      const a = s.spawnArmy(1, HOST(), p.links[0], 'Host', 'march');
      s.autoAssault(a, p);
      if (p.owner !== 1) out.push('a rival\'s host did not take Hollwick');
      if (!s.armies.some(x => x.side === 2 && headcount(x.units) >= 15)) out.push('Hollwick\'s garrison did not march out under arms');
    }
    // Your own unwalled home: its people stay in, and the yield is offered.
    {
      const s = make(), p = s.home, t = p.town;
      for (let i = 0; i < 48; i++) t.addVillager(Math.sin(i) * 10, Math.cos(i) * 10);
      const a = s.spawnArmy(1, HOST(), p.links[0], 'Host', 'march'); a.mode = 'march';
      s.attackTown(a, p, p.links[0]);
      for (let i = 0; i < 40 && !t.battle.terms; i++) s.update(0.05);
      if (t.militia.length) out.push('your home\'s people turned out against a host five times its strength');
      if (t.battle.terms?.side !== 0) out.push('your unwalled home was not offered a yield');
    }
    return out;
  }));

  await check('yield: the offer dies with the attack, and no village yields with no enemy at its walls', () => scratch(async make => {
    const out = [];
    for (const [how, end] of [
      ['the attackers are relieved', t => { for (const g of t.attackers) for (const r of g.regs) t.battle.disband(r); }],
      ['the attackers leave', t => { for (const g of t.attackers) g.leaving = true; }],
      ['the watchdog ends it', t => { for (const g of [...t.attackers]) { g.leaving = true; for (const r of g.regs) t.battle.disband(r); t.endAttack(g); } }],
    ]) {
      const s = make(), p = s.home, t = p.town;
      for (let i = 0; i < 48; i++) t.addVillager(Math.sin(i) * 10, Math.cos(i) * 10);
      const a = s.spawnArmy(1, HOST(), p.links[0], 'Host', 'march'); a.mode = 'march';
      s.attackTown(a, p, p.links[0]);
      const b = t.battle;
      for (let i = 0; i < 40 && !b.terms; i++) s.update(0.05);
      if (!b.terms) { out.push(`${how}: no offer to start from`); continue; }
      const kept = b.terms;
      end(t);
      for (let i = 0; i < 30; i++) s.update(0.05);
      if (b.terms) out.push(`${how}: the offer still stands`);
      b.terms = kept;
      b.acceptTerms();
      for (let i = 0; i < 10; i++) s.update(0.05);
      if (p.owner !== 0 || t.lost) out.push(`${how}: yielding afterwards gave ${p.name} away`);
    }
    return out;
  }));

  await check('a siege with nobody in contact can be saved, and loads as the same siege', () => scratch(async make => {
    const S = await import('./world/save.js'), out = [];
    const s = make(), p = s.home, t = p.town;
    walledSquare(t);
    const a = s.spawnArmy(1, HOST(), p.links[0], 'Host', 'siege');
    s.attackTown(a, p, p.links[0]);
    for (let i = 0; i < 40; i++) s.update(0.05);
    const men = w => w.home.town.attackers.reduce((n, g) => n + g.regs.reduce((k, r) => k + r.soldiers.filter(q => q.alive && !q.captain).length, 0), 0);
    const can = S.canSave(s);
    if (!can.ok) return [`it can't be saved: ${can.reason}`];
    const before = men(s), data = JSON.parse(JSON.stringify(S.snapshot(s))), w2 = S.loadGame(data, s.hooks);
    if (!w2.home.town.underAttack) out.push('after loading nobody is at the walls');
    else if (men(w2) !== before) out.push(`${before} men at the walls before, ${men(w2)} after`);
    t.meleeAt = t.battle.time;
    if (S.canSave(s).ok) out.push('with blows being struck it can still be saved');
    return out;
  }));

  await check('a partner whose host is gone goes home, even from a place of their own', () => scratch(async make => {
    const s = make(), p = s.pois.find(q => q.owner === 1 && q.eco);
    const a = s.spawnArmy(1, FAIR(), p, 'Partners');
    a.joins = { host: -1, from: 'none', to: p.id, lead: 2 };
    s.arrive(a, p, p.links[0]);
    return a.joins ? ['it still thinks it is joining a host'] : [];
  }));

  await check('a column with an enemy place in its road never asks to storm it', () => scratch(async make => {
    const s = make(), out = [], asked = [];
    s.hooks = new Proxy({ watching: () => null, ask: e => asked.push(e) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    const p = s.pois.find(q => q.owner === 1 && q.eco), came = p.links[0];
    s.declareWar(0, 1, true);
    came.owner = 0;
    for (const [what, mark] of [['a muster column', { musterFor: 99 }], ['men going home', { parted: true }], ['men falling back', { retreating: true }]]) {
      const a = s.spawnArmy(0, FAIR(), p, 'Column');
      Object.assign(a, mark, { target: s.home });
      s.arrive(a, p, came);
      if (s.encounter || asked.length) { out.push(`${what}: asked to storm ${p.name}`); s.encounter = null; asked.length = 0; }
      else if (mark.musterFor && !a.gone && !a.path.length && !a.held) out.push(`${what}: neither going round nor waiting`);
    }
    const a = s.spawnArmy(0, FAIR(), p, 'Sent by you');
    s.arrive(a, p, came);
    if (!s.encounter) out.push('an army you sent there asked nothing');
    return out;
  }));

  await check('a village handed over keeps its soldiers\' marks: levy, retinue, experience', () => scratch(async make => {
    const { mergeInto } = await import('./world/world.js'), out = [];
    const s = make(), p = s.home, t = p.town;
    const lev = t.battle.addRegiment(0, 'spear', 10, 10, 0, { count: 12, name: 'Test levies' });
    const ret = t.battle.addRegiment(0, 'sword', -10, 10, 0, { count: 8, name: 'Test retinue' });
    lev.levy = 'spear'; ret.retinue = true; ret.xp = 3;
    s.stopRunning(p);
    const l = p.garrison.find(u => u.name === 'Test levies'), r = p.garrison.find(u => u.name === 'Test retinue');
    if (l?.levy !== 'spear') out.push(`the levies came out with levy ${l?.levy}`);
    if (!r?.retinue || r.xp !== 3) out.push(`the retinue came out with retinue ${r?.retinue}, xp ${r?.xp}`);
    const other = [];
    mergeInto(other, p.garrison);
    if (!other.some(u => u.levy === 'spear') || !other.some(u => u.retinue)) out.push('merged into a garrison, they lose their marks');
    return out;
  }));

  await check('a levy that goes home hungry leaves its place resting, not out', () => scratch(async make => {
    const A = await import('./world/arriere.js');
    const s = make(), p = s.home, t = p.town;
    for (const k of ['food', 'bread']) for (const o of [t.keep, ...t.buildings]) if (o.store?.[k]) o.store[k] = 0;
    const r = t.battle.addRegiment(0, 'spear', 10, 10, 0, { count: 30, name: 'Hungry levies' });
    Object.assign(r, { until: s.time + 600, src: p.id });
    p.banState = { until: s.time + 600, rest: s.time + 900 };
    t.levyMeal = 50;
    A.tickArriere(s);
    if (!r.gone && !r.disbanded && r.alive > 0) return [`they did not go home (${t.goodCount('food')} food left)`];
    return A.banState(s, p).is === 'resting' ? [] : [`their place stands as ${A.banState(s, p).is}`];
  }));

  await check('a plain attack order from a large body keeps its ranks: spread along the enemy, bows shooting', async () => {
    const { Battle } = await import('./battle.js'), { makeHeight } = await import('./terrain.js'), out = [];
    const b = new Battle(makeHeight(4), 4, { deploy: false });
    const mine = Array.from({ length: 8 }, (_, i) => b.addRegiment(0, i < 6 ? 'spear' : 'archer', -70 + i * 20, i < 6 ? 60 : 75, Math.PI, { count: 30 }));
    const foes = Array.from({ length: 4 }, (_, i) => b.addRegiment(1, 'spear', -30 + i * 20, -30, 0, { count: 30 }));
    b.updateSight();
    b.orderPlayerAttack(mine, foes[1]);
    const foot = new Set(mine.slice(0, 6).map(r => r.targetReg));
    if (foot.size < 3) out.push(`six companies of foot were sent at ${foot.size} of four enemy companies`);
    if (mine.slice(6).some(r => !r.targetReg)) out.push('the bows were given nobody to shoot');
    b.orderPlayerAttack(mine.slice(0, 2), foes[1]);
    if (mine.slice(0, 2).some(r => r.targetReg !== foes[1])) out.push('two companies sent at one did not both go for it');
    return out;
  });

  await check('a host sent to a sworn house\'s town goes in and defends it from the walls', () => scratch(async (make, FACTIONS) => {
    const { headcount } = await import('./world/world.js'), out = [], said = [];
    const s = make(), p = s.pois.find(q => q.owner === 1 && q.eco);
    s.dip[1].vassal = true;
    s.declareWar(0, 2, true);
    s.declareWar(2, 1, true);
    s.log = t => said.push(t);
    p.garrison = [{ key: 'spear', count: 30, name: 'Their guard' }];
    const a = s.spawnArmy(0, [{ key: 'spear', count: 200, name: 'Friends' }], p, 'Your host');
    s.arrive(a, p, p.links[0]);
    if (a.shelter !== p.id) return ['it did not go in'];
    if (!said.some(t => /goes into .* to defend it/.test(t))) out.push(`the line says: ${said.at(-1)}`);
    const foe = s.spawnArmy(2, [{ key: 'spear', count: 90, name: 'Foes' }], p.links[0], 'Foe host', 'march');
    Object.assign(foe, { x: p.x + 1, z: p.z, at: null });
    s.checkMeetings();
    if (s.encounter) { out.push('met on the road a step from the walls'); s.encounter = null; foe.halted = a.halted = false; }
    s.arrive(foe, p, p.links[0]);
    if (s.encounter) out.push('they were asked to meet in the open');
    if (p.owner !== 1) out.push(`${p.name} fell with 230 men to 90`);
    if (!(headcount(a.units) < 200) || a.gone) out.push(`your men took no part: ${headcount(a.units)} left`);
    return out;
  }));

  await check('capture: the same share of people stay for every house, by storm or on terms, and the fled come home', () => scratch(async make => {
    const M = await import('./world/militia.js'), out = [];
    const near = (x, lo, hi, what) => { if (!(x >= lo && x <= hi)) out.push(`${what}: ${x}, not ${lo} to ${hi}`); };
    for (const how of ['storm', 'yielded']) {
      const [lo, hi] = how === 'storm' ? [40, 44] : [51, 55];
      const s = make(), p = village60(s, 'Hollwick'), q = village60(s, 'Langford');
      const a = s.spawnArmy(0, FAIR(), p.links[0], 'Host', 'march'); a.last = p.links[0];
      s.capture(p, a, how);
      near(p.town.population, lo, hi, `you take a village of 60 (${how}): it keeps`);
      q.owner = 2;
      s.tookBy(s.spawnArmy(1, FAIR(), q.links[0], 'Host', 'march'), q, how);
      near(Math.round(q.eco.pop), lo, hi, `a rival takes a village of 60 (${how}): it keeps`);
      const home = s.home;
      for (let i = home.town.population; i < 60; i++) home.town.addVillager(Math.sin(i) * 10, Math.cos(i) * 10);
      if (how === 'yielded') home.town.yieldedOurs = [];
      home.town.attackers = [{ regs: [], mode: 'assault' }];
      s.fall(home);
      near(Math.round(home.eco.pop), lo, hi, `your village of 60 falls (${how}): it keeps`);
    }
    // Those who fled come home in a few minutes while fed and safe, and not otherwise.
    const f = { fled: M.handOver(60, 'storm').away }, g = { fled: M.handOver(60, 'storm').away };
    let back = 0, none = 0;
    for (let t = 0; t < 200; t++) { back += M.driftHome(f, 1, true); none += M.driftHome(g, 1, false); }
    near(Math.round(back), 17, 18, 'in 200 s fed and safe, of 18 who fled, back');
    if (none) out.push(`${none.toFixed(1)} came home to an unsafe place`);
    for (let t = 0; t < 500; t++) M.driftHome(g, 1, false);
    if (g.fled) out.push('those who fled wait on forever');
    return out;
  }));

  // A house's lost place sends its men and some of its people to the house's nearest other
  // place (creator, 2026-11-22: "TO THEIR NEAREST FRIENDLY VILLAGE... obviously some still
  // stay"); free folk have nowhere to go, so their men stay on as its people.
  await check('flee to kin: a lost place\'s garrison and fled people go to its house\'s nearest place; free folk stay', () => scratch(async (make, FACTIONS) => {
    const { headcount } = await import('./world/world.js'), out = [];
    const near = (x, lo, hi, what) => { if (!(x >= lo && x <= hi)) out.push(`${what}: ${x}, not ${lo} to ${hi}`); };
    const MEN = () => [{ key: 'spear', count: 15, name: 'Hollwick spears' }];
    const band = (s, side) => s.armies.filter(x => x.side === side && !x.gone && x.retreating);
    // You take a house's village of 60 by storm, and a rival takes another on terms.
    for (const [label, how, take] of [['you storm', 'storm', (s, p, a) => s.capture(p, a, 'storm', MEN())], ['a rival takes on terms', 'yielded', (s, p, a) => s.tookBy(a, p, 'yielded', MEN())]]) {
      const s = make(), p = village60(s, 'Hollwick');
      p.owner = 2;
      const kin = s.kinOf(2, p);
      if (!kin || kin.owner !== 2) { out.push(`${label}: house ${FACTIONS[2].name} has no place to flee to`); continue; }
      const road = q => s.route(p, q, s.safeFor(2)).length, nearest = s.pois.filter(q => q !== p && q.owner === 2 && (q.town || q.eco)).sort((x, y) => road(x) - road(y))[0];
      if (kin !== nearest) out.push(`${label}: they flee to ${kin.name}, not the nearest by road, ${nearest.name}`);
      const before = (kin.town || kin.eco).fled?.n || 0;
      take(s, p, s.spawnArmy(label === 'you storm' ? 0 : 1, FAIR(), p.links[0], 'Host', 'march'));
      const g = band(s, 2)[0];
      if (!g || headcount(g.units) !== 15 || g.target !== kin) out.push(`${label}: its 15 spearmen ${g ? `march to ${g.target?.name} with ${headcount(g.units)}` : 'did not march'}, not to ${kin.name}`);
      else if (g.path.slice(0, -1).some(q => !s.safeFor(2)(q))) out.push(`${label}: its band's road runs through ${g.path.find(q => !s.safeFor(2)(q)).name}, an enemy's place`);
      const kept = p.town ? p.town.population : Math.round(p.eco.pop), went = Math.round((kin.town || kin.eco).fled?.n || 0) - before;
      near(kept, how === 'storm' ? 40 : 51, how === 'storm' ? 44 : 55, `${label}: of 60 it keeps`);
      near(went, how === 'storm' ? 16 : 5, how === 'storm' ? 20 : 9, `${label}: of 60, fled to ${kin.name}`);
      if ((p.town || p.eco).fled) out.push(`${label}: those who fled ${p.name} still drift back to it`);
    }
    // A free village: its men stay on as its people, and those who fled drift back.
    {
      const s = make(), p = village60(s, 'Redgate');
      p.owner = null;
      const had = s.armies.length;
      s.capture(p, s.spawnArmy(0, FAIR(), p.links[0], 'Host', 'march'), 'storm', MEN());
      if (s.armies.slice(had).some(x => x.side !== 0)) out.push('a free village\'s men marched off');
      near(p.town.population, 51, 54, 'a free village of 60 with 15 men left: it keeps');
      near(Math.round(p.town.fled?.n || 0), 21, 24, 'a free village of 60 with 15 men left: drifting back');
    }
    // Stormed by hand, its broken men run off the field toward that place.
    {
      const s = make(), p = village60(s, 'Hollwick');
      p.owner = 2;
      const kin = s.kinOf(2, p), a = s.spawnArmy(0, FAIR(), p.links[0], 'Host', 'march'); a.last = p.links[0];
      if (!kin) { out.push(`stormed, ${p.name} has no place to flee to`); return out; }
      s.storm({ kind: 'assault', army: a, poi: p, defenders: p.garrison });
      const h = p.town.battle.homes[1], want = s.angle(p, kin), d = Math.abs(Math.atan2(Math.sin(Math.atan2(h.x, h.z) - want), Math.cos(Math.atan2(h.x, h.z) - want)));
      if (d > 0.05) out.push(`stormed, ${p.name}'s broken men run ${Math.round(d * 57)}° off the way to ${kin.name}`);
    }
    // Your village falls with another of yours near: your men and those who flee go there.
    {
      const s = make(), home = s.home, t = home.town, q = village60(s, 'Hollwick');
      q.owner = 0;
      for (let i = t.population; i < 60; i++) t.addVillager(Math.sin(i) * 10, Math.cos(i) * 10);
      t.attackers = [{ regs: [], mode: 'assault' }];
      const men = headcount(t.garrison().filter(r => r.alive > 0 && !r.T.militia).map(r => ({ count: r.alive })));
      s.fall(home);
      const g = band(s, 0)[0];
      if (men && (!g || g.target !== q)) out.push(`your fallen village's ${men} men ${g ? `march to ${g.target?.name}` : 'did not march'}, not to ${q.name}`);
      near(Math.round(home.eco.pop), 40, 44, 'your village of 60 falls: it keeps');
      near(Math.round(q.eco.fled?.n || 0), 16, 20, `your village of 60 falls: fled to ${q.name}`);
      if (home.eco.fled) out.push('those who fled your fallen village drift back to it');
    }
    return out;
  }));

  // Walls count the same between the houses as against you (Orchestrator, 2026-11-22): a
  // walled place stormed with no ram, ladders or engines counts its defenders ×1.4 (autoSides),
  // in a rival's assault too, and a house reckons its targets so.
  // Lose a fight to outlaws (or the north) and the kit of your fallen is theirs: their nearest
  // place was a camp with no stores, and World.loot threw (2026-11-23, since 6b65db8).
  await check('loot: the fallen\'s kit goes to a winner\'s place with stores; a camp with none never throws', () => scratch(async (make, FACTIONS) => {
    const out = [], s = make(), men = [{ key: 'maa', count: 20, name: 'Men-at-arms' }, { key: 'spear', count: 40, name: 'Spears' }];
    const camp = s.pois.find(p => p.kind === 'camp' && p.owner === s.bandits && !p.eco?.stock);
    if (!camp) return ['no outlaw camp without stores to test'];
    const at = { x: camp.x, z: camp.z };
    try { s.loot(men, [], s.bandits, at); } catch (e) { out.push(`outlaws winning by ${camp.name}: ${e.message}`); }
    if (camp.eco?.stock) out.push(`${camp.name} was given stores`);
    // A house's camp nearest the field: the kit goes to its nearest place with stores.
    const h = FACTIONS.find(f => f.index && f.ai && s.pois.some(p => p.owner === f.index && p.eco?.stock));
    camp.owner = h.index;
    const home = s.pois.filter(p => p.owner === h.index && p.eco?.stock).sort((p, q) => Math.hypot(p.x - at.x, p.z - at.z) - Math.hypot(q.x - at.x, q.z - at.z))[0];
    const was = { ...home.eco.stock };
    let got = null;
    try { got = s.loot(men, [], h.index, at); } catch (e) { out.push(`${h.short} winning by its camp: ${e.message}`); }
    if (!got) out.push('the test kit has no armour or shields to strip');
    else for (const [g, n] of Object.entries(got)) if ((home.eco.stock[g] || 0) - (was[g] || 0) !== n) out.push(`${home.name} got ${(home.eco.stock[g] || 0) - (was[g] || 0)} ${g}, not ${n}`);
    return out;
  }));

  await check('walls count in one sum for you and between houses: bare they count in full, broken open not at all', () => scratch(async (make, FACTIONS) => {
    const { WALLED } = await import('./world/world.js'), out = [];
    const s = make(), p = s.pois.find(q => q.owner > 0 && q.eco?.buildings && !q.town && q.kind === 'village' && q.seat === undefined);
    if (!p) return ['no rival village to test'];
    const men = [{ key: 'spear', count: 40, name: 'Spears' }], ram = [...men, { key: 'ram', count: 8, name: 'Ram' }];
    p.mem = null; p.eco.walls = 'none';
    const open = s.defence(p);
    if (s.bareWalls(p, men)) out.push(`${p.name} with no walls counts as walled`);
    p.eco.walls = 'wood';
    if (!s.bareWalls(p, men) || s.bareWalls(p, ram)) out.push(`${p.name} palisaded: bare walls ${s.bareWalls(p, men)} with spears, ${s.bareWalls(p, ram)} with a ram`);
    if (Math.abs(s.defence(p) / open - WALLED) > 1e-6) out.push(`a house reckons ${p.name} palisaded at ×${(s.defence(p) / open).toFixed(2)}, not ×${WALLED}`);
    const a = s.spawnArmy(p.owner === 1 ? 2 : 1, men, p.links[0], 'Host', 'march');
    const sum = units => s.autoSides({ kind: 'assault', poi: p, army: { ...a, units }, defenders: p.garrison }).bonus;
    if (Math.abs(sum(men) - s.defenceBonus(p)) > 1e-6) out.push(`bare, your auto-resolve counts the palisade ×${sum(men).toFixed(2)}, not ×${s.defenceBonus(p).toFixed(2)}`);
    if (sum(ram) !== 1) out.push(`a ram breaks timber, yet the sum counts ×${sum(ram).toFixed(2)}`);
    // (ladders break nothing; rams not stone; thrown stones anything)
    const train = key => [...men, { key, count: 10, name: key }];
    if (s.bareWalls(p, train('ladder')) !== true) out.push('ladders count as breaking a palisade');
    p.eco.walls = 'stone';
    for (const [key, bare] of [['ladder', true], ['ram', true], ['trebuchet', false], ['mangonel', false]]) if (s.bareWalls(p, train(key)) !== bare) out.push(`stone walls against ${key}: ${s.bareWalls(p, train(key)) ? 'whole' : 'broken'}`);
    if (!/stormBonus\(p, all\)/.test(s.autoAssault.toString())) out.push('a rival’s assault does not settle by the same sum');
    return out;
  }));

  // A house's siege train is built and paid for, on your rules (Orchestrator, 2026-11-22: rams
  // came free, and only against you): a workshop at its muster, each engine for your engine's
  // cost and crew, and the walls' ×1.4 drops only once one is ready to march.
  await check('siege trains: a house builds a workshop and pays for each engine, crewed from its people; none come free', () => scratch(async (make, FACTIONS) => {
    const SG = await import('./world/siege.js'), { ENGINES, BUILDINGS } = await import('./economy.js'), { WALLED } = await import('./world/world.js'), out = [];
    const s = make(), h = FACTIONS.find(x => x.index > 0 && x.ai && !x.bandit && !x.invader && s.pois.some(p => p.owner === x.index && p.eco?.buildings && !p.town));
    const S = s.pois.find(p => p.owner === h.index && p.eco?.buildings && !p.town), T = s.pois.find(p => p.owner > 0 && p.owner !== h.index && p.eco?.buildings && !p.town);
    T.mem = null; T.eco.walls = 'wood';
    Object.assign(S.eco, { pop: 120 }); delete S.eco.buildings.siegeworks; S.eco.engines = null;
    Object.assign(S.eco.stock, { wood: 300, planks: 300, stone: 100, iron: 30, string: 30 });
    const d = s.defence(T), first = SG.siegeReady(s, h, T, S);
    if (Math.abs(first - d) > 1e-6) out.push(`with no train it reckons the palisaded ${T.name} at ${first.toFixed(0)}, not ${d.toFixed(0)} (×${WALLED})`);
    if (!S.eco.wantWorks) out.push(`${S.name} was not set to raise a siege workshop`);
    const planks0 = S.eco.stock.planks;
    for (let i = 0; i < 12 && !S.eco.buildings.siegeworks; i++) s.tickHoldings(5);
    if (!S.eco.buildings.siegeworks) return [...out, `${S.name} raised no siege workshop in a minute`];
    const before = { ...S.eco.stock }, pop0 = S.eco.pop;
    SG.siegeReady(s, h, T, S);
    if (Math.round(pop0 - S.eco.pop) !== ENGINES.ram.crew || Math.round(S.eco.crews || 0) !== ENGINES.ram.crew) out.push(`its ram took ${Math.round(pop0 - S.eco.pop)} from their work to stand by it (${S.eco.crews} crew), not ${ENGINES.ram.crew}`);
    const ram = ENGINES.ram.cost;
    if (!S.eco.engines?.ram || Object.entries(ram).some(([g, n]) => Math.abs(before[g] - S.eco.stock[g] - n) > 1e-6)) out.push(`its ram: ${JSON.stringify(S.eco.engines)}, cost ${JSON.stringify(Object.fromEntries(Object.keys(ram).map(g => [g, before[g] - S.eco.stock[g]])))}, not ${JSON.stringify(ram)}`);
    SG.siegeReady(s, h, T, S);
    if (S.eco.engines?.ladder) out.push('a second engine came in the same building turn');
    s.time += SG.ENGINE_EVERY + 1;
    const ready = SG.siegeReady(s, h, T, S);
    if (!S.eco.engines?.ladder) out.push('no ladders a building turn later');
    if (Math.abs(ready - d / WALLED) > 1e-6) out.push(`with its train it reckons ${T.name} at ${ready.toFixed(0)}, not ${(d / WALLED).toFixed(0)}`);
    const spent = h.ai.siegeSpent || {};
    if (Math.round(spent.planks || 0) !== BUILDINGS.siegeworks.cost.planks + ENGINES.ram.cost.planks + ENGINES.ladder.cost.planks) out.push(`its siege bill shows ${spent.planks} planks`);
    const pop = S.eco.pop, crews = S.eco.crews, units = SG.takeTrain(s, h, S, T), crew = units.reduce((n, u) => n + u.count, 0);
    if (units.map(u => u.key).sort().join() !== 'ladder,ram' || crew !== ENGINES.ram.crew + ENGINES.ladder.crew || crews - S.eco.crews !== crew || S.eco.pop !== pop) out.push(`the host took ${units.map(u => u.key + ' ' + u.count).join(', ')}: ${crews - S.eco.crews} of the crews standing by, ${Math.round(pop - S.eco.pop)} more of its people`);
    S.garrison.push(...units); SG.crewsHome(S);
    if (S.eco.crews !== crews || Math.round(S.eco.pop) !== Math.round(pop) || !S.eco.engines?.ram || S.garrison.some(u => ENGINES[u.key])) out.push(`home again: ${S.eco.crews} crew of ${crews}, ${Math.round(S.eco.pop)} people of ${Math.round(pop)}, engines ${JSON.stringify(S.eco.engines)}`);
    // Crews gone back to work (stores ran short): the host crews its engines from the people.
    S.eco.crews = 0;
    const pop2 = S.eco.pop, again = SG.takeTrain(s, h, S, T), crew2 = again.reduce((n, u) => n + u.count, 0);
    if (again.length !== 2 || Math.round(pop2 - S.eco.pop) !== crew2 || crew2 !== ENGINES.ram.crew + ENGINES.ladder.crew) out.push(`crews back at work: the host took ${again.map(u => u.key + ' ' + u.count).join(', ')} and ${Math.round(pop2 - S.eco.pop)} of its people`);
    // An open place wants no train; no host anywhere gets engines for nothing.
    T.eco.walls = 'none';
    if (SG.takeTrain(s, h, S, T).length) out.push('engines went against an unwalled place');
    const src = (await Promise.all(['world/diplomacy.js', 'world/rivals.js'].map(f => fetch(new URL(f, import.meta.url)).then(r => r.text())))).join('\n');
    if (/\[['"]ram['"], *\d+\]/.test(src)) out.push('a free ram is still handed out somewhere');
    return out;
  }));

  // Nobody is made up when a place changes hands (Orchestrator, 2026-11-22: "never invent
  // people"): a place of three keeps the few who stay, and a town that small, or empty, still
  // works: newcomers come, its numbers stay numbers, and its governor goes on building.
  await check('a place of 3 taken keeps only those who stay, and a town of 0 to 5 still grows and builds', () => scratch(async (make, FACTIONS) => {
    const out = [], odd = o => Object.entries(o).filter(([, v]) => typeof v === 'number' && !Number.isFinite(v)).map(([k]) => k);
    const tiny = (s, name, n) => { const p = s.pois.find(q => q.name === name); p.owner = null; p.eco.pop = n; p.garrison = []; return p; };
    // You storm it: a town of the two or three who stay, which fills and builds under the governor.
    {
      const s = make(), p = tiny(s, 'Redgate', 3);
      s.capture(p, s.spawnArmy(0, FAIR(), p.links[0], 'Host', 'march'), 'storm');
      const t = p.town, had = t.population, built = t.buildings.length;
      if (had > 3) out.push(`you take a place of 3: its town has ${had} people`);
      for (let i = 0; i < 1800; i++) s.updateTown(p, 0.5);
      if (t.population <= had) out.push(`your town of ${had}: still ${t.population} after 15 minutes (${t.settlers().block || 'no block'})`);
      if (t.buildings.length <= built && !t.govSite) out.push(`your town of ${had}: its governor built nothing in 15 minutes`);
      const bad = [...odd(t.stock), ...odd({ mood: t.mood, larder: t.larder, population: t.population, settling: t.settling })];
      if (bad.length) out.push(`your town of ${had}: ${bad.join(', ')} not a number`);
    }
    // A rival takes one of 3, and one of nobody: the few who stay, and families come.
    for (const n of [3, 0]) {
      const s = make(), p = tiny(s, 'Redgate', n);
      s.tookBy(s.spawnArmy(1, FAIR(), p.links[0], 'Host', 'march'), p, 'storm');
      const had = p.eco.pop;
      if (had > n) out.push(`a rival takes a place of ${n}: it holds ${had}`);
      for (let i = 0; i < 180; i++) s.tickHoldings(5);
      if (!(p.eco.pop > had)) out.push(`a rival's place of ${Math.round(had)}: ${Math.round(p.eco.pop * 10) / 10} after 15 minutes`);
      const bad = [...odd(p.eco), ...odd(p.eco.stock)];
      if (bad.length) out.push(`a rival's place of ${n}: ${bad.join(', ')} not a number`);
    }
    return out;
  }));

  // A house calls its arrière-ban by your rules (Orchestrator, 2026-11-22; arriere.js houseCall):
  // its rank's men a place, 3 gold a man, as many as its purse pays, home after ten minutes, and
  // not again until the countryside has rested.
  await check('arrière-ban: a house calls its countryside by your rules: its rank\'s men a place, paid, home on time', () => scratch(async (make, FACTIONS) => {
    const AR = await import('./world/arriere.js'), { headcount } = await import('./world/world.js'), out = [];
    const s = make(), h = FACTIONS.find(x => x.index > 0 && x.ai && !x.bandit && !x.invader && s.pois.filter(p => p.owner === x.index).length >= 2);
    const places = s.pois.filter(p => p.owner === h.index && p.kind !== 'camp'), dest = places[0];
    const per = AR.banPer(s, h.index, AR.rankOf(places.length)), want = per * places.length;
    h.gold = 10000;
    const levy = () => s.armies.filter(a => a.side === h.index && !a.gone).reduce((n, a) => n + headcount(a.units.filter(AR.isLevy)), 0)
      + s.pois.filter(p => p.owner === h.index).reduce((n, p) => n + headcount(p.garrison.filter(AR.isLevy)), 0);
    const men = AR.houseCall(s, h, dest);
    if (men !== want) out.push(`${h.name} with ${places.length} places (${AR.rankOf(places.length)}) called ${men} men, not ${want}`);
    if (10000 - h.gold !== men * AR.ARRIERE.gold) out.push(`${men} men cost it ${10000 - h.gold} gold, not ${men * AR.ARRIERE.gold}`);
    if (levy() !== men) out.push(`${men} called, ${levy()} on the map`);
    if (AR.houseCall(s, h, dest)) out.push('it called them again while they served');
    // None of them has marched: their term waits, and starts `stand` seconds after the call at the latest.
    s.time += AR.ARRIERE.serve + 1;
    AR.tickArriere(s);
    if (levy() !== men) out.push(`${men - levy()} went home before any march`);
    s.time += AR.ARRIERE.stand - AR.ARRIERE.serve;
    AR.tickArriere(s);
    if (AR.houseCall(s, h, dest)) out.push('it called them again before the countryside had rested');
    s.time += AR.ARRIERE.serve + 20;   // (a marcher lord's serve longer)
    AR.tickArriere(s);
    if (levy()) out.push(`${levy()} of its levies still under arms after their term`);
    // A thin purse sends fewer.
    const s2 = make(), h2 = FACTIONS[h.index];
    s2.time = 0; h2.gold = 30 + (await import('./world/companies.js')).wageBill(s2, h2.index);
    const few = AR.houseCall(s2, h2, s2.pois.find(p => p.owner === h2.index && p.kind !== 'camp'));
    if (few !== 10) out.push(`with 30 gold it called ${few} men, not 10`);
    return out;
  }));

  // A house at war hires companies as you may (Orchestrator, 2026-11-22: no house-only limit),
  // as many as its rank keeps, while its income still covers every wage it pays (companies.js
  // rivalHire, companyCap).
  await check('companies: a house at war hires as many as its rank keeps and its income pays the wages of, no more', () => scratch(async (make, FACTIONS) => {
    const C = await import('./world/companies.js'), { wagesOf } = await import('./world/treasury.js'), out = [];
    const s = make(), hs = FACTIONS.filter(x => x.index > 0 && x.ai && !x.bandit && !x.invader && x.trait !== 'merchant' && s.pois.some(p => p.owner === x.index));
    const h = hs[0], seat = s.pois.find(p => p.owner === h.index && p.kind !== 'camp');
    s.declareWar(h.index, hs[1].index);
    s.companies = C.makeCompanies(s);
    for (const c of s.companies) { c.home = null; c.back = 0; c.away = false; }
    h.gold = 100000;
    const mine = () => s.companies.filter(c => c.employer === h.index).length;
    for (let i = 0; i < 3; i++) C.rivalHire(s, h, seat, 0);
    if (mine()) out.push(`with no income to pay them it hired ${mine()} companies`);
    // a count's places: it may keep two
    for (const p of s.pois.filter(p => p.owner === null && p.kind !== 'camp' && p.kind !== 'crown').slice(0, Math.max(0, 5 - s.pois.filter(p => p.owner === h.index && p.kind !== 'camp').length))) s.takePlace(p, h.index);
    const { cap, rank } = C.companyCap(s, h.index);
    if (rank !== 'Count' || cap !== 2) out.push(`a house of 5 places is a ${rank} keeping ${cap} companies, not a count keeping 2`);
    C.rivalHire(s, h, seat, wagesOf(s, h.index).gold + 1);
    if (mine()) out.push('it hired past its income');
    for (let i = 0; i < 8; i++) C.rivalHire(s, h, seat, wagesOf(s, h.index).gold + 1000);
    if (mine() !== cap) out.push(`with gold and income to spare it hired ${mine()} companies, not the ${cap} its rank keeps`);
    return out;
  }));

  // Mercenaries as a ladder of quality (creator, 2026-11-23: "they should range from hired
  // bandits to knights"; the rank cap holds the rush): price and wage rise together, from
  // about 12 a man to past 60, the lances paid above your own knights; the dear ones seldom
  // on the market; so many by rank for you as for a house; a year before one let go is back.
  await check('companies: a ladder from hired bandits to lances, the dearer paid more and seldom on offer, kept by rank, a year back on the market', () => scratch(async (make, FACTIONS) => {
    const C = await import('./world/companies.js'), { ELITE } = await import('./economy.js'), { TYPES } = await import('./battle.js'), out = [];
    const s = make();
    s.companies = C.makeCompanies(s);
    const ks = Object.keys(C.GRADES).sort((a, b) => C.PRICE[a] - C.PRICE[b]), low = ks[0], top = ks.at(-1);
    for (let i = 1; i < ks.length; i++) if (C.WAGE[ks[i]] <= C.WAGE[ks[i - 1]]) out.push(`${ks[i]} cost more than ${ks[i - 1]} but are paid no more`);
    if (C.PRICE[low] > 15 || C.PRICE[top] < 60) out.push(`prices run ${C.PRICE[low]} to ${C.PRICE[top]} a man, not from about 12 to past 60`);
    if (C.WAGE[top] < ELITE.knight.pay) out.push(`${top} draw ${C.WAGE[top]} a minute, under your knights' ${ELITE.knight.pay}`);
    const north=s.companies.find(c=>c.key==='northhire');
    // Replaying the first company tick on an eight-company save adds the new
    // contract once and preserves every existing employer, captain and ID.
    const old=s.companies.filter(c=>c!==north),ids=old.map(c=>c.captainPid);
    s.companies=old.slice();
    C.tickCompanies(s,0);C.tickCompanies(s,0);
    if(s.companies.filter(c=>c.key==='northhire').length!==1 || ids.some((id,i)=>s.companies[i].captainPid!==id))out.push('old company roster lost a captain or duplicated its northern contract');
    if (!north || TYPES.northhire.look!=='axeman' || TYPES.northhire.norrhold || !TYPES.northhire.shieldbreak) out.push('the northern free axes lack their own mercenary contract or axe role');
    for (const k of ks) if (!TYPES[k]?.merc) out.push(`${k} are not a hired kind`);
    for (const k of ks) if (!s.companies.some(c => c.key === k)) out.push(`no company of ${k} on the market`);
    for (const c of s.companies) if (C.hirePrice(c) !== Math.round(c.size * C.PRICE[c.key])) out.push(`${c.name}: ${C.hirePrice(c)} gold for ${c.size} men`);
    // Three hours of the market: the cheapest about most of the time, the dearest seldom.
    const t0 = s.time, about = {}, seen = {};
    for (let t = 0; t < 10800; t += 30) {
      s.time = t0 + t;
      C.tickCompanies(s, 30);
      for (const c of s.companies) { seen[c.key] = (seen[c.key] || 0) + 1; if (s.time >= c.back) about[c.key] = (about[c.key] || 0) + 1; }
    }
    const share = k => (about[k] || 0) / seen[k];
    if (!(share(low) > 0.6 && share(top) < 0.45 && share(top) > 0.05)) out.push(`on the market ${Math.round(share(low) * 100)}% of the time for ${low}, ${Math.round(share(top) * 100)}% for ${top}`);
    s.time = t0;
    const c = s.companies[0];
    for (const o of s.companies) { o.home = null; o.back = 0; o.away = false; }
    FACTIONS[0].gold = 1e6;
    const mine = s.pois.filter(p => p.owner === 0), free = s.pois.filter(p => p.owner === null && p.kind !== 'camp' && p.kind !== 'crown');
    for (const p of mine.slice(1)) s.takePlace(p, null);
    const why = C.offer(s, c, 0);
    if (why.ok || !/Lord/.test(why.why || '')) out.push(`a reeve is offered a company: ${JSON.stringify(why)}`);
    s.takePlace(free[0], 0);   // a lord: one
    const seat = s.pois.find(p => p.owner === 0 && !p.town) || free[0];
    if (!C.offer(s, c, 0).ok) out.push(`a lord can't hire his first company: ${C.offer(s, c, 0).why}`);
    C.hire(s, c, 0, seat);
    // On its way to you a hired company needs no food: carts bare and far from your lands, it loses nobody; the same
    // men without the mark starve (creator, 2026-11-30, after a company lost 12 of 37 on a long road).
    {
      const Sup = await import('./world/supply.js'), men = a => a.units.reduce((n, u) => n + u.count, 0), saved = s.armies;
      const far = hired => ({ side: 0, x: 1e5, z: 1e5, units: [{ key: 'spear', count: 37 }], food: 0, name: 'check company', ...(hired ? { hired: true } : {}) });
      const [h, plain] = [far(true), far(false)];
      s.armies = [h, plain];
      for (let i = 0; i < 12; i++) Sup.supplyArmies(s, 10);
      s.armies = saved;
      if (men(h) !== 37) out.push(`a hired company on the road with bare carts is down to ${men(h)} of 37`);
      if (men(plain) >= 37) out.push('an army of your own with bare carts far from home lost nobody (the check proves nothing)');
      const coming = s.armies.find(a => a.hired);
      if (s.armies.some(a => a.name && /check company/.test(a.name))) out.push('the check left an army behind');
      if (coming) { coming.x = seat.x; coming.z = seat.z; Sup.supplyArmies(s, 1); if (coming.hired) out.push('a hired company standing in your lands still counts as on its way'); }
    }
    const second = C.offer(s, s.companies[1], 0);
    if (second.ok) out.push('a lord is offered a second company');
    C.release(s, c, 'dismissed');
    const back = Math.round((c.back - s.time) / 60);
    if (back < 20) out.push(`a company let go is hiring again in ${back} minutes, not a year`);
    return out;
  }));

  // An unwatched fight costs the winner what the beaten could kill (creator, 2026-11-22: 828
  // men against about 30 lost about 100): a tiny band a few men, an even fight half its men.
  await check('auto-resolve: a win over a tiny band costs a few men, an even fight about half', () => scratch(async (make, FACTIONS) => {
    const out = [], s = make(), lost = (a, d) => {
      let n = 0, k = 0;
      for (let i = 0; i < 200; i++) {
        const r = s.resolve([{ key: 'spear', count: a, name: 'A' }], [{ key: 'spear', count: d, name: 'D' }]);
        if (r.attackerWins) { n += a - r.A.reduce((m, u) => m + u.count, 0); k++; }
      }
      return k ? n / k : NaN;
    };
    const tiny = lost(800, 30), even = lost(200, 200) / 200;
    if (!(tiny <= 10)) out.push(`800 spears beating 30 lose ${tiny.toFixed(1)} men on average`);
    if (!(even >= 0.35 && even <= 0.6)) out.push(`200 spears beating 200 lose ${Math.round(even * 100)}% of their men`);
    const o = s.autoOdds({ kind: 'field', army: { units: [{ key: 'spear', count: 800, name: 'A' }] }, defenders: [{ key: 'spear', count: 30, name: 'D' }], poi: null });
    if (Math.round(800 * o.winLoss) > 10) out.push(`the box says a win over 30 would cost about ${Math.round(800 * o.winLoss)} of 800`);
    return out;
  }));

  // A house's host gathers from every place (Orchestrator, 2026-11-22; World.keepHome): while
  // it musters, each place no foe presses keeps a skeleton guard and sends the rest.
  await check('a gathering host: a house keeps a skeleton guard where no foe presses, its usual guard where one does', () => scratch(async (make, FACTIONS) => {
    const { SKELETON } = await import('./world/world.js'), out = [];
    const s = make(), h = FACTIONS.find(x => x.index > 0 && x.ai && !x.bandit && !x.invader && s.pois.filter(p => p.owner === x.index && p.eco?.buildings).length >= 2);
    const [p, q] = s.pois.filter(x => x.owner === h.index && x.eco?.buildings), T = s.pois.find(x => x.owner !== h.index && x.eco);
    h.ai.pressed = [q.id];
    const usual = [s.keepHome(p), s.keepHome(q)];
    h.ai.plan = { phase: 'muster', staging: p, target: T, waited: 0 };
    if (s.keepHome(p) !== SKELETON + 4 * p.eco.level) out.push(`mustering, ${p.name} keeps ${s.keepHome(p)}, not a skeleton of ${SKELETON + 4 * p.eco.level}`);
    if (s.keepHome(q) !== usual[1]) out.push(`mustering, ${q.name} with a foe near keeps ${s.keepHome(q)}, not its usual ${usual[1]}`);
    h.ai.plan = { phase: 'march', staging: p, target: T };
    if (s.keepHome(p) !== usual[0]) out.push(`once the host has marched, ${p.name} keeps ${s.keepHome(p)}, not its usual ${usual[0]}`);
    return out;
  }));

  // Hosts meet in the field (Orchestrator, 2026-11-23; rivals.js meetHost): a house a foe's host
  // presses gathers where it is headed, marches out on its road with as much as it brings, and
  // the two fight where they meet; one too weak to stand stays behind its walls.
  await check('host meets host: a pressed house gathers, marches out on the foe\'s road and fights it there; a weak one stays home', () => scratch(async (make, FACTIONS) => {
    const R = await import('./world/rivals.js'), { headcount } = await import('./world/world.js'), out = [];
    const s = make(), hs = FACTIONS.filter(x => x.index > 0 && x.ai && !x.bandit && !x.invader && s.pois.some(p => p.owner === x.index && p.kind !== 'camp' && p.links.some(q => q.owner !== x.index)));
    const h = hs[0], G = s.pois.find(p => p.owner === h.index && p.kind !== 'camp' && p.links.some(q => q.owner !== h.index)), from = G.links.find(q => q.owner !== h.index);
    const o = FACTIONS.find(x => x.index > 0 && x !== h && !x.bandit && !x.invader && x.ai);
    s.declareWar(h.index, o.index);
    h.ai.stance = 'war'; h.ai.plan = null; h.ai.meet = null;
    const F = s.spawnArmy(o.index, [{ key: 'spear', count: 100, name: 'Foe spears' }], from, 'Foe host', 'march');
    s.order(F, G);
    F.x = from.x + (G.x - from.x) * 0.3; F.z = from.z + (G.z - from.z) * 0.3;
    const mine = () => s.pois.filter(p => p.owner === h.index), foes = () => s.armies.filter(a => !a.gone && a.side === o.index);
    // Too weak to stand: it stays home.
    for (const p of mine()) p.garrison = [{ key: 'spear', count: 10, name: 'Guard' }];
    h.arms = 0; for (const p of mine()) if (p.eco) p.eco.pop = 0;
    if (R.meetHost(s, h, mine(), foes(), null)) out.push('a house with 10 men a place went out to meet 100');
    // Strong enough: it gathers at the place the host is headed for, and marches out on its road.
    h.ai.meet = null;
    G.garrison = [{ key: 'spear', count: 200, name: 'Guard' }];
    const at = R.meetHost(s, h, mine(), foes(), null);
    if (at !== G) out.push(`with 200 men it gathers at ${at?.name}, not ${G.name} where the host is headed`);
    R.meetHost(s, h, mine(), foes(), null);
    const host = s.armies.find(a => !a.gone && a.side === h.index && a.meets === F.id);
    if (!host) return [...out, 'with the men gathered, no host marched out to meet it'];
    if (host.target !== from) out.push(`its host marches for ${host.target?.name}, not ${from.name} by the road the foe comes on`);
    if (headcount(host.units) + headcount(G.garrison) !== 200) out.push(`${headcount(host.units)} marched and ${headcount(G.garrison)} stayed, of 200`);
    // Where they meet they fight.
    host.x = F.x; host.z = F.z;
    s.checkMeetings();
    if (!(F.gone || F.retreating || host.gone || host.retreating)) out.push('the two hosts met on the road and did not fight');
    return out;
  }));

  // Coalitions meet as one (Orchestrator, 2026-11-23): a league partner's men wait outside the
  // leader's place, march out with its host and fight the foe's host with it, as one (World.wing);
  // a big clash near your lands is news; a host you meet in the field brings its wing, and after
  // the battle each house's share goes home (World.lend).
  await check('league meets as one: a partner\'s men join the host, both fight the foe together, the news says so, and you face the wing too', () => scratch(async (make, FACTIONS) => {
    const R = await import('./world/rivals.js'), { headcount, power } = await import('./world/world.js'), out = [];
    const s = make(), logs = [], clashes = [];
    s.log = (t, l) => logs.push([t, l]);
    s.hooks.clash = (A, nA, D, nD) => clashes.push([A.length, nA, D.length, nD]);
    const houses = FACTIONS.filter(x => x.index > 0 && x.ai && !x.bandit && !x.invader);
    const h = houses.find(x => s.pois.some(p => p.owner === x.index && p.eco && p.links.some(q => q.owner !== x.index)));
    const G = s.pois.find(p => p.owner === h.index && p.eco && p.links.some(q => q.owner !== h.index)), from = G.links.find(q => q.owner !== h.index);
    const [k, o] = houses.filter(x => x !== h);
    // k's place near the gathering, o the foe; h and k in a league against o.
    const q = s.pois.filter(p => p !== G && p !== from && p.eco && p.kind !== 'camp' && p.owner !== 0).sort((a, b) => Math.hypot(a.x - G.x, a.z - G.z) - Math.hypot(b.x - G.x, b.z - G.z))[0];
    q.owner = k.index;
    if (s.atWar(h.index, k.index)) s.makePeace(h.index, k.index);
    s.declareWar(h.index, o.index); s.declareWar(k.index, o.index);
    s.leagues = [{ target: o.index, members: [h.index, k.index], since: s.time }];
    for (const x of [h, k]) { x.ai.plan = null; x.ai.meet = null; x.ai.wing = null; x.arms = 0; }
    h.ai.stance = 'war'; k.ai.stance = 'build';
    for (const p of s.pois.filter(p => p.owner === h.index || p.owner === k.index)) { p.garrison = [{ key: 'spear', count: 10, name: 'Guard' }]; if (p.eco) p.eco.pop = 0; }
    G.garrison = [{ key: 'spear', count: 140, name: 'Guard' }];
    q.garrison = [{ key: 'spear', count: 160, name: 'Partner' }];
    const F = s.spawnArmy(o.index, [{ key: 'spear', count: 200, name: 'Foe spears' }], from, 'Foe host', 'march');
    s.order(F, G);
    F.x = from.x + (G.x - from.x) * 0.3; F.z = from.z + (G.z - from.z) * 0.3;
    const held = x => s.pois.filter(p => p.owner === x.index), foes = () => s.armies.filter(a => !a.gone && a.side === o.index);
    // Alone h could not stand against 200; with k's men it gathers.
    if (R.meetHost(s, h, held(h), foes(), null) !== G) return ['with a league partner\'s 160 near, the house did not gather to meet the foe'];
    R.meetHost(s, k, held(k), foes(), null);
    const x = s.armies.find(a => !a.gone && a.side === k.index && a.wing?.at === G.id);
    if (!x) return ['the league partner sent nobody to the gathering'];
    // It waits outside the leader's place.
    Object.assign(x, { x: G.x, z: G.z, at: G, path: [] });
    s.arrive(x, G, q);
    if (x.retreating || x.at !== G) out.push('the partner\'s men did not wait outside the leader\'s place');
    R.meetHost(s, h, held(h), foes(), null);
    const host = s.armies.find(a => !a.gone && a.side === h.index && a.meets === F.id);
    if (!host) return [...out, 'with the partner\'s men there, no host marched out'];
    if (x.meets !== F.id || x.target !== host.target) out.push('the partner\'s men did not march with the host');
    // They meet the foe together.
    F.visible = true;
    for (const a of [host, x]) { a.x = F.x; a.z = F.z; }
    const before = headcount(host.units) + headcount(x.units);
    s.checkMeetings();
    if (clashes.length !== 1 || clashes[0][0] !== 2) out.push(`the foe fought ${clashes.length} fights, with ${clashes[0]?.[0]} armies on the league's side, not one fight with both`);
    if (!(F.gone || F.retreating)) out.push(`${before} met 200 and the foe was not beaten`);
    const word = logs.find(([t]) => /^Word from the road/.test(t));
    if (!word || word[1] !== 1) out.push(`a ${before + 200}-man clash in sight is no news: ${logs.map(l => l[0]).join(' | ') || 'no log'}`);
    else if (!/the league/.test(word[0])) out.push(`the news does not name the league: ${word[0]}`);
    // You meet a host with its partner's beside it: you fight both, and after it each goes home with its share.
    for (const a of s.armies.filter(a => !a.gone && a.side !== 0)) s.removeArmy(a);
    s.declareWar(0, h.index); s.declareWar(0, k.index); s.encounter = null;
    const E = s.spawnArmy(h.index, [{ key: 'spear', count: 100, name: 'H spears' }], G, 'The H host', 'march');
    const P = s.spawnArmy(k.index, [{ key: 'spear', count: 60, name: 'K spears' }], G, 'The K host', 'march');
    const Y = s.spawnArmy(0, [{ key: 'spear', count: 300, name: 'Yours' }], G, 'Your army', 'march');
    s.checkMeetings();
    const enc = s.encounter;
    if (!enc || enc.kind !== 'field') return [...out, 'your army met a host and its partner and was not asked'];
    if (headcount(enc.defenders) !== 160) out.push(`you faced ${headcount(enc.defenders)} men, not the 160 of both hosts`);
    s.autoResolve(enc);
    const back = s.armies.find(a => !a.gone && a.side === k.index);
    if (!back || !back.retreating) out.push('after the battle the partner\'s share did not go home');
    if (E.lent) out.push('the host still holds its partner\'s men after the battle');
    return out;
  }));

  // Threat awareness (Orchestrator, 2026-11-23): a call is news to the caller's neighbours and foes,
  // you among them; a foe that reckons itself the target gathers at its place the caller could
  // reach, at peace or not; nobody answers an answer; a raided place is relieved before the band
  // comes, so it turns back; and a house raided again and again goes for the raiders' home.
  await check('threat: a call is news to neighbours and you, a foe answers at its border, a raid is relieved, repeat raiders are punished', () => scratch(async (make, FACTIONS) => {
    const T = await import('./world/threat.js'), R = await import('./world/rivals.js'), { headcount } = await import('./world/world.js'), out = [];
    const s = make(), logs = [];
    s.log = (t, l) => logs.push([t, l]);
    const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const houses = FACTIONS.filter(x => x.index > 0 && x.alive && x.ai && !x.bandit && !x.invader);
    const own = x => s.pois.filter(p => p.owner === x.index && p.kind !== 'camp');
    const near = (x, y) => own(x).some(p => own(y).some(q => d(p, q) < T.THREAT.border));
    let h, k;
    for (const a of houses) for (const b of houses) if (!h && a !== b && near(a, b) && own(b).length >= 2) { h = a; k = b; }
    if (!h) return ['no two houses border each other on this map'];
    for (const x of houses) { x.ai.plan = null; x.ai.meet = null; x.ai.alert = null; }
    if (!s.atWar(h.index, k.index)) s.declareWar(h.index, k.index, true);
    setOpinion(await import('./world/opinion.js'), s, h.index, -60);   // on bad terms with you
    const G = own(h).sort((a, b) => Math.min(...own(k).map(q => d(a, q))) - Math.min(...own(k).map(q => d(b, q))))[0];
    T.callHeard(s, h.index, G, { kind: 'banners', men: 120 });
    const word = logs.find(([t]) => t.startsWith(`${h.name} has called its banners at ${G.name}`));
    if (!word || word[1] !== 1) out.push(`a house on bad terms with you called its banners and you were not told: ${logs.map(l => l[0]).join(' | ') || 'no log'}`);
    const P = s.byId[k.ai.alert?.at];
    if (!P || P.owner !== k.index) return [...out, `${k.name}, at war with the caller on its border, did not answer its call`];
    // A stranger far off, at peace and with no grudge, does not stir.
    const far = houses.find(x => x !== h && x !== k && !near(x, h) && !s.atWar(x.index, h.index) && !s.fought?.[s.warKey(x.index, h.index)]);
    if (far?.ai.alert) out.push(`${far.name}, far from the caller and at peace with it, answered its call`);
    // Nobody answers an answer.
    h.ai.alert = null;
    T.callHeard(s, k.index, P, { kind: 'arriere', answer: true });
    if (h.ai.alert) out.push('a call made in answer was answered in turn');
    // It gathers at P, at peace or not: its other places keep a skeleton and send the rest there.
    const Q = own(k).find(p => p !== P && p.eco);
    if (Q) {
      Q.garrison = [{ key: 'spear', count: 120, name: 'Guard' }];
      k.ai.stance = 'build'; k.ai.alert.until = s.time + 300;
      R.houseMind(s, k);
      const col = s.armies.find(a => !a.gone && a.side === k.index && a.mode === 'column' && (a.target === P || a.path.at(-1) === P));
      if (k.ai.alert && !col && headcount(Q.garrison) > 60) out.push(`${k.name} heard the call but sent nobody from ${Q.name} to ${P.name} (${headcount(Q.garrison)} men kept)`);
    }
    // A raid on P: seen coming, the places near send relief, and the band turns back.
    for (const a of s.armies.filter(a => a.side === k.index)) s.removeArmy(a);
    k.ai.alert = null;
    const rel = own(k).filter(p => p !== P).sort((a, b) => d(a, P) - d(b, P))[0];
    rel.garrison = [{ key: 'spear', count: 200, name: 'Guard' }];
    // Each band is as far from P by road as the relief is, so the relief gets there with it.
    const r = Math.max(30, s.route(rel, P, s.roadOf(k.index)).length), ux = (rel.x - P.x) / (d(rel, P) || 1), uz = (rel.z - P.z) / (d(rel, P) || 1);
    const spawnBand = () => { const b = s.spawnArmy(h.index, [{ key: 'spear', count: 30, name: 'Raiders' }], G, `${h.short} raiders`, 'raid'); s.order(b, P); Object.assign(b, { x: P.x + ux * r, z: P.z + uz * r, path: [P] }); return b; };
    const band = spawnBand();
    if (r > T.THREAT.road) return [...out, `${rel.name} is ${Math.round(r)} by road from ${P.name}: too far to test relief`];
    T.answerRaids(s, k, q => 20);
    Object.assign(band, { x: P.x + 1, z: P.z + 1 });
    const relief = s.armies.find(a => !a.gone && a.side === k.index && a.target === P);
    if (!relief) return [...out, `a band coming at ${P.name} brought no relief from ${rel.name} with 200 men`];
    Object.assign(relief, { x: P.x + 2, z: P.z + 2, path: [P] });
    s.autoRaid(band, P);
    if (!band.retreating && !band.gone) out.push(`the band at ${P.name} saw ${headcount(relief.units)} men coming and did not turn back`);
    // Three bands from one side in a while: a host goes for the raiders' place nearest the raids.
    let punish = null;
    for (let i = 0; i < 2 && !punish; i++) { spawnBand(); punish = T.answerRaids(s, k, q => 20); }
    if (!punish || punish.side !== h.index || punish.home.owner !== h.index) out.push(`three bands from ${h.name} and ${k.name} did not resolve to punish it`);
    return out;
  }));

  // A partner's attack (Orchestrator, 2026-11-23, (ii)): a league partner's men wait at the
  // leader's muster, march with its host, and the two take the place as one.
  await check('league attacks as one: a partner\'s men wait at the muster, march with the host, and storm the place with it', () => scratch(async (make, FACTIONS) => {
    const R = await import('./world/rivals.js'), { headcount } = await import('./world/world.js'), out = [];
    const s = make();
    const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const houses = FACTIONS.filter(x => x.index > 0 && x.alive && x.ai && !x.bandit && !x.invader);
    const [h, k, o] = houses;
    const S = s.pois.find(p => p.owner === h.index && p.eco);
    const T = s.pois.filter(p => p.owner === o.index && p.kind !== 'camp').sort((a, b) => d(a, S) - d(b, S))[0];
    const q = s.pois.filter(p => p !== S && p !== T && p.eco && p.kind !== 'camp' && p.owner !== 0 && p.owner !== o.index).sort((a, b) => d(a, S) - d(b, S))[0];
    if (!S || !T || !q) return ['no muster, target and partner place on this map'];
    q.owner = k.index;
    for (const [x, y] of [[h, k]]) if (s.atWar(x.index, y.index)) s.makePeace(x.index, y.index);
    s.declareWar(h.index, o.index, true); s.declareWar(k.index, o.index, true);
    s.leagues = [{ target: o.index, members: [h.index, k.index], since: s.time }];
    for (const x of [h, k]) Object.assign(x.ai, { plan: null, meet: null, wing: null, joins: null });
    q.garrison = [{ key: 'spear', count: 170, name: 'Partner' }];
    T.garrison = [{ key: 'spear', count: 150, name: 'Foe' }];
    h.ai.plan = { target: T, staging: S, phase: 'muster', t: 0, waited: 0, host: null, raids: 0 };
    R.joinMarch(s, k, null);
    const x = s.armies.find(a => !a.gone && a.side === k.index && a.joins?.from === S.id);
    if (!x) return [`${k.name} sent nobody to ${h.name}'s muster against ${T.name}`];
    Object.assign(x, { x: S.x, z: S.z, at: S, path: [] });
    s.arrive(x, S, q);
    if (x.retreating || x.gone) return ['the partner\'s men did not wait at the muster'];
    // The host marches: the partner's men go with it.
    const host = s.spawnArmy(h.index, [{ key: 'spear', count: 100, name: 'Host' }], S, `The ${h.short} host`, 'assault');
    s.order(host, T);
    Object.assign(h.ai.plan, { phase: 'march', host });
    R.tendMarch(s, k);
    if (x.joins.host !== host.id || x.target !== T) return ['when the host marched, the partner\'s men did not march with it'];
    // The partner's men come first and wait; the host comes and they storm it together.
    Object.assign(x, { x: T.x, z: T.z, at: T, path: [] }); s.arrive(x, T, S);
    if (x.gone || x.retreating || T.owner !== o.index) return ['the partner\'s men, there first, did not wait for the host'];
    Object.assign(host, { x: T.x, z: T.z, at: T, path: [] }); s.arrive(host, T, S);
    if (T.owner !== h.index) out.push(`100 with a partner's 170 against 150 did not take ${T.name} (owner ${T.owner})`);
    if (x.gone || !x.retreating || headcount(x.units) >= 170) out.push(`after the storm the partner's men did not go home with their share (${headcount(x.units)} men, retreating ${x.retreating})`);
    R.tendMarch(s, k);
    return out;
  }));

  // Peace holds for the men already in the field (creator, 2026-11-23: a house's raiders fought on after the peace).
  await check('peace calls the men home: armies raiding, waiting at or marching on the other break off, between houses and with you', () => scratch(async (make, FACTIONS) => {
    const out = [], s = make();
    const [h, k] = FACTIONS.filter(x => x.index > 0 && x.alive && x.ai && !x.bandit && !x.invader);
    const own = i => s.pois.filter(p => p.owner === i && p.kind !== 'camp');
    const H = own(h.index)[0], K = own(k.index)[0], H2 = own(h.index)[1] || H;
    const men = () => [{ key: 'spear', count: 30, name: 'Men' }];
    const send = (side, from, to, mode = 'march') => { const a = s.spawnArmy(side, men(), from, 'Test host', mode); s.order(a, to); return a; };
    s.declareWar(h.index, k.index, true); s.declareWar(0, h.index, true);
    const raid = send(h.index, H, K, 'raid'), back = send(k.index, K, H), relief = send(h.index, H, H2 === H ? K : H2);
    const waiting = s.spawnArmy(h.index, men(), K, 'Waiting host');
    const mine = send(0, s.home, H), theirs = send(h.index, H, s.home, 'raid');
    if (H2 === H) s.removeArmy(relief);
    s.makePeace(h.index, k.index);
    for (const [a, what] of [[raid, 'a band on its way to raid'], [back, 'the other house\'s host marching on it'], [waiting, 'a host waiting at the other\'s place']])
      if (!a.retreating || a.target?.owner !== a.side) out.push(`${what} did not turn for home at the peace between houses`);
    if (H2 !== H && relief.retreating) out.push('a march to the house\'s own place turned back too');
    if (mine.retreating || theirs.retreating) out.push('a peace between two houses turned your war with one of them');
    s.makePeace(0, h.index);
    if (!mine.retreating || mine.target?.owner !== 0) out.push('your army marching on their place did not turn for home');
    if (!theirs.retreating || theirs.target?.owner !== h.index) out.push('their band marching on your village did not turn for home');
    return out;
  }));
  await check('peace ends a village fight: the raiders lay it down, nobody falls on either side, and they march out and go home', () => scratch(async (make, FACTIONS) => {
    const { headcount } = await import('./world/world.js'), out = [], s = make();
    const h = FACTIONS.find(x => x.index > 0 && x.alive && x.ai && !x.bandit && !x.invader);
    const p = s.home, t = p.town, b = t.battle;
    s.declareWar(h.index, 0, true);
    const guard = t.addTroops([{ key: 'spear', count: 30, name: 'Guard' }], 1.0)[0];
    const a = s.spawnArmy(h.index, [{ key: 'spear', count: 40, name: 'Raiders' }], p.links[0], 'Test raiders', 'raid');
    s.attackTown(a, p, p.links[0]);
    // (the men only: their captain rides as a person of his own, not one of the count)
    const raiders = t.attackers.at(-1).regs, alive = regs => regs.reduce((n, r) => n + r.soldiers.filter(x => x.alive && !x.captain).length, 0);
    let clock = 0;
    const run = (secs, until = () => false) => { for (let i = 0; i < secs * 20 && !until(); i++) { b.step(0.05); t.update(0.05); if ((clock += 0.05) >= 1) { clock = 0; t.thinkAttackers(); } } };
    run(1);
    // set them on each other, a few paces apart
    for (const r of raiders) { const dx = guard.cx + 5 - r.cx, dz = guard.cz - r.cz; for (const x of r.soldiers) { x.x += dx; x.z += dz; } r.x = r.cx = r.cx + dx; r.z = r.cz = r.cz + dz; }
    b.orderAttack([guard], raiders[0]);
    const start = alive(raiders) + alive([guard]);
    run(40, () => alive(raiders) + alive([guard]) < start - 3);
    if (alive(raiders) + alive([guard]) >= start) return ['the test fight never started'];
    s.makePeace(0, h.index);
    const then = { raiders: alive(raiders), guard: alive([guard]) };
    if (!t.attackers.length) out.push('the raiders vanished at the peace');
    if (t.underAttack) out.push('the village is still "under attack" after the peace');
    run(8);
    if (!raiders.some(r => !r.gone)) out.push('the raiders were gone 8 s after the peace: they should walk out');
    if (alive(raiders) !== then.raiders || alive([guard]) !== then.guard) out.push(`men still fell after the peace (raiders ${then.raiders} to ${alive(raiders)}, guard ${then.guard} to ${alive([guard])})`);
    if (guard.targetReg) out.push('your guard still had them to attack');
    b.orderAttack([guard], raiders[0]);
    if (guard.targetReg) out.push('you could still order an attack on men at peace with you');
    const warn = console.warn, stuck = [];
    console.warn = (...x) => stuck.push(x.join(' '));
    try { run(420, () => !t.attackers.length); } finally { console.warn = warn; }
    if (t.attackers.length) out.push('420 s on the raiders were still in the village');
    if (stuck.some(x => x.includes('no way out'))) out.push('the raiders found no way out and had to be let out');
    const home = s.armies.find(x => x.side === h.index && x.name === 'Test raiders');
    if (!home || !home.retreating) out.push('the raiders did not set out for home on the map');
    else if (headcount(home.units) !== then.raiders) out.push(`${headcount(home.units)} marched home of ${then.raiders}`);
    return out;
  }));
  await check('peace calls off your storm: your men pull back and the place stays theirs', () => scratch(async (make, FACTIONS) => {
    const out = [], s = make();
    const h = FACTIONS.find(x => x.index > 0 && x.alive && x.ai && !x.bandit && !x.invader);
    const p = s.pois.find(q => q.owner === h.index && q.eco && q.kind !== 'camp');
    s.declareWar(0, h.index, true);
    const a = s.spawnArmy(0, [{ key: 'spear', count: 60, name: 'Stormers' }], p.links[0], 'Test storm');
    a.last = p.links[0];
    s.storm({ kind: 'assault', army: a, poi: p });
    if (!p.town?.hostile) return ['the storm did not start'];
    s.makePeace(0, h.index);
    if (p.town || p.owner !== h.index) out.push('the storm went on after the peace');
    const back = s.armies.find(x => x.side === 0 && x.name === 'Test storm');
    if (!back || !back.retreating) out.push('your men did not set out for home');
    return out;
  }));

  // An army coming into your village keeps its regiments apart (creator, 2026-11-23: five came in as one knot).
  await check('an army coming into your village: no two regiments on top of each other, on arrival, on the march in or standing', () => scratch(async make => {
    const out = [], s = make();
    const p = s.home, t = p.town, b = t.battle;
    const host = [['cav', 20], ['knight', 10], ['sword', 20], ['sword', 11], ['archer', 20], ['spear', 40]].map(([key, count], i) => ({ key, count, name: `Test ${key} ${i}` }));
    const mine = () => b.regs.filter(r => r.side === 0 && !r.gone && r.name.startsWith('Test '));
    // the closest two men of different regiments
    const nearest = regs => {
      let best = [Infinity, ''];
      for (let i = 0; i < regs.length; i++) for (let j = i + 1; j < regs.length; j++) for (const x of regs[i].soldiers) for (const y of regs[j].soldiers) {
        const d = Math.hypot(x.x - y.x, x.z - y.z);
        if (d < best[0]) best = [d, `${regs[i].name} and ${regs[j].name}`];
      }
      return best;
    };
    let clock = 0;
    const run = secs => { for (let i = 0; i < secs * 20; i++) { b.step(0.05); t.update(0.05); if ((clock += 0.05) >= 1) { clock = 0; t.thinkAttackers(); } } };
    const come = (units, name) => {
      const a = s.spawnArmy(0, units.map(u => ({ ...u })), p.links[0], name, 'march');
      a.last = p.links[0]; a.food = 0;
      s.arrive(a, p, p.links[0]);
    };
    come(host, 'Test army');
    if (mine().length !== host.length) return [`${mine().length} of ${host.length} regiments came in`];
    let [d, who] = nearest(mine());
    if (d < 1) out.push(`on arrival ${who} stand ${d.toFixed(2)} m apart`);
    let worst = [Infinity, ''];
    for (let k = 0; k < 40; k++) { run(5); const n = nearest(mine()); if (n[0] < worst[0]) worst = [n[0], `${n[1]} ${(k + 1) * 5} s in`]; if (mine().every(r => !r.dest)) break; }
    if (worst[0] < 0.6) out.push(`on the march in ${worst[1]} came within ${worst[0].toFixed(2)} m`);
    if (mine().some(r => r.dest)) out.push('200 s on, some had still not reached their places');
    [d, who] = nearest(mine());
    if (d < 1) out.push(`standing, ${who} are ${d.toFixed(2)} m apart`);
    // and a second army hard on the heels of a first
    for (const r of mine()) b.disband(r);
    come(host.slice(0, 3), 'First'); run(1); come(host.slice(3), 'Second');
    [d, who] = nearest(mine());
    if (d < 1) out.push(`two armies together: ${who} arrive ${d.toFixed(2)} m apart`);
    return out;
  }));

  // The houses raise walls by your rules (Orchestrator, 2026-11-22): a palisade where a place is
  // threatened once it has the wood, stone at a seat with the stone and gold, at what yours cost,
  // built by its people over time; turtlers soon, raiders rarely.
  await check('walls: a house raises a palisade where threatened and stone at its seat, at your costs, over time; a raider rarely', () => scratch(async (make, FACTIONS) => {
    const WL = await import('./world/walling.js'), P = await import('./world/places.js'), out = [];
    const setUp = (s, trait) => {
      const h = FACTIONS.find(x => x.index > 0 && x.ai && !x.bandit && !x.invader && s.pois.filter(p => p.owner === x.index && p.eco?.buildings).length >= 2);
      h.trait = trait;
      const mine = s.pois.filter(p => p.owner === h.index);
      for (const q of mine) if (q.eco?.stock) Object.assign(q.eco.stock, { wood: 0, stone: 0 });
      h.seat = mine.find(q => q.eco?.buildings);
      const p = mine.find(q => q.eco?.buildings && q !== h.seat);
      p.eco.walls = 'none'; p.eco.stock.wood = 2000;
      h.ai.pressed = [p.id];
      return { h, mine, p };
    };
    // A turtler's threatened place with wood to spare: a palisade, paid as yours, built over time.
    {
      const s = make(), { h, mine, p } = setUp(s, 'turtler');
      s.rand = () => 0;
      const want = P.wallsFor(p, 'wood'), before = p.eco.stock.wood;
      WL.thinkWalls(s, h, mine);
      if (p.eco.walling?.material !== 'wood') out.push(`a turtler's threatened ${p.name} with ${before} wood did not start a palisade`);
      else {
        if (before - p.eco.stock.wood !== want.cost.wood) out.push(`its palisade cost ${before - p.eco.stock.wood} wood, not ${want.cost.wood} (WALL_COSTS for ${want.plan.pieces.length} stretches)`);
        let t = 0;
        for (; t < 3600 && p.eco.walling; t += 5) WL.tickWalls(s, p, 5);
        if (p.eco.walls !== 'wood' || !P.walledPlace(p) || !P.layoutOf(p).pieces.length) out.push(`after ${t} s ${p.name} is not walled (${p.eco.walls})`);
        else if (t < 30 || t > 900) out.push(`its palisade took ${t} s to raise`);
      }
    }
    // Stone at its seat once it has the stone and its lord the gold.
    {
      const s = make(), { h, mine } = setUp(s, 'builder'), seat = h.seat;
      s.rand = () => 0;
      Object.assign(seat.eco.stock, { stone: 5000, wood: 2000 });
      seat.eco.walls = 'wood'; h.gold = 5000;
      const want = P.wallsFor(seat, 'stone');
      WL.thinkWalls(s, h, mine);
      if (seat.eco.walling?.material !== 'stone') out.push(`a builder's seat with 5000 stone and 5000 gold did not start stone walls`);
      else if (5000 - h.gold !== (want.cost.gold || 0) || 5000 - seat.eco.stock.stone !== want.cost.stone) out.push(`its stone walls cost ${5000 - seat.eco.stock.stone} stone and ${5000 - h.gold} gold, not ${want.cost.stone} and ${want.cost.gold}`);
    }
    // A raider rarely: the same chance that sets a turtler building leaves a raider idle.
    {
      const s = make(), { h, mine, p } = setUp(s, 'raider');
      s.rand = () => 0.1;
      WL.thinkWalls(s, h, mine);
      if (p.eco.walling) out.push('a raider walled at a one-in-ten roll');
      h.trait = 'turtler';
      WL.thinkWalls(s, h, mine);
      if (!p.eco.walling) out.push('a turtler did not wall at a one-in-ten roll');
    }
    return out;
  }));

  // Trained men are never levied (creator, 2026-11-22: the banners raised "Levy men-at-arms" in
  // no armour, men never trained): one list of levy kinds for the barracks, the banner call and
  // raise(), and an old save's levied men-at-arms or knights load as plain levies.
  await check('levies: calling the banners never raises an elite or drilled kind, and no levy has one', async () => {
    const E = await import('./economy.js'), out = [];
    const trained = k => !!(E.ELITE[k] || E.DRILLED[k]);
    if (E.LEVY_KINDS.some(trained)) out.push(`the levy list holds ${E.LEVY_KINDS.filter(trained).join(', ')}`);
    // Every barracks of yours stocked with all a knight or a man-at-arms needs: the banner plan levies only plain kinds.
    const RICH = { swords: 200, shields: 200, mail: 200, armour: 200, lances: 200, horses: 200, spears: 200, bows: 200, arrows: 2000 };
    const at = w.pois.filter(p => p.owner === 0 && p.town && !p.town.hostile).flatMap(p => p.town.buildings.filter(b => b.kind === 'barracks' && b.state === 'active').map(b => [p.town, b]));
    const racks = at.map(([, b]) => b);
    const kept = racks.map(b => ({ ...b.store }));
    try {
      for (const b of racks) for (const [g, n] of Object.entries(RICH)) b.store[g] = (b.store[g] || 0) + n;
      if (racks.length) {
        const plan = w.bannerPlan(w.home), keys = plan.villages.flatMap(v => v.raise.map(l => l.key));
        if (keys.some(trained)) out.push(`the banner plan levies ${[...new Set(keys.filter(trained))].join(', ')}`);
        // (the plan may levy nobody if no village can spare twenty above its floor; the racks still answer)
        const [t, b] = at[0];
        for (const k of ['maa', 'knight', 'serjeant', 'yeoman']) if (t.levyCheck(k, b, 100).ok) out.push(`a barracks would levy ${k}`);
        if (!t.levyCheck('cav', b, 100).ok) out.push(`full racks would not levy heavy cavalry: ${t.levyCheck('cav', b, 100).reason}`);
      }
    } finally { racks.forEach((b, i) => { b.store = kept[i]; }); }
    for (const p of w.pois) if (p.town) for (const r of p.town.battle.regs) if (r.levy && !r.gone && r.alive > 0 && trained(r.T.key)) out.push(`${p.name}: ${r.name} is a levy of ${r.T.key}`);
    for (const a of w.armies) for (const u of a.units || []) if (u.levy && trained(u.key)) out.push(`${a.name}: ${u.name} is a levy of ${u.key}`);
    const P = E.plainLevy({ key: 'knight', levy: 'knight', count: 10, armour: 'plate' });
    if (P?.key !== 'cav' || P.armour !== 'plate' || P.spare.lances !== 1) out.push(`an old levy of knights becomes ${JSON.stringify(P)}`);
    if (E.plainLevy({ key: 'maa', elite: true, count: 10 })) out.push('a hall\'s men-at-arms would be made plain');
    return out;
  });

  // The household guard by rank (creator, 2026-11-22): Lord 1, Count 2, Duke 3, King 4, counted
  // across the realm, at home and in the field; one wiped out or disbanded frees its slot.
  await check('household guard: a lord keeps 1, a count 2, a duke 3, across the realm', async () => {
    const W = await import('./world/world.js'), out = [];
    // (the guard is raised at your seat only, in your own kit: creator, 2026-11-30)
    const p = w.home?.town && !w.home.town.hostile ? w.home : null, t = p?.town;
    if (!t) return null;
    const want = W.HOUSEHOLD_CAP[w.rank] || 0, { have, cap } = w.households(0);
    if (cap !== want) out.push(`at the rank of ${w.rank} the cap is ${cap}, not ${want}`);
    if (!cap) return out;
    if (W.HOUSEHOLD_CAP.Lord !== 1 || W.HOUSEHOLD_CAP.Count !== 2 || W.HOUSEHOLD_CAP.Duke !== 3) out.push(`the caps are ${JSON.stringify(W.HOUSEHOLD_CAP)}`);
    // Fill to the cap: one regiment here, the rest in an army in the field.
    const gold = t.purse.gold, added = [], army = have < cap - 1 ? w.spawnArmy(0, Array.from({ length: cap - have - 1 }, () => ({ key: 'household', count: 30, name: 'Household guard (checks() test)' })), p, 'Household test') : null;
    try {
      t.purse.gold = 1e6;
      if (have < cap) added.push(t.battle.addRegiment(0, 'household', 0, 0, 0, { count: 30, name: 'Household guard (checks() test)' }));
      const full = t.hireCheck('household');
      if (full.ok) out.push(`with ${w.households(0).have} of ${cap} it would hire another`);
      else if (full.reason !== `A ${w.rank.toLowerCase()} keeps ${cap} household guard${cap > 1 ? 's' : ''} (you have ${cap})`) out.push(`at the cap it says "${full.reason}"`);
      // away from the seat it is never raised
      const other = w.pois.find(q => q.owner === 0 && q !== p && q.town && !q.town.hostile);
      if (other && !/raised at your seat/.test(other.town.hireCheck('household').reason || '')) out.push(`at ${other.name}, not your seat, it says "${other.town.hireCheck('household').reason || 'ok'}"`);
      // one wiped out frees its slot
      const one = added[0] || t.battle.regs.find(r => r.side === 0 && r.T.key === 'household' && !r.gone);
      if (one) {
        const alive = one.soldiers.filter(s => s.alive).map(s => { s.alive = false; return s; });
        if (t.householdRule()) out.push(`a household wiped out still holds its slot: "${t.householdRule()}"`);
        else {
          // with a slot free it wants its kit from the racks, and with the kit there it is ready
          const E = await import('./economy.js'), rack = t.buildings.find(b => b.kind === 'barracks' && b.state === 'active');
          if (rack) {
            const was = { ...rack.store }, kit = E.guardKit('leather');
            try {
              for (const g of Object.keys(kit)) rack.store[g] = 0;
              const bare = t.kitHave(t.kitPool([rack]), 'swords') < 30 ? t.hireCheck('household', 'leather') : null;
              if (bare?.ok) out.push('with no swords to hand it would still raise a guard');
              for (const [g, n] of Object.entries(kit)) rack.store[g] = n;
              const ready = t.hireCheck('household', 'leather');
              if (!ready.ok) out.push(`with ${JSON.stringify(kit)} on the racks it says "${ready.reason}"`);
              else if (JSON.stringify(ready.kit) !== JSON.stringify(kit)) out.push(`it would take ${JSON.stringify(ready.kit)}, not ${JSON.stringify(kit)}`);
            } finally { rack.store = was; t.stockCache = null; }
          }
        }
        for (const s of alive) s.alive = true;
      }
    } finally {
      t.purse.gold = gold;
      for (const r of added) if (!r.gone) t.battle.disband(r);
      if (army) w.removeArmy(army);
    }
    return out;
  });

  // Earned troops (creator, 2026-11-22): veterans drill at a barracks into serjeants and
  // yeomen from Lord and train at a knights' hall from Count, for real fees, and each step
  // draws more pay than the one before; the hall shows greyed at Lord.
  await check('training: drilled men and elites cost real gold, earn more pay, and wait for their rank', async () => {
    const E = await import('./economy.js'), { payOf, WAGES } = await import('./world/treasury.js'), { ahead } = await import('./ui/unlocks.js'), { TYPES } = await import('./battle.js'), out = [];
    if (E.ELITE.maa.fee < 50 || E.ELITE.knight.fee < 120) out.push(`hall fees are ${E.ELITE.maa.fee} and ${E.ELITE.knight.fee}: not real money`);
    for (const [k, D] of Object.entries(E.DRILLED)) {
      if (!TYPES[k] || !E.KITS[k]) { out.push(`${k} is drilled but has no type or kit`); continue; }
      const pay = payOf(k, TYPES[k].armour, false);
      if (!(pay > WAGES.heavy && pay < E.ELITE.maa.pay)) out.push(`${TYPES[k].name} draw ${pay} a minute, not between mail (${WAGES.heavy}) and a man-at-arms (${E.ELITE.maa.pay})`);
      if (!(D.fee > 0 && D.drill > 0)) out.push(`${TYPES[k].name} cost no fee or drill`);
    }
    if (E.trainsAt({ kind: 'barracks', B: {} })?.kinds !== E.DRILLED || E.trainsAt({ kind: 'hall', B: { hall: true } })?.kinds !== E.ELITE) out.push('a barracks or a hall trains the wrong men');
    for (const [rank, want] of [['Reeve', null], ['Lord', 'From the rank of Count'], ['Count', null]]) if ((ahead({ rank, pois: [] }, 'b:hall') ?? null) !== want) out.push(`at ${rank} the knights' hall shows ${ahead({ rank, pois: [] }, 'b:hall') ?? 'as it is'}, not ${want ?? 'as it is'}`);
    for (const p of w.pois) {
      if (p.owner !== 0 || !p.town || p.town.hostile) continue;
      for (const b of p.town.buildings) if (b.kind === 'barracks' && b.state === 'active') {
        const why = p.town.trainCheck('serjeant', b).reason;
        if ((w.rank === 'Reeve') !== (why === 'From the rank of Lord')) out.push(`${p.name}'s barracks at ${w.rank}: ${why || 'drills'}`);
      }
    }
    return out;
  });

  // Leagues on one rule for every side (Orchestrator, 2026-11-21): of two equal reasons, one
  // against you and one against a house, the nearer side is chosen, and so not always you;
  // a stronger reason beats a nearer one.
  await check('leagues: equal reasons against you and a house go to the nearer, not always to you', async () => {
    const { strongestReason } = await import('./world/diplomacy.js'), out = [];
    const you = d => ({ R: 'you', n: 2, d }), house = d => ({ R: 'house', n: 2, d });
    if (strongestReason([you(300), house(200)])?.R !== 'house') out.push('a nearer house with an equal reason lost to you');
    if (strongestReason([house(300), you(200)])?.R !== 'you') out.push('you, nearer with an equal reason, lost to a house');
    if (strongestReason([{ R: 'house', n: 3, d: 900 }, you(100)])?.R !== 'house') out.push('a claim on a far house lost to a wrong by a near you');
    return out;
  });

  // War by the odds (creator, 2026-11-21): a bold house never goes below a long shot, a cautious
  // temper wants better odds than a hot one, and no temper's line is a long shot itself.
  await check('wars: houses go to war by the odds, by temper, never on a hopeless one', async () => {
    const { ODDS } = await import('./world/rivals.js'), out = [];
    for (const [t, l] of Object.entries(ODDS.line)) if (l <= ODDS.longShot) out.push(`${t} goes to war at ${l}, a long shot`);
    if (!(ODDS.line.merchant > ODDS.line.raider && ODDS.line.turtler > ODDS.line.hothead)) out.push('a cautious temper takes worse odds than a hot one');
    if (Object.values(ODDS.bold).some(b => b > 0.2)) out.push('a temper takes long shots more often than one think in five');
    for (const c of w.calls || []) if (!FACTIONS[c.against]?.alive && c.until > w.time) out.push(`a call to arms stands against a fallen house (${c.against})`);
    return out;
  });

  // Caravans (creator, 2026-11-22: "can i unlock better caravans so i can send more goods at
  // once"): every wagon on the road holds to its caps, yours and a house's cart alike, and no
  // village has more out than its wagons allow.
  await check('supplies: a wagon carries no more than its caps, yours and a house\'s alike', async () => {
    const { RUN_GOODS, WAGONS } = await import('./world/supply.js'), out = [];
    for (let i = 1; i < WAGONS.length; i++) if (!(WAGONS[i].size > WAGONS[i - 1].size && WAGONS[i].gold > 0)) out.push(`${WAGONS[i].name} are no better than ${WAGONS[i - 1].name}, or free`);
    for (const h of FACTIONS) if (h && h.wagons != null && !(h.wagons >= 0 && h.wagons < WAGONS.length)) out.push(`${h.name} drives wagons of tier ${h.wagons}`);
    const from = new Map();
    for (const a of w.armies) {
      const W = a.wagon;
      if (a.gone || !W?.run || W.bought || W.tier == null) continue;   // one loaded before the caps keeps its load
      for (const [g, n] of Object.entries(W.goods)) if (n > (RUN_GOODS[g] ?? 0) * WAGONS[W.tier].size) out.push(`${a.name} carries ${n} ${g}, past its ${Math.floor((RUN_GOODS[g] ?? 0) * WAGONS[W.tier].size)}`);
      from.set(W.from, (from.get(W.from) || 0) + 1);
    }
    // (a Steward of the roads has one more out: world/charters.js)
    const { outFrom } = await import('./world/supply.js');
    for (const [p, n] of from) if (n > outFrom(w, p.owner)) out.push(`${n} wagons out from ${p.name}`);
    return out;
  });
  // A house's carts carry food and kit; whatever they carry, you can send too.
  await check('supplies: you can send every good a house\'s cart carries', async () => {
    const { RUN_GOODS, RUN_GROUPS } = await import('./world/supply.js'), { RAISE, kitOf } = await import('./world/holdings.js'), out = [];
    const yours = new Set(Object.values(RUN_GROUPS).flat());
    for (const g of new Set(['food', 'bread', ...RAISE.flatMap(k => Object.keys(kitOf(k)))])) if (!yours.has(g)) out.push(`a house's cart carries ${g}; you can't send it`);
    for (const g of yours) if (!(RUN_GOODS[g] > 0)) out.push(`${g} has no wagon load`);
    return out;
  });

  await check('houses and armies: numbers are sane', () => {
    const out = [];
    for (const h of FACTIONS) if (h && (bad(h.gold) || h.gold < -1e-6)) out.push(`${h.name}: ${h.gold} gold`);
    for (const a of w.armies) {
      if (a.gone) continue;
      if (bad(a.x) || bad(a.z)) out.push(`${a.name}: at (${a.x}, ${a.z})`);
      for (const u of a.units) if (bad(u.count) || u.count <= 0 || u.count % 1) out.push(`${a.name}: ${u.name} has ${u.count} men`);
      if (a.food !== undefined && (bad(a.food) || a.food < -1e-6)) out.push(`${a.name}: ${a.food} food`);
    }
    return sample(out);
  });

  // The journey, batch 1 (climb session, 2026-11-21): your own lands feed your armies, the
  // banners keep to friendly roads, a free place has a price, the outlaws come in order.
  const Sup = await import('./world/supply.js'), Riv = await import('./world/rivals.js');
  group = 'Journey';
  const ours = w.armies.filter(a => a.side === 0 && !a.gone && !a.wagon);
  await check('no army of yours deserts in your own lands', () => ours.filter(a => a.food <= 0 && Sup.homeland(w, a) && a.starving >= 10).map(a => `${a.name}: starving ${Math.round(a.starving)} s near ${Sup.homeland(w, a).name}`));
  await check('banner columns march only through friendly land', () => ours.filter(a => /^Banners of /.test(a.name) || a.vassal)
    .flatMap(a => a.path.slice(0, -1).filter(q => w.canAttack(0, q)).map(q => `${a.name} would pass ${q.name}`)));
  await check("every free place's fealty has a price", () => w.pois.filter(p => p.owner === null && p.kind !== 'camp' && p.kind !== 'crown')
    .filter(p => bad(w.treatPrice(p)) || w.treatPrice(p) <= 0).map(p => `${p.name}: ${w.treatPrice(p)}`));
  // Round 2 fixes (2026-11-21): companies worn down are put to you, a broken one leaves
  // nobody behind, a house paid off stays out of a league, and no goal shown is already passed.
  const Co = await import('./world/companies.js'), Go = await import('./world/goals.js');
  await check('a company of yours worn down to a handful is put to you', () => (w.companies || []).filter(c => c.employer === 0 && c.men >= 3 && c.men < c.size * Co.WEAK && !c.askedWeak).map(c => `${c.name}: ${c.men} of ${c.size}, never asked`));
  await check('a broken or free company leaves nobody behind', () => (w.companies || []).filter(c => (c.employer === null || c.employer === undefined) && Co.menOf(w, c) > 0).map(c => `${c.name}: ${Co.menOf(w, c)} men still under its name`));
  await check('a house paid tribute is in no league against you', () => (w.coalition?.members || []).filter(h => w.dip?.[h]?.paidUntil > w.time).map(h => `${w.houses[h].name}, paid until ${Math.round(w.dip[h].paidUntil)}`));
  await check('the goal shown is not one already passed', () => Go.GOALS.slice((w.goals ?? 0) + 1).some(g => !g.own && g.done(w, {})) ? [`goal ${w.goals} shown, a later one is done`] : []);
  await check('the outlaw bands come in order', () => (w.outlaws && (!Number.isInteger(w.outlaws.wave) || w.outlaws.wave < 0 || w.outlaws.wave > Riv.OUTLAWS.length)) ? [`wave ${w.outlaws.wave}`] : []);

  // Vassals and the Realm screen (Manager review, 2026-11-21).
  const V = await import('./world/vassals.js');
  group = 'Vassals';
  const kept = w.vassals.filter(v => !v.gone);
  await check('one holder per council seat', () => Object.keys(V.SEATS).map(k => [k, kept.filter(v => v.council && v.seat === k)])
    .filter(([, vs]) => vs.length > 1).map(([k, vs]) => `${V.SEATS[k].name}: ${vs.map(v => v.name).join(', ')}`));
  await check('no councillor without a seat', () => kept.filter(v => v.council ? !V.SEATS[v.seat] : v.seat).map(v => `${v.name}: council ${v.council}, seat ${v.seat}`));
  await check('no departed or imprisoned vassal keeps a seat', () => w.vassals.filter(v => (v.gone || v.prison) && (v.council || v.seat)).map(v => `${v.name}${v.gone ? ' (gone)' : ' (in prison)'}: council ${v.council}, seat ${v.seat}`));
  await check(`favours owed are ${V.FAVOURS} at most`, () => kept.filter(v => bad(v.favours || 0) || v.favours < 0 || v.favours > V.FAVOURS).map(v => `${v.name} owes ${v.favours}`));
  await check('titles are real and named', () => kept.filter(v => !Number.isInteger(v.title ?? 0) || (v.title || 0) < 0 || (v.title || 0) >= V.TITLES.length || !v.name.startsWith(`${V.titleName(v)} `))
    .map(v => `${v.name}: title ${v.title}`));
  await check("no vassal's purse below nothing", () => kept.filter(v => bad(v.gold) || v.gold < -1e-6).map(v => `${v.name}: ${v.gold} gold`));
  // Every building in a place's numbers is a real kind: a made-up 'chapel' froze the map (2026-11-21).
  const { BUILDINGS } = await import('./economy.js');
  await check("every place's building kinds are real", () => w.pois.filter(p => p.eco?.buildings).flatMap(p =>
    Object.keys(p.eco.buildings).filter(k => !BUILDINGS[k]).map(k => `${p.name}: '${k}'`)));
  // Newcomers don't repeat: no kind comes twice inside its cooldown, and nothing is asked of the real
  // world (the clock, the choice hook and the settler state are put back).
  const Ev = await import('./world/events.js');
  await check('events keep their seasons and come once a year at most', () => {
    const keep = { time: w.time, at: w.eventAt }, out = [], names = ['spring', 'summer', 'autumn', 'winter'];
    try {
      const y = Math.ceil(w.time / 1200) * 1200 + 1200;
      for (const [id, months] of Object.entries(Ev.IN_SEASON)) for (let s = 0; s < 4; s++) {
        w.time = y + s * 300 + 10; w.eventAt = {};
        if (Ev.eventReady(w, id) !== months.includes(s)) out.push(`${id} ${months.includes(s) ? "can't come" : 'can come'} in ${names[s]}`);
        w.eventAt = { [id]: w.time - Ev.EVENT_AGAIN / 2 };
        if (Ev.eventReady(w, id)) out.push(`${id} can come again ${Ev.EVENT_AGAIN / 120} min after the last`);
      }
    } finally { w.time = keep.time; w.eventAt = keep.at; }
    return out;
  });
  await check('settlers: no kind twice within 20 minutes', () => {
    if (!w.pois.some(p => p.owner === 0 && p.town && !p.town.underAttack && !p.town.hostile && !p.town.revolt && !p.town.readOnly)) return null;
    const keep = { time: w.time, clock: w.settlerClock, seen: w.settlerSeen, last: w.lastSettlers, choice: w.hooks.choice, ask: w.options.askVillage }, came = [], out = [];
    try {
      w.settlerSeen = {}; w.lastSettlers = undefined;
      w.options.askVillage = true;   // (every group to the card: a steward answering would change this world)
      w.hooks.choice = ev => came.push([ev.id.replace('settlers-', ''), w.time, w.settlerSeen[ev.id.replace('settlers-', '')].variant]);
      const t0 = w.time;
      for (let i = 0; i < 300; i++) { w.time = t0 + i * 300; w.settlerClock = 0; Ev.tickSettlers(w, 0); }
    } finally { Object.assign(w, { time: keep.time, settlerClock: keep.clock, settlerSeen: keep.seen, lastSettlers: keep.last }); w.hooks.choice = keep.choice; w.options.askVillage = keep.ask; }
    for (let i = 0; i < came.length; i++) {
      const j = came.slice(0, i).findLastIndex(c => c[0] === came[i][0]);
      if (j >= 0 && came[i][1] - came[j][1] < 1200) out.push(`${came[i][0]} again after ${Math.round((came[i][1] - came[j][1]) / 60)} min`);
      if (j >= 0 && came[i][2] === came[j][2]) out.push(`${came[i][0]} told the same way twice`);
    }
    if (came.length < 3) out.push(`only ${came.length} came in 300 tries`);
    return out;
  });
  // Worked-out quarries and mines: nobody keeps standing at one, and Find points at a real deposit
  // (playtest round 2, 2026-11-21).
  await check('a worked-out workplace frees its workers, and Find points at a deposit still holding some', () => {
    const out = [];
    for (const p of w.pois) for (const b of p.town?.buildings || []) {
      if (b.dry && b.state === 'active' && p.town.time - b.dry > 120 && b.workers.length) out.push(`${p.name}: the ${b.kind} has been dry ${Math.round((p.town.time - b.dry) / 60)} min with ${b.workers.length} workers`);
      const next = b.state === 'active' && p.town.nextDeposit(b);
      if (next && !((next.node.standing ?? true) && (next.node.left ?? 1) > 0 && Math.hypot(next.node.x - b.x, next.node.z - b.z) >= b.B.gather.range)) out.push(`${p.name}: Find for the ${b.kind} points at an empty or reachable deposit`);
    }
    return out;
  });
  // Nobody stands stuck at a wall on their way to work (playtest round 3: builders 5 m short of a knights' hall).
  await check('no villager has stood stuck for half a minute on the way to a door', () =>
    w.pois.flatMap(p => (p.town?.villagers || []).filter(v => v.stuckK && v.stuckK.t > 30 && v.state !== 'soldier').map(v => `${p.name}: at ${Math.round(v.x)}, ${Math.round(v.z)}`)));
  // Leather armour is made at the tanner, like shields at the carpenter's, and levies wear it (creator, 2026-11-21).
  await check('leather armour: a tanner makes it, the racks take it, a levy wears it, the armourer keeps raw leather', async () => {
    const E = await import('./economy.js'), out = [];
    if (!E.BUILDINGS.tanner.recipes.some(r => r.out.leatherarmour && r.in.leather === 2 && r.keep === 60)) out.push('the tanner has no 2 leather to 1 leather armour recipe with a keep of 60');
    if (E.ARMOUR_GOOD.leather !== 'leatherarmour') out.push(`the leather level is worn from ${E.ARMOUR_GOOD.leather}`);
    if (!E.GOOD_GROUPS.find(([n]) => n === 'Arms')[1].includes('leatherarmour')) out.push('leather armour is not an arm the barracks takes');
    if (!E.BUILDINGS.armourer.recipes.every(r => r.in.leather)) out.push('the armourer lost raw leather as an input');
    const fit = E.outfit('spear', 10, g => ({ leatherarmour: 10, spears: 10 })[g] || 0);
    if (fit?.armour !== 'leather') out.push(`ten men with ten leather armour wear ${fit?.armour}`);
    const t = w.pois.find(p => p.town)?.town || window.game.town;
    if (t) {
      const c = t.levyCheck('spear', { store: {}, policy: null }, 10, { rack: { spears: 10, leatherarmour: 10 }, store: {} });
      if (!c.ok || c.fit?.armour !== 'leather') out.push(`a levy from racks with leather armour wears ${c.fit?.armour} (${c.reason || 'ok'})`);
    }
    return out;
  });
  // Household guard (creator, 2026-11-21): from Lord, a wage, and no villagers when it leaves. Disbanding gives back
  // all the kit it took (shields, armour, weapons, horses), by one shared path.
  await check('the household guard needs a Lord, draws a wage and joins no village; a disband gives back all its kit', async () => {
    const E = await import('./economy.js'), TR = await import('./world/treasury.js'), B = await import('./battle.js'), out = [];
    const p = w.pois.find(q => q.owner === 0 && q.town && !q.town.hostile), t = p?.town;
    if (!t) return null;
    if (B.TYPES.household.gold * B.TYPES.household.count < 300) out.push(`the household costs only ${B.TYPES.household.gold * B.TYPES.household.count}`);
    // (rank is read-only: the rule must agree with the rank this save holds)
    const lordly = ['Lord', 'Count', 'Duke', 'King'].includes(w.rank), refused = t.hireCheck('household').reason === 'From the rank of Lord';
    if (lordly === refused) out.push(`at the rank of ${w.rank} the household guard is ${refused ? 'refused' : 'allowed'}`);
    // the wage, and no villagers
    const before = TR.elitePay(w, 0), pop = t.population, r = t.battle.addRegiment(0, 'household', 0, 0, 0, { count: 6, name: 'Household guard (checks() test)' });
    try {
      const after = TR.elitePay(w, 0);
      if (Math.abs(after - before - 6 * E.HOUSEHOLD_PAY) > 0.01) out.push(`six household men add ${(after - before).toFixed(2)} gold a minute, not ${6 * E.HOUSEHOLD_PAY}`);
      if (!t.disband(r, true) || t.population !== pop) out.push(`a disbanded household changed the village from ${pop} to ${t.population} people`);
    } finally { if (!r.gone) t.battle.disband(r); }
    // every man in the field draws a wage (an army has no home guard), and twenty spearmen draw the foot's
    const paid0 = TR.wagesOf(w, 0), a = w.spawnArmy(0, [{ key: 'spear', count: 20, name: 'Wage test (checks())' }], p, 'Wage test');
    try {
      const now = TR.wagesOf(w, 0);
      if (Math.abs(now.gold - paid0.gold - 20 * TR.WAGES.foot) > 0.01 || now.men - paid0.men !== 20) out.push(`twenty spearmen in the field add ${(now.gold - paid0.gold).toFixed(2)} gold a minute and ${now.men - paid0.men} paid men, not ${20 * TR.WAGES.foot} and 20`);
    } finally { w.removeArmy(a); }
    // kit in = kit out, for every levy type, with and without armour and a shield
    const rack = t.armoury({ x: 0, z: 0 }), was = { ...rack.store };
    try {
      for (const key of Object.keys(E.KITS)) for (const armour of ['none', 'leather', 'mail', 'plate']) for (const shield of [false, true]) {
        const fit = { armour, shield: shield && E.canShield(key) }, n = 3;
        rack.store = {};
        const q = t.battle.addRegiment(0, key, 0, 0, 0, { count: n, name: 'checks() test levy', ...fit });
        Object.assign(q, fit); q.levy = key;
        t.disband(q, true);
        // (the hall's knights and men-at-arms are dismissed, kit and all: Soldiers for life)
        const want = E.ELITE[key] ? {} : E.outfitKit(key, n, fit), got = rack.store;
        for (const g of new Set([...Object.keys(want), ...Object.keys(got)])) if (Math.abs((got[g] || 0) - (want[g] || 0)) > 1e-6) out.push(`${key} in ${armour}${fit.shield ? ' with shields' : ''}: took ${want[g] || 0} ${g}, gave back ${got[g] || 0}`);
        if (!q.gone) t.battle.disband(q);
      }
    } finally { rack.store = was; }
    return out.slice(0, 8);
  });
  // Priority is one place at a time, and always a standing site or workplace (creator, 2026-11-21).
  await check('a village has at most one priority, and it is a site or a workplace', () => {
    const out = [], towns = [...w.pois.filter(p => p.town).map(p => [p.name, p.town]), ...(window.game.town ? [['this village', window.game.town]] : [])];
    for (const [name, t] of towns) {
      const flagged = t.buildings.filter(b => b.priority);
      if (flagged.length > 1) out.push(`${name}: ${flagged.length} buildings are the priority`);
      const P = t.priority;
      if (P && (P.removed || !t.buildings.includes(P) || !(P.state === 'site' || (P.state === 'active' && P.B.jobs)))) out.push(`${name}: the priority ${P.kind} is gone or not a site or workplace`);
      if (P && !P.priority) out.push(`${name}: the priority ${P.kind} is not flagged`);
    }
    return out;
  });
  // A site isn't left without builders while someone else has a job to spare (playtest round 3b:
  // a carpenter's site waited eleven minutes because every villager was busy).
  await check('no building site has waited long for builders while a hand could be spared', () =>
    w.pois.flatMap(p => (p.town?.buildings || []).filter(b => b.state === 'site' && !b.builders.length && b.lacked > 90 && !p.town.underAttack && p.town.leastNeeded(b))
      .map(b => `${p.name}: the ${b.kind} site has waited ${Math.round(b.lacked)} s`)));
  // A village with few people and little food puts them on the farms first and feeds itself within a
  // few minutes (playtest round 4: a taken village's hands all took the haulers' places, nobody worked
  // the farms, and it starved for half an hour). A throwaway village laid out so the nearest jobs are
  // not the farms; it is stepped here, never shown.
  await check('a hungry village with few hands works its farms first and is fed within five minutes', async () => {
    // (makeTown puts the town on the place it is given, so it gets a copy: the real village is left alone)
    const p = w.pois.find(q => q.owner === 0 && q.town) || w.home;
    const t = w.makeTown({ ...p, name: `${p.name} (checks() test copy)` }, { villagers: 6, retinue: false, stock: { wood: 80, stone: 20, iron: 10, food: 8 } }), out = [];
    const put = (kind, r0, n) => {
      // (near first, then much further out: on seed 7 the nearest woodcutter's spot is 86 m from the keep)
      let k = 0;
      for (const reach of [30, 110]) for (let a = 0.3; k < n && a < 60; a += 0.45) {
        for (let r = r0; r < r0 + reach; r += 5) { const x = Math.cos(a) * r, z = Math.sin(a) * r; if (t.canPlace(kind, x, z, { free: true }).ok && t.place(kind, x, z, { ready: true }).ok) { k++; break; } }
      }
    };
    put('house', 20, 2); put('storehouse', 22, 1); put('carpenter', 20, 1); put('tanner', 24, 1); put('weaponsmith', 24, 1); put('smelter', 26, 1); put('farm', 55, 3);
    t.clock = () => 300;   // (a summer, whatever the campaign's clock says)
    try {
      let hungryAt = null;
      for (let s = 0; s < 600; s++) { t.battle.step(0.5); t.update(0.5); if (t.hungry && hungryAt === null) hungryAt = s / 2; }
      const farms = t.buildings.filter(b => b.kind === 'farm' && b.state === 'active');
      if (t.hungry) out.push(`still hungry after five minutes: ${t.hungerWhy().why}`);
      if (farms.length && !farms.some(b => b.workers.length)) out.push(`nobody works any of its ${farms.length} farms after five minutes`);
      if (t.openFood() > 1 && t.idle === 0 && t.population > 6) out.push(`${t.openFood()} food places stand open while every hand works elsewhere`);
    } finally { t.lost = true; }
    return out;
  });
  // The harvest rhythm (creator, 2026-11-23, economy.js WINTERS): fields work by the season but a year's crop is what it was, and a new
  // village gets through its first winter fed. Two winters to try side by side, mild (the default) and hard (a fallow winter): each is held to it.
  const winters = async fn => {
    const E = await import('./economy.js'), was = E.winterNow(), out = [];
    try { for (const k of Object.keys(E.WINTERS)) { E.setWinter(k); for (const m of await fn(k, E)) out.push(`${k} winter: ${m}`); } } finally { E.setWinter(was); }
    return out;
  };
  await check("a year's field yield is within 5% of before in each winter, and the seasons differ as they should", () => winters(async (k, E) => {
    const out = [];
    const mean = from => { let sum = 0, n = 0; for (let t = from; t < from + E.YEAR_LEN; t += 10) { sum += E.fieldShare(t); n++; } return sum / n; };
    const was = { farm: 4, flax: 3 };
    for (const b of ['farm', 'flax']) {
      const got = Object.values(E.BUILDINGS[b].gather.out)[0] * mean(E.YEAR_LEN) / was[b];
      if (Math.abs(got - 1) > 0.05) out.push(`a ${b}'s year of crops is ${Math.round(got * 100)}% of what it was, not 95 to 105%`);
    }
    if (E.fieldShare(1000) !== E.WINTERS[k].first) out.push(`the first winter's fields give ${E.fieldShare(1000)}, not ${E.WINTERS[k].first}`);
    const second = E.fieldShare(1000 + E.YEAR_LEN);
    if (k === 'hard' ? second !== 0 : !(second > 0 && second < E.fieldShare(50))) out.push(`the second winter gives ${second}`);
    if (!(E.fieldShare(1000 - 300) > E.fieldShare(400) && E.fieldShare(400) > E.fieldShare(50))) out.push('autumn does not beat summer and summer spring');
    const d = E.untilSeason(0, 3); if (d !== 900) out.push(`winter is ${d} s from the start, not 900`);
    return out;
  }));
  await check('a new village with two farms gets through its first winter fed in each winter, and says winter is coming', () => winters(async () => {
    const p = w.pois.find(q => q.owner === 0 && q.town) || w.home;
    const t = w.makeTown({ ...p, id: 'checks-winter', name: 'Wintersby' }, { villagers: 12, retinue: false, stock: { wood: 100, stone: 12, food: 60 } }), out = [];
    t.clock = () => t.time;   // its own age: spring at the start
    const put = (kind, r0, n) => { for (let k = 0, a = 0.3; k < n && a < 60; a += 0.45) for (let r = r0; r < r0 + 30; r += 5) { const x = Math.cos(a) * r, z = Math.sin(a) * r; if (t.canPlace(kind, x, z, { free: true }).ok && t.place(kind, x, z, { ready: true }).ok) { k++; break; } } };
    put('house', 20, 2); put('storehouse', 22, 1); put('farm', 55, 2);
    try {
      let starving = 0, warned = false, lowest = Infinity;
      for (let s = 0; s < 2500; s++) {
        t.battle.step(0.5); t.update(0.5);
        if (t.starving) starving++;
        if (s % 20 === 0) {
          if (t.time > 800 && t.time < 900 && !warned && t.larderForecast().text) warned = /winter in/.test(t.larderForecast().text);
          if (t.time > 900 && t.time < 1200) lowest = Math.min(lowest, t.larder);
        }
      }
      if (starving) out.push(`${starving * 0.5} s of going hungry in the first year`);
      if (!warned) out.push('the forecast did not say winter was coming');
      if (!(lowest > 0.3)) out.push(`the stores fell to ${lowest.toFixed(2)} min of food in the first winter`);
    } finally { t.lost = true; }
    return out;
  }));
  await check('the second winter is lean in the mild winter and fallow in the hard: status, yield, hands and larder say so', () => winters(async k => {
    const p = w.pois.find(q => q.owner === 0 && q.town) || w.home;
    const t = w.makeTown({ ...p, id: 'checks-fallow', name: 'Fallowby' }, { villagers: 10, retinue: false, stock: { wood: 100, stone: 12, food: 200 } }), out = [];
    let now = 1200 + 600;   // the second autumn, so the farm gets its hands first; then the second winter
    t.clock = () => now;
    const put = (kind, r0, n) => { for (let k = 0, a = 0.3; k < n && a < 60; a += 0.45) for (let r = r0; r < r0 + 30; r += 5) { const x = Math.cos(a) * r, z = Math.sin(a) * r; if (t.canPlace(kind, x, z, { free: true }).ok && t.place(kind, x, z, { ready: true }).ok) { k++; break; } } };
    put('house', 20, 1); put('storehouse', 22, 1); put('farm', 55, 1); put('hunter', 40, 1);
    try {
      const farm = t.buildings.find(b => b.kind === 'farm');
      if (!farm) return ['the test village has no farm'];
      // (each trip's load is compared, not a minute's total: how many trips fit a minute varies with the seed and the hands' walk)
      let made = 0, best = 0; const put0 = t.put.bind(t); t.put = (b, g, n) => { if (b === farm && g === 'food' && n > 0) { made += n; best = Math.max(best, n); } return put0(b, g, n); };
      for (let s = 0; s < 240; s++) { t.battle.step(0.5); t.update(0.5); }
      if (!farm.workers.length) return ['the farm got no hands in autumn'];
      const autumn = best; made = 0; best = 0; now = 1200 + 1000; farm.store.food = 0;
      for (let s = 0; s < 120; s++) { t.battle.step(0.5); t.update(0.5); }
      if (!farm.workers.length) out.push('the farm lost its hands for the winter');
      if (k === 'hard') {
        if (!/Fallow till spring \(\d+ min\)/.test(farm.status)) out.push(`a fallow farm says "${farm.status}"`);
        if (made > 0) out.push(`a fallow farm made ${made} meals`);
        if (!/^Stores: \d+ meals, enough for [\d.]+ min at \d+ mouths; the fields wake in \d+ min/.test(t.larderForecast().text)) out.push(`the forecast says "${t.larderForecast().text}"`);
      } else {
        if (/Fallow/.test(farm.status)) out.push(`a farm in a mild winter says "${farm.status}"`);
        if (!(made > 0 && best < autumn)) out.push(`a mild winter's farm brought in ${best} meals a trip (${made} in all) against ${autumn} in autumn: lean, not nothing, not plenty`);
        if (!/^Stores: \d+ meals, enough for [\d.]+ min at \d+ mouths; winter eases in \d+ min/.test(t.larderForecast().text)) out.push(`the forecast says "${t.larderForecast().text}"`);
      }
      const why = t.foodCause();
      if (!/winter/.test(why.why) || !/hunter/.test(why.fix)) out.push(`the cause of hunger in winter is "${why.why}" / "${why.fix}"`);
    } finally { t.lost = true; }
    return out;
  }));
  // A steward's foresight (holdings.js ahead, buyFood): a place sees the winter and the spring after it, and buys the food it will want.
  await check("a place sees a winter its stores won't carry, and buys food for it with the purse it has, in each winter", () => winters(async () => {
    const H = await import('./world/holdings.js'), out = [];
    const mk = (farms, stock, extra = {}) => ({ pop: 40, stock: { food: stock }, buildings: { farm: farms, house: 8, market: 1, ...extra }, glut: {} });
    const rich = H.ahead(mk(9, 3000), 0), poor = H.ahead(mk(1, 100), 0);
    if (rich.short) out.push(`a place with nine farms and 3,000 meals thinks the year will run short (low ${Math.round(rich.low)})`);
    if (!poor.short) out.push('a place with one farm and 100 meals for 40 people does not see the year run short');
    if (!(H.foodRate(mk(3, 0), 1.6) > H.foodRate(mk(3, 0), 1) && H.foodRate(mk(3, 0), 0) === 0)) out.push('fields do not bring more in autumn than summer, or bring something in winter');
    if (!(H.foodRate(mk(3, 0, { hunter: 2 }), 0) > 0)) out.push('hunters bring nothing in winter');
    const e = mk(1, 20); e.ahead = H.ahead(e, 1000);
    const purse = { gold: 500 }, got = H.buyFood(e, purse, 1000);
    if (got < 10 || purse.gold >= 500) out.push(`a short place with a market and 500 gold bought ${got} meals for ${500 - purse.gold} gold`);
    const dearer = H.buyFood(e, { gold: 500 }, 1000);
    if (dearer < 10) out.push('the second purchase failed with gold in hand');
    if (e.glut['buy:food'] === undefined) out.push('buying food left no mark on the price');
    if (H.buyFood(e, { gold: 0 }, 1000)) out.push('a place with no gold bought food');
    const full = mk(9, 3000); full.ahead = H.ahead(full, 0);
    if (H.buyFood(full, { gold: 500 }, 0)) out.push('a place with plenty bought food');
    // The people's year comes before the garrison's meals: the men eat only what is over it.
    const lean = mk(1, 100, { hunter: 1 }); lean.now = 700;
    const unfed = H.feedMen(lean, 80, 5), fat = mk(3, 3000, { hunter: 1 }); fat.now = 700;
    if (!(unfed > 70)) out.push(`80 men were fed ${Math.round(80 - unfed)} of 80 from a larder the winter will want`);
    if (H.feedMen(fat, 80, 5) > 1) out.push('80 men could not eat from a full larder');
    const noMarket = mk(1, 20, { market: 0 }); noMarket.ahead = H.ahead(noMarket, 1000);
    if (H.buyFood(noMarket, { gold: 500 }, 1000)) out.push('a place with no market bought food');
    return out;
  }));
  // The carpenter makes planks until you switch shields on (round 4), for you only: stewards' places
  // keep the shields they always made.
  await check('a new carpenter makes planks only; shields start switched off in your villages, not in stewards\'', async () => {
    const E = await import('./economy.js'), out = [];
    const rs = E.BUILDINGS.carpenter.recipes, sh = rs.findIndex(r => 'shields' in r.out);
    if (sh < 0 || rs[sh].start !== 'off') out.push('the shield recipe does not start switched off');
    if (rs[sh]?.off) out.push('the shield recipe is off for stewards too');
    const p = w.pois.find(q => q.owner === 0 && q.town) || w.home, t = w.makeTown({ ...p, name: `${p.name} (checks() test copy)` }, { villagers: 1, retinue: false });
    try {
      const made = t.place('carpenter', 25, 5, { ready: true }).building;
      if (!made.off.has(sh) || made.off.has(1 - sh)) out.push('a new carpenter does not start on planks only');
    } finally { t.lost = true; }
    return out;
  });
  // The creator's plane playtest (2026-11-22): food comes in before workshops (sites still first), a storehouse's
  // haulers have a cart, nothing is held back for building, and a market can buy. A throwaway village each time.
  const throwaway = (opts, kinds) => {
    const p = w.pois.find(q => q.owner === 0 && q.town) || w.home;
    const t = w.makeTown({ ...p, name: `${p.name} (checks() test copy)` }, { villagers: 8, retinue: false, ...opts });
    const put = (kind, r0, n) => {
      // (near first, then much further out: on seed 7 the nearest woodcutter's spot is 86 m from the keep)
      let k = 0;
      for (const reach of [30, 110]) for (let a = 0.3; k < n && a < 60; a += 0.45) {
        for (let r = r0; r < r0 + reach; r += 5) { const x = Math.cos(a) * r, z = Math.sin(a) * r; if (t.canPlace(kind, x, z, { free: true }).ok && t.place(kind, x, z, { ready: true }).ok) { k++; break; } }
      }
    };
    for (const [k, r0, n] of kinds) put(k, r0, n);
    return t;
  };
  await check('haulers serve sites first, then food, then workshops; a storehouse hauler has a cart', async () => {
    const t = throwaway({ stock: { wood: 200, stone: 20, food: 0 } }, [['storehouse', 22, 1], ['farm', 40, 1], ['carpenter', 24, 1]]), out = [];
    try {
      const farm = t.buildings.find(b => b.kind === 'farm'), store = t.buildings.find(b => b.kind === 'storehouse'), v = t.villagers[0];
      if (!farm || !store) return [`the test village has no ${farm ? 'storehouse' : 'farm'}`];
      v.job = null; v.state = 'idle'; t.put(farm, 'food', 60);
      const take = (who, why) => { who.task = t.planHaul(who); const plan = who.task && { ...who.task }; t.cancelHaul(who); if (!plan) out.push(`${why}: no trip planned`); return plan; };
      const first = take(v, 'meals at the farm and a carpenter wanting wood');
      if (first && first.g !== 'food') out.push(`with meals at the farm and a carpenter wanting wood, the next crate is ${first.g}, not food`);
      const E = await import('./economy.js');
      if (first && first.n > E.crate('food')) out.push(`a villager with no cart carries ${first.n}, more than a crate`);
      const site = t.place('house', -30, 25).building;
      if (site) {
        const second = take(v, 'a house site');
        if (second && second.to !== site) out.push(`with a house site waiting, the next crate goes to a ${second.to.kind}, not the site`);
      }
      if (site) t.demolish(site);
      v.job = store;
      const cart = take(v, 'a storehouse hauler');
      if (cart && !(cart.n > E.crate('food'))) out.push(`a storehouse hauler carries ${cart.n}, no more than a crate`);
      v.job = null;
    } finally { t.lost = true; }
    return out;
  });
  await check('nothing is held back for building: no plank or wood reserve, and planks go to shields as you choose', async () => {
    const E = await import('./economy.js'), out = [];
    if ('RESERVE' in E || 'WOOD_FIRST' in E) out.push('economy.js still exports a reserve for building');
    const t = throwaway({ stock: { wood: 10, planks: 8 } }, [['carpenter', 24, 1]]);
    try {
      const b = t.buildings.find(q => q.kind === 'carpenter'), sh = b.B.recipes.findIndex(r => 'shields' in r.out);
      b.off.delete(sh);
      if (!t.wantedRecipes(b).some(r => 'shields' in r.out)) out.push('with 8 planks and shields switched on, the carpenter does not want to make shields');
      if (!t.wantedRecipes(b).some(r => 'planks' in r.out)) out.push('with 10 wood in the stores, the carpenter does not want to make planks');
    } finally { t.lost = true; }
    return out;
  });
  // A farm hand whose yard is full waits at the farm's door, not where he was put (checks() on the Duke test world:
  // one stood for good inside a woodcutter, with the farm's meals all promised to a hauler on the road).
  await check('a gatherer whose yard is full goes to wait at his door, even from inside another building', async () => {
    const t = throwaway({ stock: { wood: 50, food: 20 } }, [['woodcutter', 22, 1], ['farm', 45, 1]]), out = [];
    try {
      const cutter = t.buildings.find(b => b.kind === 'woodcutter'), farm = t.buildings.find(b => b.kind === 'farm');
      if (!cutter || !farm) return [`the test village has no ${cutter ? 'farm' : 'woodcutter'}`];
      const v = t.villagers[0];
      t.release(v);
      v.job = farm; farm.workers.push(v); v.state = 'work'; v.task = null;
      v.x = cutter.x + 0.5; v.z = cutter.z;
      t.put(farm, 'food', 40); farm.reserved.food = 40;   // a full yard, every meal promised to a hauler still on the road
      const away = () => Math.hypot(v.x - cutter.x, v.z - cutter.z);
      for (let i = 0; i < 80; i++) { t.battle.step(0.5); t.update(0.5); if (!(farm.store.food >= 30)) farm.store.food = 40; }
      if (away() < cutter.B.radius * 0.6) out.push('a farm hand with a full yard stayed inside the woodcutter he was put in');
      const d = t.door(farm, v);
      if (Math.hypot(v.x - d.x, v.z - d.z) > 8) out.push(`a farm hand with a full yard is ${Math.round(Math.hypot(v.x - d.x, v.z - d.z))} m from the farm's door after 40 s`);
    } finally { t.lost = true; }
    return out;
  });
  // Nobody stands at the heart of a building or the keep: a villager put there is set down outside it (clearVillagers).
  await check('a villager found at the heart of a building or the keep is set down outside it', async () => {
    const t = throwaway({ stock: { wood: 50, food: 20 } }, [['woodcutter', 22, 1]]), out = [];
    try {
      const cutter = t.buildings.find(b => b.kind === 'woodcutter');
      if (!cutter) return ['the test village has no woodcutter'];
      const [a, b] = t.villagers;
      a.x = cutter.x + 0.4; a.z = cutter.z - 0.3; b.x = t.keep.x + 1; b.z = t.keep.z + 1;
      t.clearVillagers();
      if (Math.hypot(a.x - cutter.x, a.z - cutter.z) < cutter.B.radius * 0.6) out.push('a villager at the heart of a woodcutter was left there');
      if (Math.hypot(b.x - t.keep.x, b.z - t.keep.z) < t.keep.B.radius * 0.6) out.push('a villager at the heart of the keep was left there');
    } finally { t.lost = true; }
    return out;
  });
  // A regiment at rest with men at the heart of a building moves to free ground (clearFromBuildings).
  await check('a regiment left standing inside a building moves out to free ground', async () => {
    const t = throwaway({ stock: { wood: 50, food: 20 } }, [['market', 30, 1]]), out = [];
    try {
      const m = t.buildings.find(b => b.kind === 'market');
      if (!m) return ['the test village has no market'];
      const [r] = t.addTroops([{ key: 'spear', count: 24, name: 'Test standers' }], 1.0);
      for (let i = 0; i < 40; i++) { t.battle.step(0.5); t.update(0.5); }   // (let it form up where it was sent)
      r.dest = null; r.destX = null;
      for (const s of r.soldiers) { s.x = m.x + (Math.random() - 0.5) * 3; s.z = m.z + (Math.random() - 0.5) * 3; }
      r.x = r.cx = m.x; r.z = r.cz = m.z;
      const inside = () => r.soldiers.filter(s => s.alive && Math.hypot(s.x - m.x, s.z - m.z) < m.B.radius * 0.6).length;
      if (inside() < 10) return [`the test could not put the men inside (${inside()})`];
      for (let i = 0; i < 160; i++) { t.battle.step(0.5); t.update(0.5); if (i % 2 === 0) t.thinkAttackers(); }
      if (inside()) out.push(`${inside()} of 24 men still stand inside the market after 80 s`);
    } finally { t.lost = true; }
    return out;
  });
  await check('a market buys what you switch on, dearer than it sells, dearer still as it buys', async () => {
    const E = await import('./economy.js'), out = [];
    const M = E.BUILDINGS.market.recipes;
    for (const r of M.filter(q => q.buy)) {
      const g = E.buyGood(r), sell = M.find(q => q.gold && E.saleGood(q) === g);
      if (!r.off) out.push(`buying ${g} starts switched on`);
      if (sell && !(r.buy / r.out[g] > 2 * sell.gold / sell.in[g])) out.push(`buying ${g} costs ${(r.buy / r.out[g]).toFixed(1)} a unit, not twice what selling pays (${(sell.gold / sell.in[g]).toFixed(1)})`);
    }
    const t = throwaway({ stock: { wood: 10, stone: 10, food: 20 } }, [['market', 24, 1], ['storehouse', 22, 1]]);
    try {
      // (its own purse: a throwaway village shares yours, and the real world's wages and taxes move that while this runs)
      t.purse = { gold: 300 };
      const m = t.buildings.find(q => q.kind === 'market'), i = M.findIndex(r => r.buy && 'wood' in r.out);
      if (!m) return ['the test village could not place a market'];
      const before = t.stock.wood;
      if (t.wantedRecipes(m).some(r => r.buy)) out.push('a market buys with nothing switched on');
      m.off.delete(i);
      const price0 = t.buyPrice(M[i]);
      // (the price is read as it goes: it mends 60 goods a minute, so once buying stops, at the keep's amount or for want of a
      // hauler, it is back to the listed price by the end)
      let peak = price0;
      for (let k = 0; k < 240; k++) { t.battle.step(0.5); t.update(0.5); peak = Math.max(peak, t.buyPrice(M[i])); }
      if (!(t.stock.wood > before)) out.push(`with buying wood on and 300 gold, wood went from ${before} to ${t.stock.wood}`);
      if (!(t.purse.gold < 300)) out.push('buying cost no gold');
      if (!(peak > price0)) out.push(`the price of wood did not rise as it was bought (${price0.toFixed(1)}, never above ${peak.toFixed(1)})`);
      t.purse.gold = 0; m.recipe = null;
      if (t.wantedRecipes(m).some(r => r.buy)) out.push('a market with no gold still wants to buy');
    } finally { t.lost = true; }
    return out;
  });
  await check('raiders are an alert at the map\'s edge, and the people are called out only within reach of the village', async () => {
    const t = throwaway({}, [['house', 20, 1]]), out = [];
    try {
      const reg = (x, z) => ({ cx: x, cz: z, gone: false, routing: false, regrouping: false, alive: 10 });
      t.attackers = [{ regs: [reg(200, 0)], mode: 'raid', leaving: false }];
      if (t.raidersNear()) out.push('raiders 200 m out count as near the village');
      t.attackers = [{ regs: [reg(t.keep.x + 40, t.keep.z)], mode: 'raid', leaving: false }];
      if (!t.raidersNear()) out.push('raiders 40 m from the keep do not count as near the village');
      t.attackers = [];
      t.hungerRun = 1;
      if (t.starving) out.push('one meal short already shows as going hungry');
      t.hungerRun = 2;
      if (!t.starving) out.push('two meals short in a row is not going hungry');
    } finally { t.attackers = []; t.lost = true; }
    return out;
  });
  // The armed arrière-ban (creator, 2026-11-22, world/ban.js): a village's ban is a roster of armed men, armed out of
  // its barracks for good, taken first at a call, and back in the roster with what they learned.
  await check('the ban is armed out of the racks for good, capped by rank, taken first at a call and returned with its experience', async () => {
    const B = await import('./world/ban.js'), { banPer } = await import('./world/arriere.js'), out = [];
    const per = banPer(w, 0, w.rank);
    if (!per) return null;
    const real = w.pois.find(q => q.owner === 0 && q.town) || w.home;
    const copy = { ...real, id: 'checks-ban', name: 'Checksby', ban: undefined, town: null };
    const t = w.makeTown(copy, { villagers: 8, retinue: false });
    copy.town = t; w.byId[copy.id] = copy;
    try {
      const rack = t.place('barracks', 30, 0, { ready: true, free: true }).building;
      if (!rack) return ['could not place a barracks in the test village'];
      if (t.armBan('spear', 'leather').ok) out.push('a ban was armed with nothing on the racks');
      const wanted = Math.floor(per / 10) + 1;   // (a batch more than the cap allows: a Marcher lord's is bigger, charters.js)
      for (const [g, n] of Object.entries(B.kitFor('spear', 'leather', 10 * wanted))) t.put(rack, g, n);
      const goods = () => Object.values(rack.store).reduce((n, x) => n + x, 0), before = goods();
      const r1 = t.armBan('spear', 'leather');
      if (!r1.ok) return [`arming a batch failed: ${r1.reason}`];
      if (before - goods() < 30) out.push(`arming ten spearmen in leather took ${before - goods()} goods off the racks, not at least 30`);
      if (B.armedIn(copy) !== 10) out.push(`after arming 10, the ban has ${B.armedIn(copy)} armed`);
      let batches = 1; while (batches < wanted && t.armBan('spear', 'leather').ok) batches++;
      if (B.banMen(w, copy) > per) out.push(`the ban holds ${B.banMen(w, copy)} armed men, over the rank's ${per}`);
      if (batches !== Math.floor(per / 10)) out.push(`${batches} batches of ten were armed at a rank that allows ${per}`);
      // A call takes the armed men first, the best kit first, marked with their home and the time they go home.
      const armed = B.armedIn(copy), until = w.time + 600, taken = B.takeRoster(copy, armed + 7, until);
      const got = taken.reduce((n, u) => n + u.count, 0);
      if (got !== armed) out.push(`a call for ${armed + 7} took ${got} of ${armed} armed men`);
      if (taken.some(u => u.home !== 'checks-ban' || u.until !== until || u.armour !== 'leather')) out.push('the men taken do not carry their home, their time and their armour');
      if (B.armedIn(copy)) out.push('the men called are still in the roster');
      // Home again: back in the roster, with experience averaged by numbers and the most battles kept.
      const half = taken.map(u => ({ ...u, count: Math.floor(u.count / 2), xp: 4, battles: 3 }));
      for (const u of half) B.returnToRoster(w, u);
      const back = B.rosterOf(copy);
      if (B.armedIn(copy) !== half.reduce((n, u) => n + u.count, 0)) out.push(`${B.armedIn(copy)} came back, not ${half.reduce((n, u) => n + u.count, 0)}`);
      if (back.some(u => Math.abs(u.xp - 4) > 0.01 || u.battles !== 3)) out.push(`the men who came home lost their experience: ${JSON.stringify(back.map(u => [u.xp, u.battles]))}`);
      if (B.returnToRoster(w, { key: 'militia', count: 5 })) out.push('plain militia (no home) went into a roster');
      // A house arms its own place's ban out of its own stock, by the same rule.
      const e = { buildings: { barracks: 1 }, stock: { spears: 30, shields: 30, mail: 30, leatherarmour: 30 } }, ph = { ...real, id: 'checks-ai', name: 'Aiby', ban: undefined };
      w.byId['checks-ai'] = ph;
      const armedAi = B.aiArm(w, ph, e, 'Lord', 100);
      if (!armedAi || B.armedIn(ph) !== 10) out.push(`a house with kit in stock armed ${B.armedIn(ph)} men`);
      else if (!(30 - e.stock.mail >= 10 || 30 - e.stock.leatherarmour >= 10)) out.push('a house armed a batch without spending its stock');
      delete w.byId['checks-ai'];
    } finally { t.lost = true; delete w.byId['checks-ban']; }
    return out;
  });
  // Raiders weigh the danger (creator, 2026-11-22, world/relief.js): help they can see, or a host closing, clearly
  // stronger than the band, and it makes off with its plunder; a band that sees nothing stays.
  await check('a raid band breaks off before a clearly stronger relief, keeps its plunder, and stays when nothing comes', async () => {
    const R = await import('./world/relief.js'), E = await import('./economy.js'), out = [];
    const p = w.pois.find(q => q.owner === 0 && q.town) || w.home;
    const t = w.makeTown({ ...p, id: 'checks-relief', name: 'Reliefby' }, { villagers: 12, retinue: false });
    try {
      const band = () => [{ key: 'bandit', count: 20, name: 'Test band' }, { key: 'bandit', count: 20, name: 'Test band' }];
      const start = () => { t.attackers = []; t.battle.regs = t.battle.regs.filter(r => r.side === 0); t.receiveAttack(band(), 1.0, { name: 'Test raiders' }); const g = t.attackers.at(-1); g.time = 5; return g; };
      let g = start();
      t.reliefComing = () => null; t.checkRelief(g);
      if (g.leaving) out.push('a band that saw nothing coming made off');
      const power = t.strength(g.regs);
      t.reliefComing = () => ({ power: power * 0.8, men: 30, places: ['X'], eta: 40 });
      t.checkRelief(g);
      if (g.leaving) out.push('a band made off before a host weaker than itself');
      t.reliefComing = () => ({ power: power * (E.RELIEF.ratio + 0.2), men: 100, places: ['X'], eta: 40 });
      t.checkRelief(g);
      if (!g.leaving || !g.brokeOff) out.push('a band did not break off before a host clearly stronger than itself');
      // Help arriving on the village's ground, in the band's sight.
      g = start(); t.reliefComing = () => null;
      const a = Math.atan2(g.entry.x, g.entry.z);
      const relief = t.addTroops([{ key: 'spear', count: 40, name: 'Test relief' }, { key: 'spear', count: 40, name: 'Test relief' }], a);
      if (!relief.every(r => r.relief)) out.push('men who came in during a raid are not marked as relief');
      t.checkRelief(g);
      if (!g.leaving) out.push('a band did not break off before strong help arriving in its sight');
      // Its plunder: what burns with a store in it goes on the band; a band wiped out gives it back to the village.
      g = start();
      const b = t.buildings.find(q => q.state === 'active' && q.B.storage) || t.place('storehouse', 40, 40, { ready: true, free: true }).building;
      b.store = { wood: 30, stone: 12 };
      t.ruin(b, g);
      if (!(g.loot?.goods.wood === 30 && g.loot.goods.stone === 12)) out.push(`a burned store's goods did not go on the band: ${JSON.stringify(g.loot)}`);
      const before = t.keep.store.wood || 0;
      for (const r of g.regs) { r.gone = true; for (const sd of r.soldiers) sd.alive = false; }
      t.updateAttacks(1);
      if ((t.keep.store.wood || 0) < before + 30) out.push('a band wiped out did not give its plunder back to the village');
      if (R.lootWords({ goods: { wood: 30 }, gold: 5 }) !== '30 wood and 5 gold') out.push(`lootWords says "${R.lootWords({ goods: { wood: 30 }, gold: 5 })}"`);
    } finally { t.lost = true; t.attackers = []; }
    return out;
  });
  await check('your party in a place it storms is warned of a host coming, once, with the choice to pull back; the host follows it home', async () => {
    const R = await import('./world/relief.js'), out = [];
    const M = await import('./world/march.js'), E = await import('./economy.js');
    // a host coming: 70% of RELIEF.eta seconds' march from the place, at the pace the game marches foot
    const near = -Math.round(E.RELIEF.eta * M.marchPace(M.MARCH_LIVE, [{ key: 'spear', count: 1 }]) * 0.7);
    const owner = 3, at = { x: 0, z: 0 };
    const place = { id: 'checks-storm', name: 'Stormby', owner, x: 0, z: 0, town: { hostile: { owner }, strength: () => 100, battle: { regs: [{ side: 0, gone: false, routing: false, alive: 60 }] } } };
    const host = { id: 901, side: owner, gone: false, wagon: false, retreating: false, halted: false, x: 0, z: near, path: [place], target: place, last: { name: 'Eldmark', x: 0, z: -300 }, units: [{ key: 'spear', count: 300, name: 'Relief' }] };
    const asked = [], pulled = [], logs = [];
    const W = { armies: [host], pois: [place], dip: [], time: 0, hooks: { choice: ev => asked.push(ev) }, log: m => logs.push(m), endStorm: (p, chose) => pulled.push([p.id, chose]) };
    R.warnRelief(W);
    if (asked.length !== 1) out.push(`${asked.length} warnings for a host of 300 against 60 men, not 1`);
    else {
      if (!/large force is coming/.test(asked[0].text) || !/Eldmark/.test(asked[0].text)) out.push(`the warning reads: ${asked[0].text}`);
      if (!asked[0].choices.some(c => /Stay/.test(c.label)) || !asked[0].choices.some(c => /Pull back/.test(c.label))) out.push('the warning does not offer both choices');
      asked[0].choices.find(c => /Pull back/.test(c.label)).run();
      if (!pulled.length) out.push('"Pull back" did not pull back');
    }
    R.warnRelief(W);
    if (asked.length !== 1) out.push('the same host was warned of twice');
    host.units = [{ key: 'spear', count: 10, name: 'Few' }];
    place.town.reliefWarned = new Set(); asked.length = 0;
    R.warnRelief(W);
    if (asked.length) out.push('a host weaker than your men raised the alarm');
    // A band reaching a place decided at once (autoRaid): it turns back from a host clearly stronger marching on it, not a weaker one.
    const band = { units: [{ key: 'bandit', count: 40, name: 'Band' }] };
    host.units = [{ key: 'spear', count: 300, name: 'Relief' }];
    if (!R.breaksOff(W, band, place)) out.push('a band did not turn back from a host of 300 marching on the place');
    host.units = [{ key: 'spear', count: 15, name: 'Few' }];
    if (R.breaksOff(W, band, place)) out.push('a band turned back from 15 men');
    host.units = [{ key: 'spear', count: 300, name: 'Relief' }];
    host.path = [{ x: 0, z: -9000 }, place];
    if (R.breaksOff(W, band, place)) out.push('a band turned back from a host half a day away');
    host.path = [place];
    // The chase: a stronger host sent after the beaten party, along a road no longer than the limit.
    const prey = { id: 7, side: 0, path: [{ x: 0, z: 200 }], target: { name: 'Home', x: 0, z: 400 }, units: [{ key: 'spear', count: 40, name: 'Yours' }] };
    const hunter = { id: 8, side: owner, gone: false, halted: false, retreating: false, wagon: false, at: place, last: place, units: [{ key: 'spear', count: 300, name: 'Hunters' }] };
    const ordered = [];
    const W2 = { route: () => ({ length: 300 }), order: (a, d) => { ordered.push([a.id, d.name]); return true; } };
    if (R.chase(W2, [hunter], prey) !== 1 || ordered[0]?.[1] !== 'Home') out.push('a stronger host did not follow the beaten party home');
    W2.route = () => ({ length: 5000 });
    hunter.chasing = null;
    if (R.chase(W2, [hunter], prey) !== 0) out.push('a host followed a party along a road far beyond the limit');
    return out;
  });
  // A match is real (marriages as ambitions, 2026-11-21): a wed vassal's house is a great house, only
  // someone who can still be wed wants one, and the price is half the dowry, to the nearest 25.
  await check('a vassal is wed only into a real great house, and the match is priced', async () => {
    const V2 = await import('./world/vassals.js'), out = [];
    for (const v of w.vassals) {
      if (v.wed && !(v.wed.house >= 1 && v.wed.house < w.bandits)) out.push(`${v.name} is wed into house ${v.wed.house}, which is not a great house`);
      if (v.want === 'marriage' && !v.wed && v.landless) out.push(`${v.name} wants a match but holds no land`);
    }
    for (const H of V2.suitors(w)) { const c = V2.matchCost(w, H.index); if (!(c >= 25) || c % 25) out.push(`a match with ${H.name} costs ${c}`); }
    return out;
  });
  // A wed vassal at war with their spouse's kin is left out of the call to arms, and said so (2026-11-21).
  await check("a vassal at war with their spouse's house sends nobody, and the call says why", async () => {
    const V2 = await import('./world/vassals.js'), out = [], dest = w.home;
    if (!dest) return null;
    const plan = w.bannerPlan(dest);
    for (const x of plan.vassals) {
      const K = V2.kinWar(w, x.v);
      if (K && !(x.refusing && x.kin === K && x.men === 0)) out.push(`${x.v.name} at war with ${K.name}, their spouse's house, is still called`);
    }
    return out;
  });
  // A faction's king is a real house at peace with you, never your vassal (a different king, 2026-11-21).
  await check("a faction's would-be king is a living house at peace with you", async () => {
    const V2 = await import('./world/vassals.js'), out = [], F = w.faction;
    if (F?.demand === 'king' && F.claimant != null) { const H = w.houses[F.claimant]; if (!H?.alive) out.push(`the faction's king, house ${F.claimant}, is gone`); }
    const mem = (F?.members || []).map(id => w.vassals.find(o => o.id === id)).filter(Boolean), c = mem.length ? V2.claimant(w, mem) : null;
    if (c && (!w.houses[c.house].alive || w.atWar(0, c.house) || w.dip[c.house].vassal)) out.push(`${w.houses[c.house].name} would be named king while at war with you, dead or your vassal`);
    return out;
  });
  // A petition you can't afford lights up when the purse fills while it waits (QC, 2026-11-21).
  // Nothing is chosen; the purse is put back.
  await check("a petition's cost is read live", () => {
    const v = kept.find(v => !v.prison && V.holdingsOf(w, v).length);
    if (!v) return null;
    const purse = w.houses[0].gold, [send] = V.petitionChoices(w, v, 'relief'), out = [];
    try {
      w.houses[0].gold = 10;
      if (send.ok || !send.label.includes('you have 10')) out.push(`at 10 gold: ok ${send.ok}, "${send.label}"`);
      w.houses[0].gold = 200;
      if (!send.ok || send.label.includes('you have')) out.push(`at 200 gold: ok ${send.ok}, "${send.label}"`);
    } finally { w.houses[0].gold = purse; }
    return out;
  });
  // The send strip (Holdings) sends from and to what it shows. Drives the sheet's own acts, then puts it back as it
  // was; nothing is sent.
  const R = (await import('./realmscreen.js')).RealmScreen.shown;
  const runs = w.pois.filter(p => p.owner === 0 && p.town && !p.vassal);
  const pick = runs.find(p => p !== w.home), other = runs.find(p => p !== pick);
  const sheetNow = () => ({ hidden: R.el.hidden, tab: R.tab, part: R.part, pick: R.pick, house: R.house, hpick: R.hpick, hview: R.hview, run: { ...R.run }, menu: R.menu });
  const sheetBack = was => { Object.assign(R, { ...was, run: was.run }); delete R.hidden; if (was.hidden) R.hide(); else { R.el.hidden = false; R.update(true); } };
  await check("the send strip's ends are what it sends, and a place picked in the summary is where it goes", () => {
    if (!R || !pick || !other || w.rank === 'Reeve') return null;
    const was = sheetNow(), out = [];
    try {
      R.show('supplies');
      if (R.tab !== 'villages') out.push(`"supplies" opens the ${R.tab} door`);
      R.holdingsClick('from', [pick.id]);
      let S = R.sending();
      if (S.from !== pick) out.push(`chose ${pick.name} to send from; it would send from ${S.from.name}`);
      if (S.to === pick) out.push(`${pick.name} is both ends`);
      R.holdingsClick('to', [other.id]);
      S = R.sending();
      if (S.to !== other) out.push(`chose ${other.name} to send to; it would send to ${S.to.name}`);
      const on = [...R.el.querySelectorAll('.send .ends .prow.on b')].map(b => b.textContent);
      if (on[0] !== pick.name || on[1] !== other.name) out.push(`the strip marks ${on.join(' and ')}, not ${pick.name} and ${other.name}`);
      R.hpick = null;
      const third = runs.find(p => p !== pick && p !== other);
      if (third) { R.holdingsClick('hpick', [third.id]); if (R.sending().to !== third) out.push(`picking ${third.name} left the strip sending to ${R.sending().to.name}`); }
    } finally { sheetBack(was); }
    return out;
  });
  await check('a door waits while a card wants an answer, and an open sheet stands aside for it', () => {
    if (!R || document.querySelector('#prompt.open, #result.open')) return null;
    const was = sheetNow(), box = document.getElementById('prompt'), out = [], flag = window.checking, hooks = R.hooks, said = [];
    try {
      R.hooks = { ...hooks, flash: t => said.push(t) };
      window.checking = false;
      R.hide();
      box.classList.add('open');
      R.show('realm');
      if (R.open) out.push('a door opened the sheet over a card');
      if (!said.some(t => /card/.test(t))) out.push('nothing says why the door did not open');
      box.classList.remove('open');
      R.show('realm');
      box.classList.add('open');
      if (getComputedStyle(R.el).visibility !== 'hidden') out.push('an open sheet stays over a card that comes');
    } finally { box.classList.remove('open'); window.checking = flag; R.hooks = hooks; sheetBack(was); }
    return out;
  });
  await check('every door of the sheet and each thing opened beside it draws, with no hole in its words', () => {
    if (!R) return null;
    // (looking at the king's decrees makes the empty record the map's card makes too: taken back afterwards)
    const was = sheetNow(), out = [], decrees = w.decrees;
    const look = what => {
      R.update(true);
      const text = R.el.textContent;
      if (!R.el.querySelector('.panel')) out.push(`${what}: nothing is drawn`);
      for (const bad of ['undefined', 'NaN', '[object', 'null']) if (text.includes(bad)) out.push(`${what}: says "${text.slice(Math.max(0, text.indexOf(bad) - 30), text.indexOf(bad) + 30)}"`);
      for (const b of R.el.querySelectorAll('button:disabled')) if (!b.dataset.why) out.push(`${what}: "${b.textContent.trim()}" is greyed with no reason`);
    };
    try {
      R.show('realm');
      if (R.tab === 'realm') for (const part of ['crown', 'purse', 'council', 'army', 'vassals', 'decrees', `place:${w.home.id}`]) { R.part = part; look(`Realm, ${part}`); }
      R.show('villages');
      if (R.tab === 'villages') for (const view of ['summary', 'stores']) { R.hview = view; R.hpick = runs[0]?.id || null; look(`Holdings, ${view}`); }
      R.show('people');
      const { G } = R.peopleLists();
      for (const p of [...G.family.slice(0, 2), ...G.vassals.slice(0, 2), ...G.captains.slice(0, 1), ...G.mages.slice(0, 1), ...G.dungeon.slice(0, 1)]) { R.pick = p.pid; R.menu = `acts:${p.pid}`; look(`People, ${p.name}`); }
      R.show('houses');
      if (R.tab === 'houses') for (const h of R.knownHouses()) { R.house = h.index; R.menu = `deal:${h.index}`; look(`Houses, ${h.name}`); }
    } finally { sheetBack(was); if (!decrees) delete w.decrees; }
    return sample(out, 8);
  });
  await check('Call the ban opens the muster with the ban ticked', async () => {
    if (!R || w.rank === 'Reeve' || window.game?.mode !== 'world') return null;
    const { MusterSheet } = await import('./mustersheet.js'), M = await import('./world/muster.js'), was = sheetNow(), S = MusterSheet.shown, out = [];
    const had = { open: S.open, dest: S.dest, picks: S.picks, only: S.only };
    try {
      R.callBan();
      const rows = M.musterRows(w, S.dest).filter(r => r.group === 'ban' && r.ok !== false), missing = rows.filter(r => !S.picks.has(r.key));
      if (!S.open) out.push('the muster did not open');
      if (missing.length) out.push(`${missing.length} of ${rows.length} places' bans are left unticked`);
    } finally { Object.assign(S, { dest: had.dest, picks: had.picks, only: had.only }); if (!had.open) S.hide(); sheetBack(was); }
    return out;
  });
  group = 'World';

  // There is no free wall: your own places are walled only by what is really built there
  // (the seat's seeded numbers, a kind or a layout don't apply to them), in every view that asks.
  await check('your places are walled only by what you built', async () => {
    const out = [];
    for (const p of w.pois) {
      if (p.owner !== 0) continue;
      const real = p.town ? wallsOf(p.town.battle, 0) : p.mem?.pieces.length || 0, says = walledPlace(p);
      if (says !== real > 0) out.push(`${p.name}: walledPlace says ${says ? 'walled' : 'bare'}, the town has ${real} wall pieces`);
      if (p.town && p.mem?.pieces.length) out.push(`${p.name}: remembers ${p.mem.pieces.length} wall pieces while you run it`);
    }
    return sample(out, 10);
  });

  // The map draws each place from its layout (places.js, worldview.js miniature); its numbers
  // (eco.walls) say whether it is walled. They must agree.
  await check('walled places have walls on the map', async () => {
    const view = window.game.worldView, out = [];
    const { buildingModel } = await import('./models.js');
    if (!view?.places) return null;
    const wallGeos = new Set(['wall.stone', 'wall.wood', 'gate.stone', 'gate.wood'].map(buildingModel).filter(Boolean));
    for (const p of w.pois) {
      const o = view.places.get(p);
      // (the map redraws a place when it is next on screen: one changed since isn't drawn yet)
      if (!o?.parts || !p.seen || o.look !== view.lookKey(p)) continue;
      let drawn = false;
      o.parts.traverse(m => { if (m.geometry && wallGeos.has(m.geometry)) drawn = true; });
      if (saysWalled(p) && !drawn) out.push(`${p.name} (${p.kind}${p.seat !== undefined ? ', seat' : ''}): ${p.eco?.walls || 'walled by kind'} by its numbers, no walls on the map`);
      if (!saysWalled(p) && drawn) out.push(`${p.name} (${p.kind}): no walls by its numbers, walls on the map`);
    }
    return sample(out, 10);
  });

  // A place whose numbers name a building the game doesn't have (a slip elsewhere, an old
  // save) is still drawn, less that one, and the map goes on (places.js known).
  await check("a building the game doesn't have can't stop the map", async () => {
    const view = window.game.worldView, p = w.pois.find(q => q.seen && q.eco?.buildings && !q.town);
    if (!view?.dress || !p) return null;
    // (named as a copy so the one console warning it earns reads as this check's, not a real place's)
    const copy = { ...p, name: `${p.name} (checks() test copy)`, eco: { ...p.eco, buildings: { ...p.eco.buildings, 'no such building': 1 } } };
    const { Group } = await import('three'), o = { group: new Group(), flag: new Group() };   // (drawn off the map, not added to it)
    try { view.dress(copy, o); } catch (e) { return [`${p.name} with a bogus building: the map threw ${e.message}`]; }
    return o.parts?.children.length ? [] : [`${p.name} with a bogus building: nothing drawn`];
  });

  // A place you storm or look round is built from its numbers: it should show all of them.
  // (a look-round's village isn't kept on the place, only on the screen)
  const c = window.game.current;
  const shown = [...w.pois.filter(p => p.town).map(p => [p, p.town]), ...(c?.look ? [[c.poi, c.town]] : [])];
  for (const [p, t] of shown) {
    if (!p.eco?.buildings || p.owner === 0 && !t.hostile && !t.readOnly) continue;
    const view = t.hostile ? 'storm' : t.readOnly ? 'look-round' : 'village';
    const side = t.hostile ? 1 : 0;
    group = `${p.name} (${view})`;
    await check('every building in its tally is placed', () => {
      const have = {}, out = [];
      for (const b of t.buildings) if (b.state === 'active') have[b.kind] = (have[b.kind] || 0) + 1;
      for (const [k, n] of Object.entries(p.eco.buildings)) if ((have[k] || 0) < n) out.push(`${k}: ${n} in its numbers, ${have[k] || 0} standing`);
      for (const [k, n] of Object.entries(have)) if (k !== 'house' && !p.eco.buildings[k]) out.push(`${k}: ${n} standing, none in its numbers`);
      return out.length ? [`${builtCount(p.eco)} buildings in its numbers, ${t.buildings.filter(b => b.state === 'active').length} standing`, ...sample(out, 10)] : [];
    });
    await check('walled by its numbers, walled here', () => {
      const n = wallsOf(t.battle, side), says = saysWalled(p);
      if (says && !n) return [`its numbers say ${p.eco.walls || 'walled'}; no walls here`];
      if (!says && n) return [`its numbers say no walls; ${n} wall pieces here`];
      const stone = t.battle.walls.pieces.filter(q => q.side === side && q.material === 'stone').length;
      if (p.eco.walls === 'stone' && n && !stone) return [`its numbers say stone; the walls here are timber`];
      if (p.eco.walls === 'wood' && stone) return [`its numbers say timber; ${stone} stone pieces here`];
      return [];
    });
    await check('people match its numbers', () => {
      const pop = Math.round(p.eco.pop), here = t.population + (t.hostile?.folk || []).reduce((n, u) => n + u.count, 0);
      const out = Math.abs(here - pop) > Math.max(3, pop * 0.1) ? [`${pop} people in its numbers, ${here} here${t.hostile ? ' (villagers and those turned out)' : ''}`] : [];
      return t.hostile && out.length ? { warn: out } : out;
    });
    // A vassal's village is theirs to run: on screen, nothing in the village panels acts.
    if (t.readOnly && c?.look && c.town === t) await check('a look-round offers nothing to act on', () => {
      const live = el => el && !el.disabled && el.offsetParent !== null; // drawn, whatever its hidden flag says
      const out = [];
      for (const [sel, what] of [['#stock [data-tax]', 'tax − / +'], ['#stock [data-act="muster"]', 'Muster the militia'], ['#stock [data-act="standdown"]', 'Stand the militia down'], ['#build [data-build]', 'a building to place']])
        if ([...document.querySelectorAll(sel)].some(live)) out.push(`${what} can be clicked`);
      // Orders go to the selection: nothing of theirs may be selected (QC, 2026-11-21).
      const C = c.controls, mine = t.battle.regs.filter(r => r.side === 0 && !r.gone), was = [...C.selection];
      C.setSelection(mine);
      if (C.selection.size) out.push(`${C.selection.size} of their regiments can be selected and given orders`);
      C.selection.clear(); for (const r of was) C.selection.add(r);
      return out;
    });
  }
}

// ---- a save and reload give back the same numbers ----

// Reloads a snapshot in a hidden frame with its own copy of the game's modules, so the
// live campaign (and its module-level state, like FACTIONS) is never touched.
async function saveChecks(w) {
  const { canSave, snapshot } = await import('./world/save.js');
  group = 'Save and reload';
  await check('a save reloads to the same numbers', async () => {
    const ok = canSave(w);
    if (!ok.ok) return { warn: [`can't save right now (${ok.reason}), so not checked`] };
    const before = snapshot(w);
    const frame = document.createElement('iframe');
    frame.style.display = 'none';
    const map = document.querySelector('script[type="importmap"]')?.outerHTML || '';
    frame.srcdoc = `<!doctype html><base href="${location.href}">${map}`;
    document.body.appendChild(frame);
    try {
      await new Promise(r => { frame.onload = r; });
      const url = new URL('world/save.js', import.meta.url).href;
      const S = await frame.contentWindow.eval(`import(${JSON.stringify(url)})`);
      const hooks = new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : () => null) });
      const w2 = S.loadGame(frame.contentWindow.JSON.parse(JSON.stringify(before)), hooks);
      const after = JSON.parse(JSON.stringify(S.snapshot(w2)));
      return sample(diffSaves(before, after), 12);
    } finally { frame.remove(); }
  });
}

function diffSaves(a, b) {
  const out = [];
  const same = (what, x, y) => { if (JSON.stringify(x) !== JSON.stringify(y)) out.push(`${what}: ${short(x)} → ${short(y)}`); };
  const short = v => { const s = JSON.stringify(v); return s && s.length > 80 ? s.slice(0, 77) + '…' : s; };
  const round = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v) : v]));
  const tally = list => { const t = {}; for (const x of list) t[x] = (t[x] || 0) + 1; return t; };
  a.houses.forEach((h, i) => { const k = b.houses[i]; if (!h || !k) return; same(`${h.name} gold`, Math.round(h.gold || 0), Math.round(k.gold || 0)); });
  a.pois.forEach((p, i) => {
    const q = b.pois[i];
    if (!q) return out.push(`${p.name}: gone after reload`);
    same(`${p.name} owner`, p.owner, q.owner);
    same(`${p.name} people`, Math.round(p.eco?.pop ?? 0), Math.round(q.eco?.pop ?? 0));
    same(`${p.name} buildings`, p.eco?.buildings, q.eco?.buildings);
    same(`${p.name} walls`, p.eco?.walls, q.eco?.walls);
    same(`${p.name} garrison`, (p.garrison || []).map(u => `${u.count} ${u.key}`), (q.garrison || []).map(u => `${u.count} ${u.key}`));
  });
  // (men walking out of a village after a peace are kept with the village, and are on the road after a reload)
  const line = x => `${x.name}: ${(x.units || []).map(u => u.count).join('+')}`;
  same('armies', [...a.armies, ...a.towns.flatMap(t => t.leaving || [])].map(line), b.armies.map(line));
  for (const t of a.towns) {
    const u = b.towns.find(o => o.i === t.i), name = a.pois[t.i]?.name;
    if (!u) { out.push(`${name}: its village is gone after reload`); continue; }
    same(`${name} buildings`, tally(t.buildings.map(x => `${x.kind}/${x.state}/${x.level}`)), tally(u.buildings.map(x => `${x.kind}/${x.state}/${x.level}`)));
    same(`${name} people at work`, t.people, u.people);
    same(`${name} regiments`, t.regiments.map(r => `${r.count} ${r.key} ${r.armour}`), u.regiments.map(r => `${r.count} ${r.key} ${r.armour}`));
    same(`${name} keep store`, round(t.keep.store), round(u.keep.store));
    same(`${name} walls`, t.walls.pieces.length, u.walls.pieces.length);
    same(`${name} keep level`, t.state.keepLevel, u.state.keepLevel);
    same(`${name} mood`, Math.round(t.state.mood), Math.round(u.state.mood));
  }
  return out;
}

// ---- every sound, model and icon the code names exists ----

let assetMemo = null;   // assets don't change while the page is open; check them once
async function assetChecks() {
  group = 'Assets';
  if (!assetMemo) assetMemo = findAssets();
  const found = await assetMemo;
  for (const r of found) results.push({ group, ...r });
}

async function findAssets() {
  const out = [];
  const push = (name, fails, warns = []) => out.push({ name, status: fails.length ? 'fail' : warns.length ? 'warn' : 'pass', detail: fails.length ? sample(fails, 12) : sample(warns, 12) });
  const base = new URL('../', import.meta.url).href;
  const exists = async url => { try { const r = await fetch(url, { method: 'HEAD', cache: 'no-store' }); return r.ok; } catch { return false; } };
  const missing = async urls => (await Promise.all(urls.map(async u => ((await exists(base + u)) ? null : u)))).filter(Boolean);

  // the game's own scripts, as the page loaded them
  const scripts = [...new Set(performance.getEntriesByType('resource').map(e => e.name).filter(n => n.startsWith(base + 'src/') && n.endsWith('.js')))];
  const sources = Object.fromEntries(await Promise.all(scripts.map(async s => [s.slice(base.length), await fetch(s).then(r => r.text()).catch(() => '')])));
  delete sources['src/checks.js'];
  const all = Object.values(sources).join('\n');

  // Sounds: every file in audio.js's tables, and every sound name the code plays.
  const audioSrc = sources['src/audio.js'] || await fetch(base + 'src/audio.js').then(r => r.text()).catch(() => '');
  const files = new Set();
  // (a path with an extension of its own, as the spells' WAVs have, is loaded as it is)
  for (const m of audioSrc.matchAll(/files:\s*\[([^\]]*)\]/g)) for (const f of m[1].matchAll(/'([^']+)'/g)) files.add(`assets/audio/${f[1]}${/\.[a-z0-9]+$/i.test(f[1]) ? '' : '.mp3'}`);
  for (const m of audioSrc.matchAll(/'((?:music)\/[^']+\.mp3)'/g)) files.add(`assets/audio/${m[1]}`);
  for (const m of audioSrc.matchAll(/'(amb\/[^']+)'/g)) files.add(`assets/audio/${m[1]}.mp3`);
  const names = new Set([...audioSrc.matchAll(/^\s+(\w+):\s*\{\s*files:/gm)].map(m => m[1]));
  for (const m of audioSrc.matchAll(/const (?:ALIAS|BEDS) = \{([^}]*)\}/g)) for (const k of m[1].matchAll(/(\w+):/g)) names.add(k[1]);
  const played = new Set();
  for (const m of all.matchAll(/(?:audio\.(?:play|tick)|sound\?\.|\bplay)\(\s*'(\w+)'/g)) played.add(m[1]);
  push(`sound files (${files.size})`, (await missing([...files])).map(f => `missing ${f}`));
  push(`sounds the code plays (${played.size})`, [...played].filter(n => !names.has(n)).map(n => `plays '${n}', which audio.js doesn't have`));

  // Icons: named in the code and in the game's tables.
  const icons = new Set();
  // ico('x'), ico(a ? 'x' : 'y'), icon: 'x' in the tables, iconImage('x')
  for (const m of all.matchAll(/\bico\(([^()]*?)[,)]/g)) for (const q of m[1].matchAll(/'([\w-]*\w)'/g)) icons.add(q[1]);
  for (const m of all.matchAll(/\b(?:icon:|iconImage\()\s*'([\w-]*\w)'\s*[,)}]/g)) icons.add(m[1]);
  const { ARMOUR_LEVELS, buildingModel, unitModel, unitLook, soldierLook } = await import('./models.js');
  if (/[`']armour-/.test(all)) for (const l of ARMOUR_LEVELS) icons.add(`armour-${l}`);
  for (const el of document.querySelectorAll('.ico')) { const m = el.style.getPropertyValue('--i').match(/icons\/([\w-]+)\.svg/); if (m) icons.add(m[1]); }
  push(`icons (${icons.size})`, (await missing([...icons].map(i => `assets/icons/${i}.svg`))).map(f => `missing ${f}`));

  // Models: one for every building and every kind of soldier, or it falls back to a shape built in code.
  const { BUILDINGS } = await import('./economy.js');
  const { TYPES, lookChain } = await import('./battle.js');
  const noModel = [];
  for (const kind of Object.keys(BUILDINGS)) {
    const base = kind === 'house' ? 'house.0' : kind === 'monastery' ? 'chapel' : kind;
    // (a camp's tent is the baked soldier's tent)
    if (!buildingModel(base) && !buildingModel(kind) && !(kind === 'tent' && unitModel('tent'))) noModel.push(`building '${kind}'`);
  }
  for (const [key, T] of Object.entries(TYPES)) {
    // a kind without its own model borrows the nearest one (battle.js lookChain)
    if (T.engine ? !buildingModel('siege.' + T.engine.kind) : !lookChain(key).some(k => unitModel(k))) noModel.push(`${T.engine ? 'engine' : 'soldier'} '${key}'`);
  }
  for (const m of ['wall.stone', 'wall.wood', 'gate.stone', 'gate.wood', 'tower.stone', 'tower.wood', 'wagon']) if (!buildingModel(m)) noModel.push(`'${m}'`);
  push('models', [], noModel.map(n => `no baked model for ${n}: drawn as a shape built in code`));
  // Trees: the pack models load (nature.js), and the credits name every pack they come from.
  const { TREES, PACKS } = await import('./nature.js');
  const credits = await fetch(base + 'credits.html').then(r => r.text()).catch(() => '');
  push('tree models and their credits', Object.entries(PACKS).filter(([, name]) => !credits.includes(name)).map(([dir, name]) => `credits.html doesn't name ${name} (assets/scout/${dir})`),
    TREES ? [] : ['the tree models did not load: trees are the shapes built in code']);

  // Event pictures: every event listed as painted has its picture (world/events.js PAINTED).
  const { PAINTED } = await import('./world/events.js');
  push(`event pictures (${PAINTED.size} painted)`, (await missing([...PAINTED].map(id => `assets/art/events/${id}.png`))).map(f => `missing ${f}`));

  // Clips: the animated soldiers and villagers stand in their bind pose without assets/anim.bin, and play a wrong
  // clip if their skeleton lacks one the views ask for (view.js soldierClip, townview.js villagerClip). A gait whose
  // stride can't be measured (anim.js gaitSpeed) can't keep pace with the ground: its feet would slide.
  const { animReady, clipOf, gaitSpeed, gaitFor, rigOffset, PACE } = await import('./anim.js');
  const { ROAD } = await import('./economy.js');
  const { footGaits } = await import('./view.js');
  const { HORSE_GAITS } = await import('./view.js');
  const FOOT = ['Idle', 'Stand', 'Walk', 'Run', 'RunArmed', 'WalkArmed', 'March_Upright', 'Death', 'Death_Fwd', 'Hit', 'Hit_2', 'Step_Back', 'Step_Left', 'Step_Right', 'Step_BackArmed', 'Step_LeftArmed', 'Step_RightArmed', 'Turn', 'TurnArmed', 'Sword_Slash', 'Spear_Thrust', 'Spear_Brace', 'Rout', 'Cheer', 'CheerWalk', 'Shield_Wall'];
  const RIDE = ['Ride_Idle', 'Ride_Trot', 'Ride_Gallop', 'Ride_Charge', 'Ride_Couch', 'Ride_Fall', 'Ride_Cheer'], HORSE = ['Idle', 'Death', ...HORSE_GAITS], WORK = ['Walk', 'Run', 'CarryWalk', 'CarryRun', 'Chop', 'Hoe', 'Hammer', 'Saw', 'Pickaxe', 'Work', 'Idle'];
  const DOG = ['Idle', 'Walk', 'Trot', 'Run', 'Rout', 'Bite', 'Death'];
  const GAITS = ['Walk', 'Trot', 'Run', 'WalkArmed', 'RunArmed', 'March_Upright', 'Rout', 'CarryWalk', 'CarryRun', 'Step_Back', 'Step_Left', 'Step_Right', 'Step_BackArmed', 'Step_LeftArmed', 'Step_RightArmed'];
  const noClip = new Set();
  if (!animReady()) noClip.add('assets/anim.json or anim.bin did not load: animated soldiers are left out');
  else for (const key of [...Object.keys(TYPES), 'villager', 'captain', 'lord', 'lady']) {
    const a = unitModel(key)?.anim;
    if (!a) continue;
    for (const n of key === 'villager' ? WORK : a.horse ? RIDE : a.rig === 'wolf' ? DOG : FOOT) if (!clipOf(a.rig, n)) noClip.add(`${key}: no '${n}' clip for the ${a.rig} skeleton`);
    if (a.horse) for (const n of HORSE) if (!clipOf('horse', n)) noClip.add(`no horse '${n}' clip`);
    for (const n of a.horse ? HORSE_GAITS : GAITS) {
      const rig = a.horse ? 'horse' : a.rig;
      if (clipOf(rig, n) && !(gaitSpeed(rig, n) > 0)) noClip.add(`can't measure the ${rig} '${n}' stride: it plays at its own pace and its feet slide`);
    }
    // every pace a figure moves at has a gait that keeps up (pace.js): a man or dog on foot from a shuffle to a little
    // past his top speed (shuffling into his place included); a horse from a shuffle into its place to the charge's
    // last burst (battle.js: half again its run); a villager from a stroll to running for shelter along a road,
    // carrying or not
    const T = TYPES[key];
    const paces = (rig, gaits, lo, hi) => {
      const slide = [];
      for (let v = lo; v <= hi; v += 0.05) {
        const g = gaitFor(rig, gaits, v), feet = gaitSpeed(rig, g.name) * g.rate / v;
        if (Math.abs(feet - 1) > 0.05) slide.push(v);
      }
      if (slide.length) noClip.add(`${key}: from ${slide[0].toFixed(1)} to ${slide.at(-1).toFixed(1)} m/s no ${rig} gait keeps pace, so the feet slide`);
    };
    if (T && !a.horse) paces(a.rig, footGaits(a), 0.4, T.speed * 1.25);   // (from the 0.4 m/s a man is drawn moving at: view.js)
    // and stepping back or sideways facing on (view.js stepWay), from a shuffle to a hurried walk
    if (T && !a.horse && a.rig !== 'wolf') for (const way of ['Back', 'Left', 'Right']) paces(a.rig, footGaits(a, way), 0.4, PACE.foot * 1.6);
    if (T && a.horse) paces('horse', HORSE_GAITS, 0.4, T.speed * (T.charge ? 1.5 : 1.2));
    if (key === 'villager') for (const g of [['Walk', 'Run'], ['CarryWalk', 'CarryRun']]) paces(a.rig, g, PACE.wander, PACE.foot * 1.6 * ROAD.speed);
  }
  // A lord rides with his bannerman, a second rider in the same model posed by the same clip (bake.js split()).
  if (animReady()) for (const key of ['lord', 'lady']) {
    const m = unitModel(key);
    if (!m?.anim) { noClip.add(`${key}: not animated, so the ${key} slides over the ground`); continue; }
    const S = m.gear.attributes.aShift;
    if (!S) { noClip.add(`${key}: the model has no bannerman data (aShift), so no bannerman rides beside the lord`); continue; }
    let beside = false, other = false;
    for (let i = 0; i < S.count; i++) { if (Math.hypot(S.getX(i), S.getZ(i)) > 0.5) beside = true; if (S.getW(i)) other = true; }
    if (!beside) noClip.add(`${key}: no bannerman standing beside the lord`);
    if (other && !rigOffset()) noClip.add(`${key}: a man and a woman ride in one model but their clips are not aligned`);
  }
  push('soldier and villager clips', [...noClip]);
  const drilled = [];
  for (const key of ['serjeant', 'yeoman']) {
    const T = TYPES[key];
    if (soldierLook(key) !== soldierLook(key, { armour: T.armour })) drilled.push(key + ' is missing its starting armour');
    const looks = new Set();
    for (const armour of ARMOUR_LEVELS) {
      const look = soldierLook(key, { armour });
      const plain = unitLook(T.look, { armour });
      if (!look || !plain || look === plain || look !== unitLook(T.look, { armour, dress: T.dress })) drilled.push(key + ' is missing its dress in ' + armour);
      looks.add(look);
    }
    if (looks.size !== ARMOUR_LEVELS.length) drilled.push(key + ' is missing an armour choice');
  }
  push('serjeants and yeoman archers wear their own dress in every armour', drilled);
  // Measure the rigid outer brim at the temples, clear of the face and torso armour.
  const brim = look => {
    const { bind, aBones, aWeights } = look.gear.attributes;
    const points = [];
    for (let i = 0; i < bind.count; i++) {
      if (aBones.getX(i) === 7 && aWeights.getX(i) > 0.99 && Math.abs(bind.getX(i)) > 0.18) points.push([bind.getX(i), bind.getY(i), bind.getZ(i)]);
    }
    return [0, 1, 2].flatMap(k => [Math.min(...points.map(v => v[k])), Math.max(...points.map(v => v[k]))]);
  };
  const reference = brim(soldierLook('sword', { armour: 'mail' })), outfits = [];
  for (const key of ['archer', 'yeoman', 'crossbow']) for (const armour of ['none', 'mail', 'plate']) {
    const bounds = brim(soldierLook(key, { armour }));
    if (!bounds.every((v, i) => Number.isFinite(v) && Math.abs(v - reference[i]) < 0.01)) outfits.push(key + ' in ' + armour + ' lacks the swordsman’s mail kettle helm');
  }
  for (const part of ['cloth', 'clothLight', 'clothFar']) {
    const { bind, aBones, aWeights } = soldierLook('yeoman')[part].attributes;
    let hasHem = false;
    for (let i = 0; i < bind.count; i++) {
      // The free hem hangs behind the hips and follows the chest through the bow draw.
      if (aBones.getX(i) === 5 && aWeights.getX(i) > 0.99 && bind.getY(i) < 0.9 && bind.getZ(i) < -0.12) { hasHem = true; break; }
    }
    if (!hasHem) outfits.push('the yeoman’s cape has no hanging hem in ' + part);
  }
  push('bow troops wear a steel kettle with unarmoured, mail and plate kits, and the yeoman’s cape hangs behind him', outfits);

  const leather = [];
  for (const key of ['spear', 'sword', 'serjeant', 'cav', 'archer', 'yeoman', 'crossbow', 'hiredxbow']) {
    for (const [helm, needsBrim, needsGuard] of [[0, false, true], [1, true, false], [2, true, true]]) {
      const look = soldierLook(key, { armour: 'leather', helm });
      for (const part of ['gear', 'gearLight', 'gearFar']) {
        const { bind, color, aBones, aWeights } = look[part].attributes;
        let brim = false, guard = false, steelBrim = false;
        for (let i = 0; i < bind.count; i++) {
          if (aBones.getX(i) !== 7 || aWeights.getX(i) < .99) continue;
          // Only the helmet is dyed these leather colours. The guard ends below the brow.
          const x = bind.getX(i), y = bind.getY(i), z = bind.getZ(i);
          const brown = color.getX(i) > 1.5 * color.getY(i) && color.getY(i) > 1.4 * color.getZ(i);
          if (Math.abs(x) > .18 && y > 1.70) {
            if (brown) brim = true;
            else if (color.getZ(i) > color.getX(i)) steelBrim = true;
          }
          if (brown && Math.abs(Math.abs(x) - .017) < .001 && Math.abs(y - 1.575) < .001 && z > .18) guard = true;
        }
        if (steelBrim) leather.push(`${key}/${helm}/${part} still has a steel brim over its leather helmet`);
        if (brim !== needsBrim || guard !== needsGuard) leather.push(`${key}/${helm}/${part} has the wrong leather brim or guard`);
      }
    }
  }
  if (soldierLook('lightcav', { armour: 'leather', helm: 2 }) !== soldierLook('lightcav', { armour: 'leather' })) leather.push('light cavalry lost its hood');
  push('leather helmets have three distinct open-faced shapes at every distance', leather);

  if (animReady()) push('weapons held the right way round', await kitProblems([...Object.keys(TYPES), 'villager', 'captain'], unitModel));
  return out;
}

// What each soldier holds, posed in its own clips (anim.js poseOf) and measured, because the props come from models
// in packs whose axes the bake has to guess at (tools/models/lineup: roster.js HELD, skin.js). Model space: +z is
// where the man faces, +y up.
export async function kitProblems(keys, unitModel) {
  const A = await import('./anim.js'), P = A.propSlots(), bad = [];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const mean = vs => vs.reduce((s, v) => [s[0] + v[0] / vs.length, s[1] + v[1] / vs.length, s[2] + v[2] / vs.length], [0, 0, 0]);
  // the main axes of a cloud of points, longest first
  const axes = vs => {
    const c = mean(vs), m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (const v of vs) { const d = sub(v, c); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i][j] += d[i] * d[j]; }
    const out = [];
    for (let k = 0; k < 3; k++) {
      let x = [1, 0.7, 0.4 + k];
      for (let it = 0; it < 60; it++) {
        for (const o of out) { const d = dot(x, o); x = sub(x, o.map(e => e * d)); }
        x = unit([dot(m[0], x), dot(m[1], x), dot(m[2], x)]);
      }
      for (const o of out) { const d = dot(x, o); x = unit(sub(x, o.map(e => e * d))); }
      out.push(x);
    }
    return { c, axes: out };
  };
  for (const key of keys) {
    const look = unitModel(key), a = look?.anim;
    if (!a) continue;
    const geos = [look.gear, look.cloth].filter(Boolean), horseClip = 'Idle';
    // the vertices each prop slot carries (whole weight on it), per geometry
    const slotOf = s => geos.map(g => { const B = g.attributes.aBones, W = g.attributes.aWeights, l = []; for (let i = 0; i < B.count; i++) if (B.getX(i) === s && W.getX(i) > 0.99) l.push(i); return l; });
    const has = s => s != null && slotOf(s).some(l => l.length);
    const posed = (clip, f, s, horse = horseClip) => {
      const out = [];
      slotOf(s).forEach((l, gi) => { if (!l.length) return; const p = A.poseOf(geos[gi], a.rig, clip, horse, f, l); for (const i of l) out.push([p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]); });
      return out;
    };
    const at = (clip, f, s) => { const m = A.boneOf(a.rig, clip, f, s); return [m[3], m[7], m[11]]; };
    const frameAt = (clip, t) => { const c = A.clipOf(a.rig, clip); return c ? Math.max(0, Math.min(c.frames - 1, Math.round(t * c.fps))) : -1; };
    const ev = (clip, e) => A.clipOf(a.rig, clip)?.events?.[e];

    // A bow: at full draw the string runs from the tips to the draw hand, and the limbs curve back toward the archer
    // (the bow's back faces the target).
    if (a.weapon === 'bow' && ev('Bow_Loose', 'loose') != null) {
      const f = frameAt('Bow_Loose', ev('Bow_Loose', 'loose') - 0.1), grip = at('Bow_Loose', f, P.BOW), hand = at('Bow_Loose', f, P.R);
      const d = unit(sub(grip, hand)), bow = posed('Bow_Loose', f, P.BOW);
      const far = bow.map(v => len(sub(v, grip))).sort((x, y) => y - x)[Math.floor(bow.length * 0.04)];
      const tips = mean(bow.filter(v => len(sub(v, grip)) >= far));
      const lean = dot(sub(tips, grip), d);
      if (lean > -0.05) bad.push(`${key}: at full draw in Bow_Loose the bow's tips are ${lean.toFixed(2)} m toward the target from the grip: its limbs curve the wrong way (held backwards)`);
      if (!has(P.STRING_A) || !has(P.STRING_B)) bad.push(`${key}: the bowstring isn't a prop of its own (skin.js PROP.STRING_A/B), so it can't be drawn to the hand`);
      else {
        const str = [...posed('Bow_Loose', f, P.STRING_A), ...posed('Bow_Loose', f, P.STRING_B)];
        const mid = str.reduce((b, v) => (dot(v, d) < dot(b, d) ? v : b));
        const off = len(sub(mid, hand)), inside = dot(sub(mid, hand), d) > -0.06 && dot(sub(grip, mid), d) > 0;
        if (off > 0.09 || !inside) bad.push(`${key}: at full draw the bowstring's middle is ${off.toFixed(2)} m from the draw hand${inside ? '' : ', not between the grip and the hand'}`);
        const ends = str.filter(v => len(sub(v, mid)) > 0.5 * Math.max(...str.map(w => len(sub(w, mid)))));
        const loose = Math.max(...ends.map(v => Math.min(...bow.map(w => len(sub(v, w)))))) ;
        if (loose > 0.06) bad.push(`${key}: at full draw the bowstring's ends are ${loose.toFixed(2)} m off the bow's tips`);
        // after the loose, the string is straight again from tip to tip
        const r = frameAt('Bow_Loose', ev('Bow_Loose', 'loose') + 0.15), s2 = [...posed('Bow_Loose', r, P.STRING_A), ...posed('Bow_Loose', r, P.STRING_B)];
        const { c, axes: [x] } = axes(s2), bent = Math.max(...s2.map(v => { const q = sub(v, c); return len(sub(q, x.map(e => e * dot(q, x)))); }));
        if (bent > 0.03) bad.push(`${key}: after the loose the bowstring is still bent ${bent.toFixed(2)} m off straight`);
      }
    }

    // The middle of a sword blade is wider from edge to edge than across its flats.
    // In the hand frame its length is x and its forward-facing cutting edge is along y.
    if (a.weapon === 'sword') {
      const blade = [];
      slotOf(P.R).forEach((ids, gi) => {
        const bind = geos[gi].attributes.bind;
        for (const i of ids) blade.push([bind.getX(i), bind.getY(i), bind.getZ(i)]);
      });
      const tip = Math.max(...blade.map(v => v[0])), mid = blade.filter(v => v[0] >= tip * 0.35 && v[0] <= tip * 0.85);
      const span = k => Math.max(...mid.map(v => v[k])) - Math.min(...mid.map(v => v[k]));
      if (!mid.length || span(1) <= 2 * span(2)) bad.push(key + ': sword is held flat-forward');
    }
    // The edge of a fighting axe is the point furthest out from its haft (prop-local x).
    if (a.weapon === 'axe') {
      let radius = 0, y = 0, z = 0;
      slotOf(P.R).forEach((indices, gi) => {
        const bind = geos[gi].attributes.bind;
        for (const i of indices) {
          const dy = bind.getY(i), dz = bind.getZ(i), r = Math.hypot(dy, dz);
          if (r > radius) { radius = r; y = dy / r; z = dz / r; }
        }
      });
      for (const clip of ['Stand', 'WalkArmed', 'RunArmed']) {
        const frames = A.clipOf(a.rig, clip).frames;
        for (let f = 0; f < frames; f++) {
          const m = A.boneOf(a.rig, clip, f, P.R);
          if (m[9] * y + m[10] * z >= 0.7) continue;
          bad.push(key + ': axe edge faces away from the front in ' + clip + ' at frame ' + f);
          break;
        }
      }
    }

    // A weapon's head points where it's used: the shaft from the grip toward the bulk of the weapon.
    const USE = { spear: [['Spear_Thrust', 'thrust', 0.85], ['Spear_Brace', 'brace-held', 0.5]], lance: [['Ride_Couch', 'lance-couched', 0.85]],
      sword: [['Sword_Slash', null, -1]], axe: [['Sword_Slash', null, -1]], crossbow: [['Crossbow_Span', 'shoot', 0.85]] };
    if (key === 'javelin') USE.spear = [['Javelin_Throw', 'release-javelin', 0.3]];
    for (const [clip, e, need] of USE[a.weapon] || []) {
      if (!A.clipOf(a.rig, clip) || !has(P.R)) continue;
      const t = e ? ev(clip, e) - (e === 'release-javelin' || e === 'shoot' ? 0.05 : 0) : A.clipOf(a.rig, clip).duration * 0.5, f = frameAt(clip, t);
      const grip = at(clip, f, P.R), w = posed(clip, f, P.R), head = unit(sub(mean(w), grip));
      if (need > -1 && head[2] < need) bad.push(`${key}: in ${clip}${e ? ` at '${e}'` : ''} the ${a.weapon}'s head points ${head.map(v => v.toFixed(2)).join(', ')}, not forward`);
      if (a.weapon === 'crossbow') {
        // the prod sits across the front of the stock, its tips swept back toward the shooter
        const along = v => dot(sub(v, grip), head), side = v => len(sub(sub(v, grip), head.map(x => x * along(v))));
        const tipAt = Math.max(...w.map(side)), tips = w.filter(v => side(v) > tipAt * 0.9), front = Math.max(...w.filter(v => side(v) < 0.05).map(along));
        const back = tips.reduce((t, v) => t + along(v), 0) / tips.length, mid = Math.max(...w.filter(v => side(v) > 0.06 && side(v) < tipAt * 0.5).map(along));
        if (back > mid - 0.02) bad.push(`${key}: the crossbow's prod has its tips ${(back - mid).toFixed(2)} m ahead of its middle: it's on backwards`);
        if (front - mid > 0.2 || mid < 0.25) bad.push(`${key}: the crossbow's prod sits ${mid.toFixed(2)} m along a stock reaching ${front.toFixed(2)} m: not at its front`);
        if (!has(P.CSTRING_A) || !has(P.CSTRING_B)) bad.push(`${key}: the crossbow's string isn't a prop of its own (skin.js PROP.CSTRING_A/B), so spanning doesn't draw it back`);
        else {
          const sp = ev('Crossbow_Span', 'string-spanned'), str = t => [...posed('Crossbow_Span', frameAt('Crossbow_Span', t), P.CSTRING_A), ...posed('Crossbow_Span', frameAt('Crossbow_Span', t), P.CSTRING_B)];
          // how far the string's middle is drawn from the line between its ends
          const drawn = t => { const s = str(t), e0 = s.reduce((b, v) => (v[1] > b[1] ? v : b)), e1 = s.reduce((b, v) => (len(sub(v, e0)) > len(sub(b, e0)) ? v : b)), u = unit(sub(e1, e0));
            return Math.max(...s.map(v => { const q = sub(v, e0); return len(sub(q, u.map(x => x * dot(q, u)))); })); };
          if (drawn(sp + 0.2) < 0.15) bad.push(`${key}: once spanned the crossbow's string isn't drawn back (it lies ${drawn(sp + 0.2).toFixed(2)} m deep)`);
          if (drawn(ev('Crossbow_Span', 'shoot') + 0.1) > 0.05) bad.push(`${key}: after the shot the crossbow's string stays drawn`);
        }
      }
    }

    // A spear runs beside the shield, never through it.
    if (has(P.R) && has(P.SHIELD) && (a.weapon === 'spear' || a.weapon === 'lance')) {
      for (const clip of a.horse ? ['Ride_Idle', 'Ride_Trot', 'Ride_Couch', 'Ride_Charge'] : ['Stand', 'WalkArmed', 'March_Upright', 'Spear_Thrust', 'Spear_Brace', 'Shield_Wall']) {
        const c = A.clipOf(a.rig, clip);
        if (!c) continue;
        let worst = null;
        for (let k = 0; k < 10; k++) {
          const f = Math.round(k * (c.frames - 1) / 9), sh = posed(clip, f, P.SHIELD), sp = posed(clip, f, P.R);
          if (!sh.length || !sp.length) continue;
          const { c: sc, axes: [, , n] } = axes(sh), rad = sh.map(v => { const q = sub(v, sc); return len(sub(q, n.map(e => e * dot(q, n)))); }).sort((x, y) => x - y)[Math.floor(sh.length * 0.9)];
          const { c: pc, axes: [x] } = axes(sp), ts = sp.map(v => dot(sub(v, pc), x)), lo = Math.min(...ts), hi = Math.max(...ts);
          for (let j = 0; j <= 60; j++) {
            const p = pc.map((e, i) => e + x[i] * (lo + (hi - lo) * j / 60)), q = sub(p, sc), h = dot(q, n), r = len(sub(q, n.map(e => e * h)));
            if (Math.abs(h) < 0.04 && r < rad * 0.85) { worst = Math.round(100 * f / (c.frames - 1)); break; }
          }
          if (worst != null) break;
        }
        if (worst != null) bad.push(`${key}: in ${clip} at ${worst}% the ${a.weapon}'s shaft passes through the shield`);
      }
    }

    // A villager's tools, each shown only in its own work, and shaped for it (in the hand's frame: x along the haft).
    if (a.weapon === 'tools') {
      // goods ride in a sack over the shoulder, only while carrying (townview.js draws no crate for a baked villager)
      if (!has(P.SACK)) bad.push(`${key}: no sack to carry goods in (prop SACK)`);
      else for (const clip of ['CarryWalk', 'CarryRun', 'Walk', 'Idle', 'Chop']) {
        const m = A.clipOf(a.rig, clip) && A.boneOf(a.rig, clip, 0, P.SACK), shown = m && Math.hypot(m[0], m[1], m[2]) > 0.01;
        if (shown !== clip.startsWith('Carry')) bad.push(`${key}: the sack is ${shown ? 'shown' : 'hidden'} in ${clip}`);
      }
      for (const [slot, clip, shape] of [['AXE', 'Chop', 'axe'], ['PICK', 'Pickaxe', 'pick'], ['HOE', 'Hoe', 'hoe'], ['HAMMER', 'Hammer', 'hammer'], ['SAW', 'Saw', 'saw']]) {
        if (!has(P[slot])) { bad.push(`${key}: no ${shape} (prop ${slot})`); continue; }
        for (const other of ['Chop', 'Pickaxe', 'Hoe', 'Hammer', 'Saw', 'Work', 'Walk', 'CarryWalk', 'Idle']) {
          const m = A.clipOf(a.rig, other) && A.boneOf(a.rig, other, 0, P[slot]), shown = m && Math.hypot(m[0], m[1], m[2], m[4], m[5], m[6]) > 0.01;
          if (shown !== (other === clip)) bad.push(`${key}: the ${shape} is ${shown ? 'shown' : 'hidden'} in ${other}`);
        }
        if (shape === 'hammer' || shape === 'saw') continue;   // (the pack's hammer and a saw: no head to measure)
        const vs = [];
        slotOf(P[slot]).forEach((l, gi) => { const b = geos[gi].attributes.bind; for (const i of l) vs.push([b.getX(i), b.getY(i), b.getZ(i)]); });
        const top = Math.max(...vs.map(v => v[0])), head = vs.filter(v => v[0] > top - 0.32 && Math.hypot(v[1], v[2]) > 0.03);
        // the head's reach to each side of the haft, along the way it juts most (a pick: both ways; a blade: one)
        let best = null;
        for (let k = 0; k < 72; k++) {
          const u = [0, Math.cos(k * Math.PI / 36), Math.sin(k * Math.PI / 36)], s = head.map(v => dot(v, u)), lo = -Math.min(0, ...s), hi = Math.max(0, ...s);
          if (!best || (shape === 'pick' ? lo + hi > best.lo + best.hi : hi > best.hi)) best = { lo, hi, u };
        }
        const near = Math.min(best.lo, best.hi), farSide = Math.max(best.lo, best.hi);
        // a pick's two arms taper to points; an axe's and a hoe's blade juts to one side only
        const pointy = () => [1, -1].every(sg => { const end = head.filter(v => sg * dot(v, best.u) > (sg > 0 ? best.hi : best.lo) - 0.04); return Math.max(...end.map(v => v[0])) - Math.min(...end.map(v => v[0])) < 0.05; });
        if (shape === 'pick' ? !(near > 0.12 && pointy()) : !(farSide > 0.1 && near < 0.4 * farSide))
          bad.push(`${key}: the ${shape}'s head reaches ${best.hi.toFixed(2)} and ${best.lo.toFixed(2)} m to either side of the haft: it doesn't read as ${shape === 'axe' ? 'an axe' : 'a ' + shape}`);
        // when it strikes, the edge (or point) leads the stroke; the hoe's blade is on the soil
        const hit = { Chop: 'axe-contact', Pickaxe: 'pick-contact', Hoe: 'pull-soil' }[clip], t = ev(clip, hit);
        if (t == null) { bad.push(`${key}: ${clip} has no '${hit}' event to check the ${shape} at`); continue; }
        const f = frameAt(clip, t), now = posed(clip, f, P[slot]), lead = best.hi >= best.lo ? best.u : best.u.map(e => -e);
        const tip = lead.map(e => e * farSide), m = A.boneOf(a.rig, clip, f, P[slot]);
        const edge = unit([0, 1, 2].map(i => m[i * 4 + 1] * tip[1] + m[i * 4 + 2] * tip[2]));
        if (shape === 'hoe') {
          const low = Math.min(...now.map(v => v[1]));
          if (low < -0.04 || low > 0.06) bad.push(`${key}: at '${hit}' the hoe's blade is ${low.toFixed(2)} m ${low < 0 ? 'under' : 'above'} the soil`);
        } else {
          // (a pick has a point each way, so either may lead)
          const swing = unit(sub(mean(now), mean(posed(clip, f - 2, P[slot])))), along = shape === 'pick' ? Math.abs(dot(edge, swing)) : dot(edge, swing);
          if (along < 0.8) bad.push(`${key}: at '${hit}' the ${shape}'s ${shape === 'pick' ? 'point' : 'edge'} is ${Math.round(Math.acos(Math.max(-1, Math.min(1, along))) * 180 / Math.PI)}° off the stroke`);
        }
      }
    }

    // Nothing slung on the body stands up above the head (spare javelins, arrows in a quiver). (Men only: a dog's
    // bones aren't a man's.)
    if (a.rig !== 'male' && a.rig !== 'female') continue;
    const rest = a.horse ? 'Ride_Idle' : 'Stand', top = [];
    geos.forEach(g => {
      const B = g.attributes.aBones, W = g.attributes.aWeights, l = [];
      for (let i = 0; i < B.count; i++) if (B.getX(i) < 24) l.push(i);
      const p = A.poseOf(g, a.rig, A.clipOf(a.rig, rest) ? rest : 'Idle', horseClip, 0, l);
      for (const i of l) top.push([p[i * 3 + 1], B.getX(i) === 7 && W.getX(i) > 0.5]);
    });
    const crown = Math.max(...top.filter(([, h]) => h).map(([y]) => y)), high = Math.max(...top.filter(([, h]) => !h).map(([y]) => y));
    if (high > crown + 0.05) bad.push(`${key}: something slung on the back stands ${(high - crown).toFixed(2)} m above the head`);
  }
  return bad;
}

// ---- how orders play out, in a battle of their own (nothing on the page is touched) ----

// An attack on the last few men of a regiment, split by a river: one stands on our bank by the
// water, two on the far bank. The attack goes for the man it can get at, not round by a ford
// for the regiment's middle in the water (creator, 2026-11-21: the men stood and never closed).
async function orderChecks() {
  group = 'Orders';
  await check('an attack on 3 men split by a river closes on the one this side within 40 s', async () => {
    const { Battle } = await import('./battle.js'), { makeRiver, carveRiver } = await import('./battlefield.js'), { makeHeight } = await import('./terrain.js');
    const river = makeRiver(5, { force: true }), b = new Battle(carveRiver(makeHeight(5), river), 5, { deploy: false });
    b.setRiver(river);
    const x0 = -35, n = 1 / Math.sqrt(1 + river.slope(x0) ** 2);
    const spot = (along, across) => ({ x: x0 + along - across * river.slope(x0) * n, z: river.zAt(x0) + across * n });
    const half = river.half, us = spot(-10, half + 55), them = spot(2, half + 2);
    const A = b.addRegiment(0, 'spear', us.x, us.z, Math.atan2(them.x - us.x, them.z - us.z));
    const E = b.addRegiment(1, 'spear', them.x, them.z, 0, { count: 3 });
    const where = [spot(0, half + 1.5), spot(2, -half - 2), spot(4, -half - 2)], men = E.soldiers.filter(o => !o.captain);
    const pin = () => men.forEach((o, i) => { if (o.alive) { o.x = where[i].x; o.z = where[i].z; } });
    pin();
    b.orderAttack([A], E);
    let closest = Infinity;
    for (let t = 0; t < 40 && men[0].alive; t += 0.05) {
      b.step(0.05); pin();
      for (const o of A.soldiers) if (live(o)) closest = Math.min(closest, Math.hypot(o.x - men[0].x, o.z - men[0].z));
    }
    return men[0].alive && closest > 4 ? [`after 40 s the nearest of ${A.name} is still ${Math.round(closest)} m from the man on their bank (heading for ${A.dest ? at(A.dest) : 'nowhere'}${A.via ? ', by ' + at(A.via) : ''})`] : [];
  });

  // A regiment sent at a much smaller band swarms it (battle.js swarmFoe): it wraps round the
  // band, rather than hold its slots while the few men nearest do the fighting (creator,
  // 2026-11-22: "only like 4 guys attacked"). Not a ball, though: no more than `crowd` (3) men go for one foe, so the
  // regiment closes round the band and keeps its ranks rather than converging on a point and popping out all at once
  // when it falls (creator, plane playtest, 2026-11-22), so half, not 70%, are close or striking at any time.
  await check('60 spears sent at 8 bandits swarm them: half close in or strike within 8 s, and the band breaks', async () => {
    const { Battle } = await import('./battle.js'), { makeHeight } = await import('./terrain.js');
    const out = [];
    for (const d of [15, 40]) {
      const b = new Battle(makeHeight(4), 4, { deploy: false });
      const A = b.addRegiment(0, 'spear', 0, d, Math.PI, { count: 60 }), E = b.addRegiment(1, 'bandit', 0, 0, 0, { count: 8 });
      b.orderAttack([A], E);
      const man = s => live(s) && !s.captain;
      let contact = null, best = 0, broke = null;
      for (let t = 0; t < 40 && broke === null; t += 0.05) {
        b.step(0.05);
        const es = E.soldiers.filter(man), ms = A.soldiers.filter(man);
        const near = s => es.some(e => Math.hypot(e.x - s.x, e.z - s.z) < 6);
        if (contact === null && ms.some(s => es.some(e => Math.hypot(e.x - s.x, e.z - s.z) < A.T.reach + 1))) contact = t;
        if (contact !== null && t - contact <= 8) best = Math.max(best, ms.filter(s => near(s) || b.time - (s.struckAt ?? -9) < 1.5).length / ms.length);
        if (E.routing || E.alive === 0) broke = t;
      }
      if (contact === null) { out.push(`from ${d} m the spears never reached the bandits in 40 s`); continue; }
      if (best < 0.5) out.push(`from ${d} m at most ${Math.round(best * 100)}% of the spears closed in on the bandits or struck within 8 s of the first blow`);
      if (broke === null || broke - contact > 15) out.push(`from ${d} m the bandits still stood ${Math.round(40 - contact)} s after the first blow`);
    }
    return out;
  });

  // ... and the whole regiment closes on a tougher small band: not a drip of men stepping one by
  // one into dead men's slots while the rest wait (creator, 2026-11-22: "they just ran up two at a
  // time after the last group got killed").
  // (Not 80%: with `crowd` men to a foe (F: two) not every one of 60 can be on a band of 12, so what is asked is that at
  // least as many as may be on them are close or striking, up to 60%: 24 of 60, 30 of 80.)
  await check('a regiment fighting a tougher small band has as many as may be on it close or striking while the band stands', async () => {
    const { Battle } = await import('./battle.js'), { makeHeight } = await import('./terrain.js');
    const out = [];
    for (const [key, n, foe, fn] of [['spear', 60, 'maa', 12], ['spear', 80, 'household', 15]]) {
      const b = new Battle(makeHeight(4), 4, { deploy: false });
      const need = Math.min(0.6, b.tuning.crowd * fn / n);
      const A = b.addRegiment(0, key, 0, 35, Math.PI, { count: n }), E = b.addRegiment(1, foe, 0, 0, 0, { count: fn });
      b.orderAttack([A], E); b.orderAttack([E], A);
      const man = s => live(s) && !s.captain;
      let contact = null, low = 1, at = 0;
      for (let t = 0; t < 60 && !E.routing && E.alive > 0 && !A.routing; t += 0.05) {
        b.step(0.05);
        const es = E.soldiers.filter(man), ms = A.soldiers.filter(man);
        if (contact === null && ms.some(s => es.some(e => Math.hypot(e.x - s.x, e.z - s.z) < A.T.reach + 1))) contact = t;
        if (contact === null || t - contact < 3) continue;
        const share = ms.filter(s => es.some(e => Math.hypot(e.x - s.x, e.z - s.z) < 6) || b.time - (s.struckAt ?? -9) < 1.5).length / ms.length;
        if (share < low) { low = share; at = t - contact; }
      }
      if (contact === null) out.push(`${n} ${key}s never reached ${fn} ${foe}`);
      else if (low < need) out.push(`${n} ${key}s against ${fn} ${foe}: only ${Math.round(low * 100)}% of them in the fight ${Math.round(at)} s after the first blow (${Math.round(need * 100)}% asked), the band still standing`);
    }
    return out;
  });

  // An attack on a routing foe is a chase by the whole regiment (battle.js swarmFoe): horse ride
  // the routers down; foot that can't catch them give up and say so; and village folk who have
  // thrown down their arms are let go, with the reason on the card (creator, 2026-11-22: "only two
  // guys chased when given the order").
  await check('an attack on routers is a chase by the whole regiment, given up when outrun; spared folk are let go', async () => {
    const { Battle } = await import('./battle.js'), { makeHeight } = await import('./terrain.js');
    const out = [], man = s => live(s) && !s.captain;
    const field = (key, n, foe, fn, d) => {
      const b = new Battle(makeHeight(4), 4, { deploy: false });
      const A = b.addRegiment(0, key, 0, d, Math.PI, { count: n }), E = b.addRegiment(1, foe, 0, 0, 0, { count: fn });
      b.startRout(E); b.orderAttack([A], E);
      return { b, A, E };
    };
    {
      const { b, A, E } = field('cav', 40, 'spear', 20, 30);
      let most = 0;
      for (let t = 0; t < 20; t += 0.05) {
        b.step(0.05);
        if (t < 5) { const es = E.soldiers.filter(man), ms = A.soldiers.filter(man); most = Math.max(most, ms.filter(s => s.target?.reg === E || es.some(e => Math.hypot(e.x - s.x, e.z - s.z) < 6)).length / ms.length); }
      }
      if (most < 0.7) out.push(`40 horse sent after 20 routing spearmen: at most ${Math.round(most * 100)}% of them went after the routers in 5 s`);
      if (E.alive > 10) out.push(`40 horse sent after 20 routing spearmen cut down only ${20 - E.alive} in 20 s`);
    }
    {
      const { b, A, E } = field('spear', 60, 'bandit', 15, 20);
      let said = null;
      for (let t = 0; t < 40 && said === null; t += 0.05) { b.step(0.05); if (A.targetReg !== E) said = b.doingLabel(A); }
      if (said === null) out.push('60 spearmen were still chasing 15 routing bandits, faster than them, 40 s on');
      else if (said !== "They've outrun us") out.push(`60 spearmen stopped chasing faster bandits with "${said}" on their card, not "They've outrun us"`);
    }
    {
      const { b, A } = field('spear', 60, 'folk', 20, 20);
      b.step(0.05);
      if (A.targetReg) out.push('an attack on routing village folk stands');
      else if (b.doingLabel(A) !== "They've thrown down their arms; we let them go") out.push(`an attack on routing village folk was dropped with "${b.doingLabel(A)}" on the card`);
    }
    return out;
  });

  // ... and against a line about as wide as its own, a regiment fights as a line: nobody leaves
  // his place to swarm (the rear ranks step into the gaps, as before).
  await check('60 spears against 60 spears fight as lines: nobody swarms', async () => {
    const { Battle } = await import('./battle.js'), { makeHeight } = await import('./terrain.js');
    const b = new Battle(makeHeight(4), 4, { deploy: false });
    const A = b.addRegiment(0, 'spear', 0, 30, Math.PI, { count: 60 }), E = b.addRegiment(1, 'spear', 0, 0, 0, { count: 60 });
    b.orderAttack([A], E); b.orderAttack([E], A);
    let swarmed = 0, fought = false;
    for (let t = 0; t < 20; t += 0.05) {
      b.step(0.05);
      swarmed = Math.max(swarmed, [...A.soldiers, ...E.soldiers].filter(s => live(s) && s.swarm).length);
      fought ||= A.engaged > 0;
    }
    if (!fought) return ['the two lines never came to blows, so nothing was tested'];
    return swarmed ? [`${swarmed} men left the line to swarm a line as wide as their own`] : [];
  });

  // Villagers who break are let go (battle.js spared): no man stays locked on one, no regiment
  // keeps an attack on them, and nobody is cut down after the rout.
  await check('routing village militia are let go: no man or regiment stays on them, none die after', async () => {
    const { Battle } = await import('./battle.js'), { makeHeight } = await import('./terrain.js');
    const b = new Battle(makeHeight(4), 4, { deploy: false });
    const F = b.addRegiment(1, 'folk', 0, 0, 0, { count: 30 }), A = b.addRegiment(0, 'knight', 0, 12, Math.PI, { count: 12 });
    b.orderAttack([A], F);
    for (let t = 0; t < 8 && !A.soldiers.some(s => s.target?.reg === F); t += 0.05) b.step(0.05);
    if (!A.soldiers.some(s => s.target?.reg === F)) return ['the knights never came to blows with the militia, so nothing was tested'];
    b.startRout(F);
    b.step(0.05);
    const out = [], left = F.alive;
    if (A.targetReg === F) out.push(`${A.name} keep their attack on the routing militia`);
    const locked = A.soldiers.filter(s => live(s) && s.target?.reg === F).length;
    if (locked) out.push(`${locked} of ${A.name} stay locked on routing militiamen`);
    b.orderAttack([A], F);
    for (let t = 0; t < 10; t += 0.05) b.step(0.05);
    if (A.targetReg === F) out.push(`${A.name}, sent at the routing militia, still go after them 10 s later`);
    if (F.alive < left) out.push(`${left - F.alive} militiamen cut down after they broke`);
    return out;
  });

  // Down to the militia against a much stronger enemy, they break and live (battle.js checkHeart);
  // beside a garrison still standing, or in a fair fight, they keep the usual morale.
  await check('militia left alone against twice their worth break within 5 s, not beside a garrison or in a fair fight', async () => {
    const { Battle } = await import('./battle.js'), { makeHeight } = await import('./terrain.js');
    const out = [];
    for (const [foe, n, breaks] of [['knight', 24, true], ['spear', 8, false]]) {
      const b = new Battle(makeHeight(6), 6, { deploy: false });
      const F = b.addRegiment(1, 'folk', 0, -80, 0, { count: 40 }), G = b.addRegiment(1, 'spear', 20, -80, 0, { count: 30 });
      b.addRegiment(0, foe, 0, 80, Math.PI, { count: n });
      for (let t = 0; t < 3; t += 0.05) b.step(0.05);
      if (F.routing) out.push(`the militia broke beside a standing garrison, against ${n} ${foe}s`);
      b.startRout(G);
      let at = null;
      for (let t = 0; t < 6 && at === null; t += 0.05) { b.step(0.05); if (F.routing) at = t; }
      if (breaks && at === null) out.push(`the militia, alone against ${n} ${foe}s, still stand 6 s after the garrison broke`);
      if (!breaks && at !== null) out.push(`the militia broke ${at.toFixed(1)} s after the garrison, in a fair fight against ${n} ${foe}s`);
    }
    return out;
  });

  // Regiments that join a fight late (reinforcements, a muster, a host's later regiments) are drawn, in a look
  // already on the field (its meshes grow: view.js grow) as in a new one.
  await check('every man of regiments that join mid-fight is drawn', async () => {
    const THREE = await import('three'), { Battle } = await import('./battle.js'), { makeHeight } = await import('./terrain.js'), { BattleView } = await import('./view.js');
    const b = new Battle(makeHeight(3), 3, { deploy: false }), scene = new THREE.Scene();
    b.addRegiment(0, 'spear', 0, 40, Math.PI, { count: 40 });
    const view = new BattleView(scene, b, b.heightAt, { keeps: false });
    view.update(new Set());
    for (let i = 0; i < 4; i++) b.addRegiment(0, i < 3 ? 'spear' : 'serjeant', (i - 1.5) * 30, 80, Math.PI, { count: 60 });
    b.step(0.05);
    view.update(new Set());
    const drawn = new Set(Object.values(view.meshes).flatMap(m => m.list)), out = [];
    for (const r of b.regs) { const n = r.soldiers.filter(s => live(s) && !drawn.has(s)).length; if (n) out.push(`${r.name}: ${n} of ${r.alive} men not drawn`); }
    return out;
  });

  // Men inside the enemy's walls (over the ladders) sent at a foe outside: they make for a gate,
  // throw it open from within and go out to him, rather than stand with "can't find a way"
  // (QC, 2026-11-21: a storm of Aldbury Abbey).
  await check('men inside enemy walls sent at a foe outside throw a gate open within 60 s, unwarned', async () => {
    const { Battle } = await import('./battle.js'), { buildFort } = await import('./walls.js'), { makeHeight } = await import('./terrain.js');
    const b = new Battle(makeHeight(3), 3, { deploy: false });
    buildFort(b.walls, 1, 0, -120, 44, { material: 'stone', sides: 6, gateAngle: 0 });
    const A = b.addRegiment(0, 'sword', 4, -116, 0), E = b.addRegiment(1, 'maa', 0, -200, 0);
    E.hold = true;
    const said = [], warn = console.warn;
    console.warn = (...a) => { said.push(a.join(' ')); };
    try {
      b.step(0.05);
      b.orderAttack([A], E);
      for (let t = 0; t < 60 && !b.walls.pieces.some(p => p.forced); t += 0.05) b.step(0.05);
    } finally { console.warn = warn; }
    const out = [];
    if (said.length) out.push(`warned: ${said[0]}`);
    if (!b.walls.pieces.some(p => p.forced)) out.push(`no gate thrown open in 60 s: ${A.name} at ${at({ x: A.cx, z: A.cz })}, heading for ${A.dest ? at(A.dest) : 'nowhere'}, after ${A.after?.name || 'nobody'}`);
    return out;
  });
}

// ---- the page as a whole ----

function pageChecks() {
  group = 'Page';
  const failed = [...failedLoads, ...performance.getEntriesByType('resource').filter(e => e.responseStatus >= 400 && !unpainted(e.name)).map(e => `${e.responseStatus} ${e.name.replace(location.origin, '')}`)];
  results.push({ group, name: 'no console errors', status: errors.length ? 'fail' : 'pass', detail: sample(errors, 8) });
  results.push({ group, name: 'every file loaded', status: failed.length ? 'fail' : 'pass', detail: sample([...new Set(failed)], 8) });
  // small windows shrink the panels (style.css): the top bar must still fit without scrolling
  const top = document.getElementById('top'), wide = top && top.offsetParent ? top.scrollWidth - top.clientWidth : 0;
  // a hidden or background tab lays nothing out (the bar or the window measures 0 wide): that can't be measured, so it warns rather than fails
  const blind = top && top.offsetParent && (document.hidden || !top.clientWidth || !innerWidth);
  results.push({ group, name: 'the top bar fits the window', status: blind ? 'warn' : wide > 1 ? 'fail' : 'pass', detail: blind ? ["can't measure: page hidden"] : wide > 1 ? [`${wide}px of it scrolls out of sight at ${innerWidth}×${innerHeight}`] : [] });
  // March out: rewritten each frame, its words were new ones between press and release, and the click never fired.
  const march = document.getElementById('march'), label = window.game?.marchLabel;
  if (march && label) {
    const was = march.dataset.n;
    label(2);
    const first = march.firstChild;
    label(2);
    const kept = march.firstChild === first;
    label(+(was || 0));
    results.push({ group, name: 'March out keeps its words from one frame to the next, so a click on them is never lost', status: kept ? 'pass' : 'fail', detail: kept ? [] : ['the button was rewritten though nothing changed'] });
  }
  // GENRE_BASICS: a greyed button says why. A choice box that doesn't fails; elsewhere it warns for now.
  const mute = [...document.querySelectorAll('button:disabled')].filter(b => b.offsetParent && !b.title && !b.dataset.why && !b.closest('[title]') && b.textContent.trim())
    .map(b => `${b.closest('[id]')?.id || 'page'}: "${b.textContent.trim().slice(0, 40)}"`);
  const boxed = mute.filter(m => m.startsWith('prompt:'));
  results.push({ group, name: 'greyed buttons say why', status: boxed.length ? 'fail' : mute.length ? 'warn' : 'pass', detail: sample(boxed.length ? boxed : mute, 8) });
}

// ---- the game menu (ui/menu.js) ----

// It opens and shuts again (the game back as it was), and Quit asks only when something would be
// lost: stub hosts stand in for the campaign's save state so each case can be tried.
async function menuChecks() {
  const { menu } = await import('./ui/menu.js');
  group = 'Menu';
  await check('a menu button is on screen', () => {
    const b = document.getElementById('menu-btn');
    if (!b) return ['no #menu-btn'];
    const cs = getComputedStyle(b);
    if (cs.display === 'none' || cs.visibility === 'hidden') return [`it is ${cs.display === 'none' ? 'display: none' : 'hidden'}`];
    // A hidden pane (a 0px window) lays nothing out: the button is there and drawn, the rest can't be measured.
    if (!innerWidth || !innerHeight || document.hidden && !b.getClientRects().length) return { warn: ["can't measure: the window has no size"] };
    const r = b.getBoundingClientRect();
    if (!r.width || r.left < -1 || r.right > innerWidth + 1) return [`it sits at ${Math.round(r.left)}–${Math.round(r.right)} in a ${innerWidth}px window`];
    return r.width < 18 || r.height < 20 ? [`${Math.round(r.width)}×${Math.round(r.height)}px is too small to touch`] : [];
  });
  await check('the menu opens, pauses the game and shuts, leaving it as it was', () => {
    const real = menu.host, was = real.pause?.get(), out = [];
    menu.open();
    const veil = document.getElementById('menu-veil');
    if (!menu.isOpen || !veil?.classList.contains('open') || !document.getElementById('gm-resume')) out.push("it didn't open with Resume in it");
    if (real.pause && real.pause.get() !== true) out.push("it didn't pause the game");
    const quit = document.getElementById('gm-quit');
    if (!quit) out.push('no Leave to the title');
    if (!document.getElementById('gm-help')) out.push('no How to play');
    if (real.save && !(document.getElementById('gm-save') && document.getElementById('gm-load'))) out.push('no Save or no Load');
    if (real.save?.ironman && !document.getElementById('gm-save')?.disabled) out.push('Save offered in ironman');
    menu.close();
    if (menu.isOpen || veil.classList.contains('open')) out.push("it didn't shut");
    if (real.pause && real.pause.get() !== was) out.push(`the game was ${was ? 'paused' : 'running'} and is now ${real.pause.get() ? 'paused' : 'running'}`);
    return out;
  });
  await check('Quit asks only when something would be lost, and says what', () => {
    const real = menu.host, out = [];
    const sv = o => ({ ironman: false, test: false, can: () => ({ ok: true }), run: () => ({ ok: true }), unsaved: () => false, last: () => Date.now() - 180000, fight: () => null, over: () => false, ...o });
    const ask = (what, o, want, find) => {
      menu.use({ ...real, save: sv(o) });
      const p = menu.plan();
      if (want === null ? p !== null : !p || (find && !find.test(p.text))) out.push(`${what}: ${p ? `"${p.text}"` : 'no question'}, wanted ${want === null ? 'none' : find}`);
      return p;
    };
    try {
      menu.use({ ...real, save: undefined });
      if (menu.plan() !== null) out.push('a page with nothing to save asks');
      ask('nothing unsaved', {}, null);
      ask('unsaved progress', { unsaved: () => true }, 1, /Progress since your last save \(3 min ago\) will be lost/);
      ask('never saved', { unsaved: () => true, last: () => null }, 1, /not been saved yet/);
      ask('ironman', { ironman: true, unsaved: () => true }, null);
      ask('the campaign is over', { unsaved: () => true, over: () => true }, null);
      const f = ask('a battle in progress', { fight: () => 'battle', unsaved: () => true, can: () => ({ ok: false, reason: 'Finish the fight first' }) }, 1, /battle in progress will be lost.*Progress since your last save/);
      if (f?.canSave) out.push('a battle offers Save and quit');
      const f2 = ask('a battle with nothing unsaved', { fight: () => 'battle' }, 1, /battle in progress will be lost/);
      if (f2 && /Progress since/.test(f2.text)) out.push('a battle with nothing unsaved also talks of lost progress');
      ask('a battle in ironman', { ironman: true, fight: () => 'battle' }, 1, /battle in progress will be lost/);
      const b = ask('a village fought over', { unsaved: () => true, can: () => ({ ok: false, reason: 'A village is being fought over' }) }, 1, /can't be saved right now: a village is being fought over/);
      if (b?.canSave) out.push("Save and quit is offered when saving isn't possible");
    } finally { menu.use(real); }
    return out;
  });
  await check('a closed tab asks too, when something would be lost', () => {
    const real = menu.host, out = [];
    const sv = o => ({ ironman: false, test: false, can: () => ({ ok: true }), run: () => ({ ok: true }), unsaved: () => false, last: () => null, fight: () => null, over: () => false, ...o });
    try {
      menu.use({ ...real, save: sv({ unsaved: () => true }) });
      if (!menu.warnsOnUnload()) out.push('no warning with unsaved progress');
      menu.use({ ...real, save: sv({}) });
      if (menu.warnsOnUnload()) out.push('a warning with nothing to lose');
      menu.use({ ...real, save: sv({ unsaved: () => true, test: true }) });
      if (menu.warnsOnUnload()) out.push('a warning in a test campaign');
      menu.use({ ...real, save: sv({ ironman: true, unsaved: () => true }) });
      if (menu.warnsOnUnload()) out.push('a warning in ironman');
    } finally { menu.use(real); }
    return out;
  });
  // Ironman loses nothing on the way out (creator, 2026-11-23: Quit dropped up to 45 s): it saves on Quit
  // and when the page is left, whenever saving is allowed; in a fight it asks and writes nothing.
  await check('ironman saves on the way out, on Quit and a closed tab, but never in a battle', () => {
    const real = menu.host, out = [];
    let saves = 0, ok = true, over = false;
    const sv = { ironman: true, test: true, can: () => ok ? { ok: true } : { ok: false, reason: 'A village is being fought over' }, run: () => { saves++; return { ok: false, reason: 'Held for the check' }; },
      unsaved: () => true, last: () => Date.now() - 30000, fight: () => null, over: () => over };
    const left = () => { saves = 0; dispatchEvent(new PageTransitionEvent('pagehide')); return saves; };
    const warn = console.warn;
    console.warn = () => {};   // the held save says it wasn't saved
    try {
      menu.use({ ...real, save: sv });
      if (left() !== 1) out.push(`leaving the page saved ${saves} times, not once`);
      // Quit saves first; a save that fails is said, not walked past (this one is held so the page stays)
      menu.open(); saves = 0; document.getElementById('gm-quit').click();
      if (saves !== 1) out.push(`Quit saved ${saves} times, not once`);
      if (!/couldn't be saved: held for the check/.test(document.querySelector('#gamemenu .gm-text')?.textContent || '')) out.push('a failed save on Quit was not said');
      menu.close();
      ok = false;
      if (left() !== 0) out.push('leaving during a fight wrote the campaign');
      const p = menu.plan();
      if (!p || !/will be lost.*can't be saved right now/.test(p.text) || p.canSave) out.push(`leaving during a village fight: ${p ? `"${p.text}"` : 'no question'}`);
      sv.test = false;
      if (!menu.warnsOnUnload()) out.push('closing the tab during a village fight does not warn');
      ok = true; over = true;
      if (left() !== 0) out.push('a finished campaign was written on leaving');
      over = false; sv.ironman = false;
      if (left() !== 0) out.push('a campaign that is not ironman was saved on leaving');
    } finally { console.warn = warn; menu.close(); menu.use(real); }
    return out;
  });
  // Walls: the one shared Defences panel is in the page with all its tools whenever a village of yours is on screen
  // (it was lost with the old build bar when a second village was entered, and the Walls tab came up empty).
  const bar = document.getElementById('build');
  if (bar && bar.getClientRects().length && !document.body.classList.contains('readonly')) await check('the Walls tab holds its tools', () => {
    const panels = document.querySelectorAll('#defences'), tools = document.querySelectorAll('#defences [data-tool]').length;
    if (panels.length !== 1) return [`${panels.length} Defences panels in the page`];
    if (tools < 5) return [`${tools} wall tools in it, not 5`];
    return bar.querySelector('[data-tab="Walls"]') ? [] : ['no Walls tab'];
  });
  const sv = window.game?.world && menu.host.save;
  if (sv) await check("the campaign's unsaved state follows the menu's question", async () => {
    const { unsaved } = await import('./world/save.js');
    const want = sv.fight() || (!sv.over() && (!sv.ironman || !sv.can().ok) && unsaved(window.game.world));
    return !!menu.plan() === !!want ? [] : [`plan() says ${menu.plan() ? 'ask' : 'no question'}, the campaign says ${want ? 'unsaved' : 'clean'}`];
  });
}

// ---- houses sworn to you ----

// A house that has bent the knee lights the map and can be looked round like a knight's village, and the
// Realm screen lists it (world.sworn / overseer, realmscreen houseVassals).
async function houseChecks(w) {
  const { FACTIONS } = await import('./world/world.js');
  const sworn = FACTIONS.filter(h => w.sworn(h.index));
  group = 'Sworn houses';
  await check('a sworn house lights its places and its armies', () => {
    if (!sworn.length) return null;
    const out = [];
    for (const h of sworn) {
      const dark = w.pois.filter(p => p.owner === h.index && !p.visible).map(p => p.name);
      if (dark.length) out.push(`${h.name}: ${dark.length} of its places are in the fog (${dark.slice(0, 3).join(', ')})`);
      const hidden = w.armies.filter(a => a.side === h.index && !a.gone && !a.visible).length;
      if (hidden) out.push(`${h.name}: ${hidden} of its armies are out of sight`);
    }
    return out;
  });
  await check("a sworn house's places can be looked round, and are not yours to run", () => {
    if (!sworn.length) return null;
    const out = [];
    for (const h of sworn) for (const p of w.pois.filter(q => q.owner === h.index && q.eco && !q.town)) if (w.overseer(p)?.index !== h.index) out.push(`${p.name} (${h.name}) can't be looked round`);
    for (const p of w.pois.filter(q => q.owner !== 0 && q.eco && !q.town && !sworn.some(h => h.index === q.owner))) if (w.overseer(p)) out.push(`${p.name} can be looked round though its owner is not sworn to you`);
    return sample(out, 6);
  });
  await check('the Realm screen lists each sworn house with its terms and a way in', async () => {
    if (!sworn.length) return null;
    const { RealmScreen } = await import('./realmscreen.js');
    const html = Object.assign(Object.create(RealmScreen.prototype), { w, folds: new Set() }).houseVassals();
    const out = [];
    for (const h of sworn) {
      if (!html.includes(h.name)) out.push(`${h.name} is not listed`);
      const p = w.pois.find(q => q.owner === h.index && q.eco && !q.town);
      if (p && !html.includes(`data-act="visit:${p.id}"`)) out.push(`no Look round for ${p.name}`);
    }
    if (!/gold a minute/.test(html)) out.push('the terms are not stated');
    return out;
  });
  await check('a village of yours can be given to a sworn house, and to no other', async () => {
    const mine = w.pois.filter(p => p.owner === 0 && p.town && p !== w.home && w.canGrant(p).ok);
    const loose = FACTIONS.find(h => h.index && !h.bandit && !h.invader && !w.sworn(h.index));
    const out = [];
    if (loose && mine[0] && w.canGrantTo(mine[0], loose.index).ok) out.push(`${loose.name} is not sworn, and can be given ${mine[0].name}`);
    if (!sworn.length || !mine.length) return out.length ? out : null;
    const { RealmScreen } = await import('./realmscreen.js');
    const html = Object.assign(Object.create(RealmScreen.prototype), { w, folds: new Set(sworn.map(h => `give:${h.index}`)) }).houseVassals();
    for (const h of sworn) {
      if (!w.canGrantTo(mine[0], h.index).ok) out.push(`${h.name} is sworn but cannot be given ${mine[0].name}: ${w.canGrantTo(mine[0], h.index).why}`);
      if (!html.includes(`data-act="hg:${mine[0].id}:${h.index}"`)) out.push(`the Realm screen offers no way to give ${mine[0].name} to ${h.name}`);
    }
    return out;
  });
}

// Saves that cannot be lost (world/saveslots.js): tried on a stand-in browser store, so the real one is untouched.
async function slotChecks(w) {
  const S = await import('./world/saveslots.js');
  group = 'Saves that cannot be lost';
  const fake = (limit = Infinity) => { const m = new Map(); return { m, getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { const used = [...m].reduce((n, [a, b]) => n + (a === k ? 0 : b.length), 0); if (used + v.length > limit) throw new Error('quota'); m.set(k, v); }, removeItem: k => m.delete(k) }; };
  const save = (id, time, at, o = {}) => JSON.stringify({ version: S.VERSION, id, seed: 1, savedAt: at, world: { time, options: o }, pois: [] });
  const MIN = 60000, T0 = 1e12;
  const times = st => S.listSaves(st).map(s => `${s.key.replace('rts.campaign.', '')}@${s.info.time}`);
  await check('a new campaign puts the old one on the shelf, and a different one after it', () => {
    const st = fake(), out = [];
    S.store(save('a', 100, T0), { storage: st }); S.store(save('b', 5, T0 + MIN), { storage: st });
    if (!st.m.get(S.SHELF[0])?.includes('"id":"a"')) out.push(`campaign a is not on the shelf: ${times(st)}`);
    S.store(save('c', 5, T0 + 2 * MIN), { storage: st });
    if (!st.m.get(S.SHELF[0])?.includes('"id":"b"') || !st.m.get(S.SHELF[1])?.includes('"id":"a"')) out.push(`the shelf does not hold b then a: ${times(st)}`);
    if (!st.m.get(S.KEY).includes('"id":"c"')) out.push('the new campaign is not the current one');
    return out;
  });
  await check('backups: three of them, each at least ten minutes older than the last, current untouched', () => {
    const st = fake(), out = [];
    for (let i = 0; i < 40; i++) S.store(save('a', i * 120, T0 + i * 2 * MIN), { storage: st });   // 80 minutes of saves every 2
    const b = S.BACKUPS.map(k => st.m.get(k)).filter(Boolean).map(r => JSON.parse(r).savedAt);
    if (b.length !== 3) out.push(`${b.length} backups, not 3`);
    for (let i = 1; i < b.length; i++) if (b[i - 1] - b[i] < 10 * MIN) out.push(`backup ${i} and ${i + 1} are only ${(b[i - 1] - b[i]) / MIN} min apart`);
    if (JSON.parse(st.m.get(S.KEY)).savedAt !== T0 + 39 * 2 * MIN) out.push('the current save is not the latest');
    if (st.m.has(S.SHELF[0])) out.push('the same campaign went on the shelf');
    return out;
  });
  await check('a damaged save is shelved, never written over', () => {
    const st = fake(); st.setItem(S.KEY, '{broken'); S.store(save('a', 1, T0), { storage: st });
    return st.m.get(S.SHELF[0]) === '{broken' ? [] : ['the damaged data is gone'];
  });
  await check('ironman keeps no copies of itself', () => {
    const st = fake(); for (let i = 0; i < 12; i++) S.store(save('i', i, T0 + i * 11 * MIN, { ironman: true }), { storage: st });
    return S.BACKUPS.some(k => st.m.has(k)) ? ['an ironman campaign has backups'] : [];
  });
  await check('restoring and importing keep what they replace, even an older save of the same campaign', () => {
    const st = fake(), out = [];
    S.store(save('a', 600, T0 + 20 * MIN), { storage: st });
    S.store(save('a', 700, T0 + 22 * MIN), { storage: st }); S.store(save('a', 800, T0 + 40 * MIN), { storage: st });
    const older = st.m.get(S.BACKUPS[0]);
    const r = S.restore(S.BACKUPS[0], st);
    if (!r.ok) out.push(`restore failed: ${r.reason}`);
    if (JSON.parse(st.m.get(S.KEY)).world.time !== JSON.parse(older).world.time) out.push('the restored save is not current');
    if (!S.listSaves(st).some(s => s.key !== S.KEY && s.info.time === 800)) out.push('the save it replaced (800) is nowhere');
    const imp = S.importText(save('z', 9, T0 + 50 * MIN), st);
    if (!imp.ok) out.push(`import failed: ${imp.reason}`);
    if (!S.listSaves(st).some(s => s.key !== S.KEY && s.info.id === 'a')) out.push('importing lost the campaign it replaced');
    return out;
  });
  await check('a full browser lets go of the oldest copies and keeps the current save', () => {
    const one = save('a', 1, T0).length, st = fake(one * 3 + 10), out = [];
    for (let i = 0; i < 6; i++) S.store(save('a', i, T0 + i * 11 * MIN), { storage: st });
    if (JSON.parse(st.m.get(S.KEY) || '{}').world?.time !== 5) out.push('the newest save was not kept');
    return out;
  });
  await check('a file that is not a save, a newer save and a test campaign are refused', () => {
    const st = fake(), out = [];
    for (const [what, text] of [['junk', 'hello'], ['a different JSON', '{"a":1}'], ['too big', 'x'.repeat(S.MAX_IMPORT + 1)], ['newer', save('n', 1, T0).replace(`"version":${S.VERSION}`, '"version":99')], ['a test campaign', save('t', 1, T0, { test: true })]])
      if (S.importText(text, st).ok) out.push(`${what} was accepted`);
    if (st.m.size) out.push('a refused file left something in the store');
    return out;
  });
  await check('a save from an earlier build still loads (tools/fixtures/save-v1.json)', async () => {
    const text = await fetch(new URL('../tools/fixtures/save-v1.json', import.meta.url)).then(r => r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))).catch(e => ({ err: e.message }));
    if (text.err) return { warn: [`fixture not fetched (${text.err})`] };
    const i = S.inspect(text);
    if (i.status !== 'ok' && i.status !== 'old') return [`the fixture reads as ${i.status}: ${i.reason}`];
    const data = S.migrate(JSON.parse(text));
    const frame = document.createElement('iframe');
    frame.style.display = 'none';
    const map = document.querySelector('script[type="importmap"]')?.outerHTML || '';
    frame.srcdoc = `<!doctype html><base href="${location.href}">${map}`;
    document.body.appendChild(frame);
    try {
      await new Promise(r => { frame.onload = r; });
      const url = new URL('world/save.js', import.meta.url).href;
      const SV = await frame.contentWindow.eval(`import(${JSON.stringify(url)})`);
      const hooks = new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : () => null) });
      const w2 = SV.loadGame(frame.contentWindow.JSON.parse(JSON.stringify(data)), hooks);
      return w2.pois.length === data.pois.length ? [] : [`${w2.pois.length} places after loading, ${data.pois.length} in the file`];
    } catch (e) { return [`it would not load: ${e.message}`]; } finally { frame.remove(); }
  });
  await check('the save in this browser can be opened', () => {
    if (w.options?.test) return null;
    let raw = null; try { raw = localStorage.getItem(S.KEY); } catch { return null; }
    if (!raw) return null;
    const i = S.inspect(raw);
    return i.status === 'ok' || i.status === 'old' ? [] : [`the current save reads as ${i.status}: ${i.reason}`];
  });
}

// The interface's chimes stay few (the creator, 2026-11-24: "max 5", after some 30 of the same chime
// in a row): news and new things sound at most five times in any minute, and an introduction that
// hides and shows again chimes only the first time.
async function chimeChecks() {
  group = 'Sound';
  await check('chimes: at most five in any minute, then one again once the oldest is a minute old', async () => {
    const { chimeRoom } = await import('./audio.js'), times = [], out = [];
    const rang = [];
    for (let i = 0; i < 30; i++) rang.push(chimeRoom(times, 100 + i * 1.2));   // 30 lines of news, 1.2 s apart
    const n = rang.filter(Boolean).length;
    if (n !== 5) out.push(`${n} of 30 chimes in 36 s sounded, not 5`);
    if (!chimeRoom(times, 161)) out.push('no chime a minute after the first');
    return out;
  });
  await check('chimes: a new thing\'s introduction chimes once, however often it hides and shows', async () => {
    const src = (await (await fetch(new URL('./ui/news.js', import.meta.url))).text());
    return /if \(!chimed\.has\(key\)\) \{ chimed\.add\(key\); dispatchEvent\(new Event\('ui-unlock'\)\)/.test(src) ? [] : ['news.js raises ui-unlock every time the line shows again'];
  });
}

// When something breaks, the player is told and can pass it on (ui/oops.js); the menu has a Controls screen and a build stamp.
async function oopsChecks() {
  const { menu } = await import('./ui/menu.js');
  const { BUILD } = await import('./version.js');
  group = 'Errors, support and controls';
  await check('an error report names the build, the page, the campaign and the errors', () => {
    const o = window.oops;
    if (!o) return ['ui/oops.js is not loaded on this page'];
    const text = o.details();
    const out = [];
    for (const want of ['Build:', 'Page:', 'Browser:', 'Campaign:', 'Last save:', 'Errors']) if (!text.includes(want)) out.push(`the report has no "${want}" line`);
    if (!text.includes(BUILD.sha)) out.push('the build stamp is not in it');
    return out;
  });
  await check('a failure puts up a banner with Copy, Reload and Dismiss, and Dismiss takes it away', () => {
    const o = window.oops;
    if (!o) return null;
    const before = o.errors.length;
    o.show('checks(): a made-up error to see the banner');
    const b = document.getElementById('oops'), out = [];
    if (!b) return ['no banner after an error'];
    for (const word of ['Copy details', 'Reload', 'Dismiss']) if (!b.textContent.includes(word)) out.push(`the banner lacks "${word}"`);
    [...b.querySelectorAll('button')].find(x => /Dismiss/.test(x.textContent))?.click();
    o.errors.length = before;
    if (document.getElementById('oops')) out.push('Dismiss did not remove it');
    return out;
  });
  await check('this browser meets what the game needs (modules, import maps, WebGL 2)', () => (window.oops?.supportProblem().map(l => `missing: ${l}`) || null));
  await check('the menu has How to play in four tabs, every key on the last, and the build stamp', () => {
    const out = [];
    const wasOpen = menu.isOpen;
    menu.open();
    document.getElementById('gm-help')?.click();
    const tabs = [...document.querySelectorAll('#gamemenu [data-ht]')];
    if (tabs.map(b => b.textContent).join(', ') !== 'The village, War, Your realm, Keys') out.push(`the tabs are: ${tabs.map(b => b.textContent).join(', ')}`);
    document.querySelector('#gamemenu [data-ht="keys"]')?.click();
    const t = document.getElementById('gamemenu').textContent;
    for (const want of ['Space', 'Esc']) if (!t.includes(want)) out.push(`Keys does not mention ${want}`);
    if (!/build /i.test(t)) out.push('no build line');
    document.getElementById('gm-back')?.click();
    if (menu.view !== 'main') out.push('Close does not return to the menu');
    if (!wasOpen) menu.close();
    return out;
  });
  await check('the menu has sliders for sound and music, and the picture setting', () => {
    const out = [], wasOpen = menu.isOpen;
    menu.open();
    const card = document.getElementById('gamemenu');
    for (const k of ['sfx', 'music']) if (!card.querySelector(`input[type=range][data-k="${k}"]`)) out.push(`no slider for ${k}`);
    if (card.querySelectorAll('#picture button').length !== 3) out.push('no picture setting');
    if (!wasOpen) menu.close();
    return out;
  });
}

// The first hour: what a new player is shown (campaign.js goalNudge, marchButtons; the Start here card).
async function firstHourChecks(w) {
  const g = window.game;
  group = 'First hour';
  await check('any place has a March button for your nearest army: your own, one seen and one never explored', () => {
    if (!g?.marchButtons || g.mode !== 'world') return null;
    // (an army that can be sent there, as the buttons count them: not retreating, nor a column, nor already waiting there)
    const mineFor = p => w.armies.some(a => a.side === 0 && !a.gone && !a.wagon && !a.escort && !a.musterFor && !a.parted && a.units && !a.retreating && !(a.at === p && !a.path.length && !w.canAttack(0, p)));
    const out = [];
    const seen = w.pois.find(p => p.seen && p.owner !== 0), unseen = w.pois.find(p => !p.seen);
    // (your own: one with no army of yours standing in it)
    const own = w.pois.find(p => p.owner === 0 && !w.overseer(p) && !w.armies.some(a => a.side === 0 && !a.gone && a.at === p && !a.path.length));
    for (const p of [own, seen, unseen].filter(Boolean)) {
      const html = g.marchButtons(p);
      if (mineFor(p) && !/data-act="march:/.test(html)) out.push(`${p.name} offers no March button though you have an army`);
      if (!mineFor(p) && /data-act="march:/.test(html)) out.push(`${p.name}: a March button with no army to send`);
    }
    if (unseen && /Attack with/.test(g.marchButtons(unseen))) out.push(`the button at ${unseen.name}, never explored, tells whether it is hostile`);
    return out.length || own || seen || unseen ? out : null;
  });
  await check('on the first goals, something on screen glows', async () => {
    if (g?.mode !== 'world' || w.goals > 1 || w.part === 2 || !w.home?.town) return null;
    await new Promise(r => setTimeout(r, 300));
    return document.querySelector('.goal-pulse') ? [] : ['the next step (go to Ashford, then build) shows no glow'];
  });
  await check('the Start here card is shut once you have played, and the help can always be opened', () => {
    const card = document.getElementById('starthere');
    if (!card) return null;
    const out = [];
    let started = null; try { started = localStorage.getItem('rts.started'); } catch { return null; }
    if (card.classList.contains('open') && started && !w.options?.test) out.push('the Start here card is open in a browser that has already started a campaign');
    if (!window.gameMenu) out.push('no menu to open How to play from');
    return out;
  });
}

// The season in the top bar, and a herald at each turn of it (ui/seasonring.js, world.js seasonStep).
async function seasonChecks(w) {
  const { seasonOf, leftText, updateSeasonRing } = await import('./ui/seasonring.js');
  const { World, SEASON_NEWS } = await import('./world/world.js');
  group = 'Seasons';
  await check('a new game opens with no snow or frost, and later springs thaw', async () => {
    const { yearAt, YEAR } = await import('./look.js');
    const out = [];
    for (const t of [0, 1, 10, 39, 100, 149, 200, 299]) {
      const y = yearAt(t);
      if (y.snow > 0) out.push(`first spring, ${t}s: snow ${y.snow.toFixed(2)} lies`);
      if (y.frost > 0.001) out.push(`first spring, ${t}s: the ground is frosted (${y.frost.toFixed(2)})`);
    }
    if (yearAt(YEAR - 1).snow < 0.99) out.push('no snow at the end of the first winter');
    if (yearAt(YEAR + 1).snow < 0.9) out.push('the second spring starts without the winter\'s snow');
    if (yearAt(YEAR + 41).snow > 0.001) out.push('the second spring has not thawed after 40 s');
    if (yearAt(0).step === yearAt(YEAR).step) out.push('a new game and a later spring share a step, so trees would not repaint');
    return out;
  });
  await check('the seasons turn every five minutes: spring, summer, autumn, winter, spring', () => {
    const out = [], at = (t, name, left) => { const s = seasonOf(t); if (s.name !== name) out.push(`at ${t}s it is ${s.name}, not ${name}`); if (left !== undefined && Math.round(s.left) !== left) out.push(`at ${t}s ${Math.round(s.left)}s are left, not ${left}`); };
    at(0, 'Spring', 300); at(299, 'Spring', 1); at(300, 'Summer', 300); at(599, 'Summer'); at(600, 'Autumn'); at(899, 'Autumn'); at(900, 'Winter'); at(1199, 'Winter'); at(1200, 'Spring'); at(1500, 'Summer');
    if (!/^2 min left, then autumn$/.test(leftText(seasonOf(600 - 120)))) out.push(`hover text reads "${leftText(seasonOf(480))}"`);
    if (!/^under a minute left/.test(leftText(seasonOf(580)))) out.push('the last minute is not "under a minute left"');
    return out;
  });
  await check('the clock has a season ring that names the season and the time left', () => {
    const g = window.game;
    if (!g || g.mode !== 'world') return null;
    // (Frames draw the ring; a hidden pane has none, so draw it as a frame would, for the world's time now.)
    const clock = document.getElementById('clock'), out = [];
    if (!clock) return ['no clock'];
    updateSeasonRing(clock, w.time);
    const el = document.getElementById('seasonring');
    if (!el) return ['no season ring beside the clock'];
    const name = ['Spring', 'Summer', 'Autumn', 'Winter'][w.season];
    if (!el.title.startsWith(`${name}:`) || !/left/.test(el.title)) out.push(`the ring says "${el.title}" in ${name}`);
    if (el.querySelectorAll('[data-q]').length !== 4) out.push('the ring is not four quarters');
    return out;
  });
  await check('a herald marks the turn into spring, summer and autumn, and winter, once each, never at the start of a game or a load', () => {
    const told = [], fake = (part = 1) => ({ time: 0, part, pois: [], options: {}, hooks: { herald: m => told.push(m) }, get season() { return Math.floor((this.time % 1200) / 300); }, seasonStep: World.prototype.seasonStep });
    const out = [], step = (f, t) => { f.time = t; f.seasonStep(); };
    const f = fake();
    step(f, 10); if (told.length) out.push('announced a season at the start');
    step(f, 20); step(f, 299); if (told.length) out.push('announced within a season');
    step(f, 300); if (told.at(-1)?.title !== 'Summer') out.push('no Summer herald at 300 s');
    step(f, 310); step(f, 599); if (told.length !== 1) out.push('Summer announced more than once');
    step(f, 600); step(f, 900); step(f, 1200);
    if (told.map(m => m.title).join() !== 'Summer,Autumn,Winter,Spring') out.push(`the turns were announced as ${told.map(m => m.title).join()}`);
    const plan = { Spring: 'The fields are sown. The roads dry.', Summer: 'Long days in the fields. The crops are coming on.', Autumn: 'Harvest. The barns fill; lay in stores for winter.' };
    for (const [title, text] of Object.entries(plan)) if (SEASON_NEWS.find(n => n[0] === title)?.[1] !== text) out.push(`${title}'s line is not the agreed one`);
    const g = fake(2); step(g, 10); step(g, 900); if (told.filter(m => m.title === 'Winter').length !== 1) out.push('in Part 2 winter is announced here as well as by the north');
    return out;
  });
}

// A place you have seen but do not hold is described in words from what you saw, never from what is there now
// (world/scout.js).
// The ten spearmen of the opening, and the feature quests' goal chains (world/quests.js): each on a made-up realm that
// holds only what the goals read, so nothing real is touched. tools/headless (`run.py quest`) plays them for real.
async function questChecks() {
  const G = await import('./world/goals.js'), Q = await import('./world/quests.js'), S = await import('./world/saveslots.js');
  const { OUTLAWS } = await import('./world/rivals.js'), T = await import('./world/testsaves.js');
  group = 'Quests';
  await check('ten spearmen: asked after arming, ticked by ten levied, and passed by unticked once the second band is gone', () => {
    const out = [], i = G.GOALS.findIndex(g => g.spears);
    const realm = () => {
      const regs = [], home = { owner: 0, town: { population: 30, buildings: [], battle: { regs } } };
      return { w: { goals: i, armed: true, options: {}, time: 400, outlaws: { wave: 1 }, home, armies: [], pois: [home] }, regs };
    };
    const man = n => ({ side: 0, levy: 'spear', alive: n, T: { key: 'spear' } });
    const a = realm();
    a.regs.push(man(9));
    G.updateGoals(a.w, {});
    if (G.goalAt(a.w) !== i || G.goalDone(a.w, i)) out.push('nine spearmen ticked it, or it is not the step shown');
    a.regs[0].alive = 10;
    const told = G.updateGoals(a.w, {});
    if (!G.goalDone(a.w, i) || told[0] !== G.GOALS[i]) out.push('ten spearmen did not tick it and say so');
    const b = realm();
    b.w.time = OUTLAWS[1].at + OUTLAWS[1].spread + 1;
    b.w.outlaws.wave = 2;
    G.updateGoals(b.w, {});
    if (G.goalAt(b.w) <= i || G.goalDone(b.w, i)) out.push('with the second band gone it is still asked, or shown as done');
    const c = realm();
    c.w.pois.push({ owner: 0 });   // a free village taken first
    G.updateGoals(c.w, {});
    if (G.goalAt(c.w) !== i || G.goalDone(c.w, i)) out.push('taking a village early took the warning off the screen');
    return out;
  });
  // A made-up quest world: what each goal reads, and nothing else.
  const fake = key => {
    const home = { id: 'home', name: 'Ashford', owner: 0, kind: 'village', town: { population: 90, buildings: [], keep: { store: {} }, battle: { regs: [] }, veterans: () => [] } };
    const there = { id: 'there', name: 'Thereby', owner: 1, kind: 'camp', garrison: [{ count: 40 }] };
    const gate = { id: 'gate', name: 'The Gate', owner: 0, kind: 'pass', beyond: true, garrison: [] };
    const hold = { id: 'hold', name: 'A Fell', owner: 2, kind: 'jarldom', homeland: true, garrison: [{ count: 30 }] };
    const throne = { id: 'throne', name: 'The Winter Throne', owner: 2, kind: 'throne', homeland: true, garrison: [] };
    const pois = [home, there, ...(key === 'north' ? [gate, hold, throne] : [])], said = [];
    const w = { options: { quest: key, q: { started: 0, done: Q.QUESTS[key].goals.map(() => null), fired: Object.fromEntries(Q.QUESTS[key].events.map(e => [e.id, 0])), told: true, lode: 'there', mark: 'there', camp: 'there', foe: 1 } },
      time: 10, home, pois, byId: Object.fromEntries(pois.map(p => [p.id, p])), armies: key === 'north' ? [{ side: 0, at: gate, units: [{ count: 900 }] }] : [], people: [], bandits: 3, invader: 2, winner: null, encounter: null,
      wyrd: {}, wyrdTally: {}, vassals: [], houses: [{ lordPid: 0 }], hooks: {}, log: t => said.push(t), chron: () => {}, noteFight: () => {},
      north: { stage: 'homeland', wave: 1, hosts: [{ wave: 1 }] } };
    return { w, said, home, there, gate, hold, throne };
  };
  const ticks = w => w.options.q.done.map(t => t !== null);
  // `steps`: one for each goal in order, each doing only what that goal asks.
  const chain = (key, steps) => {
    const F = fake(key), out = [], Qk = Q.QUESTS[key];
    if (steps.length !== Qk.goals.length) return [`${steps.length} steps for ${Qk.goals.length} goals`];
    Q.updateQuest(F.w);
    if (ticks(F.w).some(Boolean)) out.push(`ticked before anything was done: ${ticks(F.w)}`);
    steps.forEach((step, i) => {
      step(F);
      F.w.time += 5;
      Q.updateQuest(F.w);
      const want = steps.map((_, k) => k <= i);
      if (String(ticks(F.w)) !== String(want)) out.push(`after step ${i + 1} (${Qk.goals[i].short}) the ticks read ${ticks(F.w)}`);
    });
    if (!F.w.options.q.closed || !F.said.some(t => t.includes(Qk.closing))) out.push('the chain done, no closing line was said');
    if (F.w.options.q.lost) out.push(`it reads as lost: ${F.w.options.q.lost}`);
    return out;
  };
  const building = (F, kind) => F.home.town.buildings.push({ kind, state: 'active', store: {} });
  const mage = (F, extra = {}) => F.w.people.push({ pid: 7, alive: true, side: 0, name: 'Una', kind: 'mage', magic: { school: 'mage', spells: ['bolt'], level: 1, ...extra } });
  // a fight put to you at `poi`, your army there with `units` and `riders`, then settled
  const fight = (F, poi, units, riders, won = true) => {
    F.w.encounter = { poi, army: { side: 0, riders, units } };
    Q.updateQuest(F.w);
    F.w.noteFight('assault', poi.name, 0, 50, poi.kind === 'camp' ? F.w.bandits : poi.owner, 40, won);
    F.w.encounter = null;
  };
  await check('Ashford starts untrained, keeps choices by hand, and both companions can take land and fight', () => withScratchHouses(async () => {
    const w = await T.makeTestCampaign('heroes'), q = w.options.q, home = w.home, town = home.town;
    const { trainHero, grantHero } = await import('./world/herotraining.js');
    const { tickHonours, spendHonour } = await import('./world/honours.js');
    const { learnable, learnSpell } = await import('./world/spellbook.js');
    const { seatMages } = await import('./world/captains.js');
    const { lord, captain, wizard } = Object.fromEntries(Object.entries(q.party).map(([k, pid]) => [k, w.people.find(p => p.pid === pid)]));
    const enemy = w.armies.find(a => a.id === q.host), out = [];
    if (town.garrison().reduce((n, r) => n + r.alive, 0) !== 60 || enemy.units.reduce((n, u) => n + u.count, 0) !== 120 || enemy.target !== home || enemy.last !== w.byId[q.from]) out.push('wrong forces or march');
    if (captain.level !== 1 || wizard.magic.level !== 1 || wizard.magic.school !== 'wizard' || Object.values(lord.skills).some(Boolean)) out.push('a hero came trained');
    if (grantHero(w, 'wizard') || grantHero(w, 'captain')) out.push('a level-one companion took land');
    trainHero(w, 'lord', 'command');
    for (const role of ['wizard', 'captain']) { trainHero(w, role); trainHero(w, role); }
    tickHonours(w);
    if (captain.upgrades.length || lord.upgrades.length || q.training.lord !== 5 || q.training.wizard !== 2 || q.training.captain !== 5) out.push('points were spent without a choice');
    if (!spendHonour(w, lord, 'loose') || spendHonour(w, lord, 'loose') || spendHonour(w, lord, 'gates') || spendHonour(w, captain, 'mountain') || !spendHonour(w, captain, 'hardy')) out.push('the honour point or branch rules failed');
    const spell = learnable(wizard)[0];
    if (!learnSpell(w, wizard.pid, spell).ok || !grantHero(w, 'wizard') || !grantHero(w, 'captain')) out.push('spells or independent grants failed');
    if (w.byId[q.lands.captain].vassal !== captain.id || w.byId[q.lands.wizard].vassal !== wizard.id) out.push('the two holdings were not granted');
    seatMages(w, home);
    const b = town.battle, rider = p => b.riders.find(r => r.person.pid === p.pid);
    const c = rider(captain), m = rider(wizard), l = rider(lord);
    if (!c?.hero || !m?.mage || !l?.hero || m.reg.T.key !== 'magelord' || !m.reg.spells.includes(spell) || !(c.self.hp > 1)) return [...out, 'the heroes or their choices are missing from the field'];
    const guard = town.garrison()[0];
    if (!b.joinHero(c.reg, guard).ok) out.push('captain could not join the spears');
    w.attackTown(enemy, home, enemy.last);
    if (rider(captain)?.reg !== guard || Object.values(q.party).some(pid => b.riders.filter(r => r.person.pid === pid).length !== 1)) out.push('incoming army displaced or duplicated the defenders');
    return out;
  }));
  await check('Ashford ends only when its own invading host is beaten and the seat still stands', () => {
    const f = fake('heroes'), { w } = f, q = w.options.q, out = [];
    q.host = 24;
    Q.updateQuest(w);
    w.noteFight('assault', 'Ashford', 3, 120, 0, 60, false, 25);
    w.noteFight('field', 'Langford', 0, 60, 3, 120, false, 24);
    Q.updateQuest(w);
    if (q.closed || q.repulsed) out.push('an unrelated fight or defeat counted');
    w.noteFight('assault', 'Ashford', 3, 120, 0, 60, false, 24);
    Q.updateQuest(w);
    if (!q.closed) out.push('holding the seat did not close the quest');
    const field = fake('heroes').w;
    field.options.q.host = 24;
    Q.updateQuest(field);
    field.noteFight('field', 'Langford', 0, 60, 3, 120, true, 24);
    Q.updateQuest(field);
    if (!field.options.q.closed) out.push('breaking the host in the field did not count');
    const fallen = fake('heroes').w;
    fallen.home.owner = 3;
    Q.updateQuest(fallen);
    if (!fallen.options.q.lost) out.push('losing the seat did not lose the quest');
    return out;
  });
  await check('From stone to sorcerer: each goal ticks when done, a fight before the spell does not count, and the chain closes', () => {
    const out = chain('sorcerer', [
      F => { F.there.owner = 0; F.w.wyrdTally[0] = 1; },
      F => building(F, 'academy'),
      F => mage(F),
      F => { F.w.people[0].magic.school = 'sorcerer'; F.w.people[0].magic.spells = ['bolt', 'wither']; },
      F => { fight(F, { name: 'Elsewhere', owner: 1 }, [], [7]); F.w.time += 5; F.w.people[0].magic.spells.push('hex'); },
      F => fight(F, { name: 'Elsewhere', owner: 1 }, [], [7]),
    ]);
    return out;
  });
  await check('From levies to knights: each goal ticks when done, only knights at the camp count, and the chain closes', () => {
    const reg = (F, key) => F.home.town.battle.regs.push({ side: 0, T: { key }, alive: 6 });
    const out = chain('knights', [
      F => { F.home.town.keep.store.mail = 1; },
      F => reg(F, 'serjeant'),
      F => building(F, 'hall'),
      F => reg(F, 'maa'),
      F => reg(F, 'knight'),
      F => fight(F, F.there, [{ key: 'knight', count: 6 }], []),
    ]);
    const F = fake('knights');
    fight(F, F.there, [{ key: 'sword', count: 20 }], []);
    F.w.time += 60;
    fight(F, F.there, [{ key: 'knight', count: 6 }], [], false);
    Q.updateQuest(F.w);
    if (F.w.options.q.done.at(-1) !== null) out.push('a camp taken without knights, or knights beaten off it, ticked the ride');
    return out;
  });
  await check('Break the north: a wave counts only with the Gate held, then a hall, then the Throne closes it', () => {
    const out = chain('north', [
      F => { F.w.north.hosts = []; },
      F => { F.hold.owner = 0; },
      F => { F.throne.owner = 0; },
    ]);
    const F = fake('north');
    F.gate.owner = 2;
    Q.updateQuest(F.w);
    F.gate.owner = 0;
    F.w.north.hosts = [];
    Q.updateQuest(F.w);
    if (F.w.options.q.done[0] !== null) out.push('a wave that took the Gate counted as held');
    return out;
  });
  // (the two court quests, in a quick world of three vassals: each goal ticks when its thing is really done)
  const court = fn => hostWorld(async make => {
    const s = make(), V = await import('./world/vassals.js'), P = await import('./world/people.js'), C = await import('./world/court.js'), O = await import('./world/opinion.js');
    const spare = s.held.filter(p => p !== s.home && p.town && !p.vassal);
    while (V.living(s).length < 3 && spare.length) s.grant(spare.shift(), null);
    for (const p of s.held) if (V.living(s).length < 3 && p !== s.home && !p.vassal) { if (!p.town) s.makeTown(p, { kind: p.kind }); s.grant(p, null); }
    if (V.living(s).length < 3) return [`only ${V.living(s).length} vassals could be made`];
    for (const v of V.living(s)) { v.marks = []; v.council = false; v.seat = null; v.want = null; }
    s.houses[0].gold = 20000;
    const me = P.lordOf(s, 0), think = (v, n) => { v.marks = v.marks.filter(m => m.text !== 'A check'); O.markOn(s, v, P.lordOf(s, 0), n, 'A check', Infinity); O.stale(s); };
    const step = () => { s.time += 5; Q.updateQuest(s); return s.options.q.done.map(t => t !== null); };
    return fn({ s, V, P, C, O, me, think, step });
  });
  await check('Win round your vassals: a feast, the seat, making sure of the sour one and then all of them each tick, and the chain closes', () => court(({ s, V, C, think, step }) => {
    const out = [], [sour, b, c] = V.living(s);
    for (const v of [sour, b, c]) think(v, -60);
    Q.beginQuest(s, 'vassals', { sullen: sour.id });
    const none = step();
    if (none.some(Boolean)) out.push(`ticked before anything was done: ${none}`);
    (s.feasts ||= {})[0] = s.time;
    if (!step()[0]) out.push('the feast did not tick');
    for (const [v, k] of [[sour, 'steward'], [b, 'marshal'], [c, 'envoy']]) s.vassalAct(v, 'seat', k);
    if (!step()[1]) out.push('the full council did not tick');
    const r = C.demandWard(s, sour);
    if (!step()[2]) out.push(`their child as your ward did not tick: ${r.text}`);
    if (s.options.q.done[3] !== null) out.push('all on good terms ticked with them sour still');
    for (const v of [sour, b, c]) think(v, 90);
    step();
    if (!s.options.q.closed) out.push(`the chain did not close: ${s.options.q.done}`);
    return out;
  }));
  await check('An heir and a match: the match, the ward and holding the vassals past the old lord each tick, and the chain closes', () => court(({ s, V, P, C, me, think, step }) => {
    const out = [], H = s.houses.find(H => H.index && !H.bandit && !H.invader), h = H.index;
    const heir = P.youngKin(s, 0, 20);
    heir.parents = [me.pid];
    heir.grown = true;
    Q.beginQuest(s, 'heir', { heir: P.heirOf(s, 0).pid, old: me.pid, house: h });
    const first = P.personOf(s, s.options.q.heir);
    for (const v of V.living(s)) think(v, 20);
    const none = step();
    if (none.some(Boolean)) out.push(`ticked before anything was done: ${none}`);
    const m = P.lesserMatch(s, first);
    if (!step()[0]) out.push(`the match did not tick: ${m.why || ''}`);
    C.startFoster(s, 0, P.youngKin(s, h, 6));
    if (!step()[1]) out.push('the ward did not tick');
    s.lordDies(0, 'age');
    for (const v of V.living(s)) think(v, -40);
    step();
    s.time += 90;
    if (step()[2]) out.push('held, with the vassals against the new lord');
    for (const v of V.living(s)) { v.refusing = false; think(v, 90); }
    s.faction = null;
    step();
    if (!s.options.q.closed) out.push(`the chain did not close: ${s.options.q.done}`);
    return out;
  }));
  await check('a quest is lost when your seat falls, and says so', () => Object.keys(Q.QUESTS).flatMap(key => {
    const F = fake(key);
    F.home.owner = 1;
    Q.updateQuest(F.w);
    return F.w.options.q.lost && F.said.some(t => t.includes('lost')) && !Q.questNow(F.w) ? [] : [`${key}: the seat fell and the quest goes on`];
  }));
  await check('each quest has a world, a clean next step for every goal, and a slot of its own, never the campaign\'s', () => {
    const out = [];
    for (const key of Object.keys(Q.QUESTS)) {
      if (!T.QUEST_WORLDS[key]) out.push(`${key}: no world`);
      if ([S.KEY, S.TEST_KEY, ...S.BACKUPS, ...S.SHELF].includes(Q.questSlot(key))) out.push(`${key}: its slot is one of the campaign's`);
      const F = fake(key);
      for (const g of Q.QUESTS[key].goals) {
        const next = g.next(F.w);
        if (!g.short || typeof next !== 'string' || next.length < 4 || next.length > 90) out.push(`${key}, ${g.short}: next reads "${next}"`);
      }
    }
    const none = { getItem: () => null };
    if (Q.readQuest('knights', none) !== null) out.push('an empty slot reads as a quest to carry on');
    return out;
  });
}

async function scoutChecks(w) {
  const { scoutReport, ageText, heldWords, STALE } = await import('./world/scout.js');
  group = 'Scout reports';
  const seen = w.pois.filter(p => p.seen && p.owner !== 0 && !p.town && p.kind !== 'camp');
  await check('a place you have not seen has no report, and neither has one you hold', () => {
    const out = [];
    for (const p of w.pois) {
      const r = scoutReport(w, p);
      if (!p.seen && r) out.push(`${p.name} was never seen but has a report`);
      if (p.owner === 0 && r) out.push(`${p.name} is yours but has a report`);
    }
    return out;
  });
  await check('a place out of sight is described from the sighting, not from what is there now', () => {
    const dark = seen.filter(p => !p.visible && p.known);
    if (!dark.length) return null;
    const out = [];
    for (const p of dark) {
      const r = scoutReport(w, p);
      if (!r) { out.push(`${p.name}: no report though you saw it`); continue; }
      if (r.men !== p.known.men) out.push(`${p.name}: says ${r.men} men, the sighting said ${p.known.men}`);
      if (!r.held.includes(`about ${p.known.men} men`)) out.push(`${p.name}: "${r.held}" does not give the seen count`);
    }
    return sample(out, 5);
  });
  await check('the places named beside it are places you have seen', () => {
    const out = [];
    for (const p of seen) {
      const r = scoutReport(w, p);
      if (!r) continue;
      for (const q of w.pois) if (q !== p && !q.seen && r.near.includes(q.name)) out.push(`${p.name} names ${q.name}, which you have never seen`);
    }
    return sample(out, 5);
  });
  await check('what you saw long ago says so, and is worded as past', () => {
    const p = seen.find(q => q.known);
    if (!p) return null;
    const vis = p.visible, at = p.known.at;
    const out = [];
    try {
      p.visible = false; p.known.at = w.time - 7 * 60;
      const r = scoutReport(w, p);
      if (!r.stale) out.push('seven minutes on is not stale');
      if (!/seen 7 min ago/.test(r.held)) out.push(`no age in "${r.held}"`);
      if (!/^Was /.test(r.held) || !/may have changed/.test(r.held)) out.push(`not worded as past: "${r.held}"`);
      p.known.at = w.time - 20;
      const f = scoutReport(w, p);
      if (f.stale) out.push('twenty seconds on is stale');
      p.visible = true;
      if (!/in sight now/.test(scoutReport(w, p).held)) out.push('a place in sight does not say so');
    } finally { p.visible = vis; if (at === undefined) delete p.known.at; else p.known.at = at; }
    return out;
  });
  await check('no place label says undefined, NaN or null', () => {
    const bad = [...document.querySelectorAll('.wlabel.place')].map(e => e.textContent).filter(t => /undefined|NaN|\bnull\b/.test(t));
    return sample(bad, 4);
  });
  await check('the words climb with the garrison', () => {
    const order = [0, 5, 20, 45, 80, 150].map(heldWords);
    return new Set(order).size === order.length ? [] : [`not six different words for six sizes: ${order.join(' / ')}`];
  });
}

// What a tribute demand and the Houses table say about a house's strength, and ceremonies at normal speed.
async function wordsChecks(w) {
  const { strengthWords } = await import('./world/diplomacy.js');
  const { FACTIONS } = await import('./world/world.js');
  group = 'Strength words and ceremonies';
  await check("a house's strength is told in words, from the same sums as the demand test", () => {
    const want = [[0.3, 'far weaker'], [0.6, 'weaker than you'], [1, 'about your match'], [1.5, 'a little stronger'], [2, 'stronger than you'], [4, 'far stronger'], [9, 'badly outmatched']];
    const out = [];
    for (const [r, word] of want) {
      const got = strengthWords({ strength: i => (i === 0 ? 100 : r * 100) }, 1);
      if (!got.includes(word)) out.push(`at ${r}× your strength it says "${got}", not "${word}"`);
    }
    return out;
  });
  await check('a house on the Houses door says the same words of its strength', async () => {
    const known = FACTIONS.slice(1, w.bandits).filter(h => h.alive && w.knows(h.index));
    if (!known.length) return null;
    const { RealmScreen } = await import('./realmscreen.js');
    const R = Object.assign(Object.create(RealmScreen.prototype), { w, ledger: [], folds: new Set(), why: false, menu: null });
    return known.filter(h => !R.houseCard(h).includes(strengthWords(w, h.index))).map(h => `${h.name}: no "${strengthWords(w, h.index)}"`);
  });
  // (stand-ins for the storm: a real one would change the campaign checks() is run on)
  await check("the captain's card during a storm answers Yes and Not yet to a click", () => {
    const C = window.game?.cards, box = document.getElementById('prompt');
    if (!C || window.game.mode !== 'world' || C.asks.length || C.blocked() || box.classList.contains('open')) return null;
    const out = [];
    const press = label => [...box.querySelectorAll('.row button')].find(b => b.textContent === label)?.click();
    try {
      for (const [label, taken] of [['Not yet', false], ['Yes', true]]) {
        const town = { hostile: {}, battle: { winner: null } }, offer = { kind: 'offer', house: { alive: true, name: 'Check', color: '#888', index: 1 }, title: 'A check offer', text: 'Queued behind a fight.', accept: () => {}, decline: () => {} };
        C.asks.push({ kind: 'captain', town, poi: { town }, controls: {} });
        C.fought(); C.next();
        C.asks.push(offer);   // an offer waiting behind the fight
        C.fought(); C.next(); C.next();
        press(label);
        if (box.classList.contains('open')) out.push(`${label}: the card stays up`);
        if (!!town.hostile.captain !== taken) out.push(`${label}: the captain ${town.hostile.captain ? 'took' : 'did not take'} the storm`);
        C.asks.length = 0;
      }
    } catch (e) { out.push(`the card queue threw: ${e.message}`); }
    C.asks.length = 0;
    box.classList.remove('open', 'soft', 'arming');
    return out;
  });
  // (stand-ins: a small matter's own choices would change the campaign checks() is run on)
  await check('a small matter that asks you to choose is put up at once, and the next waits its turn', () => {
    const C = window.game?.cards, box = document.getElementById('prompt');
    if (!C || window.game.mode !== 'world' || C.asks.length || C.blocked() || box.classList.contains('open')) return null;
    const out = [], at = window.game.world.home, picked = [];
    const matter = title => ({ kind: 'choice', ev: { id: 'fever', title, text: 'A check.', at, choices: [{ label: `Answer ${title}`, ok: true, run: () => { picked.push(title); } }] } });
    try {
      C.asks.push(matter('one'), matter('two'));
      C.calmed();
      for (const title of ['one', 'two']) {
        C.next();
        if (!box.classList.contains('open') || box.querySelector('h2').textContent !== title) { out.push(`"${title}" is not on screen`); break; }
        if (C.blocked()) out.push('a small matter stops the clock');
        box.querySelector('.row button').click();
      }
      if (picked.join() !== 'one,two') out.push(`answered ${picked.join() || 'nothing'}`);
    } finally { C.asks.length = 0; box.classList.remove('open', 'soft', 'arming'); }
    return out;
  });
  await check("a storm ending with the captain's card up and an offer queued: the result panel, then the clock runs, then the offer", () => {
    const C = window.game?.cards, box = document.getElementById('prompt'), result = document.getElementById('result');
    if (!C || window.game.mode !== 'world' || C.asks.length || C.blocked() || box.classList.contains('open')) return null;
    const out = [];
    const title = () => (box.classList.contains('open') ? box.querySelector('h2').textContent : null);
    const offer = { kind: 'offer', house: { alive: true, name: 'Check', color: '#888', index: 1 }, title: 'A check offer', text: 'Queued behind a fight.', accept: () => {}, decline: () => {} };
    try {
      for (const how of ['won', 'failed']) {
        C.asks.length = 0;
        box.classList.remove('open', 'soft', 'arming');
        const town = { hostile: {}, battle: { winner: null } }, poi = { town };
        C.asks.push({ kind: 'captain', town, poi, controls: {} });
        C.fought(); C.next();
        C.asks.push(offer);
        C.fought(); C.next();
        const button = box.querySelector('.row button');
        C.fought(); C.next();
        if (title() !== 'Your captain') out.push(`during the storm the card shows ${title()}`);
        if (box.querySelector('.row button') !== button) out.push('its buttons are rebuilt each frame: a real click never lands');
        // the storm ends with the card up: a failed one puts up its result panel (a won one says so in the news)
        if (how === 'won') town.battle.winner = 0; else { poi.town = null; C.result('The attack has failed'); }
        C.fought();
        for (let i = 0; i < 3; i++) C.next();
        if (title() === 'Your captain') out.push(`the captain's card is still up after a storm ${how}`);
        if (how === 'failed') {
          if (!result.classList.contains('open') || result.querySelector('h2').textContent !== 'The attack has failed') out.push('no result panel');
          result.querySelector('button').click();
        }
        if (C.blocked()) out.push(`storm ${how}: the clock stands still`);
        if (!C.asks.includes(offer)) out.push(`storm ${how}: the queued offer was lost, or put up before the calm after the fight`);
        C.calmed(); C.next();
        if (title() !== 'A check offer') out.push(`storm ${how}: after the calm the queued offer does not show (${title()})`);
      }
    } catch (e) { out.push(`the card queue threw: ${e.message}`); }
    C.asks.length = 0;
    box.classList.remove('open', 'soft', 'arming');
    result.classList.remove('open');
    return out;
  });
  await check('a ceremony plays at normal speed, and the speed you chose comes back', async () => {
    const g = window.game, four = document.querySelector('[data-speed="4"]');
    // (with a card up the speed is not yours to set: nothing to judge)
    if (!g?.ceremony || !four || g.mode !== 'world' || document.querySelector('#prompt.open:not(.soft), #result.open')) return null;
    const was = document.querySelector('[data-speed].on'), wasPaused = document.body.classList.contains('paused');
    four.click();
    // A ceremony already under way (a rank-up just after load) holds 1× for up to 8 s: step it out by hand; if the
    // speed is still not back after ten seconds of frames, that is the bug itself (a ceremony that never ends).
    for (let i = 0; i < 100 && g.pace() !== 4; i++) g.ceremonyStep(0.1);
    if (g.pace() !== 4) { (was || document.querySelector('[data-speed="1"]')).click(); if (wasPaused) document.getElementById('pause')?.click(); return [`speed 4 is still running at ${g.pace()}× ten seconds on: a ceremony that never lets go of the speed`]; }
    const out = [];
    if (g.pace() !== 4) out.push(`speed 4 runs at ${g.pace()}`);
    g.ceremony(150);
    if (g.pace() !== 1) out.push(`a ceremony runs at ${g.pace()}×, not 1×`);
    // Frames drain a ceremony (a slow or hidden tab draws few), so step the frame clock by hand: the rule is
    // under test, not the frame rate. Ten seconds of 0.1 s frames is more than any ceremony.
    for (let i = 0; i < 100 && g.pace() === 1; i++) g.ceremonyStep(0.1);
    if (g.pace() !== 4) out.push(`after the ceremony the speed is ${g.pace()}, not the 4 you chose`);
    (was || document.querySelector('[data-speed="1"]')).click();
    if (wasPaused) document.getElementById('pause')?.click();
    return out;
  });
}

// ---- icons: held in memory, and every good draws its own wherever goods are shown ----

// Goods icons came and went (creator, 2026-11-23): each file was asked for the first time it was
// drawn, and one that failed then stayed blank until a reload (icons.js).
async function iconChecks() {
  group = 'Icons';
  const { ICONS, ico, loadIcon, iconData, fetchIcon } = await import('./icons.js');
  const { GOODS, GOOD_GROUPS, BUILDINGS, TEMPLATES } = await import('./economy.js');
  const { TownHud } = await import('./townhud.js');
  const { stuckKind } = await import('./townlabels.js');
  const within = (p, ms) => Promise.race([p, new Promise(ok => setTimeout(() => ok(null), ms))]);

  await check('an icon that fails to load is asked for again', async () => {
    let asks = 0;
    const get = async () => { if (++asks < 3) throw new Error('the server is away (a check)'); return { ok: true, status: 200, text: async () => '<svg/>' }; };
    const uri = await within(fetchIcon('wood', { get, wait: 5 }), 2000);
    return uri?.startsWith('data:image/svg+xml') && asks === 3 ? [] : [`after two failures: asked ${asks} times, got ${String(uri).slice(0, 40)}`];
  });
  await check('every icon the tables name is loaded ahead', () => {
    const used = [...Object.values(GOODS), ...Object.values(BUILDINGS), ...Object.values(TEMPLATES)].map(o => o.icon).filter(Boolean);
    return [...new Set(used)].filter(n => !ICONS.includes(n)).map(n => `'${n}' is not in icons.js ICONS`);
  });
  await check('every icon is in memory and draws a shape', async () => {
    const out = [];
    await Promise.all(ICONS.map(async name => {
      const uri = await within(loadIcon(name), 4000);
      if (!uri) return out.push(`'${name}' did not load`);
      const img = new Image();
      img.src = uri;
      try { await img.decode(); } catch { return out.push(`'${name}' is not a picture`); }
      const c = document.createElement('canvas');
      c.width = c.height = 32;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, 32, 32);
      const px = ctx.getImageData(0, 0, 32, 32).data;
      let inked = 0;
      for (let i = 3; i < px.length; i += 4) if (px[i] > 100) inked++;
      if (inked < 20) out.push(`'${name}' is blank (${inked} of 1024 dots)`);
    }));
    return out;
  });
  // The stores panel, the strip of chips by it, and a workshop's recipes, each as the game writes it.
  await check('every good shows its icon in the stores, the chips and the recipes', () => {
    const out = [], box = document.createElement('div');
    box.hidden = true;
    document.body.appendChild(box);
    const listed = new Set(GOOD_GROUPS.flatMap(([, goods]) => goods));
    const draws = (where, g, html) => {
      box.innerHTML = html;
      const i = box.querySelector('.ico');
      if (!i) return out.push(`${where}: ${g} has no icon`);
      const mask = getComputedStyle(i).maskImage || getComputedStyle(i).webkitMaskImage;
      if (i.dataset.i !== GOODS[g].icon) out.push(`${where}: ${g} shows '${i.dataset.i}', not '${GOODS[g].icon}'`);
      else if (!iconData(GOODS[g].icon) || !mask.includes('data:image/svg')) out.push(`${where}: ${g}'s icon is not drawn from memory`);
    };
    for (const g of Object.keys(GOODS)) {
      if (!listed.has(g)) out.push(`stores: ${g} is in no group, so it has no cell`);
      const cell = document.querySelector(`#stock [data-cell="${g}"]`);
      draws('stores', g, cell ? cell.innerHTML : TownHud.prototype.goodsList({ [g]: 1 }));
      const kind = stuckKind(`Waiting for ${GOODS[g].name.toLowerCase()}`);
      draws('chips', g, `<button class="tbadge chip">${ico(kind.icon)}</button>`);
      draws('recipes', g, `<button class="recipe">${TownHud.prototype.goodsList({ [g]: 1 })}</button>`);
    }
    box.remove();
    return out;
  });
  await check('every wall piece has its own icon', async () => {
    const { TOOLS } = await import('./siegeui.js');
    const out = TOOLS.filter(t => !t.icon || !ICONS.includes(t.icon) || !iconData(t.icon)).map(t => `${t.name} has no icon`);
    if (new Set(TOOLS.map(t => t.icon)).size < TOOLS.length) out.push('two wall pieces share one icon');
    for (const b of document.querySelectorAll('#defences [data-tool]')) if (!b.querySelector('.ico')) out.push(`the ${b.dataset.tool} button shows none`);
    return out;
  });
  await check('no icon on screen is waiting on its file', () => [...new Set([...document.querySelectorAll('.ico')]
    .filter(i => !(getComputedStyle(i).maskImage || getComputedStyle(i).webkitMaskImage).includes('data:'))
    .map(i => i.dataset.i || i.getAttribute('style')))].map(n => `'${n}'`));
}

// ---- notices never cover each other (ui/stack.js) ----

// "Building is held up" lay over the autumn herald (creator, 2026-11-23). A herald, a long news
// line and a toast are put up at once, arranged, measured and taken down again, all at once.
async function noticeChecks() {
  group = 'Notices';
  const log = document.getElementById('log');
  if (!log) return;
  const { arrange, saying, boxOf } = await import('./ui/stack.js');
  const named = ['paused-tag', 'deploy', 'terms', 'duel', 'herald', 'log', 'toast'];
  const covering = () => {
    const up = named.map(id => document.getElementById(id)).filter(el => el && saying(el)).map(el => [el.id, boxOf(el)]), out = [];
    for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) {
      const [a, p] = up[i], [b, q] = up[j];
      if (p.left < q.right - 1 && p.right > q.left + 1 && p.top < q.bottom - 1 && p.bottom > q.top + 1) out.push(`#${b} lies over #${a}`);
    }
    return out;
  };
  await check('the notices on screen are clear of each other', () => { if (!innerWidth || document.hidden) return null; arrange(); return covering(); });
  await check('a herald, a news line and a toast put up together keep clear', () => {
    const herald = document.getElementById('herald'), toast = document.getElementById('toast');
    if (!innerWidth || document.hidden) return null;
    const was = [herald, toast].filter(Boolean).map(el => [el, el.innerHTML, el.className]);
    const line = Object.assign(document.createElement('div'), { textContent: 'Building is held up: the farm waits for wood: the woodcutters are not keeping up. Build another woodcutter, or find trees nearer.' });
    log.prepend(line);
    if (herald) { herald.innerHTML = '<div class="face">A</div><div><h4>Autumn</h4><p>Harvest. The barns fill; lay in stores for winter.</p></div>'; herald.classList.add('show'); }
    if (toast) { toast.textContent = 'Saved. Continue from the menu any time.'; toast.classList.add('show'); }
    try {
      arrange();
      const out = covering();
      for (const el of [herald, toast, log]) if (el && !saying(el)) out.push(`#${el.id} was put up and is not showing`);
      return out;
    } finally {
      line.remove();
      for (const [el, html, cls] of was) { el.innerHTML = html; el.className = cls; }
      arrange();
    }
  });
}

// The village screen and the villagers behind it (the creator's playtest, 2026-11-28). Each on a throwaway village.
async function villageChecks(w) {
  const E = await import('./economy.js'), H = await import('./townhud.js'), { PACE } = await import('./pace.js');
  const { villageRow } = await import('./realmscreen.js');
  group = 'Village screen';
  const real = w.pois.find(q => q.owner === 0 && q.town) || w.home;
  if (!real) return;
  const village = async fn => {
    const copy = { ...real, id: 'checks-village', name: 'Panelby', ban: undefined, vassal: undefined, town: null };
    const t = w.makeTown(copy, { villagers: 8, retinue: false, stock: { wood: 100 } });
    copy.town = t;
    try { return await fn(t, copy); } finally { t.lost = true; }
  };
  const meals = (t, n) => { for (const b of t.holders()) { delete b.store.food; delete b.store.bread; } t.put(t.keep, 'food', n); t.stockCache = null; };
  const step = (t, secs) => { for (let i = 0; i < secs * 20; i++) { t.battle.step(0.05); t.update(0.05); } };

  await check('a villager who flees to the keep gets in, and comes out again once it is safe', () => village(t => {
    meals(t, 100);
    const men = t.villagers.slice(0, 4);
    men.forEach((v, i) => { t.release(v); const a = i * Math.PI / 2; Object.assign(v, { x: Math.sin(a) * 45, z: Math.cos(a) * 45, state: 'flee' }); });
    step(t, 40);
    return men.filter(v => v.state === 'flee' || v.state === 'shelter' || v.hidden)
      .map(v => `40 s after fleeing with no enemy about, a villager is still ${v.state}${v.hidden ? ' (hidden)' : ''}, ${Math.round(Math.hypot(v.x, v.z))} m from the keep`);
  }));
  await check('a militiaman hurries back to work at a quarter over his old 3 m/s', () => village(t => {
    const v = t.villagers[0], job = t.keep;
    t.release(v);
    Object.assign(v, { x: 60, z: 0, musterJob: job });
    t.backToWork(v);
    if (!v.hustle) return ['he was not sent back to the job he left'];
    const x = v.x, z = v.z;
    t.walk(v, 60, 40, 0.1);
    const speed = Math.hypot(v.x - x, v.z - z) / 0.1;
    return PACE.back >= 3.7 && PACE.back <= 3.8 && Math.abs(speed - PACE.back) < 0.05 ? [] : [`he goes at ${speed.toFixed(2)} m/s (the table says ${PACE.back})`];
  }));
  await check('the newcomers line names what really holds them back', () => village(t => {
    const out = [], set = (food, mood) => { meals(t, food); t.mood = mood; t.hungry = false; };
    const want = (what, key, state) => {
      const d = t.settlers(), L = H.newcomerLine(t);
      if (d.limit?.key !== key || L.state !== state) out.push(`${what}: the line says "${L.num} ${L.state}" (limit ${d.limit?.key || 'none'}), not "${state}"`);
      if (state.split(' ').length > 2) out.push(`"${state}" is more than two words`);
    };
    t.lastRaid = -1e9;
    set(t.population * 1.1, 69);
    want('Content (69) with 1.1 minutes of meals', 'food', 'thin larder');
    if (/unhappy/i.test(H.newcomerLine(t).tip) || !/1\.1 min/.test(H.newcomerLine(t).tip)) out.push(`with a thin larder the tooltip says "${H.newcomerLine(t).tip}"`);
    set(t.population * 20, 30);
    want('plenty of food and mood 30', 'mood', 'low mood');
    set(t.population * 20, 80);
    if (t.settlers().limit) out.push(`a fed, happy village is held back by "${t.settlers().limit.why}"`);
    t.lastRaid = t.time;
    want('fed and happy but just raided', 'name', 'raided');
    while (t.population < t.housing) t.addVillager(20, 20);
    set(t.population * 20, 80);
    want('every home filled', 'room', 'no room');
    return out;
  }));
  await check('food at the farms and a low store are said together', () => village(t => {
    const out = [];
    let farm = null;
    for (let r = 30; r < 80 && !farm; r += 5) for (let a = 0; a < 6.3 && !farm; a += 0.4) farm = t.place('farm', Math.cos(a) * r, Math.sin(a) * r, { ready: true, free: true }).building;
    if (!farm) return ['could not place a farm in the test village'];
    meals(t, t.population);
    t.put(farm, 'food', 60);
    t.stockCache = null;
    const L = H.storesLine(t);
    if (L.state !== `60 ${t.yardPlaces().replace('at the', 'at')}` || !/farms/.test(L.state)) out.push(`with 60 meals at the farm and a minute in store the line says "${L.num} ${L.state}"`);
    if (!L.tip.includes(`${t.population} meals, and 60 ${t.yardPlaces()}`)) out.push(`the tooltip does not give both counts: "${L.tip}"`);
    return out;
  }));
  await check('arrows and bolts count by the man\'s load, not one arm each', () => village((t, copy) => {
    const out = [], stock = { spears: 4, bows: 2, arrows: 300, bolts: 25 }, want = 4 + 2 + 300 / E.KITS.archer.kit.arrows + Math.floor(25 / E.KITS.crossbow.kit.bolts);
    if (E.armsCount(stock) !== want) out.push(`4 spears, 2 bows, 300 arrows and 25 bolts count as ${E.armsCount(stock)} arms, not ${want}`);
    const tally = villageRow(w, { id: 'checks-tally', name: 'Tallyby', owner: 0, eco: { stock, pop: 10 }, garrison: [] });
    if (tally.arms !== want) out.push(`the Realm screen gives a place with that store ${tally.arms} arms`);
    for (const [g, n] of Object.entries(stock)) t.put(t.keep, g, n);
    t.stockCache = null;
    if (villageRow(w, copy).arms !== want) out.push(`the Realm screen gives a village with that store ${villageRow(w, copy).arms} arms`);
    return out;
  }));
  await check('the Realm screen counts each village\'s veterans', () => village((t, copy) => {
    t.villagers.slice(0, 3).forEach(v => { v.xp = E.HALL.veteran; });
    const n = villageRow(w, copy).vets;
    return n === 3 ? [] : [`three veterans at home are counted as ${n}`];
  }));
}

// ---- late game (scout, 2026-11-28) ----

// A walled test village: a square of stone round the keep, a gate between two towers on the side raiders come from.
function walledSquare(t) {
  const W = t.battle.walls, n = (x, z) => W.node(x, z, 0, { snap: false });
  const pts = [[-5.5, 30], [-30, 30], [-30, -30], [30, -30], [30, 30], [5.5, 30]].map(([x, z]) => ({ x, z, n: n(x, z) }));
  for (let i = 0; i < pts.length - 1; i++) {
    const A = pts[i], B = pts[i + 1], k = Math.max(1, Math.ceil(Math.hypot(B.x - A.x, B.z - A.z) / 10));
    let prev = A.n;
    for (let j = 1; j <= k; j++) { const next = j === k ? B.n : n(A.x + (B.x - A.x) * j / k, A.z + (B.z - A.z) * j / k); W.addPiece(prev, next, 0, 'stone', true); prev = next; }
  }
  const gate = W.addPiece(pts.at(-1).n, pts[0].n, 0, 'stone', true);
  W.makeGate(gate, { ready: true });
  W.placeTower(-5.5, 30, 0, 'stone', { ready: true });
  W.placeTower(5.5, 30, 0, 'stone', { ready: true });
  W.changed();
  return gate;
}

async function lateChecks(w) {
  const E = await import('./economy.js'), S = await import('./world/save.js'), { ONE_SIDED } = await import('./world/world.js');
  group = 'Late game';
  const real = w.pois.find(q => q.owner === 0 && q.town) || w.home;
  if (!real) return;
  // (warnings the test itself provokes are kept off the console)
  const village = async fn => {
    const copy = { ...real, id: 'checks-late', name: 'Lateby', ban: undefined, vassal: undefined, town: null };
    const t = w.makeTown(copy, { villagers: 8, retinue: false, stock: { wood: 100, food: 200 } });
    copy.town = t;
    t.onNote = null;   // (nothing from the test village in your news)
    const warn = console.warn, warned = [];
    console.warn = (...a) => warned.push(a.join(' '));
    try { return await fn(t, warned); } finally { console.warn = warn; t.lost = true; t.attackers = []; }
  };
  const run = (t, secs, until) => {
    for (let i = 0; i < secs * 10; i++) {
      t.battle.step(0.1); t.update(0.1);
      if (i % 10 === 0) t.thinkAttackers();
      if (until?.()) return true;
    }
    return !!until?.();
  };
  const band = () => [{ key: 'spear', count: 12, name: 'Test raiders' }];

  await check('raiders besieging a wall walk home once they are leaving', () => village((t, warned) => {
    walledSquare(t);
    t.receiveAttack(band(), 0, { name: 'Test raiders' });
    const g = t.attackers[0], r = g.regs[0];
    run(t, 5);
    if (r.ai !== 'siege') return [`outside a shut wall the raiders are not under siege orders (${r.ai})`];
    g.leaving = true;
    if (!run(t, 130, () => !t.attackers.length)) return [`130 s after making off they are still there, ${Math.round(Math.hypot(r.cx - g.entry.x, r.cz - g.entry.z))} m from the road, orders: ${r.ai}`];
    return warned.some(m => /let out/.test(m)) ? ['they had to be let out rather than walking'] : [];
  }));
  const { SIEGE, thinkTownSiege } = await import('./ai.js');
  await check('a host before walls it cannot get through gives up in time, and spreads out to wait', () => village(t => {
    walledSquare(t);
    const b = t.battle, out = [];
    t.receiveAttack(Array.from({ length: 6 }, (_, i) => ({ key: 'spear', count: 20, name: `Test spears ${i}` })), 0, { name: 'Test host', mode: 'assault' });
    const g = t.attackers[0];
    for (let i = 0; i < 60; i++) { t.thinkAttackers(); b.step(0.1); }
    const spots = new Set(g.regs.filter(r => r.dest).map(r => `${Math.round(r.dest.x / 8)},${Math.round(r.dest.z / 8)}`));
    if (g.regs.filter(r => r.dest).length > 2 && spots.size < 3) out.push(`the waiting regiments are sent to ${spots.size} spot`);
    g.shutFor = SIEGE.patience;
    for (const r of g.regs) r.engaged = 0;
    thinkTownSiege(t);
    if (!g.leaving) out.push('shut out for its whole patience, it stays');
    return out;
  }));
  await check('nobody is sent to stand in a wall, nor walks into a house on the way round one', () => village(t => {
    walledSquare(t);
    const nav = t.battle.nav, out = [];
    nav.sync();
    const w = t.battle.walls.pieces[0], mid = { x: w.x, z: w.z };
    if (!nav.blockedAt(0, mid.x, mid.z)) return ['the test wall blocks nothing'];
    for (let i = 0; i < 40; i++) { const q = t.standBy(mid, 1.6); if (q && nav.blockedAt(0, q.x, q.z)) { out.push(`a worker is sent into the wall at ${Math.round(q.x)}, ${Math.round(q.z)}`); break; } }
    // a step of the way that falls inside a house, the walk's end far past it: round, not in
    const b = t.keep, step = { x: b.x, z: b.z }, q = t.around({ x: b.x - b.B.radius * 0.8, z: b.z }, step.x, step.z, b.x + 60, b.z);
    if (Math.hypot(q.x - b.x, q.z - b.z) < b.B.radius * 0.6) out.push('a walker passing by is steered into the heart of a building');
    return out;
  }));
  await check('a beaten host\'s few horsemen standing far off give up, and the attack is over', () => village(t => {
    walledSquare(t);
    for (let i = 0; i < 3; i++) t.battle.addRegiment(0, 'spear', -10 + i * 10, 10, 0, { count: 30, name: `Test guard ${i}` });
    t.receiveAttack([{ key: 'lightcav', count: 18, name: 'Test riders' }], 0, { name: 'Test remnant', mode: 'assault' });
    for (let i = 0; i < 200 && t.attackers.length; i++) t.updateAttacks(1);
    return t.attackers.length ? ['200 s on they still hold the village under attack'] : [];
  }));
  await check('men shut inside the walls as they march home make for a gate to throw it open', () => village(t => {
    walledSquare(t);
    const b = t.battle, r = b.addRegiment(1, 'sword', 0, 12, 0, { count: 12, name: 'Test climbers' });
    b.nav.sync();
    if (b.nav.reachable(1, r.cx, r.cz, 0, 150)) return ['the test square does not shut them in'];
    return b.gateOut(r, { x: 0, z: 150 }) ? [] : ['no gate is found for them'];
  }));
  await check('a broken gate between its towers is a way through, in and out', () => village(t => {
    const gate = walledSquare(t), b = t.battle, out = [];
    if (b.nav.reachable(1, 0, 60, 0, 10)) out.push('a shut gate lets the enemy through');
    b.walls.damage(gate, 1e9, 'ram');
    if (!b.nav.reachable(1, 0, 60, 0, 10)) out.push('with the gate broken an attacker still cannot walk in');
    if (!b.nav.reachable(1, 0, 10, 0, 60)) out.push('with the gate broken a raider inside still cannot walk out');
    return out;
  }));
  await check('an attack that gets nowhere and harms nothing ends itself, and says so', () => village((t, warned) => {
    t.receiveAttack(band(), 0, { name: 'Test raiders' });
    const g = t.attackers[0], r = g.regs[0], out = [];
    const sit = secs => { for (let i = 0; i < secs / E.STALL.look; i++) t.checkStalled(E.STALL.look); };
    sit(E.STALL.quiet * 0.9);
    if (!t.attackers.length) return ['it ended before its time'];
    t.meleeAt = t.battle.time;   // a blow of late: it is given the full time
    sit(E.STALL.after * 0.9 - E.STALL.quiet * 0.9);
    if (!t.attackers.length) return ['with a blow struck of late it ended before its full time'];
    t.meleeAt = undefined;
    r.cx += E.STALL.ground * 2;   // they reach new ground
    sit(E.STALL.quiet * 0.9);
    if (!t.attackers.length) out.push('it ended though they had moved on');
    sit(E.STALL.quiet * 0.3);
    if (t.attackers.length) out.push(`still there after ${E.STALL.quiet} s of nothing`);
    else if (!warned.some(m => /did no harm/.test(m))) out.push('it ended without a warning');
    else if (!t.battle.events.some(e => /come to nothing/.test(e.text))) out.push('it ended without a word in the village');
    return out;
  }));
  await check('men walking out after a peace are no attack: newcomers come, and the save keeps them', () => village(t => {
    t.receiveAttack(band(), 0, { name: 'Test raiders', house: 1 });
    const out = [];
    t.makeTruce(1, 'Test house');
    if (!t.attackers.length) return ['they vanished at the peace'];
    if (t.underAttack) out.push('still "under attack" while they walk out');
    if (t.settlers().limit?.key === 'attack') out.push('newcomers still held back by the attack');
    const kept = t.leavingMen();
    if (kept.length !== 1 || kept[0].units.reduce((n, u) => n + u.count, 0) !== 12) out.push(`the save would keep ${JSON.stringify(kept)} of the 12 walking out`);
    t.receiveAttack(band(), 0, { name: 'Fresh raiders', house: 2 });
    if (!t.underAttack) out.push('a fresh raid during their walk out is not an attack');
    return out;
  }));
  // A league against you with its host on the map, on a throwaway world; the houses of this one are put back.
  const league = async fn => {
    const { World, headcount, unit } = await import('./world/world.js');
    return withScratchHouses(FACTIONS => {
      const s = new World(7, {}, { size: 'normal', aggression: 'normal' });
      s.hooks = new Proxy({ watching: () => null }, { get: (o, k) => (k in o ? o[k] : () => {}) });
      s.log = () => {};
      const hs = FACTIONS.filter(h => h.index > 0 && h.alive && !h.bandit && !h.invader && s.pois.some(p => p.owner === h.index)).slice(0, 3).map(h => h.index);
      for (const h of hs) s.declareWar(h, 0, true);
      const seat = s.pois.find(p => p.owner === hs[0]), a = s.spawnArmy(hs[0], [unit('spear', 90, 'League spears')], seat, 'The league host', 'siege');
      a.league = true;
      s.coalition = { members: [...hs], since: s.time };
      s.coalition.host = { id: a.id, at: seat.id, target: s.home.id, marchAt: s.time + 120, men: 90, lead: hs[0], share: Object.fromEntries(hs.map(h => [h, 30])), theirs: [] };
      return fn(s, a, hs, headcount);
    });
  };
  const D = await import('./world/diplomacy.js');
  await check('a league member\'s peace takes its own men home, and the league goes on', () => league((s, a, hs, headcount) => {
    const out = [];
    s.makePeace(0, hs[0]);   // the lord who leads the host
    D.thinkDiplomacy(s, 11);
    const left = s.coalition.members;
    if (left.length !== 2 || left.includes(hs[0])) out.push(`members after the peace: ${left}`);
    if (!s.atWar(0, hs[1]) || !s.atWar(0, hs[2])) out.push('the peace of one made peace with another');
    if (a.gone || a.retreating || a.side === hs[0]) out.push(`the host ${a.gone ? 'is gone' : a.retreating ? 'turned for home' : 'still marches under the lord who left'}`);
    if (Math.abs(headcount(a.units) - 60) > 2) out.push(`the host has ${headcount(a.units)} of its 90 after one of three left`);
    return out;
  }));
  await check('a league member\'s peace while its host is in your village takes only its own companies out', () => league((s, a, hs, headcount) => {
    const out = [], p = s.home, t = p.town;
    a.units = ['A', 'B', 'C'].map(n => ({ ...a.units[0], name: n, count: 30 }));
    s.coalition.host.near = p.id;
    s.attackTown(a, p, p.links[0]);
    s.makePeace(0, hs[0]);
    D.thinkDiplomacy(s, 11);
    const walking = t.attackers.filter(g => g.truce), fighting = t.attackers.filter(g => !g.truce);
    const men = gs => gs.reduce((n, g) => n + g.regs.reduce((k, r) => k + r.alive, 0), 0);
    if (men(walking) !== 30 || walking.some(g => g.house !== hs[0])) out.push(`${men(walking)} walking out, of ${walking.map(g => g.house)} (30 of house ${hs[0]} meant)`);
    if (men(fighting) !== 60 || fighting.some(g => g.house === hs[0])) out.push(`${men(fighting)} still attacking, under ${fighting.map(g => g.house)}`);
    if (s.coalition.members.length !== 2 || !s.atWar(0, hs[1]) || !s.atWar(0, hs[2])) out.push(`the league after it: ${s.coalition.members}`);
    return out;
  }));
  await check('a sworn house reaches for no crown', () => league(async (s, a, hs) => {
    const R = await import('./world/rivals.js'), { FACTIONS } = await import('./world/world.js'), out = [], h = FACTIONS[hs[1]], said = [];
    s.makePeace(0, h.index);
    Object.assign(s.dip[h.index], { vassal: true, backs: true, truceUntil: Infinity });
    s.log = text => said.push(text);
    s.hooks = new Proxy({ watching: () => null }, { get: (o, k) => (k === 'herald' ? m => said.push(m.title) : k in o ? o[k] : () => {}) });
    s.meet(h.index);
    s.time = 1e5;
    Object.assign(h.ai, { stage: 1, plan: { target: s.crown, staging: h.seat, phase: 'muster', t: 0, waited: 0 } });
    R.houseMind(s, h);
    if (R.stageOf(h) > 1) out.push(`a sworn house climbed to stage ${R.stageOf(h)}`);
    if (said.some(t => /crown|Kingsbridge|win the realm/.test(t))) out.push(`it announced: ${said.find(t => /crown|Kingsbridge|win the realm/.test(t))}`);
    if (h.ai.plan?.target === s.crown) out.push('it still plans to march on Kingsbridge');
    return out;
  }));
  await check('a declined offer is not made again for a long while, unless the war changes', () => league(async (s, a, hs) => {
    const { FACTIONS } = await import('./world/world.js'), out = [], h = hs[1], H = FACTIONS[h], d = s.dip[h], offers = [];
    s.hooks = new Proxy({ watching: () => null }, { get: (o, k) => (k === 'offer' ? m => offers.push(m) : k in o ? o[k] : () => {}) });
    (await import('./world/warbook.js')).warEvent(s, 0, h, 'took', { delta: 40, place: 'Test' });   // losing, far weaker than you: it sues
    s.strength = i => (i === 0 ? 1000 : 100);
    const turn = at => { s.time = at; s.offerAt = -Infinity; D.offerFrom(s, H, d); };
    turn(1000);
    if (offers.length !== 1) return [`${offers.length} offers where one was meant`];
    offers[0].decline();
    turn(1000 + D.DECLINED_REST - 10);
    if (offers.length !== 1) out.push('the same offer came again within the rest');
    (await import('./world/warbook.js')).warEvent(s, 0, h, 'field', { delta: 5 });
    turn(1000 + D.DECLINED_REST - 5);
    if (offers.length !== 2) out.push('a battle since did not let it ask again');
    offers.at(-1).decline();
    turn(s.time + D.DECLINED_REST + 5);
    if (offers.length !== 3) out.push('it did not ask again after the rest');
    return out;
  }));
  await check('a one-sided fight settles itself after a few seconds, and says so; a close one is put to you', () => league((s, a, hs) => {
    const out = [], said = [], asked = [], unit = a.units[0];
    s.coalition = null;   // (its host is cleared away below)
    s.hooks = new Proxy({ watching: () => null }, { get: (o, k) => (k === 'ask' ? e => asked.push(e) : k === 'settled' ? (e, text) => said.push(text) : k in o ? o[k] : () => {}) });
    const meet = (yours, theirs) => {
      s.encounter = null;
      s.armies = [];
      const mine = s.spawnArmy(0, [{ ...unit, count: yours, name: 'Mine' }], s.home, 'Your army');
      const foe = s.spawnArmy(hs[0], [{ ...unit, count: theirs, name: 'Theirs' }], s.home, 'Test band');
      s.ask({ kind: 'field', army: mine, enemy: foe, poi: s.home });
      return { mine, foe };
    };
    const run = secs => { for (let i = 0; i < secs; i++) s.update(1); };
    meet(100, 90);
    run(ONE_SIDED.wait + 2);
    if (!s.encounter) out.push('a close fight settled itself');
    for (const [yours, theirs, who] of [[300, 20, 'yours'], [20, 300, 'theirs']]) {
      const { mine, foe } = meet(yours, theirs), n = said.length;
      if (asked.at(-1).auto === undefined) { out.push(`${yours} against ${theirs} waits for you`); continue; }
      run(ONE_SIDED.wait - 2);
      if (!s.encounter) out.push(`${yours} against ${theirs} settled before its time`);
      run(4);
      if (s.encounter || said.length !== n + 1) out.push(`${yours} against ${theirs} (${who} the stronger) was not settled and said`);
      else if (!said.at(-1).startsWith(yours > theirs ? 'Won' : 'Lost')) out.push(`"${said.at(-1)}"`);
    }
    meet(300, 20);
    asked.at(-1).auto = undefined;   // you take command
    run(ONE_SIDED.wait + 4);
    if (!s.encounter) out.push('it settled itself though you had taken command');
    return out;
  }));
  await check('after the crowning the goals say how the north is beaten and how far along you are', () => league(async s => {
    const G = await import('./world/goals.js'), { unit } = await import('./world/world.js'), out = [];
    if (G.northGoals(s)) return ['the north has goals before the crowning'];
    s.coalition = null;
    s.beginPart2();
    const n = G.northState(s), [g] = G.northGoals(s) || [];
    if (!n?.places || !n.campsOf || !g) return [`no state of the north: ${JSON.stringify(n)}`];
    if (G.goalNow(s)?.title !== 'Drive Norrhold back') out.push(`the village screen's goal line says ${JSON.stringify(G.goalNow(s))}`);
    if (!/Drive Norrhold back through the Gate/.test(g.text) || !g.tip.includes(`${n.camps} of ${n.campsOf}`) || !/Their host: about/.test(g.tip)) out.push(`"${g.text}" "${g.tip}"`);
    for (const p of s.pois) if (p.owner === s.invader) p.owner = 0;
    s.armies = s.armies.filter(a => a.side !== s.invader);
    s.spawnArmy(s.invader, [unit('spear', 20, 'Last of them')], s.home, 'A last host');
    if (G.northGoals(s)[0].done) out.push('done with a northern army still in the field');
    s.armies = s.armies.filter(a => a.side !== s.invader);
    if (!G.northGoals(s)[0].done) out.push('not done with no northern place or army left');
    s.checkEnd();
    if (s.winner !== 0) out.push('the goal is done and the game is not won');
    return out;
  }));
  await check('no portrait is asked for that is not painted', async () => {
    const R = await import('./world/realm.js'), out = [];
    if (/<img/.test(R.faceOf({ id: 'unpainted-check-house', lord: 'Unpainted Lord' }))) out.push('an unpainted house still asks for a portrait');
    for (const id of R.PORTRAITS) if (!(await fetch(`assets/art/portraits/${id}.png`, { method: 'HEAD' })).ok) out.push(`${id}.png is listed and not there`);
    return out;
  });
  await check('autosave held off for minutes says so', () => {
    const out = [], why = 'A village is being fought over';
    if (S.unsavedNotice(S.OVERDUE - 1, why, Date.now()) !== null) out.push('it speaks before its time');
    const said = S.unsavedNotice(S.OVERDUE, why, Date.now());
    if (!/^Not saved since .+: a village is being fought over\.$/.test(said || '')) out.push(`it says "${said}"`);
    return out;
  });
}

// ---- torches keep to their bearers (view.js) ----

// They jumped from man to man and blinked on the march (creator, 2026-11-23).
async function torchChecks() {
  group = 'Torches';
  const { BattleView } = await import('./view.js');
  const regiment = (n, T = {}) => {
    const r = { T, angle: 0, cx: 0, cz: 0 };
    r.soldiers = Array.from({ length: n }, (_, i) => ({ reg: r, alive: true, gone: false, x: (i % 20) * 1.5 - 15, z: Math.floor(i / 20) * 1.5 }));
    return r;
  };
  const of = (view, r) => view.bearersOf.call(view, r, 4);
  await check('a torch stays with its man while the ranks move, and passes on only when he falls', () => {
    const view = { bearersOf: BattleView.prototype.bearersOf }, r = regiment(60), out = [], first = [...of(view, r)];
    if (first.filter(Boolean).length !== 4) out.push(`60 men carry ${first.filter(Boolean).length} torches, not 4`);
    // the ranks turn, close up and string out
    for (let k = 0; k < 50; k++) {
      r.angle = k * 0.7;
      for (const s of r.soldiers) { s.x = Math.sin(k + s.x) * (k % 7); s.z = Math.cos(k * 3 + s.z) * 9; }
      if (of(view, r).some((s, j) => s !== first[j])) { out.push('a torch changed hands on the march'); break; }
    }
    first[1].alive = false;
    const after = of(view, r);
    if (after.filter(Boolean).length !== 4 || after[1] === first[1]) out.push('a fallen man\'s torch was not taken up');
    if ([0, 2, 3].some(j => after[j] !== first[j])) out.push('another torch changed hands when one man fell');
    return out;
  });
  await check('an engine\'s crew carries one torch', () => of({ bearersOf: BattleView.prototype.bearersOf }, regiment(30, { engine: {} })).filter(Boolean).length === 1 ? [] : ['not one']);
}

// ---- the first session (the newcomer scout, 2026-11-28) ----

// A scratch village of the world's, to try things on.
async function scratchVillage(w, stock, fn) {
  const real = w.pois.find(q => q.owner === 0 && q.town) || w.home;
  const copy = { ...real, id: 'checks-first', name: 'Newby', ban: undefined, vassal: undefined, town: null };
  const t = w.makeTown(copy, { villagers: 12, retinue: false, stock });
  copy.town = t;
  try { return await fn(t, copy); } finally { t.lost = true; }
}
// The first clear spot for a building in a village.
function spotFor(t, kind) {
  for (let r = 20; r < 90; r += 4) for (let a = 0; a < 6.3; a += 0.3) {
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (t.canPlace(kind, x, z, { free: true }).ok) return { x, z };
  }
  return null;
}
function putUp(t, kind, ready) {
  const s = spotFor(t, kind);
  return s && t.place(kind, s.x, s.z, { free: true, ready }).building;
}

async function newcomerChecks(w) {
  if (!w.home) return;
  const E = await import('./economy.js'), G = await import('./world/goals.js'), { headcount } = await import('./world/world.js');
  group = 'First session';
  await check('a good has one number everywhere: what can be spent now, with the promised wood told apart', () => scratchVillage(w, { wood: 60, stone: 5 }, t => {
    const out = [];
    const before = t.goodCount('wood').spend;
    for (let i = 0; i < 3; i++) if (!putUp(t, 'house', false)) return ['could not place a house in the test village'];
    const owed = 3 * E.BUILDINGS.house.cost.wood, c = t.goodCount('wood');
    if (before !== 60 || c.spend !== 60 - owed || c.promised !== owed) out.push(`60 wood and three house sites read as ${c.spend} to spend and ${c.promised} promised (before: ${before})`);
    if (!t.goodNotes('wood').includes(`+${owed} promised to building sites`)) out.push(`the wood tooltip says "${t.goodNotes('wood').join(' / ')}"`);
    const want = `wood: ${c.spend} to spend, needs ${c.spend + 1} (${owed} more is promised to building sites)`;
    const short = t.shortText({ wood: c.spend + 1 });
    if (short !== `Short of ${want}`) out.push(`short of wood it says "${short}"`);
    if (t.shortText({ wood: c.spend })) out.push('wood that can be paid is called short');
    t.spend({ wood: c.spend });
    const spot = spotFor(t, 'house'), r = spot && t.canPlace('house', spot.x, spot.z);
    if (r && !/to spend, needs 12/.test(r.reason || '')) out.push(`a house with no wood to spare is refused with "${r.reason}"`);
    // the hearths warning speaks in the same figures
    t.spend({ wood: t.stock.wood - 1 });
    if (t.coldNow && !t.coldText().includes(`${t.goodCount('wood').spend} wood to spend`)) out.push(`the cold hearths line says "${t.coldText()}" with ${t.goodCount('wood').spend} to spend`);
    return out;
  }));
  await check('wood still in a woodcutter\'s yard is counted once and named in the tooltip', () => scratchVillage(w, { wood: 20 }, t => {
    const hut = putUp(t, 'woodcutter', true) || t.buildings.find(b => b.kind === 'woodcutter');
    if (!hut) return null;   // no woods in reach on this ground
    t.put(hut, 'wood', 12);
    const c = t.goodCount('wood');
    return c.spend === 32 && t.goodNotes('wood').some(l => /^12 still at the woodcutters/.test(l)) ? [] : [`32 wood, 12 of it at the woodcutter, reads "${t.goodNotes('wood').join(' / ')}"`];
  }));
  await check('the stores panel\'s numbers are what can be spent', () => {
    const t = shownTown(), cells = [...document.querySelectorAll('#stock [data-g]')];
    if (!t || t.hostile || !cells.length || !window.game.current?.controls) return null;
    return sample(cells.filter(el => !el.parentElement.hidden).map(el => [el.dataset.g, +el.textContent, Math.floor(Math.max(0, t.free(el.dataset.g)) + 1e-6)])
      .filter(([, shown, real]) => Math.abs(shown - real) > 4).map(([g, shown, real]) => `the panel shows ${shown} ${g}, ${real} can be spent`));
  });
  await check('hovering a good, icon or number, tells what its number counts', () => {
    const t = shownTown(), cells = [...document.querySelectorAll('#stock [data-cell]')].filter(c => !c.hidden);
    if (!t || t.hostile || !cells.length) return null;
    return sample(cells.filter(c => c.querySelector('[title]') || !/to spend now/.test(c.dataset.tip || '')).map(c => `${c.dataset.cell}: "${c.querySelector('[title]')?.title || c.dataset.tip || 'nothing'}"`));
  });
  await check('every goal has a short name and a next step', () => scratchVillage(w, { wood: 60 }, t => G.GOALS.map(g => {
    const next = g.next?.(w, t);
    return g.short && typeof next === 'string' && next.length > 3 && next.length < 90 ? null : `"${g.text}": short "${g.short}", next "${next}"`;
  }).filter(Boolean)));
  await check('the current goal is on screen in your village', () => {
    const t = shownTown(), g = window.game;
    if (g.mode !== 'town' || !t || t.hostile || t.readOnly || !G.goalNow(w)) return null;
    const el = document.querySelector('#stock .goalline');
    return el && el.getClientRects().length && (el.dataset.tip || el.dataset.tipHeld || '').includes(G.goalNow(w).title) ? [] : ['no Goal tab under the stores saying the goal'];
  });
  // Arming is taught once (specs/FIRST_HOUR.md rule 4): on a made-up realm, so nothing real is touched.
  await check('the arming goal ticks only when men are raised or trained, not for a barracks or a later goal', () => {
    const out = [], at = G.GOALS.findIndex(g => g.own);
    const town = () => ({ population: 20, buildings: [], battle: { regs: [{ side: 0, levy: 'folk' }, { side: 0, retinue: true }] } });
    const realm = () => { const home = { owner: 0, town: town() }; return { goals: at, armed: false, home, armies: [{ side: 0, units: [{ key: 'spear', retinue: true }] }], pois: [home, { owner: 0, town: town() }] }; };
    const w1 = realm(), told = G.updateGoals(w1, {});
    if (w1.armed || G.goalDone(w1, at)) out.push('it ticked with no levy when a village was taken');
    if (G.goalAt(w1) !== at) out.push(`the step shown is ${G.goalAt(w1)}, not arming`);
    const taken = G.GOALS.findIndex(g => g.short === 'Take a free village');
    if (!G.goalDone(w1, taken) || told[0] !== G.GOALS[taken]) out.push('taking a village was not ticked and told');
    w1.pois[1].town.buildings.push({ kind: 'barracks', state: 'active' });
    w1.home.town.buildings.push({ kind: 'barracks', state: 'active' });
    G.updateGoals(w1, {});
    if (w1.armed) out.push('a barracks with nobody raised ticked it');
    w1.home.town.battle.regs.push({ side: 0, levy: 'spear' });
    const then = G.updateGoals(w1, {});
    if (!w1.armed || then[0] !== G.GOALS[at] || G.goalAt(w1) !== taken + 1) out.push('a levy raised did not tick it, say so and move on');
    const w2 = realm();
    w2.armies[0].units.push({ key: 'spear', levy: 'spear' });
    G.updateGoals(w2, {});
    if (!w2.armed) out.push('a levy in the field did not tick it');
    const w3 = { ...realm(), goals: 1 };
    w3.pois.pop();
    w3.home.town.battle.regs.push({ side: 0, levy: 'spear' });
    G.updateGoals(w3, {});
    if (w3.goals !== 1) out.push('an early barracks passed over the goals before it');
    return out;
  });
  await check('the arming tip names who makes spears and shields, from the recipe table', () => {
    const line = G.armsLine();
    return G.GOALS.find(g => g.own).tip(w).startsWith(line) && /weaponsmith makes spears from iron and planks; a carpenter makes shields/.test(line) ? [] : [`it says "${line}"`];
  });
  // The first neighbour (specs/FIRST_HOUR.md rule 1): on a copy of what the goal reads, nothing real touched.
  await check('the neighbour goal comes when the village is fed or by minute seven, names a free place and its strength, and goes when taken', () => {
    if (!w.pois.some(p => p.owner === null && p.kind !== 'camp' && p.kind !== 'crown')) return null;
    const out = [], logs = [];
    const copy = () => {
      const pois = w.pois.map(p => ({ id: p.id, name: p.name, kind: p.kind, x: p.x, z: p.z, owner: p.owner, garrison: p.garrison, visible: false, links: p.links }));
      const by = Object.fromEntries(pois.map(p => [p.id, p]));
      for (const p of pois) p.links = p.links.map(q => by[q.id]);
      return { pois, byId: by, home: by[w.home.id], goals: 1, time: 100, part: 1, rank: 'Reeve', route: w.route, log: t => logs.push(t) };
    };
    const c = copy();
    G.updateNeighbour(c);
    if (G.neighbourGoal(c)) out.push('it came before the village was fed');
    c.goals = 2; G.updateNeighbour(c);
    const n = G.neighbourGoal(c);
    if (!n) return [...out, 'it did not come once the village was fed'];
    if (n.place.owner !== null) out.push(`${n.place.name} is not a free place`);
    if (!n.text.includes(`${n.place.name}, a free`) || !n.text.includes(`about ${headcount(n.place.garrison)} men`)) out.push(`it says "${n.text}"`);
    if (!n.place.known || !logs.length) out.push('the place and its strength were not made known');
    const held = n.place.garrison;
    n.place.garrison = []; n.place.visible = true;
    if (/about 0 men/.test(G.neighbourGoal(c).text)) out.push('an emptied place is called "about 0 men"');
    n.place.garrison = held;
    n.place.owner = 0;
    if (G.neighbourGoal(c)) out.push('it stayed after the place was taken');
    n.place.owner = null; c.rank = 'Lord';
    if (G.neighbourGoal(c)) out.push('it stayed for a Lord');
    const late = copy(); late.time = G.NEIGHBOUR_BY; G.updateNeighbour(late);
    if (!G.neighbourGoal(late)) out.push('an unfed village had none by minute seven');
    return out;
  });
  // The first envoy (specs/FIRST_HOUR.md rule 2): asked of a copy of the realm's dealings, nothing real touched.
  await check('with no house met, an envoy comes by minute twenty, and each answer does what its line says', async () => {
    const D = await import('./world/diplomacy.js'), { FACTIONS } = await import('./world/world.js'), out = [];
    const H = FACTIONS.find(h => h.index && h.alive && !h.bandit && !h.invader);
    if (!H || !w.dip) return null;
    const gold = FACTIONS[0].gold;
    try {
      const run = (time, pick, known = false) => {
        const cards = [], met = new Set(), spent = [];
        const s = { time, part: 1, envoy: undefined, encounter: null, armies: [], pois: w.pois.map(p => ({ ...p, visible: false, town: null })),
          home: { x: w.home.x, z: w.home.z, name: w.home.name, owner: 0, town: { free: () => 100, spend: c => spent.push(c) } },
          dip: w.dip.map(() => ({})), houses: w.houses, people: w.people.map(p => ({ ...p, marks: [] })), knows: h => known || met.has(h), meet: h => met.add(h), log: () => {}, hooks: { offer: o => cards.push(o) } };
        FACTIONS[0].gold = 200;
        D.tendEnvoy(s);
        const c = cards[0];
        if (c && pick !== undefined) c.answers[pick].run();
        const warm = c ? aboutYou(s, c.house.index).reduce((n, m) => n + m.n, 0) : 0;
        return { s, c, warm, met, spent, gold: 200 - FACTIONS[0].gold };
      };
      const early = run(D.ENVOY.from - 10);
      if (early.c) out.push('it came before the quarter hour');
      if (!D.awaitingEnvoy(early.s)) out.push('a stranger could still send a demand ahead of the envoy');
      if (D.awaitingEnvoy(run(D.ENVOY.by, 2).s) || D.awaitingEnvoy(run(D.ENVOY.from, undefined, true).s)) out.push('demands stay held after the envoy, or with a house already met');
      if (run(D.ENVOY.by, undefined, true).c) out.push('it came though a house was already met');
      const a = run(D.ENVOY.by, 0), b = run(D.ENVOY.by, 1), n = run(D.ENVOY.by, 2), cool = run(D.ENVOY.by, 3);
      if (!a.c) return [...out, 'none came by minute twenty with no house met'];
      const who = a.c.house;
      if (!a.met.has(who.index)) out.push('the house was not met');
      if (!a.c.text.includes(who.name) || !/lies to the (north|south|east|west)/.test(a.c.text)) out.push(`the card says "${a.c.text}"`);
      if (a.gold !== D.ENVOY.gold || !(a.warm > 0)) out.push(`the gold gift took ${a.gold} and left opinion ${a.warm}`);
      if (b.spent[0]?.food !== D.ENVOY.food || b.gold || !(b.warm > 0)) out.push('the food gift did not take food and warm them');
      if (n.gold || n.spent.length || n.warm !== 0) out.push('sending nothing changed something');
      if (!(cool.warm < 0) || cool.gold || !/cool answer/.test(D.envoyLine(cool.s, who.index))) out.push('a cool answer did not cool them and be remembered');
      if (a.c.answers.some(x => !x.sub)) out.push('an answer has no line saying what it does');
    } finally { FACTIONS[0].gold = gold; }
    return out;
  });
  // The odds card can be trusted (specs/FIRST_HOUR.md rule 3): on copies of an unwalled and a walled free place.
  await check('the attack card says whose odds it gives, and that an unwalled place falls more easily stormed', async () => {
    const W = await import('./world/world.js'), C = await import('./campaign.js'), out = [];
    const free = w.pois.filter(p => p.owner === null && p.kind !== 'camp' && p.kind !== 'crown' && p.eco);
    const open = free.find(p => !W.walledPlace(p)), walled = free.find(p => W.walledPlace(p));
    const odds = (q, n) => {
      const p = { ...q, garrison: [W.unit('spear', n, 'Militia')] }, army = { units: [W.unit('sword', 20, 'Retinue')] };
      return w.autoOdds({ kind: 'assault', poi: p, army, defenders: p.garrison });
    };
    if (open) {
      const o = [20, 29, 40, 120].map(n => odds(open, n)), even = o.find(x => x.chance < 0.65 && x.led === 'likely');
      if (even && !/captains fight it.*give the orders yourself.*likely to fall/.test(C.stormLine(even))) out.push(`stormable, the card adds "${C.stormLine(even)}"`);
      if (o[3].led || C.stormLine(o[3])) out.push('against six times your number it still talks of storming it');
    }
    if (walled && [10, 20, 40].some(n => odds(walled, n).led)) out.push(`${walled.name} is walled but the card promises an easier storm`);
    return open || walled ? out : null;
  });
  await check('a troop short of arms names the workshop that makes them, from the recipe table', () => scratchVillage(w, { wood: 20 }, t => {
    const out = [];
    for (const K of Object.values(E.KITS)) for (const g of Object.keys(K.kit)) if (!E.madeBy(g)) out.push(`nothing is known to make ${g}`);
    const rack = putUp(t, 'barracks', true);
    if (!rack) return ['could not place a barracks'];
    const c = t.levyCheck('spear', rack), smith = Object.values(E.BUILDINGS).find(B => B.recipes?.some(r => r.out.spears));
    if (!c.makers?.some(m => m.startsWith('spears:') && m.includes(smith.name.toLowerCase()))) out.push(`an empty barracks short of spears names "${c.makers?.join('; ')}", not the ${smith.name.toLowerCase()}`);
    return out;
  }));
}

async function newcomerSmallChecks(w) {
  if (!w.home) return;
  const E = await import('./economy.js'), H = await import('./townhud.js'), { FACTIONS } = await import('./world/world.js'), g = window.game;
  group = 'First session';
  await check('a hire that brings a wage says it on the card, a minute', async () => {
    const Ev = await import('./world/events.js'), { wageFor } = await import('./world/treasury.js'), out = [];
    const p = w.pois.find(q => q.owner === 0 && q.town) || w.home;
    const keep = { choice: w.hooks.choice, rand: w.rand, last: w.lastEvent, at: w.eventAt ? { ...w.eventAt } : undefined };
    const cards = {};
    try {
      w.hooks.choice = ev => { cards[ev.id] = ev.choices.map(c => c.label); };
      w.rand = () => 0.5;
      for (const id of ['knight', 'tournament']) Ev.fire(w, id, p);
    } finally { w.hooks.choice = keep.choice; w.rand = keep.rand; w.lastEvent = keep.last; w.eventAt = keep.at; }
    const knights = n => `${wageFor([{ key: 'knight', count: n, elite: true }])} gold a minute`;
    if (Math.abs(wageFor([{ key: 'knight', count: 5, elite: true }]) - 5 * E.ELITE.knight.pay) > 0.1) out.push('five lances are not reckoned at five knights\' pay');
    if (!cards.knight?.[0].includes(`120 gold, then ${knights(5)}`)) out.push(`the wandering knight's card says "${cards.knight?.[0]}"`);
    if (!cards.tournament?.[1].includes(knights(4))) out.push(`the tournament card says "${cards.tournament?.[1]}"`);
    return out;
  });
  await check('Esc closes How to play, and opens nothing over it', async () => {
    const M = window.gameMenu;
    if (!M || M.isOpen || document.querySelector('.modal.open')) return null;
    const paused = M.host.pause?.get(), out = [];
    M.open('howto');
    dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await new Promise(r => setTimeout(r, 30));
    if (M.isOpen) { out.push('the menu stayed open'); M.close(); }
    if (paused !== undefined) M.host.pause.set(paused);
    return out;
  });
  await check('every answer on the attack card has a tooltip', async () => {
    if (!g?.world) return null;
    const { ENCOUNTER_TIPS } = await import('./campaign.js');
    return ['Storm it', 'Fight it', 'Auto-resolve', 'Starve them out', 'Burn the fields', 'Pull back', 'Treat with them', 'Leave it to the captain']
      .filter(k => !(ENCOUNTER_TIPS[k]?.length > 10)).map(k => `"${k}" says nothing`);
  });
  await check('work in a village asks only for sounds that exist', async () => {
    const { audio } = await import('./audio.js');
    return Object.values(E.BUILDINGS).filter(B => B.gather && B.gather.node !== 'field' && !audio.knows(B.gather.node)).map(B => `${B.name}: no sound for '${B.gather.node}'`);
  });
  await check('each moment is found when it happens and not before, and a breaking of yours is one', () => familyWorld(async (s, FACTIONS) => {
    const { MOMENTS } = await import('./ui/moments.js'), out = [];
    const found = () => Object.keys(MOMENTS).filter(k => MOMENTS[k].find(s));
    if (found().length) out.push(`a new campaign already has ${found().join(', ')}`);
    const t = s.home.town, expect = (key, why) => { if (!MOMENTS[key].find(s)) out.push(`${key}: not found ${why}`); else MOMENTS[key].title(MOMENTS[key].find(s)); };
    t.made = { arms: true, plate: true };
    expect('first-arms', 'after a weapon is made'); expect('first-plate', 'after plate is made');
    t.battle.addRegiment(0, 'household', 0, 0, 0, { count: 30 }); expect('first-guard', 'with a guard standing');
    t.battle.addRegiment(0, 'knight', 20, 0, 0, { count: 4 }); expect('first-knights', 'with knights standing');
    const c = { id: 99, name: 'the checking company', employer: 0 };
    s.companies = [c];
    if (MOMENTS['first-company'].find(s)) out.push('a company still on its way has arrived');
    t.battle.addRegiment(0, 'spear', -20, 0, 0, { count: 20, name: c.name }); expect('first-company', 'standing in the village');
    const H = FACTIONS.find(h => h.index > 0 && h.ai && !h.bandit && !h.invader && s.pois.some(p => p.owner === h.index));
    s.dip[H.index].vassal = true; expect('house-sworn', 'with a house on its knees');
    s.crowned = true;
    if (MOMENTS['house-sworn'].find(s)) out.push('the kneeling at the crowning counts');
    s.crowned = false;
    for (const p of s.pois.filter(p => p.owner === H.index)) s.takePlace(p, 0);
    s.checkBroken(H.index);
    expect('house-broken', 'after you took its last place');
    s.north = { past: [{ wave: 1, how: 'beaten back' }], hosts: [{ wave: 1 }], took: [] };
    if (MOMENTS['gate-held'].find(s)) out.push('the first wave counts as turned back while a host of it still marches');
    s.north.hosts = []; expect('gate-held', 'with the first wave gone');
    s.north.past.push({ wave: 1, how: 'took Ashford' });
    if (MOMENTS['gate-held'].find(s)) out.push('a first wave that took a place counts as turned back');
    return out;
  }));
  await check('the household guard is re-armed in the armour asked for, and filled, from its own racks', () => scratchVillage(w, { wood: 20 }, t => {
    const out = [], at = spotFor(t, 'barracks');
    if (!at || !t.place('barracks', at.x, at.z, { ready: true, free: true }).ok) return null;
    const rack = t.buildings.find(b => b.kind === 'barracks'), gold = t.purse.gold;
    const guard = () => t.battle.regs.find(r => r.side === 0 && r.T.key === 'household' && !r.gone);
    try {
      t.purse.gold = 1e5;
      Object.assign(rack.store, { leatherarmour: 0, mail: 18, armour: 0 });
      t.battle.addRegiment(0, 'household', 0, 0, 0, { count: 30, name: 'Household guard (checks() test)', armour: 'leather', shield: true });
      const short = t.refitCheck(guard(), 'mail');
      if (short.ok || !/30 mail \(18 to hand\)/.test(short.reason)) out.push(`with 18 mail on the racks it says "${short.reason || 'ok'}"`);
      if (t.refitCheck(guard(), 'leather').ok) out.push('it would re-arm them in what they wear');
      rack.store.mail = 40; t.stockCache = null;
      const r = t.refit(guard(), 'mail');
      if (!r.ok || guard().armour !== 'mail') out.push(`re-arming in mail: ${r.reason || guard().armour}`);
      if (rack.store.mail !== 10 || rack.store.leatherarmour !== 30) out.push(`the racks hold ${rack.store.mail} mail and ${rack.store.leatherarmour} leather armour, not 10 and 30`);
      if (t.guardFill(guard()).ok) out.push('a full company can be filled');
      const worn = guard();
      worn.soldiers.slice(0, 12).forEach(s => { s.alive = false; });
      Object.defineProperty(worn, 'alive', { value: 18, writable: true, configurable: true });
      Object.assign(rack.store, { swords: 12, shields: 12, mail: 12 }); t.stockCache = null;
      const c = t.guardFill(worn), purse = t.purse.gold, f = t.fillGuard(worn);
      if (!f.ok) out.push(`filling them: ${f.reason}`);
      else if (f.reg.alive !== 30 || f.reg.armour !== 'mail' || purse - t.purse.gold !== c.price) out.push(`filled to ${f.reg.alive} in ${f.reg.armour} for ${purse - t.purse.gold} gold, not 30 in mail for ${c.price}`);
    } finally {
      t.purse.gold = gold;
      for (const r of t.battle.regs.filter(r => r.T.key === 'household' && !r.gone)) t.battle.disband(r);
    }
    return out;
  }));
  await check('a reeve\'s keep offers nothing to hire, and no list of unknown companies', async () => {
    const { unlocked } = await import('./ui/unlocks.js'), out = [];
    if (unlocked({ rank: 'Reeve', pois: [] }, 'hire') || !unlocked({ rank: 'Lord', pois: [] }, 'hire')) out.push('hiring does not start at Lord');
    await scratchVillage(w, { wood: 20 }, t => {
      const unseen = [{ id: 1, known: false, name: 'a company', size: 30, unit: 'men' }];
      const hud = can => Object.assign(Object.create(H.TownHud.prototype), { town: t, can, hooks: { companies: () => unseen } });
      const html = hud(k => k !== 'hire').buildingHtml(t.keep);
      if (/data-act="(hire|co):|data-f="guardline"|unknown|Sellswords/.test(html)) out.push('the keep still offers something to hire');
      const lord = hud(() => true).buildingHtml(t.keep);
      if (!/data-f="guardline"/.test(lord) || /unknown|data-act="co:/.test(lord)) out.push('a lord with no company seen is not offered just the household guard');
      if (!/data-act="hire:household"/.test(hud(() => true).guardHtml(null))) out.push("the guard's card offers no way to raise it");
    });
    return out;
  });
  await check('looking at another tab puts down the building in hand', async () => {
    const c = g?.world ? g.current : null;
    if (g?.mode !== 'town' || !c?.st || c.look || c.town.hostile || c.st.placing) return null;
    const bar = document.getElementById('build'), tab = name => bar.querySelector(`[data-tab="${name}"]`);
    if (!tab('Gather')) return null;
    const shut = bar.classList.contains('folded'), was = bar.querySelector('.tab.on')?.dataset.tab || 'Village', out = [];
    const frames = () => new Promise(r => setTimeout(r, 120));
    if (shut || was !== 'Village') { tab('Village').click(); await frames(); }
    c.hooks.startPlacing('storehouse');
    await frames();
    tab('Gather').click();
    await frames();
    if (c.st.placing) { out.push(`still placing the ${c.st.placing} after opening Gather`); c.st.placing = null; }
    if (shut) bar.querySelector('[data-back]').click(); else tab(was).click();
    return out;
  });
  await check('a nagging line is shown once, can be put away, and rests before it comes back', async () => {
    const A = await import('./world/alerts.js'), out = [];
    const t = { underAttack: false, hostile: null, revolt: false, misery: 0, starving: false, buildings: [], foodOutlook: () => null, woodOutlook: () => null, jobsOutlook: () => ({ text: '6 of 12 without work: build a quarry' }) };
    const f = { time: 0, pois: [{ id: 'x', name: 'Xby', owner: 0, town: t }], armies: [], companies: [], vassals: [] };
    const line = () => A.alerts(f).find(a => /without work/.test(a.text));
    const first = line();
    if (!first?.nag?.length) return ['the "without work" line is not marked as one to put away'];
    A.nagShown(f, first.nag[0]);
    f.time = A.NAG.show - 5;
    if (!line()) out.push('it left before its time on screen was up');
    A.nagShown(f, first.nag[0]);
    f.time = A.NAG.show + 5;
    if (line()) out.push('it is still there after its time on screen');
    f.time = A.NAG.rest + 5;
    if (!line()) out.push('it never comes back, though the cause stands');
    A.nagDismiss(f, first.nag[0]);
    if (line()) out.push('dismissed, it stayed');
    f.time += A.NAG.rest - 10;
    if (line()) out.push('dismissed, it came back too soon');
    return out;
  });
  await check('hands without work are no business of yours when there is nothing worth building', () => scratchVillage(w, { wood: 400, stone: 300, food: 900 }, t => {
    for (const v of t.villagers) t.release(v);
    const j = t.jobsOutlook();
    return j && !/farm|woodcutter|quarry/.test(j.text) || j && /build a woodcutter, a farm or a quarry/.test(j.text) ? [`it says "${j.text}"`] : [];
  }));
}

// ---- the Muster (specs/MUSTER.md) ----

// A throwaway world of seed 7 where you hold your seat and `more` places reached from it through
// your own land, with gold to spend; the houses of the world on screen are put back after.
async function musterWorld(more, fn) {
  const { World } = await import('./world/world.js');
  return withScratchHouses(FACTIONS => {
    const make = () => {
      const s = new World(7, {}, { size: 'normal', aggression: 'normal' });
      s.hooks = new Proxy({ watching: () => null }, { get: (o, k) => (k in o ? o[k] : () => {}) });
      s.logs = []; s.log = (text, side = 0) => s.logs.push([text, side]);
      const held = [s.home];
      for (let i = 0; i < held.length && held.length <= more; i++) for (const q of held[i].links) {
        if (held.length > more || held.includes(q) || q.kind === 'camp' || q.kind === 'crown') continue;
        s.takePlace(q, 0);
        held.push(q);
      }
      s.held = held;
      FACTIONS[0].gold = 20000;
      return s;
    };
    return fn(make, FACTIONS);
  });
}
// Brings every one of your armies bound for a place to it, `secs` later.
function marchIn(s, secs = 30) {
  s.time += secs;
  for (const a of s.armies.filter(a => a.side === 0 && !a.gone && a.path.length)) {
    const to = a.path.at(-1), from = a.path.at(-2) || a.last;
    Object.assign(a, { x: to.x, z: to.z, last: to, path: [], at: to });
    s.arrive(a, to, from);
  }
}

// The same world with your places as villages, each with spare men under arms (and bows to levy at one),
// and, with `vassal`, the last of them held for you by a vassal.
async function hostWorld(fn, { more = 3, vassal = true } = {}) {
  return musterWorld(more, (make, FACTIONS) => fn(() => {
    const s = make(), [home, ...others] = s.held;
    s.notices = [];
    s.hooks = new Proxy({ watching: () => null, notice: t => s.notices.push(t) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    // (men at home for the host to take: a new campaign begins with nobody under arms, world.js OPENING)
    if (home.town && !home.town.battle.regs.some(r => r.side === 0 && !r.gone)) home.town.battle.addRegiment(0, 'sword', 0, -24, Math.PI, { count: 20, name: "Lord's retinue" }).retinue = true;
    others.forEach(p => {
      p.eco.pop = 60;
      const a = s.spawnArmy(0, [{ key: 'spear', count: 30, name: 'Spears' }, { key: 'archer', count: 24, name: 'Bows' }], p, 'Settlers');
      s.capture(p, a, 'yielded', []);
    });
    if (vassal) s.grant(others.at(-1), null);
    s.rankSeen = s.rank;
    s.logs.length = 0;
    return s;
  }, FACTIONS));
}
const sizes = list => list.reduce((n, x) => n + (x.u.count ?? x.u.alive), 0);

// Houses that thrive (specs/HOUSES.md, 2026-11-28): how a house's stewards and lord decide. Throwaway campaigns of seed 7;
// the houses on screen are put back after.
async function stewardshipChecks() {
  group = "Houses' stewardship";
  const { World, FACTIONS, headcount } = await import('./world/world.js'), H = await import('./world/holdings.js'), R = await import('./world/rivals.js');
  const AR = await import('./world/arriere.js'), C = await import('./world/companies.js'), TR = await import('./world/treasury.js');
  const run = fn => {
    const mine = [...FACTIONS];
    try {
      const s = new World(7, {}, { size: 'normal', aggression: 'normal' });
      s.hooks = new Proxy({ watching: () => null }, { get: (o, k) => (k in o ? o[k] : () => {}) });
      s.log = () => {};
      const h = FACTIONS.find(x => x.index > 0 && x.ai && !x.bandit && !x.invader && x.trait !== 'merchant' && s.pois.some(p => p.owner === x.index && p.eco?.buildings));
      return fn(s, h, () => s.pois.filter(p => p.owner === h.index && p.kind !== 'camp'));
    } finally { FACTIONS.length = 0; FACTIONS.push(...mine); }
  };
  // a house's places made up to a count's five
  const count = (s, h, own) => { for (const p of s.pois.filter(p => p.owner === null && p.kind !== 'camp' && p.kind !== 'crown').slice(0, Math.max(0, 5 - own().length))) s.takePlace(p, h.index); };
  const eco = (buildings, stock = {}, pop = 20) => ({ pop, buildings: { ...buildings }, stock: { ...stock }, glut: {}, focus: 'production', planAt: 0, grown: 0, buildCd: 1e9, level: 1, maxPop: 200, maxBuilt: 80 });

  await check('a place with a garrison and food for its people takes newcomers', () => {
    const p = { kind: 'village', eco: eco({ farm: 3, house: 8 }, { food: 600, wood: 500 }), garrison: [{ key: 'spear', count: 200, name: 'Guard' }] };
    for (let t = 0; t < 60; t += 5) H.runEconomy(p, 5, { now: t });
    const out = [];
    if (p.eco.ahead.short) out.push(`its year counts short (lowest ${Math.round(p.eco.ahead.low)} meals) with food for its 20 people and 200 men beside them`);
    if (!(p.eco.pop > 20)) out.push(`no newcomer came in a minute (${p.eco.pop.toFixed(1)} people)`);
    return out;
  });
  await check('with food short and more jobs than hands, farms are manned before any other workplace', () => {
    const e = eco({ farm: 4, woodcutter: 3, mine: 10, house: 4 }, { food: 0 }), out = [];
    const even = H.hands(e, false), lean = H.hands(e, true);
    if (!(even.food < 0.6)) out.push(`spread evenly the farms are ${Math.round(even.food * 100)}% manned: not a test of anything`);
    if (lean.food !== 1) out.push(`lean, the farms are ${Math.round(lean.food * 100)}% manned`);
    if (!(lean.wood > 0)) out.push('no hand was kept on wood');
    if (!(lean.other < even.other)) out.push('the mines were not left short-handed for the farms');
    const used = 8 * lean.food + 9 * lean.wood + 20 * lean.other;
    if (Math.abs(used - 14) > 1e-6) out.push(`14 workers are at ${used.toFixed(2)} jobs`);
    H.runEconomy({ eco: e, garrison: [] }, 5, { now: 0 });
    if (!e.lean) out.push('a place with an empty larder is not run lean');
    return out;
  });
  await check('a steward with more jobs than workers builds a home if one is wanted, never a workplace', () => {
    const jobs = { farm: 8, mine: 10 }, stock = { wood: 500, stone: 500, planks: 100, food: 500 }, out = [];
    const full = H.nextBuild(eco({ ...jobs, house: 2 }, stock));   // 24 homes, 20 people: a home is wanted
    if (full !== 'house') out.push(`with its homes filling it would build ${full}`);
    for (const [what, e] of [['planning', eco({ ...jobs, house: 8 }, stock)], ['growing', { ...eco({ ...jobs, house: 8 }, stock), planAt: 99, rests: 0 }], ['hungry', { ...eco({ ...jobs, house: 8 }, stock), hungry: true }]]) {
      const k = H.nextBuild(e);
      if (k && ['farm', 'mine', 'smelter', 'woodcutter', 'quarry', 'carpenter', 'mill', 'bakery'].includes(k)) out.push(`${what}, with homes to spare, it would build a ${k}`);
    }
    return out;
  });
  await check('a house short of its ban\'s price buys no wares and trains nobody; a call leaves a minute\'s wages', () => run((s, h, own) => {
    const out = [];
    count(s, h, own);
    const price = AR.banCost(s, h), p = own().find(q => q.eco?.buildings);
    const shop = gold => { h.gold = gold; for (const o of FACTIONS) o.shopAt = o === h ? 0 : 1e9; s.rand = () => 0.5; TR.tickMarkets(s, 5); return gold - h.gold; };
    if (!(price > 500)) out.push(`a count of five places pays ${price} for its ban: not a test`);
    else {
      if (shop(price)) out.push(`with only its ban's price (${price} gold) it bought wares`);
      if (!shop(price + 2000)) out.push('with gold well over its ban it bought no wares: not a test');
    }
    Object.assign(p.eco.stock, { spears: 80, swords: 80, shields: 80, leatherarmour: 80, mail: 80, armour: 80, bows: 80, arrows: 900 });
    p.eco.buildings.barracks = 1;
    h.ai.stage = 1;
    const train = gold => { h.gold = gold; p.eco.drilling = null; p.garrison = [{ key: 'spear', count: 40, name: 'Veterans', xp: 9 }]; s.trainAt(p, p.eco, h, 5, 'barracks'); return !!p.eco.drilling; };
    if (!train(price + 2000)) out.push('rich, its barracks drilled nobody: not a test');
    else if (train(price)) out.push(`with only its ban's price it drilled men`);
    const bill = C.wageBill(s, h.index);
    h.gold = bill + 90;
    const called = AR.houseBan(s, h, 1000);
    if (!called.length) out.push('with its wages and 90 gold it called nobody');
    if (h.gold < bill - 1e-6) out.push(`a call left it ${Math.round(h.gold)} gold against ${Math.round(bill)} a minute of wages`);
    return out;
  }));
  await check('a man sent home hungry is not drafted again for five minutes; wages past income stand men down', () => run((s, h, own) => {
    const out = [];
    const e = { ...eco({ house: 4 }, { spears: 40, shields: 40 }, 12), now: 100 }, g = [{ key: 'spear', count: 5, name: 'Guard', armour: 'none', shield: true }];
    H.standDown(e, g, 5, null, { until: 100 + H.HUNGRY_HOLD });
    const drafted = (now, threatened) => H.arm({ ...e, now, stock: { ...e.stock } }, 6, 12, 'none', threatened).reduce((n, u) => n + u.count, 0);
    if (drafted(101, false)) out.push('men just sent home hungry were drafted again');
    if (!drafted(101, true)) out.push('with a foe at hand they could not be drafted');
    if (!drafted(101 + H.HUNGRY_HOLD, false)) out.push('five minutes on they still could not be drafted');
    const p = own().find(q => q.eco?.buildings);
    p.eco.unfedAt = s.time;
    h.ai.purse = { income: 1000, bill: 0 };
    if (R.mayDraft(s, h, p, 40)) out.push('it drafts into a garrison that has just gone unfed');
    p.eco.unfedAt = null;
    h.ai.purse = { income: 100, bill: 90 };
    if (R.mayDraft(s, h, p, 40)) out.push('it drafts with wages at 90% of its income');
    if (!R.mayDraft(s, h, p, 4)) out.push('it will not fill the home guard that draws no wage');
    p.garrison = [{ key: 'spear', count: 40, name: 'Spears' }, { key: 'maa', count: 60, name: 'Men-at-arms', elite: true }];
    for (const q of own()) if (q !== p) q.garrison = [];
    h.gold = 0;
    s.time = 100;
    R.houseMind(s, h);
    // (all the house's men of a kind, wherever the think sent them)
    const of = key => [...own().map(q => q.garrison), ...s.armies.filter(a => a.side === h.index).map(a => a.units)].flat().filter(u => u.key === key).reduce((n, u) => n + u.count, 0);
    if (!(of('maa') < 60)) out.push(`with wages of ${Math.round(h.ai.purse.bill)} against ${Math.round(h.ai.purse.income)} it stood down no man-at-arms`);
    if (of('spear') < 40) out.push('it stood down spears before its dearest men');
    return out;
  }));
  await check('standing down returns armour and shields with the weapons, and leaves hired men alone', () => {
    const e = eco({ house: 4 }, {}), g = [{ key: 'sellsword', count: 10, name: 'the Grey Company' }, { key: 'spear', count: 5, name: 'Mail', armour: 'mail', shield: true }], out = [];
    H.standDown(e, g, 15);
    if (!(e.stock.spears >= 5 && e.stock.shields >= 5 && e.stock.mail >= 5)) out.push(`5 spearmen in mail with shields gave back ${JSON.stringify(e.stock)}`);
    if (g.find(u => u.key === 'sellsword')?.count !== 10 || e.pop !== 25) out.push(`hired men became the house's people (${e.pop} people, ${headcount(g)} under arms)`);
    return out;
  });
  await check('a house hires a company only if its income covers every wage, its companies\' too', () => run((s, h, own) => {
    const out = [];
    count(s, h, own);
    s.declareWar(h.index, FACTIONS.find(x => x !== h && x.index > 0 && x.ai && !x.bandit && !x.invader).index);
    s.companies = C.makeCompanies(s);
    for (const c of s.companies) { c.home = null; c.back = 0; c.away = false; }
    h.gold = 100000;
    const seat = own()[0], mine = () => s.companies.filter(c => c.employer === h.index);
    C.rivalHire(s, h, seat, TR.wagesOf(s, h.index).gold + 1000);
    if (mine().length !== 1) return [`with income to spare it hired ${mine().length} companies: not a test`];
    // an income a little short of a second: the soldiers' wages and the cheapest free company's, but not the first company's too
    const cheapest = Math.min(...s.companies.filter(c => c.employer === null).map(C.fullWage));
    C.rivalHire(s, h, seat, TR.wagesOf(s, h.index).gold + cheapest + C.fullWage(mine()[0]) * 0.5);
    if (mine().length !== 1) out.push('it hired a second company its income could not pay beside the first');
    return out;
  }));
}

async function musterChecks() {
  const A = await import('./world/arriere.js'), { wageBill } = await import('./world/companies.js'), M = await import('./world/muster.js'), { headcount, FACTIONS: HOUSES } = await import('./world/world.js'), { snapshot, loadGame } = await import('./world/save.js');
  const HOSTMEN = s => [...M.yours(s)].filter(x => !x.wounded && x.u.hostId !== undefined);
  group = 'Muster';
  await check('the ban is kept per place: calling one leaves the next ready; its clock starts on arrival, or five minutes on; sent home, it rests', () => musterWorld(3, make => {
    const s = make(), out = [], [home, B, C] = s.held, R = A.ARRIERE, per = R.per[s.rank], of = p => A.yourLevies(s).filter(u => u.src === p.id);
    const men = p => of(p).reduce((n, u) => n + (u.count ?? u.alive), 0);
    const call = (at, p) => M.musterHost(s, at, new Set([`ban:${p.id}`]));
    const first = call(home, B);
    if (!first.ok) return [`calling ${B.name} was refused: ${first.why}`];
    if (men(B) !== per) out.push(`${B.name} sent ${men(B)} men, not ${per}`);
    if (A.banState(s, B).is !== 'out') out.push(`${B.name} is ${A.banState(s, B).is} after being called`);
    if (A.banState(s, C).is !== 'ready') out.push(`${C.name}, not called, is ${A.banState(s, C).is}`);
    if (of(B).some(u => !A.waiting(u))) out.push('a column on the road has started its term before any march');
    marchIn(s, 40);
    A.tickArriere(s);
    if (of(B).some(u => !A.waiting(u))) out.push('reaching the muster started its term');
    if (A.banState(s, B).is !== 'out' || !A.banState(s, B).waiting) out.push(`${B.name} is not out and waiting`);
    const second = call(home, home);
    if (!second.ok || of(home).some(u => !A.waiting(u))) out.push('men called at the muster itself start their term before the march');
    const army = M.marchHost(s, first.host.id, home, 0), far = s.held.find(p => p !== home);
    if (!army || !s.order(army, far)) return [...out, 'the host would not march'];
    s.time += 90;
    A.tickArriere(s);
    for (const p of [B, home]) {
      if (!of(p).length || of(p).some(u => Math.abs(u.until - s.time - R.serve) > 1e-6)) out.push(`as the host marches ${p.name}'s men have ${of(p).map(u => Math.round(u.until - s.time))} s, not ${R.serve}`);
      if (Math.abs(A.banState(s, p).secs - R.serve) > 1e-6) out.push(`${p.name} reads ${Math.round(A.banState(s, p).secs)} s to go, its men ${R.serve}`);
    }
    A.sendBanHome(s, [B]);
    if (men(B)) out.push(`${men(B)} of ${B.name}'s men still serve after being sent home`);
    if (A.banState(s, B).is !== 'resting' || Math.abs(A.banState(s, B).secs - R.rest) > 1e-6) out.push(`sent home, ${B.name} is ${A.banState(s, B).is} for ${Math.round(A.banState(s, B).secs)} s, not resting ${R.rest}`);
    if (men(home) !== per) out.push(`sending ${B.name} home took men of ${home.name} too`);
    if (A.arrierePlan(s, home).places.some(p => p === B || p === home)) out.push('a place out or resting is offered again');
    s.time += R.rest + 1;
    if (A.banState(s, B).is !== 'ready') out.push(`${B.name} is not ready after its rest`);
    return out;
  }));
  const picksOf = (s, home, groups) => new Set(M.musterRows(s, home).filter(r => r.ok && groups.includes(r.group)).map(r => r.key));
  const MIX = ['here', 'villages', 'vassals', 'ban'];
  await check('the plan\'s total is what the call raises, in men and gold: banners, the ban and a mix', () => hostWorld(make => {
    const out = [];
    for (const groups of [['villages', 'vassals'], ['ban'], MIX]) {
      const s = make(), home = s.held[0], picks = picksOf(s, home, groups), P = M.musterPlan(s, home, picks);
      const gold = HOUSES[0].gold;
      if (!P.ok) { out.push(`${groups}: refused, ${P.why}`); continue; }
      const r = M.musterHost(s, home, picks), got = sizes(HOSTMEN(s));
      if (got !== P.men || r.men !== P.men) out.push(`${groups}: the plan said ${P.men} men; ${got} bear the host's mark, the call says ${r.men}`);
      if (Math.abs(gold - HOUSES[0].gold - P.gold) > 1e-6) out.push(`${groups}: the plan said ${P.gold} gold; it cost ${gold - HOUSES[0].gold}`);
      for (const g of groups) if (!P.picked.some(x => x.group === g)) out.push(`the test world offers nothing in ${g}`);
    }
    return out;
  }));
  await check('one Muster is one host: every man of it marked, one log line and one notice, and March the host takes it out as one army', () => hostWorld(make => {
    const out = [], s = make(), home = s.held[0], r = M.musterHost(s, home, picksOf(s, home, MIX));
    if (!r.ok) return [r.why];
    if (s.logs.length !== 1) out.push(`${s.logs.length} log lines for one call: ${s.logs.map(l => l[0]).join(' | ')}`);
    if (s.notices.length !== 1) out.push(`${s.notices.length} notices for one call`);
    const ids = new Set(HOSTMEN(s).map(x => x.u.hostId));
    if (ids.size !== 1) out.push(`${ids.size} host marks from one call`);
    if (!s.armies.some(a => a.musterFor === r.host.id)) out.push('no column set out');
    marchIn(s, 40);
    if (s.armies.some(a => a.side === 0 && !a.gone && a.musterFor)) out.push('a column is still on its way after arriving');
    if (s.logs.some(l => / marched into | joins /.test(l[0]))) out.push(`a column said so on arrival: ${s.logs.map(l => l[0]).join(' | ')}`);
    const after = sizes(HOSTMEN(s));
    if (after !== r.men) out.push(`${r.men} mustered, ${after} still bear the mark once in`);
    const st = M.hostStatus(s, r.host);
    if (st.here !== r.men || st.coming) out.push(`it reads ${st.here} here and ${st.coming} coming of ${r.men}`);
    const army = M.marchHost(s, r.host.id, home);
    if (!army) return [...out, 'March the host gave no army'];
    const others = s.armies.filter(a => a !== army && !a.gone && a.side === 0 && a.units.some(u => u.hostId === r.host.id));
    if (others.length) out.push(`${others.length + 1} armies, not one`);
    const n = army.units.reduce((k, u) => k + u.count, 0);
    if (n !== Math.min(r.men, s.armyCap) && !(r.men > s.armyCap && n <= s.armyCap)) out.push(`the army holds ${n} of ${r.men}`);
    if (army.name !== r.host.name) out.push(`the army is called ${army.name}`);
    return out;
  }));
  await check('a host stays a host: it takes a place, marches on less the garrison left, is saved, and is disbanded home', () => hostWorld(make => {
    const out = [], s = make(), home = s.held[0], r = M.musterHost(s, home, picksOf(s, home, MIX));
    marchIn(s, 40);
    const army = M.marchHost(s, r.host.id, home), size = army.units.reduce((n, u) => n + u.count, 0);
    const target = s.held.flatMap(p => p.links).find(q => q.owner !== 0 && q.kind !== 'camp' && q.eco);
    if (!target) return ['no place beside yours to take in the test world'];
    army.last = home;
    s.capture(target, army, 'yielded', []);
    const inTown = () => target.town.garrison().filter(g => g.hostId === r.host.id).reduce((n, g) => n + g.alive, 0);
    if (inTown() !== size) out.push(`${size} went in, ${inTown()} bear the mark there`);
    if (r.host.at !== target.id) out.push('the host is not reckoned to be where it went in');
    const MP = M.marchPlan(s, r.host, target);
    if (MP.stay < 20) out.push(`the default garrison is ${MP.stay} men, less than the guard`);
    if (MP.men + MP.stay !== size) out.push(`${MP.men} to march and ${MP.stay} to stay of ${size}`);
    const on = M.marchHost(s, r.host.id, target), n = on?.units.reduce((k, u) => k + u.count, 0);
    if (n !== MP.men) out.push(`March the host on took ${n}, not ${MP.men}`);
    if (s.armies.filter(a => !a.gone && a.side === 0 && a.units.some(u => u.hostId === r.host.id)).length !== 1) out.push('it marched on as more than one army');
    // a save keeps every mark
    const tally = w2 => HOSTMEN(w2).map(x => `${x.u.hostId}/${x.u.src ?? '-'}/${x.u.vas ?? '-'}/${x.u.until ? 'ban' : '-'}:${x.u.count ?? x.u.alive}`).sort().join(' ');
    const before = tally(s), s2 = loadGame(JSON.parse(JSON.stringify(snapshot(s))), s.hooks);
    if (tally(s2) !== before) out.push('a save and reload changed the marks');
    if (!s2.hosts?.some(h => h.id === r.host.id && h.name === r.host.name && h.marched)) out.push('a save lost the host');
    // disbanded: no mark left; the ban home at once, the rest on their way
    const lv = HOSTMEN(s2).filter(x => x.u.until).length;
    // (everyone under arms anywhere, or just stood down into a village as a villager)
    const everyone = () => sizes([...M.yours(s2)].filter(x => !x.wounded && !x.u.until)) + s2.pois.reduce((n, p) => n + (p.town ? p.town.population : 0), 0)
      - s2.pois.reduce((n, p) => n + (p.town ? p.town.garrison().reduce((k, g) => k + (g.levy ? g.alive : 0), 0) : 0), 0);
    const had = everyone();
    // part of it left as a garrison on the way, so a village holds men raised elsewhere when it is disbanded
    const d = M.disbandHost(s2, r.host.id);
    if (!d.ok) return [...out, d.why];
    marchIn(s2, 400);
    const got = everyone();
    if (Math.abs(got - had) > 0.5) out.push(`disbanding changed the number of your people from ${had} to ${got}`);
    if (HOSTMEN(s2).length) out.push('men still bear the mark after it was disbanded');
    if (s2.armies.some(a => !a.gone && a.name === r.host.name)) out.push('an army still goes by the disbanded host\'s name');
    if (lv && A.yourLevies(s2).length) out.push('the ban still serves after the host was disbanded');
    if (s2.armies.some(a => a.parted && !a.gone)) out.push('men going home never got there');
    if ((s2.hosts || []).length) out.push('the disbanded host is still on the books');
    return out;
  }));
  // (the sources themselves: a path nobody calls on this screen would not show otherwise)
  await check('one way to raise men: nothing reads or writes the old single ban, and none of the old buttons or calls is left', async () => {
    const out = [], files = ['campaign', 'realmscreen', 'mustersheet', 'world/world', 'world/arriere', 'world/muster', 'world/save', 'world/vassals', 'world/diplomacy', 'world/rivals', 'world/threat', 'world/alerts'];
    const gone = [/\bw(orld)?\.arriere\b/, /\bh\.arriere\b/, /'arriere',\s*'leagues'/, /data-act="(banners|arriere|gather)"/, /\b(callBanners|callArriere|askBanners|askArriere|gatherAt|callToArms\(v,|stageColumns)\b/];
    for (const f of files) {
      const r = await fetch(new URL(`./${f}.js`, import.meta.url));
      if (!r.ok) { out.push(`${f}.js did not load (${r.status})`); continue; }
      const text = await r.text();
      for (const re of gone) { const m = text.match(re); if (m) out.push(`${f}.js still has "${m[0]}"`); }
    }
    if (document.querySelector('[data-act="banners"], [data-act="arriere"], [data-act="gather"]')) out.push('an old muster button is on screen');
    return out;
  });
  await check('the sheet shows the plan it carries out: its rows, totals and the one button', async () => {
    const { MusterSheet } = await import('./mustersheet.js'), S = MusterSheet.shown, g = window.game;
    if (!S || !g?.world || g.mode !== 'world' || g.world.rank === 'Reeve') return null;
    const was = S.open, keep = [S.dest, S.picks, S.only], open = S.magesOpen, out = [];
    S.magesOpen = true;   // (past three the mages are one line: unfolded here, so each can be counted)
    S.show();
    S.leading = S.banOpen = true; S.update(true);   // (who leads and the ban are one line each: unfolded to be counted)
    const P = M.musterPlan(g.world, S.dest, S.picks), el = S.el;
    // (the mage line's own ticks are not rows of the plan; mages waiting elsewhere are drawn a place at a time)
    const drawn = [...el.querySelectorAll('input[data-row]')].filter(i => !i.dataset.row.startsWith('mages') && i.dataset.row !== 'ban' && !i.dataset.row.startsWith('no:'));
    const grouped = P.rows.filter(r => r.away && !drawn.some(i => i.dataset.row === r.key));
    const ticked = [...drawn.filter(i => i.checked).map(i => i.dataset.row), ...grouped.filter(r => P.picked.some(x => x.key === r.key)).map(r => r.key)].sort().join(), want = P.picked.map(r => r.key).sort().join();
    if (ticked !== want) out.push(`ticked ${ticked}, the plan holds ${want}`);
    const foot = ['total', 'gold'].map(k => el.querySelector(`footer.totals [data-f="${k}"]`)?.title || '');
    if (!foot[0].startsWith(`${P.total.toLocaleString('en-GB')} of ${P.cap.toLocaleString('en-GB')} men`)) out.push(`the foot says "${foot[0]}", the plan ${P.total} of ${P.cap}`);
    if (!foot[1].startsWith(`${P.gold.toLocaleString('en-GB')} gold`)) out.push(`the foot names no ${P.gold} gold`);
    if (el.querySelectorAll('footer button').length !== 1 || el.querySelector('footer button').disabled === P.ok) out.push('the Muster button does not match the plan');
    if (drawn.length + grouped.length !== P.rows.length) out.push(`${drawn.length + grouped.length} rows drawn of ${P.rows.length}`);
    // each regiment of a place's row has a tick of its own under it
    const regs = P.rows.filter(r => r.ok && r.regs).reduce((n, r) => n + r.regs.length, 0), ticks = el.querySelectorAll('input[data-row^="no:"]').length;
    if (ticks !== regs) out.push(`${ticks} regiment ticks for ${regs} regiments`);
    S.hide();
    [S.dest, S.picks, S.only] = keep;
    S.magesOpen = open;
    if (was) { S.el.hidden = false; S.html = null; S.update(true); }
    return out;
  });
  await check('a house\'s ban is kept per place on the same rules: called nearest first, clock on arrival', () => musterWorld(0, (make, FACTIONS) => {
    const out = [], R = A.ARRIERE;
    const s = make(), h = FACTIONS.find(x => x.index > 0 && x.ai && !x.bandit && !x.invader && s.pois.filter(p => p.owner === x.index && p.kind !== 'camp').length >= 3);
    if (!h) return ['no house of three places in the test world'];
    const places = s.pois.filter(p => p.owner === h.index && p.kind !== 'camp'), dest = places[0], per = R.per[A.rankOf(places.length)];
    const keeps = () => wageBill(s, h.index);   // a call leaves a minute's wages in the purse
    h.gold = per * R.gold + keeps();   // one place's worth
    if (A.houseCall(s, h, dest) !== per) out.push('a purse for one place did not call one place');
    if (A.banState(s, dest).is !== 'out') out.push(`the muster, nearest to itself, was not the place called`);
    if (places.slice(1).some(p => A.banState(s, p).is !== 'ready')) out.push('a place it did not call is not ready');
    h.gold = 30 + keeps();
    if (A.houseCall(s, h, dest)) out.push('with some of its ban out, a purse short of a whole place still called a handful');
    h.gold = per * R.gold + keeps();
    const men = A.houseCall(s, h, dest);
    const col = s.armies.find(a => a.side === h.index && a.units.some(u => u.until));
    if (men && col) {
      const src = s.byId[col.units[0].src];
      s.time += 40;
      Object.assign(col, { x: dest.x, z: dest.z, path: [], at: dest });
      s.arrive(col, dest, src);
      if (!A.banState(s, src).waiting) out.push(`${src.name}'s term started when its column arrived, before any march`);
      const host = s.spawnArmy(h.index, dest.garrison.splice(0), dest, 'A host');
      s.order(host, places[1]);
      A.tickTerms(s);
      if (Math.abs(A.banState(s, src).secs - R.serve) > 1e-6) out.push(`${src.name}'s term did not start when its host marched`);
    } else out.push('the second place of the house sent no column');
    return out;
  }));
}

async function trackpadChecks() {
  group = 'Trackpad';
  const W = await import('./ui/wheel.js'), C = await import('./controls.js'), g = window.game;
  const ev = (o, at = 0) => ({ deltaX: 0, deltaY: 0, deltaMode: 0, ctrlKey: false, timeStamp: at, preventDefault() {}, clientX: innerWidth / 2, clientY: innerHeight / 2, ...o });
  const fresh = () => ({ at: -1e9, swipe: false });
  await check('a mouse wheel zooms, a pinch zooms, a two-finger swipe pans', () => {
    const out = [], want = (what, e, kind, mode = 'pan') => { const got = W.wheelMeaning(e, fresh(), mode); if (got !== kind) out.push(`${what}: ${got}, not ${kind}`); };
    want('a wheel notch on Windows', ev({ deltaY: 100, wheelDeltaY: -120 }), 'zoom');
    want('a wheel notch on a Mac', ev({ deltaY: 4.000244140625, wheelDeltaY: -120 }), 'zoom');
    want('a wheel notch in Safari', ev({ deltaY: -4.000244140625, wheelDeltaY: 12 }), 'zoom');
    want('a wheel in Firefox, in lines', ev({ deltaY: 3, deltaMode: 1 }), 'zoom');
    want('a swipe up', ev({ deltaY: -3, wheelDeltaY: 9 }), 'pan');
    want('a swipe sideways', ev({ deltaX: 12, wheelDeltaY: 0 }), 'pan');
    want('a swipe with fractional steps', ev({ deltaY: 1.5 }), 'pan');
    want('a pinch', ev({ deltaY: -2.5, ctrlKey: true }), 'pinch');
    want('a swipe with swipes set to zoom', ev({ deltaY: -3, wheelDeltaY: 9 }), 'zoom', 'zoom');
    const one = fresh();
    W.wheelMeaning(ev({ deltaY: 3, wheelDeltaY: -9 }, 1000), one, 'pan');
    if (W.wheelMeaning(ev({ deltaY: 80, wheelDeltaY: -240 }, 1016), one, 'pan') !== 'pan') out.push('a swipe gathering speed turned into a zoom');
    if (W.wheelMeaning(ev({ deltaY: 100, wheelDeltaY: -120 }, 3000), one, 'pan') !== 'zoom') out.push('a wheel after a swipe did not zoom');
    if (W.zoomStep(ev({ deltaY: 100 }), 'zoom') !== Math.pow(1.0015, 100)) out.push('the mouse wheel no longer zooms as it did');
    return out;
  });
  await check('the camera on screen answers them so', () => {
    const c = g?.world ? (g.mode === 'world' ? g.worldControls : g.current?.controls) : g?.controls;
    if (!c || W.swipeMode() !== 'pan') return null;
    const keep = { ...c.cam }, out = [];
    // (each a second apart, so none counts as part of the gesture before it)
    let at = performance.now();
    const run = o => { Object.assign(c.cam, keep, { dist: 120 + (g?.mode === 'world' ? 300 : 0) }); const was = { ...c.cam }; c.onWheel(ev(o, at += 1000)); return { moved: Math.hypot(c.cam.x - was.x, c.cam.z - was.z), zoomed: c.cam.dist / was.dist }; };
    const swipe = run({ deltaX: 40, deltaY: 0 }), wheel = run({ deltaY: 100, wheelDeltaY: -120 }), pinch = run({ deltaY: 5, ctrlKey: true });
    Object.assign(c.cam, keep);
    if (!(swipe.moved > 1 && swipe.zoomed === 1)) out.push(`a swipe moved ${swipe.moved.toFixed(1)} and zoomed ×${swipe.zoomed.toFixed(2)}`);
    if (!(wheel.zoomed > 1.1)) out.push(`a wheel notch zoomed ×${wheel.zoomed.toFixed(2)}`);
    if (!(pinch.zoomed > 1.02)) out.push(`a pinch zoomed ×${pinch.zoomed.toFixed(2)}`);
    return out;
  });
  await check('Move and Attack, then a click, give the orders a right-click would', () => {
    if (document.querySelector('body.order-move, body.order-attack')) return null;
    const out = [], reg = { side: 0, T: {}, cx: 0, cz: 0, angle: 0, gone: false }, foe = { side: 1 };
    const give = (kind, under) => {
      const did = [];
      const me = { drag: null, selection: new Set([reg]), hooks: {}, view: {}, lastOrder: null, cam: { yaw: 0 },
        battle: { walls: { any: false }, orderMove: (s, x, z) => did.push(`move ${x},${z}`), orderAttack: () => did.push('attack'), orderPlayerAttack: () => did.push('attack'), event: () => did.push('asked'), hurry() {} },
        groundAt: () => ({ x: 30, z: 40 }), structAt: () => null, regAt: () => under };
      C.askOrder(kind);
      C.Controls.prototype.onDown.call(me, ev({ button: 0 }));
      C.Controls.prototype.onUp.call(me, ev({ button: 0 }));
      const still = C.askedOrder();
      C.askOrder(null);
      return `${did.join(' ')}${still ? ' (still asking)' : ''}`;
    };
    for (const [what, kind, under, want] of [['Move on open ground', 'move', null, 'move 30,40'], ['Move onto an enemy', 'move', foe, 'move 30,40'], ['Attack on an enemy', 'attack', foe, 'attack'], ['Attack on open ground', 'attack', null, 'asked (still asking)']]) {
      const got = give(kind, under);
      if (got !== want) out.push(`${what}: "${got}", not "${want}"`);
    }
    return out;
  });
  await check('the orders bar has Move and Attack, and Controls says how to turn without a middle button', async () => {
    const out = [], { controlsFor } = await import('./ui/controlslist.js');
    const bar = document.getElementById('orders');
    if (bar && !(bar.querySelector('[data-c="move"]') && bar.querySelector('[data-c="attack"]'))) out.push('no Move or Attack button on the orders bar');
    const rows = controlsFor().flatMap(([, r]) => r.map(([k]) => k)).join(' | ');
    if (!/(Alt|Option)-drag/.test(rows) || !/pinch/i.test(rows)) out.push(`Controls lists: ${rows}`);
    return out;
  });
}

// ---- outlaws in three sizes (specs/OUTLAWS.md) ----
// A throwaway campaign for the hideouts: the outlaws' own clock only, nothing else moving.
async function outlawWorld(fn, options = {}) {
  const { World, FACTIONS, headcount } = await import('./world/world.js'), O = await import('./world/outlaws.js');
  return withScratchHouses(() => {
    const make = (extra = {}) => {
      const s = new World(7, {}, { size: 'normal', aggression: 'normal', ...options, ...extra });
      s.said = [];
      s.heralds = [];
      s.offers = [];
      s.hooks = new Proxy({ watching: () => null, herald: m => s.heralds.push(m), offer: o => s.offers.push(o) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
      s.log = text => s.said.push(text);
      return s;
    };
    return fn({ make, O, FACTIONS, headcount });
  });
}
async function outlawChecks() {
  group = 'Outlaws';
  const P = await import('./world/pounce.js'), { snapshot, loadGame } = await import('./world/save.js');
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  await check('no hideout springs up before its first minute, never more than the table allows, and none in sight of a garrison or a watchtower', () => outlawWorld(({ make, O, headcount }) => {
    const out = [];
    for (const aggression of ['normal', 'gentle']) {
      const s = make({ aggression }), T = O.outlawsT(s), max = O.maxHideouts(s), seen = new Set();
      // (one place keeps a watchtower)
      const tower = s.pois.find(p => p.owner === null && p.kind !== 'camp' && p.eco?.buildings);
      tower.eco.buildings.watchtower = 1;
      for (s.time = 0; s.time < 12000 && out.length < 6; s.time += 10) {
        O.tickOutlaws(s, 10);
        const now = O.hideouts(s);
        if (now.length > max) out.push(`${aggression}: ${now.length} hideouts at once, the table allows ${max}`);
        for (const h of now.filter(h => !seen.has(h.id))) {
          seen.add(h.id);
          if (s.time < T.first) out.push(`${aggression}: one sprang up at second ${s.time}, before ${T.first}`);
          const men = headcount(h.garrison);
          if (men < T.men[0] || men > T.men[1]) out.push(`${aggression}: one began with ${men} men`);
          for (const p of s.pois.filter(p => !p.hideout && p.owner !== s.bandits)) {
            if (P.menAt(p) >= T.watch.garrison && dist(p, h) < T.watch.reach) out.push(`${h.name} is ${Math.round(dist(p, h))} from ${p.name} and its ${P.menAt(p)} men`);
            if (P.tower(p) && dist(p, h) < T.watch.tower) out.push(`${h.name} is ${Math.round(dist(p, h))} from the watchtower at ${p.name}`);
          }
          if (s.roads.some(r => { const dx = r.b.x - r.a.x, dz = r.b.z - r.a.z, t = Math.max(0, Math.min(1, ((h.x - r.a.x) * dx + (h.z - r.a.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(h.x - r.a.x - dx * t, h.z - r.a.z - dz * t) < T.fromRoad - 1; })) out.push(`${h.name} stands on a road`);
        }
      }
      if (!seen.size) out.push(`${aggression}: no hideout in three hours of an unwatched realm`);
    }
    const N = O.OUTLAWS_T.normal, G = O.OUTLAWS_T.gentle;
    if (!(G.first > N.first && Object.keys(N.max).every(k => G.max[k] <= N.max[k]))) out.push('the gentle row is no gentler');
    return out;
  }));
  const { orderHint } = await import('./ui/orderhint.js');
  await check('a hideout is reached by its own track and never marched through; it is hidden till seen, and a save keeps it', () => outlawWorld(({ make, O, headcount }) => {
    const out = [], s = make();
    s.time = 2000;
    const q = O.findSpot(s);
    if (!q) return ['no spot found on a fresh map'];
    const h = O.addHideout(s, q, 20);
    s.updateVision();
    if (h.visible || h.seen) out.push('seen the moment it sprang up');
    const r = s.route(s.home, h);
    if (!r.path.length || r.path.at(-1) !== h || !Number.isFinite(r.length)) out.push('no way to march on it');
    for (const a of s.pois) for (const b of [s.home, s.crown]) if (a !== h && s.route(b, a).path.includes(h)) out.push(`the road from ${b.name} to ${a.name} runs through it`);
    if (h.links.some(p => p.links.includes(h))) out.push('a place links back to it');
    // an army sent there is never led through a place it would have to fight
    const scout = s.spawnArmy(0, [{ key: 'spear', count: 40, name: 'Spears' }], s.home, 'checks scouts');
    s.order(scout, h);
    const fought = scout.path.filter(p => p !== h && s.canAttack(0, p));
    if (fought.length) out.push(`marching on it leads through ${fought.map(p => p.name).join(', ')}`);
    if (/Stops at/.test(orderHint(s, scout, h)?.text || '')) out.push(`the pointer says the march stops on the way: ${orderHint(s, scout, h).text}`);
    Object.assign(scout, { x: h.x, z: h.z, at: h, last: h, path: [] });
    s.order(scout, s.home);
    if (scout.path.at(-1) !== s.home || scout.path.some(p => s.canAttack(0, p))) out.push('coming away from it leads through a place to be fought');
    s.removeArmy(scout);
    const host = s.spawnArmy(0, [{ key: 'spear', count: 40, name: 'Spears' }], s.home, 'checks army');
    if (!s.order(host, h)) out.push('an army will not march on it');
    const back = loadGame(JSON.parse(JSON.stringify(snapshot(s))), s.hooks), b = back.byId[h.id];
    if (!b) out.push('a reload loses it');
    else {
      if (headcount(b.garrison) !== 20 || b.x !== h.x || b.wood !== h.wood || b.links.map(p => p.id).join() !== h.links.map(p => p.id).join()) out.push('a reload changes it');
      if (back.armies.find(a => a.name === 'checks army')?.target !== b) out.push('an army bound for it forgets where it was going');
    }
    O.removeHideout(s, h);
    if (s.pois.includes(h) || s.byId[h.id] || host.target === h || host.path.includes(h)) out.push('removed, something still points at it');
    return out;
  }));
  // A hideout 60 off the way a caravan of yours drives, from your seat to a far place.
  const ambush = (s, O, men) => {
    const from = s.home, to = s.pois.filter(p => p !== from && p.kind !== 'camp').sort((a, b) => dist(b, from) - dist(a, from))[0];
    const d = dist(from, to), ux = (to.x - from.x) / d, uz = (to.z - from.z) / d;
    const h = O.addHideout(s, { x: from.x + ux * 260 - uz * 60, z: from.z + uz * 260 + ux * 60 }, men);
    const cart = s.spawnArmy(0, [], from, 'Caravan from the checks', 'wagon');
    Object.assign(cart, { wagon: { gold: 200, from, to, trade: true }, at: null });
    return { h, cart, from, to };
  };
  const O = await import('./world/outlaws.js');
  const run = (s, until, secs = 900) => {
    for (let t = 0; t < secs && !until(); t++) {
      s.time += 1;
      for (const a of [...s.armies]) if (!a.gone) { if (a.wagon) S.moveWagon(s, a, 1); else if (a.stalk) { if (!a.halted) O.stalkCart(s, a, 1); } else s.moveArmy(a, 1); }
      S.catchWagons(s, 14);
    }
    return until();
  };
  const S = await import('./world/supply.js'), { alerts } = await import('./world/alerts.js');
  await check('a hideout that plunders grows (a band takes your caravan home, and it needs you); one that takes nothing shrinks and breaks up', () => outlawWorld(({ make, O, headcount }) => {
    const out = [], s = make();
    s.time = 2000;
    const T = O.outlawsT(s), { h, cart } = ambush(s, O, 30);
    const band = O.sendBand(s, h);
    if (!band) return ['it sent no band after a caravan passing 60 from it'];
    if (!band.stalk) return [`its band went after ${band.target?.name}, not the caravan`];
    if (h.preys) out.push('listed as robbing you before it has taken anything');
    if (!run(s, () => cart.gone)) return ['its band never caught the caravan'];
    if (!h.seen || !h.preys) out.push('robbing you does not show you where they are');
    if (!alerts(s).some(a => a.at === h && /are taking your wagons/.test(a.text))) out.push('not listed under Needs you');
    if (!run(s, () => band.gone)) return ['its band never got home'];
    const men = headcount(h.garrison), want = Math.min(T.cap, 30 + Math.floor(200 / T.goldPerMan));
    if (men !== want) out.push(`30 men and 200 gold taken make ${men}, not ${want}`);
    if (h.hoard !== 200) out.push(`its hoard is ${h.hoard} after taking 200 gold`);
    // then nothing: it holds out a while, shrinks, and is gone
    h.raidAt = Infinity;
    s.time = h.fed + T.hungryAfter - 5; O.tickOutlaws(s, 2);
    if (headcount(h.garrison) !== men) out.push('it shrinks before it is hungry');
    let least = men;
    for (let i = 0; i < 3000 && s.pois.includes(h); i++) { s.time += 2; h.raidAt = Infinity; O.state(s).next = Infinity; O.tickOutlaws(s, 2); least = Math.min(least, headcount(h.garrison) || least); }
    if (s.pois.includes(h)) out.push(`still there with ${headcount(h.garrison)} men long after its last plunder`);
    else if (least > T.breakUp + 3) out.push(`it broke up at ${least} men`);
    return out;
  }));
  await check('a cleared hideout is gone, pays out its plunder, cheers the villages and leaves the country quiet: by your storm or a house\'s', () => outlawWorld(({ make, O, FACTIONS, headcount }) => {
    const out = [];
    for (const side of [0, 1]) {
      const s = make();
      s.time = 2000;
      const near = side === 0 ? s.home : s.pois.find(p => p.owner === side && p.eco);
      const h = O.addHideout(s, { x: near.x + 150, z: near.z + 40 }, 16);
      h.hoard = 300;
      const gold = FACTIONS[side].gold, host = s.spawnArmy(side, [{ key: 'sword', count: 120, name: 'Swords' }], h, 'checks army');
      if (side === 0) s.autoResolve({ kind: 'assault', army: host, poi: h, defenders: h.garrison });
      else s.autoAssault(host, h);
      if (s.pois.includes(h)) { out.push(`${FACTIONS[side].short || 'your'} storm: it still stands (owner ${h.owner})`); continue; }
      if (FACTIONS[side].gold - gold !== 300) out.push(`${side ? FACTIONS[side].short : 'you'} got ${FACTIONS[side].gold - gold} of its 300 gold`);
      if (host.gone || host.hide || (!host.path.length && !host.at)) out.push('the victor is left standing nowhere');
      if (near.town ? !(near.town.cheerUntil > near.town.time) : !(near.eco.cheerUntil > s.time)) out.push(`${near.name} does not cheer`);
      if (!O.state(s).safe.some(q => Math.hypot(q.x - h.x, q.z - h.z) < 1 && q.until > s.time)) out.push('the country there is not left quiet');
    }
    // stormed in person, it is razed the same way, your men left an army
    const st = make();
    st.time = 2000;
    const c = O.addHideout(st, { x: st.home.x + 150, z: st.home.z + 40 }, 16), host2 = st.spawnArmy(0, [{ key: 'sword', count: 60, name: 'Swords' }], c, 'checks army');
    c.hoard = 100;
    const had = FACTIONS[0].gold;
    st.storm({ kind: 'assault', army: host2, poi: c });
    st.wonStorm(c);
    if (st.pois.includes(c) || FACTIONS[0].gold - had !== 100) out.push('stormed in person, it is not razed and paid out');
    if (!st.armies.some(a => a.side === 0 && !a.gone && headcount(a.units) >= 50 && a.path.length)) out.push('your men who stormed it are not walking out');
    // and one thrown back from is still a hideout, held by outlaws
    const t = O.addHideout(st, { x: st.home.x - 150, z: st.home.z - 40 }, 16), host3 = st.spawnArmy(0, [{ key: 'sword', count: 30, name: 'Swords' }], t, 'checks army');
    st.storm({ kind: 'assault', army: host3, poi: t });
    st.endStorm(t, true);
    if (!st.pois.includes(t) || t.owner !== st.bandits || t.town || !t.hideout || !headcount(t.garrison)) out.push('pulled back from, it is no longer a held hideout');
    // a house's host that razes one walks home without being led into anyone's place
    const hs = make();
    hs.time = 2000;
    const at = hs.pois.find(p => p.owner === 1 && p.eco).x, hz = hs.pois.find(p => p.owner === 1 && p.eco).z;
    const d = O.addHideout(hs, { x: at + 150, z: hz + 40 }, 16), theirs = hs.spawnArmy(1, [{ key: 'sword', count: 120, name: 'Swords' }], d, 'checks army');
    hs.autoAssault(theirs, d);
    if (!theirs.gone && theirs.path.some(p => hs.canAttack(1, p) && p.owner !== null)) out.push(`the house's men walk home through ${theirs.path.filter(p => hs.canAttack(1, p)).map(p => p.name).join(', ')}`);
    if (!theirs.gone && theirs.last === d) out.push('they still look back to a camp that is gone');
    // a house goes only for one it knows of, near its lands
    const s = make();
    const H = FACTIONS[1], seat = H.seat, h = O.addHideout(s, { x: seat.x + 150, z: seat.z }, 16);
    if (O.mayHunt(s, H, h)) out.push('a house goes for a hideout it has never seen');
    h.knownTo[1] = true;
    if (!O.mayHunt(s, H, h)) out.push('a house will not go for one it knows of on its doorstep');
    return out;
  }));
  // Hideouts of these sizes, well apart, the clock past the king's first minute; the outlaws' clock alone after.
  const three = (s, O, sizes) => {
    s.time = 2000;
    O.state(s).next = Infinity;
    return sizes.map((men, i) => { const h = O.addHideout(s, { x: Math.sin(i * 2.1) * 380, z: Math.cos(i * 2.1) * 380 }, men); h.raidAt = Infinity; return h; });
  };
  const wait = (s, O, secs) => { for (let t = 0; t < secs; t += 10) { s.time += 10; for (const p of O.hideouts(s)) { p.fed = s.time; p.raidAt = Infinity; } if (O.kingOf(s)) O.kingOf(s).next = Infinity; O.tickOutlaws(s, 10); } };
  await check('an outlaw king rises only by the table\'s rule: three hideouts long enough, or enough outlaws, never early and not again for a long while', () => outlawWorld(({ make, O }) => {
    const out = [];
    let s = make();
    const T = O.outlawsT(s).king;
    three(s, O, [20, 20]); wait(s, O, T.after * 2);
    if (O.kingOf(s)) out.push('two small hideouts crowned a king');
    s = make(); three(s, O, [20, 20, 20]); wait(s, O, T.after - 60);
    if (O.kingOf(s)) out.push('three hideouts crowned one before their time');
    wait(s, O, 120);
    if (!O.kingOf(s)) out.push(`three hideouts standing ${T.after} s crowned nobody`);
    s = make(); three(s, O, [Math.ceil(T.men / 2), Math.floor(T.men / 2)]); wait(s, O, 20);
    if (!O.kingOf(s)) out.push(`${T.men} outlaws in hideouts crowned nobody`);
    s = make(); three(s, O, [T.men, 20, 20]); s.time = T.first - 100; wait(s, O, 60);
    if (O.kingOf(s)) out.push('a king before his first minute');
    s = make(); three(s, O, [T.men]); O.state(s).rest = s.time + 500; wait(s, O, 100);
    if (O.kingOf(s)) out.push('a king within the long rest');
    const G = O.OUTLAWS_T.gentle.king;
    if (!(G.first > O.OUTLAWS_T.normal.king.first && G.after > O.OUTLAWS_T.normal.king.after)) out.push('on a gentle game the king is no later');
    return out;
  }));
  await check('the king\'s host is exactly the men who gathered, whatever your strength', () => outlawWorld(({ make, O, FACTIONS, headcount }) => {
    const out = [];
    for (const mine of [0, 900]) {
      const s = make();
      if (mine) { s.spawnArmy(0, [{ key: 'knight', count: mine, name: 'A great host' }], s.home, 'checks army'); FACTIONS[0].gold = 50000; }
      const hs = three(s, O, [40, 35, 30]);
      hs[0].hoard = 50; hs[1].hoard = 70;
      const K = O.crownKing(s);
      if (O.kingMen(s) !== 105) out.push(`105 men gathered, ${O.kingMen(s)} follow them${mine ? ' (against a great host of yours)' : ''}`);
      if (K.hoard !== 120) out.push(`the hoards of 120 gold make ${K.hoard}`);
      if (O.hideouts(s).length !== 1) out.push(`${O.hideouts(s).length} hideouts stand after the gathering`);
      if (!s.heralds.some(h => h.title.includes(K.name))) out.push('no herald at the rising');
      if (!(s.captains || []).some(c => c.id === K.captain && c.name === K.name)) out.push('no captain\'s record for them');
      run(s, () => !s.armies.some(a => !a.gone && a.hide === K.lair));
      const host = O.kingMarch(s, s.pois.find(p => p.owner === null && p.kind !== 'camp'));
      if (!host || headcount(host.units) !== 105 || O.kingMen(s) !== 105) out.push(`the host marches with ${host ? headcount(host.units) : 'nothing'} of 105`);
      if (!out.length) {
        const back = loadGame(JSON.parse(JSON.stringify(snapshot(s))), s.hooks);
        if (O.kingOf(back)?.name !== K.name || O.kingMen(back) !== 105 || !O.kingHost(back) || !O.lairOf(back)) out.push('a reload loses the king or their host');
      }
      if (!s.chronicle.some(c => c.text.includes(K.name))) out.push('the chronicle says nothing of the rising');
    }
    return out;
  }));
  await check('the king plunders and leaves, owning no place; tribute spares its lord for the stated time', () => outlawWorld(({ make, O, FACTIONS, headcount }) => {
    const out = [], s = make();
    three(s, O, [200]);
    const K = O.crownKing(s), T = O.outlawsT(s).king, lair = O.lairOf(s);
    const p = s.pois.filter(q => q.owner === null && q.eco?.stock).sort((a, b) => dist(a, lair) - dist(b, lair))[0];
    p.garrison = [{ key: 'militia', count: 6, name: 'A few' }];
    const host = O.kingMarch(s, p);
    if (!run(s, () => !O.kingHost(s), 2000)) return ['the host never came home'];
    if (p.owner !== null || s.pois.some(q => q.owner === s.bandits && !q.hideout && q.kind !== 'camp')) out.push(`${p.name} was held, not plundered`);
    if (!(O.kingOf(s)?.hoard > 0)) out.push('nothing came home to the hoard');
    if (!(O.kingMen(s) >= 200 * 0.8)) out.push(`${O.kingMen(s)} men after sacking a weak place`);
    // tribute: yours
    for (const q of s.pois) if (q !== s.home && q.owner !== 0 && q.eco) q.garrison = [{ key: 'spear', count: 900, name: 'A great guard' }];
    for (const q of s.pois) if (q.owner === 0 && q.town) q.town.garrison = () => [];
    for (const q of s.pois) if (q.owner === null && q.eco) q.garrison = [{ key: 'spear', count: 900, name: 'A great guard' }];
    O.lairOf(s).x = s.home.x + 200; O.lairOf(s).z = s.home.z;
    if (O.kingPrey(s) !== s.home) return [...out, `with only your village weak, they look to ${O.kingPrey(s)?.name || 'nothing'}`];
    const gold = FACTIONS[0].gold = 1000, price = O.tributeOf(s);
    O.demand(s, s.home);
    const card = s.offers.at(-1);
    if (!card || !card.title.includes('tribute') || !card.text.includes(`${price} gold`)) return [...out, 'no demand put to you'];
    card.accept();
    if (FACTIONS[0].gold !== gold - price) out.push(`you paid ${gold - FACTIONS[0].gold}, not ${price}`);
    if (O.kingPrey(s) === s.home) out.push('paid, and still their prey');
    s.time += T.spared - 5;
    if (O.kingPrey(s) === s.home) out.push('paid, and their prey again before the time was up');
    s.time += 10;
    if (O.kingPrey(s) !== s.home) out.push('still spared after the time was up');
    // refused: he marches
    O.demand(s, s.home);
    s.offers.at(-1).decline();
    if (O.kingHost(s)?.target !== s.home) out.push('refused, and no host marches');
    return out;
  }));
  await check('while the king\'s host fights in a village of yours they still reign; away with the plunder it goes home, beaten off they are broken', () => outlawWorld(({ make, O, headcount }) => {
    const out = [];
    for (const away of [true, false]) {
      const s = make();
      three(s, O, [200]);
      O.crownKing(s);
      const host = O.kingMarch(s, s.home), t = s.home.town;
      Object.assign(host, { x: s.home.x, z: s.home.z, at: s.home, path: [] });
      s.arrive(host, s.home, s.home.links[0]);
      const g = t.attackers.find(g => g.king);
      if (!g) return [`the host did not come into ${s.home.name} as the king's own`];
      s.time += 10; O.tickOutlaws(s, 10);
      if (!O.kingOf(s) || O.kingMen(s) !== 200) { out.push(`in the village: king ${!!O.kingOf(s)}, ${O.kingMen(s)} men`); continue; }
      g.leaving = away;
      if (!away) for (const r of g.regs) for (const m of r.soldiers.slice(5)) m.alive = false;
      t.endAttack(g);
      if (away) {
        const back = O.kingHost(s);
        if (!O.kingOf(s) || !back || back.hide !== O.kingOf(s).lair || O.kingMen(s) !== 200) out.push(`away with plunder: king ${!!O.kingOf(s)}, host ${back ? headcount(back.units) : 'gone'}`);
      } else if (O.kingOf(s)) out.push('beaten off with a handful left, they still reign');
    }
    return out;
  }));
  await check('a house is asked the same tribute: it pays if it can and doubts its walls, or the host marches on it', () => outlawWorld(({ make, O, FACTIONS }) => {
    const out = [];
    for (const rich of [true, false]) {
      const s = make();
      three(s, O, [200]);
      O.crownKing(s);
      const p = s.pois.find(q => q.owner === 1 && q.eco);
      p.garrison = [{ key: 'militia', count: 5, name: 'A few' }];
      FACTIONS[1].gold = rich ? 5000 : 3;
      const price = O.tributeOf(s);
      O.demand(s, p);
      if (s.offers.length) out.push('a house\'s demand was put to you');
      if (rich && (FACTIONS[1].gold !== 5000 - price || O.kingHost(s) || !(O.kingOf(s).spared[1] > s.time))) out.push(`a rich weak house: gold ${FACTIONS[1].gold}, host ${!!O.kingHost(s)}`);
      if (!rich && O.kingHost(s)?.target !== p) out.push('a penniless house, and no host marches on it');
    }
    return out;
  }));
  await check('the king beaten: their hoard to the victor, every house thinks better of you, a cairn and an epithet, and a long rest before another', () => outlawWorld(({ make, O, FACTIONS, headcount }) => {
    const out = [];
    // three ways: your host meets theirs in the field, your storm of their lair, a house's walls
    for (const how of ['field', 'lair', 'walls']) {
      const s = make();
      three(s, O, [200]);
      const K = O.crownKing(s), T = O.outlawsT(s).king, lair = O.lairOf(s), name = K.name;
      K.hoard = 500;
      const side = how === 'walls' ? 1 : 0, had = FACTIONS[side].gold;
      if (how === 'walls') {
        const p = s.pois.find(q => q.owner === 1 && q.eco);
        p.garrison = [{ key: 'knight', count: 900, name: 'A great guard' }];
        O.kingMarch(s, p);
        run(s, () => !O.kingOf(s), 3000);
      } else {
        const host = s.spawnArmy(0, [{ key: 'knight', count: 600, name: 'A great host' }], s.home, 'checks army');
        if (how === 'lair') s.autoResolve({ kind: 'assault', army: host, poi: lair, defenders: lair.garrison });
        else {
          const theirs = O.kingMarch(s, s.home);
          s.settle({ kind: 'field', army: host, enemy: theirs, poi: null, defenders: theirs.units }, true, host.units, [{ key: 'bandit', count: 30, name: 'What is left' }]);
        }
      }
      if (O.kingOf(s)) { out.push(`${how}: the king still reigns`); continue; }
      if (FACTIONS[side].gold - had !== 500) out.push(`${how}: the victor got ${FACTIONS[side].gold - had} of the 500 hoard`);
      if (side === 0 && !FACTIONS.every(h => !s.dip[h.index] || h.bandit || h.invader || !h.index || !h.alive || aboutYou(s, h.index).some(m => m.text === 'Broke the outlaw king' && m.n === T.thanks))) out.push(`${how}: not every house thinks better of you`);
      const cairns = (s.cairns || []).filter(c => c.text.includes(name));
      if (cairns.length !== 1) out.push(`${how}: ${cairns.length} cairns where they broke`);
      if (!s.pois.some(p => p.epithet?.includes(name))) out.push(`${how}: no place takes a name from it`);
      if (!s.chronicle.some(c => c.text.includes(name) && /bro/.test(c.text))) out.push(`${how}: the chronicle does not tell it`);
      if (!(O.state(s).rest >= s.time + T.rest - 5)) out.push(`${how}: no long rest`);
      for (const p of O.hideouts(s)) O.removeHideout(s, p);
      three(s, O, [200, 30, 30]); wait(s, O, 60);
      if (O.kingOf(s)) out.push(`${how}: another king at once`);
    }
    // thrown back by free folk: broken, their hoard left in the place, and no word of hunger
    {
      const s = make();
      three(s, O, [200]);
      const K = O.crownKing(s);
      K.hoard = 500;
      const p = s.pois.find(q => q.owner === null && q.eco?.stock);
      p.garrison = [{ key: 'knight', count: 900, name: 'A great guard' }];
      const had = p.eco.gold || 0;
      O.kingMarch(s, p);
      run(s, () => !O.kingOf(s), 3000);
      if (O.kingOf(s)) out.push('free folk: the king still reigns');
      else if ((p.eco.gold || 0) - had < 500 || !s.chronicle.some(c => c.text.includes('free folk'))) out.push(`free folk: ${(p.eco.gold || 0) - had} of the hoard stayed with them; chronicle: ${s.chronicle.at(-1)?.text}`);
    }
    // razed while they are away, it costs them the camp and no more: no hoard paid, another lair
    {
      const s = make();
      three(s, O, [200]);
      const K = O.crownKing(s);
      K.hoard = 500;
      const old = O.lairOf(s), far = s.pois.find(p => p.owner === null && p.kind !== 'camp'), theirs = O.kingMarch(s, far);
      const mine = s.spawnArmy(0, [{ key: 'knight', count: 60, name: 'Knights' }], s.home, 'checks army'), had = FACTIONS[0].gold;
      s.autoResolve({ kind: 'assault', army: mine, poi: old, defenders: old.garrison });
      const now = O.lairOf(s);
      if (!O.kingOf(s) || s.pois.includes(old)) out.push('razing an empty lair ended the king, or left it standing');
      else if (!now || now === old || theirs.hide !== now.id) out.push('they have no new lair to go home to');
      if (FACTIONS[0].gold !== had) out.push('razing an empty lair paid out their hoard');
    }
    // and one that gets nothing to eat melts away
    const s = make();
    three(s, O, [60]);
    O.crownKing(s);
    const lair = O.lairOf(s), T = O.outlawsT(s).king;
    for (let t = 0; t < 4000 && O.kingOf(s); t += 10) { s.time += 10; O.state(s).next = Infinity; O.kingOf(s) && (O.kingOf(s).next = Infinity); O.tickOutlaws(s, 10); }
    if (O.kingOf(s)) out.push(`never fed, the king still has ${O.kingMen(s)} men after an hour`);
    else if (!(s.time - lair.born > T.hungryAfter)) out.push('they melted away before they were hungry');
    return out;
  }));
  await check('a house is raided and robbed as you are, and men with nowhere to go join the nearest hideout', () => outlawWorld(({ make, O, FACTIONS, headcount }) => {
    const out = [], s = make();
    s.time = 2000;
    const p = s.pois.find(q => q.owner === 1 && q.eco?.stock);
    p.garrison = [{ key: 'militia', count: 3, name: 'A few' }];
    const h = O.addHideout(s, { x: p.x + 140, z: p.z + 20 }, 50);
    for (const q of s.pois) if (q !== p && q !== h && q.kind !== 'camp') q.garrison = [{ key: 'spear', count: 200, name: 'Spears' }];
    for (const q of s.pois) if (q.town) q.town.garrison = () => [{ T: { key: 'spear' }, alive: 200 }];
    const band = O.sendBand(s, h);
    if (band?.target !== p) return [`the weakest village in reach is ${p.name}, its band went for ${band?.target?.name || 'nothing'}`];
    if (!run(s, () => band.gone)) return ['the raid never came home'];
    if (!(h.hoard > 0)) out.push('nothing was carried home from the raid');
    const men = headcount(h.garrison);
    const lost = s.spawnArmy(s.bandits === 1 ? 2 : 1, [{ key: 'spear', count: 12, name: 'Lost men' }], h, 'checks army');
    Object.assign(lost, { x: h.x + 100, at: null });
    for (const q of s.pois) if (q.owner === 1) q.owner = null;
    s.retreat(lost);
    if (!lost.gone || headcount(h.garrison) !== men + 12) out.push(`12 men with nowhere to go: the camp went from ${men} to ${headcount(h.garrison)}`);
    return out;
  }));
}

// ---- houses that pounce (specs/POUNCE.md) ----
// An army of `side` with `n` spearmen, off the road at `secs` of march from place p.
function armyAway(s, side, p, secs, n, M) {
  const a = s.spawnArmy(side, [{ key: 'spear', count: n, name: 'Spears' }], p, 'checks army');
  const step = M.armyStep(s, a);
  Object.assign(a, { at: null, last: p, path: [], x: p.x + step * secs, z: p.z });
  return a;
}
// A throwaway campaign: a house (h) with a place near one of yours (p), your host of 60 (host), and go(secs) to stand it
// that long a march from p.
async function pounceWorld(P, M, fn) {
  return musterWorld(3, (make, FACTIONS) => {
    const s = make(), h = FACTIONS[1], events = [];
    s.hooks = new Proxy({ watching: () => null, pounce: e => events.push(e) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    const q = s.pois.find(x => x.owner === 1 && x.kind !== 'camp');
    q.garrison = [{ key: 'spear', count: 250, name: 'Spears' }];
    const p = s.pois.filter(x => x !== q && x.kind !== 'camp' && x.kind !== 'crown' && x.owner === null).sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))[0];
    s.takePlace(p, 0);
    Object.assign(h.ai, { stage: 1, stance: 'war' });
    Object.assign(s.dip[1], { truceUntil: 0, allied: false, vassal: false });
    const host = armyAway(s, 0, p, 0, 80, M);
    const go = secs => Object.assign(host, { at: null, last: p, path: [], x: p.x + M.armyStep(s, host) * secs, z: p.z });
    return fn({ s, h, p, q, host, go, events, FACTIONS });
  });
}
async function pounceChecks() {
  group = 'Pounce';
  const P = await import('./world/pounce.js'), M = await import('./world/march.js'), { power } = await import('./economy.js');
  await check('a place is reckoned with its lord\'s armies: in full within the relief time, half at one and a half times it, none past twice it or while pinned', () => musterWorld(3, make => {
    const s = make(), out = [], p = s.held[1], T = P.pounceOf(s).relief, own = P.ownStrength(s, p), bare = P.reckoned(s, p, 1);
    const a = armyAway(s, 0, p, 0, 40, M), full = power(a.units);
    const at = secs => { a.x = p.x + M.armyStep(s, a) * secs; return P.reckoned(s, p, 1) - bare; };
    for (const [secs, want] of [[T * 0.9, 1], [T * 1.5, 0.5], [T * 2.05, 0], [T * 3, 0]]) {
      const got = at(secs) / full;
      if (Math.abs(got - want) > 0.02) out.push(`at ${Math.round(secs)} s of march the army counts ${got.toFixed(2)}, not ${want}`);
    }
    at(T * 0.5); a.halted = true;
    if (P.reckoned(s, p, 1) !== bare) out.push('an army held in a fight counts');
    a.halted = false; a.siege = { p: p.id };
    if (P.reckoned(s, p, 1) !== bare) out.push('an army sitting in a siege counts');
    delete a.siege;
    if (P.reckoned(s, p, 0) !== own) out.push('a side weighing its own place counts its armies');
    return out;
  }));
  await check('a column or a raiding party on its way elsewhere is no relief to a place it passes; bound there, it is', () => musterWorld(3, make => {
    const s = make(), out = [], p = s.held[1], q = s.held[2], bare = P.reckoned(s, p, 1);
    for (const mode of ['column', 'raid']) {
      const a = armyAway(s, 0, p, P.pounceOf(s).relief * 0.2, 40, M);
      Object.assign(a, { mode, path: [q] });
      if (P.reckoned(s, p, 1) !== bare) out.push(`a ${mode} bound elsewhere counts`);
      a.path = [p];
      if (!(P.reckoned(s, p, 1) > bare)) out.push(`a ${mode} bound for the place does not count`);
      s.removeArmy(a);
    }
    return out;
  }));
  await check('marching your host out of reach of a border place turns the bordering house to it once; marching back closes it', () => pounceWorld(P, M, ({ s, h, p, host, go }) => {
    const out = [], S = P.pounceOf(s), tick = () => { s.time += 5; P.tickPounce(s, 10); };
    go(0); tick();
    if (P.openPlaces(s, 0).includes(p)) out.push('open with your host standing in it');
    h.ai.warClock = 500; s.pounce.rest = {};   // (your places left bare elsewhere may have opened already)
    go(S.relief * 3);
    tick();
    if (!P.openPlaces(s, 0).includes(p)) return ['not open with your host gone'];
    if (h.ai.warClock !== S.cut) out.push(`the house's war clock is ${h.ai.warClock}, not ${S.cut}`);
    h.ai.warClock = 500; tick(); tick();
    if (h.ai.warClock !== 500) out.push('the same opening cut the clock again');
    go(0); tick();
    if (P.openPlaces(s, 0).includes(p)) out.push('still open with your host back');
    go(S.relief * 3); tick();
    if (h.ai.warClock !== 500) out.push('an opening within the rest cut the clock again');
    s.time += S.rest; go(0); tick(); go(S.relief * 3); tick();
    if (h.ai.warClock !== S.cut) out.push('after the rest a new opening did not cut the clock');
    return out;
  }));
  const R = await import('./world/rivals.js'), { alerts } = await import('./world/alerts.js'), D = await import('./world/diplomacy.js'), Mu = await import('./world/muster.js');
  // The house at war with you, its outriders already at p for a raid.
  const eyed = (W, how = 'raid') => {
    const { s, h, p, go } = W;
    s.declareWar(1, 0, true);
    go(P.pounceOf(s).relief * 3);
    if (!P.needsEye(s, h, p)) return 'the place was not open';
    P.startEye(s, h, p, how);
    return '';
  };
  const raiders = (s, p) => s.armies.filter(a => a.side === 1 && !a.gone && a.mode === 'raid' && a.target === p);
  const look = W => { W.s.time = W.h.ai.eye.until + 1; R.tendEye(W.s, W.h); };
  const home = s => s.logs.some(([t]) => /riders have turned for home from/.test(t));
  await check('a blow at an open place waits out the look, and you are warned while it lasts', () => pounceWorld(P, M, W => {
    const { s, h, p } = W, out = [];
    const why = eyed(W);
    if (why) return [why];
    if (!s.logs.some(([t]) => t.includes(`outriders are counting the men at ${p.name}`))) out.push('no warning said');
    if (!alerts(s).some(a => a.at === p && /outriders are counting/.test(a.text))) out.push('not listed under Needs you');
    s.time = h.ai.eye.until - 1; R.tendEye(s, h);
    if (!h.ai.eye || raiders(s, p).length) out.push('the blow fell before the look ended');
    look(W);
    if (h.ai.eye || !raiders(s, p).length) out.push('nothing changed, and no raiders came when the look ended');
    return out;
  }));
  await check('outriders before a war: do nothing and the war is declared, with raiders on the road to the place', () => pounceWorld(P, M, ({ s, h, p, go }) => {
    go(P.pounceOf(s).relief * 3);
    P.startEye(s, h, p, 'war', 0.8);
    if (s.atWar(0, 1)) return ['at war before the look ended'];
    s.time = h.ai.eye.until + 1; R.tendEye(s, h);
    const out = [];
    if (!s.atWar(0, 1)) out.push(`no war: ${s.logs.at(-1)?.[0]}`);
    if (!raiders(s, p).length) out.push('no raiders on the road to the place');
    return out;
  }));
  await check('every way a look can end runs: a war whose odds fall short, a raid or host with nobody to send', () => {
    const cases = { 'a war whose odds fall short': ['war', 1e6], 'a host with no plan left': ['host', 0], 'a raid with nobody to spare': ['raid', 0] };
    return (async () => {
      const out = [];
      for (const [name, [how, bar]] of Object.entries(cases)) await pounceWorld(P, M, ({ s, h, p, go }) => {
        if (how !== 'war') s.declareWar(1, 0, true);
        go(P.pounceOf(s).relief * 3);
        P.startEye(s, h, p, how, bar);
        if (how === 'raid') for (const q of s.pois) if (q.owner === 1) q.garrison = [];
        s.time = h.ai.eye.until + 1; R.tendEye(s, h);
        if (h.ai.eye || !home(s)) out.push(`${name}: the riders did not turn for home`);
      });
      return out;
    })();
  });
  await check('close the opening during the look and the riders turn for home, and say so: your host back, the village\'s ban, or paying them', () => {
    const closes = {
      'your host back': W => { W.go(0); return ''; },
      'the ban at its own gates': W => { const r = Mu.musterHost(W.s, W.p, new Set([`ban:${W.p.id}`])); return r.ok ? '' : r.why; },
      'paying them off': W => { const r = D.act(W.s, 1, 'riders'); return r.ok ? '' : r.text; },
    };
    return (async () => {
      const out = [];
      for (const [name, close] of Object.entries(closes)) await pounceWorld(P, M, W => {
        const why = eyed(W) || close(W);
        if (why) return out.push(`${name}: ${why}`);
        const before = W.h.ai.eye && [W.h.ai.eye.seen, P.reckoned(W.s, W.p, 1)];
        if (W.h.ai.eye) look(W);
        if (raiders(W.s, W.p).length) out.push(`${name}: the raiders still came (counted ${before?.map(Math.round).join(' then ')})`);
        if (!home(W.s)) out.push(`${name}: nothing said as they turned for home`);
      });
      return out;
    })();
  });
  await check('a raid goes for the place least strongly held for what it is worth', () => pounceWorld(P, M, ({ s, h, q }) => {
    const out = [];
    s.declareWar(1, 0, true);
    const mine = s.pois.filter(p => p.owner === 0 && p.kind !== 'camp' && s.route(q, p).length < 800);
    if (mine.length < 2) return ['the test world has fewer than two of your places in reach'];
    const soft = p => P.reckoned(s, p, 1) / Math.max(0.1, P.worthOf(p));
    const best = () => [...mine].sort((a, b) => soft(a) - soft(b))[0];
    const first = best();
    if (R.raidMark(s, h, 0, q) !== first) out.push(`it marked ${R.raidMark(s, h, 0, q)?.name}, not ${first.name}`);
    // man it heavily and the mark moves on
    armyAway(s, 0, first, 0, 600, M);
    const next = best();
    if (next === first) out.push('the test did not make the first mark strong');
    else if (R.raidMark(s, h, 0, q) !== next) out.push(`with ${first.name} manned it still marks ${R.raidMark(s, h, 0, q)?.name}`);
    return out;
  }));
  await check('a house that marches its host away is eyed by its neighbours by the same rule, and you are told once when you can see it', () => pounceWorld(P, M, ({ s, h, FACTIONS, events }) => {
    const out = [], S = P.pounceOf(s), tick = () => { s.time += 5; P.tickPounce(s, 10); };
    // a place of the house's near one of yours, held thin, in your sight; its host far off
    const mine = s.pois.filter(p => p.owner === 0 && p.kind !== 'camp');
    const p = s.pois.filter(x => x.owner === 1 && x.kind !== 'camp').find(x => mine.some(m => Math.hypot(m.x - x.x, m.z - x.z) < 420))
      || s.pois.filter(x => x.owner === null && x.kind !== 'camp' && mine.some(m => Math.hypot(m.x - x.x, m.z - x.z) < 420))[0];
    if (!p) return ['no place near yours to give the house'];
    p.owner = 1; p.garrison = [{ key: 'spear', count: 12, name: 'Spears' }]; p.visible = true;
    const o = FACTIONS.find(x => x.index > 1 && !x.bandit && !x.invader && s.pois.some(q => q.owner === x.index && q.kind !== 'camp' && Math.hypot(q.x - p.x, q.z - p.z) < 420));
    for (const x of FACTIONS) if (x.index && x.ai) x.ai.passed = {};
    if (o) { Object.assign(o.ai, { stage: 1, stance: 'war', warClock: 500 }); o.trait = 'raider'; s.declareWar(o.index, 1, true); }
    const host = armyAway(s, 1, p, 0, 90, M);
    tick(); s.pounce.rest = {}; s.pounce.told = {}; s.pounce.news = [];
    Object.assign(host, { x: p.x - M.armyStep(s, host) * S.relief * 3, z: p.z });
    s.logs.length = 0;
    if (o) o.ai.warClock = 500;
    s.pounce.open = {};
    tick();
    if (!P.openPlaces(s, 1).includes(p)) return ['the house\'s place is not open with its host gone'];
    if (o && o.ai.warClock !== S.cut) out.push(`its neighbour ${o.short}'s clock is ${o.ai.warClock}`);
    if (o && !P.needsEye(s, o, p)) out.push('a neighbour would strike it with no look');
    const told = () => s.logs.filter(([t]) => /host has marched (north|south|east|west): .* lies thin\./.test(t));
    if (told().length !== 1) out.push(`you were told ${told().length} times: ${s.logs.map(l => l[0]).join(' / ')}`);
    else if (!/marched west/.test(told()[0][0])) out.push(`the host went west and you read "${told()[0][0]}"`);
    tick(); tick();
    if (told().length > 1) out.push('told again of the same opening');
    return out;
  }));
  await check('the Rivals option picks the table: gentle looks longer and needs a bigger absence, Normal and Fierce are sharp', () => {
    const out = [], of = aggression => P.pounceOf({ options: { aggression } }), G = P.POUNCE.gentle, S = P.POUNCE.sharp;
    if (of('gentle') !== G || of('normal') !== S || of('fierce') !== S) out.push('the option picks the wrong row');
    for (const k of Object.keys(S)) if (!(k in G)) out.push(`gentle has no ${k}`);
    if (!(G.relief > S.relief && G.share > S.share && G.rest > S.rest && G.cut > S.cut && G.heart < S.heart)) out.push('gentle is not gentler');
    for (const T of [S, G]) if (!(T.eye.watched > T.eye.held && T.eye.held > T.eye.empty)) out.push('a better watched place does not get a longer look');
    for (const k of ['watched', 'held', 'empty']) if (!(G.eye[k] > S.eye[k])) out.push(`gentle's ${k} look is no longer`);
    return out;
  });
  await check('a house\'s own mind never strikes an open place without looking first', () => pounceWorld(P, M, W => {
    const { s, h, p, q, go, events } = W, out = [];
    s.declareWar(1, 0, true);
    go(P.pounceOf(s).relief * 3);
    Object.assign(h.ai, { stage: 1, plan: { target: p, staging: q, phase: 'probe', t: 1e6, waited: 0, host: null, raids: 0 } });
    const had = new Set(s.armies);
    for (let i = 0; i < 40; i++) {
      s.time += 8; h.ai.raidCd = 0;
      const open = P.openPlaces(s, 0);
      R.houseMind(s, h);
      for (const a of s.armies) if (!had.has(a)) {
        had.add(a);
        if (a.side === 1 && a.mode === 'raid' && open.includes(a.target) && !events.some(e => e.kind === 'blow' && e.at === a.target.id)) out.push(`raiders went to ${a.target.name} with no look first`);
      }
    }
    if (!events.some(e => e.kind === 'eye')) out.push('the house never looked');
    for (const e of events.filter(e => e.kind === 'blow')) {
      const seen = events.find(o => o.kind === 'eye' && o.at === e.at);
      if (!seen || e.time - seen.time < seen.secs) out.push('a blow came sooner than the look lasts');
    }
    return out;
  }));
}

// The creator, 2026-11-28: "yes there should be a raider early", on Gentle too.
async function gentleOutlawChecks() {
  group = 'Outlaws';
  const { World, FACTIONS, openingLine } = await import('./world/world.js'), R = await import('./world/rivals.js'), { alerts } = await import('./world/alerts.js');
  // A throwaway campaign, run only through the outlaws' own mind; the houses on screen are put back after.
  // (nothing here awaits: the houses are swapped and back within one turn)
  const play = (aggression, fn) => {
    const mine = [...FACTIONS];
    try {
      const w = new World(7, {}, { size: 'small', aggression });
      const said = [];
      w.hooks = new Proxy({ watching: () => null }, { get: (o, k) => (k in o ? o[k] : () => {}) });
      w.log = text => said.push(text);
      const H = FACTIONS[w.bandits];
      const until = t => { for (; w.time <= t; w.time += 5) R.outlawMind(w, H); };
      const bands = () => w.armies.filter(a => a.outlaws && !a.gone);
      return fn({ w, said, until, bands });
    } finally { FACTIONS.length = 0; FACTIONS.push(...mine); }
  };
  await check('on Gentle one small band sets out at minute 5 to 6, announced and listed under Needs you', () => play('gentle', ({ w, said, until, bands }) => {
    const out = [];
    w.time = 20;
    until(295);
    if (bands().length) out.push('a band came before minute 5');
    until(365);
    const a = bands()[0];
    if (!a) return [...out, 'no band by minute 6'];
    const n = a.units[0].count;
    if (!(n >= 3 && n <= 13)) out.push(`a gentle band of ${n} men`);   // (a village of 25 with nobody under arms: about 4, world.js OPENING)
    if (!said.some(s => /Outlaws out of the greenwood/.test(s))) out.push('nothing said as they set out');
    if (!alerts(w).some(x => x.text.startsWith(`Outlaws (${n}) raiding toward`) && x.level >= 4)) out.push(`Needs you says "${alerts(w).map(x => x.text).join(' / ')}"`);
    const normal = play('normal', p => { p.w.time = 20; p.until(365); return p.bands()[0]?.units[0].count; });
    if (!(n < normal)) out.push(`the gentle band (${n}) is no smaller than the normal one (${normal})`);
    return out;
  }));
  await check('a rich village draws no bigger a band than the opening was measured for: 7 at most, then 13', () => play('normal', ({ w, until, bands }) => {
    const out = [];
    FACTIONS[0].gold = 9000;   // (wealth swells a band; the creator met about twenty at minute 17 with nobody armed)
    w.time = 20;
    until(365);
    const first = bands()[0]?.units[0].count;
    if (!(first >= R.OUTLAWS[0].men && first <= R.OUTLAWS[0].most)) out.push(`the first band is ${first} men`);
    for (const a of bands()) w.removeArmy(a);
    until(R.OUTLAWS[1].at + R.OUTLAWS[1].spread + 5);
    const second = bands()[0]?.units[0].count;
    if (!(second > first && second <= R.OUTLAWS[1].most)) out.push(`the second band is ${second} men`);
    return out;
  }));
  await check('the bandit camps send nobody at your places until the second outlaw band has come; after it they raid freely', () => play('normal', ({ w }) => {
    const out = [], H = FACTIONS[w.bandits], camps = w.pois.filter(p => p.owner === w.bandits && p.kind === 'camp');
    if (!camps.length) return ['no bandit camp on the map to try'];
    const raidsOnYou = (from, until) => {
      let n = 0;
      for (w.time = from; w.time < until; w.time += 5) {
        for (const c of camps) { c.raidCd = 0; if (c.garrison[0]) c.garrison[0].count = Math.max(c.garrison[0].count, 60); }
        const before = new Set(w.armies);
        R.banditMind(w, H);
        n += w.armies.filter(a => !before.has(a) && a.target?.owner === 0).length;
        for (const a of [...w.armies]) if (a.side === w.bandits) w.removeArmy(a);
      }
      return n;
    };
    w.outlaws = { wave: 0, at: null };
    const early = raidsOnYou(201, 900);
    if (early) out.push(`${early} camp raids set out for your places while the opening's bands were still to come`);
    w.outlaws.wave = 1;
    const between = raidsOnYou(400, 900);
    if (between) out.push(`${between} camp raids set out for your places between the first band and the second`);
    w.outlaws.wave = R.OUTLAWS.length;
    if (!R.openingOver(w)) out.push('the opening is not over though both bands have come and none is on the map');
    const after = raidsOnYou(1300, 2500);
    if (!(after > 1)) out.push(`after the second band the camps sent ${after} raids at your places in twenty minutes (they should raid freely: no cap, no rest)`);
    return out;
  }));
  await check('a gentle game sends its second band only if the first was beaten off', () => {
    const second = beaten => play('gentle', ({ w, until, bands }) => {
      w.time = 20;
      until(365);
      for (const a of bands()) w.removeArmy(a);
      if (beaten) R.outlawsBeaten(w);
      if (R.outlawsToCome(w) !== beaten) return 'told wrong';
      until(R.OUTLAWS[1].at + R.OUTLAWS[1].spread + 5);   // (the second band's time, wherever it is set)
      return bands().length;
    });
    const yes = second(true), no = second(false);
    return yes === 1 && no === 0 ? [] : [`after a beaten band ${yes} came, after one that got away ${no}`];
  });
  await check('the opening words, the title page and How to play agree with the options', async () => {
    const out = [], gentle = openingLine({ aggression: 'gentle' }), normal = openingLine({ aggression: 'normal' });
    // (a gentle game names one small band; a normal one names the bigger band that follows; neither speaks of a
    // retinue, since a village begins with nobody under arms: world.js OPENING)
    if (!/small band/.test(gentle) || /bigger one/.test(gentle)) out.push(`Gentle opens: "${gentle}"`);
    if (!/bigger one/.test(normal)) out.push(`Normal opens: "${normal}"`);
    if (/retinue/.test(gentle + normal)) out.push('the opening words still speak of a retinue');
    const title = await (await fetch('./index.html', { cache: 'no-store' })).text();
    if (/no outlaw/i.test(title) || !/small band of outlaws/.test(title)) out.push('the title page does not say that Gentle has a small outlaw band');
    const help = (await import('./ui/howto.js')).howtoText();
    if (/not in a gentle game/.test(help)) out.push('How to play still says a gentle game has no outlaws');
    if (/retinue at home/.test(help)) out.push('How to play still says to keep a retinue at home');
    const now = window.game?.world, first = now?.events?.find(e => /outlaws haunt the woods/.test(e.text));
    if (first && first.text !== openingLine(now.options)) out.push('this campaign opened with other words than its options call for');
    return out;
  });
}

// ---- the economy batch (specs/ECONOMY.md, 2026-11-28) ----

async function economyChecks(w) {
  const E = await import('./economy.js'), B = await import('./world/ban.js');
  group = 'Economy batch';
  // Item 3 (the creator: 35 horses in the keep raised no cavalry until haulers had carried them over).
  await check('a levy is armed from the keep with empty racks, racks first; kit still in a workshop is not counted, and is named', () => scratchVillage(w, { wood: 60, food: 60 }, t => {
    const out = [], rack = putUp(t, 'barracks', true), smith = putUp(t, 'weaponsmith', true);
    if (!rack || !smith) return ['could not place a barracks and a weaponsmith'];
    t.put(smith, 'spears', 8);
    const none = t.levyCheck('spear', rack);
    if (none.ok || none.reason !== 'Needs 5 spears: 8 are still at the weaponsmith') out.push(`with 8 spears at the smith it says "${none.reason}"`);
    t.put(rack, 'spears', 3); t.put(t.keep, 'spears', 4);
    const c = t.levyCheck('spear', rack);
    if (!c.ok || c.n !== 7) out.push(`3 spears on the racks and 4 in the keep arm ${c.n} men, not 7`);
    const r = t.raise('spear', rack);
    if (!r.ok) return [...out, `raising failed: ${r.reason}`];
    if (r.reg.alive !== 7 || (rack.store.spears || 0) || (t.keep.store.spears || 0) || smith.store.spears !== 8) out.push(`raised ${r.reg.alive}; left: racks ${rack.store.spears || 0}, keep ${t.keep.store.spears || 0}, smith ${smith.store.spears || 0}`);
    // a refit takes armour from the keep too
    t.put(t.keep, 'leatherarmour', 7);
    const before = t.battle.version, fit = t.refit(r.reg);
    if (t.battle.version === before) out.push('the refitted spearmen still display their old kit');
    if (!fit.ok || r.reg.armour !== 'leather' || (t.keep.store.leatherarmour || 0)) out.push(`a refit from armour in the keep: ${fit.reason || r.reg.armour}`);
    return out;
  }));
  await check('cavalry is raised from horses in the keep, and the Muster reckons it by the same rule, sharing the stores between barracks', () => scratchVillage(w, { wood: 60, food: 60 }, (t, copy) => {
    const out = [], a = putUp(t, 'barracks', true), b = putUp(t, 'barracks', true);
    if (!a || !b) return ['could not place two barracks'];
    for (const [g, n] of Object.entries(E.KITS.lightcav.kit)) t.put(t.keep, g, n * 5);
    const c = t.levyCheck('lightcav', a);
    if (!c.ok || c.n !== 5) out.push(`horses and kit for five in the keep arm ${c.n} riders (${c.reason || ''})`);
    w.pois.push(copy);
    let plan;
    try { plan = w.bannerPlan(w.home); } finally { w.pois.splice(w.pois.indexOf(copy), 1); }
    const raise = plan.villages.find(v => v.p === copy)?.raise || [], men = raise.reduce((n, l) => n + l.n, 0);
    if (men !== 5) out.push(`the Muster plans ${men} levies from one lot of kit for five, with two barracks`);
    for (const l of raise) { const r = t.raise(l.key, l.b); if (!r.ok || r.reg.alive !== l.n) out.push(`the plan's ${l.n} ${l.key}: ${r.reason || r.reg.alive}`); }
    return out;
  }));
  // Item 1: one set of switches for each kind of workshop in a village.
  await check('a recipe switched at a following workshop changes every follower of its kind in that village and no other; a hand-set one keeps its own; a new one starts from the village\'s', () => scratchVillage(w, { wood: 60 }, async t => {
    const out = [], on = b => !b.off.has(1);
    const [a, b, c] = [0, 1, 2].map(() => putUp(t, 'tanner', true)), carp = putUp(t, 'carpenter', true);
    if (!a || !b || !c || !carp) return ['could not place the workshops'];
    await scratchVillage(w, { wood: 60 }, other => {
      const far = putUp(other, 'tanner', true);
      t.setFollow(c, false);
      t.toggleRecipe(a, 1);
      if (!on(a) || !on(b)) out.push('switching leather armour on at one tanner did not switch it at the other');
      if (on(c)) out.push('a tanner set by hand changed with the village');
      if (on(far) || !carp.off.has(1)) out.push('another village, or another kind of workshop, changed too');
      t.toggleRecipe(c, 0);
      if (!c.off.has(0) || a.off.has(0) || t.defaultOff('tanner').has(0)) out.push('a switch at the hand-set tanner reached the others');
      const d = putUp(t, 'tanner', false);
      if (!d || !on(d) || d.hand) out.push('a new tanner did not start from the village\'s switches');
      t.setFollow(c, true);
      if (c.hand || !on(c) || c.off.has(0)) out.push('ticking a hand-set tanner again did not give it the village\'s switches');
    });
    return out;
  }));
  // Item 2: no second-step goods until asked.
  await check('every recipe that uses up its own workshop\'s main product starts off in your villages, and stewards are unchanged', () => {
    const out = [], found = [];
    for (const [kind, B] of Object.entries(E.BUILDINGS)) for (const i of E.derived(kind)) {
      found.push(`${kind}:${Object.keys(B.recipes[i].out).join()}`);
      if (!E.startOff(kind).includes(i)) out.push(`the ${kind}'s ${Object.keys(B.recipes[i].out).join()} start switched on`);
      if (B.recipes[i].off) out.push(`the ${kind}'s ${Object.keys(B.recipes[i].out).join()} are off for stewards too`);
    }
    const want = 'armourer:armour carpenter:shields tanner:leatherarmour';
    if (found.sort().join(' ') !== want) out.push(`second-step recipes are now ${found.join(' ')}, not ${want}: list the change in DESIGN_NOTES`);
    return out;
  });
  await check('every workshop that follows its village has the village\'s switches', () => {
    const out = [];
    for (const p of w.pois) for (const b of p.town?.buildings || []) if (b.B.recipes && !b.hand) {
      const d = p.town.defaultOff(b.kind);
      if (d.size !== b.off.size || [...d].some(i => !b.off.has(i))) out.push(`${p.name}: a ${b.kind} follows but has off ${[...b.off]} against ${[...d]}`);
    }
    return sample(out);
  });
  await check('a save keeps the village\'s switches and what is set by hand; an old save keeps your choices and stops second-step goods, saying so', () => musterWorld(0, async make => {
    const { snapshot, loadGame } = await import('./world/save.js'), out = [], s = make();
    s.home.town ||= s.makeTown(s.home, { villagers: 12, retinue: false });
    const t = s.home.town, [a, b, c] = [0, 1, 2].map(() => putUp(t, 'tanner', true)), smiths = [0, 1].map(() => putUp(t, 'weaponsmith', true));
    if (!a || !b || !c || smiths.some(x => !x)) return ['could not place the workshops'];
    t.toggleDefault('tanner', 1); t.setFollow(c, false); t.toggleRecipe(c, 1);
    const sig = town => town.buildings.filter(x => x.B.recipes).map(x => `${x.kind}:${[...x.off].sort().join('.')}${x.hand ? ' hand' : ''}`).sort().join(' | ');
    const data = JSON.parse(JSON.stringify(snapshot(s))), kept = loadGame(JSON.parse(JSON.stringify(data)), s.hooks).home.town;
    if (sig(kept) !== sig(t) || [...kept.defaultOff('tanner')].join() !== [...t.defaultOff('tanner')].join()) out.push(`a reload changed ${sig(t)} to ${sig(kept)}`);
    // an old save: no village switches; one smith with crossbows on, two tanners making armour
    const old = data.towns.find(x => data.pois.length && x.recipes && x.buildings.some(y => y.kind === 'tanner'));
    delete old.recipes;
    for (const x of old.buildings) delete x.hand;
    const smith = old.buildings.filter(x => x.kind === 'weaponsmith')[1];
    smith.off = smith.off.filter(i => i !== 2);
    const logs = [], s3 = loadGame(data, new Proxy({}, { get: () => () => {} }));
    const t3 = s3.home.town, tanners = t3.buildings.filter(x => x.kind === 'tanner'), w3 = t3.buildings.filter(x => x.kind === 'weaponsmith');
    if (tanners.some(x => !x.off.has(1))) out.push('a tanner of an old save still makes leather armour');
    if (w3.filter(x => x.hand && !x.off.has(2)).length !== 1) out.push('the one smith with crossbows on did not keep them, set by hand');
    if (!s3.events.some(e => /no longer make second-step goods until asked: .*leather armour/.test(e.text))) out.push('nothing in the chronicle says leather armour stopped');
    return out;
  }));
  // Item 4: one good, any amount, by shuttling wagon.
  const orderWorld = fn => musterWorld(1, async make => {
    const S = await import('./world/supply.js'), s = make(), [from, to] = s.held;
    for (const p of [from, to]) p.town ||= s.makeTown(p, { villagers: 20, retinue: false, stock: { food: 200 } });
    from.town.keep.store.ore = 500; delete to.town.keep.store.ore;
    // (time run for the order's wagons alone: each trip arrives, each second the orders are looked to)
    const run = (secs, each) => { for (let i = 0; i < secs; i++) { s.time += 1; for (const a of [...s.armies]) if (!a.gone && a.wagon) S.moveWagon(s, a, 1); S.tickOrders(s); each?.(); } };
    const ore = t => t.holders().reduce((n, b) => n + (b.store.ore || 0), 0);
    return fn({ S, s, from, to, run, ore });
  });
  await check('a one-good order delivers exactly its amount in loads of at most a wagon, loads at each visit, holds the wagon place and then ends', () => orderWorld(({ S, s, from, to, run, ore }) => {
    const out = [], cap = S.runCap(0, 'ore'), r = S.sendOrder(s, from, to, 'ore', 300), loads = [];
    if (!r.ok) return [`refused: ${r.why}`];
    if (ore(from.town) !== 500 - cap) out.push(`the first loading took ${500 - ore(from.town)} ore, not one load of ${cap}`);
    if (S.orderCheck(s, from, to, 'ore', 10).ok || S.runCheck(s, from, to, 'food', false).ok) out.push('the village could send another wagon while its order held the only one');
    const first = S.orderStatus(s, r.order);
    if (first.trips !== Math.ceil(300 / cap)) out.push(`300 ore reads as ${first.trips} trips`);
    let last = null;
    run(Math.ceil(first.eta) + 60, () => { const a = s.armies.find(x => !x.gone && x.wagon?.order); const n = a?.wagon.goods.ore; if (n && a.wagon !== last) { loads.push(n); last = a.wagon; } });
    if (S.ordersOf(s).length) out.push(`the order is still running after its time: ${JSON.stringify(S.ordersOf(s).map(o => o.delivered))}`);
    if (ore(to.town) !== 300 || ore(from.town) !== 200) out.push(`${ore(to.town)} arrived and ${ore(from.town)} stayed, of 300 ordered from 500`);
    if (loads.some(n => n > cap)) out.push(`loads of ${loads} with a wagon of ${cap}`);
    if (S.runsFrom(s, from)) out.push('the wagon place was not given back');
    if (!s.logs.some(([text]) => /order of iron ore .* is done: 300 of 300 delivered/.test(text))) out.push('nothing says the order is done');
    return out;
  }));
  await check('a one-good order ends, saying so, when the sender runs dry; a raided load is lost and the order goes on; it can be cancelled', () => orderWorld(({ S, s, from, to, run, ore }) => {
    const out = [];
    from.town.keep.store.ore = 90;
    S.sendOrder(s, from, to, 'ore', 300);
    run(Math.ceil(S.runTime(s, from, to)) * 6 + 20);
    if (S.ordersOf(s).length || ore(to.town) !== 90) out.push(`from 90 ore: ${ore(to.town)} arrived, ${S.ordersOf(s).length} order left`);
    if (!s.logs.some(([text]) => /ends, .* having no more iron ore to give: 90 of 300 delivered/.test(text))) out.push('nothing says the sender ran dry');
    // a raid on the road: that load is lost, the order sends another
    from.town.keep.store.ore = 500; delete to.town.keep.store.ore;
    const cap = S.runCap(0, 'ore'), r = S.sendOrder(s, from, to, 'ore', cap * 2);
    const cart = s.armies.find(a => !a.gone && a.wagon?.order === r.order?.id);
    if (!cart) return [...out, `no wagon for a new order (${r.why})`];
    const foe = s.spawnArmy(s.bandits, [{ key: 'spear', count: 20, name: 'Raiders' }], from, 'Raiders');
    Object.assign(foe, { x: cart.x, z: cart.z, at: null });
    S.catchWagons(s, 20);
    s.removeArmy(foe);
    if (!cart.gone || r.order.lost !== cap || !S.ordersOf(s).includes(r.order)) out.push(`after a raid: lost ${r.order.lost}, order ${S.ordersOf(s).includes(r.order) ? 'running' : 'gone'}`);
    run(Math.ceil(S.runTime(s, from, to)) * 8 + 60);
    if (ore(to.town) !== cap * 2 || ore(from.town) !== 500 - cap * 3) out.push(`after a lost load, ${ore(to.town)} arrived of ${cap * 2} and ${500 - ore(from.town)} left the sender`);
    // cancelled with the wagon out: it finishes its trip, then nothing more
    from.town.keep.store.ore = 500; delete to.town.keep.store.ore;
    const c = S.sendOrder(s, from, to, 'ore', 300);
    S.cancelOrder(s, c.order.id);
    run(Math.ceil(S.runTime(s, from, to)) * 4 + 20);
    if (S.ordersOf(s).length || ore(to.town) !== cap || ore(from.town) !== 500 - cap) out.push(`cancelled with one load out: ${ore(to.town)} arrived, ${ore(from.town)} stayed`);
    return out;
  }));
  await check('a save keeps a running order and its wagon', () => orderWorld(async ({ S, s, from, to }) => {
    const { snapshot, loadGame } = await import('./world/save.js');
    S.sendOrder(s, from, to, 'ore', 300);
    const s2 = loadGame(JSON.parse(JSON.stringify(snapshot(s))), s.hooks), o = S.ordersOf(s2)[0];
    if (!o) return ['the order was not saved'];
    const out = [];
    if (o.from !== s2.byId[from.id] || o.to !== s2.byId[to.id] || o.good !== 'ore' || o.want !== 300) out.push(`it came back as ${o.want} ${o.good} from ${o.from?.name} to ${o.to?.name}`);
    if (!s2.armies.some(a => a.id === o.cart && a.wagon?.order === o.id && a.wagon.to === o.to)) out.push('its wagon did not come back with it');
    return out;
  }));
  // A basket (creator, 2026-11-30): several goods, a share of each that can be spared, and four villagers if wanted.
  const basketWorld = fn => orderWorld(async o => {
    const { S, from, to } = o;
    Object.assign(from.town.keep.store, { ore: 500, planks: 90, iron: 30, leather: 10 });
    for (const g of ['ore', 'planks', 'iron', 'leather']) delete to.town.keep.store[g];
    while (from.town.population < 30) from.town.addVillager(12, 12);
    from.town.stockCache = to.town.stockCache = null;
    const held = (t, g) => t.holders().reduce((n, b) => n + (b.store[g] || 0), 0);
    return fn({ ...o, held, spare: g => S.orderSpare(from.town, g) });
  });
  await check('a basket comes to a quarter, half, three quarters or all of what the village can spare of each good', () => basketWorld(({ S, from, spare }) => {
    const out = [];
    for (const part of S.PARTS) for (const key of Object.keys(S.BASKETS)) {
      const load = S.basketLoad(from, key, part);
      for (const g of S.BASKETS[key].goods) if ((load[g] || 0) !== Math.floor(spare(g) * part)) out.push(`${key} at ${part}: ${load[g] || 0} ${g} of ${spare(g)} spare`);
    }
    return sample(out, 6);
  }));
  await check('a basket and four villagers are sent and arrive: a wagon-load of each good a trip, there and back until it is all in', () => basketWorld(({ S, s, from, to, run, held }) => {
    const out = [], goods = S.basketLoad(from, 'materials', 1), had = Object.fromEntries(Object.keys(goods).map(g => [g, held(to.town, g)])), sent = Object.fromEntries(Object.keys(goods).map(g => [g, held(from.town, g)]));
    const left = from.town.population, there = to.town.population, c = S.basketCheck(s, from, to, goods, true);
    if (!c.ok) return [`refused: ${c.why}`];
    if (c.trips !== Math.ceil(goods.ore / S.runCap(0, 'ore'))) out.push(`${goods.ore} ore reads as ${c.trips} trips`);
    const r = S.sendBasket(s, from, to, goods, true), loads = [], riders = [];
    if (!r.ok) return [`refused: ${r.why}`];
    if (from.town.population !== left - 4) out.push(`${left - from.town.population} villagers left, not 4`);
    if (S.orderCheck(s, from, to, 'ore', 10).ok || S.basketCheck(s, from, to, { ore: 1 }).ok) out.push('the village could send another wagon while this one was out');
    let last = null;
    const watch = () => { const a = s.armies.find(x => !x.gone && x.wagon?.order === r.order.id); if (a && a.wagon !== last && !a.wagon.empty) { loads.push(a.wagon.goods); riders.push(a.wagon.people || 0); last = a.wagon; } };
    watch();
    run(Math.ceil(c.eta) + 60, watch);
    if (S.ordersOf(s).length) out.push(`still on the road after its time: ${r.order.delivered} of ${r.order.want}`);
    for (const [g, n] of Object.entries(goods)) {
      if (held(to.town, g) - had[g] !== n) out.push(`${held(to.town, g) - had[g]} ${g} arrived of ${n}`);
      if (sent[g] - held(from.town, g) !== n) out.push(`${sent[g] - held(from.town, g)} ${g} left of ${n}`);
      if (loads.some(l => (l[g] || 0) > S.runCap(0, g))) out.push(`a load of ${g} bigger than a wagon takes`);
    }
    if (to.town.population !== there + 4) out.push(`${to.town.population - there} villagers arrived, not 4`);
    if (riders[0] !== 4 || riders.slice(1).some(n => n)) out.push(`villagers rode as ${riders} (all four on the first wagon)`);
    if (S.runsFrom(s, from)) out.push('the wagon place was not given back');
    return out;
  }));
  await check('a raided basket sends what was lost again, a save keeps it half done, and nothing to spare is refused', () => basketWorld(async ({ S, s, from, to, run, held }) => {
    const { snapshot, loadGame } = await import('./world/save.js'), out = [], had = held(to.town, 'ore');
    if (S.sendBasket(s, from, to, {}, false).ok) out.push('an empty basket was sent');
    const cap = S.runCap(0, 'ore'), r = S.sendBasket(s, from, to, { ore: cap + 10, planks: 20 });
    if (!r.ok) return [...out, `refused: ${r.why}`];
    const s2 = loadGame(JSON.parse(JSON.stringify(snapshot(s))), s.hooks), o = S.ordersOf(s2)[0];
    if (!o || o.goods?.ore !== cap + 10 || o.goods?.planks !== 20 || o.from !== s2.byId[from.id]) out.push('a reload lost the basket');
    const cart = s.armies.find(a => !a.gone && a.wagon?.order === r.order.id);
    const foe = s.spawnArmy(s.bandits, [{ key: 'spear', count: 20, name: 'Raiders' }], from, 'Raiders');
    Object.assign(foe, { x: cart.x, z: cart.z, at: null });
    S.catchWagons(s, 20);
    s.removeArmy(foe);
    if (r.order.lost !== cap + 20 || !S.ordersOf(s).includes(r.order)) out.push(`after a raid: lost ${r.order.lost}`);
    run(Math.ceil(S.runTime(s, from, to)) * 8 + 60);
    if (held(to.town, 'ore') - had !== cap + 10) out.push(`${held(to.town, 'ore') - had} ore arrived of ${cap + 10}`);
    if (S.ordersOf(s).length) out.push('the order did not end');
    return out;
  }));
  // Item 5: the fallow winter is the default.
  await check('a new campaign has the fallow winter; ?winter=mild gives the mild one; a save keeps its own', () => musterWorld(0, async make => {
    const { World } = await import('./world/world.js'), { snapshot, loadGame } = await import('./world/save.js'), out = [], here = E.winterFromUrl();
    if (E.winterFromUrl('?seed=7&winter=mild') !== 'mild' || E.winterFromUrl('?seed=7') !== null) out.push('the address is not read for the winter');
    if (here) return out;   // (this page's address names a winter, which every campaign opened here takes)
    const s = make();
    if (s.options.winter !== 'hard' || E.winterNow() !== 'hard') out.push(`a new campaign's winter is ${s.options.winter}`);
    const saved = JSON.stringify(snapshot(s));
    for (const kind of ['hard', 'mild', undefined]) {
      const data = JSON.parse(saved);
      data.world.options.winter = kind;
      const got = loadGame(data, s.hooks).options.winter, want = kind || 'mild';
      if (got !== want) out.push(`a save with ${kind || 'no'} winter loads with ${got}`);
    }
    // (last: a second world takes the shared house list, so the first can't be saved after it)
    if (new World(7, {}, { size: 'small', winter: 'mild' }).options.winter !== 'mild') out.push('a campaign begun mild is not');
    return out;
  }));
  await check("a fallow year is said: autumn warns, winter says the fields rest, and the stores' line says whether they last", () => musterWorld(0, async () => {
    const { seasonNews } = await import('./world/world.js'), out = [], was = E.winterNow();
    E.setWinter('hard');
    if (!/rest/.test(seasonNews(2, 1800)[1]) || !/rest until spring/.test(seasonNews(3, 2100)[1]) || !/first winter/.test(seasonNews(2, 600)[1])) out.push(`autumn says "${seasonNews(2, 1800)[1]}"`);
    E.setWinter('mild');
    if (/rest/.test(seasonNews(2, 1800)[1])) out.push('a mild year is told the fields rest');
    E.setWinter('hard');
    await scratchVillage(w, { food: 20 }, t => {
      t.clock = () => 1200 + 960;   // a fallow winter, four minutes left
      const poor = t.larderForecast();
      if (!/the fields wake in 4 min \(at this rate the stores are empty in \d+ min\)/.test(poor.text) || !poor.short) out.push(`a thin larder reads "${poor.text}"`);
      t.put(t.keep, 'food', 500);
      const rich = t.larderForecast();
      if (rich.short || rich.lasts !== 'the stores last till spring') out.push(`a full larder reads "${rich.text}" / "${rich.lasts}"`);
    });
    E.setWinter(was);
    return out;
  }));
  await check('the winter forecast goes by what has really come in, not by what the food places could bring', () => scratchVillage(w, { food: 40 }, t => {
    const was = E.winterNow(), out = [];
    E.setWinter('hard');
    try {
      if (!putUp(t, 'hunter', true)) return ['could not place a lodge'];
      t.buildings[0].workers = t.villagers.slice(0, 2);
      t.clock = () => 1200 + 900;   // a fallow winter, five minutes left
      Object.assign(t, { time: 400, foodFrom: 100, foodLog: [] });   // watched, and nothing came in
      const poor = t.larderForecast();
      if (!/stores are empty in/.test(poor.lacks)) out.push(`a lodge that brought nothing is still counted on: "${poor.text}" / "${poor.lasts}"`);
      for (let i = 1; i <= 18; i++) t.foodLog.push({ t: 220 + i * 10, n: 4, field: false });   // 24 meals a minute
      const fed = t.larderForecast();
      if (Math.abs(t.seenIncome(0) - 24) > 0.1) out.push(`72 meals over three minutes read as ${t.seenIncome(0).toFixed(1)} a minute`);
      if (fed.lasts !== 'the stores last till spring') out.push(`40 meals and 24 a minute for ${t.population} mouths read "${fed.lacks || fed.lasts}"`);
    } finally { t.buildings[0] && (t.buildings[0].workers = []); E.setWinter(was); }
    return out;
  }));
  // Item 6: the steward's word. Each cause is built and read.
  const W = await import('./steward.js');
  // A village in good order: fed, warm, room to spare, nobody idle but what a case adds.
  const wordIn = (stock, fn) => scratchVillage(w, { food: 400, wood: 200, ...stock }, t => {
    const hands = (b, n = 1) => { const free = t.villagers.filter(v => !v.job).slice(0, n); for (const v of free) { v.job = b; v.state = 'work'; b.workers.push(v); } return b; };
    const put = (kind, ready = true) => { const b = putUp(t, kind, ready); if (!b) throw new Error(`could not place a ${kind}`); return b; };
    put('house');   // (twelve people and the keep's twelve beds would read as no room)
    t.time = 400; t.clock = () => 400;   // (summer: these words are not a winter's, whatever the loaded world's clock)
    const out = fn(t, put, hands, () => { t.stockCache = null; for (const v of t.villagers) if (!v.job) v.state = 'haul'; return W.stewardWord(t); });
    for (const b of t.buildings) b.workers = [];
    return out;
  });
  const reads = (word, cause, re) => (word.cause === cause && re.test(word.text) ? [] : [`it reads (${word.cause}) "${word.text}", not ${re}`]);
  await check("the steward's word: nothing wrong reads as a village that runs well", () => wordIn({}, (t, put, hands, say) => reads(say(), 'well', /^The village runs well$/)));
  await check("the steward's word: hunger, and why", () => wordIn({ food: 6 }, (t, put, hands, say) => {
    const out = reads(say(), 'food', /^Food for under a minute: nothing here grows or hunts food/);
    const farm = put('farm');
    out.push(...reads(say(), 'food', /no hands are working the farms/));
    t.put(farm, 'food', 40);
    out.push(...reads(say(), 'food', /40 meals lie at the farms, not in the stores/));
    t.put(farm, 'food', -40); hands(farm, 2); farm.ripeAt = 0;
    for (let i = 0; i < 28; i++) t.addVillager(10, 10);
    out.push(...reads(say(), 'food', /too few farms for 40 mouths\. Build more/));
    return out;
  }));
  await check("the steward's word: no room", () => wordIn({}, (t, put, hands, say) => {
    while (t.population < t.housing) t.addVillager(10, 10);
    return reads(say(), 'room', /^No room: every bed is taken\. Build a house$/);
  }));
  await check("the steward's word: a workshop stopped for want of an input, naming what eats it or who makes it", () => wordIn({}, (t, put, hands, say) => {
    const arm = hands(put('armourer'));
    t.put(t.keep, 'iron', 40);
    const out = reads(say(), 'input', /^Short of leather: nothing here makes it \(tanner, from hides\)$/);
    const tanners = [0, 1, 2].map(() => hands(put('tanner')));
    t.put(t.keep, 'hides', 40);
    t.toggleDefault('tanner', 1);
    out.push(...reads(say(), 'input', /^Short of leather: 3 tanners are set to make leather armour$/));
    if (say().at.length !== 3 || say().at.includes(arm)) out.push('it does not point at the tanners');
    tanners[0].recipe = tanners[0].B.recipes[1];
    out.push(...reads(say(), 'input', /3 tanners are making leather armour/));
    tanners[0].recipe = null;
    // leather a tanner keeps for its own armour is not on offer to the armourer
    t.put(tanners[1], 'leather', 4);
    out.push(...reads(say(), 'input', /^Short of leather: 3 tanners are set to make leather armour$/));
    t.put(tanners[1], 'leather', -4);
    t.toggleDefault('tanner', 1);
    for (const b of tanners) t.setStaff(b, 0), b.workers = [];
    out.push(...reads(say(), 'input', /^Short of leather: nobody is working 3 tanners$/));
    return out;
  }));
  await check("the steward's word: a building site held up, and the good it waits for", () => wordIn({}, (t, put, hands, say) => {
    put('storehouse', false);
    for (const b of t.holders()) delete b.store.wood;
    t.stockCache = null;
    t.keep.store.wood = 0;
    const word = say();
    return word.cause === 'cold' ? [] : reads(word, 'site', /^The storehouse site waits for wood: there is none \(woodcutter\)$/);
  }));
  await check("the steward's word: a stone-short site, with the hearths warm", () => wordIn({ stone: 0 }, (t, put, hands, say) => {
    put('well', false);
    return reads(say(), 'site', /^The well site waits for stone: there is none \(quarry\)$/);
  }));
  await check("the steward's word: goods piling with no taker", () => wordIn({}, (t, put, hands, say) => {
    const cutter = put('woodcutter');
    cutter.store.wood = E.holdOf('wood');
    const out = reads(say(), 'piling', /^Goods pile up at the woodcutter: haulers can't keep up/);
    cutter.reserved.wood = 20;
    out.push(...reads(say(), 'well', /runs well/));
    cutter.reserved.wood = 0;
    return out;
  }));
  await check("the steward's word: hands idle, only past a fifth", () => wordIn({}, t => {
    const set = n => { t.villagers.forEach((v, i) => { v.state = i < n ? 'idle' : 'haul'; }); return W.stewardWord(t); };
    return [...reads(set(2), 'well', /runs well/), ...reads(set(3), 'idle', /^3 of 12 hands have nothing to do/)];
  }));
  await check("the steward's word is under the stores in the village panel", () => {
    if (!shownTown() || shownTown().readOnly || shownTown().hostile) return null;
    return document.querySelector('#stock [data-s="steward"]') ? [] : ['no line for it'];
  });
  // Item 7: the grant offer.
  await check('a place taken is offered to a vassal when you already rule five in person, and not at four', () => musterWorld(7, async make => {
    const { RULED } = await import('./world/world.js'), out = [], s = make(), told = [];
    s.hooks = new Proxy({ watching: () => null, ruleOffer: p => told.push(p) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    if (s.held.length < RULED + 2) return [`the test realm has only ${s.held.length} places`];
    // (the places beyond those counted stand with another house until taken)
    const [x, y] = s.held.slice(-2), mine = s.held.slice(0, -2);
    for (const p of [x, y]) s.takePlace(p, 1);
    for (const p of mine.slice(RULED - 1)) s.takePlace(p, 1);
    s.takePlace(x, 0);
    if (s.ruledByYou(x) !== RULED - 1) return [`set up ${s.ruledByYou(x)} places ruled, not ${RULED - 1}`];
    if (s.offerRule(x) || x.undecided || told.length) out.push(`offered with ${RULED - 1} ruled in person`);
    if (s.offerRule(y)) out.push('offered a place that is not yours');
    s.takePlace(y, 0);
    if (!s.offerRule(y) || !y.undecided || told.at(-1) !== y) out.push(`not offered with ${s.ruledByYou(y)} ruled in person`);
    // a vassal's place is not one you rule
    mine[1].vassal = 999;
    if (s.offerRule(y)) out.push('a vassal\'s place was counted as ruled in person');
    delete mine[1].vassal;
    return out;
  }));
  await check('a capture carries the offer, a grant ends it, and a save keeps it', () => musterWorld(6, async make => {
    const { snapshot, loadGame } = await import('./world/save.js'), out = [], s = make(), told = [];
    s.hooks = new Proxy({ watching: () => null, ruleOffer: p => told.push(p) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    const p = s.held.at(-1);
    s.takePlace(p, 1);
    const a = s.spawnArmy(0, [{ key: 'spear', count: 60, name: 'Spears' }], p, 'Takers');
    s.capture(p, a, 'yielded', []);
    if (!p.undecided || told.at(-1) !== p) out.push(`a surrender with ${s.ruledByYou(p)} ruled brought no offer`);
    const kept = loadGame(JSON.parse(JSON.stringify(snapshot(s))), s.hooks).byId[p.id];
    if (!kept.undecided) out.push('a save lost the open offer');
    return out;
  }));
  await check('the ban is armed from the keep when the racks are empty', () => {
    if (!(B.capOf(w, null, w.rank) >= B.BATCH)) return null;
    return scratchVillage(w, { wood: 60, food: 60 }, (t, copy) => {
      if (!putUp(t, 'barracks', true)) return ['could not place a barracks'];
      for (const [g, n] of Object.entries(B.kitFor('spear', 'none'))) t.put(t.keep, g, n);
      const r = B.arm(w, copy, t, 'spear', 'none');
      return r.ok && !(t.keep.store.spears || 0) ? [] : [`arming from the keep: ${r.reason || `${t.keep.store.spears} spears left`}`];
    });
  });
}

// ---- wars with a shape (world/warbook.js, world/peace.js; specs/WARS.md) ----

// Every war has its record and no peace has one, read from either side.
function warBookProblems(w, B) {
  const out = [], { FACTIONS } = B;
  const name = i => FACTIONS[i]?.name || `side ${i}`;
  for (const key of w.wars) {
    const [i, j] = key.split(':').map(Number);
    if (!B.realSide(w, i) || !B.realSide(w, j)) continue;
    const R = B.warOf(w, i, j);
    if (!R) { out.push(`${name(i)} and ${name(j)} are at war with no record`); continue; }
    if (B.warScore(w, i, j) !== -B.warScore(w, j, i)) out.push(`${name(i)}/${name(j)}: ${B.warScore(w, i, j)} one way, ${B.warScore(w, j, i)} the other`);
    if (bad(R.score) || Math.abs(R.score) > B.WAR_SCORE.max) out.push(`${name(i)}/${name(j)}: score ${R.score}`);
    if (R.entries.length > B.WAR_SCORE.keep) out.push(`${name(i)}/${name(j)}: ${R.entries.length} entries kept`);
    if (bad(R.lost[i]) || bad(R.lost[j])) out.push(`${name(i)}/${name(j)}: men lost ${R.lost[i]}, ${R.lost[j]}`);
  }
  for (const key of Object.keys(w.warBook || {})) if (!w.wars.has(key)) out.push(`a record for ${key.split(':').map(Number).map(name).join(' and ')}, who are at peace`);
  return out;
}

// A throwaway world with a war between you and a house (h) and between two houses (j, k).
async function warWorld(fn) {
  const W = await import('./world/world.js'), { World, headcount, unit } = W;
  const B = { ...await import('./world/warbook.js'), FACTIONS: W.FACTIONS, headcount, unit };
  return withScratchHouses(FACTIONS => {
    const s = new World(7, {}, { size: 'normal', aggression: 'normal' });
    s.hooks = new Proxy({ watching: () => null }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    s.log = () => {};
    const [h, j, k] = FACTIONS.filter(H => H.index > 0 && H.alive && !H.bandit && !H.invader && s.pois.filter(p => p.owner === H.index).length >= 2).slice(0, 3).map(H => H.index);
    if (k === undefined) throw new Error('the test world has too few houses');
    s.declareWar(h, 0, true);
    s.declareWar(j, k, true);
    // places that are not seats: one of each house's, and one of yours that is not your seat
    const spare = i => s.pois.find(p => p.owner === i && p.kind !== 'camp' && FACTIONS[i].seat !== p);
    return fn(s, { h, j, k, spare }, B);
  });
}

// What one thing done does to the score `by` holds against `on`.
const moved = (s, B, by, on, fn) => { const a = B.warScore(s, by, on); fn(); return B.warScore(s, by, on) - a; };

async function warChecks(w) {
  group = 'Wars';
  const B = { ...await import('./world/warbook.js'), FACTIONS: (await import('./world/world.js')).FACTIONS };
  await check('every pair at war has one record, none for a pair at peace, read from either side', () => warBookProblems(w, B));
  await check('a war opens its record and peace closes it, between houses as with you', () => warWorld((s, { h, j, k }, B) => {
    const out = warBookProblems(s, B);
    if (!B.warOf(s, 0, h) || !B.warOf(s, j, k)) out.push('a war began with no record');
    if (B.warOf(s, 0, h)?.by !== h || B.warOf(s, j, k)?.by !== j) out.push('the record does not say who declared');
    s.makePeace(0, h);
    s.makePeace(j, k);
    if (B.warOf(s, 0, h) || B.warOf(s, j, k)) out.push('a record outlived its war');
    return out.concat(warBookProblems(s, B));
  }));
  await check('a place taken is worth 25 and a seat 40, for you and between houses, either way round', () => warWorld((s, { h, j, k, spare }, B) => {
    const out = [], T = B.WAR_SCORE;
    const home = s.pois.find(p => p.owner === 0 && p !== B.FACTIONS[0].seat) || (() => { const p = s.pois.find(q => q.owner === null && q.kind !== 'camp'); s.takePlace(p, 0); return p; })();
    for (const [by, on, p, want, what] of [
      [h, 0, home, T.took, 'a house takes your village'], [0, h, spare(h), T.took, 'you take its place'],
      [j, k, spare(k), T.took, 'a house takes a house\'s place'], [0, h, B.FACTIONS[h].seat, T.seat, 'you take its seat'], [k, j, B.FACTIONS[j].seat, T.seat, 'a house takes a seat'],
    ]) {
      const got = moved(s, B, by, on, () => s.takePlace(p, by));
      if (got !== want) out.push(`${what}: ${got}, not ${want}`);
    }
    return out.concat(warBookProblems(s, B));
  }));
  await check('a great host beaten is worth 25 and a skirmish 5 to 12, in your fights and between houses', () => warWorld((s, { h, j, k, spare }, B) => {
    const out = [], T = B.WAR_SCORE, spears = (n, name) => [B.unit('spear', n, name)];
    const meet = (side, foe, n, m) => {
      const at = spare(foe) || s.pois.find(p => p.owner === foe);
      return [s.spawnArmy(side, spears(n, 'A'), at, 'A host'), s.spawnArmy(foe, spears(m, 'B'), at, 'B host')];
    };
    const great = m => Math.max(60, Math.ceil(B.menOf(s, m) * 2));
    // houses: their armies meet on the road
    for (const [n, m, lo, hi, what] of [[() => great(k) * 4, () => great(k), T.host, T.host, 'a great host beaten'], [() => 200, () => 5, T.field[0], T.field[1], 'a skirmish']]) {
      const [a, e] = meet(j, k, n(), m());
      for (const x of [a, e]) { x.riders = []; x.captain = null; }   // (a captain taken counts for the war too: not what is measured here)
      const got = moved(s, B, j, k, () => s.clash(a, e));
      if (got < lo || got > hi) out.push(`between houses, ${what}: ${got}, not ${lo}${hi > lo ? ` to ${hi}` : ''}`);
      s.armies = [];
    }
    // yours: a fight settled, won and lost
    for (const [won, big, lo, hi, what] of [[true, true, T.host, T.host, 'you beat its great host'], [true, false, T.field[0], T.field[1], 'you win a skirmish'], [false, true, -T.host, -T.host, 'it beats your great host']]) {
      s.armies = [];
      const yours = big ? great(0) : won ? 200 : 5, theirs = big ? great(h) : won ? 5 : 200;
      const [a, e] = meet(0, h, yours, theirs);
      const got = moved(s, B, 0, h, () => s.settle({ kind: 'field', army: a, enemy: e, poi: spare(h) }, won, won ? a.units : [], won ? [] : e.units));
      if (got < lo || got > hi) out.push(`${what}: ${got}`);
    }
    return out;
  }));
  await check('an assault thrown back is 10 to the defender, a raid driven off 5, one that plundered 5 to the raider', () => warWorld((s, { h, j, k, spare }, B) => {
    const out = [], T = B.WAR_SCORE, spears = n => [B.unit('spear', n, 'Spears')];
    const say = (got, want, what) => { if (got !== want) out.push(`${what}: ${got}, not ${want}`); };
    const target = spare(k);
    const from = s.pois.find(p => p.owner === j);
    const band = (n, mode) => s.spawnArmy(j, spears(n), from, 'Test band', mode);
    target.garrison = spears(80);
    say(moved(s, B, k, j, () => s.autoAssault(band(6, 'assault'), target)), T.repulsed, 'a house throws an assault back');
    target.garrison = spears(80);
    say(moved(s, B, k, j, () => s.autoRaid(band(6, 'raid'), target)), T.raidDriven, 'a house drives a raid off');
    target.garrison = spears(6);
    say(moved(s, B, j, k, () => s.autoRaid(band(120, 'raid'), target)), T.raidPlunder, 'a house\'s raid plunders');
    const theirs = spare(h);
    theirs.garrison = spears(80);
    const a = s.spawnArmy(0, spears(6), theirs, 'Your army');
    say(moved(s, B, h, 0, () => s.settle({ kind: 'assault', army: a, poi: theirs, defenders: theirs.garrison }, false, [], theirs.garrison)), T.repulsed, 'your assault is thrown back');
    const home = s.pois.find(p => p.owner === 0), dead = { ours: 2, theirs: 9 };
    say(moved(s, B, 0, h, () => s.attackRepulsed('assault', h, home, [], dead, null)), T.repulsed, 'you throw an assault back from your village');
    say(moved(s, B, 0, h, () => s.attackRepulsed('raid', h, home, spears(5), dead, null)), T.raidDriven, 'you drive a raid off');
    say(moved(s, B, h, 0, () => s.attackRepulsed('raid', h, home, spears(5), { ...dead, burned: 2 }, null)), T.raidPlunder, 'a raid burns your village and gets away');
    say(moved(s, B, 0, h, () => s.attackRepulsed('raid', h, home, [], { ...dead, burned: 2 }, null)), T.raidDriven, 'raiders who burned are cut down to a man');
    return out;
  }));
  await check('a siege counts 2 a full minute, a captain taken 5 and a lord 15, for either side', () => warWorld(async (s, { h, j, k, spare }, B) => {
    const out = [], T = B.WAR_SCORE, C = await import('./world/captains.js');
    const say = (got, want, what) => { if (got !== want) out.push(`${what}: ${got}, not ${want}`); };
    for (const [by, on] of [[0, h], [j, k], [h, 0]]) {
      const p = on === 0 ? s.pois.find(q => q.owner === 0) : spare(on), S = {};
      say(moved(s, B, by, on, () => s.scoreSiege(S, 59, by, on, p)), 0, 'under a minute of siege');
      say(moved(s, B, by, on, () => s.scoreSiege(S, 185, by, on, p)), 3 * T.siege, 'three minutes of siege');
      say(moved(s, B, by, on, () => s.scoreSiege(S, 200, by, on, p)), 0, 'the same minutes counted twice');
      const cap = C.makeCaptain(s, on), L = (await import('./world/people.js')).lordOf(s, on);
      L.hold = null;
      say(moved(s, B, by, on, () => C.takeCaptive(s, cap, by, { where: p.name })), T.captain, 'a captain taken');
      say(moved(s, B, by, on, () => C.takeCaptive(s, L, by, { where: p.name })), T.lord, 'a lord taken');
      const R = B.warOf(s, by, on);
      if (R.entries.filter(e => e.what === 'siege' && e.by === by).length !== 1) out.push('a siege\'s minutes are not kept as one line');
    }
    return out;
  }));
  await check('a war from a save with no war book is written in, with its old score', () => warWorld((s, { h }, B) => {
    const out = [];
    s.warBook = undefined;
    s.dip[h].score = 30;   // (as the old save kept it: positive, you were winning)
    B.adoptWars(s);
    if (B.warScore(s, 0, h) !== 30) out.push(`your score ${B.warScore(s, 0, h)}, not 30`);
    if ('score' in s.dip[h]) out.push('the old hidden score is still kept');
    return out.concat(warBookProblems(s, B));
  }));
}

// Sets the score `by` holds against `on`, and gives you a place on the border of one of theirs.
const setScore = (s, B, by, on, n) => { const R = B.warOf(s, by, on); R.score = R.pair[0] === by ? n : -n; };
const besideTheirs = (s, p, side) => { const q = p.links.find(o => o.owner !== p.owner) || p.links[0]; q.owner = side; return q; };

async function termChecks() {
  group = 'Wars';
  const P = await import('./world/peace.js'), D = await import('./world/diplomacy.js');
  await check('each term needs its score, and no knee without the seat besieged or half their places lost', () => warWorld((s, { h, spare }, B) => {
    const out = [], N = B.WAR_SCORE.need, p = spare(h);
    besideTheirs(s, p, 0);
    for (const [kind, term] of [['white', { kind: 'white' }], ['tribute', { kind: 'tribute' }], ['place', { kind: 'place', place: p.id }]]) {
      setScore(s, B, 0, h, N[kind] - 1);
      if (P.termCheck(s, 0, h, term).ok) out.push(`${kind} proposed at ${N[kind] - 1}`);
      setScore(s, B, 0, h, N[kind]);
      if (!P.termCheck(s, 0, h, term).ok) out.push(`${kind} not allowed at ${N[kind]}: ${P.termCheck(s, 0, h, term).why}`);
    }
    if (P.termCheck(s, 0, h, { kind: 'place', place: B.FACTIONS[h].seat.id }).ok) out.push('their seat may be asked for');
    setScore(s, B, 0, h, 100);
    if (P.termCheck(s, 0, h, { kind: 'knee' }).ok || P.wouldAccept(s, h, 0, { kind: 'knee' }).ok) out.push('the knee at 100 with no battle fought');
    const seat = B.FACTIONS[h].seat, owner = seat.owner;
    s.armies.push({ side: 0, siege: { p: seat.id }, units: [] });
    if (!P.wouldAccept(s, h, 0, { kind: 'knee' }).ok) out.push(`their seat besieged and no knee: ${P.wouldAccept(s, h, 0, { kind: 'knee' }).why}`);
    s.armies.pop();
    const held = B.warOf(s, 0, h).held[h];
    for (const id of held.slice(0, Math.ceil(held.length / 2))) s.byId[id].owner = 0;
    if (!P.kneeBroken(s, h, 0)) out.push('half their places lost and the knee still closed');
    if (seat.owner !== 0 && owner !== h) out.push('the seat was not put back');
    return out;
  }));
  await check('a house that lost a place at even strength fights on until its retake fails, the place is offered back, or it is far behind', () => warWorld((s, { h, spare }, B) => {
    const out = [], p = spare(h), white = { kind: 'white' }, tribute = { kind: 'tribute' };
    s.strength = () => 100;
    s.takePlace(p, 0);
    const R = B.warOf(s, 0, h), no = t => P.wouldAccept(s, h, 0, t);
    for (const t of [white, tribute]) {
      const a = no(t);
      if (a.ok || !a.why.includes(p.name)) out.push(`${t.kind} after losing ${p.name} at even strength: ${a.ok ? 'taken' : a.why}`);
    }
    if (!no({ kind: 'return', place: p.id }).ok) out.push(`the place offered back is refused: ${no({ kind: 'return', place: p.id }).why}`);
    s.strength = i => (i === 0 ? 300 : 100);
    if (!no(white).ok) out.push('far weaker, it still fights on for the place');
    s.strength = () => 100;
    B.retakeFailed(s, h, 0, p.id);
    for (const t of [white, tribute]) if (!no(t).ok) out.push(`${t.kind} refused after its retake failed: ${no(t).why}`);
    R.taken[0].failed = false;
    s.time += B.WAR_SCORE.fresh.wait + 10;
    if (!no(white).ok) out.push('eight minutes with no attempt, and it still waits for the place');
    R.taken[0].failed = false;
    s.time = R.taken[0].at;
    setScore(s, B, 0, h, B.WAR_SCORE.fresh.gives);
    if (!no(white).ok) out.push(`a score of ${B.WAR_SCORE.fresh.gives} against it, and it still waits`);
    return out;
  }));
  await check('a side ahead takes nothing less than its score buys, less its weariness; the declarer does not quit at once', () => warWorld((s, { h }, B) => {
    const out = [], white = { kind: 'white' };
    if (P.wouldAccept(s, h, 0, white).ok) out.push('it declared war and takes a white peace the same moment');
    s.time += B.WAR_SCORE.declarerWaits + 1;
    if (!P.wouldAccept(s, h, 0, white).ok) out.push(`an even war after ${B.WAR_SCORE.declarerWaits} s: ${P.wouldAccept(s, h, 0, white).why}`);
    setScore(s, B, 0, h, -10);
    if (!P.wouldAccept(s, h, 0, white).ok) out.push('ahead by only 10 it refuses a white peace');
    setScore(s, B, 0, h, -30);
    if (P.termCheck(s, 0, h, white).ok) out.push('white peace proposed from 30 behind');
    if (P.buyPrice(s, h) !== D.peacePrice(s, h) + 30 * B.WAR_SCORE.buyPer) out.push(`buying peace at 30 behind costs ${P.buyPrice(s, h)}, price ${D.peacePrice(s, h)}`);
    setScore(s, B, h, 0, 30);
    const p = s.pois.find(q => q.owner === 0);
    B.warOf(s, 0, h).taken.push({ place: s.pois.find(q => q.owner === h).id, from: 0, at: 0 });
    s.pois.find(q => q.id === B.warOf(s, 0, h).taken[0].place).owner = h;
    setScore(s, B, h, 0, 40);
    const back = { kind: 'tribute' };
    if (!P.termCheck(s, h, 0, back).ok) out.push(`it may not ask tribute at 40: ${P.termCheck(s, h, 0, back).why}`);
    const fresh = B.WAR_SCORE.weary;
    const before = P.weariness(s, h, 0);
    s.time += 3600;
    if (!(P.weariness(s, h, 0) > before) || P.weariness(s, h, 0) > fresh.most) out.push(`weariness ${before} then ${P.weariness(s, h, 0)} an hour on`);
    if (B.warScore(s, h, 0) !== 40) out.push('weariness moved the score');
    return out;
  }));
  await check('a house far weaker than you with no battle fought never offers to kneel', () => warWorld((s, { h }, B) => {
    const out = [], offers = [];
    s.hooks = new Proxy({ watching: () => null }, { get: (o, k) => (k === 'offer' ? m => offers.push(m.title) : k in o ? o[k] : () => {}) });
    s.strength = i => (i === 0 ? 1000 : 300);
    for (const t of [200, 2000, 4000]) { s.time = t; s.offerAt = -Infinity; s.dip[h].declined = {}; D.offerFrom(s, B.FACTIONS[h], s.dip[h]); }
    if (offers.some(t => /knee/.test(t))) out.push(`it offered: ${offers.join('; ')}`);
    return out;
  }));
  await check('a place ceded by terms changes owner, keeps its people and leaves no grudge, either way and between houses', () => warWorld((s, { h, j, k, spare }, B) => {
    const out = [], grudged = (side, p) => (lordRec(s, side)?.marks || []).some(g => g.kind === 'took' && g.place === p.name);
    // theirs to you
    const p = spare(h);
    besideTheirs(s, p, 0);
    const pop = Math.round(p.eco.pop), stock = p.owner;
    setScore(s, B, 0, h, 60);
    let r = P.offerTerms(s, 0, h, { kind: 'place', place: p.id });
    if (!r.ok) out.push(`refused: ${r.text}`);
    if (p.owner !== 0 || !p.town) out.push(`${p.name} is not yours to run (owner ${p.owner})`);
    else if (Math.abs(p.town.villagers.length - pop) > 1) out.push(`${p.town.villagers.length} people of ${pop} stayed`);
    if (s.atWar(0, h) || !(s.dip[h].truceUntil > s.time)) out.push('no peace, or no truce');
    if (grudged(h, p) || stock !== h) out.push('a ceded place left a grudge');
    // yours to them
    const mine = p, folk = mine.town.population;
    s.declareWar(h, 0, true);
    besideTheirs(s, mine, h);
    setScore(s, B, h, 0, 60);
    r = P.offerTerms(s, h, 0, { kind: 'place', place: mine.id });
    if (!r.ok) out.push(`yours refused: ${r.text}`);
    else if (mine.owner !== h || mine.town || Math.abs(mine.eco.pop - folk) > 2) out.push(`${mine.name}: owner ${mine.owner}, ${mine.eco?.pop} of ${folk} people`);
    if (grudged(h, mine)) out.push('a place you ceded left them a grudge');
    // between houses
    const q = spare(k), people = q.eco.pop;
    besideTheirs(s, q, j);
    setScore(s, B, j, k, 60);
    r = P.offerTerms(s, j, k, { kind: 'place', place: q.id });
    if (!r.ok) out.push(`between houses: ${r.text}`);
    else if (q.owner !== j || q.eco.pop !== people) out.push(`${q.name}: owner ${q.owner}, people ${q.eco.pop} of ${people}`);
    if (grudged(k, q)) out.push('a place a house ceded left a grudge');
    if (!P.truceBetween(s, j, k)) out.push('no truce between the houses');
    return out.concat(warBookProblems(s, B));
  }));
  await check('tribute is paid as far as the purse goes and the rest by the minute', () => warWorld((s, { h }, B) => {
    const out = [];
    setScore(s, B, 0, h, 40);
    const due = P.tributeGold(s, h, 0), had = s.dip && B.FACTIONS[0].gold;
    B.FACTIONS[h].gold = 100;
    const r = P.offerTerms(s, 0, h, { kind: 'tribute' });
    if (!r.ok) return [`refused: ${r.text}`];
    if (due !== 60 + 4 * 40) out.push(`tribute at 40 is ${due}`);
    if (B.FACTIONS[0].gold - had !== 100 || B.FACTIONS[h].gold !== 0) out.push(`${B.FACTIONS[0].gold - had} paid at once of a purse of 100`);
    for (let i = 1; i <= 12; i++) { B.FACTIONS[h].gold += 50; s.time += 60; P.tickDues(s); }
    if (B.FACTIONS[0].gold - had !== due) out.push(`${B.FACTIONS[0].gold - had} of ${due} paid after ten minutes and more`);
    if ((s.dues || []).length) out.push('a due left over');
    return out;
  }));
  await check('a house ahead by 30 puts its terms to you, to accept, refuse or answer; a refusal rests', () => warWorld((s, { h }, B) => {
    const out = [], offers = [];
    s.hooks = new Proxy({ watching: () => null }, { get: (o, k) => (k === 'offer' ? m => offers.push(m) : k in o ? o[k] : () => {}) });
    s.strength = () => 100;
    const H = B.FACTIONS[h], d = s.dip[h], turn = () => { s.offerAt = -Infinity; D.offerFrom(s, H, d); };
    turn();
    if (offers.length) out.push(`terms before a blow was struck: ${offers[0].title}`);
    setScore(s, B, h, 0, 30);
    turn();
    const o = offers.at(-1);
    if (!o) return [...out, 'ahead by 30, it asked nothing'];
    if (o.term.kind !== 'tribute' || !o.counter || o.no !== 'Refuse' || !/Pay me/.test(o.text)) out.push(`it asked: ${o.term.kind}, "${o.text}"`);
    o.decline();
    const n = offers.length;
    turn();
    if (offers.length !== n) out.push('a refused offer was put again at once');
    const had = B.FACTIONS[h].gold;
    B.FACTIONS[0].gold = 5000;
    const r = o.accept();
    if (!r.ok || s.atWar(0, h) || B.FACTIONS[h].gold - had !== B.WAR_SCORE.tribute.base + B.WAR_SCORE.tribute.per * 30) out.push(`accepted: ${r.text}, it gained ${B.FACTIONS[h].gold - had}`);
    if (o.accept().ok) out.push('accepted twice, after the war was over');
    return out;
  }));
  await check('houses make peace between themselves by the same rule, never by a roll', () => warWorld((s, { j, k, spare }, B) => {
    const out = [];
    s.rand = () => 0;   // (the old roll would have ended it)
    s.time += 1000;
    if (P.housePeace(s, j, k) || P.housePeace(s, k, j)) return ['an even war with no battle ended'];
    const q = spare(k);
    s.strength = () => 100;
    s.takePlace(q, j);
    if (P.housePeace(s, j, k)) out.push('the house that just lost a place at even strength settled');
    B.retakeFailed(s, k, j);
    const text = P.housePeace(s, j, k);
    if (!text || s.atWar(j, k)) out.push('beaten back, it still did not settle');
    else if (!/pays|gives|returns/.test(text)) out.push(`the winner settled for nothing: ${text}`);
    return out;
  }));
}

async function scratchChecks() {
  group = 'Checks';
  const g = window.game;
  await check('a throwaway world\'s houses are never seen by a frame', async () => {
    if (!g?.world || !g.stage) return null;
    const { World } = await import('./world/world.js'), real = g.world.houses.map(h => h.name).join(), out = [];
    await withScratchHouses(async FACTIONS => {
      new World(7, {}, { size: 'small', aggression: 'normal' });
      const drawn = g.stage.renderer.info.render.frame, time = g.world.time;
      await new Promise(r => setTimeout(r, 150));   // frames come and go meanwhile
      if (g.stage.renderer.info.render.frame !== drawn) out.push('a frame was drawn with the throwaway houses in the list');
      if (g.world.time !== time) out.push('the campaign ran on with the throwaway houses in the list');
      if (!FACTIONS.length) out.push('the throwaway world left no houses');
    });
    const { FACTIONS } = await import('./world/world.js');
    if (FACTIONS.map(h => h.name).join() !== real) out.push('the real houses did not come back');
    return out;
  });
}

// The bars on screen, laid out again in a hidden frame the size of a laptop's screen (the creator's
// sister's), with the page's own styles and the same fitter (ui/fit.js). `fn` gets the frame's page.
async function atSize(w, h, fn) {
  const f = document.createElement('iframe');
  f.style.cssText = `position:fixed;left:-10000px;top:0;width:${w}px;height:${h}px;border:0;visibility:hidden`;
  document.body.append(f);
  try {
    const d = f.contentDocument, styles = [...document.querySelectorAll('link[rel=stylesheet]')].map(l => `<link rel="stylesheet" href="${l.href}">`).join('');
    d.open();
    d.write(`<!doctype html><html><head><base href="${location.href}">${styles}</head><body class="${document.body.className}">${['top', 'stock', 'build', 'orders', 'cards'].map(id => document.getElementById(id)?.outerHTML || '').join('')}</body></html>`);
    d.close();
    for (let i = 0; i < 100 && !(d.readyState === 'complete' && d.styleSheets.length >= 2); i++) await new Promise(r => setTimeout(r, 30));
    await d.fonts?.ready;
    return fn(d, f.contentWindow);
  } finally { f.remove(); }
}
async function fitChecks() {
  group = 'Laptop screens';
  const g = window.game, { fit } = await import('./ui/fit.js');
  await check("at 1366×768 and 1280×720 the clock's bar and the orders keep to one line, clear of an open build list and of the stores", async () => {
    const c = g?.world ? (g.mode === 'town' ? g.current : null) : g?.town ? g : null;
    if (!c || !document.getElementById('build') || document.body.classList.contains('readonly') || c.town?.hostile) return null;
    const out = [];
    for (const [w, h] of [[1366, 768], [1280, 720]]) await atSize(w, h, (d, win) => {
      const at = `${w}×${h}`, $ = id => d.getElementById(id), box = el => el.getBoundingClientRect();
      // the fullest the bars get: a march button with many regiments, every order, a build list open
      const march = $('march');
      if (march) { march.hidden = false; march.innerHTML = 'March out <span class="long">with 12 regiments</span><span class="short">(12)</span>'; }
      const orders = $('orders');
      if (orders) { orders.classList.add('open'); for (const b of orders.querySelectorAll('button')) b.hidden = b.dataset.c === 'counter'; }
      const stock = $('stock'), build = $('build');
      build.classList.remove('folded', 'walls-on');
      const lay = () => { fit(d, win); fit(d, win); };
      lay();
      const top = $('top');
      if (top.scrollWidth > top.clientWidth + 1) out.push(`${at}: the top bar overflows by ${top.scrollWidth - top.clientWidth} px`);
      if (orders) {
        const rows = new Set([...orders.querySelectorAll('button')].filter(b => b.getClientRects().length).map(b => Math.round(box(b).top)));
        if (rows.size > 1) out.push(`${at}: the orders bar takes ${rows.size} rows`);
        if (box(orders).right > w + 1 || box(orders).left < box(build).right - 1) out.push(`${at}: the orders bar runs from ${Math.round(box(orders).left)} to ${Math.round(box(orders).right)}, the build bar ends at ${Math.round(box(build).right)}`);
      }
      const meets = () => { const a = box(stock), b = box(build.querySelector('.flyout')); return a.bottom > b.top && a.left < b.right ? Math.round(a.bottom - b.top) : 0; };
      if (meets()) out.push(`${at}: the build list covers ${meets()} px of the stores`);
      build.classList.add('walls-on');
      lay();
      if (box(build).top < 0 || meets()) out.push(`${at}: the Walls list does not fit under the stores`);
    });
    return out;
  });
}

async function recipeIconChecks(w) {
  group = 'Recipe icons';
  const H = await import('./townhud.js'), E = await import('./economy.js');
  await check('every recipe icon reads switched off as well as on', () => scratchVillage(w, { wood: 60 }, t => {
    const host = document.getElementById('info');
    if (!host || host.getClientRects().length) return null;   // (a panel open now is the player's: leave it)
    const out = [], was = host.innerHTML;
    try {
      host.hidden = false;
      for (const [kind, B] of Object.entries(E.BUILDINGS)) {
        if (!B.recipes || B.camp) continue;
        const b = { kind, B, state: 'active', off: new Set(), level: 1, store: {} };
        host.innerHTML = Object.assign(Object.create(H.TownHud.prototype), { town: t, can: () => true, hooks: {} }).buildingHtml(b);
        // (the rows are ink on parchment, ticked or not: the box says which)
        const rows = host.querySelectorAll('.recipe');
        if (rows.length !== B.recipes.length) out.push(`${B.name}: ${rows.length} rows for ${B.recipes.length} recipes`);
        for (const row of rows) {
          const ink = i => { const [r, g, b] = getComputedStyle(i).color.match(/\d+/g).map(Number); return r + g + b < 300; };
          const faint = Number(getComputedStyle(row).opacity) < 0.75, pale = [...row.querySelectorAll('.ico')].filter(i => !ink(i));
          if (faint || pale.length || !row.querySelector('.box')) out.push(`${B.name}: a recipe switched off has ${pale.length} pale icons at opacity ${getComputedStyle(row).opacity}`);
        }
      }
    } finally { host.innerHTML = was; host.hidden = true; }
    return sample(out);
  }));
}

async function wordingChecks(w) {
  group = 'Wording';
  const W = await import('./world/world.js'), S = await import('./ui/seasonring.js');
  await check('uncarried meals are named by where they lie: a lodge is not a farm', () => scratchVillage(w, { wood: 20 }, t => {
    const lodge = putUp(t, 'hunter', true) || t.buildings.find(b => b.kind === 'hunter');
    if (!lodge) return null;
    for (const b of t.holders()) if (b !== lodge) { delete b.store.food; delete b.store.bread; }
    t.put(lodge, 'food', 30);
    return t.yardPlaces() === 'at the lodges' ? [] : [`30 meals at a hunter's lodge are "${t.yardPlaces()}"`];
  }));
  await check('a full village under attack says it is under attack', () => scratchVillage(w, { wood: 20 }, t => {
    while (t.population < t.housing) t.addVillager(20, 20);
    t.attackers.push({ regs: [] });
    const d = t.settlers();
    t.attackers.pop();
    return d.limit?.key === 'attack' ? [] : [`it says "${d.limit?.why}"`];
  }));
  await check('men walking out after a peace are no attack: no militia asked for, no alarm', () => scratchVillage(w, { wood: 20 }, t => {
    t.attackers.push({ regs: [], truce: true });
    const on = t.underAttack;
    t.attackers.pop();
    return on ? ['the village still calls itself under attack'] : [];
  }));
  await check('plural names take plural verbs', () => {
    const out = [];
    for (const [name, want] of [['Varn raiders', 'were'], ['Outlaws', 'were'], ["Sir Hugo's lances", 'were'], ['The league host', 'was'], ['House Varn', 'was']]) if (W.verb(name, 'was', 'were') !== want) out.push(`"${name} ${W.verb(name, 'was', 'were')} beaten"`);
    return out;
  });
  await check('a season herald has a drawn emblem, not a letter', () => [0, 1, 2, 3].filter(s => !/<svg[^>]*emblem/.test(S.seasonEmblem(s))).map(s => `season ${s} has none`));
}

async function levyWordChecks(w) {
  group = 'Levies and orders';
  const T = await import('./world/treasury.js'), W = await import('./world/world.js'), E = await import('./economy.js');
  await check('a barracks row says the wage it would add: nothing within the home guard, pay beyond it', () => scratchVillage(w, { wood: 20 }, t => {
    const out = [];
    for (const r of [...t.battle.regs]) if (r.side === 0) t.battle.disband(r);
    const free = T.levyWage(t, 'spear', T.HOME_GUARD, 'none'), over = T.levyWage(t, 'spear', T.HOME_GUARD + 10, 'none');
    if (free !== 0) out.push(`a levy of ${T.HOME_GUARD} in an unarmed village would add ${free}`);
    if (Math.abs(over - 10 * T.WAGES.foot) > 0.05) out.push(`ten men past the guard would add ${over}, not ${10 * T.WAGES.foot}`);
    return out;
  }));
  await check('where an order is explained, Attack or Move is named, not only the right button', async () => {
    const out = [], R = await (await fetch('./src/world/rivals.js', { cache: 'no-store' })).text();
    const H = (await import('./ui/howto.js')).howtoText();
    const texts = { 'the opening line': W.openingLine({ aggression: 'gentle' }), 'How to play': H, 'the siege help': H };
    if (/right-click them|Order your retinue at them/.test(texts['the opening line'] + R)) out.push('the outlaw words still ask for a right-click');
    if (/outlaws \(or right-click|right-click the outlaws/.test(texts['How to play'])) out.push('How to play still asks for a right-click on outlaws');
    if (/right-click your own wall|then right-click an enemy wall/i.test(texts['the siege help'])) out.push('the siege help only knows the right button');
    return out;
  });
}

// ---- running them ----

// A charter at each rank (specs/CHARTERS.md; world/charters.js).
async function charterChecks(w) {
  const C = await import('./world/charters.js'), { snapshot, loadGame } = await import('./world/save.js');
  group = 'Charters';
  await check('each rank offers exactly its three; one is taken; none is taken twice or changed; it is kept in the save and the chronicle', () => musterWorld(11, make => {
    const s = make(), out = [], asked = [];
    s.hooks = new Proxy({ watching: () => null, choice: ev => asked.push(ev) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    s.charterDue = 0;
    for (const rank of C.CHARTER_RANKS) {
      C.tickCharters(s);
      const ev = asked.at(-1), three = C.chartersAt(rank);
      if (!ev || ev.rank !== rank) { out.push(`a duke owed the ${rank} charter is offered ${ev?.rank || 'nothing'}`); return out; }
      if (three.length !== 3 || ev.choices.map(c => c.label).join() !== three.map(c => c.name).join()) out.push(`${rank} offers ${ev.choices.map(c => c.label).join(', ')}`);
      const n = asked.length; C.tickCharters(s);
      if (asked.length !== n) out.push(`the ${rank} card is put out twice at once`);
      ev.choices[0].run();
      if (C.heldBy(s, 0)[rank] !== three[0].key) out.push(`${three[0].name} was chosen but ${C.heldBy(s, 0)[rank]} is held`);
      if (C.takeCharter(s, 0, three[1].key).ok || C.heldBy(s, 0)[rank] !== three[0].key) out.push(`a second ${rank} charter was taken, or the first changed`);
      if (!s.chronicle.some(c => c.text === `You took the charter of ${three[0].as}.`)) out.push(`the chronicle has no line for ${three[0].name}`);
    }
    const n = asked.length; C.tickCharters(s);
    if (asked.length !== n) out.push('a fourth card was offered');
    const back = loadGame(JSON.parse(JSON.stringify(snapshot(s))), s.hooks);
    if (C.charterOf(back, 0).map(c => c.key).join() !== C.charterOf(s, 0).map(c => c.key).join()) out.push('a reload loses the charters');
    return out;
  }));

  await check("the next rank's three are shown greyed; a world above a rank is offered the missing ones, lowest first", () => musterWorld(11, make => {
    const s = make(), out = [], asked = [];
    s.hooks = new Proxy({ watching: () => null, choice: ev => asked.push(ev) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    s.charters = {}; s.charterDue = 0;
    const html = C.charterAhead({ ...s, rank: 'Reeve', charters: {} });
    if (!C.chartersAt('Lord').every(c => html.includes(c.name) && html.includes(c.text(c)))) out.push('a reeve does not see the lord\'s three and their words');
    if (!html.includes('next')) out.push('the next three are not greyed');
    for (const rank of C.CHARTER_RANKS) { C.tickCharters(s); const ev = asked.at(-1); if (ev?.rank !== rank) { out.push(`offered ${ev?.rank} when owed ${rank}`); break; } ev.choices[1].run(); }
    if (C.charterAhead(s).includes('class="charters next"')) out.push('a duke still sees a next three');
    return out;
  }));
  await check('a house at a rank holds a charter that fits its temper, and the scout reads it', async () => {
    const { scoutReport } = await import('./world/scout.js');
    return musterWorld(1, (make, HOUSES) => {
      const out = [];
      for (const H of HOUSES.filter(h => h.index && !h.bandit && !h.invader)) for (const rank of C.CHARTER_RANKS) {
        const c = C.charterFor(H.trait, rank), leans = C.LEAN[H.trait] || [];
        if (!c) out.push(`${H.name} (${H.trait}) has nothing to take at ${rank}`);
        else if (c.rank !== rank || !leans.includes(c.lean)) out.push(`${H.name} (${H.trait}) takes ${c.name} at ${rank}`);
      }
      const s = make(), h = HOUSES.find(x => x.index > 0 && x.alive && !x.bandit && !x.invader && s.pois.filter(p => p.owner === x.index).length);
      s.charters = {};
      // enough places for a count, then the tick
      for (const q of s.pois.filter(p => p.owner === null && p.kind !== 'camp').slice(0, 6)) q.owner = h.index;
      C.tickCharters(s);
      const held = C.charterOf(s, h.index);
      if (held.map(c => c.rank).join() !== 'Lord') out.push(`a house of count's size holds ${held.map(c => c.rank)} after one tick`);
      C.tickCharters(s);
      if (C.charterOf(s, h.index).map(c => c.rank).join() !== 'Lord,Count') out.push('it did not take its count\'s charter on the next');
      const p = s.pois.find(q => q.owner === h.index && !q.town);
      p.seen = true;
      const r = scoutReport(s, p);
      if (r && !C.charterOf(s, h.index).every(c => r.near.includes(c.as))) out.push(`the scout's report says nothing of ${h.name}'s lean: ${r.near}`);
      return out;
    });
  });
  // Each charter's number reaches its formula, for you and for a house. `give` sets one outright (the cards are checked above).
  const A = await import('./world/arriere.js'), S = await import('./world/supply.js'), CO = await import('./world/companies.js'), T = await import('./world/treasury.js'), { wallsFor } = await import('./world/places.js'), { runEconomy, housing } = await import('./world/holdings.js'), E = await import('./economy.js'), { Walls } = await import('./walls.js'), W = await import('./world/world.js');
  const N = key => C.CHARTERS[key];
  const give = (s, side, key) => { ((s.charters ??= {})[side] ??= {})[N(key).rank] = key; };
  const drop = s => { s.charters = {}; };
  // `fn(s, side, h)` with the numbers read without a charter, then with it: for you (0) and for the first house that holds land.
  const scratch = fn => musterWorld(11, (make, HOUSES) => { const s = make(), h = HOUSES.find(x => x.index > 0 && x.alive && !x.bandit && !x.invader && s.pois.some(p => p.owner === x.index)); drop(s); return fn(s, h, HOUSES); });
  const near = (a, b) => Math.abs(a - b) < 1e-6;
  const expect = (out, what, got, want) => { if (!near(got, want)) out.push(`${what}: ${Math.round(got * 100) / 100}, not ${Math.round(want * 100) / 100}`); };
  const both = (s, h, key, fn) => { for (const side of [0, h.index]) { drop(s); const before = fn(side); give(s, side, key); fn(side, before); drop(s); } };

  await check('marcher lord: the countryside sends its 10 more a place and serves 3 minutes longer', () => scratch((s, h) => {
    const out = [];
    both(s, h, 'marcher', (side, b) => {
      const now = { per: A.banPer(s, side, 'Lord'), serve: A.banServe(s, side), cost: side ? A.banCost(s, h) : A.arrierePlan(s, s.home).men };
      if (!b) return now;
      expect(out, 'men a place', now.per, b.per + N('marcher').men);
      expect(out, 'seconds served', now.serve, b.serve + N('marcher').serve);
      if (!(now.cost > b.cost)) out.push(`${side ? "a house's call" : 'your call'} is no larger (${b.cost} then ${now.cost})`);
    });
    return out;
  }));
  await check('steward of the roads: a second wagon out of a village, and wagons and haulers a fifth faster', () => scratch((s, h) => {
    const out = [], f = N('roads').faster, [a, b] = s.held;
    both(s, h, 'roads', (side, before) => {
      const now = { out: S.outFrom(s, side), pace: S.wagonPace(s, side) };
      if (!before) return now;
      expect(out, 'wagons out of a village', now.out, before.out + 1);
      expect(out, 'wagon pace', now.pace, 1 + f);
    });
    const t = S.runTime(s, a, b); give(s, 0, 'roads');
    expect(out, 'a run takes', S.runTime(s, a, b), t / (1 + f));
    // a wagon on the road covers a fifth more ground in the same second
    const step = () => { const c = s.spawnArmy(0, [], a, 'Check cart', 'wagon'); c.wagon = { to: b, from: a, food: 0 }; const x = c.x, z = c.z; S.moveWagon(s, c, 1); const d = Math.hypot(c.x - x, c.z - z); s.removeArmy(c); return d; };
    const fast = step(); drop(s); expect(out, 'ground in a second', fast, step() * (1 + f));
    return scratchVillage(w, {}, t2 => {
      const slow = t2.haulPace({ job: null }); t2.charter = key => (key === 'roads' ? N('roads') : null);
      expect(out, "a hauler's step", t2.haulPace({ job: null }), slow * (1 + f));
      return out;
    });
  }));
  await check('castellan: walls, towers, gates and keep levels cost 30% less; masons come free', () => scratch(async (s, h) => {
    const out = [], cut = N('castellan').cut, walls = new Walls(() => 0), plan = { len: 10 };
    const full = walls.lineCost(plan, 'stone');
    walls.discount = () => cut;
    const less = walls.lineCost(plan, 'stone');
    for (const [g, n] of Object.entries(full)) expect(out, `a stretch of stone, ${g}`, less[g], Math.max(1, Math.ceil(n * (1 - cut) - 1e-9)));
    await scratchVillage(w, {}, t => {
      t.time = 100; t.masonsUntil = 0; t.keepBought = 0; t.keepLevel = 0;
      t.charter = () => null;   // (whatever you hold already)
      const K = E.KEEP_RAISE[0], was = t.masonsPrice();
      t.charter = key => (key === 'castellan' ? N('castellan') : null);
      const c = t.keepRaiseCheck();
      expect(out, "masons' price before", was, E.MASONS.gold);
      expect(out, "masons' price", t.masonsPrice(), 0);
      if (c.K) expect(out, "a keep level's gold", c.K.gold, Math.round(K.gold * (1 - cut)));
      else out.push('no keep level to price');
      t.walls = null;
      expect(out, "the village's own walls", t.battle.walls.lineCost(plan, 'stone').stone, less.stone);
    });
    return out;
  }));
  await check('lord of the tourney: drill and hall fees a third less, drilled and elite men a quarter less pay', () => scratch(async (s, h) => {
    const out = [], R = N('tourney');
    await scratchVillage(w, {}, t => {
      t.charter = () => null;   // (the campaign may hold the charter already: measured without it first)
      const maa = E.ELITE.maa, fee = t.trainFee(maa);
      t.charter = key => (key === 'tourney' ? R : null);
      expect(out, "a man-at-arms's fee before", fee, maa.fee);
      expect(out, "a man-at-arms's fee", t.trainFee(maa), Math.round(maa.fee * (1 - R.fees)));
      expect(out, "a man-at-arms's pay", t.trainPay(maa), Math.round(maa.pay * (1 - R.pay) * 100) / 100);
    });
    for (const side of [0, h.index]) {
      drop(s);
      const p = s.pois.find(q => q.owner === side && !q.town) || s.pois.find(q => q.owner === side);
      if (p.town) continue;
      p.garrison = [{ ...W.unit('maa', 20, 'Check elite'), elite: true }];
      const pay = () => T.wagesOf(s, side).elite, b = pay();
      give(s, side, 'tourney');
      expect(out, `${side ? 'a house' : 'your'} elite wage bill`, pay(), b * (1 - R.pay));
    }
    return out;
  }));
  await check('merchant prince: markets and caravans earn 30% more; a company costs a quarter less', () => scratch((s, h) => {
    const out = [], R = N('merchant'), c = { key: 'sellsword', size: 40, men: 40 };
    both(s, h, 'merchant', (side, b) => {
      const now = CO.priceFor(s, side, c);
      if (b === undefined) return now;
      expect(out, "a company's price", now, Math.round(b * (1 - R.hire)));
    });
    // a market's sales, at a house's place (yours: Town, below)
    const sale = m => { const p = { id: 'checks-mart', owner: h.index, kind: 'market', eco: { pop: 40, level: 2, focus: 'trade', wealth: 1, buildings: { market: 1 }, stock: { wood: 5000, stone: 5000, food: 5000, planks: 5000 }, gold: 0, buildCd: 1e9, grown: 0, arms: 0 } }; return runEconomy(p, 10, { markets: m }); };
    const b = sale(0), m = sale(R.markets);
    if (!(b > 0)) out.push('a check market sold nothing'); else expect(out, "a house's market in ten seconds", m, b * (1 + R.markets));
    // a caravan arriving
    const [from, to] = s.held;
    const gold = () => { to.glut = {}; const cart = s.spawnArmy(0, [], to, 'Check caravan', 'wagon'); cart.wagon = { gold: 100, to, from, trade: true }; const had = W.FACTIONS[0].gold; S.moveWagon(s, cart, 0.1); return W.FACTIONS[0].gold - had; };
    drop(s); const was = gold(); give(s, 0, 'merchant');
    const is = gold();
    if (!(is > was)) out.push(`a caravan paid ${is} gold, not more than ${was}`);
    return out;
  }));
  await check('warden of the roads: villages 5 happier, newcomers a fifth faster', () => scratch(async (s, h) => {
    const out = [], R = N('warden');
    await scratchVillage(w, { food: 2000, wood: 200 }, t => {
      t.hungry = false; t.mood = 60;
      for (let i = 0; i < 4; i++) putUp(t, 'house', true);
      const b = t.settlers().rate;
      t.charter = key => (key === 'warden' ? R : null);
      if (!(b > 0)) out.push('a check village draws nobody to begin with'); else expect(out, 'newcomers a minute', t.settlers().rate, b * (1 + R.settle));
    });
    const p = s.pois.find(q => q.owner === 0 && q.town);
    if (p) {
      const mood = () => (p.town.moodHooks || []).reduce((n, f) => n + (f()[1] === 'a warden of the roads' ? f()[0] : 0), 0);
      const before = mood(); give(s, 0, 'warden');
      expect(out, "your village's mood", mood() - before, R.mood);
    }
    return out;
  }));
  await check('warden of the roads: no outlaw hideout springs up within sight of your places', () => scratch(async s => {
    const out = [], O = await import('./world/outlaws.js'), p = s.pois.find(q => q.owner === 0);
    for (const q of s.pois.filter(q => q.owner === 0)) { if (q.town) q.town.garrison = () => []; else q.garrison = []; }
    const near = { x: p.x + 200, z: p.z }, far = { x: p.x + 3000, z: p.z };
    drop(s);
    if (C.wardenWatches(s, 0, near)) out.push('it watches without the charter');
    give(s, 0, 'warden');
    if (!C.wardenWatches(s, 0, near) || C.wardenWatches(s, 0, far)) out.push('its places do not watch a spot in their sight, or watch one far off');
    for (let i = 0; i < 40; i++) {
      const q = O.findSpot(s);
      if (q && C.wardenWatches(s, 0, q)) { out.push(`a hideout could spring up at ${Math.round(q.x)},${Math.round(q.z)}, in sight of a warden's place`); break; }
    }
    return out;
  }));
  await check('kingmaker: every house thinks 10 better of you; vassals send a quarter more men', () => scratch(async s => {
    const out = [], R = N('kingmaker'), O = await import('./world/opinion.js');
    const hs = Object.keys(s.dip || {}).map(Number).filter(i => i > 0 && W.FACTIONS[i]?.alive && !W.FACTIONS[i].bandit && !W.FACTIONS[i].invader);
    const read = () => { O.stale(s); return hs.map(i => unclipped(O, s, lordRec(s, i), s.houses[0].lordPid)); };
    drop(s); const b = read(); give(s, 0, 'kingmaker'); const a = read();
    if (!hs.length) out.push('no house to ask');
    hs.forEach((i, k) => expect(out, `${W.FACTIONS[i].short}'s opinion of you`, a[k] - b[k], R.opinion));
    const v = { levy: 0 };
    drop(s); const share = s.vassalShare(v); give(s, 0, 'kingmaker');
    expect(out, "a vassal's share", s.vassalShare(v), Math.min(0.9, share * (1 + R.vassals)));
    return out;
  }));
  await check('iron duke: armies hold 200 more; siege engines cost 40% less', () => scratch(async (s, h) => {
    const out = [], R = N('iron');
    both(s, h, 'iron', (side, b) => {
      const now = W.armyCapOf(s, side, 'Duke');
      if (b === undefined) return now;
      expect(out, 'army cap', now, b + R.cap);
    });
    drop(s); const cap = s.armyCap; give(s, 0, 'iron');
    expect(out, 'your army cap', s.armyCap, cap + R.cap);
    await scratchVillage(w, {}, t => {
      const e = E.ENGINES.trebuchet, full = t.engineCost(e);
      t.charter = key => (key === 'iron' ? R : null);
      for (const [g, n] of Object.entries(full)) expect(out, `a trebuchet's ${g}`, t.engineCost(e)[g], Math.max(1, Math.ceil(n * (1 - R.engines) - 1e-9)));
    });
    return out;
  }));
  await check('builder of cities: every building in your seat works a level higher, and its homes hold a quarter more', () => scratch(async (s, h) => {
    const out = [], R = N('cities');
    await scratchVillage(w, { wood: 200 }, t => {
      const farm = putUp(t, 'farm', true), house = putUp(t, 'house', true);
      if (!farm || !house) { out.push('no room for a farm and a house'); return; }
      const jobs = t.jobs(farm), speed = t.speed(farm), homes = t.housing;
      const built = t.buildings.filter(b => b.state === 'active' && b.B.housing).reduce((n, b) => n + b.B.housing + 3 * ((b.level || 1) - 1), 0);
      t.charter = key => (key === 'cities' ? R : null);
      t.isSeat = () => false;
      expect(out, 'a farm away from the seat', t.jobs(farm), jobs);
      t.isSeat = () => true;
      expect(out, "the seat's farm's places", t.jobs(farm), jobs * 2);
      expect(out, "the seat's farm's speed", t.speed(farm), E.SPEED[2] / E.SPEED[1] * speed);
      expect(out, "the seat's homes", t.housing, homes - built + Math.round(built * (1 + R.homes)));
    });
    const eco = { pop: 40, buildings: { house: 8 } };
    expect(out, "a house's seat's homes", housing({ ...eco, homes: R.homes }), housing(eco) + 8 * 6 * R.homes);
    return out;
  }));
}

// ---- specs/DELIGHT.md ----

async function delightNameChecks() {
  const N = await import('./world/names.js'), E = await import('./economy.js'), { mergeInto, takeUnits, headcount } = await import('./world/world.js'),
    { snapshot, loadGame } = await import('./world/save.js'), B = await import('./world/ban.js');
  group = 'Delight and chores';
  await check('a regiment is named after its third battle and keeps the name through an army, a garrison, a split, the ban, a save and a stand-down raised again; no two share one', () => musterWorld(2, make => {
    const s = make(), out = [], [home, other] = s.held, t = home.town;
    const spears = (n, battles) => ({ key: 'spear', count: n, name: 'Levy spearmen', levy: 'spear', battles, xp: battles });
    const [r, twin] = t.addTroops([spears(20, 2), spears(20, 2)], 0);
    N.earnNames(s);
    if (r.called || twin.called) out.push('named after two battles');
    r.battles = twin.battles = 3;
    const fresh = N.earnNames(s);
    if (!r.called || r.name !== r.called) return [`not named after its third battle (${r.name})`];
    const name = r.name;
    if (!name.includes(N.placeWord(home.name))) out.push(`${name} does not say it was raised at ${home.name}`);
    if (twin.name === name) out.push(`two regiments are both ${name}`);
    if (fresh.length !== 2 || !s.chronicle.some(e => e.text === `${name} earned their name at ${home.name}.`)) out.push('the naming is not in the chronicle');
    // out as an army, and into a garrison that already has plain spearmen
    const a = s.muster(home, [r]);
    if (a?.units[0].called !== name || a.units[0].name !== name) out.push('the army does not carry the name');
    other.garrison = [{ key: 'spear', count: 30, name: 'Spearmen', xp: 0 }];
    mergeInto(other.garrison, a.units);
    s.removeArmy(a);
    const held = other.garrison.filter(u => u.called === name);
    if (held.length !== 1 || held[0].count !== 20) out.push(`in the garrison the name is on ${held.length} companies of ${held.map(u => u.count)}`);
    // a slice of the garrison: one part keeps the name, the larger
    const part = takeUnits(other.garrison, E.power(other.garrison) * 0.7);
    const both = [...part, ...other.garrison].filter(u => u.called === name);
    if (both.length !== 1 || !part.includes(both[0])) out.push(`split seven to three, ${both.length} parts bear the name`);
    mergeInto(other.garrison, part);
    // the ban's roster keeps it
    other.ban = undefined;
    B.returnToRoster(s, { key: 'spear', count: 10, name: 'The Check Spears', called: 'The Check Spears', plain: 'Spears', born: 'Check', armour: 'none', shield: true, home: other.id });
    const went = B.takeRoster(other, 10, s.time + 60);
    if (went[0]?.called !== 'The Check Spears' || went[0].name !== 'The Check Spears') out.push('the ban\'s roster dropped the name');
    // save and load
    const s2 = loadGame(JSON.parse(JSON.stringify(snapshot(s))), s.hooks);
    if (!s2.pois[s.pois.indexOf(other)].garrison.some(u => u.called === name)) out.push('a save and reload lost the name in a garrison');
    if (!s2.namesGiven.includes(name)) out.push('a save and reload forgot the names given');
    const loaded = s2.home.town.battle.regs.find(x => x.side === 0 && !x.gone && x.called === twin.called);
    if (!loaded) out.push('a save and reload lost the name in a village');
    // stood down, the village remembers; raised again with its old men, it takes the name up
    // (loading a save puts its own houses in the list: the rest is played on in the loaded world)
    const there = s2.pois[s.pois.indexOf(other)], t2 = s2.home.town;
    const u = there.garrison.splice(there.garrison.findIndex(x => x.called === name), 1)[0];
    const [back] = t2.addTroops([{ ...u, levy: 'spear' }], 0);   // (a place's garrison does not keep who was a levy)
    t2.disband(back, true);
    if (!t2.oldNames?.some(o => o.name === name)) return [...out, 'stood down, its village forgot the name'];
    const kept = loadGame(JSON.parse(JSON.stringify(snapshot(s2))), s.hooks).home.town;
    if (!kept.oldNames?.some(o => o.name === name) || kept.villagers.filter(v => v.of === name).length !== u.count) out.push('a save forgot who had served in it');
    const barracks = putUp(kept, 'barracks', true);
    if (!barracks) return [...out, 'no room for a barracks: not checked'];
    for (const [g, n] of Object.entries(E.KITS.spear.kit)) kept.put(barracks, g, n * 80);
    for (let i = 0; i < 30; i++) kept.addVillager(0, 18);
    const old = kept.villagers.filter(v => v.of === name);
    for (const v of old.slice(0, 11)) v.of = undefined;   // more than half its men are gone
    const without = kept.raise('spear', barracks);
    if (without.ok && without.reg.called) out.push('under half its men took up the name');
    if (without.ok) kept.disband(without.reg, true);
    for (const v of old) v.of = name;
    const again = kept.raise('spear', barracks);
    if (!again.ok) out.push(`could not raise it again: ${again.reason}`);
    else if (again.reg.name !== name) out.push(`raised again with its old men it is ${again.reg.name}`);
    return out;
  }));
  await check('no two regiments in this world bear one name', () => {
    const w = window.game?.world;
    if (!w?.pois) return null;
    const seen = new Map();
    for (const x of N.regiments(w)) if (x.u.called) seen.set(x.u.called, (seen.get(x.u.called) || 0) + 1);
    return [...seen].filter(([, n]) => n > 1).map(([name, n]) => `${n} regiments are ${name}`);
  });
}

async function delightChoreChecks() {
  const C = await import('./world/chores.js'), V = await import('./world/events.js'), { alerts } = await import('./world/alerts.js'), { FACTIONS: HOUSES } = await import('./world/world.js');
  group = 'Delight and chores';
  await check('from Count your steward answers a small event away from your seat and logs it; at the seat, with the switch on, below Count or when dear it comes to you', () => musterWorld(5, make => {
    const s = make(), out = [], asked = [];
    s.hooks = new Proxy({ watching: () => null, choice: ev => asked.push(ev) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    if (!C.atLeast(s, 'Count')) return [`a lord of six places is a ${s.rank}`];
    const you = s.houses[0], p = s.held[1];
    p.kind = 'mine';
    p.eco = { ...p.eco, pop: 30, stock: { ...p.eco?.stock, wood: 200 } };
    you.gold = 2000;
    const got = V.fire(s, 'collapse', p);
    if (asked.length) out.push('a fall in an outlying mine was put to you');
    if (!got.steward?.startsWith(`Your steward had the miners at ${p.name} dug out: 40 wood`)) out.push(`the steward's line is "${got.steward}"`);
    if (p.eco.stock.wood !== 160) out.push(`digging them out left ${p.eco.stock.wood} wood of 200`);
    if (!s.chronicle.some(e => e.text === got.steward) || !s.logs.some(([t]) => t === got.steward)) out.push('it is not in the log and the chronicle');
    const fever = V.fire(s, 'fever', { ...p, town: { population: 30 }, name: p.name });
    if (!fever.steward || you.gold !== 1930) out.push(`a fever cost ${2000 - you.gold} gold, not 70`);
    const comes = (what, q) => { const n = asked.length; V.fire(s, 'collapse', q); if (asked.length !== n + 1) out.push(`${what}, it did not come to you`); };
    comes('at your seat', s.home);
    s.options.askVillage = true;
    comes('with the switch on', p);
    s.options.askVillage = false;
    you.gold = 100;
    comes('with a purse of 100 gold (dear)', p);
    you.gold = 2000;
    for (const q of s.held.slice(2)) q.owner = null;
    if (s.rank === 'Count') out.push('could not make a lord of it: not checked');
    else comes('as a lord', p);
    // everything the table calls small stays inside the village
    for (const id of Object.keys(C.CHORES.events)) if (['knight', 'bandits', 'toll', 'pilgrims', 'tournament', 'scheme', 'quarrel'].includes(id)) out.push(`${id} is listed as small`);
    return out;
  }));
  await check('from Count the governor\'s idle hands leave Needs you, and a Duke\'s list never has an idle-hands line for a governed village', () => musterWorld(11, make => {
    const s = make(), out = [], t = s.home.town;
    t.jobsOutlook = () => ({ idle: 9, open: 0, text: '9 of 20 without work: build a farm' });
    const has = () => alerts(s).some(a => a.text.includes('without work'));
    const mine = s.held.slice(1);
    const rankWith = n => { mine.forEach((q, i) => { q.owner = i < n - 1 ? 0 : null; }); return s.rank; };
    for (const [n, governed, want] of [[3, true, true], [6, true, false], [6, false, true], [12, true, false], [12, false, false]]) {
      const rank = rankWith(n);
      t.governor = governed;
      if (has() !== want) out.push(`a ${rank.toLowerCase()} with ${governed ? 'a governed' : 'an ungoverned'} village ${want ? 'is not told' : 'is told'} of idle hands`);
    }
    if (s.rank !== 'Duke' && s.rank !== 'Count') out.push(`with twelve places it is a ${s.rank}: not a Duke`);
    return out;
  }));
}

async function delightYearChecks() {
  const Y = await import('./world/yearpage.js'), { snapshot, loadGame } = await import('./world/save.js'), { headcount } = await import('./world/world.js');
  group = 'Delight and chores';
  await check('as winter begins the year is written as one page whose numbers match the chronicle and the world; the tick box stops the card and not the page', () => musterWorld(3, make => {
    const s = make(), out = [], offered = [];
    s.hooks = new Proxy({ watching: () => null, yearPage: p => offered.push(p) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    const you = s.houses[0], lostPlace = s.held[3], newPlace = s.pois.find(q => q.owner === null && q.kind !== 'camp' && q.kind !== 'crown');
    s.time = 10; you.gold = 300; s.seasonStep();
    const then = { people: Y.peopleOf(s), gold: 300 };
    s.takePlace(newPlace, 0);
    s.takePlace(lostPlace, 1);
    s.chron('Captain Check beat the outlaws near Checkford.', { battle: true, fallen: 7 });
    s.chron('Checkford was held against the outlaws.', { battle: true, fallen: 2 });
    s.chron('The Check Spears earned their name at Checkford.', { named: 'The Check Spears' });
    you.gold = 900; s.time = 600; s.seasonStep(); s.time = 910; s.seasonStep();
    const page = offered[0], entry = s.chronicle.at(-1);
    if (!page) return ['winter began and no page was offered'];
    if (!entry.page || entry.page.title !== 'The first year') out.push('the page is not in the chronicle as the first year');
    if (page.won.join() !== newPlace.name || page.lost.join() !== lostPlace.name) out.push(`won ${page.won.join()} and lost ${page.lost.join()}, not ${newPlace.name} and ${lostPlace.name}`);
    if (page.battles !== 2 || page.fallen !== 9) out.push(`${page.battles} battles and ${page.fallen} dead, not 2 and 9`);
    if (page.then.people !== then.people || page.then.gold !== then.gold || page.now.gold !== 900 || page.now.people !== Y.peopleOf(s)) out.push(`people and gold read ${JSON.stringify([page.then, page.now])}`);
    if (page.named.join() !== 'The Check Spears') out.push('the regiment named is missing');
    const text = Y.pageHtml(entry.page);
    for (const want of [newPlace.name, lostPlace.name, 'Captain Check', '9 of yours fell', '300 gold then, 900 now', 'minutes']) if (!text.includes(want)) out.push(`the page does not say "${want}"`);
    // next winter, ticked off: the page is written and not offered, and counts from this winter
    s.options.noYearPage = true;
    const n = s.chronicle.filter(e => e.page).length;
    s.time = 1500; s.seasonStep(); s.time = 2110; s.seasonStep();
    const second = s.chronicle.filter(e => e.page);
    if (offered.length !== 1) out.push('ticked off, the card still came');
    if (second.length !== n + 1) out.push('ticked off, the page was not written');
    else if (!Y.pageHtml(second.at(-1).page).includes('900 gold then') || !Y.pageHtml(second.at(-1).page).includes('None of yours fell')) out.push('the second page does not count from the first winter');
    const back = loadGame(JSON.parse(JSON.stringify(snapshot(s))), s.hooks);
    if (back.yearStart?.at !== s.yearStart.at || !back.options.noYearPage || back.chronicle.filter(e => e.page).length !== second.length) out.push('a save and reload lost the year, the tick or the pages');
    return out;
  }));
}

async function delightHomeChecks() {
  const H = await import('./world/homecoming.js');
  group = 'Delight and chores';
  // (the column walked up to where the village turns out)
  const drawNear = t => { for (const r of t.homecoming?.regs || []) for (const m of r.soldiers) { m.x = 0; m.z = 0; } t.welcomeStep(); };
  await check('men who have won come home to a village that turns out once; a beaten army gets none; nobody under arms, sheltering, carrying food or in the fields joins the line', () => musterWorld(2, make => {
    const s = make(), out = [], t = s.home.town, bells = [];
    s.hooks = new Proxy({ watching: () => null, sound: n => bells.push(n) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    for (let i = 0; i < 24; i++) t.addVillager(Math.sin(i) * 18, Math.cos(i) * 18);
    const [a, b, c, d] = t.villagers.filter(v => v.state !== 'soldier');
    a.state = 'shelter'; b.load = { g: 'food', n: 3 }; c.state = 'flee';
    d.state = 'work'; d.job = { B: { gather: { node: 'field' } }, x: 0, z: 0 };
    const march = (units, p = s.home) => { const x = s.spawnArmy(0, units, p, 'Check army'); s.enterTown(x, p, p); drawNear(p.town); return x; };
    const men = glory => [{ key: 'spear', count: 20, name: 'Spears', ...(glory ? { glory } : {}) }];
    s.time = 100;
    march(men(0));
    if (bells.length) out.push('an army that had won nothing was welcomed');
    const lost = men(50);
    H.beaten(lost);
    march(lost);
    if (bells.length) out.push('a beaten army was welcomed');
    s.home.since = 60;
    march(men(50));
    if (bells.length) out.push('a place taken after the victory welcomed them as home');
    s.home.since = 0;
    const idle = t.villagers.length;
    const far = s.spawnArmy(0, men(80), s.home, 'Check army');
    s.enterTown(far, s.home, s.home);
    t.welcomeStep();
    if (bells.length || !t.homecoming) out.push('the village turned out before the column drew near');
    drawNear(t);
    const lined = t.villagers.filter(v => v.cheer);
    if (bells.join() !== 'bells') out.push(`the bells rang ${bells.length} times`);
    if (!s.logs.some(([text]) => text === `${s.home.name} turns out: the men are home.`)) out.push('nothing in the log');
    if (lined.length < 5) out.push(`only ${lined.length} of ${idle} villagers made for the road`);
    if ([a, b, c, d].some(v => v.cheer) || lined.some(v => v.state === 'soldier')) out.push('someone sheltering, fleeing, carrying food, in the fields or under arms joined the line');
    if (t.battle.regs.some(r => r.glory === 80)) out.push('the men still carry the victory after bringing it home');
    t.mood = 50;
    const why = (t.moodHooks || []).map(f => f()).find(([, text]) => text === 'the men are home');
    if (why?.[0] !== H.HOMECOMING.lift) out.push('the village\'s mood is not lifted');
    march(t.takeTroops(t.garrison().slice(-1)));
    if (bells.length !== 1) out.push('the same march was welcomed twice');
    // their work waits: after fifteen seconds, or at once under attack, they are back to it
    const one = lined[0];
    t.time += H.HOMECOMING.secs + 1;
    t.updateVillager(one, 0.1);
    if (one.cheer) out.push('a villager still lines the road after the time is up');
    return out;
  }));
}

// The run log (world/runlog.js). Storage here is a stand-in: neither slot in the browser is read or written.
async function runLogChecks(w) {
  const R = await import('./world/runlog.js'), { FACTIONS } = await import('./world/world.js');
  const { snapshot, loadGame } = await import('./world/save.js'), { houseFigures } = await import('./world/diplomacy.js');
  const { yourMen, living, powerOf } = await import('./world/vassals.js');
  group = 'Run log';
  const stand = (room = Infinity) => {
    const m = new Map();
    return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { if (String(v).length > room) throw new Error('full'); m.set(k, String(v)); }, removeItem: k => m.delete(k) };
  };
  const quiet = () => new Proxy({ watching: () => null }, { get: (o, k) => (k in o ? o[k] : () => {}) });
  const copy = (from, test = from.options.test) => { const d = JSON.parse(JSON.stringify(snapshot(from))); d.world.options.test = test; return loadGame(d, quiet()); };
  const rows = (store, key) => JSON.parse(store.getItem(key) || 'null');
  // two snapshots on a copy of this campaign, five minutes apart, written
  const twice = (s, store) => { const log = R.openRunLog(s, { storage: store }); s.time += R.RUNLOG.settle; log.tick(); s.time += R.RUNLOG.every * 60; log.tick(); log.flush(); return log; };
  const snap = R.snapshotRun(w, { battles: [], taken: [], wars: [], fell: [] });

  await check('a house\'s figures are what its panel reckons, and yours what the Realm screen counts', () => {
    const out = [];
    for (const h of FACTIONS.slice(1, w.bandits)) {
      const s = snap.sides[h.index], f = houseFigures(w, h);
      if (s.places !== f.places || s.gold !== f.gold) out.push(`${h.name}: the log says ${s.places} places and ${s.gold} gold, its panel ${f.places} and ${f.gold}`);
      if (s.strength !== Math.round(w.strength(h.index))) out.push(`${h.name}: strength ${s.strength}, not ${Math.round(w.strength(h.index))}`);
    }
    const you = snap.sides[0], men = yourMen(w) + living(w).reduce((n, v) => n + powerOf(w, v).men, 0);
    const people = Math.round(w.pois.filter(p => p.owner === 0).reduce((n, p) => n + (p.town ? p.town.population : p.eco?.pop || 0), 0));
    if (you.soldiers.total !== men) out.push(`your soldiers: ${you.soldiers.total}, the Realm screen says ${men}`);
    if (you.people !== people) out.push(`your people: ${you.people}, the Realm screen says ${people}`);
    if (you.gold !== Math.floor(FACTIONS[0].gold)) out.push(`your gold: ${you.gold}, not ${Math.floor(FACTIONS[0].gold)}`);
    if (snap.places.length !== you.places) out.push(`${snap.places.length} place lines for ${you.places} places`);
    return out;
  });
  await check('you and every great house have the same fields', () => {
    const shape = s => JSON.stringify([Object.keys(s), Object.keys(s.flows), Object.keys(s.stores), Object.keys(s.soldiers.garrison), Object.keys(s.soldiers.field)]);
    const out = snap.sides.filter(s => shape(s) !== shape(snap.sides[0])).map(s => `${s.name} differs from you`);
    if (snap.sides.length !== w.bandits) out.push(`${snap.sides.length} sides for ${w.bandits}`);
    return out;
  });
  await check('a save and reload keeps the log and the news since its last snapshot; an earlier save drops what came later', () => withScratchHouses(() => {
    const out = [], store = stand(), s = copy(w), early = JSON.stringify(snapshot(s));
    const log = twice(s, store);
    s.note('fell', { house: 'checked' });
    const back = copy(s), again = R.openRunLog(back, { storage: store });
    if (log.count !== 2 || again.count !== 2) out.push(`${log.count} snapshots written, ${again.count} after the reload`);
    if (back.runNews?.fell?.[0]?.house !== 'checked') out.push('the news since the last snapshot was lost');
    const rewound = R.openRunLog(loadGame(JSON.parse(early), quiet()), { storage: store });
    if (rewound.count !== 0) out.push(`an earlier save keeps ${rewound.count} snapshots from its future`);
    return out;
  }));
  await check('a new campaign starts an empty log, and the old one stays until the new one is written', () => withScratchHouses(() => {
    const out = [], store = stand(), s = copy(w), log = twice(s, store), old = store.getItem(log.key);
    // (loading a world puts its houses in the one global list, so every copy here is made from this one saved text)
    const saved = JSON.stringify(snapshot(s));
    const begun = () => { const x = loadGame(JSON.parse(saved), quiet()); delete x.campaignId; delete x.runNews; x.time = 0; return x; };
    const next = begun(), fresh = R.openRunLog(next, { storage: store });
    if (fresh.count) out.push(`it starts with ${fresh.count} snapshots`);
    if (!next.campaignId || JSON.parse(fresh.text()).head.id !== next.campaignId) out.push('a campaign just begun is logged with no id of its own');
    next.time = R.RUNLOG.settle;
    fresh.tick();
    if (store.getItem(log.key) !== old) out.push('opening a new campaign wrote over the old log before it was saved');
    fresh.flush();
    const kept = rows(store, fresh.key);
    if (kept?.head.id !== next.campaignId || kept.snapshots.length !== 1) out.push('saved, the slot does not hold just the new log');
    const empty = stand(), alone = R.openRunLog(begun(), { storage: empty });
    if (alone.count || empty.getItem(alone.key) !== null) out.push('an empty slot does not start empty');
    return out;
  }));
  await check('a test world\'s log never touches the campaign\'s', () => withScratchHouses(() => {
    const out = [], store = stand();
    store.setItem(R.RUNLOG.keys.campaign, 'the creator\'s');
    const log = twice(copy(w, 'count'), store);
    if (log.key !== R.RUNLOG.keys.test || rows(store, log.key)?.snapshots.length !== 2) out.push(`written to ${log.key}`);
    if (store.getItem(R.RUNLOG.keys.campaign) !== 'the creator\'s') out.push('the campaign\'s log was changed');
    return out;
  }));
  await check('out of room the oldest snapshots go and the first is kept; unticked, nothing is logged', () => withScratchHouses(() => {
    const out = [], s = copy(w), one = JSON.stringify(R.snapshotRun(s)).length, store = stand(one * 3.5), warn = console.warn;
    const log = R.openRunLog(s, { storage: store });
    s.time += R.RUNLOG.settle;
    const first = Math.round(s.time);
    console.warn = () => {};
    let last = 0;
    try { for (let i = 0; i < 6; i++) { if (log.tick()) last = Math.round(s.time); log.flush(); s.time += R.RUNLOG.every * 60; } } finally { console.warn = warn; }
    const kept = rows(store, log.key)?.snapshots || [];
    if (kept.length < 2 || kept.length > 3 || kept[0].t !== first || kept.at(-1).t !== last) out.push(`kept ${kept.map(k => k.t)} (the first was ${first}, the last ${last})`);
    R.setLogOn(false, store);
    const n = log.count;
    s.time += R.RUNLOG.every * 60;
    log.tick();
    s.note('fell', { house: 'checked' });
    if (log.count !== n || s.runNews) out.push('unticked, it still logs');
    return out;
  }));
  await check('the game menu has the tick box and the Download button, and the file is named by date and minute', () => {
    const M = window.gameMenu, out = [];
    if (!M?.host.runLog) return null;
    const was = M.isOpen;
    M.open();
    document.getElementById('gm-load')?.click();
    if (!document.getElementById('gm-runlog') || !document.getElementById('gm-runlog-file')) out.push('not under Load in the menu');
    else if (document.getElementById('gm-runlog').checked !== R.logOn()) out.push('the tick box does not show the choice');
    if (!was) M.close();
    const name = R.openRunLog(w, { storage: stand() }).fileName(new Date(2026, 10, 28, 23, 30));
    if (name !== `hearth-run-2026-11-28-${Math.floor(w.time / 60)}min.json`) out.push(`the file is named ${name}`);
    return out;
  });
  await check('captures, wars, fights and falls since the last snapshot are in the next one', () => withScratchHouses(() => {
    const out = [], s = copy(w), h = FACTIONS.slice(1, s.bandits).find(f => f.alive && s.pois.some(p => p.owner === f.index));
    if (!h) return null;
    const store = stand(), log = R.openRunLog(s, { storage: store });
    s.time += R.RUNLOG.settle;
    log.tick();
    const other = FACTIONS.slice(1, s.bandits).find(f => f.alive && f !== h);
    s.makePeace(h.index, other.index);
    s.forced = true;   // (a world's two houses may be friends or joined by marriage by now: this war is declared regardless)
    s.declareWar(h.index, other.index, true);
    const a = s.spawnArmy(h.index, [{ key: 'spear', count: 40, name: 'Check spears' }], s.pois[0], 'Check host');
    const e = s.spawnArmy(other.index, [{ key: 'spear', count: 10, name: 'Check spears' }], s.pois[0], 'Check band');
    s.clash(a, e);
    const lost = s.pois.filter(p => p.owner === other.index);
    for (const p of lost) { p.town = null; s.takePlace(p, h.index); }
    s.checkBroken(other.index);
    s.makePeace(h.index, other.index);
    s.time += R.RUNLOG.every * 60;
    log.tick();
    log.flush();
    const [, second] = rows(store, log.key).snapshots, N = second.since;
    if (!N.battles.some(b => b.attackers === 40 && b.defenders === 10 && b.by === h.id && b.on === other.id && b.won)) out.push(`the fight: ${JSON.stringify(N.battles.slice(-2))}`);
    if (N.taken.filter(t => t.from === other.id && t.to === h.id).length !== lost.length) out.push(`${lost.length} places changed hands, ${N.taken.length} noted`);
    if (!N.wars.some(x => x.what === 'declared' && x.by === h.id && x.on === other.id)) out.push('the declaration is missing');
    if (!N.fell.some(f => f.house === other.id)) out.push('the fall is missing');
    if (second.sides[other.index].alive) out.push('the fallen house is still logged alive');
    return out;
  }));
}

// One run at a time, and a live campaign as it was afterwards (QC, 2026-11-28: a run revealed a place, so a house
// counted as met and the envoy never came, and it left raiders in the news and dead test regiments). While it
// runs the campaign stands still (campaign.js frame and worldLog wait on window.checking).
let running = false;
export async function checks(options = {}) {
  if (running) { console.warn('checks() is already running: wait for it to finish'); return null; }
  running = true;
  let restore = () => {};
  try {
    const w = window.game?.world?.pois ? window.game.world : null;
    let before = null;
    if (w) { window.checking = true; restore = await keepCampaign(w); before = await asSaved(w); }
    const summary = await runChecks(options);
    // (and the campaign saves as it did before the run: a check that changed the live world, or swapped the houses
    // under it, is caught here, after everything has been put back)
    if (w) {
      restore(); restore = () => {};
      const diff = savedDiff(before, await asSaved(w));
      const r = { group: 'Page', name: 'a save after the full suite is the same as one before it', status: diff.length ? 'fail' : 'pass', detail: diff.slice(0, 8) };
      summary.results.push(r);
      summary[r.status]++;
      if (diff.length && !options.quiet) console.error(`FAIL ${r.name}`, r.detail);
    }
    return summary;
  } finally {
    try { restore(); } finally { window.checking = false; running = false; }
  }
}

// The campaign as a save would hold it (the clock of the save aside), and where two such differ.
async function asSaved(w) {
  const S = await import('./world/save.js');
  try { return JSON.parse(JSON.stringify({ ...S.snapshot(w), savedAt: 0 })); } catch (e) { return { failed: e.message }; }
}
function savedDiff(a, b) {
  if (a.failed || b.failed) return [`the campaign would not save ${a.failed ? 'before' : 'after'} the run: ${a.failed || b.failed}`];
  const out = [], same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  const at = (label, x, y) => { for (const k of new Set([...Object.keys(x || {}), ...Object.keys(y || {})])) if (!same(x?.[k], y?.[k])) out.push(`${label}.${k}: ${String(JSON.stringify(x?.[k])).slice(0, 80)} → ${String(JSON.stringify(y?.[k])).slice(0, 80)}`); };
  at('world', a.world, b.world);
  for (const part of ['houses', 'pois', 'armies', 'towns']) for (let i = 0; i < Math.max(a[part].length, b[part].length); i++) if (!same(a[part][i], b[part][i])) at(`${part}[${i}]`, a[part][i], b[part][i]);
  return out;
}

// What a run could leave on the campaign, noted; the function returned puts it back.
async function keepCampaign(w) {
  const { FACTIONS } = await import('./world/world.js');
  const copy = list => list && list.slice(), put = (list, was) => { if (list && was) list.splice(0, list.length, ...was); };
  const events = copy(w.events), chronicle = copy(w.chronicle), armies = copy(w.armies), met = [...w.met], { nextArmy, time } = w;
  // (people a check made on this campaign, a captain or a mage, and the counters and notes they moved)
  const people = copy(w.people), counters = ['personId', 'captainId', 'uiSeen'].map(k => [k, Array.isArray(w[k]) ? w[k].slice() : w[k]]);
  const gold = FACTIONS.map(F => F.gold);
  const places = w.pois.map(p => ({ p, seen: p.seen, known: p.known, riders: copy(p.riders), town: p.town, regs: p.town && copy(p.town.battle.regs) }));
  const lines = new Set(document.querySelectorAll('#log > div'));
  return () => {
    put(w.events, events);
    if (chronicle) put(w.chronicle, chronicle); else delete w.chronicle;
    put(w.armies, armies);
    put(w.people, people);
    for (const [k, v] of counters) if (v === undefined) delete w[k]; else w[k] = v;
    w.met.clear();
    for (const h of met) w.met.add(h);
    Object.assign(w, { nextArmy, time });
    FACTIONS.forEach((F, i) => { if (F.gold !== gold[i]) F.gold = gold[i]; });
    for (const { p, seen, known, riders, town, regs } of places) {
      p.seen = seen;
      p.known = known;
      if (riders) p.riders = riders; else delete p.riders;   // (a captain waiting there, taken by a check's army)
      if (!town || p.town !== town) continue;
      const had = new Set(regs), b = town.battle;
      for (const r of b.regs) if (!had.has(r)) { if (!r.gone) b.disband(r); r.disbanded = true; }
      put(b.regs, b.regs.filter(r => had.has(r)));
    }
    for (const el of document.querySelectorAll('#log > div')) if (!lines.has(el)) el.remove();
  };
}

async function runChecks({ quick = false, quiet = false } = {}) {
  results.length = 0;
  const t0 = performance.now(), E = await import('./economy.js'), winter = E.winterNow();
  pageChecks();
  await menuChecks();
  await oopsChecks();
  await chimeChecks();
  await iconChecks();
  await noticeChecks();
  await torchChecks();
  if (!window.game && !window.muster) results.push({ group: 'Page', name: 'game loaded', status: 'fail', detail: ['no window.game: the page has not finished loading, or failed to'] });
  for (const s of scenes()) { group = s.label[0].toUpperCase() + s.label.slice(1); await battleChecks(s); }
  if (window.game?.world) await worldChecks(window.game.world);
  if (window.game?.world?.sworn) await houseChecks(window.game.world);
  if (window.game?.world?.sworn) await wordsChecks(window.game.world);
  if (window.game?.world?.pois) await scoutChecks(window.game.world);
  if (window.game?.world?.pois) await seasonChecks(window.game.world);
  if (window.game?.world?.pois) await firstHourChecks(window.game.world);
  if (window.game?.world?.pois) await villageChecks(window.game.world);
  if (window.game?.world?.pois) await lateChecks(window.game.world);
  if (window.game?.world?.pois) await newcomerChecks(window.game.world);
  if (window.game?.world?.pois) await questChecks();
  if (window.game?.world?.pois) await musterChecks();
  if (window.game?.world?.pois) await northChecks();
  if (window.game?.world?.pois) await homelandChecks();
  if (window.game?.world?.pois && !quick) await peopleChecks(window.game.world);
  if (window.game?.world?.pois && !quick) await familyChecks(window.game.world);
  if (window.game?.world?.pois && !quick) await opinionChecks(window.game.world);
  if (window.game && !quick) await folkChecks(window.game.world);
  if (window.game?.world?.pois && !quick) await lordChecks(window.game.world);
  if (window.game?.world?.pois && !quick) await honourChecks(window.game.world);
  if (window.game && !quick) await riderChecks(window.game.world);
  if (window.game?.world?.pois && !quick) await successionChecks(window.game.world);
  if (window.game?.world?.pois && !quick) await captiveChecks(window.game.world);
  if (window.game?.world?.pois && !quick) await courtChecks(window.game.world);
  if (window.game?.world?.pois) await charterChecks(window.game.world);
  if (window.game?.world?.pois) await pounceChecks();
  if (window.game?.world?.pois) await outlawChecks();
  if (window.game?.world?.pois) await delightNameChecks();
  if (window.game?.world?.pois) await delightChoreChecks();
  if (window.game?.world?.pois) await delightYearChecks();
  if (window.game?.world?.pois) await delightHomeChecks();
  if (window.game?.world) await stewardshipChecks();
  if (window.game?.world?.pois) await newcomerSmallChecks(window.game.world);
  if (window.game?.world?.pois) await economyChecks(window.game.world);
  if (window.game?.world?.pois && !quick) await slotChecks(window.game.world);
  if (window.game) await trackpadChecks();
  if (window.game?.world) await gentleOutlawChecks();
  if (window.game?.world?.pois) await warChecks(window.game.world);
  if (window.game?.world?.pois) await termChecks();
  if (window.game?.world?.pois) await crownChecks(window.game.world);
  if (window.game?.world?.pois) await runLogChecks(window.game.world);
  if (window.game?.world?.pois) await earlyQcChecks(window.game.world);
  if (window.game?.world) await scratchChecks();
  if (window.game) await fitChecks();
  if (window.game?.world) await recipeIconChecks(window.game.world);
  if (window.game?.world) await wordingChecks(window.game.world);
  if (window.game?.world) await levyWordChecks(window.game.world);
  if (page === 'battle.html') await orderChecks();
  if (window.game) await magicChecks();
  if (window.game) await giantChecks();
  if (window.game) await heroChecks();
  if (window.game?.world?.pois && !quick) await wyrdChecks();
  if (window.game?.world?.pois && !quick) await mageChecks(window.game.world);
  if (window.game?.world?.pois && !quick) await schoolChecks(window.game.world);
  if (window.game?.world?.pois && !quick) await spellbookChecks();
  if (!quick) {
    await assetChecks();
    if (window.game?.world) await saveChecks(window.game.world);
  }
  E.setWinter(winter);
  const n = s => results.filter(r => r.status === s).length;
  const summary = { page, pass: n('pass'), fail: n('fail'), warn: n('warn'), skip: n('skip'), ms: Math.round(performance.now() - t0), results: results.slice() };
  if (!quiet) print(summary);
  return summary;
}

const MARK = { pass: '✅', fail: '❌', warn: '⚠️', skip: '·' };
function print(s) {
  const head = `checks() on ${s.page}: ${s.fail ? `${s.fail} failed` : 'all passed'}${s.warn ? `, ${s.warn} to look at` : ''} (${s.pass} passed${s.skip ? `, ${s.skip} not run` : ''}, ${s.ms} ms)`;
  console.log(`%c${head}`, `font-weight:bold;color:${s.fail ? '#c0392b' : s.warn ? '#b9770e' : '#1e8449'}`);
  let last = null;
  for (const r of s.results) {
    if (r.group !== last) { console.log(`%c${r.group}`, 'font-weight:bold'); last = r.group; }
    const line = `  ${MARK[r.status]} ${r.name}`;
    if (r.detail.length && r.status !== 'pass') { console.groupCollapsed(line); for (const d of r.detail) console.log(d); console.groupEnd(); }
    else console.log(line);
  }
}

window.checks = checks;
checks.diffSaves = diffSaves;   // for testing the save check itself
checks.sample = sampleStuck;     // when stepping game time from the console, call this every few game seconds so the sticking check sees it

// ---- people (specs/V2_1_CHARACTERS.md) ----

// Every person-facing string the old views build, one line each, sorted. (The Realm screen's own tabs were part of it
// until V2-3a replaced them with the People tab; the file's 'tab' lines are no longer compared.) The fixture's reading, written on the code from
// before there was one list of people (tools/fixtures/people-reading-v1.json), is compared with the reading of the same
// save loaded today: V2-1 changes nothing a player can see. A spec that changes these words on purpose rewrites the file:
// load tools/fixtures/save-v1-people.json in two hidden frames (checkReading below) and keep the lines both give.
export async function peopleReading(w) {
  const { FACTIONS } = await import('./world/world.js'), C = await import('./world/captains.js'), D = await import('./world/diplomacy.js');
  const V = await import('./world/vassals.js'), CO = await import('./world/companies.js'), O = await import('./world/outlaws.js');
  const { traitName, TYPES } = await import('./battle.js'), P = await import('./world/people.js'), { nameOf } = P;
  const out = [], say = (key, value) => out.push(`${key} | ${value === undefined || value === null ? '-' : value}`);
  const side = i => (i === undefined || i === null ? 'free' : FACTIONS[i]?.name ?? i);
  for (const a of w.armies.filter(a => !a.gone)) {
    const line = C.captainLine(w, a), mem = C.captainMemory(w, a);
    if (line) say(`army ${a.id} ${a.name} line`, line);
    if (mem) say(`army ${a.id} ${a.name} memory`, mem);
  }
  for (const H of FACTIONS) {
    if (H.bandit || !H.index) continue;
    say(`house ${H.index} lord`, H.lord);
    say(`house ${H.index} lordName`, C.lordName(w, H.index));
    say(`house ${H.index} grudges`, w.dip[H.index] ? D.grudgeLines(w, H).join('; ') : '');
    say(`house ${H.index} captive of`, side(P.held(w, P.lordOf(w, H.index))));
  }
  say('you lordName', C.lordName(w, 0));
  say('you lordAt', w.lordAt()?.name);
  say('you hurt', P.hurtLeft(w, P.lordOf(w, 0)) > 0);
  say('you captive of', side(P.held(w, P.lordOf(w, 0))));
  for (const v of w.vassals) {
    const k = `vassal ${v.id}`;
    say(`${k} name`, v.name);
    say(`${k} title`, V.titleName(v));
    for (const [n, text] of V.opinion(w, v).why) say(`${k} opinion`, `${n} ${text}`);
    v.memory.forEach((m, i) => say(`${k} memory ${String(i).padStart(2, '0')}`, `${m.at} ${m.text}`));
    say(`${k} kin at war`, V.kinWar(w, v)?.name);
    say(`${k} wed into`, v.wed ? side(v.wed.house) : null);
  }
  for (const c of w.captains) {
    if (c.knighted) continue;   // (he is a vassal now, and read as one)
    const k = `captain ${c.id}`;
    say(`${k} name`, c.name);
    say(`${k} level`, c.level);
    say(`${k} traits`, c.traits.map(traitName).join(', '));
    say(`${k} alive`, c.alive);
    say(`${k} captive of`, side(P.held(w, c)));
    c.memory.forEach((m, i) => say(`${k} memory ${String(i).padStart(2, '0')}`, `${m.at} ${m.text}`));
  }
  // A company as the hire card, the village's panel and its news name it.
  for (const c of w.companies || []) {
    const boss = nameOf(w, c.captainPid), o = CO.offer(w, c, 0);
    say(`company ${c.id} card`, `${c.name[0].toUpperCase() + c.name.slice(1)}: ${c.size} ${TYPES[c.key].name.toLowerCase()} · ${c.employer === 0 ? 'in your service' : o.ok ? `${o.price} gold` : o.why}`);
    say(`company ${c.id} panel`, `A mercenary company under ${boss}. Wages: ${CO.wage(c)} gold a minute, from your treasury.`);
    say(`company ${c.id} employer`, side(c.employer));
  }
  say('outlaw king', O.kingLine(w));
  for (const h of w.north?.hosts || []) say(`north host ${h.army} jarl`, h.jarl);
  say('pretender', w.crownBid?.stand?.name);
  return out.sort();
}

// `data` (a save, already brought up to date) loaded in a hidden frame with its own copy of the game's modules, so the
// live campaign is never touched; `fn(world, module)` runs against it, `module(path)` importing from the frame's copy.
async function withLoaded(data, fn) {
  const frame = document.createElement('iframe');
  frame.style.display = 'none';
  const map = document.querySelector('script[type="importmap"]')?.outerHTML || '';
  frame.srcdoc = `<!doctype html><base href="${location.href}">${map}`;
  document.body.appendChild(frame);
  try {
    await new Promise(r => { frame.onload = r; });
    const module = path => frame.contentWindow.eval(`import(${JSON.stringify(new URL(path, import.meta.url).href)})`);
    const SV = await module('./world/save.js');
    const hooks = new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : () => null) });
    const w = SV.loadGame(frame.contentWindow.JSON.parse(JSON.stringify(data)), hooks);
    return await fn(w, module);
  } finally { frame.remove(); }
}
const fixture = async name => {
  const r = await fetch(new URL(`../tools/fixtures/${name}`, import.meta.url), { cache: 'no-store' });
  if (!r.ok) throw new Error(`tools/fixtures/${name}: HTTP ${r.status}`);
  return r.json();
};

// The reading of the fixture as it loads today (used by the check, and to write the file in the first place).
export const checkReading = async () => {
  const S = await import('./world/saveslots.js');
  return withLoaded(S.migrate(await fixture('save-v1-people.json')), async (w, module) => (await module('./checks.js')).peopleReading(w));
};

// The world seed 7 makes, as numbers: what it is made of (`made`), and its first ten minutes left to itself (`run`:
// the first armies to set out and the houses' purses). Recorded before V2-1 (tools/fixtures/seed-v1.json): people are
// made with no random draw of their own, so a seed makes the same world as it did.
export const seedDigest = () => withScratchHouses(async FACTIONS => {
  const { World, headcount } = await import('./world/world.js'), CO = await import('./world/companies.js'), E = await import('./economy.js');
  E.setWinter('mild');
  const make = () => {
    const w = new World(7, {}, { size: 'normal', aggression: 'normal' });
    w.hooks = new Proxy({ watching: () => null, ask: e => w.autoResolve(e) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    w.log = () => {};
    return w;
  };
  let w = make();
  const made = {
    places: w.pois.map(p => [p.name, p.kind, p.owner, p.x, p.z]),
    houses: FACTIONS.map(H => [H.name, H.lord, H.gold, H.seat?.name ?? null]),
    companies: CO.makeCompanies(w).map(c => [c.name, c.key, c.size, c.home]),
    next: [w.rand(), w.rand(), w.rand()],
  };
  w = make();
  const armies = [], spawn = w.spawnArmy.bind(w);
  w.spawnArmy = (side, units, at, ...rest) => { const a = spawn(side, units, at, ...rest); if (armies.length < 20) armies.push([Math.round(w.time), side, headcount(units), a.name]); return a; };
  for (let t = 0; t < 600; t++) { w.update(1); if (w.encounter) w.autoResolve(w.encounter); }
  return { made, run: { armies, gold: FACTIONS.map(H => Math.round(H.gold)), next: w.rand() } };
});

const PERSON_FIELDS = ['pid', 'kind', 'name', 'sex', 'side', 'alive', 'traits', 'memory', 'portrait', 'born', 'span', 'family', 'spouse', 'parents', 'bornOf'];
const sorted = o => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));

async function peopleChecks(w) {
  const P = await import('./world/people.js'), S = await import('./world/saveslots.js'), SV = await import('./world/save.js');
  group = 'People';
  await check('every person has a pid of their own, below the next one, and every field a person has', () => {
    const out = [], seen = new Set();
    for (const p of w.people) {
      if (!Number.isInteger(p.pid) || p.pid >= w.personId) out.push(`${p.name}: pid ${p.pid} (the next is ${w.personId})`);
      if (seen.has(p.pid)) out.push(`two people have the pid ${p.pid}`);
      seen.add(p.pid);
      const lacks = PERSON_FIELDS.filter(k => !(k in p) || p[k] === undefined);
      if (lacks.length) out.push(`${p.name}: no ${lacks.join(', ')}`);
      if (!P.PERSON_KINDS.includes(p.kind)) out.push(`${p.name}: kind ${p.kind}`);
    }
    return sample(out);
  });
  await check('captains and vassals are views of the one list, and every number that names one finds them', () => {
    const out = [], caps = w.captains, vs = w.vassals;
    const rising = (list, k, what) => { for (let i = 1; i < list.length; i++) if (!(list[i][k] > list[i - 1][k])) out.push(`${what}: ${list[i].name} (${k} ${list[i][k]}) comes after ${list[i - 1].name} (${list[i - 1][k]})`); };
    if (caps.length !== w.people.filter(p => p.kind === 'captain').length || vs.length !== w.people.filter(p => p.kind === 'vassal').length) out.push('w.captains or w.vassals is not everyone of that kind');
    rising(caps, 'pid', 'captains'); rising(caps, 'id', 'captains'); rising(vs, 'id', 'vassals');
    const cap = (id, what) => { if (id && !caps.some(c => c.id === id)) out.push(`${what} names captain ${id}, who is nobody`); };
    const vas = (id, what) => { if (id && !vs.some(v => v.id === id)) out.push(`${what} names vassal ${id}, who is nobody`); };
    for (const a of w.armies) if (!a.gone) cap(a.captain, a.name);
    cap(w.brigands?.king?.captain, 'the outlaw king');
    cap(w.crownBid?.stand?.captain, 'the pretender');
    for (const p of w.pois) vas(p.vassal, p.name);
    for (const id of w.faction?.members || []) vas(id, 'the faction');
    for (const v of vs) vas(v.feud, `${v.name}'s feud`);
    return sample(out);
  });
  await check('every northern caster\'s name reads as the sex it is given to', async () => {
    const N = await import('./world/north.js');
    return [...N.NORTH_NAMES.f.filter(n => P.sexOf(`${n} Rime-caller`) !== 'f'), ...N.NORTH_NAMES.m.filter(n => P.sexOf(`${n} Rime-caller`) !== 'm' || P.sexOf(`Old ${n} the shaman`) !== 'm')];
  });
  await check('every person is a man or a woman, as their name says', () =>
    // (your lord's comes of the look chosen at the start, whatever name was typed: V2-7)
    sample(w.people.filter(p => !['m', 'f'].includes(p.sex) || !p.look && p.sex !== P.sexOf(p.name)).map(p => `${p.name}: ${p.sex}`)));
  await check('every house has its lord in the list, and the name every view reads is theirs', async () => {
    const out = [];
    for (const H of w.houses) {
      if (H.bandit) { if (H.lordPid !== undefined) out.push('the bandits have a lord'); continue; }
      const p = P.lordOf(w, H.index);
      if (!p) { out.push(`${H.name}: nobody has the pid ${H.lordPid}`); continue; }
      if (p.kind !== 'lord' || p.side !== H.index) out.push(`${H.name}: ${p.name} is a ${p.kind} of side ${p.side}`);
      if (H.index !== 0 && H.lord !== p.name) out.push(`${H.name}: shows ${H.lord}, the person is ${p.name}`);   // (yours shows 'You')
      if (!p.alive) out.push(`${H.name}: ${p.name} is dead and still the lord`);
    }
    if (w.houses[0].lord !== 'You') out.push(`your lord is named ${w.houses[0].lord}`);
    return out;
  });
  await check('every company has a person for its captain', () => {
    const out = [];
    for (const c of w.companies || []) {
      const p = P.personOf(w, c.captainPid);
      if (p?.kind !== 'sellsword') out.push(`${c.name}: ${p ? `${p.name} is a ${p.kind}` : `nobody has the pid ${c.captainPid}`}`);
      if ('captain' in c) out.push(`${c.name} still keeps a name of its captain`);
    }
    return out;
  });
  await check('every old view reads the same (tools/fixtures/save-v1-people.json against people-reading-v1.json)', async () => {
    const want = await fixture('people-reading-v1.json'), got = await checkReading();
    const skip = new Set((want.unstable || []).map(l => l.split(' | ')[0]));
    const count = list => { const m = new Map(); for (const l of list) if (!l.startsWith('tab ') && !skip.has(l.split(' | ')[0])) m.set(l, (m.get(l) || 0) + 1); return m; };
    const A = count(want.lines), B = count(got);
    const gone = [...A].filter(([l, n]) => (B.get(l) || 0) < n).map(([l]) => l), fresh = [...B].filter(([l, n]) => (A.get(l) || 0) < n).map(([l]) => l);
    const out = [];
    for (const l of gone) { const key = l.split(' | ')[0], i = fresh.findIndex(f => f.startsWith(`${key} | `)); out.push(i < 0 ? `gone: ${l}` : `${l}  →  ${fresh.splice(i, 1)[0].slice(key.length + 3)}`); }
    return sample([...out, ...fresh.map(l => `new: ${l}`)], 20);
  });
  await check('a save from before people were one list loads with everyone in it (tools/fixtures/save-v1-people.json)', async () => {
    const file = await fixture('save-v1-people.json'), old = file.world, out = [];
    const data = S.migrate(structuredClone(file));
    await withLoaded(data, s => {
      const named = name => name.replace(/^\S+ /, '');
      const stood = c => c.knighted && old.vassals.some(v => named(v.name) === c.name);
      const want = old.captains.filter(c => !stood(c));
      if (s.captains.length !== want.length) out.push(`${s.captains.length} captains, ${want.length} in the file`);
      if (s.vassals.length !== old.vassals.length) out.push(`${s.vassals.length} vassals, ${old.vassals.length} in the file`);
      for (const c of want) {
        const n = s.captains.find(o => o.id === c.id);
        if (!n) out.push(`captain ${c.name} is gone`);
        else for (const k of ['name', 'level', 'traits', 'memory']) if (sorted(n[k]) !== sorted(c[k])) out.push(`${c.name}: ${k} is ${sorted(n[k])}, not ${sorted(c[k])}`);
      }
      for (const v of old.vassals) { const n = s.vassals.find(o => o.id === v.id); if (n?.name !== v.name) out.push(`vassal ${v.name} is ${n ? n.name : 'gone'}`); }
      const lords = file.houses.filter(h => h && !h.bandit);
      // (families come on top, and the record of a lord who had already fallen, their parent)
      const extra = s.people.filter(p => p.kind !== 'kin' && !(p.kind === 'lord' && !p.alive)).length - s.captains.length - s.vassals.length - lords.length - (old.companies || []).length;
      if (extra) out.push(`${extra} more people than the lords, captains, vassals and sellswords`);
      for (const c of old.companies || []) {
        const boss = s.people.find(p => p.pid === s.companies.find(o => o.id === c.id)?.captainPid);
        if (boss?.name !== c.captain) out.push(`${c.name} has lost ${c.captain}`);
      }
      // (yours was "You" and is given a name of their own by V2-7)
      for (const h of lords) { const p = s.people.find(p => p.kind === 'lord' && p.side === h.index); if (h.index === 0 ? !/ of \S/.test(p?.name || '') : p?.name !== h.lord) out.push(`${h.name} has lost ${h.lord}`); }
    });
    return sample(out);
  });
  await check('a save and reload gives back the same people', async () => {
    const ok = SV.canSave(w);
    if (!ok.ok) return { warn: [`can't save right now (${ok.reason}), so not checked`] };
    const before = JSON.parse(JSON.stringify(SV.snapshot(w))), out = [];
    await withLoaded(before, async (w2, module) => {
      const after = JSON.parse(JSON.stringify((await module('./world/save.js')).snapshot(w2))).world;
      if (after.personId !== before.world.personId) out.push(`the next pid was ${before.world.personId}, now ${after.personId}`);
      if (after.people.length !== before.world.people.length) out.push(`${before.world.people.length} people before, ${after.people.length} after`);
      for (const p of before.world.people) { const q = after.people.find(o => o.pid === p.pid); if (!q || sorted(q) !== sorted(p)) out.push(`${p.name}: ${q ? 'changed' : 'gone'}`); }
    });
    return sample(out);
  });
  await check('a land grant wins five to ten gifts of favour, more for a castle, from a new vassal or an old', () => musterWorld(3, async make => {
    const s = make(), out = [], [a, b] = s.held.filter(p => p !== s.home).slice(-2);
    const { COURT_T } = await import('./world/court.js');
    for (const p of [a, b]) if (!p.town) s.makeTown(p, { kind: p.kind });
    const small = s.grantTimes({ kind: 'village', eco: { pop: 20 } }), big = s.grantTimes({ kind: 'castle', eco: { pop: 300 }, seat: 1 });
    if (small !== 5 || big !== 10) out.push(`a hamlet counts ${small} gifts, a great castle ${big}`);
    const worthA = s.grantFavour(a), v = s.grant(a);
    if (!v) return [`could not grant ${a.name}: ${s.canGrant(a).why}`];
    const marked = (p, n) => v.marks.some(m => m.text === `Given ${p.name}` && m.n === n);
    if (worthA < 5 * COURT_T.gift || !marked(a, worthA)) out.push(`a new vassal is not ${worthA} the warmer for ${a.name}`);
    const worthB = s.grantFavour(b);
    if (s.grant(b, v) && !marked(b, worthB)) out.push(`a vassal is not ${worthB} the warmer for ${b.name}`);
    return out;
  }));
  await check('a captain knighted is the same person, a vassal from then on and alive', async () => {
    const C = await import('./world/captains.js');
    return musterWorld(3, make => {
      const s = make(), out = [], p = s.held.at(-1);
      // (the places taken are villages you run only once you have been in them; this one is made so)
      if (!p.town) s.makeTown(p, { kind: p.kind });
      const c = C.makeCaptain(s, 0);
      Object.assign(c, { level: 3, memory: [{ at: 1, text: 'Held the bridge' }] });
      const { pid, name, sex } = c, people = s.people.length;
      const v = s.knight(p, c);
      if (!v) return [`could not knight them: ${s.canGrant(p).why || 'not knightable'}`];
      if (v !== c || v.pid !== pid) out.push('they are not the same record');
      if (!s.vassals.includes(c) || s.captains.includes(c)) out.push('they are not a vassal only');
      if (!c.alive) out.push('they are counted dead');
      if (c.name !== `${sex === 'f' ? 'Dame' : 'Sir'} ${name}`) out.push(`named ${c.name}`);
      if (c.memory[0]?.text !== 'Held the bridge') out.push('their story did not come with them');
      if (s.people.length !== people) out.push(`${s.people.length - people} more people than before`);
      return out;
    });
  });
  await check('seed 7 still makes the same world (tools/fixtures/seed-v1.json)', async () => {
    const want = await fixture('seed-v1.json'), got = JSON.parse(JSON.stringify(await seedDigest()));
    const fail = Object.keys(want.made).filter(k => sorted(got.made[k]) !== sorted(want.made[k])).map(k => `${k} differ: ${sorted(got.made[k]).slice(0, 120)}`);
    const warn = sorted(got.run) === sorted(want.run) ? [] : ['its first ten minutes have changed since the file was written (a change of balance would do that; so would a new random draw)'];
    return { fail, warn };
  });
}

// ---- families (specs/V2_2_FAMILIES.md) ----

// A quiet throwaway world: its own heralds and log kept for the check to read.
const familyWorld = (fn, seed = 7) => withScratchHouses(async FACTIONS => {
  const { World } = await import('./world/world.js');
  const s = new World(seed, {}, { size: 'normal', aggression: 'normal' });
  s.told = [];
  s.hooks = new Proxy({ watching: () => null, herald: m => s.told.push(m) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
  s.log = () => {};
  return fn(s, FACTIONS);
});

// What is wrong with the families of world w as they stand (used on the live world and on loaded fixtures).
function familyProblems(P, w) {
  const out = [], T = P.PEOPLE_T, by = pid => P.personOf(w, pid);
  for (const H of w.houses) {
    if (H.bandit || H.invader || H.alive === false) continue;
    const mem = P.familyOf(w, H.index), L = P.lordOf(w, H.index), heir = P.heirOf(w, H.index);
    if (!mem.length || !mem.includes(L)) out.push(`${H.name}: its lord ${L?.name} is not of its living family`);
    if (!heir || heir === L || !heir.alive) out.push(`${H.name}: no heir (${heir?.name || 'nobody'})`);
  }
  for (const p of w.people) {
    if (p.alive && p.spouse) {
      const q = by(p.spouse);
      if (!q?.alive || q.spouse !== p.pid) out.push(`${p.name}: wed to ${q?.name || p.spouse}, who is not wed to them`);
      else if (q.sex === p.sex || q.side !== p.side) out.push(`${p.name} and ${q.name}: ${p.sex}/${q.sex}, sides ${p.side}/${q.side}`);
      if (typeof p.wedAt !== 'number') out.push(`${p.name}: wed with no day`);
    }
    if (!p.alive && p.spouse) out.push(`${p.name} is dead and still wed`);
    // (captains and vassals age too, V2-6; so do those who were raised to be one)
    if (p.born !== null && p.born !== undefined && p.family === null && !['captain', 'vassal', 'mage'].includes(p.kind)) out.push(`${p.name}: of no family, yet aged`);
    if (p.born !== null && w.time - p.born >= T.CHILDHOOD && P.age(w, p) < T.ADULT) out.push(`${p.name}: not grown after childhood`);
    for (const pid of p.parents || []) {
      const q = by(pid);
      if (!q) { out.push(`${p.name}: parent ${pid} is nobody`); continue; }
      if (p.born !== null && q.born !== null && (p.born - q.born) < T.CHILDHOOD) out.push(`${p.name}: ${q.name} was not grown when they were born`);
    }
    if (p.died?.how === 'age') {
      if (p.died.at < T.firstAgeDeath * 60) out.push(`${p.name} died of age at ${Math.round(p.died.at / 60)} min`);
      if (P.age({ time: p.died.at }, p) < p.span - 0.1) out.push(`${p.name} died of age before their years`);
      if (p.pid === w.houses[0].lordPid) out.push('your lord died of age');
    }
  }
  (w.dip || []).forEach((d, h) => { if (d && 'married' in d) out.push(`dip ${h} still has a married flag`); });
  return out;
}

async function familyChecks(w) {
  const P = await import('./world/people.js'), S = await import('./world/saveslots.js'), T = P.PEOPLE_T;
  group = 'Families';
  await check('every great house has its family and an heir; couples, children, ages and deaths make sense', () => sample(familyProblems(P, w), 12));
  await check('every fixture save can be loaded from a file by hand: none was exported with the test flag still on', async () => {
    const SL = await import('./world/saveslots.js'), out = [];
    // (the fixtures the checks name, so a new one is held to it as soon as its own check is written)
    const names = [...new Set((await (await fetch(new URL('./checks.js', import.meta.url), { cache: 'no-store' })).text()).match(/\bsave-[a-z0-9.-]+\.json/g))];
    for (const name of names) {
      const r = await fetch(new URL(`../tools/fixtures/${name}`, import.meta.url), { cache: 'no-store' });
      if (!r.ok) continue;
      const i = SL.inspect(await r.text());
      if (i.test) out.push(`tools/fixtures/${name} is marked a test campaign`);
      if (i.status === 'damaged' || i.status === 'newer') out.push(`tools/fixtures/${name}: ${i.reason}`);
    }
    return names.length > 10 ? out : [...out, `only ${names.length} fixtures found to look at`];
  });
  await check('a house\'s card shows its family in one row: the heir and up to three more, the rest by "and N more"', async () => {
    const R = await import('./world/realm.js'), out = [];
    for (const H of w.houses) {
      if (H.bandit || !H.alive || H.invader) continue;
      const kin = Math.max(0, P.familyOf(w, H.index).length - 1), el = document.createElement('div');
      el.innerHTML = R.familyRow(w, H.index);
      const faces = el.querySelectorAll('.family-row > span'), more = el.querySelector('[data-people]'), heir = P.heirOf(w, H.index);
      if (faces.length !== Math.min(kin, R.FAMILY_ROW)) out.push(`${H.name}: ${faces.length} faces for ${kin} kin`);
      if (!!more !== kin > R.FAMILY_ROW || (more && more.textContent !== `and ${kin - R.FAMILY_ROW} more`)) out.push(`${H.name}: ${kin} kin, the button says "${more?.textContent}"`);
      if (heir && faces.length && !faces[0].textContent.includes('heir')) out.push(`${H.name}: the heir is not first in the row`);
    }
    return sample(out);
  });
  await check('a person\'s page speaks of their birth as the world would, or not at all', async () => {
    const { RealmScreen } = await import('./realmscreen.js'), R = Object.assign(Object.create(RealmScreen.prototype), { w }), out = [];
    const known = w.people.filter(p => p.alive && !p.gone && p.family !== null && p.family !== undefined).slice(0, 60);
    for (const p of known) {
      const said = R.factsOf(p);
      if (/before the campaign|born at \d|\bmin\b.*born/.test(said)) out.push(`${p.name}: "${said}"`);
    }
    return sample(out);
  });
  await check('years are told only of those grown at the start: no parent and child told under 16 apart, now or later', async () => {
    const R = await import('./world/realm.js'), out = [];
    const scan = (s, tag) => {
      for (const p of s.people) {
        const told = P.toldYears(s, p), words = R.ageWords(s, p);
        if (p.born !== null && p.born !== undefined && p.born > -T.CHILDHOOD && (told !== null || /\d/.test(words))) out.push(`${tag}${p.name}, a child at the start or born since, is told as "${words}"`);
        if (told === null) continue;
        for (const id of p.parents || []) {
          const q = P.personOf(s, id), y = q && P.toldYears(s, q);
          if (q && y !== null && y - told < T.ADULT) out.push(`${tag}${q.name} (${y}) and their child ${p.name} (${told})`);
        }
      }
    };
    scan(w, '');
    for (const seed of [7, 21, 99]) await familyWorld(s => { s.time += 5400; scan(s, `seed ${seed}: `); }, seed);
    return sample(out);
  });
  await check('at the start a house\'s family is four to seven strong, and yours is your lord and one heir (five seeds)', async () => {
    const out = [];
    for (const seed of [7, 21, 99, 1234, 377328]) await familyWorld(s => {
      for (const H of s.houses) {
        if (H.bandit) continue;
        const n = P.familyOf(s, H.index).length;
        if (H.index === 0 ? n !== 2 || !P.heirOf(s, 0) : n < T.familyMin || n > T.familyMax) out.push(`seed ${seed}, ${H.name}: ${n} living`);
      }
      out.push(...familyProblems(P, s).map(x => `seed ${seed}: ${x}`));
    }, seed);
    return sample(out);
  });
  await check('a tie between houses is a living couple: made by a match, no war while it lives, ended by death', () => familyWorld(async s => {
    const out = [], D = await import('./world/diplomacy.js'), C = await import('./world/crown.js');
    const h = s.houses.find(H => H.index && !H.bandit && D.actions(s, H.index).find(a => a.id.startsWith('marry'))?.id !== 'marry').index;
    s.houses[0].gold = 100000; setOpinion(await import('./world/opinion.js'), s, h, 80);
    if (P.married(s, h)) out.push('tied before any match');
    const line = D.actions(s, h).find(a => a.id.startsWith('marry'));
    if (!line.ok || !/Propose a marriage: .+ to /.test(line.label)) out.push(`the line reads ${line.label} (${line.ok ? 'ok' : line.why})`);
    // each side is told with where they are in life, and theirs with whose they are
    for (const c of line.choose || [{ words: line.label }]) {
      const said = c.words, life = said.match(/\ba young (man|woman)\b|\bin (your|her|his) prime\b|\ban old (man|woman)\b/g) || [];
      if (life.length < 2 || !/, to .+, (.+'s [a-z-]+|head of House \w+), /.test(said) || /\d{2} years/.test(said)) out.push(`a match reads "${said}"`);
    }
    const r = D.act(s, h, line.id);
    if (!r.ok || !P.married(s, h)) return [...out, `the match was not made: ${r.text}`];
    if (D.actions(s, h).some(a => a.id.startsWith('marry'))) out.push('a marriage is still offered');
    s.forced = true; s.declareWar(0, h, true); s.declareWar(h, 0, true); s.forced = false;
    const war = D.actions(s, h).find(a => a.id === 'war');
    if (s.atWar(0, h) || war.ok || D.act(s, h, 'war').ok || !P.married(s, h)) out.push(`war with a married house: at war ${s.atWar(0, h)}, button ${war.ok}`);
    const [p] = P.ties(s, h), q = P.personOf(s, p.spouse);
    s.told.length = 0;
    q.alive = false;
    P.widow(s, q);
    if (P.married(s, h) || p.spouse) out.push('the tie outlived the marriage');
    if (!s.told.some(m => /nothing binds you/.test(m.text))) out.push('nobody was told the tie had ended');
    return out;
  }));
  await check('a house\'s lord dead of age, or fallen, is followed by the heir named just before', () => familyWorld(async s => {
    const out = [], C = await import('./world/captains.js');
    s.time = (T.firstAgeDeath + 60) * 60;
    for (const p of s.people) if (p.family !== null && p.span) p.span = 999;
    const [a, b] = s.houses.filter(H => H.index && !H.bandit);
    const L = P.lordOf(s, a.index), heir = P.heirOf(s, a.index);
    L.span = 20;
    P.tickPeople(s);
    if (L.alive || a.lordPid !== heir.pid || a.lord !== heir.name || !/^(Lord|Lady|Young) /.test(heir.name)) out.push(`after ${L.name}: ${a.lord}, not ${heir.name}`);
    if (!s.told.some(m => /has died, full of years/.test(m.text))) out.push('no herald for a lord dead of age');
    const L2 = P.lordOf(s, b.index), heir2 = P.heirOf(s, b.index);
    // (a battle's riders and their reports, no more of a battle than afterBattle reads: their lord struck down)
    const felled = { ridersOf: side => (side === 1 ? [{ person: { pid: b.lordPid, name: b.lord } }] : []), riderReport: () => ({ lord: true, died: true }) };
    // (a lord struck down on a beaten side is killed or taken by the table's chance: here, killed)
    const was = C.SUCCESSION_T.lordFate.down.beaten;
    C.SUCCESSION_T.lordFate.down.beaten = ['killed', 1, 'taken'];
    try { C.afterBattle(s, felled, [null, { side: b.index, lord: b.index }], 'the ford', true); } finally { C.SUCCESSION_T.lordFate.down.beaten = was; }
    if (L2.alive || b.lordPid !== heir2.pid) out.push(`after ${L2.name} fell: ${b.lord}, not ${heir2.name}`);
    const g = (lordRec(s, b.index)?.marks || []).find(x => x.kind === 'father');
    const D = await import('./world/diplomacy.js'), line = D.grudgeLines(s, b).join('; ');
    if (!g?.rel || !line.includes(`${g.his} ${g.rel}`)) out.push(`the grudge reads: ${line}`);
    return out;
  }));
  await check('a place given to your own blood: they are loyal, keep their name, and join no faction or rising', () => musterWorld(3, async make => {
    const s = make(), out = [], V = await import('./world/vassals.js');
    s.time = 4321;   // (a time of its own: the men count is remembered by the moment, vassals.js yourMen)
    const p = s.held.at(-1), q = s.kinAtCourt()[0];
    if (!p.town) s.makeTown(p, { kind: p.kind });
    const name = q.name, v = s.grantToKin(p, q);
    if (!v) return [`could not give ${p.name}: ${s.canGrant(p).why}`];
    if (v !== q || v.name !== name || v.temper !== 'loyal' || !V.opinion(s, v).why.some(r => r[1] === 'Of your blood')) out.push(`${v.name}, ${v.temper}`);
    V.mark(s, v, -100, 'Wronged', Infinity);
    const other = s.held.at(-2);
    if (!other.town) s.makeTown(other, { kind: other.kind });
    const o = s.grant(other, null);
    if (o) V.mark(s, o, -100, 'Wronged', Infinity);
    V.tickVassals(s, 5);
    if (s.faction?.members.includes(v.id)) out.push('they joined a faction');
    if (V.arrestOdds(s, v) !== 0) out.push('arrested, they might rise');
    if (V.claimant(s, [v])) out.push('they would have another king');
    return out;
  }));
  await check('families draw nothing from the world\'s own dice: ageing, births, deaths and matches', () => familyWorld(s => {
    const own = s.rand.bind(s);
    let n = 0;
    s.rand = () => { n++; return own(); };
    P.rollFamilies(s);
    for (let t = 0; t <= 200 * 60; t += 60) { s.time = t; for (const H of s.houses) H.gold = 1000; P.tickPeople(s); }
    for (const H of s.houses) if (H.index && !H.bandit) P.matches(s, 0, H.index);
    const born = s.people.filter(p => p.born > 0).length, dead = s.people.filter(p => p.died?.how === 'age').length;
    return [...(n ? [`${n} draws of the world's own`] : []), ...(born && dead ? [] : [`200 minutes: ${born} born, ${dead} dead of age`]), ...familyProblems(P, s).slice(0, 5)];
  }));
  await check('captains, mages, sellswords and the north show a painted face, the same after a reload, and every picture is there', async () => {
    const R = await import('./world/realm.js'), out = [];
    for (const key of P.COMMON_PORTRAITS) if (!(await fetch(new URL(`../assets/art/portraits/${key}.png`, import.meta.url), { method: 'HEAD' })).ok) out.push(`missing ${key}.png`);
    const want = (p, role) => {
      const got = P.pictureOf(w, p);
      if (!got.key?.startsWith(`common/${role}`) || !P.COMMON_PORTRAITS.has(got.key)) out.push(`${role}, ${p.sex}, ${p.pid}: ${got.key}`);
      if (!R.faceOf(p, w).startsWith('<img')) out.push(`${role}: no picture on the card`);
      const again = P.pictureOf(w, JSON.parse(JSON.stringify(p)));
      if (again.key !== got.key || again.mirrored !== got.mirrored) out.push(`${role}: another face after a reload`);
    };
    for (let pid = 900; pid < 908; pid++) for (const sex of ['m', 'f']) {
      const p = (kind, more = {}) => ({ pid, sex, kind, name: 'Check Person', bornOf: null, portrait: null, ...more });
      want(p('captain'), 'captain');
      want(p('vassal', { knighted: true }), 'captain');
      want(p('captain', { jarl: true }), 'jarl');
      want(p('sellsword'), 'sellsword');
      for (const school of ['mage', 'cleric', 'wizard', 'sorcerer']) want(p('mage', { magic: { school } }), school);
      want(p('mage', { magic: { school: 'cleric', north: true } }), 'shaman');
    }
    return sample(out);
  });
  await check('everyone has a face: vassal knights, your blood, other houses and children, with nobody left to initials', async () => {
    const R = await import('./world/realm.js'), out = [];
    for (const key of P.BORN_PORTRAITS) if (!(await fetch(new URL(`../assets/art/portraits/${key}.png`, import.meta.url), { method: 'HEAD' })).ok) out.push(`missing ${key}.png`);
    for (const p of w.people) if (p.alive && !p.gone && !R.faceOf(p, w).startsWith('<img')) out.push(`${p.name} (${p.kind}, ${P.band(w, p)}) shows initials`);
    for (const age of [-8, -25, -70]) for (const sex of ['m', 'f']) {
      const p = { pid: 950, sex, kind: 'kin', name: 'Check Child', born: Math.round(w.time) + age * 60, bornOf: null, family: null, portrait: null, side: 0 };
      if (!R.faceOf(p, w).startsWith('<img')) out.push(`born of no house, ${P.band(w, p)}, ${sex}: initials`);
    }
    return sample(out);
  });
  await check('every family picture the game lists is there (assets/art/portraits/family)', async () => {
    const R = await import('./world/realm.js'), out = [];
    for (const key of R.FAMILY_PORTRAITS) if (!(await fetch(new URL(`../assets/art/portraits/${key}.png`, import.meta.url), { method: 'HEAD' })).ok) out.push(`missing ${key}.png`);
    return sample(out);
  });
  await check('an old save whose lord had fallen comes up with the fallen lord\'s family, the new lord their eldest child', async () => {
    const out = [], file = await fixture('save-v1.json');
    const h = file.houses.findIndex((H, i) => i > 0 && H && !H.bandit && H.alive !== false), H = file.houses[h], was = H.lord;
    H.lord = `Young Aelis ${H.short}`;
    (H.grudges ||= []).push({ kind: 'father', place: 'the ford', at: Math.round(file.world.time) });
    await withLoaded(S.migrate(file), async (s, module) => {
      const Q = await module('./world/people.js'), D = await module('./world/diplomacy.js');
      const L = Q.lordOf(s, h), dead = (L.parents || []).map(pid => Q.personOf(s, pid)).find(p => p?.name === was);
      if (L.name !== `Young Aelis ${H.short}`) out.push(`the lord is ${L.name}`);
      if (!dead || dead.alive) out.push(`${was} is not their dead parent`);
      for (const p of Q.familyOf(s, h)) if (p !== L && L.parents?.every(x => p.parents?.includes(x)) && p.born < L.born) out.push(`${p.name} is an elder child`);
      const line = D.grudgeLines(s, s.houses[h]).join('; ');
      if (!/her (father|mother) at the ford/.test(line)) out.push(`the grudge reads: ${line}`);
      out.push(...familyProblems(Q, s).slice(0, 4));
    });
    return out;
  });
  await check('the V2-2 fixture loads with its families: a tie whole and one betrayed, a kin vassal, a wed vassal (tools/fixtures/save-v2-2.json)', async () => {
    let file;
    try { file = await fixture('save-v2-2.json'); } catch (e) { console.info(`[checks] no V2-2 fixture: ${e.message}`); return null; }
    const out = [];
    await withLoaded(S.migrate(file), async (s, module) => {
      const Q = await module('./world/people.js');
      out.push(...familyProblems(Q, s).slice(0, 6));
      const tied = s.houses.filter(H => H.index && Q.married(s, H.index)), betrayed = s.dip.filter(d => d?.betrayed);
      if (!tied.length || !betrayed.length) out.push(`${tied.length} ties, ${betrayed.length} betrayed`);
      if (!s.vassals.some(v => v.family === 0)) out.push('no vassal of your blood');
      if (!s.vassals.some(v => v.family !== 0 && Q.personOf(s, v.spouse)?.alive)) out.push('no wed vassal with their husband or wife');
      if (!s.people.some(p => p.died?.how === 'age') || !s.people.some(p => p.died?.how === 'battle')) out.push('no death of age, or in battle');
    });
    return out;
  });
  await check('old saves come up with their families; a marriage that was a flag is a couple, a wed vassal has a husband or wife', async () => {
    const out = [];
    for (const name of ['save-v1.json', 'save-v1-people.json']) {
      const file = await fixture(name);
      const h = file.houses.findIndex((H, i) => i > 0 && H && !H.bandit && H.alive !== false);
      file.world.dip[h].married = true;
      await withLoaded(S.migrate(file), async (s, module) => {
        const Q = await module('./world/people.js');
        out.push(...familyProblems(Q, s).slice(0, 4).map(x => `${name}: ${x}`));
        if (!Q.married(s, h)) out.push(`${name}: house ${h} was married and is not tied`);
        for (const v of s.vassals) if (v.wed && !v.wed.broken && !Q.personOf(s, v.spouse)?.alive) out.push(`${name}: ${v.name} is wed to nobody`);
      });
    }
    return sample(out);
  });
}

// ---- one opinion model (specs/V2_3_RELATIONSHIPS.md, world/opinion.js) ----

// V1's target(): where a house's one number drifted to. Kept to hold the standing reasons to it; d.gift and the envoy are
// marks now and the respect of a trial won too, so a house with any of those about you is not compared.
async function oldTarget(w, h) {
  const O = await import('./world/opinion.js'), V = await import('./world/vassals.js'), P = await import('./world/people.js');
  const { chartered } = await import('./world/charters.js'), { CROWN_T } = await import('./world/crown.js');
  const H = w.houses[h], d = w.dip[h];
  const mine = w.pois.filter(p => p.owner === 0), theirs = w.pois.filter(p => p.owner === h);
  const bordering = mine.some(p => p.links.some(q => q.owner === h)) || theirs.some(p => mine.some(q => Math.hypot(p.x - q.x, p.z - q.z) < 300));
  const tie = P.married(w, h);
  let t = O.BASE[H.trait] ?? 0;
  if (tie) t += 40;
  if (d.allied) t += 20;
  if (d.vassal) t += 10;
  t += chartered(w, 0, 'kingmaker')?.opinion || 0;
  if (d.claim?.done?.warm) t += CROWN_T.warm;
  if (w.atWar(0, h)) t -= 40;
  if (w.coalition?.members.includes(h)) t -= 15;
  else if (bordering && !d.allied && !tie) t -= 10;
  t -= d.broken * 15;
  t -= O.grudgeWeight(w, H);
  t += V.kinWarmth(w, h);
  t += V.seatPower(w, 'envoy');
  const ratio = w.strength(0) / Math.max(1, w.strength(h));
  if (ratio > 2) t += H.trait === 'schemer' || H.trait === 'merchant' ? 15 : H.trait === 'hothead' ? -5 : 5;
  for (const o of w.houses) if (o.index !== h && o.index !== 0 && !o.bandit && w.atWar(h, o.index) && w.atWar(0, o.index)) t += 10;
  return t;
}
const greats = w => w.houses.filter(H => H.index > 0 && !H.bandit && !H.invader && H.alive !== false && lordRec(w, H.index));

// Everyone whose opinion a screen shows, and whose of.
function opinionPairs(w) {
  const out = [], mine = w.people.find(p => p.pid === w.houses[0].lordPid);
  const lords = greats(w).map(H => lordRec(w, H.index));
  for (const p of w.people) {
    if (!p.alive || p === mine) continue;
    out.push([p, mine]);
    for (const L of lords) if (L !== p) out.push([p, L]);
  }
  return out;
}

// What is wrong with the marks of world w as it stands (the live world and loaded fixtures).
function markProblems(O, w) {
  const out = [], pids = new Set(w.people.map(p => p.pid));
  for (const H of w.houses) if (H.grudges) out.push(`${H.name} still keeps a list of grudges`);
  (w.dip || []).forEach((d, h) => { for (const k of ['opinion', 'gift', 'envoy']) if (d && k in d) out.push(`house ${h}'s dealings still keep ${k}`); });
  for (const p of w.people) {
    if (!Array.isArray(p.marks)) { out.push(`${p.name} has no list of marks`); continue; }
    for (const m of p.marks) {
      if (!pids.has(m.of)) out.push(`${p.name}: "${m.text}" is about nobody (${m.of})`);
      if (bad(m.n)) out.push(`${p.name}: "${m.text}" weighs ${m.n}`);
      if (!(m.fade > 0)) out.push(`${p.name}: "${m.text}" fades over ${m.fade}`);
      if (m.kind && m.kind !== 'bond' && m.kind !== 'feast' && m.kind !== 'ward' && !O.GRUDGES[m.kind] && m.kind !== 'shamed' && m.kind !== 'harm' && m.kind !== 'carry' && m.kind !== 'stranger' && m.kind !== 'holds') out.push(`${p.name}: "${m.text}" is of kind ${m.kind}`);
    }
  }
  return out;
}

async function opinionChecks(w) {
  const O = await import('./world/opinion.js'), S = await import('./world/saveslots.js'), SV = await import('./world/save.js'), V = await import('./world/vassals.js');
  const P = await import('./world/people.js');
  group = 'Opinion';
  await check('no house keeps one number or a list of grudges, and every mark is about somebody and fades', () => sample(markProblems(O, w)));
  await check('every opinion a screen shows is the sum of its reasons, and the same read twice', () => {
    const out = [];
    for (const [a, b] of opinionPairs(w)) {
      const r = O.opinionOf(w, a, b), sum = Math.max(-100, Math.min(100, r.why.reduce((n, [v]) => n + v, 0)));
      if (r.total !== sum) out.push(`${a.name} of ${b.name}: ${r.total}, its reasons add to ${sum}`);
      const again = O.opinionOf(w, a.pid, b.pid);
      if (again.total !== r.total) out.push(`${a.name} of ${b.name}: ${r.total} then ${again.total}`);
    }
    return sample(out);
  });
  await check('a house\'s opinion of you, and a vassal\'s, are the one model\'s', () => {
    const out = [], mine = P.lordOf(w, 0);
    for (const H of greats(w)) { const a = O.houseOpinion(w, H.index), b = O.opinionOf(w, P.lordOf(w, H.index), mine).total; if (a !== b) out.push(`${H.name}: ${a}, ${b}`); }
    for (const v of w.vassals) { const a = V.opinion(w, v).total, b = O.opinionOf(w, v, mine).total; if (a !== b) out.push(`${v.name}: ${a}, ${b}`); }
    return out;
  });
  await check('a house\'s standing reasons and grievances add to what V1\'s one number drifted toward', () => crownWorld(async (s, { hs }) => {
    const out = [], D = await import('./world/diplomacy.js');
    const compare = async when => {
      O.stale(s);
      for (const H of greats(s)) {
        const h = H.index;
        if (aboutYou(s, h).some(m => !O.GRUDGES[m.kind])) continue;
        const r = O.opinionOf(s, lordRec(s, h), s.houses[0].lordPid), sum = r.why.reduce((n, [v]) => n + v, 0), was = await oldTarget(s, h);
        if (Math.abs(sum - was) > 0.5 * r.why.length + 0.01) out.push(`${when}, ${H.name}: ${sum} (${O.reasonsTip(r.why)}), V1 ${was.toFixed(1)}`);
      }
    };
    await compare('at the start');
    const [a, b, c, d] = hs;
    s.declareWar(a, 0, true);
    if (b !== undefined) s.dip[b].allied = true;
    if (c !== undefined) s.dip[c].broken = 2;
    if (d !== undefined) { D.grudge(s, d, 'took', 'Wick'); D.grudge(s, d, 'burned', 'Cobb'); if (a !== undefined) s.declareWar(d, a); }
    await compare('with a war, an alliance, a broken word and grudges');
    s.time += 900;
    await compare('fifteen minutes on');
    return out;
  }));
  await check('grievances weigh as the V1 grudges did (tools/fixtures/save-v1-people.json against opinion-baseline.json)', async () => {
    const out = [], was = (await fixture('opinion-baseline.json')).fixtureGrudges;
    await withLoaded(S.migrate(await fixture('save-v1-people.json')), async (s, module) => {
      const Q = await module('./world/opinion.js');
      for (const H of was.houses) {
        H.weights.forEach((n, by) => { if (by === H.h) return; const now = Q.grudgeWeight(s, s.houses[H.h], by); if (Math.abs(now - n) > 0.05) out.push(`${H.name} against ${by}: ${now.toFixed(2)}, was ${n}`); });
        const lines = Q.grudgeLines(s, s.houses[H.h]);
        if (lines.join('; ') !== H.lines.join('; ')) out.push(`${H.name}: "${lines.join('; ')}", was "${H.lines.join('; ')}"`);
      }
    });
    return out;
  });
  await check('a house\'s memories pass to its new lord, and what others held of the old lord is about the new one', () => familyWorld(async s => {
    const D = await import('./world/diplomacy.js'), [a, b] = s.houses.filter(H => H.index && !H.bandit && !H.invader);
    const L = P.lordOf(s, a.index), heir = P.heirOf(s, a.index);
    s.dip = s.dip || [];
    D.grudge(s, a.index, 'took', 'Wick');
    D.grudge(s, b.index, 'burned', 'Cobb', a.index);
    s.lordDies(a.index, 'age');
    const out = [], now = P.lordOf(s, a.index);
    if (now !== heir) out.push(`the lord is ${now.name}, not ${heir.name}`);
    if (!(O.grudgeWeight(s, s.houses[a.index]) > 0)) out.push(`${now.name} does not hold the grudge ${L.name} held`);
    if (!(O.grudgeWeight(s, s.houses[b.index], a.index) > 0)) out.push(`${b.name} no longer holds its grudge against ${a.name}`);
    return out;
  }));
  await check('a save and reload gives back every mark, field by field', async () => {
    const data = SV.snapshot(w), marks = s => JSON.stringify([s.ties, s.people.map(p => [p.pid, (p.marks || []).map(m => Object.entries(m).sort().map(([k, v]) => `${k}=${typeof v === 'number' ? +v.toFixed(3) : v}`).join(' ')).sort()])]);
    const want = marks(w);
    return withLoaded(JSON.parse(JSON.stringify(data)), s => (marks(s) === want ? [] : ['the marks or ties came back changed']));
  });
  await check('old saves come up on the one model: every grudge a mark of the same weight, every house thinking of you what it did', async () => {
    const out = [];
    for (const name of ['save-v1.json', 'save-v1-people.json', 'save-v2-2.json', 'save-v2-3a.json']) {
      let file;
      try { file = await fixture(name); } catch { console.info(`[checks] no tools/fixtures/${name} yet: not loaded`); continue; }
      const raw = JSON.parse(JSON.stringify(file)), older = raw.version < 8;   // (8: the one opinion model)
      await withLoaded(S.migrate(file), async (s, module) => {
        const Q = await module('./world/opinion.js');
        out.push(...markProblems(Q, s).slice(0, 4).map(x => `${name}: ${x}`));
        if (!older) return;
        raw.houses.forEach((H, h) => {
          if (!h || H.bandit || H.invader || H.alive === false || H.lordPid === undefined && !s.houses[h]?.lordPid) return;
          const was = raw.world.dip?.[h]?.opinion;
          if (typeof was === 'number') {
            const sum = Q.opinionOf(s, Q.houseLord(s, h), s.houses[0].lordPid).total;
            if (Math.abs(sum - Math.max(-100, Math.min(100, was))) > 1.5) out.push(`${name}, ${H.name}: it thought ${was.toFixed(1)} of you and now ${sum}`);
          }
          for (let by = 0; by < raw.houses.length; by++) {
            const T = s.time, held = (H.grudges || []).filter(g => (g.by ?? 0) === by && T - g.at < Q.GRUDGES[g.kind].fade)
              .reduce((n, g) => n + Q.GRUDGES[g.kind].n * (Q.GRUDGES[g.kind].fade === Infinity ? 1 : 1 - (T - g.at) / Q.GRUDGES[g.kind].fade), 0);
            if (by !== h && Math.abs(Q.grudgeWeight(s, s.houses[h], by) - held) > 0.05) out.push(`${name}, ${H.name} against ${by}: ${Q.grudgeWeight(s, s.houses[h], by).toFixed(2)}, the file ${held.toFixed(2)}`);
          }
        });
      });
    }
    return sample(out);
  });
  await check('every tie names two living people once, friend or rival, within the caps; no spouses are rivals, no kin are friends', async () => sample(await tieProblems(w)));
  await check('no two rivals share a league or a faction, and no house is at war or leagued against its lord\'s friend', async () => sample(await boundProblems(w)));
  await check('a friendship holds a house off war; the insult ends it openly, and neither marches until the wait is out', () => familyWorld(async s => {
    const T = await import('./world/ties.js'), D = await import('./world/diplomacy.js'), R = await import('./world/pounce.js'), out = [];
    const [a, b] = s.houses.filter(H => H.index && !H.bandit && !H.invader);
    const A = P.lordOf(s, a.index), B = P.lordOf(s, b.index);
    s.time = 1000;
    s.ties = [{ a: Math.min(A.pid, B.pid), b: Math.max(A.pid, B.pid), kind: 'friend', at: 0, why: 'of old' }];
    O.stale(s);
    if (R.mayWarOn(s, a, b.index)) out.push('a house may war on its friend\'s house');
    s.declareWar(a.index, b.index, true);
    if (s.atWar(a.index, b.index)) out.push('a war was declared on a friend');
    if (!T.insult(s, A, B, { place: 'Wick' })) out.push('the insult was not given');
    a.ai.insulted = { on: b.index, at: s.time };
    if (T.friends(s, A, B)) out.push('the friendship outlived the insult');
    if (!B.marks.some(m => m.of === A.pid && m.text === 'Insulted me before his court' && m.n === O.OPINION_T.insult)) out.push('the insulted one holds nothing');
    s.declareWar(a.index, b.index, true);
    if (s.atWar(a.index, b.index)) out.push('war within the wait');
    s.time += O.OPINION_T.insultWait + 1;
    s.declareWar(a.index, b.index, true);
    if (!s.atWar(a.index, b.index)) out.push('no war once the wait was out');
    return out;
  }));
  await check('a gift in the wait after an insult to you is the apology: the mark and the wait are gone, and the friendship stands again only if both think well enough', () => familyWorld(async s => {
    const T = await import('./world/ties.js'), D = await import('./world/diplomacy.js'), out = [];
    const H = s.houses.find(H => H.index && !H.bandit && !H.invader), L = P.lordOf(s, H.index), me = P.lordOf(s, 0);
    const insulted = () => {
      s.time = (s.time || 0) + 5000;
      s.ties = [{ a: Math.min(L.pid, me.pid), b: Math.max(L.pid, me.pid), kind: 'friend', at: 0, why: 'of old' }];
      L.marks = []; me.marks = []; O.stale(s);
      if (!T.insult(s, L, me)) out.push('the insult was not given');
      H.ai.insulted = { on: 0, at: s.time };
      s.houses[0].gold = 1000;
    };
    const held = () => !!me.marks.some(m => m.of === L.pid && m.text === 'Insulted me before his court');
    insulted();
    if (!T.insultWaiting(s, H.index, 0)) out.push('no wait after the insult');
    // (they think well of one another: the friendship stands again)
    O.markOn(s, L, me, 60, 'Old kindness', 1e7); O.markOn(s, me, L, 60, 'Old kindness', 1e7);
    D.act(s, H.index, 'gift');
    if (held()) out.push('the insult is still held after the gift');
    if (T.insultWaiting(s, H.index, 0)) out.push('the wait goes on after the gift');
    if (!T.friends(s, L, me)) out.push('not friends again, though both think well of the other');
    // (they do not: the matter closes, no friendship)
    insulted();
    O.markOn(s, L, me, -60, 'A cold look', 1e7);
    D.act(s, H.index, 'gift');
    if (held() || T.insultWaiting(s, H.index, 0)) out.push('the insult or the wait outlived the gift');
    if (T.friends(s, L, me)) out.push('friends again with someone who thinks ill of you');
    return out;
  }));
  await check('two who fought side by side twice are friends; a friendship adds its line both ways', () => familyWorld(async s => {
    const T = await import('./world/ties.js'), out = [], me = P.lordOf(s, 0);
    const C = await import('./world/captains.js'), c = C.makeCaptain(s, 0);
    s.time = 100;
    T.bondAll(s, [me.pid, c.pid], 'Rookdale');
    if (T.friends(s, me, c)) out.push('friends after one field');
    s.time = 1900;   // (half an hour on: the first bond has mostly faded, and two live ones are still enough)
    T.bondAll(s, [me.pid, c.pid], 'Wick');
    if (!T.friends(s, me, c)) return [`not friends after two fields: ${O.opinionOf(s, c, me).total} and ${O.opinionOf(s, me, c).total}`];
    for (const [x, y] of [[me, c], [c, me]]) if (!O.opinionOf(s, x, y).why.some(([n, t]) => n === O.OPINION_T.friend && /^Friends since/.test(t))) out.push(`${x.name} has no friend line`);
    return out;
  }));
  await check('an heir whose parent fell in battle is the rival of the killer\'s lord', () => familyWorld(async s => {
    const T = await import('./world/ties.js'), C = await import('./world/captains.js'), out = [];
    const H = s.houses.find(H => H.index && !H.bandit && !H.invader), L = P.lordOf(s, H.index), me = P.lordOf(s, 0);
    const R = { person: { pid: L.pid, name: L.name }, lord: true, soldier: { hp: 0 } };
    // (struck down and beaten, a lord is killed or taken by the table's chance: here, killed)
    const was = C.SUCCESSION_T.lordFate.down.beaten;
    C.SUCCESSION_T.lordFate.down.beaten = ['killed', 1, 'taken'];
    try { C.afterBattle(s, { ridersOf: side => (side === 1 ? [R] : []), riderReport: () => ({ died: true }) }, [null, { side: H.index, lord: H.index }], 'the ford', true); } finally { C.SUCCESSION_T.lordFate.down.beaten = was; }
    const heir = P.lordOf(s, H.index);
    if (heir === L) return ['the lord did not fall'];
    if (!T.rivals(s, heir, me)) out.push(`${heir.name} is not your rival (${O.opinionOf(s, heir, me).total})`);
    return out;
  }));
  await check('a trial of arms writes no grievance for its dead; its refusal and its respect are memories', () => crownWorld(async (s, { C, hs }) => {
    const D = await import('./world/diplomacy.js'), T = await import('./world/trial.js'), out = [], h = hs[0];
    s.time = 5000;
    s.trial = { h, start: s.time, fighting: true };
    D.grudge(s, h, 'beaten', 'the field');
    D.grudge(s, h, 'captain', 'the field');
    T.trialFought(s, { trial: h }, true);
    if (aboutYou(s, h).some(m => m.kind)) out.push(`a grievance for the dead: ${aboutYou(s, h).filter(m => m.kind).map(m => m.kind)}`);
    if (!aboutYou(s, h).some(m => m.fade === Infinity && m.n === C.CROWN_T.trial.respect)) out.push('no lasting respect for the day');
    C.warOn(s, h);
    if (aboutYou(s, h).some(m => m.fade === Infinity && m.n === C.CROWN_T.trial.respect)) out.push('their respect outlived your war on them');
    return out;
  }));
}

// What is wrong with the ties of world w as they stand.
async function tieProblems(w) {
  const T = await import('./world/ties.js'), O = await import('./world/opinion.js'), P = await import('./world/people.js'), out = [], seen = new Set(), count = {};
  for (const t of w.ties || []) {
    const a = P.personOf(w, t.a), b = P.personOf(w, t.b), name = `${a?.name} and ${b?.name}`;
    if (!a?.alive || !b?.alive) { out.push(`a ${t.kind} tie names ${t.a} and ${t.b}: not both living`); continue; }
    if (!(t.a < t.b) || seen.has(`${t.a}:${t.b}`)) out.push(`${name}: a pair out of order or twice`);
    seen.add(`${t.a}:${t.b}`);
    if (!['friend', 'rival'].includes(t.kind) || typeof t.why !== 'string') out.push(`${name}: tie ${t.kind}, why ${t.why}`);
    for (const pid of [t.a, t.b]) count[`${t.kind}:${pid}`] = (count[`${t.kind}:${pid}`] || 0) + 1;
    if (t.kind === 'rival' && T.blood(a, b) === 'spouse') out.push(`${name}: spouses and rivals`);
    if (t.kind === 'friend' && T.blood(a, b)) out.push(`${name}: kin and friends`);
  }
  for (const [k, n] of Object.entries(count)) {
    const [kind, pid] = k.split(':'), cap = kind === 'friend' ? O.OPINION_T.friendsMax : O.OPINION_T.rivalsMax;
    if (n > cap) out.push(`${P.nameOf(w, +pid)} has ${n} ${kind}s`);
  }
  return out;
}
async function boundProblems(w) {
  const T = await import('./world/ties.js'), out = [];
  const name = h => (h === 0 ? 'you' : w.houses[h]?.short);
  const apart = (list, where) => { for (const a of list) for (const b of list) if (a < b && T.lordsRivals(w, a, b)) out.push(`${name(a)} and ${name(b)}, rivals, share ${where}`); };
  for (const L of w.leagues || []) {
    apart(L.members, `the league against ${name(L.target)}`);
    for (const h of L.members) if (T.lordsFriends(w, h, L.target)) out.push(`${name(h)} is leagued against its friend ${name(L.target)}`);
  }
  if (w.coalition?.members.length && !w.coalition.claim) {
    apart(w.coalition.members, 'the league against you');
    for (const h of w.coalition.members) if (T.lordsFriends(w, h, 0)) out.push(`${name(h)} is leagued against you, its friend`);
  }
  const F = (w.faction?.members || []).map(id => w.vassals.find(v => v.id === id)).filter(Boolean);
  for (const a of F) for (const b of F) if (a.id < b.id && T.vassalRivals(w, a, b)) out.push(`${a.name} and ${b.name}, rivals, share the faction`);
  for (const key of w.wars) {
    const [i, j] = key.split(':').map(Number);
    if (i > 0 && j > 0 && T.lordsFriends(w, i, j)) out.push(`${name(i)} and ${name(j)} are friends and at war`);
    if (i === 0 && T.lordsFriends(w, j, 0)) out.push(`${name(j)} and you are friends and at war`);
  }
  return out;
}

// ---- the north as a host you can see (specs/NORTH.md, world/north.js) ----

// A scratch world, crowned and with the wall down, quiet and settling its own fights.
const northWorld = (more, fn) => musterWorld(more, (make, HOUSES) => {
  const s = make();
  s.coalition = null;
  s.beginPart2();
  const run = (secs, each) => {
    for (let t = 0; t < secs && s.winner === null; t++) {
      s.update(1);
      if (s.encounter) s.autoResolve(s.encounter);
      each?.(t);
    }
  };
  return fn(s, run, HOUSES);
});

// Villagers with names (specs/V2_8_NAMED_VILLAGERS.md).
// ---- riders (specs/V2_5_CHARACTERS_IN_ARMIES.md) ----

// What is wrong with who rides in world w as it stands.
function riderProblems(P, C, w) {
  const out = [], by = pid => P.personOf(w, pid), seen = new Map();
  const note = (pid, where) => { if (seen.has(pid)) out.push(`${by(pid)?.name} is with ${seen.get(pid)} and ${where}`); seen.set(pid, where); };
  for (const a of w.armies) {
    if (a.gone || a.wagon || a.mode === 'wagon') continue;
    const list = (a.riders || []).map(by);
    if (list.some(p => !p)) { out.push(`${a.name}: a rider is nobody`); continue; }
    for (const p of list) {
      note(p.pid, a.name);
      if (!p.alive || p.gone || P.held(w, p) !== null) out.push(`${a.name}: ${p.name} rides, dead, gone or held`);
      if (!P.isGrown(w, p)) out.push(`${a.name}: ${p.name} is a child`);
      if (p.army !== a.id) out.push(`${a.name}: ${p.name} says army ${p.army}`);
    }
    const caps = list.filter(p => p.kind === 'captain'), lord = list.find(p => p.kind === 'lord' && p.side === a.side) || list.find(p => p.kind === 'lord');
    if ((a.captain ?? null) !== (caps.length ? list[0]?.id ?? null : null) || (caps.length && list[0]?.kind !== 'captain')) out.push(`${a.name}: captain ${a.captain}, riders ${list.map(p => p.name).join(', ')}`);
    if ((a.lord ?? null) !== (lord ? lord.side : null)) out.push(`${a.name}: lord ${a.lord}, riders ${list.map(p => p.name).join(', ')}`);
  }
  for (const q of w.pois) for (const pid of q.riders || []) { if (!by(pid)?.alive) out.push(`${q.name}: someone waiting there is dead or nobody`); note(pid, q.name); }
  return out;
}

// Captives, fates and breaking out (specs/V2_5_CHARACTERS_IN_ARMIES.md, V2-5b).
function holdProblems(P, w) {
  const out = [];
  for (const k of ['lordCaptive', 'lordAskedAt', 'lordHurt']) if (w[k] !== undefined) out.push(`the world still has ${k}`);
  for (const H of w.houses) for (const k of ['captive', 'askedAt']) if (H[k] !== undefined) out.push(`${H.name} still has ${k}`);
  for (const p of w.people) {
    for (const k of ['captive', 'askedAt', 'held']) if (p[k] !== undefined) out.push(`${p.name} still has ${k}`);
    const h = p.hold;
    if (!h) continue;
    if (h.kind !== 'captive') out.push(`${p.name}: held as a ${h.kind}`);
    const q = w.byId[h.at];
    if (!q || q.owner !== h.by) out.push(`${p.name}: held by ${h.by} at ${q ? `${q.name}, which is ${q.owner}'s` : `${h.at}, no place`}`);
    if (!p.alive) out.push(`${p.name} is dead and still held`);
    if (P.armyOf(w, p.pid) || P.hostOfRider(w, p.pid) || w.pois.some(x => x.riders?.includes(p.pid))) out.push(`${p.name} is held and rides`);
  }
  return out;
}
// A quiet throwaway world with its offers kept, for captives.
const captiveWorld = fn => musterWorld(4, make => {
  const s = make();
  s.time = 5000;   // (a moment of its own: some counts are remembered by the moment)
  s.offers = [];
  s.hooks = new Proxy({ watching: () => null, offer: o => s.offers.push(o) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
  const houses = s.houses.filter(H => H.index && !H.bandit && H.alive).map(H => H.index);
  return fn(s, houses);
});

async function captiveChecks(w) {
  const P = await import('./world/people.js'), C = await import('./world/captains.js'), S = await import('./world/saveslots.js');
  group = 'Riders';
  await check('one shape of capture: everyone held has a hold at a place of their holder, rides nowhere, and no old field is left', () => sample(holdProblems(P, w), 10));
  await check('a place that changes hands frees its new owner\'s own, and hands the rest to them', () => captiveWorld((s, [h, j]) => {
    const out = [], mine = C.makeCaptain(s, 0), theirs = C.makeCaptain(s, j);
    const q = s.pois.find(p => p.owner === h && p.kind !== 'camp');
    C.takeCaptive(s, mine, h, { at: q });
    C.takeCaptive(s, theirs, h, { at: q });
    if (mine.hold?.at !== q.id || theirs.hold?.at !== q.id) return ['they could not be put there'];
    s.takePlace(q, 0);
    if (mine.hold) out.push('your captain is still held after you took the place');
    if (theirs.hold?.by !== 0) out.push(`their captive is held by ${theirs.hold?.by}, not you`);
    s.takePlace(q, h);
    if (theirs.hold?.by !== h) out.push('their captive did not change hands back');
    return out;
  }));
  await check('ransom, all three ways: yours bought back from a house, theirs offered for by theirs, and one house paying another', () => captiveWorld((s, [h, j]) => {
    const out = [], me = s.houses[0], H = s.houses[h], J = s.houses[j];
    const mine = C.makeCaptain(s, 0), lord = P.lordOf(s, h), other = C.makeCaptain(s, j);
    C.takeCaptive(s, mine, h);
    C.takeCaptive(s, lord, 0);
    C.takeCaptive(s, other, h);
    for (const p of [mine, lord, other]) if (p.hold) p.hold.askedAt = s.time - C.RIDE_T.askEvery - 1;
    me.gold = 5000; H.gold = 5000; J.gold = 20000;
    const price = C.ransomPrice(s, mine);
    s.offers.length = 0;
    C.tickRansoms(s);
    const yours = s.offers.find(o => /holds your captain/.test(o.title)), theirs = s.offers.find(o => /offers ransom for its lord/.test(o.title));
    if (!yours || !/is held at \w/.test(yours.text)) out.push(`no ask for your captain naming the place: ${yours?.text}`);
    if (!theirs) out.push('no offer for their lord');
    const gold = me.gold, held = H.gold;
    yours?.accept();
    if (mine.hold || me.gold !== gold - price || H.gold !== held + price) out.push(`your captain: ${mine.hold ? 'still held' : 'free'}, gold ${me.gold} of ${gold}`);
    theirs?.accept();
    if (lord.hold) out.push('their lord is still held after the offer was taken');
    if (other.hold) out.push(`${J.name} did not pay ${H.name} for its captain`);
    if (s.offers.some(o => o.text.includes(other.name))) out.push('you were asked about a captain that is none of your business');
    return out;
  }));
  // (V2-6's check 11, in place of V2-5b's: a lord is down in a settled fight only when their side lost half or more)
  await check('a settled fight takes a beaten house\'s lord about as often as the lords\' table says, downs them only after heavy losses, and never by the world\'s dice', () => captiveWorld((s, [h, j]) => {
    const own = s.rand.bind(s), T = C.SUCCESSION_T, near = s.pois.find(p => p.owner === j), out = [];
    const L0 = P.lordOf(s, h);
    let drawn = 0;
    const run = (n, share) => {
      const got = { taken: 0, killed: 0 };
      for (let i = 0; i < n; i++) {
        const L = P.lordOf(s, h);
        Object.assign(L, { born: null, hold: null, hurtUntil: 0, alive: true });
        s.rand = () => { drawn++; return own(); };
        C.fates(s, [{ side: h, won: false, men: 50, riders: [{ pid: L.pid, share }] }, { side: j, won: true, men: 100, riders: [] }], 'the ford', { near });
        s.rand = own;
        if (L.hold) { got.taken++; L.hold = null; } else if (!L.alive) { got.killed++; s.houses[h].lordPid = L.pid; L.alive = true; delete L.died; }
      }
      return got;
    };
    const few = run(100, 0.4);
    if (few.killed) out.push(`killed ${few.killed} times of 100 when their side lost under half`);
    if (Math.abs(few.taken / 100 - T.lordFate.standing.beaten[1]) > 0.15) out.push(`taken ${few.taken} of 100 after light losses`);
    const n = 300, share = 0.9, many = run(n, share), down = share * T.resolvedDownLord;
    const taken = down * (1 - T.lordFate.down.beaten[1]) + (1 - down) * T.lordFate.standing.beaten[1], killed = down * T.lordFate.down.beaten[1];
    if (Math.abs(many.taken / n - taken) > 0.12) out.push(`taken in ${many.taken} of ${n}, the table says about ${Math.round(taken * n)}`);
    if (!many.killed || Math.abs(many.killed / n - killed) > 0.08) out.push(`killed in ${many.killed} of ${n}, the table says about ${Math.round(killed * n)}`);
    if (drawn) out.push(`${drawn} draws of the world's own`);
    s.houses[h].lordPid = L0.pid;
    return out;
  }));
  await check('in a trial of arms nobody is killed or taken', () => captiveWorld((s, [h]) => {
    const out = [];
    for (let i = 0; i < 60; i++) {
      const c = C.makeCaptain(s, 0);
      C.fates(s, [{ side: 0, won: false, riders: [{ pid: c.pid, down: i % 2 === 0, hurt: i % 3 === 0 }] }, { side: h, won: true, men: 100, riders: [] }], 'the field', { trial: true });
      if (!c.alive || c.hold) out.push(`${c.name} was ${c.hold ? 'taken' : 'killed'}`);
    }
    return sample(out, 3);
  }));
  await check('a child lord in a seat that falls is taken in the keep', () => captiveWorld((s, [h]) => {
    const H = s.houses[h], L = P.lordOf(s, h), seat = H.seat;
    L.born = P.bornAt(s, 8);
    s.takePlace(seat, 0);
    return L.hold?.by === 0 && L.hold.at === seat.id ? [] : [`${L.name}: ${L.hold ? `held by ${L.hold.by} at ${s.byId[L.hold.at]?.name}` : 'not taken'}`];
  }));
  await check('old saves come up with their captives and wounds in one shape (every fixture), the outlaws\' captive too', async () => {
    const out = [];
    for (const name of ['save-v1.json', 'save-v1-people.json', 'save-v2-2.json', 'save-v2-5a.json', 'save-v2-5b.json', 'save-v2-3b.json']) {
      let file;
      try { file = await fixture(name); } catch (e) { console.info(`[checks] ${name}: ${e.message}`); continue; }
      let want = null;
      // (an old save of the first shape: your lord wounded, and one of your captains held by the outlaws)
      if (name === 'save-v1-people.json') {
        const bandits = file.houses.findIndex(H => H?.bandit), c = file.world.captains.find(c => c.side === 0 && c.alive && c.captive === undefined && !c.knighted);
        file.world.lordHurt = file.world.time + 100;
        // (a captain taken in the old game left their army)
        if (c) { c.captive = bandits; want = { name: c.name, by: bandits }; for (const a of file.armies) if (a.captain === c.id) a.captain = null; }
        else out.push(`${name}: no captain of yours to hold`);
      }
      await withLoaded(S.migrate(file), async (s, module) => {
        const Q = await module('./world/people.js');
        out.push(...holdProblems(Q, s).slice(0, 4).map(x => `${name}: ${x}`));
        if (!want) return;
        const p = s.people.find(p => p.name === want.name);
        if (p?.hold?.by !== want.by) out.push(`${name}: ${want.name} is not held by the outlaws`);
        if (!(Q.lordOf(s, 0).hurtUntil > s.time)) out.push(`${name}: your lord's wound was lost`);
        if (!s.people.some(p => p.kind === 'lord' && p.hold)) out.push(`${name}: the lord held in the file is not held`);
      });
    }
    return sample(out, 10);
  });
}

// ---- hero lines (V2_V3_DESIGN.md, "Hero lines, 2026-12-01") ----
async function honourLineChecks() {
  group = 'Hero lines';
  const T = await import('./world/honourst.js'), H = await import('./world/honours.js'), L = await import('./world/lordt.js'), { REACH_WORDS } = await import('./world/ridet.js');
  const P = await import('./world/people.js'), C = await import('./world/captains.js');
  await check('the table: four lines, each honour with its line and one reach, each branch in unbroken order, every path real, a captain\'s ten spaced by level', () => {
    const out = [], reachOf = { captain: 'own', champion: 'self', general: 'army', steward: 'place' };
    const keys = new Set(T.HONOURS.map(h => h.key));
    if (keys.size !== T.HONOURS.length) out.push('two honours share a key');
    for (const h of T.HONOURS) {
      if (!T.LINES[h.grp] || h.reach !== reachOf[h.grp] || !REACH_WORDS[h.reach]) out.push(`${h.key}: line ${h.grp}, reach ${h.reach}`);
      if (h.tier > 1 && !T.HONOURS.some(o => o.branch === h.branch && o.tier === h.tier - 1)) out.push(`${h.key}: no tier before it`);
    }
    const count = g => T.HONOURS.filter(h => h.grp === g).length;
    if (count('captain') !== 6 || count('champion') !== 7 || count('general') !== 12 || count('steward') !== 9) out.push(`lines hold ${['captain', 'champion', 'general', 'steward'].map(count)}`);
    for (const [k, list] of Object.entries(T.HONOUR_PATHS)) for (const key of list) if (!keys.has(key)) out.push(`path ${k}: no honour ${key}`);
    const at = T.HONOUR_T.captainAt;
    if (at.length !== T.HONOUR_T.most || at.some((l, i) => i && l <= at[i - 1])) out.push(`a captain's honours come at levels ${at}`);
    return out;
  });
  await check('a captain earns honours as his level rises, up to ten, from the Captain, Champion and General lines only; a lord none of his own', () => musterWorld(4, make => {
    const s = make(), out = [], at = T.HONOUR_T.captainAt, cap = level => ({ pid: 9100 + level, kind: 'captain', side: 0, name: `Cap ${level}`, level, alive: true, gone: false, upgrades: [] });
    for (const [level, want] of [[1, 0], [2, 1], [4, 3], [14, 10], [40, 10]]) if (H.owed(s, cap(level)) !== want) out.push(`level ${level}: owed ${H.owed(s, cap(level))}, not ${want}`);
    const c = cap(14);
    s.people.push(c);
    H.tickHonours(s);
    if (c.upgrades.length !== 10) out.push(`took ${c.upgrades.length}`);
    if (c.upgrades.some(k => !T.CAPTAIN_LINES.includes(T.honourRow(k).grp))) out.push('a captain took a Steward honour');
    for (const k of c.upgrades) { const h = T.honourRow(k); if (h.tier > 1 && !c.upgrades.slice(0, c.upgrades.indexOf(k)).some(o => T.honourRow(o).branch === h.branch && T.honourRow(o).tier === h.tier - 1)) out.push(`${k} before its tier below`); }
    c.upgrades = ['shieldwall', 'sethorse'];
    c.level = 5;
    H.tickHonours(s);
    if (!c.upgrades.includes('shieldwall') || !c.upgrades.includes('sethorse') || c.upgrades.length !== 4) out.push(`an old captain of level 5 now holds ${c.upgrades}`);
    return out;
  }));
  await check('a lord gets a General point for each level of his command and a Steward point for each level of his stewardship, spends them in that line, and never takes Captain or Champion; diplomacy and prowess give none', () => musterWorld(4, make => {
    const s = make(), out = [], me = P.lordOf(s, 0), lvl = pts => L.LORD_T.levels[pts];
    me.upgrades = [];
    me.skills = { command: lvl(2), stewardship: lvl(1), diplomacy: lvl(5), prowess: lvl(5) };
    H.tickHonours(s);
    const g = H.heldIn(me, 'general'), st = H.heldIn(me, 'steward');
    if (g !== 2 || st !== 1 || me.upgrades.length !== 3) out.push(`command 2, stewardship 1: ${g} General and ${st} Steward (${me.upgrades})`);
    if (me.upgrades.some(k => ['captain', 'champion'].includes(T.honourRow(k).grp))) out.push('a lord took a Captain or Champion honour');
    me.skills.command = lvl(3);
    H.tickHonours(s);
    if (H.heldIn(me, 'general') !== 3 || H.heldIn(me, 'steward') !== 1) out.push('a rise in command did not give a General point');
    me.skills.diplomacy = lvl(5); me.skills.prowess = lvl(5);
    const n = me.upgrades.length;
    H.tickHonours(s);
    if (me.upgrades.length !== n) out.push('diplomacy or prowess gave a point');
    // (carry-over: honours already held stay, and count in their line)
    me.upgrades = ['granary', 'laidup', 'feeds'];
    me.skills.stewardship = lvl(1);
    H.tickHonours(s);
    if (!['granary', 'laidup', 'feeds'].every(k => me.upgrades.includes(k))) out.push('an old lord lost an honour he held');
    return out;
  }));
  await check('the Captain line works on the regiment he leads only, and in fights: Steel in them halves morale lost, Seasoned gains experience half again, Bring them home sends a quarter more of the fallen home wounded', async () => {
    const out = [], { Battle } = await import('./battle.js'), { wound } = await import('./world/supply.js'), F = H.fieldEffects;
    const flat = () => 0; flat.cached = true; flat.raw = flat;
    const mk = keys => {
      const b = new Battle(flat, 3, { deploy: false, homes: [{ x: 0, z: 240 }, { x: 0, z: -240 }] });
      b.checkWinner = false;
      const mine = b.addRegiment(0, 'spear', 0, 60, Math.PI, { count: 40 }), other = b.addRegiment(0, 'spear', 80, 60, Math.PI, { count: 40 });
      b.addRegiment(1, 'spear', 0, -100, 0, { count: 40 });
      b.addRider(0, { name: 'Cap', alive: true, level: 3, xp: 0, kind: 'captain' }, 'command', mine, { effects: F({ upgrades: keys }) });
      return { b, mine, other };
    };
    const all = ['drilled', 'closeranks', 'steel', 'followme', 'seasoned', 'bringhome'], on = mk(all), off = mk([]);
    for (const k of all) { const e = on.b.honourIn(on.mine, k); if (!e || on.b.honourIn(on.other, k)) out.push(`${k}: ${e ? 'reached a regiment he does not lead' : 'did not reach his regiment'}`); }
    const lose = x => { const m0 = x.mine.morale; x.b.kill(x.mine.soldiers.find(s => !s.captain && s.alive)); return m0 - x.mine.morale; };
    const a = lose(on), c = lose(off);
    if (!(c > 0) || Math.abs(a / c - 0.5) > 0.02) out.push(`Steel in them: ${a} lost against ${c}, not half`);
    for (const x of [on, off]) { x.mine.fought = true; x.mine.xp = 0; }
    const g = x => x.b.veterans(0).find(v => v.reg === x.mine).gained;
    if (Math.abs(g(on) / g(off) - 1.5) > 0.01) out.push(`Seasoned: ${g(on)} against ${g(off)}`);
    if (on.b.veterans(0).find(v => v.reg === on.mine).mend !== 0.25 || off.b.veterans(0).find(v => v.reg === off.mine).mend !== 0) out.push('Bring them home does not mark his regiment');
    const unit = (mend) => ({ key: 'spear', name: 'Spears', count: 40 }), army = mend => ({ units: [{ key: 'spear', name: 'Spears', count: 20, ...(mend ? { mend } : {}) }], wounded: [] });
    const w1 = army(0.25), w0 = army(0);
    wound(w1, [unit()]); wound(w0, [unit()]);
    if (w0.wounded[0]?.count !== 7 || w1.wounded[0]?.count !== 12) out.push(`of 20 fallen ${w0.wounded[0]?.count} come home wounded (7), with Bring them home ${w1.wounded[0]?.count} (12)`);
    return out;
  });

  await check('the Champion line works on himself: hit points and blows, less damage taken, enemies beside him lose heart; none of it on a regiment', async () => {
    const out = [], { Battle } = await import('./battle.js'), F = H.fieldEffects;
    const flat = () => 0; flat.cached = true; flat.raw = flat;
    const mk = keys => {
      const b = new Battle(flat, 3, { deploy: false, homes: [{ x: 0, z: 240 }, { x: 0, z: -240 }] });
      b.checkWinner = false;
      const hero = b.addRiderHero(0, { name: 'Champ', alive: true, level: 3, xp: 0, kind: 'captain' }, 'command', { level: 3, effects: [...T.HONOUR_PATHS.captain.length ? [] : [], ...F({ upgrades: keys })], at: { x: 0, z: 0, angle: Math.PI } });
      return { b, hero };
    };
    const line = ['hardy', 'heavy', 'mail', 'fearsome', 'duelist', 'hardtokill', 'mountain'], on = mk(line), off = mk([]);
    if (Math.abs(on.hero.soldiers[0].hp / off.hero.soldiers[0].hp - 1.3 * 1.5) > 1e-6) out.push(`hit points ${on.hero.soldiers[0].hp} against ${off.hero.soldiers[0].hp}`);
    if (Math.abs(on.hero.T.dmg / off.hero.T.dmg - 1.3 * 1.5) > 1e-6) out.push(`blows ${on.hero.T.dmg} against ${off.hero.T.dmg}`);
    const taken = x => { const s = x.hero.soldiers[0], h0 = s.hp; x.b.hurt(s, 10, null); return h0 - s.hp; };
    if (Math.abs(taken(on) - 8) > 1e-9 || Math.abs(taken(off) - 10) > 1e-9) out.push('Mail beneath is not 20% less damage taken');
    const near = on.b.addRegiment(1, 'spear', 10, 0, 0, { count: 20 }), far = on.b.addRegiment(1, 'spear', 120, 0, 0, { count: 20 }), m0 = [near.morale, far.morale];
    for (let t = 0; t < 4; t += 0.05) on.b.fearTick(0.05);
    if (!(near.morale < m0[0] - 6) || far.morale !== m0[1]) out.push(`Fearsome: near ${near.morale} from ${m0[0]}, far ${far.morale} from ${m0[1]}`);
    const reg = on.b.addRegiment(0, 'spear', -60, 0, Math.PI, { count: 20 });
    if (on.b.honourIn(reg, 'hardy') || on.b.honourIn(on.hero.soldiers[0].reg, 'mountain')) out.push('a Champion honour reached a regiment');
    return out;
  });

  await check('personal Champion honours and a captain’s duel level follow him into and out of the ranks', async () => {
    const { Battle } = await import('./battle.js');
    const flat = () => 0; flat.cached = true; flat.raw = flat;
    function blows(upgrades, pose) {
      const b = new Battle(flat, 3, { deploy: false });
      const foot = side => b.addRegiment(side, 'spear', 0, side ? -10 : 10, side ? 0 : Math.PI, { count: 8 });
      const own = foot(0), enemy = foot(1);
      const cap = { name: 'Captain', level: 3, alive: true, upgrades };
      const foe = { name: 'Opponent', level: 3, alive: true };
      const hero = b.addRiderHero(0, cap, 'command', { effects: H.fieldEffects(cap) });
      const opponent = b.addRiderHero(1, foe, 'command');
      const rider = person => b.riders.find(r => r.person === person);
      if (pose !== 'alone') {
        if (!b.joinHero(hero, own).ok || !b.joinHero(opponent, enemy).ok) throw new Error('Could not join the test regiments');
        if (pose === 'after leaving' && !b.leaveRegiment(rider(cap)).ok) throw new Error('Could not leave the test regiment');
      }
      function hit(attacker, target, duel = false) {
        attacker.x = target.x = 0;
        attacker.z = 1.8; target.z = 0; attacker.cd = 0;
        b.rand = () => 0;  // force the same landed hit in both battles
        const hp = target.hp;
        if (duel) b.duelStep(attacker, 0.05);
        else b.strike(attacker, target);
        const damage = hp - target.hp;
        target.hp = hp;
        return damage;
      }
      const a = rider(cap).soldier, t = rider(foe).soldier;
      const melee = hit(a, t), againstFoot = hit(a, enemy.soldiers[0]), byFoot = hit(own.soldiers[0], t);
      b.challenge(0, cap);
      return { melee, againstFoot, byFoot, duel: hit(b.duel.a, b.duel.b, true), health: b.duel.a.hp };
    }
    const out = [];
    for (const pose of ['alone', 'joined', 'after leaving']) {
      const off = blows([], pose);
      if (off.duel !== 8 || off.health !== 58) out.push(pose + ': level 3 captain entered the duel with ' + off.health + ' health and hit for ' + off.duel);
      // Each row gives expected multipliers for general damage, extra damage to a hero, and health.
      for (const [upgrades, power, versusHero, health] of [
        [['duelist'], 1, 2, 1], [['heavy'], 1.3, 1, 1], [['mountain'], 1.5, 1, 1.5], [['hardy'], 1, 1, 1.3],
        [['heavy', 'mountain', 'hardy', 'duelist'], 1.3 * 1.5, 2, 1.3 * 1.5],
      ]) {
        const on = blows(upgrades, pose);
        for (const [kind, multiplier] of Object.entries({ melee: power * versusHero, againstFoot: power, byFoot: 1, duel: power * versusHero, health })) {
          if (!(off[kind] > 0) || Math.abs(on[kind] - off[kind] * multiplier) > 1e-6) out.push(pose + ' ' + upgrades + ' ' + kind + ': ' + off[kind] + ' becomes ' + on[kind]);
        }
      }
    }
    return out;
  });

  await check('the honours sheet shows a captain the Captain, Champion and General lines, a lord General and Steward only with his points, each line and honour saying where it reaches', () => musterWorld(4, async make => {
    const s = make(), out = [], S = await import('./honoursheet.js'), me = P.lordOf(s, 0), box = () => document.getElementById('honours')?.innerHTML || '';
    const cap = { pid: 9301, kind: 'captain', side: 0, name: 'Sheet Cap', level: 6, alive: true, gone: false, upgrades: [], traits: [] };
    s.people.push(cap);
    H.tickHonours(s);
    S.openHonours(s, cap.pid);
    let html = box();
    for (const line of ['Captain', 'Champion', 'General']) if (!html.includes(`>${line} <small`)) out.push(`a captain's sheet has no ${line} line`);
    if (html.includes('>Steward <small')) out.push('a captain\'s sheet offers the Steward line');
    if (!/reaches his regiment/.test(html) || !/reaches himself/.test(html) || !/reaches the whole army/.test(html)) out.push('the lines do not say where they reach');
    if (/undefined/.test(html)) out.push('the sheet says "undefined"');
    me.upgrades = [];
    me.skills = { command: L.LORD_T.levels[2], stewardship: L.LORD_T.levels[1], diplomacy: 0, prowess: 0 };
    H.tickHonours(s);
    S.openHonours(s, me.pid);
    html = box();
    for (const line of ['General', 'Steward']) if (!html.includes(`>${line} <small`)) out.push(`a lord's sheet has no ${line} line`);
    if (html.includes('>Captain <small') || html.includes('>Champion <small')) out.push('a lord\'s sheet offers Captain or Champion');
    if (!/General points 2 of 2 spent, Steward 1 of 1/.test(html)) out.push('a lord\'s sheet does not say his points');
    if (/undefined/.test(html)) out.push('the lord\'s sheet says "undefined"');
    S.closeHonours();
    const hover = C.riderHover(s, Object.assign(cap, { upgrades: ['drilled', 'hardy'] }));
    if (!/Captain line, reaches his regiment/.test(hover)) out.push('the hover does not name a Captain honour\'s line and reach');
    return out;
  }));
  await check('vassals, jarls and the north\'s king are lords too: General and Steward points, none of the Captain or Champion lines, a fixed level by rank where they have no skills', () => musterWorld(4, make => {
    const s = make(), out = [];
    const base = () => ({ side: 0, alive: true, gone: false, upgrades: [], traits: [] });
    const vassal = { ...base(), pid: 9401, kind: 'vassal', name: 'Vas', title: 2, level: 1 }, jarl = { ...base(), pid: 9402, kind: 'captain', jarl: true, name: 'Jarl', level: 5 }, king = { ...base(), pid: 9403, kind: 'captain', name: 'Askar', level: 5 };
    s.north = { ...(s.north || {}), king: king.pid };
    s.people.push(vassal, jarl, king);
    for (const [p, want] of [[vassal, 2], [jarl, 4], [king, 4]]) {
      const pts = H.pointsOf(s, p);
      if (!H.pointLord(s, p) || pts.general !== want || pts.steward !== want) out.push(`${p.name}: points ${pts.general}/${pts.steward}, not ${want}/${want}`);
    }
    H.tickHonours(s);
    for (const [p, g, st] of [[vassal, 2, 2], [jarl, 4, 4], [king, 4, 4]]) {
      if (H.heldIn(p, 'general') !== g || H.heldIn(p, 'steward') !== st || p.upgrades.length !== g + st) out.push(`${p.name} holds ${H.heldIn(p, 'general')} General and ${H.heldIn(p, 'steward')} Steward of ${g}/${st}`);
      if (p.upgrades.some(k => ['captain', 'champion'].includes(T.honourRow(k).grp))) out.push(`${p.name} took a Captain or Champion honour`);
    }
    return out;
  }));
  await check('lords and mages pick up the five traits as captains do, and a trait helps what he leads: his regiment seated, himself alone', async () => {
    const out = [], { Battle } = await import('./battle.js'), C = await import('./world/captains.js');
    const flat = () => 0; flat.cached = true; flat.raw = flat;
    const b = new Battle(flat, 3, { deploy: false, homes: [{ x: 0, z: 240 }, { x: 0, z: -240 }] });
    b.checkWinner = false;
    const lord = { name: 'Lord', alive: true, kind: 'lord', traits: [] }, reg = b.addRiderHero(0, lord, 'lord'), R = b.riders.find(q => q.reg === reg);
    reg.kills = 12; reg.fought = true;
    const rep = b.riderReport(R, { won: true });
    if (rep.earned !== 'killer') out.push(`a lord who cut down twelve earned ${rep.earned}`);
    lord.traits = ['killer'];
    if (b.riderReport(R, { won: true }).earned === 'killer') out.push('a trait he has was earned again');
    const b2 = new Battle(flat, 3, { deploy: false, homes: [{ x: 0, z: 240 }, { x: 0, z: -240 }] });
    b2.checkWinner = false;
    const alone = b2.addRiderHero(0, { name: 'Maud', alive: true, kind: 'lord', traits: ['killer'] }, 'lord', { effects: [{ key: 'killer', name: 'killer', n: 1, reach: 'own' }] }), line = b2.addRegiment(0, 'spear', 0, 60, Math.PI, { count: 30 });
    if (!b2.hasTrait(alone, 'killer') || b2.hasTrait(line, 'killer')) out.push('a lone hero\'s trait does not help himself alone');
    b2.joinHero(alone, line);
    if (!b2.hasTrait(line, 'killer')) out.push('a joined hero\'s trait does not help his regiment');
    return out;
  });
}

async function riderChecks(w) {
  group = 'Riders';
  await check('the bench: with a captain on one side and a captain and a lord on the other, six fights come out to the number (tools/fieldbench.html)', async () => {
    const frame = document.createElement('iframe');
    frame.style.display = 'none';
    frame.src = new URL('../tools/fieldbench.html', import.meta.url).href;
    document.body.appendChild(frame);
    try {
      const t0 = performance.now();
      while (!frame.contentWindow?.READY) {
        if (performance.now() - t0 > 60000) return ['the bench did not load in a minute (a site without tools/ has none: run it by hand)'];
        await new Promise(r => setTimeout(r, 200));
      }
      const r = await frame.contentWindow.riderBench();
      return r.differ.map(d => `seed ${d.seed}: ${JSON.stringify(d.got).slice(0, 200)}, not ${JSON.stringify(d.want).slice(0, 200)}`);
    } finally { frame.remove(); }
  });
  if (!w?.pois) return;
  await honourLineChecks();
  const P = await import('./world/people.js'), C = await import('./world/captains.js'), M = await import('./world/muster.js'), SV = await import('./world/save.js');
  const { headcount } = await import('./world/world.js');
  await check('every army\'s captain and lord are what its list of riders says, and everyone on a list is alive, free, grown and with one army or place only', () => sample(riderProblems(P, C, w)));
  await check('every army of twenty men or more has a commander, first among its riders', () => sample(w.armies
    .filter(a => !a.gone && !a.wagon && a.mode !== 'wagon' && !a.northJoin && !a.noCaptain && headcount(a.units) >= 20)
    .filter(a => P.personOf(w, a.riders?.[0])?.kind !== 'captain').map(a => `${a.name} (${headcount(a.units)} men): ${(a.riders || []).map(pid => P.nameOf(w, pid)).join(', ') || 'nobody'}`)));
  const spears = n => [{ key: 'spear', count: n, name: 'Spears' }];
  await check('your lord ticked onto an army away from him waits, joins when it passes where he is, and rides home when unticked', () => musterWorld(4, make => {
    const s = make(), out = [], me = P.lordOf(s, 0), seat = s.lordAt(), far = s.held.find(q => q !== seat);
    const a = s.spawnArmy(0, spears(40), far, 'Spears out');
    const r = C.ride(s, a, null, true);
    if (!r.ok || !a.lordWaits || a.riders.includes(me.pid) || a.lord === 0) out.push(`ticked far off: ${r.why || r.text}, waits ${a.lordWaits}, lord ${a.lord}`);
    a.at = a.last = seat;
    C.tickLordWaits(s);
    if (a.lordWaits || a.lord !== 0 || !a.riders.includes(me.pid) || a.riders[0] === me.pid) out.push(`passing him: waits ${a.lordWaits}, riders ${a.riders.map(p => P.nameOf(s, p)).join(', ')}`);
    if (s.lordAt() !== seat) out.push(`he is at ${s.lordAt()?.name}, not ${seat.name}`);
    C.ride(s, a, null, false);
    if (a.lord === 0 || s.lordAt() !== seat) out.push(`unticked: lord ${a.lord}, at ${s.lordAt()?.name}`);
    return [...out, ...riderProblems(P, C, s).slice(0, 4)];
  }));
  await check('armies that join keep both captains, the better commanding; a place takes in an army\'s riders; removing one sends them home', () => musterWorld(3, make => {
    const s = make(), out = [], p = s.held[1];
    const a = s.spawnArmy(0, spears(30), p, 'One'), b = s.spawnArmy(0, spears(30), p, 'Two');
    const ca = C.captainOf(s, a), cb = C.captainOf(s, b);
    cb.xp = 500;
    s.join(a, b, true);
    if (!a.riders.includes(ca.pid) || !a.riders.includes(cb.pid) || a.riders[0] !== cb.pid || a.captain !== cb.id) out.push(`joined: ${a.riders.map(x => P.nameOf(s, x)).join(', ')}`);
    C.lodge(s, a, p);
    s.removeArmy(a);
    if (!p.riders.includes(ca.pid) || ca.army !== null) out.push('they did not wait in the place');
    const c = s.spawnArmy(0, spears(30), p, 'Three'), cc = C.captainOf(s, c);
    s.removeArmy(c);
    if (cc.army !== null) out.push(`${cc.name} still says army ${cc.army}`);
    return [...out, ...riderProblems(P, C, s).slice(0, 4)];
  }));
  await check('a house\'s lord rides with its hosts of 120 or more and its grown kin with great ones, a child lord with none; your child lord cannot be ticked', () => musterWorld(2, make => {
    const s = make(), out = [], T = C.RIDE_T, h = s.houses.find(H => H.index && !H.bandit && H.trait !== 'hothead' && H.alive !== false).index, at = s.pois.find(q => q.owner === h);
    const L = P.lordOf(s, h), lordOn = a => a.riders.includes(L.pid);
    const small = s.spawnArmy(h, spears(T.lordFrom - 1), at, 'Small');
    if (lordOn(small)) out.push('the lord rides with a small host');
    const big = s.spawnArmy(h, spears(T.kinFrom), at, 'Great');
    for (const p of C.ridersFor(s, h, big, { kin: true })) C.board(s, big, p);
    const kin = big.riders.map(x => P.personOf(s, x)).filter(p => p.kind === 'kin');
    if (!lordOn(big) || big.lord !== h) out.push('the lord does not ride with a great host');
    if (kin.length > T.kinMax) out.push(`${kin.length} kin ride`);
    if (kin.includes(P.heirOf(s, h))) out.push('its heir rides, and they are no hothead');
    s.removeArmy(big);
    L.born = s.time;   // (a child)
    const again = s.spawnArmy(h, spears(300), at, 'Led by a captain');
    if (again.lord !== null || lordOn(again) || !again.captain) out.push(`a child lord: lord ${again.lord}`);
    const me = P.lordOf(s, 0);
    me.born = s.time;
    const row = M.riderRows(s, {}).find(r => r.person === me);
    if (!row || row.ok || !/a child/.test(row.why)) out.push(`your child lord's row: ${row?.ok} ${row?.why}`);
    return out;
  }));
  await check('no child lord rides anywhere, in this world or on a battle\'s field', () => {
    const out = [], kids = new Set(w.people.filter(p => p.alive && p.kind === 'lord' && !P.isGrown(w, p)).map(p => p.pid));
    for (const a of w.armies) if (!a.gone) for (const pid of a.riders || []) if (kids.has(pid)) out.push(`${P.nameOf(w, pid)} rides with ${a.name}`);
    for (const q of w.pois) for (const R of q.town?.battle.riders || []) if (kids.has(R.person.pid)) out.push(`${R.person.name} is on the field at ${q.name}`);
    return out;
  });
  await check('a muster ticks the commander and nobody else; a host\'s riders wait with it, ride out when it marches and are home when it is disbanded', () => musterWorld(3, make => {
    const s = make(), out = [], dest = s.held[1];
    s.checkRank();
    const idle = s.spawnArmy(0, spears(30), dest, 'To lodge'), cap = C.captainOf(s, idle);
    s.removeArmy(idle);
    const rows = M.musterRows(s, dest), picks = M.defaultPicks(rows, s, null), mine = [...picks].filter(k => k.startsWith('r:'));
    if (mine.length !== 1 || mine[0] !== `r:${cap.pid}`) out.push(`ticked from the start: ${mine.join()}`);
    for (const r of rows) if (r.group !== 'riders' && r.group !== 'here') picks.delete(r.key);
    if (!dest.town) s.makeTown(dest, { kind: dest.kind });
    dest.town.addTroops(spears(40), 0);
    const call = M.musterHost(s, dest, new Set(['here', `r:${cap.pid}`]));
    if (!call.ok) return [`no muster at ${dest.name}: ${call.why}`];
    const H = call.host;
    if (!H.riders.includes(cap.pid) || !dest.riders?.includes(cap.pid)) out.push(`mustered: host riders ${H.riders}, waiting there ${dest.riders}`);
    const army = M.marchHost(s, H.id, dest, 0);
    if (!army || army.riders[0] !== cap.pid) out.push(`marched: ${army?.riders.map(x => P.nameOf(s, x)).join(', ')}`);
    M.disbandHost(s, H.id);
    if (w && cap.army !== null && !s.armies.some(a => !a.gone && a.riders.includes(cap.pid))) out.push('disbanded, they still say they ride');
    return [...out, ...riderProblems(P, C, s).slice(0, 4)];
  }));
  await check('old saves come up with riders: each army its captain and the lord who rode with it, no host or place with any but its own (tools/fixtures)', async () => {
    const out = [], S = await import('./world/saveslots.js');
    for (const name of ['save-v1.json', 'save-v1-people.json', 'save-v2-5a.json']) {
      let file;
      try { file = await fixture(name); } catch (e) { console.info(`[checks] no fixture ${name}: ${e.message}`); continue; }
      await withLoaded(S.migrate(file), async (v, module) => {
        const Q = await module('./world/people.js'), K = await module('./world/captains.js');
        out.push(...riderProblems(Q, K, v).slice(0, 4).map(t => `${name}: ${t}`));
        // (the first fixture's only army is a caravan)
        if (name !== 'save-v1.json' && !v.armies.some(a => a.riders?.length)) out.push(`${name}: no army has a rider`);
        if (name !== 'save-v2-5a.json') return;
        if (!v.armies.some(a => a.riders?.length >= 3)) out.push(`${name}: no army with three riders`);
        if (!v.hosts?.some(H => H.riders?.length)) out.push(`${name}: no host with riders waiting`);
        if (!v.pois.some(q => q.riders?.length)) out.push(`${name}: nobody waiting in a place`);
        if (!v.hosts?.some(H => H.lordWaits)) out.push(`${name}: your lord waits on no host`);
      });
    }
    return out;
  });
  await check('a captain seated with a village regiment is not saved as one of its men: a reload has the same regiment, not one more', () => musterWorld(1, async make => {
    const s = make(), p = s.held[1] || s.home, out = [];
    if (!p.town) s.makeTown(p, { kind: p.kind });
    const regs = p.town.addTroops(spears(20), 0, { stand: 40 }), c = C.makeCaptain(s, 0);
    (p.riders ||= []).push(c.pid);
    s.fieldVillage(p, 0, p.riders, regs, 0);
    const reg = p.town.battle.regs.find(r => r.side === 0 && r.soldiers.some(x => x.captain === c));
    if (!reg) return { warn: ['the captain was not seated'] };
    const men = reg.alive, left = p.town.survivorsOf({ regs: [reg] })[0]?.count;
    if (left !== men) out.push(`${men} men, ${left} counted when they leave`);
    await withLoaded(SV.snapshot(s), v => {
      const t = v.pois.find(x => x.name === p.name).town, got = t.battle.regs.find(r => r.side === 0 && r.name === reg.name);
      if (got?.alive !== men) out.push(`${men} men saved, ${got?.alive} loaded`);
    });
    const marched = p.town.takeTroops([reg])[0]?.count;
    if (marched !== men) out.push(`${men} men, ${marched} marched out`);
    return out;
  }));
  await check('a save and reload gives back every rider, every waiting tick and everyone waiting in a place', () => musterWorld(3, async make => {
    const s = make(), out = [], far = s.held[2];
    const a = s.spawnArmy(0, spears(40), far, 'Waiting for me');
    C.ride(s, a, null, true);
    const b = s.spawnArmy(0, spears(40), s.held[1], 'Gone in');
    const cb = C.captainOf(s, b);
    C.lodge(s, b, s.held[1]);
    s.removeArmy(b);
    return withLoaded(SV.snapshot(s), v => {
      const a2 = v.armies.find(x => x.id === a.id), q = v.pois.find(x => x.name === s.held[1].name);
      if (!a2 || String(a2.riders) !== String(a.riders) || !!a2.lordWaits !== true || a2.captain !== a.captain) out.push(`the army: ${a2?.riders} ${a2?.lordWaits}`);
      if (!q?.riders?.includes(cb.pid)) out.push(`waiting in ${s.held[1].name}: ${q?.riders}`);
      return out;
    });
  }));
}

// ---- succession (specs/V2_6_DEATH_AND_SUCCESSION.md) ----

// What is wrong with the leanings of world w as it stands.
function leaningProblems(P, w) {
  const out = [];
  if (w.houses[0].trait !== 'player') out.push(`your house leans: ${w.houses[0].trait}`);
  for (const H of w.houses) {
    for (const k of ['lordAlive', 'blurb', 'taunts']) if (k in H && !H.invader && !(k === 'blurb' && !H[k])) out.push(`${H.name} still has ${k}`);
    if (!P.leans(w, H.index) || H.alive === false) continue;
    const L = P.lordOf(w, H.index);
    if (H.trait !== L.leaning) out.push(`${H.name} is ${H.trait}, its lord ${L.name} a ${L.leaning}`);
    if (!P.LEANINGS.includes(H.founded)) out.push(`${H.name}: founded ${H.founded}`);
  }
  for (const p of w.people) {
    if (p.family > 0 && P.leans(w, p.family) && !P.LEANINGS.includes(p.leaning)) out.push(`${p.name} of ${w.houses[p.family].name} has no leaning`);
    if (p.family === 0 && p.leaning) out.push(`${p.name} of your house leans: ${p.leaning}`);
  }
  return out;
}

async function successionChecks(w) {
  const P = await import('./world/people.js'), C = await import('./world/captains.js'), O = await import('./world/opinion.js'), V = await import('./world/vassals.js');
  const S = await import('./world/saveslots.js'), SV = await import('./world/save.js'), { Battle } = await import('./battle.js');
  const T = P.SUCCESSION_T;
  group = 'Succession';
  await check('a lord keeps their feet while any of their guard lives, falls once nobody is left, and a duel with a lord in it ends', () => {
    const out = [], flat = () => 0;
    const field = () => {
      const b = new Battle(flat, 3, { deploy: false });
      const mine = b.addRegiment(0, 'spear', 0, 40, Math.PI, { count: 10 }), theirs = b.addRegiment(1, 'spear', 0, -40, 0, { count: 10 });
      const lord = b.setLord(0, { name: 'Check Lord', alive: true, side: 0 }, mine), capt = b.setCaptain(1, { name: 'Check Captain', level: 2, xp: 40, alive: true, traits: [] }, theirs);
      return { b, mine, theirs, lord, capt };
    };
    let F = field();
    F.b.hurt(F.lord, 999);
    if (!F.lord.alive || F.lord.hp !== 1) out.push(`with their guard standing the lord has ${F.lord.hp} hit points, alive ${F.lord.alive}`);
    for (const s of F.mine.soldiers.filter(s => !s.captain)) F.b.kill(s);
    F.b.updateRegiment(F.mine, 0.05);
    if (F.lord.alive) out.push('their guard dead to the last man, the lord still stands');
    F = field();
    F.b.challenge(0, { name: 'x', level: 2 });
    let t = 0;
    while (F.b.duel && !F.b.duel.over && t < 60) { F.b.step(0.05); t += 0.05; }
    if (!F.b.duel?.over) out.push(`a duel between a lord and a captain is not over after ${Math.round(t)} s`);
    return out;
  });
  if (!w?.pois) return;
  await check('every great house\'s temper is its lord\'s leaning; everyone of a great family but yours leans; no old taunts, blurb or lordAlive', () => sample(leaningProblems(P, w), 10));
  await check('every captain and vassal has their years, and nobody has died of age before the floor', () => sample([
    ...w.people.filter(p => (p.kind === 'captain' || p.kind === 'vassal') && (typeof p.born !== 'number' || typeof p.span !== 'number')).map(p => `${p.name}: born ${p.born}, span ${p.span}`),
    ...w.people.filter(p => p.died?.how === 'age' && p.died.at < P.PEOPLE_T.firstAgeDeath * 60).map(p => `${p.name} died of age at ${p.died.at} s`)]));
  const realm = s => JSON.stringify([s.pois.map(p => [p.name, p.owner, p.vassal]), s.houses.map(H => [H.name, Math.round(H.gold)]), s.charters]);
  await check('a lord\'s death, yours or a house\'s: the heir named just before takes their place, the dead is recorded, and the realm is untouched', () => familyWorld(s => {
    const out = [];
    s.time = 3000;
    for (const h of [0, s.houses.findIndex((H, i) => i && !H.bandit && !H.invader)]) {
      const H = s.houses[h], D = P.lordOf(s, h), heir = P.heirOf(s, h), before = realm(s), r = s.lordDies(h, 'battle', 'the ford');
      if (r.heir !== heir || H.lordPid !== heir.pid || P.lordOf(s, h) !== heir || heir.kind !== 'lord') out.push(`${H.name}: ${r.heir.name}, not ${heir?.name}`);
      if (H.lord !== (h === 0 ? 'You' : heir.name)) out.push(`${H.name} shows ${H.lord}`);
      if (D.alive || D.died?.how !== 'battle' || D.died.where !== 'the ford') out.push(`${D.name}: alive ${D.alive}, ${JSON.stringify(D.died)}`);
      if (realm(s) !== before) out.push(`${H.name}: the realm changed with the lord`);
    }
    return out;
  }));
  await check('everyone who had a view of the dead lord has one of the heir, with a carried reason within its bounds', () => familyWorld(s => {
    const out = [];
    s.time = 3000;
    const h = s.houses.findIndex((H, i) => i && !H.bandit && !H.invader), D = P.lordOf(s, h);
    const others = s.people.filter(p => p.alive && p !== D && p.kind !== 'folk' && O.met(s, p, D) && !O.tooYoung(s, p));
    for (const p of others.slice(0, 6)) O.markOn(s, p, D, 30, 'A check\'s warmth', Infinity);
    const heir = s.lordDies(h, 'age').heir;
    for (const p of others) {
      if (p === heir || !p.alive) continue;
      const carried = (p.marks || []).filter(m => m.of === heir.pid && (m.kind === 'carry' || m.kind === 'stranger'));
      if (carried.some(m => m.kind === 'carry' && Math.abs(m.n) > T.carryMax)) out.push(`${p.name}: carries ${carried.map(m => m.n)}`);
      if (!O.opinionOf(s, p, heir)) out.push(`${p.name} has no view of ${heir.name}`);
    }
    for (const p of others.slice(0, 6)) if (p !== heir && !(p.marks || []).some(m => m.of === heir.pid && (m.kind === 'carry' || m.kind === 'stranger'))) out.push(`${p.name} warmed to the dead and carries nothing`);
    return sample(out);
  }));
  // Three vassals of a throwaway realm, made as cold toward you as a check wants.
  const vassalRealm = fn => musterWorld(4, async make => {
    const s = make();
    s.time = 5000;
    const places = s.held.filter(p => p !== s.home).slice(0, 3);
    const vs = places.map(p => { if (!p.town) s.makeTown(p, { kind: p.kind }); return s.grant(p, null); }).filter(Boolean);
    // (these compare your vassals' views of you and of your heir: your lord's "way with people", earned by the grants, is set aside)
    (await import('./world/people.js')).lordOf(s, 0).skills.diplomacy = 0;
    return vs.length === 3 ? fn(s, vs) : [`only ${vs.length} vassals could be made`];
  });
  await check('nobody rises because of a death: hatred of the dead lord carries to no faction, and warmth lost with them is forgiven in three steps', () => vassalRealm((s, vs) => {
    const out = [], me = P.lordOf(s, 0), heir = P.heirOf(s, 0), line = V.FACTION_ANGER + 7;
    // Each vassal's view without anything remembered (their temper, dues and the rest) is the same of you and of your heir.
    // (their ordinary wants are set aside, and they stand 7 above the line: over the ten minutes a want or a feud of
    // their own would else take them across it; the hatred carried, -10, or the gifts lost, -20, still would)
    for (const v of vs) { v.want = null; v.marks = v.marks.filter(m => m.of !== me.pid && m.of !== heir.pid); }
    O.stale(s);
    const bare = vs.map(v => O.opinionOf(s, v, me).total);
    // The first two would stand just above the line with your heir, and hated you (-40): hatred carries nothing to a rising.
    vs.slice(0, 2).forEach((v, k) => {
      O.markOn(s, v, heir, line - bare[k], 'A check\'s liking', Infinity);
      O.markOn(s, v, me, -40 - bare[k], 'A check\'s old wrong', Infinity);
    });
    // The third stands just above the line with you, 20 of it your gifts, which go to the grave with you.
    const warm = vs[2];
    for (const q of [me, heir]) O.markOn(s, warm, q, line - 20 - bare[2], 'A check\'s standing', Infinity);
    O.markOn(s, warm, me, 20, 'A check\'s gifts', Infinity);
    // (the hover names what the dead lord was to the new one, or "the old lord" when no kinship is known)
    const kin = P.relationTo(s, me, heir), named = /^kins/.test(kin) ? 'the old lord' : `your ${kin}`;
    s.lordDies(0, 'battle');
    const t0 = s.time;
    const hold = warm.grace?.n ?? 0;
    if (hold && !V.graceWords(s, warm).startsWith(`Slow to rise, for ${named}'s sake`)) out.push(`the dead lord was ${named}; the hover says: ${V.graceWords(s, warm)}`);
    if (hold) { const was = warm.grace.word; delete warm.grace.word; if (!V.graceWords(s, warm).startsWith("Slow to rise, for the old lord's sake")) out.push(`with no kinship known it says: ${V.graceWords(s, warm)}`); warm.grace.word = was; }
    for (const [at, want] of [[9, hold], [12, Math.floor(hold * T.graceHalfShare)], [17, Math.floor(hold * T.graceQuarterShare)], [21, 0]]) {
      s.time = t0 + at * 60;
      const G = V.graceNow(s, warm);
      if (G.n !== want) out.push(`at ${at} minutes the grace is ${G.n}, not ${want} (fall ${hold})`);
      const words = V.graceWords(s, warm);
      if (want && !new RegExp(`\\(\\+${want}, ${Math.ceil(G.left / 60)} min\\)`).test(words)) out.push(`at ${at} minutes the hover says: ${words}`);
    }
    s.time = t0;
    for (let k = 0; k < 120; k++) { s.time += 5; V.tickVassals(s, 5); }
    if (s.faction) out.push(`a faction formed within ten minutes of the death: ${s.faction.members}`);
    return out;
  }));
  await check('what was felt for lands, titles and seats becomes one loyalty to the old lord that fades in twenty minutes; the seat warms again once confirmed', () => vassalRealm((s, vs) => {
    const out = [], v = vs[0], me = P.lordOf(s, 0);
    const lines = () => { O.stale(s); return O.opinionOf(s, v, P.lordOf(s, 0)).why; };
    v.council = true; v.seat = 'steward';
    V.mark(s, v, 10, 'Raised to baron', Infinity);
    const gaveThem = v.marks.filter(m => m.of === me.pid && /^(Given|Raised to) /.test(m.text)).reduce((n, m) => n + m.n, 0), seat = V.seatWarmth(v);
    s.lordDies(0, 'battle');
    const loyal = () => lines().find(([, t]) => /^Loyalty to /.test(t))?.[0] || 0;
    if (loyal() !== Math.round(gaveThem + seat)) out.push(`loyalty is ${loyal()}, not ${Math.round(gaveThem + seat)}: ${lines().map(r => r.join(' ')).join(' | ')}`);
    if (lines().some(([, t]) => /^(Given|Raised to|Holds) |A seat on your council/.test(t))) out.push(`something still counts at full weight: ${lines().map(r => r.join(' ')).join(' | ')}`);
    const t0 = s.time;
    s.time = t0 + P.SUCCESSION_T.loyaltyFade / 2;
    if (Math.abs(loyal() - (gaveThem + seat) / 2) > 1) out.push(`half way it is ${loyal()}`);
    s.time = t0 + P.SUCCESSION_T.loyaltyFade + 1;
    if (loyal()) out.push(`after twenty minutes it is still ${loyal()}`);
    const r = s.vassalAct(v, 'seat', 'steward');
    if (!r.ok || !lines().some(([, t]) => /A seat on your council/.test(t))) out.push(`the seat was not confirmed: ${r.text}`);
    return out;
  }));
  await check('the fight card says what your riders risk, and in a trial of arms that none is killed or taken', () => vassalRealm(async s => {
    const M = await import('./campaign.js'), me = P.lordOf(s, 0), out = [];
    const field = M.riskLines(s, [me], {}).join(' '), trial = M.riskLines(s, [me], { trial: 1 }).join(' ');
    if (!/At risk for you: .*taken \(about 1 in \d+\)/.test(field)) out.push(`in a battle: ${field}`);
    if (/about 1 in|may be taken|guard/.test(trial) || !/nobody of yours is killed or taken.*hurt instead.*no grudge/.test(trial)) out.push(`in a trial: ${trial}`);
    if (M.riskLines(s, [], { trial: 1 }).length) out.push('with none of yours riding it still speaks');
    return out;
  }));
  await check('your succession card leads with the vassals who cool most, then at most one line a house', () => vassalRealm((s, vs) => {
    let card = null;
    s.hooks = new Proxy({ watching: () => null, succession: c => { card = c; } }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    const me = P.lordOf(s, 0), heir = P.heirOf(s, 0);
    // One vassal loved the old lord; the others think better of the heir; three of one house loved him too.
    O.markOn(s, vs[0], me, 40, 'A check\'s love', Infinity);
    for (const v of vs.slice(1)) O.markOn(s, v, heir, 60, 'A check\'s liking', Infinity);
    const h = s.houses.findIndex((H, i) => i && !H.bandit && !H.invader && H.alive !== false);
    const kin = P.familyOf(s, h).filter(p => p.alive).slice(0, 3);
    for (const p of kin) O.markOn(s, p, me, 40, 'A check\'s love', Infinity);
    O.stale(s);
    s.lordDies(0, 'battle');
    const lines = (card?.lines || []).slice(0, -1), out = [];
    if (!lines[0]?.startsWith(`Your vassal ${vs[0].name} cools toward you (`)) out.push(`the first line: ${lines[0]}`);
    if (lines.length > 3) out.push(`${lines.length} lines`);
    for (const H of s.houses.slice(1)) {
      const names = P.familyOf(s, H.index).flatMap(p => [p.name, p.kind === 'lord' ? H.lord : p.name]);
      const n = lines.filter(t => names.some(x => t.startsWith(`${x} `))).length;
      if (n > 1) out.push(`${n} lines are of ${H.name}: ${lines.join(' | ')}`);
    }
    return out;
  }));
  await check('a dead vassal\'s grown child holds the same places with the same title; with nobody they are yours to give again', () => vassalRealm((s, [a, b]) => {
    const out = [], offered = [];
    s.hooks = new Proxy({ watching: () => null, ruleOffer: p => offered.push(p) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    const place = V.holdingsOf(s, a)[0], child = P.addPerson(s, { name: 'Check Child', side: 0, parents: [a.pid, 0], born: P.bornAt(s, 20), span: 80, family: null, bornOf: null }, 'kin');
    a.title = 1;
    s.vassalDies(a, 'battle', 'the ford');
    const heir = V.vassalOf(s, place);
    if (heir?.pid !== child.pid || heir.title !== 1) out.push(`${place.name} is held by ${heir?.name || 'nobody'}, title ${heir?.title}`);
    const other = V.holdingsOf(s, b)[0];
    s.vassalDies(b, 'age');
    if (other.vassal || !offered.includes(other) && !s.logs.some(([t]) => t.includes('no heir'))) out.push(`${other.name} was not offered again (${other.vassal})`);
    return out;
  }));
  await check('a house whose lord leans anew asks that lean\'s deed (unless it was done) and taunts as it does', () => familyWorld(async s => {
    const out = [], K = await import('./world/crown.js'), R = await import('./world/realm.js');
    const h = s.houses.findIndex((H, i) => i && !H.bandit && !H.invader), H = s.houses[h], heir = P.heirOf(s, h);
    s.dip ||= [];
    s.dip[h] ||= {};
    heir.leaning = P.LEANINGS.find(k => k !== H.trait && K.TEMPER_DEED[k] !== K.TEMPER_DEED[H.trait]);
    s.lordDies(h, 'age');
    if (H.trait !== heir.leaning) out.push(`${H.name} is ${H.trait}, not ${heir.leaning}`);
    const want = K.TEMPER_DEED[H.trait], got = K.deedOf(s, h);
    if (got !== want && got !== 'war') out.push(`it asks ${got}, not ${want}`);
    const c = K.claimOf(s, h);
    c.done = { how: 'deed' }; c.deed = 'wall';
    if (K.deedOf(s, h) !== 'wall') out.push('a deed done does not stay done');
    const lines = new Set();
    for (let i = 0; i < 40; i++) lines.add(O.tauntFor(s, H));
    if (![...lines].some(t => R.TAUNTS[H.trait].includes(t))) out.push(`it taunts: ${[...lines][0]}`);
    return out;
  }));
  await check('your lord may die of age, and nothing of a succession draws from the world\'s own dice', () => familyWorld(s => {
    const own = s.rand.bind(s), me = P.lordOf(s, 0);
    let n = 0;
    s.time = (P.PEOPLE_T.firstAgeDeath + 60) * 60;
    for (const p of s.people) if (typeof p.span === 'number') p.span = 999;
    me.span = 20;
    s.rand = () => { n++; return own(); };
    P.tickPeople(s);
    for (const H of s.houses) if (H.index && !H.bandit && !H.invader) s.lordDies(H.index, 'battle', 'the ford', 0);
    s.rand = own;
    return [...(me.alive || s.houses[0].lordPid === me.pid ? ['your lord did not die of age'] : []), ...(n ? [`${n} draws of the world's own`] : [])];
  }));
  await check('old saves come up with leanings, founding leanings and everyone\'s years, and a save and reload gives them back (tools/fixtures)', async () => {
    const out = [];
    for (const name of ['save-v1.json', 'save-v1-people.json', 'save-v2-2.json', 'save-v2-3a.json', 'save-v2-5a.json', 'save-v2-5b.json', 'save-v2-6.json']) {
      let file;
      try { file = await fixture(name); } catch (e) { console.info(`[checks] no fixture ${name}: ${e.message}`); continue; }
      const read = v => JSON.stringify([v.houses.map(H => [H.trait, H.founded]), v.people.map(p => [p.pid, p.leaning, p.born, p.span, p.grace, p.died])]);
      await withLoaded(S.migrate(file), async (v, module) => {
        const Q = await module('./world/people.js');
        out.push(...leaningProblems(Q, v).slice(0, 3).map(t => `${name}: ${t}`));
        for (const p of v.people) if ((p.kind === 'captain' || p.kind === 'vassal') && typeof p.born !== 'number') out.push(`${name}: ${p.name} has no years`);
        const want = read(v), M = await module('./world/save.js');
        await withLoaded(JSON.parse(JSON.stringify(M.snapshot(v))), v2 => { if (read(v2) !== want) out.push(`${name}: leanings, years or the dead came back changed`); });
      });
    }
    return sample(out);
  });
}

async function folkChecks(w) {
  const F = await import('./world/folk.js');
  group = 'Named villagers';
  await check('an ordinary villager\'s name is the same read twice, and comes of the place and his slot alone', () => {
    const out = [];
    for (const key of ['village', 'p1']) for (let slot = 0; slot < 60; slot++) {
      const a = F.folkName(key, slot), b = F.folkName(key, slot);
      if (a.name !== b.name || a.sex !== b.sex || !/^\S+ \S+$/.test(a.name)) out.push(`${key} slot ${slot}: ${a.name} then ${b.name}`);
    }
    // (no two villagers of a town share a slot, so each keeps his name however others come and go)
    for (const t of w ? w.pois.map(p => p.town).filter(Boolean) : [shownTown()].filter(Boolean)) {
      const slots = t.villagers.map(v => v.slot);
      if (new Set(slots).size !== slots.length || slots.some(n => !Number.isInteger(n) || n >= t.slotNext)) out.push(`${t.placeName || 'the village'}: villagers' slots are not each their own`);
    }
    return sample(out);
  });
  if (!w?.pois) return;
  await check('every remembered person has a home, one to six deeds the game knows, and is with a regiment, marched away, or at home', () => sample(folkProblems(F, w).record));
  await check('every deed names places and regiments the world has', () => sample(folkProblems(F, w).names));
  await check('no more are remembered than the caps allow: three to a named regiment, six to a place, a hundred and fifty in all', () => sample(folkProblems(F, w).caps));
  await check('at home in your villages, each remembered person is one villager, and one villager is only him', () => sample(folkProblems(F, w).villagers));
  const S = await import('./world/saveslots.js'), SV = await import('./world/save.js');
  await check('a save and reload gives back every remembered person field by field, and each at home has a villager again', () => musterWorld(0, async make => {
    const s = make(), t = s.home.town, out = [];
    s.time = 900;
    const rec = (name, extra) => F.rememberFolk(s, { name, sex: 'm', side: 0, home: s.home.id, deed: { k: 'held', place: s.home.name, foe: 'outlaws' }, ...extra });
    const home = rec('Wat Check', { xp: 2 }), marching = rec('Hob Check', {}), reg = rec('Ada Check', { reg: 'The Check Spears' }), dead = rec('Odo Check', {});
    marching.away = { with: 'Levy spearmen', since: 800 };
    reg.seen = { battles: 3, men: 20, t: 880, at: s.home.name };
    Object.assign(dead, { alive: false });
    F.addDeed(s, dead, { k: 'fell', place: s.home.name });
    s.home.garrison.push({ key: 'spear', count: 20, name: 'The Check Spears', called: 'The Check Spears', battles: 3 });
    F.attachFolk(s, s.home);
    if (t.villagers.filter(v => v.pid === home.pid).length !== 1) out.push('the man at home was given no villager');
    const was = F.folkOf(s).map(sorted);
    const back = SV.loadGame(JSON.parse(JSON.stringify(SV.snapshot(s))), s.hooks), now = F.folkOf(back);
    if (now.length !== was.length) out.push(`${was.length} remembered before, ${now.length} after`);
    now.forEach((m, i) => { if (sorted(m) !== was[i]) out.push(`${m.name}: ${was[i]} became ${sorted(m)}`); });
    const v = back.home.town.villagers.filter(v => v.pid === home.pid);
    if (v.length !== 1 || (v[0].xp || 0) < 2) out.push('after the reload he has no villager of his own, or not his experience');
    if (back.people.some(m => m.kind === 'folk' && m.pid !== home.pid && m.xp)) out.push('a reload gave experience to someone who had none');
    if (back.home.town.villagers.some(v => v.pid && v.pid !== home.pid)) out.push('a villager is someone who is not at home');
    return sample(out);
  }));
  await check('a named regiment stood down in a place held by numbers sends its remembered home; one that is gone takes them with it', () => musterWorld(0, async make => {
    const s = make(), out = [], H = await import('./world/holdings.js');
    const p = s.pois.find(q => q.eco?.buildings && !q.town && q.owner !== null && q.owner !== s.bandits);
    if (!p) return { warn: ['no house place held by numbers to try it in'] };
    const stood = { key: 'spear', count: 12, name: 'The Check Spears', called: 'The Check Spears', battles: 3 };
    const lost = { key: 'archer', count: 12, name: 'The Check Bows', called: 'The Check Bows', battles: 3 };
    p.garrison.push(stood, lost);
    s.time = 100;
    const rec = reg => F.rememberFolk(s, { name: 'Wat Check', sex: 'm', side: p.owner, home: p.id, reg, deed: { k: 'named', place: p.name, reg } });
    const a = rec('The Check Spears'), b = rec('The Check Bows');
    F.folkSweep(s);
    H.standDown(p.eco, p.garrison, 12, null, { only: stood });
    p.garrison.splice(p.garrison.indexOf(lost), 1);
    F.folkSweep(s);
    s.time += F.FOLK_T.lostAfter + 1;
    F.folkSweep(s);
    if (!a.alive || a.reg || a.home !== p.id || a.deeds.at(-1).k !== 'home') out.push(`stood down: ${JSON.stringify(a.deeds.at(-1))}, alive ${a.alive}`);
    if (b.alive || b.deeds.at(-1).k !== 'fell') out.push(`gone: ${JSON.stringify(b.deeds.at(-1))}, alive ${b.alive}`);
    return out;
  }));
  await check('nothing the remembered do draws from the world\'s random stream or a village\'s', () => musterWorld(0, make => {
    const s = make(), t = s.home.town;
    let world = 0, village = 0;
    const wr = s.rand.bind(s), tr = t.rand;
    s.rand = () => { world++; return wr(); };
    t.rand = () => { village++; return tr(); };
    const v = t.villagers.filter(v => v.state !== 'soldier');
    t.deed('held', [v[0], v[1]], { n: 1, foe: 'outlaws' });
    t.deed('fled', v[2], { from: s.home.name, foe: 'House Check' });
    s.home.garrison.push({ key: 'spear', count: 20, name: 'The Check Spears', called: 'The Check Spears', plain: 'Spears', born: s.home.name, battles: 3 });
    F.folkNamed(s, [{ name: 'The Check Spears', where: s.home.name, plain: 'Spears', x: { u: s.home.garrison.at(-1), side: 0, at: s.home } }]);
    F.folkSweep(s);
    s.home.garrison.at(-1).battles = 4;
    F.folkSweep(s);
    t.deed('marched', [v[0]], { reg: { name: 'Levy spearmen', battles: 0 } });
    t.deed('fell', v[1]);
    t.deed('left', v[2]);
    F.attachFolk(s, s.home);
    return [...(world ? [`${world} draws of the world's`] : []), ...(village ? [`${village} draws of the village's`] : []), ...(F.folkOf(s).length ? [] : ['nobody was remembered, so nothing was tried'])];
  }));
  await check('a captain raised from the ranks is the same man, his deeds his memory; his regiment is a man the fewer and he never comes home a villager', () => musterWorld(0, async make => {
    const s = make(), out = [], C = await import('./world/captains.js'), P = await import('./world/people.js');
    const { p, unit, m } = risingScene(F, s);
    let draws = 0;
    const wr = s.rand.bind(s);
    s.rand = () => { draws++; return wr(); };
    const pid = m.pid, name = m.name;
    const c = C.makeCaptain(s, 0, null);
    const stranger = draws;
    s.people.splice(s.people.indexOf(c), 1);
    draws = 0;
    const a = s.spawnArmy(0, [unit], p, 'Army of Check');
    const cap = s.captains.find(x => x.pid === pid);
    if (!cap) return [`nobody was raised: the army's captain is ${a.captain}`];
    if (a.captain !== cap.id || cap.name !== name || cap.kind !== 'captain' || F.folkOf(s).some(x => x.pid === pid)) out.push(`raised as ${cap.name}, kind ${cap.kind}, army captain ${a.captain}`);
    if (draws !== stranger || draws !== 2) out.push(`${draws} draws of the world's to raise him, ${stranger} for a stranger`);
    const want = cap.deeds.map(F.deedText);
    if (cap.memory.map(x => x.text).join('|') !== want.join('|') || cap.deeds.at(-1).k !== 'captain') out.push(`his memory is ${cap.memory.map(x => x.text).join(' ')}`);
    if (P.PEOPLE_T.captainAge && (cap.born === null || cap.span === null)) out.push('captains age now, and he has no birth date or span');
    if (unit.count !== 23) out.push(`his regiment has ${unit.count} men, not 23`);
    // the regiment comes home and stands down: its men are villagers again, and he is none of them
    const t = p.town, before = t.villagers.length;
    s.removeArmy(a);
    const [reg] = t.addTroops([unit], 0);
    t.disband(reg, true);
    if (t.villagers.length - before !== 23) out.push(`${t.villagers.length - before} villagers gained, not 23`);
    if (t.villagers.some(v => v.pid === pid)) out.push('he came home a villager');
    return out;
  }));
  await check('a man of the fields knighted is the same man, a vassal whose memory begins with what he did', () => musterWorld(1, make => {
    const s = make(), out = [], { p, unit, m } = risingScene(F, s);
    const pid = m.pid, a = s.spawnArmy(0, [unit], p, 'Army of Check'), cap = s.captains.find(x => x.pid === pid);
    if (!cap) return ['nobody was raised'];
    const deeds = cap.memory.map(x => x.text);
    cap.level = 3;
    const q = s.pois.find(q => q.owner === 0 && q !== p && q !== s.home);
    if (q && !q.town) s.makeTown(q, { kind: q.kind });
    const v = q && s.knight(q, cap);
    if (!v) return { warn: [`could not knight him here (${q ? s.canGrant(q).why || 'refused' : 'no second place'})`] };
    if (v.pid !== pid || !s.vassals.includes(v) || s.captains.some(c => c.pid === pid)) out.push(`knighted: pid ${v.pid} for ${pid}, kind ${v.kind}`);
    if (v.memory.slice(0, deeds.length).map(x => x.text).join('|') !== deeds.join('|')) out.push(`his memory begins ${v.memory.slice(0, 3).map(x => x.text).join(' ')}`);
    if (!s.chronicle.some(e => e.text.includes('who came from the fields of'))) out.push('the chronicle does not say he came from the fields');
    return out;
  }));
  await check('the V2-8 fixture loads with its remembered: at home, a refugee, in a named regiment, away, fallen, a captain and a knight from the fields (tools/fixtures/save-v2-8.json)', async () => {
    const out = [];
    await withLoaded(S.migrate(await fixture('save-v2-8.json')), async (got, module) => {
      const G = await module('./world/folk.js'), folk = G.folkOf(got), live = folk.filter(m => m.alive);
      const has = (what, list) => { if (!list.length) out.push(`nobody ${what}`); };
      has('at home with deeds', live.filter(m => !m.reg && !m.away && m.deeds.length > 1));
      has('who fled', live.filter(m => m.deeds[0].k === 'fled' && m.side === 0));
      has('in a named regiment', live.filter(m => m.reg && m.side === 0));
      has('away', live.filter(m => m.away));
      has('fallen', folk.filter(m => !m.alive && m.deeds.at(-1).k === 'fell'));
      has('a captain from the ranks', got.captains.filter(c => c.deeds?.some(d => d.k === 'captain')));
      has('a knight from the fields', got.vassals.filter(v => v.deeds?.some(d => d.k === 'captain') && v.home));
      const t = got.pois.find(p => p.owner === 0 && p.town && p.town.villagers.some(v => v.pid))?.town;
      if (!t) out.push('no village of yours has a remembered man among its villagers');
    });
    return out;
  });
  await check('a save from before loads with nobody remembered, and remembers from then on (the V1 and V2 fixtures)', async () => {
    const out = [];
    for (const name of ['save-v1.json', 'save-v1-people.json', 'save-v2-2.json', 'save-v2-3a.json', 'save-v2-5a.json', 'save-v2-5b.json', 'save-v2-3b.json']) {
      const file = await fixture(name);
      // (version 6 is this spec's: a save of an earlier one remembers nobody; the later specs' fixtures may)
      const before = !(file.version >= 6) || !(file.world.people || []).some(p => p.kind === 'folk');
      await withLoaded(S.migrate(file), async (old, module) => {
        const G = await module('./world/folk.js'), had = G.folkOf(old).length;
        if (before && had) out.push(`${name}: ${had} remembered in a save from before`);
        const home = old.pois.find(q => q.owner === 0 && q.town);
        if (!home) return;
        const v = home.town.villagers.find(v => v.state !== 'soldier' && !v.pid);
        const who = v && home.town.deed('held', [v], { n: 1, foe: 'outlaws' });
        if (!who || !G.folkOf(old).some(m => m.pid === v.pid && m.name === who)) out.push(`${name}: a village that held remembered nobody`);
      });
    }
    return sample(out);
  });
}
// What is wrong with the remembered of world w: their records, the names in their deeds, the caps, and their villagers.
// A scratch world with a remembered man in a named regiment of an army at home, and no captain of yours.
function risingScene(F, s) {
  const p = s.home;
  s.time = 900;
  for (const c of s.captains.filter(c => c.side === 0)) c.alive = false;
  const unit = { key: 'spear', count: 24, name: 'The Check Spears', called: 'The Check Spears', plain: 'Levy spearmen', levy: 'spear', battles: 3 };
  s.namesGiven = [...(s.namesGiven || []), unit.called];
  const m = F.rememberFolk(s, { name: 'Hob Check', sex: 'm', side: 0, home: p.id, reg: unit.called, deed: { k: 'named', place: p.name, reg: unit.called } });
  F.addDeed(s, m, { k: 'fought', place: p.name, reg: unit.called, won: true });
  return { p, unit, m };
}
function folkProblems(F, w) {
  const record = [], names = [], caps = [], villagers = [], folk = F.folkOf(w), living = folk.filter(m => m.alive);
  const places = new Set(w.pois.map(p => p.name)), regs = F.namedRegiments(w), given = new Set(w.namesGiven || []);
  const kept = new Set(w.pois.flatMap(p => (p.town?.oldNames || []).map(o => o.name)));
  for (const m of folk) {
    if (!w.byId[m.home]) record.push(`${m.name}: home ${m.home} is no place`);
    if (!m.deeds?.length || m.deeds.length > F.FOLK_T.deeds) record.push(`${m.name}: ${m.deeds?.length} deeds`);
    for (const d of m.deeds || []) {
      if (!F.DEEDS[d.k]) record.push(`${m.name}: a deed of kind ${d.k}`);
      for (const n of [d.place, d.from]) if (n !== undefined && !places.has(n)) names.push(`${m.name}, ${d.k}: ${n} is no place`);
      // (what a man marched with had no name of its own)
      if (d.reg && d.k !== 'marched' && !given.has(d.reg)) names.push(`${m.name}, ${d.k}: no regiment was ever named ${d.reg}`);
    }
    if (m.alive && m.reg && m.away) record.push(`${m.name}: with ${m.reg} and away`);
    if (m.alive && m.reg && !regs.has(m.reg) && !kept.has(m.reg) && !w.folkMissing?.has(m.pid)) record.push(`${m.name}: with ${m.reg}, which is nowhere`);
  }
  const count = key => { const n = new Map(); for (const m of living) if (m[key] !== null) n.set(m[key], (n.get(m[key]) || 0) + 1); return n; };
  for (const [reg, n] of count('reg')) if (n > F.FOLK_T.perReg) caps.push(`${n} remembered in ${reg}`);
  for (const [home, n] of count('home')) if (n > F.FOLK_T.perPlace) caps.push(`${n} remembered of ${w.byId[home]?.name}`);
  if (folk.length > F.FOLK_T.max) caps.push(`${folk.length} remembered in all`);
  const taken = new Map();
  for (const p of w.pois) {
    const t = p.town;
    if (!t) continue;
    const yours = p.owner === 0 && !t.hostile && !t.readOnly;
    for (const v of t.villagers) {
      if (!v.pid) continue;
      const m = living.find(m => m.pid === v.pid);
      if (!yours || !m || m.home !== p.id || m.reg || m.away) villagers.push(`${p.name}: a villager is pid ${v.pid}, who is not at home there`);
      if (taken.has(v.pid)) villagers.push(`pid ${v.pid} is two villagers`);
      taken.set(v.pid, v);
    }
    if (!yours) continue;
    const without = living.filter(m => m.home === p.id && !m.reg && !m.away && !taken.has(m.pid));
    if (without.length && t.villagers.some(v => !v.pid && v.state !== 'soldier')) villagers.push(`${p.name}: ${without.map(m => m.name).join(', ')} at home with no villager`);
  }
  return { record, names, caps, villagers };
}

// Your lord, and every house's (specs/V2_7_YOUR_LORD.md).
// A fight to weigh on a scratch world: an army of yours at a free or house place held by numbers.
function anEnc(s) {
  const p = s.pois.find(q => q.owner !== 0 && !q.town && q.kind !== 'camp' && q.kind !== 'crown' && (q.garrison || []).length);
  if (!p) return null;
  const army = s.spawnArmy(0, [{ key: 'spear', count: 30, name: 'Check spears' }], s.home, 'Check army');
  army.riders = [];
  p.garrison = [{ key: 'spear', count: 28, name: 'spearmen' }];
  if (p.eco) p.eco.pop = 0;
  return { kind: 'assault', army, poi: p, defenders: p.garrison };
}
const LORD_FIXTURES = ['save-v1.json', 'save-v1-people.json', 'save-v2-2.json', 'save-v2-3a.json', 'save-v2-3b.json', 'save-v2-4a.json', 'save-v2-4b.json', 'save-v2-5a.json', 'save-v2-5b.json', 'save-v2-6.json', 'save-v2-8.json', 'save-v3-2.json', 'save-v3-4.json', 'save-v3-6.json', 'save-v6-before-wyrd.json'];
async function lordChecks(w) {
  const L = await import('./world/lordsheet.js'), P = await import('./world/people.js'), S = await import('./world/saveslots.js'), SV = await import('./world/save.js');
  const greatLords = x => x.houses.filter(H => !H.bandit && !H.invader && H.alive !== false).map(H => [H, P.lordOf(x, H.index)]).filter(([, p]) => p?.alive);
  const sheets = x => greatLords(x).map(([H, p]) => `${H.index}:${sorted({ skills: p.skills, traits: p.traits, tally: p.tally, bent: p.bent, upgrades: p.upgrades })}`);
  group = 'Your lord';
  await check('every great house\'s lord has a sheet (four skills, a bent, no level past five); every lord and captain a list of `upgrades`', () => {
    const out = [];
    for (const [H, p] of greatLords(w)) {
      if (!p.skills || L.SKILLS.some(k => !Number.isInteger(p.skills[k]) || p.skills[k] < 0 || L.levelOf(p.skills[k]) > 5)) out.push(`${H.name}: skills ${JSON.stringify(p.skills)}`);
      if (!L.SKILLS.includes(p.bent)) out.push(`${H.name}: bent ${p.bent}`);
    }
    for (const p of w.people) if ((p.kind === 'lord' || p.kind === 'captain') && !Array.isArray(p.upgrades)) out.push(`${p.name} (${p.kind}): upgrades ${JSON.stringify(p.upgrades)}`);
    return sample(out);
  });
  await check('a skill is the lord\'s level in it, and nothing for a captive, the outlaws or the north', () => musterWorld(0, make => {
    const s = make(), out = [];
    for (const H of s.houses) for (const k of L.SKILLS) {
      const want = H.bandit || H.invader ? 0 : L.levelOf(P.lordOf(s, H.index)?.skills?.[k]);
      if (L.skill(s, H.index, k) !== want) out.push(`${H.name} ${k}: ${L.skill(s, H.index, k)}, not ${want}`);
    }
    const me = P.lordOf(s, 0);
    me.skills.command = 40;
    me.hold = { by: 1, at: s.home.id, since: 0, askedAt: 0, kind: 'captive' };
    if (L.skill(s, 0, 'command') !== 0) out.push('a captive lord still commands');
    return sample(out);
  }));
  await check('skills never fall, and a save and reload gives back every lord\'s skills, traits and tallies', () => musterWorld(1, make => {
    const s = make(), out = [];
    for (const [, p] of greatLords(s)) { p.skills.diplomacy += 4; p.tally.storms = 2; p.traits.push('conqueror'); }
    const points = () => new Map(greatLords(s).map(([, p]) => [p.pid, { ...p.skills }]));
    const before = points();
    for (let t = 0; t < 600; t++) s.update(0.1);
    for (const [pid, was] of before) {
      const p = P.personOf(s, pid);
      for (const k of L.SKILLS) if (p.skills[k] < was[k]) out.push(`${p.name}: ${k} fell from ${was[k]} to ${p.skills[k]}`);
    }
    const kept = sheets(s), back = SV.loadGame(JSON.parse(JSON.stringify(SV.snapshot(s))), s.hooks);
    sheets(back).forEach((x, i) => { if (x !== kept[i]) out.push(`reload: ${kept[i]} became ${x}`); });
    return sample(out);
  }));
  await check('your house shows \'You\'; your lord is a name "of" a village, and their sex is the look\'s', () => {
    const me = P.lordOf(w, 0), out = [];
    if (w.houses[0].lord !== 'You') out.push(`H.lord reads ${w.houses[0].lord}`);
    // (an heir of yours is a person of your family: no look of the creator's)
    if (me?.look) {
      if (!/ of \S/.test(me.name)) out.push(`your lord is ${me.name}`);
      if (me.sex !== (me.look === 'player-f' ? 'f' : 'm') || me.portrait !== me.look) out.push(`${me.name}: sex ${me.sex}, look ${me.look}, portrait ${me.portrait}`);
    }
    return out;
  });
  await check('a house lord starts good at what their temper says; your heir takes your bent; no sheet draws the world\'s dice', () => familyWorld(async s => {
    const out = [];
    for (const [H, p] of greatLords(s)) {
      if (H.index === 0) continue;
      const bent = L.bentFor(p.leaning || H.trait), level = L.LORD_T.startLean + (P.age(s, p) >= L.LORD_T.seasoned ? 1 : 0);
      if (p.bent !== bent || L.levelOf(p.skills[bent]) !== level || L.SKILLS.some(k => k !== bent && p.skills[k])) out.push(`${H.name}: bent ${p.bent} ${JSON.stringify(p.skills)}, leaning ${p.leaning}`);
    }
    let draws = 0;
    const wr = s.rand.bind(s);
    s.rand = () => { draws++; return wr(); };
    for (const [, p] of greatLords(s)) delete p.skills;
    L.startLords(s);
    if (draws) out.push(`${draws} draws of the world's to make the sheets`);
    const me = P.lordOf(s, 0);
    me.bent = 'command'; me.skills.command = me.tally.start.command + 8;
    s.lordDies(0, 'battle', 'the ford');
    const heir = P.lordOf(s, 0);
    if (heir === me) return [...out, 'nobody succeeded'];
    if (s.houses[0].trait !== 'player' || heir.bent !== 'command' || !heir.skills) out.push(`your heir: bent ${heir.bent}, your house's trait ${s.houses[0].trait}`);
    else if (heir.skills.command !== heir.tally.start.command + 2) out.push(`your heir learned ${heir.skills.command - heir.tally.start.command} of 8 points, not a quarter`);
    return sample(out);
  }));
  await check('a lord who has learned nothing plays as V1: steadying 1 and 2, the same odds as without them, the joust at 0.45, the mood +8', () => musterWorld(1, async make => {
    const s = make(), out = [], C = await import('./world/captains.js'), me = P.lordOf(s, 0);
    me.skills = Object.fromEntries(L.SKILLS.map(k => [k, 0]));
    const blood = C.presence(s, me).map(e => e.n).join(',');
    if (blood !== '1,2') out.push(`steadies ${blood}`);
    if (L.joustOdds(s) !== 0.45) out.push(`joust ${L.joustOdds(s)}`);
    if (L.stewardMood(s) !== 0 || L.stewardTax(s) !== 1 || L.courtHonour(s) !== 0) out.push('stewardship or court already pays');
    const enc = anEnc(s);
    if (!enc) return { warn: ['no fight to weigh'] };
    const bare = s.autoOdds(enc).chance;
    enc.army.riders = [me.pid];
    if (s.autoOdds(enc).chance !== bare) out.push(`odds ${bare} without, ${s.autoOdds(enc).chance} with`);
    const mood = s.home.town.moodHooks.map(f => f()).find(x => x[1].startsWith('the lord is here'));
    if (mood?.[0] !== 8) out.push(`the lord is here: ${mood?.[0]}`);
    return out;
  }));
  await check('command raises the odds, and the odds rolled are the odds shown', () => musterWorld(1, async make => {
    const s = make(), out = [], me = P.lordOf(s, 0), enc = anEnc(s);
    if (!enc) return { warn: ['no fight to weigh'] };
    enc.army.riders = [];
    const without = s.autoOdds(enc).chance;
    enc.army.riders = [me.pid];
    me.skills.command = L.LORD_T.levels[3];
    const withLord = s.autoOdds(enc).chance;
    if (withLord < without) out.push(`odds ${without} without, ${withLord} with command 3`);
    const factor = L.ledBy(s, [[me.pid]]);
    if (Math.abs(factor - 1.09) > 1e-9) out.push(`factor ${factor}`);
    if (Math.abs(L.ledBonus(s, 2, [[me.pid]], [[]]) - 2 / 1.09) > 1e-9) out.push('resolve and the odds do not use the same factor');
    return out;
  }));
  await check('stewardship pays where your lord is, and grows from every building in a village you run (never a vassal\'s)', () => musterWorld(2, make => {
    const s = make(), out = [], me = P.lordOf(s, 0);
    const seat = s.houses[0].seat || s.home, other = s.held.find(p => p !== seat);
    if (!other) return { warn: ['no second village'] };
    for (const p of [seat, other]) if (!p.town) s.makeTown(p, { kind: p.kind });
    me.skills.stewardship = L.LORD_T.levels[3];
    const here = p => p.town.moodHooks.map(f => f()).find(x => x[1].startsWith('the lord is here'))?.[0];
    if (here(seat) !== 14 || here(other) !== 0) out.push(`mood ${here(seat)} at the seat, ${here(other)} elsewhere`);
    if (Math.abs(s.taxMultipliers(seat).lord - 1.12) > 1e-9 || s.taxMultipliers(other).lord !== 1) out.push(`tax ×${s.taxMultipliers(seat).lord} and ×${s.taxMultipliers(other).lord}`);
    const before = me.skills.stewardship;
    other.town.onBuilt({ kind: 'bakery', B: { name: 'Bakery' } });
    other.town.onBuilt({ kind: 'house', B: { name: 'House' } });
    if (me.skills.stewardship !== before + 1) out.push(`a bakery and a house gave ${me.skills.stewardship - before} points, not 1`);
    other.vassal = 999;
    other.owner = 0;
    other.town.readOnly = { name: 'Sir Check' };
    other.town.onBuilt({ kind: 'bakery', B: { name: 'Bakery' } });
    if (me.skills.stewardship !== before + 1) out.push('a vassal\'s building taught your lord');
    return out;
  }));
  await check('your lord is only where V1 puts them, and with the switch off a house\'s lord gives their seat nothing', () => familyWorld(async s => {
    const out = [];
    if ('lordStay' in s || 'lordRoad' in s) out.push('there is a second record of where your lord is');
    if (s.lordAt() !== (s.houses[0].seat || s.home)) out.push(`at the start your lord is at ${s.lordAt()?.name}`);
    if (L.LORD_T.housesSeat) return { warn: ['the houses\' seat switch is on'] };
    for (const [H, p] of greatLords(s)) if (H.index) p.skills.stewardship = 40;
    const seats = () => s.houses.filter(H => H.index && !H.bandit && H.seat?.eco).map(H => `${H.index}:${Math.round(H.gold)}:${H.seat.eco.pop.toFixed(3)}`).join(' ');
    const points = () => greatLords(s).filter(([H]) => H.index).map(([, p]) => p.skills.stewardship).join(',');
    const w2 = SV.loadGame(JSON.parse(JSON.stringify(SV.snapshot(s))), s.hooks);
    for (const [H, p] of greatLords(w2)) if (H.index) p.skills.stewardship = 0;
    const before = points();
    for (let t = 0; t < 300; t++) { s.update(0.2); }
    if (points() !== before) out.push(`a house's lord gained stewardship: ${before} to ${points()}`);
    return out;
  }));
  await check('every lord trait is one of the five, five at most to a person, each with a name', () => {
    const out = [];
    for (const p of w.people) {
      const mine = L.lordTraits(p);
      if (mine.length > 5) out.push(`${p.name}: ${mine.length} lord traits`);
      for (const k of mine) if (!L.lordTraitName(k) || L.lordTraitName(k) === k) out.push(`${p.name}: ${k} has no name`);
    }
    return sample(out);
  });
  await check('each trait is earned by what happens, once, and is felt in opinions (a wound, a broken word, three peaces, five places, the league)', () => musterWorld(2, async make => {
    const s = make(), out = [], C = await import('./world/captains.js'), D = await import('./world/diplomacy.js'), B = await import('./battle.js'), O = await import('./world/opinion.js'), me = P.lordOf(s, 0);
    if (s.held[1] && !s.held[1].town) s.makeTown(s.held[1], { kind: s.held[1].kind });
    const vassal = s.held[1] && s.grant(s.held[1], null);
    if (!vassal) return { warn: ['no vassal to ask'] };
    const thinks = (temper, words) => { vassal.temper = temper; return O.opinionOf(s, vassal, me).why.find(([, t]) => t === words)?.[0] || 0; };
    const has = key => L.hasLordTrait(me, key);
    const fight = (hurt, place, took = null) => C.fates(s, [{ side: 0, won: true, men: 30, riders: [{ pid: me.pid, hurt }] }, { side: 1, won: false, men: 30, riders: [] }], place, { took });
    fight(false, 'Elsewhere');
    if (L.lordTraits(me).length) out.push(`a battle unhurt earned ${me.traits}`);
    fight(true, 'Rookdale');
    fight(true, 'Ashdown');
    if (L.lordTraits(me).join() !== 'wounded:Rookdale' || B.traitName('wounded:Rookdale') !== 'Wounded at Rookdale') out.push(`after two wounds: ${me.traits} (${B.traitName('wounded:Rookdale')})`);
    if (thinks('loyal', 'Bled for the realm') !== 5 || thinks('content', 'Bled for the realm') !== 0) out.push('a loyal vassal does not honour the wound (or a content one does)');
    me.hurtUntil = 0;
    s.met.add(1);
    s.dip[1].truceUntil = s.time + 300;
    D.act(s, 1, 'war');
    if (!has('oathbreaker')) out.push('breaking a truce named nobody an oathbreaker');
    if (thinks('loyal', 'An oathbreaker') !== -5) out.push('a loyal vassal does not mind the oath');
    const theirs = O.opinionOf(s, P.lordOf(s, 1), me).why.filter(([, t]) => /broke your word|oathbreaker/i.test(t));
    if (!theirs.some(([, t]) => t.startsWith('An oathbreaker: you broke your word')) || theirs.some(([, t]) => t === 'An oathbreaker')) out.push(`the house says: ${theirs.map(x => x.join(' ')).join('; ')}`);
    for (const h of [1, 2, 3]) { if (!s.atWar(0, h)) { s.met.add(h); s.declareWar(0, h, true); } s.makePeace(0, h); }
    if (!has('peacemaker')) out.push(`three peaces made: ${me.tally.peace}`);
    s.houses[4].trait = 'merchant';
    O.stale(s);
    if (!O.opinionOf(s, P.lordOf(s, 4), me).why.some(([n, t]) => n === 5 && t === 'A peacemaker')) out.push('a merchant lord does not warm to a peacemaker');
    for (let i = me.tally.storms; i < L.LORD_T.conqueror - 1; i++) L.tookPlace(s, { riders: [me.pid] }, null);
    if (has('conqueror')) out.push('a conqueror too soon');
    L.tookPlace(s, { riders: [me.pid] }, null);
    if (!has('conqueror') || thinks('content', 'A taker of towns') !== -3) out.push('five places did not make a conqueror the content mind');
    s.declareWar(1, 0, true);
    s.coalition = { members: [1], since: s.time };
    fight(false, 'Rookdale', 0);
    if (!has('leaguebreaker') || thinks('proud', 'Broke the league') !== 5) out.push('a place taken from the league broke nothing');
    if (L.lordTraits(me).length !== 5 || L.earnTrait(s, me, 'peacemaker')) out.push(`traits: ${me.traits}`);
    const foe = P.lordOf(s, 2);
    C.fates(s, [{ side: 2, won: true, men: 30, riders: [{ pid: foe.pid, hurt: true }] }], 'Rookdale');
    if (!L.sheetLine(s, 2).includes('Wounded at Rookdale')) out.push(`house line: ${L.sheetLine(s, 2)}`);
    for (const k of L.SKILLS) if (!L.skillTip(s, me, k).includes('Grows with')) out.push(`hover: ${L.skillTip(s, me, k)}`);
    return sample(out);
  }));
  await check('every point of the run log has its reason', () => {
    const REASONS = ['a battle ridden in', 'fought hand to hand', 'a duel', 'a tournament ridden', 'a tournament won', 'a peace made', 'an alliance made', 'a marriage made', 'a vassal given a place', 'a vassal raised to a title', 'a vassal honoured', 'a feast held', 'raised at his side'];
    return sample((w.sheetLog || []).filter(e => !REASONS.includes(e.why) && !/^(a .+ finished at |the keep raised at )/.test(e.why)).map(e => `${e.key} +${e.n}: ${e.why}`));
  });
  await check('a save from before comes up with a sheet for every lord, yours a name and a man\'s look (every fixture)', async () => {
    const out = [];
    for (const name of LORD_FIXTURES) {
      const file = await fixture(name).catch(() => null);
      if (!file) { out.push(`${name} could not be read`); continue; }
      const was = file.version;
      await withLoaded(S.migrate(file), async (old, module) => {
        const Q = await module('./world/people.js');
        for (const H of old.houses) {
          if (H.bandit || H.invader || H.alive === false) continue;
          const p = Q.lordOf(old, H.index);
          if (p?.alive && !(p.skills && p.bent && p.tally && Array.isArray(p.upgrades))) out.push(`${name}, ${H.name}: no sheet`);
        }
        const me = Q.lordOf(old, 0);
        if (was < 17 && me?.name === 'You') out.push(`${name}: your lord is still "You"`);
        if (old.people.some(p => (p.kind === 'lord' || p.kind === 'captain') && !Array.isArray(p.upgrades))) out.push(`${name}: a lord or captain without upgrades`);
      });
    }
    return sample(out);
  });
  await check('the V2-7 fixture loads with its lords: sheets for all, your dead lady lord and the heir who took her bent, every skill, the five traits (tools/fixtures/save-v2-7.json)', async () => {
    const out = [];
    await withLoaded(S.migrate(await fixture('save-v2-7.json')), got => {
      const me = P.lordOf(got, 0), dead = got.people.find(p => p.kind === 'lord' && p.side === 0 && !p.alive);
      if (!dead || !me) return void out.push('no dead lord of yours, or no heir');
      if (dead.sex !== 'f' || !/^Alys of /.test(dead.name)) out.push(`the first lord is ${dead.name} (${dead.sex})`);
      if (me.bent !== dead.bent) out.push(`the heir's bent ${me.bent}, not ${dead.bent}`);
      for (const p of [dead, me]) for (const k of L.SKILLS) if (!(p.skills[k] > 0)) out.push(`${p.name}: no ${k}`);
      for (const [H, p] of greatLords(got)) if (!p.skills) out.push(`${H.name}: no sheet`);
      const kinds = new Set(got.people.flatMap(p => L.lordTraits(p).map(k => L.lordTrait(k).key)));
      for (const k of Object.keys(L.LORD_TRAITS)) if (!kinds.has(k)) out.push(`nobody is ${k}`);
    });
    return sample(out);
  });
}

// ---- honours (specs/V3_7_UPGRADES.md) ----

async function honourChecks(w) {
  const H = await import('./world/honours.js'), T = await import('./world/honourst.js'), C = await import('./world/captains.js'), P = await import('./world/people.js'),
    L = await import('./world/lordsheet.js'), S = await import('./world/saveslots.js'), SV = await import('./world/save.js'), { Battle, TYPES } = await import('./battle.js'), { makeHeight } = await import('./terrain.js'),
    { power } = await import('./economy.js');
  const spears = n => [{ key: 'spear', count: n, name: 'Spears' }];
  group = 'Honours';
  const wrong = x => {
    const out = [];
    for (const p of x.people) {
      const have = p.upgrades || [];
      if (have.some(k => !T.honourRow(k))) out.push(`${p.name}: ${have}`);
      if (new Set(have).size !== have.length) out.push(`${p.name}: one twice, ${have}`);
      if (p.alive && have.length > H.owed(x, p) && !p.gone && p.kind !== 'vassal' && p.kind !== 'lord') out.push(`${p.name}: ${have.length} held, ${H.owed(x, p)} owed`);
      have.forEach((k, i) => { const r = T.honourRow(k); if (r && r.tier > 1 && !have.slice(0, i).some(o => T.honourRow(o)?.branch === r.branch && T.honourRow(o).tier === r.tier - 1)) out.push(`${p.name}: ${r.name} before the tier under it`); });
    }
    return out;
  };
  const captain = (s, upgrades, side = 0) => { const c = C.makeCaptain(s, side); c.upgrades = [...upgrades]; c.level = 1 + upgrades.length; c.xp = 0; return c; };
  await check('every honour held is a real one, none twice, each tier after the one under it, none beyond what is owed', () => sample(wrong(w)));
  await check('nobody of any side sits owing an honour after a tick', () => musterWorld(2, make => {
    const s = make(), out = [];
    for (const c of s.captains) c.level = 4;
    for (let t = 0; t < 120; t++) s.update(0.1);
    for (const p of s.people) if (p.alive && !p.gone && (p.upgrades || []).length < H.owed(s, p)) out.push(`${p.name} (${p.kind}): ${(p.upgrades || []).length} of ${H.owed(s, p)}`);
    return sample([...out, ...wrong(s)]);
  }));
  const battleWith = riders => {
    const b = new Battle(makeHeight(4), 4, { deploy: false });
    const regs = Object.fromEntries(['spear', 'archer', 'cav', 'mage', 'magelord', 'giant', 'trebuchet'].map((k, i) => [k, b.addRegiment(0, k, i * 30 - 90, 0, 0, { count: k === 'spear' || k === 'archer' || k === 'cav' ? 20 : 1 })]));
    riders.forEach((keys, i) => b.addRider(0, { name: `Check ${i}`, alive: true, traits: [] }, 'command', regs.spear, { effects: H.fieldEffects({ upgrades: keys }) }));
    return { b, regs };
  };
  await check('one of a key counts once: two captains with Shield-wall give blows ×0.9, not ×0.81', () => {
    const { b, regs } = battleWith([['shieldwall'], ['shieldwall']]);
    const e = b.honourIn(regs.spear, 'shieldwall');
    return e?.n === 0.9 ? [] : [`${JSON.stringify(e)}`];
  });
  await check('a Field honour reaches only its kinds, and never a mage, a mounted mage or a giant', () => {
    const keys = T.HONOURS.filter(h => h.tree === 'field').map(h => h.key), { b, regs } = battleWith([keys]), out = [];
    const want = { spear: ['foot', 'brace'], archer: ['bows'], cav: ['horse'], trebuchet: ['engine'], mage: [], magelord: [], giant: [] };
    for (const [kind, kinds] of Object.entries(want)) for (const h of T.HONOURS.filter(h => h.tree === 'field' && h.only)) {
      const got = !!b.honourIn(regs[kind], h.key);
      if (got !== kinds.includes(h.only)) out.push(`${h.name} ${got ? 'reaches' : 'misses'} the ${kind}`);
    }
    return sample(out);
  });
  await check('a Hall honour works where its holder stays (a garrison, a vassal\'s places, your lord\'s), and never while they ride or are held', () => musterWorld(3, make => {
    const s = make(), out = [], [a, b2] = [s.held[1], s.held[2]];
    if (!a || !b2) return { warn: ['no two villages'] };
    const c = captain(s, ['granary']);
    (a.riders ||= []).push(c.pid);
    if (H.hallN(s, a, 'granary') !== 1.15 || H.hallN(s, b2, 'granary') !== 1) out.push(`a waiting captain: ×${H.hallN(s, a, 'granary')} there, ×${H.hallN(s, b2, 'granary')} elsewhere`);
    c.hold = { by: 1, at: s.home.id, since: 0, askedAt: 0, kind: 'captive' };
    if (H.hallN(s, a, 'granary') !== 1) out.push('a held captain still keeps the granary');
    c.hold = null;
    const army = s.spawnArmy(0, spears(20), a, 'Check host');
    army.riders = [c.pid];
    if (H.hallN(s, a, 'granary') !== 1) out.push('a riding captain still keeps the granary');
    const me = P.lordOf(s, 0);
    me.upgrades = ['gates'];
    const at = s.lordAt();
    if (at && H.hallN(s, at, 'gates') !== 1.5) out.push(`your lord at ${at.name}: gates ×${H.hallN(s, at, 'gates')}`);
    return out;
  }));
  await check('the odds shown are the odds rolled: the same honour share and walls in autoOdds and resolve', () => musterWorld(1, make => {
    const s = make(), out = [], enc = anEnc(s);
    if (!enc) return { warn: ['no fight to weigh'] };
    const c = captain(s, ['shieldwall']);
    enc.army.riders = [c.pid];
    const f = H.honourPower(s, enc.army.units, [[c.pid]]);
    const all = enc.army.units.every(u => !T.REACHES.foot(TYPES[u.key]));
    if (!all && !(f > 1)) out.push(`a Shield-wall host is worth ×${f}`);
    let rolled = null;
    const was = s.resolve;
    const odds = s.autoOdds(enc).chance;
    s.resolve = function (A, D, bonus, ma, md) { rolled = { A, D, bonus, ma, md }; return was.call(this, A, D, bonus, ma, md); };
    s.autoResolve(enc);
    s.resolve = was;
    if (!rolled) return ['nothing rolled'];
    const a = power(rolled.A) + rolled.ma, d = (power(rolled.D) + rolled.md) * rolled.bonus;
    let win = 0;
    for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) if (a * (0.85 + 0.3 * (i + 0.5) / 24) > d * (0.85 + 0.3 * (j + 0.5) / 24)) win++;
    if (Math.abs(win / 576 - odds) > 0.005) out.push(`shown ${odds.toFixed(3)}, rolled at ${(win / 576).toFixed(3)}`);
    const walled = s.pois.find(p => p.owner !== 0 && p.kind === 'castle');
    if (walled) {
      const keeper = captain(s, ['gates'], walled.owner ?? 0), bare = s.defenceBonus(walled);
      (walled.riders ||= []).push(keeper.pid);
      if (Math.abs(s.defenceBonus(walled) / bare - 1.03) > 1e-9) out.push(`Stout gates raise a castle's defence ×${(s.defenceBonus(walled) / bare).toFixed(3)}`);
    }
    return out;
  }));
  await check('with no honours the numbers are as before: no share, no walls, nothing on the field', () => musterWorld(1, make => {
    const s = make(), out = [];
    for (const p of s.people) p.upgrades = [];
    for (const p of s.pois) { if (H.hallDefence(s, p) !== 1 || H.hallOf(s, p).length) out.push(`${p.name} has something`); }
    for (const a of s.armies) if (H.honourPower(s, a.units, [a.riders]) !== 1 || s.marchBoost(a) !== 1) out.push(`${a.name} has something`);
    const { b, regs } = battleWith([[]]);
    if (b.hasHonours || b.honourIn(regs.spear, 'shieldwall')) out.push('an honour on the field with none held');
    return sample(out);
  }));
  await check('houses\' people take their path\'s honours in order, and taking them draws nothing from the world\'s dice', () => musterWorld(0, make => {
    const s = make(), t = make(), out = [];
    for (const c of s.captains) if (c.side > 0) c.level = 5;
    for (const c of t.captains) if (c.side > 0) c.level = 5;
    H.tickHonours(s);
    if (s.rand() !== t.rand()) out.push('tickHonours drew from the world\'s dice');
    for (const p of s.people) {
      if (!(p.side > 0) || !p.upgrades?.length) continue;
      const trial = { ...p, upgrades: [], honourNext: null, honourPath: null };
      // (a lord spends his points line by line, General then Steward; anyone else takes them in one run)
      if (H.pointLord(s, p)) for (const grp of ['general', 'steward']) for (let i = 0; i < H.heldIn(p, grp); i++) trial.upgrades.push(H.nextFor(s, trial, [grp]));
      else for (let i = 0; i < p.upgrades.length; i++) trial.upgrades.push(H.nextFor(s, trial));
      if (trial.upgrades.join() !== p.upgrades.join()) out.push(`${p.name}: ${p.upgrades}, not ${trial.upgrades}`);
    }
    return sample(out);
  }));
  await check('a child holds none until grown, then takes all they are owed at once; the dead and the held reach nothing', () => familyWorld(s => {
    const out = [], h = s.houses.findIndex((x, i) => i && !x.bandit && !x.invader), D = P.lordOf(s, h);
    D.upgrades = [];
    for (const k of L.SKILLS) D.skills[k] = 15;
    const born = D.born;
    D.born = s.time - 1;
    H.tickHonours(s);
    if (D.upgrades.length) out.push(`a child holds ${D.upgrades}`);
    D.born = born;
    H.tickHonours(s);
    if (D.upgrades.length !== H.owed(s, D) || !D.upgrades.length) out.push(`grown: ${D.upgrades.length} of ${H.owed(s, D)}`);
    const keys = new Set(D.upgrades);
    D.hold = { by: 0, at: s.home.id, since: 0, askedAt: 0, kind: 'captive' };
    if (H.hallPlaces(s, D).length || H.honourPower(s, spears(20), [[D.pid]]) !== 1) out.push('a held lord\'s honours still reach');
    D.hold = null;
    D.alive = false;
    if (H.hallPlaces(s, D).length || H.honourPower(s, spears(20), [[D.pid]]) !== 1) out.push(`a dead lord's honours still reach (${[...keys]})`);
    return out;
  }));
  await check('a save and reload gives back every honour, path and chosen next; a V2 save loads and after a tick everyone holds what they are owed', async () => {
    const out = [];
    await musterWorld(1, async make => {
      const s = make();
      H.tickHonours(s);
      const c = captain(s, ['shieldwall']);
      c.honourPath = 'bows'; c.honourNext = 'sethorse';
      const was = s.people.map(p => `${p.pid}:${p.upgrades}:${p.honourPath}:${p.honourNext}`);
      await withLoaded(SV.snapshot(s), v => {
        v.people.map(p => `${p.pid}:${p.upgrades}:${p.honourPath}:${p.honourNext}`).forEach((x, i) => { if (x !== was[i]) out.push(`reload: ${was[i]} became ${x}`); });
      });
    });
    for (const name of ['save-v2-7.json', 'save-v2-6.json', 'save-v1.json']) {
      await withLoaded(S.migrate(await fixture(name)), async (old, module) => {
        const HQ = await module('./world/honours.js');
        HQ.tickHonours(old);
        for (const p of old.people) if (p.alive && !p.gone && (p.upgrades || []).length < HQ.owed(old, p)) out.push(`${name}, ${p.name}: ${(p.upgrades || []).length} of ${HQ.owed(old, p)}`);
      });
    }
    return sample(out);
  });
  await check('the V3-7 fixture loads with its honours: your lord\'s four, a path set by hand, a next chosen, a vassal\'s and the houses\' (tools/fixtures/save-v3-7.json)', async () => {
    const out = [];
    await withLoaded(S.migrate(await fixture('save-v3-7.json')), async (got, module) => {
      const me = P.lordOf(got, 0), all = got.people.filter(p => p.alive);
      if (me?.upgrades?.length !== 4) out.push(`your lord holds ${me?.upgrades}`);
      if (!all.some(p => p.honourPath === 'bows')) out.push('no path set by hand');
      if (!all.some(p => p.honourNext === 'sethorse')) out.push('no next chosen');
      if (!all.some(p => p.kind === 'vassal' && p.upgrades?.length)) out.push('no vassal with honours');
      if (!all.some(p => p.kind === 'lord' && p.side > 0 && p.upgrades?.length)) out.push('no house lord with honours');
      const HQ = await module('./world/honours.js');
      HQ.tickHonours(got);
      for (const p of all) if (!p.gone && (p.upgrades || []).length < HQ.owed(got, p)) out.push(`${p.name}: ${p.upgrades?.length} of ${HQ.owed(got, p)}`);
    });
    return sample(out);
  });
}

async function northChecks() {
  const N = await import('./world/north.js'), M = await import('./world/muster.js'), A = await import('./world/arriere.js'), G = await import('./world/goals.js'), { unit, headcount } = await import('./world/world.js'), { alerts } = await import('./world/alerts.js'), march = await import('./world/march.js');
  group = 'The north';
  const theirs = s => s.armies.filter(a => !a.gone && !a.wagon && a.side === s.invader);

  await check('one northern host a wave, two when the table splits it, and no column between northern places but to a muster', () => northWorld(2, (s, run) => {
    const out = new Set();
    // (kept alive and unfought: the invariant is about what the north itself sends)
    run(1100, t => {
      if (t % 5) return;
      const by = new Map();
      for (const H of s.north.hosts) by.set(H.wave, (by.get(H.wave) || 0) + 1);
      for (const [n, k] of by) {
        const parts = N.waveSize(n, 3) > N.NORTH_WAVES.hostMax ? 2 : 1;
        if (k > parts) out.add(`wave ${n} has ${k} hosts afoot`);
      }
      for (const a of theirs(s)) {
        const to = a.path.at(-1);
        if (!to || to.owner !== s.invader || a.retreating || a.wave || a.mode === 'raid') continue;
        if (a.northJoin === undefined) out.add(`${a.name} marches between northern places, to ${to.name}`);
      }
      for (const a of theirs(s)) if (a.wave && !s.north.hosts.some(H => H.army === a.id) && !a.retreating) out.add(`${a.name} is afoot and no wave knows it`);
    });
    if (s.north.wave < 2) out.add(`only ${s.north.wave} waves in 18 minutes`);
    return [...out];
  }));

  await check('a wave\'s size is its number and the war camps standing, whatever your strength', async () => {
    const sizes = strong => northWorld(2, s => {
      if (strong) {
        s.home.garrison.push(unit('sword', 5000, 'A great host'));
        for (const p of s.held) p.garrison.push(unit('sword', 800, 'More'));
        s.spawnArmy(0, [unit('sword', 3000, 'More still')], s.home);
      }
      const out = [];
      for (let i = 0; i < 6; i++) {
        s.north.hosts = [];
        out.push(N.musterWave(s).reduce((n, H) => n + H.men, 0));
      }
      return out;
    });
    // (a realm wave's wizards, shamans and giants take their worth out of the Gate's men: specs/V3_6 rule 21)
    const { mageWorth } = await import('./economy.js'), { GIANT } = await import('./spells.js');
    const worth = R => Math.round(R.giant * GIANT.worth + R.frost * mageWorth(R.frostLevel) + R.shaman * mageWorth(1));
    const a = await sizes(false), b = await sizes(true), want = [1, 2, 3, 4, 5, 6].map(n => N.waveSize(n, 3) - worth(N.row(n)));
    const out = [];
    if (a.join() !== b.join()) out.push(`${a.join()} grew to ${b.join()} with your strength`);
    if (a.join() !== want.join()) out.push(`waves of ${a.join()}, not the table's ${want.join()}`);
    return out;
  });

  await check('a wave is told with its target and time before it marches, and the goal line says the same', () => northWorld(2, (s, run) => {
    const out = [];
    run(8);
    const [H] = s.north.hosts;
    if (!H) return ['no wave mustering 8 s after the wall fell'];
    const to = s.byId[H.to], a = s.armies.find(x => x.id === H.army);
    if (H.march - s.time < 60) out.push(`it marches in ${Math.round(H.march - s.time)} s`);
    if (!s.logs.some(([t]) => t.includes(H.jarl) && t.includes(to.name))) out.push('no news of it');
    if (a.path.length) out.push('it marches before its time');
    const line = G.goalNow(s)?.next || '', [g] = G.northGoals(s);
    for (const want of [H.jarl, to.name, 'War camps: 3 of 3']) if (!line.includes(want)) out.push(`the goal line "${line}" lacks "${want}"`);
    if (!g.tip.includes(H.jarl) || !g.tip.includes(to.name)) out.push(`the goals panel "${g.tip}" does not name them`);
    if (!alerts(s).some(x => x.text.includes(H.jarl) && x.text.includes(to.name))) out.push('no line under Needs you');
    // the countdown says what it counts: when it sets out while it stands, when it reaches the place once it marches
    if (!new RegExp(`sets out in \\d+:\\d\\d for ${to.name}`).test(line)) out.push(`mustering, the goal line reads "${line}"`);
    run(Math.ceil(H.march - s.time) + 3);
    if (!a.gone && !a.retreating && a.path.at(-1) !== to && s.byId[H.to] === to) out.push(`it did not march on ${to.name}`);
    const later = N.waveLine(s);
    if (H.phase === 'march' && s.byId[H.to] === to && !later.includes(`reaches ${to.name} in `)) out.push(`marching, the goal line reads "${later}"`);
    return out;
  }));

  await check('each wave goes for the first held place on its war camp\'s road, the camps in turn, and holds to it unless it falls', () => northWorld(2, (s, run) => {
    const out = [], held = p => p.owner !== null && p.owner !== s.invader && p.owner !== s.bandits && p.kind !== 'camp', froms = [];
    s.north.wave = N.NORTH_WAVES.near;   // (the first waves keep to your reach: their own check)
    for (let i = 0; i < 3; i++) {
      s.north.hosts = [];
      const [H] = N.musterWave(s), from = s.byId[H.from], to = s.byId[H.to];
      froms.push(H.from);
      const first = s.route(from, s.crown).path.find(held);
      if (first && to !== first) out.push(`from ${from.name} it makes for ${to.name}, not ${first.name}`);
    }
    if (new Set(froms).size !== 3) out.push(`three waves mustered at ${new Set(froms).size} camps`);
    s.armies = s.armies.filter(a => a.side !== s.invader);
    s.north.hosts = [];
    s.north.wave = N.NORTH_WAVES.near;
    const [H] = N.musterWave(s), to = s.byId[H.to];
    run(3);
    if (H.to !== to.id) out.push('it changed its target while it stood');
    s.takePlace(to, s.invader);
    run(Math.ceil(H.march - s.time) + 3);
    const a = s.armies.find(x => x.id === H.army);
    if (a && H.to === to.id) out.push(`${to.name} fell already and the host still makes for it`);
    if (a && !s.logs.some(([t]) => t.includes('turns for'))) out.push('it turned aside without saying so');
    return out;
  }));

  await check('a wave you are told of is a wave you can meet: its warning is its march and your muster, and the first waves keep to your reach', () => northWorld(2, s => {
    const out = [], T = N.NORTH_WAVES, { armyStep } = march, foot = [{ key: 'spear', count: 1 }];
    const step = winter => armyStep({ march: s.march, winter }, { side: -1, units: foot });
    let told = null;
    for (let n = 1; n <= 6; n++) {
      s.north.hosts = [];
      s.time = s.north.next;   // (each told on its own day)
      const hosts = N.musterWave(s);
      if (told !== null && Math.abs(s.time - told - T.gap) > 1) out.push(`wave ${n} was told ${Math.round(s.time - told)} s after the one before, not ${T.gap}`);
      told = s.time;
      for (const H of hosts) {
        const from = s.byId[H.from], to = s.byId[H.to], stand = H.march - s.time;
        const yours = N.yourRoad(s, to) / step(true), theirs = s.route(from, to).length / step(false);
        if (stand < T.muster - 1e-6) out.push(`wave ${n} stands ${Math.round(stand)} s, less than your muster\'s ${T.muster}`);
        if (stand + theirs < T.muster + yours - 1) out.push(`wave ${n} is at ${to.name} in ${Math.round(stand + theirs)} s: your host from ${N.seatOf(s).name} needs ${Math.round(T.muster + yours)}`);
        const reachable = s.pois.some(p => p.owner !== null && p.owner !== s.invader && p.owner !== s.bandits && p.kind !== 'camp' && !hosts.some(x => x !== H && x.to === p.id) && N.inReach(s, from, p));
        if (n <= T.near && reachable && !N.inReach(s, from, to)) out.push(`wave ${n} made for ${to.name}, out of your reach`);
      }
    }
    return out;
  }));

  await check('a sworn house\'s call adds its men to your host and sends no army of its own', () => northWorld(2, (s, run, HOUSES) => {
    const out = [], held = h => s.pois.filter(p => p.owner === h.index && p.kind !== 'camp');
    const h = HOUSES.find(x => x.index && s.sworn(x.index) && held(x).length);
    for (const p of held(h)) p.garrison = [unit('spear', 60, `${h.short} spearmen`)];
    const dest = s.home, row = M.musterRows(s, dest).find(r => r.key === `sw:${h.index}`);
    if (!row?.ok) return [`no row for ${h.name}: ${row?.why}`];
    const had = aboutYou(s, h.index).length, theirs = () => s.armies.filter(a => !a.gone && a.side === h.index).length, before = theirs();
    const mine = () => [...M.yours(s)].filter(x => x.u.sworn === h.index).reduce((n, x) => n + (x.u.count ?? x.u.alive), 0);
    const r = M.musterHost(s, dest, new Set([row.key]));
    if (!r.ok) return [r.why];
    if (r.men !== row.men || mine() !== row.men) out.push(`the row said ${row.men}, the call raised ${r.men}, ${mine()} are yours`);
    if (theirs() !== before) out.push('the house sent an army of its own');
    if (!aboutYou(s, h.index).slice(had).some(m => m.text === 'Called to your host' && m.n < 0)) out.push('no cooling of their opinion');
    if (!/serve \d+ minutes from the march|serves \d+ minutes from the march/.test(row.note)) out.push(`the row does not say their term: "${row.note}"`);
    if (M.musterRows(s, dest).find(x => x.key === row.key)?.ok) out.push('they may be called again at once');
    if (!M.swornIn(s, r.host.id).some(x => x.house === h)) out.push('their banner is not on the host');
    const d = M.disbandHost(s, r.host.id);
    if (!d.ok) out.push(d.why);
    else if (mine()) out.push(`${mine()} of theirs stayed yours after the host was disbanded`);
    return out;
  }));

  await check('a sworn house\'s men serve a term like anyone\'s: it starts at the march, and then they go home and the house rests', () => northWorld(2, (s, run, HOUSES) => {
    const out = [], held = h => s.pois.filter(p => p.owner === h.index && p.kind !== 'camp');
    const h = HOUSES.find(x => x.index && s.sworn(x.index) && held(x).length);
    for (const p of held(h)) p.garrison = [unit('spear', 60, `${h.short} spearmen`)];
    const dest = s.home, key = `sw:${h.index}`, R = A.ARRIERE;
    const r = M.musterHost(s, dest, new Set([key]));
    if (!r.ok) return [r.why];
    const theirs = () => [...M.yours(s)].filter(x => x.u.sworn === h.index);
    A.tickTerms(s);
    if (!theirs().length || theirs().some(x => !A.waiting(x.u))) out.push('their term runs before any march');
    const a = s.spawnArmy(0, [], dest, 'The host');
    for (const col of s.armies.filter(x => x !== a && x.musterFor === r.host.id)) { a.units.push(...col.units); s.removeArmy(col); }
    if (!a.units.length) return [...out, 'no column of theirs to march'];
    s.order(a, s.held.find(p => p !== dest));
    A.tickTerms(s);
    const serve = A.banServe(s, h.index);
    if (theirs().some(x => Math.abs(x.u.until - s.time - serve) > 1e-6)) out.push('their term did not start at the march');
    s.time += serve + 1;
    A.tickArriere(s);
    M.tickSworn(s);
    if (theirs().length) out.push(`${theirs().length} of their units still serve after their term`);
    const row = M.musterRows(s, dest).find(x => x.key === key);
    if (row?.ok || !/Resting/.test(row?.why || '')) out.push(`after they go home the row reads "${row?.why}"`);
    if (Math.abs(s.dip[h.index].swornRest - s.time - R.rest) > 1e-6) out.push('the house does not rest as long as a place\'s ban does');
    return out;
  }));

  await check('before the crowning the north is heard: refugees name it from Count, one warband comes at Duke, and a stretch of wall can be mended', async () => {
    const E = await import('./world/events.js'), W = await import('./world/works.js'), out = [];
    out.push(...await musterWorld(11, make => {
      const s = make(), bad = [], p = s.home;
      if (s.rank !== 'Duke') return [`the scratch world is a ${s.rank}'s`];
      const ev = E.fire(s, 'refugees', p);
      if (!s.logs.some(([t]) => t.includes('northmen'))) bad.push('no word of the northmen');
      if (ev?.text && !ev.text.includes('northmen')) bad.push('the card does not name them');
      s.time = 900;
      N.tickWarband(s);
      const w = s.warband;
      if (!w) return [...bad, 'no warband told of in a Duke\'s winter'];
      const north = s.pois.filter(q => q.kind !== 'camp').sort((a, b) => a.z - b.z)[0];
      if (w.to !== north.id || w.men < 150 || w.men > 250) bad.push(`${w.men} men for ${s.byId[w.to].name}`);
      if (s.armies.some(a => a.northern)) bad.push('it comes before it is told');
      s.time = w.at + 1;
      N.tickWarband(s);
      const a = s.armies.find(a => a.northern);
      if (!a || a.path.at(-1) !== north) bad.push('no warband on its way');
      s.armies = s.armies.filter(x => x !== a);
      s.time += 1200;
      N.tickWarband(s);
      if (s.armies.some(x => x.northern)) bad.push('a second warband');
      const br = s.beyond.breaches[0];
      s.takePlace(br.to, 0);
      const o = W.worksAt(s, br.to).find(x => x.key === 'mend:0');
      if (!o?.ok) return [...bad, `no mending at ${br.to.name}: ${o?.why}`];
      W.startWork(s, br.to, 'mend:0');
      W.tickWorks(s, W.MEND.secs + 1);
      s.beginPart2();
      const real = s.wall.breaches[0];
      if (!real.sealed || real.from.links.includes(real.to)) bad.push('the mended stretch gave way with the rest');
      return bad;
    }));
    return out;
  });

  await check('a wave takes what is put in its way and goes on to the place it named', () => northWorld(2, (s, run, HOUSES) => {
    const out = [], held = p => p.owner !== null && p.owner !== s.invader && p.owner !== s.bandits && p.kind !== 'camp';
    s.north.wave = 3;
    const [H] = N.musterWave(s), from = s.byId[H.from];
    // (a house takes a free place on its road after it has named its target)
    const way = s.route(from, s.byId[H.to]).path.slice(0, -1).find(p => p.owner !== s.invader);
    const far = way ? s.byId[H.to] : s.route(s.byId[H.to], s.crown).path.find(held) || s.crown;
    const mid = way || s.byId[H.to];
    H.to = far.id;
    if (mid === far) return ['nothing to put in its way'];
    const h = HOUSES.find(x => x.index && s.sworn(x.index));
    if (!held(mid)) mid.owner = h.index;
    mid.garrison = [unit('militia', 5, 'A few')];
    if (mid.town || mid.owner === 0) return [`${mid.name} will not serve for the test`];
    const a = s.armies.find(x => x.id === H.army);
    a.at = null;
    a.x = mid.x; a.z = mid.z; a.path = [];
    H.phase = 'march';
    s.autoAssault(a, mid);
    if (mid.owner !== s.invader) out.push(`${mid.name} was not taken`);
    if (a.gone) out.push(`the host stopped at ${mid.name}`);
    run(2);
    if (!a.gone && a.path.at(-1) !== far) out.push(`it does not march on to ${far.name}`);
    return out;
  }));

  await check('no two hosts are sent to one place while another is free to take', () => northWorld(2, s => {
    const out = [];
    for (let i = 0; i < 5; i++) {
      N.musterWave(s);
      const tos = s.north.hosts.map(H => H.to);
      if (new Set(tos).size !== tos.length) { out.push(`after wave ${s.north.wave}: ${tos.map(t => s.byId[t].name).join(', ')}`); break; }
    }
    return out;
  }));

  await check('the Gate is stored for a long siege, and a wave that musters while you besiege it marches on your army, told as such', () => northWorld(0, s => {
    const out = [], T = N.NORTH_WAVES, gate = N.gateOf(s), camp = s.pois.find(p => p.beyond && p.kind === 'warcamp');
    if (s.storesFor(gate) !== T.gateStores) out.push(`the Gate's stores last ${s.storesFor(gate)} s, not ${T.gateStores}`);
    if (T.gap + T.relief + T.reliefReach >= T.gateStores) out.push('a relief can come after the Gate has starved');
    for (const side of [gate, camp]) {
      s.armies = [];
      s.north.hosts = [];
      s.encounter = null;
      const a = s.spawnArmy(0, [unit('sword', 1200, 'Besiegers')], side, 'The siege');
      a.food = 1e6;
      s.blockade({ army: a, poi: side });
      side.siegeFood = T.gateStores;   // (a war camp's own stores are short: this asks about the relief)
      s.north.next = s.time + 1;
      s.logs.length = 0;
      const hosts = N.musterWave(s), H = hosts[0], host = s.armies.find(x => x.id === H.army);
      if (H.relief !== side.id || H.to !== side.id) { out.push(`besieging ${side.name}, wave ${s.north.wave} makes for ${s.byId[H.to].name}`); continue; }
      if (hosts.slice(1).some(h => h.from === side.id)) out.push(`a second host mustered inside the siege of ${side.name}`);
      if (!s.logs.some(([t]) => t.includes(`marches to break the siege of ${side.name}`))) out.push(`no word that it marches to break the siege of ${side.name}`);
      if (!N.waveLine(s).includes(`break the siege of ${side.name}`)) out.push(`the goal line reads "${N.waveLine(s)}"`);
      if (N.besiegerAt(s, side) !== a || !host) { out.push(`the siege of ${side.name} did not hold as the relief stood up`); continue; }
      let met = null;
      for (let t = 0; t < T.relief + T.reliefReach + 60 && !met; t++) { s.update(1); if (s.encounter) { if (s.encounter.enemy === host) met = t; else s.autoResolve(s.encounter); } }
      if (met === null) { out.push(`the relief of ${side.name} never came to blows`); continue; }
      // (your army gone, it turns on the realm)
      s.encounter = null;
      host.halted = false;
      s.removeArmy(a);
      for (let t = 0; t < 3; t++) s.update(1);
      if (!host.gone && (H.relief || s.byId[H.to] === side)) out.push(`the siege over, ${H.jarl} still makes for ${side.name}`);
    }
    return out;
  }));

  await check('with every war camp broken, the Gate\'s relief comes from beyond it and reaches your army', () => northWorld(0, s => {
    const gate = N.gateOf(s);
    s.north.broken = s.pois.filter(p => p.beyond && p.kind === 'warcamp').map(p => p.id);
    for (const p of s.pois.filter(p => p.beyond && p.kind === 'warcamp')) p.owner = 0;
    s.armies = [];
    s.north.hosts = [];
    const a = s.spawnArmy(0, [unit('sword', 1200, 'Besiegers')], gate, 'The siege');
    a.food = 1e6;
    s.blockade({ army: a, poi: gate });
    const [H] = N.musterWave(s), host = H && s.armies.find(x => x.id === H.army);
    if (!host || H.relief !== gate.id || !H.beyond) return [`no relief from beyond: ${JSON.stringify(H)}`];
    if (Math.hypot(host.x - gate.x, host.z - gate.z) < 60) return ['it stands up on top of your army'];
    for (let t = 0; t < N.NORTH_WAVES.relief + 240; t++) {
      s.update(1);
      if (s.encounter?.enemy === host) return [];
      if (s.encounter) s.autoResolve(s.encounter);
    }
    return [`it never came to blows: ${H.phase}, ${Math.round(Math.hypot(host.x - gate.x, host.z - gate.z))} from the Gate`];
  }));

  await check('the Gate keeps its guard', () => northWorld(0, (s, run) => {
    const out = [], gate = N.gateOf(s);
    if (headcount(gate.garrison) < N.NORTH_WAVES.gateFloor) out.push(`${headcount(gate.garrison)} at the Gate as the wall falls`);
    gate.garrison = [unit('spear', 6, 'Six men')];
    run(3);
    if (headcount(gate.garrison) < N.NORTH_WAVES.gateFloor) out.push(`${headcount(gate.garrison)} at the Gate after its men were gone`);
    run(900, () => { if (gate.owner === s.invader && headcount(gate.garrison) < N.NORTH_WAVES.gateFloor && !s.armies.some(a => a.side !== s.invader && Math.hypot(a.x - gate.x, a.z - gate.z) < 60) && !out.length) out.push(`it fell to ${headcount(gate.garrison)}`); });
    return out;
  }));

  await check('a war camp taken thins the next wave for good, and every camp with the Gate opens Norrhold', () => northWorld(2, (s, run) => {
    const out = [], camps = s.pois.filter(p => p.beyond && p.kind === 'warcamp'), gate = N.gateOf(s);
    run(8);
    const before = N.nextSize(s);
    s.takePlace(camps[0], 0);
    const after = N.nextSize(s);
    if (!(after === before - N.row(s.north.wave + 1).camp)) out.push(`the next wave went from ${before} to ${after}`);
    s.takePlace(camps[0], s.invader);
    if (N.nextSize(s) !== after) out.push('a camp the north took back sends men again');
    s.takePlace(camps[1], 0);
    s.takePlace(camps[2], 0);
    s.checkEnd();
    if (s.winner !== null) out.push('won with the Gate still theirs');
    s.takePlace(gate, 0);
    s.checkEnd();
    if (s.winner !== null || s.north.stage !== 'homeland') out.push(`every camp and the Gate taken: winner ${s.winner}, stage ${s.north.stage}`);
    return out;
  }));
}

// ---- Norrhold's homeland (specs/V3_6, checks 1 to 16 and 18; those of the north's mages wait for V3-2) ----

// A throwaway war with every camp broken and the Gate just taken: the homeland open.
const homeWorld = (fn, more = 2) => northWorld(more, async (s, run, HOUSES) => {
  const N = await import('./world/north.js'), H = await import('./world/homeland.js');
  for (const c of s.pois.filter(p => p.beyond && p.kind === 'warcamp')) { s.takePlace(c, 0); c.garrison = []; }
  const gate = N.gateOf(s);
  s.takePlace(gate, 0);
  s.checkEnd();
  return fn(s, run, { N, H, gate, HOUSES });
});

async function homelandChecks() {
  group = 'Homeland';
  const R = await import('./world/realm.js'), T = await import('./world/homelandt.js'), N = await import('./world/north.js'), H = await import('./world/homeland.js');
  const { headcount, unit } = await import('./world/world.js'), C = await import('./world/captains.js'), S = await import('./world/supply.js'), SV = await import('./world/save.js'), SL = await import('./world/saveslots.js');
  const giants = units => units.reduce((n, u) => n + (u.key === 'giant' ? u.count : 0), 0);

  await check('the realm and the north beyond are the maps they were before the homeland (tools/fixtures/maps-v3-6.json)', async () => {
    const res = await fetch(new URL('../tools/fixtures/maps-v3-6.json', import.meta.url));
    if (!res.ok) return null;
    const was = await res.json(), out = [];
    const row = q => [q.id, q.name, q.kind, q.x, q.z, q.links.map(o => o.id).sort().join(' ')];
    for (const key of Object.keys(was)) {
      const [seed, size] = key.split('/'), realm = R.generateRealm(+seed, size), beyond = R.generateBeyond(+seed, realm.places);
      if (JSON.stringify(realm.places.map(row)) !== JSON.stringify(was[key].realm)) out.push(`${key}: the realm moved`);
      if (JSON.stringify(beyond.places.map(row)) !== JSON.stringify(was[key].beyond)) out.push(`${key}: the north beyond moved`);
    }
    return out;
  });
  await check('the homeland has the size\'s jarldoms, a steading each, every hold within a leg of the Throne, and all of it reached from the Gate', () => {
    const out = [];
    for (const seed of [1, 3, 7, 11, 42]) for (const size of ['small', 'normal', 'large']) {
      const realm = R.generateRealm(seed, size), beyond = R.generateBeyond(seed, realm.places), h = R.generateHomeland(seed, beyond, size);
      const holds = h.places.filter(p => p.kind === 'jarldom'), n = T.HOMELAND.jarldoms[size];
      if (holds.length !== n || h.places.filter(p => p.kind === 'steading').length !== n) out.push(`${seed}/${size}: ${holds.length} holds`);
      for (const j of holds) if (Math.hypot(j.x - h.throne.x, j.z - h.throne.z) > T.HOMELAND.leg) out.push(`${seed}/${size}: ${j.name} is more than a leg from the Throne`);
      const seen = new Set(h.gateRoads), queue = [...h.gateRoads];
      while (queue.length) for (const q of queue.shift().links) if (!seen.has(q)) { seen.add(q); queue.push(q); }
      if (h.places.some(p => !seen.has(p))) out.push(`${seed}/${size}: a place no road reaches`);
    }
    return out;
  });
  await check('taking every camp and the Gate opens the homeland: all of it the north\'s and seen, and no winner named', () => homeWorld(s => {
    const out = [], places = s.pois.filter(p => p.homeland);
    if (s.north.stage !== 'homeland') out.push(`stage ${s.north.stage}`);
    if (!places.length || places.some(p => p.owner !== s.invader || !p.seen)) out.push(`places: ${places.filter(p => p.owner !== s.invader || !p.seen).map(p => p.name)}`);
    if (s.winner !== null) out.push(`a winner, ${s.winner}`);
    for (const p of places.filter(p => p.kind === 'jarldom')) if (!H.jarlOf(s, p)) out.push(`${p.name} has no jarl`);
    return out;
  }));
  await check('a hold\'s guard is made good while its jarl is free and no enemy is near, and not while he is held', () => homeWorld(s => {
    const out = [], p = H.holds(s)[0], floor = H.guardFloor(s, p), men = () => headcount(p.garrison) - giants(p.garrison);
    p.garrison = [unit('spear', 10, 'Ten men')];
    H.tickHomeland(s);
    if (men() < floor) out.push(`made good to ${men()} of ${floor}`);
    C.takeCaptive(s, H.jarlOf(s, p), 0, { where: 'the check' });
    p.garrison = [unit('spear', 10, 'Ten men')];
    H.tickHomeland(s);
    if (men() > 10) out.push(`made good to ${men()} with its jarl held`);
    return out;
  }));
  await check('the Throne\'s guard and the homeland\'s waves count a share for each hold standing', () => homeWorld(s => {
    const out = [], t = H.throneOf(s);
    for (let k = 3; k >= 0; k--) {
      const n = H.standingHolds(s).length, row = N.rowNow(s, s.north.wave + 1);
      if (H.guardFloor(s, t) !== T.THRONE.guard + T.THRONE.share * n) out.push(`${n} holds: the Throne's floor ${H.guardFloor(s, t)}`);
      if (N.waveNow(s, s.north.wave + 1).men !== row.throne + row.jarl * n) out.push(`${n} holds: a wave of ${N.waveNow(s, s.north.wave + 1).men}`);
      const p = H.standingHolds(s)[0];
      if (p) { s.takePlace(p, 0); H.tickHomeland(s); }
    }
    return out;
  }));
  await check('every northern host carries the table\'s giants, in either stage, and is told with them', () => homeWorld(s => {
    const out = [];
    for (let i = 0; i < 5; i++) {
      s.north.hosts = [];
      const n = s.north.wave + 1, want = N.waveNow(s, n).giants, said = [], log = s.log;
      s.log = (text, ...rest) => { said.push(text); return log.call(s, text, ...rest); };
      const hosts = N.musterWave(s);
      s.log = log;
      const got = hosts.reduce((t, h) => t + giants(s.armies.find(a => a.id === h.army).units), 0);
      if (got !== want) out.push(`wave ${n}: ${got} giants, not ${want}`);
      if (want && !said.some(t => /giant/.test(t))) out.push(`wave ${n}: its giants went unsaid (${said[0]?.slice(0, 80) || 'nothing said'})`);
    }
    return out;
  }));
  await check('doubling your men, gold and places changes no wave\'s men or giants, in either stage', () => homeWorld((s, run, { HOUSES }) => {
    const sizes = () => [1, 2, 3, 4, 5].map(n => JSON.stringify(N.waveNow(s, n))).join();
    const out = [], was = sizes();
    HOUSES[0].gold *= 2;
    s.spawnArmy(0, [unit('sword', 5000, 'A great host')], s.home);
    for (const p of s.pois.filter(p => p.owner === null).slice(0, 5)) s.takePlace(p, 0, true);
    if (sizes() !== was) out.push('the homeland\'s waves grew');
    s.north.stage = 'realm';
    const realm = sizes();
    HOUSES[0].gold *= 2;
    s.spawnArmy(0, [unit('sword', 5000, 'More')], s.home);
    if (sizes() !== realm) out.push('the realm\'s waves grew');
    s.north.stage = 'homeland';
    return out;
  }));
  await check('the north puts no ransom for anyone but a jarl; a jarl\'s comes from the hoard', () => homeWorld((s, run, { HOUSES }) => {
    const out = [], offered = [], was = s.hooks;
    s.hooks = new Proxy({ offer: o => offered.push(o) }, { get: (o, k) => (k in o ? o[k] : was[k] || (() => {})) });
    const jarl = H.jarlOf(s, H.holds(s)[0]), other = C.makeCaptain(s, s.invader);
    for (const p of [jarl, other]) C.takeCaptive(s, p, 0, { where: 'the check' });
    for (const p of [jarl, other]) if (p.hold) p.hold.askedAt = -1e9;
    C.tickRansoms(s);
    const north = offered.filter(o => o.house?.invader);
    if (north.length !== 1 || !north[0].title.includes(jarl.name)) out.push(`offers from the north: ${north.map(o => o.title).join('; ') || 'none'}`);
    else {
      const gold = HOUSES[s.invader].gold;
      north[0].accept();
      if (HOUSES[s.invader].gold !== gold - H.ransomFor(jarl) || jarl.hold || !jarl.traits.some(t => t.startsWith('sold:'))) out.push('taking the gold did not send him home, from the hoard, with his grudge');
    }
    s.hooks = was;
    return out;
  }));
  await check('past the Gate the war is won only when the Throne is out of the north\'s hands, and then nothing of the north is left', () => homeWorld(s => {
    const out = [];
    for (const p of H.holds(s)) s.takePlace(p, 0);
    s.checkEnd();
    if (s.winner !== null) out.push('won with the Throne still the north\'s');
    s.takePlace(H.throneOf(s), 0);
    s.checkEnd();
    if (s.winner !== 0) out.push(`the Throne taken: winner ${s.winner}`);
    if (s.pois.some(p => p.owner === s.invader) || s.armies.some(a => !a.gone && a.side === s.invader)) out.push('the north still holds something');
    return out;
  }));
  await check('a host before the Winter Throne eats in full; before any other place, a quarter', () => homeWorld(s => {
    const out = [], t = H.throneOf(s), other = H.holds(s)[0], a = s.spawnArmy(0, [unit('spear', 100, 'Spears')], t, 'Before the walls');
    for (const [p, share] of [[t, 1], [other, 0.25]]) {
      a.x = p.x; a.z = p.z; a.siege = { p: p.id, since: s.time };
      const winter = s.winter ? S.WINTER_EAT : 1, want = S.EAT * share * winter, got = S.eatRate(s, a);
      if (Math.abs(got - want) > 1e-9) out.push(`before ${p.name}: ${got}, not ${want}`);
    }
    return out;
  }));
  await check('every sally is told a while before it comes, none comes in a fight at the Throne, and none once the giants are dead', () => homeWorld(s => {
    const out = [], t = H.throneOf(s), a = s.spawnArmy(0, [unit('spear', 400, 'Spears')], t, 'Besiegers');
    a.x = t.x; a.z = t.z; a.at = t; a.siege = { p: t.id, since: s.time };
    let told = null, fought = null, asked = 0;
    const was = s.hooks;
    s.hooks = new Proxy({ ask: enc => { if (enc.sally) { asked++; fought = s.time; } } }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    for (let i = 0; i < 800 && !asked; i++) { s.time += 1; s.encounter = null; H.tickHomeland(s); if (told === null && s.north.sally?.told) told = s.time; }
    if (!asked) out.push('no sally in 800 s of siege');
    else if (told === null || fought - told < T.THRONE.sally.warn) out.push(`told ${told === null ? 'never' : fought - told + ' s before'}`);
    // a fight being had: none marches
    for (const x of s.armies.filter(x => x.home === t.id)) s.removeArmy(x);
    t.garrison.push({ key: 'giant', count: 2, name: 'Frost giants' });
    s.encounter = { kind: 'field', army: a }; s.north.sally = { at: s.time, told: true };
    const before = asked;
    H.tickHomeland(s);
    if (asked !== before) out.push('one marched while a fight was being had');
    s.encounter = null;
    t.garrison = t.garrison.filter(u => u.key !== 'giant'); for (const x of s.armies.filter(x => x.home === t.id)) s.removeArmy(x);
    s.north.sally = { at: s.time, told: true };
    H.tickHomeland(s);
    if (asked !== before) out.push('one came with the giants dead');
    s.hooks = was;
    return out;
  }));
  await check('with giants cut, no army or place holds one, and the Long Hall and the Throne have a ram each', async () => {
    const was = T.HOMELAND.giants;
    try {
      T.HOMELAND.giants = false;
      return await homeWorld(s => {
        const out = [];
        for (const x of [...s.pois, ...s.armies]) if (giants(x.garrison || x.units || [])) out.push(`${x.name} has a giant`);
        for (const p of [H.holds(s).find(p => p.jarldom === 'hall'), H.throneOf(s)]) if (p.garrison.filter(u => u.key === 'ram').length !== 1) out.push(`${p.name}: ${p.garrison.filter(u => u.key === 'ram').length} rams`);
        return out;
      });
    } finally { T.HOMELAND.giants = was; }
  });
  await check('a save past the Gate comes back the same: stage, places, jarls, heirs, a held jarl, shares and the sally clock', () => homeWorld((s, run, { HOUSES }) => {
    const p = H.holds(s)[0], jarl = H.jarlOf(s, p);
    C.takeCaptive(s, jarl, 0, { where: 'the check' });
    (jarl.traits ||= []).push('sold:the check');
    H.tickHomeland(s);
    s.north.sally = { at: s.time + 120, told: true };
    const snap = w => JSON.stringify([w.north.stage, w.north.fallen, w.north.sally, w.pois.filter(q => q.homeland).map(q => [q.id, q.owner === w.invader, headcount(q.garrison), q.stores, !!q.frozen, q.jarldom || '', (q.riders || []).length]),
      w.people.filter(q => q.jarlOf || q.heirTo).map(q => [q.name, q.jarlOf, q.heirTo, !!q.hold, q.traits]), H.guardFloor(w, H.throneOf(w))]);
    const a = snap(s), b = snap(SV.loadGame(JSON.parse(JSON.stringify(SV.snapshot(s))), new Proxy({}, { get: () => () => {} })));
    return a === b ? [] : [`${a.slice(0, 180)} came back ${b.slice(0, 180)}`];
  }));
  await check('the V3-6 fixture loads past the Gate with a jarl held and one sold back, a larder taken, a hold fallen and a sally told (tools/fixtures/save-v3-6.json)', async () => {
    const res = await fetch(new URL('../tools/fixtures/save-v3-6.json', import.meta.url), { cache: 'no-store' });
    if (!res.ok) return null;
    return withLoaded(SL.migrate(await res.json()), (w, module) => {
      const out = [], N_ = w.north;
      if (N_?.stage !== 'homeland') return [`stage ${N_?.stage}`];
      const places = w.pois.filter(p => p.homeland);
      if (places.length < 7 || places.some(p => !Number.isFinite(p.x) || !p.links.length)) out.push(`${places.length} homeland places`);
      if (!w.people.some(p => p.jarlOf && p.hold)) out.push('no jarl held');
      if (!w.people.some(p => (p.traits || []).some(t => t.startsWith('sold:')))) out.push('no jarl sold back');
      if (!N_.vengeance || !N_.larders?.length || !N_.fallen?.length || !N_.sally?.told) out.push(`vengeance ${!!N_.vengeance}, larders ${N_.larders?.length}, fallen ${N_.fallen?.length}, sally ${!!N_.sally}`);
      return out;
    });
  });
  await check('a war with the north saved before the homeland loads into the realm stage, with its homeland made from the seed', () => northWorld(2, s => {
    const data = JSON.parse(JSON.stringify(SV.snapshot(s)));
    data.version = 15;   // (the last version before the homeland)
    delete data.world.north.stage;
    const d = SL.migrate(data);
    const w = SV.loadGame(d, new Proxy({}, { get: () => () => {} }));
    const out = [];
    if (w.north.stage !== 'realm') out.push(`stage ${w.north.stage}`);
    if (!w.homeland?.places?.length) out.push('no homeland made');
    if (w.pois.some(p => p.homeland)) out.push('the homeland is already on the map');
    return out;
  }));
  await check('before the Throne a host sends its own wagons, never more than a few at once on the road', () => homeWorld(s => {
    const out = [], t = H.throneOf(s), a = s.spawnArmy(0, [unit('spear', 600, 'Spears')], t, 'Hungry besiegers');
    a.x = t.x; a.z = t.z; a.at = t; a.siege = { p: t.id, since: s.time };
    for (const p of s.pois.filter(p => p.owner === 0 && p.town)) p.town.put(p.town.keep, 'food', 900);
    a.food = 10;
    const road = () => s.armies.filter(x => !x.gone && x.wagon?.to === a).length;
    for (let i = 0; i < 12; i++) { S.supplyArmies(s, 1); if (road() > T.HOMELAND.wagonsOut) out.push(`${road()} wagons on the road`); a.food = 10; }
    if (!road()) out.push('none sent, with villages to send from');
    return [...new Set(out)];
  }));

  await check('the Winter Throne taken is the end of the war: nobody is asked whether to rule it or grant it', () => homeWorld(s => {
    const out = [], t = H.throneOf(s), other = H.holds(s)[0], asked = [];
    s.hooks = new Proxy({ watching: () => null, ruleOffer: p => asked.push(p.name) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    Object.defineProperty(s, 'rank', { configurable: true, get: () => 'King' });
    s.ruledByYou = () => 99;
    for (const p of [other, t]) { p.owner = 0; s.offerRule(p); }
    if (asked.join() !== other.name) out.push(`asked about: ${asked.join(', ') || 'nothing'}`);
    s.checkEnd();
    if (s.winner !== 0) out.push('the war did not end');
    return out;
  }));

  // ---- the north's mages (specs/V3_6 checks 2, 3, 4 and 17) ----
  const M = await import('./world/mages.js'), E = await import('./economy.js'), { GIANT } = await import('./spells.js');
  const abroad = s => s.people.filter(m => m.alive && !m.gone && m.magic?.north);
  const brought = (s, hosts) => hosts.reduce((n, h) => {
    const a = s.armies.find(x => x.id === h.army), list = C.ridersOfArmy(s, a);
    return { frost: n.frost + list.filter(m => N.northKind(m) === 'frost').length, shaman: n.shaman + list.filter(m => N.northKind(m) === 'shaman').length, giants: n.giants + giants(a.units) };
  }, { frost: 0, shaman: 0, giants: 0 });
  // Every row's wave raised in turn: what came, what the table says, and what the herald named.
  const everyRow = (s, stage) => {
    const out = [], said = [], was = s.hooks;
    s.hooks = new Proxy({ watching: () => null, herald: m => said.push(m.text) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    for (let n = 1; n <= 6; n++) {
      for (const a of s.armies.filter(a => !a.gone && a.side === s.invader)) s.removeArmy(a);
      Object.assign(s.north, { wave: n - 1, hosts: [], took: [], next: s.time });
      const want = N.waveNow(s, n);
      said.length = 0;
      const hosts = N.musterWave(s), got = brought(s, hosts);
      if (got.frost !== want.frost || got.shaman !== want.shaman || got.giants !== want.giants) out.push(`${stage} wave ${n}: ${JSON.stringify(got)} for ${want.frost}, ${want.shaman} and ${want.giants}`);
      for (const h of hosts) { const words = N.extraWords(h); if (words && !said.join(' ').includes(words)) out.push(`${stage} wave ${n}: the herald did not say '${words}'`); }
    }
    s.hooks = was;
    return out;
  };
  await check('every northern host carries its row\'s frost wizards, shamans and giants, and its herald names them', async () => [
    ...(await northWorld(2, s => everyRow(s, 'realm'))), ...(await homeWorld(s => everyRow(s, 'homeland')))]);
  await check('your men, gold and places change no wave\'s men, wizards, shamans or giants, in either stage', async () => {
    const twice = (s, stage) => {
      const out = [], rows = () => JSON.stringify([1, 2, 3, 4, 5, 6].map(n => N.waveNow(s, n))), was = rows();
      s.houses[0].gold = s.houses[0].gold * 2 + 5000;
      for (const a of s.armies.filter(a => a.side === 0)) for (const u of a.units) u.count *= 2;
      for (const p of s.pois.filter(p => p.owner === null && !p.beyond && !p.homeland)) p.owner = 0;
      if (rows() !== was) out.push(`${stage}: the waves changed with your strength`);
      return out;
    };
    return [...(await northWorld(2, s => twice(s, 'realm'))), ...(await homeWorld(s => twice(s, 'homeland')))];
  });
  await check('no shaman is ever held: fifty beaten fights, and each one taken walks into the snow instead', () => northWorld(2, s => {
    const out = [], place = N.gateOf(s), said = [];
    s.log = text => said.push(text);
    for (let i = 0; i < 50; i++) {
      const m = N.makeNorthMage(s, 'shaman', 1, place);
      C.fates(s, [{ side: s.invader, won: false, men: 0, riders: [{ pid: m.pid, share: 1 }] }, { side: 0, won: true, men: 500, riders: [] }], 'the check', { near: place });
      if (m.hold) out.push(`${m.name} is held`);
      if (C.takeCaptive(s, m, 0, { near: place })) out.push(`${m.name} could be taken`);
    }
    if (!said.some(t => /walked off into the snow/.test(t))) out.push('none of fifty walked into the snow');
    return out;
  }));
  await check('the north\'s mages know their kind\'s list and learn nothing; a realm wave is as strong as its V1 row', () => northWorld(2, s => {
    const out = [], list = abroad(s);
    const gate = list.filter(m => N.gateOf(s).riders?.includes(m.pid));
    if (gate.filter(m => N.northKind(m) === 'frost').length !== T.HOMELAND.gateMages.frost || gate.filter(m => N.northKind(m) === 'shaman').length !== T.HOMELAND.gateMages.shaman) out.push(`the Gate has ${gate.length} of its own`);
    for (const m of [...list, N.makeNorthMage(s, 'frost', 8, N.gateOf(s))]) {
      const kind = N.northKind(m), level = m.magic.level, xp = m.magic.xp;
      M.gainXp(s, m, 500);
      M.battleXp(s, m, { kills: 40, won: true, healed: 100, casts: {} }, 'the check');
      if (m.magic.level !== level || m.magic.xp !== xp) out.push(`${m.name} grew: level ${m.magic.level}, ${m.magic.xp} xp`);
      if (JSON.stringify(m.magic.spells) !== JSON.stringify(T.NORTH_SPELLS[kind](level))) out.push(`${m.name}, a ${kind} of level ${level}: ${m.magic.spells}`);
    }
    for (let n = 1; n <= 6; n++) {
      const R = N.row(n), w = N.waveNow(s, n), full = N.waveSize(n, N.campsStanding(s).length);
      const sum = w.men + w.frost * E.mageWorth(R.frostLevel) + w.shaman * E.mageWorth(1) + w.giants * GIANT.worth;
      if (Math.abs(sum - full) > 160) out.push(`wave ${n}: ${Math.round(sum)} in strength for a row of ${full}`);
    }
    return out;
  }));
  await check('the holds and the Throne have their wizards and shamans; a jarl held takes one wizard from the Throne into the next host', () => homeWorld(s => {
    const out = [], t = H.throneOf(s), n = H.holds(s).length;
    for (const p of H.holds(s)) {
      const J = T.JARLDOMS[p.jarldom], m = H.magesAt(s, p);
      if (m.frost !== (J.frost || 0) || m.shaman !== (J.shaman || 0)) out.push(`${p.name}: ${m.frost} and ${m.shaman}, for ${J.frost} and ${J.shaman}`);
    }
    const at = H.magesAt(s, t);
    if (at.frost !== T.THRONE.frost + n || at.shaman !== T.THRONE.shaman) out.push(`the Throne: ${at.frost} and ${at.shaman}`);
    const hold = H.holds(s)[0];
    C.takeCaptive(s, H.jarlOf(s, hold), 0, { where: 'the check' });
    H.tickHomeland(s);
    const freed = s.people.filter(m => m.alive && m.nextHost);
    if (freed.length !== 1) return [...out, `${freed.length} wizards freed by the held jarl`];
    for (const a of s.armies.filter(a => !a.gone && a.side === s.invader)) s.removeArmy(a);
    Object.assign(s.north, { wave: 0, hosts: [], took: [], next: s.time, vengeance: null });
    const hosts = N.musterWave(s);
    if (!hosts.some(h => s.armies.find(a => a.id === h.army)?.riders.includes(freed[0].pid))) out.push(`${freed[0].name} did not march with the next host`);
    return out;
  }));
}

// ---- the crown costs deeds (specs/CROWN.md) ----

// A throwaway world on which you are a duke with Kingsbridge not yet yours, at peace with every house.
// `take(n)` gives you n more places that are no house's.
async function crownWorld(fn, size = 'normal') {
  const W = await import('./world/world.js'), { World, headcount, unit } = W;
  const C = await import('./world/crown.js'), D = await import('./world/diplomacy.js'), B = await import('./world/warbook.js'), P = await import('./world/peace.js');
  const people = await import('./world/people.js'), O = await import('./world/opinion.js');
  // (a couple joining your house and house h: how a save from before marriages were people is brought up)
  const wed = (s, h) => { s.dip[h].married = true; people.bringMarriages(s, s.dip); };
  return withScratchHouses(FACTIONS => {
    const s = new World(7, {}, { size, aggression: 'normal' });
    const told = { heralds: [], cards: [], ended: [] };
    s.hooks = new Proxy({ watching: () => null, herald: m => told.heralds.push(m), claim: c => told.cards.push(c), ended: x => told.ended.push(x) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    s.log = () => {};
    const places = () => s.pois.filter(p => p.owner === 0).length;
    const duke = (n = 11) => {
      const free = s.pois.filter(p => (p.owner === null || p.owner === s.bandits) && p.kind !== 'crown' && !p.beyond && !p.hideout);
      while (places() < n && free.length) s.takePlace(free.shift(), 0, true);
      for (const H of FACTIONS.slice(1, s.bandits)) for (const p of s.pois.filter(q => q.owner === H.index && q !== H.seat && q.kind !== 'crown').slice(2)) if (places() < n) s.takePlace(p, 0, true);
    };
    duke();
    const hs = C.greatHouses(s).map(H => H.index);
    const of = trait => hs.find(h => FACTIONS[h].trait === trait);
    return fn(s, { C, D, B, P, W, O, FACTIONS, hs, of, told, headcount, unit, duke, wed: h => wed(s, h) });
  });
}

async function crownChecks(w) {
  const was = group;
  group = 'The crown';
  const crownCheck = (name, fn, size) => check(name, () => crownWorld(fn, size));
  await crownCheck('no gift, alone or repeated, makes a house back the claim', (s, { C, D, FACTIONS, hs }) => {
    const out = [];
    FACTIONS[0].gold = 1e6;
    for (const h of hs) {
      for (let i = 0; i < 20; i++) D.act(s, h, 'gift');
      C.tickCrown(s);
      if (s.dip[h].backs || C.claimStand(s, h).stand === 'backs') out.push(`${FACTIONS[h].name} backs you after gifts`);
      if (D.actions(s, h).some(a => a.id === 'claim')) out.push(`${FACTIONS[h].name} can still be asked to back you`);
      D.act(s, h, 'claim');
      if (s.dip[h].backs) out.push(`${FACTIONS[h].name} backed you when asked`);
    }
    return out;
  });
  await crownCheck('a marriage and a cathedral, the market\'s peace and two houses\' deeds each win their house', (s, { C, FACTIONS, hs, of, wed }) => {
    const out = [], backs = h => { C.tickCrown(s); if (s.dip[h].backs) out.push(`${FACTIONS[h].name} is held back before the press`); return C.claimStand(s, h).stand === 'backs'; };
    const builder = of('builder'), merchant = of('merchant'), schemer = of('schemer');
    if (builder !== undefined) {
      wed(builder);
      if (backs(builder)) out.push('the builder backs you on a marriage alone');
      s.home.town.buildings.push({ kind: 'cathedral', state: 'active' });
      if (!backs(builder)) out.push('a marriage and a cathedral did not win the builder');
    }
    if (merchant !== undefined) {
      s.works = { doing: null, done: { walls: true, market: true }, cathedral: null, sealed: [], marketAt: s.time };
      s.time += C.CROWN_T.peace - 5;
      if (backs(merchant)) out.push('the merchant backs you before twenty minutes');
      s.time += 10;
      if (!backs(merchant)) out.push('twenty minutes of the market and peace did not win the merchant');
    }
    if (schemer !== undefined) {
      for (const h of hs) if (h !== schemer) s.dip[h].claim = { stand: null, deed: null, done: null, broken: false };
      const two = hs.filter(h => h !== schemer).slice(0, 2);
      C.deedDone(s, two[0], 'knee');
      C.deedDone(s, two[1], 'deed');
      if (backs(schemer)) out.push('a knee counted toward the schemer\'s two');
      s.dip[two[0]].claim.done = { how: 'claim', at: s.time };
      if (!backs(schemer)) out.push('two houses by deed and war term did not win the schemer');
    }
    if (builder === undefined && merchant === undefined && schemer === undefined) out.push('none of the three houses is on this world');
    return out;
  });
  await crownCheck('the great market\'s opening and a peace with you are recorded, and the merchant counts from the later', async (s, { C, of }) => {
    const out = [], m = of('merchant'), W = await import('./world/works.js');
    if (m === undefined) return ['no merchant on this world'];
    s.takePlace(s.crown, 0, true);
    s.works = { doing: { key: 'market', p: s.crown.id, left: 1, of: 1, name: 'market' }, done: { walls: true }, cathedral: null, sealed: [] };
    W.tickWorks(s, 2);
    if (s.works.marketAt !== s.time) out.push(`the market opened and its time is ${s.works.marketAt}`);
    s.time += 300;
    if (Math.round(C.marketPeace(s, m)) !== 300) out.push(`five minutes on, ${Math.round(C.marketPeace(s, m))} s of peace`);
    s.declareWar(m, 0, true);
    s.time += 60;
    s.makePeace(0, m);
    s.time += 100;
    if (Math.round(C.marketPeace(s, m)) !== 100) out.push(`100 s after a peace, ${Math.round(C.marketPeace(s, m))} s counted`);
    return out;
  });
  await crownCheck('nobody is crowned before the claim is pressed; pressing is offered only from duke and only once', (s, { C, FACTIONS, hs }) => {
    const out = [];
    s.takePlace(s.crown, 0, true);
    for (const h of hs) C.deedDone(s, h, 'knee');
    C.tickCrown(s);
    s.checkEnd();
    if (s.crowned || s.winner !== null) out.push('crowned with the claim unpressed');
    const places = s.pois.filter(p => p.owner === 0);
    for (const p of places.slice(8)) p.owner = null;
    if (C.canPress(s).ok || C.pressClaim(s).ok) out.push(`pressed by a ${s.rank}`);
    for (const p of places) p.owner = 0;
    if (!C.canPress(s).ok) out.push(`a ${s.rank} may not press: ${C.canPress(s).why}`);
    for (const h of hs) s.dip[h].claim.done = null;
    s.takePlace(s.crown, hs[0], true);
    if (!C.pressClaim(s).ok) out.push('the press was refused');
    if (C.canPress(s).ok || C.pressClaim(s).ok) out.push('pressed twice');
    for (const p of s.pois.filter(q => q.owner === 0 && q !== s.home).slice(2)) p.owner = null;
    if (!C.pressed(s)) out.push('a pressed claim lapsed with the rank');
    return out;
  });
  await crownCheck('a walled place of the turtler\'s taken counts when the war ends, and handed back at the peace wins them warmly', (s, { C, B, P, W, O, of }) => {
    const out = [], t = of('turtler');
    if (t === undefined) return ['the six-house realm has no turtler'];
    const p = s.pois.find(q => q.owner === t && W.walledPlace(q));
    if (!p) return ['the turtler starts with no walled place'];
    if (C.deedOf(s, t) !== 'wall') out.push(`it asks ${C.deedOf(s, t)}`);
    s.declareWar(0, t);
    s.takePlace(p, 0);
    if (!s.dip[t].claim.done) return out.concat(`taking ${p.name} was not recorded`);
    if (C.claimStand(s, t).stand !== 'against') out.push('it backs you while still at war');
    B.warOf(s, 0, t).score = 0;
    P.makeTerms(s, 0, t, { kind: 'return', place: p.id });
    C.tickCrown(s);
    if (C.claimStand(s, t).stand !== 'backs') out.push('taken and handed back, it has not won them');
    const why = O.opinionOf(s, s.houses[t].lordPid, s.houses[0].lordPid).why;
    if (!why.some(([n, text]) => n === C.CROWN_T.warm && /handed back/.test(text))) out.push(`handing it back is no reason of theirs: ${O.reasonsTip(why)}`);
    return out;
  }, 'large');
  await crownCheck('a battle won in a war gives no backing; the war term does, when the war ends', (s, { C, B, P, FACTIONS, hs, of }) => {
    const out = [], backs = h => { C.tickCrown(s); return C.claimStand(s, h).stand === 'backs'; };
    const hot = of('hothead') ?? of('raider'), other = hs.find(h => h !== hot);
    s.declareWar(0, hot);
    B.warField(s, 0, hot, { beaten: B.menOf(s, hot), total: B.menOf(s, hot) });
    s.makePeace(0, hot);
    if (s.dip[hot].claim.done || backs(hot)) out.push('beating them in a war still wins their deed');
    s.declareWar(0, other);
    const R = B.warOf(s, 0, other), set = n => { R.score = R.pair[0] === 0 ? n : -n; };
    set(C.CROWN_T.warTerm - 1);
    if (P.termCheck(s, 0, other, { kind: 'claim' }).ok) out.push('the war term below its score');
    set(C.CROWN_T.warTerm);
    const r = P.offerTerms(s, 0, other, { kind: 'claim' });
    if (!r.ok || !backs(other)) out.push(`the war term at ${C.CROWN_T.warTerm} did not win ${FACTIONS[other].name}: ${r.text}`);
    return out;
  });
  await crownCheck('a deed done before the press protects nothing; once pressed it backs you, whatever its opinion, until you make war on it', (s, { C, B, D, O, hs, of }) => {
    const out = [], h = of('hothead') ?? of('raider');
    const beat = () => { C.deedDone(s, h, 'deed', { respect: true }); C.tickCrown(s); };
    beat();
    if (s.dip[h].backs || D.protectedFrom(s, h, h)) out.push('a deed done before the press already holds the house back');
    s.dip[h].truceUntil = 0;
    s.declareWar(h, 0, true);
    if (!s.atWar(0, h)) out.push('before the press, it may not make war on you');
    s.makePeace(0, h);
    D.act(s, h, 'war');
    if (s.dip[h].claim.done) out.push('you declared war on it before pressing and the deed is kept');
    s.makePeace(0, h);
    beat();
    s.takePlace(s.crown, 0, true);
    C.pressClaim(s);
    s.dipClock = 0;
    for (let t = 0; t < 130; t += 10) {
      s.time += 10;
      setOpinion(O, s, h, -100);
      s.dip[h].offerCd = 1e9;
      D.thinkDiplomacy(s, 11);
      C.tickCrown(s);
    }
    if (!s.dip[h].backs || C.claimStand(s, h).stand !== 'backs') out.push(`two minutes on it stands ${C.claimStand(s, h).stand}`);
    s.declareWar(h, 0);
    if (s.atWar(0, h)) out.push('a house backing your pressed claim declared war on you');
    D.act(s, h, 'war');
    if (s.dip[h].backs || s.dip[h].claim.done || !s.coalition?.members.includes(h)) out.push('you declared war on it and it did not join those against you');
    return out;
  });
  await crownCheck('once pressed every living house backs you or is in the league against you, and no peaceful deed counts any more', (s, { C, D, FACTIONS, hs, of, told, wed }) => {
    const out = [], builder = of('builder');
    s.takePlace(s.crown, 0, true);
    const card = C.confirmCard(s);
    if (!/Every house that does not back you will take the field against you/.test(card.text)) out.push(`the confirm card says "${card.text}"`);
    C.pressClaim(s);
    for (const h of hs) {
      const stand = C.claimStand(s, h).stand;
      if (stand !== 'against' || !s.atWar(0, h) || !s.coalition?.members.includes(h)) out.push(`${FACTIONS[h].name} stands ${stand}, ${s.atWar(0, h) ? 'at war' : 'at peace'}, ${s.coalition?.members.includes(h) ? 'in' : 'out of'} the league`);
    }
    if (builder !== undefined) {
      s.makePeace(0, builder);
      wed(builder);
      s.home.town.buildings.push({ kind: 'cathedral', state: 'active' });
      C.tickCrown(s);
      if (C.claimStand(s, builder).stand === 'backs' || s.dip[builder].claim.done) out.push('a marriage and a cathedral after the press won the builder');
    }
    return out;
  });
  // Pressed against one house or two, with money to pay their levies; `beat` takes their host off the map and lets
  // the houses think.
  const league = (s, ctx2, n) => {
    const { C, D, FACTIONS, hs } = ctx2;
    const against = hs.slice(0, n);
    s.takePlace(s.crown, 0, true);
    for (const h of hs.slice(n)) s.dip[h].claim.done = { how: 'claim', at: s.time };   // (the rest have given their word)
    for (const h of against) { FACTIONS[h].gold = 5000; for (const p of s.pois.filter(q => q.owner === h)) p.garrison = [ctx2.unit('spear', 60, 'Spears')]; s.declareWar(h, 0, true); }
    const gold = against.map(h => FACTIONS[h].gold), men = against.map(h => D.strengthOf(s, h));
    C.pressClaim(s);
    const host = s.armies.find(a => a.league && !a.gone);
    const think = () => { s.dipClock = 0; D.thinkDiplomacy(s, 11); C.tickCrown(s); };
    return { against, gold, men, host, think };
  };
  await crownCheck('one house against a pressed claim raises its own host at once, on Kingsbridge, and pays for its levy', (s, ctx) => {
    const out = [], { against, gold, host } = league(s, ctx, 1), K = s.coalition;
    if (!K?.claim || K.members.join() !== against.join()) return [`the league is ${JSON.stringify(K?.members)}`];
    if (!host) return ['no host was raised'];
    if (K.host.target !== s.crown.id) out.push('the host is not bound for Kingsbridge, which you hold');
    const levies = host.units.filter(u => u.until).reduce((n, u) => n + u.count, 0), paid = gold[0] - ctx.FACTIONS[against[0]].gold;
    if (levies && paid < levies) out.push(`${levies} levies and only ${paid} gold paid`);
    if (!levies) out.push('a house with 5,000 gold called no levy');
    return out;
  });
  await crownCheck('the league\'s host beaten breaks every member, and a broken house makes no more war on you', (s, ctx) => {
    const out = [], { C, D } = ctx, { against, host, think } = league(s, ctx, 2);
    if (s.coalition?.members.length !== 2 || !host) return [`members ${s.coalition?.members}, host ${!!host}`];
    s.removeArmy(host);
    think();
    for (const h of against) {
      if (!s.dip[h].claim.broken || C.claimStand(s, h).stand !== 'broken') out.push(`house ${h} is not broken`);
      if (s.atWar(0, h)) out.push(`house ${h} is still at war with you`);
      s.time += 700;
      s.dip[h].truceUntil = 0;
      think();
      s.declareWar(h, 0);
      if (s.atWar(0, h) || s.coalition.members.includes(h)) out.push(`broken house ${h} came against you again`);
    }
    return out;
  });
  await crownCheck('the league bought off leaves its houses against you, to league again; and it does not wear out', (s, ctx) => {
    const out = [], { C, D, FACTIONS } = ctx, { against, think } = league(s, ctx, 2);
    s.coalition.since = s.time - 1e5;
    think();
    if (s.coalition.members.length !== 2) out.push('the league wore out');
    FACTIONS[0].gold = 1e6;
    D.act(s, against[0], 'buyleague');
    think();
    if (s.coalition.members.length) out.push('bought off, the league did not stand down');
    for (const h of against) if (C.claimStand(s, h).stand !== 'against' || s.dip[h].claim.broken) out.push(`bought off, house ${h} stands ${C.claimStand(s, h).stand}`);
    s.time += 601;
    think();
    if (s.coalition.members.length !== 2) out.push(`after the truce the league has ${s.coalition.members.length} members`);
    return out;
  });
  await crownCheck('a league whose host was already gone ends by the old rules: pressing then breaks no house', (s, ctx) => {
    const out = [], { C, hs } = ctx, two = hs.slice(0, 2);
    for (const h of two) s.declareWar(h, 0, true);
    s.coalition = { members: [...two], since: s.time, host: { id: 9999, at: s.home.id, target: s.home.id, men: 90, lead: two[0], theirs: [] } };
    C.pressClaim(s);
    for (const h of two) if (s.dip[h].claim.broken) out.push(`house ${h} was broken by pressing`);
    return out;
  });
  await crownCheck('a league that cannot muster three times running comes apart, each house still at war', (s, ctx) => {
    const out = [], { C, FACTIONS, hs } = ctx, h = hs[0];
    s.takePlace(s.crown, 0, true);
    for (const p of s.pois.filter(q => q.owner === h)) p.garrison = [];
    FACTIONS[h].gold = 0;
    s.armies = [];
    for (const i of hs.slice(1)) s.dip[i].claim.done = { how: 'claim', at: s.time };
    s.declareWar(h, 0, true);
    C.pressClaim(s);
    const { D } = ctx;
    for (let i = 0; i < C.CROWN_T.musters + 1; i++) {
      for (const p of s.pois.filter(q => q.owner === h)) p.garrison = [];
      s.time += 301;
      s.dipClock = 0;
      D.thinkDiplomacy(s, 11);
    }
    if (s.coalition.members.length || !s.crownBid.alone) out.push(`after ${s.crownBid.fails} failed musters the league has ${s.coalition.members.length}`);
    if (!s.atWar(0, h)) out.push('the war ended with the league');
    return out;
  });
  // Every house backing you by the war term, Kingsbridge yours and your claim pressed: `men` in each of their places,
  // each house of opinion `op`.
  const resolvedWorld = (s, { C, FACTIONS, hs, unit, O }, men, op) => {
    s.takePlace(s.crown, 0, true);
    for (const h of hs) { s.dip[h].claim.done = { how: 'claim', at: s.time }; for (const p of s.pois.filter(q => q.owner === h)) p.garrison = [unit('spear', men, 'Spears')]; }
    s.crownBid = { at: s.time };
    C.tickCrown(s);
    for (const h of hs) setOpinion(O, s, h, op);   // (last: the places and the claim above are among its reasons)
    return () => s.pois.filter(p => hs.includes(p.owner)).reduce((n, p) => n + p.garrison.reduce((k, u) => k + u.count, 0), 0);
  };
  await crownCheck('the pretender\'s host is exactly the men taken from cold backers\' garrisons, announced with that count, and beaten it crowns you', (s, ctx) => {
    const out = [], { C, told, headcount } = ctx, count = resolvedWorld(s, ctx, 100, -10), was = count();
    C.crownStep(s);
    const a = C.pretenderHost(s);
    if (!a) return ['no pretender rose'];
    const men = headcount(a.units), taken = was - count(), S = s.crownBid.stand;
    if (men !== taken || men !== S.men) out.push(`host ${men}, taken from garrisons ${taken}, said ${S.men}`);
    const places = s.pois.filter(p => p.owner !== null && ctx.hs.includes(p.owner));
    if (places.some(p => p.garrison.reduce((k, u) => k + u.count, 0) !== 60)) out.push('a house 40 under the line did not send two men in five');
    if (!told.heralds.some(m => m.text.includes(`${men} of their men`))) out.push('the herald does not give the count');
    if (s.crowned) out.push('crowned with the pretender in the field');
    s.removeArmy(a);
    C.crownStep(s);
    C.crownStep(s);
    if (!s.crowned || told.ended.join() !== '0') out.push(`the pretender beaten: crowned ${s.crowned}, ended ${told.ended}`);
    return out;
  });
  await crownCheck('under a hundred die-hards nobody marches, warm backers send none, and you are crowned at once', (s, ctx) => {
    const out = [], { C, told } = ctx, count = resolvedWorld(s, ctx, 4, -10), was = count();
    C.crownStep(s);
    if (C.pretenderHost(s)) out.push('a host under a hundred marched');
    if (count() !== was) out.push('men were taken for a host that never marched');
    if (!s.crowned) out.push('not crowned');
    if (!told.heralds.some(m => /stay home/.test(m.title))) out.push('nothing said of the die-hards');
    return out;
  });
  await crownCheck('his twelve minutes run out, a pretender breaks up; they do not run while Kingsbridge is not yours', (s, ctx) => {
    const out = [], { C, hs } = ctx;
    resolvedWorld(s, ctx, 100, -10);
    C.crownStep(s);
    if (!C.pretenderHost(s)) return ['no pretender rose'];
    s.takePlace(s.crown, hs[0], true);
    s.time += C.CROWN_T.march + 60;
    C.crownStep(s);
    if (!C.pretenderHost(s)) out.push('he broke up while the city was not yours');
    if (s.crowned) out.push('crowned without Kingsbridge');
    s.takePlace(s.crown, 0, true);
    C.crownStep(s);
    s.time += C.CROWN_T.march + 2;
    C.crownStep(s);
    if (C.pretenderHost(s)) out.push('still in the field after twelve minutes');
    return out;
  });
  await crownCheck('a pretender camped eight minutes without storming breaks up from hunger and you are crowned', async (s, ctx) => {
    const out = [], { C, W, told, unit } = ctx;
    resolvedWorld(s, ctx, 100, -10);
    const K = s.crown;
    if (!K.town) { s.takePlace(K, ctx.hs[0], true); K.garrison = []; s.cede(K, 0); }
    const t = K.town;
    if (!t?.battle.walls.structures().some(x => x.side === 0 && x.state === 'up')) return ['Kingsbridge has no standing walls here'];
    C.crownStep(s);
    const a = C.pretenderHost(s);
    if (!a) return ['no pretender rose'];
    s.attackTown(a, K, a.last || K.links[0]);
    const g = t.attackers.find(x => x.pretender);
    if (!g) return ['he is not at the walls'];
    if (g.provisions !== C.CROWN_T.camp) out.push(`he camps with ${g.provisions} s of food`);
    if (!t.shutOut(g)) out.push('not shut out by standing walls');
    g.time = C.CROWN_T.camp - 5;
    t.updateAttacks(1);
    if (g.leaving) out.push('left before his food ran out');
    g.time = C.CROWN_T.camp;
    t.updateAttacks(1);
    if (!g.leaving || !g.starved) return out.concat('eight minutes shut out and still camped');
    C.crownStep(s);
    if (!told.heralds.some(m => /nothing left to eat/.test(m.text))) out.push('his breaking up is not announced');
    t.attackers.length = 0;   // (they have walked out)
    C.crownStep(s);
    if (!s.crowned) out.push('not crowned');
    // the ordinary six-minute patience is not his; a house's host has no larder of its own and goes by that rule
    t.attackers.length = 0;
    const h = ctx.hs[0];
    s.declareWar(h, 0, true);
    const e = s.spawnArmy(h, [unit('spear', 60, 'Spears')], K.links[0], 'Test host', 'siege');
    s.attackTown(e, K, K.links[0]);
    if (t.attackers.at(-1).provisions !== undefined) out.push(`a house's host camps with ${t.attackers.at(-1).provisions} s of food`);
    return out;
  });
  await crownCheck('once pressed, members\' men already in the field fall in with the league\'s host', (s, ctx) => {
    const out = [], { C, D, FACTIONS, hs, unit, headcount } = ctx, h = hs[0];
    s.takePlace(s.crown, 0, true);
    for (const i of hs.slice(1)) s.dip[i].claim.done = { how: 'claim', at: s.time };
    for (const p of s.pois.filter(q => q.owner === h)) p.garrison = [unit('spear', 100, 'Spears')];
    const at = s.pois.find(p => p.owner === h);
    const own = s.spawnArmy(h, [unit('spear', 70, 'Spears')], at, 'Their host');
    s.declareWar(h, 0, true);
    C.pressClaim(s);
    const host = s.armies.find(a => a.league && !a.gone);
    if (!host) return ['no host was raised'];
    for (let i = 0; i < 80 && !own.gone; i++) { for (const a of s.armies) if (a === own && !a.gone) s.moveArmy(a, 5); s.dipClock = 0; s.time += 5; D.thinkDiplomacy(s, 11); }
    if (!own.gone) out.push(`their 70 men are still on their own, ${Math.round(Math.hypot(own.x - host.x, own.z - host.z))} from the host`);
    else if (!(s.coalition.host.share[h] >= 100)) out.push(`the host counts ${s.coalition.host.share[h]} of theirs`);
    return out;
  });
  await crownCheck('a house joining a league while its host gathers calls its ban and pays for it', (s, ctx) => {
    const out = [], { C, D, FACTIONS, hs, unit } = ctx, [a, b] = hs;
    s.takePlace(s.crown, 0, true);
    for (const i of hs.slice(2)) s.dip[i].claim.done = { how: 'claim', at: s.time };
    for (const h of [a, b]) { FACTIONS[h].gold = 5000; for (const p of s.pois.filter(q => q.owner === h)) { p.garrison = [unit('spear', 60, 'Spears')]; delete p.banState; } }
    s.dip[b].claim.done = { how: 'claim', at: s.time };
    s.declareWar(a, 0, true);
    C.pressClaim(s);
    if (!s.armies.some(x => x.league && !x.gone)) return ['no host was raised'];
    const gold = FACTIONS[b].gold, was = s.coalition.host.men;
    D.act(s, b, 'war');
    const paid = gold - FACTIONS[b].gold, share = s.coalition.host.share[b] || 0;
    if (!s.coalition.members.includes(b)) return ['it did not join'];
    if (!paid) out.push('it joined and called no ban');
    if (!(s.coalition.host.men > was && share > 0)) out.push(`the host went from ${was} to ${s.coalition.host.men}`);
    return out;
  });
  await crownCheck('a league still gathering when the claim is pressed gathers afresh from the press', (s, ctx) => {
    const out = [], { C, D, hs, unit } = ctx, [a, b] = hs;
    s.takePlace(s.crown, 0, true);
    for (const h of [a, b]) { s.declareWar(h, 0, true); for (const p of s.pois.filter(q => q.owner === h)) p.garrison = [unit('spear', 60, 'Spears')]; }
    const at = s.pois.find(p => p.owner === a), host = s.spawnArmy(a, [unit('spear', 90, 'Spears')], at, 'The league host', 'siege');
    host.league = true;
    s.coalition = { members: [a, b], since: s.time, host: { id: host.id, at: at.id, target: s.crown.id, marchAt: s.time + 20, men: 90, lead: a, share: { [a]: 45, [b]: 45 }, theirs: [], members: [a, b] } };
    C.pressClaim(s);
    const left = s.coalition.host.marchAt - s.time;
    if (!(left > 200)) out.push(`it marches ${Math.round(left)} s after the press`);
    return out;
  });
  await crownCheck('the league gathers at its members\' place nearest its target', (s, ctx) => {
    const out = [], x = league(s, ctx, 2), K = s.coalition, T = s.byId[K.host?.target], at = s.byId[K.host?.at];
    if (!T || !at) return ['no host was raised'];
    const best = Math.min(...s.pois.filter(p => x.against.includes(p.owner)).map(p => s.route(p, T).length));
    if (s.route(at, T).length > best + 1) out.push(`gathered at ${at.name}, ${Math.round(s.route(at, T).length)} from ${T.name}; another is ${Math.round(best)}`);
    if (K.host.lead !== at.owner) out.push('its lord does not lead it');
    return out;
  });
  await crownCheck('a league host that had the food to load does not lose men to hunger on its march', async (s, ctx) => {
    const out = [], { unit, headcount, D, hs } = ctx, S = await import('./world/supply.js');
    for (const p of s.pois.filter(q => hs.slice(0, 2).includes(q.owner))) if (p.eco?.stock) { p.eco.stock.food = 4000; p.eco.pop = 20; }
    const x = league(s, ctx, 2), K = s.coalition, a = s.armies.find(q => q.league && !q.gone);
    if (!a) return ['no host was raised'];
    a.units.push(unit('spear', 500, 'More spears'));   // (a host far beyond what its first carts would carry the road)
    S.provision(a, 100);
    for (const p of s.pois.filter(q => x.against.includes(q.owner))) if (p.eco?.stock) p.eco.stock.food = 4000;
    s.time = K.host.marchAt + 1;
    x.think();
    if (K.host.marchAt) return ['it did not march'];
    // (men lost to a fight on the road are not what is asked: only whether its carts ever ran out)
    const men = headcount(a.units), T = s.byId[K.host.target];
    let hungry = 0;
    for (let i = 0; i < 4000 && !a.gone && a.path.length && Math.hypot(a.x - T.x, a.z - T.z) > 40; i++) { s.time += 1; s.moveArmy(a, 1); S.supplyArmies(s, 1); if (a.starving > 0 || a.warnedHunger) hungry++; }
    if (hungry) out.push(`hungry for ${hungry} s of the road: ${men} men set out, ${headcount(a.units)} left`);
    return out;
  });
  await crownCheck('a league of one rich member and one poor one marches fed; with both short it goes hungry', async (s, ctx) => {
    const out = [], { unit, headcount, D } = ctx, S = await import('./world/supply.js');
    const x = league(s, ctx, 2), K = s.coalition, a = s.armies.find(q => q.league && !q.gone);
    if (!a) return ['no host was raised'];
    const [rich, poor] = x.against, stores = (h, n) => { for (const p of s.pois.filter(q => q.owner === h)) if (p.eco?.stock) { p.eco.stock.food = n; p.eco.stock.bread = 0; p.eco.pop = 20; } };
    stores(rich, 4000); stores(poor, 0);
    a.units.push(unit('spear', 500, 'More spears'));
    S.provision(a, 100);
    s.time = K.host.marchAt + 1;
    x.think();
    if (K.host.marchAt) return ['it did not march'];
    const marched = { x: a.x, z: a.z, path: [...a.path], food: a.food };
    // emptied carts on the road: a wagon comes from the one with food
    // (somewhere on the road none of their places feeds it)
    const away = s.pois.find(p => !S.fedAt(s, { side: a.side, x: p.x, z: p.z }));
    if (!away) return [...out, 'nowhere in the world is out of reach of their places'];
    Object.assign(a, { x: away.x, z: away.z, path: [s.byId[K.host.at]], food: 50, starving: 0, warnedHunger: false });
    D.leagueWagons(s, a);
    const wagons = s.armies.filter(o => o.wagon?.to === a && !o.gone);
    if (!wagons.length) out.push('no supply wagon was sent to a hungry host on the road');
    if (wagons.some(o => o.side !== rich)) out.push('a wagon came from a member with nothing to spare');
    // the wagons reach it with their load; one with no host left to go to takes its load home
    const [first1, ...others] = wagons;
    const drive = o => { for (let i = 0; i < 20000 && !o.gone; i++) S.moveWagon(s, o, 1); };
    const had = a.food, sent = others.length ? others : wagons;
    for (const o of sent) drive(o);
    if (wagons.length && Math.round(a.food - had) !== Math.round(sent.reduce((n, o) => n + o.wagon.food, 0))) out.push(`the wagons brought ${Math.round(a.food - had)} food, not what they carried`);
    if (first1 && others.length) {
      const e = first1.wagon.from.eco, was = e.stock.food || 0;
      first1.wagon.to = { gone: true, name: 'home' };
      drive(first1);
      if ((e.stock.food || 0) - was !== first1.wagon.food) out.push('a wagon sent home did not put its load back');
    }
    // both short: nothing is made up
    stores(rich, 0);
    a.food = 0;
    D.leagueWagons(s, a);
    if (s.armies.some(o => o.wagon?.to === a && !o.gone) || a.food > 0) out.push('food from nowhere for a league with empty stores');
    // (back as it marched, and on to the walls)
    for (const o of s.armies.filter(q => q.wagon?.to === a && !q.gone)) s.removeArmy(o);
    Object.assign(a, marched, { starving: 0, warnedHunger: false });
    const march = () => {
      const T = s.byId[K.host.target];
      let hungry = 0, sent = 0;
      for (let i = 0; i < 4000 && !a.gone && a.path.length && Math.hypot(a.x - T.x, a.z - T.z) > 40; i++) {
        s.time += 1; s.moveArmy(a, 1); S.supplyArmies(s, 1);
        for (const o of [...s.armies]) if (o.wagon && !o.gone) { S.moveWagon(s, o, 1); }
        if (i % 10 === 0) { D.leagueWagons(s, a); sent = Math.max(sent, s.armies.filter(o => o.wagon?.to === a && !o.gone).length); }
        if (a.starving > 0 || a.warnedHunger) hungry++;
      }
      return { hungry, sent };
    };
    const first = march();
    if (first.hungry) out.push(`hungry for ${first.hungry} s with one member's stores full`);
    return out;
  });
  await crownCheck('a backer holding Kingsbridge hands it over, as by terms', (s, ctx) => {
    const out = [], { C, FACTIONS, hs } = ctx, h = hs[0];
    resolvedWorld(s, ctx, 4, 50);
    s.takePlace(s.crown, h, true);
    const grudges = () => (lordRec(s, h)?.marks || []).filter(m => m.kind);
    lordRec(s, h).marks = [];
    C.crownStep(s);
    if (s.crown.owner !== 0) out.push('the city was not handed over');
    if (grudges().length) out.push('they hold a grudge for it');
    return out;
  });
  await crownCheck('a duke who holds Kingsbridge is not crowned by gifts: the five clicks of the late-game scout fail', (s, { C, D, FACTIONS, hs, told }) => {
    const out = [];
    s.takePlace(s.crown, 0, true);
    FACTIONS[0].gold = 1e5;
    for (const h of hs) { D.act(s, h, 'gift'); D.act(s, h, 'gift'); D.act(s, h, 'gift'); D.act(s, h, 'claim'); }
    s.checkEnd();
    C.tickCrown(s);
    C.crownStep(s);
    C.pressClaim(s);
    for (let i = 0; i < 5; i++) { for (const h of hs) { D.act(s, h, 'gift'); D.act(s, h, 'claim'); } C.tickCrown(s); C.crownStep(s); s.checkEnd(); }
    if (s.crowned || s.winner !== null || told.ended.length) out.push('crowned by gifts');
    return out;
  });
  // A scratch trial: house h has 100 men in each of its places, 60 in one army in the field and an empty purse.
  const trial = async (s, { C, FACTIONS, of, unit }, { men = 100, away = 60 } = {}) => {
    const T = await import('./world/trial.js'), A = await import('./world/arriere.js');
    const h = of('hothead') ?? of('raider'), H = FACTIONS[h];
    for (const p of s.pois.filter(q => q.owner === h)) { p.garrison = [unit('spear', men, 'Spears')]; delete p.banState; }
    s.armies = [];
    const own = away ? s.spawnArmy(h, [unit('archer', away, 'Bows')], s.pois.find(p => p.owner === h), 'Their bows') : null;
    H.gold = 0;
    const places = s.pois.filter(p => p.owner === h);
    const count = () => places.reduce((n, p) => n + p.garrison.reduce((k, u) => k + u.count, 0), 0) + s.armies.filter(a => a.side === h && !a.wagon).reduce((n, a) => n + a.units.reduce((k, u) => k + u.count, 0), 0);
    return { T, A, h, H, own, places, count };
  };
  // Runs the trial's clock and armies; `bring` puts an army of yours of that many men at the field first.
  const runTrial = (s, { unit }, T, bring = 0, secs = 1500) => {
    let mine = null;
    if (bring) { mine = s.spawnArmy(0, [unit('spear', bring, 'Your spears')], s.home, 'Your host'); T.atField(s, mine, s.trial.field); mine.x = s.trial.field.x; mine.z = s.trial.field.z; }
    for (let i = 0; i < secs / 5 && s.trial && !s.trial.over && !s.encounter; i++) { s.time += 5; for (const a of [...s.armies]) if (!a.gone && !a.wagon) s.moveArmy(a, 5); T.tickTrial(s); }
    return mine;
  };
  await crownCheck('the trial\'s host is the men the rule gives: its armies, its ban with an empty purse, at least half of each garrison', async (s, ctx) => {
    const out = [], x = await trial(s, ctx), { C, FACTIONS, headcount } = ctx, { T, A, h, H, places, count } = x, before = count();
    if (!T.trialOffer(s, h).ok) return [`not offered: ${T.trialOffer(s, h).why}`];
    T.acceptTrial(s, h);
    const host = T.trialHost(s), left = places.map(p => p.garrison.reduce((k, u) => k + u.count, 0));
    if (!host) return ['no host took the field'];
    const levies = host.units.filter(u => u.trialLevy).reduce((n, u) => n + u.count, 0);
    const per = A.banPer(s, h, A.rankOf(places.filter(p => p.kind !== 'camp').length)), due = per * places.filter(p => p.kind !== 'camp').length;
    if (levies !== due) out.push(`an empty purse: ${levies} of the ban, not ${due}`);
    if (H.gold < 0) out.push(`its purse is ${H.gold}`);
    for (const [i, n] of left.entries()) if (n > 100 - 100 * C.CROWN_T.trial.half || n < 100 - 100 * C.CROWN_T.trial.most) out.push(`${places[i].name} sent ${100 - n} of 100`);
    if (count() !== before + levies) out.push(`${before} men became ${count()} with ${levies} of the ban: soldiers from nowhere`);
    if (s.trial.men !== host.units.reduce((n, u) => n + u.count, 0) + 60) out.push(`announced ${s.trial.men}`);
    if (s.atWar(0, h)) out.push('a war was declared');
    return out;
  });
  await crownCheck('a weak host draws further on its garrisons toward the floor, never past eight in ten of any', async (s, ctx) => {
    const out = [], x = await trial(s, ctx, { away: 0 }), { C, unit } = ctx, { T, h, places } = x;
    const big = T.trialPlan(s, h, 1e6), small = T.trialPlan(s, h, 0);
    if (big.places.some(q => q.take > Math.floor(q.c * C.CROWN_T.trial.most))) out.push('more than eight in ten of a garrison');
    if (big.places.some(q => q.take !== q.most)) out.push('short of its target and not drawn to the cap');
    if (small.places.some(q => q.take !== Math.ceil(q.c * C.CROWN_T.trial.half))) out.push('with no target it sends other than half');
    const mid = small.total + 10;
    if (T.trialPlan(s, h, mid).total !== mid) out.push(`asked for ${mid}, it plans ${T.trialPlan(s, h, mid).total}`);
    return out;
  });
  await crownCheck('a trial won backs you for good, with their respect, no grudge and no war; the truce of honour follows', async (s, ctx) => {
    const out = [], x = await trial(s, ctx), { C, D, unit, hs, FACTIONS } = ctx, { T, h, H } = x;
    T.acceptTrial(s, h);
    runTrial(s, ctx, T, 900);
    const enc = s.encounter;
    if (enc?.trial !== h) return [`no battle: ${JSON.stringify(s.trial && { due: s.trial.due - s.time, ready: s.trial.ready })}`];
    s.settle(enc, true, enc.army.units, []);
    C.tickCrown(s);
    if (C.claimStand(s, h).stand !== 'backs') out.push(`won, it stands ${C.claimStand(s, h).stand}`);
    if (!aboutYou(s, h).some(m => m.n === C.CROWN_T.trial.respect && m.fade === Infinity && /Beat us fairly/.test(m.text))) out.push('no lasting respect for the day');
    if (aboutYou(s, h).some(m => m.kind)) out.push(`a grudge: ${aboutYou(s, h).filter(m => m.kind).map(m => m.kind)}`);
    if ([...s.wars].some(k => k.split(':').map(Number).includes(0) && k.split(':').map(Number).includes(h))) out.push('a war was left behind');
    if (!T.honoured(s, h) || !T.honoured(s, 0)) return out.concat('no truce of honour');
    // nobody new moves against either; a war already on goes on
    const o = hs.find(i => i !== h), third = hs.find(i => i !== h && i !== o);
    s.declareWar(o, h);
    s.declareWar(o, 0);
    D.act(s, h, 'war');
    if (s.atWar(o, h) || s.atWar(o, 0) || s.atWar(0, h)) out.push('a new war during the truce');
    const P = await import('./world/pounce.js');
    if (P.mayWarOn(s, FACTIONS[o], h) || P.mayWarOn(s, FACTIONS[o], 0)) out.push('a pounce may be planned during the truce');
    const O = await import('./world/outlaws.js');
    if (!O.sparedBy(s, h) || !O.sparedBy(s, 0)) out.push('hideout bands do not leave them alone');
    s.time += C.CROWN_T.trial.truce + 1;
    T.tickTrial(s);
    if (T.honoured(s, h) || O.sparedBy(s, h) || !P.mayWarOn(s, FACTIONS[third], h)) out.push('the truce outlasted its time');
    return out;
  });
  await crownCheck('a war already on goes on through the truce of honour', async (s, ctx) => {
    const x = await trial(s, ctx), { T, h } = x, o = ctx.hs.find(i => i !== h);
    s.declareWar(o, h);
    s.honour = { sides: [0, h], until: s.time + 100 };
    return s.atWar(o, h) ? [] : ['the truce ended a war already on'];
  });
  await crownCheck('a trial not attended, or lost, closes the deed for a while and leaves no war', async (s, ctx) => {
    const out = [], x = await trial(s, ctx), { C } = ctx, { T, h } = x;
    T.acceptTrial(s, h);
    runTrial(s, ctx, T);
    if (s.trial && !s.trial.over) return ['still waiting after the appointed time'];
    if (T.trialOffer(s, h).ok || !(s.dip[h].claim.rest > s.time)) out.push('refused, it may be asked at once');
    if (!aboutYou(s, h).some(m => m.text === 'Refused my trial' && m.n === C.CROWN_T.trial.refused)) out.push('they think no less of you');
    if (C.claimStand(s, h).stand === 'backs' || s.atWar(0, h) || T.honoured(s, h)) out.push('a refused trial left backing, a war or a truce');
    s.time += C.CROWN_T.trial.rest + 1;
    s.armies = [];
    for (const p of s.pois.filter(q => q.owner === h)) p.garrison = [ctx.unit('spear', 100, 'Spears')];
    if (!T.trialOffer(s, h).ok) return out.concat(`after the rest: ${T.trialOffer(s, h).why}`);
    T.acceptTrial(s, h);
    runTrial(s, ctx, T, 20);
    const enc = s.encounter;
    if (!enc) return out.concat('no battle the second time');
    s.settle(enc, false, [], enc.enemy.units);
    if (C.claimStand(s, h).stand === 'backs' || !(s.dip[h].claim.rest > s.time)) out.push('lost, and still backing or open');
    if (s.atWar(0, h)) out.push('a war was left behind');
    return out;
  });
  await crownCheck('no trial for a house with under a hundred men, and none once the claim is pressed', async (s, ctx) => {
    const out = [], x = await trial(s, ctx, { men: 5, away: 0 }), { C } = ctx, { T, h } = x;
    if (T.trialOffer(s, h).ok || C.deedOf(s, h) !== 'war') out.push(`a house with few men asks ${C.deedOf(s, h)}`);
    for (const p of s.pois.filter(q => q.owner === h)) p.garrison = [ctx.unit('spear', 100, 'Spears')];
    if (!T.trialOffer(s, h).ok) out.push(`not offered: ${T.trialOffer(s, h).why}`);
    s.takePlace(s.crown, 0, true);
    C.pressClaim(s);
    if (T.trialOffer(s, h).ok) out.push('offered after the press');
    return out;
  });
  await check('every living great house has one stand and one deed that can be done in this world', async () => {
    const C = await import('./world/crown.js'), out = [];
    if (w.part === 2 || w.crowned) return out;
    for (const r of C.claimRows(w)) {
      if (!(r.stand in C.STAND_WORDS)) out.push(`${r.H.name} stands ${r.stand}`);
      if (!C.DEEDS[r.deed]?.possible(w, r.h)) out.push(`${r.H.name} asks a deed that cannot be done (${r.deed})`);
    }
    return out;
  });
  await crownCheck('a house whose deed cannot be done names the war term', (s, { C, D, FACTIONS, hs, of }) => {
    const out = [];
    for (const h of hs) if (!C.DEEDS[C.deedOf(s, h)]?.possible(s, h)) out.push(`${FACTIONS[h].name} asks a deed it cannot (${C.deedOf(s, h)})`);
    const builder = of('builder'), turtler = of('turtler'), hot = of('hothead') ?? of('raider');
    if (builder !== undefined) { s.time += 1; D.grudge(s, builder, 'father', 'x'); if (C.deedOf(s, builder) !== 'war') out.push('a father killed and the builder still asks a marriage'); }
    if (turtler !== undefined) { for (const p of s.pois.filter(q => q.owner === turtler)) p.owner = null; s.pois.find(q => q.kind === 'village' && q.owner === null).owner = turtler; for (const p of s.pois.filter(q => q.owner === turtler)) { p.mem = null; p.eco = { ...(p.eco || {}), walls: 'none', level: 1 }; p.seat = undefined; } if (C.deedOf(s, turtler) !== 'war' && !s.pois.some(p => p.owner === turtler && C.DEEDS.wall.possible(s, turtler))) out.push('no walled place left and the turtler still asks for one'); }
    if (hot !== undefined) { for (const p of s.pois.filter(q => q.owner === hot)) p.garrison = []; s.armies = []; if (C.deedOf(s, hot) !== 'war') out.push('a house with under a hundred men still asks for a trial of arms'); }
    return out;
  });
  group = was;
}

// ---- the early game (QC, 2026-11-28) ----

async function earlyQcChecks(w) {
  const was = group;
  group = 'Early game';
  await check('in a village you are storming, none of your men can be stood down, refitted or dismissed', () => scratchVillage(w, { wood: 50 }, async t => {
    const { TownHud } = await import('./townhud.js'), out = [];
    const kinds = [['sword', { retinue: true }], ['spear', { levy: 'spear' }], ['maa', { elite: true }], ['serjeant', { levy: 'serjeant' }], ['household', {}], ['folk', { levy: 'folk' }]];
    const regs = kinds.map(([k, marks], i) => Object.assign(t.battle.addRegiment(0, k, i * 14 - 35, 40, 0, { count: 8 }), marks));
    t.hostile = { owner: 1, color: '#888', where: 'Newby' };
    const people = t.villagers.length;
    for (const r of regs) {
      const html = TownHud.prototype.regHtml.call({ town: t, hooks: { companyOf: () => ({ captain: 'a captain', wage: 1 }) } }, r);
      if (/data-act="(disband|dismiss|refit)"/.test(html)) out.push(`${r.T.key}: their panel still offers to stand them down or refit them`);
      if (t.refitCheck(r).ok) out.push(`${r.T.key}: refitted from the storers' racks`);
      if (t.disband(r)) out.push(`${r.T.key}: stood down in a storm`);
    }
    if (t.standDown()) out.push('the militia stood down in a storm');
    if (t.villagers.length !== people) out.push(`the village you storm gained ${t.villagers.length - people} people`);
    t.hostile = null;
    return out;
  }));
  await check('a market sells no food while the stores are short, whatever still lies at the farms', () => scratchVillage(w, { food: 0 }, t => {
    const market = putUp(t, 'market', true), farm = putUp(t, 'farm', true);
    if (!market || !farm) return ['no room for a market and a farm in the test village'];
    const sells = () => t.wantedRecipes(market).some(r => r.in.food);
    const out = [];
    t.keep.store.food = 20; farm.store.food = 500; t.stockCache = null; t.hungry = false;
    if (sells()) out.push('it sells with 20 meals in the stores and 500 at the farm');
    t.keep.store.food = 900; t.stockCache = null;
    if (!sells()) out.push('it does not sell with 900 meals in the stores');
    t.hungry = true;
    if (sells()) out.push('it sells while people miss meals');
    return out;
  }));
  await check('no house you have not met demands tribute; a demand you cannot pay counts as refused; refusing risks what the card says', async () => {
    const D = await import('./world/diplomacy.js'), { FACTIONS } = await import('./world/world.js'), out = [], me = FACTIONS[0], had = me.gold;
    const index = FACTIONS.find(F => F.index && !F.bandit && !F.invader && F.alive)?.index;
    if (index === undefined) return null;
    const H = { index, trait: 'raider', name: 'House Testing', lord: 'Lord Test' };
    const play = (aggression, known) => {
      const offers = [], wars = [], d = { truceUntil: 0 };
      const s = { time: 2000, envoy: false, part: 1, options: { aggression }, dip: [], pois: [], armies: [], rand: () => 0,
        knows: () => known, meet: () => {}, atWar: () => false, strength: i => (i ? 500 : 100), log: () => {}, declareWar: () => wars.push(1), hooks: { offer: o => offers.push(o) } };
      const theirs = { pid: 2, side: index, marks: [] };
      Object.assign(s, { people: [{ pid: 1, side: 0, marks: [] }, theirs], vassals: [], houses: [{ index: 0, lordPid: 1 }] });
      s.houses[index] = { ...H, lordPid: 2 };
      s.dip[index] = d;
      const ask = () => { s.time += 3000; D.offerFrom(s, H, d); return offers.at(-1); };
      return { offers, wars, d, ask, get warm() { return theirs.marks.reduce((n, m) => n + m.n, 0); } };
    };
    try {
      me.gold = 500;
      const unmet = play('normal', false);
      unmet.ask();
      if (unmet.offers.length) out.push('a house never met demanded tribute');
      const normal = play('normal', true), o = normal.ask();
      if (!o) return [...out, 'a met raiding house far stronger than you demanded nothing'];
      if (!/even chance/.test(o.text)) out.push(`on Normal the card says: ${o.text}`);
      me.gold = 88;
      if (!o.short?.()) out.push('a purse too light does not grey Accept');
      if (o.accept().ok !== false || normal.warm !== -15 || me.gold !== 88 || !normal.wars.length) out.push(`accepting what you cannot pay is not the ordinary refusal (opinion ${normal.warm}, wars ${normal.wars.length})`);
      me.gold = 500;
      const gentle = play('gentle', true), first = gentle.ask();
      if (!/hold it against you/.test(first.text)) out.push(`on Gentle the first card says: ${first.text}`);
      first.decline();
      if (gentle.wars.length) out.push('on Gentle a first refusal brought war at once');
      gentle.d.demanded = 0;
      gentle.d.declined = {};
      const second = gentle.ask();
      if (!/even chance/.test(second.text)) out.push(`on Gentle the second card says: ${second.text}`);
      second.decline();
      if (!gentle.wars.length) out.push('on Gentle a second refusal cannot bring war');
    } finally { me.gold = had; }
    return out;
  });
  await check("a neighbour's strength is told with those who would turn out against the force you would send", async () => {
    const S = await import('./world/scout.js'), out = [];
    const place = { kind: 'village', owner: null, seen: true, visible: true, garrison: [{ key: 'spear', count: 12, name: 'Watch' }], eco: { pop: 58 } };
    const s = { time: 0, pois: [place], armies: [], home: null };
    const army = n => ({ name: 'Test', units: [{ key: 'sword', count: n, name: 'Test' }] });
    if (!/turn out about 58 more against a force your size/.test(S.turnOutWords(s, place, army(15)))) out.push(`against 15: "${S.turnOutWords(s, place, army(15))}"`);
    if (S.turnOutWords(s, place, army(10))) out.push('against 10, fewer than its garrison, it says its people turn out');
    if (!/about 12 men, and the village will turn out about 58 more/.test(S.scoutReport(s, place, army(15))?.held || '')) out.push(`the scout says "${S.scoutReport(s, place, army(15))?.held}"`);
    return out;
  });
  await check('the winter page counts a raid beaten off, and never more minutes of food than winter has', async () => {
    const Y = await import('./world/yearpage.js'), E = await import('./economy.js'), out = [];
    const told = [], s = { chron: (text, more) => told.push({ text, ...more }) };
    const attack = dead => { told.length = 0; try { w.attackRepulsed.call(s, 'raid', 1, { owner: 0, name: 'Testby' }, [], dead, null); } catch { /* the war's score wants a whole world */ } return told[0]; };
    if (!attack({ ours: 0, theirs: 9 })?.battle) out.push('a raid beaten off with none of yours dead is not told as a battle');
    if (attack({ ours: 0, theirs: 0 })) out.push('a raid with no blow struck is told as a battle');
    const winter = Math.round(E.SEASON_LEN / 60), town = meals => ({ population: 10, stores: () => [{ store: { food: meals } }] });
    const line = meals => Y.stewardStores({ pois: [{ owner: 0, name: 'Testby', town: town(meals) }] });
    if (!/enough to see out/.test(line(10 * winter * 4))) out.push(`with four winters in store it says "${line(10 * winter * 4)}"`);
    if (!new RegExp(`Food for ${winter - 2} of winter's ${winter} minutes`).test(line(10 * (winter - 2)))) out.push(`two minutes short it says "${line(10 * (winter - 2))}"`);
    return out;
  });
  await check('a regiment that has marched out or been stood down is chosen no longer', async () => {
    const { Controls } = await import('./controls.js');
    let told = 0;
    const stays = { side: 0, gone: false }, left = { side: 0, gone: false };
    const c = { selection: new Set([stays, left]), hooks: { selectionChanged: () => told++ } };
    left.gone = true;
    Controls.prototype.dropGone.call(c);
    return c.selection.has(stays) && !c.selection.has(left) && told === 1 ? [] : [`${c.selection.size} still chosen, told ${told} times`];
  });
  await check('the opening warning stays long enough to read', async () => {
    const g = window.game, { openingLine } = await import('./world/world.js');
    if (!g?.readFor) return null;
    const line = openingLine({}), secs = g.readFor(line) / 1000, words = line.split(/\s+/).length;
    return secs >= words / 3.5 ? [] : [`${words} words are up for ${secs} s`];
  });
  await check("the newcomers' card counts food as the village's panel does", async () => {
    const V = await import('./world/events.js'), out = [];
    await scratchVillage(w, { food: 0 }, t => {
      const farm = putUp(t, 'farm', true);
      if (!farm) return;
      farm.store.food = 200; t.keep.store.food = 12; t.stockCache = null;
      const a = V.advice(t, 6);
      if (a.meals !== Math.floor(t.larderForecast().meals) || a.safe > 0) out.push(`with 12 meals stored and 200 at the farm, the card counts ${a.meals} and would take ${a.safe}`);
    });
    return out;
  });
  await check('food places enough for the mouths are never answered with "build another farm"', () => scratchVillage(w, { food: 0 }, t => {
    const farms = [putUp(t, 'farm', true), putUp(t, 'farm', true), putUp(t, 'farm', true)].filter(Boolean);
    if (!farms.length) return ['no room for a farm in the test village'];
    for (const b of farms) { b.workers = t.villagers.splice(0, 2); b.ripeAt = 0; b.dry = null; t.villagers.push(...b.workers); }
    t.keep.store.food = 3; t.stockCache = null; t.time = 400;
    const fed = farms.reduce((n, b) => n + t.feeds(b.B), 0), { why, fix } = t.foodCause();
    return fed >= t.population && /build \d+ more farm/.test(fix) ? [`${why}; ${fix}`] : [];
  }));
  await check('no name is earned in a battle lost or fled, and several at once make one line of news', async () => {
    const N = await import('./world/names.js'), E = await import('./economy.js'), out = [];
    const unit = k => ({ key: k, count: 10, name: `Levy ${k}`, battles: 3, born: 'Rookley' });
    const units = ['spear', 'archer', 'sword'].map(unit), ran = unit('cav');
    N.lostIt([ran]);
    const logs = [], s = { armies: [{ gone: false, side: 0, units: [...units, ran], at: { name: 'Rookley' }, path: [] }], pois: [], namesGiven: [], log: t => logs.push(t), chron: () => {}, nearName: () => 'Rookley' };
    N.earnNames(s, 'Rookley');
    if (ran.called) out.push('men who ran were named for it');
    if (units.some(u => !u.called)) out.push('a regiment that came through three was not named');
    if (logs.length !== 1 || !/^Three regiments earned their names at Rookley/.test(logs[0])) out.push(`the news: ${JSON.stringify(logs)}`);
    if (E.carry(ran).lostBattle !== 3) out.push('the mark is not carried with the men');
    ran.battles = 4;
    N.earnNames(s, 'Rookley');
    if (!ran.called) out.push('the next battle did not name them');
    return out;
  });
  await check('a regiment renamed redraws its open panel, and no room is said as no room', async () => {
    const V = await import('./world/events.js'), { TownHud } = await import('./townhud.js'), out = [];
    if (/only 0 more/.test(V.roomWhy(0)) || !/Room for only 2 more/.test(V.roomWhy(2))) out.push(`no room reads "${V.roomWhy(0)}"`);
    const el = { innerHTML: '', hidden: false, querySelectorAll: () => [] }, reg = { id: 1, name: 'Levy spearmen' };
    const hud = { infoEl: el, infoKey: null, regHtml: r => r.name };
    TownHud.prototype.updateInfo.call(hud, null, [reg]);
    reg.name = 'The Rookley Spears';
    TownHud.prototype.updateInfo.call(hud, null, [reg]);
    if (el.innerHTML !== reg.name) out.push(`the panel still reads ${el.innerHTML}`);
    return out;
  });
  await check('checks() refuses to start while it is running', async () => {
    const warn = console.warn;
    console.warn = () => {};
    try { return (await checks({ quick: true, quiet: true })) === null ? [] : ['a second run started inside the first']; } finally { console.warn = warn; }
  });
  await check('no path turns a knight, a household guardsman or a hired man into a villager', () => scratchVillage(w, { wood: 50 }, async t => {
    const { TownHud } = await import('./townhud.js'), M = await import('./world/muster.js'), H = await import('./world/holdings.js'), out = [];
    const panel = r => TownHud.prototype.regHtml.call({ town: t, hooks: {} }, r);
    const raise = (key, marks, villagers) => {
      const r = Object.assign(t.battle.addRegiment(0, key, 0, 40, 0, { count: 6, name: `checks ${key}` }), marks);
      if (villagers) for (const s of r.soldiers) { const v = t.addVillager(s.x, s.z); v.state = 'soldier'; v.soldier = s; s.villager = v; }
      return r;
    };
    for (const [key, marks, villagers] of [['maa', { levy: 'maa', elite: true }, true], ['knight', { levy: 'knight', elite: true }, true], ['knight', { elite: true }, false], ['household', {}, false], ['hiredmaa', {}, false], ['sellsword', {}, false]]) {
      const before = t.population, r = raise(key, marks, villagers), roll = t.population, stores = JSON.stringify(t.stock);
      const html = panel(r), who = `${key}${villagers ? ' of the hall' : ''}`;
      if (/to work/.test(html.replace(/never go back to work/, ''))) out.push(`${who}: the panel offers to send them to work`);
      const left = t.disband(r, true);
      if (/\(villagers\)/.test(TownHud.prototype.field.call({ reg: r, town: t }, 'men'))) out.push(`${who}: their panel calls them villagers`);
      if (!r.T.merc && (!left || !/Dismiss them/.test(html))) out.push(`${who}: cannot be dismissed`);
      if (r.T.merc && left) out.push(`${who}: stood down outside their contract`);
      if (left && t.population !== roll - (villagers ? 6 : 0)) out.push(`${who}: dismissed, the village went from ${roll} to ${t.population}`);
      if (left && (t.population !== before || JSON.stringify(t.stock) !== stores)) out.push(`${who}: dismissed, they left people or kit behind`);
      if (!r.gone) t.battle.disband(r);
      t.villagers = t.villagers.filter(v => v.state !== 'soldier');
    }
    for (const [key, marks] of [['spear', { levy: 'spear' }], ['serjeant', { levy: 'serjeant' }]]) {
      const r = raise(key, marks, true), roll = t.population, html = panel(r);
      if (!/Send them home to work/.test(html)) out.push(`${key}: the button does not say they go home to work`);
      if (!t.disband(r, true) || t.population !== roll || t.villagers.some(v => v.state === 'soldier')) out.push(`${key}: did not go home to work`);
    }
    // a host disbanded: its knights come in and stay knights
    const place = { owner: 0, town: t }, roll = t.population;
    M.partedArrive({ removeArmy: () => {}, time: 0, hooks: {}, log: () => {} }, { units: [{ key: 'knight', count: 6, name: 'checks knights', levy: 'knight', elite: true }], wounded: [] }, place);
    const kept = t.battle.regs.find(r => r.name === 'checks knights' && !r.gone);
    if (!kept) out.push(`a disbanded host turned its knights to work (${t.population - roll} more in the village)`);
    else t.takeTroops([kept]);
    // a house's stand-down: calm, its knights stay; unpaid or hungry they leave, and nobody joins its people
    const units = () => [{ key: 'knight', count: 5, elite: true }, { key: 'maa', count: 4, elite: true }, { key: 'spear', count: 5 }];
    const calm = { pop: 50, stock: {} }, g1 = units();
    H.standDown(calm, g1, 100);
    if (calm.pop !== 55 || g1.reduce((n, u) => n + u.count, 0) !== 9) out.push(`a calm house's stand-down: ${calm.pop - 50} to work, ${g1.length} units left`);
    const short = { pop: 50, stock: {} }, g2 = units();
    H.standDown(short, g2, 100, null, { dismiss: true });
    if (short.pop !== 55 || g2.length) out.push(`an unpaid house's stand-down: ${short.pop - 50} joined its people, ${g2.length} units kept`);
    // a place lost with nowhere to fall back to: its knights do not join its people
    const lose = men => w.leave.call({ kinOf: () => null }, { name: 'Testby', owner: 0, visible: false }, 3, 0, 'storm', men).stay;
    if (lose([{ key: 'knight', count: 20, elite: true }]) !== 0) out.push('a lost place keeps its knights as its people');
    return out;
  }));
  await check('a storm leaves the Defences panel in the page', async () => {
    const { TownHud } = await import('./townhud.js');
    const real = document.getElementById('defences'), home = real?.parentElement, next = real?.nextSibling;
    const def = real || Object.assign(document.createElement('aside'), { id: 'defences' });
    const bar = document.createElement('div'), stock = document.createElement('div');
    bar.hidden = true;
    bar.append(def);
    document.body.append(bar);
    try {
      TownHud.prototype.buildStorm.call({ town: { hostile: { where: 'Newby', color: '#888' } }, hooks: {}, stockEl: stock, buildEl: bar, parkDefences: TownHud.prototype.parkDefences });
      return def.isConnected && !bar.contains(def) ? [] : ['the storm panel threw the Defences panel away'];
    } finally {
      if (real) home.insertBefore(def, next); else def.remove();
      bar.remove();
    }
  });
  await check('a raid beaten or routed takes nothing, however long it has run; one left alone gets away', () => {
    const out = [];
    const play = (setUp, label, want) => scratchVillage(w, { wood: 50, food: 100 }, t => {
      let got = null, loot = 'unset';
      t.receiveAttack([{ key: 'bandit', count: 12, name: 'Test outlaws' }], 0, { mode: 'raid', name: 'Test outlaws', onLeave: (s, away, dead, l) => { got = away; loot = l; } });
      const g = t.attackers.at(-1), kept = t.keep.store.wood || 0;
      g.loot = { goods: { wood: 30 }, gold: 0 };
      g.time = 200;
      setUp(t, g);
      t.updateAttacks(0.1);
      const leaving = g.leaving;
      for (const r of g.regs) if (!r.gone) t.battle.disband(r);   // (they reach the end of the road)
      t.updateAttacks(0.1);
      if (!leaving) out.push(`${label}: an old raid does not leave`);
      if (got !== want) out.push(`${label}: ${got ? 'they got away with their share' : 'they were counted beaten'}`);
      if (!want && ((t.keep.store.wood || 0) < kept + 30 || loot)) out.push(`${label}: what they had taken did not come back to the stores`);
    });
    return (async () => {
      await play((t, g) => { for (const r of g.regs) r.routing = true; }, 'routed after 150 s', false);   // (still running, mid-village)
      await play(() => {}, 'left alone', true);
      return out;
    })();
  });
  group = was;
}

// ---- heroes: a lord, a captain or kin standing on the field on their own (creator, 2026-12-01; battle.addRiderHero) ----
async function heroChecks() {
  group = 'Heroes';
  const { Battle, TYPES } = await import('./battle.js'), { RIDE_T } = await import('./world/ridet.js'), { thinkAI } = await import('./ai.js');
  const flat = () => 0;
  flat.cached = true; flat.raw = flat;
  const scratch = () => { const b = new Battle(flat, 3, { deploy: false, homes: [{ x: 0, z: 240 }, { x: 0, z: -240 }] }); b.checkWinner = false; return b; };
  const add = (b, side, key, x, z, count) => b.addRegiment(side, key, x, z, side === 0 ? Math.PI : 0, { count });
  const person = (name, extra = {}) => ({ name, alive: true, level: 3, xp: 0, ...extra });

  await check('a lord, a captain and kin each stand as a mounted regiment of one, seated in no regiment, never counted among the men', () => {
    const out = [], b = scratch(), line = add(b, 0, 'spear', 0, 60, 40), before = b.soldiers.length;
    const regs = [['lord', 'lord'], ['captain', 'command'], ['kin', 'kin']].map(([name, kind]) => b.addRiderHero(0, person(name), kind));
    if (regs.some(r => !r || !r.T.hero || !r.T.mounted || !r.T.lone || r.alive !== 1 || r.soldiers.length !== 1)) return [`made ${regs.map(r => r?.T.key)}`];
    if (b.soldiers.length !== before + 3 || line.soldiers.length !== 40 || line.soldiers.some(s => s.captain)) out.push('a rider sits inside a regiment of men');
    if (b.riders.length !== 3 || b.riders.some(R => !R.hero || R.reg.soldiers[0] !== R.soldier)) out.push('the riders are not their own regiments');
    if (b.veterans(0).some(v => regs.includes(v.reg))) out.push('counted among the veterans');
    const ids = new Set(regs.map(r => r.id));
    if (!(new Set(regs.map(r => `${Math.round(r.cx)},${Math.round(r.cz)}`)).size === 3)) out.push('stand on one another');
    if (regs.some(r => r.cz <= 60 || r.cz > 60 + RIDE_T.heroBehind + 6)) out.push(`not a little behind the line: ${regs.map(r => Math.round(r.cz))}`);
    b.addRiderHero(0, b.riders[0].person, 'lord');
    if (b.regs.filter(r => r.T.hero && !r.gone).length !== 3 || ids.size !== 3) out.push('seating him again left two of him');
    return out;
  });

  await check('every help has one reach and the wider it reaches the gentler it is: himself, his regiment, nearby, the whole army; a hero on his own gives his regiment nothing', async () => {
    const out = [], { presenceEffects: P, REACH_ORDER: ORDER, REACH_WORDS: WORDS } = await import('./world/ridet.js');
    for (const [kind, level] of [['lord', 1], ['kin', 1], ['command', 1], ['command', 3], ['command', 6]]) {
      const list = P(kind, { level, traits: ['killer'], prowess: 2 }), best = {};
      for (const e of list) {
        if (!ORDER.includes(e.reach) || !WORDS[e.reach]) out.push(`${kind}: ${e.name} has the reach "${e.reach}"`);
        if (e.reach === 'near' && !(e.m > 0)) out.push(`${kind}: a near help with no distance`);
        if (['blood', 'command'].includes(e.key)) (best[e.key] ||= {})[e.reach] = e.n;
      }
      for (const [key, by] of Object.entries(best)) {
        const seen = ORDER.filter(r => by[r] !== undefined);
        for (let i = 1; i < seen.length; i++) if (!(by[seen[i - 1]] < by[seen[i]])) out.push(`${kind} ${key}: ${seen[i - 1]} ${by[seen[i - 1]]} is not gentler than ${seen[i]} ${by[seen[i]]}`);
      }
    }
    const b = scratch(), near = add(b, 0, 'spear', 0, 30, 30), far = add(b, 0, 'spear', 0, 200, 30);
    b.addRiderHero(0, person('Una', { traits: ['killer'] }), 'command', { level: 3, at: { x: 0, z: 40, angle: Math.PI } });
    if (b.captainBonus(near) !== 1.5 || b.captainBonus(far) !== 0) out.push(`a captain on his own: near ${b.captainBonus(near)} (1.5 nearby), far ${b.captainBonus(far)}`);
    if (b.hasTrait(near, 'killer')) out.push('a trait reached a regiment he is not seated in');
    const lord = scratch(), a = add(lord, 0, 'spear', 0, 30, 30), z = add(lord, 0, 'spear', 0, 200, 30);
    lord.addRiderHero(0, person('Lord'), 'lord', { at: { x: 0, z: 40, angle: Math.PI } });
    if (lord.lordBonus(a) !== RIDE_T.lordNear || lord.lordBonus(z) !== RIDE_T.lordArmy) out.push(`a lord on his own: near ${lord.lordBonus(a)}, far ${lord.lordBonus(z)}`);
    const hon = scratch(), h1 = add(hon, 0, 'spear', 0, 30, 30), h2 = add(hon, 0, 'spear', 0, 200, 30);
    hon.addRiderHero(0, person('Hon'), 'command', { effects: [{ key: 'shieldwall', name: 'Shield-wall', n: 0.8, reach: 'army', only: null, honour: true }], at: { x: 0, z: 40, angle: Math.PI } });
    if (!hon.honourIn(h1, 'shieldwall') || !hon.honourIn(h2, 'shieldwall')) out.push('a Field honour does not reach the whole army');
    const seated = scratch(), s1 = add(seated, 0, 'spear', 0, 30, 30), s2 = add(seated, 0, 'spear', 0, 200, 30);
    seated.setLord(0, person('Seated'), s1);
    if (!seated.lordBonus(s2)) out.push('a seated lord no longer steadies his army');
    const mine = scratch(), m1 = add(mine, 0, 'spear', 0, 30, 30), tough = person('Una', { traits: [] });
    const weak = mine.addRiderHero(0, person('A', { level: 1 }), 'command', { level: 1 }), strong = mine.addRiderHero(0, person('B', { level: 6 }), 'command', { level: 6 });
    if (!(strong.T.hp > weak.T.hp && strong.T.dmg > weak.T.dmg) || m1.T.hp === tough) out.push('a captain of higher level is not harder to kill and harder-hitting himself');
    return out;
  });

  await check('strong in a fight and easy to lose in a crowd: a lord beats four spearmen, and eight take him', () => {
    const out = [], fight = (n, seed) => {
      const b = new Battle(flat, seed, { deploy: false, homes: [{ x: 0, z: 240 }, { x: 0, z: -240 }] });
      b.checkWinner = false;
      const hero = b.addRiderHero(0, person('Lord', { prowess: 2 }), 'lord', { level: 3, at: { x: 0, z: 20, angle: Math.PI } }), foe = add(b, 1, 'spear', 0, -10, n);
      b.orderAttack([hero], foe); b.orderAttack([foe], hero);
      for (let t = 0; t < 120 && hero.soldiers[0].alive && foe.alive > 0 && !foe.routing; t += 0.05) b.step(0.05);
      return hero.soldiers[0].alive;
    };
    for (const seed of [1, 2, 3]) {
      if (!fight(4, seed)) out.push(`seed ${seed}: four spearmen took him`);
      if (fight(8, seed)) out.push(`seed ${seed}: eight spearmen could not take him`);
    }
    return out;
  });

  await check('his fall is the whole of his unit: both armies feel it, no man is counted lost, and he is reported fallen', () => {
    const out = [], b = scratch(), mine = add(b, 0, 'spear', 0, 60, 30), theirs = add(b, 1, 'spear', 0, -60, 30), hero = b.addRiderHero(0, person('Lord'), 'lord');
    const m0 = mine.morale, t0 = theirs.morale, lost = b.losses[0];
    b.hurt(hero.soldiers[0], 999, theirs);
    const R = b.riders.find(q => q.reg === hero);
    if (!R.died || hero.alive !== 0) out.push('he did not fall');
    if (!(mine.morale < m0)) out.push('his own side did not feel it');
    if (b.losses[0] !== lost) out.push('counted among the men lost');
    if (!b.riderReport(R, {}).died) out.push('not reported fallen');
    return out;
  });

  await check('a side stands its heroes a little behind the middle of its line, and the computer keeps them there as the line moves; one in a fight is left to it', () => {
    const out = [], b = scratch();
    add(b, 0, 'spear', 0, 100, 40); add(b, 1, 'spear', 0, -100, 40);
    const hero = b.addRiderHero(1, person('Foe'), 'lord');
    const behind = () => { const line = b.regs.filter(r => r.side === 1 && !r.T.lone); return Math.hypot(hero.cx - line[0].cx, hero.cz - line[0].cz); };
    if (Math.abs(behind() - RIDE_T.heroBehind) > 3) out.push(`first stands ${Math.round(behind())} m behind, not ${RIDE_T.heroBehind}`);
    const line = b.regs.find(r => r.side === 1 && !r.T.lone);
    b.orderMove([line], 0, -20, 0);
    for (let t = 0; t < 40; t += 0.05) { b.step(0.05); if (Math.round(t / 0.05) % 20 === 0) thinkAI(b, 1, { start: 0 }); }
    if (Math.abs(behind() - RIDE_T.heroBehind) > 25) out.push(`after the line moved he is ${Math.round(behind())} m from it`);
    if (hero.soldiers[0].hp <= 0) out.push('he rode into the fight');
    return out;
  });

  await check('a hero joins a regiment and rides seated with it as before, then leaves and stands beside it: hit points kept, nobody counted lost, his help follows', () => {
    const out = [], b = scratch(), line = add(b, 0, 'spear', 0, 60, 40), far = add(b, 0, 'spear', 0, 220, 30), men = line.soldiers.length;
    const hero = b.addRiderHero(0, person('Una', { traits: ['killer'] }), 'command', { level: 3, at: { x: 0, z: 75, angle: Math.PI } });
    b.hurt(hero.soldiers[0], 10, null);
    const hp = hero.soldiers[0].hp, lost = b.losses[0];
    if (b.captainBonus(far) !== 0) out.push('a hero on his own helps a regiment 160 m off');
    if (!b.joinHero(hero, line).ok) return ['could not join'];
    const R = b.riders.find(q => q.person.name === 'Una');
    if (R.hero || R.reg !== line || !line.soldiers.includes(R.soldier) || !hero.gone) out.push('not seated in the regiment');
    if (Math.abs(R.soldier.hp - hp) > 1e-9) out.push(`hit points ${R.soldier.hp}, were ${hp}`);
    if (line.alive !== men || b.losses[0] !== lost) out.push('the regiment or the losses changed');
    if (b.captainBonus(line) < 3 || !b.hasTrait(line, 'killer')) out.push('a seated captain no longer helps his own regiment');
    if (b.seatedIn(line) !== R) out.push('the regiment does not know who rides with it');
    if (!b.leaveRegiment(R).ok) return [...out, 'could not leave'];
    const H = b.riders.find(q => q.person.name === 'Una');
    if (!H.hero || !H.reg.T.hero || H.reg === line || line.soldiers.some(q => q.captain) || line.alive !== men) out.push('did not stand on his own beside it');
    if (Math.abs(H.soldier.hp - hp) > 1e-9 || H.startHp !== R.startHp) out.push('hit points or record changed on leaving');
    if (Math.hypot(H.reg.cx - line.cx, H.reg.cz - line.cz) > 60) out.push('stands far from the regiment he left');
    if (b.captainBonus(far) !== 0) out.push('help is not local again');
    if (b.riders.filter(q => q.person.name === 'Una').length !== 1) out.push('he is entered twice');
    return out;
  });

  await check('ordered onto a regiment a hero rides to it and joins; any other order of his cancels', () => {
    const out = [], b = scratch(), line = add(b, 0, 'spear', 0, 60, 40);
    const a = b.addRiderHero(0, person('Una'), 'command', { at: { x: 90, z: 120, angle: Math.PI } }), c = b.addRiderHero(0, person('Bo'), 'lord', { at: { x: -90, z: 120, angle: Math.PI } });
    if (b.joinCandidate(a) !== line) out.push('the nearest regiment is not offered');
    b.orderJoin([a, c], line);
    for (let t = 0; t < 40 && !a.gone; t += 0.05) { b.step(0.05); if (t > 2 && t < 2.1) b.orderMove([c], -90, 150, Math.PI); }
    if (!a.gone || b.riders.find(q => q.person.name === 'Una')?.reg !== line) out.push('did not ride up and join');
    if (c.gone || !b.riders.find(q => q.person.name === 'Bo')?.hero) out.push('a hero given another order joined anyway');
    return out;
  });

  await check('every path that takes the field seats a lord or a captain as a hero, mages as their own: no rider is seated inside a regiment of men', async () => {
    const out = [], C = await import('./world/captains.js'), P = await import('./world/people.js'), w = window.game.world, b = scratch();
    add(b, 0, 'spear', 0, 60, 40); add(b, 0, 'sword', 30, 60, 40);
    const me = P.lordOf(w, 0), pids = [me.pid, ...w.captains.filter(c => c.alive).slice(0, 1).map(c => c.pid).filter(Boolean)];
    C.fieldRiders(w, b, 0, pids, b.regs.filter(r => r.side === 0), 0);
    if (!b.riders.length) out.push('nobody took the field');
    if (b.riders.some(R => !R.hero && !R.mage)) out.push('a rider is seated in a regiment');
    if (b.regs.some(r => r.T.hero && !b.riders.some(R => R.reg === r))) out.push('a hero with no rider entry');
    return out;
  });
}

// ---- magic (specs/V3_3_SPELLS.md; spells.js, magic.js) ----

// The frost giant (specs/V3_6_NORRHOLD_AND_THE_HOMELAND.md Part A), on scratch battles on flat ground.
async function giantChecks() {
  group = 'Giant';
  const { Battle, TYPES, seated, manned, gathered, value, lookChain } = await import('./battle.js'), S = await import('./spells.js'), G = await import('./giant.js');
  const { buildFort } = await import('./walls.js'), { thinkAI } = await import('./ai.js'), north = await import('./world/north.js'), { wound } = await import('./world/supply.js');
  const flat = () => 0;
  flat.cached = true; flat.raw = flat;
  const scratch = () => { const b = new Battle(flat, 3, { deploy: false, homes: [{ x: 0, z: 240 }, { x: 0, z: -240 }] }); b.checkWinner = true; return b; };
  const add = (b, side, key, x, z, count) => b.addRegiment(side, key, x, z, side === 0 ? Math.PI : 0, { count });
  const run = (b, secs, each) => { for (let t = 0; t < secs; t += 0.05) { b.step(0.05); if (each?.() === false) break; } };

  await check('giants of a count come as that many regiments of one, and go back as one row', () => {
    const out = [], b = scratch(), regs = b.addLone(0, 'giant', 3);
    if (regs.length !== 3 || regs.some(r => r.alive !== 1 || r.soldiers.length !== 1)) out.push(`3 giants made ${regs.length} regiments of ${regs.map(r => r.alive)}`);
    const rows = seated([{ key: 'giant', count: 3, name: 'Frost giants' }, { key: 'spear', count: 80 }]);
    if (rows.length !== 4 || rows.filter(u => u.key === 'giant').some(u => u.count !== 1)) out.push(`seated gave ${JSON.stringify(rows.map(u => [u.key, u.count]))}`);
    const back = gathered(rows.filter(manned));
    if (back.length !== 2 || back.find(u => u.key === 'giant')?.count !== 3) out.push(`gathered gave ${JSON.stringify(back.map(u => [u.key, u.count]))}`);
    if (value('giant') !== S.GIANT.worth) out.push(`a giant counts ${value('giant')} spearmen`);
    if (lookChain('giant')[1] !== 'frostgiant') out.push(`his look chain is ${lookChain('giant')}`);
    return out;
  });
  await check('a giant is never wounded', () => {
    const a = { units: [{ key: 'giant', count: 1, name: 'Frost giants' }] };
    wound(a, [{ key: 'giant', count: 4, name: 'Frost giants' }]);
    return a.wounded.length ? [`wounded: ${JSON.stringify(a.wounded)}`] : [];
  });
  await check('knights are no free answer to a giant: 24 kill him and lose about a third; 14 break before he falls', async () => {
    const { Battle } = await import('./battle.js'), out = [], flat = () => 0;
    flat.cached = true; flat.raw = flat;
    const run = n => {
      const b = new Battle(flat, 3, { deploy: false, homes: [{ x: 0, z: 240 }, { x: 0, z: -240 }] });
      const g = b.addRegiment(1, 'giant', 0, 0, 0, { count: 1 }), k = b.addRegiment(0, 'knight', 0, 110, Math.PI, { count: n });
      b.setHold([g], true); b.orderAttack([k], g); b.hurry([k]);
      while (b.time < 90 && !g.slain && !k.gone && !k.routing) b.step(0.05);
      return { killed: !!g.slain, lost: k.initial - k.soldiers.filter(s => s.alive).length };
    };
    const full = run(24), few = run(14);
    if (!full.killed || full.lost < 5 || full.lost > 11) out.push(`24 knights: ${full.killed ? 'killed him' : 'did not kill him'}, ${full.lost} lost`);
    if (few.killed) out.push(`14 knights killed him, ${few.lost} lost`);
    return out;
  });
  await check('spears hit him as they hit horse, his hide turns blows, fire and oil burn him twice, stones and bolts do not mind his hide', () => {
    const out = [], near = (a, b) => Math.abs(a - b) < 1e-6;
    for (const [args, want] of [[[10], 10 * (1 - S.GIANT.hide)], [[10, null, 'arrow'], 10 * (1 - S.GIANT.arrowHide)], [[10, 'firebolt'], 20], [[10, 'fireball'], 20], [[10, null, 'oil'], 20], [[10, 'chill'], 5], [[10, 'bolt'], 10], [[10, null, 'trebuchet'], 10]]) {
      const got = G.giantTakes(...args);
      if (!near(got, want)) out.push(`${args.slice(1).filter(Boolean)[0] || 'a blow'} of 10 does ${got}, not ${want}`);
    }
    if (!TYPES.spear.vsMounted || !TYPES.giant.big) out.push('spears have nothing against him');
    return out;
  });
  await check('a giant has no nerve of his own, and a side with only giants left standing has lost', () => {
    const out = [], b = scratch(), [g] = b.addLone(0, 'giant', 1, { x: 0, z: 40 });
    add(b, 0, 'spear', 40, 40, 20); add(b, 1, 'spear', 0, -150, 40);
    g.morale = 0; b.step(1.1);
    if (g.routing) out.push('he routed for want of nerve');
    for (const r of b.regs) if (r !== g && r.side === 0) b.startRout(r);
    run(b, 1.5);
    if (b.winner !== 1) out.push(`with only a giant standing, the winner is ${b.winner}`);
    if (!g.routing && !g.gone) out.push('the giant of the beaten side stayed on the field');
    return out;
  });
  await check('a giant never goes up a wall or digs under one, and takes no formation', () => {
    const out = [], b = scratch(), [g] = b.addLone(0, 'giant', 1, { x: 0, z: 30 });
    add(b, 1, 'archer', 0, -40, 20);
    buildFort(b.walls, 1, 0, -45, 26, { material: 'stone', sides: 8 });
    b.step(0.05);
    const piece = b.walls.pieces.find(p => !p.gate);
    b.orderMan([g], piece, piece.x, piece.z); b.orderMine([g], piece); b.setFormation([g], 'tight');
    if (g.posts || g.mine || g.formation !== 'line') out.push(`posts ${!!g.posts}, mine ${!!g.mine}, formation ${g.formation}`);
    return out;
  });
  await check('a gate falls to a giant as to a ram (stone 8 blows, palisade piece 4), and a stone curtain all but holds', () => {
    const out = [];
    for (const [material, gate, want] of [['stone', true, 8], ['wood', false, 4], ['stone', false, 64], ['wood', true, 3]]) {
      const b = scratch();
      buildFort(b.walls, 1, 0, -45, 26, { material, sides: 8 });
      b.step(0.05);
      const p = b.walls.pieces.find(p => !!p.gate === gate);
      let n = 0;
      while (p.state === 'up' && n < 200) { b.hitStructure(p, S.GIANT.batter, 'ram'); n++; }
      if (n !== want) out.push(`a ${material} ${gate ? 'gate' : 'wall piece'} took ${n} blows, not ${want}`);
    }
    return out;
  });
  await check('a stormed gate is given to the AI’s giant as to a ram, and the AI’s spears go for a giant at hand', () => {
    const out = [], b = scratch();
    const [g] = b.addLone(0, 'giant', 1, { x: 0, z: 30 });
    add(b, 0, 'sword', 30, 30, 40); add(b, 1, 'spear', 0, -45, 30);
    buildFort(b.walls, 1, 0, -45, 26, { material: 'stone', sides: 8 });
    b.step(0.05);
    thinkAI(b, 0, { start: 0 });
    if (!g.targetWall?.gate) out.push(`storming, he was sent at ${g.targetWall ? 'a wall that is no gate' : 'nothing'}`);
    const f = scratch(), [h] = f.addLone(0, 'giant', 1, { x: 0, z: 30 }), spears = add(f, 1, 'spear', 0, -30, 40);
    add(f, 1, 'sword', 40, -30, 40); add(f, 0, 'spear', 40, 40, 40);
    f.step(0.05);
    thinkAI(f, 1, { start: 0 });
    if (spears.targetReg !== h) out.push(`the spears 60 m from him went for ${spears.targetReg?.name || 'nothing'}`);
    return out;
  });
  await check('with giants cut (HOMELAND.giants false) every giant a table brings is 30 axemen, with a ram where a gate stands', () => {
    const out = [], was = north.HOMELAND.giants;
    try {
      north.HOMELAND.giants = true;
      const g = north.giantsOrNot(null, 3);
      if (g.length !== 1 || g[0].key !== 'giant' || g[0].count !== 3) out.push(`with giants, 3 are ${JSON.stringify(g)}`);
      north.HOMELAND.giants = false;
      const a = north.giantsOrNot(null, 2), r = north.giantsOrNot(null, 1, 1, { gate: true });
      if (a.length !== 2 || a.some(u => u.key !== 'axeman' || u.count !== S.GIANT.worth)) out.push(`cut, 2 are ${JSON.stringify(a.map(u => [u.key, u.count]))}`);
      if (r.filter(u => u.key === 'ram').length !== 1) out.push('no ram for a gate');
    } finally { north.HOMELAND.giants = was; }
    return out;
  });
  await check('giants are only ever units of an army or a place: never riders, never wounded', () => {
    const w = window.game?.world;
    if (!w?.armies) return null;
    const out = [];
    for (const a of w.armies) if ((a.wounded || []).some(u => TYPES[u.key]?.giant)) out.push(`${a.name} has a wounded giant`);
    for (const x of [...w.armies, ...w.pois]) for (const id of x.riders || []) if (id?.key === 'giant') out.push(`${x.name}: a giant rides`);
    return out;
  });
}

// Scratch battles on flat ground: nothing of the game on screen is touched.
async function magicChecks() {
  group = 'Magic';
  const { Battle } = await import('./battle.js'), S = await import('./spells.js'), ai = await import('./ai.js'), { unwatched } = ai, { audio } = await import('./audio.js');
  const { SPELL_SHEETS } = await import('./fx.js'), { buildFort } = await import('./walls.js');
  const flat = () => 0;
  flat.cached = true; flat.raw = flat;
  const scratch = (seed = 3) => {
    const b = new Battle(flat, seed, { deploy: false, homes: [{ x: 0, z: 240 }, { x: 0, z: -240 }] });
    b.checkWinner = true;
    return b;
  };
  const add = (b, side, key, x, z, count) => b.addRegiment(side, key, x, z, side === 0 ? Math.PI : 0, { count });
  const run = (b, secs, each) => { for (let t = 0; t < secs; t += 0.05) { b.step(0.05); if (each?.(t) === false) break; } };
  // the same battle with both sides' captains giving orders, as an unwatched one
  const unwatchedFor = (b, secs, each) => { let clock = 0; const { thinkAI } = ai; for (let t = 0; t < secs && b.winner === null; t += 0.05) { b.step(0.05); each?.(); if ((clock -= 0.05) <= 0) { clock = 1; thinkAI(b, 0, { start: 0 }); thinkAI(b, 1, { start: 0 }); } } };
  // a spear and a sword regiment a side, with a mage behind each (set: before the first step, which may start a cast)
  const lines = (seed, mages = 1, set = null) => {
    const b = scratch(seed);
    for (const side of [0, 1]) { const z = side ? -22 : 22; add(b, side, 'spear', -18, z, 40); add(b, side, 'sword', 18, z, 40); b.addMages(side, mages); }
    set?.(b);
    b.step(0.001);
    return b;
  };

  await check('every spell sound and picture the code names exists', async () => {
    const out = [], names = ['bolt', 'bolthit'];
    for (const k of S.SPELL_KEYS) names.push(...Object.values(S.spellNumbers(S.MAGIC_SET.live, k).sounds || {}));
    for (const n of names) if (!audio.knows(n)) out.push(`audio.js has no sound '${n}'`);
    const base = new URL('../', import.meta.url).href;
    for (const n of new Set(Object.values(SPELL_SHEETS))) if (!(await fetch(`${base}assets/fx/${n}.png`, { method: 'HEAD' })).ok) out.push(`missing assets/fx/${n}.png`);
    return out;
  });

  await check('spell numbers are read through spellOf alone', async () => {
    const out = [], base = new URL('./', import.meta.url).href;
    for (const f of ['battle.js', 'magic.js', 'ai.js', 'view.js', 'fx.js', 'hud.js', 'controls.js', 'sandbox.js', 'audio.js', 'economy.js']) {
      const src = await fetch(base + f).then(r => r.text());
      if (/\bSPELLS\s*[.[]/.test(src)) out.push(`${f} reads SPELLS itself`);
    }
    return out;
  });

  await check('mana, cooldowns and casting by himself keep their rules (60 s, a mage a side)', () => {
    const out = [], b = lines(7, 1, b => { b.regs.filter(r => r.T.mage)[1].spells = ['firebolt', 'mend']; });
    const known = b.regs.filter(r => r.T.mage);
    unwatched(b, { limit: 60 }).run(1e9);
    for (const r of known) {
      if (r.mana < -1e-6 || r.mana > r.manaMax + 1e-6) out.push(`${r.name} (side ${r.side}): mana ${r.mana} of ${r.manaMax}`);
      for (const [k, at] of Object.entries(r.cd)) if (at - b.time > b.spellOf(r, k).cd + 0.1) out.push(`${r.name}: ${k} not ready for ${Math.round(at - b.time)} s`);
    }
    for (const c of b.magicTally().log) {
      const r = b.regs[c.id];
      if (!r.spells.includes(c.key)) out.push(`${r.name} cast ${c.key}, which he doesn't know`);
      // (a wind-up long, so the bar may have refilled a little past what it began with; it can't have begun lower)
      if (c.by === 'self' && !c.saving && c.had < S.AUTO.full * c.max - 1e-6) out.push(`${r.name} cast ${c.key} by himself with ${Math.round(c.had)} of ${c.max} mana`);
    }
    for (const [side, n] of b.magicTally().own.entries()) if (n > 8) out.push(`side ${side} lost ${n} of its own to its own spells`);
    return out;
  });

  await check('behind a line long in melee he still attacks; one who knows only attacks never wards', () => {
    const out = [];
    // One line a side that will be at it for over a minute (spears in plate), and one mage of ours behind it: no enemy
    // mage, who would be bolted at, and bolt back, till one of them lay dead.
    const behind = (seed, school) => {
      const b = scratch(seed);
      for (const side of [0, 1]) b.addRegiment(side, 'spear', 0, side ? -22 : 22, side ? 0 : Math.PI, { count: 120, armour: 'plate' });
      const [m] = b.addMages(0, 1, school ? { school } : {});
      b.step(0.001);
      let contact = null;
      unwatchedFor(b, 130, () => { if (contact == null && b.regs.some(r => r.engaged > 0)) contact = b.time; });
      return { b, m, contact, log: b.magicTally().log.filter(c => c.id === m.id) };
    };
    const all = behind(15), attacks = behind(16, 'wizard');
    if (all.contact == null) return ['the lines never met'];
    if (!all.m.soldiers[0].alive) out.push('the unschooled mage died, so the test saw nothing');
    if (!all.log.some(c => c.time > all.contact && ['firebolt', 'wither'].includes(c.key))) out.push(`the unschooled mage cast no attack after the lines met at ${Math.round(all.contact)} s (he cast ${all.log.map(c => `${c.key} at ${Math.round(c.time)}`).join(', ') || 'nothing'})`);
    const warded = attacks.log.filter(c => ['shield', 'mend', 'raise'].includes(c.key));
    if (warded.length) out.push(`a mage knowing only attacks cast ${warded.map(c => c.key).join(', ')}`);
    return out;
  });

  await check('left alone, each mage of a big fight attacks (a mage a side, about 300)', () => {
    const b = scratch(13), army = [['spear', -60, 22, 50], ['maa', -30, 22, 40], ['sword', 0, 22, 50], ['maa', 30, 22, 40], ['spear', 60, 22, 50], ['archer', -30, 40, 40], ['crossbow', 30, 40, 30], ['knight', 100, 30, 20]];
    for (const side of [0, 1]) { for (const [k, x, z, n] of army) add(b, side, k, x, side ? -z : z, n); b.addMages(side, 1); }
    b.step(0.001);
    unwatched(b, { limit: 150 }).run(1e9);
    const out = [], log = b.magicTally().log;
    for (const r of b.regs.filter(r => r.T.mage)) if (!log.some(c => c.id === r.id && c.by === 'self' && ['firebolt', 'fireball', 'terror'].includes(c.key))) out.push(`${r.name} (side ${r.side}) cast no attack by himself: ${log.filter(c => c.id === r.id).map(c => c.key).join(', ') || 'nothing at all'}`);
    for (const [side, n] of b.magicTally().own.entries()) if (n > 12) out.push(`side ${side} lost ${n} of its own to its own spells`);
    return out;
  });

  await check('by himself: one ward of his own up at a time, fear and control only at men in blows, nothing beyond bow-shot', () => {
    const out = [];
    // a cleric behind three regiments in blows
    const b = lines(19, 0), [c] = b.addMages(0, 1, { school: 'cleric', at: { x: 0, z: 40 }, angle: Math.PI });
    let most = 0;
    unwatchedFor(b, 100, () => { most = Math.max(most, b.regs.filter(a => a.shieldBy === c && a.shieldUntil > b.time && !a.gone && !a.routing).length); });
    if (most > 1) out.push(`a cleric had ${most} wards of his own up at once`);
    // a sorcerer facing men who stand off: no blows, no fear (their Wither, a harm, may go at them: V3-2 rule 7); and one
    // facing men far out of bow-shot of his line
    const stand = (school, far) => {
      const s = scratch(20), a = add(s, 0, 'spear', 0, 30, 40), e = add(s, 1, 'spear', 0, far, 40);
      a.hold = e.hold = true;
      s.addMages(0, 1, { school, at: { x: 0, z: 34 }, angle: Math.PI });
      s.step(0.001);
      run(s, 20);
      return s.magicTally().log.map(x => x.key);
    };
    const fear = stand('sorcerer', -20).filter(k => S.PLAIN.inBlows.includes(k)), outOfShot = stand('wizard', -62);
    if (fear.length) out.push(`${fear.join(', ')} cast at men nobody was fighting`);
    if (outOfShot.length) out.push(`${outOfShot.join(', ')} cast at men 92 m from our line`);
    return out;
  });

  // (the creator, 2026-11-30: "Take Dread away"; it is a sorcerer's spell, and a shaman is the north's cleric)
  await check('no shaman knows or casts Dread', async () => {
    const { NORTH_SPELLS } = await import('./world/homelandt.js'), out = [];
    const levels = Array.from({ length: 10 }, (_, i) => i + 1);
    for (const L of levels) if (NORTH_SPELLS.shaman(L).includes('dread')) out.push(`a shaman of level ${L} knows it`);
    for (const m of window.game?.world?.people || []) if (m.magic?.north && m.magic.school === 'cleric' && m.magic.spells.includes('dread')) out.push(`${m.name} knows it`);
    // all that any shaman knows, behind a line long in blows, which is where fear would be cast
    const b = scratch(15);
    for (const side of [0, 1]) b.addRegiment(side, 'spear', 0, side ? -22 : 22, side ? 0 : Math.PI, { count: 120, armour: 'plate' });
    const [m] = b.addMages(1, 1, { school: 'cleric', spells: [...new Set(levels.flatMap(L => NORTH_SPELLS.shaman(L)))] });
    b.step(0.001);
    unwatchedFor(b, 130);
    const cast = b.magicTally().log.filter(c => c.id === m.id).map(c => c.key);
    if (!cast.length) out.push('the shaman cast nothing, so the test saw nothing');
    if (cast.includes('dread')) out.push('a shaman cast it');
    return out;
  });

  await check('a cast broken by a blow spends nothing', () => {
    const b = scratch(5), [m] = b.addMages(0, 1, { school: 'wizard', at: { x: 0, z: 0 }, angle: Math.PI });
    add(b, 1, 'sword', 0, -2.5, 6);
    add(b, 1, 'spear', 0, -70, 30);
    b.regs[b.regs.length - 1].hold = true;
    b.step(0.001);
    m.fireAtWill = false;
    b.orderAttack([b.regs[1]], m);
    if (!b.castSpell([m], 'fireball', { x: 0, z: -60 })) return ['the mage would not start his cast'];
    run(b, 5, () => (m.casting ? true : false));
    const out = [];
    if (!b.magicTally().broken[0]) out.push('six swordsmen on him did not break the cast');
    if (m.mana < m.manaMax - 1e-6) out.push(`it cost ${Math.round(m.manaMax - m.mana)} mana`);
    if (m.cd.fireball) out.push('it started the cooldown');
    return out;
  });

  await check('heavy cavalry reaching a lone mage kill him within 5 s (3 seeds)', () => {
    const out = [];
    for (const seed of [7, 18, 29]) {
      const b = scratch(seed), [m] = b.addMages(0, 1, { at: { x: 0, z: 0 }, angle: Math.PI }), horse = add(b, 1, 'cav', 0, -110, 40);
      b.step(0.001);
      b.orderAttack([horse], m);
      b.hurry([horse]);
      let reached = null, fell = null;
      run(b, 90, () => {
        const s = m.soldiers[0];
        if (reached == null && horse.soldiers.some(o => o.alive && Math.hypot(o.x - s.x, o.z - s.z) <= horse.T.reach + 0.3)) reached = b.time;
        if (!s.alive) { fell = b.time; return false; }
      });
      const lost = horse.initial - horse.alive;
      if (reached == null) out.push(`seed ${seed}: the riders never reached him`);
      else if (fell == null || fell - reached > 5) out.push(`seed ${seed}: he ${fell == null ? 'survived' : `lasted ${(fell - reached).toFixed(1)} s`}`);
      if (lost < 1 || lost > 5) out.push(`seed ${seed}: ${lost} riders lost`);
    }
    return out;
  });

  await check('a side with only mages standing has lost, and they run', () => {
    const b = lines(9);
    for (const r of b.regs) if (r.side === 1 && !r.T.mage) for (const s of r.soldiers) b.kill(s);
    run(b, 2);
    const out = [];
    if (b.winner !== 0) out.push(`the winner is ${b.winner}, not side 0`);
    for (const r of b.regs) if (r.side === 1 && r.T.mage && !r.gone && !r.routing) out.push(`${r.name} still stands`);
    return out;
  });

  await check('no spell hits through a standing wall', () => {
    const b = scratch(4);
    buildFort(b.walls, 1, 0, -60, 26, { material: 'wood', sides: 8, gateAngle: Math.PI });
    const inside = add(b, 1, 'spear', 0, -42, 40);   // just within the south wall
    b.setHold([inside], true);
    const [m] = b.addMages(0, 1, { at: { x: 0, z: 10 }, angle: Math.PI });
    for (let i = 0; i < 40; i++) b.step(0.05);
    const wall = b.walls.pieces.reduce((best, p) => (p.z > best.z ? p : best), b.walls.pieces[0]);
    const before = inside.soldiers.map(s => s.hp);
    b.burst({ kind: 'fireball', x1: wall.x, z1: wall.z + 1.8, S: b.spellOf(m, 'fireball'), side: 0, from: m });
    const hurt = inside.soldiers.filter((s, i) => s.hp < before[i] && s.z < wall.z - 0.5).length;
    return hurt ? [`a Fireball outside the palisade hurt ${hurt} men inside it`] : [];
  });

  await check('no hand casts in the live game; the sandbox’s hands cast no faster than a player (120 s)', () => {
    const out = [], live = lines(11, 3), hands = lines(11, 3);
    hands.magic = { ...S.MAGIC_SET.A, general: true, blueHand: true };
    unwatched(live, { limit: 120 }).run(1e9);
    unwatched(hands, { limit: 120 }).run(1e9);
    for (const side of [0, 1]) {
      if (live.magicTally().orders[side]) out.push(`side ${side}: ${live.magicTally().orders[side]} cast orders with the live setting`);
      const n = hands.magicTally().orders[side];
      if (n > Math.min(120, hands.time) / S.AUTO.hand + 1) out.push(`side ${side}: ${n} orders of the hand in ${Math.round(hands.time)} s`);
      if (!n) out.push(`side ${side}: the sandbox's hand gave no order at all`);
    }
    if (live.magicTally().log.some(c => c.by !== 'self')) out.push('a cast that was not by himself in the live setting');
    return out;
  });

  await check('the “Left alone” pane gets no cast', () => {
    if (!window.sandbox?.probeCast) return null;   // (only the sandbox's Magic mode has the panes)
    const n = window.sandbox.probeCast(), out = [];
    if (!n.left) out.push('the cast by hand did not happen on the left');
    if (n.right) out.push(`${n.right} casts by hand reached the Left alone pane`);
    return out;
  });

  // (the creator, 2026-11-29: Terror and Dread must plainly decide the part of the line they fall on)
  await check('Terror staggers a fresh regiment and breaks a shaken one; a second only adds time; Dread breaks a unit in a fight', () => {
    const out = [], against = () => {
      const b = scratch(8), e = add(b, 1, 'spear', 0, -40, 60);
      e.hold = true;
      add(b, 0, 'spear', 0, 90, 30).hold = true;
      const [m] = b.addMages(0, 1, { spells: ['terror'], at: { x: 0, z: 20 }, angle: Math.PI });
      m.fireAtWill = false;
      b.step(0.001);
      return { b, e, m };
    };
    const A = against(), top = A.b.moraleTop(A.e), z0 = A.e.cz;
    A.b.castSpell([A.m], 'terror', A.e);
    run(A.b, 4);
    if (A.e.routing) out.push('one Terror routed a fresh regiment');
    if (!(A.e.morale < 0.5 * top)) out.push(`one Terror left ${Math.round(100 * A.e.morale / top)}% of its nerve`);
    if (!A.b.hex(A.e, 'cower')) out.push('it does not cower');
    run(A.b, 0.5);
    if (!(A.e.cz < z0 - 0.8)) out.push('its men did not fall back');
    const was = A.e.morale;
    A.m.cd = {}; A.m.mana = A.m.manaMax;
    A.b.castSpell([A.m], 'terror', A.e);
    run(A.b, 4);
    if (A.e.morale < was - 0.3 * top) out.push('a second Terror took a second bite');
    run(A.b, 14);
    if (A.e.routing) out.push('one Terror routed a fresh regiment standing clear of any fight');
    const B = against();
    B.e.morale = 0.5 * B.b.moraleTop(B.e);
    B.b.castSpell([B.m], 'terror', B.e);
    run(B.b, 4);
    if (!B.e.routing) out.push('a shaken regiment stood through Terror');
    // Dread on one of two lines locked in a fight, against the same fight without it
    const fight = cast => {
      const b = scratch(12), ours = add(b, 0, 'spear', 0, 8, 60), theirs = add(b, 1, 'spear', 0, -8, 60);
      const [m] = b.addMages(0, 1, { spells: ['dread'], at: { x: 0, z: 40 }, angle: Math.PI });
      m.fireAtWill = false;
      b.step(0.001);
      b.orderAttack([ours], theirs);
      b.orderAttack([theirs], ours);
      run(b, 12);
      if (cast) b.castSpell([m], 'dread', theirs);
      let broke = null;
      run(b, 25, t => { if (broke == null && theirs.routing) broke = t; return broke == null; });
      return broke;
    };
    const with_ = fight(true), without = fight(false);
    if (with_ == null || with_ > 16) out.push(`a Dreaded regiment in a fight ${with_ == null ? 'did not break' : `broke only after ${with_.toFixed(0)} s`}`);
    if (without != null && with_ != null && without < with_ + 5) out.push(`it broke after ${with_.toFixed(0)} s with Dread and ${without.toFixed(0)} s without`);
    return out;
  });

  await check('Raise can be cast by hand within two minutes of an ordinary fight, with the cleric left to himself', () => {
    const army = [['spear', -60, 22, 50], ['maa', -30, 22, 40], ['sword', 0, 22, 50], ['maa', 30, 22, 40], ['spear', 60, 22, 50]];
    const b = scratch(7);
    for (const side of [0, 1]) { for (const [k, x, z, n] of army) add(b, side, k, x, side ? -z : z, n); b.addMages(side, 3, { school: side ? 'mage' : 'cleric' }); }
    b.step(0.001);
    const clerics = b.regs.filter(r => r.side === 0 && r.T.mage);
    let when = null;
    unwatchedFor(b, 120, () => {
      if (when != null) return;
      for (const m of clerics) if (!m.gone && !m.casting && !b.castWhy(m, 'raise')) {
        const o = b.regs.find(o => o.side === 0 && !o.T.lone && !o.gone && !o.routing && Math.hypot(o.cx - m.cx, o.cz - m.cz) <= 50 && b.raisable(o, b.spellOf(m, 'raise')).length);
        if (o && b.castSpell([m], 'raise', o)) { when = b.time; return; }
      }
    });
    const out = [];
    if (when == null) out.push('no cleric could cast Raise in two minutes');
    if (b.spellOf(null, 'raise').mana > 60) out.push(`Raise costs ${b.spellOf(null, 'raise').mana}`);
    return out;
  });

  await check('left alone, a small spell never takes the bar below what the dearest costs, unless it saves a regiment', () => {
    const out = [], b = lines(19, 0), [c] = b.addMages(0, 1, { school: 'cleric', at: { x: 0, z: 40 }, angle: Math.PI });
    c.soldiers[0].hp = 1e9;
    unwatchedFor(b, 130);
    for (const x of b.magicTally().log) if (x.id === c.id && !x.saving && x.key !== 'raise' && b.spellOf(c, x.key).base <= S.AUTO.small && x.had - b.spellOf(c, x.key).mana < 60 - 1e-6) out.push(`${x.key} left ${Math.round(x.had - b.spellOf(c, x.key).mana)} mana`);
    return out;
  });

  await check('on a wall every cast of a click goes there (five Earthquakes bring a stone stretch down); on open ground a group spreads', () => {
    const out = [], b = scratch(9);
    add(b, 1, 'spear', 0, -150, 20).hold = true;
    const made = b.walls.placeLine(-20, -30, 20, -30, 1, 'stone', { ready: true });
    if (!made.ok) return ['could not lay a wall'];
    const mages = b.addMages(0, 5, { spells: ['earthquake', 'fireball'], at: { x: 0, z: 20 }, angle: Math.PI });
    for (const m of mages) m.fireAtWill = false;
    b.step(0.001);
    const P = made.pieces[Math.floor(made.pieces.length / 2)], at = { x: (P.a.x + P.b.x) / 2, z: (P.a.z + P.b.z) / 2, snap: P };
    const began = b.castSpell(mages, 'earthquake', at);
    run(b, 10);
    if (began !== 5) out.push(`${began} of five began`);
    if (P.state !== 'broken') out.push(`the stretch stands with ${Math.round(P.hp)} of ${Math.round(P.maxHp)}`);
    const o = scratch(9), foes = add(o, 1, 'spear', 0, -30, 80), wiz = o.addMages(0, 3, { spells: ['fireball'], at: { x: 0, z: 36 }, angle: Math.PI });
    foes.hold = true;
    o.step(0.001);
    o.castSpell(wiz, 'fireball', { x: foes.cx, z: foes.cz });
    const spots = new Set(wiz.filter(m => m.casting).map(m => `${Math.round(m.casting.target.x)},${Math.round(m.casting.target.z)}`));
    if (spots.size < 2) out.push('three fireballs on open ground did not spread');
    return out;
  });

  await check('the practice ground: they stand, do not shoot, and do not run however frightened', () => {
    const b = scratch(4), mine = add(b, 0, 'spear', 0, 10, 40), e = add(b, 1, 'spear', 0, -30, 60);
    for (const r of [mine, e]) { b.setHold([r], true); b.setFireAtWill([r], false); }
    e.steadfast = true;
    b.endless = true;
    const [m] = b.addMages(0, 1, { spells: ['terror', 'dread'], at: { x: 0, z: 26 }, angle: Math.PI });
    m.fireAtWill = false;
    b.step(0.001);
    const z0 = e.z;
    for (let i = 0; i < 4; i++) { b.castSpell([m], i % 2 ? 'dread' : 'terror', e); run(b, 9); }
    const out = [];
    if (e.routing || Math.abs(e.z - z0) > 3) out.push(e.routing ? 'they ran' : `they moved ${Math.round(Math.abs(e.z - z0))} m`);
    if (m.mana < m.manaMax - 1e-6) out.push('endless mana ran down');
    return out;
  });

  await check('one spell’s own strength changes that spell and no other; with none set, nothing changes', async () => {
    const S = await import('./spells.js'), out = [], each = { fireball: 0.5, bolt: 2 };
    for (const k of Object.keys(S.SPELLS)) {
      const live = S.spellNumbers(S.MAGIC_SET.live, k), none = S.spellNumbers({ ...S.MAGIC_SET.live, each: {} }, k), mine = S.spellNumbers({ ...S.MAGIC_SET.live, each }, k);
      if (JSON.stringify(none) !== JSON.stringify(live)) out.push(`${k}: changed with nothing set`);
      if (!(k in each) && JSON.stringify(mine) !== JSON.stringify(live)) out.push(`${k}: changed by another spell’s strength`);
    }
    for (const [k, f] of Object.entries(each)) {
      const live = S.spellNumbers(S.MAGIC_SET.live, k), mine = S.spellNumbers({ ...S.MAGIC_SET.live, each }, k);
      if (Math.abs(mine.dmg - live.dmg * f) > 1e-9) out.push(`${k}: ${mine.dmg} damage at ×${f}, from ${live.dmg}`);
    }
    return out;
  });

  await check('the practice ground’s read-out counts what a cast really did: the dead, the wall, the nerve', async () => {
    const R = await import('./sandbox-meter.js'), out = [];
    for (const k of ['fireball', 'storm', 'wither', 'terror', 'earthquake']) {
      const b = scratch(4), e = add(b, 1, 'spear', 0, -30, 60), list = [];
      add(b, 0, 'spear', 0, 90, 20).hold = true;
      e.hold = true;
      e.fireAtWill = false;
      e.steadfast = true;
      b.endless = true;
      b.walls.placeLine(-12, -38, 12, -38, 1, 'stone', { ready: true });
      const [m] = b.addMages(0, 1, { spells: [k], at: { x: 0, z: 20 }, angle: Math.PI });
      m.fireAtWill = false;
      R.meter(b, list);
      b.step(0.05);
      const walls = () => b.walls.pieces.reduce((n, p) => n + p.hp, 0), hp = walls(), alive = e.alive;
      b.castSpell([m], k, k === 'wither' || k === 'terror' ? e : { x: e.cx, z: e.cz });
      run(b, 30);
      const c = list[0];
      if (!c || c.key !== k) { out.push(`${k}: no line`); continue; }
      if (c.dead.size !== alive - e.alive) out.push(`${k}: says ${c.dead.size} killed, ${alive - e.alive} died`);
      if (Math.abs(c.wall - (hp - walls())) > 1) out.push(`${k}: says ${Math.round(c.wall)} wall damage, the walls lost ${Math.round(hp - walls())}`);
      if (!c.men.size) out.push(`${k}: caught nobody`);
      if (!(c.nerve > 0)) out.push(`${k}: no nerve taken`);
      if (!/caught \d+ · killed \d+ · hurt \d+ · damage \d+ · nerve −?\d+ · wall \d+/.test(R.castWords(c).did)) out.push(`${k}: “${R.castWords(c).did}”`);
    }
    return out;
  });

  await check('the practice ground’s red side stands, marches across or charges, as chosen', () => {
    const f = window.game?.FIGHTS?.find(x => x.practice);
    if (!f) return null;   // (only the sandbox's Magic mode has it)
    const out = [];
    for (const [redDo, redKind, redN] of [['stand', 'mixed', '3'], ['march', 'knight', '2'], ['charge', 'archer', '1'], ['charge', 'giant', '3']]) {
      const b = scratch(6), o = { mana: 'endless', redDo, redKind, redN };
      add(b, 0, 'spear', -20, 6, 60);
      f.setUp(b, o);
      f.after(b, o);
      const red = b.regs.filter(r => r.side === 1), from = red.map(r => ({ x: r.x, z: r.z }));
      let moved = 0, met = false;
      b.step(0.001);
      const was = red.map(r => ({ x: r.cx, z: r.cz }));
      for (let t = 0; t < 30; t++) {
        f.tick(b, o);
        run(b, 1);
        moved = Math.max(moved, ...red.map((r, i) => Math.hypot(r.cx - was[i].x, r.cz - was[i].z)));
        met ||= red.some(r => r.engaged > 0);
      }
      const what = `${redDo} ${redKind} ×${redN}`;
      if (red.length !== +redN) out.push(`${what}: ${from.length} stood up`);
      if (redKind !== 'mixed' && red.some(r => r.T.key !== redKind)) out.push(`${what}: the wrong kind`);
      if (redDo === 'stand' && moved > 3) out.push(`${what}: moved ${Math.round(moved)} m`);
      if (redDo === 'march' && (moved < 15 || met)) out.push(`${what}: moved ${Math.round(moved)} m${met ? ', and came to blows' : ''}`);
      if (redDo === 'charge' && !met) out.push(`${what}: never came to blows`);
    }
    return out;
  });

  await check('a mage’s bolt is an arrow: plate turns most, cloth fewer (200 bolts each)', () => {
    const out = [];
    for (const [armour, want] of [['none', 0.61], ['plate', 0.26]]) {
      const b = scratch(21), e = b.addRegiment(1, 'archer', 0, -40, 0, { count: 40, armour, shield: false });
      e.hold = true;
      e.fireAtWill = false;
      const [m] = b.addMages(0, 1, { at: { x: 0, z: 20 }, angle: Math.PI });
      m.fireAtWill = false;
      for (let i = 0; i < 20; i++) b.step(0.05);
      let wounds = 0, landed = 0;
      for (let i = 0; i < 200; i++) {
        b.looseBolt(m.soldiers[0], e);
        const bolt = b.missiles.pop();
        // (flown straight onto a man, so what is measured is the wounding)
        const man = e.soldiers.find(s => s.alive);
        bolt.x1 = man.x; bolt.z1 = man.z; bolt.t = bolt.T;
        b.missiles.push(bolt);
        const before = man.hp;
        b.buildGrid();
        b.updateMissiles(0);
        landed++;
        if (man.hp < before) wounds++;
        man.hp = e.T.hp;
      }
      const share = wounds / landed;
      if (Math.abs(share - want) > 0.1) out.push(`${armour}: ${share.toFixed(2)} of bolts wounded, not about ${want}`);
    }
    return out;
  });

  await check('the bolt bar: ten mages on 80 spearmen for 60 s kill 15 to 40', () => {
    // (unshielded, as the spec's arithmetic takes them; shields, from the front, turn nearly half. All ten at 70 m)
    const b = scratch(23), e = b.addRegiment(1, 'spear', 0, -40, 0, { count: 80, shield: false });
    e.hold = true;
    const mages = [...Array(10).keys()].flatMap(i => b.addMages(0, 1, { at: { x: (i - 4.5) * 3, z: 30 }, angle: Math.PI, spells: [] }));
    b.step(0.001);
    run(b, 60);
    const dead = e.initial - e.alive;
    return dead < 15 || dead > 40 || mages.some(m => !m.soldiers[0].alive) ? [`${dead} spearmen dead`] : [];
  });

  await check('a group cast: each mage takes his own part, and one who would add nothing keeps his mana', () => {
    const out = [], cast = (k, n) => {
      const aid = S.SPELLS[k].kind === 'aid', b = scratch(300), e = add(b, aid ? 0 : 1, 'spear', 0, aid ? 20 : -30, 80);
      e.hold = true;
      if (aid) add(b, 1, 'spear', 0, -200, 10).hold = true;
      const mages = b.addMages(0, n, { at: { x: 0, z: 36 }, angle: Math.PI, spells: [k] });
      for (const m of mages) { m.fireAtWill = false; m.soldiers[0].hp = 1e9; }
      b.step(0.001);
      run(b, 1);
      if (k === 'mend') for (const s of e.soldiers.slice(0, 40)) s.hp = 3;
      const began = b.castSpell(mages, k, b.spellOf(null, k).aim === 'ground' ? { x: e.cx, z: e.cz } : e);
      run(b, 30);
      return { began, dead: e.initial - e.alive, spent: mages.filter(m => m.casts?.[k]).length };
    };
    for (const k of ['firebolt', 'wither', 'rot', 'fireball']) {
      const one = cast(k, 1).dead, three = cast(k, 3).dead, five = cast(k, 5).dead;
      if (!one) { out.push(`one ${k} killed nobody`); continue; }
      if (three < Math.min(3 * one, 60) * 0.85) out.push(`${k}: ${three} dead from three mages against ${one} from one`);
      if (five < Math.min(5 * one, 80) * 0.75) out.push(`${k}: ${five} dead from five mages against ${one} from one`);
    }
    for (const k of ['doom', 'terror', 'shield']) {
      const got = cast(k, 3);
      if (got.began !== 1 || got.spent !== 1) out.push(`${k} on one regiment: ${got.began} began, ${got.spent} spent mana`);
    }
    const mended = cast('mend', 5);   // 40 hurt, 25 a cast
    if (mended.spent !== 2) out.push(`five mages mending 40 hurt men: ${mended.spent} spent mana, not 2`);
    return out;
  });

  await check('raised men add up', () => {
    const b = scratch(6), a = add(b, 0, 'spear', 0, 20, 40), [m] = b.addMages(0, 1, { school: 'cleric', at: { x: 0, z: 36 }, angle: Math.PI });
    add(b, 1, 'spear', 0, -150, 20).hold = true;   // (someone to fight, or the battle is already won and time slows)
    m.fireAtWill = false;
    b.step(0.001);
    for (const s of a.soldiers.slice(0, 10)) b.kill(s);
    const lost = b.losses[0], alive = a.alive;
    if (!b.castSpell([m], 'raise', a)) return ['the mage would not cast it'];
    run(b, 5);
    const out = [], living = a.soldiers.filter(s => s.alive && !s.gone && !s.captain).length, n = b.magicTally().raised[0];
    if (!n) out.push('nobody stood up');
    if (a.alive !== living) out.push(`says ${a.alive} alive, has ${living} standing`);
    if (a.alive !== alive + n) out.push(`${alive} alive and ${n} raised make ${a.alive}`);
    if (b.losses[0] !== lost - n) out.push(`losses went from ${lost} to ${b.losses[0]} for ${n} raised`);
    return out;
  });

  // ---- the spell trees (specs/V3_5_SPELL_TREES.md, the battle half) ----

  await check('the trees: every spell has a row, a place and one plain table; every form gives sound numbers', () => {
    const out = [], tree = Object.values(S.TREES).flatMap(t => Object.values(t).flat());
    for (const k of tree) {
      const R = S.SPELLS[k];
      if (!R?.kind || !R.aim || !R.fx?.length || !R.wide) { out.push(`${k} has no full row`); continue; }
      if (!S.placeOf(k)) out.push(`${k} has no place`);
      if (S.PLAIN.protect.includes(k) + S.PLAIN.attack.includes(k) !== 1) out.push(`${k} is not in exactly one plain table`);
      if ((R.kind === 'aid') !== S.PLAIN.protect.includes(k)) out.push(`${k} is ${R.kind} in the wrong table`);
    }
    if (!S.FEAR_THIRD && S.placeOf('despair')) out.push('Despair can be learned while it is off');
    for (const k of S.SPELL_KEYS) for (const f of S.SPELLS[k].fx) if (!(f in S.SPELLS[k])) out.push(`${k} scales ${f}, which it has not`);
    for (const k of S.SPELL_KEYS) for (const form of Object.keys(S.FORMS)) for (const power of [0.5, 2]) {
      const N = S.spellNumbers({ power, bolt: 1, cool: 1, form }, k);
      for (const [f, v] of Object.entries(N)) if (typeof v === 'number' && !Number.isFinite(v)) out.push(`${k} ${form}: ${f} is ${v}`);
      if (N.mana > 100) out.push(`${k} ${form} costs more than the bar`);
      for (const f of N.muls || []) if (N[f] < 0.2 || N[f] > 3) out.push(`${k} ${form}: ${f} = ${N[f]}`);
    }
    return out;
  });

  await check('every spell of the trees can be cast and runs its course', () => {
    const out = [];
    for (const k of S.SPELL_KEYS) {
      const b = lines(31, 0), [m] = b.addMages(0, 1, { spells: [k], at: { x: 0, z: 40 }, angle: Math.PI });
      m.fireAtWill = false;
      b.step(0.001);
      for (const r of b.regs) if (!r.T.lone) b.orderAttack([r], b.regs.find(o => o.side !== r.side && !o.T.lone && Math.sign(o.cx) === Math.sign(r.cx)));
      run(b, 22);
      const mine = b.regs.find(r => r.side === 0 && !r.T.lone), theirs = b.regs.find(r => r.side === 1 && !r.T.lone), N = b.spellOf(m, k);
      if (k === 'raise') for (const s of mine.soldiers.filter(s => s.alive).slice(0, 8)) b.kill(s);
      const target = N.aim === 'ours' ? mine : N.aim === 'enemy' ? theirs : { x: theirs.cx, z: theirs.cz };
      if (!b.castSpell([m], k, target)) { out.push(`${k} would not be cast`); continue; }
      run(b, 16);
      if (!b.magicTally().log.some(c => c.key === k)) out.push(`${k} never left him`);
    }
    return out;
  });

  await check('left alone with whole trees: mana full, no aid from a wizard or sorcerer, his own men seldom caught', () => {
    const out = [], b = scratch(23);
    // lines in plate that are at it for the whole two minutes (a smaller fight is over before a second spell)
    for (const side of [0, 1]) for (const x of [-26, 0, 26]) b.addRegiment(side, 'spear', x, side ? -22 : 22, side ? 0 : Math.PI, { count: 120, armour: 'plate' });
    for (const [i, school] of ['cleric', 'wizard', 'sorcerer'].entries()) {
      b.addMages(0, 1, { school, spells: S.schoolSpells(school), at: { x: (i - 1) * 14, z: 40 }, angle: Math.PI });
      b.addMages(1, 1, { school, spells: S.schoolSpells(school), at: { x: (i - 1) * 14, z: -40 }, angle: 0 });
    }
    b.step(0.001);
    for (const m of b.regs) if (m.T.mage) m.soldiers[0].hp = 1e9;   // (it is their casting that is looked at)
    unwatchedFor(b, 120);
    const T = b.magicTally();
    for (const c of T.log) {
      const m = b.regs[c.id];
      if (!c.saving && c.had < S.AUTO.full * c.max - 1e-6) out.push(`${c.key} begun with ${Math.round(c.had)} mana`);
      if (m.school !== 'cleric' && S.SPELLS[c.key].kind === 'aid') out.push(`a ${m.school} cast ${c.key}`);
    }
    for (const [side, n] of T.own.entries()) if (n > 25) out.push(`side ${side} lost ${n} of its own to its own spells`);
    if (!T.log.length) out.push('nobody cast anything');
    for (const m of b.regs.filter(r => r.T.mage)) if (!T.log.some(c => c.id === m.id && (S.placeOf(c.key)?.tier || 0) > 1)) out.push(`the ${m.school} of side ${m.side} cast nothing beyond a first spell`);
    return [...new Set(out)];
  });

  await check('left alone he takes his spells in turn, dearest first, and waits for a dear one’s mana', () => {
    const out = [], stand = spells => {
      const b = scratch(27), a = add(b, 0, 'spear', 0, 30, 40), e = add(b, 1, 'spear', 0, -30, 80);
      a.hold = e.hold = true;
      const [m] = b.addMages(0, 1, { school: 'sorcerer', spells, at: { x: 0, z: 40 }, angle: Math.PI });
      m.soldiers[0].hp = 1e9;
      b.step(0.001);
      return { b, m, e };
    };
    const A = stand(['wither', 'rot', 'doom']);
    run(A.b, 220);
    const order = A.b.magicTally().log.map(c => c.key).slice(0, 3).join();
    if (order !== 'doom,rot,wither') out.push(`cast ${order || 'nothing'}, not doom, rot, wither`);
    // a spell at the whole bar: its turn comes, he is at nine tenths, and he holds on rather than take the cheaper one
    const B = stand(['wither', 'storm']);
    B.m.mana = 92;
    B.m.lastCast = { wither: 0 };
    run(B.b, 1.5);
    if (B.b.magicTally().log.length || B.m.casting) out.push('did not wait for the mana of the spell whose turn it was');
    run(B.b, 14);
    const first = B.b.magicTally().log[0]?.key;
    if (first !== 'storm') out.push(`after waiting cast ${first || 'nothing'}, not storm`);
    return out;
  });

  // (the creator, 2026-11-30: "Obviously, we've said that my spell is going to hurt our own men")
  // (a regiment of theirs man for man among one of ours, so any circle on the one is on the other)
  // (the fewer of them are spread through the whole of the others, so any circle holds the two in the same share)
  const among = (ours, theirs) => theirs.soldiers.forEach((s, i) => {
    const every = Math.max(1, Math.floor(ours.soldiers.length / theirs.soldiers.length)), o = ours.soldiers[(i * every) % ours.soldiers.length];
    s.x = s.lx = o.x + 0.6 + 0.2 * Math.floor(i / ours.soldiers.length); s.z = s.lz = o.z + 0.4;
  });

  // A regiment of each side standing in one another, a mage of ours 40 m back, and whom `k` hurts or marks. by 'self':
  // as a mage left alone lets it go, with his own look for our men switched off, so what is tested is the spell itself.
  const mingled = (k, by = 'hand', { form = null, secs = 8 } = {}) => {
    const b = scratch(51), ours = add(b, 0, 'spear', 0, 0, 40), theirs = add(b, 1, 'spear', 0, 0, 40);
    among(ours, theirs);
    const [m] = b.addMages(0, 1, { spells: [k], at: { x: 0, z: 40 }, angle: Math.PI });
    if (form) m.forms = { [k]: form };
    m.fireAtWill = false;
    b.step(0.001);
    for (const r of [ours, theirs]) { r.hold = true; r.fireAtWill = false; r.steadfast = true; for (const s of r.soldiers) s.hp = 1e9; }
    const got = [new Set(), new Set()], hurt = b.hurt.bind(b);
    b.hurt = (man, dmg, who, cause, how) => { if (cause === k && dmg > 0) got[man.reg.side].add(man); return hurt(man, dmg, who, cause, how); };
    if (by === 'self') Object.assign(b, { worthIt: () => true, worthOn: () => true, oursOnLine: () => false });
    const S = b.spellOf(m, k), target = S.aim === 'enemy' ? theirs : { x: theirs.cx, z: theirs.cz, face: Math.PI };
    const began = by === 'self' ? b.startCast(m, k, target, 'self') : b.castSpell([m], k, target);
    run(b, S.wind + secs);
    return { began, ours: got[0].size, theirs: got[1].size, regs: [ours, theirs], b, m };
  };

  await check('a spell that harms an area harms both sides standing in it, cast by hand or by a mage left alone', () => {
    const out = [];
    for (const by of ['hand', 'self']) for (const k of ['firebolt', 'fireball', 'boulder', 'tremor', 'earthquake', 'blizzard', 'storm', 'flamewall', 'chain', 'rot', 'strike']) {
      const got = mingled(k, by);
      if (!got.began) out.push(`${k} (${by}) would not be cast`);
      else if (!got.ours || !got.theirs) out.push(`${k} (${by}) hurt ${got.ours} of ours and ${got.theirs} of theirs`);
    }
    // a Wide form touches whatever stands round its regiment
    const wide = mingled('dread', 'hand', { form: 'wide', secs: 1 });
    if (!wide.b.hex(wide.regs[0], 'dread') || !wide.b.hex(wide.regs[1], 'dread')) out.push('a Wide Dread did not fall on both regiments');
    return out;
  });

  await check('a spell aimed at one regiment strikes only that one', () => {
    const out = [];
    for (const k of ['wither', 'chill', 'doom', 'dread', 'snare', 'blind', 'terror']) {
      // (looked at a moment after it lands: a Snare is soon over)
      const { began, ours, theirs, regs: [a, e], b } = mingled(k, 'hand', { secs: 1 });
      const marked = r => b.already(r, k);
      if (!began) out.push(`${k} would not be cast`);
      else if (ours || marked(a)) out.push(`${k} reached our own regiment (${ours} men hurt)`);
      else if (!theirs && !marked(e)) out.push(`${k} did nothing to theirs`);
    }
    return out;
  });

  await check('left alone, a mage holds what would mostly burn his own, and takes a clear target first', () => {
    const out = [];
    for (const k of ['firebolt', 'fireball', 'boulder', 'tremor', 'blizzard', 'storm', 'earthquake', 'chain', 'rot']) for (const spare of [false, true]) {
      // a few of theirs in among many of ours; the other of theirs, when there is one, stands clear
      const b = scratch(52), ours = add(b, 0, 'spear', 0, 0, 80), mixed = add(b, 1, 'spear', 0, 0, 20), clear = spare ? add(b, 1, 'spear', 55, -12, 40) : null;
      among(ours, mixed);
      const [m] = b.addMages(0, 1, { spells: [k], at: { x: 0, z: 36 }, angle: Math.PI });
      b.step(0.001);
      for (const r of [ours, mixed, clear]) if (r) r.hold = true;
      for (const s of b.soldiers) s.vx = s.vz = 0;   // (all stood still: men set among others would else be walking off to their places)
      b.selfCast(m);
      const c = m.casting, S = b.spellOf(m, k), what = `${k}, ${spare ? 'with another of theirs clear' : 'their only regiment among ours'}`;
      if (!spare) { if (c) out.push(`${what}: began it`); continue; }
      if (!c) { out.push(`${what}: held`); continue; }
      const on = c.target.soldiers ? c.target : null, at = on ? b.middleMan(on) : c.target;
      if (on === mixed || (S.area && b.caught(0, at.x, at.z, S.area).mine) || (on && b.menAtRisk(0, k, on, S).length)) out.push(`${what}: cast onto ours`);
    }
    return out;
  });

  await check('left alone, he looks where a led throw will come down, not only where its man stands', () => {
    const out = [];
    for (const k of ['firebolt', 'boulder']) {
      const b = scratch(54), ours = add(b, 0, 'spear', 0, 20, 80), theirs = add(b, 1, 'spear', 0, -12, 20);
      const [m] = b.addMages(0, 1, { spells: [k], at: { x: 0, z: 50 }, angle: Math.PI });
      m.fireAtWill = false;
      b.step(0.001);
      // (theirs are marching so fast that a throw led onto them comes down in the middle of ours)
      const man = b.middleMan(theirs), v = (ours.cz - man.z) / b.flightSecs(b.spellOf(m, k), m, man);
      for (const s of theirs.soldiers) { s.vx = 0; s.vz = v; }
      b.startCast(m, k, theirs, 'self');
      b.release(m);
      if (b.missiles.length) out.push(`${k} was let go to come down on ours`);
    }
    return out;
  });

  await check('left alone, he casts into a fight where the enemy loses clearly more than his own', () => {
    const out = [];
    for (const k of ['firebolt', 'fireball', 'boulder', 'tremor', 'chain']) {
      // a few of ours in among many of theirs, and nothing else to cast at
      const b = scratch(55), theirs = add(b, 1, 'spear', 0, 0, 80), ours = add(b, 0, 'spear', 0, 0, 16);
      among(theirs, ours);
      const [m] = b.addMages(0, 1, { spells: [k], at: { x: 0, z: 36 }, angle: Math.PI });
      b.step(0.001);
      for (const r of [ours, theirs]) r.hold = true;
      for (const s of b.soldiers) s.vx = s.vz = 0;
      b.selfCast(m);
      if (!m.casting) { out.push(`${k}: held`); continue; }
      b.release(m);
      if (!m.casts?.[k]) out.push(`${k}: kept it at the last (${m.note?.text})`);
    }
    return out;
  });

  // (the creator, 2026-11-30: "let's say 50% damage to our units")
  await check('his own side takes half of what a spell does to the enemy: damage, nerve and the states it leaves', () => {
    const out = [];
    for (const k of ['firebolt', 'fireball', 'boulder', 'tremor', 'earthquake', 'blizzard', 'storm', 'flamewall', 'chain']) {
      const b = scratch(51), ours = add(b, 0, 'spear', 0, 0, 40), theirs = add(b, 1, 'spear', 0, 0, 40);
      among(ours, theirs);
      const [m] = b.addMages(0, 1, { spells: [k], at: { x: 0, z: 40 }, angle: Math.PI });
      m.fireAtWill = false;
      b.step(0.001);
      for (const r of [ours, theirs]) { r.hold = true; r.fireAtWill = false; r.steadfast = true; for (const s of r.soldiers) s.hp = 1e9; }
      const harm = [[], []], nerve = [[], []], hurt = b.hurt.bind(b), daunt = b.daunt.bind(b);
      b.rolled = (man, dmg) => dmg;   // (the figure itself, without the luck of the stroke)
      b.hurt = (man, dmg, who, cause, how) => { if (cause === k && dmg > 0) harm[man.reg.side].push(dmg); return hurt(man, dmg, who, cause, how); };
      b.daunt = (r, by) => { if (by > 0) nerve[r.side].push(by); return daunt(r, by); };
      const S = b.spellOf(m, k);
      b.castSpell([m], k, S.aim === 'enemy' ? theirs : { x: theirs.cx, z: theirs.cz, face: Math.PI });
      run(b, S.wind + 8);
      const most = a => Math.max(0, ...a);
      // (a Chain weakens leap by leap, so its own hits are held to half its first)
      if (k === 'chain') { if (!harm[0].length || most(harm[0]) > S.dmg / 2 + 1e-9) out.push(`chain: ${most(harm[0])} to ours at most, of ${S.dmg}`); }
      else if (!(Math.abs(most(harm[0]) - most(harm[1]) / 2) < 1e-9) || !most(harm[0])) out.push(`${k}: ${most(harm[0])} to ours, ${most(harm[1])} to theirs`);
      if (!(Math.abs(most(nerve[0]) - most(nerve[1]) / 2) < 1e-9)) out.push(`${k}: nerve ${most(nerve[0])} from ours, ${most(nerve[1])} from theirs`);
    }
    // what it leaves behind: a Wide Dread on both
    const { b, regs: [ours, theirs] } = mingled('dread', 'hand', { form: 'wide', secs: 1 });
    const a = b.hex(ours, 'dread'), e = b.hex(theirs, 'dread');
    if (!a || !e || Math.abs(a.drain - e.drain / 2) > 1e-9 || Math.abs((1 - a.slow) - (1 - e.slow) / 2) > 1e-9) out.push(`Dread: ours ${JSON.stringify(a)}, theirs ${JSON.stringify(e)}`);
    return out;
  });

  // (the creator, 2026-11-30: "Mages should have 25% more range than they currently do")
  await check('every spell, and the bolt, reaches a quarter further than it did', () => {
    const was = { bolt: 80, firebolt: 100, fireball: 90, shield: 60, mend: 60, terror: 80, raise: 50, wither: 80, renew: 60, spellward: 60, sanctuary: 60, vigour: 60, zeal: 60, hallowed: 60, flamewall: 80, chill: 85, icewall: 70,
      blizzard: 80, boulder: 90, tremor: 70, earthquake: 70, strike: 130, chain: 100, storm: 100, rot: 80, doom: 80, dread: 80, despair: 70, snare: 80, blind: 80, madness: 70 };
    const out = [], b = scratch(), [m] = b.addMages(0, 1);
    for (const k of ['bolt', ...S.SPELL_KEYS]) {
      const now = S.spellNumbers(S.MAGIC_SET.live, k).range;
      if (!(Math.abs(now - was[k] * 1.25) <= 0.5)) out.push(`${k}: ${now} m, from ${was[k]}`);
    }
    if (m.T.range !== 100) out.push(`the mage's bolt carries ${m.T.range} m`);
    return out;
  });

  // (the creator, 2026-11-30: toward the back, "but only slightly ... make sure its AoE is like full effect")
  await check('with his own close, a burst on a regiment leans back from them and still catches as many of it', () => {
    const out = [];
    let leant = 0;
    for (const k of ['firebolt', 'fireball', 'boulder', 'tremor']) for (const close of [true, false]) {
      // theirs deep, facing us; ours pressed on their front, or far off
      const b = scratch(56), theirs = add(b, 1, 'spear', 0, -6, 120), ours = add(b, 0, 'spear', 0, close ? -5 : 30, 60);
      const [m] = b.addMages(0, 1, { spells: [k], at: { x: 0, z: 50 }, angle: Math.PI });
      m.fireAtWill = false;
      b.step(0.001);
      for (const r of [ours, theirs]) r.hold = true;
      for (const s of b.soldiers) s.vx = s.vz = 0;   // (all stood still, so the circle is where it looks)
      const R = b.spellOf(m, k), at = { x: theirs.cx, z: theirs.cz }, p = b.leanAway(0, theirs, at, R, k === 'boulder' ? R.push : R.area);
      const inside = (reg, q) => reg.soldiers.filter(s => s.alive && Math.hypot(s.x - q.x, s.z - q.z) <= R.area).length;
      const by = Math.hypot(p.x - at.x, p.z - at.z), what = `${k}, ours ${close ? 'close' : 'far off'}`;
      if (!close) { if (by) out.push(`${what}: moved ${by.toFixed(1)} m`); continue; }
      if (by > Math.min(R.area / 2, S.OWN.lean) + 1e-6) out.push(`${what}: moved ${by.toFixed(1)} m`);
      if (inside(theirs, p) < inside(theirs, at)) out.push(`${what}: catches ${inside(theirs, p)} of them, ${inside(theirs, at)} at the middle`);
      if (!by) continue;
      leant++;
      if (!(p.z < at.z)) out.push(`${what}: leant toward ours`);
      if (!(inside(ours, p) < inside(ours, at) || k === 'boulder')) out.push(`${what}: spares none of ours`);
      // cast by hand on the regiment it comes down there; put on open ground, where it was put
      for (const onUnit of [true, false]) {
        if (k !== 'firebolt' && k !== 'boulder') {
          let fell = null;
          const ground = b.groundSpell.bind(b), thrown = b.throwMissile.bind(b);
          b.groundSpell = (r, spot, W) => { fell = spot; return ground(r, spot, W); };
          b.throwMissile = (r, kind, x, z, ...rest) => { if (kind === k) fell = { x, z }; return thrown(r, kind, x, z, ...rest); };
          m.cd = {}; m.mana = m.manaMax;
          b.startCast(m, k, onUnit ? { x: at.x, z: at.z, snap: theirs } : { x: at.x, z: at.z }, 'hand');
          b.release(m);
          const want = onUnit ? p : at;
          if (!fell || Math.hypot(fell.x - want.x, fell.z - want.z) > 0.2) out.push(`${what}, put on ${onUnit ? 'them' : 'the ground'}: came down ${fell ? Math.hypot(fell.x - want.x, fell.z - want.z).toFixed(1) : '?'} m from where it should`);
          b.groundSpell = ground; b.throwMissile = thrown;
        }
      }
    }
    if (leant < 2) out.push(`only ${leant} of four spells leant at all`);
    return out;
  });

  await check('with the lines locked, mages left alone still cast area spells, at small cost to their own (20 fights)', () => {
    const out = [], AREA = new Set(['firebolt', 'fireball', 'boulder', 'tremor', 'blizzard', 'storm', 'earthquake', 'chain']);
    let both = 0, lost = 0, worst = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const b = scratch(seed), lines = [[], []];
      for (const side of [0, 1]) {
        for (const [key, x, n] of [['spear', -30, 110], ['sword', 0, 100], ['spear', 30, 110]]) lines[side].push(b.addRegiment(side, key, side ? -x : x, side ? -8 : 8, side ? 0 : Math.PI, { count: n, armour: 'plate' }));
        b.addMages(side, 1, { school: 'wizard', spells: ['firebolt', 'fireball'] });
        b.addMages(side, 1, { school: 'wizard', spells: seed % 2 ? ['boulder', 'tremor'] : ['chain', 'storm'] });
      }
      const mages = b.regs.filter(r => r.T.mage);
      for (const m of mages) m.fireAtWill = false;
      b.step(0.001);
      for (const side of [0, 1]) lines[side].forEach((r, i) => b.orderAttack([r], lines[1 - side][2 - i]));
      // (they hold their casting till the lines have been locked a few seconds)
      let met = null, go = false;
      unwatchedFor(b, 200, () => {
        met ??= lines[0].every(r => r.engaged > 5) ? b.time : null;
        if (!go && met != null && b.time >= met + 6) { go = true; for (const m of mages) m.fireAtWill = true; }
      });
      const log = b.magicTally().log;
      if ([0, 1].every(side => log.some(c => c.by === 'self' && AREA.has(c.key) && b.regs[c.id].side === side))) both++;
      for (const n of b.magicTally().own) { lost += n; worst = Math.max(worst, n); }
    }
    if (both < 15) out.push(`both sides cast an area spell in only ${both} of 20 fights`);
    // (7.9 and 21 since the creator had Fireball made a quarter wider, 2026-11-30; it was held to 5 and 20 before)
    if (lost / 40 > 9 || worst > 25) out.push(`a side lost ${(lost / 40).toFixed(1)} of its own to its own spells on average, ${worst} at worst`);
    return out;
  });

  await check('a player’s own order is obeyed: three mages ordered onto a fight that is mostly ours all cast', () => {
    const b = scratch(53), ours = add(b, 0, 'spear', 0, 0, 80), theirs = add(b, 1, 'spear', 0, 0, 20);
    among(ours, theirs);
    const mages = b.addMages(0, 3, { spells: ['tremor'], at: { x: 0, z: 40 }, angle: Math.PI });
    for (const m of mages) m.fireAtWill = false;
    b.step(0.001);
    ours.hold = theirs.hold = true;
    const n = b.castSpell(mages, 'tremor', { x: theirs.cx, z: theirs.cz });
    return n === 3 ? [] : [`${n} of three took the order`];
  });

  await check('mages left alone lose few of their own men to their own spells (20 fights, area spells a side)', () => {
    const out = [], lost = [];
    for (let seed = 1; seed <= 20; seed++) {
      const b = scratch(seed);
      for (const side of [0, 1]) {
        for (const [key, x, z, n] of [['spear', -30, 40, 60], ['sword', 0, 40, 50], ['spear', 30, 40, 60], ['archer', 0, 58, 40], ['cav', 70, 45, 20]]) add(b, side, key, side ? -x : x, side ? -z : z, n);
        const wizard = seed % 2 ? ['fireball', 'chain', 'strike', 'storm', 'blizzard'] : ['firebolt', 'boulder', 'tremor', 'earthquake', 'flamewall'];
        b.addMages(side, 1, { school: 'wizard', spells: wizard });
        b.addMages(side, 1, { school: 'sorcerer', spells: ['wither', 'rot', 'dread'] });
      }
      b.step(0.001);
      unwatched(b, { limit: 300 }).run(1e9);
      lost.push(...b.magicTally().own);
    }
    const all = lost.reduce((n, v) => n + v, 0), worst = Math.max(...lost);
    // (worst: a Rot cast on men far off can still pass to ours when they meet them, twenty men of one regiment)
    if (all / lost.length > 3 || worst > 20) out.push(`a side lost ${(all / lost.length).toFixed(1)} of its own men a fight to its own spells on average, ${worst} at worst`);
    return out;
  });

  await check('one click for many mages: a spell each at most, no line, no burst that would mostly burn ours, no state twice', () => {
    const out = [], b = lines(41, 0), mages = [];
    for (let i = 0; i < 6; i++) {
      const school = ['cleric', 'wizard', 'sorcerer'][i % 3];
      mages.push(...b.addMages(0, 1, { school, spells: S.schoolSpells(school), at: { x: (i - 2.5) * 8, z: 40 }, angle: Math.PI }));
    }
    for (const m of mages) m.fireAtWill = false;
    b.step(0.001);
    const foe = b.regs.find(r => r.side === 1);
    for (const kind of ['strike', 'break', 'aid']) {
      const at = kind === 'aid' ? b.regs.find(r => r.side === 0 && !r.T.lone) : foe, free = mages.filter(m => !m.casting);
      const n = b.castKind(free, kind, at), begun = free.filter(m => m.casting);
      if (n !== begun.length) out.push(`${kind}: said ${n}, ${begun.length} began`);
      for (const m of begun) {
        const k = m.casting.key;
        if (S.SPELLS[k].kind !== kind) out.push(`${kind}: ${k} is ${S.SPELLS[k].kind}`);
        if (S.SPELLS[k].aim === 'line') out.push(`${kind}: chose a line (${k})`);
        if (!S.SPELLS[k].area && begun.filter(o => o.casting.key === k).length > 1) out.push(`${kind}: ${k} twice on one regiment`);
      }
    }
    if (!mages.some(m => m.casting)) out.push('no click began anything');
    return [...new Set(out)];
  });

  await check('fire takes timber and not stone; an Earthquake strikes every piece in its circle', () => {
    const out = [];
    for (const material of ['wood', 'stone']) {
      const b = scratch(9);
      buildFort(b.walls, 1, 0, -50, 26, { material, sides: 8, gateAngle: 0 });
      add(b, 1, 'spear', 0, 150, 20).hold = true;
      const [m] = b.addMages(0, 1, { spells: ['fireball', 'earthquake'], at: { x: 0, z: 26 }, angle: Math.PI });
      m.fireAtWill = false;
      b.step(0.001);
      const P = b.walls.pieces.filter(p => !p.gate && p.a.z + p.b.z > -100).sort((p, q) => Math.abs(p.a.x + p.b.x) - Math.abs(q.a.x + q.b.x))[0];
      const at = { x: (P.a.x + P.b.x) / 2, z: (P.a.z + P.b.z) / 2 }, hp = P.hp;
      b.castSpell([m], 'fireball', at);
      run(b, 28);
      const burnt = hp - P.hp, full = S.FIRE_WOOD.hp * S.FIRE_WOOD.secs;
      if (material === 'wood' && Math.abs(burnt - full) > S.FIRE_WOOD.hp) out.push(`a Fireball cost a palisade piece ${Math.round(burnt)}, not ${full}`);
      if (material === 'stone' && burnt > 0.5) out.push(`a Fireball cost a stone piece ${Math.round(burnt)}`);
      if (material !== 'stone') continue;
      const before = new Map(b.walls.structures().map(w => [w, w.hp])), N = b.spellOf(null, 'earthquake');
      m.mana = m.manaMax;
      b.castSpell([m], 'earthquake', at);
      run(b, 10);
      const hit = [...before].filter(([w, h]) => w.hp < h - 0.5);
      if (!hit.length) out.push('an Earthquake touched nothing');
      for (const [w, h] of hit) if (Math.abs(h - w.hp - N.wallDmg * N.pulses) > 0.5) out.push(`an Earthquake cost a piece ${Math.round(h - w.hp)}, not ${N.wallDmg * N.pulses}`);
      if (!hit.some(([w]) => w === P)) out.push('it missed the piece it was cast on');
    }
    return [...new Set(out)];
  });
}

// ---- what you do with people (specs/V2_4_ACTIONS.md, world/court.js) ----

// What is wrong with the marriages between houses as world w stands.
function tiedHouseProblems(P, R, w) {
  const out = [], great = w.houses.filter(H => H.index && !H.bandit && !H.invader && H.alive !== false).map(H => H.index);
  for (const a of great) for (const b of great) {
    if (a >= b) continue;
    if (P.married(w, a, b) !== P.married(w, b, a)) out.push(`${w.houses[a].short} and ${w.houses[b].short}: married one way only`);
    if (!P.married(w, a, b)) continue;
    const couple = w.people.some(p => p.alive && p.spouse && p.wedAt > 0 && (p.family === a && P.personOf(w, p.spouse)?.bornOf === b || p.family === b && P.personOf(w, p.spouse)?.bornOf === a));
    if (!couple) out.push(`${w.houses[a].short} and ${w.houses[b].short}: a tie with no living couple`);
    if (w.atWar(a, b) && !R.lordsRivals(w, a, b)) out.push(`${w.houses[a].short} and ${w.houses[b].short}: at war while married, unbetrayed`);
  }
  return out;
}

// What is wrong with the wards as world w stands.
function wardProblems(P, C, w) {
  const out = [];
  for (const p of w.people) {
    if (!p.alive || !p.ward) continue;
    const { by, since, at } = p.ward, taken = P.age({ time: since }, p), seat = w.byId[at];
    if (by === p.family) out.push(`${p.name}: a ward of their own side`);
    if (taken === null || taken < C.COURT_T.childFrom - 0.1 || taken >= P.PEOPLE_T.ADULT) out.push(`${p.name}: ${taken?.toFixed(1)} years old when taken`);
    if (!seat || seat.owner !== by) out.push(`${p.name}: lives at ${seat?.name || at}, which their holder does not own`);
    if (p.family !== null && w.atWar(by, p.family)) out.push(`${p.name}: their house is at war with the holder, and they are still a ward`);
  }
  return out;
}
// What is wrong with the feasts as world w stands: one feast's warmth at most, from any one host.
function feastProblems(w) {
  const out = [];
  for (const p of w.people) {
    const of = new Map();
    for (const m of p.marks || []) if (m.kind === 'feast') of.set(m.of, (of.get(m.of) || 0) + 1);
    if ([...of.values()].some(n => n > 1)) out.push(`${p.name} holds two feasts' warmth for one host`);
  }
  return out;
}
async function courtChecks(w) {
  group = 'Court';
  const C = await import('./world/court.js'), P = await import('./world/people.js'), T = await import('./world/ties.js'), O = await import('./world/opinion.js');
  await check('nobody holds the warmth of two feasts from one host', () => sample(feastProblems(w)));
  await check('every ward is a child of another side, 4 to 15 when taken, living at a seat their holder owns, with no war between the two', () => sample(wardProblems(P, C, w)));
  await check('a ward holds nobody back but costs: the keeper may put to death the child of a house that marches on them, and a keeper who marches is dishonoured', () => familyWorld(async s => {
    const O = await import('./world/opinion.js'), T = await import('./world/ties.js'), out = [];
    const [A, B, C3] = s.houses.filter(H => H.index && !H.bandit && !H.invader), a = A.index, b = B.index;
    s.time = 5000;
    const L = P.lordOf(s, a), K = P.lordOf(s, b), other = P.lordOf(s, C3.index);
    const child = age => {
      const q = P.familyOf(s, a).find(q => q !== L && !P.isHeir(s, q) && q.born !== null && !q.ward) || P.youngKin(s, a, age);
      q.born = P.bornAt(s, age); q.grown = false; q.hold = null; q.spouse = null; q.marks = [];
      return q;
    };
    const war = (i, j) => { s.forced = true; s.declareWar(i, j, true); s.forced = false; };
    const shamed = () => (other.marks || []).some(m => m.of === K.pid && m.text === 'Marched on a family whose child they kept');
    const kid = child(8);
    s.rand = () => 0.5;
    if (!C.startFoster(s, b, kid)) return ['the child was not taken'];
    out.push(...wardProblems(P, C, s));
    s.time += 600; C.tickWards(s);
    const fond = kid.marks.find(m => m.kind === 'ward')?.n;
    if (fond !== Math.min(C.COURT_T.fosterMax, 10 * C.COURT_T.fosterGrow)) out.push(`fondness ${fond} after ten minutes`);
    O.stale(s);
    if (!O.opinionOf(s, L, K).why.some(([n, t]) => n === C.COURT_T.fosterParent && /at .* court/.test(t))) out.push('the parent has no line');
    if (T.holdsOff(s, a, b) && !T.lordsFriends(s, a, b) && !T.lordsBlood(s, a, b)) out.push('the child\'s house is held off by the ward');
    A.trait = 'builder';
    if (!T.sparesChild(s, a, b)) out.push('a builder would risk its child');
    s.time += P.PEOPLE_T.CHILDHOOD; C.tickWards(s);
    if (kid.ward) out.push('a grown ward did not go home');
    if (!kid.marks.some(m => m.kind === 'ward' && m.n === C.COURT_T.fosterLasting && m.fade === Infinity)) out.push('the fondness was not kept');
    // (the family marches on the keeper: the keeper's nature decides, and nobody thinks the less of either choice)
    for (const [trait, dies] of [['hothead', true], ['builder', false]]) {
      B.trait = trait;
      const q = child(8);
      if (!C.startFoster(s, b, q)) { out.push('the child was not taken'); continue; }
      war(a, b);
      if (q.alive === dies || q.ward) out.push(`a ${trait} keeper: alive ${q.alive}, still a ward ${!!q.ward}`);
      if (shamed()) out.push(`a ${trait} keeper was thought the less of`);
      s.makePeace(a, b);
    }
    // (the keeper marches on the family: home at once, and every other lord thinks the less of the keeper)
    const two = child(8);
    L.marks = [];
    C.startFoster(s, b, two);
    war(b, a);
    if (two.ward || !two.alive) out.push('the holder\'s war left the child there, or killed it');
    if (!L.marks.some(m => m.of === K.pid && m.kind === 'harm')) out.push('the holder\'s war was not held against them');
    if (!shamed()) out.push('no other lord thinks the less of the keeper');
    s.makePeace(a, b);
    const three = child(6);
    if (C.startFoster(s, b, three)) {
      L.marks = [];
      three.alive = false; C.tickWards(s);
      if (!L.marks.some(m => m.of === K.pid && m.kind === 'harm' && m.fade === Infinity)) out.push('a ward\'s death was not held for good');
    }
    // (a seat that changes hands: home free)
    const four = child(7);
    L.marks = [];
    if (C.startFoster(s, b, four)) {
      s.byId[four.ward.at].owner = a; C.tickWards(s);
      if (four.ward || L.marks.some(m => m.kind === 'harm')) out.push('a fallen seat did not send the child home free');
    }
    return out;
  }));
  await check('no house\'s court spends below its reserve or draws on the world\'s dice', () => familyWorld(async (s, F) => {
    const A = await import('./world/arriere.js'), out = [];
    s.time = 9000;
    s.rand = () => { out.push('a court decision drew w.rand()'); return 0.5; };
    for (const H of s.houses) {
      if (!H.index || H.bandit || H.invader) continue;
      H.ai = { stance: 'build', courtAt: 0 };
      const ask = C.askable(s, H.index), plan = C.feastPlan(s, H.index, ask), seat = C.feastSeat(s, H.index);
      if (seat?.eco?.stock) seat.eco.stock.food = 900;
      H.gold = plan.cost.gold + A.banCost(s, H) - 1;
      const before = H.gold;
      C.thinkCourt(s, H);
      if (H.gold < Math.min(before, A.banCost(s, H))) out.push(`${H.name} spent below its reserve: ${H.gold} of ${A.banCost(s, H)}`);
    }
    return [...new Set(out)];
  }));
  await check('a save and reload gives back wards, asked or made to be given, feasts, betrayed pairs and sides taken', () => familyWorld(async s => {
    const S = await import('./world/save.js'), out = [];
    const [A, B] = s.houses.filter(H => H.index && !H.bandit && !H.invader), a = A.index, b = B.index;
    s.time = 5000;
    const kid = P.familyOf(s, a).find(q => q !== P.lordOf(s, a) && q.born !== null);
    kid.born = P.bornAt(s, 8); kid.grown = false;
    C.startFoster(s, b, kid);
    C.giveWard(s, b, a);
    s.feasts = { 0: 4000, [a]: 3000 };
    s.betrayed = { [`${a}:${b}`]: true };
    s.backed = { x: 1 };
    const data = JSON.parse(JSON.stringify(S.snapshot(s))), w2 = S.loadGame(data, {});
    for (const k of ['feasts', 'betrayed', 'backed']) if (JSON.stringify(w2[k]) !== JSON.stringify(s[k])) out.push(`${k}: ${JSON.stringify(w2[k])}`);
    const q = P.personOf(w2, kid.pid);
    if (JSON.stringify(q?.ward) !== JSON.stringify(kid.ward)) out.push(`the ward: ${JSON.stringify(q?.ward)}`);
    for (const h of s.people.filter(p => p.ward?.forced)) if (JSON.stringify(P.personOf(w2, h.pid)?.ward) !== JSON.stringify(h.ward)) out.push(`the given ward ${h.name}`);
    return out;
  }));
  await check('a feast of yours waits for a guest beyond your own family at court', () => familyWorld(async s => {
    const out = [];
    s.houses[0].gold = 5000;
    for (const c of s.captains) if (c.side === 0) c.alive = false;
    const P = C.feastPlan(s, 0);
    if (P.guests.length && (!P.familyOnly || P.ok)) out.push(`a feast for family alone is allowed: ${P.guests.map(g => g.name).join(', ')}`);
    return out;
  }));
  await check('your people ride to no feast of a house you are at war with, or that has insulted you', () => familyWorld(async s => {
    const T = await import('./world/ties.js'), out = [];
    const H = s.houses.find(H => H.index && !H.bandit && !H.invader), h = H.index, L = P.lordOf(s, h), me = P.lordOf(s, 0);
    s.time = 5000;
    if (!C.askable(s, h).includes(0)) return ['you are not asked even at peace'];
    s.ties = [{ a: Math.min(L.pid, me.pid), b: Math.max(L.pid, me.pid), kind: 'friend', at: 0, why: 'of old' }];
    O.stale(s);
    T.insult(s, L, me);
    H.ai = { insulted: { on: 0, at: s.time } };
    if (C.askable(s, h).includes(0)) out.push('asked by a house that has just insulted you');
    H.ai = {};
    me.marks = []; s.ties = [];
    s.forced = true; s.declareWar(h, 0, true); s.forced = false;
    if (C.askable(s, h).includes(0)) out.push('asked by a house you are at war with');
    return out;
  }));
  await check('a pressed claim sends wards home both ways, in its one herald, with no broken word', () => familyWorld(async s => {
    const D = await import('./world/diplomacy.js'), out = [];
    const H = s.houses.find(H => H.index && !H.bandit && !H.invader), h = H.index;
    s.time = 5000;
    C.giveWard(s, h, 0);
    C.giveWard(s, 0, h);
    const theirs = s.people.find(p => p.ward?.forced && p.family === h), mine = s.people.find(p => p.ward?.forced && p.family === 0);
    if (!theirs || !mine) return ['the two wards were not given'];
    s.told.length = 0;
    s.crownBid = { at: s.time };
    for (const o of s.houses) if (o.index && s.dip[o.index]) s.dip[o.index].claim = o.index === h ? { stand: 'against' } : { stand: 'backs' };
    s.rand = () => 0.5;
    D.claimLeague(s, true);
    if (!s.coalition?.members.includes(h)) return ['the house did not join the league against the claim'];
    if (theirs.ward || mine.ward) out.push(`still a ward: ${[theirs, mine].filter(p => p.ward).map(p => p.name).join(', ')}`);
    if (s.dip[h].broken) out.push('your word is counted broken');
    const broke = s.people.filter(p => p.marks?.some(m => /broke their word|broke your word/i.test(m.text) || m.kind === 'broke'));
    if (broke.length) out.push(`${broke[0].name} holds a broken word`);
    const said = s.told.filter(m => /Wards go home/.test(m.text || ''));
    if (said.length !== 1) out.push(`${said.length} heralds say the wards go home`);
    return out;
  }));
  await check('every lock has an open way out: one telling, one wait, no broken word, then war; a gift in the wait mends it', () => familyWorld(async s => {
    const D = await import('./world/diplomacy.js'), R = await import('./world/pounce.js'), O = await import('./world/opinion.js'), out = [];
    const H = s.houses.find(H => H.index && !H.bandit && !H.invader), h = H.index, L = P.lordOf(s, h), me = P.lordOf(s, 0);
    s.time = 5000;
    const lockUp = () => {
      s.dip[h].allied = true;
      delete s.dip[h].betrayed;
      s.dip[h].truceUntil = 0;
      s.ties = []; s.houses[h].ai = {};
      L.marks = []; me.marks = [];
      O.markOn(s, L, me, 90, 'An old kindness', 1e7);
      O.stale(s);
      s.told.length = 0;
    };
    lockUp();
    const kinds = C.locksOn(s, h, 0);
    for (const k of ['alliance', 'goodwill']) if (!kinds.includes(k)) out.push(`${k} is not counted a lock: ${kinds.join(', ')}`);
    if (R.mayWarOn(s, H, 0)) out.push('a locked house may march at once');
    if (!R.mayWarOn(s, H, 0, { locked: true })) out.push('a lock cannot even be weighed');
    const done = C.breakWith(s, h, 0);
    if (!done) return [...out, 'the break did not happen'];
    if (C.locksOn(s, h, 0).length) out.push(`still locked after the break: ${C.locksOn(s, h, 0).join(', ')}`);
    if (s.dip[h].allied) out.push('the alliance stands');
    if (s.dip[h].broken || s.people.some(p => p.marks?.some(m => m.kind === 'broke'))) out.push('it counts as a broken word');
    if (s.told.filter(m => /means to be free of you/.test(m.title)).length !== 1) out.push(`${s.told.length} heralds`);
    const others = s.houses.filter(o => o.index && o.index !== h && !o.bandit && !o.invader).map(o => P.lordOf(s, o.index));
    if (!others.some(o => o.marks?.some(m => m.of === L.pid && /^Broke off with/.test(m.text)))) out.push('no other lord holds it against them');
    if (R.mayWarOn(s, H, 0)) out.push('war within the wait');
    if (D.actions(s, h).find(a => a.id === 'ally')?.ok) out.push('a house that has just broken off accepts an alliance');
    s.declareWar(h, 0, true);
    if (s.atWar(0, h)) out.push('war was declared within the wait');
    s.time += O.OPINION_T.insultWait + 1;
    O.stale(s);
    if (!R.mayWarOn(s, H, 0)) out.push(`no war once the wait was out (opinion ${O.houseOpinion(s, h)})`);
    // (mended by a gift: the alliance stands again, no wait)
    s.time += 5000;
    lockUp();
    C.breakWith(s, h, 0);
    s.houses[0].gold = 1000;
    D.act(s, h, 'gift');
    if (!s.dip[h].allied) out.push('a gift did not mend the alliance');
    if (s.houses[h].ai.insulted) out.push('the wait goes on after the gift');
    if (C.breakWith(s, h, 0)) out.push('a house breaks off again straight after being mended');
    s.time += C.COURT_T.mendHolds + 1;
    // (your own way out: pressed twice, then your war waits, and no broken word)
    lockUp();
    if (!D.actions(s, h).some(a => a.id === 'break')) return [...out, 'you are offered no way out'];
    D.act(s, h, 'break');
    D.act(s, h, 'break');
    if (s.dip[h].allied || C.locksOn(s, 0, h).length) out.push('your break left something binding');
    if (D.actions(s, h).find(a => a.id === 'war')?.ok) out.push('your war does not wait');
    s.time += O.OPINION_T.insultWait + 1;
    D.act(s, h, 'war');
    if (!s.atWar(0, h)) out.push('you could not march after the wait');
    if (s.dip[h].broken) out.push('your open break counts as a broken word');
    return out;
  }));
  await check('the six events about people are in the event table, and one about nobody is never raised', () => familyWorld(async s => {
    const E = await import('./world/events.js'), out = [];
    const ids = E.EVENT_IDS();
    for (const id of ['feudFlares', 'suitor', 'childIll', 'friendAsks', 'brotherWord', 'challenge']) if (!ids.includes(id)) out.push(`${id} is not an event`);
    // (nobody is your friend or rival in a new campaign, so these have nobody to be about)
    for (const id of ['feudFlares', 'friendAsks', 'challenge']) if (ids.includes(id) && E.fire(s, id, s.home)) out.push(`${id} was raised about nobody`);
    return out;
  }));
  await check('the V2-4a fixture loads (tools/fixtures/save-v2-4a.json)', async () => {
    const S = await import('./world/saveslots.js'), Sv = await import('./world/save.js');
    const text = await fetch(new URL('../tools/fixtures/save-v2-4a.json', import.meta.url)).then(r => r.text());
    // (inside throwaway houses: loaded straight into the page it took the live campaign's houses with it, and every
    // save after it failed)
    return withScratchHouses(() => {
      const w2 = Sv.loadGame(S.migrate(JSON.parse(text)), {});
      return [...(w2.people.some(p => p.hold?.kind === 'hostage') ? ['an old hostage is still held as one'] : []), ...wardProblems(P, C, w2)];
    });
  });
  await check('two houses are married both ways or neither, by a living couple, and are not at war unless their lords are rivals or the tie is betrayed', () => sample(tiedHouseProblems(P, T, w)));
  await check('two houses that marry have the standing line, hold off war and lose any rivalry; war on a tie betrays it', () => familyWorld(async s => {
    const O = await import('./world/opinion.js'), R = await import('./world/pounce.js'), out = [];
    const [A, B] = s.houses.filter(H => H.index && !H.bandit && !H.invader);
    const a = A.index, b = B.index;
    s.time = 3000;
    const pair = P.matches(s, a, b)[0];
    if (!pair) return [`${A.short} and ${B.short} have nobody to match`];
    T.makeRivals(s, P.lordOf(s, a), P.lordOf(s, b), 'since a quarrel', { quiet: true });
    P.match(s, pair[0], pair[1]);
    C.wed(s, a, b);
    if (!P.married(s, a, b) || !P.married(s, b, a)) return ['they are not married'];
    if (T.rivals(s, P.lordOf(s, a), P.lordOf(s, b))) out.push('the rivalry outlived the wedding');
    O.stale(s);
    if (!O.opinionOf(s, P.lordOf(s, a), P.lordOf(s, b)).why.some(([n, t]) => n === 40 && /joined by marriage/.test(t))) out.push('no standing line for the marriage');
    if (R.mayWarOn(s, A, b) || R.mayWarOn(s, B, a)) out.push('one may war on the other');
    s.declareWar(a, b, true);
    if (s.atWar(a, b)) out.push('war was declared between two married houses');
    s.forced = true; s.declareWar(a, b, true); s.forced = false;
    if (s.atWar(a, b) && P.married(s, a, b)) out.push('a war forced between them left the tie whole');
    return out;
  }));
  await check('a marriage from before the campaign binds no two houses: a little warmth and no bar; one made in it binds', () => familyWorld(async s => {
    const O = await import('./world/opinion.js'), R = await import('./world/pounce.js'), out = [];
    const [A, B] = s.houses.filter(H => H.index && !H.bandit && !H.invader), a = A.index, b = B.index;
    s.time = 3000;
    const pair = P.matches(s, a, b)[0];
    if (!pair) return [`${A.short} and ${B.short} have nobody to match`];
    P.match(s, pair[0], pair[1]);
    for (const p of pair) p.wedAt = -100;   // (as though wed before the campaign)
    O.stale(s);
    if (P.married(s, a, b)) out.push('an old marriage binds');
    if (!P.oldTie(s, a, b)) return [...out, 'the old marriage is not remembered'];
    const why = O.opinionOf(s, P.lordOf(s, a), P.lordOf(s, b)).why;
    if (!why.some(([n, t]) => n === O.OPINION_T.oldTie && t === 'Kin by an old marriage') || why.some(([, t]) => /joined by marriage/.test(t))) out.push(`its lines: ${why.map(r => r.join(' ')).join(', ')}`);
    s.declareWar(a, b, true);
    if (!s.atWar(a, b)) out.push('an old marriage kept them from war');
    for (const p of pair) p.wedAt = 100;
    if (!P.married(s, a, b)) out.push('a campaign marriage does not bind');
    return out;
  }));
  await check('the ward term: listed with its score, a peace on it brings a child to the holder\'s seat; if their family marches, a card asks what becomes of it', () => familyWorld(async s => {
    const PE = await import('./world/peace.js'), out = [];
    const H = s.houses.find(H => H.index && !H.bandit && !H.invader), h = H.index;
    let card = null;
    s.hooks = new Proxy({ watching: () => null, choice: c => { card = c; } }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    s.time = 3000;
    s.forced = true; s.declareWar(0, h, true); s.forced = false;
    const row = () => PE.termsFor(s, h).find(t => t.term.kind === 'ward');
    if (!row() || row().need !== C.COURT_T.wardScore) return ['no ward row in the terms, with its score'];
    PE.makeTerms(s, 0, h, { kind: 'ward' });
    const p = s.people.find(p => p.ward?.forced && p.family === h);
    if (!p || p.ward.by !== 0) return ['no child came to your court'];
    if (P.isGrown(s, p) || P.age(s, p) >= C.COURT_T.suretyTo) out.push(`${p.name} is ${P.age(s, p)}: not a child who stays a while`);
    out.push(...wardProblems(P, C, s));
    // (the family marches on you: the child stays until you choose, and putting it to death costs no standing)
    s.makePeace(0, h);
    s.dip[h].truceUntil = 0;
    s.forced = true; s.declareWar(h, 0, true); s.forced = false;
    if (!p.ward || !card || card.choices.length !== 2) return [...out, `no card for the child: ${card?.title}`];
    const marks = () => s.people.reduce((n, q) => n + (q.marks || []).filter(m => m.of === s.houses[0].lordPid && m.n < 0).length, 0), before = marks();
    card.choices[0].run();
    if (p.alive || p.ward) out.push('the child lives');
    if (marks() !== before) out.push('putting it to death cost you with a lord');
    return out;
  }));
  await check('a beaten house can be made to send a child late in a game too: a full family with none young sends for a cousin', () => familyWorld(async s => {
    const out = [], H = s.houses.find(H => H.index && !H.bandit && !H.invader), h = H.index;
    s.time = 9000;
    for (const p of P.familyOf(s, h)) { p.born = Math.min(p.born, P.bornAt(s, 25)); p.grown = true; }
    while (P.familyOf(s, h).length < P.PEOPLE_T.familyCap) { const q = P.youngKin(s, h, 6); q.born = P.bornAt(s, 25); q.grown = true; }
    if (!C.canGiveWard(s, h)) return ['a house with a full, grown family cannot be made to send a ward'];
    C.giveWard(s, h, 0);
    const kid = s.people.find(p => p.ward?.forced && p.family === h);
    if (!kid || P.isGrown(s, kid)) out.push('no child came');
    return out;
  }));
  await check('one gift for anyone: a house lord, a vassal and another person each take the same price by the same call', () => familyWorld(async (s, F) => {
    const D = await import('./world/diplomacy.js'), O = await import('./world/opinion.js'), { GIFT } = await import('./world/vassals.js'), out = [];
    const H = s.houses.find(H => H.index && !H.bandit && !H.invader), h = H.index, L = P.lordOf(s, h), me = P.lordOf(s, 0);
    s.time = 3000;
    s.knows = () => true;
    F[0].gold = 1000;
    for (const [what, give] of [['their lord', () => C.giftPerson(s, L.pid)], ['the house card', () => D.act(s, h, 'gift')]]) {
      const was = O.opinionOf(s, L, me).total, gold = F[0].gold, r = give();
      if (!r.ok || gold - F[0].gold !== GIFT) out.push(`${what}: ${r.text}, ${gold - F[0].gold} gold`);
      O.stale(s);
      if (!(O.opinionOf(s, L, me).total > was)) out.push(`${what}: ${was} before and no warmer`);
    }
    return out;
  }));
  await check('a vassal\'s child at your court holds them to their word; their places are taken back only from your dungeon', () => hostWorld(async make => {
    const V = await import('./world/vassals.js'), T = await import('./world/ties.js'), out = [];
    const s = make(), v = s.vassals[0], place = V.holdingsOf(s, v)[0];
    s.rand = () => 0.99;
    V.mark(s, v, -80, 'A check', 1e6);
    v.refusing = true;
    let r = s.vassalAct(v, 'ward');
    const kid = s.people.find(p => p.ward && p.parents?.includes(v.pid));
    if (!r.ok || !kid || P.isGrown(s, kid)) return [`no child came: ${r.text}`];
    V.tickVassals(s, 5);
    if (v.refusing || !T.holdsFaith(s, v) || V.arrestOdds(s, v) !== 0) out.push(`their child is with you and still: refusing ${v.refusing}, arrest odds ${V.arrestOdds(s, v)}`);
    if (s.vassalAct(v, 'ward').ok) out.push('a second child was asked while the first is with you');
    r = s.vassalAct(v, 'revoke', place);
    if (r.ok) out.push('a place was taken back from a free vassal');
    r = s.vassalAct(v, 'arrest');
    if (!v.prison || place.vassal !== v.id) out.push(`arrest: prison ${v.prison}, ${place.name} no longer theirs`);
    r = s.vassalAct(v, 'revoke', place);
    if (!r.ok || place.vassal || !place.town || v.gone) out.push(`take back from the dungeon: ${r.text}, gone ${v.gone}`);
    s.pardon(v);
    if (v.prison || !v.landless) out.push('pardoned with nothing, and not landless at your court');
    return out;
  }));
  await check('the People sheet lists every court dealing: a ward and a plot on a vassal, their places taken back from the dungeon', () => hostWorld(async make => {
    const { RealmScreen } = await import('./realmscreen.js'), V = await import('./world/vassals.js'), out = [];
    const s = make(), v = s.vassals[0], place = V.holdingsOf(s, v)[0];
    s.rand = () => 0.99;
    // (the sheet's own lists, with no sheet on screen)
    const sheet = Object.assign(Object.create(RealmScreen.prototype), { w: s, confirm: null, menu: null, folds: new Set() });
    const acts = () => [...sheet.actionsFor(v).matchAll(/data-act="([^"]+)"/g)].map(m => m[1]);
    for (const a of [`v:${v.id}:ward`, `plot:open:${v.pid}`, `v:${v.id}:gift`]) if (!acts().includes(a)) out.push(`a free vassal's list lacks ${a}`);
    if (acts().some(a => a.startsWith(`v:${v.id}:revoke`))) out.push('a free vassal can be stripped of a place');
    sheet.plot = null;
    const card = sheet.plotCard(v.pid);
    if (!/plot:begin/.test(card) || !/Accuse/.test(card) || !/killed/.test(card)) out.push('the plot card lacks a way or Begin');
    s.vassalAct(v, 'arrest');
    if (!acts().includes(`v:${v.id}:revoke:${place.id}`)) out.push(`the dungeon list lacks taking back ${place.name}`);
    return out;
  }));
  await check('plots: one at a time, a clock, and it either works or is found out; a house\'s is secret until found', () => hostWorld(async make => {
    const PL = await import('./world/plots.js'), O = await import('./world/opinion.js'), out = [];
    const laid = (kind, dice, by = 0, of = null) => {
      const s = make();
      s.told = [];
      s.hooks = new Proxy({ watching: () => null, herald: m => s.told.push(m) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
      const v = s.vassals[0], H = s.houses.find(H => H.index && !H.bandit && !H.invader);
      const side = by ? H.index : 0, target = of === 'you' ? P.lordOf(s, 0) : v;
      const r = PL.startPlot(s, side, kind, target.pid);
      if (!r.ok) out.push(`${kind}: ${r.text}`);
      else {
        if (PL.startPlot(s, side, 'kill', target.pid).ok) out.push('two plots at once');
        if (Math.round(PL.plotOf(s, side).left) !== PL.PLOT_T[kind].time) out.push(`${kind}: ${PL.plotOf(s, side).left} s on the clock`);
        s.plots[side].chance = dice;
        s.time += PL.PLOT_T[kind].time + 1;
        PL.tickPlots(s);
        if (s.plots[side]) out.push(`${kind}: still under way after its time`);
      }
      return { s, v, L: P.lordOf(s, H.index), me: P.lordOf(s, 0), target };
    };
    let X = laid('accuse', 1);
    if (!X.v.prison || !s0(X).length) out.push('an accusation that held did not imprison them with their places');
    X = laid('accuse', 0);
    if (X.v.prison || !O.opinionOf(X.s, X.L, X.me).why.some(r => /Found plotting/.test(r[1]))) out.push('an accusation found out cost nothing');
    X = laid('kill', 1);
    if (X.v.alive || X.v.died?.how !== 'sudden') out.push('a killing that worked left them alive');
    if (X.s.people.some(p => p.marks?.some(m => /Found plotting|Plotted to/.test(m.text)))) out.push('a plot that worked was found out');
    X = laid('kill', 0, 1, 'you');
    if (!X.target.alive || !X.s.told.some(m => m.title === 'A plot against you')) out.push('a house\'s plot found out against you was not told');
    X = laid('kill', 1, 1, 'you');
    if (X.target.alive || X.s.told.some(m => /plot/i.test(`${m.title} ${m.text}`))) out.push('a house\'s plot that worked: you lived, or were told of it');
    return out;
    function s0(X) { return X.s.pois.filter(p => p.vassal === X.v.id); }
  }));
  await check('what other lords feel for each other never reaches your log', () => familyWorld(async s => {
    const T = await import('./world/ties.js'), out = [], said = [];
    s.log = t => said.push(t);
    s.knows = () => true;
    const [A, B, C2] = s.houses.filter(H => H.index && !H.bandit && !H.invader).map(H => P.lordOf(s, H.index));
    s.time = 3000;
    T.befriendNow(s, A, B, 'since a check');
    T.insult(s, A, B);
    T.makeRivals(s, B, C2, 'since a check');
    if (!T.rivals(s, B, C2)) out.push('the rivalry was not made');
    if (said.length) out.push(`the log says: ${said.join(' | ')}`);
    return out;
  }));
  await check('a feast is paid from the host\'s purse and seat, warms each guest once, and no side feasts twice within its wait', () => familyWorld(async (s, F) => {
    const out = [], H = s.houses.find(H => H.index && !H.bandit && !H.invader && C.feastSeat(s, H.index)?.eco?.stock), h = H.index;
    s.time = 5000;
    s.houses[h].gold = 5000;
    const seat = C.feastSeat(s, h), L = P.lordOf(s, h);
    seat.eco.stock.food = 800;
    const ask = C.askable(s, h), plan = C.feastPlan(s, h, ask), gold = s.houses[h].gold, food = C.stored(seat);
    const r = C.holdFeast(s, h, ask);
    if (!r.ok) return [`${H.name} could not feast: ${plan.why}`];
    if (gold - s.houses[h].gold !== plan.cost.gold || plan.cost.gold !== C.COURT_T.feastBase + C.COURT_T.feastGold * plan.guests.length) out.push(`${gold - s.houses[h].gold} gold left the purse for ${plan.guests.length} guests`);
    if (Math.round(food - C.stored(seat)) !== plan.cost.food) out.push(`${Math.round(food - C.stored(seat))} food left ${seat.name}, not ${plan.cost.food}`);
    const warmed = () => plan.guests.filter(g => g.marks.filter(m => m.kind === 'feast' && m.of === L.pid).length !== 1);
    if (warmed().length) out.push(`${warmed()[0].name} is not warmed once`);
    if (C.holdFeast(s, h, ask).ok) out.push('a second feast at once');
    s.time += C.COURT_T.feastEveryHouse + 1;
    seat.eco.stock.food = 800;
    if (!C.holdFeast(s, h, ask).ok) out.push('no feast once the wait was out');
    if (warmed().length) out.push(`after two feasts ${warmed()[0].name} holds ${warmed()[0].marks.filter(m => m.kind === 'feast').length}`);
    // (two rivals at one table: each holds it of the other, and the evening warms them half as much)
    const [x, y] = plan.guests;
    T.makeRivals(s, x, y, 'since a quarrel', { quiet: true });
    s.time += C.COURT_T.feastEveryHouse + 1;
    seat.eco.stock.food = 800;
    const warm = C.feastPlan(s, h, ask).warm;   // (as it stands at this feast: the host's skill moves it)
    C.holdFeast(s, h, ask);
    if (!x.marks.some(m => m.of === y.pid && /^Feasted beside/.test(m.text))) out.push('rivals at one table hold nothing of each other');
    const half = x.marks.find(m => m.kind === 'feast' && m.of === L.pid)?.n;
    if (half !== Math.round(warm * 0.5)) out.push(`a rival at table is warmed ${half}, not half of ${warm}`);
    O.stale(s);
    return out;
  }));
}

// ---- wyrdstone and the Academy (specs/V3_1_WYRDSTONE_AND_ACADEMY.md, world/wyrd.js) ----

// ---- learning and forms (specs/V3_5_SPELL_TREES.md, the campaign half; world/spellbook.js, spellpage.js) ----
async function spellbookChecks() {
  group = 'Magic';
  const S = await import('./spells.js'), B = await import('./world/spellbook.js'), M = await import('./world/mages.js'), C = await import('./world/captains.js');
  const SV = await import('./world/save.js'), G = await import('./battle.js'), { World } = await import('./world/world.js');
  const scratch = fn => withScratchHouses(async FACTIONS => {
    const w = new World(7, {}, { size: 'normal', aggression: 'normal' });
    w.hooks = new Proxy({ watching: () => null }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    const lines = [];
    w.log = t => lines.push(t);
    return fn(w, lines, FACTIONS);
  });
  // a mage of yours, of a school and a level, as schooling leaves them
  const mage = (w, school = 'mage', level = 1, side = 0) => {
    const m = M.makeMage(w, side === 0 ? w.home : w.houses[side].seat, side);
    if (school !== 'mage') { m.magic.school = school; m.magic.spells = ['bolt', { cleric: 'mend', wizard: 'firebolt', sorcerer: 'wither' }[school]]; m.magic.path = 'main'; }
    if (level > 1) M.gainXp(w, m, M.xpFor(level), { quiet: true });
    return m;
  };

  await check('a pick a level from 2 to 5; a branch in order, its third from level 4; a plain Mage learns nothing and keeps what is owed', () => scratch(w => {
    const out = [];
    for (const school of ['cleric', 'wizard', 'sorcerer']) {
      const m = mage(w, school), got = [];
      for (let level = 1; level <= 6; level++) {
        if (level > 1) M.gainXp(w, m, M.xpFor(level) - m.magic.xp, { quiet: true });
        got.push(B.picks(m));
        for (const k of B.learnable(m)) {
          const at = S.placeOf(k), before = at.tier > 1 ? S.TREES[school][at.branch][at.tier - 2] : null;
          if (before && !m.magic.spells.includes(before)) out.push(`${school}: ${k} open without ${before}`);
          if (at.tier === 3 && level < 4) out.push(`${school}: a third spell (${k}) at level ${level}`);
        }
      }
      if (got.join() !== '0,1,2,3,4,4') out.push(`${school}: picks by level ${got}`);
      for (let k = B.learnable(m)[0]; k && B.learnSpell(w, m.pid, k).ok; k = B.learnable(m)[0]);
      if (B.learned(m) !== 4 || B.owed(m)) out.push(`${school}: learned ${B.learned(m)}, owes ${B.owed(m)}`);
    }
    const plain = mage(w, 'mage', 4);
    if (B.owed(plain) !== 3 || B.learnable(plain).length || B.learnSpell(w, plain.pid, 'fireball').ok) out.push(`a plain Mage: owes ${B.owed(plain)}, may learn ${B.learnable(plain)}`);
    return out;
  }));

  await check('the path takes everything waiting in one tick, by main or alt; the houses always; the north nothing', () => scratch((w, lines, FACTIONS) => {
    const out = [], mine = [mage(w, 'wizard', 5), mage(w, 'wizard', 5), mage(w, 'sorcerer', 5), mage(w, 'cleric', 5)];
    mine[1].magic.path = 'alt';
    mine[0].magic.casts.firebolt = 25;
    B.tickSpellbook(w);
    if (mine.some(m => m.magic.spells.length !== 2)) out.push('learned without the toggle');
    if (!w.spellAsked) out.push('no word that a mage can learn a spell');
    B.toggleByPath(w);
    for (const m of mine) if (B.owed(m)) out.push(`${m.magic.school} still owes ${B.owed(m)}`);
    const got = m => m.magic.spells.slice(2).join();
    if (got(mine[0]) !== S.PATHS.wizard.main.join()) out.push(`main wizard took ${got(mine[0])}`);
    if (got(mine[1]) !== S.PATHS.wizard.alt.join()) out.push(`alt wizard took ${got(mine[1])}`);
    if (got(mine[2]) !== S.PATHS.sorcerer.main.join()) out.push(`sorcerer took ${got(mine[2])}`);
    if (got(mine[3]) !== S.PATHS.cleric.main.join()) out.push(`cleric took ${got(mine[3])}`);
    if (mine[0].magic.forms.firebolt !== S.PATH_FORMS.firebolt) out.push(`the ready Firebolt took ${mine[0].magic.forms.firebolt}`);
    if (mine.some(m => m.magic.spells.includes('despair'))) out.push('Despair was learned');
    if (mine.filter(m => m.magic.path !== 'alt').some(m => m.magic.spells.some(k => ['boulder', 'tremor', 'earthquake', 'madness'].includes(k)))) out.push('a main path took Earth or Madness');
    if (!lines.some(l => l.startsWith('By the path:'))) out.push('no line for what the path did');
    const house = w.houses.find((H, i) => i > 0 && H.seat && H.seat.owner === i), theirs = mage(w, 'wizard', 3, house.index);
    const north = mage(w, 'wizard', 4);
    north.magic.north = true;
    B.tickSpellbook(w);
    if (theirs.magic.spells.slice(2).join() !== S.PATHS.wizard.main.slice(0, 2).join()) out.push(`a house's wizard of level 3 knows ${theirs.magic.spells}`);
    if (B.owed(north) || north.magic.spells.length !== 2 || B.learnSpell(w, north.pid, 'fireball').ok || B.upgradeSpell(w, north.pid, 'firebolt', 'wide').ok) out.push('the north’s mage learned or took a form');
    return out;
  }));

  await check('a form at its tier’s casts and not before, for good; the realm’s form follows; one click teaches all who wait', () => scratch(async w => {
    const out = [], a = mage(w, 'wizard', 5), b = mage(w, 'wizard', 5), c = mage(w, 'wizard', 2), d = mage(w, 'cleric', 5);
    for (const m of [a, b]) B.learnSpell(w, m.pid, 'fireball');
    a.magic.casts.fireball = 11;
    if (B.readyFor(a, 'fireball')) out.push('Fireball ready at 11 casts');
    if (B.castsNeeded('firebolt') !== 15) out.push(`a first spell needs ${B.castsNeeded('firebolt')} casts, not 15`);
    const { SPELLS } = await import('./spells.js');
    if (SPELLS.fireball.area !== 8.75) out.push(`Fireball bursts ${SPELLS.fireball.area} wide`);
    M.battleXp(w, a, { kills: 0, healed: 0, casts: { fireball: 1 }, won: false, died: false }, 'a check');
    if (a.magic.casts.fireball !== 12 || !B.readyFor(a, 'fireball')) out.push(`after the battle ${a.magic.casts.fireball} casts, ready ${B.readyFor(a, 'fireball')}`);
    b.magic.casts.fireball = 14;
    if (!B.upgradeSpell(w, a.pid, 'fireball', 'wide').ok) out.push('could not choose Wide');
    if (B.formOf(b, 'fireball') !== 'wide') out.push(`the second ready Fireball is ${B.formOf(b, 'fireball')}, not the realm's Wide`);
    if (B.upgradeSpell(w, a.pid, 'fireball', 'swift').ok || B.formOf(a, 'fireball') !== 'wide') out.push('a form was changed');
    // chosen before it is ready: kept, and takes hold when it is
    B.upgradeSpell(w, a.pid, 'firebolt', 'potent');
    if (B.formOf(a, 'firebolt') || B.formsOf(a).firebolt) out.push('a form chosen early was in force at once');
    a.magic.casts.firebolt = 20;
    B.tickSpellbook(w);
    if (B.formOf(a, 'firebolt') !== 'potent') out.push('the early choice did not take hold');
    const n = B.mayLearn(w, 0, 'fireball').length, taught = B.teachAll(w, 0, 'fireball');
    if (n !== 1 || taught !== 1 || !c.magic.spells.includes('fireball') || d.magic.spells.includes('fireball')) out.push(`teach all: ${n} waiting, ${taught} taught`);
    return out;
  }));

  await check('the odds say how many mages they count, and mages add to a side as men do: the walls are counted against them too', () => scratch(async w => {
    const out = [], M = await import('./world/mages.js'), q = w.pois.find(p => p.owner > 0 && p.eco && !p.town && p.kind === 'village');
    if (!q) return null;
    q.mem = null; q.eco.walls = 'wood'; q.riders = [];
    const a = w.spawnArmy(0, [{ key: 'spear', count: 80, name: 'Check spears' }], q.links[0], 'Check host'), enc = { kind: 'assault', army: a, poi: q, defenders: q.garrison };
    const m = [1, 2, 3].map(() => M.makeMage(w, w.home, 0)).filter(Boolean);
    const before = w.autoSides(enc).bonus;
    a.riders = m.map(x => x.pid);
    const o = w.autoOdds(enc);
    if (o.mages !== m.length || o.theirMages !== 0) out.push(`counts ${o.mages} and ${o.theirMages}, with ${m.length} mages and none`);
    if (M.withMages(o.mages) !== ` with ${m.length} mages` || M.withMages(1) !== ' with a mage' || M.withMages(0) !== '') out.push(`says '${M.withMages(o.mages)}'`);
    if (w.autoSides(enc).bonus !== before || !w.bareWalls(q, a.units)) out.push('mages alone broke the walls');
    return out;
  }));
  await check('in battle a mage casts an upgraded spell in its form, and auto-resolve counts mages on both sides', () => scratch(w => {
    const out = [], m = mage(w, 'wizard', 5);
    B.learnSpell(w, m.pid, 'fireball');
    m.magic.casts.fireball = 12;
    B.upgradeSpell(w, m.pid, 'fireball', 'wide');
    const flat = () => 0;
    flat.cached = true; flat.raw = flat;
    const b = new G.Battle(flat, 3, { deploy: false, homes: [{ x: 0, z: 240 }, { x: 0, z: -240 }] });
    b.addRegiment(0, 'spear', 0, 20, Math.PI, { count: 30 });
    C.fieldRiders(w, b, 0, [m.pid], b.regs.slice(), 0);
    const r = b.regs.find(q => q.mageRider === m.pid), N = b.spellOf(r, 'fireball'), P = b.spellOf(null, 'fireball');
    if (!(N.area > P.area * 1.5) || !(N.dmg < P.dmg)) out.push(`Wide Fireball in battle: area ${N.area} against ${P.area}, damage ${N.dmg}`);
    if (b.spellOf(r, 'firebolt').area !== b.spellOf(null, 'firebolt').area) out.push('a spell with no form was changed');
    if (!r.spells.includes('fireball')) out.push('the learned spell is not on the mage in battle');
    if (!(M.magePower(w, [m.pid]) > 0)) out.push('a mage waiting counts for nothing in auto-resolve');
    return out;
  }));

  await check('a save and reload gives back every mage’s spells, forms and casts, the realm’s forms and the path’s switch', async () => {
    let data = null, want = null;
    const read = w => JSON.stringify({ m: w.people.filter(m => m.magic).map(m => [m.pid, m.magic.spells, m.magic.casts, m.magic.forms || {}, m.magic.ahead || [], m.magic.path || null]), realm: w.realmForms, by: w.byPath });
    await scratch(w => {
      const a = mage(w, 'wizard', 5);
      B.learnSpell(w, a.pid, 'fireball');
      a.magic.casts.fireball = 12;
      B.upgradeSpell(w, a.pid, 'fireball', 'swift');
      B.upgradeSpell(w, a.pid, 'firebolt', 'wide');
      w.byPath = false;
      data = SV.snapshot(w);
      want = read(w);
      return [];
    });
    return withLoaded(data, got => (read(got) === want ? [] : [`came back ${read(got).slice(0, 200)}`]));
  });
}

async function wyrdChecks() {
  group = 'Wyrdstone';
  const Y = await import('./world/wyrd.js'), T = Y.WYRD_T;
  const { World } = await import('./world/world.js'), P = await import('./world/people.js'), S = await import('./world/saveslots.js');
  // A throwaway world with quiet hooks that keep what it says: heralds, sounds, the chronicle.
  const scratch = (fn, seed = 7) => withScratchHouses(async FACTIONS => {
    const s = new World(seed, {}, { size: 'normal', aggression: 'normal' });
    s.told = []; s.heard = [];
    s.hooks = new Proxy({ watching: () => null, herald: m => s.told.push(m), sound: n => s.heard.push(n) }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    s.said = [];
    s.log = m => s.said.push(m);
    const maker = Y.MAGE_MAKER.make;
    try { return await fn(s, FACTIONS); } finally { Y.MAGE_MAKER.make = maker; }
  });
  // How a mage is made is V3-2's: here, a plain person with magic, and one fewer of the place's people.
  let made = 0;
  const plainMage = (w, p, side) => {
    if (p.town) { const v = p.town.villagers.find(o => o.state !== 'soldier'); if (!v) return null; p.town.release(v); p.town.villagers = p.town.villagers.filter(o => o !== v); }
    else p.eco.pop -= 1;
    return P.addPerson(w, { name: `Wen${++made} of ${p.name}`, sex: 'f', side, magic: { level: 1, spells: [] } }, 'mage');
  };
  const ticks = (n, fn) => { for (let i = 0; i < n; i++) fn(); };
  // `n` places of side's (free villages first), by the map's own list.
  const give = (w, side, n, but = () => false) => {
    const list = w.pois.filter(p => p.owner !== side && !p.town && p.kind !== 'camp' && p.seat === undefined && !but(p)).sort((a, b) => (a.owner === null ? 0 : 1) - (b.owner === null ? 0 : 1));
    for (const p of list) { if (w.pois.filter(q => q.owner === side && q.kind !== 'camp').length >= n) break; p.owner = side; }
  };
  const city = (p, pop) => Object.assign(p.eco, { keepBought: 2, pop });
  const spotFor = (t, kind) => {
    for (let r = 28; r < 165; r += 4) for (let a = 0; a < Math.PI * 2; a += 0.2) {
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (t.canPlace(kind, x, z, { free: true }).ok) return { x, z };
    }
    return null;
  };

  await check('the map marks every lode beside its name, seen or not', () => {
    const w = window.game?.world;
    if (!w || window.game.mode !== 'world') return null;
    const labels = [...document.querySelectorAll('#world-labels .wlabel.place b')], out = [];
    for (const p of w.pois.filter(q => q.wyrd)) {
      const b = labels.find(l => l.textContent.trim().startsWith(p.name));
      if (b && !b.querySelector('.wyrdmark')) out.push(`${p.name}: no wyrdstone mark beside its name`);
    }
    return out;
  });

  await check('the build menu: no key badge reads "undefined" (more buildings than letters), and the Academy has its button', () => {
    const bad = [...document.querySelectorAll('#build kbd')].filter(k => /undefined/i.test(k.textContent)).length;
    if (!document.getElementById('build')?.querySelector('[data-build]')) return null;
    return [...(bad ? [`${bad} key badges read "undefined"`] : []), ...(document.querySelector('#build [data-build="academy"]') ? [] : ['no Academy in the build menu'])];
  });

  await check('lodes: their number, the middle and the north, none by a seat, and the map the same without them (20 seeds, 3 sizes)', async () => {
    const R = await import('./world/realm.js'), out = [];
    const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const digest = r => JSON.stringify([r.places.map(p => [p.name, p.kind, p.x, p.z, p.seat ?? null, p.owner, p.links.map(q => q.id)]), r.houses.map(h => [h.id, h.seat.id])]);
    for (const size of Object.keys(R.SIZES)) for (let seed = 1; seed <= 20; seed++) {
      const a = R.generateRealm(seed, size), b = R.generateRealm(seed, size, { lodes: false }), L = a.places.filter(p => p.wyrd), home = a.places.find(p => p.seat === 0);
      const at = `${size} seed ${seed}`;
      if (digest(a) !== digest(b)) out.push(`${at}: placing lodes changed the map`);
      if (L.length !== T.lodes[size]) out.push(`${at}: ${L.length} lodes, not ${T.lodes[size]}`);
      const near = L.filter(p => p.z >= T.nearBand[0] && p.z <= T.nearBand[1]);
      if (near.length > T.near || L.some(p => !near.includes(p) && p.z >= T.northZ)) out.push(`${at}: a lode neither in the middle band nor the north`);
      if (L.some(p => p.kind === 'crown' || p.seat !== undefined || far(p, home) < T.homeGap)) out.push(`${at}: a lode at the crown, a seat or by yours`);
      if (L.some(p => L.some(q => q !== p && far(p, q) < T.gap))) out.push(`${at}: two lodes too close`);
    }
    return sample(out);
  });

  await check('a save from before wyrdstone loads, gets its lodes once and loads again with the same ones', async () => {
    const out = [];
    for (const name of ['save-v1.json', 'save-v6-before-wyrd.json']) {
      const file = await fixture(name);
      if (file.world.lodesPlaced || file.pois.some(p => p.wyrd)) out.push(`${name} already has lodes`);
      await withLoaded(S.migrate(file), async (a, module) => {
        const SV = await module('./world/save.js');
        const first = a.pois.filter(p => p.wyrd).map(p => p.id);
        if (!first.length || !a.lodesPlaced) out.push(`${name}: no lodes after loading`);
        const again = SV.loadGame(JSON.parse(JSON.stringify(SV.snapshot(a))), new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : () => null) }));
        const second = again.pois.filter(p => p.wyrd).map(p => p.id);
        if (String(second) !== String(first)) out.push(`${name}: lodes were ${first} and then ${second}`);
      });
    }
    return out;
  });

  await check('a quest\'s host never comes out of a place of yours', () => scratch(async w => {
    const { bandOn } = await import('./world/quests.js'), out = [], h = w.houses.find(H => H.index > 0 && H.alive && !H.bandit).index;
    const target = w.pois.find(p => p.links.length > 1 && p.kind !== 'camp');
    target.owner = 0;
    for (const q of target.links) q.owner = h;
    target.links[0].owner = 0;
    let a = bandOn(w, h, target, [{ key: 'spear', count: 20, name: 'Check' }], 'Check host', 'assault');
    if (!a || a.last?.owner === 0 || Math.hypot(a.x - target.links[0].x, a.z - target.links[0].z) < 1) out.push(`with one neighbour yours they came from ${a?.last?.name || 'nowhere'}`);
    for (const q of target.links) q.owner = 0;
    a = bandOn(w, h, target, [{ key: 'spear', count: 20, name: 'Check' }], 'Check host', 'assault');
    if (a && (a.last?.owner === 0 || a.at?.owner === 0)) out.push(`with every neighbour yours they started at ${(a.at || a.last).name}`);
    if (a && a.path.some(q => q !== target)) out.push(`with every neighbour yours their march stops short, at ${a.path[0].name}`);
    return out;
  }));

  await check('digging: only a Wyrdstone pit beside the outcrop digs, from Count; what reaches the store is counted into the realm\'s one store', () => scratch(w => {
    const out = [], lode = Y.lodes(w).find(p => p.owner !== w.bandits && p.eco);
    lode.owner = 0;
    lode.eco.stock.wyrd = 3;
    Y.tickWyrd(w);
    if (Y.wyrdOf(w, 0)) out.push(`a ${w.rank} counted ${Y.wyrdOf(w, 0)}`);
    give(w, 0, 5, p => p.wyrd);
    if (w.rank !== 'Count') return [`could not make a Count to check with (${w.rank})`];
    Y.tickWyrd(w);
    if (Y.wyrdOf(w, 0) !== 3 || lode.eco.stock.wyrd || w.wyrdTally?.[0] !== 3) out.push(`3 in the store counted as ${Y.wyrdOf(w, 0)}, ${lode.eco.stock.wyrd} left`);
    Y.tickWyrd(w);
    if (Y.wyrdOf(w, 0) !== 3) out.push('a stone came out of nothing');
    // in a village of yours on the lode: the pit goes by the outcrop, and nowhere else
    const town = w.makeTown(lode, { villagers: 12, retinue: false, stock: { wood: 100, stone: 100, food: 400 } });
    const at = town.wyrdSpot();
    if (!at) return [...out, 'no outcrop to build by'];
    let spot = null;
    for (let r = 6; r <= 16 && !spot; r += 2) for (let a = 0; a < Math.PI * 2; a += 0.3) {
      const x = at.x + Math.sin(a) * r, z = at.z + Math.cos(a) * r;
      if (town.canPlace('wyrdpit', x, z).ok) { spot = { x, z }; break; }
    }
    if (!spot) out.push('nowhere by the outcrop takes a pit');
    const far = town.canPlace('wyrdpit', -at.x * 0.5, -at.z * 0.5).reason;
    if (!/outcrop/.test(far || '') && !/in the way|steep|Outside/.test(far || '')) out.push(`far from the outcrop: ${far}`);
    const elsewhere = w.home.wyrd ? null : w.home.town.canPlace('wyrdpit', 40, 40).reason;
    if (elsewhere && !/No wyrdstone/.test(elsewhere)) out.push(`away from any lode: ${elsewhere}`);
    return out;
  }));

  await check('the Academy\'s rule names each lack in turn, its stone is paid and given back, one to a realm, and one taken from a house trains', () => scratch(async (w, FACTIONS) => {
    const out = [], home = w.home, t = home.town;
    const rule = () => Y.academyRule(w, home, 0);
    const wants = (re, what) => { const r = what(); if (!(re === null ? r === null : re.test(r || ''))) out.push(`expected ${re}, got ${JSON.stringify(r)}`); };
    wants(/rank of Duke/, rule);
    const mine = Y.lodes(w)[0];
    mine.owner = 0;
    give(w, 0, 11, p => p.wyrd);
    wants(/Only in your seat/, () => Y.academyRule(w, w.pois.find(p => p.owner === 0 && p !== home), 0));
    wants(/must be a city/, rule);
    t.keepBought = 2; t.keepPeak = 5;
    w.wyrd = { 0: 2 };
    wants(/Needs 6 wyrdstone \(you have 2\)\. It lies at /, rule);
    const named = (rule().split('It lies at ')[1] || '').split(', ');
    if (named.length > 3 || named[0] === mine.name) out.push(`the lodes named should be at most three, those not yours first: ${named.join(', ')} (yours: ${mine.name})`);
    w.wyrd[0] = 6;
    wants(null, rule);
    for (const [g, n] of Object.entries(T.academyCost)) t.put(t.keep, g, n);
    const at = spotFor(t, 'academy');
    if (!at) return [...out, 'no spot for an Academy on the home village'];
    const r = t.place('academy', at.x, at.z);
    if (!r.ok) return [...out, `could not lay it: ${r.reason}`];
    if (Y.wyrdOf(w, 0) !== 0) out.push(`laying it left ${Y.wyrdOf(w, 0)} wyrdstone of 6`);
    w.wyrd[0] = 6;
    wants(/has its Academy/, rule);
    w.wyrd[0] = 0;
    t.demolish(r.building);
    if (Y.wyrdOf(w, 0) !== 6) out.push(`a site given up should give the stone back: ${Y.wyrdOf(w, 0)}`);
    // one taken from a house
    const theirs = w.pois.find(p => p.owner > 0 && p.owner !== w.bandits && p.seat === undefined && p.eco?.buildings);
    if (!theirs) return [...out, 'no house place to take'];
    theirs.eco.buildings.academy = 1;
    w.cede(theirs, 0);
    if (!theirs.town?.buildings.some(b => b.kind === 'academy' && b.state === 'active')) return [...out, 'the Academy did not come with the place'];
    Y.MAGE_MAKER.make = plainMage;
    city(w.pois.find(p => p.owner === 0 && !p.town && p.eco && p !== theirs), 250);
    w.wyrd[0] = 1; FACTIONS[0].gold = 1000;
    for (let i = theirs.town.population; i < T.minFolk + 2; i++) theirs.town.addVillager(10 + i % 5, 10);
    Y.tickAcademies(w, 5);
    const began = Y.startTraining(w, theirs);
    if (!began.ok) out.push(`the taken Academy could not start a training when told: ${began.why}`);
    return out;
  }));

  await check('training starts only when told: one stone and the gold, a mage after its time, no second by itself; no limit on their number, and each waiting reason', () => scratch((w, FACTIONS) => {
    const out = [], q = w.pois.find(p => p.owner === null && p.kind === 'village'), c = w.pois.find(p => p !== q && p.owner === null && p.kind === 'village');
    for (const p of [q, c]) p.owner = 0;
    city(q, 100); city(c, 100);
    q.eco.buildings.academy = 1;
    if (T.mageGold !== 500 || T.mageTime !== 150) out.push(`a mage costs ${T.mageGold} gold and ${T.mageTime} s`);
    w.wyrd = { 0: 20 }; FACTIONS[0].gold = 10000;
    Y.MAGE_MAKER.make = null;
    if (!/masters/i.test(Y.trainWhy(w, q) || '')) out.push('with no way to make a mage it should say so');
    if (Y.startTraining(w, q).ok || Y.wyrdOf(w, 0) !== 20 || FACTIONS[0].gold !== 10000) out.push('with no way to make a mage it took the stone or the gold');
    Y.MAGE_MAKER.make = plainMage;
    ticks(40, () => Y.tickAcademies(w, 5));
    if (Y.mageCount(w, 0) || Y.wyrdOf(w, 0) !== 20 || FACTIONS[0].gold !== 10000) out.push('your Academy trained somebody nobody asked for');
    const people = q.eco.pop;
    if (!Y.startTraining(w, q).ok) out.push(`could not start: ${Y.trainWhy(w, q)}`);
    if (Y.startTraining(w, q).ok) out.push('two trainings at once');
    if (Y.wyrdOf(w, 0) !== 19 || FACTIONS[0].gold !== 10000 - T.mageGold) out.push(`starting took ${20 - Y.wyrdOf(w, 0)} stone and ${10000 - FACTIONS[0].gold} gold`);
    ticks(T.mageTime / 5 - 1, () => Y.tickAcademies(w, 5));
    if (Y.mageCount(w, 0) !== 0) out.push('a mage came early');
    ticks(1, () => Y.tickAcademies(w, 5));
    if (Y.mageCount(w, 0) !== 1 || q.eco.pop !== people - 1) out.push(`after ${T.mageTime} s: ${Y.mageCount(w, 0)} mages, ${people - q.eco.pop} villagers fewer`);
    ticks(T.mageTime / 5 + 4, () => Y.tickAcademies(w, 5));
    if (Y.mageCount(w, 0) !== 1 || (q.academy.left ?? null) !== null || Y.wyrdOf(w, 0) !== 19) out.push('another was trained by itself');
    // no limit by rank or by city: past the eight the two cities once held
    for (let i = 0; i < 10; i++) { Y.startTraining(w, q); ticks(T.mageTime / 5, () => Y.tickAcademies(w, 5)); }
    if (Y.mageCount(w, 0) <= 8) out.push(`training stopped at ${Y.mageCount(w, 0)} mages`);
    if (Y.trainWhy(w, q)) out.push(`with many mages it says ${Y.trainWhy(w, q)}`);
    w.wyrd[0] = 0;
    if (Y.trainWhy(w, q) !== 'Waiting for wyrdstone') out.push(`no stone: ${Y.trainWhy(w, q)}`);
    w.wyrd[0] = 5; FACTIONS[0].gold = 10;
    if (Y.trainWhy(w, q) !== 'Waiting for gold') out.push(`no gold: ${Y.trainWhy(w, q)}`);
    FACTIONS[0].gold = 1000;
    q.eco.pop = T.minFolk - 1;
    city(c, 400);
    if (Y.trainWhy(w, q) !== 'No villager to spare') out.push(`too few people: ${Y.trainWhy(w, q)}`);
    return out;
  }));

  await check('the first mage: once for you with herald, bells, chronicle and a Needs-you line, never again after a load; a house\'s first once', () => scratch(async (w, FACTIONS) => {
    const out = [], A = await import('./world/alerts.js'), SV = await import('./world/save.js');
    const m = plainMage(w, w.home, 0);
    Y.firstMage(w, 0, m, w.home);
    Y.firstMage(w, 0, plainMage(w, w.home, 0), w.home);
    const heralds = w.told.filter(h => /first mage/.test(h.title));
    if (heralds.length !== 1 || heralds[0]?.person !== m) out.push(`${heralds.length} heralds for your first mage`);
    if (!w.heard.includes('bells')) out.push('no bells');
    if (!w.chronicle.some(e => /first mage/.test(e.text))) out.push('nothing in the chronicle');
    if (!A.alerts(w).some(a => a.muster && a.text.includes(m.name))) out.push('no Needs-you line that opens the Muster');
    const h = FACTIONS.find(H => H.index > 0 && H.alive && !H.bandit), seat = h.seat;
    Y.firstMage(w, h.index, plainMage(w, seat, h.index), seat);
    Y.firstMage(w, h.index, plainMage(w, seat, h.index), seat);
    if (w.told.filter(x => x.title === `${h.name} has a mage`).length !== 1) out.push('a house\'s first mage should send one herald');
    const data = JSON.parse(JSON.stringify(SV.snapshot(w))), told = [];
    const again = SV.loadGame(data, new Proxy({ herald: x => told.push(x) }, { get: (o, k) => (k in o ? o[k] : () => null) }));
    again.hooks = new Proxy({ herald: x => told.push(x) }, { get: (o, k) => (k in o ? o[k] : () => null) });
    Y.firstMage(again, 0, plainMage(again, again.home, 0), again.home);
    if (told.length) out.push('told again after a load');
    return out;
  }));

  await check('a house lays the Academy only as a duke with a city and the stone, pays it, and takes as long as you to raise it', () => scratch((w, FACTIONS) => {
    const out = [], h = FACTIONS.find(H => H.index > 0 && H.alive && !H.bandit), p = h.seat, e = p.eco;
    Y.houseWants(w, p, h.index);
    if (e.wantAcademy) out.push('a house below Duke wants an Academy');
    give(w, h.index, 11);
    e.pop = 160; h.gold = 5000;
    Object.assign(e.stock, { stone: 900, planks: 400, iron: 200 });
    Y.houseBuilt(w, p, h.index);
    Y.houseBuilt(w, p, h.index);
    if (!Y.isCity(p)) out.push(`a duke house with the people, gold and goods did not raise its castle keep (keepBought ${e.keepBought})`);
    const goods = 900 - e.stock.stone, gold = 5000 - h.gold;
    if (goods !== 240 || gold !== 1020) out.push(`the keep cost a house ${gold} gold and ${goods} stone, not 1020 and 240`);
    w.wyrd = { [h.index]: 5 };
    Y.houseWants(w, p, h.index);
    if (e.wantAcademy) out.push('wants one with five wyrdstone');
    w.wyrd[h.index] = 7;
    Y.houseWants(w, p, h.index);
    if (!e.wantAcademy) out.push(`does not want one: ${Y.academyRule(w, p, h.index)}`);
    e.buildings.academy = 1; e.founded = 'academy';
    Y.houseBuilt(w, p, h.index);
    if (Y.wyrdOf(w, h.index) !== 1) out.push(`founding left ${Y.wyrdOf(w, h.index)} of 7 wyrdstone`);
    if (Y.academyStands(w, p)) out.push('its Academy stood at once');
    w.time += T.academyBuild;
    if (!Y.academyStands(w, p)) out.push('its Academy never stood');
    return out;
  }));
}

// ---- the mage as a person (specs/V3_2_THE_MAGE.md, world/mages.js) ----

// What is wrong with the mages of world w as they stand (checks 1 to 3): used on the live world and on scratch ones.
function mageProblems(w, S, G, P) {
  const out = [];
  for (const m of w.people.filter(p => p.magic && p.alive && !p.gone)) {
    const M = m.magic;
    if (!M.north) {
      if (!(M.level >= 1 && M.xp >= 0 && M.level === G.captainLevel(M.xp))) out.push(`${m.name}: level ${M.level} with ${M.xp} xp`);
      for (const k of M.spells) if (k !== 'bolt' && !S.SPELLS[k]) out.push(`${m.name} knows '${k}', which is no spell`);
      const basics = { cleric: 'mend', wizard: 'firebolt', sorcerer: 'wither' };
      if (M.school === 'mage') { for (const k of ['bolt', 'mend', 'firebolt', 'wither']) if (!M.spells.includes(k)) out.push(`${m.name}, unschooled, does not know ${k}`); }
      else for (const k of ['bolt', 'mend', 'firebolt', 'wither']) if (M.spells.includes(k) !== (k === 'bolt' || k === basics[M.school])) out.push(`${m.name} (${M.school}) ${M.spells.includes(k) ? 'knows' : 'lost'} ${k}`);
    }
    if (m.kind !== 'mage') continue;
    if (w.pois.some(q => q.vassal && q.vassal === m.id) || m.spouse || m.council) out.push(`${m.name}, a mage not raised, holds a place, is married or sits on a council`);
    if (w.armies.some(a => !a.gone && a.units.some(u => u.pid === m.pid))) out.push(`${m.name} is among an army's units`);
    const inArmy = w.armies.filter(a => !a.gone && a.riders?.includes(m.pid)).length, inPlace = w.pois.filter(q => q.riders?.includes(m.pid)).length;
    const inHost = !inArmy && (w.hosts || []).some(H => H.riders?.includes(m.pid)) && !inPlace;
    const states = [inArmy, inPlace, m.hold ? 1 : 0, P.hurtLeft(w, m) ? 1 : 0, m.walking ? 1 : 0, inHost ? 1 : 0, !inArmy && !inPlace && P.fightOf(w, m.pid) ? 1 : 0].filter(Boolean);
    if (m.side !== null && states.length !== 1 && w.pois.some(q => q.owner === m.side)) out.push(`${m.name} is in ${states.length} places at once or in none`);
  }
  return out;
}

// ---- the three schools (specs/V3_4_THE_THREE_SCHOOLS.md), checks 1 to 8, 10 and 11 (9 is tools/housesim's report) ----
const lastSchool = new WeakMap();
function schoolProblems(w, S) {
  const out = [], B = { cleric: 'mend', wizard: 'firebolt', sorcerer: 'wither' };
  for (const m of w.people.filter(p => p.magic && p.alive)) {
    const M = m.magic, school = M.school || 'mage';
    if (!['mage', 'cleric', 'wizard', 'sorcerer'].includes(school)) out.push(`${m.name}: school '${school}'`);
    const was = lastSchool.get(m);
    if (was && was !== 'mage' && was !== school) out.push(`${m.name} was a ${was} and is now a ${school}`);
    lastSchool.set(m, school);
    if (!M.north && school !== 'mage') for (const k of ['mend', 'firebolt', 'wither']) if (M.spells.includes(k) && k !== B[school]) out.push(`${m.name}, a ${school}, still knows ${k}`);
  }
  return out;
}

async function schoolChecks(live) {
  group = 'Magic';
  const S = await import('./world/schools.js'), M = await import('./world/mages.js'), Y = await import('./world/wyrd.js'), C = await import('./world/captains.js');
  const U = await import('./world/muster.js'), H = await import('./world/holdings.js'), E = await import('./economy.js'), SV = await import('./world/save.js');
  const P = await import('./world/people.js');
  const { World } = await import('./world/world.js');
  const T = S.SCHOOL_T;
  const scratch = fn => withScratchHouses(async FACTIONS => {
    const w = new World(7, {}, { size: 'normal', aggression: 'normal' });
    w.hooks = new Proxy({ watching: () => null }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    w.log = () => {};
    return fn(w, FACTIONS);
  });
  // a duke: twelve places yours (the rest left as numbers), and the first of them with the buildings asked for
  const duke = (w, FACTIONS, builds = ['academy']) => {
    const mine = w.pois.filter(p => p.owner === null && p.kind !== 'camp' && p.kind !== 'crown' && p.eco).sort((a, b) => (b.kind === 'village') - (a.kind === 'village')).slice(0, 12);
    for (const p of mine) p.owner = 0;
    if (w.rank !== 'Duke') throw new Error(`could not make a duke (${w.rank})`);
    FACTIONS[0].gold = 5000;
    builds.forEach((k, i) => { mine[i].eco.buildings[k] = 1; });
    return mine;
  };
  const at = (w, m, p) => { for (const q of w.pois) if (q.riders?.includes(m.pid)) q.riders = q.riders.filter(x => x !== m.pid); (p.riders ||= []).push(m.pid); };
  const ticks = (w, secs) => { for (let t = 0; t < secs; t += 5) { w.time += 5; S.tickSchools(w, 5); } };
  const schooled = (w, school, p) => { const m = M.makeMage(w, w.home, 0), r = S.schoolMage(w, m.pid, { p, kind: S.SCHOOLS[school].building }); if (!r.ok) throw new Error(r.why); ticks(w, T.time + 5); return m; };

  await check('every mage is a mage, cleric, wizard or sorcerer, no school is ever changed, and the schooled know no basic but their school\'s', () => schoolProblems(live, S).slice(0, 6));

  await check('the V3-4 fixture loads with all three schools, a training in hand, the toggles and the first of each (tools/fixtures/save-v3-4.json)', async () => {
    const SL = await import('./world/saveslots.js');
    return withLoaded(SL.migrate(await fixture('save-v3-4.json')), q => {
      const out = [], mine = q.people.filter(m => m.alive && m.magic && m.side === 0);
      for (const k of ['cleric', 'wizard', 'sorcerer']) { if (!mine.some(m => m.magic.school === k)) out.push(`no ${k}`); if (!q.firstSchool?.[0]?.[k]) out.push(`no first ${k}`); }
      const T = mine.find(m => m.magic.training);
      if (!T || !(T.magic.training.left > 0)) out.push('no training in hand');
      if (!q.pois.some(p => p.school?.cathedral?.take && p.school.cathedral.pid === T?.pid)) out.push('the Cathedral does not say whom it schools, or its toggle is off');
      return [...out, ...schoolProblems(q, S)].slice(0, 6);
    });
  });

  await check('the Observatory and the Conclave: a duke, then an Academy, then one each, in a village of 100', () => scratch((w, FACTIONS) => {
    const out = [], t = w.home.town, say = (got, want) => { if (got !== want) out.push(`said ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
    for (const kind of ['observatory', 'conclave']) say(S.schoolRule(w, w.home, 0, kind), 'From the rank of Duke');
    const mine = duke(w, FACTIONS, []);
    say(S.schoolRule(w, w.home, 0, 'observatory'), 'Needs an Academy in your realm');
    mine[0].eco.buildings.academy = 1;
    say(S.schoolRule(w, w.home, 0, 'observatory'), null);
    say(S.schoolRule(w, w.home, 0, 'conclave'), null);
    if (t.greatRule && t.population < 100) say(t.canPlace('observatory', 60, 60, { free: true }).reason, 'Needs a village of 100 people');
    mine[1].eco.buildings.observatory = 1;
    mine[2].eco.buildings.conclave = 1;
    say(S.schoolRule(w, w.home, 0, 'observatory'), 'Your realm has its Observatory');
    say(S.schoolRule(w, w.home, 0, 'conclave'), 'Your realm has its Conclave');
    return out;
  }));

  await check('schooling takes the fee, moves the mage there, and in its time sets the school and forgets two basics; in training he is not free and on no muster', () => scratch((w, FACTIONS) => {
    const out = [], [, o] = duke(w, FACTIONS, ['academy', 'observatory']), m = M.makeMage(w, w.home, 0), gold = FACTIONS[0].gold;
    const r = S.schoolMage(w, m.pid, { p: o, kind: 'observatory' });
    if (!r.ok) return [r.why];
    if (T.fee !== 1000 || gold - FACTIONS[0].gold !== T.fee) out.push(`took ${gold - FACTIONS[0].gold} gold (fee ${T.fee})`);
    if (!o.riders?.includes(m.pid) || w.home.riders?.includes(m.pid)) out.push('not moved to the Observatory');
    if (P.free(w, m)) out.push('free while in training');
    if (U.defaultRiders(w, null, o).has(`r:${m.pid}`)) out.push('ticked on a muster while in training');
    if (S.canSchool(w, m.pid, { p: o, kind: 'observatory' }).ok) out.push('may be schooled twice at once');
    ticks(w, T.time - 5);
    if (m.magic.school !== 'mage') out.push('schooled too soon');
    ticks(w, 10);
    if (m.magic.school !== 'wizard' || m.magic.training) out.push(`after ${T.time} s: ${m.magic.school}`);
    if (String(m.magic.spells) !== 'bolt,firebolt') out.push(`knows ${m.magic.spells}`);
    if (o.school?.observatory?.pid) out.push('the Observatory still says it is schooling');
    if (!w.firstSchool?.[0]?.wizard) out.push('the first wizard was not noted');
    if (S.canSchool(w, m.pid, { p: o, kind: 'observatory' }).why !== 'Already a wizard') out.push(`again: ${S.canSchool(w, m.pid, { p: o, kind: 'observatory' }).why}`);
    return out;
  }));

  await check('losing the town or the building ends a training: still a plain mage, the fee gone, no purse below nothing', () => scratch((w, FACTIONS) => {
    const out = [], [, o, c] = duke(w, FACTIONS, ['academy', 'observatory', 'cathedral']);
    const a = M.makeMage(w, w.home, 0), b = M.makeMage(w, w.home, 0);
    FACTIONS[0].gold = T.fee * 2;
    S.schoolMage(w, a.pid, { p: o, kind: 'observatory' });
    S.schoolMage(w, b.pid, { p: c, kind: 'cathedral' });
    o.owner = w.houses.find(h => h.index > 0 && h.alive && !h.bandit).index;
    c.eco.buildings.cathedral = 0;
    ticks(w, T.time + 10);
    for (const m of [a, b]) if (m.magic.school !== 'mage' || m.magic.training) out.push(`${m.name}: ${m.magic.school}, training ${!!m.magic.training}`);
    if (FACTIONS[0].gold !== 0) out.push(`purse ${FACTIONS[0].gold}`);
    return out;
  }));

  await check('"take new mages" at two buildings: three plain mages schooled in turn, the Cathedral first; with it off, none', () => scratch((w, FACTIONS) => {
    const out = [], [, c, o] = duke(w, FACTIONS, ['academy', 'cathedral', 'observatory']);
    const three = [0, 1, 2].map(() => M.makeMage(w, w.home, 0));
    ticks(w, T.time + 10);
    if (three.some(m => m.magic.school !== 'mage' || m.magic.training)) out.push('schooled with both toggles off');
    S.toggleTake(w, c, 'cathedral');
    S.toggleTake(w, o, 'observatory');
    ticks(w, T.time * 2 + 20);
    const got = three.map(m => m.magic.school).sort().join();
    if (got !== 'cleric,cleric,wizard') out.push(`the three came out ${got}`);
    return out;
  }));

  await check('the Observatory: crafting 8% faster in your villages and a house\'s places, and the boost goes with it', () => scratch((w, FACTIONS) => {
    const out = [], [, o] = duke(w, FACTIONS, ['academy']), t = w.home.town, b = { B: E.BUILDINGS.carpenter, level: 1 };
    const plain = t.speed(b);
    o.eco.buildings.observatory = 1;
    if (t.craftBoost && Math.abs(t.speed(b) / plain - (1 + T.craft)) > 1e-9) out.push(`a carpenter works ${(t.speed(b) / plain).toFixed(3)}×`);
    if (t.speed({ B: E.BUILDINGS.farm, level: 1 }) !== plain) out.push('a farm was sped too');
    const run = craft => { const q = { ...o, eco: structuredClone(o.eco) }; q.eco.buildings = { carpenter: 1, house: 20 }; q.eco.pop = 60; q.eco.stock = { wood: 5000, food: 5000 }; q.eco.focus = 'farming'; q.eco.aheadAt = 1e12; H.runEconomy(q, 30, { craft }); return q.eco.stock.planks || 0; };
    const without = run(0), with_ = run(S.craftBoost(w, 0));
    if (!without || Math.abs(with_ / without - (1 + T.craft)) > 0.01) out.push(`a place made ${without.toFixed(2)} planks without and ${with_.toFixed(2)} with`);
    const h = w.houses.find(x => x.index > 0 && x.alive && !x.bandit);
    o.owner = h.index;
    if (S.craftBoost(w, 0) !== 0 || S.craftBoost(w, h.index) !== T.craft) out.push(`after it is taken: you ${S.craftBoost(w, 0)}, them ${S.craftBoost(w, h.index)}`);
    return out;
  }));

  await check('the Conclave: your spies caught half as often and back sooner, a house\'s guards its places, and the report names who waits', () => scratch((w, FACTIONS) => {
    const out = [], [, c] = duke(w, FACTIONS, ['academy']), h = w.houses.find(x => x.index > 0 && x.alive && !x.bandit);
    const seat = h.seat;
    seat.seen = true;
    const risk = w.spyRisk(seat);
    const time = () => { const n = w.spies.length; if (!w.sendSpy(seat)) return NaN; const s = w.spies.pop(); return w.spies.length === n ? s.back - w.time : NaN; };
    const slow = time();
    const other = w.pois.find(q => q.owner === h.index && q !== seat && q.eco);
    if (other) {
      const before = w.spyRisk(other);
      seat.eco.buildings.conclave = 1;
      const want = Math.min(0.6, before + T.spyGuard);
      if (Math.abs(w.spyRisk(other) - want) > 1e-9) out.push(`a Conclave house's place: ${w.spyRisk(other)}, not ${want}`);
      seat.eco.buildings.conclave = 0;
    }
    const cap = P.addPerson(w, { name: 'Check Hale', side: h.index, level: 3, xp: 200, alive: true }, 'captain');
    (seat.riders ||= []).push(cap.pid);
    const rand = w.rand;
    const report = () => { seat.intel = null; w.sendSpy(seat); w.time += 600; w.rand = () => 0.999; w.tickSpies(); w.rand = rand; return seat.intel; };
    if (report()?.riders) out.push('riders named without a Conclave');
    c.eco.buildings.conclave = 1;
    if (Math.abs(w.spyRisk(seat) - risk * T.spyRisk) > 1e-9) out.push(`your risk ${w.spyRisk(seat)}, not ${risk * T.spyRisk}`);
    const fast = time();
    if (Math.abs(fast - slow * T.spyTime) > 1e-6) out.push(`out ${fast.toFixed(1)} s, not ${(slow * T.spyTime).toFixed(1)}`);
    if (!report()?.riders?.some(x => x.includes('Check Hale'))) out.push(`the report's riders: ${JSON.stringify(seat.intel?.riders)}`);
    return out;
  }));

  await check('study at their school only, home to it by themselves when the army goes, and the muster leaves them there until taken', () => scratch((w, FACTIONS) => {
    const out = [], [a, o] = duke(w, FACTIONS, ['academy', 'observatory']);
    const wiz = [0, 1, 2].map(() => schooled(w, 'wizard', o)), plain = M.makeMage(w, w.home, 0), top = M.xpFor(M.MAGE_T.studyTop);
    const study = secs => { for (let t = 0; t < secs; t += 5) M.tickMages(w, 5, q => Y.academyStands(w, q), (m, q) => S.studiesAt(w, m, q)); };
    at(w, wiz[0], w.home); at(w, plain, o);
    const x0 = wiz[0].magic.xp, p0 = plain.magic.xp, y0 = wiz[1].magic.xp;
    study(60);
    if (wiz[0].magic.xp !== x0) out.push('a wizard studied away from the Observatory');
    if (plain.magic.xp !== p0) out.push('a plain mage studied at the Observatory');
    if (!(wiz[1].magic.xp > y0)) out.push('a wizard did not study at the Observatory');
    at(w, plain, a);
    study(3600);
    if (Math.abs(wiz[1].magic.xp - top) > 1e-6 || Math.abs(plain.magic.xp - top) > 1e-6) out.push(`study went to ${wiz[1].magic.xp} and ${plain.magic.xp}, not ${top}`);
    // a host into garrison: each goes home to their school
    const host = () => { const army = w.spawnArmy(0, [{ key: 'spear', count: 30, name: 'Check' }], w.home, 'Check', 'column'); for (const m of wiz) C.board(w, army, m); return army; };
    let army = host();
    C.lodge(w, army, w.home); w.removeArmy(army);
    if (wiz.some(m => !o.riders?.includes(m.pid))) out.push('not all three went home to the Observatory');
    const rows = U.musterRows(w, w.home).filter(r => r.person?.magic?.school === 'wizard');
    if (rows.length !== 3 || rows.some(r => !r.away)) out.push(`muster rows at school: ${rows.filter(r => r.away).length} of ${rows.length}`);
    const ticked = U.defaultRiders(w, null, w.home);
    if (wiz.some(m => ticked.has(`r:${m.pid}`))) out.push('ticked while at school elsewhere');
    // no building to go to: they stay, and go the tick it stands again
    army = host();
    o.eco.buildings.observatory = 0;
    C.lodge(w, army, w.home); w.removeArmy(army);
    if (wiz.some(m => !w.home.riders?.includes(m.pid))) out.push('did not stay where the host stopped');
    o.eco.buildings.observatory = 1;
    S.tickSchools(w, 5);
    if (wiz.some(m => !o.riders?.includes(m.pid))) out.push('did not go home when it stood again');
    return out;
  }));

  await check('a save and reload keeps every school, the training in hand, each building\'s pupil and toggle, and the first of each school', () => scratch((w, FACTIONS) => {
    const out = [], [, o, c] = duke(w, FACTIONS, ['academy', 'observatory', 'cathedral']);
    const done = schooled(w, 'wizard', o), mid = M.makeMage(w, w.home, 0);
    S.schoolMage(w, mid.pid, { p: c, kind: 'cathedral' });
    ticks(w, 30);
    S.schoolState(o, 'observatory').take = true;
    const again = SV.loadGame(JSON.parse(JSON.stringify(SV.snapshot(w))), new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : () => null) }));
    const read = s => JSON.stringify([s.people.filter(p => p.magic).map(p => [p.pid, p.magic.school, p.magic.training]), s.byId[o.id].school, s.byId[c.id].school, s.firstSchool]);
    return read(w) === read(again) ? [] : [`${read(w).slice(0, 200)} came back ${read(again).slice(0, 200)}`, done.name];
  }));

  await check('a plain mage and a schooled one of the same level each know a spell the other does not (from level 2: at level 1 the school knows its basic alone)', () => scratch(async (w, FACTIONS) => {
    const out = [], B = await import('./world/spellbook.js'), [, c, o, s] = duke(w, FACTIONS, ['academy', 'cathedral', 'observatory', 'conclave']);
    const plain = M.makeMage(w, w.home, 0), by = { cleric: schooled(w, 'cleric', c), wizard: schooled(w, 'wizard', o), sorcerer: schooled(w, 'sorcerer', s) };
    if (String(by.wizard.magic.spells) !== 'bolt,firebolt') out.push(`a wizard knows ${by.wizard.magic.spells}`);
    for (let level = 1; level <= 6; level++) for (const [school, m] of Object.entries(by)) {
      for (const x of [plain, m]) Object.assign(x.magic, { xp: M.xpFor(level), level });
      while (B.owed(m) > 0 && B.learnable(m).length && B.learnSpell(w, m.pid, B.learnable(m)[0]).ok);
      if (!plain.magic.spells.some(k => !m.magic.spells.includes(k))) out.push(`level ${level}: the plain mage knows nothing a ${school} does not`);
      if (level > 1 && !m.magic.spells.some(k => !plain.magic.spells.includes(k))) out.push(`level ${level}: the ${school} knows nothing the plain mage does not`);
    }
    return out.slice(0, 6);
  }));

  await check('the Academy lists every mage of any school, held or away, and none of another side\'s', () => scratch(async (w, FACTIONS) => {
    const out = [], Y2 = await import('./world/wyrd.js'), [, c, o, s] = duke(w, FACTIONS, ['academy', 'cathedral', 'observatory', 'conclave']);
    const plain = M.makeMage(w, w.home, 0), all = [plain, schooled(w, 'cleric', c), schooled(w, 'wizard', o), schooled(w, 'sorcerer', s)];
    const theirs = M.makeMage(w, w.home, 0);
    theirs.side = 1;
    plain.hold = { at: w.pois.find(p => p.owner !== 0).id, since: w.time };
    const list = Y2.mageList(w, 0);
    if (all.some(m => !list.some(r => r.pid === m.pid))) out.push(`listed ${list.length} of ${all.length} mages`);
    if (list.some(r => r.pid === theirs.pid)) out.push('another side\'s mage is listed');
    const words = list.map(r => r.word).sort().join();
    if (words !== 'cleric,mage,sorcerer,wizard') out.push(`schools shown: ${words}`);
    if (list.some(r => !r.level || !r.where)) out.push('a row says no level or no whereabouts');
    return out;
  }));

  await check('the Academy trains and lists; a school is offered only at its own building, never at the Academy or on a mage\'s card', async () => {
    const H = await import('./townhud.js'), P2 = await import('./sheet/people.js'), out = [];
    const hud = hooks => Object.assign(Object.create(H.TownHud.prototype), { town: { hostile: null, placeName: 'Check', jobs: () => 0, staffed: () => 0, upgradeInfo: () => null }, can: () => true, hooks });
    const panel = (kind, hooks) => {
      const h = hud(hooks);
      h.upgradeHtml = () => '';
      return h.buildingHtml({ kind, B: E.BUILDINGS[kind], state: 'active', level: 1, off: new Set(), store: {} });
    };
    const academy = panel('academy', { academy: () => ({}), school: () => ({ shown: true }) });
    if ((academy.match(/data-act="trainmage"/g) || []).length !== 1) out.push('the Academy has not exactly one Train a mage button');
    if (!/data-f="magelist"/.test(academy)) out.push('the Academy has no list of mages');
    if (/data-act="(school:|teachall|bypath|choosers)|data-f="school/.test(academy)) out.push('the Academy still offers schooling or choices');
    for (const kind of S.KINDS) if (!/data-f="schoollist"/.test(panel(kind, { school: () => ({ shown: true }) }))) out.push(`the ${kind} offers no schooling`);
    const rows = hud({ mages: () => [1, 2].map(pid => ({ pid, name: `Mage ${pid}`, word: 'wizard', level: 2, where: 'Check', choose: '', face: 'M' })) }).field('magelist');
    if ((rows.match(/data-act="magepage:\d+"/g) || []).length !== 2 || !/Wizard · level 2/.test(rows)) out.push('the list does not give each mage a row with school and level that opens their page');
    const w = { time: 0, pois: [], byId: {}, people: [] }, m = { pid: 1, alive: true, side: 0, kind: 'mage', name: 'Una', magic: { school: 'mage', spells: ['bolt'], level: 1 } };
    if (/data-act="school:/.test(P2.people.schoolBlock.call({ w }, m))) out.push('a mage\'s card still offers a school');
    return out;
  });
}

async function mageChecks(live) {
  group = 'Mages';
  const S = await import('./spells.js'), G = await import('./battle.js'), P = await import('./world/people.js'), M = await import('./world/mages.js'), C = await import('./world/captains.js');
  const U = await import('./world/muster.js'), E = await import('./economy.js'), SV = await import('./world/save.js');
  const { World } = await import('./world/world.js');
  const scratch = fn => withScratchHouses(async FACTIONS => {
    const w = new World(7, {}, { size: 'normal', aggression: 'normal' });
    w.hooks = new Proxy({ watching: () => null }, { get: (o, k) => (k in o ? o[k] : () => {}) });
    w.log = () => {};
    // (men at home for a host to take: a new campaign begins with nobody under arms, world.js OPENING)
    if (w.home.town && !w.home.town.battle.regs.some(r => r.side === 0 && !r.gone)) w.home.town.battle.addRegiment(0, 'sword', 0, -24, Math.PI, { count: 20, name: "Lord's retinue" }).retinue = true;
    return fn(w, FACTIONS);
  });
  const flat = () => 0;
  flat.cached = true; flat.raw = flat;
  const field = () => new G.Battle(flat, 3, { deploy: false, homes: [{ x: 0, z: 240 }, { x: 0, z: -240 }] });
  // free places made yours, your places run as villages (as a test world takes them)
  const take = (w, p) => { const a = w.spawnArmy(0, [{ key: 'spear', count: 30, name: 'Check spears' }], w.home, 'Check host', 'column'); a.last = w.home; w.capture(p, a); delete p.undecided; return p; };
  const freeVillage = (w, but = []) => w.pois.find(q => q.owner === null && q.kind === 'village' && !but.includes(q));

  await check('the V3-2 fixture loads with its mages: waiting, held, hurt, in an army, walking, a house\'s, and one raised to lord (tools/fixtures/save-v3-2.json)', async () => {
    const SL = await import('./world/saveslots.js');
    return withLoaded(SL.migrate(await fixture('save-v3-2.json')), w => {
      const out = [], mages = w.people.filter(m => m.alive && m.magic), mine = mages.filter(m => m.side === 0);
      const want = {
        waiting: mine.some(m => m.kind === 'mage' && !m.hurtUntil && w.pois.some(q => q.riders?.includes(m.pid))),
        held: mine.some(m => m.hold),
        hurt: mine.some(m => m.hurtUntil > w.time),
        'in an army': mine.some(m => w.armies.some(a => !a.gone && a.riders?.includes(m.pid))),
        walking: mine.some(m => m.walking),
        'a house\'s': mages.some(m => m.side > 0),
        'a lord': mine.some(m => m.kind === 'vassal' && m.magic.level >= 3),
      };
      for (const [k, has] of Object.entries(want)) if (!has) out.push(`no mage ${k}`);
      if (mages.some(m => !m.magic.spells?.includes('wither') && m.magic.school === 'mage')) out.push('a mage lost their spells');
      return out;
    });
  });

  await check('every mage in the world as he stands: level and spells, never in a place or a unit, in exactly one spot', () => mageProblems(live, S, G, P).slice(0, 6));

  await check('made from one villager of the place (a man with a name keeps his record), waiting there, Wither among their spells', () => scratch(w => {
    const out = [], t = w.home.town;
    const pop = t.population, people = w.people.length;
    const m = M.makeMage(w, w.home, 0);
    if (!m) return ['nobody was made'];
    if (t.population !== pop - 1 || w.people.length !== people + 1) out.push(`people ${pop}→${t.population}, records ${people}→${w.people.length}`);
    if (!w.home.riders?.includes(m.pid) || m.kind !== 'mage' || m.side !== 0) out.push('not waiting where made, as your mage');
    if (!/ of /.test(m.name)) out.push(`named ${m.name}`);
    const v = t.villagers.find(o => o.state !== 'soldier');
    const rec = P.addPerson(w, { name: 'Wenna Holt', sex: 'f', side: 0, home: w.home.id, reg: null, away: null, seen: null, deeds: [], xp: 0 }, 'folk');
    for (const o of t.villagers) o.state = o === v ? 'idle' : 'soldier';
    v.pid = rec.pid;
    const count = w.people.length, n = M.makeMage(w, w.home, 0);
    if (n !== rec || rec.kind !== 'mage' || rec.name !== 'Wenna Holt' || w.people.length !== count) out.push('the remembered villager did not become the mage');
    out.push(...mageProblems(w, S, G, P));
    return out;
  }));

  await check('in battle a regiment of their own with their level\'s health and mana, reported; never among the men', () => scratch(w => {
    const out = [], m = M.makeMage(w, w.home, 0);
    M.gainXp(w, m, 160);
    const b = field();
    b.addRegiment(0, 'spear', 0, 20, Math.PI, { count: 30 });
    b.addRegiment(1, 'spear', 0, -20, 0, { count: 30 });
    C.fieldRiders(w, b, 0, [m.pid], b.regs.filter(r => r.side === 0), 0);
    const r = b.regs.find(q => q.mageRider === m.pid);
    if (!r) return ['no regiment for the mage'];
    if (!r.fireAtWill) out.push('does not start with Fire at will on: left alone, a mage would stand idle');
    if (r.manaMax !== M.mageMana(m) || r.soldiers[0].hp !== M.mageHp(m) || m.magic.level !== 3) out.push(`level ${m.magic.level}: health ${r.soldiers[0].hp} (${M.mageHp(m)}), mana ${r.manaMax} (${M.mageMana(m)})`);
    if (!b.ridersOf(0).some(R => R.person === m)) out.push('not among the battle\'s riders');
    if (b.veterans(0).some(v => v.reg === r)) out.push('counted among the veterans');
    const t = w.home.town;
    C.fieldRiders(w, t.battle, 0, [m.pid], t.garrison(), 0);
    if (t.garrison().some(q => q.T.mage)) out.push('the village garrison counts the mage');
    if (t.survivorsOf({ regs: t.battle.regs.filter(q => q.side === 0) }).some(u => u.key === 'mage')) out.push('a mage became a unit');
    C.leaveField(w, t.battle);
    if (t.battle.regs.some(q => q.T.mage && !q.gone)) out.push('the mage\'s regiment stayed after the fight');
    return out;
  }));

  await check('Wither: some men weaken, armour or none, and nerve never goes below Terror\'s floor', () => {
    const b = field();
    b.checkWinner = false;
    const e = b.addRegiment(1, 'sword', 0, -30, 0, { count: 40 });
    const r = b.addRiderMage(0, { name: 'Check mage', alive: true }, { name: 'Check mage', level: 1, hp: 40, mana: 100, spells: ['bolt', 'wither'], look: 'mage_wizard' });
    r.x = r.cx = 0; r.z = r.cz = 20; r.soldiers[0].x = 0; r.soldiers[0].z = 20;
    r.fireAtWill = false;
    b.step(0.05);
    const hp = () => e.soldiers.reduce((n, s) => n + (s.alive ? s.hp : 0), 0), before = hp();
    if (!b.castSpell([r], 'wither', e)) return ['the cast was refused'];
    for (let t = 0; t < 14; t += 0.05) b.step(0.05);
    const lost = before - hp(), out = [];
    if (lost < 100 || lost > 200) out.push(`Wither took ${Math.round(lost)} health (about 180)`);
    if (e.morale < b.moraleTop(e) * S.SPELLS.terror.floor - 1e-6) out.push(`nerve ${Math.round(e.morale)} below the floor`);
    return out;
  });

  await check('raised to lord the same person, a vassal who keeps their magic and rides a mounted regiment', () => scratch(w => {
    const out = [], q = freeVillage(w);
    take(w, q);
    const m = M.makeMage(w, w.home, 0), pid = m.pid;
    if (w.knightable().includes(m)) out.push('a mage of level 1 may be raised');
    M.gainXp(w, m, 160);
    if (!w.knightable().includes(m)) return [...out, 'a mage of level 3 may not be raised'];
    const v = w.knight(q, m);
    if (!v || v.pid !== pid || v.kind !== 'vassal' || !v.magic) return [...out, 'not the same person, a vassal with magic'];
    const b = field();
    b.addRegiment(0, 'spear', 0, 20, Math.PI, { count: 30 });
    C.fieldRiders(w, b, 0, [v.pid], b.regs.filter(r => r.side === 0), 0);
    const r = b.regs.find(x => x.mageRider === v.pid);
    if (!r || r.T.key !== 'magelord' || !r.T.mounted) out.push('does not ride as a mounted mage');
    else if (r.soldiers[0].hp !== M.mageHp(v) + 25) out.push(`mounted health ${r.soldiers[0].hp}`);
    return out;
  }));

  await check('a house sends its free mages with hosts of 150 or more, and none with a small one', () => scratch((w, FACTIONS) => {
    const out = [], h = FACTIONS.find(H => H.index > 0 && H.alive && !H.bandit), seat = h.seat;
    const a1 = M.makeMage(w, seat, h.index), a2 = M.makeMage(w, seat, h.index);
    const small = w.spawnArmy(h.index, [{ key: 'spear', count: 100, name: 'Check' }], seat, 'Small');
    if (small.riders.includes(a1.pid) || small.riders.includes(a2.pid)) out.push('a mage rode with 100 men');
    w.removeArmy(small);
    const big = w.spawnArmy(h.index, [{ key: 'spear', count: 160, name: 'Check' }], seat, 'Big');
    if (!big.riders.includes(a1.pid) || !big.riders.includes(a2.pid)) out.push('the free mages did not ride with 160 men');
    return out;
  }));

  await check('a house trains mages as long as it can pay, with no limit on their number, as you do', () => scratch(async (w, FACTIONS) => {
    const Y = await import('./world/wyrd.js'), h = FACTIONS.find(H => H.index > 0 && H.alive && !H.bandit), seat = h.seat, maker = Y.MAGE_MAKER.make;
    Object.assign(seat.eco, { keepBought: 2, pop: 160 });
    seat.eco.buildings.academy = 1;
    w.wyrd = { [h.index]: 20 }; h.gold = 20000;
    Y.MAGE_MAKER.make = M.makeMage;
    try { for (let i = 0; i < (Y.WYRD_T.mageTime / 5) * 12; i++) Y.tickAcademies(w, 5); } finally { Y.MAGE_MAKER.make = maker; }
    const n = Y.mageCount(w, h.index);
    return n > 6 ? [] : [`${h.short} has only ${n} mages: ${Y.trainWhy(w, seat)}`];
  }));

  await check('the Muster\'s mage line: its tick is the free mages waiting at this place, never one riding with another host; the rest wait elsewhere', () => scratch(w => {
    const out = [], q = freeVillage(w);
    take(w, q);
    const home = [0, 1, 2].map(() => M.makeMage(w, w.home, 0)), away = M.makeMage(w, q, 0), gone = M.makeMage(w, q, 0);
    const first = U.musterHost(w, q, new Set([`r:${gone.pid}`, ...U.defaultPicks(U.musterRows(w, q).filter(r => r.group !== 'riders'))]));
    if (!first.ok) return [`could not muster the first host: ${first.why}`];
    const rows = U.musterRows(w, w.home), row = m => rows.find(r => r.key === `r:${m.pid}`);
    if (home.some(m => !row(m).here)) out.push('a free mage waiting here is not under the tick');
    if (row(away).here || row(away).away !== q) out.push('a mage waiting elsewhere is under the tick, or not named as away');
    if (row(gone) && (row(gone).here || row(gone).away)) out.push('a mage riding with another host may be taken by the line');
    const picks = U.defaultRiders(w, null, w.home);
    if (home.some(m => !picks.has(`r:${m.pid}`)) || picks.has(`r:${away.pid}`) || picks.has(`r:${gone.pid}`)) out.push(`ticked as it starts: ${[...picks]}`);
    // March out takes the same mages from the town, and they are drawn and counted where they wait
    const here = U.freeMagesAt(w, w.home).map(m => m.pid).sort(), drawn = M.magesIn(w, w.home).map(m => m.pid);
    if (here.join() !== home.map(m => m.pid).sort().join() || home.some(m => !drawn.includes(m.pid))) out.push(`March out takes ${here}, the town shows ${drawn}`);
    const regs = w.home.town.garrison().filter(r => !r.gone);
    if (regs.length) {
      const army = w.muster(w.home, regs, { riders: here });
      if (!army || here.some(pid => !army.riders.includes(pid))) out.push('the mages did not march out with the men');
    }
    return out;
  }));

  await check('a mage waiting in your village stands there as a regiment of their own, and leaves its field when they leave', () => scratch(async w => {
    const { seatMages } = await import('./world/captains.js'), out = [], m = M.makeMage(w, w.home, 0), b = w.home.town.battle;
    const stands = () => b.regs.filter(r => r.side === 0 && !r.gone && r.T.mage && r.mageRider === m.pid).length;
    seatMages(w, w.home);
    seatMages(w, w.home);
    if (stands() !== 1) out.push(`${stands()} regiments of theirs at home`);
    if (w.home.town.garrison().some(r => r.T.mage)) out.push('a mage is counted as garrison');
    w.home.riders = w.home.riders.filter(x => x !== m.pid);
    seatMages(w, w.home);
    if (stands()) out.push('still on the field after leaving');
    return out;
  }));

  await check('a mage\'s new level says where it came from, in the log and on screen', () => scratch(w => {
    const out = [], said = [], m = M.makeMage(w, w.home, 0);
    w.log = t => said.push(t);
    w.hooks.levelUp = t => said.push(`screen: ${t}`);
    M.tickMages(w, 60 * 11, () => true, () => true);
    if (!said.some(t => t.startsWith('screen:') && /by study at/.test(t))) out.push(`study said ${said.join(' | ') || 'nothing'}`);
    said.length = 0;
    M.battleXp(w, m, { kills: 100, healed: 0, casts: {}, won: true, died: false }, 'a check field');
    if (!said.some(t => t.startsWith('screen:') && /from the fighting at a check field/.test(t))) out.push(`the fight said ${said.join(' | ') || 'nothing'}`);
    return out;
  }));

  // ---- the campaign half of V3-3 (rules 42 and 43, check 10) ----
  const seatsOf = (battle, side) => battle.regs.filter(r => r.side === side && r.T.mage && !r.gone).map(r => r.mageRider).sort((a, b) => a - b).join();
  const enemy = (w, FACTIONS) => { const h = FACTIONS.find(H => H.index > 0 && H.alive && !H.bandit && !H.invader); w.declareWar(h.index, 0, true); return h; };

  await check('in a storm your host\'s mages and the place\'s both take the field, each a regiment of their own with Fire at will on', () => scratch((w, FACTIONS) => {
    const out = [], h = enemy(w, FACTIONS), p = w.pois.find(q => q.owner === h.index && q.eco && q !== h.seat) || h.seat;
    const mine = [M.makeMage(w, w.home, 0), M.makeMage(w, w.home, 0)], theirs = M.makeMage(w, p, h.index);
    p.garrison = [{ key: 'spear', count: 30, name: 'Check spears' }];
    const a = w.spawnArmy(0, [{ key: 'spear', count: 60, name: 'Check spears' }], p, 'Check host', 'column');
    for (const m of mine) C.board(w, a, m);
    w.storm({ kind: 'assault', army: a, poi: p });
    const b = p.town?.battle;
    if (!b) return ['no battle was laid out'];
    if (seatsOf(b, 0) !== mine.map(m => m.pid).sort((x, y) => x - y).join()) out.push(`your mages on the field: ${seatsOf(b, 0) || 'none'}`);
    if (seatsOf(b, 1) !== String(theirs.pid)) out.push(`the place's mages on the field: ${seatsOf(b, 1) || 'none'}`);
    if (b.regs.some(r => r.T.mage && !r.fireAtWill)) out.push('a mage starts with Fire at will off');
    return out;
  }));

  await check('when your village is attacked the mages waiting there and the raiders\' mages both take the field', () => scratch((w, FACTIONS) => {
    const out = [], h = enemy(w, FACTIONS), q = freeVillage(w);
    take(w, q);
    const mine = M.makeMage(w, q, 0), theirs = M.makeMage(w, h.seat, h.index);
    const raid = w.spawnArmy(h.index, [{ key: 'spear', count: 50, name: 'Check raiders' }], q, 'Check raid', 'assault');
    C.board(w, raid, theirs);
    w.attackTown(raid, q, q.links[0]);
    const b = q.town.battle;
    if (seatsOf(b, 0) !== String(mine.pid)) out.push(`the village's mages on the field: ${seatsOf(b, 0) || 'none'}`);
    if (seatsOf(b, 1) !== String(theirs.pid)) out.push(`the raiders' mages on the field: ${seatsOf(b, 1) || 'none'}`);
    return out;
  }));

  await check('attackers of your village under fire from further off go for whoever is shooting', () => scratch(w => {
    const t = w.home.town, b = t.battle;
    if (b.nav.any) return null;   // (a walled home: the siege rules there)
    t.receiveAttack([{ key: 'spear', count: 30, name: 'Check raiders' }], 0.4, { mode: 'raid', name: 'Check raid' });
    const r = t.attackers.at(-1).regs[0];
    const x = b.addRegiment(0, 'archer', r.cx, r.cz - 90, 0, { count: 12, name: 'Check bows' });
    r.targetReg = null;
    r.lastHit = b.time;
    t.thinkAttackers();
    return r.targetReg === x ? [] : [`struck from 90 m, they ${r.targetReg ? `go for ${r.targetReg.name}` : 'do not answer'}`];
  }));

  await check('a fight settled by numbers says what both sides lost and what became of your mage, and the enemy\'s new friendships are not your news', () => scratch((w, FACTIONS) => {
    const out = [], h = enemy(w, FACTIONS), m = M.makeMage(w, w.home, 0), lines = [];
    w.log = t => lines.push(t);
    const a = w.spawnArmy(0, [{ key: 'spear', count: 80, name: 'Check spears' }], w.home, 'Check host', 'column');
    C.board(w, a, m);
    const e = w.spawnArmy(h.index, [{ key: 'spear', count: 40, name: 'Check foes' }], w.home, 'Check foe', 'column');
    w.autoResolve({ kind: 'field', army: a, enemy: e, defenders: e.units, poi: w.home });
    const told = lines.find(t => /settled by numbers/.test(t));
    if (!told || !/you lost \d+ of 80 men, they lost \d+ of 40\./.test(told) || !told.includes(`Your mages: ${m.name} `)) out.push(`said ${JSON.stringify(told)}`);
    if (lines.some(t => /are friends now/.test(t) && t.includes(h.short))) out.push(lines.find(t => /are friends now/.test(t)));
    return out;
  }));

  await check('a save with a mage riding in a host loads with them riding still', () => scratch(w => {
    const m = M.makeMage(w, w.home, 0);
    const a = w.spawnArmy(0, [{ key: 'spear', count: 30, name: 'Check spears' }], w.home, 'Check host', 'column');
    C.board(w, a, m);
    const again = SV.loadGame(JSON.parse(JSON.stringify(SV.snapshot(w))), new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : () => null) }));
    return again.armies.some(x => x.id === a.id && x.riders?.includes(m.pid)) ? [] : ['the mage is not in the army after loading'];
  }));

  await check('a save and reload gives back every mage, block and all', () => scratch(w => {
    const m = M.makeMage(w, w.home, 0);
    M.gainXp(w, m, 50);
    const again = SV.loadGame(JSON.parse(JSON.stringify(SV.snapshot(w))), new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : () => null) }));
    const n = again.people.find(p => p.pid === m.pid);
    if (!n || n.kind !== 'mage' || JSON.stringify(n.magic) !== JSON.stringify(m.magic)) return ['the mage came back changed or not at all'];
    return again.pois.some(q => q.riders?.includes(m.pid)) ? [] : ['not waiting anywhere after loading'];
  }));

  await check('never stood down: no pay, no pop back, still a mage when the army goes, the treasury empties and the place starves', () => scratch((w, FACTIONS) => {
    const out = [], q = freeVillage(w);
    take(w, q);
    const m = M.makeMage(w, w.home, 0), pop = w.home.town.population;
    const a = w.spawnArmy(0, [{ key: 'spear', count: 30, name: 'Check' }], w.home, 'Check', 'column');
    C.board(w, a, m);
    C.lodge(w, a, w.home);
    w.removeArmy(a);
    FACTIONS[0].gold = 0;
    w.home.town.keep.store.food = 0;
    for (let i = 0; i < 12; i++) { w.time += 5; w.tickHoldings(5); M.tickMages(w, 5, () => false); }
    if (m.kind !== 'mage' || !m.alive) out.push(`became ${m.kind}`);
    if (w.home.town.population > pop) out.push('the village grew by one');
    if (FACTIONS[0].gold < 0) out.push('the mage was paid from an empty treasury');
    if (!w.pois.some(p => p.riders?.includes(m.pid))) out.push('left nowhere');
    return out;
  }));

  await check('a mage elsewhere walks to the muster and rides when they arrive, ticked by default', () => scratch(w => {
    const out = [], q = freeVillage(w);
    take(w, q);
    const m = M.makeMage(w, q, 0);
    const picks = U.defaultPicks(U.musterRows(w, w.home), w);
    if (!picks.has(`r:${m.pid}`)) out.push('a free mage is not ticked');
    const r = U.musterHost(w, w.home, picks);
    if (!r.ok) return [...out, `could not muster: ${r.why}`];
    const H = w.hosts.at(-1);
    if (!m.walking) return [...out, 'did not set out'];
    if (!U.onTheRoad(w, H)) out.push('the host does not say they are on the road');
    w.time = m.walking.at + 1;
    U.tickHostRiders(w);
    if (m.walking || !(w.home.riders?.includes(m.pid) || w.armies.some(a => a.riders?.includes(m.pid)))) out.push('did not arrive and join');
    return out;
  }));

  await check('settled by numbers a mage counts as spearmen, and one struck down is killed, taken or hurt, then ransomed at his price', () => scratch((w, FACTIONS) => {
    const out = [], m = M.makeMage(w, w.home, 0);
    if (Math.abs(M.magePower(w, [m.pid]) - E.mageWorth(1)) > 1e-6) out.push(`worth ${M.magePower(w, [m.pid])}, not ${E.mageWorth(1)}`);
    if (C.ransomPrice(w, m) !== 260) out.push(`ransom ${C.ransomPrice(w, m)} at level 1, not 260`);
    const h = FACTIONS.find(H => H.index > 0 && H.alive && !H.bandit).index;
    C.fates(w, [{ side: 0, won: false, men: 10, riders: [{ pid: m.pid, down: true }] }, { side: h, won: true, men: 100, riders: [] }], 'Checkford');
    if (m.alive && !m.hold && !P.hurtLeft(w, m)) out.push('struck down and none the worse');
    M.tickMages(w, 5, () => false);
    out.push(...mageProblems(w, S, G, P));
    return out;
  }));
}
