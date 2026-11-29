// The frost giant in a battle (specs/V3_6_NORRHOLD_AND_THE_HOMELAND.md Part A): a regiment of one, a living siege
// engine. These are Battle's methods, kept apart from battle.js, which calls them; the numbers are spells.js GIANT.
// He never strikes as a man does (TYPES.giant dmg 0). Instead he sweeps the men in front of him, reaching up onto a
// walkway, and batters gates and timber as a ram does. He has no nerve of his own and takes each kind of harm its own
// way (giantTakes). With no giant on the field none of this does anything.
import { GIANT } from './spells.js';
import { audio } from './audio.js';

const live = s => s.alive && !s.gone;
// A regiment of horsemen in plate (knights, or heavy horse fitted with it).
const plated = reg => reg.T.mounted && !reg.T.lone && (reg.armour || reg.T.armour) === 'plate';
const FIRE = new Set(['firebolt', 'fireball', 'flamewall']), FROST = new Set(['chill', 'icewall', 'blizzard']);
// How a swing's clip runs on after the blow lands, while he stands to it (anim 'Swing' is 2.1 s, 'Batter' 2.8 s).
const FOLLOW = 0.7, STEP = 2.6;   // m walked between footfalls

// What of a hit reaches him: his hide turns a share of every blow, and most of every arrow; fire and oil burn him twice over; frost
// is half; a mage's bolt and a thrown stone (already reckoned for him) do what they do.
export function giantTakes(dmg, cause = null, how = null) {
  if (cause) return dmg * (FIRE.has(cause) ? GIANT.fire : FROST.has(cause) ? GIANT.frost : 1);
  if (how === 'oil') return dmg * GIANT.fire;
  if (how === 'trebuchet' || how === 'mangonel') return dmg;
  return dmg * (1 - (how === 'arrow' ? GIANT.arrowHide : GIANT.hide));
}

