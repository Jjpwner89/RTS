// The muster field: every kind of soldier in the game marching round a parade ground under its banner,
// to look over up close. Pick one from the list to see it turn on a plinth, or follow its regiment.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createStage } from './stage.js';
import { drawGround, plantTrees, drawTrees } from './terrain.js';
import { unitModel, soldierLook, soldierModelKey, hasLevels, hasLeatherHelms, LEATHER_HELMS, helmForSlot, buildingModel, ARMOUR_LEVELS, HAS_SHIELD } from './models.js';
import { choiceFor, saveChoice, optionsFor, musterLook, kitsAvailable, fieldPresets, helmetsInRank, outfitsInRank, outfitName, equipmentLabel } from './muster-kits.js';
import { columns, levelsFor, kitsFor, issueName, distribute } from './column-outfits.js';
import { ico } from './icons.js';
import { TYPES } from './battle.js';
import { WOOD, soldierClip } from './view.js';
import { animGeometry, animMaterial, animDepthMaterial, setClip } from './anim.js';
import { PACE } from './pace.js';
import { menu } from './ui/menu.js';
menu.use({});   // the parade has nothing to save: Quit just goes

const COLOURS = ['#3d6fd6', '#c8423a', '#d6a93d', '#4f8f4a', '#7a4fa8'];
const LORDS = {
  lord: { key: 'lord', name: 'Lord in the field', role: 'A great lord riding with the army in bright plate and a coronet, a bannerman beside him with the house banner' },
  lady: { key: 'lady', name: 'Lady in the field', role: 'A great lady riding with the army in bright plate and a coronet, a bannerman beside her with the house banner' },
};
// The order of march, and the heading each kind is listed under
const GROUPS = [
  ['Lords', T => LORDS[T.key]],
  ['Horse', T => T.mounted],
  ['Foot', T => !T.mounted && !T.engine && !T.range && T.key !== 'wardog'],
  ['Bows and javelins', T => T.range && !T.engine],
  ['Hounds', T => T.key === 'wardog'],
  ['Engines', T => T.engine],
];
const kinds = [...Object.values(LORDS), ...Object.values(TYPES),{key:'villager',name:'Farmers and townsfolk',armour:'none',role:'People of the village'}];
const ORDER = GROUPS.flatMap(([title, test]) => kinds.filter(test).map(T => ({ T, title })))
  .filter((e, i, all) => all.findIndex(o => o.T.key === e.T.key) === i);

// ---- the parade ground: a long oval track, the plinth in the middle ----
const L = 120, R = 38, TRACK = 2 * L + 2 * Math.PI * R;
const PLINTH = new THREE.Vector3(0, 0, 0);
function along(s) {
  s = ((s % TRACK) + TRACK) % TRACK;
  if (s < L) return { x: -L / 2 + s, z: R, tx: 1, tz: 0 };
  s -= L;
  if (s < Math.PI * R) { const a = Math.PI / 2 - s / R; return { x: L / 2 + R * Math.cos(a), z: R * Math.sin(a), tx: Math.sin(a), tz: -Math.cos(a) }; }
  s -= Math.PI * R;
  if (s < L) return { x: L / 2 - s, z: -R, tx: -1, tz: 0 };
  s -= L;
  const a = -Math.PI / 2 - s / R;
  return { x: -L / 2 + R * Math.cos(a), z: R * Math.sin(a), tx: Math.sin(a), tz: -Math.cos(a) };
}

const stage = createStage(document.getElementById('view'));
const scene = stage.scene, camera = stage.camera, flat = () => 0;
const reviewLight=new THREE.DirectionalLight(0xfff4e2,1.75);
scene.add(reviewLight,reviewLight.target);
drawGround(scene, flat, 11);
const insideField = (x, z) => Math.abs(x) < L / 2 + R + 30 && Math.abs(z) < R + 30;
drawTrees(scene, flat, plantTrees(11, insideField, 0.42, 900));
scene.add(trackMesh(), plinthMesh());

const gearMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const clothMat = gearMat.clone();
const flagMat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
const fieldGear=gearMat.clone(), fieldCloth=clothMat.clone();
fieldGear.side=fieldCloth.side=THREE.DoubleSide;
fieldGear.map=new THREE.TextureLoader().load(new URL('../assets/muster-mail.png',import.meta.url).href);
fieldGear.map.wrapS=fieldGear.map.wrapT=THREE.RepeatWrapping;
fieldGear.userData.ringWeave=true;
const lookOf = (key, kit) => musterLook(key,kit,soldierLook(key,kit) || unitModel('spear'),kit?.female&&key!=='lady'?unitModel('person_f_maiden'):null);
function disposePart(part) {
  for(const mesh of [part.gear,part.cloth])if(mesh){mesh.removeFromParent();mesh.dispose();}
  if(part.geos)for(const geo of [...part.geos.full,...part.geos.light])geo.dispose();
}

