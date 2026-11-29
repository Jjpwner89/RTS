// The V3 lineup: the mages (and what else V3 adds) beside the soldiers, drawn by the game's own model and clip code
// (src/models.js, src/anim.js), so it shows what a battle would. Reads nothing from a save and writes nothing.
//   ?show=lineup|mages|riders|turn|seq|far|works (&work=academy &view=front|three|town)   &unit=mage_wizard &clip=Cast &t=1.2 &dist=420 &still=1
// window.lineup.show(spec) draws any arrangement (for pictures taken from a script).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { unitModel, buildingModel } from '../../src/models.js';
import * as A from '../../src/anim.js';
import { SIDE_COLORS } from '../../src/view.js';

const q = new URLSearchParams(location.search);
const MAGES = ['mage_cleric', 'mage_cleric_f', 'mage_wizard', 'mage_wizard_f', 'mage_sorcerer', 'mage_sorcerer_f', 'mage_shaman', 'mage_frost', 'mage_frost_f'];
const RIDERS = ['mage_cleric_horse', 'mage_wizard_horse', 'mage_sorcerer_horse'];
const NAMES = { mage_cleric: 'cleric', mage_cleric_f: 'cleric (woman)', mage_wizard: 'wizard', mage_wizard_f: 'wizard (woman)', mage_sorcerer: 'sorcerer', mage_sorcerer_f: 'sorcerer (woman)',
  mage_shaman: 'shaman', mage_frost: 'frost mage', mage_frost_f: 'frost mage (woman)', mage_cleric_horse: 'cleric, mounted', mage_wizard_horse: 'wizard, mounted', mage_sorcerer_horse: 'sorcerer, mounted',
  spear: 'spearman', knight: 'knight', horse: 'horse', frostgiant: 'frost giant',
  'house.0': 'house', 'keep.5': 'castle keep', cathedral: 'cathedral', academy: 'Academy', observatory: 'Observatory', conclave: 'Conclave (round lodge)', 'conclave.longhall': 'Conclave (hall)', 'conclave.quiet': 'Conclave, quiet slate', 'conclave.quiet.brown': 'Conclave, quiet brown', 'conclave.tower': 'Conclave (dark tower)', 'conclave.hall': 'Conclave (dark hall)', 'house.0.3': 'house', 'house.1.2': 'house', 'conclave.timber': 'Conclave (first, timber)', jarlhall: "jarl's hall", northhold: 'northern hold', winterthrone: "Winter Throne's hall", 'wyrd.outcrop': 'wyrdstone outcrop', 'wyrd.working': 'wyrdstone working' };
// the quiet Conclave among the town it should pass in
function quietView(view, conclaves = ['conclave']) {
  const names = ['house.0.3', ...conclaves, 'house.1.2', 'observatory', 'cathedral', 'academy'];
  if (view === 'town') return { works: { names, gap: 5 }, cam: { dist: 120, pitch: 0.32 + (120 - 18) / 402 * 0.85, fov: 45, target: [0, 1.5, 0] }, caption: 'the town camera as it starts (120 m)' };
  return { works: { names, gap: 5, yaw: -38 }, cam: { dist: 125, pitch: 0.3, fov: 35, target: [0, 10, 0] }, caption: 'three-quarter' };
}
const WORKS = ['academy', 'observatory', 'conclave', 'wyrd.outcrop', 'wyrd.working'];
// a work beside the cathedral, the keep and a house, seen from the front, three-quarter on, or as the town camera has it
function worksView(work, view) {
  const names = ['house.0', 'keep.5', 'cathedral', ...(work === 'cathedral' ? [] : [work])];
  if (view === 'town') return { works: { names, gap: 6 }, cam: { dist: 120, pitch: 0.32 + (120 - 18) / 402 * 0.85, fov: 45, target: [0, 1.5, 0] }, caption: `${NAMES[work]}: the town camera as it starts (120 m)` };
  return { works: { names, gap: 6, yaw: view === 'front' ? 0 : -38 }, cam: { dist: 150, pitch: view === 'front' ? 0.06 : 0.28, fov: 35, target: [0, 13, 0] }, caption: `${NAMES[work]}: ${view === 'front' ? 'front' : 'three-quarter'}` };
}

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);
const labels = new CSS2DRenderer();
Object.assign(labels.domElement.style, { position: 'absolute', top: '0', left: '0', pointerEvents: 'none' });
document.body.appendChild(labels.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#cdd8de');
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 3000);
const controls = new OrbitControls(camera, renderer.domElement);
scene.add(new THREE.HemisphereLight('#fff8e8', '#6b6250', 1.5));
const sun = new THREE.DirectionalLight('#fff3dc', 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#8f9a6a' }));
ground.receiveShadow = true;
scene.add(ground);

const baseGear = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const baseCloth = SIDE_COLORS.map(c => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, color: c }));
const stage = new THREE.Group();
scene.add(stage);
let figures = [], playing = false, clock = 0;

