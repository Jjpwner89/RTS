// The three open-faced helmets from the leather armour study, fitted to the modular rider and foot skeleton.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { prepare } from './anim.js';

export const LEATHER_HELMS = ['Nasal cap', 'Kettle helm', 'Kettle with nose guard'];
export const helmForSlot = (slot, regiment = 0) => (slot + regiment) % LEATHER_HELMS.length;
const leather = ['#806143', '#5e4935', '#98734b'];
const HEAD = 7;
const coats = new WeakMap();
const helmets = new Map();

// Only the armour piece contains the removable cap. Leave the figure, dress and weapons intact.
function coatOnly(armour) {
  if (coats.has(armour)) return coats.get(armour);
  const { aBones, aWeights } = armour.attributes;
  const onHead = i => aBones.getX(i) === HEAD && aWeights.getX(i) > 0.99;
  const index = armour.index, count = index?.count ?? aBones.count, keep = [];
  for (let t = 0; t < count; t += 3) {
    const a = index ? index.getX(t) : t, b = index ? index.getX(t + 1) : t + 1, c = index ? index.getX(t + 2) : t + 2;
    if (!(onHead(a) && onHead(b) && onHead(c))) keep.push(a, b, c);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(armour.attributes)) g.setAttribute(name, attr);
  g.setIndex(keep);
  const coat = g.toNonIndexed();
  coats.set(armour, coat);
  return coat;
}

function makeHelmet(style, detail, anim) {
  const segments = detail === 'far' ? 6 : detail === 'light' ? 8 : 12;
  const pieces = [];
  function add(shape, y, z, colour = leather[style]) {
    const g = shape.translate(0, y, z).toNonIndexed();
    g.deleteAttribute('uv');
    const rgb = new THREE.Color(colour), colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    pieces.push(g);
  }
  add(new THREE.SphereGeometry(.145, segments, detail === 'far' ? 2 : 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.12, 1.12), 1.74, .04);
  if (style === 0) add(new THREE.CylinderGeometry(.148, .148, .028, segments), 1.747, .04, '#56402b');
  else add(new THREE.CylinderGeometry(.225, .245, .025, segments), 1.735, .04);
  if (style !== 1) add(new THREE.BoxGeometry(.034, .17, .03), 1.66, .198);
  const g = mergeGeometries(pieces), n = g.attributes.position.count;
  const bones = new Uint8Array(n * 4), weights = new Uint8Array(n * 4);
  for (let i = 0; i < n * 4; i += 4) { bones[i] = HEAD; weights[i] = 255; }
  g.setAttribute('_bones', new THREE.Uint8BufferAttribute(bones, 4));
  g.setAttribute('_weights', new THREE.Uint8BufferAttribute(weights, 4, true));
  g.setAttribute('_shift', new THREE.Float32BufferAttribute(new Float32Array(n * 4), 4));
  prepare(g, anim);
  g.computeVertexNormals();
  return g;
}

export function leatherPieces(armour, style, detail) {
  const anim = armour.userData.anim, id = [anim.rig, anim.rest, style, detail].join('|');
  if (!helmets.has(id)) helmets.set(id, makeHelmet(style, detail, anim));
  return [coatOnly(armour), helmets.get(id)];
}