function trackMesh() {
  const pos = [], idx = [], W = 9, N = 240;
  for (let i = 0; i <= N; i++) {
    const p = along(i / N * TRACK);
    pos.push(p.x - p.tz * W, 0.04, p.z + p.tx * W, p.x + p.tz * W, 0.04, p.z - p.tx * W);
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#8a7552', polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide }));
  m.receiveShadow = true;
  return m;
}
function plinthMesh() {
  const g = new THREE.Group(), stone = new THREE.MeshLambertMaterial({ color: '#a59d8c', flatShading: true });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5, 0.5, 12), stone); base.position.y = 0.25;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.3, 0.4, 12), stone); top.position.y = 0.7;
  for (const m of [base, top]) { m.castShadow = m.receiveShadow = true; g.add(m); }
  g.position.copy(PLINTH);
  return g;
}

// ---- the regiments ----
// They all march at the foot soldiers' walk (pace.js), horse and hound keeping step; an animated man's gait follows it.
const MARCH = PACE.foot;
const parade = { time: 0, winner: null }, clip = {};   // the stand-in battle soldierClip reads, and its answer
// Each regiment is a block of figures in its own instanced meshes; slots are places in the block,
// measured back from the front rank and across from the middle.
function blockSlots(files, ranks, dx, dz) {
  const out = [];
  for (let r = 0; r < ranks; r++) for (let f = 0; f < files; f++) out.push({ x: (f - (files - 1) / 2) * dx, z: -r * dz });
  return out;
}
const regiments = [];
let front = 0;
for (const { T } of ORDER) {
  const reg = { T, parts: [], s: 0, flag: null };
  // an animated soldier (models.js look.anim) marches in his clips, each man his own stand-in for the battle's
  // soldier (view.js soldierClip); the rest keep a marching bob. Both wear light models till followed (setDetail).
  const meshes = (model, slots, opts = {}) => {
    const anim = model.anim, n = slots.length;
    const m = { slots, model, ...opts, anim, gear: new THREE.InstancedMesh(model.gearLight || model, gearMat, n) };
    if (model.clothLight) m.cloth = new THREE.InstancedMesh(model.clothLight, clothMat, n);
    if (anim) {
      m.men = slots.map(() => ({ reg: { T }, v: MARCH, alive: true }));
      m.geos = { full: [animGeometry(model.gear, n), animGeometry(model.cloth, n)], light: [animGeometry(model.gearLight, n), animGeometry(model.clothLight, n)] };
    }
    for (const x of [m.gear, m.cloth]) if (x) { x.castShadow = true; x.frustumCulled = false; scene.add(x); }
    setDetail(m, false);
    reg.parts.push(m);
    return m;
  };
  function marchingRegiment(slots, gait) {
    reg.redress=(kit,full=false,column=null)=>{
      reg.kit={...kit};
      for(const part of reg.parts)disposePart(part);
      reg.parts.length=0;
      if(column){
        const {variants,slots:places}=column;
        const groups=distribute(places,variants,column.shuffle);
        for(const [n,v] of variants.entries()){
          const group=groups[n];
          if(group.length)meshes(lookOf(T.key,v),group,{gait,kit:v});
        }
      }else if(kit.outfit==='issued' && hasLeatherHelms(T.key,kit.armour??T.armour) && !kit.fixedHelm){
        for(let helm=0;helm<LEATHER_HELMS.length;helm++){
          const men=slots.filter((_,i)=>helmForSlot(i)===helm);
          if(men.length)meshes(lookOf(T.key,{...kit,helm}),men,{gait});
        }
      } else {
        const helmets=helmetsInRank(T.key,kit),outfits=outfitsInRank(kit);
        const count=Math.max(helmets.length,outfits.length);
        for(let n=0;n<count;n++){
          const group=count===1?slots:slots.filter((_,i)=>(i+Math.floor(i/4))%count===n);
          const helmet=helmets[n%helmets.length],outfit=outfits[n%outfits.length];
          if(group.length)meshes(lookOf(T.key,{...kit,helmet,outfit}),group,{gait});
        }
      }
      reg.parts.forEach(part=>setDetail(part,full));
    };
    reg.redress(choiceFor(T.key));
  }
  let depth;
  if (LORDS[T.key]) { marchingRegiment([{x:0,z:0}],'horse'); depth=4; }
  else if (T.engine) {
    const geo = buildingModel('siege.' + T.engine.kind);
    if (!geo) continue;
    meshes(geo, [{ x: 0, z: 0 }], { gait: 'engine', lift: T.engine.kind === 'ladder' ? 1.55 : 0 });
    const arm = buildingModel(`siege.${T.engine.kind}.arm`), at = { mangonel: { y: 0.75, z: 1.27 }, trebuchet: { y: 6.71, z: 0.88 } }[T.engine.kind];
    if (arm && at) meshes(arm, [{ x: 0, z: at.z }], { gait: 'engine', lift: at.y });
    const back = T.engine.kind === 'trebuchet' ? -5.5 : T.engine.kind === 'ladder' ? -1 : -3.4;
    const crew = T.engine.kind === 'ladder' ? [{ x: 0.9, z: -1.5 }, { x: -0.9, z: -4 }, { x: 0.9, z: -6.5 }] : blockSlots(3, 2, 1.4, 1.4).map(p => ({ x: p.x, z: p.z + back }));
    const engineParts=reg.parts.length;
    reg.redress=(kit,full=false,column=null)=>{
      reg.kit={...kit};
      for(const part of reg.parts.splice(engineParts))disposePart(part);
      if(column){
        column.variants.forEach((v,n)=>{
          const group=crew.filter((_,i)=>i%column.variants.length===n);
          if(group.length)meshes(lookOf('villager',v),group,{gait:'foot',kit:v});
        });
      }else meshes(lookOf(T.key),crew,{gait:'foot'});
      reg.parts.forEach(part=>setDetail(part,full));
    };
    reg.redress(choiceFor(T.key));
    depth = 9;
  } else if (T.lone) { marchingRegiment([{x:0,z:0}],T.mounted?'horse':'foot');depth=T.mounted?4:2; }
  else if (T.key === 'wardog') { marchingRegiment(blockSlots(4,2,1.3,1.6),'dog'); depth=4; }
  else if (T.mounted) { marchingRegiment(blockSlots(3, 2, 2.6, 3.6), 'horse'); depth = 8; }
  else { marchingRegiment(blockSlots(4, 3, 1.5, 1.7), 'foot'); depth = 5.5; }
  // the regiment's banner, carried at its left front (a lord's bannerman carries the house banner in the model)
  if (!LORDS[T.key]) {
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.05, 10, 1), flagMat);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 4.6, 6), new THREE.MeshLambertMaterial({ color: WOOD }));
    flag.castShadow = pole.castShadow = true;
    scene.add(flag, pole);
    reg.flag = { flag, pole, base: flag.geometry.attributes.position.array.slice(), x: -3.6, z: T.engine ? 2 : 1 };
  }
  reg.s = front;
  reg.depth = depth;
  const rows=reg.parts.flatMap(part=>part.slots.map(slot=>slot.z));
  reg.centerZ=rows.length?(Math.min(...rows)+Math.max(...rows))/2:0;
  front -= depth + 7;
  regiments.push(reg);
}

