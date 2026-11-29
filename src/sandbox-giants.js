// The combat sandbox's frost giant fights (specs/V3_6_NORRHOLD_AND_THE_HOMELAND.md rule 16, bars G1 to G5): their set-ups,
// what is noted while they run, and whether each met its bar. sandbox.js lists them and plays them like any fight.

import { GIANT } from './spells.js';
import { thinkAI } from './ai.js';
import { buildFort } from './walls.js';

const live = s => s.alive && !s.gone;
const secs = t => (t == null ? '—' : `${Math.round(t)} s`);
const giantsOf = b => b.regs.filter(r => r.T.giant);

// ---- set-ups ----
// blue and red are [kind, x, z, count]; red stands mirrored across z = 0, as in every sandbox fight. fort: red's, with
// its gate toward blue. orders(b, giants, notes): what each side is told at the start. later(b, notes): once a second.
const foot = (b, side) => b.regs.filter(r => r.side === side && !r.T.giant && !r.T.engine);

// A fort for red with its gate toward blue (+z), built before anyone is ordered; a second gate to its side for a sally.
function fortFor(b, F) {
  buildFort(b.walls, 1, 0, F.z, F.r, { material: F.material, sides: 8, gateAngle: 0 });
  if (F.postern) {
    const hit = b.walls.pieceAt(F.r * Math.cos(Math.PI / 8), F.z, 1, 8);
    if (hit) b.walls.makeGate(hit.piece, { ready: true });
    else console.warn('sandbox: no piece to make the postern in');
  }
}
const gateOf = b => b.walls.pieces.filter(p => p.gate).sort((p, q) => q.z - p.z)[0];
// the stretch beside the gate, on the side nearer him
const pieceBeside = b => b.walls.pieces.filter(p => !p.gate && p.state === 'up' && (p.a.x + p.b.x) / 2 > 4).sort((p, q) => (q.a.z + q.b.z) - (p.a.z + p.b.z))[0];

function atStructure(b, giants, notes, struct) {
  if (!struct) return console.warn('sandbox: no gate or wall for the giant');
  notes.struct = struct;
  b.orderAttackWall(giants, struct, struct.x, struct.z);
}

