// The world map camera and mouse: click an army or place to select it, right-click
// a place to send the selected army there, double-click one of your villages to enter.
import { WORLD_HALF } from './worldview.js';
import { wheelMeaning, zoomStep, swipePan } from '../ui/wheel.js';

export class WorldControls {
  constructor(camera, dom, view, hooks) {
    Object.assign(this, { camera, dom, view, hooks });
    this.enabled = false;
    this.keys = new Set();
    this.cam = { x: 0, z: 260, dist: 520, yaw: 0 };
    this.drag = null;
    const on = fn => e => { if (this.enabled) fn(e); };
    dom.addEventListener('mousedown', on(e => this.onDown(e)));
    addEventListener('mousemove', on(e => this.onMove(e)));
    addEventListener('mouseup', on(e => this.onUp(e)));
    dom.addEventListener('dblclick', on(e => this.onDouble(e)));
    dom.addEventListener('wheel', on(e => this.onWheel(e)), { passive: false });
    addEventListener('keydown', on(e => this.onKey(e, true)));
    addEventListener('keyup', on(e => this.onKey(e, false)));
    addEventListener('blur', () => this.keys.clear());
  }

  update(dt) {
    const c = this.cam, k = this.keys, pan = c.dist * 0.9 * dt;
    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw);
    if (k.has('w') || k.has('arrowup')) { c.x += fx * pan; c.z += fz * pan; }
    if (k.has('s') || k.has('arrowdown')) { c.x -= fx * pan; c.z -= fz * pan; }
    if (k.has('a') || k.has('arrowleft')) { c.x -= rx * pan; c.z -= rz * pan; }
    if (k.has('d') || k.has('arrowright')) { c.x += rx * pan; c.z += rz * pan; }
    if (k.has('q')) c.yaw += dt * 1.6;
    if (k.has('e')) c.yaw -= dt * 1.6;
    const H = this.view.half || WORLD_HALF;
    c.x = Math.max(-H, Math.min(H, c.x));
    c.z = Math.max(-H, Math.min(H, c.z));
    const t = Math.min(1, (c.dist - 80) / (1100 - 80));
    const pitch = 0.5 + t * 0.6;
    const h = this.view.heightAt, ty = h(c.x, c.z), cp = Math.cos(pitch) * c.dist;
    this.camera.position.set(c.x + Math.sin(c.yaw) * cp, ty + Math.sin(pitch) * c.dist, c.z + Math.cos(c.yaw) * cp);
    const ground = h(this.camera.position.x, this.camera.position.z) + 5;
    if (this.camera.position.y < ground) this.camera.position.y = ground;
    this.camera.lookAt(c.x, ty, c.z);
  }

  lookAt(p) { this.cam.x = p.x; this.cam.z = p.z + 60; }

  // Both of two places in the part of the screen right of `left` (a sheet lies over the rest): drawn back far enough
  // for them to fit, and set over so their middle is the middle of that part, `down` pixels low of the screen's middle
  // (a card lies over the top of it).
  frame(a, b, left, down = 0) {
    const free = Math.max(240, innerWidth - left), half = Math.tan((this.camera.fov || 45) * Math.PI / 360);
    const apart = Math.hypot(b.x - a.x, b.z - a.z);
    this.cam.dist = Math.max(this.cam.dist, Math.min(1100, apart * innerHeight / (2 * half * free * 0.7)));
    const per = 2 * this.cam.dist * half / innerHeight, over = (left + free / 2 - innerWidth / 2) * per, up = down * per;
    this.cam.x = (a.x + b.x) / 2 - Math.cos(this.cam.yaw) * over - Math.sin(this.cam.yaw) * up;
    this.cam.z = (a.z + b.z) / 2 + Math.sin(this.cam.yaw) * over - Math.cos(this.cam.yaw) * up;
  }

  local(e) { const r = this.dom.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

  onWheel(e) {
    e.preventDefault();
    const kind = wheelMeaning(e);
    if (kind === 'pan') { swipePan(this.cam, e, this.cam.dist / 700); return; }
    this.cam.dist = Math.max(80, Math.min(1500, this.cam.dist * zoomStep(e, kind)));
  }

  onKey(e, down) {
    const key = e.key.toLowerCase();
    if (down) this.keys.add(key); else this.keys.delete(key);
    if (!down) return;
    // A toolbar button keeps focus after a click, and the browser would press it again on Space's
    // key-up, undoing the pause: drop the focus first.
    if (key === ' ') { e.preventDefault(); if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur(); this.hooks.togglePause(); }
    if (key === 'escape') { if (this.hooks.hasSelection?.()) e.escUsed = true; this.hooks.select(null); }
    if (['1', '2', '3'].includes(key)) this.hooks.setSpeed([1, 2, 4][+key - 1]);
  }

  orderHit(e, hit) {
    const at = this.local(e);
    hit ||= this.view.pick(...at);
    if (hit?.kind === 'army' && this.hooks.canIntercept?.(hit.it)) return hit;
    return hit?.kind === 'place' ? hit : this.view.pick(...at, 'place');
  }

  onDown(e) {
    // Left drag pans the map, middle drag turns it; a click without moving selects.
    if (e.button === 0) this.drag = { kind: 'pan', x: e.clientX, y: e.clientY, cx: this.cam.x, cz: this.cam.z, moved: false };
    // (Alt or Option with the left button turns too, for a trackpad)
    if (e.button === 1 || (e.button === 0 && e.altKey)) { e.preventDefault(); this.drag = { kind: 'rotate', x: e.clientX, yaw: this.cam.yaw, moved: true, held: e.button === 1 ? 4 : 1 }; }
    if (e.button === 2) {
      const hit = this.orderHit(e);
      if (hit) this.hooks.order(hit.it);
    }
  }

  onMove(e) {
    const d = this.drag;
    if (d) this.view.hovered = null;
    if (!d) {
      const hit = e.target === this.dom ? this.view.pick(...this.local(e)) : null;
      this.dom.style.cursor = hit ? 'pointer' : 'default';
      this.view.hovered = hit && (hit.kind === 'place' || hit.kind === 'army') ? hit.it : null;
      // What a right-click here would do (ui/orderhint.js), said before it is done.
      const at = hit ? this.orderHit(e, hit) : null;
      this.hooks.hint?.(at ? at.it : null, e.clientX, e.clientY);
      return;
    }
    // The button came up somewhere that swallowed the mouseup (a panel): the drag is over.
    if (!(e.buttons & (d.kind === 'pan' ? 1 : d.held))) { this.drag = null; return; }
    if (d.kind === 'rotate') { this.cam.yaw = d.yaw - (e.clientX - d.x) * 0.006; return; }
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.hypot(dx, dy) > 5) d.moved = true;
    if (!d.moved) return;
    const k = this.cam.dist / 700, c = this.cam;
    const rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw), fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
    c.x = d.cx - (rx * dx - fx * dy) * k;
    c.z = d.cz - (rz * dx - fz * dy) * k;
  }

  onUp(e) {
    const d = this.drag;
    this.drag = null;
    if (!d || d.moved || e.button !== 0) return;
    const hit = this.view.pick(...this.local(e));
    this.hooks.select(hit ? hit.it : null);
  }

  onDouble(e) {
    const hit = this.view.pick(...this.local(e));
    if (hit && hit.kind === 'place') this.hooks.enter(hit.it);
  }
}
