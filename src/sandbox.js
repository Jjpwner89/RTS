// The combat sandbox: one fight, played live as the game fights it (battle.js TUNING), with its numbers. It changes
// nothing in the game.
// URL options: ?fight=3 (0-4), ?seed=5; in Magic mode ?a and ?b (two magic presets side by side).
//
// ?mode=magic is the Magic mode (specs/V3_3_SPELLS.md, Part A): its own fights, mages, spells and magic settings
// (spells.js MAGIC_SET), played by the same page, panes and runs. ?a and ?b name magic presets (A to D). It changes
// nothing in the game either.
import * as THREE from 'three';
import { createStage } from './stage.js';
import { drawGround } from './terrain.js';
import { Battle, TUNING, TYPES } from './battle.js';
import { BattleView } from './view.js';
import { SiegeView } from './siegeview.js';
import { buildFort } from './walls.js';
import { Controls } from './controls.js';
import { Hud } from './hud.js';
import { MAGE, MAGIC_SET, FORMS, SPELL_KEYS, SCHOOLS, schoolSpells, spellNumbers } from './spells.js';
import { spellFights, STRENGTH_STEPS as STEPS, readStrengths, saveStrengths } from './sandbox-spells.js';
import { meter, castList } from './sandbox-meter.js';
import { castHand } from './ai.js';
import { audio } from './audio.js';
import { GIANT_FIGHTS, setUp, drive, note, over, judge, giantRows, giantPanel, batchTable } from './sandbox-giants.js';

import { FILE_PASS } from './filepass.js';
import { RIDE_DRILL, ridePanel } from './sandbox-ride.js';
import { MARCH_DRILL } from './sandbox-march.js';
import { CHAMPION_DRILL, CHAMPION_SETUP, championPanel } from './sandbox-champion.js';

const params = new URLSearchParams(location.search);

// ---- the fights ----
// Each side is a list of [kind, x, z, count] on the ground; side 1 stands where side 0 does, mirrored across z = 0
// (blue holds +z facing north, red -z facing south), so counterparts face each other across the field.
const FIGHTS = [
  { name: 'Line against line', note: 'Three foot regiments a side: spear, sword, spear. 60 men each.', gap: 40, runs: 3,
    blue: [['spear', -34, 1, 60], ['sword', 0, 1, 60], ['spear', 34, 1, 60]] },
  { name: 'Knights into men-at-arms', note: 'Two regiments of knights ride 110 m onto two of men-at-arms.', gap: 0, runs: 3,
    blue: [['knight', -16, 110, 24], ['knight', 16, 110, 24]], red: [['maa', -18, 22, 40], ['maa', 18, 22, 40]] },
  { name: 'Spears against swords', note: 'Three of each, 60 men a regiment, spears on the left.', gap: 0, runs: 3,
    blue: [['spear', -34, 22, 60], ['spear', 0, 22, 60], ['spear', 34, 22, 60]], red: [['sword', -34, 22, 60], ['sword', 0, 22, 60], ['sword', 34, 22, 60]] },
  { name: 'Archers behind a line', note: 'Spears with archers behind them against swords with archers behind them.', gap: 0, runs: 3,
    blue: [['spear', -20, 22, 60], ['spear', 20, 22, 60], ['archer', 0, 38, 50]], red: [['sword', -20, 22, 60], ['sword', 20, 22, 60], ['archer', 0, 38, 50]] },
  { name: 'Storm a palisade', note: 'Foot hack their way through a timber wall held by spears and archers, to see how the breach goes.', gap: 0, runs: 2, fort: { z: -45, r: 26 },
    blue: [['sword', -24, 80, 60], ['spear', 0, 80, 60], ['sword', 24, 80, 60], ['maa', 0, 98, 40]],
    red: [['spear', -10, 36, 50], ['spear', 10, 36, 50], ['archer', 0, 52, 40]] },
  { name: 'Sally from a walled place', note: 'Your spears and men-at-arms hold a palisade while foot hack at its far side. Select them and attack: they should come out by the gate, re-form and hit as a block.', gap: 0, runs: 2, fort: { z: 45, r: 26, side: 0, hack: true },
    blue: [['spear', -8, 52, 40], ['spear', 8, 52, 40], ['maa', 0, 40, 40]],
    red: [['sword', 38, -42, 50], ['sword', 38, -56, 50]] },
  { name: 'A big band onto a small one', note: '120 spearmen go for 30 swordsmen: how a crowd closes on a few.', gap: 0, runs: 3,
    blue: [['spear', 0, 40, 120]], red: [['sword', 0, 22, 30]] },
  { name: 'About 300 a side', note: 'A whole army each: five foot regiments, two of bowmen and a knights’ wing. Mirror match.', gap: 0, runs: 2,
    blue: [['spear', -60, 22, 50], ['maa', -30, 22, 40], ['sword', 0, 22, 50], ['maa', 30, 22, 40], ['spear', 60, 22, 50],
      ['archer', -30, 40, 40], ['crossbow', 30, 40, 30], ['knight', 100, 30, 20]] },
];
// (the frost giant's fights, the bars of specs/V3_6 rule 16: sandbox-giants.js)
FIGHTS.push(...GIANT_FIGHTS, MARCH_DRILL, CHAMPION_DRILL, RIDE_DRILL);
for (const f of FIGHTS) { f.red ||= f.blue.map(([k, x, z, n]) => [k, x, z, n]); if (f.gap) { f.blue = f.blue.map(([k, x, z, n]) => [k, x, z + f.gap - 22, n]); f.red = f.red.map(([k, x, z, n]) => [k, x, z + f.gap - 22, n]); } }