export const GIANT_FIGHTS = [
  { giants: 'G1', name: 'G1 · A giant onto spearmen', note: 'One frost giant onto 80 spearmen. The bar: he dies in 40 to 75 s and kills 15 to 35.', blue: [['giant', 0, 12]], red: [['spear', 0, 12, 80]], limit: 200 },
  { giants: 'G2', name: 'G2 · A giant onto swordsmen', note: 'One frost giant onto 72 swordsmen. The bar: he dies in 35 to 65 s and kills 20 to 40: swords do it, dearer than spears.', blue: [['giant', 0, 12]], red: [['sword', 0, 12, 72]], limit: 200 },
  { giants: 'G3', name: 'G3 · Knights’ horse onto a giant', note: '40 heavy cavalry charge one giant from 110 m. The bar: the charge does not kill him, and they lose 4 to 8 riders before he falls or they break off.',
    blue: [['cav', 0, 110, 40]], red: [['giant', 0, 0]], limit: 150,
    orders: (b, giants) => { b.setHold(giants, true); const horse = foot(b, 0); b.orderAttack(horse, giants[0]); b.hurry(horse); } },
  { giants: 'G4', name: 'G4 · Hammer and anvil', note: 'Spears hold his front; 40 heavy cavalry come into his back. The bar: he dies within 25 s of the horse striking.',
    blue: [['spear', 0, 14, 80], ['cav', 0, -90, 40]], red: [['giant', 0, 0]], limit: 150,
    orders: (b, giants) => { const [spears, horse] = foot(b, 0); b.setHold([horse], true); b.orderAttack([spears], giants[0]); b.setHold(giants, true); },
    later: (b, n) => { if (!n.horseSent && n.contact != null && b.time >= n.contact + 4) { n.horseSent = true; const horse = foot(b, 0)[1]; b.setHold([horse], false); b.orderAttack([horse], giantsOf(b)[0]); b.hurry([horse]); b.orderCharge([horse]); } } },
  { giants: 'G5 gate', name: 'G5 · At a stone gate, unopposed', note: 'A giant strikes a stone gate nobody defends. The bar: it falls in 25 to 40 s.',
    blue: [['giant', 0, 0]], red: [['militia', 0, 62, 12]], fort: { z: -45, r: 26, material: 'stone' }, noWinner: true, limit: 90,
    orders: (b, giants, n) => { b.setHold(foot(b, 1), true); atStructure(b, giants, n, gateOf(b)); } },
  { giants: 'G5 defended', name: 'G5 · The gate defended: oil and a sally', note: 'Spearmen on the gate pour oil; 60 more sally from a postern. The bar: he falls before the gate does in at least 2 of 3.',
    blue: [['giant', 0, 0]], red: [['spear', 0, 45, 12], ['spear', 14, 45, 60]], fort: { z: -45, r: 26, material: 'stone', postern: true }, limit: 150,
    orders: (b, giants, n) => { const gate = gateOf(b), [guard, sally] = foot(b, 1); b.orderMan([guard], gate, gate.x, gate.z); b.setHold([sally], true); atStructure(b, giants, n, gate); },
    later: (b, n) => { if (!n.sallied && n.blowAt != null) { n.sallied = true; const sally = foot(b, 1)[1]; b.setHold([sally], false); b.orderAttack([sally], giantsOf(b)[0]); b.hurry([sally]); } } },
  { giants: 'G5 palisade', name: 'G5 · At a palisade', note: 'A giant strikes a stretch of timber wall. The bar: it falls in under 20 s.',
    blue: [['giant', 12, 0]], red: [['militia', 0, 62, 12]], fort: { z: -45, r: 26, material: 'wood' }, noWinner: true, limit: 60,
    orders: (b, giants, n) => { b.setHold(foot(b, 1), true); atStructure(b, giants, n, pieceBeside(b)); } },
  { giants: 'G5 stone', name: 'G5 · At a stone wall', note: 'A giant strikes a stretch of stone curtain. The bar: it still stands after 3 minutes.',
    blue: [['giant', 12, 0]], red: [['militia', 0, 62, 12]], fort: { z: -45, r: 26, material: 'stone' }, noWinner: true, limit: 190,
    orders: (b, giants, n) => { b.setHold(foot(b, 1), true); atStructure(b, giants, n, pieceBeside(b)); } },
  { giants: 'G5 stones', name: 'G5 · A trebuchet on a giant', note: 'A trebuchet shoots at a giant standing by a gate. Two stones that land on him kill him.',
    blue: [['giant', 0, 0]], red: [['trebuchet', 0, 105]], fort: { z: -45, r: 26, material: 'stone' }, noWinner: true, limit: 400,
    orders: (b, giants) => { b.setHold(giants, true); const t = b.regs.find(r => r.engine); b.orderAttack([t], giants[0]); } },
  { giants: 'army', name: 'A host with horse and bows against giants', note: 'Blue: two spear regiments, two of bowmen, two of heavy horse. Red: swords, spears, bows, horse and three giants, worth about the same. Both sides’ captains command.',
    blue: [['spear', -32, 42, 60], ['spear', 32, 42, 60], ['archer', -20, 60, 50], ['archer', 20, 60, 50], ['cav', -95, 48, 40], ['cav', 95, 48, 40]],
    red: [['sword', -45, 36, 60], ['spear', 45, 36, 60], ['archer', 0, 55, 50], ['cav', 100, 45, 40], ['giant', -16, 32], ['giant', 0, 30], ['giant', 16, 32]], ai: true, limit: 400 },
];
for (const f of GIANT_FIGHTS) f.runs = 3;

// Built after the men are on the field (sandbox.js makeBattle).
export function setUp(b, fight) {
  const notes = b.giantNotes = {};
  if (fight.fort) fortFor(b, fight.fort);
  if (fight.noWinner) b.checkWinner = false;
  b.step(0.001);
  fight.orders?.(b, giantsOf(b), notes);
}

// The sandbox's own driving for a giant fight: the captains' for the mixed host, else what the set-up says (the plain
// "everyone goes for the nearest" is done by sandbox.js for those without a captain).
export function drive(b, fight) {
  fight.later?.(b, b.giantNotes);
  if (!fight.ai) return false;
  thinkAI(b, 0, { start: 0 }); thinkAI(b, 1, { start: 0 });
  return true;
}