// Only the horse's part of a rider's model, to stand a bare horse in the line.
function horseOnly(geo) {
  const B = geo.attributes.aBones, ix = geo.index ? geo.index.array : [...Array(B.count).keys()], keep = [];
  for (let i = 0; i < ix.length; i += 3) if (B.getX(ix[i]) >= 128) keep.push(ix[i], ix[i + 1], ix[i + 2]);
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a);
  g.setIndex(keep);
  g.userData = geo.userData;
  return g;
}
const HORSE_FOR = { Ride_Idle: 'Idle', Ride_Cast: 'Idle', Ride_Trot: 'Trot', Ride_Gallop: 'Gallop', Ride_Charge: 'Gallop', Ride_Fall: 'Death' };

function figure({ unit, x = 0, z = 0, y = 0, yaw = 0, clip, t, side = 0, lod = 'full', name }) {
  const bare = unit === 'horse', model = unitModel(bare ? 'lightcav' : unit);
  if (!model?.anim) { console.warn(`v3 lineup: no model unit.${unit} in assets/models.glb`); return; }
  const info = model.anim, c = A.clipOf(info.rig, clip && A.clipOf(info.rig, clip) ? clip : info.rest);
  if (clip && !A.clipOf(info.rig, clip)) console.warn(`v3 lineup: the ${info.rig} skeleton has no '${clip}' clip; ${unit} shows ${info.rest}`);
  const light = lod !== 'full', suffix = lod === 'full' ? '' : lod === 'light' ? 'Light' : 'Far';
  const meshes = [];
  for (const part of ['gear', 'cloth']) {
    let geo = model[part + suffix];
    if (!geo) continue;
    if (bare) geo = horseOnly(geo);
    const m = new THREE.InstancedMesh(A.animGeometry(geo, 1), A.animMaterial(part === 'gear' ? baseGear : baseCloth[side], { light }), 1);
    m.setMatrixAt(0, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw * Math.PI / 180), new THREE.Vector3(1, 1, 1)));
    m.customDepthMaterial = A.animDepthMaterial(light);
    m.frustumCulled = false;
    m.castShadow = lod !== 'far';
    stage.add(m);
    meshes.push(m);
  }
  const hc = info.horse ? A.clipOf('horse', HORSE_FOR[clip] || 'Idle') : null;
  figures.push({ meshes, c, hc, t: t ?? 0 });
  if (name !== false) {
    const d = document.createElement('div');
    d.className = 'lab';
    d.textContent = name || NAMES[unit] || unit;
    const l = new CSS2DObject(d);
    l.position.set(x, -0.35, z);
    stage.add(l);
  }
}
function pose() {
  for (const f of figures) for (const m of f.meshes) {
    const at = c => c.loop ? (f.t + clock) % c.duration : playing ? Math.min((f.t + clock) % (c.duration + 0.8), c.duration) : Math.min(f.t, c.duration);
    A.setClip(m.geometry, 0, f.c, at(f.c));
    if (f.hc) A.setClip(m.geometry, 0, f.hc, at(f.hc), true);
    m.geometry.attributes.aAnim.needsUpdate = true;
    m.geometry.attributes.aAnimH.needsUpdate = true;
  }
}
// A stretch of stone wall and its gate behind the line, at the battle's measurements.
function walls(z) {
  for (const [name, x] of [['wall.stone', -10], ['gate.stone', 0], ['gate.stone.door', 0], ['wall.stone', 10]]) {
    const geo = buildingModel(name);
    if (!geo) { console.warn(`v3 lineup: no model ${name}`); continue; }
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    m.position.set(x, 0, z);
    m.rotation.y = Math.PI;   // (a wall's outer face is toward -z)
    m.castShadow = m.receiveShadow = true;
    stage.add(m);
  }
}

