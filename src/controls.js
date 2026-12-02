// Camera rig and mouse/keyboard orders, in the familiar battle-RTS scheme:
// left click or drag to select, right click to move or attack, right drag to set a front line.
// Without a right button: the Move and Attack buttons on the orders bar, then a click (hud.js
// marks the page order-move or order-attack). Camera on a trackpad: ui/wheel.js; Alt-drag turns.
import * as THREE from 'three';
import { pickGround, HALF } from './terrain.js';
import { FORMATIONS } from './battle.js';
import { wheelMeaning, zoomStep, swipePan } from './ui/wheel.js';
import { SPELL_KEYS, CAST_KEYS, SPELL_COLORS } from './spells.js';
import { lineEnds, segNear } from './spelltrees.js';

// The order waiting for its click, if any.
export const askedOrder = () => ['move', 'attack'].find(k => document.body.classList.contains(`order-${k}`)) || null;
export const askOrder = kind => {
  for (const k of ['move', 'attack']) document.body.classList.toggle(`order-${k}`, k === kind);
  // (any other order, or putting it away, drops a spell waiting for its aim)
  delete document.body.dataset.cast;
  delete document.body.dataset.castNote;
  document.body.classList.remove('order-cast');
};
// A spell waiting for its click (a mage's spell bar or its keys).
export const askedCast = () => document.body.dataset.cast || null;
export const askCast = k => {
  askOrder(null);
  if (k) { document.body.dataset.cast = k; document.body.classList.add('order-cast'); }
};
// The spells any of these mages knows, in the bar's order (their keys go by this position).
export const barSpells = regs => SPELL_KEYS.filter(k => regs.some(r => r.T.mage && r.spells.includes(k)));
// Mages who between them know more spells than the bar has keys show three kinds instead, until the list is unfolded
// (specs/V3_5 rule 26). A kind waiting for its click is asked as 'kind:strike', 'kind:break' or 'kind:aid'.
export const KINDS = ['strike', 'break', 'aid'];
export const KIND_NAMES = { strike: 'Strike', break: 'Break', aid: 'Aid' };
export const KIND_COLORS = { strike: '#ff9a3c', break: '#9a6ad8', aid: '#cfe88a' };
export const barByKind = regs => !document.body.dataset.unfold && barSpells(regs).length > CAST_KEYS.length;
export const kindOf = k => (k?.startsWith('kind:') ? k.slice(5) : null);

// Shift, or Cmd / Ctrl, adds to the selection (or takes a regiment back out of it).
const adding = e => e.shiftKey || e.metaKey || (e.ctrlKey && !/Mac/.test(navigator.platform));

export class Controls {
  constructor(camera, dom, battle, view, heightAt, hooks) {
    Object.assign(this, { camera, dom, battle, view, heightAt, hooks });
    this.enabled = true;       // several maps can each have controls; only the one on screen listens
    this.selection = new Set();
    this.keys = new Set();
    // Start behind the player's army, looking toward the enemy.
    this.cam = { x: 0, z: 118, dist: 115, yaw: 0 };
    this.raycaster = new THREE.Raycaster();
    this.mouse = { x: 0, y: 0 };
    this.drag = null;
    this.boxEl = document.getElementById('select-box');
    this.bind();
  }

  get enabled() { return this._enabled; }
  set enabled(value) {
    this._enabled = value;
    if (!value) this.clearApproach();
  }

  bind() {
    const el = this.dom;
    const on = fn => e => { if (this.enabled) fn(e); };
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('mousedown', on(e => this.onDown(e)));
    addEventListener('mousemove', on(e => this.onMove(e)));
    addEventListener('mouseup', on(e => this.onUp(e)));
    el.addEventListener('wheel', on(e => this.onWheel(e)), { passive: false });
    addEventListener('keydown', on(e => this.onKey(e, true)));
    addEventListener('keyup', on(e => this.onKey(e, false)));
    addEventListener('blur', () => { this.keys.clear(); this.mouse.in = false; });
    document.documentElement.addEventListener('mouseleave', () => { this.mouse.in = false; });
  }

  // ---- camera ----

  // A regiment gone from this ground (marched out, stood down, destroyed) is chosen no longer: its panel read
  // "Fled" and March out stayed lit over nobody (QC, 2026-11-28).
  dropGone() {
    const left = [...this.selection].filter(r => r.gone);
    if (!left.length) return;
    for (const r of left) this.selection.delete(r);
    if (!this.selection.size) askOrder(null);
    this.hooks.selectionChanged(this.selection);
  }

