// Magic in a battle (specs/V3_3_SPELLS.md): the mage's bar and bolt, the spells, casting by hand or by himself, and
// where he stands. These are Battle's methods, kept apart from battle.js, which calls them; the numbers are spells.js.
// A mage is a regiment of one, so selection, orders, cards and the battle AI work on him as on any regiment. With no
// mage on the field none of this does anything.
import { MAGE, AUTO, GIANT, MAGIC_SET, SPELL_KEYS, SCHOOLS, FEAR_FLOOR, PLAIN, FIRE_WOOD, ROLL, FLAME, OWN, spellNumbers } from './spells.js';
import { segNear, crosses, PICKS, onOwn, shareFor } from './spelltrees.js';
import { audio } from './audio.js';

const live = s => s.alive && !s.gone;
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const mid = r => ({ x: r.cx, z: r.cz });
// Spells one regiment gains nothing from twice: two mages by themselves (or one general) don't both cast them on it.
const ONCE = new Set(['shield', 'mend', 'terror', 'raise', 'wither', 'renew', 'spellward', 'vigour', 'zeal', 'rot', 'doom', 'dread', 'despair', 'snare', 'blind', 'chill', 'madness']);

export const MAGIC = {
  initMagic() {
    this.magic = MAGIC_SET.live;   // the sandbox swaps its own in
    this.missiles = [];            // bolts and spells in the air (beside this.arrows, which they leave alone)
    this.spellFires = [];          // ground still burning
    this.withers = [];             // men a Wither is on: { men, until, next, dps, morale, reg, from }
    this.spellFx = [];             // what fx.js should show: { kind, x, z, radius, follow, time }
    this.tally = null;             // magicTally()
    this.initTrees();              // spelltrees.js
  },

  // What magic did, for the sandbox's results and the checks.
  magicTally() {
    const two = () => [{}, {}];
    return (this.tally ||= { kills: two(), own: [0, 0], casts: two(), broken: [0, 0], healed: [0, 0], raised: [0, 0], orders: [0, 0], byForm: two(), dead: two(), fallen: [], log: [] });
  },

  makeMage(r) {
    r.mana = r.manaMax = MAGE.mana;
    r.cd = {};
    r.spells = SCHOOLS.mage.spells.slice();
    r.school = 'mage';
    r.casting = null;
    r.stepAt = -99;
    r.selfThink = this.time + 1;   // his first look is a second in, so there is time to stay his hand
    r.drift = false;   // walking on his own account (a step back), not on an order
  },

  // (a mage of the campaign casts a spell he has upgraded in its form; the sandbox's form dial, when set, rules all)
  spellOf(r, k) { const f = r?.forms?.[k]; return spellNumbers(f && this.magic.form === 'plain' ? { ...this.magic, form: f } : this.magic, k); },

  // Regiments of one: n mages or giants of a side, apart from each other round `at`. A mage stands 30 m behind the
  // middle of his foot line; a giant in it, at its right end (specs/V3_3 rule 6, V3_6 rule 1).
  addLone(side, key, n, at = null, { angle = null } = {}) {
    const giant = key === 'giant';
    let spots;
    if (giant && !at) {
      const foot = this.regs.filter(r => r.side === side && !r.gone && !r.T.lone && !r.T.mounted && !r.T.engine && !r.T.range);
      const facing = angle ?? (foot.length ? foot[0].angle : side === 0 ? Math.PI : 0);
      const c = foot.length
        ? { x: foot.reduce((t, r) => t + r.x, 0) / foot.length, z: foot.reduce((t, r) => t + r.z, 0) / foot.length }
        : { x: this.homes[side].x, z: this.homes[side].z * 0.4 };
      spots = this.mageSpots(side, n, { x: c.x + Math.sin(facing) * 8, z: c.z + Math.cos(facing) * 8 }, facing, 9);
    } else spots = this.mageSpots(side, n, at, angle ?? at?.angle ?? null, giant ? 9 : MAGE.apart);
    return spots.map(p => this.addRegiment(side, key, p.x, p.z, p.angle));
  },

  // A side's mages, added after its layout.
  // school: which they are of; spells: what they know instead of their school's own (SCHOOLS).
  addMages(side, n, { at = null, angle = null, spells = null, school = 'mage' } = {}) {
    const out = this.addLone(side, 'mage', n, at, { angle }).map(r => {
      const C = SCHOOLS[school] || SCHOOLS.mage;
      r.school = school;
      r.spells = SPELL_KEYS.filter(k => (spells || C.spells).includes(k));
      for (const s of r.soldiers) s.look = C.look;
      return r;
    });
    if (out.length) audio.preloadSpells?.();
    return out;
  },

  // Where n mages of a side stand.
  mageSpots(side, n, at = null, angle = null, apart = MAGE.apart) {
    if (n < 1) return [];
    const own = this.regs.filter(r => r.side === side && !r.gone && !r.T.lone);
    const foot = own.filter(r => !r.T.mounted && !r.T.engine && !r.T.range);
    const line = foot.length ? foot : own;
    const facing = angle ?? (line.length ? line[0].angle : side === 0 ? Math.PI : 0);
    const c = at || (line.length
      ? { x: line.reduce((t, r) => t + r.x, 0) / line.length - Math.sin(facing) * MAGE.behind, z: line.reduce((t, r) => t + r.z, 0) / line.length - Math.cos(facing) * MAGE.behind }
      : { x: this.homes[side].x, z: this.homes[side].z * 0.5 });
    // (ten to a row; more stand in rows behind)
    return Array.from({ length: n }, (_, i) => {
      const row = Math.floor(i / 10), inRow = Math.min(10, n - row * 10), u = (i % 10 - (inRow - 1) / 2) * apart, back = row * apart;
      return { x: c.x + Math.cos(facing) * u - Math.sin(facing) * back, z: c.z - Math.sin(facing) * u - Math.cos(facing) * back, angle: facing };
    });
  },

  // ---- casting ----

  // A mage riding with an army or defending a place (world/mages.js, captains.js fieldRiders): a regiment of one with
  // his own name, health, mana and spells, entered as a rider so he is reported like anyone who rides. o: { name, level,
  // hp, mana, spells, look, school, lord (raised to lord: mounted, and he gives a vassal's command from where he stands),
  // effects (that command), house }.
  addRiderMage(side, person, o) {
    // (seated again, as in a village fought over before: the old regiment goes)
    this.removeMage(person);
    // (beside any mages already there, not on top of them)
    const before = this.regs.filter(r => r.side === side && r.T.mage && !r.gone).length;
    const at = o.at || this.mageSpots(side, before + 1)[before];
    const key = o.lord ? 'magelord' : 'mage';
    const reg = this.addRegiment(side, key, at.x, at.z, at.angle);
    const s = reg.soldiers[0];
    reg.name = o.name;
    reg.mageRider = person.pid;
    reg.T = { ...reg.T, hp: o.hp };   // (his own health: what Mend measures against)
    s.hp = o.hp;
    s.look = o.look;
    reg.mana = reg.manaMax = o.mana;
    reg.spells = SPELL_KEYS.filter(k => o.spells.includes(k));
    reg.forms = o.forms || null;   // spells he has upgraded (world/spellbook.js)
    reg.school = o.school || 'mage';
    this.riders.push({ person, kind: o.lord ? 'command' : 'mage', lord: false, ...(o.lord ? { captain: person } : {}), mage: true, level: o.level,
      house: o.house ?? null, side, reg, soldier: s, effects: o.effects || [], startHp: o.hp, startXp: person.xp, died: false });
    audio.preloadSpells?.();
    return reg;
  },
  // His regiment off the field (he has gone home, or is seated again).
  removeMage(person) {
    for (const R of this.riders.filter(R => R.mage && R.person === person)) if (!R.reg.gone) this.disband(R.reg);
    this.riders = this.riders.filter(R => !(R.mage && R.person === person));
  },

  // Why he can't cast k now, or ''.
  castWhy(r, k) {
    if (!r.spells?.includes(k)) return "Doesn't know it";
    if (this.endless) return '';   // (the sandbox's practice ground)
    const wait = (r.cd[k] || 0) - this.time;
    if (wait > 0) return `Ready in ${Math.ceil(wait)} s`;
    if (r.mana + 1e-6 < this.spellOf(r, k).mana) return 'Not enough mana';
    return '';
  },

  // Whether a regiment is a thing k may be aimed at.
  fits(side, k, target) {
    const aim = this.spellOf(null, k).aim;
    if (aim === 'ground' || aim === 'line') return !target?.soldiers;
    if (!target?.soldiers && this.spellOf(null, k).area) return true;   // (Firebolt and Boulder at a spot or a wall)
    if (!target?.soldiers || target.gone) return false;
    // (Madness takes only a regiment already locked in blows, of men)
    if (k === 'madness' && (target.T.lone || target.engine || target.mad || !(target.engaged > 0 || target.engagedWas > 0 || target.steadfast))) return false;
    return aim === 'ours' ? target.side === side : target.side !== side && !this.spared(target);
  },

  // An order: every selected mage who knows k, can pay and is off its cooldown casts it at the target (a regiment, or
  // a spot on the ground). one: only the ready mage nearest it. by: 'hand', 'general' (the battle AI's) or 'self'.
  // Returns how many took it up. `aim`: the man a burst is thrown at (the AI's; yours lands in the middle).
  castSpell(regs, k, target, { one = false, by = 'hand', aim = null } = {}) {
    const mages = regs.filter(r => r?.T.mage && this.usable(r) && r.spells.includes(k));
    if (!mages.length) return 0;
    if (!this.fits(mages[0].side, k, target)) return 0;
    const at = target.soldiers ? mid(target) : target;
    let ready = [];
    for (const r of mages) {
      const why = this.castWhy(r, k);
      if (why) r.note = { text: why, until: this.time + 4 };
      else ready.push(r);
    }
    // A new order goes to those who have none waiting (and, of them, those in reach first); an order already given is
    // written over only when no one is free to take the new one.
    const far = r => (dist2(mid(r), at) > this.spellOf(r, k).range ** 2 ? 1 : 0);
    ready = ready.sort((a, b) => far(a) - far(b) || dist2(mid(a), at) - dist2(mid(b), at));
    if (by !== 'self') {
      const idle = ready.filter(r => !r.casting);
      if (idle.length) ready = idle;
    }
    if (one) ready = ready.slice(0, 1);
    // Several on one target: each takes his own part of it, and whoever would add nothing keeps his mana (spelltrees.js).
    const parts = ready.length > 1 && by !== 'self' ? this.castParts(ready, k, target) : null;
    let n = 0;
    for (const [i, r] of ready.entries()) {
      if (parts && i >= parts.length) { r.note = { text: parts.length ? 'Nothing left to add' : 'They carry it already', until: this.time + 4 }; continue; }
      const p = parts?.[i];
      if (this.startCast(r, k, p?.target || target, by, p?.aim || aim, p?.part)) n++;
    }
    if (parts) this.groupSaid = { key: k, n, of: ready.length, side: mages[0].side, time: this.time };
    if (n && by === 'general') this.magicTally().orders[mages[0].side]++;
    return n;
  },

  startCast(r, k, target, by, aim = null, part = null) {
    const S = this.spellOf(r, k), at = target.soldiers ? mid(target) : target;
    // What he goes back to afterwards: his last order, or standing and bolting.
    const resume = r.casting ? r.casting.resume : { targetReg: r.targetReg, dest: r.drift ? null : r.dest };
    const far = Math.hypot(at.x - r.cx, at.z - r.cz) > S.range;
    // Put on a unit, a cast stays on that unit (and, for a group, on its part of it), not on the spot it stood on.
    // Put on open ground it lands on that ground.
    const on = S.aim === 'ground' && target.soldiers ? target : !target.soldiers && (target.snap?.soldiers ? target.snap : target.unit) || null;
    const follow = on ? { reg: on, dx: target.soldiers ? 0 : target.x - on.cx, dz: target.soldiers ? 0 : target.z - on.cz } : null;
    if (r.posts && far) { r.note = { text: 'Out of range from the wall', until: this.time + 5 }; return false; }
    r.casting = { key: k, target: target.soldiers && !follow ? target : { x: at.x, z: at.z, face: target.face }, follow, by, aim, part, resume, t0: null };
    r.targetReg = null;
    r.targetWall = null;
    r.dest = null;
    r.after = r.cover = null;
    r.runOnce = false;
    r.drift = false;
    for (const s of r.soldiers) s.castAt = null;
    if (!far) this.beginWind(r);
    return true;
  },

  beginWind(r) {
    const c = r.casting, S = this.spellOf(r, c.key);
    c.t0 = this.time;
    c.wind = S.wind;
    r.dest = null;
    if (!r.posts) { r.x = r.cx; r.z = r.cz; }
    const at = c.target.soldiers ? mid(c.target) : c.target;
    r.angle = Math.atan2(at.x - r.cx, at.z - r.cz);
    for (const s of r.soldiers) { s.castAt = this.time; s.castWind = S.wind; s.yaw = r.angle; s.target = null; }
    if (S.sounds?.wind) audio.play(S.sounds.wind, mid(r), this); // audio
  },

  // A regiment's pace and heading: the mean of its men's (standing, or milling in a fight, counts as still).
  regVel(o) {
    let x = 0, z = 0, n = 0;
    for (const s of o.soldiers) if (live(s)) { x += s.vx || 0; z += s.vz || 0; n++; }
    if (n) { x /= n; z /= n; }
    return Math.hypot(x, z) < 0.5 ? { x: 0, z: 0 } : { x, z };
  },
  // Where a cast put on a unit goes: where that unit (and the part of it picked) will be `secs` from now.
  leadSpot(o, secs, off = null) {
    const v = this.regVel(o);
    return { x: o.cx + (off?.dx || 0) + v.x * secs, z: o.cz + (off?.dz || 0) + v.z * secs };
  },
  // How long a spell is in the air from this mage to a spot (0: it takes at once).
  flightSecs(S, r, spot) { return S.speed || S.flight ? S.flight ?? 0.25 + Math.hypot(spot.x - r.cx, spot.z - r.cz) / S.speed : 0; },
  // The nearest enemy man to a spot, if nearer than `rad` (else Infinity).
  foeWithin(r, x, z, rad) {
    let d = Infinity;
    this.forNear(x, z, rad, o => { if (o.reg.side !== r.side && !o.reg.routing && !this.spared(o.reg)) d = Math.min(d, Math.hypot(o.x - x, o.z - z)); });
    return d < rad ? d : Infinity;
  },

  // A new order of any kind drops a cast being walked to or wound up (nothing spent).
  dropCast(regs) {
    for (const r of regs) {
      if (!r?.T.mage) continue;
      r.drift = false;
      if (!r.casting) continue;
      r.casting = null;
      for (const s of r.soldiers) s.castAt = null;
    }
  },

  endCast(r, note = null) {
    const c = r.casting;
    if (!c) return;
    r.casting = null;
    if (note) r.note = { text: note, until: this.time + 5 };
    const { targetReg, dest } = c.resume;
    r.x = r.cx; r.z = r.cz;
    r.targetReg = targetReg && !targetReg.gone ? targetReg : null;
    r.dest = dest || null;
  },

  // ---- once a step ----

  updateMage(r, dt) {
    if (r.gone) return;
    const struck = this.time - r.lastHit < MAGE.struck;
    if (this.endless) r.mana = r.manaMax;
    r.mana = Math.min(r.manaMax, r.mana + MAGE.refill * this.magic.refill * (struck ? 0.5 : 1) * dt);
    if (r.routing || r.regrouping || r.truce) {
      if (r.casting) { r.casting = null; for (const s of r.soldiers) s.castAt = null; }
      return;
    }
    const c = r.casting;
    if (c) {
      const S = this.spellOf(r, c.key), t = c.target, f = c.follow;
      if (f && !f.reg.gone) { t.x = f.reg.cx + f.dx; t.z = f.reg.cz + f.dz; }
      if (t.soldiers && (t.gone || (S.aim === 'enemy' && this.spared(t)))) return this.endCast(r, 'They are gone');
      const at = t.soldiers ? mid(t) : t, dx = at.x - r.cx, dz = at.z - r.cz, d = Math.hypot(dx, dz) || 1;
      if (c.t0 == null) {   // walking up: he stops the moment it is in reach
        if (d <= S.range) return this.beginWind(r);
        // He never walks into blows for it: with a foe within 20 m he goes no nearer, and waits.
        const now = this.foeWithin(r, r.cx, r.cz, 20), ahead = this.foeWithin(r, r.cx + dx / d * 3, r.cz + dz / d * 3, 20);
        if (ahead < 20 && ahead < now) {
          if (now < 8 || r.engaged > 0) return this.endCast(r, 'The enemy is on him');
          r.dest = null; r.x = r.cx; r.z = r.cz;
          r.note = { text: `Waiting to cast ${S.name}: nearer is into the enemy`, until: this.time + 0.3 };
        } else r.dest = { x: at.x - dx / d * S.range * 0.9, z: at.z - dz / d * S.range * 0.9, angle: Math.atan2(dx, dz) };
        return;
      }
      if (f) r.angle = Math.atan2(dx, dz);
      // A blow on him while he winds up breaks the cast: nothing spent, no cooldown. An arrow or a bolt doesn't.
      if ((r.blowAt ?? -9) >= c.t0) {
        this.magicTally().broken[r.side]++;
        for (const s of r.soldiers) s.castAt = null;
        return this.endCast(r, 'Cast broken');
      }
      if (this.time - c.t0 >= c.wind) this.release(r);
      return;
    }
    if (this.time >= (r.thinkAt || 0)) {
      r.thinkAt = this.time + 0.5;
      this.stepBack(r);
      this.keepPlace(r);
    }
    if (!r.casting && this.time >= (r.selfThink || 0)) {   // once a second
      r.selfThink = this.time + 1;
      if (r.fireAtWill && this.magic.auto !== 'off') this.selfCast(r);
    }
  },

  // Which way is forward for a side: from the middle of its line to the middle of theirs. Once the two run together
  // that says nothing (it can point sideways or back), so the way it last was is kept.
  frontOf(side, c, e) {
    const d = Math.hypot(e.x - c.x, e.z - c.z), kept = (this.front ||= [null, null])[side];
    if (kept && d < 45) return kept;
    const [x, z] = d >= 45 ? [e.x - c.x, e.z - c.z] : [this.homes[1 - side].x - this.homes[side].x, this.homes[1 - side].z - this.homes[side].z];
    const l = Math.hypot(x, z) || 1;
    return (this.front[side] = { x: x / l, z: z / l });
  },

  // Left alone he keeps his place behind his side's line as it moves up, in a storm as in the field, and never goes
  // ahead of it. Not on Hold or when told to do nothing, and not from where you have put him by an order.
  keepPlace(r) {
    if (this.deploying || r.hold || !r.fireAtWill || r.posts || r.casting || r.engaged > 0 || r.targetReg || r.targetWall || r.placed || (r.dest && !r.drift) || this.time - r.stepAt < MAGE.backEvery || this.time - (r.aiKept ?? -99) < 3) return;   // (aiKept: an AI general is placing him, by the same rule)
    const line = this.regs.filter(o => o.side === r.side && !o.T.lone && !o.T.mounted && !o.engine && !o.posts && !this.shoots(o) && this.usable(o));
    const foes = this.regs.filter(o => o.side !== r.side && !o.T.lone && this.usable(o) && !this.spared(o));
    if (!line.length || !foes.length) return;
    const middle = list => ({ x: list.reduce((n, o) => n + o.cx, 0) / list.length, z: list.reduce((n, o) => n + o.cz, 0) / list.length });
    const c = middle(line), { x: fx, z: fz } = this.frontOf(r.side, c, middle(foes));
    // He is in his place anywhere behind the line down to 15 m further back than he would stand: he is walked up when
    // he falls behind that, back when he is ahead of it, and not otherwise (backwards would take him out of range).
    const along = (r.cx - c.x) * fx + (r.cz - c.z) * fz, across = (r.cx - c.x) * fz - (r.cz - c.z) * fx;
    if (along <= 0 && along >= -MAGE.behind - 15 && Math.abs(across) <= 55) return;
    const aside = Math.max(-40, Math.min(40, across));
    const x = c.x - fx * MAGE.behind + fz * aside, z = c.z - fz * MAGE.behind - fx * aside;
    if (r.dest && Math.hypot(x - r.dest.x, z - r.dest.z) < 10) return;
    this.orderMove([r], x, z, Math.atan2(fx, fz));
    r.drift = true;
  },

  // Left to himself he steps back from men coming to fight him hand to hand: toward his own foot, behind them. At
  // most once every 6 s, so he bolts between steps. It is not kiting: a rider still catches him. With no foot of his
  // own to get behind he stands and shoots.
  stepBack(r) {
    if (r.hold || r.posts || r.targetReg || r.targetWall || (r.dest && !r.drift)) return;
    const was = r.closing || {}, now = {};
    let threat = null, td = MAGE.near;
    for (const e of this.regs) {
      if (e.side === r.side || !this.usable(e) || e.truce || e.engine || this.shoots(e)) continue;
      if (Math.hypot(e.cx - r.cx, e.cz - r.cz) > MAGE.near + 40) continue;
      let near = Infinity, man = null;
      for (const s of e.soldiers) if (live(s)) { const d = Math.hypot(s.x - r.cx, s.z - r.cz); if (d < near) { near = d; man = s; } }
      const old = was[e.id];
      now[e.id] = old && this.time - old.t < 2 ? old : { t: this.time, d: near, last: old?.d };
      const before = old ? (this.time - old.t >= 2 ? old.d : old.last ?? old.d) : near;
      if (near <= td && (e.targetReg === r || near < before - 0.5)) { td = near; threat = man; }
    }
    r.closing = now;
    if (!threat || this.time - r.stepAt < MAGE.backEvery) return;
    const away = { x: r.cx - threat.x, z: r.cz - threat.z }, al = Math.hypot(away.x, away.z) || 1;
    away.x /= al; away.z /= al;
    let foot = null, fd = Infinity;
    for (const o of this.regs) {
      if (o.side !== r.side || o === r || !this.usable(o) || o.T.mounted || o.engine || this.shoots(o)) continue;
      const d = Math.hypot(o.cx - r.cx, o.cz - r.cz);
      if (d < fd) { fd = d; foot = o; }
    }
    if (!foot) return;
    let x = r.cx + away.x * MAGE.back, z = r.cz + away.z * MAGE.back;
    const bx = foot.cx + away.x * 8 - r.cx, bz = foot.cz + away.z * 8 - r.cz, bl = Math.hypot(bx, bz) || 1, step = Math.min(MAGE.back, bl);
    const fx = r.cx + bx / bl * step, fz = r.cz + bz / bl * step;
    if (Math.hypot(fx - threat.x, fz - threat.z) > al) { x = fx; z = fz; }   // (never toward them)
    r.stepAt = this.time;
    this.orderMove([r], x, z, Math.atan2(threat.x - x, threat.z - z));
    r.drift = true;
  },

  // ---- casting by himself ----

  // By plain logic and not optimally (creator, 2026-11-28): he lets his mana sit full (AUTO.full), then protects the
  // most threatened ally with what he knows, and failing that attacks with what he knows. No scoring and no look-ahead. What he knows is what makes the schools differ: a wizard has nothing to protect with.
  // 'free' (the sandbox's ceiling) casts whenever he can pay.
  selfCast(r) {
    // (not while marching on an order, or fighting for his life. A stroll of his own, keeping his place behind the line,
    // he stops to cast; but not in the few seconds he is stepping away from someone)
    if ((r.dest && !(r.drift && this.time - r.stepAt > 4)) || r.engaged > 0) return;
    // (below a full bar he only stirs to save a regiment about to break or die)
    const building = this.magic.auto === 'plain' && r.mana < AUTO.full * r.manaMax - 1e-6;
    // Pressed, he begins only what is quick to wind up: a long wind-up would be broken by a blow. Taking turns, a spell
    // that is off its cooldown is in the running even if he cannot pay it yet: when its turn comes he waits for the
    // mana, so a spell that costs the whole bar is not passed over for ever.
    const quick = this.pressed(r), waits = this.magic.auto === 'plain' && AUTO.order === 'turns';
    const can = k => r.spells.includes(k) && (waits ? (r.cd[k] || 0) <= this.time : !this.castWhy(r, k)) && (!quick || this.spellOf(r, k).wind <= AUTO.quick);
    // (a wall or a great circle waits for its moment, and the moment does not wait for a full bar: one he has not yet
    // used in this fight he casts as soon as it can be and he can pay)
    const unused = k => { const S = this.spellOf(r, k); return (S.aim === 'line' || (S.aim === 'ground' && S.kind === 'strike')) && !r.lastCast?.[k] && can(k) && !this.castWhy(r, k); };
    const c = building ? this.plainWard(r, k => can(k) && !this.castWhy(r, k), true) || this.plainAttack(r, unused) : this.plainWard(r, can) || this.plainAttack(r, can);
    if (c && !this.castWhy(r, c.k) && (building || this.leavesEnough(r, c)) && this.startCast(r, c.k, c.target, 'self') && building) r.casting.saving = true;   // (saving: begun below a full bar, for a reason)
  },

  // Nerve nearly gone, or most of its men.
  dying(o) { return !o.T.lone && (o.morale < AUTO.save.nerve * this.moraleTop(o) || o.alive < AUTO.save.men * o.initial); },
  // A small spell may not eat into what his dearest one costs, unless it saves a regiment of ours.
  leavesEnough(r, c) {
    const cost = this.spellOf(r, c.k).mana, dearest = Math.max(...r.spells.map(k => this.spellOf(r, k).mana));
    if (this.spellOf(r, c.k).base > AUTO.small || cost >= dearest || this.magic.auto !== 'plain') return true;
    if (c.target.soldiers && c.target.side === r.side && this.dying(c.target)) return true;
    return r.mana - cost >= Math.min(dearest, AUTO.reserve * r.manaMax) - 1e-6;
  },

  // Whose turn it is: the spell he has gone longest without, and of those he has not cast yet the dearest.
  byTurn(r) { return (a, b) => (r.lastCast?.[a] ?? -1) - (r.lastCast?.[b] ?? -1) || this.spellOf(r, b).base - this.spellOf(r, a).base; },

  // An enemy at hand, or horse coming for him.
  pressed(r) {
    let near = false;
    this.forNear(r.cx, r.cz, MAGE.near, o => { if (o.reg.side !== r.side && !this.spared(o.reg) && (o.x - r.cx) ** 2 + (o.z - r.cz) ** 2 <= MAGE.near ** 2) near = true; });
    return near || this.regs.some(e => e.side !== r.side && !e.gone && !e.routing && e.T.mounted && e.targetReg === r && Math.hypot(e.cx - r.cx, e.cz - r.cz) <= AUTO.horse);
  },

  // Close to a foe (or in blows), or hit lately.
  threatened(o) {
    if (o.engaged > 0 || this.time - o.lastHit < AUTO.hurt) return true;
    let near = false;
    for (let i = 0; i < o.soldiers.length && !near; i += 3) {
      const s = o.soldiers[i];
      if (!live(s)) continue;
      this.forNear(s.x, s.z, AUTO.close, e => { if (e.reg.side !== o.side && !this.spared(e.reg) && (e.x - s.x) ** 2 + (e.z - s.z) ** 2 <= AUTO.close ** 2) near = true; });
    }
    return near;
  },

  // The most threatened ally in range (the most of it in blows; of those only being shot or closed on, the nearest),
  // and on it the first of the protecting spells he knows whose one condition holds (spells.js PLAIN.protect; rule 16).
  // One Shield and one Spell ward of his own are up at a time. Nothing passes: he turns to attack.
  plainWard(r, may, savingOnly = false) {
    const knows = PLAIN.protect.filter(may);
    if (!knows.length) return null;
    if (AUTO.order === 'turns') knows.sort(this.byTurn(r));   // (else in the table's order)
    const reach = Math.max(...knows.map(k => this.spellOf(r, k).range));
    let o = null, d = 0, worst = -1;
    for (const a of this.regs) {
      if (a.side !== r.side || a.gone || a.routing || a.regrouping || a.truce || (savingOnly && !this.dying(a))) continue;
      const q = Math.hypot(a.cx - r.cx, a.cz - r.cz);
      if (q > reach || this.spellBlocked(r, a.cx, a.cz) || !this.threatened(a)) continue;
      const blows = a.engaged / Math.max(1, a.alive);
      if (blows > worst || (blows === worst && q < d)) { worst = blows; d = q; o = a; }
    }
    if (!o) return null;
    const covered = k => this.zones.some(z => z.k === k && z.side === r.side && Math.hypot(o.cx - z.x, o.cz - z.z) <= z.r);
    // (a ward is cast only on a regiment in blows or under fire, never on one that is merely near an enemy)
    const struck = o.engaged > 0 || this.time - o.lastHit < AUTO.hurt;
    const holds = {
      sanctuary: () => struck && !o.T.lone && o.morale < this.moraleTop(o) / 2 && !covered('sanctuary'),
      spellward: () => struck && !this.hex(o, 'spellward') && !this.regs.some(a => !a.gone && !a.routing && this.hex(a, 'spellward')?.by === r)
        && this.regs.some(e => e.side !== r.side && e.T.mage && !e.gone && !e.routing && Math.hypot(e.cx - o.cx, e.cz - o.cz) <= 100),
      shield: () => struck && !(o.shieldUntil > this.time) && !this.regs.some(a => a.shieldBy === r && a.shieldUntil > this.time && !a.gone && !a.routing),
      hallowed: () => o.engaged > 0 && !covered('hallowed'),
      zeal: () => o.engaged > 0 && !this.hex(o, 'zeal'),
      renew: () => !this.hex(o, 'renew') && o.soldiers.filter(s => live(s) && s.hp < o.T.hp - 0.01).length >= this.spellOf(r, 'renew').leastHurt,
      mend: () => o.soldiers.filter(s => live(s) && s.hp < o.T.hp / 2).length >= AUTO.mendHurt * Math.max(1, o.alive),
      raise: () => this.raisable(o, this.spellOf(r, 'raise')).length >= this.spellOf(r, 'raise').men,
      vigour: () => !!o.dest && !this.hex(o, 'vigour'),
    };
    for (const k of knows) {
      const S = this.spellOf(r, k);
      if (d <= S.range && holds[k]()) return { k, target: S.aim === 'ground' ? { x: o.cx, z: o.cz } : o };
    }
    return null;
  },

  // The enemy regiments he may cast at by himself: seen, standing, and come within an archer's shot of our line (a side
  // with nothing but mages: of him), nearest first.
  plainFoes(r) {
    const line = this.regs.filter(a => a.side === r.side && !a.T.lone && this.usable(a));
    const ours = line.length ? line : [r];
    return this.regs.filter(e => e.side !== r.side && !e.gone && !e.routing && !e.regrouping && !this.spared(e) && this.sees(r.side, e)
      && ours.some(a => Math.hypot(a.cx - e.cx, a.cz - e.cz) <= AUTO.bowshot) && !this.spellBlocked(r, e.cx, e.cz))
      .map(e => ({ e, d: Math.hypot(e.cx - r.cx, e.cz - r.cz) })).sort((a, b) => a.d - b.d);
  },

  // His own target: the one he was at while it still serves, else the nearest no other mage of ours is at, else the
  // nearest (as each bolting mage keeps to his own man).
  ownTarget(r, foes) {
    if (!foes.length) return null;
    const taken = new Set(this.regs.filter(m => m !== r && m.side === r.side && m.T.mage && !m.gone && !m.routing).map(m => m.mark));
    return foes.find(f => f.e === r.mark && !taken.has(f.e)) || foes.find(f => !taken.has(f.e)) || foes[0];
  },

  // His attack, plainly: at the nearest enemy regiment in range (his own, if there are several mages), the first of his
  // ready attack spells, in turn, whose condition holds. His own are harmed by it too: a burst only where the odds are
  // good (worthIt), a line never over them; fear and control only at a regiment already in blows with ours.
  plainAttack(r, may) {
    const S = k => this.spellOf(r, k);
    const ready = r.spells.filter(k => S(k).kind !== 'aid' && may(k));
    if (!ready.length) return null;
    const brk = k => (S(k).kind === 'strike' ? 0 : 1);
    ready.sort(AUTO.order === 'dear' ? (a, b) => S(b).base - S(a).base
      : AUTO.order === 'turns' ? this.byTurn(r)
      : (a, b) => brk(a) - brk(b) || S(a).base - S(b).base);
    const foes = this.plainFoes(r);
    for (const k of ready) {
      const s = S(k);
      let list = foes.filter(f => f.d <= s.range);
      if (PLAIN.inBlows.includes(k)) list = list.filter(f => f.e.engaged > 0 && !f.e.T.lone);
      if (k === 'madness') list = list.filter(f => f.e.engaged > 0 && !f.e.T.lone && !f.e.engine && !f.e.mad && foes.some(o => o.e !== f.e && !o.e.T.lone && Math.hypot(o.e.cx - f.e.cx, o.e.cz - f.e.cz) <= s.ally + 12));
      if (s.aim === 'line') {
        const c = this.plainLine(r, k, s, list);
        if (c) return c;
        continue;
      }
      const first = this.ownTarget(r, list);
      if (!first) continue;
      if (!s.area) {
        // (one that reaches past its regiment, a Chain say: where it reaches none of ours first, else where the odds are
        // good, else it is kept)
        const ok = [first, ...list.filter(f => f !== first)].filter(f => this.worthOn(r.side, k, f.e, s));
        const f = ok.find(f => !this.menAtRisk(r.side, k, f.e, s).length) || ok[0];
        if (!f) continue;
        r.mark = f.e;
        return { k, target: f.e };
      }
      // A burst goes on a regiment's middle: his own target, else the nearest, that catches 5 or more of theirs and none
      // of ours; failing that, the first where the odds are good (the creator: "we don't want to make it impossible");
      // failing that, on the part of one where they are; and last on a clean one with only a few (a lone mage).
      const man = k === 'firebolt' || k === 'boulder', radius = k === 'boulder' ? s.push : s.area;
      const on = [first, ...list.filter(f => f !== first)].map(f => {
        const secs = s.wind + (s.flight ?? (s.speed ? 0.25 + f.d / s.speed : 0)), m = man ? this.middleMan(f.e) : { x: f.e.cx, z: f.e.cz };
        if (!m) return null;
        const v = man ? { x: m.vx || 0, z: m.vz || 0 } : this.regVel(f.e);
        const p = this.leanAway(r.side, f.e, { x: m.x + v.x * secs, z: m.z + v.z * secs }, s, radius, secs);
        return { f, secs, c: this.caught(r.side, p.x, p.z, radius, secs) };
      }).filter(Boolean);
      const at = o => { const e = o.f.e; r.mark = e; return { k, target: man ? e : { x: e.cx, z: e.cz, unit: e } }; };
      const pick = on.find(o => !o.c.mine && o.c.n >= 5) || on.find(o => o.c.n >= 5 && this.worthIt(o.c));
      if (pick) return at(pick);
      if (!man) for (const { f, secs } of on) {
        const m = this.bestSpot(r, f.e, s, secs);
        if (!m) continue;
        r.mark = f.e;
        return { k, target: { x: m.x, z: m.z, unit: f.e } };
      }
      const few = on.find(o => !o.c.mine);
      if (few) return at(few);
    }
    return null;
  },

  // The part of a regiment where a circle does the most for what it costs (5 of them or more, and worth it), in his range.
  bestSpot(r, e, S, secs) {
    let best = null, most = 0;
    for (let i = 0; i < e.soldiers.length; i += 4) {
      const m = e.soldiers[i];
      if (!live(m) || Math.hypot(m.x - r.cx, m.z - r.cz) > S.range) continue;
      const c = this.caught(r.side, m.x, m.z, S.area, secs), net = c.theirs - OWN.share * c.own;
      if (c.n >= 5 && this.worthIt(c) && net > most) { most = net; best = { x: m.x, z: m.z }; }
    }
    return best;
  },

  // ---- his own men: who a circle would catch, whether that is worth it, and the lean of an aim ----

  // Who stands in a circle `secs` from now, going as they are: the worth of his side's and of the other's, and how many.
  caught(side, x, z, radius, secs = 0) {
    const c = { own: 0, theirs: 0, mine: 0, n: 0 };
    this.forNear(x, z, radius + 12 + secs * 4, o => {
      if (this.spared(o.reg) || (o.x + (o.vx || 0) * secs - x) ** 2 + (o.z + (o.vz || 0) * secs - z) ** 2 > radius * radius) return;
      const w = this.worthOf(o.reg);
      if (o.reg.side === side) { c.own += w; c.mine++; } else { c.theirs += w; c.n++; }
    });
    return c;
  },
  // His own take OWN.share of it: worth casting only if the enemy's loss is OWN.odds times theirs or more.
  worthIt(c) { return c.theirs >= OWN.odds * OWN.share * c.own; },
  // The same odds for a spell on one regiment that reaches past it (a Chain's leaps, a Rot passing on, a Strike's
  // splash, a Wide form).
  worthOn(side, k, e, S) {
    const risk = this.menAtRisk(side, k, e, S);
    // (a Rot goes on passing for as long as it lasts, so what it costs his own is far more than whom it touches now: it
    // is judged by who of his may yet meet it)
    if (k === 'rot') return !risk.length && !this.regs.some(o => o.side === side && !o.gone && !o.T.lone && Math.hypot(o.cx - e.cx, o.cz - e.cz) < AUTO.rotClear);
    if (!risk.length) return true;
    let own = 0;
    for (const o of risk) own += this.worthOf(o.reg);
    // (a Strike is a great wound to one man and a small splash; the others fall on the whole regiment)
    return this.worthIt({ own, theirs: this.worthOf(e) * (k === 'strike' ? S.men * S.dmg / S.splash : e.alive) });
  },

  // A burst put on a regiment of theirs falls on its middle, `at`. With his own inside where it would fall it leans a
  // little the other way, toward the back of them (the creator: "only slightly because we still want it to make sure its
  // AoE is like full effect"): as far as it can while catching no fewer of that regiment, and fewer of his own; never
  // more than half its radius or OWN.lean m. Returns where it should come down.
  leanAway(side, e, at, S, radius = S.area, secs = 0) {
    let x = 0, z = 0, n = 0;
    this.forNear(at.x, at.z, radius + 12 + secs * 4, o => {
      if (o.reg.side !== side || this.spared(o.reg)) return;
      const ox = o.x + (o.vx || 0) * secs, oz = o.z + (o.vz || 0) * secs;
      if (Math.hypot(ox - at.x, oz - at.z) <= radius) { x += ox; z += oz; n++; }
    });
    if (!n) return at;
    const dx = at.x - x / n, dz = at.z - z / n, d = Math.hypot(dx, dz);
    if (d < 0.5) return at;   // (all round the middle: no way is back)
    const theirs = p => e.soldiers.reduce((t, o) => t + (live(o) && (o.x + (o.vx || 0) * secs - p.x) ** 2 + (o.z + (o.vz || 0) * secs - p.z) ** 2 <= S.area * S.area ? 1 : 0), 0);
    const full = theirs(at), ours = this.caught(side, at.x, at.z, radius, secs).mine;
    for (let step = Math.min(S.area / 2, OWN.lean); step >= 0.5; step -= 0.5) {
      const p = { x: at.x + dx / d * step, z: at.z + dz / d * step };
      if (theirs(p) >= full && this.caught(side, p.x, p.z, radius, secs).mine < ours) return p;
    }
    return at;
  },

  // A line left to himself: across the way of an enemy not yet in blows within 60 m of one of ours, 10 m in front of ours.
  plainLine(r, k, S, foes) {
    const ours = this.regs.filter(a => a.side === r.side && !a.T.lone && this.usable(a));
    for (const { e } of foes) {
      if (e.engaged > 0) continue;
      const o = ours.filter(a => Math.hypot(a.cx - e.cx, a.cz - e.cz) <= 60 && Math.hypot(a.cx - e.cx, a.cz - e.cz) >= 18)
        .sort((p, q) => Math.hypot(p.cx - e.cx, p.cz - e.cz) - Math.hypot(q.cx - e.cx, q.cz - e.cz))[0];
      if (!o) continue;
      const dx = e.cx - o.cx, dz = e.cz - o.cz, d = Math.hypot(dx, dz);
      if (d < 18) continue;
      const target = { x: o.cx + dx / d * 10, z: o.cz + dz / d * 10, face: Math.atan2(dx, dz) };
      if (Math.hypot(target.x - r.cx, target.z - r.cz) > S.range || this.spellBlocked(r, target.x, target.z) || this.oursOnLine(r.side, target, S) || (k === 'icewall' && this.ice.length)) continue;
      r.mark = e;
      return { k, target };
    }
    return null;
  },

  // The living man nearest a regiment's middle: where a Firebolt lands.
  middleMan(g) {
    let m = null, d = Infinity;
    for (const s of g.soldiers) if (live(s)) { const q = (s.x - g.cx) ** 2 + (s.z - g.cz) ** 2; if (q < d) { d = q; m = s; } }
    return m;
  },

  // ---- what each spell looks for: the hand's tests (ai.js castHand, the sandbox's stand-in for a managing player) ----

  // Another of our mages already winding this one up on that regiment.
  beingCast(side, k, reg) {
    return this.regs.some(o => o.side === side && o.casting?.key === k && o.casting.target === reg);
  },

  // The best target for k from where r stands: { target, size (alive × worth of the men it would touch), aim? } or null.
  wantSpell(r, k) {
    const S = this.spellOf(r, k), worth = this.worthOf;
    const inRange = o => Math.hypot(o.cx - r.cx, o.cz - r.cz) <= S.range && !this.spellBlocked(r, o.cx, o.cz);
    const ours = o => o.side === r.side && !o.gone && !o.routing && !o.regrouping && !o.truce && inRange(o) && !(ONCE.has(k) && this.beingCast(r.side, k, o));
    const theirs = o => o.side !== r.side && !o.gone && !this.spared(o) && this.sees(r.side, o) && !(ONCE.has(k) && this.beingCast(r.side, k, o)) && this.worthOn(r.side, k, o, S);
    let best = null;
    const take = (target, size, score = size, aim = null) => { if (!best || score > best.score) best = { target, size, score, aim }; };
    if (k === 'firebolt' || k === 'fireball') {
      const least = S.least, safe = S.area + (k === 'firebolt' ? 1.5 : 1);
      for (const e of this.regs) {
        if (!theirs(e) || Math.hypot(e.cx - r.cx, e.cz - r.cz) > S.range + 30) continue;
        // (a regiment locked with ours: only on its far side from them)
        let foe = null;
        if (e.engaged > 0) { let d = Infinity; for (const o of this.regs) if (o.side === r.side && !o.gone && !o.T.mage) { const q = (o.cx - e.cx) ** 2 + (o.cz - e.cz) ** 2; if (q < d) { d = q; foe = o; } } }
        const men = e.soldiers, step = k === 'firebolt' ? 3 : 4;
        for (let i = 0; i < men.length; i += step) {
          const m = men[i];
          if (!live(m) || Math.hypot(m.x - r.cx, m.z - r.cz) > S.range || this.spellBlocked(r, m.x, m.z)) continue;
          if (foe && (m.x - e.cx) * (e.cx - foe.cx) + (m.z - e.cz) * (e.cz - foe.cz) < 0) continue;
          let n = 0, own = 0, size = 0;
          this.forNear(m.x, m.z, safe, o => {
            const d = Math.hypot(o.x - m.x, o.z - m.z);
            if (o.reg.side === r.side) { if (d <= safe) own += worth(o.reg); return; }
            if (d <= S.area && !this.spared(o.reg)) { n++; size += worth(o.reg); }
          });
          if (n < least || !this.worthIt({ own, theirs: size })) continue;
          take(k === 'firebolt' ? e : { x: m.x, z: m.z }, size, size, k === 'firebolt' ? m : null);
        }
      }
    } else if (k === 'shield') {
      for (const o of this.regs) {
        if (!ours(o) || o.shieldUntil > this.time || !(o.engaged > 0 || this.time - (o.arrowAt ?? -99) < S.struck)) continue;
        take(o, o.alive * worth(o));
      }
    } else if (k === 'mend') {
      for (const o of this.regs) {
        if (!ours(o)) continue;
        let n = 0, missing = 0;
        for (const s of o.soldiers) if (live(s) && s.hp < o.T.hp - 0.01) { n++; missing += o.T.hp - s.hp; }
        if (n < S.leastHurt || missing < S.leastHealth) continue;
        take(o, Math.min(S.men, n) * worth(o), missing * worth(o));
      }
    } else if (k === 'terror') {
      for (const e of this.regs) {
        if (!theirs(e) || e.routing || e.regrouping || e.T.lone || e.terrorUntil > this.time || !inRange(e)) continue;
        const close = this.regs.some(o => o.side === r.side && !o.gone && !o.routing && !o.T.mage && Math.hypot(o.cx - e.cx, o.cz - e.cz) <= S.near);
        // (best of all one it would break)
        if (close) take(e, e.alive * worth(e), e.alive * worth(e) * (e.morale < this.moraleTop(e) * S.blow ? 3 : 1));
      }
    } else if (k === 'wither') {
      for (const e of this.regs) {
        if (!theirs(e) || e.routing || e.alive < S.men || e.witherUntil > this.time || !inRange(e)) continue;
        if (e.engaged > 0 || this.regs.some(o => o.side === r.side && !o.gone && !o.routing && !o.T.mage && Math.hypot(o.cx - e.cx, o.cz - e.cz) <= S.near)) take(e, e.alive * worth(e));
      }
    } else if (k === 'raise') {
      for (const o of this.regs) {
        if (!ours(o)) continue;
        const n = this.raisable(o, S).length;
        if (n >= S.men) take(o, n * worth(o), n * worth(o));
      }
    } else return this.wantTree(r, k);
    return best && { target: best.target, size: best.size, aim: best.aim };
  },

  // The dead of a regiment lying near enough to stand up, the latest fallen first.
  raisable(r, S) {
    return r.soldiers.filter(s => !s.alive && !s.gone && !s.captain && Math.hypot(s.x - r.cx, s.z - r.cz) <= S.within).sort((a, b) => b.diedAt - a.diedAt);
  },

  // A standing wall between two spots on the ground. Spells don't pass through one.
  wallBetween(x0, z0, x1, z1) {
    return this.nav.any && !(this.nav.clear(0, x0, z0, x1, z1) && this.nav.clear(1, x0, z0, x1, z1));
  },
  spellBlocked(r, x, z) { return !r.posts && this.wallBetween(r.cx, r.cz, x, z); },

  // ---- letting fly ----

  release(r) {
    const c = r.casting, k = c.key, T = this.magicTally();
    let S = this.spellOf(r, k);
    if (r.mana + 1e-6 < S.mana && !this.endless) return this.endCast(r, 'Not enough mana');
    let target = c.target;
    const self = c.by === 'self', f = c.follow;
    if (f && !f.reg.gone) {
      // where the unit will be when it arrives (what takes at once, takes where it is)
      const flight = this.flightSecs(S, r, target), spot = this.leadSpot(f.reg, flight, f);
      target = { x: spot.x, z: spot.z, face: target.face, follow: f };
    }
    // His own casting looks again before letting go: our men have walked into it, so he keeps it.
    let landing = null, secs = 0;
    const thrown = !!(S.speed || S.flight);
    if (S.aim === 'line') {
      if (self && this.oursOnLine(r.side, target, S)) return this.endCast(r, 'Our men are in the way');
    } else if (S.area) {
      if ((k === 'firebolt' || k === 'boulder') && target.soldiers) landing = !c.aim ? this.middleMan(target) : live(c.aim) ? c.aim : target.soldiers.filter(live).sort((a, b) => dist2(a, c.aim) - dist2(b, c.aim))[0];
      else landing = target;
      if (!landing) return this.endCast(r);
      secs = this.flightSecs(S, r, landing);
      let down = thrown ? this.comesDown(r, S, landing, target) : { x: landing.x, z: landing.z };
      const radius = k === 'boulder' ? S.push : S.area;
      // Put on a regiment of theirs, on its middle and not a man or a spot picked in it: leaned back from his own.
      const unit = target.soldiers ? target : f && !f.reg.gone && Math.abs(f.dx) < 0.5 && Math.abs(f.dz) < 0.5 ? f.reg : null;
      if (unit && unit.side !== r.side && S.kind !== 'aid' && !c.aim) {
        const p = this.leanAway(r.side, unit, down, S, radius, secs);
        if (p !== down && !target.soldiers) target = { ...target, follow: { reg: f.reg, dx: p.x - down.x, dz: p.z - down.z } };   // (a Storm keeps its lean)
        down = p;
      }
      // (his own look, where it will in fact come down: kept if it would mostly burn his own side)
      if (self && S.kind !== 'aid' && !this.worthIt(this.caught(r.side, down.x, down.z, radius, secs))) return this.endCast(r, 'Too many of ours are in the way');
      landing = thrown ? down : { ...target, x: down.x, z: down.z };
    } else if (self && target.soldiers && !this.worthOn(r.side, k, target, S)) return this.endCast(r, 'Too many of ours are in the way');
    if (k === 'madness' && !this.fits(r.side, k, target)) return this.endCast(r, 'They are out of the fight');
    // (nothing left for it to do: nobody hurt to mend, no dead near enough to raise, every man already under it)
    if ((PICKS.has(k) && !target.T.lone && !this.menFor(target, k).length) || (k === 'raise' && !this.raisable(target, S).length)) return this.endCast(r, 'Nothing left to add');
    const before = r.mana;
    if (!this.endless) { r.mana -= S.mana; r.cd[k] = this.time + S.cd; }
    (r.lastCast ||= {})[k] = this.time;
    (r.casts ||= {})[k] = (r.casts[k] || 0) + 1;   // (how often each, kept on his record after the fight)
    this.sayGreat(r, S, target);
    const by = c.by === 'self' ? 'self' : 'hand';
    const n = (T.casts[r.side][k] ||= { hand: 0, self: 0 });
    n[by]++;
    T.log.push({ side: r.side, id: r.id, key: k, by: c.by, had: before, max: r.manaMax, time: this.time, saving: !!c.saving });
    if (T.log.length > 400) T.log.shift();
    if (S.sounds?.loose) audio.play(S.sounds.loose, mid(r), this); // audio
    // (weaker where it lands on the other side's Hallowed ground)
    if (S.kind !== 'aid') { const at = landing || (target.soldiers ? mid(target) : target); S = this.onGround(r.side, at.x, at.z, S); }
    if (S.aim === 'line') this.layLine(r, target, S);
    else if (S.area && !thrown) this.groundSpell(r, landing, S);
    else if (S.area) {
      const far = Math.hypot(landing.x - r.cx, landing.z - r.cz);
      this.throwMissile(r, k, landing.x, landing.z, secs, k === 'firebolt' ? 1 + far * 0.03 : 6 + far * 0.12, S);
    } else {
      // The rest take at once; a Wide one touches the regiments round it too (a harmful one, whichever side they are).
      const own = S.aim === 'ours';
      const regs = [target, ...(S.spread && S.wide === 'spread' ? this.regs.filter(o => o !== target && !o.gone && !o.routing && !o.T.lone && (own ? o.side === r.side : !this.spared(o)) && Math.hypot(o.cx - target.cx, o.cz - target.cz) <= S.spread) : [])];
      const mine = onOwn(S);
      for (const o of regs) this.touch(r, o, S.aim === 'enemy' && o.side === r.side ? mine : S, o === target ? c.part : null);
      if (S.sounds?.land) audio.play(S.sounds.land, mid(target), this); // audio
    }
    this.endCast(r);
  },

  // Where a thrown spell comes down: a Firebolt on the man nearest its middle (or the man picked, while he stands), led a
  // little; a Boulder put on a regiment at where its man will be; anything put on ground, there.
  comesDown(r, S, landing, target) {
    if (S.key === 'firebolt') {
      const t = this.flightSecs(S, r, landing);
      return { x: landing.x + (landing.vx || 0) * t, z: landing.z + (landing.vz || 0) * t };
    }
    const v = target.soldiers ? this.regVel(target) : { x: 0, z: 0 };
    return { x: landing.x + v.x * S.flight, z: landing.z + v.z * S.flight };
  },

  // The enemy's first great spell is said aloud, as a general's plan is.
  sayGreat(r, S, target) {
    if (!S.great || r.side === this.viewer || this.saidGreat) return;
    this.saidGreat = true;
    const them = this.regs.filter(o => o.side !== r.side && !o.gone && !o.T.mage);
    let part = 'mages';
    if (them.length) {
      const x = them.reduce((n, o) => n + o.cx, 0) / them.length, z = them.reduce((n, o) => n + o.cz, 0) / them.length, a = them[0].angle;
      const at = target.soldiers ? { x: target.cx, z: target.cz } : target, u = (at.x - x) * Math.cos(a) - (at.z - z) * Math.sin(a);
      part = u > 20 ? 'left' : u < -20 ? 'right' : 'centre';
    }
    const who = this.generals?.[r.side]?.name;
    this.event(r.side, `${who ? `${who}'s` : "The enemy's"} mages turn their fire on your ${part}.`);
  },

  showSpell(kind, x, z, radius, follow = null) {
    this.spellFx.push({ kind, x, z, radius, follow, time: this.time });
    if (this.spellFx.length > 60) this.spellFx.shift();
  },

  // How far a regiment's men spread from its middle, roughly: the size of a mark laid under it.
  girth(r) { return Math.max(3, Math.min(16, (Math.max(1, Math.min(r.files, r.alive)) - 1) / 2 * r.T.spacing + 2)); },

  hearten(r, by) { if (!r.T.lone && !(r.hex && this.hex(r, 'despair'))) r.morale = Math.max(r.morale, Math.min(this.moraleTop(r), r.morale + by)); },

  // No spell routs a regiment by itself (rule 33): the morale a spell takes directly stops at Terror's floor. Only the
  // men it loses, blows, charges and its army breaking take it lower.
  daunt(r, by) {
    if (r.T.lone) return;
    if (r.hex && this.hex(r, 'spellward')) by *= 0.5;
    r.morale = Math.max(Math.min(r.morale, FEAR_FLOOR * this.moraleTop(r)), r.morale - by);
  },

  // A spell that acts on a whole regiment at once.
  touch(r, o, S, part = null) {
    const T = this.magicTally();
    this.showSpell(S.key, o.cx, o.cz, this.girth(o), o);
    if (S.key === 'shield') {
      o.shieldUntil = this.time + S.lasts;
      o.shieldBy = r;
      o.shieldCut = S.cut;
      this.hearten(o, S.morale);
    } else if (S.key === 'mend') {
      const hurt = this.pickMen(o, 'mend', S.men, 2, part);
      for (const s of hurt) { const was = s.hp; s.hp = Math.min(o.T.hp, s.hp + S.heal); T.healed[r.side] += s.hp - was; r.healed = (r.healed || 0) + s.hp - was; }
      this.hearten(o, S.morale);
    } else if (S.key === 'wither') {
      // Its men nearest the middle, each for a while (no armour turns it; a Shield cuts it, battle.js hurt).
      const secs = S.lasts * this.warded(o), men = this.pickMen(o, 'wither', S.men, secs, part);
      o.witherUntil = this.time + secs;
      o.spellAt = this.time;
      this.withers.push({ men, reg: o, from: r, until: this.time + secs, next: this.time + 0.5, dps: S.dps, morale: S.morale });
    } else if (S.key === 'terror') {
      this.terrify(r, o, S);
    } else if (S.key === 'raise') {
      const up = this.raisable(o, S).slice(0, S.men);
      for (const s of up) this.stand(s);
      T.raised[r.side] += up.length;
      if (!up.length) return;
      this.hearten(o, S.morale);
      for (const e of this.regs) if (e.side !== r.side && !e.gone && !e.routing && !e.T.lone && Math.hypot(e.cx - o.cx, e.cz - o.cz) <= S.dreadAt) this.daunt(e, S.dread);
    } else this.touchTree(r, o, S, part);
  },

  // Terror takes a great bite of a regiment's nerve at once: one already shaken breaks; the rest cower and fall back.
  // A second Terror while it lasts adds time, not another bite.
  terrify(r, o, S) {
    if (o.T.lone) return;
    const short = this.warded(o), fresh = !(o.terrorUntil > this.time);
    o.terrorUntil = this.time + S.lasts * short;
    o.terrorFalter = S.falter;
    o.terrorDrain = S.drain * (this.hex(o, 'spellward') ? 0.5 : 1);
    o.spellAt = o.lastHit = this.time;
    if (!fresh) return;
    o.morale -= this.moraleTop(o) * S.blow * (this.hex(o, 'spellward') ? 0.5 : 1);
    if (o.morale <= 0) {
      if (o.steadfast || (this.zones.length && this.sheltered(o))) o.morale = 1;
      else return this.startRout(o);
    }
    this.setHex(o, 'cower', S.cower * short);
    this.event(o.side, `${this.label(o)} cower in terror!`);
    for (const s of o.soldiers) {
      if (!live(s) || s.level !== 0 || o.T.giant) continue;
      const dx = s.x - r.cx, dz = s.z - r.cz, d = Math.hypot(dx, dz) || 1;
      s.knock = { x: dx / d * S.back, z: dz / d * S.back, left: 0.3 };
      s.target = null;
    }
  },

  // A fallen man stands up again, where he fell, and walks back to his place.
  stand(s) {
    const r = s.reg;
    s.alive = true;
    s.hp = r.T.hp * this.spellOf(null, 'raise').health;
    s.fall = 0;
    s.target = null;
    s.diedAt = undefined;
    s.death = undefined;
    s.slot = r.alive;
    s.raisedAt = this.time;
    r.alive++;
    this.losses[r.side]--;
    const lost = this.lostKit[r.side];
    if (lost[r.armour]) lost[r.armour]--;
    if (r.shield !== false && r.T.shield && lost.shields) lost.shields--;
    this.showSpell('raised', s.x, s.z, 1.6);
  },

  // ---- missiles: the bolt and the thrown spells ----

  throwMissile(from, kind, x1, z1, T, h, S) {
    const s = from.soldiers.find(live);
    if (!s) return;
    this.missiles.push({
      kind, x0: s.x, y0: s.y + 2, z0: s.z, x1, z1, y1: this.heightAt(x1, z1) + (kind === 'bolt' ? 1 : 0.2),
      t: 0, T, h, side: from.side, from, S,
      // (aimed through a standing wall: it hits the wall and does nothing)
      walled: this.nav.blockedAt(from.side, x1, z1)
        ? this.spellBlocked(from, x1 - (x1 - from.cx) * 3 / (Math.hypot(x1 - from.cx, z1 - from.cz) || 1), z1 - (z1 - from.cz) * 3 / (Math.hypot(x1 - from.cx, z1 - from.cz) || 1))
        : this.spellBlocked(from, x1, z1),
    });
  },

  // The mage's own attack, as an archer's shot: one man, no ammunition, no armour or shield against it.
  looseBolt(s, tgt) {
    const S = this.spellOf(s.reg, 'bolt');
    // Aimed at one man, and he keeps to that man till he falls, so his wounds add up. Each mage takes his own (a hurt
    // man first), so ten of them don't all loose at one who is already dying.
    let o = s.mark && live(s.mark) && s.mark.reg === tgt ? s.mark : null;
    if (!o) {
      const taken = new Set(this.regs.filter(r => r.T.mage && r.side === s.reg.side && !r.gone).map(r => r.soldiers[0]?.mark));
      for (const m of tgt.soldiers) if (live(m) && !taken.has(m) && m.hp < tgt.T.hp - 0.01 && (!o || m.hp < o.hp)) o = m;
      for (let i = 0; i < 12 && !o; i++) {
        const m = tgt.soldiers[Math.floor(this.rand() * tgt.soldiers.length)];
        if (live(m) && (i > 8 || !taken.has(m))) o = m;
      }
      if (!o) return;
      s.mark = o;
    }
    const d = Math.hypot(o.x - s.x, o.z - s.z), T = 0.2 + d / S.speed;
    const x1 = o.x + o.vx * T + (this.rand() - 0.5) * 2 * S.spread, z1 = o.z + o.vz * T + (this.rand() - 0.5) * 2 * S.spread;
    s.yaw = Math.atan2(o.x - s.x, o.z - s.z);
    s.shotAt = this.time; // anim
    this.throwMissile(s.reg, 'bolt', x1, z1, T, 0.4 + d * 0.015, S);
    if (o.level === 1) this.missiles[this.missiles.length - 1].y1 = o.y + 1;
    audio.play('bolt', s, this); // audio
  },

  updateMissiles(dt) {
    if (!this.missiles.length) return;
    let w = 0;
    for (const m of this.missiles) {
      m.t += dt;
      if (m.t < m.T) { this.missiles[w++] = m; continue; }
      if (m.walled) continue;
      const S = m.S;
      if (m.kind === 'bolt') {
        let hit = null, hd = Infinity;
        this.forNear(m.x1, m.z1, Math.max(S.hit, GIANT.body), o => {
          if (o.reg.side === m.side || this.spared(o.reg)) return;
          const d = (o.x - m.x1) ** 2 + (o.z - m.z1) ** 2, rad = o.reg.T.body || S.hit;
          if (d < rad * rad && d < hd) { hd = d; hit = o; }
        });
        // It is an arrow (rule 19): armour, a shield, walls and weather turn it as they turn one (battle.js arrowChance).
        if (!hit || this.rand() >= this.arrowChance(m, hit)) continue;
        hit.reg.morale -= this.hasTrait(hit.reg, 'steady') ? S.morale / 2 : S.morale;
        hit.reg.lastHit = hit.reg.arrowAt = this.time;
        hit.reg.shotBy = m.from;
        audio.play('bolthit', hit, this); // audio
        this.hurt(hit, S.dmg * this.tuning.arrow, m.from, 'bolt');
        continue;
      }
      this.burst(m);
    }
    this.missiles.length = w;
  },

  // What one man takes of an area spell's `dmg` this time (spells.js ROLL; seeded, as everything in a battle).
  rolled(man, dmg) {
    const h = man.hp;
    if (!(dmg > 0) || dmg >= h || man.reg.T.lone || man.reg.T.giant) return dmg;   // (a giant or a mage is never taken by a stroke of luck)
    const p = ROLL.share * dmg / h;
    if (this.rand() < p) return h;
    return dmg * (1 - ROLL.share) / (1 - p) * (ROLL.low + (ROLL.high - ROLL.low) * this.rand() ** ROLL.skew);
  },

  // A thrown fire or stone lands: every man inside, friend or foe (a wall stops it). A mage's spell that harms an area
  // harms his own side too, at OWN.share (the creator, 2026-11-30); the Bolt, one man's wound, is not one.
  burst(m) {
    const S = m.S, x = m.x1, z = m.z1, T = this.magicTally(), hit = new Map(), men = [];
    const mine = onOwn(S), as = g => (g.side === m.side ? mine : S);
    this.forNear(x, z, S.area, o => {
      if (this.spared(o.reg) || Math.hypot(o.x - x, o.z - z) > S.area) return;
      if (o.level === 0 && this.wallBetween(x, z, o.x, o.z)) return;
      men.push(o);
    });
    for (const o of men) {
      hit.set(o.reg, (hit.get(o.reg) || 0) + 1);
      const W = as(o.reg);
      if (W.knock && !o.reg.T.giant && m.kind !== 'boulder') {
        const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || 1;
        o.x += dx / d * W.knock; o.z += dz / d * W.knock;
      }
      this.hurt(o, this.rolled(o, W.dmg), m.from, m.kind);
    }
    if (m.kind === 'boulder') {
      // A wider ring is thrown out and down, and a braced regiment loses its brace.
      this.forNear(x, z, S.push, o => {
        const d = Math.hypot(o.x - x, o.z - z);
        if (this.spared(o.reg) || d > S.push || (o.level === 0 && this.wallBetween(x, z, o.x, o.z))) return;
        const W = as(o.reg);
        if (!o.reg.T.giant && o.level === 0) o.knock = { x: (o.x - x) / (d || 1) * W.knock, z: (o.z - z) / (d || 1) * W.knock, left: 0.3 };
        this.knockDown(o, W.down);
        o.reg.unbracedUntil = this.time + W.unbraced;
        if (!hit.has(o.reg)) hit.set(o.reg, 0);
      });
      for (const t of this.builtNear(x, z, S.area)) this.batter(t, S.wallDmg);
      this.shatterIce(x, z, S.area);
    } else {
      this.setAlight(this.builtNear(x, z, FIRE_WOOD.near));
      this.shatterIce(x, z, S.area);
    }
    let most = null;
    for (const [g, n] of hit) {
      this.daunt(g, as(g).morale);
      g.lastHit = this.time;
      if (g.side !== m.side) g.areaHitAt = g.spellAt = this.time;
      if (g.side !== m.side && (!most || n > hit.get(most))) most = g;
    }
    // (for the sandbox: casts that landed on a regiment in each order)
    if (most) { const f = (T.byForm[m.side][most.formation] ||= { casts: 0, men: 0 }); f.casts++; f.men += hit.get(most); }
    this.showSpell(m.kind, x, z, S.area);
    if (S.sounds?.land) audio.play(S.sounds.land, { x, z }, this); // audio
    if (S.burn) this.spellFires.push({ x, z, r: S.area, until: this.time + S.burn, next: this.time + 0.5, tick: S.tick, morale: S.burnMorale, side: m.side, from: m.from });
  },

  // Burning ground: damage and fear, twice a second.
  updateSpellFires() {
    if (!this.spellFires.length) return;
    this.spellFires = this.spellFires.filter(f => {
      if (this.time < f.next) return this.time < f.until;
      f.next += 0.5;
      if (f.ax !== undefined) this.sear(f);
      const hit = new Set(), reach = f.ax === undefined ? f.r : Math.hypot(f.bx - f.ax, f.bz - f.az) / 2 + f.r;
      this.forNear(f.x, f.z, reach, o => {
        if (this.spared(o.reg) || o.level !== 0) return;
        const q = this.fireNear(f, o.x, o.z);
        if (q.d > f.r || this.wallBetween(q.x, q.z, o.x, o.z)) return;
        hit.add(o.reg);
        this.hurt(o, this.rolled(o, f.tick * 0.5 * shareFor(f.side, o.reg)), f.from, f.cause || 'fireball');
      });
      for (const g of hit) { this.daunt(g, f.morale * 0.5 * shareFor(f.side, g)); g.lastHit = this.time; }
      return this.time < f.until;
    });
  },

  // A Wall of flame sears whoever it first touches, standing or crossing: there is no stepping out of it unburnt.
  sear(f) {
    const seared = (f.seared ||= new Set()), hit = new Set();
    this.forNear(f.x, f.z, Math.hypot(f.bx - f.ax, f.bz - f.az) / 2 + f.r + 1, o => {
      if (seared.has(o) || this.spared(o.reg) || o.level !== 0 || this.fireNear(f, o.x, o.z).d > f.r + 0.4) return;
      seared.add(o);
      hit.add(o.reg);
      this.hurt(o, this.rolled(o, f.tick * FLAME.sear * shareFor(f.side, o.reg)), f.from, f.cause || 'flamewall');
    });
    for (const g of hit) g.lastHit = this.time;
  },
  // Whether a regiment on its way somewhere goes through this wall of fire or halts short: by its nerve when it gets
  // there, and decided once. Horse at the charge, routers, giants and lone men go through.
  braves(r, f) {
    const kept = (f.choice ||= new Map());
    if (r.routing || r.T.giant || r.T.lone || r.chargeUntil > this.time) return true;
    if (!kept.has(r)) {
      const go = !!(r.dest || r.targetReg || r.targetWall) && r.morale >= this.moraleTop(r) * FLAME.nerve;
      kept.set(r, go);
      if (!go && (r.dest || r.targetReg)) this.event(r.side, `${this.label(r)} halt before the flames.`);
    }
    return kept.get(r);
  },

  // Withered men weaken every half second, and their regiment's nerve with them (never below Terror's floor: daunt).
  updateWithers() {
    if (!this.withers.length) return;
    this.withers = this.withers.filter(w => {
      if (this.time < w.next) return this.time < w.until + 0.5;
      w.next += 0.5;
      for (const s of w.men) if (live(s)) this.hurt(s, w.dps * 0.5, w.from, w.kind || 'wither');
      if (!w.reg.gone) { this.daunt(w.reg, w.morale * 0.5); w.reg.lastHit = this.time; }
      return w.next <= w.until + 1e-6;
    });
  },

  // The fire a man is standing in or bound for, if any.
  fireAt(x, z, pad = 0) {
    for (const f of this.spellFires) if (this.fireNear(f, x, z).d < f.r + pad) return f;
    return null;
  },
  // The nearest point of a burning patch or line, and how far it is.
  fireNear(f, x, z) { return f.ax === undefined ? { d: Math.hypot(x - f.x, z - f.z), x: f.x, z: f.z } : segNear(x, z, f.ax, f.az, f.bx, f.bz); },
  // A line of fire standing between two spots.
  fireBetween(p, q) { return this.spellFires.find(f => f.ax !== undefined && crosses(p, q, { x: f.ax, z: f.az }, { x: f.bx, z: f.bz })) || null; },

  // A man in a fire who isn't locked in blows walks out by the nearest edge, and waits at it if his place is inside.
  // Returns true when that is what he did this step.
  avoidFire(s, goal, dt) {
    const T = s.reg.T, inside = this.fireAt(s.x, s.z, 0.3);
    if (inside && !(inside.ax !== undefined && this.braves(s.reg, inside) && !(this.fireNear(inside, goal.x, goal.z).d < inside.r))) {
      const p = this.fireNear(inside, s.x, s.z);
      let dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz);
      if (d < 0.1) { dx = Math.sin(s.slot); dz = Math.cos(s.slot); d = 1; }
      this.groundMove(s, p.x + dx / d * (inside.r + 1.2), p.z + dz / d * (inside.r + 1.2), T.speed, dt);
      return true;
    }
    // A line of fire in his way: steady men go through it, the others halt short. Nobody walks round its end.
    const f = this.fireBetween(s, goal);
    if (f) {
      if (this.braves(s.reg, f)) return false;
      const p = this.fireNear(f, s.x, s.z);
      let dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (d > f.r + 2.5) this.groundMove(s, p.x + dx / d * (f.r + 2), p.z + dz / d * (f.r + 2), T.speed, dt);
      return true;
    }
    return !!(this.fireAt(goal.x, goal.z) && this.fireAt(s.x, s.z, 1.8));
  },

  // ---- death ----

  mageDied(r, by, cause) {
    const who = /^Mage \d+$/.test(r.name) ? r.name : `mage ${r.name}`;
    this.event(r.side, r.side === 0 ? `Our ${who} has fallen!` : `The enemy's ${who} has fallen!`);
    for (const o of this.regs) {
      if (o === r || o.gone || o.routing || o.T.lone || Math.hypot(o.cx - r.cx, o.cz - r.cz) > MAGE.deathRange) continue;
      if (o.side === r.side) o.morale -= MAGE.deathLoss;
      else o.morale = Math.min(this.moraleTop(o), o.morale + MAGE.deathCheer);
    }
    this.magicTally().fallen.push({ side: r.side, name: r.name, time: this.time, by: by?.name || 'fire', byType: by?.T?.key || null, cause: cause || null });
    r.casting = null;
  },

  // ---- the card ----

  mageLabel(r) {
    if (r.gone) return 'Fallen';
    if (r.routing) return 'Fled';
    if (r.note && this.time < r.note.until) return r.note.text;
    const c = r.casting;
    if (c) return c.t0 == null ? `Walking up to cast ${this.spellOf(r, c.key).name}` : `Casting ${this.spellOf(r, c.key).name}`;
    const ready = [], later = [];
    for (const k of r.spells) {
      const why = this.castWhy(r, k), name = this.spellOf(r, k).name;
      if (!why) ready.push(name);
      else if ((r.cd[k] || 0) > this.time) later.push(`${name} in ${Math.ceil(r.cd[k] - this.time)} s`);
    }
    const idle = r.fireAtWill ? 'Casts on his own' : 'Casts only when told';
    if (r.engaged > 0) return 'Fighting for his life';
    return [idle, ready.length ? `Ready: ${ready.join(', ')}` : '', later[0] || ''].filter(Boolean).join(' · ');
  },
};
