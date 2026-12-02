// The magic sandbox's fights for the spell trees (specs/V3_5_SPELL_TREES.md rules 30 to 33): the four spells most
// likely to break battles, each with its bar, and mages against frost giants. sandbox.js lists them after its own and
// plays them like any fight. A fight here may have: known (what each school's mages know), hand (what "a hand for blue"
// does in it), judge (whether a run met the bar), extra (more lines for "Run all"), options (rows of buttons).
import { buildFort } from './walls.js';
import { SPELL_KEYS, schoolSpells } from './spells.js';

export const STRENGTH_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
const strengthKey = 'rts.practice.spellStrengths';

export function readStrengths(storage) {
  try {
    const saved = JSON.parse((storage ?? window.localStorage).getItem(strengthKey));
    return Object.fromEntries(['bolt', ...SPELL_KEYS]
      .filter(k => STRENGTH_STEPS.includes(saved?.[k]) && saved[k] !== 1)
      .map(k => [k, saved[k]]));
  } catch { return {}; }
}

export function saveStrengths(each, storage) {
  try {
    const store = storage ?? window.localStorage;
    if (Object.keys(each).length) store.setItem(strengthKey, JSON.stringify(each));
    else store.removeItem(strengthKey);
  } catch { /* The controls still work when the browser has no storage. */ }
}

const secs = t => (t == null ? '—' : `${Math.round(t)} s`);
const stand = r => !r.gone && !r.routing;
const mages = b => b.regs.filter(r => r.side === 0 && r.T.mage && stand(r));
const lostOf = (b, side) => b.regs.filter(r => r.side === side).reduce((n, r) => n + r.initial - r.alive, 0);
// The red regiment nearest the middle of its line.
const centreOf = b => b.regs.filter(r => r.side === 1 && stand(r) && !r.T.lone && !r.T.range && !r.T.mounted).sort((p, q) => Math.abs(p.cx) - Math.abs(q.cx))[0];

// ---- the practice ground's red side: what they are, how many, and what they do ----

const RED_MIXED = [['spear', 60], ['sword', 60], ['archer', 40]];
const RED_MEN = { spear: 60, sword: 60, knight: 24, archer: 40, giant: 1 };
// Where they stand (as seen from red's side of the field): three abreast, a fourth and fifth behind.
const RED_SPOTS = [[-46, 22], [-16, 22], [14, 22], [-31, 40], [-1, 40]];
const redSpots = n => (n === 1 ? [RED_SPOTS[1]] : n === 2 ? [[-31, 22], [-1, 22]] : RED_SPOTS.slice(0, n));
const MARCH = 22;   // m each way of where it started

export const RED_CHOICES = [
  ['redDo', 'What they do', [['stand', 'Stand still'], ['march', 'March across'], ['charge', 'Charge you']]],
  ['redKind', 'What they are', [['mixed', 'Mixed'], ['spear', 'Spearmen'], ['sword', 'Shield swords'], ['knight', 'Knights'], ['archer', 'Archers'], ['giant', 'Frost giants']]],
  ['redN', 'How many (regiments, or giants)', [['3', '×3'], ['1', '×1'], ['2', '×2'], ['4', '×4'], ['5', '×5']]],
];

function setUpRed(b, o) {
  for (const [i, [x, z]] of redSpots(+(o?.redN || 3)).entries()) {
    const [key, count] = !o?.redKind || o.redKind === 'mixed' ? RED_MIXED[i % 3] : [o.redKind, RED_MEN[o.redKind]];
    const r = b.addRegiment(1, key, x, -z, 0, { count });
    r.post = { x, z: -z };
  }
}

// Once a second: those marching turn back at the end of their walk; those charging go for your nearest.
function driveRed(b, o) {
  const red = b.regs.filter(r => r.side === 1 && !r.T.mage && !r.gone && !r.routing && !r.regrouping);
  for (const r of red) {
    if (o.redDo === 'march' && r.post) {
      r.leg ||= -1;
      if (r.engaged > 0) continue;
      const there = Math.hypot(r.cx - (r.post.x + MARCH * r.leg), r.cz - r.post.z) < 4;
      if (there || !r.dest) { if (there) r.leg = -r.leg; b.orderMove([r], r.post.x + MARCH * r.leg, r.post.z, 0); }
    } else if (o.redDo === 'charge') {
      if (r.engaged > 0 || (!r.T.range && r.targetReg && !r.targetReg.gone && !r.targetReg.routing)) continue;
      let near = null, d = Infinity;
      for (const e of b.regs) {
        const q = Math.hypot(e.cx - r.cx, e.cz - r.cz);
        if (e.side === 0 && !e.gone && !e.routing && q < d) { near = e; d = q; }
      }
      // (archers told to attack would stop at bowshot and shoot: these are sent running at you instead)
      if (near) { if (r.T.range) b.orderMove([r], near.cx, near.cz, 0); else b.orderAttack([r], near); b.hurry([r]); }
    }
  }
}