const dummy = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);
function placeFigure(reg, part, slot, i, t) {
  // each figure follows the track from its own place in the column, so the block bends round the turns
  // Wrap rows behind the spectator and at the far end of the approach.
  const at=mode==='column'?45+((reg.s+slot.z-45)%42+42)%42:reg.s+slot.z;
  const p = along(at), yaw = Math.atan2(p.tx, p.tz);
  const nx = p.tz, nz = -p.tx;   // to the figure's right
  const phase = t * (part.gait === 'dog' ? 9 : part.gait === 'horse' ? 4.4 : 6.2) + i * 1.7 + reg.s * 0.3;
  let y = part.lift || 0, roll = 0, pitch = 0;
  if (part.anim) {
    const k = soldierClip(part.men[i], parade, part.anim, clip);
    for (const x of [part.gear, part.cloth]) if (x) { setClip(x.geometry, i, k.c, k.t); setClip(x.geometry, i, k.hc, k.ht, true); }
  } else if (part.gait === 'foot') { y += Math.abs(Math.sin(phase)) * 0.09; roll = Math.sin(phase) * 0.045; }
  else if (part.gait === 'horse') { y += Math.abs(Math.sin(phase)) * 0.12; pitch = Math.sin(phase * 2) * 0.025; roll = Math.sin(phase) * 0.02; }
  else if (part.gait === 'dog') { y += Math.abs(Math.sin(phase)) * 0.1; pitch = Math.sin(phase) * 0.06; }
  else if (part.gait === 'engine') { y += Math.abs(Math.sin(t * 2.1 + slot.z)) * 0.03; roll = Math.sin(t * 1.3 + reg.s) * 0.012; }
  dummy.position.set(p.x + nx * slot.x, y, p.z + nz * slot.x);
  dummy.rotation.set(pitch, yaw, roll, 'YXZ');
  dummy.updateMatrix();
  part.gear.setMatrixAt(i, dummy.matrix);
  part.cloth?.setMatrixAt(i, dummy.matrix);
}
function placeFlag(reg, t) {
  const F = reg.flag, p = along(reg.s + F.z), yaw = Math.atan2(p.tx, p.tz), nx = p.tz, nz = -p.tx;
  const x = p.x + nx * F.x, z = p.z + nz * F.x, bob = Math.abs(Math.sin(t * 6.2 + reg.s)) * 0.08;
  F.pole.position.set(x, 2.3 + bob, z);
  F.flag.position.set(x, 3.95 + bob, z);
  // the cloth streams back from the pole, rippling in the wind of the march
  F.flag.rotation.set(0, yaw + Math.PI / 2, 0);
  const a = F.flag.geometry.attributes.position, b = F.base;
  for (let i = 0; i < a.count; i++) {
    const u = b[i * 3] + 0.85;   // 0 at the pole
    a.setX(i, b[i * 3] + 0.85);
    a.setZ(i, Math.sin(u * 3.2 - t * 7 + reg.s) * 0.13 * u);
  }
  a.needsUpdate = true;
  F.flag.geometry.computeVertexNormals();
}