// What happened, noted as it happens.
export function note(p) {
  const b = p.battle, n = b.giantNotes;
  if (!n) return;
  const giants = giantsOf(b);
  for (const g of giants) {
    const s = g.soldiers[0];
    if (!live(s)) continue;
    if (n.contact == null || n.horse == null) {
      b.forNear(s.x, s.z, GIANT.reach + 2, o => {
        if (o.reg.side === g.side || Math.hypot(o.x - s.x, o.z - s.z) > o.reg.T.reach + GIANT.radius + 0.4) return;
        n.contact ??= b.time;
        if (o.reg.T.mounted) n.horse ??= b.time;
      });
    }
    if (n.struct && n.blowAt == null && g.swing?.kind === 'batter') n.blowAt = g.swing.t0;
  }
  if (n.struct && n.wallDown == null && n.struct.state !== 'up') n.wallDown = b.time;
  if (n.down == null && giants[0]?.slain) { n.down = giants[0].slain.time; n.riders = ridersLost(b); }
  if (n.broke == null) {
    const horse = b.regs.filter(r => r.side === 0 && r.T.mounted);
    if (horse.length && horse.every(r => r.routing || r.gone || r.regrouping)) { n.broke = b.time; n.brokeLost = ridersLost(b); }
  }
}
const ridersLost = b => b.regs.filter(r => r.side === 0 && r.T.mounted).reduce((t, r) => t + r.initial - r.alive, 0);

// Whether the run has told all it will.
export function over(p, fight) {
  const b = p.battle, n = b.giantNotes, g = fight.giants;
  if (g === 'G5 gate' || g === 'G5 palisade') return n.wallDown != null;
  if (g === 'G5 defended') return n.wallDown != null || n.down != null;
  if (g === 'G3') return n.down != null || n.broke != null;
  if (g === 'G5 stone') return b.time >= 180 + (n.blowAt ?? 0);
  if (g === 'G5 stones') return n.down != null;
  return p.end != null || (g !== 'army' && n.down != null);
}

// Did this run meet its fight's bar? { pass (null: no bar), text }.
export function judge(p, fight) {
  const b = p.battle, n = b.giantNotes, giant = giantsOf(b)[0], kills = giant?.tally.kills ?? 0, g = fight.giants;
  const within = (v, lo, hi) => v != null && v >= lo && v <= hi;
  const died = n.down != null ? n.down - (n.contact ?? 0) : null;
  if (g === 'G1' || g === 'G2') {
    const [lo, hi, k0, k1] = g === 'G1' ? [40, 75, 15, 35] : [35, 65, 20, 40];
    return { pass: within(died, lo, hi) && within(kills, k0, k1), text: died != null ? `fell ${secs(died)} after contact, killed ${kills}` : `lived (${Math.ceil(giant.soldiers[0].hp)} health), killed ${kills}; the foot ${p.firstRout != null ? `broke at ${secs(p.firstRout - (n.contact ?? 0))}` : 'stood'}` };
  }
  if (g === 'G3') {
    const lost = n.broke != null && (n.down == null || n.broke < n.down) ? n.brokeLost : n.riders;
    const early = n.down != null && n.down - (n.horse ?? 0) < 6;
    const how = n.down != null && (n.broke == null || n.down < n.broke) ? `he fell ${secs(n.down - (n.horse ?? 0))} after they struck` : n.broke != null ? `they broke off ${secs(n.broke - (n.horse ?? 0))} after striking, him at ${Math.ceil(giant.soldiers[0].hp)} health` : 'neither';
    return { pass: !early && within(lost, 4, 8), text: `${how}; ${lost ?? ridersLost(b)} riders lost` };
  }
  if (g === 'G4') {
    const t = n.down != null && n.horse != null ? n.down - n.horse : null;
    return { pass: within(t, 0, 25), text: t != null ? `fell ${secs(t)} after the horse struck, killed ${kills}` : n.down != null ? 'fell before the horse struck' : 'lived' };
  }
  if (g === 'G5 gate' || g === 'G5 palisade') {
    const t = n.wallDown != null && n.blowAt != null ? n.wallDown - n.blowAt : null;
    return { pass: g === 'G5 gate' ? within(t, 25, 40) : within(t, 0, 19.99), text: t != null ? `${g === 'G5 gate' ? 'the gate' : 'the stretch'} fell ${secs(t)} after he first raised his club (${giant.tally.blows} blows)` : 'it stands' };
  }
  if (g === 'G5 defended') {
    const first = n.down != null && (n.wallDown == null || n.down < n.wallDown);
    return { pass: first, text: first ? `he fell first, at ${secs(n.down)}, after ${giant.tally.blows} blows; gate at ${Math.round(n.struct.hp)} of ${n.struct.maxHp ?? 1100}` : n.wallDown != null ? `the gate fell first, at ${secs(n.wallDown)}; him at ${Math.ceil(giant.soldiers[0].hp)} health` : 'both stand' };
  }
  if (g === 'G5 stone') return { pass: n.wallDown == null, text: n.wallDown == null ? `it stands after ${secs(b.time - (n.blowAt ?? 0))}: ${Math.round(n.struct.hp)} left after ${giant.tally.blows} blows` : `it fell at ${secs(n.wallDown)}` };
  if (g === 'G5 stones') return { pass: n.down != null && giant.tally.stones <= 2, text: n.down != null ? `dead of ${giant.tally.stones} stones at ${secs(n.down)}` : `lived (${giant.tally.stones} stones on him)` };
  const gs = giantsOf(b);
  return { pass: null, text: `${p.winner === 0 ? 'blue' : p.winner === 1 ? 'red' : 'nobody'} won; giants fallen ${gs.filter(r => r.slain).length} of ${gs.length}, they killed ${gs.reduce((t, r) => t + r.tally.kills, 0)}` };
}