// ---- the magic fights ----
// As above, with mages: [blue's, red's] by default (changeable on the page). They stand 30 m behind their foot unless
// mageAt says. charge: that side starts running at the other's first mage; hunt: only these kinds of it do. hold: that
// side stands; quiet: its bows don't loose; leave: nobody orders it (its own rules do); loose: blue's regiments (by
// number) in Loose; limit: how long a run lasts when the fight can't end by itself.
const LINES = [['spear', -34, 22, 60], ['sword', 0, 22, 60], ['spear', 34, 22, 60]];
const ARMY = FIGHTS[7].blue;
const MAGIC_FIGHTS = [
  { name: 'A mage behind a line', note: 'Three foot regiments a side (spear, sword, spear, 60 each) and one mage behind blue. What is one mage worth?', blue: LINES, red: LINES, mages: [1, 0] },
  { name: 'Mage against mage', note: 'The same lines, blue’s cleric against red’s wizard. Is Shield the answer to Firebolt?', blue: LINES, red: LINES, mages: [1, 1], schools: ['cleric', 'wizard'] },
  { name: 'Horse onto a mage', note: 'A heavy cavalry regiment (40) charges a lone mage from 110 m. The bar: dead within 5 s of their reaching him, 2 to 4 riders lost.', blue: [], red: [['cav', 0, 110, 40]], mages: [1, 0], mageAt: [[0, 0]], charge: [1], bar: true },
  { name: 'Knights onto a guarded mage', note: 'The mage 10 m behind spearmen (60); knights (24) and light cavalry (40) come at him round their flank.', blue: [['spear', 0, 20, 60]], red: [['knight', 90, -5, 24], ['lightcav', -90, -5, 40]], mages: [1, 0], mageAt: [[0, 30]], charge: [1], leave: [0], bar: true },
  { name: 'Archers hunt a mage', note: 'A mage and spearmen against archers (60) and spearmen. How long does he live under arrows?', blue: [['spear', 0, 22, 60]], red: [['spear', 0, 22, 60], ['archer', 0, 38, 60]], mages: [1, 0], hunt: { 1: ['archer'] } },
  { name: 'Spread out against fire', note: 'Blue stands with spears and archers, one of each in Loose, against three wizards who know only Fireball. Does Loose take fewer men from it?', blue: [['spear', -35, 22, 60], ['spear', 35, 22, 60], ['archer', -35, 40, 50], ['archer', 35, 40, 50]], red: [], mages: [0, 3], schools: ['mage', 'wizard'], known: ['fireball'], mageAt: [null, [0, 40]], loose: [1, 3], hold: [0], quiet: [0], limit: 90 },
  { name: 'About 300 a side, three mages each', note: 'The combat sandbox’s whole armies, three mages each. Does magic decide a real battle, and how fast?', blue: ARMY, red: ARMY, mages: [3, 3] },
  { name: 'Ten mages', note: '600 a side and ten mages each: a spectacle or a mess? Does the page keep up?', blue: [...ARMY, ...ARMY.map(([k, x, z, n]) => [k, x, z + 36, n])], red: [...ARMY, ...ARMY.map(([k, x, z, n]) => [k, x, z + 36, n])], mages: [10, 10], runs: 1 },
  { name: 'Thirty mages, bolts alone', note: '600 a side, and thirty blue mages with no spells ticked, up among their own men so all can reach: what is a late realm’s magic worth before a spell is cast?', blue: [...ARMY, ...ARMY.map(([k, x, z, n]) => [k, x, z + 36, n])], red: [...ARMY, ...ARMY.map(([k, x, z, n]) => [k, x, z + 36, n])], mages: [30, 0], mageAt: [[0, 30]], known: [], runs: 1 },
];
MAGIC_FIGHTS.push(...spellFights(ARMY));   // (the spell trees' bars and the giants: sandbox-spells.js)
for (const f of MAGIC_FIGHTS) f.runs ||= 3;
// What each school's mages know in a fight: its boxes' defaults, or as the fight says (a list is for every school).
const knownFor = f => Object.fromEntries(Object.keys(SCHOOLS).map(s => [s, (Array.isArray(f.known) ? f.known : f.known?.[s] || SCHOOLS[s].spells).slice()]));
// The buttons a fight has of its own, at their first choice.
const optionsFor = f => Object.fromEntries((f.options || []).map(([k, , values]) => [k, values[0][0]]));
const MAGE_COUNTS = [0, 1, 2, 3, 5, 10, 30];
const PRESETS = ['A', 'B', 'C', 'D'];
// The strength of one spell on top of the master dial (only what differs from 1): one object that every setting here
// shares, so a step is felt at once, whichever setting is watched.
const spellEach = params.get('mode') === 'magic' ? readStrengths() : {};
const preset = k => ({ ...MAGIC_SET[PRESETS.includes(k) ? k : 'A'], each: spellEach });
const casts = [];   // the practice ground's last casts (sandbox-meter.js)
const DIALS = [
  ['power', 'Spell strength', [0.5, 0.75, 1, 1.5, 2], v => `×${v}`, 'Every spell’s damage, healing, morale effect and men raised'],
  ['bolt', 'Bolt', [0.5, 1, 1.5], v => `×${v}`, 'The bolt’s damage'],
  ['refill', 'Mana refills', [0.5, 1, 2], v => `×${v}`, 'How fast mana comes back'],
  ['cool', 'Cooldowns', [0.5, 1, 2], v => `×${v}`, 'Every spell’s cooldown (not the bolt’s)'],
  ['auto', 'By himself', ['off', 'plain', 'free'], v => v, 'Off: bolts only. Plain (the game): every spell by simple logic, once his mana is full. Free: the same logic whenever he can pay'],
  ['form', 'Form', Object.keys(FORMS), v => FORMS[v].name, 'Potent: stronger, dearer. Wide: bigger and weaker. Swift: cheaper, quicker, weaker'],
];
// Which preset a setting is, if any (its general switch aside).
const named = m => {
  const k = PRESETS.find(k => DIALS.every(([f]) => MAGIC_SET[k][f] === m[f]));
  m.key = k || '*';
  m.name = k ? MAGIC_SET[k].name : 'Your own mix';
  return m;
};

const FLAT = () => 0;
FLAT.cached = true; FLAT.raw = FLAT;
const HOMES = [{ x: 0, z: 240 }, { x: 0, z: -240 }];

// set: the combat setting (TUNING), or in Magic mode the magic setting, with `cast`: { mages: [blue, red], known (by
// school), schools: [blue's by mage, red's], options, kind: 'mages' (as set), 'none' (taken out) or 'spears' (each mage's worth in spearmen at his place) }.
function makeBattle(fight, seed, set, cast = null, championSetup = null) {
  const b = new Battle(FLAT, seed, { deploy: false, homes: HOMES });
  b.tuning = cast ? TUNING.F : set;
  if (cast) b.magic = set;
  b.checkWinner = true;
  for (const [side, list] of [[0, fight.blue], [1, fight.red]]) {
    for (const [key, x, z, count] of list) b.addRegiment(side, key, x, side === 0 ? z : -z, side === 0 ? Math.PI : 0, { count });
  }
  if (fight.setUp) fight.setUp(b, fight === CHAMPION_DRILL ? championSetup : cast?.options);
  if (cast) fieldMages(b, fight, cast);
  if (cast) fight.after?.(b, cast.options);
  if (fight.giants) { setUp(b, fight); return b; }
  if (fight.fort) {
    const side = fight.fort.side ?? 1;
    buildFort(b.walls, side, 0, fight.fort.z, fight.fort.r, { material: fight.fort.material || 'wood', sides: 8, gateAngle: side === 1 ? 0 : Math.PI });
    for (const r of b.regs) if (r.side === side) b.setHold([r], true);
    // The foe hack at the wall farthest from the gate (their order, so the autopilot leaves them to it).
    if (fight.fort.hack) {
      const wall = b.walls.pieces.filter(p => p.side === side && !p.gate).sort((p, q) => q.x - p.x)[0];
      for (const r of b.regs) if (r.side !== side && wall) b.orderAttackWall([r], wall, wall.x, wall.z);
    }
  }
  b.step(0.001);
  if (cast) openingOrders(b, fight);
  return b;
}

// The mages (or what stands in for them) after the regiments, and the fight's own formations.
function fieldMages(b, fight, cast) {
  for (const i of fight.loose || []) {
    const r = b.regs[i];
    r.formation = 'loose';
    for (const s of r.soldiers) { const p = b.slotPos(r, s.slot); s.x = s.lx = p.x; s.z = s.lz = p.z; }
  }
  // (both sides' places are found before anything is added, so one stand-in doesn't move the other's)
  const spots = [0, 1].map(side => {
    const at = fight.mageAt?.[side], n = cast.mages[side];
    return b.mageSpots(side, n, at ? { x: at[0], z: side === 0 ? at[1] : -at[1] } : null, side === 0 ? Math.PI : 0);
  });
  for (const [side, list] of spots.entries()) {
    if (cast.kind === 'none' || (side === 0 && fight.noMages?.(cast.options))) continue;
    for (const [i, p] of list.entries()) {
      if (cast.kind === 'spears') b.addRegiment(side, 'spear', p.x, p.z, p.angle, { count: MAGE.worth });
      else { const school = cast.schools?.[side][i] || 'mage'; for (const m of b.addMages(side, 1, { at: p, angle: p.angle, spells: cast.known?.[school] || cast.spells, school })) if (fight.mageAt?.[side]) m.placed = true; }
    }
  }
}

function openingOrders(b, fight) {
  for (const side of [0, 1]) {
    const mine = b.regs.filter(r => r.side === side && !r.T.mage), prey = b.regs.find(r => r.side !== side && r.T.mage);
    if (fight.hold?.includes(side)) b.setHold(mine, true);
    if (fight.quiet?.includes(side)) b.setFireAtWill(mine, false);
    const hunters = fight.charge?.includes(side) ? mine : mine.filter(r => fight.hunt?.[side]?.includes(r.T.key));
    if (prey && hunters.length) { b.orderAttack(hunters, prey); b.hurry(hunters); }
  }
}

// Everyone fights the nearest regiment that still stands; one that has been given an order by hand is left to it
// for 20 s. (The battle's own AI plans and waits; this is plain, so the settings are what differs.)
// In Magic mode mages are left alone (their own rules run them), as is a side the fight leaves be; the sandbox's
// hand casts for a side whose setting says so (ai.js castHand).
function autopilot(b, fight = null) {
  if (fight) {
    castHand(b, 1);
    if (fight.hand && b.magic.blueHand) fight.hand(b); else castHand(b, 0);
    if (b.allAtOnce) fight.all?.(b);
  }
  for (const r of b.regs) {
    if (r.gone || r.routing || r.regrouping || r.T.engine || r.T.mage || fight?.leave?.includes(r.side) || r.hold || r.targetWall || r.posts || (r.hand ?? -1) > b.time) continue;
    const t = r.targetReg;
    if (t && !t.gone && !t.routing && !t.regrouping) continue;
    let best = null, bd = Infinity;
    for (const e of b.regs) {
      if (e.side === r.side || e.gone || e.routing || e.regrouping || e.T.engine) continue;
      const d = Math.hypot(e.cx - r.cx, e.cz - r.cz);
      if (d < bd) { bd = d; best = e; }
    }
    if (best) b.orderAttack([r], best);
  }
}

