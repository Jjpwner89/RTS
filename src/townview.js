// Draws the town: the keep, buildings (as sites, standing or burned), villagers at
// work, stone and ore deposits, and the ghost of a building being placed.
import {brushWheat} from './wheat-view.js';
import { villageJobs, jobClip } from './village-jobs.js';
import {treadHeight} from './hoist-feet.js';
import {chosenLayout,workPlace} from './work-yards.js';
import { layoutNames, stationObject,quarryFrame,quarryHoist } from './settlement.js';
import { fieldSurface } from './muster-kits.js';
import { fieldIssue, fieldModel } from './field-issue.js';
import * as THREE from 'three';
import { iconImage } from './icons.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { part, box, cyl, SKIN, METAL, DARK, WOOD, LEATHER, STONE, STONE_DARK, THATCH, PLASTER, SIDE_COLORS, heartModel, keepTop, houseModel, houseUpgraded, campModel, keepLevelOf, poleFor } from './view.js';
import { unitModel, buildingModel, LOD, VILLAGE_DYES as DYES, HOUSE_STYLES } from './models.js';
import { animReady, animGeometry, animMaterial, animDepthMaterial, clipOf, setClip, setBlend, gaitFor, gaitSpeed } from './anim.js';
import { BUILDINGS, crate } from './economy.js';
import { fxFor } from './fx.js';
import { lamps, snowy, torchPools, wallLight } from './look.js';
import { rng } from './noise.js';
const REBEL = new THREE.Color('#e8402c');   // villagers in revolt, so the crowd reads at a glance

// anim: the clip a baked villager plays (anim.js), from what the economy has him doing: walking, carrying, felling,
// quarrying, picking at ore or hoeing at his job, hammering at a building site (while it has the materials to go on)
// or on the anvil at a smithy's door, sawing at a carpenter's or bowyer's, working at another workshop's, running from raiders, or
// standing about. `dt` is village time since the last frame.
// Going from one clip to the next he eases out of the last over FADE seconds (anim.js setBlend).
const FADE = 0.3;
// Where Hammer's blow lands in front of him (lineup/skin.js: bent 35 degrees), on a smith's anvil or a builder's trestle,
// and how far a builder stands from his site: his arms come up 0.8 m ahead as he swings, so he keeps half a metre clear.
const BLOW = { ahead: 0.808, right: 0.101, y: 0.758 }, CLEAR = 1.3;
// A trestle with a beam laid across it in front of a builder, its top just under where his blow lands.
function trestle() {
  const top = BLOW.y - 0.03, legs = [];
  for (const x of [-0.45, 0.45]) for (const s of [-1, 1]) legs.push(part(box(0.05, top - 0.04, 0.05), WOOD, { x, y: (top - 0.04) / 2, z: s * 0.09, rx: -s * 0.2 }));
  return mergeGeometries([...legs, part(box(1.2, 0.04, 0.12), WOOD, { y: top - 0.1 }), part(box(1.5, 0.1, 0.12), THATCH, { y: top - 0.05 })]);
}
// A walker's gait and its pace follow how fast he really covers the ground (faster on a road: economy.js walk),
// measured from where he has got to, so his feet keep pace (anim.js gaitFor).
function villagerClip(v, dt, town, rig) {
  if (dt > 0) {
    const moved = v.animX == null ? 0 : Math.hypot(v.x - v.animX, v.z - v.animZ) / dt;
    if (moved < 12) v.animV = (v.animV ?? moved) + (moved - (v.animV ?? moved)) * Math.min(1, dt * 6);   // (not a jump to a new spot)
    v.animX = v.x; v.animZ = v.z;
  }
  const g = v.v ? gaitFor(rig, v.carry ? ['CarryWalk', 'CarryRun'] : [['Walk','Road_Walk','Trail_Walk'][v.id % 3], 'Run'], Math.max(0.5, v.animV || v.v))
    : { name: v.cheering && clipOf(rig, 'Cheer') ? 'Cheer' : jobClip(v,town) || 'Idle', rate: 1 };
  if (g.name !== v.animName) {
    if (v.animName) { v.fromName = v.animName; v.fromT = v.animT; v.fade = 0; }
    v.animName = g.name;
  }
  v.animT = (v.animT ?? Math.random() * 3) + dt * g.rate;
  v.fade = (v.fade ?? FADE) + dt;
  v.fromT += dt;   // (the last clip plays on as it fades)
  return clipOf(rig, g.name) || clipOf(rig, 'Idle');
}
// How far a villager is still in the clip he is easing out of, 1 to 0 (villagerClip).
const fadeOf = v => v.fade < FADE ? 1 - v.fade / FADE : 0;

const TIMBER = '#8a6a48', SHINGLE = '#6d5a48', ROOF_RED = '#7a4a32', CRATE_WOOD = '#a07a4a', CRATE_BAND = '#5e4228';

function roof(w, d, h, color, y) {
  const g = new THREE.ConeGeometry(1, 1, 4);
  g.rotateY(Math.PI / 4);
  g.scale(w * 0.78, h, d * 0.78);
  return part(g, color, { y: y + h / 2 });
}
const cottage = (w, d, h, wall, top, at = {}) => [
  part(box(w, h, d), wall, { ...at, y: h / 2 }),
  (() => { const r = roof(w, d, h * 0.8, top, h); r.translate(at.x || 0, 0, at.z || 0); return r; })(),
];
const field = (color, rows) => {
  const parts = [part(box(17, 0.12, 17), color, { y: 0.06 })];
  for (let i = -3; i <= 3; i++) parts.push(part(box(16, 0.2, 0.7), rows, { y: 0.1, z: i * 2.3 }));
  return parts;
};
const chimney = (x, z) => part(cyl(0.55, 0.65, 4.2, 6), STONE_DARK, { x, y: 2.6, z });

