// Draws the world map: hills and woods, the roads, a small keep and houses for each
// place with its owner's flag, armies as little marching columns, and name labels.
import { eyesOn } from './pounce.js';
import { trialLine } from './trial.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeHeight, drawGround, plantTrees, drawTrees } from '../terrain.js';
import { part, box, keepModel, heartModel, keepTop, keepLevelOf, poleFor, castleModel, fortModel, houseModel, campModel, SKIN, WOOD, soldierClip } from '../view.js';
import { deposit } from '../townview.js';
import {chosenLayout} from '../work-yards.js';
import { animGeometry, animMaterial, animDepthMaterial, setClip, clipOf, gaitFor } from '../anim.js';
import { unitModel, soldierLook, buildingModel, HOUSE_STYLES } from '../models.js';
import { ownerOf, FACTIONS, NEUTRAL, headcount } from './world.js';
import { layoutOf, walledPlace, wallMaterial, worked } from './places.js';
import { KINDS, REALM_RADIUS } from './realm.js';
import { ico } from '../icons.js';
import { TYPES, vetRank } from '../battle.js';
import { fieldSurface } from '../muster-kits.js';
import { fieldIssue, fieldModel, personalSlot } from '../field-issue.js';
import { GOODS } from '../economy.js';
import { fxFor } from '../fx.js';
import { waveHosts } from './north.js';
import { lamps, snowy, torchPools, SEASON } from '../look.js';
import { kingHost, kingOf } from './outlaws.js';
import { personOf } from './people.js';
import { magesIn, mageCount, marchingMages, lookOf as mageLook } from './mages.js';
const WINTER_WASH = new THREE.Color(0.78, 0.77, 0.76);

// The map's half-width follows world.half, which grows when the north opens in Part 2.
export const WORLD_HALF = REALM_RADIUS + 140;

const nearSegment = (x, z, a, b) => {
  const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L));
  return Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
};

// A found hideout's marker, with its rough strength.
const hideoutLabel = (p, men) => `<b style="color:#d9a679">${ico('camp')} ${p.name}</b><small class="outlaw">${p.lair ? "the outlaw king's lair" : 'an outlaw hideout'}, ${men > 0 ? `about ${rough(men)} men` : 'empty'}</small>`;

// An army on the map: its own troops in small blocks under a banner, about one figure for every ten men (at
// least one per unit, at most 48 in all). Foot stand in front, bowmen behind them, horse on the right flank,
// dogs ahead and engines in the rear. Gear keeps its colours; cloth takes the side's.
// A starving army is ragged: men missing from the ranks, the rest straggling, the banner dipped.
const FIGURES = 48;
const roleOf = T => !T ? 1 : T.engine ? 4 : T.key === 'wardog' ? 0 : T.mounted ? 3 : T.range && !T.javelin ? 2 : 1;
// a unit's look in the armour and shields it carries (models.js unitLook), else the nearest kind's
const lookOf = (key, gear) => soldierLook(key, gear) || unitModel('spear');
// a count as you would guess it from a hillside
const rough = n => n < 100 ? Math.max(10, Math.round(n / 10) * 10) : Math.round(n / 50) * 50;
const armySig = units => units.filter(u => u.count > 0).map(u => `${u.dye || ''}${u.key}${u.donor || ''}${u.pid || ''}${vetRank(u.xp) === 3 ? '/veteran' : ''}${u.armour ? '/' + u.armour : ''}${u.shield === false ? '/bare' : ''}:${Math.ceil(u.count / 10)}`).join(',');
function armyModel(units, ragged = false, north = false) {
  if (!unitModel('spear')) return null;
  const live = units.filter(u => u.count > 0 && !TYPES[u.key]?.giant), men = live.reduce((n, u) => n + u.count, 0) || 1;
  const giants = units.some(u => u.count > 0 && TYPES[u.key]?.giant) ? lookOf('giant') : null;
  const per = Math.max(10, men / FIGURES);
  const groups = live.map(u => ({ key: u.key, dye:u.dye, xp:u.xp, donor:u.donor, pid:u.pid, female:u.female, gear: { armour: u.armour ?? undefined, shield: u.shield ?? undefined }, T: TYPES[u.key], n: Math.max(1, Math.round(u.count / per)) }))
    .sort((a, b) => roleOf(a.T) - roleOf(b.T));
  const gear = [], cloth = [], plain = g => { const o = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(o.attributes)) if (!['position', 'normal', 'color'].includes(a)) o.deleteAttribute(a); return o; };
  let seed = 5, footZ = 0, horseZ = 0, footW = 0;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // the men are drawn as figures (WorldView.figures), so they can march in their clips
  const figures = new Map();
  let T = null;
  const place = (m, x, z, turn = 0, dye = null) => {
    if (!figures.has(m)) figures.set(m, { look: m, T, at: [] });
    figures.get(m).at.push({ x, z, turn, dye });
  };
  // a block of figures, its front rank at z, centred on x0; returns its depth
  const block = (group, x0, z, dx, dz, files) => {
    const { key, gear, n } = group;
    T = group.T;

    let i = 0;
    for (; i < n; i++) {
      const f = i % files, r = Math.floor(i / files), row = Math.min(files, n - r * files);
      if (ragged && i % 3 === 1) continue;
      const jx = ragged ? (rand() - 0.5) * 1.2 : 0, jz = ragged ? rand() * 1.8 : 0;
      const model = fieldModel(fieldIssue(key, gear.armour, gear.shield, group.pid ? personalSlot(group.pid) : i, {xp:group.xp, north, donor:group.donor, female:group.female})) || lookOf(key,gear);
      place(model, x0 + (f - (row - 1) / 2) * dx + jx, z - r * dz - jz, ragged ? (rand() - 0.5) * 0.9 : 0, group.dye);
    }
    return Math.ceil(n / files) * dz;
  };
  const foot = groups.filter(g => roleOf(g.T) === 1 || roleOf(g.T) === 2);
  for (const g of foot) footW = Math.max(footW, Math.min(6, g.n) * 1.5);
  footW = Math.max(footW, 4.5);
  for (const g of foot) footZ -= block(g, 0, footZ, 1.5, 1.6, 6) + 0.8;
  const horseX = footW / 2 + 3;
  for (const g of groups.filter(g => roleOf(g.T) === 3)) horseZ -= block(g, horseX, horseZ, 2.4, 3.4, 3) + 1;
  for (const g of groups.filter(g => roleOf(g.T) === 0)) block(g, 0, 2, 1.4, 1.4, 6);
  // engines are drawn from the buildings file, a little smaller than in battle
  let engineZ = Math.min(footZ, horseZ) - 4;
  for (const g of groups.filter(g => roleOf(g.T) === 4)) {
    const geo = buildingModel('siege.' + g.T.engine.kind);
    if (!geo) continue;
    const e = plain(geo.clone()).scale(0.45, 0.45, 0.45).translate(0, 0, engineZ);
    gear.push(e); engineZ -= 8;
  }
  const bx = -footW / 2 - 1.5;
  const pole = part(box(0.12, 5, 0.12), WOOD, { x: bx, y: 2.5, z: 1 });
  const banner = part(box(0.06, 1.4, 1.6), '#ffffff', { x: bx, y: 4.2, z: 0.2 });
  // dipped about the foot of the pole
  if (ragged) for (const g of [pole, banner]) g.translate(-bx, 0, -1).rotateZ(0.4).translate(bx, 0, 1);
  if (giants) { T = TYPES.giant; place(giants, bx - 3, -2); }
  return { gear: mergeGeometries([...gear, pole].map(plain)), cloth: mergeGeometries([...cloth, banner].map(plain)), figures: [...figures.values()], lordAt: [bx - (giants ? 8 : 4), 0, 3.5] };
}

// How many giants march with a host, shown when its label is hovered (specs/V3_6 rule 13).
function giantWords(a, know) {
  const n = know >= 3 ? a.units.reduce((t, u) => t + (TYPES[u.key]?.giant ? u.count : 0), 0) : 0;
  return n ? `<small class="giants">${n} frost giant${n > 1 ? 's' : ''}</small>` : '';
}

// A cairn where a field battle was fought (world.cairns): a low pile of grey stones round a leaning pole with
// a torn, faded pennant. One shape, turned and sized a little differently at each spot.
function cairnModel() {
  let seed = 3;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const stones = [];
  for (let i = 0; i < 9; i++) {
    const ring = i < 6, a = i / 6 * Math.PI * 2 + rand() * 0.4, r = ring ? 1.5 : 0.6 * rand();
    const size = ring ? 0.75 + rand() * 0.35 : 0.7 + rand() * 0.3, y = ring ? 0.45 : 1.1 + (i - 6) * 0.55;
    const tone = ['#8d8a82', '#9c988e', '#7c7a74', '#a8a398'][Math.floor(rand() * 4)];
    stones.push(part(new THREE.DodecahedronGeometry(size, 0).scale(1, 0.7, 1), tone, { x: Math.sin(a) * r, y, z: Math.cos(a) * r, rx: rand(), ry: rand() * 3, rz: rand() }));
  }
  stones.push(part(box(0.12, 4.4, 0.12), WOOD, { y: 3.1, rz: 0.12 }));
  // the pennant: a swallow-tailed strip, its end torn short
  const pen = new THREE.BufferGeometry();
  const front = [0, 0, 0, 1.9, -0.1, 0, 1.4, -0.35, 0, 0, 0, 0, 1.4, -0.35, 0, 1.7, -0.62, 0, 0, 0, 0, 1.7, -0.62, 0, 0, -0.7, 0];
  const back = [];   // the same cloth facing the other way, so it isn't dark from behind
  for (let i = 0; i < front.length; i += 9) back.push(...front.slice(i, i + 3), ...front.slice(i + 6, i + 9), ...front.slice(i + 3, i + 6));
  pen.setAttribute('position', new THREE.Float32BufferAttribute([...front, ...back], 3));
  pen.computeVertexNormals();
  stones.push(part(pen, '#b9a68a', { x: -0.3, y: 5.1, z: 0, ry: 0.4 }));
  const plain = g => { const o = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(o.attributes)) if (!['position', 'normal', 'color'].includes(a)) o.deleteAttribute(a); if (!o.attributes.normal) o.computeVertexNormals(); return o; };
  return mergeGeometries(stones.map(plain));
}