export function spellFights(ARMY) {
  const FOOT = ARMY.filter(([k]) => ['spear', 'maa', 'sword'].includes(k));
  return [
    { name: 'Raise and the grind', note: 'About 300 a side: three clerics who know Mend and Raise against three wizards. The bar: raised men at most a fifth of blue’s lost, and the battle no more than a quarter longer than without Raise.',
      blue: ARMY, red: ARMY, mages: [3, 3], schools: ['cleric', 'wizard'], known: { cleric: ['mend', 'raise'], wizard: ['firebolt', 'fireball'] },
      extra: [{ key: 'noraise', label: 'Raise unticked', known: { cleric: ['mend'] } }],
      judge: p => {
        const raised = p.battle.magicTally().raised[0], lost = lostOf(p.battle, 0) + raised;
        return { text: `raised ${raised} of ${lost} lost (${Math.round(100 * raised / (lost || 1))}%), ended ${secs(p.end)}`, pass: raised <= lost / 5 };
      } },
    { name: 'Terror before the clash', note: 'Two foot lines 140 m apart, both advancing: five sorcerers who know Dread and Terror, no mages against them. The bar: no red regiment routs before the lines meet, and the first at least 15 s after.',
      blue: FOOT.map(([k, x, , n]) => [k, x, 70, n]), red: FOOT.map(([k, x, , n]) => [k, x, 70, n]), mages: [5, 0], mageAt: [[0, 38]], schools: ['sorcerer', 'mage'], known: { sorcerer: ['dread', 'terror'] },   // (up where the lines will meet)
      extra: [{ key: 'allatonce', label: 'All five on one regiment at once', all: true }, { key: 'nofear', label: 'No Dread or Terror', known: { sorcerer: [] } }],
      // all five at one regiment by one Break click, as soon as every one can reach it
      all: b => {
        const t = centreOf(b), m = mages(b);
        if (t && !b.allSent && m.length && m.every(r => Math.hypot(r.cx - t.cx, r.cz - t.cz) <= 80 && !r.casting && r.mana >= r.manaMax - 1)) { b.allSent = true; b.castKind(m, 'break', t); }
      },
      judge: p => ({ text: `lines met ${secs(p.firstMelee)}, first red rout ${secs(p.redRout)}`, pass: p.redRout == null || (p.firstMelee != null && p.redRout >= p.firstMelee + 15) }) },
    { name: 'Madness in the press', note: 'About 300 a side, the lines left to lock: two sorcerers who know Madness. With a hand each casts it once on red’s centre. The bar: one Madness costs red at most 12 men by its own side (a Wide one 20), and neither regiment breaks within 10 s of its end.',
      blue: ARMY, red: ARMY, mages: [2, 0], schools: ['sorcerer', 'mage'], known: { sorcerer: ['madness'] },
      extra: [{ key: 'wide', label: 'Wide Madness, with a hand', form: 'wide', hand: true }],
      // 10 s after the centre locks, the first casts on it; the second 20 s later. (Only by hand in that line: their own
      // casting is stayed, or they would have cast before the hand could.)
      hand: b => {
        for (const m of mages(b)) m.fireAtWill = false;
        const t = centreOf(b);
        if (t && t.engaged > 0) b.lockedAt ??= b.time;
        if (b.lockedAt == null) return;
        const m = mages(b), i = b.mageNext || 0;
        if (i < 2 && m[i] && b.time >= b.lockedAt + 10 + i * 20 && t && b.castSpell([m[i]], 'madness', t)) b.mageNext = i + 1;
      },
      judge: p => {
        const wide = p.battle.magic.form === 'wide', most = wide ? 20 : 12, list = p.battle.mads;
        return { text: list.length ? list.map(m => `${m.dead} killed by their own${m.routed ? `, ${m.routed} broke` : ''}`).join(' · ') : 'never cast', pass: !!list.length && list.every(m => m.dead <= most && !m.routed) };
      } },
    { name: 'Earthquake at the wall', note: 'A fort held by spearmen and archers on its walls. Blue: two wizards who know Earthquake, two trebuchets, or both. The bar: on stone the wizards open no breach sooner than the trebuchets, and a quake takes at most a third of the defenders inside it.',
      blue: [], red: [], mages: [2, 0], mageAt: [[0, 44]], schools: ['wizard', 'mage'], known: { wizard: ['earthquake'] }, limit: 420, quake: true,
      options: [['tools', 'Blue brings', [['wizards', 'Wizards'], ['trebuchets', 'Trebuchets'], ['both', 'Both']]], ['wall', 'The wall', [['stone', 'Stone'], ['wood', 'Wood']]]],
      noMages: o => o.tools === 'trebuchets',
      setUp: (b, o) => {
        buildFort(b.walls, 1, 0, -30, 26, { material: o.wall, sides: 8, gateAngle: 0 });
        const near = b.walls.pieces.filter(p => !p.gate && p.a.z + p.b.z > -70).sort((p, q) => Math.abs(p.a.x + p.b.x) - Math.abs(q.a.x + q.b.x));
        for (const [i, key] of [[0, 'spear'], [1, 'archer'], [2, 'spear'], [3, 'archer']]) {
          const P = near[i % near.length], x = (P.a.x + P.b.x) / 2, z = (P.a.z + P.b.z) / 2, r = b.addRegiment(1, key, x * 0.5, -30 + (z + 30) * 0.5, 0, { count: 24 });
          b.setHold([r], true);
          b.orderMan([r], P, x, z);
        }
        const mark = near[0];   // a stretch of the wall beside the gate (what the bar compares: stone against stone)
        b.quakeMark = { x: (mark.a.x + mark.b.x) / 2, z: (mark.a.z + mark.b.z) / 2 };
        if (o.tools !== 'wizards') {
          const t = [-14, 14].map(x => b.addRegiment(0, 'trebuchet', x, 110, Math.PI));
          for (const r of t) b.orderAttackWall([r], mark, b.quakeMark.x, b.quakeMark.z);
        }
      },
      hand: b => { for (const m of mages(b)) m.fireAtWill = false; for (const m of mages(b)) if (!m.casting && b.quakeMark && !b.castWhy(m, 'earthquake')) b.castSpell([m], 'earthquake', b.quakeMark); },
      over: p => p.breach != null && p.battle.time > p.breach + 8,
      judge: p => {
        const q = p.battle.quakes || [], shares = q.map(z => { const them = z.caught.filter(s => s.reg.side === 1); return them.length ? them.filter(s => !s.alive).length / them.length : 0; });
        const first = p.shotAt;
        return { text: `breach ${p.breach == null ? 'never' : `${secs(p.breach - (first ?? 0))} after the first ${q.length ? 'quake' : 'shot'}`}${shares.length ? `; defenders in each quake lost ${shares.map(s => `${Math.round(100 * s)}%`).join(', ')}` : ''}`,
          pass: shares.every(s => s <= 1 / 3) };
      } },
    { name: 'Mages against frost giants', note: 'Spears and swords with a cleric, a wizard and a sorcerer against three frost giants: the north’s last act. No bar; watch what each spell does to a giant.',
      blue: [['spear', -20, 22, 80], ['sword', 20, 22, 60]], red: [['giant', -16, 30, 1], ['giant', 0, 36, 1], ['giant', 16, 30, 1]], mages: [3, 0], schools: [['cleric', 'wizard', 'sorcerer'], 'mage'],
      known: { cleric: ['mend', 'shield', 'zeal'], wizard: ['firebolt', 'boulder', 'strike'], sorcerer: ['wither', 'doom', 'snare'] }, limit: 200,
      judge: p => {
        const g = p.battle.regs.filter(r => r.T.giant), down = g.filter(r => r.slain).length;
        return { text: `${down} of ${g.length} giants down, blue lost ${lostOf(p.battle, 0)}, ended ${secs(p.end)}`, pass: null };
      } },
    // Somewhere to try things (the creator, 2026-11-29): the enemy takes it, standing unless told otherwise.
    { name: 'Practice ground', practice: true, noRun: true,
      note: 'Red never runs, and stands, marches or charges as set above. A stone wall with a gate on the right, a timber one on the left. Your mages cast only when you tell them; some of your own men lie dead and hurt.',
      blue: [['spear', -34, 6, 60], ['spear', 6, 6, 60]], red: [], mages: [6, 0], mageAt: [[8, 24]],   // (all in reach of the right-hand wall)
      schools: [['wizard', 'sorcerer', 'cleric', 'wizard', 'sorcerer', 'wizard'], 'mage'], known: { cleric: schoolSpells('cleric'), wizard: schoolSpells('wizard'), sorcerer: schoolSpells('sorcerer') }, leave: [0, 1],
      options: [['mana', 'Mana', [['endless', 'Endless, no cooldowns'], ['normal', 'As in a fight']]], ...RED_CHOICES],
      setUp: setUpRed, tick: driveRed,
      after: (b, o) => {
        b.endless = o?.mana !== 'normal';
        for (const r of b.regs) {
          b.setHold([r], !(r.side === 1 && !r.T.mage && o?.redDo && o.redDo !== 'stand'));
          b.setFireAtWill([r], false);   // (nobody shoots, bolts or casts of their own)
          if (r.side === 1) r.steadfast = true;   // (nerve falls as it would; they do not run)
        }
        const stone = b.walls.placeLine(34, -12, 70, -12, 1, 'stone', { ready: true });
        if (stone.ok) b.walls.makeGate(stone.pieces[Math.floor(stone.pieces.length / 2)], { ready: true });
        b.walls.placeLine(-94, -8, -66, -8, 1, 'wood', { ready: true });
        const hurt = b.regs.find(r => r.side === 0 && !r.T.lone);
        if (hurt) for (const [i, s] of hurt.soldiers.slice().sort((p, q) => Math.hypot(p.x - hurt.x, p.z - hurt.z) - Math.hypot(q.x - hurt.x, q.z - hurt.z)).entries()) {
          if (i < 14) { b.kill(s); hurt.preDead = (hurt.preDead || 0) + 1; }
          else if (i < 40) s.hp = Math.max(1, s.hp * 0.4);
        }
      } },
  ];
}