export const GIANTS = {
  makeGiant(r) {
    // swing: { t0, land, kind: 'sweep' | 'batter', struct } while an arm is in the air; sweepAt, batterAt: when next.
    r.swing = null;
    r.sweepAt = r.batterAt = 0;
    r.tally = { kills: 0, swept: 0, blows: 0, stones: 0 };
    r.hurtBy = {};       // damage taken, by what dealt it
    r.slain = null;      // { time, by } once he falls
    r.trod = 0;
    r.runOnce = false;
  },

  // Whether his feet are planted: an arm in the air, or just landed.
  giantBusy(r) { return !!r.swing && this.time < r.swing.land + FOLLOW; },

  // Ordered at a structure. A stone curtain all but defeats him: said once.
  giantOrdered(r, struct) {
    r.batterAt = 0;
    if (r.side === this.viewer && struct.wall && struct.material === 'stone' && !struct.gate && !this.saidGiantStone) {
      this.saidGiantStone = true;
      this.event(r.side, 'Even a giant barely marks a stone wall. Send him to the gate.');
    }
  },

  // The structure he is at and may strike now: the one he was ordered at, once he stands at its face.
  giantAt(r) {
    const w = r.targetWall;
    if (!w || r.dest || this.structGone(w)) return null;
    const s = r.soldiers[0];
    return this.giantGap(s, w) < 3.2 ? w : null;
  },

  // From a man to a structure's face, in metres.
  giantGap(s, w) {
    if (w.wall && w.kind === 'piece') {
      const dx = w.b.x - w.a.x, dz = w.b.z - w.a.z, t = Math.max(0, Math.min(1, ((s.x - w.a.x) * dx + (s.z - w.a.z) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(s.x - w.a.x - dx * t, s.z - w.a.z - dz * t) - w.M.thick / 2;
    }
    return Math.hypot(s.x - w.x, s.z - w.z) - (w.wall ? w.M.towerR : w.B.radius);
  },

  // The enemy men his arm would find now: within reach, in front of him, nearest first. Men on a walkway too (he is
  // as tall as a stone wall); men on the ground not through a wall.
  giantPrey(r) {
    const s = r.soldiers[0], out = [], fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), cos = Math.cos(GIANT.arc / 2);
    this.forNear(s.x, s.z, GIANT.reach + 1, o => {
      if (o.reg.side === r.side || o.climb > 0 || this.spared(o.reg)) return;
      const dx = o.x - s.x, dz = o.z - s.z, d = Math.hypot(dx, dz);
      if (d > GIANT.reach + (o.reg.T.radius || 0) || (d > 0.01 && (dx * fx + dz * fz) / d < cos)) return;
      if (o.level === 0 && this.nav.any && !this.nav.clear(r.side, s.x, s.z, o.x, o.z)) return;
      out.push({ o, d });
    });
    return out.sort((a, b) => a.d - b.d).map(x => x.o);
  },

  // Once a step, after the men have moved: land what is in the air, then raise his arm again.
  updateGiant(r) {
    const s = r.soldiers[0];
    if (!s || !live(s) || r.gone) return;
    // his footfalls, heard
    r.trod += Math.hypot(s.x - s.lx, s.z - s.lz);
    if (r.trod > STEP) { r.trod = 0; audio.play('giantstep', s, this); }
    if (r.routing || r.regrouping || r.truce || s.knock) { r.swing = null; return; }
    const w = r.swing;
    if (w) {
      if (w.kind === 'batter' && (r.targetWall !== w.struct || r.dest)) r.swing = null;   // called off the gate
      else {
        if (!w.landed && this.time >= w.land) { w.landed = true; if (w.kind === 'sweep') this.giantSweep(r); else this.giantBatter(r, w.struct); }
        if (this.time >= w.land + FOLLOW) r.swing = null;
        return;
      }
    }
    // Turn to whatever he is at: the gate he is battering, else the nearest foe at hand.
    const gate = this.giantAt(r);
    if (this.time >= r.sweepAt) {
      let near = null, nd = (GIANT.reach + 2) ** 2;
      this.forNear(s.x, s.z, GIANT.reach + 2, o => {
        if (o.reg.side === r.side || o.climb > 0 || this.spared(o.reg)) return;
        const d = (o.x - s.x) ** 2 + (o.z - s.z) ** 2;
        if (d < nd && (o.level === 1 || !this.nav.any || this.nav.clear(r.side, s.x, s.z, o.x, o.z))) { nd = d; near = o; }
      });
      // (turned only to men he would have to turn little for while he has a gate to break: the gate first)
      if (near && !r.dest && !gate) s.yaw = Math.atan2(near.x - s.x, near.z - s.z);
      if (this.giantPrey(r).length) {
        r.swing = { t0: this.time, land: this.time + GIANT.swingAt, kind: 'sweep', landed: false };
        r.sweepAt = this.time + GIANT.swing;
        return;
      }
    }
    if (!gate) return;
    s.yaw = r.angle;
    if (!s.target && this.time >= r.batterAt) {
      r.swing = { t0: this.time, land: this.time + GIANT.batterAt, kind: 'batter', struct: gate, landed: false };
      r.batterAt = this.time + GIANT.batterEvery;
    }
  },

  // One sweep of the club: the nearest few in front of him are struck and thrown, and their regiments shaken.
  giantSweep(r) {
    const s = r.soldiers[0], men = [], struck = new Map();
    // (up to GIANT.most men's room: a horse and rider take GIANT.horseRoom of it)
    let room = GIANT.most;
    for (const o of this.giantPrey(r)) {
      if (room <= 0) break;
      men.push(o);
      room -= o.reg.T.mounted && !o.captain ? (plated(o.reg) ? GIANT.plateRoom : GIANT.horseRoom) : 1;
    }
    audio.play('giantsweep', s, this);
    for (const o of men) {
      struck.set(o.reg, (struck.get(o.reg) || 0) + 1);
      const dx = o.x - s.x, dz = o.z - s.z, d = Math.hypot(dx, dz) || 1;
      o.reg.lastHit = this.time;
      if (o.reg.T.mage) { o.reg.struckBy = r; o.reg.blowAt = this.time; }
      if (o.reg.engine?.maxHp) o.reg.engine.hp -= GIANT.dmg * 4;
      // thrown straight away from him, off his feet for a moment (a giant is not thrown)
      if (!o.reg.T.giant) {
        const far = o.reg.T.mounted ? GIANT.knockHorse : GIANT.knock;
        o.knock = { x: dx / d * far, z: dz / d * far, left: 0.3 };
        o.target = null;
        o.cd = Math.max(o.cd, GIANT.stun);
        o.fireCd = Math.max(o.fireCd, GIANT.stun);
      }
      // armour turns it as it turns any blow; the setting's slower blows (TUNING dmg) don't
      const plate = plated(o.reg) && !o.captain;
      this.hurt(o, GIANT.dmg * (plate ? GIANT.plateDmg : 1) * (1 - this.tuning.soak * this.wornDef(o.reg)), r);
      if (plate && !o.alive) o.reg.morale -= GIANT.plateShake;
      audio.play('clash', o, this);
      r.tally.swept++;
      if (!o.alive) r.tally.kills++;
    }
    for (const [g, n] of struck) if (!g.T.lone) g.morale -= GIANT.shake * n;
  },

  // A blow on a gate or a wall, as a ram strikes it (walls.js damage 'ram'). He needs no crew.
  giantBatter(r, w) {
    if (this.structGone(w)) return;
    audio.play('gate', w, this); audio.play('ramwood', w, this);
    r.tally.blows++;
    if (w.gate && !(this.saidGiantGate ||= [false, false])[w.side]) {
      this.saidGiantGate[w.side] = true;
      this.event(w.side, w.side === this.viewer ? 'A giant is at the gate!' : 'Our giant is at their gate!');
    }
    if (this.hitStructure(w, GIANT.batter, 'ram')) {
      r.targetWall = null; r.swing = null;
      this.gather(r);
      this.event(r.side, `${this.label(r)} broke through!`);
    }
  },

  // A man thrown by a sweep slides where it sent him (walls and deep water stop him: constrain).
  knockStep(s, dt) {
    const k = s.knock, t = Math.min(dt, k.left), f = t / 0.3;
    s.x += k.x * f; s.z += k.z * f;
    k.left -= t;
    s.hurtAt = this.time;
    if (s.level === 1) this.keepOnWall(s);
    if (k.left <= 1e-4) s.knock = null;
  },

  // What hurt him, kept for the sandbox's results. Called with the damage after his hide.
  giantHurt(t, dmg, by, cause, how) {
    const r = t.reg, from = cause ? (cause === 'bolt' ? 'mages’ bolts' : cause) : how === 'oil' ? 'boiling oil'
      : how === 'trebuchet' || how === 'mangonel' ? `${how} stones` : how === 'arrow' ? `${(by?.T.name || 'arrows').toLowerCase()} (shot)` : (by?.T.name || 'blows').toLowerCase();
    r.hurtBy[from] = (r.hurtBy[from] || 0) + Math.min(dmg, Math.max(0, t.hp));
    r.lastHurtBy = from;
    if ((how === 'trebuchet' || how === 'mangonel') && dmg > 40) r.tally.stones++;   // (landed on him, not a splash)
  },

  // He falls: his own side shake, the enemy take heart.
  giantDied(r) {
    r.swing = null;
    r.slain = { time: this.time, by: r.lastHurtBy };
    this.event(r.side, r.side === this.viewer ? 'Our giant has fallen!' : 'The giant has fallen!');
    audio.play('giantfall', r.soldiers[0], this);
    for (const o of this.regs) {
      if (o === r || o.gone || o.routing || o.T.lone || Math.hypot(o.cx - r.cx, o.cz - r.cz) > GIANT.deathRange) continue;
      if (o.side === r.side) o.morale -= GIANT.shock[0];
      else o.morale = Math.min(o.T.morale + 10, o.morale + GIANT.shock[1]);
    }
  },

  giantDoing(r) {
    if (r.swing) return r.swing.kind === 'batter' ? 'Battering' : 'Sweeping';
    if (r.targetWall) return r.dest ? 'Walking up' : 'Battering';
    return '';
  },
};