// A row of buildings (the game's models), `gap` metres between their sides, each turned `yaw` degrees where it stands.
function buildings(names, { yaw = 0, gap = 5 } = {}) {
  const list = names.map(n => ({ n, geo: buildingModel(n) })).filter(b => b.geo || console.warn(`v3 lineup: no model building.${b.n}`));
  for (const b of list) { b.geo.computeBoundingBox(); const s = b.geo.boundingBox.getSize(new THREE.Vector3()); b.w = Math.max(s.x, s.z); b.h = s.y; }
  let x = -(list.reduce((n, b) => n + b.w, 0) + gap * (list.length - 1)) / 2;
  for (const b of list) {
    const m = new THREE.Mesh(b.geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    m.position.set(x + b.w / 2, 0, 0);
    m.rotation.y = yaw * Math.PI / 180;
    m.castShadow = m.receiveShadow = true;
    stage.add(m);
    const d = document.createElement('div');
    d.className = 'lab';
    d.textContent = `${NAMES[b.n] || b.n} · ${b.w.toFixed(0)} m wide, ${b.h.toFixed(0)} m high`;
    const l = new CSS2DObject(d);
    l.position.set(x + b.w / 2, -1.5, b.w / 2 + 2);
    stage.add(l);
    x += b.w + gap;
  }
}
// units: figure() specs; cam: { target: [x, y, z], dist, yaw, pitch (radians), fov }; wall: z of a wall behind them.
function show({ units = [], works, cam = {}, wall, caption, size = [innerWidth, innerHeight] }) {
  for (const o of [...stage.children]) { stage.remove(o); o.element?.remove(); }
  figures = [];
  clock = 0;
  for (const u of units) figure(u);
  if (wall != null) walls(wall);
  if (works) buildings(works.names, works);
  renderer.setSize(...size);
  labels.setSize(...size);
  const { target = [0, 1.2, 0], dist = 14, yaw = 0, pitch = 0.12, fov = 35 } = cam, T = new THREE.Vector3(...target);
  camera.fov = fov;
  camera.aspect = size[0] / size[1];
  camera.updateProjectionMatrix();
  camera.position.set(T.x + Math.sin(yaw) * Math.cos(pitch) * dist, T.y + Math.sin(pitch) * dist, T.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  controls.target.copy(T);
  controls.update();
  const span = Math.min(90, Math.max(8, dist * 0.8));
  sun.target.position.copy(T);
  sun.position.copy(T).add(new THREE.Vector3(-0.5, 1, 0.8).multiplyScalar(span * 1.5));
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 0.5, far: span * 4 });
  sun.shadow.camera.updateProjectionMatrix();
  document.getElementById('caption').textContent = caption || '';
  draw();
  return figures.length;
}
function draw() { pose(); renderer.render(scene, camera); labels.render(scene, camera); }