// What happened, as it happens: the first rout, the end, and who fell.
function track(p) {
  const b = p.battle;
  if (p.firstRout == null && b.regs.some(r => r.routedOnce)) p.firstRout = b.time;
  if (p.end == null && b.winner !== null) { p.end = b.time; p.winner = b.winner; }
  if (b.giantNotes) note(p);
  // (for the spell trees' bars: when the lines first meet, red's first rout, the first shot at a wall and the first breach)
  if (p.firstMelee == null && b.regs.some(r => !r.T.lone && r.engaged > 0)) p.firstMelee = b.time;
  if (p.redRout == null && b.regs.some(r => r.side === 1 && r.routedOnce)) p.redRout = b.time;
  if (b.quakeMark) {
    if (p.shotAt == null && (b.stones?.length || b.zones.some(z => z.k === 'earthquake'))) p.shotAt = b.time;
    if (p.breach == null && b.walls.structures().some(s => s.side === 1 && s.state === 'broken')) p.breach = b.time;
  }
  if (p.bar && p.reached == null) {   // when the first rider comes to blows' length of the mage
    const m = b.regs.find(r => r.T.mage && r.side === 0)?.soldiers[0];
    if (m?.alive && b.soldiers.some(s => s.alive && s.reg.side === 1 && s.reg.T.mounted && Math.hypot(s.x - m.x, s.z - m.z) <= s.reg.T.reach + 0.3)) {
      p.reached = b.time;
      p.ridersLostBefore = lossesOf(b)[1];
    }
  }
}
const lossesOf = b => {
  const out = [{}, {}];
  for (const r of b.regs) {
    const dead = Math.max(0, r.initial - r.alive - (r.preDead || 0));   // (laid down before it began: the practice ground's)
    // (the magic fights keep Loose regiments apart)
    const key = r.T.key + (b.magic !== MAGIC_SET.live && r.formation === 'loose' ? ':loose' : '');
    if (dead > 0) out[r.side][key] = (out[r.side][key] || 0) + dead;
  }
  return out;
};
const sum = o => Object.values(o).reduce((n, v) => n + v, 0);
const kindName = k => { const [key, loose] = k.split(':'); return `${key === 'giant' ? 'giant' : TYPES[key]?.name.split(' ')[0].toLowerCase() || key}${loose ? ' in loose' : ''}`; };
const typed = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${kindName(k)} ${n}`).join(', ') || '—';
const secs = t => t == null ? '—' : `${Math.round(t)} s`;

// ---- the page ----

const canvas = document.getElementById('view');
const stage = createStage(canvas);
const { renderer, camera } = stage;
const paneEl = [document.getElementById('paneL'), document.getElementById('paneR')];

const MAGIC = params.get('mode') === 'magic';
const LIST = MAGIC ? MAGIC_FIGHTS : FIGHTS;
const namedDrill = { ride: RIDE_DRILL, obstacle: MARCH_DRILL, champion: CHAMPION_DRILL, spears: CHAMPION_DRILL }[params.get('drill')];
const ui = {
  fileDistances: { ...FILE_PASS },
  championSetup: { ...CHAMPION_SETUP, opening: params.get('drill') === 'spears' ? 'spears' : 'bows' },
  fight: !MAGIC && LIST.includes(namedDrill) ? LIST.indexOf(namedDrill) : Math.max(0, Math.min(LIST.length - 1, +params.get('fight') || 0)),
  seed: +params.get('seed') || 7,
  compare: params.get('mode') === 'magic' && params.has('b'),
  // Magic mode: mages a side, the spells they know, each pane's setting, and the sandbox's hand for red and for blue.
  mages: null,
  known: null,     // what each school's mages know (knownFor)
  options: {},
  schools: null,   // each mage's school, by side and number (schoolsFor)
  magL: named(preset(params.get('a') || 'A')),
  magR: named(preset(params.get('b') || 'B')),
  general: false,
  blueHand: false,   // (the left pane only: the right one is "Left alone")
};
const fightNow = () => LIST[ui.fight];
ui.mages = (fightNow().mages || [0, 0]).slice();
ui.known = knownFor(fightNow());
ui.options = optionsFor(fightNow());
// A fight's own schools to begin with (unschooled, unless its question needs a school's spell).
const schoolsFor = f => [0, 1].map(side => { const s = f.schools?.[side] || 'mage'; return Array.from({ length: 30 }, (_, i) => (Array.isArray(s) ? s[i % s.length] : s)); });
ui.schools = schoolsFor(fightNow());
const settingOf = i => (MAGIC ? (i === 0 ? ui.magL : ui.magR) : TUNING.F);
const castNow = (kind = 'mages') => (MAGIC ? { mages: ui.mages, known: ui.known, schools: ui.schools, options: ui.options, kind } : null);
let paused = false, speed = 1;

const panes = [];     // { scene, battle, view, set, firstRout, end, winner }
let controls = null, hud = null;
const ORDERS = ['orderMove', 'orderAttack', 'orderPlayerAttack', 'orderHalt', 'orderCharge', 'setFormation', 'setHold', 'setFireAtWill', 'castSpell', 'castKind'];

// The battle as the controls and the cards see it: an order given on the left is stamped as by hand, and
// copied to the same regiments on the right, so both fights get the same commands.
function handed(left, other = () => (ui.compare ? panes[1]?.battle : null)) {
  return new Proxy(left, {
    get(t, k) {
      const v = t[k];
      if (typeof v !== 'function') return v;
      if (!ORDERS.includes(k)) return v.bind(t);
      return (regs, ...rest) => {
        const stamp = b => { if (document.getElementById('hand').checked) for (const r of regs) { const m = b.regs[r.id]; if (m) m.hand = b.time + 20; } };
        stamp(t);
        const R = other();
        if (R && !(MAGIC && (k === 'castSpell' || k === 'castKind'))) {   // (the right pane of Magic mode is "Left alone": no cast of yours)
          stamp(R);
          const of = x => x && typeof x === 'object' && x.soldiers ? R.regs[x.id] : x;
          R[k](regs.map(r => R.regs[r.id]), ...rest.map(of));
        }
        return t[k](regs, ...rest);
      };
    },
  });
}

function build() {
  for (const p of panes) stage.dispose(p.scene);
  panes.length = 0;
  const fight = fightNow();
  for (let i = 0; i < 2; i++) {
    const scene = stage.newScene();
    drawGround(scene, FLAT, ui.seed);
    const battle = makeBattle(fight, ui.seed, settingOf(i), castNow(), ui.championSetup);
    Object.assign(battle.fileDistances, ui.fileDistances);
    if (fight.practice && i === 0) meter(battle, casts);
    const view = new BattleView(scene, battle, FLAT, { keeps: false });
    const siege = new SiegeView(scene, battle, FLAT);
    panes.push({ scene, battle, view, siege, set: settingOf(i), bar: fight.bar, reached: null, firstRout: null, end: null, winner: null, clock: 0 });
  }
  const hooks = {
    togglePause: () => { paused = !paused; },
    setSpeed: s => { speed = s; paused = false; },
    selectionChanged: () => {},
    selectCard: (r, add) => controls.setSelection([r], add),
    focus: r => controls.focus([r]),
  };
  const proxy = handed(panes[0].battle);
  if (controls) { controls.battle = proxy; controls.view = panes[0].view; controls.selection.clear(); }
  else {
    controls = new Controls(camera, paneEl[0], proxy, panes[0].view, FLAT, hooks);
    paneEl[1].addEventListener('wheel', e => controls.onWheel(e), { passive: false });
    // (Magic mode stands back a little, so blue's mage behind his line is clear of the panels)
    Object.assign(controls.cam, { x: 0, z: MAGIC ? 8 : 0, dist: MAGIC ? 185 : 130, yaw: Math.PI / 2 });
  }
  if (fight === CHAMPION_DRILL) {
    paused = true; speed = 1;
    controls.setSelection([panes[0].battle.championDrill.captain]);
    Object.assign(controls.cam, { x: -3, z: 0, dist: 60, yaw: 0.6 });
  } else if (fight === RIDE_DRILL) {
    paused = true; speed = 1;
    controls.setSelection([panes[0].battle.regs[0]]);
    Object.assign(controls.cam, { x: 0, z: 0, dist: 88, yaw: 0.25 });
  } else if (fight.obstacle) Object.assign(controls.cam, { x: 0, z: 4, dist: 65, yaw: 0.48 });
  else if ([CHAMPION_DRILL, MARCH_DRILL, RIDE_DRILL].includes(window.game?.FIGHTS[window.game.lastFight])) Object.assign(controls.cam, { x: 0, z: 0, dist: 130, yaw: Math.PI / 2 });
  hud?.cardsEl && (hud.cardsEl.innerHTML = '');
  hud = new Hud(proxy, hooks, { endPanel: false, bench: true });
  document.getElementById('tagL').textContent = '';
  window.game = { battle: panes[0].battle, view: panes[0].view, controls, panes, ui, lastFight: ui.fight, FIGHTS: LIST, thinkAI: () => {} };
  renderStats();
}

// ---- the sidebar ----

function panel() {
  document.body.classList.toggle('practising', !!fightNow().practice);
  const scns = document.getElementById('scns');
  scns.innerHTML = '';
  // (the practice ground stands first in the list)
  const practice = f => !!(f.practice || f.obstacle || f === RIDE_DRILL || f === CHAMPION_DRILL);
  [...LIST.entries()].sort((p, q) => practice(q[1]) - practice(p[1])).forEach(([i, f]) => {
    const b = document.createElement('button');
    b.className = 'scn' + (i === ui.fight ? ' on' : '');
    b.innerHTML = `${f.name}<small>${f.note}</small>`;
    // (another fight's results don't stand under this one; a run still going stops itself)
    b.onclick = () => { if (i !== ui.fight && !batch.running) batch = { running: false, rows: null, note: '' }; ui.fight = i; casts.length = 0; if (MAGIC) { ui.mages = f.mages.slice(); ui.known = knownFor(f); ui.schools = schoolsFor(f); ui.options = optionsFor(f); } panel(); build(); };
    scns.append(b);
  });
  document.getElementById('cmp').checked = ui.compare;
  document.body.classList.toggle('compare', ui.compare);
  if (MAGIC) return magicPanel();
}

const openFolds = new Set();
// One plain dial for how strong every spell is, whichever setting is watched: at the very top of the panel.
function strengthDial() {
  const el = document.getElementById('spellpower');
  el.innerHTML = '<div class="row"><b>Spell strength</b></div><small>Multiplies every spell’s damage, healing, nerve damage, how long fear holds and men raised. Above ×1, spells that already kill all they catch (Firebolt, Fireball, Storm, Blizzard, Wither, Rot, Strike) also catch more (Storm strikes more often too). Mana, cooldowns and range stay.</small>';
  const row = el.firstChild;
  for (const v of [0.5, 1, 1.5, 2, 3]) {
    const b = document.createElement('button');
    b.textContent = `×${v}`;
    b.className = ui.magL.power === v ? 'on' : '';
    b.onclick = () => {
      for (const [i, key] of [[0, 'magL'], [1, 'magR']]) { ui[key] = named({ ...ui[key], power: v }); if (panes[i]) panes[i].battle.magic = panes[i].set = ui[key]; }
      panel();
      renderStats();
    };
    row.append(b);
  }
  bySpell();
}

const changedSpells = () => ['bolt', ...SPELL_KEYS].filter(k => (spellEach[k] ?? 1) !== 1);
// What the creator pastes to say how it should be.
const settingsText = () => [`Spell strength (master): ×${ui.magL.power}`,
  `By spell: ${changedSpells().map(k => `${spellName(k)} ×${spellEach[k]}`).join(', ') || 'all at ×1'}`].join('\n');
let byOpen = false;
function bySpell() {
  const el = document.getElementById('byspell'), scrolled = el.querySelector('.list')?.scrollTop || 0;
  el.innerHTML = `<details${byOpen ? ' open' : ''}><summary></summary><div class="list"></div></details>
    <div class="row"><button data-act="copy" title="Put the master and every spell not at ×1 on the clipboard as plain text">Copy my settings</button><button data-act="reset" title="Master and every spell back to ×1">Reset</button></div>`;
  const fold = el.querySelector('details'), list = el.querySelector('.list'), head = el.querySelector('summary');
  const title = () => { head.textContent = `By spell${changedSpells().length ? ` (${changedSpells().length} changed)` : ''}`; };
  title();
  fold.addEventListener('toggle', () => { byOpen = fold.open; });
  for (const [group, keys] of [['Every mage', ['bolt']], ...['cleric', 'wizard', 'sorcerer'].map(k => [SCHOOLS[k].name, schoolSpells(k)])]) {
    const h = document.createElement('small');
    h.className = 'dim';
    h.textContent = group;
    list.append(h);
    for (const k of keys) {
      const line = document.createElement('div');
      line.className = 'step';
      line.dataset.step = k;
      line.innerHTML = `<span>${spellName(k)}</span><button data-by="-1">−</button><b></b><button data-by="1">+</button>`;
      const show = () => { const v = spellEach[k] ?? 1; line.querySelector('b').textContent = `×${v}`; line.classList.toggle('changed', v !== 1); title(); };
      for (const b of line.querySelectorAll('button')) b.onclick = () => {
        const i = STEPS.indexOf(spellEach[k] ?? 1), v = STEPS[Math.max(0, Math.min(STEPS.length - 1, i + +b.dataset.by))];
        if (v === 1) delete spellEach[k]; else spellEach[k] = v;
        saveStrengths(spellEach);
        show();
      };
      list.append(line);
      show();
    }
  }
  list.scrollTop = scrolled;
  el.querySelector('[data-act="copy"]').onclick = async e => {
    const text = settingsText(), button = e.currentTarget;
    try { await navigator.clipboard.writeText(text); button.textContent = 'Copied'; setTimeout(() => { button.textContent = 'Copy my settings'; }, 1500); } catch {
      // (no clipboard here: show the words, selected, to copy by hand)
      el.querySelector('textarea')?.remove();
      const box = document.createElement('textarea');
      box.value = text;
      box.rows = 3;
      el.append(box);
      box.select();
    }
  };
  el.querySelector('[data-act="reset"]').onclick = () => {
    for (const k of Object.keys(spellEach)) delete spellEach[k];
    saveStrengths(spellEach);
    for (const [i, key] of [[0, 'magL'], [1, 'magR']]) { ui[key] = named({ ...ui[key], power: 1 }); if (panes[i]) panes[i].battle.magic = panes[i].set = ui[key]; }
    panel();
    renderStats();
  };
}

// The practice ground's own rows, at the top: mana, and what the red side is and does. A change stands everyone up again.
function practiceRows() {
  const el = document.getElementById('practice'), f = fightNow();
  el.innerHTML = '';
  if (!f.practice) return;
  const set = (key, v) => { ui.options[key] = v; panel(); build(); };
  const [mana, ...red] = f.options;
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = `<span>${mana[1]}</span>`;
  for (const [v, text] of mana[2]) {
    const b = document.createElement('button');
    b.textContent = text;
    b.className = ui.options.mana === v ? 'on' : '';
    b.onclick = () => set('mana', v);
    row.append(b);
  }
  const reds = document.createElement('div');
  reds.className = 'row reds';
  reds.innerHTML = '<span><b class="red">Red</b></span>';
  for (const [key, label, values] of red) {
    const pick = document.createElement('select');
    pick.dataset.opt = key;
    pick.title = label;
    pick.innerHTML = values.slice().sort((a, b) => (key === 'redN' ? a[0] - b[0] : 0)).map(([v, text]) => `<option value="${v}"${ui.options[key] === v ? ' selected' : ''}>${text}</option>`).join('');
    pick.onchange = () => set(key, pick.value);
    reds.append(pick);
  }
  el.append(row, reds);
}
// Magic mode's rows: mages a side, spells known, each pane's preset and dials, and red's general.
function magicPanel() {
  const el = document.getElementById('magic');
  el.innerHTML = '';
  strengthDial();
  practiceRows();
  const add = (tag, html, cls) => { const x = document.createElement(tag); x.innerHTML = html; if (cls) x.className = cls; el.append(x); return x; };
  const row = (label, values, on, pickIt, text = v => v, title = '') => {
    const x = add('div', `<span>${label}</span>`, 'row');
    if (title) x.title = title;
    for (const v of values) {
      const b = document.createElement('button');
      b.textContent = text(v);
      b.className = v === on ? 'on' : '';
      b.onclick = () => { pickIt(v); panel(); renderStats(); };
      x.append(b);
    }
  };
  for (const [key, label, values] of (!fightNow().practice && fightNow().options) || []) row(label, values.map(v => v[0]), ui.options[key], v => { ui.options[key] = v; batch = { running: false, rows: null, note: '' }; build(); }, v => values.find(o => o[0] === v)[1]);
  add('h4', 'Mages');
  for (const [side, label] of [[0, '<b class="blue">Blue</b>'], [1, '<b class="red">Red</b>']]) row(label, MAGE_COUNTS, ui.mages[side], v => { ui.mages[side] = v; build(); });
  add('h4', 'Spells known');
  // One folded list a school: a box a spell. The schools on the field are open.
  const fielded = new Set([0, 1].flatMap(side => ui.schools[side].slice(0, ui.mages[side])));
  for (const school of Object.keys(SCHOOLS)) {
    const fold = add('details', `<summary>${SCHOOLS[school].name} <small class="dim">${ui.known[school].length ? ui.known[school].map(spellName).join(', ') : 'bolt only'}</small></summary>`, 'school');
    fold.open = openFolds.has(school) || (!openFolds.size && fielded.has(school));
    fold.addEventListener('toggle', () => { if (fold.open) openFolds.add(school); else openFolds.delete(school); });
    const boxes = document.createElement('div');
    boxes.className = 'row spells-known';
    for (const k of schoolSpells(school)) {
      const S = spellNumbers(MAGIC_SET.live, k), l = document.createElement('label');
      l.title = `${S.desc}. ${S.mana} mana, ${S.cd} s cooldown${S.range ? `, range ${S.range} m` : ''}${S.draft ? '. A draft: off in the campaign' : ''}`;
      l.innerHTML = `<input type="checkbox" ${ui.known[school].includes(k) ? 'checked' : ''}> ${S.name}`;
      l.querySelector('input').onchange = e => { ui.known[school] = SPELL_KEYS.filter(o => (o === k ? e.target.checked : ui.known[school].includes(o))); openFolds.add(school); panel(); build(); };
      boxes.append(l);
    }
    fold.append(boxes);
  }
  // Each side's schools: one row for the whole side, and one a mage when there are only a few.
  add('h4', 'Schools');
  const SHORT = Object.keys(SCHOOLS), school = k => SCHOOLS[k].name;
  const teach = (label, side, ids, title) => {
    const on = ids.every(i => ui.schools[side][i] === ui.schools[side][ids[0]]) ? ui.schools[side][ids[0]] : null;
    row(label, SHORT, on, v => { for (const i of ids) ui.schools[side][i] = v; build(); }, school, title);
  };
  for (const [side, label] of [[0, '<b class="blue">Blue</b>'], [1, '<b class="red">Red</b>']]) {
    const n = ui.mages[side];
    if (!n) continue;
    teach(label, side, [...Array(30).keys()], 'Every mage of the side. A Mage is unschooled: Firebolt, Mend and Terror');
    if (n > 1 && n <= 5) for (let i = 0; i < n; i++) teach(`<small>Mage ${i + 1}</small>`, side, [i], 'This mage alone');
  }
  add('small', 'Every mage has the bolt. <b>Mage</b> (unschooled): the three basics, Firebolt, Mend and Wither. A schooled one keeps the bolt and his own school’s basic (Mend, Firebolt or Wither) and learns its tree; the boxes above let any of it be tried.', 'dim legend');
  for (const i of ui.compare ? [0, 1] : [0]) {
    const key = i ? 'magR' : 'magL', m = ui[key];
    add('h4', `${ui.compare ? (i ? 'Right setting' : 'Left setting') : 'Setting'}: ${m.key} ${m.name}`);
    const set = next => { ui[key] = named({ ...next, general: ui.general, blueHand: i === 0 && ui.blueHand }); panes[i].battle.magic = panes[i].set = ui[key]; };
    row('Preset', PRESETS, m.key, v => set(preset(v)), v => v, PRESETS.map(k => `${k}: ${MAGIC_SET[k].name}`).join(' · '));
    for (const [field, label, values, text, title] of DIALS.filter(d => d[0] !== 'power')) row(label, values, m[field], v => set({ ...m, [field]: v }), text, title);
  }
  add('h4', 'A hand (a stand-in player)');
  const hand = (label, title, on, set) => {
    const x = add('div', `<label title="${title}"><input type="checkbox" ${on ? 'checked' : ''}> ${label}</label>`, 'row');
    x.querySelector('input').onchange = e => { set(e.target.checked); renderStats(); };
  };
  hand('A hand for red', 'On: red also gets a cast order every 4 s, on top of what its mages cast by themselves (as a house’s do in the game)', ui.general,
    v => { ui.general = ui.magL.general = ui.magR.general = v; });
  hand('A hand for blue', ui.compare ? 'The left pane only: the right one is “Left alone”' : 'On: blue also gets a cast order every 4 s, a stand-in for a player who casts well', ui.blueHand,
    v => { ui.blueHand = ui.magL.blueHand = v; });
  if (ui.compare) add('small', 'The right pane is <b>Left alone</b>: your other orders go to it, your casts don’t, and blue has no hand there.', 'dim');
}
for (const key of Object.keys(FILE_PASS)) {
  const slider = document.getElementById('file-' + key), value = document.getElementById('out-' + key);
  slider.value = ui.fileDistances[key];
  value.value = slider.value;
  slider.oninput = () => {
    value.value = slider.value;
    ui.fileDistances[key] = slider.valueAsNumber;
    for (const { battle } of panes) {
      battle.fileDistances[key] = slider.valueAsNumber;
      for (const r of battle.regs) r.viaCd = 0;
    }
  };
}
document.getElementById('cmp').onchange = e => { ui.compare = e.target.checked; panel(); build(); };
document.getElementById('restart').onclick = () => build();
document.getElementById('help-toggle').onclick = () => document.getElementById('help').classList.toggle('open');
document.getElementById('res-toggle').onclick = e => { const on = document.body.classList.toggle('stats-on'); e.target.textContent = on ? 'Fights' : 'Results'; };

// ---- the numbers ----

let batch = { running: false, rows: null, note: '' };
function renderStats() {
  const el = document.getElementById('stats');
  if (MAGIC) return renderMagic(el);
  if (fightNow() === CHAMPION_DRILL) return championPanel(el, panes[0].battle, next => { ui.championSetup = next; build(); });
  if (fightNow() === RIDE_DRILL) return ridePanel(el, panes[0].battle);
  if (fightNow().obstacle) {
    const b = panes[0].battle, r = b.regs[0];
    const edge = Math.min(...b.nav.marchBlocks(r.side).map(q => q.z - q.h));
    const clear = r.soldiers.filter(s => s.z < edge).length;
    el.innerHTML = '<h4>March past a barrier</h4><p>' + clear + ' of ' + r.soldiers.length + ' past the timber.</p><small>Change either distance while they march. Restart repeats the march with your settings.</small>';
    return;
  }
  const live = panes.slice(0, ui.compare ? 2 : 1).map(p => {
    const L = lossesOf(p.battle);
    const state = p.end != null ? `${p.winner === 0 ? '<span class="blue">blue</span>' : '<span class="red">red</span>'} won` : 'fighting';
    return `<h4>This fight</h4>
      <table><tr><th>First rout</th><td class="n">${secs(p.firstRout)}</td><th>End</th><td class="n">${secs(p.end)}</td><td>${state}</td></tr></table>
      <table><tr><td class="blue">Blue lost</td><td class="n">${sum(L[0])}</td><td><small>${typed(L[0])}</small></td></tr>
      <tr><td class="red">Red lost</td><td class="n">${sum(L[1])}</td><td><small>${typed(L[1])}</small></td></tr></table>${fightNow().giants ? giantPanel(p, fightNow()) : ''}`;
  }).join('');
  el.innerHTML = `${live}<h4>${fightNow().giants ? 'Three seeds' : 'This fight, run through'}</h4>${batchHtml()}`;
  document.getElementById('batch-go')?.addEventListener('click', () => runAll());
}
function batchHtml() {
  const giants = fightNow().giants;
  const go = `<button id="batch-go" ${batch.running ? 'disabled' : ''}>${batch.running ? 'Running…' : 'Run all'}</button> <small>${batch.note}</small>`;
  if (!batch.rows) return `${go}<br><small>${giants ? 'Plays this fight through unwatched three times, and says whether it met its bar.' : 'Plays this fight through unwatched, a few times, and averages.'}</small>`;
  if (giants && batch.rows[0]?.giantRuns) return `${go}${batchTable(batch.rows, fightNow())}`;
  const best = Math.max(...batch.rows.map(r => r.end));
  return `${go}<table><tr><th></th><th>1st rout</th><th>End</th><th class="blue">Blue lost</th><th class="red">Red lost</th></tr>${batch.rows.map(r => `<tr class="${r.end === best ? 'best' : ''}"><td><b>${r.key}</b></td><td class="n">${secs(r.firstRout)}</td><td class="n">${secs(r.end)}</td><td class="n">${r.blue.toFixed(0)}</td><td class="n">${r.red.toFixed(0)}</td></tr><tr><td></td><td colspan="4"><small class="blue">${r.blueTyped}</small><br><small class="red">${r.redTyped}</small></td></tr>`).join('')}</table>
    <small>Averages of ${batch.rows[0].runs} run${batch.rows[0].runs > 1 ? 's' : ''} each; the longest end is shaded. Blue won ${batch.rows.map(r => `${r.key} ${r.blueWins}/${r.runs}`).join(', ')}.</small>`;
}

// A pause that lets the page draw and answer clicks (setTimeout would wait a second in a background tab).
const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });

// What "Run all" plays. Combat: every setting. Magic: the setting you are watching, four ways (mages left alone, with
// a hand on blue, taken out, and each one's worth in spearmen), then the other strengths left alone and with a hand.
// Where red has mages too, one more line: blue's taken out and red's kept, which is what blue's mages are measured
// against (with both sides' taken out, mages left alone against mages left alone would come to nothing by definition).
function cases() {
  if (!MAGIC) return [{ key: TUNING.F.key, name: TUNING.F.name, set: TUNING.F }];
  const own = m => ({ ...m, general: ui.general, blueHand: false });
  const f = fightNow();
  if (f.judge) {   // the spell trees' bars: left alone, with a hand, and the fight's own other lines
    const now = own(ui.magL), hand = { ...now, blueHand: true };
    return [{ key: 'alone', label: 'Left alone', set: now, kind: 'mages' }, ...(f.noMages?.(ui.options) ? [] : [{ key: 'hand', label: 'With a hand', set: hand, kind: 'mages' }]),
      ...(f.extra || []).map(x => ({ ...x, set: x.form ? { ...now, form: x.form, blueHand: !!x.hand } : x.hand ? hand : now, kind: 'mages' }))];
  }
  const now = own(ui.magL), others = PRESETS.filter(k => k !== now.key).map(k => own(preset(k)));
  if (now.key === '*') now.key = 'Your mix';
  const both = set => [
    { key: `${set.key} alone`, label: `${set.key}: left alone`, set, kind: 'mages', mode: 'alone' },
    { key: `${set.key} hand`, label: `${set.key}: with a hand`, set: { ...set, blueHand: true }, kind: 'mages', mode: 'hand' },
  ];
  return [
    ...both(now),
    ...(ui.mages[0] && ui.mages[1] ? [{ key: 'noblue', label: 'Blue’s mages out, red’s kept', set: now, kind: 'noblue' }] : []),
    { key: 'none', label: 'Without mages', set: now, kind: 'none' },
    { key: 'spears', label: 'Their worth in spearmen', set: now, kind: 'spears' },
    ...others.flatMap(both),
  ];
}

// Every case played through unwatched (no drawing), a slice at a time so the page stays alive.
// only: just these cases, by key (for measuring from the console).
async function runAll(only = null) {
  if (batch.running) return;
  const fight = fightNow(), at = ui.fight, runs = fight.runs, limit = fight.limit || 400;
  batch = { running: true, rows: null, note: '', fight: at, mages: ui.mages.slice(), known: structuredClone(ui.known), schools: ui.schools.map(s => s.slice()), options: { ...ui.options } };
  const rows = [];
  if (MAGIC) batch.rows = rows;   // (filled in as they come)
  for (const c of cases().filter(c => !only || only.includes(c.key))) {
    const row = { ...c, runs, firstRout: 0, end: 0, blue: 0, red: 0, blueWins: 0, blueT: {}, redT: {}, magic: [0, 0], fallen: [[], []], bars: [], ...(fight.giants ? { giantRuns: [] } : {}) };
    for (let i = 0; i < runs; i++) {
      batch.note = `${c.label || c.key}, run ${i + 1} of ${runs}…`;
      renderStats();
      const cast = MAGIC ? { mages: c.kind === 'noblue' ? [0, batch.mages[1]] : batch.mages, known: { ...batch.known, ...c.known }, schools: batch.schools, options: batch.options, kind: c.kind === 'noblue' ? 'mages' : c.kind } : null;
      const p = { battle: makeBattle(fight, ui.seed + i * 11, c.set, cast), bar: MAGIC && fight.bar && c.kind === 'mages', reached: null, firstRout: null, end: null, winner: null };
      // (a side with nobody on it, with its mages taken out, is no fight: nobody falls)
      if (MAGIC && [0, 1].some(side => !p.battle.regs.some(r => r.side === side))) { row.empty = true; break; }
      p.battle.allAtOnce = !!c.all;
      let t0 = performance.now(), ai = 0;
      while ((fight.giants ? !over(p, fight) : p.end == null && !fight.over?.(p)) && p.battle.time < limit) {
        p.battle.step(0.05);
        if ((ai -= 0.05) <= 0) { ai = 1; if (!fight.giants || !drive(p.battle, fight)) autopilot(p.battle, MAGIC ? fight : null); }
        track(p);
        if (performance.now() - t0 > 40) { await breathe(); t0 = performance.now(); }
        if (ui.fight !== at) { batch = { running: false, rows: null, note: 'Stopped: the fight was changed.' }; return renderStats(); }
      }
      if (fight.giants) row.giantRuns.push({ ...judge(p, fight), rows: giantRows(p.battle), down: p.battle.giantNotes.down, notes: p.battle.giantNotes });
      if (fight.judge) (row.judged ||= []).push(fight.judge(p));
      if (p.end == null) { p.end = p.battle.time; if (!fight.limit) console.warn(`sandbox: ${c.key} run ${i + 1} of "${fight.name}" had not ended by 400 s`); else row.unended = true; }
      if (MAGIC) {
        const T = p.battle.magicTally();
        row.raised = (row.raised || 0) + T.raised[0] / runs;
        for (const [k, n] of Object.entries(T.casts[0])) (row.casts ||= {})[k] = (row.casts[k] || 0) + (n.hand + n.self) / runs;   // (blue's, for measuring)
        for (const side of [0, 1]) {
          row.magic[side] += Object.values(T.kills[side]).reduce((n, v) => n + v, 0) / runs;
          for (const f of T.fallen) if (f.side === side) row.fallen[side].push(f.time);
        }
        if (p.bar && p.reached != null) {
          const fell = T.fallen.find(f => f.side === 0)?.time;
          row.bars.push({ took: fell == null ? null : fell - p.reached, lost: sum(lossesOf(p.battle)[1]) });
        }
      }
      row.firstRout += (p.firstRout ?? p.end) / runs; row.end += p.end / runs;
      const L = lossesOf(p.battle);
      row.blue += sum(L[0]) / runs; row.red += sum(L[1]) / runs;
      if (p.winner === 0) row.blueWins++;
      for (const [k, n] of Object.entries(L[0])) row.blueT[k] = (row.blueT[k] || 0) + n / runs;
      for (const [k, n] of Object.entries(L[1])) row.redT[k] = (row.redT[k] || 0) + n / runs;
    }
    row.blueTyped = typed(Object.fromEntries(Object.entries(row.blueT).map(([k, n]) => [k, Math.round(n)])));
    row.redTyped = typed(Object.fromEntries(Object.entries(row.redT).map(([k, n]) => [k, Math.round(n)])));
    rows.push(row);
    if (MAGIC) renderStats();
  }
  batch = { ...batch, running: false, rows, note: '' };
  renderStats();
}

// ---- Magic mode's numbers ----

const total = o => Object.values(o).reduce((n, v) => n + v, 0);
const spellName = k => spellNumbers(MAGIC_SET.live, k).name;
const sideWord = side => `<span class="${side ? 'red">red' : 'blue">blue'}</span>`;