// A trade caravan's merchant cart or a supply run's loaded cart, with a carter walking ahead in the side's
// colour, and on a run carrying families, two of them walking behind.
function cartModel(kind, families) {
  const cart = buildingModel(kind), u = fieldModel(fieldIssue('villager','none',false,0)) || unitModel('villager');
  if (!cart) return null;
  const plain = g => { const o = g.index ? g.toNonIndexed() : g.clone(); for (const a of Object.keys(o.attributes)) if (!['position', 'normal', 'color'].includes(a)) o.deleteAttribute(a); if (!o.attributes.normal) o.computeVertexNormals(); return o; };
  const gear = [plain(cart)], cloth = [];
  cart.computeBoundingBox();
  const b = cart.boundingBox, walkers = [[1.2, b.max.z + 1.2]];
  if (families) walkers.push([-0.6, b.min.z - 1.3], [0.7, b.min.z - 2.4]);
  // (the carter and the walkers are figures, WorldView.figures, so they walk in their clips)
  const figures = u ? walkers.map(([x,z],i) => ({
    look: fieldModel(fieldIssue('villager','none',false,i)) || u, T:null, at:[{x,z,turn:0}]
  })) : [];
  if (!cloth.length) cloth.push(new THREE.BufferGeometry());
  return { gear: mergeGeometries(gear), cloth: mergeGeometries(cloth), figures };
}

// A supply wagon: the cart under a canvas tilt in its side's colour, with a carter walking ahead.
function wagonModel() {
  const cart = buildingModel('wagon'), u = fieldModel(fieldIssue('villager','none',false,0)) || unitModel('villager');
  if (!cart) return null;
  const plain = g => { const o = g.index ? g.toNonIndexed() : g.clone(); for (const a of Object.keys(o.attributes)) if (!['position', 'normal', 'color'].includes(a)) o.deleteAttribute(a); if (!o.attributes.normal) o.computeVertexNormals(); return o; };
  // the pack's cart carries a market awning on posts: keep the bed and wheels, and cover it with a canvas tilt
  const full = plain(cart);
  full.computeBoundingBox();
  const b = full.boundingBox, bed = b.min.y + (b.max.y - b.min.y) * 0.52;
  const P = full.attributes.position, keep = [];
  for (let i = 0; i < P.count; i += 3) if (Math.max(P.getY(i), P.getY(i + 1), P.getY(i + 2)) < bed) keep.push(i, i + 1, i + 2);
  const bedGeo = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const A = full.attributes[name], out = new Float32Array(keep.length * 3);
    keep.forEach((v, k) => { out[k * 3] = A.getX(v); out[k * 3 + 1] = A.getY(v); out[k * 3 + 2] = A.getZ(v); });
    bedGeo.setAttribute(name, new THREE.BufferAttribute(out, 3));
  }
  const w = b.max.x - b.min.x, len = b.max.z - b.min.z, r = Math.min(w, len) * 0.48;
  const tilt = new THREE.CylinderGeometry(r, r, Math.max(w, len) * 0.6, 10, 1, true, 0, Math.PI);
  tilt.rotateZ(Math.PI / 2);   // lying along x, the open half underneath
  if (len >= w) tilt.rotateY(Math.PI / 2);
  tilt.translate((b.min.x + b.max.x) / 2, bed - 0.1, (b.min.z + b.max.z) / 2 - (len >= w ? len * 0.12 : 0));
  const white = c => { const n = c.attributes.position.count; c.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(1), 3)); return c; };
  const gear = [bedGeo], cloth = [white(plain(tilt))];
  const figures = u ? [{ look: u, T: null, at: [{ x: 1.2, z: b.max.z + 1.2, turn: 0 }] }] : [];
  return { gear: mergeGeometries(gear), cloth: mergeGeometries(cloth), figures };
}

// An army's road ahead (WorldView.drawRoutes): a flat dashed band `width` wide through `pts`, sampled every few
// metres and lifted just clear of the ground so it lies over the hills between the corners.
const routeMaterial = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 });
const ROUTE_END = new THREE.RingGeometry(0.7, 1, 24).rotateX(-Math.PI / 2);
function layRoute(geo, pts, width, heightAt) {
  const P = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2));
    for (let k = 0; k < n; k++) P.push({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n });
  }
  P.push(pts[pts.length - 1]);
  const pos = new Float32Array(P.length * 6), idx = [], dash = width * 3.5;
  let along = 0;
  P.forEach((p, i) => {
    if (i) along += Math.hypot(p.x - P[i - 1].x, p.z - P[i - 1].z);
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const nx = -(b.z - a.z) / len * width / 2, nz = (b.x - a.x) / len * width / 2;
    pos.set([p.x + nx, heightAt(p.x + nx, p.z + nz) + 1.2, p.z + nz, p.x - nx, heightAt(p.x - nx, p.z - nz) + 1.2, p.z - nz], i * 6);
    if (i && (along / dash) % 1 < 0.6) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  });
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
}

// A column of marching men, coloured per side by tinting the white cloth (used when the baked models are missing).
function columnModel() {
  const parts = [];
  for (let r = 0; r < 3; r++) {
    for (let f = -1; f <= 1; f++) {
      const x = f * 2.2, z = -r * 2.6;
      parts.push(part(box(1.3, 2.2, 0.9), '#ffffff', { x, y: 1.1, z }));
      parts.push(part(box(0.7, 0.7, 0.7), SKIN, { x, y: 2.6, z }));
      parts.push(part(box(0.15, 4.2, 0.15), WOOD, { x: x + 0.8, y: 2.1, z }));
    }
  }
  parts.push(part(box(0.25, 8, 0.25), WOOD, { y: 4, z: 1.6 }));
  return mergeGeometries(parts);
}

export class WorldView {
  constructor(stage, world) {
    this.world = world;
    this.scene = stage.newScene({ fog: [1300, 3000] });
    this.heightAt = makeHeight(world.seed, world.pois.filter(p => !p.hideout).map(p => ({ x: p.x, z: p.z })));
    const h = this.heightAt;
    this.half = world.half || WORLD_HALF;
    const EXTENT = this.half + 140;       // woods reach this far
    const GROUND = this.half * 2.2;       // the ground runs on past them so the edge never shows
    drawGround(this.scene, h, world.seed, { extent: GROUND, seg: Math.round(320 * Math.min(1.6, this.half / WORLD_HALF)) });
    const wall = world.wall?.points || [], wr = wall.map(q => Math.hypot(q.x, q.z));
    const wallMin = Math.min(...wr) - 40, wallMax = Math.max(...wr) + 40;
    const nearWall = (x, z) => { const r = Math.hypot(x, z); if (!(r > wallMin && r < wallMax)) return false; for (let i = 1; i < wall.length; i++) if (nearSegment(x, z, wall[i - 1], wall[i]) < 26) return true; return false; };
    const trees = plantTrees(world.seed, (x, z) => world.pois.some(p => !p.hideout && Math.hypot(x - p.x, z - p.z) < (p.kind === 'crown' ? 175 : 80))
      || world.roads.some(r => nearSegment(x, z, r.a, r.b) < 12) || nearWall(x, z), 0.52, Math.round(6500 * (EXTENT / (WORLD_HALF + 140)) ** 2), EXTENT);
    for (const t of trees.spots) { t.k *= 1.8; t.tall *= 1.8; }
    this.trees = trees;
    const woods = drawTrees(this.scene, h, trees);
    for (const r of world.roads) this.scene.add(this.road(r.a, r.b));

    this.mat = snowy(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));   // (snow on the roofs in winter; the figures' own copies take none)
    this.drawOldWall();
    this.places = new Map();
    for (const p of world.pois) this.addPlace(p);
    this.fog = this.makeFog();
    this.fogTrees(woods);
    // By night, small fires and their light on the ground in every place you have seen (look.js).
    this.lights = lamps(this.scene, '#ffa04a', { room: 1 });
    this.lightPools = torchPools(this.scene, h, '#b06a34', { lift: 1.3 });
    this.lightsDirty = true;