const MODELS = {
  house: () => houseModel(),
  woodcutter: () => mergeGeometries([...cottage(4, 4, 2.4, TIMBER, THATCH),
    ...[0.3, 0.3, 0.85].map((y, i) => part(cyl(0.3, 0.3, 3, 6), WOOD, { x: 3.2, y, z: [-0.35, 0.35, 0][i], rx: Math.PI / 2 }))]),
  quarry: () => mergeGeometries([...cottage(4, 3.5, 2.2, '#8a8070', SHINGLE),
    part(box(1.2, 0.8, 1.2), STONE, { x: 3, y: 0.4, z: -0.7 }), part(box(1.2, 0.8, 1.2), STONE, { x: 3, y: 0.4, z: 0.7 }),
    part(box(1.2, 0.8, 1.2), STONE_DARK, { x: 3, y: 1.2, z: 0 })]),
  mine: () => mergeGeometries([...cottage(3, 3, 2, TIMBER, SHINGLE, { x: -1.5 }),
    part(box(2.4, 2.4, 1.2), DARK, { x: 1.8, y: 1.2, z: -1 }), part(box(3, 0.4, 1.6), WOOD, { x: 1.8, y: 2.6, z: -1 }),
    part(new THREE.ConeGeometry(1.2, 1.2, 6), '#8a4a32', { x: 1.6, y: 0.6, z: 1.6 })]),
  hunter: () => mergeGeometries([...cottage(4, 4, 2.4, '#7a6040', '#5e4a32'),
    part(box(0.15, 2, 0.15), WOOD, { x: 2.8, y: 1, z: -0.9 }), part(box(0.15, 2, 0.15), WOOD, { x: 2.8, y: 1, z: 0.9 }),
    part(box(0.05, 1.2, 1.7), LEATHER, { x: 2.8, y: 1.3 })]),
  farm: () => mergeGeometries([...field('#9c8446', '#c9b066'), ...cottage(3, 3, 2, TIMBER, THATCH, { x: 6.5, z: 6.5 })]),
  flax: () => mergeGeometries([...field('#5f7f62', '#86a8d8'), ...cottage(3, 3, 2, TIMBER, THATCH, { x: 6.5, z: 6.5 })]),
  carpenter: () => mergeGeometries([...cottage(5, 4, 2.6, PLASTER, ROOF_RED),
    ...[0, 1, 2, 3].map(i => part(box(2.6, 0.12, 0.9), '#c49a62', { x: 3.6, y: 0.1 + i * 0.14, z: 0 }))]),
  ropemaker: () => mergeGeometries([...cottage(3, 8, 2, TIMBER, THATCH), part(cyl(0.6, 0.6, 0.4, 10), '#c9b98a', { x: 2.4, y: 0.2 })]),
  smelter: () => mergeGeometries([...cottage(4, 4, 2.4, STONE, '#5f4a3a'), chimney(1.2, -1),
    part(box(1, 0.6, 0.2), '#ff8a3a', { y: 0.5, z: 2.05 })]),
  bowyer: () => mergeGeometries([...cottage(4, 4, 2.4, PLASTER, SHINGLE),
    part(box(0.12, 1.8, 0.12), WOOD, { x: 2.8, y: 0.9, z: -0.8 }), part(box(0.12, 1.8, 0.12), WOOD, { x: 2.8, y: 0.9, z: 0.8 }),
    part(box(0.08, 0.08, 1.8), WOOD, { x: 2.8, y: 1.7 }),
    ...[-0.5, 0, 0.5].map(z => part(box(0.05, 1.3, 0.05), '#5a3a22', { x: 2.85, y: 1.0, z }))]),
  weaponsmith: () => mergeGeometries([...cottage(4.5, 4, 2.5, STONE_DARK, '#4a4038'), chimney(-1.3, -1),
    part(box(0.6, 0.5, 0.3), DARK, { x: 3, y: 0.55 }), part(box(0.4, 0.3, 0.4), DARK, { x: 3, y: 0.15 })]),
  storehouse: () => mergeGeometries([...cottage(7, 5, 3, TIMBER, SHINGLE),
    part(box(2.2, 2.2, 0.1), DARK, { y: 1.1, z: 2.52 }),
    ...[[-2.6, 3.4], [-1.6, 3.6], [2.4, 3.4]].map(([x, z]) => part(box(0.9, 0.7, 0.8), CRATE_WOOD, { x, y: 0.35, z })),
    part(box(0.9, 0.7, 0.8), CRATE_WOOD, { x: -2.1, y: 1.05, z: 3.5 })]),
  barracks: () => mergeGeometries([...cottage(10, 6, 3, TIMBER, ROOF_RED),
    part(cyl(0.1, 0.1, 7, 4), WOOD, { x: 4, y: 3.5, z: 4 }), part(box(0.05, 1.4, 2.2), SIDE_COLORS[0], { x: 4, y: 6.2, z: 5.1 }),
    ...[-1, 0, 1].map(i => part(cyl(0.03, 0.03, 2.6, 4), WOOD, { x: -3 + i * 0.5, y: 1.3, z: 3.4, rx: 0.15 }))]),
};

// Two-toned peasants, built like the soldiers so they share a scale. The baked villager replaces them when loaded.
function peasant() {
  const gear = mergeGeometries([
    part(box(0.17, 0.8, 0.18), DARK, { x: -0.12, y: 0.4 }),
    part(box(0.17, 0.8, 0.18), DARK, { x: 0.12, y: 0.4 }),
    part(new THREE.SphereGeometry(0.15, 7, 5), SKIN, { y: 1.65 }),
  ]);
  const cloth = mergeGeometries([
    part(box(0.5, 0.75, 0.32), '#ffffff', { y: 1.13 }),
    part(box(0.13, 0.58, 0.14), '#ffffff', { x: -0.33, y: 1.15 }),
    part(box(0.13, 0.58, 0.14), '#ffffff', { x: 0.33, y: 1.15 }),
    part(new THREE.SphereGeometry(0.165, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), '#ffffff', { y: 1.69 }),
  ]);
  return { gear, cloth };
}

// What shows over the rim of a crate.
const CARRY = { wood: '#7a5a3a', stone: '#9a968e', food: '#a8463a', flax: '#7f9f5a', feathers: '#eeeae0', ore: '#8a4a32',
  planks: '#c49a62', string: '#d8cca0', iron: '#5a5e66', shields: '#8a5a3a', bows: '#5a3a22', arrows: '#d8c8a0', spears: '#9a9ca4', swords: '#b8bcc4' };

// A plain wooden crate with dark bands, carried in both hands or stacked by a door.
function crateModel() {
  return mergeGeometries([
    part(box(0.62, 0.42, 0.46), CRATE_WOOD, { y: 0.21 }),
    part(box(0.66, 0.07, 0.5), CRATE_BAND, { y: 0.05 }),
    part(box(0.66, 0.07, 0.5), CRATE_BAND, { y: 0.39 }),
    part(box(0.07, 0.44, 0.5), CRATE_BAND, { y: 0.21 }),
  ]);
}