// What magic has done in one pane.
function magicNow(p) {
  const b = p.battle, T = b.magicTally(), out = [];
  const cells = (side, k) => {
    const c = T.casts[side][k], kills = T.kills[side][k] || 0, bits = [];
    if (c) bits.push(`${c.hand + c.self}× <small>(${[c.hand ? `${c.hand} by hand` : '', c.self ? `${c.self} himself` : ''].filter(Boolean).join(', ')})</small>`);
    if (kills) bits.push(`<b>${kills}</b> killed`);
    return bits.join(' · ') || '—';
  };
  const used = ['bolt', ...SPELL_KEYS].filter(k => [0, 1].some(side => T.casts[side][k] || T.kills[side][k]));
  out.push(used.length ? `<table><tr><th>Magic</th><th class="blue">Blue</th><th class="red">Red</th></tr>${used.map(k => `<tr><td>${spellName(k)}</td><td>${cells(0, k)}</td><td>${cells(1, k)}</td></tr>`).join('')}</table>` : '<small>No magic yet.</small>');
  const both = (label, a) => (a[0] || a[1] ? `<tr><td>${label}</td><td class="n blue">${Math.round(a[0])}</td><td class="n red">${Math.round(a[1])}</td></tr>` : '');
  const more = both('Health healed', T.healed) + both('Men raised', T.raised) + both('Casts broken', T.broken) + both('Burnt by own side', T.own);
  if (more) out.push(`<table>${more}</table>`);
  if (T.fallen.length) out.push(`<table><tr><th>Mages fallen</th></tr>${T.fallen.map(f => `<tr><td>${sideWord(f.side)} ${f.name} at ${secs(f.time)}, by ${f.cause ? `${spellName(f.cause).toLowerCase()} (${f.by})` : f.by}</td></tr>`).join('')}</table>`);
  if (p.bar && p.reached != null) {
    const fell = T.fallen.find(f => f.side === 0)?.time;
    out.push(`<small>Riders reached him at ${secs(p.reached)}${fell != null ? `; he fell ${(fell - p.reached).toFixed(1)} s later` : ''}. Riders lost: ${sum(lossesOf(b)[1])}.</small>`);
  }
  if (fightNow().loose) {
    const form = f => {
      const hit = T.byForm[1][f], dead = T.dead[0][f] || 0;
      return `<tr><td>${f === 'line' ? 'Line' : 'Loose'}</td><td class="n">${hit ? (hit.men / hit.casts).toFixed(1) : '—'}</td><td class="n">${dead}</td></tr>`;
    };
    out.push(`<table><tr><th>Blue’s ranks</th><th>Men a burst caught</th><th>Dead to magic</th></tr>${form('line')}${form('loose')}</table><small>${circleNow(b)}</small>`);
  }
  return out.join('');
}