// Each giant in a battle: how he stands, what he has done, and what has hurt or killed him.
export function giantRows(b) {
  return giantsOf(b).map(r => {
    const s = r.soldiers[0], total = Object.values(r.hurtBy).reduce((t, v) => t + v, 0);
    const by = Object.entries(r.hurtBy).sort((a, c) => c[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v / total * 100)}%`).join(', ');
    const state = r.slain ? `fell at <b>${secs(r.slain.time)}</b>, the last blow from ${r.slain.by}` : r.routing || r.gone ? 'left the field' : `${Math.ceil(s.hp)} of ${r.T.hp} health`;
    return `<tr><td class="${r.side ? 'red' : 'blue'}">${r.name}</td><td>${state}<br><small>killed ${r.tally.kills}, struck ${r.tally.swept}${r.tally.blows ? `, ${r.tally.blows} blows on the wall` : ''}${total ? `<br>hurt by: ${by}` : ''}</small></td></tr>`;
  }).join('');
}

export function giantPanel(p, fight) {
  const n = p.battle.giantNotes;
  if (!n) return '';
  const wall = n.struct ? `<p><small>${n.struct.gate ? 'Gate' : 'Wall'}: ${n.wallDown != null ? `broken at ${secs(n.wallDown)}` : `${Math.round(n.struct.hp)} health`}</small></p>` : '';
  const done = over(p, fight) ? judge(p, fight) : null;
  return `<table>${giantRows(p.battle)}</table>${wall}${done ? `<p class="verdict">${done.pass == null ? '' : done.pass ? '<b>Bar met.</b> ' : '<b>Bar missed.</b> '}${done.text}.</p>` : ''}`;
}

// Run all: every run's line, and the bar over them.
export function batchTable(rows, fight) {
  const lines = rows.map(r => `<h4>${r.key}: ${r.name}</h4><table>${r.giantRuns.map((g, i) => `<tr><td>run ${i + 1}</td><td>${g.pass == null ? '' : g.pass ? '✓ ' : '✗ '}${g.text}<table>${g.rows}</table></td></tr>`).join('')}</table>${r.giantRuns[0].pass == null ? '' : `<p class="verdict">${r.giantRuns.filter(g => g.pass).length} of ${r.giantRuns.length} runs met the bar.</p>`}`);
  return lines.join('');
}