export function deposit(kind, rand) {
  const parts = [];
  // (wyrdstone is drawn from its baked model; this is what stands in if that has not loaded: pale stone, violet veins)
  if (kind === 'wyrd') {
    for (let i = 0; i < 6; i++) {
      const g = new THREE.IcosahedronGeometry(0.8 + rand() * 1.2, 0);
      g.scale(1, 0.8 + rand() * 0.7, 1);
      parts.push(part(g, i % 3 ? '#cfd6d4' : '#9a7fc0', { x: (rand() - 0.5) * 4, y: 0.6, z: (rand() - 0.5) * 3, ry: rand() * 3 }));
    }
    return mergeGeometries(parts);
  }
  for (let i = 0; i < 6; i++) {
    const g = new THREE.IcosahedronGeometry(1.4 + rand() * 1.8, 0);
    g.scale(1, 0.6 + rand() * 0.5, 1);
    const color = kind === 'ore' ? (i % 2 ? '#8a4a32' : '#6e5e56') : (i % 2 ? STONE : STONE_DARK);
    parts.push(part(g, color, { x: (rand() - 0.5) * 6, y: 0.6, z: (rand() - 0.5) * 6, ry: rand() * 3 }));
  }
  return mergeGeometries(parts);
}

function iconTexture(icon, warn) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.beginPath();
  ctx.arc(64, 64, 55, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(24, 20, 16, 0.78)';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = warn ? '#ff9a4a' : 'rgba(224, 194, 122, 0.7)';
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  iconImage(icon, warn ? '#ffb27a' : '#f0dca8', img => { ctx.drawImage(img, 30, 30, 68, 68); tex.needsUpdate = true; });
  return tex;
}

function circle(radius, color, opacity) {
  const pts = [];
  for (let i = 0; i < 64; i++) pts.push(new THREE.Vector3(Math.sin(i / 64 * Math.PI * 2) * radius, 0, Math.cos(i / 64 * Math.PI * 2) * radius));
  const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthTest: false }));
  line.renderOrder = 4;
  return line;
}