// The most men one Fireball could catch in each regiment as it stands, Line against Loose.
function circleNow(b) {
  const R = spellNumbers(b.magic, 'fireball').area;
  const most = r => {
    const men = r.soldiers.filter(s => s.alive && !s.gone);
    return Math.max(0, ...men.map(m => men.filter(o => Math.hypot(o.x - m.x, o.z - m.z) <= R).length));
  };
  const of = f => b.regs.filter(r => r.side === 0 && !r.T.mage && r.formation === f && !r.gone).map(r => `${kindName(r.T.key)} ${most(r)}`).join(', ') || '—';
  return `One Fireball could catch now — in Line: ${of('line')}; in Loose: ${of('loose')}.`;
}

// ---- the comparison ----

// Red's men lost less blue's: what a way of fighting the same fight gained.
const gainOf = r => (r.empty ? 0 : r.red - r.blue);
const wonOf = r => (!r ? '…' : r.empty ? 'no fight' : r.unended ? '—' : `${r.blueWins}/${r.runs}`);
const settingKeys = () => [...(ui.magL.key === '*' ? ['Your mix'] : []), ...PRESETS];
const watched = () => (ui.magL.key === '*' ? 'Your mix' : ui.magL.key);

// The line blue's mages are measured against: the same fight without them (red keeping its own, if it has any).
const baseOf = rows => rows.find(r => r.key === 'noblue') || rows.find(r => r.key === 'none');

