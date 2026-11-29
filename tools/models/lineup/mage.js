// V3's mages, made in the bake from the game's own CC0 people: one order, told apart by robe colour and one detail of
// dress. Every one wears a long robe to the ankles with the side's colour on its hem alone (so the school reads first), and carries a staff
// taller than himself. Men are the Quaternius modular adventurer with the robe grown over him here; women are the
// same pack's Witch, her hat and short skirt's legs taken off and the order's robe skirt put over hers.
// Nothing here runs in the game: bake.js calls mageUnits() and writes what it makes into assets/models.glb.
import { HUMAN } from './skin.js';

// Each school: its robe, trim and boots, its hair, its staff head, and what else it wears.
export const SCHOOLS = {
  cleric: { robe: '#d9d0b4', trim: '#c9a54a', sash: '#a97f2c', boots: '#6b4a2e', hair: '#6e4a2c', staff: 'sun', wear: ['stole'] },
  wizard: { robe: '#223a72', trim: '#9fabbd', sash: '#8b98b4', boots: '#2c2430', hair: '#d8d5cc', staff: 'orb', wear: ['hat', 'capelet'] },
  sorcerer: { robe: '#46141a', trim: '#1c1214', sash: '#160d0f', boots: '#1c1214', hair: '#17110f', staff: 'claw', wear: ['hood'] },
  shaman: { robe: '#5f4a36', trim: '#8a6b48', sash: '#9a7a52', boots: '#3a2a1e', hair: '#8f887c', staff: 'antler', wear: ['fur', 'antlers'] },
  frost: { robe: '#a8cbe0', trim: '#eef3f6', sash: '#e9f1f5', boots: '#7d8790', hair: '#e4e9ec', staff: 'ice', wear: ['hood', 'furtrim'] },
};
const FUR_COLOUR = '#cfc4b0', LEATHER = '#4a3422';
// Which mages are baked: unit.mage_<school>, mage_<school>_f (a woman) and mage_<school>_horse (a man, mounted).
const BAKED = { cleric: ['', '_f', '_horse'], wizard: ['', '_f', '_horse'], sorcerer: ['', '_f', '_horse'], shaman: [''], frost: ['', '_f'] };
// The staff: its length, and how far up from its butt the hand holds it.
// (taller than a spearman's spear stands, its head oversized, so he can be picked out of a company)
const STAFF = 2.8, GRIP_AT = 1.14, HEAD_SIZE = 1.35;
// (in the saddle the butt is cut short, or the shaft runs down through the horse)
const RIDER_CUT = 0.79;