// ---- the views ----
const row = (list, gap, z = 0, more = {}) => list.map((u, i) => ({ unit: u, x: (i - (list.length - 1) / 2) * gap, z, ...more }));
// The battle camera as controls.js places it at a distance (18 to 420 m): low up close, steeper zoomed out.
const battleCam = dist => ({ dist, pitch: 0.32 + (dist - 18) / 402 * 0.85, fov: 45, target: [0, 1.5, 0] });
const lodAt = dist => dist < 45 ? 'full' : dist < 100 ? 'light' : 'far';
const unit = q.get('unit') || 'mage_wizard', clip = q.get('clip') || undefined, t = q.has('t') ? +q.get('t') : undefined;
// every look a named person can be given (lineup/people.js), men in front, women behind, on foot or mounted
const MEN_LOOKS = ['lord', 'oldlord', 'heir', 'steward', 'captain', 'knight', 'marshal', 'chaplain', 'huntsman', 'courtier', 'squire', 'veteran'];
const WOMEN_LOOKS = ['lady', 'dowager', 'heiress', 'chatelaine', 'captain', 'knight', 'shieldmaiden', 'abbess', 'huntress', 'courtier', 'maiden', 'widow'];
function peopleView(sex, riding, side = 0) {
  const roles = sex === 'f' ? WOMEN_LOOKS : MEN_LOOKS, gap = riding ? 2.4 : 1.35;
  // (two rows of six, the first six in front)
  return { units: roles.map((r, i) => ({ unit: `person_${sex}_${r}${riding ? '_horse' : ''}`, x: (i % 6 - 2.5) * gap + (i < 6 ? 0 : gap / 2), z: i < 6 ? 2.2 : -2.6, yaw: riding ? -35 : -14, side, name: r })),
    cam: { dist: riding ? 22 : 13.5, target: [0, riding ? 1.5 : 0.9, 0], pitch: 0.3 }, caption: `${sex === 'f' ? 'women' : 'men'}${riding ? ', mounted' : ' on foot'}: house colour blue` };
}
const VIEWS = {
  people: () => peopleView(q.get('sex') || 'm', q.get('riding') === '1'),
  works: () => worksView(q.get('work') || WORKS[0], q.get('view') || 'three'),
  lineup: () => ({ units: row(['spear', 'knight', 'horse', 'mage_cleric', 'mage_wizard', 'mage_sorcerer', 'mage_shaman', 'mage_frost'], 2.2, 0, { yaw: -18, clip, t }), cam: { dist: 24, target: [0, 1.3, 0] } }),
  mages: () => ({ units: row(MAGES, 1.5, 0, { clip, t }), cam: { dist: 20, target: [0, 1.25, 0] } }),
  riders: () => ({ units: row(['knight', ...RIDERS], 2.6, 0, { yaw: -35, clip: clip, t }), cam: { dist: 17, target: [0, 1.6, 0] } }),
  turn: () => ({ units: [0, -90, 180, -40].map((yaw, i) => ({ unit, x: (i - 1.5) * (unit === 'frostgiant' ? 6 : /horse/.test(unit) ? 3 : 1.8), yaw, clip, t, name: ['front', 'side', 'back', 'three-quarter'][i] })),
    cam: unit === 'frostgiant' ? { dist: 44, target: [0, 2.8, 0] } : { dist: /horse/.test(unit) ? 18 : 12, target: [0, /horse/.test(unit) ? 1.6 : 1.3, 0] } }),
  seq: () => {
    const info = unitModel(unit)?.anim, c = info && A.clipOf(info.rig, clip || info.rest), n = 6, wide = unit === 'frostgiant' ? 6.5 : 2.2;
    return { units: Array.from({ length: n }, (_, i) => ({ unit, x: (i - (n - 1) / 2) * wide, yaw: +(q.get('yaw') || -55), clip, t: c ? c.duration * i / (c.loop ? n : n - 1) : 0, name: c ? `${(c.duration * i / (c.loop ? n : n - 1)).toFixed(2)} s` : '' })),
      cam: unit === 'frostgiant' ? { dist: 66, target: [0, 2.8, 0] } : { dist: 22, target: [0, 1.4, 0] }, caption: `${NAMES[unit] || unit}: ${clip || info?.rest}` };
  },
  far: () => {
    // a company's worth of soldiers with a mage of each school among them, seen as the battle camera sees them
    const dist = +(q.get('dist') || 420), lod = lodAt(dist), units = [];
    const among = ['mage_cleric', 'mage_wizard', 'mage_sorcerer', 'mage_shaman', 'mage_frost'];
    for (let r = 0; r < 4; r++) for (let i = 0; i < 20; i++) units.push({ unit: 'spear', x: (i - 9.5) * 1.3, z: -r * 1.4, lod, name: false });
    among.forEach((u, i) => units.push({ unit: u, x: (i - 2) * 5.2, z: 2.2, lod, name: false }));
    among.forEach((u, i) => units.push({ unit: u, x: (i - 2) * 5.2 + 0.65, z: -2.1, lod, name: false }));
    return { units, cam: battleCam(dist), caption: `battle camera at ${dist} m (${lod} models). Mages: front rank and third rank, left to right cleric, wizard, sorcerer, shaman, frost` };
  },
};
window.lineup = { quietView, show, VIEWS, row, battleCam, lodAt, worksView, peopleView, draw, NAMES, THREE, scene, camera };
const name = VIEWS[q.get('show')] ? q.get('show') : 'lineup';
show(VIEWS[name]());
for (const b of document.querySelectorAll('[data-show]')) b.onclick = () => { q.set('show', b.dataset.show); location.search = q.toString(); };
controls.addEventListener('change', () => { renderer.render(scene, camera); labels.render(scene, camera); });
// (still pictures unless asked to play)
if (q.get('still') !== '1') {
  playing = true;
  let last = performance.now();
  renderer.setAnimationLoop(now => { clock += Math.min(0.05, (now - last) / 1000); last = now; controls.update(); draw(); });
}
window.lineup.stop = () => { playing = false; renderer.setAnimationLoop(null); clock = 0; };
window.lineup.ready = true;