// The share left alone: what casting by themselves gained over no mages, against what the same with a hand gained.
function shareOf(rows, key) {
  const get = k => rows.find(r => r.key === k), alone = get(`${key} alone`), hand = get(`${key} hand`), none = baseOf(rows);
  if (!batch.mages[0]) return null;
  if (!alone || !hand || !none) return null;
  const a = gainOf(alone) - gainOf(none), h = gainOf(hand) - gainOf(none);
  return { alone: a, hand: h, share: h >= 2 ? a / h : null };
}
const signed = v => `${v > 0.5 ? '+' : v < -0.5 ? '−' : ''}${Math.abs(Math.round(v))}`;
const shareWords = s => (!s ? '…' : s.share == null ? '<small title="With a hand, the mages gained under 2 men over no mages: too little to take a share of">—</small>'
  : `<b class="${s.share < 0.6 ? 'low' : s.share > 0.9 ? 'high' : ''}">${Math.round(s.share * 100)}%</b>`);

// At a glance, one line a strength: who won, what the mages were worth in men, and how much of it needs no hand.
function summaryTable(rows) {
  const line = key => {
    const get = k => rows.find(r => r.key === k), s = shareOf(rows, key), alone = get(`${key} alone`), hand = get(`${key} hand`);
    if (!alone) return '';
    return `<tr class="${key === watched() ? 'best' : ''}"><td><b>${key}</b> <small>${MAGIC_SET[key]?.name || ''}</small></td><td class="n">${wonOf(alone)}</td><td class="n">${wonOf(hand)}</td>
      <td class="n">${s ? signed(s.alone) : '…'}</td><td class="n">${s ? signed(s.hand) : '…'}</td><td class="n">${shareWords(s)}</td></tr>`;
  };
  const none = rows.find(r => r.key === 'none'), spears = rows.find(r => r.key === 'spears'), kept = rows.find(r => r.key === 'noblue');
  if (!batch.mages[0]) return `<small>Blue has no mages in this fight, so there is nothing to take a share of: see the lines below.</small>`;
  return `<table class="cmp sum"><tr><th>Strength</th><th>Won, left alone</th><th>Won, with a hand</th><th title="Red's men lost less blue's, over the same fight without blue's mages">Men gained alone</th><th>Men gained with a hand</th><th title="Gained left alone as a share of gained with a hand. The bar: at least 60%">Share left alone</th></tr>
    ${settingKeys().map(line).join('')}</table>
    <small>${kept ? `Blue won with its mages out and red’s kept: <b>${wonOf(kept)}</b>. ` : ''}Blue won without any mages: <b>${wonOf(none)}</b>; with their worth in spearmen: <b>${wonOf(spears)}</b>${spears && !spears.empty && none ? ` (${signed(gainOf(spears) - gainOf(none))} men gained over no mages)` : ''}.</small>`;
}