const slot = n => HUMAN.indexOf(n);
const LOWER = new Set(['Hips', 'Abdomen', 'UpperLegL', 'UpperLegR'].map(slot));
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function mageUnits({ THREE, R, people, put, plain, headAt, mount, placeHeld, teamMat, mergeVertices }) {
  const dark = (c, k = 0.55) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  // The same triangles again, wound the other way, so a thin shell shows from inside too (the game draws one side).
  const flip = geo => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let j = 0; j < a.itemSize; j++) {
      const one = a.array[(i + 1) * a.itemSize + j];
      a.array[(i + 1) * a.itemSize + j] = a.array[(i + 2) * a.itemSize + j];
      a.array[(i + 2) * a.itemSize + j] = one;
    }
    return g;
  };

  // ---- skin weights for cloth that hangs from the hips over the legs ----
  // At the waist it rides the hips; lower down each side follows its own leg (x is the man's left), and below the
  // knee partly the shin. The legs themselves are left out of the model under it, so nothing can poke through.
  function legWeights(S, x, y) {
    const t = Math.min(1, Math.max(0, (S.top - y) / (S.top - S.hem)));
    const legs = Math.min(1, t * 1.6) * 0.72, left = smooth(-0.13, 0.13, x - S.cx), low = Math.min(1, Math.max(0, (S.knee - y) / (S.knee - S.hem))) * 0.35;
    const all = [['Hips', 1 - legs], ['UpperLegL', legs * left * (1 - low)], ['UpperLegR', legs * (1 - left) * (1 - low)], ['LowerLegL', legs * left * low], ['LowerLegR', legs * (1 - left) * low]]
      .sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = all.reduce((s, a) => s + a[1], 0);
    return { bones: all.map(a => slot(a[0])), weights: all.map(a => a[1] / sum) };
  }
  // A mesh from triangles of points, each point skinned by `skin(p)`; added to the figure.
  function cloth(fig, tris, material, skin) {
    const g = new THREE.BufferGeometry(), pos = [], bones = [], weights = [];
    for (const p of tris) {
      pos.push(p.x, p.y, p.z);
      if (skin) { const s = skin(p); bones.push(...s.bones); weights.push(...s.weights); }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (skin) { g.setAttribute('bones', new THREE.Float32BufferAttribute(bones, 4)); g.setAttribute('weights', new THREE.Float32BufferAttribute(weights, 4)); }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    fig.group.add(m);
    return m;
  }
  const quad = (a, b, c, d) => [a, b, c, a, c, d];

  // ---- the long robe's skirt ----
  // Rings from the waist to the ankles, each wide enough to clear what the figure wears at that height, flaring
  // down, with folds; the bottom band takes the side's colour.
  // (`body` and `foot` are materials for the gown and its bottom band, for others who wear it: people.js)
  function skirt(fig, colour, { body = plain(colour), foot = teamMat(0.85) } = {}) {
    const top = fig.bones.hips.y + 0.13, hem = 0.12, cx = fig.bones.hips.x, cz = fig.bones.hips.z;
    const under = [];
    fig.group.updateMatrixWorld(true);
    for (const m of fig.group.children) {
      if (!m.isMesh || !m.geometry.attributes.bones) continue;
      const P = m.geometry.attributes.position, B = m.geometry.attributes.bones, W = m.geometry.attributes.weights;
      for (let i = 0; i < P.count; i++) {
        let best = 0;
        for (let j = 1; j < 4; j++) if (W.getComponent(i, j) > W.getComponent(i, best)) best = j;
        if (LOWER.has(B.getComponent(i, best))) under.push(new THREE.Vector3().fromBufferAttribute(P, i));
      }
    }
    const heights = [0, 0.13, 0.3, 0.48, 0.66, 0.84, 0.91, 1].map(t => top + (hem - top) * t), N = 16;
    const rings = [];
    let rx = 0, rz = 0;
    heights.forEach((y, k) => {
      const t = k / (heights.length - 1);
      let w = 0.15, d = 0.12;
      const near = under.filter(v => Math.abs(v.y - y) < 0.1);
      for (const v of near) { w = Math.max(w, Math.abs(v.x - cx)); d = Math.max(d, Math.abs(v.z - cz)); }
      let e = 1;
      for (const v of near) e = Math.max(e, Math.hypot((v.x - cx) / w, (v.z - cz) / d));
      e = Math.min(e, 1.25);
      rx = Math.max(rx, w * e + 0.02, 0.17 + 0.14 * smooth(0, 1, t));
      rz = Math.max(rz, d * e + 0.02, 0.13 + 0.16 * smooth(0, 1, t));
      rings.push({ y, rx, rz });
    });
    // (cloth widens smoothly: no ring much narrower than the one under it is wide)
    for (let k = rings.length - 2; k >= 1; k--) { rings[k].rx = Math.max(rings[k].rx, rings[k + 1].rx - 0.07); rings[k].rz = Math.max(rings[k].rz, rings[k + 1].rz - 0.07); }
    const at = (k, i, pull = 1) => {
      const r = rings[k], a = i / N * Math.PI * 2, fold = pull * (1 + (i % 2 ? 0.06 : -0.03) * Math.min(1, k / 3));
      return new THREE.Vector3(cx + Math.sin(a) * r.rx * fold, r.y, cz + Math.cos(a) * r.rz * fold);
    };
    const S = { cx, cz, top, hem, knee: (fig.bones.shinL.y + fig.bones.shinR.y) / 2, rings };
    const skin = p => legWeights(S, p.x, p.y);
    const band = (from, to, pull = 1) => {
      const tris = [];
      for (let k = from; k < to; k++) for (let i = 0; i < N; i++) tris.push(...quad(at(k, i, pull), at(k + 1, i, pull), at(k + 1, i + 1, pull), at(k, i + 1, pull)));
      return tris;
    };
    const last = rings.length - 1;
    cloth(fig, band(0, last - 2), body, skin);
    cloth(fig, band(last - 2, last), foot, skin);
    // the inside, in shadow
    const inside = band(0, last, 0.97);
    for (let i = 0; i < inside.length; i += 3) [inside[i + 1], inside[i + 2]] = [inside[i + 2], inside[i + 1]];
    cloth(fig, inside, plain(dark(colour, 0.35)), skin);
    // how far forward and to the side the skirt stands at a height
    S.at = y => {
      let k = 0;
      while (k < rings.length - 2 && y < rings[k + 1].y) k++;
      const a = rings[k], b = rings[k + 1], t = Math.min(1, Math.max(0, (a.y - y) / (a.y - b.y)));
      return { rx: a.rx + (b.rx - a.rx) * t, rz: a.rz + (b.rz - a.rz) * t };
    };
    return S;
  }

  // Over the body above the waist a thing hung down the front moves with the trunk, bone by bone up it.
  function trunkWeights(S, y) {
    const t = Math.min(2, Math.max(0, (y - S.top) / 0.17)), i = Math.min(1, Math.floor(t)), k = t - i, up = ['Abdomen', 'Torso', 'Chest'];
    return { bones: [slot(up[i]), slot(up[i + 1]), 0, 0], weights: [1 - k, k, 0, 0] };
  }
  const TRUNK = new Set(['Hips', 'Abdomen', 'Torso', 'Chest', 'Neck'].map(slot));
  // The front of what the figure's trunk wears at (x, y), from its meshes (arms held across it don't count).
  function frontAt(fig, x, y) {
    let z = -Infinity;
    const v = new THREE.Vector3();
    for (const m of fig.group.children) {
      if (!m.isMesh || !m.geometry.attributes.bones) continue;
      const P = m.geometry.attributes.position, B = m.geometry.attributes.bones, W = m.geometry.attributes.weights;
      for (let i = 0; i < P.count; i++) {
        let best = 0;
        for (let j = 1; j < 4; j++) if (W.getComponent(i, j) > W.getComponent(i, best)) best = j;
        if (!TRUNK.has(B.getComponent(i, best))) continue;
        v.fromBufferAttribute(P, i);
        if (Math.abs(v.x - x) < 0.045 && Math.abs(v.y - y) < 0.05) z = Math.max(z, v.z);
      }
    }
    return z > -Infinity ? z : fig.bones.hips.z + 0.12;
  }
  // A strip of cloth lying down the front from `from` to `to`, `w` wide about x: over the chest above the waist,
  // where it moves with the body under it, and over the skirt below, where it moves with the skirt.
  function strip(fig, S, x, w, from, to, material, out = 0.016) {
    const row = (y, under) => {
      let z = under ? frontAt(fig, x, y) : -Infinity;
      if (!under) { const r = S.at(y), e = Math.min(0.95, Math.abs(x - S.cx) / r.rx); z = S.cz + r.rz * Math.sqrt(1 - e * e) * 1.05; }
      return [new THREE.Vector3(x - w / 2, y, z + out), new THREE.Vector3(x + w / 2, y, z + out)];
    };
    for (const [a, b, over] of [[from, Math.max(to, S.top), true], [Math.min(from, S.top), to, false]]) {
      if (!(a > b + 0.01)) continue;
      const n = Math.max(2, Math.round((a - b) / 0.11)), rows = [];
      for (let i = 0; i <= n; i++) rows.push(row(a + (b - a) * i / n, over));
      const tris = [];
      for (let i = 0; i < n; i++) tris.push(...quad(rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1]));
      cloth(fig, tris, material, p => over ? trunkWeights(S, p.y) : legWeights(S, p.x, p.y));
    }
  }
  // The sash round the waist in the school's colour, a buckle on it and two ends hanging.
  function sash(fig, S, trim, colour) {
    const N = 16, r = S.rings[0], tris = [], at = (i, y, k) => { const a = i / N * Math.PI * 2; return new THREE.Vector3(S.cx + Math.sin(a) * r.rx * k, y, S.cz + Math.cos(a) * r.rz * k); };
    for (let i = 0; i < N; i++) tris.push(...quad(at(i, S.top + 0.075, 1.07), at(i, S.top - 0.045, 1.12), at(i + 1, S.top - 0.045, 1.12), at(i + 1, S.top + 0.075, 1.07)));
    cloth(fig, tris, plain(colour), p => legWeights(S, p.x, p.y));
    const buckle = put(fig, new THREE.BoxGeometry(0.07, 0.07, 0.02), plain(trim), S.cx, S.top + 0.012, S.cz + r.rz * 1.13);
    buckle.userData.attach = 'Hips';
    for (const [dx, len] of [[0.075, 0.42], [0.135, 0.3]]) strip(fig, S, S.cx + dx, 0.055, S.top - 0.001, S.top - len, plain(dark(colour, 0.85)), 0.035);
  }

  // ---- headwear ----
  // A deep hood, up: round the head with the face open, drawn to a point behind, a band round the opening.
  function hood(fig, colour, rim, thick = 0.016) {
    const { c, s } = headAt(fig), r = Math.max(s.x, s.z) * 0.6, open = 0.78;
    const geo = new THREE.SphereGeometry(r, 14, 9, Math.PI / 2 + open, Math.PI * 2 - open * 2, 0, Math.PI * 0.74).scale(0.96, 1.14, 1.04);
    const P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i), z = P.getZ(i);
      const back = Math.max(0, -z / r), up = Math.max(0, y / r);
      P.setXYZ(i, P.getX(i), y + back * up * r * 0.45, z - back * back * up * r * 0.9);
      // (the cowl widens onto the shoulders)
      if (y < -r * 0.35) { const k = 1 + (-r * 0.35 - y) / r * 0.55; P.setXYZ(i, P.getX(i) * k, y, P.getZ(i) * k); }
    }
    geo.computeVertexNormals();
    const y = c.y + s.y * 0.03, z = c.z - 0.012;
    const add = (g, mat) => { const m = put(fig, g, mat, c.x, y, z); m.userData.attach = 'Head'; return m; };
    add(geo.toNonIndexed(), typeof colour === 'string' ? plain(colour) : colour);
    add(flip(geo), plain('#140e10'));
    // the opening's edge
    const edge = [];
    for (const side of [0, 1]) for (let j = 0; j <= 9; j++) {
      const row = side ? 9 - j : j, i = row * 15 + (side ? 14 : 0);
      edge.push(new THREE.Vector3().fromBufferAttribute(P, i));
    }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge), 28, thick, 5), rim);
  }
  // The Witch's own pointed hat, lifted off her and fitted to whoever wears it: crown in `colour`, its band in `trim`.
  async function wizardHat(fig, colour, trim) {
    const g = await R.C.gltf('assets/qmod/Female_Witch.glb'), o = g.scene;
    o.updateMatrixWorld(true);
    const parts = { Purple: [], Gold: [] }, v = new THREE.Vector3(), box = new THREE.Box3();
    o.traverse(m => {
      if (!m.isSkinnedMesh || !/Witch_Head/.test(m.parent.name) || !parts[m.material.name]) return;
      const geo = m.geometry, ix = geo.index.array;
      for (const i of ix) { v.fromBufferAttribute(geo.attributes.position, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); parts[m.material.name].push(v.clone()); box.expandByPoint(v); }
    });
    if (!parts.Purple.length) throw new Error('mage: the Witch has no hat where mage.js looks for it (Witch_Head, Purple)');
    const { c, s, top } = headAt(fig), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), k = Math.min(0.62, s.x * 2.25) / size.x;
    for (const [name, mat] of [['Purple', plain(colour)], ['Gold', plain(trim)]]) {
      if (!parts[name].length) continue;
      const pts = parts[name].map(p => new THREE.Vector3(c.x + (p.x - mid.x) * k, top - s.y * 0.3 + (p.y - box.min.y) * k * 1.15, c.z + (p.z - mid.z) * k - 0.015));
      for (const [tris, mm] of [[pts, mat], [pts.flatMap((p, i) => i % 3 ? [] : [pts[i], pts[i + 2], pts[i + 1]]), plain(dark(colour, 0.5))]]) {
        const m = cloth(fig, tris, mm);
        m.userData.attach = 'Head';
      }
    }
  }
  // A fur cap with a pair of antlers standing off it.
  function antlers(fig) {
    const { c, s, top } = headAt(fig), r = s.x * 0.53;
    const cap = put(fig, new THREE.SphereGeometry(r, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.5), plain('#a8987e'), c.x, top - r * 0.62, c.z - 0.01);
    cap.userData.attach = 'Head';
    const bone = plain('#e4d9bd');
    const beam = (a, b, r0, r1) => {
      const d = b.clone().sub(a), m = put(fig, new THREE.CylinderGeometry(r1, r0, d.length(), 5), bone, 0, 0, 0);
      m.position.copy(a).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      m.userData.attach = 'Head';
    };
    for (const side of [-1, 1]) {
      const p = (x, y, z) => new THREE.Vector3(c.x + side * x, top + y, c.z + z);
      const a = p(r * 0.7, -0.04, -0.01), b = p(r + 0.1, 0.12, -0.04), d = p(r + 0.19, 0.27, -0.02), e = p(r + 0.18, 0.42, 0.03);
      beam(a, b, 0.032, 0.027); beam(b, d, 0.027, 0.021); beam(d, e, 0.021, 0.004);
      beam(b, p(r + 0.07, 0.27, 0.07), 0.018, 0.003); beam(d, p(r + 0.32, 0.37, -0.03), 0.017, 0.003); beam(a, p(r + 0.08, 0.04, 0.11), 0.018, 0.003);
    }
  }

  // ---- the staff ----
  // Built in the right hand's prop frame (skin.js): the shaft along +x from the grip toward the head.
  function staff(fig, kind, riding) {
    const g = new THREE.Group(), grip = GRIP_AT - (riding ? RIDER_CUT : 0), length = STAFF - (riding ? RIDER_CUT : 0);
    g.userData.prop = { slot: 'R', item: 'staff', canon: new THREE.Matrix4() };
    const add = (geo, colour, x, y = 0, z = 0) => { const m = new THREE.Mesh(geo, typeof colour === 'string' ? plain(colour) : colour); m.position.set(x, y, z); g.add(m); return m; };
    const along = geo => geo.rotateZ(-Math.PI / 2);   // (a cylinder or cone's +y laid along +x)
    const head = length - grip, wood = { sun: '#8a6a3c', orb: '#4a3a2c', claw: '#201614', antler: '#6b5036', ice: '#cfd8dc' }[kind];
    add(along(new THREE.CylinderGeometry(0.027, 0.033, length - 0.16, 6)), wood, (head - 0.16 - grip) / 2);
    const tip = (from, to, r0, r1, colour, sides = 5) => {
      const d = to.clone().sub(from), m = add(new THREE.CylinderGeometry(r1, r0, d.length(), sides), colour, 0);
      m.position.copy(from).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    if (kind === 'sun') {
      // a gold sun: a ring each way round a bright boss, with rays
      add(new THREE.TorusGeometry(0.12, 0.02, 5, 14), '#e0b84e', head - 0.02);
      add(new THREE.TorusGeometry(0.12, 0.02, 5, 14).rotateX(Math.PI / 2), '#e0b84e', head - 0.02);
      add(new THREE.IcosahedronGeometry(0.06, 0), '#fff0b0', head - 0.02);
      tip(V(head + 0.1, 0, 0), V(head + 0.24, 0, 0), 0.025, 0.002, '#e0b84e');
      for (const [y, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) tip(V(head - 0.02, y * 0.13, z * 0.13), V(head - 0.02, y * 0.21, z * 0.21), 0.022, 0.002, '#e0b84e');
    } else if (kind === 'orb') {
      add(new THREE.IcosahedronGeometry(0.1, 1), '#8fd6ff', head);
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); tip(V(head - 0.17, 0, 0), V(head - 0.07, y * 0.12, z * 0.12), 0.018, 0.014, '#9fabbd'); tip(V(head - 0.07, y * 0.12, z * 0.12), V(head + 0.07, y * 0.1, z * 0.1), 0.014, 0.003, '#9fabbd'); }
    } else if (kind === 'claw') {
      add(new THREE.OctahedronGeometry(0.085, 0).scale(1.5, 1, 1), '#e0262a', head + 0.02);
      for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2, y = Math.cos(a), z = Math.sin(a); tip(V(head - 0.18, 0, 0), V(head - 0.05, y * 0.14, z * 0.14), 0.024, 0.017, '#2a1c1a'); tip(V(head - 0.05, y * 0.14, z * 0.14), V(head + 0.17, y * 0.05, z * 0.05), 0.017, 0.002, '#2a1c1a'); }
    } else if (kind === 'antler') {
      const bone = '#e4d9bd';
      add(new THREE.IcosahedronGeometry(0.065, 0), bone, head - 0.13);   // a skull knot
      for (const s of [-1, 1]) { tip(V(head - 0.13, s * 0.03, 0), V(head + 0.07, s * 0.16, 0), 0.022, 0.016, bone); tip(V(head + 0.07, s * 0.16, 0), V(head + 0.25, s * 0.11, 0), 0.016, 0.002, bone); tip(V(head + 0.04, s * 0.14, 0), V(head + 0.13, s * 0.26, 0), 0.013, 0.002, bone); }
      for (const [y, z, c, l] of [[0.05, 0.03, '#8a2a20', 0.2], [-0.05, 0.02, '#e8e2d4', 0.26], [0.01, -0.06, '#4a3422', 0.17]]) add(new THREE.BoxGeometry(l, 0.035, 0.008), c, head - 0.16 - l / 2, y, z);
    } else {
      // a cluster of ice
      const shard = (x, y, z, len, r) => { const m = add(new THREE.OctahedronGeometry(1, 0), '#cdf0ff', 0); const d = V(x, y, z).normalize(); m.scale.set(r, len, r); m.quaternion.setFromUnitVectors(V(0, 1, 0), d); m.position.set(head - 0.1, 0, 0).addScaledVector(d, len * 0.8); };
      shard(1, 0, 0, 0.2, 0.055); shard(0.8, 0.6, 0, 0.14, 0.04); shard(0.8, -0.55, 0.2, 0.13, 0.04); shard(0.8, 0.1, 0.6, 0.11, 0.035); shard(0.7, -0.1, -0.7, 0.12, 0.035);
      add(along(new THREE.CylinderGeometry(0.05, 0.035, 0.07, 6)), '#9fb6c4', head - 0.15);
    }
    // the head drawn larger about its middle (everything but the shaft)
    const mid = V(head - 0.05, 0, 0);
    for (const m of g.children.slice(1)) { m.position.sub(mid).multiplyScalar(HEAD_SIZE).add(mid); m.scale.multiplyScalar(HEAD_SIZE); }
    placeHeld(fig, g, 'R');
  }

  // ---- the bodies ----
  const LEGS_UNDER = 0.36;   // below this the boots (and a hand of shin) still show under the hem
  const furLayer = (colour, push = 0.07) => ({ bones: ['ShoulderL', 'ShoulderR', 'Chest', 'UpperArmL', 'UpperArmR'], push, color: colour });
  const mantle = (colour, push = 0.05) => ({ bones: ['Chest', 'ShoulderL', 'ShoulderR'], push, color: colour });
  function shells(K, woman, riding) {
    const out = [];
    if (!woman) out.push({ bones: ['Abdomen', 'Torso', 'Chest', 'ShoulderL', 'ShoulderR', 'UpperArmL', 'UpperArmR', 'Hips'], push: 0.028, color: K.robe },
      // wide sleeves
      { bones: ['LowerArmL', 'LowerArmR'], push: 0.042, color: K.robe });
    if (riding) out.push({ bones: ['Hips', 'UpperLegL', 'UpperLegR', 'LowerLegL', 'LowerLegR'], push: 0.05, color: K.robe });
    if (K.wear.includes('capelet')) out.push(mantle('#3a5aa8'));
    if (K.wear.includes('fur')) out.push(furLayer(FUR_COLOUR, 0.075));
    if (K.wear.includes('furtrim')) out.push(furLayer('#f4f6f8', 0.055));
    else if (K.wear.includes('hood')) out.push(mantle(dark(K.robe, 0.7), 0.045));
    return out;
  }
  async function mage(school, { woman = false, riding = false } = {}) {
    const K = SCHOOLS[school], hooded = K.wear.includes('hood') || K.wear.includes('antlers'), hatted = K.wear.includes('hat');
    // (a woman's hair falls from under the wizard's hat; a hood or a fur cap takes it in)
    const opts = { hold: ['Hold_Spear_R'], trimHair: hooded || (hatted && !woman), seated: riding, armour: shells(K, woman, riding) };
    const f = woman
      ? await R.bake('glb', 'assets/qmod/Female_Witch.glb', { rig: 'qmod', team: 0, clip: 'Idle', height: 1.8, skin: 'female', ...opts,
        tint: { Purple: K.robe, Gold: K.trim, Brown: K.boots, Brown2: LEATHER, Hair_Black: K.hair },
        omit: (mesh, mat, y) => (mesh === 'Witch_Head' && (mat === 'Purple' || mat === 'Gold')) || (!riding && mesh === 'Witch_Legs' && y > LEGS_UNDER) })
      : await people('Male_Adventurer', { ...opts,
        tint: { Green: K.robe, LightGreen: K.robe, Brown: K.boots, Brown2: LEATHER, Grey: K.boots, Black: dark(K.boots, 0.7), Hair: K.hair, Eyebrows: K.hair },
        omit: riding ? undefined : (mesh, mat, y) => /_Legs$/.test(mesh) && y > LEGS_UNDER });
    let S;
    if (!riding) {
      S = skirt(f, K.robe);
      sash(f, S, school === 'sorcerer' ? K.robe : K.trim, K.sash);
    } else {
      // in the saddle the robe is split over the legs (shells), its tail spread back over the horse
      const h = f.bones.hips, tris = [], N = 8;
      const at = (i, t) => { const a = Math.PI * (0.55 + 0.9 * i / N), r = 0.2 + 0.2 * t; return new THREE.Vector3(h.x + Math.sin(a) * r * 1.05, h.y + 0.12 - 0.55 * t, h.z + Math.cos(a) * (r + 0.28 * Math.min(1, t * 1.8))); };
      for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) tris.push(...quad(at(i, j / 3), at(i, (j + 1) / 3), at(i + 1, (j + 1) / 3), at(i + 1, j / 3)));
      const hips = () => ({ bones: [slot('Hips'), 0, 0, 0], weights: [1, 0, 0, 0] });
      const inside = [];
      for (let i = 0; i < tris.length; i += 3) inside.push(tris[i], tris[i + 2], tris[i + 1]);
      cloth(f, tris, plain(K.robe), hips);
      cloth(f, inside, plain(dark(K.robe, 0.45)), hips);
      S = { cx: h.x, cz: h.z, top: h.y + 0.13, hem: h.y - 0.4, knee: h.y - 0.3, rings: [{ rx: 0.18, rz: 0.15 }] };
      const belt = put(f, new THREE.CylinderGeometry(0.19, 0.195, 0.11, 14, 1, true).scale(1, 1, 0.82), plain(K.sash), h.x, h.y + 0.13, h.z);
      belt.userData.attach = 'Hips';
    }
    const sh = f.bones.shL.clone().add(f.bones.shR).multiplyScalar(0.5);
    if (K.wear.includes('stole')) {
      for (const side of [-1, 1]) {
        strip(f, S, sh.x + side * 0.082, 0.082, sh.y + 0.02, riding ? S.top : S.top - 0.52, plain(K.trim), 0.022);
        if (!riding) strip(f, S, sh.x + side * 0.082, 0.085, S.top - 0.52, S.top - 0.57, plain(K.sash), 0.023);
      }
      // a gold clasp at the throat
      const clasp = put(f, new THREE.OctahedronGeometry(0.045, 0), plain(K.trim), sh.x, sh.y - 0.03, frontAt(f, sh.x, sh.y - 0.04) + 0.02);
      clasp.userData.attach = 'Chest';
    }
    if (K.wear.includes('hood')) hood(f, K.wear.includes('furtrim') ? K.robe : dark(K.robe, 0.72), K.wear.includes('furtrim') ? plain('#f7f8fa') : plain('#8c2328'), K.wear.includes('furtrim') ? 0.036 : 0.016);
    if (hatted) await wizardHat(f, K.robe, K.trim);
    if (K.wear.includes('antlers')) antlers(f);
    staff(f, K.staff, riding);
    return riding ? mount(f) : f;
  }

  const out = {};
  for (const [school, kinds] of Object.entries(BAKED)) for (const kind of kinds) {
    const make = () => mage(school, { woman: kind === '_f', riding: kind === '_horse' });
    make.budget = kind === '_horse' ? 4200 : 2400;
    // (a mage is one among hundreds, and is picked out by his staff: far off he keeps more shape than a soldier,
    // or the shaft goes and its head floats)
    make.far = [0.4, 0.04];
    out[`mage_${school}${kind}`] = make;
  }
  // the pieces others are dressed with too (people.js)
  Object.defineProperty(out, 'parts', { value: { skirt, strip, cloth, legWeights, trunkWeights, frontAt, flip, dark, slot, quad, LEGS_UNDER } });
  return out;
}
