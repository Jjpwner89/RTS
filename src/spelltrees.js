// The spell trees in a battle (specs/V3_5_SPELL_TREES.md): what each spell past V3-3's six does, the states they leave
// on regiments, lines and circles on the ground, fire and earth on what is built, one click for many mages, and the
// sandbox hand's tests for them. Battle's methods, like magic.js; the numbers are spells.js. With no spell cast none
// of the hooks battle.js calls does anything.
import { TREES, FIRE_WOOD, ROLL, OWN } from './spells.js';
import { audio } from './audio.js';

const live = s => s.alive && !s.gone;
const mid = r => ({ x: r.cx, z: r.cz });
const gap = (a, b) => Math.hypot(a.cx - b.cx, a.cz - b.cz);
// The nearest point of the segment a-b to (x, z), and how far it is.
export function segNear(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  const px = ax + dx * t, pz = az + dz * t;
  return { d: Math.hypot(x - px, z - pz), x: px, z: pz };
}
// Whether the walk p-q crosses the segment a-b.
export function crosses(p, q, a, b) {
  const side = (o, u, v) => (u.x - o.x) * (v.z - o.z) - (u.z - o.z) * (v.x - o.x);
  return side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0;
}
// The two ends of a line laid at (x, z) square to `face` (the way from the mage to it).
export function lineEnds(x, z, face, length) {
  const rx = Math.cos(face) * length / 2, rz = -Math.sin(face) * length / 2;
  return { a: { x: x - rx, z: z - rz }, b: { x: x + rx, z: z + rz } };
}
// A harmful spell as it falls on the caster's own side: OWN.share of everything it does to them, the damage and the
// morale, the states and the throwing about. (What it does to a wall or a building is not to a regiment: unchanged.)
export function onOwn(S) {
  if (S.kind === 'aid') return S;
  const k = OWN.share, W = scaled(S, k);
  for (const f of ['knock', 'unbraced', 'back', 'mill']) if (S[f]) W[f] = S[f] * k;
  // (slows the rows keep outside what a form scales)
  if (S.key === 'dread' || S.key === 'icewall') for (const f of ['slow', 'stiff']) W[f] = 1 + (S[f] - 1) * k;
  return W;
}
// What of a harm reaches a regiment, by whose side cast it.
export const shareFor = (side, r) => (r.side === side ? OWN.share : 1);
// States a regiment or a spot either carries or does not: a second one adds nothing.
const STATES = new Set(['shield', 'spellward', 'vigour', 'zeal', 'terror', 'doom', 'dread', 'despair', 'snare', 'blind', 'madness', 'sanctuary', 'hallowed']);
// Spells that pick their men one by one.
export const PICKS = new Set(['wither', 'rot', 'chill', 'strike', 'mend', 'renew']);
// A spell's numbers with its effects scaled by k (Hallowed ground weakens what lands on it).
function scaled(S, k) {
  const W = { ...S }, muls = S.muls || [];
  for (const f of S.fx || []) if (S[f]) W[f] = muls.includes(f) ? 1 + (S[f] - 1) * k : S[f] * k;
  return W;
}