// Every line played, with its numbers.
function detailTable(rows) {
  const fell = r => [0, 1].map(side => {
    const n = batch.mages[side];
    if (r.kind !== 'mages' || !n) return '';
    const t = r.fallen[side];
    return `<span class="${side ? 'red' : 'blue'}">${(t.length / r.runs).toFixed(t.length % r.runs ? 1 : 0)}/${n}${t.length ? ` <small>${Math.round(t.reduce((a, v) => a + v, 0) / t.length)}s</small>` : ''}</span>`;
  }).join(' ');
  const order = ['noblue', 'none', 'spears', ...settingKeys().flatMap(k => [`${k} alone`, `${k} hand`])];
  const line = r => {
    if (r.empty) return `<tr class="base"><td>${r.label}</td><td colspan="7"><small>one side has nobody left: no fight</small></td></tr>`;
    return `<tr class="${r.kind !== 'mages' ? 'base' : r.mode === 'hand' ? 'hand' : ''}"><td>${r.label}</td><td class="n">${wonOf(r)}</td><td class="n">${secs(r.firstRout)}</td><td class="n">${r.unended ? '—' : secs(r.end)}</td>
      <td class="n blue">${Math.round(r.blue)}</td><td class="n red">${Math.round(r.red)}</td>
      <td class="n">${r.kind === 'mages' ? `<span class="blue">${Math.round(r.magic[0])}</span> <span class="red">${Math.round(r.magic[1])}</span>` : ''}</td><td class="n">${fell(r)}</td></tr>`;
  };
  return `<table class="cmp"><tr><th></th><th>Blue won</th><th>1st rout</th><th>End</th><th class="blue">Blue lost</th><th class="red">Red lost</th><th title="Men killed by blue's magic, and by red's">By magic</th><th>Mages fallen</th></tr>
    ${order.map(k => rows.find(r => r.key === k)).filter(Boolean).map(line).join('')}</table>`;
}