// ---- the plinth: one figure in full detail, slowly turning ----
const shown = new THREE.Group();
let kit;   // the armour and shield shown on the plinth
shown.position.set(PLINTH.x, 0.9, PLINTH.z);
scene.add(shown);
let plinthMan = null;
function showOnPlinth(T) {
  for (const c of [...shown.children]) {
    shown.remove(c);
    if(c.isInstancedMesh){c.dispose();c.geometry.dispose();}
  }
  plinthMan = null;
  if (T.engine) {
    const geo = buildingModel('siege.' + T.engine.kind);
    if (geo) shown.add(new THREE.Mesh(geo, gearMat));
    const arm = buildingModel(`siege.${T.engine.kind}.arm`), at = { mangonel: { y: 0.75, z: 1.27 }, trebuchet: { y: 6.71, z: 0.88 } }[T.engine.kind];
    if (arm && at) { const m = new THREE.Mesh(arm, gearMat); m.position.set(0, at.y, at.z); shown.add(m); }
  } else {
    const M = lookOf(T.key, kit);
    if (M.anim) {   // he stands at ease in his clip, as on the march
      plinthMan = { man: { reg: { T }, v: 0, alive: true }, anim: M.anim, meshes: [[M.gear, M.fieldKit?fieldGear:gearMat], [M.cloth, M.fieldKit?fieldCloth:clothMat]].map(([g, m]) => {
        const x = new THREE.InstancedMesh(animGeometry(g, 1), animMaterial(m), 1);
        x.customDepthMaterial = animDepthMaterial();
        shown.add(x);
        return x;
      }) };
    } else shown.add(new THREE.Mesh(M.gear, gearMat), new THREE.Mesh(M.cloth, clothMat));
  }
  shown.traverse(m => { m.castShadow = true; });
}