const STORM_DRIFT = 3.2;   // m/s: foot at a march
export const TREE_MAGIC = {
  initTrees() {
    this.zones = [];      // circles on the ground: { k, x, z, r, until, side, S, from, next, pulses }
    this.ice = [];        // walls of ice: { a, b, r, hp, until, side }
    this.alight = [];     // what is built and burning: { thing, until }
    this.renews = [];     // men healing: { men, until, next, heal, side }
    this.arcs = [];       // lightning to be drawn: { pts: [{ x, y, z }], time }
    this.mads = [];       // each Madness cast: { side, from, until, regs, dead, ended }
    this.treeTick = 0;
    if (this.nav) this.nav.ice = this.ice;
  },

  // ---- states on regiments ----

  hex(o, k) { const h = o.hex?.[k]; return h && h.until > this.time ? h : null; },
  setHex(o, k, secs, data = {}) { (o.hex ||= {})[k] = { until: this.time + secs, ...data }; },
  // How much of a state an enemy spell leaves on a regiment (Spell ward cuts it short).
  warded(o) { return this.hex(o, 'spellward')?.short ?? 1; },

  // Whether a regiment already has what k leaves.
  already(o, k) {
    if (k === 'shield') return o.shieldUntil > this.time;
    if (k === 'terror') return o.terrorUntil > this.time;
    if (k === 'wither') return o.witherUntil > this.time;
    if (k === 'madness') return !!o.mad;
    return !!this.hex(o, k);
  },

  // Doom, Blind and Spell ward on one blow, arrow, bolt or spell (battle.js hurt).
  hexHarm(t, dmg, by, cause) {
    const r = t.reg;
    if (r.hex) {
      if (cause && by && by.side !== r.side) dmg *= this.hex(r, 'spellward')?.cut ?? 1;
      dmg *= this.hex(r, 'doom')?.harm ?? 1;
    }
    if (by?.hex) dmg *= this.hex(by, 'blind')?.weak ?? 1;
    return dmg;
  },
  // Fear's own bite of nerve: it goes below the floor that holds other spells (Spell ward halves it).
  nerveBite(o, by) { if (!o.T.lone) o.morale -= by * (this.hex(o, 'spellward') ? 0.5 : 1); },
  // How fast a regiment's men go: Vigour, Chill, Blizzard, Snare, a Madness that mills. A giant is never slowed by frost.
  hexPace(r) {
    if (this.hex(r, 'snare') || this.hex(r, 'cower') || (r.mad && !r.mad.foe)) return 0;
    let k = (this.hex(r, 'vigour')?.fast ?? 1) * (this.hex(r, 'dread')?.slow ?? 1);
    if (!r.T.giant) k *= (this.hex(r, 'chill')?.slow ?? 1) * (this.hex(r, 'snowed')?.slow ?? 1);
    return k;
  },
  // How much longer between its men's blows and shots.
  hexStiff(r) { return r.hex ? (this.hex(r, 'chill')?.stiff ?? 1) * (this.hex(r, 'dread')?.stiff ?? 1) : 1; },
  // Zeal and Hallowed ground on a man's blow: { sure, hits } or null.
  blessing(r, s) {
    let sure = 0, hits = 1;
    const z = r.hex && this.hex(r, 'zeal');
    if (z) { sure += z.sure; hits *= z.hits; }
    const h = this.zones.find(o => o.k === 'hallowed' && o.side === r.side && Math.hypot(s.x - o.x, s.z - o.z) <= o.r);
    if (h) { sure += h.S.sure; hits *= h.S.hits; }
    return sure || hits !== 1 ? { sure, hits } : null;
  },
  sheltered(r) { return this.zones.some(o => o.k === 'sanctuary' && o.side === r.side && Math.hypot(r.cx - o.x, r.cz - o.z) <= o.r); },
  // A spell as it lands at (x, z) from a side: weaker on the other side's Hallowed ground.
  onGround(side, x, z, S) {
    const h = this.zones.find(o => o.k === 'hallowed' && o.side !== side && Math.hypot(x - o.x, z - o.z) <= o.r);
    return h ? scaled(S, h.S.weaken) : S;
  },
  // A regiment's charge is lost: it must re-form before another.
  loseCharge(r) { r.chargeUntil = 0; for (const s of r.soldiers) s.charged = true; },
  knockDown(s, secs) { if (!s.reg.T.giant) { s.downUntil = Math.max(s.downUntil || 0, this.time + secs * this.warded(s.reg)); s.target = null; } },

  // ---- spells on a regiment ----

  // The ones that take at once (magic.js touch has shield, mend, terror, raise and wither).
  touchTree(r, o, S, part = null) {
    const k = S.key, foe = o.side !== r.side, short = foe ? this.warded(o) : 1;
    if (k === 'renew') {
      const men = this.pickMen(o, k, S.men, S.lasts, part);
      this.setHex(o, k, S.lasts);
      this.renews.push({ men, until: this.time + S.lasts, next: this.time + 0.5, heal: S.heal, side: r.side });
      this.hearten(o, S.morale);
    } else if (k === 'spellward') { this.setHex(o, k, S.lasts, { cut: S.cut, short: S.short, by: r }); this.hearten(o, S.morale); }
    else if (k === 'vigour') { this.setHex(o, k, S.lasts, { fast: S.fast, rest: S.rest }); this.hearten(o, S.morale); }
    else if (k === 'zeal') { this.setHex(o, k, S.lasts, { sure: S.sure, hits: S.hits }); this.hearten(o, S.morale); }
    else if (k === 'chill') {
      for (const s of this.pickMen(o, k, S.men, 2, part)) this.hurt(s, S.dmg, r, k);
      if (!o.T.giant) this.setHex(o, k, S.lasts * short, { slow: S.slow, stiff: S.stiff });
      this.daunt(o, S.morale);
    } else if (k === 'rot') this.rotOn(r, o, S, { n: 1, max: S.spreads, regs: new Set([o]), full: S }, part);
    else if (k === 'doom') { this.setHex(o, k, S.lasts * short, { harm: S.harm }); this.daunt(o, S.morale); }
    else if (k === 'dread') { if (!o.T.lone) { this.setHex(o, k, S.lasts * short, { drain: S.drain, slow: S.slow, stiff: S.stiff }); this.nerveBite(o, S.morale); } }
    else if (k === 'despair') { if (!o.T.lone) this.setHex(o, k, S.lasts * short, { loss: S.loss }); }
    else if (k === 'snare') { this.setHex(o, k, S.lasts * short); this.loseCharge(o); this.daunt(o, S.morale); }
    else if (k === 'blind') { this.setHex(o, k, S.lasts * short, { weak: S.weak }); this.daunt(o, S.morale); }
    else if (k === 'madness') this.madden(r, o, S);
    else if (k === 'strike') {
      const men = o.T.lone ? o.soldiers.filter(live) : this.pickMen(o, k, S.men, 2, part);
      for (const m of men) this.lightning(r, m, S, k);
      this.daunt(o, S.morale);
    } else if (k === 'chain') this.chainFrom(r, o, S, part?.start);
    if (S.kind !== 'aid') o.lastHit = o.spellAt = this.time;
  },

  // Rot on one regiment; `chain` is the one sickness as it passes on.
  rotOn(r, o, S, chain, part = null) {
    const short = this.warded(o), men = this.pickMen(o, 'rot', S.men, S.lasts * short, part);
    this.setHex(o, 'rot', S.lasts * short);
    this.withers.push({ men, reg: o, from: r, until: this.time + S.lasts * short, next: this.time + 0.5, dps: S.dps, morale: S.morale, kind: 'rot', S, chain, passAt: this.time + S.every });
  },
  // Every few seconds it passes to any regiment whose men stand against these, whichever side it is.
  passRot(w) {
    if (w.chain.n >= w.chain.max || w.reg.gone) return;
    const found = new Set();
    for (const s of w.reg.soldiers) {
      if (!live(s)) continue;
      this.forNear(s.x, s.z, w.S.touch, o => {
        if (o.reg !== w.reg && !this.spared(o.reg) && !o.reg.T.engine && !w.chain.regs.has(o.reg) && Math.hypot(o.x - s.x, o.z - s.z) <= w.S.touch) found.add(o.reg);
      });
    }
    for (const o of found) {
      if (w.chain.n >= w.chain.max) break;
      w.chain.n++;
      w.chain.regs.add(o);
      this.rotOn(w.from, o, o.side === w.from.side ? onOwn(w.chain.full) : w.chain.full, w.chain);
      this.showSpell('rot', o.cx, o.cz, this.girth(o), o);
      audio.play('rot', mid(o), this); // audio
    }
  },

  // A regiment locked with ours turns on its nearest neighbour; with none near it mills where it stands.
  madden(r, o, S) {
    if (o.T.lone || o.engine || o.mad) return;
    let other = null, near = S.ally;
    for (const e of this.regs) {
      if (e === o || e.side !== o.side || !this.usable(e) || e.T.lone || e.engine || e.mad) continue;
      let d = Infinity;
      for (const s of e.soldiers) if (live(s)) d = Math.min(d, Math.hypot(s.x - o.cx, s.z - o.cz));
      if (d <= near) { near = d; other = e; }
    }
    const secs = (other ? S.lasts : S.mill) * this.warded(o);
    const log = { side: r.side, from: r, at: this.time, until: this.time + secs, regs: other ? [o, other] : [o], dead: 0, ended: false, routed: 0 };
    this.mads.push(log);
    o.mad = { until: log.until, foe: other, log, was: o.targetReg };
    if (other) other.mad = { until: log.until, foe: o, log, was: other.targetReg };
    for (const m of log.regs) for (const s of m.soldiers) s.target = null;
    this.daunt(o, S.morale);
    if (other) { this.daunt(other, S.shock); this.showSpell('madness', other.cx, other.cz, this.girth(other), other); }
    this.event(o.side, other ? `${this.label(o)} turn on ${this.label(other)}!` : `${this.label(o)} have lost their wits.`);
  },

  // ---- lightning ----

  arc(pts) {
    this.arcs.push({ pts: pts.map(p => ({ x: p.x, y: p.y ?? this.heightAt(p.x, p.z) + 1, z: p.z })), time: this.time });
    if (this.arcs.length > 80) this.arcs.shift();
  },
  // One bolt on a man: him, and a little to those beside him, whichever side they are (his own take half).
  lightning(r, man, S, cause) {
    const x = man.x, z = man.z;
    this.arc([{ x: x + (this.rand() - 0.5) * 3, y: this.heightAt(x, z) + 16, z: z + (this.rand() - 0.5) * 3 }, { x, z }]);
    this.hurt(man, this.rolled(man, S.dmg * shareFor(r.side, man.reg)), r, cause);
    this.forNear(x, z, S.near, o => {
      if (o === man || this.spared(o.reg) || Math.hypot(o.x - x, o.z - z) > S.near) return;
      this.hurt(o, this.rolled(o, S.splash * shareFor(r.side, o.reg)), r, cause);
    });
    this.showSpell(cause, x, z, 2.5);
    audio.play(this.rand() < 0.5 ? 'thunder' : 'zap', { x, z }, this); // audio
  },
  // Chain: from man to nearest man, each leap weaker, whichever side he is. Men further apart than it leaps stop it.
  chainFrom(r, o, S, start = null) {
    let man = o.soldiers.length === 1 ? o.soldiers.find(live) : start && live(start) ? start : this.middleMan(o);
    if (!man) return;
    const hit = new Set(), regs = new Set(), pts = [{ x: r.cx, y: this.heightAt(r.cx, r.cz) + 2.4, z: r.cz }];
    let dmg = S.dmg;
    for (let i = 0; i <= S.jumps && man; i++) {
      hit.add(man);
      regs.add(man.reg);
      pts.push({ x: man.x, z: man.z });
      this.hurt(man, dmg * shareFor(r.side, man.reg), r, 'chain');
      this.showSpell('chain', man.x, man.z, 1.6);
      dmg *= S.fall;
      let next = null, d = S.reach;
      this.forNear(man.x, man.z, S.reach, m => {
        if (hit.has(m) || !live(m) || this.spared(m.reg)) return;
        const q = Math.hypot(m.x - man.x, m.z - man.z);
        if (q <= d) { d = q; next = m; }
      });
      man = next;
    }
    this.arc(pts);
    for (const g of regs) { this.daunt(g, S.morale * shareFor(r.side, g)); g.lastHit = g.spellAt = this.time; }
    r.chainHit = hit.size;
  },

  // ---- circles on the ground ----

  // Everyone inside, both sides, then the regiments they belong to.
  within(z, fn) {
    const regs = new Set();
    this.forNear(z.x, z.z, z.r, o => {
      // (a wall stands between a spell and a man; not between the ground shaking and him)
      if (this.spared(o.reg) || Math.hypot(o.x - z.x, o.z - z.z) > z.r || (z.k !== 'earthquake' && z.k !== 'tremor' && this.wallBetween(z.x, z.z, o.x, o.z))) return;
      regs.add(o.reg);
      fn?.(o);
    });
    return regs;
  },
  groundSpell(r, spot, S) {
    const k = S.key, z = { k, x: spot.x, z: spot.z, r: S.area, side: r.side, from: r, S, until: this.time, next: this.time + 0.5, pulses: 0 };
    this.showSpell(k, z.x, z.z, z.r);
    if (S.sounds?.land) audio.play(S.sounds.land, z, this); // audio
    if (k === 'sanctuary' || k === 'hallowed') {
      z.until = this.time + S.lasts;
      for (const o of this.regs) if (o.side === r.side && !o.gone && !o.routing && k === 'sanctuary' && Math.hypot(o.cx - z.x, o.cz - z.z) <= z.r) this.hearten(o, S.morale);
    } else if (k === 'tremor') {
      const mine = onOwn(S), as = g => (g.side === r.side ? mine : S);
      const hit = this.within(z, o => {
        const W = as(o.reg);
        this.hurt(o, this.rolled(o, W.dmg + (o.reg.T.mounted ? W.unhorse : 0)), r, k);
        this.knockDown(o, W.down);
      });
      for (const g of hit) { this.daunt(g, as(g).morale); this.loseCharge(g); g.lastHit = g.spellAt = g.areaHitAt = this.time; }
      this.shatterIce(z.x, z.z, z.r);
      return;
    } else if (k === 'earthquake') { z.next = this.time; z.until = this.time + S.every * (S.pulses - 1) + 0.1; z.caught = [...this.soldiersIn(z)]; (this.quakes ||= []).push(z); }
    else if (k === 'blizzard') { z.until = this.time + S.lasts; z.gust = this.time + ROLL.beat / 2; }
    else if (k === 'storm') { z.until = this.time + S.lasts; z.next = this.time; z.follow = spot.follow || null; }
    this.zones.push(z);
  },
  soldiersIn(z) { const out = []; this.within(z, o => out.push(o)); return out; },

  // ---- lines on the ground ----

  layLine(r, spot, S) {
    const face = spot.face ?? Math.atan2(spot.x - r.cx, spot.z - r.cz), { a, b } = lineEnds(spot.x, spot.z, face, S.length);
    const reach = S.length / 2 + S.width;
    if (S.sounds?.land) audio.play(S.sounds.land, spot, this); // audio
    if (S.key === 'flamewall') {
      const f = { x: spot.x, z: spot.z, r: S.width / 2, ax: a.x, az: a.z, bx: b.x, bz: b.z, until: this.time + S.lasts, next: this.time + 0.5, tick: S.tick, morale: S.burnMorale, side: r.side, from: r, cause: 'flamewall' };
      this.spellFires.push(f);
      this.sear(f);   // (whoever stands there the moment it lands)
      const hit = new Set();
      this.forNear(spot.x, spot.z, reach, o => { if (!this.spared(o.reg) && segNear(o.x, o.z, a.x, a.z, b.x, b.z).d <= S.width) hit.add(o.reg); });
      for (const g of hit) { this.daunt(g, S.morale * shareFor(r.side, g)); g.lastHit = g.spellAt = this.time; }
      for (let d = 0; d <= 1.001; d += 4 / S.length) {
        const x = a.x + (b.x - a.x) * d, z = a.z + (b.z - a.z) * d;
        this.showSpell('flamewall', x, z, 3);
        this.setAlight(this.builtNear(x, z, FIRE_WOOD.near));
        this.shatterIce(x, z, 2);
      }
      return;
    }
    const wall = { a, b, r: S.width / 2, hp: S.hp, until: this.time + S.lasts, side: r.side };
    this.ice.push(wall);
    this.navRedo();
    // Men where it rises are pushed out to the mage's side of it, and chilled.
    const nx = Math.sin(face), nz = Math.cos(face), s0 = Math.sign((r.cx - spot.x) * nx + (r.cz - spot.z) * nz) || -1, chilled = new Set();
    this.forNear(spot.x, spot.z, reach + 1, o => {
      const q = segNear(o.x, o.z, a.x, a.z, b.x, b.z), out = wall.r + 1.4;
      if (q.d > out || this.spared(o.reg)) return;
      o.x = o.lx = q.x + nx * s0 * (out + 0.2);
      o.z = o.lz = q.z + nz * s0 * (out + 0.2);
      o.via = null;
      chilled.add(o.reg);
    });
    const mine = onOwn(S);
    for (const g of chilled) if (!g.T.giant) { const W = g.side === r.side ? mine : S; this.setHex(g, 'chill', S.chill, { slow: W.slow, stiff: W.stiff }); }
  },
  navRedo() { if (this.nav) { this.nav.ice = this.ice; this.nav.version = -1; this.nav.sync(); } },
  shatterIce(x, z, rad) {
    const n = this.ice.length;
    if (!n) return;
    const gone = this.ice.filter(w => segNear(x, z, w.a.x, w.a.z, w.b.x, w.b.z).d <= rad + w.r);
    if (!gone.length) return;
    this.dropIce(gone);
  },
  dropIce(gone) {
    for (const w of gone) {
      this.ice.splice(this.ice.indexOf(w), 1);
      audio.play('stone', { x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 }, this); // audio
    }
    this.navRedo();
  },

  // ---- what is built: walls, gates, towers, buildings, engines ----

  builtNear(x, z, rad) {
    const out = [];
    for (const p of this.walls.pieces) if (p.state === 'up' && segNear(x, z, p.a.x, p.a.z, p.b.x, p.b.z).d <= rad + p.M.thick / 2) out.push(p);
    for (const n of this.walls.nodes) { const t = n.tower; if (t && t.state === 'up' && Math.hypot(t.x - x, t.z - z) <= rad + t.M.towerR) out.push(t); }
    for (const b of this.structures?.() || []) if (b.state !== 'ruined' && !b.removed && b.hp > 0 && Math.hypot(b.x - x, b.z - z) <= rad + (b.B?.radius || 4)) out.push(b);
    for (const r of this.regs) if (r.engine?.maxHp && r.engine.hp > 0 && !r.gone && Math.hypot(r.cx - x, r.cz - z) <= rad + 2) out.push(r);
    return out;
  },
  batter(thing, dmg) {
    if (thing.engine) { thing.engine.hp -= dmg; return; }
    this.hitStructure(thing, dmg, 'spell');
  },
  // Fire takes wood: walls, gates and towers of timber, buildings and engines. Stone does not burn.
  setAlight(things) {
    for (const t of things) {
      if (t.material === 'stone') continue;
      const old = this.alight.find(a => a.thing === t);
      if (old) old.until = this.time + FIRE_WOOD.secs;
      else this.alight.push({ thing: t, until: this.time + FIRE_WOOD.secs });
    }
  },
  placeOfBuilt(t) { return t.engine ? mid(t) : t.a ? { x: (t.a.x + t.b.x) / 2, z: (t.a.z + t.b.z) / 2 } : { x: t.x, z: t.z }; },

  // ---- once a step (states that run on) ----

  updateTrees(dt) {
    for (const r of this.regs) {
      if (!r.mad) continue;
      const m = r.mad, foe = m.foe;
      if (this.time >= m.until || r.gone || r.routing || (foe && (foe.gone || foe.routing))) {
        r.mad = null;
        for (const s of r.soldiers) if (s.target?.reg.side === r.side) s.target = null;
        r.dest = null;
        r.targetReg = m.was && this.usable(m.was) ? m.was : null;
        r.x = r.cx; r.z = r.cz;
        if (!m.log.ended) { m.log.ended = true; m.log.end = this.time; }
        continue;
      }
      r.targetReg = null;
      r.after = null;
      r.dest = foe ? { x: foe.cx, z: foe.cz, angle: Math.atan2(foe.cx - r.cx, foe.cz - r.cz) } : null;
    }
    // (for the sandbox's bar: whether either regiment broke within 10 s of its end)
    for (const log of this.mads) if (log.ended && this.time <= log.end + 10) log.routed = Math.max(log.routed, log.regs.filter(g => g.routing || g.routedAt >= log.at).length);

    if (this.renews.length) this.renews = this.renews.filter(w => {
      if (this.time < w.next) return this.time < w.until + 0.5;
      w.next += 0.5;
      for (const s of w.men) if (live(s)) { const was = s.hp; s.hp = Math.min(s.reg.T.hp, s.hp + w.heal * 0.5); this.magicTally().healed[w.side] += s.hp - was; }
      return w.next <= w.until + 1e-6;
    });
    for (const w of this.withers) if (w.kind === 'rot' && this.time >= w.passAt && this.time < w.until) { w.passAt += w.S.every; this.passRot(w); }

    for (const z of this.zones) {
      const f = z.follow;
      if (f && !f.reg.gone) {   // toward its unit at a walking pace: marching men stay under it, running men get out
        const dx = f.reg.cx + f.dx - z.x, dz = f.reg.cz + f.dz - z.z, d = Math.hypot(dx, dz), step = Math.min(d, STORM_DRIFT * dt);
        if (d > 0.01) { z.x += dx / d * step; z.z += dz / d * step; }
      }
      if (this.time < z.next) continue;
      const S = z.S;
      if (z.k === 'earthquake') {
        if (z.pulses >= S.pulses) continue;
        z.pulses++;
        z.next += S.every;
        const mine = onOwn(S), as = g => (g.side === z.side ? mine : S);
        const hit = this.within(z, o => { this.hurt(o, this.rolled(o, as(o.reg).dmg), z.from, 'earthquake'); this.knockDown(o, as(o.reg).down); });
        for (const g of hit) { this.daunt(g, as(g).morale); g.lastHit = g.spellAt = g.areaHitAt = this.time; }
        for (const t of this.builtNear(z.x, z.z, z.r)) this.batter(t, S.wallDmg);
        this.shatterIce(z.x, z.z, z.r);
        this.showSpell('earthquake', z.x, z.z, z.r);
        audio.play('stone', z, this); // audio
      } else if (z.k === 'storm') {
        z.next += S.every;
        const men = [];
        this.within(z, o => men.push(o));
        if (men.length) this.lightning(z.from, men[Math.floor(this.rand() * men.length)], S, 'storm');
        for (const g of this.within(z)) { this.daunt(g, S.burnMorale * S.every * shareFor(z.side, g)); g.lastHit = g.spellAt = this.time; }
      } else if (z.k === 'blizzard') {
        z.next += 0.5;
        // it bites in gusts, a beat apart: the same in all as a steady bite, each rolled afresh
        const gust = this.time >= z.gust - 1e-6;
        if (gust) { z.gust += ROLL.beat; audio.play(S.sounds?.land || 'squall', z, this); /* audio */ this.showSpell('blizzard', z.x, z.z, z.r); }
        const mine = onOwn(S), as = g => (g.side === z.side ? mine : S);
        const hit = this.within(z, gust ? o => this.hurt(o, this.rolled(o, as(o.reg).tick * Math.min(ROLL.beat, S.lasts)), z.from, 'blizzard') : null);
        for (const g of hit) { this.daunt(g, as(g).burnMorale * 0.5); this.setHex(g, 'snowed', 0.8, { slow: as(g).slow }); g.lastHit = g.spellAt = this.time; }
        // fire inside it goes out, its own side's too
        this.spellFires = this.spellFires.filter(f => (f.ax === undefined ? Math.hypot(f.x - z.x, f.z - z.z) : segNear(z.x, z.z, f.ax, f.az, f.bx, f.bz).d) > z.r + f.r);
        this.alight = this.alight.filter(a => { const p = this.placeOfBuilt(a.thing); return Math.hypot(p.x - z.x, p.z - z.z) > z.r; });
        this.showSpell('blizzard', z.x + (this.rand() - 0.5) * z.r, z.z + (this.rand() - 0.5) * z.r, z.r * 0.5);
      } else if (z.k === 'hallowed') {
        z.next += 0.5;
        for (const o of this.regs) if (o.side === z.side && !o.gone && !o.routing && !o.T.lone && Math.hypot(o.cx - z.x, o.cz - z.z) <= z.r) this.hearten(o, S.steady * 0.5);
      } else z.next += 0.5;
    }
    if (this.zones.length) this.zones = this.zones.filter(z => this.time < z.until + 0.05);

    if ((this.treeTick -= dt) > 1e-6) return;   // (every half second, not every half second and a step)
    this.treeTick = Math.max(dt, this.treeTick + 0.5);
    // Fear's lingering bite works on men who are fighting or under attack: one frightened clear of it all only staggers.
    for (const r of this.regs) {
      if (r.gone || r.routing || !(r.engagedWas > 0 || this.time - r.lastHit < 4)) continue;
      const d = r.hex && this.hex(r, 'dread');
      if (d) this.nerveBite(r, d.drain * 0.5);
      if (r.terrorUntil > this.time) this.nerveBite(r, (r.terrorDrain || 0) * 0.5);
    }
    if (this.alight.length) this.alight = this.alight.filter(a => {
      const t = a.thing, gone = t.engine ? t.engine.hp <= 0 : this.structGone(t);
      if (!gone) this.batter(t, FIRE_WOOD.hp * 0.5);
      return !gone && this.time < a.until;
    });
    if (this.ice.length) {
      // Ice is hacked by men of the other side who are brought up against it with nothing else to do.
      for (const w of this.ice) {
        this.forNear((w.a.x + w.b.x) / 2, (w.a.z + w.b.z) / 2, Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z) / 2 + 3, o => {
          if (o.reg.side === w.side || o.target || o.reg.routing || !(o.reg.dest || o.reg.targetReg) || segNear(o.x, o.z, w.a.x, w.a.z, w.b.x, w.b.z).d > w.r + 1.9) return;
          w.hp -= this.blowDamage(o) / o.reg.T.cooldown * 0.5 * 0.2;
          o.lunge = 1;
          o.struckAt = this.time; // anim
        });
      }
      const gone = this.ice.filter(w => w.hp <= 0 || this.time >= w.until);
      if (gone.length) this.dropIce(gone);
    }
  },

  // ---- a group on one target: each mage his own part ----
  // The rule: in a group cast each mage aims where he does the most that the casts before his have not done already,
  // and one who would add nothing does not cast and keeps his mana.

  // The men of a regiment a picking spell can still do something for, best first: not already under it, and hurt if it
  // heals.
  menFor(o, k) {
    const free = o.soldiers.filter(s => live(s) && !(s.claimed?.[k] > this.time));
    if (k === 'mend' || k === 'renew') return free.filter(s => s.hp < o.T.hp - 0.01).sort((a, b) => a.hp - b.hp);
    return free.sort((a, b) => (a.x - o.cx) ** 2 + (a.z - o.cz) ** 2 - ((b.x - o.cx) ** 2 + (b.z - o.cz) ** 2));
  },
  // The n men a cast takes: those it was dealt, made up from the rest; and they are spoken for while it lasts on them.
  pickMen(o, k, n, secs, part) {
    const free = this.menFor(o, k), mine = (part?.men || []).filter(s => free.includes(s));
    const men = [...mine, ...free.filter(s => !mine.includes(s))].slice(0, n);
    for (const s of men) (s.claimed ||= {})[k] = this.time + secs;
    return men;
  },

  // A Sanctuary or Hallowed ground already over a spot, or being cast there.
  zoneOver(side, k, at) {
    return this.zones.some(z => z.k === k && z.side === side && Math.hypot(at.x - z.x, at.z - z.z) <= z.r)
      || this.regs.some(o => o.side === side && o.casting?.key === k && !o.casting.target.soldiers && Math.hypot(o.casting.target.x - at.x, o.casting.target.z - at.z) <= this.spellOf(o, k).area);
  },

  // What one cast takes off a man inside it, roughly: for dealing out where a group's bursts go.
  biteOf(S) {
    return S.key === 'fireball' ? S.dmg + S.tick * 2 : S.key === 'earthquake' ? S.dmg * S.pulses : S.key === 'blizzard' ? S.tick * S.lasts / 2 : S.key === 'storm' ? S.dmg / 3 : S.dmg || 1;
  },

  // The parts of k on `target` for these mages (nearest first): one { target, aim, part } for each who should cast.
  castParts(mages, k, target) {
    const r = mages[0], S = this.spellOf(r, k), n = mages.length;
    if (STATES.has(k)) return (target.soldiers ? this.already(target, k) || this.beingCast(r.side, k, target) : this.zoneOver(r.side, k, target)) ? [] : [{ target }];
    // On what is built, and a line on a unit, every cast goes to the same place.
    if (target.snap && (!target.snap.soldiers || S.aim === 'line')) return Array(n).fill({ target });
    if (S.aim === 'line') {
      // end to end, to one side and the other
      const face = target.face ?? Math.atan2(target.x - r.cx, target.z - r.cz), rx = Math.cos(face), rz = -Math.sin(face);
      return mages.map((m, i) => { const off = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * S.length; return { target: { x: target.x + rx * off, z: target.z + rz * off, face } }; });
    }
    if (PICKS.has(k) && target.soldiers) {
      const men = this.menFor(target, k), each = Math.max(1, S.men);
      return Array.from({ length: Math.min(n, Math.ceil(men.length / each)) }, (_, i) => ({ target, part: { men: men.slice(i * each, (i + 1) * each) } }));
    }
    if (k === 'raise') return Array(Math.min(n, Math.ceil(this.raisable(target, S).length / S.men))).fill({ target });
    // Bursts, circles and the chain: over the men, each where most is left to do.
    const radius = k === 'chain' ? 4 : k === 'boulder' ? S.push : S.area;
    let men;
    const unit = target.soldiers ? target : target.snap?.soldiers ? target.snap : null;
    if (unit) men = unit.soldiers.filter(live);
    else { men = []; this.forNear(target.x, target.z, radius * 2 + 6, o => { if (o.reg.side !== r.side && !this.spared(o.reg) && Math.hypot(o.x - target.x, o.z - target.z) <= radius * 2 + 6) men.push(o); }); }
    // (bare ground or a wall: all at the spot, for what they do to what is built adds up)
    if (!radius || !men.length) return Array(n).fill({ target });
    const left = new Map(men.map(m => [m, m.hp])), bite = this.biteOf(S), first = target.soldiers ? this.middleMan(target) : target;
    if (!first) return Array(n).fill({ target });
    const inside = (p, fn) => { for (const m of men) if ((m.x - p.x) ** 2 + (m.z - p.z) ** 2 <= radius * radius) fn(m); };
    // (mostly our men where the click is: the order was meant, so the others may land there too)
    const dear = p => S.area && unit?.side !== r.side && !this.worthIt(this.caught(r.side, p.x, p.z, radius));
    const meant = dear(first);
    const worth = p => { let sum = 0; inside(p, m => { const l = left.get(m); if (l > 0) sum += Math.min(bite, l) / m.reg.T.hp + (l <= bite ? 1 : 0); }); return sum; };
    const out = [];
    for (let i = 0; i < n; i++) {
      let p = first, most = 0;
      if (i) {
        for (const c of men) { const v = worth(c); if (v > most && !dear(c)) { most = v; p = c; } }
        if (!most) { if (!meant || !worth(first)) break; p = first; }
      }
      inside(p, m => left.set(m, left.get(m) - bite));
      if (k === 'chain') out.push({ target, part: { start: i ? p : null } });
      else if (target.soldiers && S.aim === 'enemy') out.push({ target, aim: i ? p : null });
      else out.push({ target: i ? { x: p.x, z: p.z, snap: unit || undefined } : target });
    }
    return out;
  },

  // ---- one click for many mages (rules 25 to 27) ----

  // What k would touch if r cast it at `target` now: its size, or 0 if it does not fit.
  sizeAt(r, k, target) {
    const S = this.spellOf(r, k), worth = this.worthOf;
    if (S.aim === 'line') return null;
    if (S.aim === 'ground') {
      const x = target.cx, z = target.cz, aid = S.kind === 'aid';
      // (one Sanctuary or Hallowed ground over a spot is enough: none where one lies or is being cast)
      if (aid && (this.zones.some(o => o.k === k && o.side === r.side && Math.hypot(x - o.x, z - o.z) <= o.r)
        || this.regs.some(o => o !== r && o.side === r.side && o.casting?.key === k && Math.hypot(o.casting.target.x - x, o.casting.target.z - z) <= S.area))) return null;
      let size = 0, own = 0;
      this.forNear(x, z, S.area + 1, o => {
        const d = Math.hypot(o.x - x, o.z - z);
        if (!aid && o.reg.side === r.side) { if (d <= S.area + 1) own += worth(o.reg); return; }
        if (d <= S.area && (aid ? o.reg.side === r.side : o.reg.side !== r.side) && !this.spared(o.reg)) size += worth(o.reg);
      });
      return !size || !this.worthIt({ own, theirs: size }) ? null : { size, target: { x, z } };
    }
    if (!this.fits(r.side, k, target) || (STATES.has(k) && (this.already(target, k) || this.beingCast(r.side, k, target)))) return null;
    if (S.kind !== 'aid' && !this.worthOn(r.side, k, target, S)) return null;
    let n = target.alive;
    if (k === 'mend' || k === 'renew') n = Math.min(S.men, target.soldiers.filter(s => live(s) && s.hp < target.T.hp - 0.01).length);
    else if (k === 'raise') n = Math.min(S.men, this.raisable(target, S).length);
    else if (k === 'firebolt' || k === 'boulder') {
      const m = this.middleMan(target);
      if (!m || !this.worthIt(this.caught(r.side, m.x, m.z, k === 'boulder' ? S.push : S.area))) return null;
    }
    return n > 0 ? { size: n * worth(target), target, } : null;
  },

  // Every selected mage in range of the target casts his own best ready spell of a kind at it. Never a line, never a
  // burst over our own men. one: only the ready mage nearest. Returns how many took it up.
  castKind(regs, kind, target, { one = false, by = 'hand' } = {}) {
    if (!target?.soldiers) return 0;
    // (to those with no order waiting; only when none is free does it take the place of one: rule as castSpell)
    const all = regs.filter(r => r?.T.mage && this.usable(r)), idle = all.filter(r => !r.casting);
    const mages = (idle.length ? idle : all).sort((a, b) => gap(a, target) - gap(b, target));
    let n = 0;
    const taken = {};   // how many of this click are on each spell: the next takes the next part
    for (const r of mages) {
      const known = r.spells.filter(k => this.spellOf(r, k).kind === kind && this.spellOf(r, k).aim !== 'line');
      let best = null, why = `Nothing to ${kind === 'aid' ? 'aid' : kind} with`;
      for (const k of known) {
        const S = this.spellOf(r, k), no = this.castWhy(r, k);
        if (no) { why = no; continue; }
        if (gap(r, target) > S.range) { why = 'Out of range'; continue; }
        const v = this.sizeAt(r, k, target);
        if (!v || (best && S.ai * v.size <= best.score)) continue;
        const mine = taken[k] || 0, part = mine ? this.castParts(Array(mine + 1).fill(r), k, v.target)[mine] : { target: v.target };
        if (!part) { why = 'Nothing left to add'; continue; }
        best = { k, score: S.ai * v.size, part };
      }
      if (!best) { r.note = { text: why, until: this.time + 4 }; continue; }
      if (this.startCast(r, best.k, best.part.target, by, best.part.aim, best.part.part)) { n++; taken[best.k] = (taken[best.k] || 0) + 1; }
      if (one && n) break;
    }
    if (!one && mages.length > 1) this.groupSaid = { kind, n, of: mages.length, side: mages[0].side, time: this.time };
    return n;
  },

  // ---- the sandbox hand's tests (rule 29): { target, size } or null ----

  wantTree(r, k) {
    const S = this.spellOf(r, k), worth = this.worthOf;
    const inRange = (x, z) => Math.hypot(x - r.cx, z - r.cz) <= S.range && !this.spellBlocked(r, x, z);
    const stand = o => !o.gone && !o.routing && !o.regrouping && !this.spared(o);
    const mine = this.regs.filter(o => o.side === r.side && stand(o));
    const foes = this.regs.filter(o => o.side !== r.side && stand(o) && this.sees(r.side, o));
    const foot = mine.filter(o => !o.T.lone);
    const nearOurs = (e, d, list = mine) => list.some(o => gap(o, e) <= d);
    // coming at one of `list` from within d
    const coming = (e, d, list = mine) => list.find(o => gap(o, e) <= d && e.dest && (e.targetReg === o || Math.hypot(o.cx - e.dest.x, o.cz - e.dest.z) < gap(o, e) - 2));
    let best = null;
    const take = (target, size, score = size) => { if (size > 0 && (!best || score > best.score)) best = { target, size, score }; };
    const each = (list, test, weigh = 1) => {
      for (const o of list) {
        if (!inRange(o.cx, o.cz) || this.already(o, k) || this.beingCast(r.side, k, o) || (o.side !== r.side && !this.worthOn(r.side, k, o, S))) continue;
        const v = test(o);
        if (v) take(o, o.alive * worth(o), o.alive * worth(o) * (v === true ? weigh : v));
      }
    };
    const hurt = o => o.soldiers.filter(s => live(s) && s.hp < o.T.hp - 0.01).length;
    if (k === 'vigour') each(foot, o => (o.dest && Math.hypot(o.dest.x - o.cx, o.dest.z - o.cz) > 30) || (o.fatigue || 0) > 0.5);
    else if (k === 'zeal') each(foot, o => o.engaged > 0);
    else if (k === 'renew') each(foot, o => o.engaged > 0 && hurt(o) >= S.leastHurt);
    else if (k === 'spellward') {
      const mages = foes.filter(e => e.T.mage);
      each(foot, o => (o.spellAt > this.time - 10) || mages.some(m => gap(m, o) <= 110));
    } else if (k === 'chill') each(foes, e => e.alive >= S.least && !!coming(e, S.near) && (e.T.mounted ? 3 : 1));
    else if (k === 'snare') each(foes, e => !!coming(e, S.near) && (this.time < e.chargeUntil ? 4 : e.T.mounted ? 3 : 1));
    else if (k === 'dread') each(foes, e => !e.T.lone && (e.engaged > 0 || nearOurs(e, S.near)) && e.morale > this.moraleTop(e) * S.above);
    else if (k === 'despair') each(foes, e => !e.T.lone && e.engaged > 0 && e.morale < this.moraleTop(e) * 0.6);
    else if (k === 'doom') each(foes, e => e.engaged > 0 || nearOurs(e, 30, foot));
    else if (k === 'blind') each(foes, e => !e.T.lone && (e.engaged > 0 || e.firingAt));
    else if (k === 'madness') each(foes, e => !e.T.lone && !e.engine && !e.mad && e.engaged > 0 && foes.some(o => o !== e && !o.T.lone && gap(o, e) <= S.ally + 12));
    else if (k === 'rot') each(foes, e => 1 + foes.filter(o => o !== e && gap(o, e) <= 20).length);
    else if (k === 'chain') each(foes, e => e.formation !== 'loose' && e.alive >= 6);
    else if (k === 'strike') each(foes, e => (e.T.mage ? 50 : gap(r, e) > 90 ? 3 : 1));
    else if (k === 'boulder') {
      for (const e of foes) {
        const m = this.middleMan(e);
        if (!m || !inRange(m.x, m.z) || !this.worthIt(this.caught(r.side, m.x, m.z, 6))) continue;
        let n = 0;
        this.forNear(m.x, m.z, 5, o => { if (o.reg.side !== r.side && Math.hypot(o.x - m.x, o.z - m.z) <= 5) n++; });
        if (n >= S.least) take(e, n * worth(e), n * worth(e) * (e.T.braces && !e.dest && mine.some(o => o.T.mounted) ? 2 : 1));
      }
    } else if (k === 'sanctuary' || k === 'hallowed') {
      const joined = foot.some(o => o.engaged > 0);
      for (const o of foot) {
        if (!joined || !inRange(o.cx, o.cz) || this.zones.some(z => z.k === k && z.side === r.side && Math.hypot(z.x - o.cx, z.z - o.cz) <= z.r)) continue;
        let size = 0;
        for (const a of foot) if (Math.hypot(a.cx - o.cx, a.cz - o.cz) <= S.area && (k === 'hallowed' || (a.engaged > 0 && a.morale < this.moraleTop(a) / 2))) size += a.alive * worth(a);
        take({ x: o.cx, z: o.cz }, size);
      }
    } else if (k === 'flamewall' || k === 'icewall') {
      for (const e of foes) {
        if (k === 'icewall' && !e.T.mounted) continue;
        const o = coming(e, S.near, k === 'icewall' ? mine.filter(o => o.T.mage || this.shoots(o)) : foot);
        if (!o || gap(o, e) < 18) continue;
        const d = gap(o, e), off = Math.min(d - 6, k === 'icewall' ? 14 : 15);
        const t = { x: o.cx + (e.cx - o.cx) / d * off, z: o.cz + (e.cz - o.cz) / d * off, face: Math.atan2(e.cx - o.cx, e.cz - o.cz) };
        if (inRange(t.x, t.z) && !this.oursOnLine(r.side, t, S) && !this.ice.length) take(t, e.alive * worth(e));
      }
    } else if (['blizzard', 'tremor', 'storm', 'earthquake'].includes(k)) {
      for (const e of foes) {
        if (!inRange(e.cx, e.cz) || this.zones.some(z => z.k === k && Math.hypot(z.x - e.cx, z.z - e.cz) < z.r)) continue;
        let n = 0, own = 0, size = 0;
        this.forNear(e.cx, e.cz, S.area, o => {
          if (Math.hypot(o.x - e.cx, o.z - e.cz) > S.area || this.spared(o.reg)) return;
          if (o.reg.side === r.side) own += worth(o.reg);
          else { n++; size += worth(o.reg); }
        });
        if (n >= S.least && this.worthIt({ own, theirs: size })) take({ x: e.cx, z: e.cz }, size);
      }
      // (the earth also takes a wall or gate the host is attacking)
      if (k === 'earthquake') for (const o of foot) if (o.targetWall && !this.structGone(o.targetWall)) {
        const p = this.placeOfBuilt(o.targetWall);
        if (inRange(p.x, p.z) && !this.caught(r.side, p.x, p.z, S.area).mine) take(p, 400);
      }
    }
    return best && { target: best.target, size: best.size };
  },

  // The men of `side` a harmful spell put on regiment `e` would reach besides: a Chain's leap, a Rot passing on, the
  // splash of a Strike, a Wide form touching the regiments round it. (A circle or a line is looked at where it lands:
  // caught, oursOnLine.) For a mage choosing for himself, and for the mark of a spell being aimed.
  menAtRisk(side, k, e, S) {
    if (S.aim !== 'enemy' || S.area || e.side === side) return [];
    const out = new Set();
    if (S.spread && S.wide === 'spread') {
      for (const o of this.regs) if (o.side === side && !o.gone && !o.routing && !o.T.lone && gap(o, e) <= S.spread) for (const s of o.soldiers) if (live(s)) out.add(s);
    }
    const rad = k === 'chain' ? S.reach : k === 'rot' ? S.touch : k === 'strike' ? S.near : 0;
    if (rad) {
      const from = k === 'strike' && !e.T.lone ? this.menFor(e, k).slice(0, S.men) : e.soldiers.filter(live);
      for (const m of from) this.forNear(m.x, m.z, rad, o => { if (o.reg.side === side && Math.hypot(o.x - m.x, o.z - m.z) <= rad) out.add(o); });
    }
    return [...out];
  },

  // A man of this side where a line would be laid.
  oursOnLine(side, t, S) {
    const { a, b } = lineEnds(t.x, t.z, t.face, S.length);
    let found = false;
    this.forNear(t.x, t.z, S.length / 2 + 4, o => { if (o.reg.side === side && segNear(o.x, o.z, a.x, a.z, b.x, b.z).d <= S.width / 2 + 1.5) found = true; });
    return found;
  },
};
export const TREE_KEYS = Object.values(TREES).flatMap(t => Object.values(t).flat());