// The spec's last lines, in words, for the setting being watched.
function verdict(rows) {
  const get = k => rows.find(r => r.key === k), alone = get(`${watched()} alone`), none = get('none'), spears = get('spears'), s = shareOf(rows, watched());
  if (!batch.mages[0]) return '<p class="verdict">Blue has no mages here.</p>';
  if (!alone || !none || !spears || !s) return '';
  const won = r => (r.empty ? 'had no fight' : r.unended ? 'did not finish' : `won ${r.blueWins} of ${r.runs}`);
  const n = batch.mages[0], who = n === 1 ? 'One mage' : `${n} mages`;
  const share = s.share == null ? 'and even with a casting hand gained too few men to take a share of' : `and gave ${Math.round(s.share * 100)}% of what a casting hand gave${s.share < 0.6 ? ' (under the 60% bar)' : s.share > 0.9 ? ' (above 90%: the hand is worth little)' : ''}`;
  const kept = get('noblue');
  return `<p class="verdict">${who} left alone ${won(alone)} ${share}. ${kept ? `With blue’s mages out and red’s kept, blue ${won(kept)}. Without any mages blue ${won(none)}` : `Without them blue ${won(none)}`}; their worth in spearmen ${won(spears)}.</p>`;
}

function magicBatch() {
  if (fightNow().noRun) return '<small>Nothing to run here: pick spells and cast them. “Restart” stands everyone up again.</small>';
  const rows = batch.fight === ui.fight ? batch.rows : null;
  const go = `<button id="batch-go" ${batch.running ? 'disabled' : ''}>${batch.running ? 'Running…' : 'Run all'}</button> <small>${batch.note}</small>`;
  if (fightNow().judge) {
    const mark = j => (j.pass == null ? '' : j.pass ? '✓ ' : '✗ ');
    return `${go}${(rows || []).map(r => `<h4>${r.label}</h4><table>${(r.judged || []).map((j, i) => `<tr><td>run ${i + 1}</td><td>${mark(j)}${j.text}</td></tr>`).join('')}
      <tr><td>mean</td><td>ended ${secs(r.end)}, blue lost ${Math.round(r.blue)}, red lost ${Math.round(r.red)}</td></tr></table>`).join('') || '<br><small>Plays this fight left alone and with a hand, three runs each, and says whether each met its bar.</small>'}`;
  }
  const key = `<small><b>Left alone</b>: blue’s mages cast only by themselves. <b>With a hand</b>: blue also gets one cast order every 4 s, a stand-in for a player who casts well. Red is the same in every line: its mages by themselves${ui.general ? ', and a hand too' : ''}.</small>`;
  const runs = fightNow().runs;
  if (!rows?.length) return `${go}<br>${key}<br><small>Plays this fight at your setting four ways (left alone, with a hand, without mages, their worth in spearmen), then the other strengths, ${runs} run${runs > 1 ? 's' : ''} each.</small>`;
  const bars = rows.filter(r => r.bars.length).map(r => `${r.label}: ${r.bars.map(b => `${b.took == null ? 'lived' : `${b.took.toFixed(1)} s`}, ${b.lost} lost`).join(' · ')}`);
  return `${go}${verdict(rows)}${summaryTable(rows)}${detailTable(rows)}
    ${bars.length ? `<small><b>From the riders reaching him:</b><br>${bars.join('<br>')}</small><br>` : ''}
    <small>Averages of ${rows[0].runs} run${rows[0].runs > 1 ? 's' : ''}: few, so a share can swing widely between fights this close. Men gained: red’s losses less blue’s, over the same fight without blue’s mages${batch.mages[1] ? ' (red keeps its own)' : ''}. The shaded strength is the one you are watching.</small><br>${key}`;
}

function renderMagic(el) {
  const live = panes.slice(0, ui.compare ? 2 : 1).map(p => {
    const L = lossesOf(p.battle);
    const state = p.end != null ? `${p.winner === 0 ? '<span class="blue">blue</span>' : '<span class="red">red</span>'} won` : 'fighting';
    return `<h4>${p === panes[1] ? 'Right · Left alone' : ui.compare ? 'Left' : 'This fight'} · ${p.set.key}: ${p.set.name}</h4>
      <table><tr><th>First rout</th><td class="n">${secs(p.firstRout)}</td><th>End</th><td class="n">${secs(p.end)}</td><td>${state}</td></tr></table>
      <table><tr><td class="blue">Blue lost</td><td class="n">${sum(L[0])}</td><td><small>${typed(L[0])}</small></td></tr>
      <tr><td class="red">Red lost</td><td class="n">${sum(L[1])}</td><td><small>${typed(L[1])}</small></td></tr></table>${magicNow(p)}`;
  }).join('');
  const scroll = el.scrollTop;
  const hide = '<button id="stats-fold" title="Put the results away to see the field">Hide</button>';
  el.innerHTML = fightNow().practice ? `<h4>Last casts ${hide}</h4>${castList(casts)}${live}`
    : `<h4>What magic changes, this fight ${hide}</h4>${magicBatch()}${live}`;
  el.scrollTop = scroll;
  document.getElementById('stats-fold').onclick = () => document.body.classList.add('stats-off');
  document.body.classList.toggle('has-rows', batch.fight === ui.fight && !!batch.rows?.length);
  document.getElementById('batch-go')?.addEventListener('click', () => runAll());
}

// ---- the loop ----

let last = performance.now(), statsAt = 0;

// Everything one frame does but the drawing: the fight advances (unless paused), the camera and the cards follow.
function advance(dt) {
  if (!paused) {
    let left = dt * speed;
    while (left > 1e-4) {
      const h = Math.min(0.05, left);
      for (const p of panes.slice(0, ui.compare ? 2 : 1)) {
        p.battle.step(h);
        if ((p.clock -= h) <= 0) { p.clock = 1; if (fightNow() !== RIDE_DRILL && fightNow() !== CHAMPION_DRILL && (!fightNow().giants || !drive(p.battle, fightNow()))) autopilot(p.battle, MAGIC ? fightNow() : null); fightNow().tick?.(p.battle, ui.options); }
        track(p);
      }
      left -= h;
    }
  }
  controls.update(dt);
  for (const [i, p] of panes.entries()) if (i === 0 || ui.compare) { p.view.update(i === 0 ? controls.selection : new Set()); p.siege.update(dt); }
  hud.update(controls.selection, paused, speed);
  if (MAGIC) audio.frame(camera, controls.cam, { battle: panes[0].battle, field: true, paused });   // (the left pane is heard)
  document.body.classList.toggle('paused', paused);
}

function draw() {
  const W = innerWidth, H = innerHeight, n = ui.compare ? 2 : 1, w = W / n;
  camera.aspect = w / H;
  camera.updateProjectionMatrix();
  renderer.setScissorTest(n > 1);
  for (let i = 0; i < n; i++) {
    const p = panes[i];
    stage.use(p.scene);
    stage.placeSun(controls.cam, FLAT);
    if (n > 1) { renderer.setViewport(i * w, 0, w, H); renderer.setScissor(i * w, 0, w, H); }
    else renderer.setViewport(0, 0, W, H);
    renderer.render(p.scene, camera);
  }
  stage.use(panes[0].scene);
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  advance(dt);
  draw();
  if (now - statsAt > 400) { statsAt = now; if (!batch.running) renderStats(); document.getElementById('tagL').textContent = `${panes[0].set.key}: ${panes[0].set.name}`; document.getElementById('tagR').textContent = `${MAGIC ? 'Left alone · ' : ''}${panes[1].set.key}: ${panes[1].set.name}`; }
  requestAnimationFrame(frame);
}
// For checks(): one cast by hand through the same order path as a click, on two scratch copies of this fight, side by
// side as the panes are. Says how many casts by hand each had.
function probeCast() {
  const make = () => makeBattle(MAGIC_FIGHTS[0], 5, { ...preset('A') }, { mages: [1, 0], spells: SPELL_KEYS, kind: 'mages' });
  const left = make(), right = make();
  const mage = left.regs.find(r => r.T.mage), foe = left.regs.find(r => r.side === 1);
  mage.x = mage.cx; handed(left, () => right).castSpell([mage], 'firebolt', foe);
  for (let t = 0; t < 8; t += 0.05) { left.step(0.05); right.step(0.05); }
  const byHand = b => b.magicTally().log.filter(c => c.by === 'hand').length;
  return { left: byHand(left), right: byHand(right) };
}
window.sandbox = { advance, draw, build, runAll, casts, spellEach, settingsText, get batch() { return batch; }, renderStats, panel, probeCast: MAGIC ? probeCast : null };

// The switch at the top of the sidebar. (A mode is its own load of the page.)
document.body.classList.toggle('magic', MAGIC);
for (const a of document.querySelectorAll('#modes a')) a.classList.toggle('on', (a.dataset.mode === 'magic') === MAGIC);
if (MAGIC) { document.title = 'Magic Sandbox · Hearth and Host'; document.querySelector('#top .title').textContent = 'Magic sandbox'; }

panel();
build();
requestAnimationFrame(frame);
