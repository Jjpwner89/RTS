// Battle test: wires the terrain, simulation, view, controls and HUD together.
// URL options: ?seed=123 for a fixed map, ?scale=3 to stack more regiments per side,
// ?mode=siege to storm a walled fort with engines, ?mode=defend to hold one,
// ?river=1 or 0 to have a river across the field or not (else half of fields do).
// ?mages=2: each side gets that many mages behind its line (a test option: specs/V3_3_SPELLS.md).
// ?giants=1: the attackers in a siege (in the open, the enemy) bring that many frost giants (specs/V3_6, test option).
import * as THREE from 'three';
import { createStage } from './stage.js';
import { makeHeight, drawGround, plantTrees, drawTrees, HOMES } from './terrain.js';
import { addCopses, makeRiver, carveRiver, pickWeather } from './battlefield.js';
import { landMask, drawCover } from './scenery.js';
import { FieldView } from './fieldview.js';
import { Battle } from './battle.js';
import { BattleView, keepModel } from './view.js';
import { SiegeView } from './siegeview.js';
import { buildFort } from './walls.js';
import { Controls } from './controls.js';
import { Hud } from './hud.js';
import { thinkAI } from './ai.js';
import { audio } from './audio.js';
import { makeCaptain } from './captains.js';
import { rng } from './noise.js';
import { menu } from './ui/menu.js';

const params = new URLSearchParams(location.search);
const seed = +params.get('seed') || Math.floor(Math.random() * 1e6);
const scale = Math.max(1, Math.min(8, +params.get('scale') || 1));
const mode = ['siege', 'defend'].includes(params.get('mode')) ? params.get('mode') : 'field';

// In a siege the fort stands where the defenders' keep would be.
const FORT = { siege: { side: 1, x: 0, z: -120 }, defend: { side: 0, x: 0, z: 110 } }[mode];
const homes = mode === 'siege' ? [{ x: 0, z: 225 }, { x: 0, z: -120 }] : mode === 'defend' ? [{ x: 0, z: 110 }, { x: 0, z: -225 }] : undefined;

const canvas = document.getElementById('view');
const { renderer, scene, camera, placeSun } = createStage(canvas);

const riverParam = params.get('river');
const river = mode === 'field' && riverParam !== '0' ? makeRiver(seed, { force: riverParam === '1' }) : null;
const heightAt = carveRiver(makeHeight(seed, homes || undefined), river);
// Tracks from each keep, fields round them, then grass, flowers, stones and bushes (scenery.js).
const land = landMask(seed, { homes: homes || HOMES, river, fields: true });
drawGround(scene, heightAt, seed, { land });
// Forest round the edges; a few copses out in the field (none round a fort).
const trees = plantTrees(seed, (x, z) => (Math.abs(x) < (FORT ? 150 : 120) && Math.abs(z) < 250) || (river && Math.abs(river.across(x, z)) < river.half + 3), 0.56, 900);
if (!FORT) addCopses(trees, seed, { avoid: (x, z) => river && Math.abs(river.across(x, z)) < river.half + 3 });
drawTrees(scene, heightAt, trees);
drawCover(scene, heightAt, seed, { land, trees, avoid: (x, z) => (river && Math.abs(river.across(x, z)) < river.half + 1.5)
  || (FORT ? Math.hypot(x - FORT.x, z - FORT.z) < 50 : HOMES.some(h => Math.hypot(x - h.x, z - h.z) < 34)) });
// ?enemy=norrhold: the enemy is a Norrhold host (axemen, javelin men, war dogs).
const battle = new Battle(heightAt, seed, { scale, deploy: mode === 'field', hosts: ['south', params.get('enemy') === 'norrhold' ? 'norrhold' : 'south'], ...(homes ? { homes } : {}) });
battle.setWoods(trees);
battle.setRiver(river);
// Light weather on the field (?weather=clear, rain, fog or night; sieges are clear unless asked).
battle.setWeather(params.get('weather') || (mode === 'field' ? pickWeather(seed) : 'clear'));
const view = new BattleView(scene, battle, heightAt, { keeps: mode === 'field' });
const siegeView = new SiegeView(scene, battle, heightAt);
const fieldView = new FieldView(scene, battle);
const rand = rng(seed + 5);