    this.columnGeo = columnModel();
    this.armyGeo = new Map();   // each army's figure, by its troops and whether it is ragged
    this.wagonGeo = wagonModel();
    this.cartGeo = { trade: cartModel('wagon.trade'), run: cartModel('wagon.run'), runFamilies: cartModel('wagon.run', true) };
    this.cairnGeo = cairnModel();
    this.cairns = new Map();   // world.cairns entry → { mesh, label }
    this.armies = new Map();
    this.ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(
      Array.from({ length: 48 }, (_, i) => new THREE.Vector3(Math.sin(i / 48 * Math.PI * 2), 0, Math.cos(i / 48 * Math.PI * 2)))),
      new THREE.LineBasicMaterial({ color: '#ffd970', depthTest: false, transparent: true }));
    this.ring.renderOrder = 5;
    this.ring.visible = false;
    this.scene.add(this.ring);
    // What the pointer rests on (set by worldcontrols): a paler ring under it and a lit label.
    this.hovered = null;
    this.hoverRing = new THREE.LineLoop(this.ring.geometry, new THREE.LineBasicMaterial({ color: '#fff4cc', depthTest: false, transparent: true, opacity: 0.8 }));
    this.hoverRing.renderOrder = 4;
    this.hoverRing.visible = false;
    this.scene.add(this.hoverRing);
    // Where armies are heading (route()): your own marching armies always, any other only while selected.
    this.routes = new Map();   // army → { band, end }
    this.lit = [];             // [from, to] places whose road is lit: who would come to the muster open over the map
    this.litBands = [];
    this.routeMat = { own: routeMaterial(FACTIONS[0].color, 0.75), chosen: routeMaterial('#ffd970', 0.9), north: routeMaterial('#e8483c', 0.8) };

    this.labelsEl = document.getElementById('world-labels');
    this.labelsEl.innerHTML = '';
  }

  // A dirt track laid over the hills.
  road(a, b) {
    const len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(len / 6);
    const sx = (b.z - a.z) / len, sz = -(b.x - a.x) / len, w = 3.5;
    const pos = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      for (const s of [-1, 1]) {
        const px = x + sx * w * s, pz = z + sz * w * s;
        pos.push(px, this.heightAt(px, pz) + 0.35, pz);
      }
    }
    const idx = [];
    for (let i = 0; i < n; i++) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: '#8a7552', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.receiveShadow = true;
    return m;
  }

  // A paved road: setts in a running bond of greys, laid over the hills, between kerbs of darker stone.
  stoneRoad(a, b) {
    const len = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
    const sx = dz, sz = -dx, W = 3, LANES = 5, ROW = 1.1, KERB = 0.55;
    let seed = Math.round(a.x * 7 + a.z * 13 + b.x * 17 + b.z * 19) % 2147483646 + 1;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pos = [], col = [], c = new THREE.Color();
    const at = (t, s, up) => { const x = a.x + dx * t + sx * s, z = a.z + dz * t + sz * s; return [x, this.heightAt(x, z) + up, z]; };
    const quad = (p, q, r, s, colour) => {
      pos.push(...p, ...r, ...q, ...q, ...r, ...s);
      for (let i = 0; i < 6; i++) col.push(colour.r, colour.g, colour.b);
    };
    const rows = Math.ceil(len / ROW), lane = W * 2 / LANES;
    for (let i = 0; i < rows; i++) {
      const t0 = i * ROW, t1 = Math.min(len, t0 + ROW * 0.92);
      // every other row is shifted half a sett, so the joints don't line up
      const cuts = [-W];
      for (let k = 1; k < LANES + (i % 2); k++) cuts.push(-W + lane * (k - (i % 2) * 0.5));
      cuts.push(W);
      for (let k = 0; k < cuts.length - 1; k++) {
        const s0 = cuts[k] + 0.06, s1 = cuts[k + 1] - 0.06;
        c.set('#8f8b83').offsetHSL(0.02 * (rand() - 0.5), 0.04 * (rand() - 0.5), 0.12 * (rand() - 0.5));
        quad(at(t0, s0, 0.4), at(t0, s1, 0.4), at(t1, s0, 0.4), at(t1, s1, 0.4), c);
      }
      // the mortar between them, a little lower and darker
      c.set('#5d5a54');
      quad(at(t0, -W, 0.33), at(t0, W, 0.33), at(t0 + ROW, -W, 0.33), at(t0 + ROW, W, 0.33), c);
    }
    // kerbs: long dressed stones, top and sides
    for (let t0 = 0; t0 < len; t0 += 2.4) {
      const t1 = Math.min(len, t0 + 2.3);
      for (const side of [-1, 1]) {
        const i0 = side * W, o0 = side * (W + KERB);
        c.set('#77736b').offsetHSL(0, 0, 0.08 * (rand() - 0.5));
        const [p, q, r, s] = side < 0 ? [at(t0, o0, 0.75), at(t0, i0, 0.75), at(t1, o0, 0.75), at(t1, i0, 0.75)] : [at(t0, i0, 0.75), at(t0, o0, 0.75), at(t1, i0, 0.75), at(t1, o0, 0.75)];
        quad(p, q, r, s, c);
        c.multiplyScalar(0.8);
        const lo = (t, sv) => at(t, sv, 0.2);
        if (side < 0) { quad(lo(t0, o0), at(t0, o0, 0.75), lo(t1, o0), at(t1, o0, 0.75), c); quad(at(t0, i0, 0.75), lo(t0, i0), at(t1, i0, 0.75), lo(t1, i0), c); }
        else { quad(at(t0, o0, 0.75), lo(t0, o0), at(t1, o0, 0.75), lo(t1, o0), c); quad(lo(t0, i0), at(t0, i0, 0.75), lo(t1, i0), at(t1, i0, 0.75), c); }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.receiveShadow = true;
    return m;
  }

  label(cls) {
    const el = document.createElement('div');
    el.className = `wlabel ${cls}`;
    this.labelsEl.append(el);
    return el;
  }

  // Screen positions of everything clickable, refreshed each frame for picking.
  // An army's (or a cart's) men as instanced figures on `mesh`, one mesh pair per look, the cloth in `colour`. A baked
  // figure marches in its clips (anim.js), in the light version: the map is seen from afar.
  figures(mesh, groups, colour) {
    const d = new THREE.Object3D();
    return groups.map(({ look, T, at }) => {
      const anim = look.anim, n = at.length, material = look.fieldKit ? fieldSurface : this.mat;
      const make = geo => {
        const x = new THREE.InstancedMesh(anim ? animGeometry(geo, n) : geo, anim ? animMaterial(material, { light: true }) : material, n);
        if (anim) x.customDepthMaterial = animDepthMaterial(true);
        x.castShadow = true; x.frustumCulled = false;
        return x;
      };
      const f = { anim, T, gear: make(look.gearFar || look.gearLight), cloth: make(look.clothFar || look.clothLight), men: at.map(() => ({ reg: { T }, v: 0, alive: true })) };
      at.forEach((p, i) => {
        d.position.set(p.x, 0, p.z); d.rotation.set(0, p.turn, 0); d.updateMatrix();
        f.gear.setMatrixAt(i, d.matrix); f.cloth.setMatrixAt(i, d.matrix); f.cloth.setColorAt(i, p.dye ? new THREE.Color(p.dye) : colour);
      });
      mesh.add(f.gear, f.cloth);
      return f;
    });
  }
  // An army's figures: its men, and its lord's party if one rides with it.
  allFigures(o) { return [...(o.mesh.userData.figures || []), ...(o.mesh.userData.lord?.userData.figures || [])]; }
  // Each frame: the figures step at the pace the army really covers the map (scaled to the figures), so their
  // feet keep pace with it; at a halt they stand at ease. Soldiers in their battle clips (view.js soldierClip),
  // carters and families in a villager's walk.
  addPlace(p) {
    const g = new THREE.Group();
    g.position.set(p.x, this.heightAt(p.x, p.z) - 0.5, p.z);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(9, 5.5), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }));
    g.add(poleFor(flag, 9, 5.5));
    this.scene.add(g);
    const o = { group: g, flag, owner: undefined, label: null, look: null, parts: null };
    if (p.hideout) {
      o.tracks = p.links.map(q => this.road(p, q));
      for (const road of o.tracks) { road.visible = !!p.seen; this.scene.add(road); }
    }
    this.places.set(p, o);
    this.dress(p, o);
    // a hideout makes itself a clearing in the wood
    if (p.hideout) for (const t of this.trees?.spots || []) if (t.standing && Math.hypot(t.x - p.x, t.z - p.z) < 38) this.trees.fell(t);
  }

  // Hideouts spring up and are razed while the map stands (outlaws.js).
  syncPlaces() {
    for (const [p, o] of this.places) if (p.gone) {
      this.scene.remove(o.group);
      for (const road of o.tracks || []) { this.scene.remove(road); road.geometry.dispose(); road.material.dispose(); }
      o.label?.remove();
      this.places.delete(p);
      this.lightsDirty = true;
    }
    for (const p of this.world.pois) if (!this.places.has(p)) { this.addPlace(p); this.lightsDirty = true; }
  }

  march(o, a) {
    const figs = this.allFigures(o);
    if (!figs.length) return;
    // (real time: the figures keep pace with the army as it moves on screen, at any game speed)
    const now = performance.now() / 1000, dt = now - (o.animAt ?? now);
    if (dt > 1) { o.animAt = now; o.animX = a.x; o.animZ = a.z; return; }   // back from a hidden tab: start afresh
    if (dt > 0) {
      const moved = o.animX == null ? 0 : Math.hypot(a.x - o.animX, a.z - o.animZ) / dt / o.mesh.scale.x;
      if (moved < 40) o.animV = (o.animV ?? moved) + (moved - (o.animV ?? moved)) * Math.min(1, dt * 4);   // (not a jump)
    }
    o.animAt = now; o.animX = a.x; o.animZ = a.z;
    const v = o.animV > 0.3 ? o.animV : 0;
    this.parade ??= { time: 0, winner: null };
    this.parade.time = now;
    const out = {};
    for (const f of figs) {
      if (!f.anim) continue;
      f.men.forEach((s, i) => {
        s.v = v;
        let k = out;
        if (f.T) k = soldierClip(s, this.parade, f.anim, out);
        else {   // a carter: walk or run with the cart, else stand
          const g = v ? gaitFor(f.anim.rig, [f.anim.walk || 'Walk', 'Run'], v) : { name: f.anim.rest, rate: 1 };
          s.animT = (s.animT ?? i * 0.7) + dt * g.rate;
          out.c = clipOf(f.anim.rig, g.name); out.t = s.animT; out.hc = null; out.ht = 0;
        }
        for (const x of [f.gear, f.cloth]) { setClip(x.geometry, i, k.c, k.t); setClip(x.geometry, i, k.hc, k.ht, true); }
      });
      for (const x of [f.gear, f.cloth]) x.geometry.attributes.aAnim.needsUpdate = x.geometry.attributes.aAnimH.needsUpdate = true;
    }
  }

  drawOutriders(w, toScreen) {
    this.outriders ||= new Map();
    for (const h of w.houses) {
      const eye = h.ai?.eye, p = eye && w.byId[eye.at];
      const watching = p?.visible && p.owner === eye.on;
      let o = this.outriders.get(h.index);
      if (o && (!watching || o.place !== p)) {
        this.scene.remove(o.mesh);
        for (const f of this.allFigures(o)) for (const mesh of [f.gear, f.cloth]) {
          if (f.anim) mesh.geometry.dispose();
          mesh.dispose();
        }
        this.outriders.delete(h.index);
        o = null;
      }
      if (!watching) continue;
      if (!o) {
        const look = soldierLook('lightcav');
        if (!look) continue;
        const road = h.seat && w.route(p, h.seat).path[0] || p.links[0];
        const angle = road ? Math.atan2(road.x - p.x, road.z - p.z) : 0;
        const x = p.x + Math.sin(angle) * 46, z = p.z + Math.cos(angle) * 46;
        const mesh = new THREE.Group();
        mesh.position.set(x, this.heightAt(x, z), z);
        mesh.rotation.y = angle + Math.PI;
        mesh.scale.setScalar(2.6);
        mesh.userData.figures = this.figures(mesh, [{ look, T: TYPES.lightcav,
          at: [{ x: -1.4, z: 0, turn: -0.15 }, { x: 1.4, z: 1, turn: 0.2 }] }], new THREE.Color(h.color));
        this.scene.add(mesh);
        this.outriders.set(h.index, o = { mesh, place: p });
      }
      this.march(o, o.mesh.position);
      const pos = o.mesh.position, s = toScreen(pos.x, pos.y + 3, pos.z);
      if (!s.behind) this.screen.push({ kind: 'place', it: p, x: s.x, y: s.y, r: 14 });
    }
  }

  update(camera, selected) {
    const w = this.world, v = new THREE.Vector3();
    if (w.wall && `${w.wall.fallen}:${w.wall.sealedCount || 0}` !== this.wallFallen) this.drawOldWall();
    const rect = this.labelsEl.getBoundingClientRect();
    const toScreen = (x, y, z) => {
      v.set(x, y, z).project(camera);
      return { x: (v.x + 1) / 2 * rect.width, y: (1 - v.y) / 2 * rect.height, behind: v.z > 1 };
    };
    this.screen = [];
    this.syncPlaces();
    this.updateFog();
    const inSight = this.world.pois.reduce((k, p) => k + (p.visible ? 'v' : '-'), '');
    if (this.lightsDirty || inSight !== this.lightsSeen) { this.lightsSeen = inSight; this.placeLights(); }

    // (a place laid out afresh costs a few milliseconds: one a frame)
    let relay = 1;
    for (const [p, o] of this.places) {
      if (o.look !== this.lookKey(p) && (relay-- > 0 || !o.parts)) { this.dress(p, o); this.lightsDirty = true; }
      // Fog of war: places you have never seen are unknown; others show what you last saw.
      const shown = p.visible ? p.owner : p.seen ? p.known?.owner : undefined;
      const own = shown === undefined ? { name: 'Unknown', color: '#8a8478' } : shown === null ? NEUTRAL : FACTIONS[shown];
      if (o.owner !== shown) { o.owner = shown; o.flag.material.color.set(own.color); }
      if (!o.label) o.label = this.label('place');
      // (a hideout nobody of yours has seen is not on your map at all)
      o.group.visible = !p.hideout || p.seen;
      for (const road of o.tracks || []) road.visible = !!p.seen;
      if (p.hideout && !p.seen) { o.label.style.display = 'none'; continue; }
      const s = toScreen(p.x, this.heightAt(p.x, p.z) + 48, p.z);
      o.label.style.display = s.behind ? 'none' : '';
      o.label.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -100%)`;
      const men = p.town ? p.town.garrison().reduce((n, r) => n + r.alive, 0) : p.visible ? headcount(p.garrison) : p.known?.men;
      const alarm = p.town?.underAttack ? ` ${ico('battle', '#ff8a5a')}` : '';
      const K = KINDS[p.kind];
      // a place named for a battle fought by it says so when you look closely
      const told = p.epithet && p.seen && camera.position.distanceTo(v.set(p.x, this.heightAt(p.x, p.z), p.z)) < 420 ? `<small class="epithet">${p.epithet}</small>` : '';
      // a place a vassal holds for you names them (vassals.js)
      const liege = shown === 0 && p.vassal ? w.vassals?.find(o => o.id === p.vassal) : null;
      // a spy of yours on the way there, and when to expect the report
      const spy = w.spies?.find(o => o.at === p.id), back = spy ? Math.max(0, Math.ceil(spy.back - w.time)) : 0;
      const spyLine = spy ? `<small class="spy">${ico('watchtower')} your spy · back in ${Math.floor(back / 60)}:${String(back % 60).padStart(2, '0')}</small>` : '';
      // a house's outriders counting the men there, when you can see them (pounce.js)
      const eyed = p.visible ? eyesOn(w, p).map(h => `<small class="eyed">${ico('warning')} ${h.short}'s outriders scouting here</small>`).join('') : '';
      // Wyrdstone's mark goes with the name, which an unexplored place shows too: you hear of it from the first minute.
      const mark = p.wyrd ? ` <span class="wyrdmark">${ico('wyrd', '#a8e4dc', 'Wyrdstone')}</span>` : '';
      // your mages waiting there
      const wait = magesIn(w, p).length, mages = wait ? ` · ✦ ${wait} mage${wait === 1 ? '' : 's'}` : '';
      const html = !p.seen ? `<b style="color:${own.color}">${ico(K.icon)} ${p.name}${mark}</b><small>unexplored</small>`
        : p.hideout ? hideoutLabel(p, men)
        : `<b style="color:${own.color}">${ico(K.icon)} ${p.name}${alarm}${mark}</b>${told}<small>${shown === null ? `free ${K.name.toLowerCase()}` : liege ? `${liege.name}'s · sworn to you` : p.visible && w.sworn(shown) ? `${own.name} · sworn to you` : shown === undefined ? 'owner unknown' : own.name} · ${men == null ? 'strength unknown' : `${p.town ? '' : '~'}${men} men`}${p.visible || men == null ? '' : ' (last seen)'}${mages}</small>${spyLine}${eyed}`;
      if (o.html !== html) { o.html = html; o.label.innerHTML = html; }
      o.label.classList.toggle('selected', selected === p);
      o.label.classList.toggle('hover', this.hovered === p);
      this.screen.push({ kind: 'place', it: p, x: s.x, y: s.y + 30, r: 46, el: o.label });
    }

    this.drawOutriders(w, toScreen);

    for (const [a, o] of this.armies) {
      if (!a.gone) continue;
      this.scene.remove(o.mesh);
      o.mesh.traverse(m => { if (m.isMesh && !m.isInstancedMesh && m.material !== this.mat) m.material.dispose(); });   // (figures share theirs)
      for (const f of this.allFigures(o)) if (f.anim) { f.gear.geometry.dispose(); f.cloth.geometry.dispose(); }
      o.label.remove();
      this.armies.delete(a);
    }
    for (const a of w.armies) {
      let o = this.armies.get(a);
      if (!o) {
        const colour = new THREE.Color(FACTIONS[a.side].color);
        const mesh = new THREE.Group();
        const cart = a.wagon?.trade ? this.cartGeo.trade : a.wagon?.run ? (a.wagon.people ? this.cartGeo.runFamilies : this.cartGeo.run) : null;
        if (a.wagon && cart) {
          const cloth = this.mat.clone(); cloth.color.copy(colour);
          mesh.add(new THREE.Mesh(cart.gear, this.mat), new THREE.Mesh(cart.cloth, cloth));
          mesh.userData.figures = this.figures(mesh, cart.figures, colour);
          mesh.scale.setScalar(2.6);
        } else if (a.wagon && this.wagonGeo) {
          const cloth = this.mat.clone(); cloth.color.copy(colour).lerp(new THREE.Color('#e8dcc0'), 0.55);
          mesh.add(new THREE.Mesh(this.wagonGeo.gear, this.mat), new THREE.Mesh(this.wagonGeo.cloth, cloth));
          mesh.userData.figures = this.figures(mesh, this.wagonGeo.figures, colour);
          mesh.scale.setScalar(2.6);
        } else if (unitModel('spear')) {
          const cloth = this.mat.clone(); cloth.color.copy(colour);
          mesh.add(new THREE.Mesh(undefined, this.mat), new THREE.Mesh(undefined, cloth));
          mesh.userData.ranks = mesh.children.slice(0, 2);
          mesh.scale.setScalar(2.6);
        } else {
          const mat = this.mat.clone();
          mat.color.copy(colour).lerp(new THREE.Color('#ffffff'), 0.15);
          mesh.add(new THREE.Mesh(this.columnGeo, mat));
          mesh.scale.setScalar(1.6);
        }
        mesh.traverse(m => { m.castShadow = true; });
        this.scene.add(mesh);
        const big = a.wave || a.king || a.pretender;   // a northern wave's host, an outlaw king's or a pretender's stands large on the map
        if (big) mesh.scale.multiplyScalar(1.45);
        this.armies.set(a, o = { mesh, label: this.label(`army side${a.side ? 1 : 0}${big ? ' jarl' : ''}`) });
        o.label.style.borderColor = FACTIONS[a.side].color;
      }
      // A great lord riding with the army: their figure and bannerman at its head, in their house's colour, a
      // figure (figures()) that rides in its clips with the army's men.
      const lord = a.wagon ? null : a.lord ?? null, lordPid = lord === null ? null : FACTIONS[lord]?.lordPid ?? null;
      if (o.lord !== lord || o.lordPid !== lordPid) {
        o.lord = lord;
        o.lordPid = lordPid;
        const old = o.mesh.userData.lord;
        if (old) { o.mesh.remove(old); for (const f of old.userData.figures) if (f.anim) { f.gear.geometry.dispose(); f.cloth.geometry.dispose(); } o.mesh.userData.lord = null; }
        const key = personOf(this.world, lordPid)?.sex === 'f' ? 'lady' : 'lord', L = lord !== null && o.mesh.userData.ranks && (fieldModel(fieldIssue(key,'plate',undefined,personalSlot(lordPid),{north:FACTIONS[lord]?.invader})) || unitModel(key));
        if (L) {
          const g = new THREE.Group();
          g.userData.figures = this.figures(g, [{ look: L, T: { key }, at: [{ x: 0, z: 0, turn: 0 }] }], new THREE.Color(FACTIONS[lord]?.color || FACTIONS[a.side].color));
          g.position.set(...(o.lordAt || [-4, 0, 2]));
          o.mesh.add(g);
          o.mesh.userData.lord = g;
        }
      }
      // The figure follows the army's troops as they fall, join and starve, as far as you can make them
      // out (world.updateVision): far off a dark knot of men, nearer a block the right size in its
      // colours, close up its own troops.
      const ranks = o.mesh.userData.ranks, know = a.know ?? 3, men = headcount(a.units);
      if (ranks) {
        // (mages riding with it stand among its men as knights do: a figure each, near enough)
        const casters = know >= 3 && !a.wagon ? marchingMages(w, a.riders) : [];
        const shown = know >= 3 ? [...a.units.map(u=>({...u,dye:this.world.heraldry(u)})), ...casters.map(p => ({
          key:p.kind === 'vassal' ? 'magelord' : 'mage', count:1, pid:p.pid, female:p.sex==='f',
          donor:p.kind === 'vassal' ? mageLook(p).replace(/_f$/, '')+'_horse' : mageLook(p)
        }))] : [{ key: 'spear', count: know === 2 ? rough(men) : 40 }];
        const north = know >= 3 && !!FACTIONS[a.side]?.invader;
        const sig = know + ':' + a.side + ':' + north + ':' + armySig(shown) + (know >= 3 && a.food <= 0 ? '!' : '');
        if (o.sig !== sig) {
          o.sig = sig;
          let g = this.armyGeo.get(sig);
          if (!g) {
            // armies change often; let old figures go (three uploads any still drawn again)
            if (this.armyGeo.size > 60) { for (const old of this.armyGeo.values()) { old.gear.dispose(); old.cloth.dispose(); } this.armyGeo.clear(); }
            this.armyGeo.set(sig, g = armyModel(shown, know >= 3 && a.food <= 0, north));
          }
          ranks[0].geometry = g.gear; ranks[1].geometry = g.cloth;
          ranks[1].material.color.set(know > 1 ? FACTIONS[a.side].color : '#4a4640');
          for (const f of o.mesh.userData.figures || []) { o.mesh.remove(f.gear, f.cloth); if (f.anim) { f.gear.geometry.dispose(); f.cloth.geometry.dispose(); } }
          o.mesh.userData.figures = this.figures(o.mesh, g.figures, ranks[1].material.color);
          if (o.mesh.userData.lord) o.mesh.userData.lord.position.set(...g.lordAt);
          o.lordAt = g.lordAt;
        }
        if (o.mesh.userData.lord) o.mesh.userData.lord.visible = know >= 2;
      }
      // Armies out of sight are hidden.
      o.mesh.visible = a.visible;
      if (!a.visible) { o.label.style.display = 'none'; continue; }
      // Waiting armies stand a little off the keep so both can be seen.
      const inside = w.insideHolding(a);
      const off = a.at && !a.path.length ? (inside ? 6 : 24) : 0;
      const x = a.x + off, z = a.z + off;
      o.mesh.position.set(x, this.heightAt(x, z), z);
      o.mesh.rotation.y = a.heading;
      this.march(o, a);
      const s = toScreen(x, this.heightAt(x, z) + 16, z);
      o.label.style.display = s.behind ? 'none' : '';
      o.label.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -100%)`;
      const casters = a.side === 0 && !a.wagon ? mageCount(w, a.riders) : 0;
      const html = a.wagon ? (a.wagon.trade ? `${ico('gold')} ${a.wagon.gold}` : a.wagon.run ? `${ico((a.wagon.order && GOODS[Object.keys(a.wagon.goods)[0]]?.icon) || (a.wagon.empty ? 'caravan' : 'wood'))} ${Object.values(a.wagon.goods).reduce((n, k) => n + k, 0)}${a.wagon.people ? ` ${ico('people')} ${a.wagon.people}` : ''}` : `${ico('food')} ${a.wagon.food}`)
        : know < 2 ? `${ico('battle')} ?`
        : `${a.jarl ? `${ico('invader')} <b>${a.jarl}</b> ` : ''}${a.kingName ? `${ico('crown')} <b>${a.kingName}</b> ` : ''}${a.lord != null ? `${ico('crown')} ` : ''}${ico(inside ? 'keep' : a.retreating ? 'retreat' : a.mode === 'raid' ? 'raid' : a.mode === 'siege' ? 'siege' : 'battle')} ${know < 3 ? `~${rough(men)}` : men}${a.side === 0 && a.food <= 0 ? ` ${ico('warning', '#ff8a5a')}` : ''}${giantWords(a, know)}${casters ? ` ✦ ${casters}` : ''}`;
      if (o.html !== html) { o.html = html; o.label.innerHTML = html; o.label.style.borderColor = know > 1 ? FACTIONS[a.side].color : '#8a8070'; }
      o.label.classList.toggle('selected', selected === a);
      o.label.classList.toggle('hover', this.hovered === a);
      this.screen.push({ kind: 'army', it: a, x: s.x, y: s.y + 8, r: 30 });
    }

    // The field of a trial of arms (trial.js): where, when and about how many, and the button to march there.
    const trial = trialLine(w);
    if (!trial) { this.trialMark?.remove(); this.trialMark = null; }
    else {
      if (!this.trialMark) {
        this.trialMark = this.label('trial');
        this.trialMark.onclick = e => { if (e.target.closest('button')) dispatchEvent(new Event('trialmarker')); };
      }
      const left = trial.left > 0 ? `in ${Math.floor(trial.left / 60)}:${String(Math.floor(trial.left % 60)).padStart(2, '0')}` : 'now';
      const html = `${ico('battle')} <b>Trial of arms</b> · ${trial.H.short} ${trial.men} · ${left}<br><button>${trial.ready ? 'Give battle' : 'March here'}</button>`;
      if (this.trialMark.dataset.was !== html) { this.trialMark.dataset.was = html; this.trialMark.innerHTML = html; }
      const s = toScreen(trial.field.x, this.heightAt(trial.field.x, trial.field.z) + 14, trial.field.z);
      this.trialMark.style.display = s.behind ? 'none' : '';
      this.trialMark.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -100%)`;
    }

    // Cairns where your field battles were fought; their words show when you look closely.
    const now = new Set(w.cairns || []);
    for (const [c, o] of this.cairns) if (!now.has(c)) { this.scene.remove(o.mesh); o.label.remove(); this.cairns.delete(c); }
    for (const c of now) {
      let o = this.cairns.get(c);
      if (!o) {
        const mesh = new THREE.Mesh(this.cairnGeo, this.mat), k = 0.9 + ((c.x * 7 + c.z * 13) % 10 + 10) % 10 / 25;
        mesh.position.set(c.x, this.heightAt(c.x, c.z) - 0.2, c.z);
        mesh.rotation.y = (c.x * 0.37 + c.z * 0.11) % (Math.PI * 2);
        mesh.scale.setScalar(1.6 * k);
        mesh.castShadow = mesh.receiveShadow = true;
        this.scene.add(mesh);
        this.cairns.set(c, o = { mesh, label: this.label('cairn') });
        o.label.textContent = c.text;
      }
      const s = toScreen(c.x, this.heightAt(c.x, c.z) + 11, c.z);
      const near = camera.position.distanceTo(o.mesh.position) < 260;
      o.label.style.display = s.behind || !near ? 'none' : '';
      if (near) o.label.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -100%)`;
    }

    // A pale ring under what the pointer rests on (not the selected one: it has its own).
    const hv = this.hovered && !this.hovered.gone && this.hovered !== selected ? this.hovered : null;
    this.hoverRing.visible = !!hv;
    if (hv) {
      const isArmy = this.armies.has(hv), pos = isArmy ? this.armies.get(hv).mesh.position : hv;
      const { x, z } = pos;
      this.hoverRing.position.set(x, this.heightAt(x, z) + 1, z);
      this.hoverRing.scale.setScalar(isArmy ? 16 : 60);
    }
    // A ring under whatever is selected, and the road each army will take.
    const it = selected && !selected.gone ? selected : null;
    this.ring.visible = !!it;
    this.drawRoutes(w, it, camera);
    this.drawLit(w, camera);
    if (it) {
      const isArmy = this.armies.has(it);
      const { x, z } = isArmy ? this.armies.get(it).mesh.position : it;
      this.ring.position.set(x, this.heightAt(x, z) + 1, z);
      this.ring.scale.setScalar(isArmy ? 16 : 60);
    }
  }

  // The road ahead of every army of yours on the march (not the wagons, which go their own way), in your colour,
  // and of the selected army, whoever's, in gold: a dashed band laid over the hills from the army to the end of
  // its path, with a ring where it stops. Dashes keep it from reading as one more road; bands widen as you pull
  // back, so they read from high up (WebGL lines are a pixel thin).
  drawRoutes(w, chosen, camera) {
    // The north's waves: the road each will take, drawn from the day it musters (north.js).
    const north = new Map(waveHosts(w).filter(x => x.army && !x.army.retreating).map(x => [x.army, x.army.path.length ? x.army.path : w.route(x.army.at || x.army.last, x.to).path]));
    const king = kingHost(w);
    if (king && !king.retreating && king.path.length) north.set(king, king.path);
    const want = new Set(w.armies.filter(a => !a.gone && a.visible && ((a.path?.length && (a === chosen || (a.side === 0 && !a.wagon))) || north.get(a)?.length)));
    for (const [a, r] of this.routes) if (!want.has(a)) { this.scene.remove(r.band, r.end); r.band.geometry.dispose(); this.routes.delete(a); }
    for (const a of want) {
      let r = this.routes.get(a);
      if (!r) {
        r = { band: new THREE.Mesh(new THREE.BufferGeometry(), this.routeMat.own), end: new THREE.Mesh(ROUTE_END, this.routeMat.own) };
        r.band.renderOrder = r.end.renderOrder = 4;
        this.scene.add(r.band, r.end);
        this.routes.set(a, r);
      }
      const width = Math.max(1.6, Math.min(9, camera.position.distanceTo(new THREE.Vector3(a.x, 0, a.z)) * 0.006));
      r.band.material = r.end.material = a === chosen ? this.routeMat.chosen : north.has(a) ? this.routeMat.north : this.routeMat.own;
      let path = north.get(a) || a.path;
      const prey = a.pursue != null && w.armies.find(e => e.id === a.pursue && e.visible && !e.gone);
      if (prey) path = a.approach ? [...path, prey] : [prey];
      layRoute(r.band.geometry, [a, ...path], north.has(a) ? width * 1.5 : width, this.heightAt);
      const last = path[path.length - 1];
      r.end.position.set(last.x, this.heightAt(last.x, last.z) + 1.2, last.z);
      r.end.scale.setScalar(width * 2.2);
    }
    fxFor(this.scene, this.heightAt).world(w, side => side == null ? NEUTRAL.color : FACTIONS[side]?.color || '#8a8478');   // fx: battle smoke, captures, cairns, orders
  }

  // The roads of the muster open over the map (mustersheet.js roads()): a solid gold band from each place that comes.
  drawLit(w, camera) {
    while (this.litBands.length > this.lit.length) { const b = this.litBands.pop(); this.scene.remove(b); b.geometry.dispose(); }
    this.lit.forEach(([from, to], i) => {
      let band = this.litBands[i];
      if (!band) { band = this.litBands[i] = new THREE.Mesh(new THREE.BufferGeometry(), this.routeMat.chosen); band.renderOrder = 4; this.scene.add(band); }
      const width = Math.max(1.6, Math.min(9, camera.position.distanceTo(new THREE.Vector3(to.x, 0, to.z)) * 0.006)) * 1.4;
      const key = `${from.id}:${to.id}:${width.toFixed(1)}`;
      if (band.userData.key !== key) { band.userData.key = key; layRoute(band.geometry, [from, ...w.route(from, to).path], width, this.heightAt); }
    });
  }

  // The army or place under a screen point (canvas pixels). A name label you point at
  // is what you meant, even where another place's model is nearer (QC audit, 2026-11-21);
  // off the labels, the nearest model wins, armies first.
  // `only`: a kind to the exclusion of the rest ('place' looks past an army marker).
  pick(x, y, only = null) {
    const o = this.labelsEl.getBoundingClientRect();
    let best = null, bd = Infinity;
    for (const s of this.screen || []) {
      if (!s.el || s.el.style.display === 'none' || (only && s.kind !== only)) continue;
      const r = s.el.getBoundingClientRect();
      if (x < r.left - o.left || x > r.right - o.left || y < r.top - o.top || y > r.bottom - o.top) continue;
      // Armies win over places; between overlapping labels the one whose centre is nearest the pointer does.
      const near = Math.hypot((r.left + r.right) / 2 - o.left - x, (r.top + r.bottom) / 2 - o.top - y);
      if (s.kind === 'army' && best?.kind !== 'army') { best = s; bd = near; }
      else if (!best || (s.kind === best.kind && near < bd)) { best = s; bd = near; }
    }
    if (best) return best;
    bd = Infinity;
    for (const s of this.screen || []) {
      if (only && s.kind !== only) continue;
      const d = Math.hypot(s.x - x, s.y - y) - (s.kind === 'army' ? 20 : 0);
      if (d < s.r && d < bd) { bd = d; best = s; }
    }
    return best;
  }

  // By night, a few small fires in each place in sight, on the side the camera sees, and their warm light on the
  // ground it stands on (look.js).
  placeLights() {
    this.lightsDirty = false;
    const fires = [], pools = [], v = new THREE.Vector3();
    for (const [p, o] of this.places) {
      if (!o.parts?.visible || !p.visible) continue;
      o.group.updateMatrixWorld(true);
      const S = o.parts.getWorldScale(v).x, here = [];
      for (const m of o.parts.children) {
        if (!m.isMesh) continue;
        const g = m.geometry, r = (g.boundingSphere || (g.computeBoundingSphere(), g.boundingSphere)).radius * m.scale.x * S;
        if (r < 1.2 || r > 16) continue;
        m.getWorldPosition(v);
        here.push({ x: v.x, y: v.y + Math.min(3, r * 0.4), z: v.z, r });
      }
      if (!here.length) continue;
      // every few of its houses has one lit, nine at most
      const every = Math.max(2, Math.ceil(here.length / 9));
      let reach = 0;
      here.forEach((h, i) => {
        reach = Math.max(reach, Math.hypot(h.x - p.x, h.z - p.z));
        if (i % every) return;
        fires.push({ x: h.x, y: h.y, z: h.z, size: 3.4, push: h.r * 0.8 });
        pools.push({ x: h.x, z: h.z, radius: 9 });
      });
      pools.push({ x: p.x, z: p.z, radius: Math.min(40, reach + 10) });
    }
    this.lights.set(fires);
    this.lightPools.set(pools);
  }

  // ---- places: each kind has its own look, and it grows with the place's level ----

  lookKey(p) {
    // A place you run as a real village looks like that village, and grows as you build.
    if (p.town) {
      const t = p.town, built = t.buildings.filter(b => b.state === 'active');
      const W = t.battle.walls;
      return `town:${keepLevelOf(t)}:${built.length}:${built.reduce((n, b) => n + (b.level || 1), 0)}:${p.seen}:${W.pieces.length}:${W.pieces.filter(q => q.state === 'up').length}:${W.nodes.filter(n => n.tower).length}`;
    }
    const level = Math.max(1, Math.min(4, (p.visible ? p.eco?.level : p.known?.level) || p.known?.level || 1));
    // the layout as last seen: it grows with what the place has built while you can see it
    if (p.visible || p.shownBuilt === undefined) p.shownBuilt = p.eco?.buildings ? Object.values(p.eco.buildings).reduce((n, k) => n + k, 0) : 0;
    if (p.visible || p.shownWallRevision === undefined) p.shownWallRevision = p.wallRevision || 0;
    if (p.visible || p.shownDevelopmentRevision === undefined) p.shownDevelopmentRevision = p.developmentRevision || 0;
    return `${p.kind}:${p.seat !== undefined}:${level}:${p.seen}:${this.wallsOf(p)}:${p.shownBuilt}:${p.mem?.at ?? ''}:${p.shownWallRevision}:${p.shownDevelopmentRevision}${p.lair ? ':lair' : ''}`;
  }

  dress(p, o) {
    o.look = this.lookKey(p);
    const level = +o.look.split(':')[2], seat = p.seat !== undefined, h = this.heightAt;
    if (o.parts) o.group.remove(o.parts);
    const S = 1.5, g = new THREE.Group();
    g.scale.setScalar(S);
    o.parts = g;
    o.group.add(g);
    // Places you have never seen show nothing under the fog.
    g.visible = p.seen;
    const base = h(p.x, p.z) - 0.5;
    let seed = (p.seed || 7) % 2147483646 + 1;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const put = (geo, x = 0, z = 0, ry = 0, s = 1, mat = this.mat) => {
      if (!geo) return null;
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, (h(p.x + x * S, p.z + z * S) - 0.5 - base) / S - 0.15, z);
      m.rotation.y = ry;
      m.scale.setScalar(s);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      return m;
    };
    const cache = this.geoCache || (this.geoCache = new Map());
    const once = (key, make) => cache.get(key) || cache.set(key, make()).get(key);
    const layout=0;
    const keep = l => once('keep'+layout+'/'+l, () => keepModel({ palisade: false, level: l, layout }));
    // a place's heart: its keep, or an abbey's church
    const heart = l => once(`heart${p.kind}${l}/${layout}`, () => heartModel(p.kind, l, layout));
    const house = () => { const st = Math.floor(rand() * HOUSE_STYLES); return (level >= 4 && buildingModel(`house.${st}.3`)) || (level >= 3 && buildingModel(`house.${st}.2`)) || houseModel(st); };
    // roads leaving this place, as angles
    const roads = this.world.roads.map(r => Math.hypot(r.a.x - p.x, r.a.z - p.z) < 1 ? r.b : Math.hypot(r.b.x - p.x, r.b.z - p.z) < 1 ? r.a : null)
      .filter(Boolean).map(q => Math.atan2(q.x - p.x, q.z - p.z));
    const nearRoad = (a, by = 0.28) => roads.some(r => Math.abs(Math.atan2(Math.sin(a - r), Math.cos(a - r))) < by);
    const ring = (n, r0, r1, a0 = 0.4, avoid = []) => {
      for (let i = 0; i < n; i++) {
        const a = a0 + i / n * Math.PI * 2, r = i % 2 ? r1 : r0;
        if (nearRoad(a, 0.16) || avoid.some(b => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.5)) continue;
        put(house(), Math.sin(a) * r, Math.cos(a) * r, a + Math.PI);
      }
    };
    const out = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];
    // tents in a loose ring, kept off the roads
    const tents = (n, r0, r1, colour = '#6b5a44', s = 1) => {
      const tent = unitModel('tent');
      if (!tent) return;
      const cloth = once('tentCloth' + colour, () => Object.assign(this.mat.clone(), { color: new THREE.Color(colour) }));
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + rand() * 0.5;
        if (nearRoad(a, 0.2)) continue;
        const [x, z] = out(a, r0 + rand() * (r1 - r0));
        put(tent.gear, x, z, a, s); put(tent.cloth, x, z, a, s, cloth);
      }
    };
    let centre;
    if (p.town) {
      // the village in miniature: its keep, its buildings and walls where they stand
      const t = p.town, W = t.battle.walls;
      centre = this.miniature(put, heart(keepLevelOf(t)), t.buildings.filter(b => b.state === 'active'), worked(t),
        W.pieces.filter(q => q.state !== 'site').map(q => ({ a: q.a, b: q.b, material: q.material, gate: q.gate, broken: q.state === 'broken' })),
        W.nodes.filter(n => n.tower && n.tower.state !== 'site').map(n => ({ x: n.x, z: n.z, material: n.tower.material, broken: n.tower.state === 'broken' })));
    } else if (p.seen) {
      // anyone else's place: the same layout you would find there (places.js), in miniature
      const L = layoutOf(p);
      centre = this.miniature(put, heart(L.keepShown || level), L.buildings, L.deposits || [],
        L.pieces.filter(q => q.state !== 'site').map(q => ({ a: L.nodes[q.a], b: L.nodes[q.b], material: q.material, gate: q.gate, broken: q.broken })),
        L.nodes.filter(n => n.tower && n.tower.state !== 'site').map(n => ({ x: n.x, z: n.z, material: n.tower.material, broken: n.tower.broken })));
    } else switch (p.kind === 'pass' || p.kind === 'warcamp' ? p.kind : seat ? 'seat' : p.kind) {
      case 'pass':
        // the mountain gate: a great castle inside stone walls, the northern host camped outside
        centre = put(castleModel(4), 0, 0, 0, 1.1);
        ring(10, 30, 38, 0.3);
        this.cityWall(put, roads, 54, 'stone', 4);
        tents(14, 66, 82, '#7a7266', 1.4);
        break;
      case 'warcamp':
        // a stockade of rough stakes and timber towers, packed with the host's tents
        centre = put(fortModel(), 0, 0, 0, 0.5);
        tents(9, 18, 22, '#7a7266', 1.3);
        tents(12, 28, 34, '#7a7266', 1.3);
        this.cityWall(put, roads, 42, 'wood', 5);
        tents(8, 52, 62, '#7a7266', 1.2);
        break;
      case 'crown':
        centre = put(castleModel(4), 0, 0, 0, 1.2);
        put(buildingModel('market.3'), ...out(2.4, 30), 2.4);
        put(buildingModel('monastery'), ...out(4.2, 33), 4.2 + Math.PI, 0.8);
        ring(14, 30, 38, 0.2, [2.4, 4.2]);
        ring(16, 46, 52, 0.5);
        this.cityWall(put, roads, 62);
        ring(10, 72, 80, 0.1);
        break;
      case 'seat':
        centre = put(castleModel(Math.min(4, level)), 0, 0, 0, 1);
        ring(6 + level * 2, 30, 38);
        break;
      case 'castle':
        centre = put(castleModel(Math.min(4, level + 1)), 0, 0, 0, 0.95);
        ring(5, 30, 36);
        break;
      case 'market':
        centre = put(keep(level), 0, 0, 0, 0.75);
        put(buildingModel(level >= 3 ? 'market.3' : level >= 2 ? 'market.2' : 'market'), ...out(1.2, 27), 1.2);
        put(buildingModel('storehouse'), ...out(-1.4, 26), -1.4 + Math.PI);
        ring(6 + level * 2, 38, 46, 0.3);
        break;
      case 'mine':
        centre = put(keep(level), 0, 0, 0, 0.7);
        put(buildingModel('mine'), ...out(1.9, 30), 1.9 + Math.PI);
        put(buildingModel('quarry'), ...out(-2.2, 30), -2.2 + Math.PI);
        put(buildingModel('smelter'), ...out(0.6, 28), 0.6 + Math.PI);
        ring(3 + level * 2, 24, 30, 0.2, [1.9, -2.2, 0.6]);
        break;
      case 'ford': {
        centre = put(keep(level), 0, 0, 0, 0.8);
        ring(4 + level * 2, 26, 34, 0.5);
        // the toll gate across the road
        const a = roads[0] ?? 0, [gx, gz] = out(a, 46), tx = Math.cos(a), tz = -Math.sin(a);
        put(buildingModel('gate.wood'), gx, gz, a + Math.PI);
        put(buildingModel('tower.wood'), gx + tx * 7, gz + tz * 7, a, 0.6);
        put(buildingModel('tower.wood'), gx - tx * 7, gz - tz * 7, a, 0.6);
        break;
      }
      case 'monastery':
        centre = put(buildingModel('monastery') || keep(level), 0, 0, 0, 1);
        put(buildingModel('well'), ...out(0.9, 20), 0);
        put(buildingModel('farm'), ...out(3.5, 40), 3.5);
        ring(2 + level, 30, 34, 1.6);
        break;
      case 'camp': {
        // bandits: rough tents round a fort-like stockade; a hideout is a smaller thing, unless a king holds it
        const small = p.hideout && !p.lair;
        centre = put(fortModel(), 0, 0, 0, small ? 0.26 : p.lair ? 0.55 : 0.45);
        tents(small ? 4 : 5, small ? 11 : 16, small ? 15 : 22);
        if (p.lair) tents(7, 28, 34, '#4f4438');
        break;
      }
      default:
        centre = put(keep(level), 0, 0, 0, 1);
        ring(4 + level * 2, 28, 36);
        put(buildingModel('farm'), ...out(2.8, 52), 2.8);
    }
    // the flag flies over the centre
    if(centre){const seat=centre.geometry.userData.flagSeat,scale=S*centre.scale.x;
      o.flag.position.set(4.5,scale*(seat?.y??keepTop(centre.geometry))+4,scale*(seat?.z||0));}
  }

  // A place's walls as the map knows them: 'stone', 'wood' or '' for none.
  wallsOf(p) {
    return p.town || !walledPlace(p) ? '' : wallMaterial(p);
  }

  // A place in miniature, from its keep model, buildings ({ kind, x, z, angle, level, style }),
  // wall pieces ({ a, b } points) and towers in its own metres: the whole place shrunk evenly,
  // its models a little less so they read. Returns the keep's mesh.
  miniature(put, keepGeo, buildings, deposits, pieces, towers) {
    const K = 0.45, M = 0.55, at = n => ({ x: n.x * K, z: n.z * K });
    const centre = put(keepGeo, 0, 0, 0, M);
    // the rock and ore its quarries and mines work, a little larger than life to read at this size
    const rock = kind => (this.rocks ||= {})[kind] ||= deposit(kind, (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(kind === 'ore' ? 7 : 11));
    for (const d of deposits) { const q = at(d); put(rock(d.kind), q.x, q.z, d.x % 6, 0.8); }
    for (const b of buildings) {
      if (b.kind === 'keep') continue;
      const base = b.kind === 'house' ? `house.${(b.style || 0) % HOUSE_STYLES}` : b.kind === 'monastery' ? 'chapel' : b.kind;
      const layout=chosenLayout(b.kind);
      let geo = null;
      for (let l = b.level || 1; l > 1 && !geo; l--) geo = buildingModel(`${base}.${l}`,layout);
      geo ||= b.kind === 'house' ? houseModel(b.style || 0) : buildingModel(base,layout) || buildingModel(b.kind) || campModel(b.kind);
      const q = at(b);
      put(geo, q.x, q.z, b.angle || 0, M);
    }
    this.wallPieces(put, pieces.map(q => ({ ...q, a: at(q.a), b: at(q.b) })), towers.map(t => ({ ...t, ...at(t) })), M);
    return centre;
  }

  // Walls drawn to read at map scale: thicker and taller than the shrunk place around them, towers a little bigger,
  // timber lighter against the grass and stone paler (the models' own colours, lifted).
  static WALL = { thick: 2, tall: 1.5, tower: 1.3, tint: { wood: [1.55, 1.35, 1.1], stone: [1.3, 1.28, 1.24] } };
  wallMat(material) {
    const t = WorldView.WALL.tint[material];
    if (!t) return this.mat;
    return ((this.wallMats ||= {})[material] ||= Object.assign(this.mat.clone(), { color: new THREE.Color(...t) }));
  }
  // one wall piece or gate at map scale, its length `len` (map units) along its x
  wallPiece(put, kind, material, x, z, yaw, s, len) {
    const m = put(buildingModel(`${kind}.${material}`), x, z, yaw, s, this.wallMat(material));
    if (m) m.scale.set(len / 10, s * WorldView.WALL.tall, s * WorldView.WALL.thick);
    return m;
  }
  tower(put, material, x, z, yaw, s) {
    return put(buildingModel(`tower.${material}`), x, z, yaw, s * WorldView.WALL.tower, this.wallMat(material));
  }

  // Wall pieces between points (already in the place's own map units), towers on their nodes.
  wallPieces(put, pieces, towers, s = 0.6) {
    for (const q of pieces) {
      const dx = q.b.x - q.a.x, dz = q.b.z - q.a.z, len = Math.hypot(dx, dz);
      if (len < 0.5 || q.broken) continue;
      const mx = (q.a.x + q.b.x) / 2, mz = (q.a.z + q.b.z) / 2;
      // the model's length runs along its x; its outer face (-z) looks away from the keep
      let yaw = Math.atan2(-dz, dx);
      if (Math.sin(yaw) * mx + Math.cos(yaw) * mz > 0) yaw += Math.PI;
      this.wallPiece(put, q.gate ? 'gate' : 'wall', q.material, mx, mz, yaw, s, len * 1.04);
    }
    for (const t of towers) if (!t.broken) this.tower(put, t.material, t.x, t.z, Math.atan2(t.x, t.z), s);
  }

  // A ring of walls and towers round a place, stone or timber, with a gate wherever a road comes in.
  cityWall(put, roads, R, mat = 'stone', every = 6) {
    const n = Math.round(Math.PI * 2 * R / 10), len = Math.PI * 2 * R / n;
    const gates = new Set(roads.map(r => ((Math.round(r / (Math.PI * 2) * n) % n) + n) % n));
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, x = Math.sin(a) * R, z = Math.cos(a) * R;
      // the outer face points away from the city
      this.wallPiece(put, gates.has(i) ? 'gate' : 'wall', mat, x, z, a + Math.PI, 1, len * 1.02);
      if (i % every === Math.floor(every / 2)) { const b = (i + 0.5) / n * Math.PI * 2; this.tower(put, mat, Math.sin(b) * R, Math.cos(b) * R, b, 0.8); }
    }
  }

  // ---- the old wall across the north: whole in Part 1, broken where the war camps' roads cross in Part 2 ----

  drawOldWall() {
    const W = this.world.wall;
    if (this.oldWall) { this.scene.remove(this.oldWall); this.oldWall.traverse(o => o.isInstancedMesh && o.dispose()); }
    this.wallFallen = `${W?.fallen}:${W?.sealedCount || 0}`;
    if (!W?.points?.length) return;
    const pts = W.points, h = this.heightAt, S = 2.6, PIECE = 10 * S;
    // distance along the wall to each point, and where each breach road crosses it
    const along = [0];
    for (let i = 1; i < pts.length; i++) along.push(along[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    const total = along[along.length - 1];
    const at = s => {
      let i = 1;
      while (i < pts.length - 1 && along[i] < s) i++;
      const a = pts[i - 1], b = pts[i], t = (s - along[i - 1]) / ((along[i] - along[i - 1]) || 1);
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: b.x - a.x, dz: b.z - a.z };
    };
    const cuts = [];
    for (const br of W.fallen ? W.breaches.filter(b => !b.sealed) : []) {   // a mended stretch stands whole
      const p = br.from, q = br.to;
      let hit = null;
      for (let i = 1; i < pts.length && !hit; i++) {
        const a = pts[i - 1], b = pts[i];
        const d = (q.x - p.x) * (b.z - a.z) - (q.z - p.z) * (b.x - a.x);
        if (!d) continue;
        const t = ((a.x - p.x) * (b.z - a.z) - (a.z - p.z) * (b.x - a.x)) / d, u = ((a.x - p.x) * (q.z - p.z) - (a.z - p.z) * (q.x - p.x)) / d;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1) hit = along[i - 1] + u * (along[i] - along[i - 1]);
      }
      if (hit === null) {   // no crossing found: break it nearest the breach's marker
        let best = Infinity;
        for (let s = 0; s <= total; s += 5) { const c = at(s), d = Math.hypot(c.x - br.x, c.z - br.z); if (d < best) { best = d; hit = s; } }
      }
      cuts.push(hit);
    }
    const gap = s => Math.min(Infinity, ...cuts.map(c => Math.abs(c - s)));
    const n = Math.max(1, Math.round(total / PIECE)), len = total / n;
    const lots = new Map(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const add = (name, x, z, y, yaw, sx, s) => {
      m4.compose(new THREE.Vector3(x, y, z), q4.setFromAxisAngle(up, yaw), new THREE.Vector3(sx, s, s));
      (lots.get(name) || lots.set(name, []).get(name)).push(m4.clone());
    };
    let seed = (this.world.seed || 7) % 2147483646 + 1;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) * len, c = at(s), e0 = at(i * len), e1 = at((i + 1) * len);
      // the outer face (local -z) looks north, away from the realm
      const yaw = Math.atan2(c.x, c.z) + Math.PI;
      const y = Math.min(h(e0.x, e0.z), h(c.x, c.z), h(e1.x, e1.z)) - 0.6;
      const g = gap(s), worn = W.fallen && rand() < 0.08;
      if (g > len * 0.9) add(g < len * 2 || worn ? 'wall.stone.broken' : 'wall.stone', c.x, c.z, y, yaw, len / 10 * 1.02, S);
      if (i % 4 === 0 || i === n - 1) {
        const ts = i === n - 1 ? total : i * len, t = at(ts), tg = gap(ts);
        if (tg > len * 0.6) add(tg < len * 2.5 ? 'tower.stone.broken' : 'tower.stone', t.x, t.z, h(t.x, t.z) - 0.6, yaw, S * 0.85, S * 0.85);
      }
    }
    const group = new THREE.Group();
    for (const [name, list] of lots) {
      const geo = buildingModel(name) || buildingModel(name.replace('.broken', ''));
      if (!geo) continue;
      const im = new THREE.InstancedMesh(geo, this.mat, list.length);
      list.forEach((m, k) => im.setMatrixAt(k, m));
      im.castShadow = im.receiveShadow = true;
      group.add(im);
    }
    this.oldWall = group;
    this.scene.add(group);
  }

  // ---- fog of war: a pale wash over land you have not seen, thinner over land seen before ----

  makeFog() {
    // as wide as the ground itself, so the parchment never ends in an edge with bare land past it
    const N = 512, cv = document.createElement('canvas');
    cv.width = cv.height = N;
    const size = this.half * 4.4, seg = Math.round(275 * Math.min(1.6, this.half / WORLD_HALF));
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    // draped over the hills, a little above them
    for (let i = 0; i < pos.count; i++) pos.setY(i, this.heightAt(pos.getX(i), pos.getZ(i)) + 2.5);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    mesh.renderOrder = 3;
    this.scene.add(mesh);
    return { cv, ctx: cv.getContext('2d'), tex, N, size, key: '', mesh };
  }

  // Trees stand taller than the wash, so on the map they wear it themselves: a copy of the tree material that fades
  // each pixel to the wash over it, as the ground under it is (the wash's canvas, sampled where the pixel stands).
  fogTrees(woods) {
    const base = woods.children[0]?.material;
    if (!base) { console.warn('worldview: no trees drawn, so none to put under the fog of war'); return; }
    const mat = base.clone(), { tex, size } = this.fog;
    mat.onBeforeCompile = (sh, r) => {
      base.onBeforeCompile(sh, r);
      sh.uniforms.uFogMap = { value: tex };
      sh.uniforms.uFogSize = { value: size };
      sh.uniforms.uWashTint = { value: this.fog.mesh.material.color };   // (greyer in snow: updateFog)
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uFogSize;\nvarying vec2 vFogUv;')
        .replace('#include <fog_vertex>', `#include <fog_vertex>
{ vec4 fw = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
  vFogUv = vec2(fw.x / uFogSize + 0.5, 0.5 - fw.z / uFogSize); }`);   // (the canvas is drawn north up, and flipped)
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uFogMap;\nuniform vec3 uWashTint;\nvarying vec2 vFogUv;')
        .replace('#include <tonemapping_fragment>', `{ vec4 wash = texture2D(uFogMap, vFogUv); gl_FragColor.rgb = mix(gl_FragColor.rgb, wash.rgb * uWashTint, wash.a); }