export class TownView {
  constructor(scene, town, heightAt, rand) {
    Object.assign(this, { scene, town, heightAt });
    this.mat = wallLight(scene).on(snowy(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));   // (snow on the roofs in winter, torchlight on the walls by night)
    this.siteMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 0.55 });
    this.ruinMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, color: '#3a3430' });
    this.ghostMat = new THREE.MeshBasicMaterial({ color: '#7fe08a', transparent: true, opacity: 0.45, depthWrite: false });
    this.missMat = new THREE.MeshBasicMaterial({ color: '#ff6a5a', transparent: true, opacity: 0.45, depthWrite: false });
    this.geos = {};
    this.meshes = new Map();
    this.flaxStands = new Map();
    this.icons = {};

    // the keep grows through five levels with the village; see wantedKeepLevel()
    this.keepLevel = this.wantedKeepLevel();
    const keepGeo = heartModel(town.heart || town.kind, this.keepLevel);
    const keep = this.keep = new THREE.Mesh(keepGeo, this.mat);
    keep.position.set(0, heightAt(0, 0) - (keepGeo.userData.flagSeat?.y ? .04 : .5), 0);
    keep.castShadow = keep.receiveShadow = true;
    scene.add(keep);
    // Ground cover (scenery.js) comes off ground that something stands on.
    this.cover = scene.userData.cover;
    this.cover?.clear(0, 0, 16);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.4), new THREE.MeshLambertMaterial({ color: SIDE_COLORS[0], side: THREE.DoubleSide }));
    flag.position.set(2,heightAt(0,0)+(keepGeo.userData.flagSeat?.y??keepTop(keepGeo))+2.3,keepGeo.userData.flagSeat?.z||0);
    this.flag = poleFor(flag, 4, 2.4);
    scene.add(flag);

    for (const kind of ['rock', 'ore']) {
      for (const n of town.nodes[kind]) {
        const m = new THREE.Mesh(deposit(kind, rand), this.mat);
        m.position.set(n.x, heightAt(n.x, n.z) - 0.4, n.z);
        this.cover?.clear(n.x, n.z, 3.5);
        m.castShadow = m.receiveShadow = true;
        scene.add(m);
      }
    }

    // A lode's outcrop, and the diggings beside it while its holder has them dug (world/wyrd.js; nothing gathers here).
    const wy = town.wyrdSpot?.();
    if (wy) {
      const put = (geo, x, z, angle) => {
        const m = new THREE.Mesh(geo, this.mat);
        m.position.set(x, heightAt(x, z) - 0.2, z);
        m.rotation.y = angle;
        m.castShadow = m.receiveShadow = true;
        this.cover?.clear(x, z, 6);
        scene.add(m);
        return m;
      };
      put(buildingModel('wyrd.outcrop') || deposit('wyrd', rng(Math.round(wy.x * 7 + wy.z * 13))), wy.x, wy.z, Math.atan2(-wy.x, -wy.z));
      const works = buildingModel('wyrd.working');
      if (works) this.diggings = put(works, wy.dx, wy.dz, Math.atan2(-wy.dx, -wy.dz));
      else console.warn('[wyrd] no model for the diggings (building.wyrd.working): only the outcrop is drawn');
    }

    // Villagers: a full and a light pair when the baked villager loaded, handed out by distance each frame.
    const baked = unitModel('villager'), p = baked || peasant();
    // anim: a baked villager plays clips; each instance carries its own
    const anim = this.anim = baked?.anim && animReady() ? baked.anim : null;
    const folk = (geo, light = false, material = this.mat) => {
      const m = new THREE.InstancedMesh(anim ? animGeometry(geo, 600) : geo, anim ? animMaterial(material, { light }) : material, 600);
      if (anim) m.customDepthMaterial = animDepthMaterial(light);
      return m;
    };
    this.people = {
      crate: new THREE.InstancedMesh(crateModel(), this.mat, 600),
      carry: new THREE.InstancedMesh(new THREE.BoxGeometry(0.54, 0.08, 0.38), new THREE.MeshLambertMaterial(), 600)
    };
    this.civilianBatches = new Map();
    const assigned = new WeakMap();
    this.civilianFor = v => {
      if (assigned.has(v)) return assigned.get(v);
      const issue = fieldIssue('villager','none',false,v.id), id = issue.signature;
      if (!this.civilianBatches.has(id)) {
        const look = fieldModel(issue) || p;
        const material = look.fieldKit ? fieldSurface : this.mat;
        const batch = {rig:look.anim?.rig || 'male', gear:folk(look.gear,false,material), cloth:folk(look.cloth,false,material)};
        if (baked) { batch.gearLight = folk(look.gearLight,true,material); batch.clothLight = folk(look.clothLight,true,material); }
        for (const m of [batch.gear,batch.cloth,batch.gearLight,batch.clothLight].filter(Boolean)) {
          m.frustumCulled=false; m.castShadow=true; m.count=0; scene.add(m);
        }
        this.civilianBatches.set(id,batch);
      }
      const batch = this.civilianBatches.get(id);
      assigned.set(v,batch);
      return batch;
    };
    // each villager keeps one dye for life
    this.dyes = Array.from({ length: 600 }, (_, i) => new THREE.Color(DYES[i % DYES.length]).multiplyScalar(0.85 + rand() * 0.3));
    this.skins = Array.from({ length: 600 }, () => new THREE.Color().setScalar(0.9 + rand() * 0.2));
    // Crates stacked outside buildings, one for each ten goods held there.
    this.piles = new THREE.InstancedMesh(crateModel(), this.mat, 1200);
    this.piles.frustumCulled = false;
    this.piles.castShadow = this.piles.receiveShadow = true;
    this.piles.count = 0;
    // A trestle in front of each builder at his site.
    this.trestles = new THREE.InstancedMesh(trestle(), this.mat, 200);
    this.trestles.frustumCulled = false;
    this.trestles.castShadow = this.trestles.receiveShadow = true;
    this.trestles.count = 0;
    scene.add(this.piles, this.trestles);
    const c = new THREE.Color();
    for (let i = 0; i < 600; i++) {
      this.people.carry.setColorAt(i, c.set('#ffffff'));
    }
    for (const m of Object.values(this.people)) { m.frustumCulled = false; m.castShadow = true; m.count = 0; scene.add(m); }
    this.dummy = new THREE.Object3D();

    this.ghost = null;
    this.ghostRange = circle(1, '#ffffff', 0.5);
    this.territoryRing = circle(town.territory, '#ffd970', 0.35);
    this.territoryRing.position.y = heightAt(0, 0) + 1;
    this.selectRing = circle(1, '#ffd970', 0.9);
    this.findRing = circle(1, '#7fd0ff', 0.95);   // a deposit the Find button points at
    for (const o of [this.ghostRange, this.territoryRing, this.selectRing, this.findRing]) { o.visible = false; scene.add(o); }
    // By night, a torch on every standing building and two on the keep (look.js lamps).
    this.lights = lamps(scene, '#ffb25e');
    this.lightPools = torchPools(scene, heightAt);
    this.lightsKey = '';
  }

  // By night a torch on each standing building and two on the keep, on the face turned to the keep where it has a
  // wall there, else on a side: in a sconce on the wall, or on a post before it where there is no wall (a field, a
  // yard). Each lights the ground under it and the walls beside it (look.js).
  placeLights() {
    const torches = [], pools = [], lit = [], ray = new THREE.Raycaster(), from = new THREE.Vector3(), to = new THREE.Vector3(), dir = new THREE.Vector3();
    const put = (mesh, aside, high) => {
      const g = mesh.geometry, bb = g.boundingBox || (g.computeBoundingBox(), g.boundingBox);
      const wide = Math.max(bb.max.x, -bb.min.x), deep = Math.max(bb.max.z, -bb.min.z), far = wide + deep + 3;
      mesh.updateMatrixWorld();
      let hit = null;
      // [outward x, outward z, how far the building reaches that way]: its own front (+z) first, then its sides
      for (const [fx, fz, reach] of [[0, 1, bb.max.z], [1, 0, bb.max.x], [-1, 0, -bb.min.x]]) {
        const ax = fz * aside, az = fx * aside;
        mesh.localToWorld(from.set(ax + fx * far, high, az + fz * far));
        mesh.localToWorld(to.set(ax, high, az));
        dir.subVectors(to, from).normalize();
        ray.set(from, dir);
        const q = ray.intersectObject(mesh, false)[0];
        // a wall in the outer part of it, not something across an open yard
        if (q && far - q.distance > reach * 0.45) { hit = q; break; }
      }
      let x, y, z, stick;
      if (hit) {
        x = hit.point.x - dir.x * 0.32; z = hit.point.z - dir.z * 0.32; y = hit.point.y + 0.35; stick = 0.8;
      } else {
        mesh.localToWorld(from.set(aside, 0, deep + 0.5));
        mesh.localToWorld(to.set(aside, 0, 0));
        dir.subVectors(to, from).normalize();
        x = from.x; z = from.z; y = this.heightAt(x, z) + 2.1; stick = 1.82;
      }
      // (never lower than a man's head, nor sunk into a rise of the ground)
      y = Math.max(y, this.heightAt(x, z) + 1.5);
      torches.push({ x, y, z, size: 1.8, stick });
      pools.push({ x: x - dir.x * 0.8, z: z - dir.z * 0.8, radius: 5.5 });
      lit.push({ x, y, z, reach: 6.5 });
    };
    const keep = this.keep, kg = keep.geometry, kr = kg.boundingSphere || (kg.computeBoundingSphere(), kg.boundingSphere);
    for (const side of [-1, 1]) put(keep, side * Math.min(2.4, kr.radius * 0.3), 2.8);
    for (const [b, o] of this.meshes) {
      if (b.state !== 'active') continue;
      const g = o.mesh.geometry, box = g.boundingBox || (g.computeBoundingBox(), g.boundingBox);
      put(o.mesh, (box.max.x - box.min.x) * 0.2, Math.min(1.9, Math.max(0.8, box.max.y * 0.45)));
    }
    this.lights.set(torches);
    this.lightPools.set(pools);
    wallLight(this.scene).set('buildings', lit);
    this.torchPlaces = torches;   // (checks.js looks at them)
  }

  // The keep's level: see keepLevelOf.
  wantedKeepLevel() { return keepLevelOf(this.town); }

  // Houses come in three styles, picked per building. Buildings with upgrade levels (b.level 2 or 3) have a model for
  // each; a level without one keeps the one below.
  geo(kind, style = 0, level = 1, layout = chosenLayout(kind)) {
    if(layout && Object.hasOwn(layoutNames,kind))return buildingModel(kind+(level>1?'.'+level:''),layout);
    // The village chapel uses the monastery building kind. The abbey has its own model.
    const base = kind === 'house' ? `house.${style % HOUSE_STYLES}` : kind === 'monastery' ? 'chapel' : kind === 'cathedral' && !buildingModel('cathedral') ? 'monastery' : kind;
    for (let l = level; l > 1; l--) if (buildingModel(`${base}.${l}`)) return this.cached(`${base}.${l}`, () => kind === 'house' ? houseUpgraded(buildingModel(`${base}.${l}`), this.geo(kind, style, 1), l) : buildingModel(`${base}.${l}`));
    return this.cached(base, () => (kind === 'house' ? houseModel(style) : buildingModel(base) || buildingModel(kind)) || campModel(kind) || (MODELS[kind] || MODELS.storehouse)());
  }
  placedGeo(b){
    const base=this.geo(b.kind,b.style,b.level,chosenLayout(b.kind));
    if(b.B.gather?.node!=='field')return quarryFrame(base);
    // The furrows follow the same earth the worker walks on, even on a sloping plot.
    const g=base.clone(),p=g.attributes.position,co=Math.cos(b.angle),sn=Math.sin(b.angle),h=this.heightAt(b.x,b.z);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      p.setY(i,p.getY(i)+this.heightAt(b.x+co*x+sn*z,b.z-sn*x+co*z)-h);
    }
    g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
  }
  cached(key, make) { return this.geos[key] || (this.geos[key] = make()); }

  // How far a builder at the site steps in toward its middle (or back, below 0) to stand CLEAR of it: where the line
  // from him to the middle meets the model's footprint or its scaffold (fx.js), whichever reaches further out.
  stepIn(v, site) {
    const o = this.meshes.get(site);
    if (!o) return 0;
    const g = o.mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const B = g.boundingBox, dx = v.x - site.x, dz = v.z - site.z, d = Math.hypot(dx, dz);
    if (d < 1e-6) return 0;
    const c = Math.cos(site.angle), sn = Math.sin(site.angle), lx = (dx * c - dz * sn) / d, lz = (dx * sn + dz * c) / d;   // (into the model's own frame)
    const edge = Math.min(Math.abs(lx) > 1e-6 ? (lx > 0 ? B.max.x : -B.min.x) / Math.abs(lx) : Infinity, Math.abs(lz) > 1e-6 ? (lz > 0 ? B.max.z : -B.min.z) / Math.abs(lz) : Infinity);
    const scaffold = ((site.B.radius || 4) * 0.72 + 0.08) / Math.max(Math.abs(lx), Math.abs(lz));
    return Math.max(-1, Math.min(1, d - Math.max(edge, scaffold) - CLEAR));
  }
  icon(b, warn) {
    const key = b.kind + (warn ? '!' : '');
    return this.icons[key] || (this.icons[key] = iconTexture(b.B.icon, warn));
  }

  // Show where a building would go: green if it fits, red if not.
  showGhost(kind, at, ok) {
    if (!kind || !at) {
      if (this.ghost) this.ghost.visible = false;
      this.ghostRange.visible = this.territoryRing.visible = false;
      return;
    }
    if (!this.ghost || this.ghost.userData.kind !== kind) {
      if (this.ghost) this.scene.remove(this.ghost);
      this.ghost = new THREE.Mesh(this.geo(kind), this.ghostMat);
      this.ghost.userData.kind = kind;
      this.scene.add(this.ghost);
    }
    if(layoutNames[kind])this.ghost.geometry=this.geo(kind,0,1,chosenLayout(kind));
    this.ghost.visible = true;
    this.ghost.position.set(at.x, this.heightAt(at.x, at.z), at.z);
    this.ghost.rotation.y = Math.atan2(-at.x, -at.z);
    this.ghostMat.color.set(ok ? '#7fe08a' : '#ff6a5a');
    const g = BUILDINGS[kind].gather;
    this.ghostRange.visible = !!(g && g.range);
    if (g && g.range) {
      this.ghostRange.scale.setScalar(g.range);
      this.ghostRange.position.set(at.x, this.heightAt(at.x, at.z) + 0.8, at.z);
    }
    this.territoryRing.visible = true;
  }

  // The Find button: ring a deposit for a few seconds.
  markDeposit(node) { this.found = { node, until: performance.now() + 8000 }; }

  // A whole template's layout while it is being placed: one ghost for every building, in
  // the colour of whether it can be laid down now.
  showGhosts(list, ok) {
    this.ghosts ??= [];
    while (this.ghosts.length < list.length) {
      const m = new THREE.Mesh(undefined, this.ghostMat);
      this.scene.add(m);
      this.ghosts.push(m);
    }
    this.ghosts.forEach((m, i) => {
      const s = list[i];
      m.visible = !!s;
      if (!s) return;
      const layout=layoutNames[s.kind]?chosenLayout(s.kind):0;
      if (m.userData.kind !== s.kind || m.userData.layout!==layout) { m.geometry = this.geo(s.kind,0,1,layout); m.userData.kind = s.kind; m.userData.layout=layout; }
      m.material = s.miss ? this.missMat : this.ghostMat;
      m.position.set(s.x, this.heightAt(s.x, s.z), s.z);
      m.rotation.y = Math.atan2(-s.x, -s.z);
    });
    if (!list.length) return;
    this.ghostMat.color.set(ok ? '#7fe08a' : '#ff6a5a');
    this.territoryRing.visible = true;
  }

  update(selected, hoverAt = null, man = null) {
    const town = this.town;
    // While you storm a place its defenders wear their house's colour.
    const homeDye = town.ownerDye?.() || SIDE_COLORS[0];
    if (town.battle) {
      const dyes=town.battle.sideColors ||= [...SIDE_COLORS];
      dyes[0]=town.hostile ? town.assaultDye?.() || SIDE_COLORS[0] : homeDye;
      dyes[1]=town.hostile?.color || SIDE_COLORS[1];
    }
    // A place being stormed flies its owner's colours until it is yours.
    const flag = town.flagColor || homeDye;
    if (flag !== this.flagShown) { this.flagShown = flag; this.flag.material.color.set(flag); }
    const level = this.wantedKeepLevel();
    if (level !== this.keepLevel) {
      this.keepLevel = level;
      this.keep.geometry = heartModel(town.heart || town.kind, level);
      const kg=this.keep.geometry;
      this.flag.position.set(2,this.heightAt(0,0)+(kg.userData.flagSeat?.y??keepTop(kg))+2.3,kg.userData.flagSeat?.z||0);
    }
    const lightsKey = town.buildings.map(b => (b.state || '-')[0] + (b.level || 1)).join('') + level;
    if (lightsKey !== this.lightsKey) { this.lightsKey = lightsKey; this.placeLightsSoon = true; }
    for (const [b, o] of this.meshes) {
      if (!b.removed) continue;
      this.scene.remove(o.mesh, o.icon);
      if(b.B.gather?.node==='field')o.mesh.geometry.dispose();
      for(const stand of o.stations)this.scene.remove(stand);
      if(o.hoist)this.scene.remove(o.hoist);
      this.meshes.delete(b);
    }
    for (const b of town.buildings) {
      let o = this.meshes.get(b);
      if (!o) {
        b.style ??= Math.floor(this.town.rand ? this.town.rand() * HOUSE_STYLES : Math.random() * HOUSE_STYLES);
        const mesh = new THREE.Mesh(this.placedGeo(b), this.siteMat);
        mesh.position.set(b.x, this.heightAt(b.x, b.z) - 0.1, b.z);
        mesh.rotation.y = b.angle;
        mesh.castShadow = mesh.receiveShadow = true;
        const icon = new THREE.Sprite(new THREE.SpriteMaterial({ sizeAttenuation: false, depthTest: false, transparent: true }));
        icon.scale.set(0.028, 0.028, 1);
        icon.renderOrder = 9;
        icon.position.set(b.x, this.heightAt(b.x, b.z) + (b.B.radius > 5 ? 6 : 7.5), b.z);
        this.scene.add(mesh, icon);
        this.meshes.set(b, o = { mesh, icon, state: null, warn: null, level: b.level || 1 });
        this.cover?.clear(b.x, b.z, b.B.radius + 1);
        o.stations=[];
        o.workLevel=0;

      }
      if ((b.level || 1) !== o.level) { o.level=b.level||1;if(b.B.gather?.node==='field')o.mesh.geometry.dispose();o.mesh.geometry=this.placedGeo(b); }
      if (b.state === 'site') o.mesh.scale.y = Math.max(0.08, b.progress);
      if(b.kind==='quarry' && o.level>=2){
        if(!o.hoist){
          const root=new THREE.Group(),h=quarryHoist(this.mat);root.add(h);
          root.position.copy(o.mesh.position);root.rotation.y=b.angle;
          this.scene.add(root);o.hoist=root;root.userData.pose=h.userData.pose;
        }
        o.hoist.visible=b.state==='active';o.hoist.userData.pose(b.hoistTime||0);
      }else if(o.hoist){this.scene.remove(o.hoist);o.hoist=null;}
      if(b.kind==='farm'){
        const strokes=[];
        if(b.state==='active')for(const v of b.workers){
          if(v.v || v.animName!=='Hoe' || v.hidden || !v.task?.spot || jobClip(v,town)!=='Hoe')continue;
          const clip=clipOf(this.civilianFor(v).rig,'Hoe');
          if(clip)strokes.push({spot:v.task.spot,phase:(v.animT||0)*clip.fps/clip.frames});
        }
        brushWheat(o.mesh.geometry,this.geo(b.kind,b.style,b.level),b,strokes);
      }
      if(b.B.recipes){
        const count=b.state==='active'?Math.max(1,b.workers.length):0;
        if(o.workLevel!==o.level){for(const stand of o.stations)this.scene.remove(stand);o.stations=[];o.workLevel=o.level;}
        while(o.stations.length>count)this.scene.remove(o.stations.pop());
        for(let i=0;i<count;i++){
          let stand=o.stations[i];
          if(!stand){
            stand=stationObject(b.kind,this.mat);
            const at=workPlace(b,i);
            stand.position.set(at.x,b.kind==='market'?o.mesh.position.y:this.heightAt(at.x,at.z),at.z);stand.rotation.y=at.yaw;
            this.scene.add(stand);o.stations.push(stand);this.cover?.clear(at.x,at.z,.95);
          }
          const hand=b.workers[i];
          if(hand?.atDoor && !hand.v && jobClip(hand,town) && stand.userData.pose){
            const rig=this.civilianFor(hand).rig,clip=clipOf(rig,villageJobs[b.kind][0]);
            if(clip)stand.userData.pose((hand.animT||0)*clip.fps/clip.frames,rig);
          }else stand.userData.rest?.();
        }
      }
      if (o.state !== b.state) {
        o.state = b.state;
        o.mesh.material = b.state === 'site' ? this.siteMat : b.state === 'ruined' ? this.ruinMat : this.mat;
        o.mesh.scale.y = b.state === 'ruined' ? 0.3 : b.state === 'site' ? o.mesh.scale.y : 1;
      }
      const warn = b.state === 'active' && /^(No workers|Waiting|Nothing)/.test(b.status);
      if (o.warn !== warn || !o.icon.material.map) {
        o.warn = warn;
        o.icon.material.map = this.icon(b, warn);
        o.icon.material.needsUpdate = true;
      }
      o.icon.material.opacity = b.state === 'active' ? 1 : 0.55;
      // A pin only where it says something: a building with a problem, one being built or
      // broken, the one under the pointer or selected (Manager, 2026-11-22: twenty pins over a
      // captured village drowned the town).
      const problem = warn || b.state !== 'active' || /^(No haulers|Yard full|Store full|Deposit worked out|Game hunted out|No trees left)/.test(b.status || '');
      const near = hoverAt && Math.hypot(b.x - hoverAt.x, b.z - hoverAt.z) < (b.B.radius || 4) + 1.5;
      o.problem = problem; o.pointed = near || b === selected;
    }
    // Past a few problems they fold into the stuck line (townlabels.js): then only the pointed-at pin shows.
    // A stuck building wears the round badge instead (townlabels.js), so its pin stays down.
    let problems = 0;
    for (const [b, o] of this.meshes) if (o.problem && !b.badged) problems++;
    for (const [b, o] of this.meshes) o.icon.visible = o.pointed || (o.problem && !b.badged && problems <= 6);

    const f = this.found, fl = f && performance.now() < f.until;
    this.findRing.visible = !!fl;
    if (fl) {
      this.findRing.scale.setScalar(5 + 1.5 * Math.sin(performance.now() / 180));
      this.findRing.position.set(f.node.x, this.heightAt(f.node.x, f.node.z) + 0.6, f.node.z);
    }
    this.selectRing.visible = !!selected || !!man && !man.hidden;
    if (selected) {
      this.selectRing.scale.setScalar(selected.B.radius + 2);
      this.selectRing.position.set(selected.x, this.heightAt(selected.x, selected.z) + 0.5, selected.z);
    } else if (man) {
      const at = this.standing(man);
      this.selectRing.scale.setScalar(1.1);
      this.selectRing.position.set(at.x, man.y + 0.15, at.z);
    }

    // Villagers: a gentle bob when walking, a working rhythm when at a task. Rebels wear red.
    const d = this.dummy, P = this.people, c = this.color || (this.color = new THREE.Color());
    const cam = LOD.camera?.position, near2 = LOD.near * LOD.near;
    for (const batch of this.civilianBatches.values()) {
      batch.gear.count=batch.cloth.count=0;
      if (batch.gearLight) batch.gearLight.count=batch.clothLight.count=0;
    }
    let visible = 0, k = 0, t = 0;
    for(const stand of this.flaxStands.values())stand.visible=false;
    const dt = Math.min(0.5, Math.max(0, town.time - (this.animAt ?? town.time)));   // anim (a frame at 4x is up to 0.4 s: town.js)
    this.animAt = town.time;
    for (const v of town.villagers) {
      if (v.hidden || v.state === 'soldier' || visible >= 600) continue;
      visible++;
      const batch = this.civilianFor(v);
      const bob = this.anim ? 0 : Math.abs(Math.sin(v.phase)) * 0.1;
      const clip = this.anim && villagerClip(v, dt, town, batch.rig);   // anim
      const was = clip && fadeOf(v) > 0 ? clipOf(batch.rig, v.fromName) : null;   // anim
      // a builder at his site steps in or back from where he stands (economy.js doBuild) to stand CLEAR of it, his
      // trestle in front of him where the blow lands
      const atSite = clip && v.state === 'build' && !v.v && v.site?.state === 'site', stepTo = atSite ? this.stepIn(v, v.site) : 0;
      v.stepIn = (v.stepIn || 0) + (stepTo - (v.stepIn || 0)) * Math.min(1, dt * 4);
      d.position.set(v.x + Math.sin(v.yaw) * v.stepIn, v.y + bob, v.z + Math.cos(v.yaw) * v.stepIn);
      if(v.atDoor && !v.v && v.state==='work' && v.job?.kind==='market' && !v.task?.kind)d.position.y=this.meshes.get(v.job).mesh.position.y;
      if(clip && v.task?.spot?.hoist && v.task.phase==='gather' && ['Walk','Idle'].includes(v.animName)){
        v.animT=(v.job.hoistTime||0)*.86*1.57/(gaitSpeed(batch.rig,'Walk')||1.3);
        v.fade=FADE;
        d.position.y=this.meshes.get(v.job).mesh.position.y+treadHeight(batch.rig,v.animName,v.animT,v.yaw-(v.job.angle||0));
      }
      d.rotation.set(0, v.yaw, 0);
      if(clip && v.animName==='Hoe' && v.job?.kind==='farm'){
        const reach=1.16, rise=this.heightAt(v.x+reach*Math.sin(v.yaw),v.z+reach*Math.cos(v.yaw))-v.y;
        d.rotateX(-Math.atan2(rise,reach));
      }
      d.scale.setScalar(1);
      if(clip && v.animName==='PullFlax'){
        let stand=this.flaxStands.get(v);
        if(!stand){stand=stationObject('flax',this.mat);this.flaxStands.set(v,stand);this.scene.add(stand);}
        stand.visible=true;stand.position.copy(d.position);stand.rotation.copy(d.rotation);
        stand.userData.pose(v.animT*clip.fps/clip.frames,batch.rig);
      }
      if (atSite && t < 200) {
        const s = stepTo + BLOW.ahead, x = v.x + Math.sin(v.yaw) * s - Math.cos(v.yaw) * BLOW.right, z = v.z + Math.cos(v.yaw) * s + Math.sin(v.yaw) * BLOW.right;
        d.position.set(x, this.heightAt(x, z), z);
        d.updateMatrix();
        this.trestles.setMatrixAt(t++, d.matrix);
        d.position.set(v.x + Math.sin(v.yaw) * v.stepIn, v.y + bob, v.z + Math.cos(v.yaw) * v.stepIn);
      }
      d.updateMatrix();
      const light = batch.gearLight && cam && d.position.distanceToSquared(cam) > near2;
      const gear = light ? batch.gearLight : batch.gear, cloth = light ? batch.clothLight : batch.cloth;
      const i = v.id % 600, slot = gear.count++;
      cloth.count = gear.count;
      gear.setMatrixAt(slot,d.matrix); cloth.setMatrixAt(slot,d.matrix);
      gear.setColorAt(slot,v.state === 'rebel' ? REBEL : this.skins[i]);
      cloth.setColorAt(slot,v.state === 'rebel' ? REBEL : this.dyes[i]);
      if (clip) for (const mesh of [gear,cloth]) {
        setClip(mesh.geometry,slot,clip,v.animT);
        setBlend(mesh.geometry,slot,was,v.fromT,fadeOf(v));
      }
      // Anything carried goes in a crate held in front, its contents showing over the rim; a baked villager carries
      // it in the shoulder sack that the carrying clips show (anim)
      // A cart's load (a storehouse hauler's, more than a crate) shows as a bigger crate even on a baked villager.
      const cart = v.carry && v.load && v.load.n > crate(v.carry);
      if (v.carry && (!this.anim || cart)) {
        d.position.set(v.x + Math.sin(v.yaw) * (cart ? 0.6 : 0.42), v.y + bob + 0.92, v.z + Math.cos(v.yaw) * (cart ? 0.6 : 0.42));
        d.scale.setScalar(cart ? 1.5 : 1);
        d.updateMatrix();
        P.crate.setMatrixAt(k, d.matrix);
        d.position.y += 0.4;
        d.updateMatrix();
        P.carry.setMatrixAt(k, d.matrix);
        P.carry.setColorAt(k, c.set(CARRY[v.carry] || '#ffffff'));
        d.scale.setScalar(1);
        k++;
      }
    }
    for(const [worker,stand] of this.flaxStands)if(!stand.visible){this.scene.remove(stand);this.flaxStands.delete(worker);}
    P.crate.count = P.carry.count = k;
    this.trestles.count = t;
    if (this.placeLightsSoon) { this.placeLightsSoon = false; this.placeLights(); }
    this.updatePiles();
    if (this.diggings) this.diggings.visible = !!town.wyrdDigging?.();
    if (this.walker) this.stepMage(dt);
    fxFor(this.scene, this.heightAt).town(town, this.meshes);   // fx: scaffolds, dust, fire and smoke, chimneys
    const figures = [...this.civilianBatches.values()].flatMap(b => [b.gear,b.cloth,b.gearLight,b.clothLight]).filter(m => m?.count);
    for (const m of [...Object.values(P), ...figures]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      if (m.geometry.attributes.aAnim) m.geometry.attributes.aAnim.needsUpdate = m.geometry.attributes.aAnimH.needsUpdate = true;   // anim
    }
  }

  // The first mage walks out of the Academy's door to the square by the keep, stands a while and is gone into the
  // village (world/wyrd.js firstMage). A figure only: the person is in the world's list.
  mageWalk(sex) {
    const b = this.town.buildings.find(o => o.kind === 'academy' && o.state === 'active');
    const key = sex === 'f' ? 'mage_wizard_f' : 'mage_wizard', baked = fieldModel(fieldIssue('mage','none',false,0,{donor:key,female:sex === 'f'})) || unitModel(key);
    if (!b || !this.anim || !baked?.anim) { console.warn(`[wyrd] the new mage could not be shown walking out (${!b ? 'no Academy here' : `no model unit.${key}`})`); return; }
    const make = (geo, color) => {
      const m = new THREE.InstancedMesh(animGeometry(geo, 1), animMaterial(this.mat), 1);
      m.customDepthMaterial = animDepthMaterial(false);
      m.frustumCulled = false;
      m.castShadow = true;
      m.setColorAt(0, new THREE.Color(color));
      this.scene.add(m);
      return m;
    };
    const door = { x: b.x + Math.sin(b.angle) * (b.B.radius + 0.8), z: b.z + Math.cos(b.angle) * (b.B.radius + 0.8) };
    const a = Math.atan2(b.x, b.z);
    this.walker = { rig: baked.anim.rig, meshes: [make(baked.gear, '#ffffff'), make(baked.cloth, SIDE_COLORS[0])],
      v: { ...door, y: this.heightAt(door.x, door.z), yaw: b.angle, v: 0, phase: 0 }, to: { x: Math.sin(a) * 15, z: Math.cos(a) * 15 }, t: 0, stood: 0 };
  }

  stepMage(dt) {
    const W = this.walker, there = dt > 0 ? this.town.walk(W.v, W.to.x, W.to.z, dt) : false;
    const name = there || W.stood ? 'Stand' : 'March_Upright', clip = clipOf(W.rig, name);
    if (there || W.stood) W.stood += dt;
    W.t += name === 'Stand' ? dt : dt * (W.v.v || 1) / (gaitSpeed(W.rig, name) || 1.3);
    const d = this.dummy;
    d.position.set(W.v.x, W.v.y, W.v.z);
    d.rotation.set(0, W.v.yaw, 0);
    d.scale.setScalar(1);
    d.updateMatrix();
    for (const m of W.meshes) {
      m.setMatrixAt(0, d.matrix);
      setClip(m.geometry, 0, clip, W.t);
      m.instanceMatrix.needsUpdate = m.geometry.attributes.aAnim.needsUpdate = m.geometry.attributes.aAnimH.needsUpdate = true;
    }
    if (W.stood > 20 || W.t > 120) {
      for (const m of W.meshes) this.scene.remove(m);
      this.walker = null;
    }
  }

  updatePiles() {
    const d = this.dummy, town = this.town;
    let k = 0;
    for (const b of [town.keep, ...town.buildings]) {
      if (b.state !== 'active' || !b.store) continue;
      const total = Object.values(b.store).reduce((n, x) => n + x, 0);
      const max = b === town.keep ? 24 : b.B.storage ? 18 : 9;
      const count = Math.min(max, Math.ceil(total / 10 - 0.05));
      // Stacked beside the door, three to a row and up to three high.
      const a = b === town.keep ? 0.5 : b.angle, side = a + Math.PI / 2;
      const r = b === town.keep ? 13.5 : b.B.radius + 1.6;
      const dock=b.kind==='storehouse'||(b===town.keep&&this.keep.geometry.userData.flagSeat)?workPlace(b):null;
      for (let i = 0; i < count && k < 1200; i++) {
        const col = i % 3, row = Math.floor(i / 3) % 2, level = Math.floor(i / 6);
        const off = 1.6 + col * 0.7, out = r + row * 0.55;
        const x=dock?dock.x+Math.cos(b.angle)*(1.32+col*.63)+Math.sin(b.angle)*row*.58:b.x+Math.sin(a)*out+Math.sin(side)*off;
        const z=dock?dock.z-Math.sin(b.angle)*(1.32+col*.63)+Math.cos(b.angle)*row*.58:b.z+Math.cos(a)*out+Math.cos(side)*off;
        d.position.set(x, this.heightAt(x, z) + level * 0.44, z);
        d.rotation.set(0, a, 0);
        d.scale.setScalar(1.15);
        d.updateMatrix();
        this.piles.setMatrixAt(k++, d.matrix);
      }
    }
    d.scale.setScalar(1);
    this.piles.count = k;
    this.piles.instanceMatrix.needsUpdate = true;
  }

  // The villager under a click at ground point `p` (a villager's card, world/folk.js): one within `radius` of the
  // point, or whose body the click's line of sight passes through. Never one indoors, nor a soldier (he is his
  // regiment's).
  villagerAt(p, radius, eye) {
    let best = null, bd = Infinity;
    for (const v of this.town.villagers) {
      if (v.hidden || v.state === 'soldier') continue;
      const at = this.standing(v), feet = Math.hypot(at.x - p.x, at.z - p.z);
      let d = feet <= radius ? feet : Infinity;
      if (eye) {
        // how near the line from the eye to the point passes his body, measured at a few heights from his feet up
        const to = this.va ||= new THREE.Vector3(), q = this.vb ||= new THREE.Vector3();
        to.set(p.x, this.heightAt(p.x, p.z), p.z).sub(eye).normalize();
        for (let h = 0.2; h <= 1.7; h += 0.3) {
          q.set(at.x, v.y + h, at.z).sub(eye);
          const through = Math.sqrt(Math.max(0, q.lengthSq() - q.dot(to) ** 2));
          if (through <= 0.6) d = Math.min(d, through);
        }
      }
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }
  // Where a villager is drawn (a builder steps in or back from where he stands).
  standing(v) { return { x: v.x + Math.sin(v.yaw) * (v.stepIn || 0), z: v.z + Math.cos(v.yaw) * (v.stepIn || 0) }; }

  buildingAt(p) {
    let best = null, bd = Infinity;
    for (const b of [...this.town.buildings, this.town.keep]) {
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (d < b.B.radius + 1.5 && d < bd) { bd = d; best = b; }
    }
    return best;
  }
}