  update(dt) {
    this.dropGone();
    const c = this.cam;
    const pan = c.dist * 0.9 * dt;
    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw);
    const k = this.keys;
    if (k.has('w') || k.has('arrowup')) { c.x += fx * pan; c.z += fz * pan; }
    if (k.has('s') || k.has('arrowdown')) { c.x -= fx * pan; c.z -= fz * pan; }
    if (k.has('a') || k.has('arrowleft')) { c.x -= rx * pan; c.z -= rz * pan; }
    if (k.has('d') || k.has('arrowright')) { c.x += rx * pan; c.z += rz * pan; }
    if (k.has('q')) c.yaw += dt * 1.6;
    if (k.has('e')) c.yaw -= dt * 1.6;
    // Edge-scroll: the pointer resting at a window edge pans that way (not while dragging out
    // a box or a line, whose corners are on screen).
    const m = this.mouse, E = 10;
    if (m.in && !this.drag) {
      const ex = m.x < E ? -1 : m.x > innerWidth - E ? 1 : 0, ez = m.y < E ? 1 : m.y > innerHeight - E ? -1 : 0;
      c.x += (rx * ex + fx * ez) * pan;
      c.z += (rz * ex + fz * ez) * pan;
    }
    c.x =Math.max(-HALF - 40, Math.min(HALF + 40, c.x));
    c.z = Math.max(-HALF - 40, Math.min(HALF + 40, c.z));
    // Low and raking up close, near top-down when zoomed out to read the whole field.
    const t = (c.dist - 18) / (420 - 18);
    const pitch = 0.32 + t * 0.85;
    const ty = this.heightAt(c.x, c.z);
    const cp = Math.cos(pitch) * c.dist;
    this.camera.position.set(c.x + Math.sin(c.yaw) * cp, ty + Math.sin(pitch) * c.dist, c.z + Math.cos(c.yaw) * cp);
    const ground = this.heightAt(this.camera.position.x, this.camera.position.z) + 3;
    if (this.camera.position.y < ground) this.camera.position.y = ground;
    this.camera.lookAt(c.x, ty + 1.5, c.z);
    this.updateAim();
    this.updateApproach();
  }

  clearApproach() {
    this.view.approach = null;
    if (this.approachTag) this.approachTag.hidden = true;
    this.approachAt = 0;
  }

  updateApproach() {
    const m = this.mouse, b = this.battle;
    if (!this.enabled || !m.in || !m.onField || this.drag || this.selection.size !== 1 || this.watchOnly ||
        askedCast() || askedOrder() === 'move' || b.winner != null) { this.clearApproach(); return; }
    // The unit under a resting pointer can move or turn. Pick it again as the field changes.
    const now = performance.now();
    if (now < this.approachAt) return;
    this.approachAt = now + 100;
    const r = this.selection.values().next().value;
    const foe = document.elementFromPoint(m.x, m.y) === this.dom && !r.engine && !b.shoots(r)
      ? this.regAt(m.x, m.y, !!b.hoverStruct) : null;
    const approach = b.meleeApproach(r, foe);
    this.view.approach = approach && { ...approach, from: r };
    if (!approach) { if (this.approachTag) this.approachTag.hidden = true; return; }
    if (!this.approachTag) {
      this.approachTag = document.createElement('div');
      this.approachTag.className = 'approach-hint';
      document.body.append(this.approachTag);
    }
    const tag = this.approachTag;
    const side = approach.square ? 'All-round defence' : ['Front approach', 'Flank approach', 'Rear approach'][approach.flank];
    tag.textContent = approach.braced ? side + ' · Braced spears' : side;
    tag.classList.toggle('braced', approach.braced);
    tag.hidden = false;
    tag.style.left = m.x + 'px';
    tag.style.top = m.y + 'px';
    tag.style.transform = 'translate(' + (m.x > innerWidth / 2 ? 'calc(-100% - 16px)' : '16px') +
      ', ' + (m.y > innerHeight / 2 ? 'calc(-100% - 12px)' : '14px') + ')';
  }

  // ---- aiming a spell ----

  // What the view shows while a spell waits for its click: its circle at the cursor, each mage's range, or a ring on the
  // regiment it would go to. Where it would harm your own men they show red, with their number, and so does the mark.
  updateAim() {
    // (the stretch or tower under the cursor shows its strength: siegeview.js)
    this.battle.hoverStruct = this.mouse.in && this.battle.walls.any ? this.structAt(this.mouse.x, this.mouse.y)?.struct || null : null;
    const k = askedCast(), mages = k ? [...this.selection].filter(r => r.T.mage && !r.gone) : [];
    let aim = null, ours = 0, note = '';
    const say = this.castSay && performance.now() < this.castSay.until ? this.castSay.text : '';
    if (kindOf(k) && mages.length && this.mouse.in) {
      const t = this.castTarget(this.mouse.x, this.mouse.y, k);
      if (t.target) aim = { k, color: KIND_COLORS[kindOf(k)], spot: null, radius: 0, reg: t.target, able: true, grey: false, ranges: [], inside: [] };
    } else if (k && mages.length && this.mouse.in && this.battle.spellOf(null, k).aim === 'line') {
      const b = this.battle, S = b.spellOf(mages.find(r => r.spells.includes(k)), k);
      let t = this.castTarget(this.mouse.x, this.mouse.y, k).target;
      if (t?.snap?.soldiers) { const v = b.regVel(t.snap); t = { ...t, x: t.x + v.x * S.wind, z: t.z + v.z * S.wind }; }   // (where they will be when it rises)
      if (t) {
        const near = mages.slice().sort((p, q) => Math.hypot(p.cx - t.x, p.cz - t.z) - Math.hypot(q.cx - t.x, q.cz - t.z))[0];
        const face = Math.atan2(t.x - near.cx, t.z - near.cz), { a, b: end } = lineEnds(t.x, t.z, face, S.length);
        const reach = mages.filter(r => Math.hypot(r.cx - t.x, r.cz - t.z) <= S.range);
        if (!reach.length) note = 'Out of range: they will walk up first';
        const on = t.snap;
        aim = { k, color: SPELL_COLORS[k], spot: null, radius: 0, reg: on?.soldiers ? on : null, struct: on && !on.soldiers ? on : null, line: { a, b: end, width: S.width }, grey: !reach.length, able: reach.some(r => !b.castWhy(r, k)), ranges: mages.map(r => ({ r, range: S.range })), inside: [] };
        for (const s of b.soldiers) if (s.alive && !s.gone && s.reg.side === 0 && segNear(s.x, s.z, a.x, a.z, end.x, end.z).d <= S.width / 2 + (k === 'icewall' ? 1.4 : 0.5)) aim.inside.push(s);   // (a wall of ice shoves a little wider than it stands)
        ours = aim.inside.length;
      }
    } else if (k && mages.length && this.mouse.in) {
      const b = this.battle, S = b.spellOf(mages.find(r => r.spells.includes(k)), k), t = this.castTarget(this.mouse.x, this.mouse.y, k);
      let spot = null;
      if (t.target && !t.target.soldiers) spot = t.target;
      else if (t.target && (k === 'firebolt' || k === 'boulder')) {   // it lands on the man nearest the regiment's middle
        let d = Infinity;
        for (const s of t.target.soldiers) if (s.alive && !s.gone) { const q = (s.x - t.target.cx) ** 2 + (s.z - t.target.cz) ** 2; if (q < d) { d = q; spot = s; } }
      }
      // On a unit under way the mark is drawn where the spell will find it: after the wind-up and the flight.
      const unit = t.target?.soldiers ? t.target : t.snap?.reg || null;
      if (unit && S.aim !== 'ours') {
        const m = mages.find(r => r.spells.includes(k)), v = b.regVel(unit), thrown = k !== 'firebolt' || !spot ? unit : spot;
        if (v.x || v.z || (t.target && !t.target.soldiers)) {
          const secs = S.wind + b.flightSecs(S, m, thrown);
          spot = { x: thrown === unit ? unit.cx + v.x * secs : spot.x + v.x * secs, z: thrown === unit ? unit.cz + v.z * secs : spot.z + v.z * secs };
        }
      }
      // put on a regiment of theirs, its middle, it leans back from your own, as it will when let go (magic.js release)
      if (spot && unit && unit.side !== 0 && S.area && S.kind !== 'aid') {
        const m = mages.find(r => r.spells.includes(k));
        spot = b.leanAway(0, unit, { x: spot.x, z: spot.z }, S, k === 'boulder' ? S.push : S.area, S.wind + b.flightSecs(S, m, spot));
      }
      const at = spot || (t.target && { x: t.target.cx, z: t.target.cz });
      if (at) {
        const reach = mages.filter(r => Math.hypot(r.cx - at.x, r.cz - at.z) <= S.range);
        if (!reach.length) note = 'Out of range: they will walk up first';
        const on = t.snap?.reg || t.snap?.struct || null;
        if (on && !note) note = on.soldiers ? `On ${b.label(on)}: every cast goes there` : `On the ${on.gate ? 'gate' : on.kind === 'tower' ? 'tower' : on.a ? 'wall' : 'building'}: every cast goes there`;
        aim = { k, color: SPELL_COLORS[k], spot: spot && { x: spot.x, z: spot.z }, radius: S.area || 0, reg: t.target?.soldiers ? t.target : on?.soldiers ? on : null, struct: on && !on.soldiers ? on : null,
          able: reach.some(r => !b.castWhy(r, k)), grey: !reach.length, ranges: S.aim === 'ground' ? mages.map(r => ({ r, range: S.range })) : [], inside: [] };
        // our men it would harm: in its circle (a Boulder throws down a wider ring), or reached from the regiment it is put on
        const rad = k === 'boulder' ? S.push : S.area;
        if (S.kind !== 'aid') {
          if (spot && rad) for (const s of b.soldiers) if (s.alive && !s.gone && s.reg.side === 0 && Math.hypot(s.x - spot.x, s.z - spot.z) <= rad) aim.inside.push(s);
          if (aim.reg && !S.area) aim.inside.push(...b.menAtRisk(0, k, aim.reg, S));
        }
        ours = aim.inside.length;
      } else if (S.aim === 'ground') aim = null;
    }
    this.view.aim = aim;
    const text = say || note;
    if (k) { if ((document.body.dataset.castNote || '') !== text) { if (text) document.body.dataset.castNote = text; else delete document.body.dataset.castNote; } }
    let tag = this.aimTag;
    if (!tag && ours) {
      tag = this.aimTag = document.createElement('div');
      tag.id = 'aim-count';
      // (dressed here, with the rest of the mark: it follows the pointer, so it must be fixed to the window)
      tag.style.cssText = 'position:fixed;z-index:60;pointer-events:none;padding:1px 7px;border-radius:4px;background:rgba(120,20,10,.92);color:#fff;font:700 13px/1.4 var(--body-font);white-space:nowrap';
      document.body.append(tag);
    }
    if (tag) {
      tag.hidden = !ours;
      if (ours) { tag.textContent = `${ours} of ours would take half harm`; tag.style.left = `${this.mouse.x + 18}px`; tag.style.top = `${this.mouse.y - 10}px`; }
    }
  }

  // The thing a click at (x, y) would cast k on: { target } or { say } why not.
  // What an area spell or a line goes on under the cursor: a unit, else a wall, gate, tower or building, else the
  // open ground. { x, z, reg?, struct? }
  snapAt(x, y) {
    const b = this.battle, hit = this.structAt(x, y), reg = this.regAt(x, y, !!hit);
    if (reg && !reg.unseen) return { reg, x: reg.cx, z: reg.cz };
    const mid = s => (s.a ? { x: (s.a.x + s.b.x) / 2, z: (s.a.z + s.b.z) / 2 } : { x: s.x, z: s.z });
    if (hit && hit.struct.state !== 'broken') return { struct: hit.struct, ...mid(hit.struct) };
    const g = this.groundAt(x, y);
    if (!g) return null;
    const house = b.structures?.().find(o => o.state !== 'ruined' && !o.removed && Math.hypot(o.x - g.x, o.z - g.z) <= (o.B?.radius || 4));
    return house ? { struct: house, x: house.x, z: house.z } : { x: g.x, z: g.z };
  }

  castTarget(x, y, k) {
    const b = this.battle, kind = kindOf(k), S = kind ? { aim: kind === 'aid' ? 'ours' : 'enemy', name: KIND_NAMES[kind] } : b.spellOf(null, k);
    const fits = r => (kind ? !r.gone && (kind === 'aid' ? r.side === 0 : r.side !== 0 && !b.spared(r)) : b.fits(0, k, r));
    // Anything that lands on ground may be put on open ground, a unit, or what is built. On a unit or a building every
    // cast of the click goes there; only on open ground does a group spread out (magic.js castSpell).
    if (!kind && (S.area || S.aim === 'line')) {
      const at = this.snapAt(x, y);
      if (!at) return {};
      if (at.reg && S.aim === 'enemy' && fits(at.reg)) return { target: at.reg, snap: at };
      return { target: { x: at.x, z: at.z, snap: at.reg || at.struct || null }, snap: at };
    }
    const want = S.aim === 'ours' ? 'one of your regiments' : 'an enemy regiment';
    const under = this.regAt(x, y);
    if (under) return fits(under) ? { target: under } : { say: k === 'madness' && under.side !== 0 ? 'Only on a regiment in melee.' : `${S.name} goes on ${want}, not that one.` };
    // open ground: the nearest fitting regiment within 10 m of the click
    const g = this.groundAt(x, y);
    let best = null, bd = 10 * 10;
    if (g) for (const s of b.soldiers) {
      if (!s.alive || s.gone || s.reg.unseen || !fits(s.reg)) continue;
      const d = (s.x - g.x) ** 2 + (s.z - g.z) ** 2;
      if (d < bd) { bd = d; best = s.reg; }
    }
    return best ? { target: best } : { say: `Click ${want}.` };
  }

  // The click: every selected mage who can casts it there; Shift-click, the nearest one only (and aim on).
  castClick(e) {
    const k = askedCast(), sel = [...this.selection].filter(r => r.T.mage && !r.gone);
    if (!k || !sel.length) return;
    const { target, say } = this.castTarget(e.clientX, e.clientY, k);
    const tell = text => { this.castSay = { text, until: performance.now() + 2500 }; };
    if (!target) { if (say) tell(say); return; }
    const kind = kindOf(k), b = this.battle;
    const n = kind ? b.castKind(sel, kind, target, { one: e.shiftKey }) : b.castSpell(sel, k, target, { one: e.shiftKey });
    if (!n) { tell(sel.map(r => (!kind && b.castWhy(r, k)) || (r.note?.until > b.time && r.note.text)).find(Boolean) || 'Nobody can cast that now.'); return; }
    this.view.fx?.ring(kind ? KIND_COLORS[kind] : SPELL_COLORS[k], target.soldiers ? target.cx : target.x, target.soldiers ? target.cz : target.z, target.soldiers ? b.girth(target) : b.spellOf(null, k).area || 6, { follow: target.soldiers ? target : null, life: 0.9, from: 1.5 });
    if (!e.shiftKey) askOrder(null);
    this.hooks.commandsChanged?.();
  }

  focus(regs) {
    const list = [...regs].filter(r => !r.gone);
    if (!list.length) return;
    this.cam.x = list.reduce((n, r) => n + r.cx, 0) / list.length;
    this.cam.z = list.reduce((n, r) => n + r.cz, 0) / list.length;
    this.cam.dist = Math.min(this.cam.dist, 90);
  }

  onWheel(e) {
    e.preventDefault();
    const c = this.cam, before = c.dist, kind = wheelMeaning(e);
    if (kind === 'pan') { swipePan(c, e, c.dist * 0.0013); return; }
    c.dist = Math.max(18, Math.min(420, c.dist * zoomStep(e, kind)));
    // Zoom in toward whatever is under the cursor.
    if (c.dist < before) {
      const g = this.groundAt(e.clientX, e.clientY);
      if (g) { const f = 1 - c.dist / before; c.x += (g.x - c.x) * f; c.z += (g.z - c.z) * f; }
    }
  }

  onKey(e, down) {
    if (e.target.tagName === 'INPUT') return;
    const key = e.key.toLowerCase();
    if (down) this.keys.add(key); else this.keys.delete(key);
    if (!down) return;
    if (key === 'enter' && this.battle.deploying) { document.querySelector('#deploy .go')?.click(); return; }
    // A toolbar button keeps focus after a click, and the browser would press it again on Space's
    // key-up, undoing the pause: drop the focus first.
    if (key === ' ') { e.preventDefault(); if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur(); this.hooks.togglePause(); }
    if (key === 'h') { this.battle.orderHalt([...this.selection]); if (askedCast()) askOrder(null); }
    if (key === 'f') this.focus(this.selection);
    if (key === 'escape') {
      // an Esc that did something is not for the game menu (ui/menu.js)
      // an order waiting for its click is put away first, and the selection kept
      if (askedOrder() || askedCast()) { askOrder(null); e.escUsed = true; return; }
      const mining = document.body.classList.contains('mining'), had = this.selection.size;
      document.body.classList.remove('mining');
      const placed = this.hooks.cancelPlacement?.(), man = !placed && this.hooks.clearVillager?.();
      if (!placed) this.setSelection([]);
      else this.hooks.toastOff?.();
      if (mining || placed || had || man) e.escUsed = true;
    }
    if (key === 'a' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      this.keys.delete('a');
      this.setSelection(this.battle.regs.filter(r => r.side === 0 && !r.gone));
    }
    // Control groups: Ctrl+1–9 makes the selection group N, N selects it (Shift adds it),
    // and N twice quickly looks at it.
    const n = /^Digit[1-9]$/.test(e.code) ? +e.code[5] : 0;
    if (n && e.ctrlKey) { e.preventDefault(); this.setGroup(n); return; }
    if (n && !e.metaKey && !e.altKey) { this.recallGroup(n, e.shiftKey); return; }
    // Game speed: − slower, + faster, through the speeds the page offers.
    if (key === '-' || key === '_' || key === '=' || key === '+') {
      const steps = [...document.querySelectorAll('[data-speed]')].filter(b => b.getClientRects().length).map(b => +b.dataset.speed).sort((a, b) => a - b);
      const now = +(document.querySelector('[data-speed].on')?.dataset.speed || 1);
      const next = steps[steps.indexOf(now) + (key === '-' || key === '_' ? -1 : 1)];
      if (!next) return;
      this.hooks.setSpeed(next);
      // mark it now, so a second press before the next frame steps on from here
      for (const b of document.querySelectorAll('[data-speed]')) b.classList.toggle('on', +b.dataset.speed === next);
      return;
    }
    if (!e.metaKey && !e.ctrlKey) this.command(key);
  }

  setGroup(n) {
    const sel = [...this.selection].filter(r => !r.gone);
    for (const r of this.battle.regs) if (r.group === n) r.group = 0;
    for (const r of sel) r.group = n;
    this.battle.event(0, sel.length ? `Group ${n}: ${sel.length === 1 ? sel[0].name : `${sel.length} regiments`}.` : `Group ${n} cleared.`);
  }

  recallGroup(n, add) {
    const regs = this.battle.regs.filter(r => r.group === n && r.side === 0 && !r.gone);
    if (!regs.length) return;
    const now = performance.now(), again = this.lastGroup?.n === n && now - this.lastGroup.t < 350;
    this.lastGroup = { n, t: now };
    this.setSelection(regs, add);
    if (again) this.focus(regs);
  }

  // Battle commands for the selected regiments: formations, charge, hold, fire at will.
  command(key) {
    const sel = [...this.selection], b = this.battle;
    if (!sel.length) return false;
    // A mage's spells, by their place on the bar (Y I O P J K): these keys do nothing else in a battle.
    const slot = CAST_KEYS.indexOf(key), spells = slot < 0 ? [] : barByKind(sel) ? KINDS.map(k => `kind:${k}`) : barSpells(sel);
    if (spells[slot]) {
      const k = spells[slot];
      if (askedCast() === k) askCast(null);
      else if (kindOf(k) || sel.some(r => r.T.mage && !b.castWhy(r, k))) askCast(k);
      this.hooks.commandsChanged?.();
      return true;
    }
    const f = Object.entries(FORMATIONS).find(([, F]) => F.key === key);
    if (f) b.setFormation(sel, f[0]);
    else if (key === 'c') { b.orderCharge(sel); this.view.fx?.ordered('charge', sel); }
    else if (key === 'g') b.setHold(sel, !sel.every(r => r.hold));
    else if (key === 'r') b.setFireAtWill(sel, !sel.every(r => r.fireAtWill));
    else if (key === 'z') b.setRun(sel, !sel.every(r => r.run));
    else if (key === 'u' && b.walls.any) {
      const m = b.heardMine(0, sel[0].cx, sel[0].cz);
      if (m) b.orderCounterMine(sel, m);
      else document.body.classList.toggle('mining');
    }
    else if (key === 'b' && b.river) {
      const br = sel.map(r => b.bridgeNear(r.cx, r.cz, 60)).find(Boolean);
      if (!br) return false;
      b.orderBurnBridge(sel, br);
    }
    else return false;
    this.orders = (this.orders || 0) + 1;   // (you have given an order: the captain's offer, campaign.js)
    this.hooks.commandsChanged?.();
    return true;
  }

  // ---- picking ----

  rayAt(x, y) {
    const rect = this.dom.getBoundingClientRect();
    this.raycaster.setFromCamera(new THREE.Vector2((x - rect.left) / rect.width * 2 - 1, -(y - rect.top) / rect.height * 2 + 1), this.camera);
    return this.raycaster.ray;
  }

  groundAt(x, y) {
    const g = pickGround(this.rayAt(x, y), this.heightAt);
    if (g) g.y = this.heightAt(g.x, g.z);
    return g;
  }

  // The wall, tower or gate under the cursor, if the ray meets one before the ground.
  structAt(x, y) {
    const W = this.battle.walls;
    if (!W.any) return null;
    const ray = this.rayAt(x, y), p = ray.origin.clone(), dir = ray.direction;
    for (let t = 0; t < 900; t += 0.6) {
      p.copy(ray.origin).addScaledVector(dir, t);
      const ground = this.heightAt(p.x, p.z);
      if (p.y < ground) return null;
      if (p.y > ground + 14) continue;
      const s = W.towerAt(p.x, p.z, null, 0) || W.pieceAt(p.x, p.z, null, 0)?.piece;
      if (!s) continue;
      const top = s.kind === 'tower' ? s.base + s.M.towerTop + 1.5 : s.base + (s.state === 'broken' ? 1.5 : s.M.height);
      if (p.y <= top) return { struct: s, x: p.x, z: p.z };
    }
    return null;
  }

  toScreen(v) {
    const rect = this.dom.getBoundingClientRect();
    const p = v.clone().project(this.camera);
    return { x: rect.left + (p.x + 1) / 2 * rect.width, y: rect.top + (1 - p.y) / 2 * rect.height, behind: p.z > 1 };
  }

  // Banners are easiest to hit when zoomed out; soldiers when zoomed in. With a wall under
  // the cursor, only a banner counts: the men behind it are out of reach of the click.
  regAt(x, y, bannersOnly = false) {
    let best = null, bd = 22 * 22;
    // Only what can be seen: a hidden enemy's banner isn't drawn, so it can't be clicked.
    for (const r of this.battle.regs) {
      if (r.gone || r.unseen) continue;
      const p = this.toScreen(this.view.bannerPos(r));
      if (p.behind) continue;
      const d = (p.x - x) ** 2 + (p.y - 14 - y) ** 2;
      if (d < bd) { bd = d; best = r; }
    }
    if (best || bannersOnly) return best;
    // A man as tall as a wall (a giant) is clicked anywhere on his body, not only at his feet.
    for (const r of this.battle.regs) {
      const m = r.T.tall && !r.unseen && !r.gone && r.soldiers[0];
      if (!m || !m.alive) continue;
      const feet = this.toScreen(new THREE.Vector3(m.x, m.y, m.z)), head = this.toScreen(new THREE.Vector3(m.x, m.y + r.T.tall, m.z));
      if (feet.behind || head.behind) continue;
      const dx = head.x - feet.x, dy = head.y - feet.y, t = Math.max(0, Math.min(1, ((x - feet.x) * dx + (y - feet.y) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(x - feet.x - dx * t, y - feet.y - dy * t) < Math.max(12, Math.hypot(dx, dy) * 0.25)) return r;
    }
    const g = this.groundAt(x, y);
    if (!g) return null;
    let near = null, nd = 3 * 3;
    for (const s of this.battle.soldiers) {
      if (!s.alive || s.gone || s.reg.unseen) continue;
      const d = (s.x - g.x) ** 2 + (s.z - g.z) ** 2;
      if (d < nd) { nd = d; near = s; }
    }
    return near && near.reg;
  }

  onScreen(v) {
    const p = this.toScreen(v), rect = this.dom.getBoundingClientRect();
    return !p.behind && p.x >= rect.left && p.x <= rect.right && p.y >= rect.top && p.y <= rect.bottom;
  }

  // Orders only ever go to the selection, so a place you may only watch selects nothing:
  // a vassal's village (campaign.js marks the page readonly while you look round one).
  get watchOnly() { return this.hooks.watchOnly ? this.hooks.watchOnly() : document.body.classList.contains('readonly'); }
  setSelection(regs, add = false) {
    if (!add) this.selection.clear();
    if (this.watchOnly) regs = [];
    for (const r of regs) if (r.side === 0 && !r.gone) this.selection.add(r);
    if (!this.selection.size) askOrder(null);
    this.hooks.selectionChanged(this.selection);
  }

  // ---- mouse ----

  // Optional hooks for maps with buildings: place(ground) while placing,
  // cancelPlacement(), hover(ground), pickVillager(ground, eye), clearVillager(), pickBuilding(ground).
  onDown(e) {
    if (e.button === 2 && this.hooks.cancelPlacement?.()) { this.hooks.toastOff?.(); this.drag = null; return; }
    // A spell waiting for its aim: a left click casts, a right click only puts it away.
    if (askedCast() && this.selection.size) {
      if (e.button === 2) { askOrder(null); this.drag = null; return; }
      if (e.button === 0 && !e.altKey) { this.drag = { kind: 'cast', x: e.clientX, y: e.clientY, moved: false }; return; }
    }
    // Alt (Option) and drag turns the view, for a pointer with no middle button.
    if (e.button === 0 && e.altKey) { e.preventDefault(); this.drag = { kind: 'rotate', x: e.clientX, y: e.clientY, yaw: this.cam.yaw }; return; }
    if (e.button === 0 && askedOrder() && this.selection.size) { this.drag = { kind: 'order', ask: askedOrder(), x: e.clientX, y: e.clientY, start: this.groundAt(e.clientX, e.clientY), moved: false }; return; }
    if (e.button === 2) askOrder(null);
    if (e.button === 0 && this.hooks.dragPlacing?.()) { this.drag = { kind: 'place', x: e.clientX, y: e.clientY, start: this.groundAt(e.clientX, e.clientY), moved: false }; return; }
    if (e.button === 0) this.drag = { kind: 'select', x: e.clientX, y: e.clientY, moved: false };
    if (e.button === 2) this.drag = { kind: 'order', x: e.clientX, y: e.clientY, start: this.groundAt(e.clientX, e.clientY), moved: false };
    if (e.button === 1) { e.preventDefault(); this.drag = { kind: 'rotate', x: e.clientX, y: e.clientY, yaw: this.cam.yaw }; }
  }

  onMove(e) {
    this.mouse = { x: e.clientX, y: e.clientY, in: true, onField: e.target === this.dom };
    const d = this.drag;
    if (!d && e.target === this.dom) this.hooks.hover?.(this.groundAt(e.clientX, e.clientY));
    if (!d) {
      const hover = e.target === this.dom ? this.regAt(e.clientX, e.clientY) : null;
      this.dom.style.cursor = askedOrder() || askedCast() || hover && hover.side === 1 && this.selection.size ? 'crosshair' : hover && hover.side === 0 ? 'pointer' : 'default';
      return;
    }
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) d.moved = true;
    if (d.kind === 'place') this.hooks.dragMove?.(d.start, this.groundAt(e.clientX, e.clientY));
    if (d.kind === 'rotate') this.cam.yaw = d.yaw - (e.clientX - d.x) * 0.006;
    if (d.kind === 'select' && d.moved) {
      const b = this.boxEl.style;
      b.display = 'block';
      b.left = Math.min(d.x, e.clientX) + 'px'; b.top = Math.min(d.y, e.clientY) + 'px';
      b.width = Math.abs(e.clientX - d.x) + 'px'; b.height = Math.abs(e.clientY - d.y) + 'px';
    }
    if (d.kind === 'order' && d.moved && d.start && this.selection.size) {
      const g = this.groundAt(e.clientX, e.clientY);
      if (g) {
        const line = this.lineOrder(d.start, g);
        this.view.preview = line ? this.battle.plannedSlots([...this.selection], ...line) : [];
      }
    }
  }

  // A right drag from A to B draws the front. Dragging left to right on screen faces away from the camera;
  // dragging right to left turns the line to face you.
  lineOrder(a, b) {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 4) return null;
    const angle = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2;
    return [(a.x + b.x) / 2, (a.z + b.z) / 2, angle, len];
  }

  onUp(e) {
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    if (d.kind === 'cast') { this.mouse = { x: e.clientX, y: e.clientY, in: true }; this.castClick(e); return; }
    if (d.kind === 'place') { this.hooks.dragEnd?.(d.start, this.groundAt(e.clientX, e.clientY), e); return; }
    if (d.kind === 'select') {
      this.boxEl.style.display = 'none';
      if (d.moved) {
        const x0 = Math.min(d.x, e.clientX), x1 = Math.max(d.x, e.clientX);
        const y0 = Math.min(d.y, e.clientY), y1 = Math.max(d.y, e.clientY);
        // A regiment is caught if its banner or any of its men are inside the box, not only
        // its middle: a long line needs only part of it boxed.
        const inBox = v => { const p = this.toScreen(v); return !p.behind && p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1; };
        const v = new THREE.Vector3();
        const inside = this.battle.regs.filter(r => {
          if (r.side !== 0 || r.gone) return false;
          if (inBox(this.view.bannerPos(r)) || inBox(v.set(r.cx, this.heightAt(r.cx, r.cz), r.cz))) return true;
          return r.soldiers.some(s => s.alive && !s.gone && inBox(v.set(s.x, s.y ?? this.heightAt(s.x, s.z), s.z)));
        });
        this.setSelection(inside, adding(e));
      } else {
        if (this.hooks.place?.(this.groundAt(e.clientX, e.clientY), e)) return;
        const r = this.regAt(e.clientX, e.clientY);
        if (!r && this.hooks.pickVillager?.(this.groundAt(e.clientX, e.clientY), this.camera.position)) { this.setSelection([]); return; }
        if (!r && this.hooks.pickBuilding?.(this.groundAt(e.clientX, e.clientY))) { this.setSelection([]); return; }
        // A second click on the same regiment straight after: all of its kind in view.
        const now = performance.now(), again = r && r === this.lastClick?.r && now - this.lastClick.t < 350;
        this.lastClick = { r, t: now };
        if (again && r.side === 0) { this.setSelection(this.battle.regs.filter(o => o.side === 0 && !o.gone && o.T.key === r.T.key && !this.toScreen(this.view.bannerPos(o)).behind && this.onScreen(this.view.bannerPos(o))), adding(e)); return; }
        if (r && r.side === 0 && adding(e) && this.selection.has(r)) { this.selection.delete(r); this.hooks.selectionChanged(this.selection); }
        else this.setSelection(r && r.side === 0 ? [r] : [], adding(e));
      }
    }
    if (d.kind === 'order') {
      this.view.preview = [];
      const sel = [...this.selection];
      if (!sel.length) return;
      // From the Attack button: only an enemy will do, and the button stays pressed until one is clicked.
      if (d.ask === 'attack') {
        const hit = this.structAt(e.clientX, e.clientY), foe = this.regAt(e.clientX, e.clientY, !!hit);
        if (!(foe && foe.side === 1) && !(hit && hit.struct.side !== 0)) { this.battle.event(0, 'Click an enemy regiment or wall to attack it (Esc cancels).'); return; }
      }
      if (d.ask) askOrder(null);
      this.orders = (this.orders || 0) + 1;
      // A second right-click on the same spot straight after: the same order, at a run.
      const now = performance.now(), last = this.lastOrder;
      this.lastOrder = { t: now, x: e.clientX, y: e.clientY };
      if (!d.moved && last && now - last.t < 350 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30) { this.battle.hurry(sel); this.lastOrder = null; return; }
      const end = this.groundAt(e.clientX, e.clientY);
      if (d.moved && d.start && end) {
        const line = this.lineOrder(d.start, end);
        if (line) { this.battle.orderMove(sel, ...line); this.battle.placeMages?.(sel); this.view.fx?.ordered('move', sel); return; }
      }
      // Ladders, rams and engines go for an enemy wall even with its defenders standing on it.
      const hit = !d.moved && this.structAt(e.clientX, e.clientY);
      // (the Move button goes to the ground even with an enemy standing there)
      const target = d.ask === 'move' || (hit && hit.struct.side !== 0 && sel.every(r => r.T.engine)) ? null : this.regAt(e.clientX, e.clientY, !!hit);
      if (target && target.side === 1) { this.battle.orderPlayerAttack(sel, target); this.view.fx?.ordered('attack', sel, target); return; }
      // A hero on his own, ordered onto one of your regiments, joins it.
      if (target && target.side === 0 && !target.T.lone && d.ask !== 'move' && sel.every(r => r.T.hero)) { this.battle.orderJoin(sel, target); this.view.fx?.ordered('move', sel); return; }
      // Onto your own wall, or against the enemy's.
      const mining = document.body.classList.contains('mining');
      document.body.classList.remove('mining');
      if (hit && mining && hit.struct.side !== 0) { this.battle.orderMine(sel, hit.struct); return; }
      if (hit && !(d.ask === 'move' && hit.struct.side !== 0)) {
        this.view.fx?.ordered('wall', sel, hit);
        if (hit.struct.side === 0) this.battle.orderMan(sel, hit.struct, hit.x, hit.z);
        else this.battle.orderAttackWall(sel, hit.struct, hit.x, hit.z);
        return;
      }
      if (!end) return;
      // A plain click keeps the current frontages and faces along the direction of travel.
      const cx = sel.reduce((n, r) => n + r.cx, 0) / sel.length, cz = sel.reduce((n, r) => n + r.cz, 0) / sel.length;
      const far = Math.hypot(end.x - cx, end.z - cz) > 6;
      const angle = far ? Math.atan2(end.x - cx, end.z - cz) : sel[0].angle;
      this.battle.orderMove(sel, end.x, end.z, angle);
      this.battle.placeMages?.(sel);
      this.view.fx?.ordered('move', sel);   // fx: a marker and a path where they go
    }
  }
}