// A list of [key, x, back, count?] from a front centre, facing `angle`.
function deployArmy(side, list, cx, cz, angle) {
  const sin = Math.sin(angle), cos = Math.cos(angle);
  return list.map(([key, x, back, count]) => battle.addRegiment(side, key, cx + cos * x - sin * back, cz - sin * x - cos * back, angle, { count }));
}

if (FORT) {
  buildFort(battle.walls, FORT.side, FORT.x, FORT.z, 44, { material: 'stone', sides: 6, gateAngle: FORT.side === 1 ? 0 : Math.PI });
  const keep = new THREE.Mesh(keepModel({ palisade: false }), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  keep.position.set(FORT.x, heightAt(FORT.x, FORT.z) - 0.5, FORT.z);
  keep.scale.setScalar(0.7);
  keep.castShadow = keep.receiveShadow = true;
  scene.add(keep);
  // Defenders start inside, facing the gate; attackers form up out of bowshot.
  const out = FORT.side === 1 ? 1 : -1;       // +z for a fort in the north
  const inFace = FORT.side === 1 ? 0 : Math.PI;
  const def = deployArmy(FORT.side, [
    ['archer', -12, 0, 50], ['archer', 12, 0, 50], ['crossbow', 0, 6, 40],
    ['spear', -14, 14, 60], ['maa', 14, 14, 50], ['sword', 0, 22, 60], ['lightcav', 0, -14, 24],
  ], FORT.x, FORT.z + out * 18, inFace);
  const attSide = 1 - FORT.side, attZ = FORT.z + out * 175, attFace = FORT.side === 1 ? Math.PI : 0;
  const att = deployArmy(attSide, [
    ['ram', 0, -10], ['ladder', -36, -8], ['ladder', 36, -8], ['ladder', -60, -8],
    ['maa', -30, 0], ['sword', 0, 0], ['maa', 30, 0], ['spear', -60, 0], ['sellsword', 60, 0],
    ['archer', -30, 18], ['crossbow', 30, 18], ['hiredxbow', 0, 18],
    ['mangonel', -45, 36], ['mangonel', 45, 36], ['trebuchet', 0, 46],
    ['knight', -100, 10], ['cav', 100, 10], ['lightcav', 130, 20],
  ], 0, attZ, attFace);
  battle.setCaptain(attSide, makeCaptain(rand, { level: 2 }), att.find(r => r.T.key === 'knight'));
  battle.setCaptain(FORT.side, makeCaptain(rand, { level: 2 }), def.find(r => r.T.key === 'maa'));
  battle.checkWinner = true;
  // A garrison that can't hold asks for terms (or, holding the fort, you may yield).
  battle.termsAllowed = true;
} else {
  for (let side = 0; side < 2; side++) {
    const reg = battle.regs.find(r => r.side === side && r.T.key === 'knight') || battle.regs.find(r => r.side === side && r.T.mounted);
    battle.setCaptain(side, makeCaptain(rand), reg);
    // Each lord rides with his men-at-arms in the middle of the line.
    const mid = battle.regs.find(r => r.side === side && r.T.key === 'maa');
    if (mid) battle.setLord(side, { name: side ? 'The enemy lord' : 'Your lord', alive: true }, mid);
  }
}

// ?mages=2: mages behind each side's foot. In a siege the garrison's stand by its keep.
const mages = Math.max(0, Math.min(10, +params.get('mages') || 0));
if (mages) for (const side of [0, 1]) {
  const at = FORT && side === FORT.side ? { x: FORT.x, z: FORT.z + (FORT.side === 1 ? 8 : -8) } : null;
  battle.addMages(side, mages, { at, angle: side === 0 ? Math.PI : 0 });
}

// ?giants=2: frost giants for the side that storms (in a siege) or the enemy (in the open); the AI orders them where
// it commands their side, and yours wait for your word.
const giants = Math.max(0, Math.min(10, +params.get('giants') || 0));
if (giants) {
  const side = FORT ? 1 - FORT.side : 1;
  const at = FORT ? { x: FORT.x, z: FORT.z + (FORT.side === 1 ? 1 : -1) * 150, angle: side === 0 ? Math.PI : 0 } : null;
  battle.addLone(side, 'giant', giants, at, { angle: side === 0 ? Math.PI : 0 });
}

// ?general=turtler (a house trait, ai.js): the enemy commands with that house's temper and habit.
if (params.get('general')) battle.generals[1] = { trait: params.get('general') };

let paused = mode !== 'field', speed = 1;
menu.use({ pause: { get: () => paused, set: v => { paused = v; } } });   // nothing to save here: Quit just goes
const hooks = {
  togglePause: () => { paused = !paused; },
  setSpeed: s => { speed = s; paused = false; },
  selectionChanged: () => {},
  selectCard: (r, add) => controls.setSelection([r], add),
  focus: r => controls.focus([r]),
};
const controls = new Controls(camera, canvas, battle, view, heightAt, hooks);
if (FORT) Object.assign(controls.cam, FORT.side === 1 ? { x: 0, z: 110, dist: 150 } : { x: 0, z: 175, dist: 160 });
const hud = new Hud(battle, hooks);
document.querySelector('.title').textContent = { field: 'Battle test', siege: 'Siege: storm the fort', defend: 'Siege: hold the fort' }[mode];
for (const a of document.querySelectorAll('[data-mode]')) a.classList.toggle('on', a.dataset.mode === mode);
if (paused) document.getElementById('help').classList.add('open');
if (giants) document.getElementById('help').insertAdjacentHTML('beforeend', '<p><b>Frost giants</b> break gates and timber walls (choose Attack and click one) and sweep aside the men in front of them. Spears and stones bring them down; fire and oil burn them.</p>');
if (mages) document.getElementById('help').insertAdjacentHTML('beforeend', '<p>Mages are regiments of one. Select one, or a group, and use the spell bar (or its keys Y I O P J K) to cast; click the ground or a regiment to aim. They start with Fire at will on and cast by themselves; R switches that off.</p>');

let last = performance.now(), aiClock = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!paused) {
    let left = dt * speed;
    while (left > 1e-4) {
      const h = Math.min(0.05, left);
      battle.step(h);
      aiClock -= h;
      if (aiClock <= 0) { aiClock = 1; thinkAI(battle, 1, { start: FORT ? 0 : 8 }); }
      left -= h;
    }
  }
  controls.update(dt);
  placeSun(controls.cam, heightAt);
  view.update(controls.selection);
  siegeView.update(dt);
  fieldView.update(dt);
  hud.update(controls.selection, paused, speed);
  audio.frame(camera, controls.cam, { battle, field: true, siege: mode !== 'field', paused }); // audio
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
// One step settles every regiment's centre before the first frame is drawn.
battle.step(0.001);
// ?duel=1: the enemy's champion challenges yours (?duel=settle: to settle the battle).
if (params.get('duel')) battle.challenge(1, { name: 'Sir Hugh of the enemy', level: 3 }, { decides: params.get('duel') === 'settle' });
// Place your army before the fight (time stands still until Begin battle); ?deploy=0 skips it.
if (mode !== 'defend' && params.get('deploy') !== '0') { battle.startDeployment(0); paused = false; document.getElementById('help').classList.remove('open'); }
requestAnimationFrame(frame);

window.game = { battle, view, siegeView, fieldView, controls, seed, scale, mode, thinkAI };