// ---- camera, picking and the list ----
const controls = new OrbitControls(camera, stage.renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minDistance = 1.30; controls.maxDistance = 320;
camera.position.set(-30, 45, 105);
controls.target.set(0, 0, 0);
controls.autoRotate = true; controls.autoRotateSpeed = 0.35;
let mode = 'field', picked = null, followed = null;
const fly = { from: null, to: null, t: 1 };
function flyTo(target, offset) {
  fly.from = { target: controls.target.clone(), cam: camera.position.clone() };
  fly.to = { target: target.clone(), cam: target.clone().add(offset) };
  fly.t = 0;
}

const list = document.getElementById('troops'), card = document.getElementById('card');
let lastGroup = null;
for (const { T, title } of ORDER) {
  if (!regiments.some(r => r.T === T)) continue;
  if (title !== lastGroup) { lastGroup = title; list.insertAdjacentHTML('beforeend', `<h4>${title}</h4>`); }
  const b = document.createElement('button');
  b.dataset.key = T.key;
  b.innerHTML = `<b>${T.name}</b><small>${T.role || ''}</small>`;
  b.onclick = () => pick(T);
  list.append(b);
}
const stat = (label, v) => v === undefined ? '' : `<span><small>${label}</small><b>${v}</b></span>`;
function pick(T,selection) {
  leaveColumn();
  const reg=regiments.find(r=>r.T===T);
  kit={...(selection||reg.kit||choiceFor(T.key))};
  kit.armour??=T.armour;
  const options=optionsFor(T.key);
  picked = T; followed = null; mode = 'plinth';
  document.body.classList.remove('list-open');
  for (const b of list.querySelectorAll('button')) b.classList.toggle('on', b.dataset.key === T.key);
  const tall = T.engine?.kind === 'trebuchet' ? 9 : T.mounted || LORDS[T.key] ? 2.6 : T.engine ? 3.5 : 1.3;
  // on a narrow screen the card covers the lower half, so the figure is framed higher up
  const low = innerWidth < 700 ? tall * 0.55 : 0;
  flyTo(new THREE.Vector3(PLINTH.x, 0.9 + tall * 0.75 - low, PLINTH.z), new THREE.Vector3(tall * 1.5 + 0.6, tall * 0.35 + 0.3, tall * 2.3 + 1));
  controls.autoRotate = false;
  card.hidden = false;
  const match=Object.entries(fieldPresets).find(([,p])=>p.unit===T.key && p.outfit===kit.outfit && p.helmet===kit.helmet && p.weapon===kit.weapon && (p.shieldType||'issued')===kit.shieldType && kit.shield && !kit.mixed && !kit.varied);
  presetMenu.value=match?.[0]||'';
  const model = soldierModelKey(T.key);
  card.innerHTML = `<h3>${T.name}</h3><p>${T.role || ''}</p>` + (LORDS[T.key] ? '' : `<div class="stats">${stat('Men', T.count)}${stat('Health', T.hp)}${stat('Attack', T.atk)}${stat('Defence', T.def)}${stat('Speed', T.speed)}${stat('Range', T.range)}${stat('Morale', T.morale)}</div>`)
    + (options ? '<div class="field-kit"><label>Outfit <select data-fit></select></label><label>Helmet <select data-field-helm></select></label><label>Weapon <select data-weapon></select></label><label>Shield <select data-field-shield></select></label><label class="rank-option"><input type="checkbox" data-mixed> Mix helmets in this rank</label><label class="rank-option"><input type="checkbox" data-varied> Mix outfits in this rank</label></div>' : '')
    + (hasLevels(model) ? `<div class="kit">${ARMOUR_LEVELS.map(l => `<button data-armour="${l}" title="${l === 'none' ? 'No armour' : l[0].toUpperCase() + l.slice(1)}">${ico('armour-' + l)}</button>`).join('')}${HAS_SHIELD[model] ? `<button data-shield title="Shields">${ico('shields')}</button>` : ''}</div>` : '')
    + (hasLeatherHelms(T.key, 'leather') ? `<label class="helmet-choice" hidden>Helmet <select data-helm>${LEATHER_HELMS.map((name, i) => `<option value="${i}">${name}</option>`).join('')}</select></label>` : '')
    + `<div class="acts"><button data-act="follow">Follow on the march</button><button data-act="inspect" hidden>Inspect soldier</button><button data-act="helmet" hidden>Inspect helmet</button><button data-act="field">The whole field</button></div><a data-review target="_blank" rel="noopener" hidden>Review and keep this model ↗</a><small data-save-note role="status"></small>`;
  const helmet=card.querySelector('[data-helm]'), fit=card.querySelector('[data-fit]');
  const helm=card.querySelector('[data-field-helm]'), weapon=card.querySelector('[data-weapon]');
  const fieldShield=card.querySelector('[data-field-shield]'),mixed=card.querySelector('[data-mixed]'),varied=card.querySelector('[data-varied]');
  function fill(select,items,label,value) {
    select.add(new Option(label,'issued'));
    if(select===fit){
      const recommended=document.createElement('optgroup'),other=document.createElement('optgroup');
      recommended.label='For this unit';other.label='Other fitted outfits';
      for(const [id,name] of items)(options.recommended.has(id)?recommended:other).append(new Option(name,id));
      select.append(recommended,other);
    }else for(const [id,name] of items)select.add(new Option(name,id));
    select.value=value;
  }
  if(options){
    fill(fit,options.outfits,'Standard issue',kit.outfit);
    fill(helm,options.helmets,'As worn with outfit',kit.helmet);
    fill(weapon,options.weapons,'Unit’s usual weapon',kit.weapon);
    fill(fieldShield,[...options.shields,['none','No shield']],'Unit’s usual shield',kit.shield?kit.shieldType:'none');
    fieldShield.onchange=()=>{kit.shield=fieldShield.value!=='none';kit.shieldType=kit.shield?fieldShield.value:'issued';update();};
    varied.checked=kit.varied;varied.onchange=()=>{kit.varied=varied.checked;update();};
    mixed.checked=kit.mixed;
    mixed.onchange=()=>{kit.mixed=mixed.checked;update();};
    fit.onchange=()=>{kit.outfit=fit.value;update();};
    helm.onchange=()=>{kit.helmet=helm.value;update();};
    weapon.onchange=()=>{kit.weapon=weapon.value;update();};
  }
  if(helmet){helmet.value=String(kit.helm);helmet.onchange=()=>{kit.helm=Number(helmet.value);kit.fixedHelm=true;update();};}
  const mark=()=>{
    const issued=kit.outfit==='issued';
    const review=card.querySelector('[data-review]');
    const local=['127.0.0.1','localhost'].includes(location.hostname);
    review.hidden=issued||!local;
    if(!review.hidden){
      const id=presetMenu.value||'armory-'+kit.outfit;
      review.href='http://127.0.0.1:8881/tools/review-feed.html#'+new URLSearchParams({scope:'wardrobe',card:id});
      review.textContent=presetMenu.value?'Review and keep this model ↗':'Review the base outfit ↗';
    }
    if(fieldShield)fieldShield.value=kit.shield?kit.shieldType:'none';
    card.querySelector('[data-act=helmet]').hidden=issued||!options;
    if(fit){helm.parentElement.hidden=issued;weapon.parentElement.hidden=issued||!options.weapons.length;fieldShield.parentElement.hidden=issued||!options.shields.length;mixed.parentElement.hidden=varied.parentElement.hidden=issued||!!LORDS[T.key]||T.lone;}
    if(helmet)helmet.parentElement.hidden=!issued||kit.armour!=='leather';
    for(const b of card.querySelectorAll('[data-armour]')){
      b.hidden=!issued;b.classList.toggle('on',b.dataset.armour===kit.armour);
    }
    const sb=card.querySelector('[data-shield]');
    if(sb){sb.hidden=!issued;sb.classList.toggle('on',kit.shield);sb.innerHTML=ico(kit.shield?'shields':'no-shield');}
  };
  function update(){
    const exact=Object.entries(fieldPresets).find(([,p])=>p.unit===T.key && p.outfit===kit.outfit && p.helmet===kit.helmet && p.weapon===kit.weapon && (p.shieldType||'issued')===kit.shieldType && kit.shield && !kit.mixed && !kit.varied);
    presetMenu.value=exact?.[0]||'';
    const saved=saveChoice(T.key,kit);mark();reg.redress?.(kit,mode==='follow');
    showOnPlinth(T);
    card.querySelector('[data-save-note]').textContent=saved?'':'Choices apply for this visit. Browser storage is unavailable.';
  }
  for(const b of card.querySelectorAll('[data-armour]'))b.onclick=()=>{kit.armour=b.dataset.armour;update();};
  const sb=card.querySelector('[data-shield]');
  if(sb)sb.onclick=()=>{kit.shield=!kit.shield;update();};
  mark();showOnPlinth(T);
  if(!kitsAvailable)card.querySelector('[data-save-note]').textContent='Field equipment could not load. Reload to try again.';
  card.querySelector('[data-act="follow"]').onclick=()=>follow(reg);
  card.querySelector('[data-act="inspect"]').onclick=()=>pick(T);
  card.querySelector('[data-act="helmet"]').onclick=()=>{
    pick(T,kit);
    const g=plinthMan?.meshes[0].geometry;
    if(!g)return;
    const p=g.attributes.position,bones=g.attributes.aBones,shift=g.attributes.aShift;
    const box=new THREE.Box3(),v=new THREE.Vector3();
    for(let i=0;i<p.count;i++)if(bones.getX(i)===7&&Math.abs(shift.getX(i))<.1)box.expandByPoint(v.fromBufferAttribute(p,i));
    if(box.isEmpty())return;
    const center=shown.localToWorld(box.getCenter(v));
    const direction=new THREE.Vector3(.48,.12,1).applyQuaternion(shown.quaternion).normalize();
    flyTo(center,direction.multiplyScalar(1.40));
    card.querySelector('[data-act=inspect]').hidden=false;
  };
  card.querySelector('[data-act="field"]').onclick = overview;
}
function follow(reg) {
  mode = 'follow'; followed = reg;
  card.querySelector('[data-act="inspect"]').hidden=false;
  card.querySelector('[data-act="follow"]').hidden=true;
  for (const r of regiments) for (const part of r.parts) setDetail(part, r === reg);
  const p = along(reg.s + reg.centerZ);
  const big=reg.T.engine?14:LORDS[reg.T.key]?6.5:reg.T.lone?(reg.T.mounted?5.5:3.6):reg.T.mounted?10:8;
  flyTo(new THREE.Vector3(p.x, 1.5, p.z), new THREE.Vector3(p.tz * big + p.tx * big * 0.6, big * 0.55, -p.tx * big + p.tz * big * 0.6));
}
// the regiment you follow wears its full-detail models; the rest keep the light ones
function setDetail(part, full) {
  if (part.anim) {
    [part.gear, part.cloth].forEach((x, k) => {
      x.geometry = part.geos[full ? 'full' : 'light'][k];
      const base=part.model.fieldKit ? (k?fieldCloth:fieldGear) : (k?clothMat:gearMat);
      x.material = animMaterial(base, { light: !full });
      x.customDepthMaterial = animDepthMaterial(!full);
    });
    return;
  }
  if (!part.model.gearLight) return;
  part.gear.geometry = full ? part.model.gear : part.model.gearLight;
  if (part.cloth) part.cloth.geometry = full ? part.model.cloth : part.model.clothLight;
}
function overview() {
  leaveColumn();
  presetMenu.value='';
  mode = 'field'; followed = null; picked = null; card.hidden = true;
  for (const r of regiments) for (const part of r.parts) setDetail(part, false);
  for (const b of list.querySelectorAll('button')) b.classList.remove('on');
  flyTo(new THREE.Vector3(0, 0, 0), new THREE.Vector3(-30, 45, 105));
  controls.autoRotate = true;
}
document.getElementById('field').onclick = overview;
document.getElementById('menu-toggle').onclick = () => {if(columnReg)overview();document.body.classList.toggle('list-open');};

const swatches = document.getElementById('colours');
COLOURS.forEach((c, i) => {
  const b = document.createElement('button');
  b.style.background = c; b.title = 'Wear this colour';
  // (animated men wear copies of the cloth made for their clips: dye those too)
  b.onclick = () => { for (const m of [clothMat, animMaterial(clothMat), animMaterial(clothMat, { light: true }), fieldCloth, animMaterial(fieldCloth), animMaterial(fieldCloth,{light:true}), flagMat]) m.color.set(c); for (const x of swatches.children) x.classList.toggle('on', x === b); };
  swatches.append(b);
  if (!i) b.onclick();
});

// ---- the loop ----
const clock = new THREE.Clock();
let t = 0;
function frame() {
  const elapsed=Math.min(clock.getDelta(),.1);
  const dt=mode==='column'&&columnPaused?0:elapsed;
  t += dt;
  parade.time = t;
  for (const reg of regiments) {
    if(mode==='column'&&reg!==columnReg)continue;
    reg.s += MARCH * dt;
    reg.parts.forEach(part => {
      part.slots.forEach((slot, i) => placeFigure(reg, part, slot, i, t));
      for (const x of [part.gear, part.cloth]) if (x) {
        x.instanceMatrix.needsUpdate = true;
        if (part.anim) x.geometry.attributes.aAnim.needsUpdate = x.geometry.attributes.aAnimH.needsUpdate = true;
      }
    });
    if (reg.flag && mode!=='column') placeFlag(reg,t);
  }
  shown.rotation.y += dt * 0.35;
  if (plinthMan) {
    const k = soldierClip(plinthMan.man, parade, plinthMan.anim, clip);
    for (const x of plinthMan.meshes) { setClip(x.geometry, 0, k.c, k.t); setClip(x.geometry, 0, k.hc, k.ht, true); x.geometry.attributes.aAnim.needsUpdate = x.geometry.attributes.aAnimH.needsUpdate = true; }
  }
  if (fly.t < 1) {
    if(mode==='follow'&&followed){
      const p=along(followed.s+followed.centerZ);
      const dx=p.x-fly.to.target.x,dz=p.z-fly.to.target.z;
      fly.to.target.x=p.x;fly.to.target.z=p.z;
      fly.to.cam.x+=dx;fly.to.cam.z+=dz;
    }
    fly.t = Math.min(1, fly.t + dt / 1.4);
    const k = fly.t * fly.t * (3 - 2 * fly.t);
    controls.target.lerpVectors(fly.from.target, fly.to.target, k);
    camera.position.lerpVectors(fly.from.cam, fly.to.cam, k);
  } else if (mode === 'follow' && followed) {
    // keep the camera where you left it relative to the regiment as it marches on
    const p = along(followed.s + followed.centerZ), to = new THREE.Vector3(p.x, 1.5, p.z), d = to.clone().sub(controls.target);
    controls.target.add(d); camera.position.add(d);
  }
  controls.update();
  const c = controls.target;
  reviewLight.visible=mode!=='field';
  reviewLight.position.copy(camera.position);reviewLight.position.y+=2.5;
  reviewLight.target.position.copy(c);
  stage.placeSun({ x: c.x, z: c.z, dist: camera.position.distanceTo(c) }, flat, 200);
  stage.renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
const columnPanel=document.getElementById('column-review');
const columnUnit=document.getElementById('column-unit');
const columnLevel=document.getElementById('column-level');
const columnStyle=document.getElementById('column-style');
const columnPause=document.getElementById('column-pause');
const keepLook=document.getElementById('column-keep'),savePicks=document.getElementById('column-export');
const pickStore='rts.muster.column-picks.v1';
let currentPick=null;
function readPicks(){
  try {const rows=JSON.parse(localStorage.getItem(pickStore)||'[]');return Array.isArray(rows)?rows:[];}catch{return [];}
}
function markPick(){
  const rows=readPicks(),kept=currentPick&&rows.some(row=>row.id===currentPick.id);
  keepLook.hidden=!currentPick;keepLook.textContent=kept?'♥ Kept':'♡ Keep look';
  keepLook.setAttribute('aria-pressed',String(!!kept));
  savePicks.hidden=!rows.length;savePicks.textContent='Save picks ('+rows.length+')';
}
keepLook.onclick=()=>{
  if(!currentPick)return;
  const rows=readPicks(),remaining=rows.filter(row=>row.id!==currentPick.id);
  if(remaining.length===rows.length)remaining.push(currentPick);
  try{localStorage.setItem(pickStore,JSON.stringify(remaining));markPick();}
  catch{document.getElementById('column-details').textContent='This browser could not save the selection.';}
};
savePicks.onclick=()=>{
  const content=new Blob([JSON.stringify(readPicks(),null,2)],{type:'application/json'});
  const url=URL.createObjectURL(content),a=document.createElement('a');
  a.href=url;a.download='regiment-outfit-picks.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
window.addEventListener('storage',e=>{if(e.key===pickStore)markPick();});
let columnReg=null,columnOriginal=null,columnPaused=false,columnPosition=0;
for(const name of new Set(columns.map(c=>c.group))){
  const group=document.createElement('optgroup');group.label=name;
  for(const c of columns.filter(c=>c.group===name))group.append(new Option(c.title,c.id));
  columnUnit.append(group);
}
function showReg(reg,visible){
  for(const p of reg.parts){p.gear.visible=visible;if(p.cloth)p.cloth.visible=visible;}
  if(reg.flag){reg.flag.pole.visible=visible;reg.flag.flag.visible=visible;}
}
function leaveColumn(){
  if(!columnReg)return;
  columnReg.redress(columnOriginal);columnReg.s=columnPosition;
  columnReg=null;columnOriginal=null;columnPanel.hidden=true;
  for(const reg of regiments)showReg(reg,true);
  shown.visible=true;document.body.classList.remove('by-road');
  const url=new URL(location.href);
  for(const k of ['column','armour','outfit'])url.searchParams.delete(k);
  history.replaceState(null,'',url);
}
function setColumn(unitId,requestedLevel,style='all',resetCamera=false){
  const c=columns.find(c=>c.id===unitId)||columns[0];
  const reg=regiments.find(r=>r.T.key===c.key);
  if(!reg?.redress||!kitsAvailable)return false;
  const newUnit=columnReg!==reg;
  if(newUnit){
    if(columnReg){columnReg.redress(columnOriginal);columnReg.s=columnPosition;}
    columnReg=reg;columnOriginal={...reg.kit};columnPosition=reg.s;
  }
  mode='column';picked=null;followed=null;fly.t=1;controls.autoRotate=false;
  document.body.classList.add('by-road');document.body.classList.remove('list-open');
  card.hidden=true;columnPanel.hidden=false;shown.visible=false;presetMenu.value='';
  const levels=levelsFor(c);
  const usual=reg.T.armour||levels[0];
  const level=levels.includes(requestedLevel)?requestedLevel:levels.includes(usual)?usual:levels[0];
  columnUnit.value=c.id;
  columnLevel.replaceChildren(...levels.map(l=>new Option(l==='none'?'Unarmored':l[0].toUpperCase()+l.slice(1),l)));
  columnLevel.value=level;columnLevel.parentElement.hidden=!!c.native||level==='issued';columnStyle.parentElement.hidden=!!c.native;
  const variants=kitsFor(c,level);
  const weightTotal=variants.reduce((sum,kit)=>sum+kit.weight,0);
  columnStyle.replaceChildren(new Option('All '+variants.length+' looks','all'),...variants.map((v,i)=>{
    const duplicate=variants.some(other=>other!==v&&other.outfit===v.outfit);
    const detail=duplicate?equipmentLabel(v).split(' · ')[0]:level==='issued'?v.armour:'';
    const share=Math.round(v.weight/weightTotal*100);
    return new Option([outfitName(v.outfit),detail,share+'%'].filter(Boolean).join(' · '),String(i));
  }));
  if(!variants[Number(style)]||style==='')style='all';
  columnStyle.value=style;
  const one=style!=='all'?variants[Number(style)]:null;
  currentPick=one&&!c.native?{id:[c.id,one.armour,one.outfit,one.helmet,one.weapon,one.shieldType,one.trim||'',one.female?'f':'m'].join(':'),
    regiment:c.title,armour:one.armour,outfit:outfitName(one.outfit),equipment:equipmentLabel(one),kit:one}:null;
  markPick();
  const link=document.getElementById('column-source');
  const local=['127.0.0.1','localhost'].includes(location.hostname);
  link.hidden=!one||!local||one.outfit.startsWith('village-');
  if(one&&local)link.href='http://127.0.0.1:8881/tools/review-feed.html#'+new URLSearchParams({scope:'all-outfits',card:'armory-'+one.outfit});
  document.getElementById('column-details').textContent=one?equipmentLabel(one):
    (issueName(c)?'Issued equipment · '+issueName(c):c.id.startsWith('veteran-')?'Experienced levy':c.key==='folk'?'Villagers called out to defend their homes':c.key==='militia'?'Spear-armed local watch':'');
  const mounted=!!(reg.T.mounted||LORDS[c.key]);
  const slots=c.key==='giant'?[{x:0,z:0}]:c.key==='wardog'?blockSlots(2,4,1.3,1.6):blockSlots(mounted?2:3,mounted?8:10,mounted?2.05:1.10,mounted?3.35:1.55);
  reg.redress(columnOriginal,true,{slots,variants:one?[one]:variants,shuffle:!one&&c.profile==='noble'});
  reg.s=59;
  for(const r of regiments)showReg(r,r===reg);
  if(reg.flag){reg.flag.flag.visible=false;reg.flag.pole.visible=false;}
  if(resetCamera){
    const large=reg.T.engine||reg.T.giant;
    camera.position.set(large?15:7.1,large?4.1:mounted?2.85:2.05,R+(large?7.4:3.25));
    controls.target.set(-1.7,mounted?1.95:1.26,R);
    controls.update();
  }
  const url=new URL(location.href);for(const k of ['kit','unit','march'])url.searchParams.delete(k);
  url.searchParams.set('column',c.id);url.searchParams.set('armour',level);
  if(one)url.searchParams.set('outfit',style);else url.searchParams.delete('outfit');
  history.replaceState(null,'',url);return true;
}
const startColumn=()=>setColumn(columnUnit.value||'spear',columnLevel.value,columnStyle.value||'all',true);
columnUnit.onchange=()=>setColumn(columnUnit.value,columnLevel.value,'all');
columnLevel.onchange=()=>setColumn(columnUnit.value,columnLevel.value,'all');
columnStyle.onchange=()=>setColumn(columnUnit.value,columnLevel.value,columnStyle.value);
columnPause.onclick=()=>{columnPaused=!columnPaused;columnPause.textContent=columnPaused?'Resume':'Pause';columnPause.setAttribute('aria-pressed',String(columnPaused));};
document.getElementById('column-restart').onclick=startColumn;
document.getElementById('roadside').onclick=startColumn;

frame();
window.muster = { scene, camera, controls, regiments, pick, follow, overview, setColumn, stage };

const presetMenu=document.getElementById('field-kits');
for(const [family,title] of [['closed','Closed-face helmets'],['watch','Leather kettles and nasals'],['retinue','Archers and household retinues'],['house','Household and field officers'],['field','Open field helmets']]){
  const group=document.createElement('optgroup');group.label=title;
  for(const [id,preset] of Object.entries(fieldPresets))if(id.startsWith('armory-'+family+'-'))group.append(new Option(preset.title,id));
  if(group.children.length)presetMenu.append(group);
}
presetMenu.disabled=!kitsAvailable;
function showPreset(id,remember) {
  const preset=fieldPresets[id],reg=regiments.find(r=>r.T.key===preset?.unit);
  if(!reg)return false;
  leaveColumn();
  const selection={...choiceFor(preset.unit),...preset,shieldType:preset.shieldType||'issued',shield:true,mixed:false,varied:false};
  if(remember)saveChoice(preset.unit,selection);
  reg.redress(selection,true);pick(reg.T,selection);follow(reg);return true;
}
presetMenu.onchange=()=>showPreset(presetMenu.value,true);
const query=new URLSearchParams(location.search);
if(query.has('column')&&kitsAvailable)setColumn(query.get('column'),query.get('armour'),query.get('outfit')||'all',true);
else if(!showPreset(query.get('kit'),false)){
  const initial=regiments.find(r=>r.T.key===query.get('unit'));
  if(initial){pick(initial.T);if(query.get('march')==='1')follow(initial);}
}