#include <tonemapping_fragment>`);
    };
    mat.customProgramCacheKey = () => 'tree-under-fog';
    for (const m of woods.children) m.material = mat;
  }

  updateFog() {
    const f = this.fog, w = this.world;
    // in snow the wash goes a shade greyer, so land you can see stays the brighter (look.js uSnow)
    f.mesh.material.color.setRGB(1, 1, 1).lerp(WINTER_WASH, SEASON.uSnow.value);
    // only redraw when what you can see has changed
    // (a sworn house lights the map like you do: world.sightOf)
    const key = w.pois.map(p => (p.visible ? 2 : p.seen ? 1 : 0)).join('') + FACTIONS.map(h => (w.sworn(h.index) ? 1 : 0)).join('') + w.armies.filter(a => w.sightOf(a.side)).map(a => `${Math.round(a.x / 15)},${Math.round(a.z / 15)}`).join(';');
    if (key === f.key) return;
    f.key = key;
    const { ctx, N, size } = f, k = N / size, at = v => (v + size / 2) * k;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, N, N);
    ctx.fillStyle = 'rgba(214, 206, 186, 0.93)';
    ctx.fillRect(0, 0, N, N);
    ctx.globalCompositeOperation = 'destination-out';
    const clear = (x, z, r, alpha) => {
      const g = ctx.createRadialGradient(at(x), at(z), r * k * 0.55, at(x), at(z), r * k);
      g.addColorStop(0, `rgba(0,0,0,${alpha})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(at(x), at(z), r * k, 0, Math.PI * 2); ctx.fill();
    };
    // sight as in world.js: 250 round your places, 190 round your armies
    for (const p of w.pois) if (p.seen && !p.visible) clear(p.x, p.z, 170, 0.6);
    for (const p of w.pois) if (w.sightOf(p.owner)) clear(p.x, p.z, 250, 1);
    for (const a of w.armies) if (w.sightOf(a.side)) clear(a.x, a.z, 190, 1);
    f.tex.needsUpdate = true;
  }

  hideLabels(hidden) { this.labelsEl.hidden = hidden; }
}
