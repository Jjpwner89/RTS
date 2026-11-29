// V3's frost giant, made in the bake from the game's own CC0 people: the bare-chested man of the modular pack rebuilt
// to a giant's proportions on a skeleton of its own (skin.js GIANT, reshape), pale, white-haired and bearded, heavy
// browed, in a fur mantle, a hide kilt, a broad belt and leather wraps, with the side's colour on his sash and the
// cloths hanging from it, and a tree-trunk club. Everything he wears is made here.
// Nothing here runs in the game: bake.js calls giantUnits() and writes what it makes into assets/models.glb.
import * as SU from 'three/addons/utils/SkeletonUtils.js';
import * as SK from './skin.js';

const SKIN = '#a7bdc9', SKIN_DARK = '#8ba3b2', HAIR = '#eef3f6', FUR = '#d9d6cc', FUR_DARK = '#a9a294', HIDE = '#5b4838', LEATHER = '#4a3628', BARK = '#584030', BARK_DARK = '#432f22', HEARTWOOD = '#b18d62', BONE = '#ded4bc';
const slot = n => SK.HUMAN.indexOf(n);

export function giantUnits({ THREE, R, put, plain, headAt, placeHeld, teamMat }) {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // A mesh from triangles of points, with each point's skin weights ({bones, weights} or a function of the point).
  function cloth(fig, tris, material, skin) {
    const g = new THREE.BufferGeometry(), pos = [], bones = [], weights = [];
    for (const p of tris) {
      pos.push(p.x, p.y, p.z);
      const s = typeof skin === 'function' ? skin(p) : skin;
      bones.push(...s.bones); weights.push(...s.weights);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('bones', new THREE.Float32BufferAttribute(bones, 4));
    g.setAttribute('weights', new THREE.Float32BufferAttribute(weights, 4));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    fig.group.add(m);
    return m;
  }
  const rigid = bone => ({ bones: [slot(bone), 0, 0, 0], weights: [1, 0, 0, 0] });
  const quad = (a, b, c, d) => [a, b, c, a, c, d];
  const both = tris => { const out = [...tris]; for (let i = 0; i < tris.length; i += 3) out.push(tris[i], tris[i + 2], tris[i + 1]); return out; };

  // How far forward the figure stands at (x, y), whatever it wears there (null: nothing there).
  function frontAt(fig, x, y) {
    fig.group.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(V(x, y, 20), V(0, 0, -1));
    const meshes = fig.group.children.filter(m => m.isMesh && m.geometry.attributes.bones && !m.userData.attach);
    for (const m of meshes) { m.geometry.boundingBox = m.geometry.boundingSphere = null; m.material.side = THREE.DoubleSide; }
    const hit = ray.intersectObjects(meshes, false)[0];
    return hit ? hit.point.z : null;
  }
  // Every skinned vertex of the figure as it stands: where it is, which way it faces, its weights, its mesh.
  function vertices(fig) {
    const out = [];
    for (const m of fig.group.children) {
      const A = m.isMesh && m.geometry.attributes;
      if (!A || !A.bones) continue;
      for (let i = 0; i < A.position.count; i++) {
        const bones = [0, 1, 2, 3].map(j => A.bones.getComponent(i, j)), weights = [0, 1, 2, 3].map(j => A.weights.getComponent(i, j));
        out.push({ p: new THREE.Vector3().fromBufferAttribute(A.position, i), n: A.normal ? new THREE.Vector3().fromBufferAttribute(A.normal, i) : V(0, 1, 0), bones, weights, main: bones[weights.indexOf(Math.max(...weights))], m });
      }
    }
    return out;
  }
  // The skin weights of the nearest vertex of the trunk or legs to a point.
  const nearest = (list, p) => list.reduce((best, v) => (v.p.distanceToSquared(p) < best.p.distanceToSquared(p) ? v : best), list[0]);

  // ---- fur: tufts standing off a shell, hanging a little ----
  function tufts(fig, list, count, size, colours) {
    for (let k = 0; k < count && list.length; k++) {
      const v = list[Math.floor(rand() * list.length)], down = v.n.clone().multiplyScalar(0.55).add(V((rand() - 0.5) * 0.4, -1, (rand() - 0.5) * 0.4)).normalize();
      const len = size * (0.7 + rand() * 0.8), r = size * (0.22 + rand() * 0.14);
      const side = down.clone().cross(v.n).normalize(), up = side.clone().cross(down).normalize();
      const base = [0, 1, 2].map(i => { const a = i / 3 * Math.PI * 2; return v.p.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r); });
      const tip = v.p.clone().addScaledVector(down, len).addScaledVector(v.n, len * 0.15);
      const tris = [];
      for (let i = 0; i < 3; i++) tris.push(base[i], base[(i + 1) % 3], tip);
      cloth(fig, both(tris), plain(colours[k % colours.length]), { bones: v.bones, weights: v.weights });
    }
  }
  // A lock of hair or beard: a spike from `a` to `b`, `r` thick at the root, on the head.
  function lock(fig, a, b, r, colour = HAIR, sides = 5, bone = 'Head') {
    const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r * 0.12, r, d.length(), sides);
    const m = put(fig, g, plain(colour), 0, 0, 0);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    m.userData.attach = bone;
    return m;
  }
  function lump(fig, geo, colour, p, bone = 'Head') {
    const m = put(fig, geo, typeof colour === 'string' ? plain(colour) : colour, p.x, p.y, p.z);
    m.userData.attach = bone;
    return m;
  }

  // ---- the face: a heavy brow, a broad nose, a long white beard and mane ----
  function face(fig) {
    fig.group.updateMatrixWorld(true);
    const eyes = new THREE.Box3(), all = vertices(fig);
    for (const v of all) if (v.m.material.name === 'Eye') eyes.expandByPoint(v.p);
    if (eyes.isEmpty()) throw new Error('giant: no eyes found on the head, so no face can be built round them');
    const e = eyes.getCenter(new THREE.Vector3()), { c, s, top } = headAt(fig);
    const w = Math.max(0.2, (eyes.max.x - eyes.min.x) * 0.85), z = eyes.max.z;   // half the face's width, and its front
    // the brow: a ridge standing out over the eyes, with shaggy white eyebrows drawn down to the middle
    for (const side of [-1, 1]) {
      const ridge = lump(fig, new THREE.BoxGeometry(w * 0.98, w * 0.32, w * 0.42), SKIN_DARK, V(e.x + side * w * 0.48, e.y + w * 0.36, z - w * 0.06));
      ridge.rotation.z = side * 0.2;
      const brow = lump(fig, new THREE.BoxGeometry(w * 0.86, w * 0.15, w * 0.2), HAIR, V(e.x + side * w * 0.5, e.y + w * 0.3, z + w * 0.14));
      brow.rotation.z = side * 0.3;
      lock(fig, V(e.x + side * w * 0.86, e.y + w * 0.36, z + w * 0.08), V(e.x + side * w * 1.35, e.y + w * 0.55, z - w * 0.2), w * 0.12);
    }
    const nose = lump(fig, new THREE.OctahedronGeometry(1, 1).scale(w * 0.26, w * 0.42, w * 0.3), SKIN_DARK, V(e.x, e.y - w * 0.3, z + w * 0.12));
    nose.rotation.x = -0.2;
    const mouth = e.y - w * 0.82, front = z + w * 0.03;
    // the beard lies on whatever is under it: never behind the mantle or the chest
    const over = (x, y, least) => { const f = frontAt(fig, x, y); return f == null ? least : Math.max(least, f + w * 0.2); };
    // moustache drooping past the jaw
    for (const side of [-1, 1]) {
      lock(fig, V(e.x + side * w * 0.05, mouth + w * 0.16, front + w * 0.18), V(e.x + side * w * 0.9, mouth - w * 0.35, front + w * 0.02), w * 0.19);
      lock(fig, V(e.x + side * w * 0.82, mouth - w * 0.27, front + w * 0.04), V(e.x + side * w * 1.0, mouth - w * 1.5, front + w * 0.12), w * 0.13);
    }
    // the beard: a broad mass under the chin, split into locks down over the chest
    const chin = mouth - w * 0.45;
    const mass = lump(fig, new THREE.CylinderGeometry(w * 0.95, w * 0.62, w * 1.25, 8).scale(1, 1, 0.55), HAIR, V(e.x, chin - w * 0.28, front - w * 0.18));
    mass.rotation.x = -0.12;
    for (const [x, len, r] of [[0, 2.9, 0.5], [-0.45, 2.4, 0.42], [0.45, 2.45, 0.42], [-0.85, 1.6, 0.3], [0.85, 1.65, 0.3], [-0.2, 2.2, 0.36], [0.24, 2.0, 0.36]]) {
      const root = V(e.x + x * w, chin - w * 0.35, front - w * (0.1 + Math.abs(x) * 0.25)), end = V(e.x + x * w * 1.12, chin - w * (0.55 + len), 0);
      // (a lock in two lengths, so it bends out over the mantle's edge)
      const mid = root.clone().lerp(end, 0.45);
      mid.z = over(mid.x, mid.y, root.z + w * 0.12);
      end.z = over(end.x, end.y, mid.z - w * 0.25);
      lock(fig, root, mid.clone().lerp(end, 0.25), r * w);
      lock(fig, mid, end, r * w * 0.78);
    }
    for (const side of [-1, 1]) lock(fig, V(e.x + side * w * 1.05, e.y - w * 0.4, z - w * 0.75), V(e.x + side * w * 0.82, chin - w * 0.9, z - w * 0.4), w * 0.28);
    // his hair: a cap swept back from the brow, and a mane down the back of the head and over the mantle
    const dome = new THREE.SphereGeometry(1, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.56), D = dome.attributes.position;
    for (let i = 0; i < D.count; i++) {
      // (broken into ridges, so it shades as hair; the same push for a vertex wherever it is met again)
      const x = D.getX(i), y = D.getY(i), z = D.getZ(i), k = 1 + 0.13 * Math.sin(Math.atan2(x, z) * 6 + y * 4) * Math.min(1, (1 - y) * 3);
      D.setXYZ(i, x * k, y * k, z * k);
    }
    const cap = lump(fig, dome.scale(s.x * 0.52, s.y * 0.4, s.z * 0.54).toNonIndexed(), '#dde4e9', V(c.x, top - s.y * 0.37, c.z - s.z * 0.04));
    cap.geometry.computeVertexNormals();
    cap.rotation.x = -0.35;
    cap.material.side = THREE.DoubleSide;
    // locks swept back over it from the brow, so it reads as hair and not a helm
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) / 4, high = top - s.y * (0.06 + 0.1 * x * x);
      lock(fig, V(c.x + x * s.x * 0.36, high - s.y * 0.06, c.z + s.z * (0.36 - 0.12 * x * x)), V(c.x + x * s.x * 0.55, high - s.y * (0.12 + rand() * 0.2), c.z - s.z * (0.55 + rand() * 0.2)), w * 0.3, i % 2 ? HAIR : '#d5dde3');
    }
    for (let i = 0; i < 15; i++) {
      const a = Math.PI * (0.45 + 1.1 * i / 14), r = s.x * 0.44;
      const root = V(c.x + Math.sin(a) * r, top - s.y * (0.18 + rand() * 0.14), c.z + Math.cos(a) * r);
      lock(fig, root, V(c.x + Math.sin(a) * r * 1.5, root.y - s.y * (0.85 + rand() * 0.5), c.z + Math.cos(a) * r * 1.45), w * 0.36);
    }
  }

  // ---- belt, sash, hanging cloths, strap and wraps ----
  const TRUNK = new Set(['Hips', 'Abdomen', 'Torso', 'Chest'].map(slot));
  const LEGS = new Set(['Hips', 'Abdomen', 'UpperLegL', 'UpperLegR'].map(slot));
  // the trunk's half widths at a height, about its middle
  function girth(list, y, cx, cz, band = 0.2) {
    let rx = 0.3, rz = 0.25;
    for (const v of list) if (Math.abs(v.p.y - y) < band) { rx = Math.max(rx, Math.abs(v.p.x - cx)); rz = Math.max(rz, Math.abs(v.p.z - cz)); }
    return { rx, rz };
  }
  function dress(fig) {
    const all = vertices(fig), h = fig.bones.hips, waist = h.y + 0.2;
    const low = all.filter(v => LEGS.has(v.main)), { rx, rz } = girth(low, waist, h.x, h.z, 0.25), N = 20;
    // (the belt lies on him all round, found by a ray from outside at each point, and moves with what it lies on)
    fig.group.updateMatrixWorld(true);
    const worn = fig.group.children.filter(m => m.isMesh && m.geometry.attributes.bones && !m.userData.attach), ray = new THREE.Raycaster();
    for (const m of worn) { m.geometry.boundingBox = m.geometry.boundingSphere = null; m.material.side = THREE.DoubleSide; }
    const radius = (i, y) => {
      const a = i / N * Math.PI * 2, out = V(Math.sin(a), 0, Math.cos(a));
      ray.set(V(h.x, y, h.z).addScaledVector(out, 4), out.clone().negate());
      const hit = ray.intersectObjects(worn, false).find(x => 4 - x.distance < Math.max(rx, rz) * 1.25);
      return hit ? 4 - hit.distance : Math.min(rx, rz);
    };
    const radii = Array.from({ length: N }, (_, i) => Math.max(radius(i, waist - 0.14), radius(i, waist), radius(i, waist + 0.14)));
    const ring = (i, y, out) => { const a = i / N * Math.PI * 2, r = radii[i % N] + out; return V(h.x + Math.sin(a) * r, y, h.z + Math.cos(a) * r); };
    const trunkLow = all.filter(v => LEGS.has(v.main));
    const band = (y0, y1, out, material) => {
      const tris = [];
      for (let i = 0; i < N; i++) tris.push(...quad(ring(i, y0, out), ring(i, y1, out), ring(i + 1, y1, out), ring(i + 1, y0, out)));
      cloth(fig, both(tris), material, p => nearest(trunkLow, p));
    };
    band(waist + 0.16, waist - 0.16, 0.04, plain(LEATHER));
    band(waist + 0.08, waist - 0.08, 0.07, teamMat(1));
    // a bone buckle
    lump(fig, new THREE.CylinderGeometry(0.22, 0.22, 0.09, 7).rotateX(Math.PI / 2), BONE, V(h.x, waist, h.z + radii[0] + 0.09), 'Hips');
    lump(fig, new THREE.OctahedronGeometry(0.1, 0), LEATHER, V(h.x, waist, h.z + radii[0] + 0.16), 'Hips');
    // cloths hanging from the belt before and behind, in the side's colour, trimmed with fur
    const knee = (fig.bones.shinL.y + fig.bones.shinR.y) / 2, drop = knee + 0.12, top = waist - 0.1;
    const legs = (x, y) => {
      const t = Math.min(1, Math.max(0, (top - y) / (top - drop))) * 0.75, left = Math.min(1, Math.max(0, (x - h.x + 0.35) / 0.7));
      return { bones: [slot('Hips'), slot('UpperLegL'), slot('UpperLegR'), 0], weights: [1 - t, t * left, t * (1 - left), 0] };
    };
    // from the belt's own weights at the top to the legs' at the bottom
    const hung = p => {
      const t = Math.min(1, Math.max(0, (waist - 0.05 - p.y) / 0.55)), a = nearest(trunkLow, V(p.x, waist - 0.05, p.z)), b = legs(p.x, p.y), sum = new Map();
      for (const [s, k] of [[a, 1 - t], [b, t]]) for (let j = 0; j < 4; j++) if (s.weights[j] * k > 0) sum.set(s.bones[j], (sum.get(s.bones[j]) || 0) + s.weights[j] * k);
      const four = [...sum].sort((x, y) => y[1] - x[1]).slice(0, 4), all4 = four.reduce((n, x) => n + x[1], 0);
      while (four.length < 4) four.push([0, 0]);
      return { bones: four.map(x => x[0]), weights: four.map(x => x[1] / all4) };
    };
    for (const way of [1, -1]) {
      // how far he stands out before or behind at a height, near the middle
      const depth = y => Math.max(0.2, ...low.filter(v => Math.abs(v.p.y - y) < 0.15 && Math.abs(v.p.x - h.x) < 0.45).map(v => way * (v.p.z - h.z))) + 0.08;
      const rows = Array.from({ length: 6 }, (_, i) => {
        const t = i / 5, y = top + (drop - top) * t, half = 0.46 - 0.08 * t, z = h.z + way * (i ? depth(y) : radii[way > 0 ? 0 : N / 2] + 0.07);
        return [-1, -0.34, 0.34, 1].map(k => V(h.x + k * half, y, z - way * 0.06 * Math.abs(k)));
      });
      const tris = [];
      for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) tris.push(...quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]));
      cloth(fig, both(tris), teamMat(way > 0 ? 0.9 : 0.75), hung);
      for (let j = 0; j <= 8; j++) {
        const p = rows[5][0].clone().lerp(rows[5][3], j / 8);
        const tip = p.clone().add(V((rand() - 0.5) * 0.06, -0.16 - rand() * 0.12, 0));
        cloth(fig, both([p.clone().add(V(-0.08, 0.04, way * 0.02)), p.clone().add(V(0.08, 0.04, way * 0.02)), tip]), plain(j % 2 ? FUR : FUR_DARK), hung(p));
      }
    }
    // a strap over one shoulder to the belt
    const sh = fig.bones.shL.clone().add(fig.bones.shR).multiplyScalar(0.5), from = V(sh.x + 0.5, sh.y - 0.05, 0), to = V(h.x - rx * 0.55, waist + 0.12, 0), rows = [];
    let z = h.z + rz;
    for (let i = 0; i <= 14; i++) {
      const p = from.clone().lerp(to, i / 14);
      const edge = (dx, dy) => { const f = frontAt(fig, p.x + dx, p.y + dy); if (f != null) z = f; return V(p.x + dx, p.y + dy, z + 0.05); };
      rows.push([edge(-0.13, -0.1), edge(0.13, 0.1)]);
    }
    const trunk = all.filter(v => TRUNK.has(v.main));
    const strap = [];
    for (let i = 0; i < 14; i++) strap.push(...quad(rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1]));
    cloth(fig, both(strap), plain(LEATHER), p => nearest(trunk, p));
    // bindings round the forearm and shin wraps
    for (const side of ['L', 'R']) for (const [bone, a, b, at] of [['LowerArm' + side, fig.bones['fore' + side], fig.hands[side].wrist, [0.28, 0.62, 0.9]], ['LowerLeg' + side, fig.bones['shin' + side], null, [0.25, 0.55, 0.85]]]) {
      const own = all.filter(v => v.main === slot(bone) && v.m.userData.part === 'armour');
      if (!own.length) continue;
      const end = b || own.reduce((s, v) => (v.p.y < s.y ? v.p : s), own[0].p).clone().setX(a.x).setZ(own.reduce((s, v) => s + v.p.z, 0) / own.length);
      const axis = end.clone().sub(a).normalize();
      for (const t of at) {
        const mid = a.clone().lerp(end, t);
        const near = own.map(v => v.p.clone().sub(mid)).filter(d => Math.abs(d.dot(axis)) < 0.14).map(d => d.addScaledVector(axis, -d.dot(axis)));
        if (near.length < 4) continue;
        const centre = near.reduce((s, d) => s.add(d), V(0, 0, 0)).divideScalar(near.length), far = near.map(d => d.distanceTo(centre)).sort((x, y) => x - y), r = far[Math.floor(far.length * 0.6)];
        const m = lump(fig, new THREE.CylinderGeometry(r, r, 0.07, 10, 1, true), LEATHER, mid.add(centre), bone);
        m.material.side = THREE.DoubleSide;
        m.quaternion.setFromUnitVectors(V(0, 1, 0), axis);
      }
    }
  }

  // ---- the club: a young trunk, its root end to the foe ----
  // Built in the right hand's prop frame (skin.js giantClub): +x from the grip toward the head, in metres.
  function club(fig) {
    const g = new THREE.Group();
    g.userData.prop = { slot: 'R', item: 'club', canon: new THREE.Matrix4() };
    const profile = [[-0.62, 0.02], [-0.56, 0.19], [-0.38, 0.13], [0.35, 0.14], [1.0, 0.17], [1.7, 0.25], [2.35, 0.37], [2.85, 0.43], [3.15, 0.36]], N = 9;
    const knots = profile.map((_, k) => Array.from({ length: N }, () => (k > 1 && k < profile.length - 1 ? 0.88 + rand() * 0.24 : 1)));
    const at = (k, i) => { const [x, r] = profile[k], a = i % N / N * Math.PI * 2, q = r * knots[k][i % N]; return V(x, Math.cos(a) * q, Math.sin(a) * q); };
    const add = (pts, colour) => {
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      geo.computeVertexNormals();
      g.add(new THREE.Mesh(geo, plain(colour)));
    };
    const bark = [[], []], cut = [];
    for (let k = 0; k < profile.length - 1; k++) for (let i = 0; i < N; i++) bark[(i + (k > 4 ? 1 : 0)) % 3 ? 0 : 1].push(...quad(at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i)));
    for (let i = 0; i < N; i++) cut.push(V(profile.at(-1)[0] + 0.08, 0, 0), at(profile.length - 1, i), at(profile.length - 1, i + 1));
    add(bark[0], BARK); add(bark[1], BARK_DARK); add(cut, HEARTWOOD);
    // lopped branches standing off the head
    for (const [x, a, len, r] of [[2.0, 0.4, 0.34, 0.11], [2.5, 2.4, 0.42, 0.13], [2.75, 4.4, 0.3, 0.12], [2.2, 3.6, 0.24, 0.09], [2.85, 1.2, 0.26, 0.1]]) {
      const out = V(0.45, Math.cos(a), Math.sin(a)).normalize(), root = V(x, Math.cos(a) * 0.22, Math.sin(a) * 0.22);
      for (const [geo, colour, d] of [[new THREE.CylinderGeometry(r * 0.75, r, len + 0.16, 6), BARK_DARK, (len + 0.16) / 2], [new THREE.CylinderGeometry(r * 0.7, r * 0.7, 0.02, 6), HEARTWOOD, len + 0.17]]) {
        const m = new THREE.Mesh(geo, plain(colour));
        m.position.copy(root).addScaledVector(out, d);
        m.quaternion.setFromUnitVectors(V(0, 1, 0), out);
        g.add(m);
      }
    }
    // a leather grip
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 9).rotateZ(-Math.PI / 2), plain(LEATHER));
    wrap.position.x = -0.05;
    g.add(wrap);
    placeHeld(fig, g, 'R');
  }

  async function frostGiant() {
    seed = 7;
    const rigs = await SK.load();
    await SK.tryPose('giant', { src: 'Idle' }, 0);
    const size = rigs.giant.size;
    const f = await R.bake('glb', SK.GIANT.file, {
      rig: 'qmod', skin: 'giant', team: 0, scale: size, hold: ['Hold_Sword_R'], model: { root: SU.clone(rigs.giant.root), clips: [] },
      // (the vest becomes his bare chest; the shorts and sandals, hide)
      // (his own hair is made below: the pack man's quiff reads as a crest)
      omit: (mesh, mat) => mat === 'Hair' || (mesh === 'Beach_Feet' && mat === 'Skin'),
      tint: { Skin: SKIN, LightBrown: SKIN, Red_Dark: HIDE, White: LEATHER, Hair: HAIR, Eyebrows: HAIR, Eye: '#2b78a8', Earrings: '#8a6a3a' },
      armour: [
        { bones: ['ShoulderL', 'ShoulderR', 'Chest'], push: 0.13, color: FUR_DARK },
        { bones: ['Hips', 'UpperLegL', 'UpperLegR'], push: 0.07, color: HIDE },
        { bones: ['LowerArmL', 'LowerArmR'], push: 0.05, color: '#6a513c' },
        // (shin and foot in one wrap, so no skin shows between them)
        { bones: ['LowerLegL', 'LowerLegR', 'FootL', 'FootR', 'PTL', 'PTR'], push: 0.07, color: '#6a5646' },
      ],
    });
    f.group.userData.size = size;
    // the mantle opens down the front in a V, for the beard and the chest
    const chest = f.bones.shL.clone().add(f.bones.shR).multiplyScalar(0.5);
    for (const m of f.group.children) {
      if (m.userData.part !== 'armour' || m.material.color.getHexString() !== FUR_DARK.slice(1)) continue;
      const P = m.geometry.attributes.position, ix = m.geometry.index.array, kept = [];
      for (let t = 0; t < ix.length; t += 3) {
        const x = (P.getX(ix[t]) + P.getX(ix[t + 1]) + P.getX(ix[t + 2])) / 3, y = (P.getY(ix[t]) + P.getY(ix[t + 1]) + P.getY(ix[t + 2])) / 3, z = (P.getZ(ix[t]) + P.getZ(ix[t + 1]) + P.getZ(ix[t + 2])) / 3;
        if (!(z > chest.z + 0.12 && Math.abs(x - chest.x) < Math.max(0, (y - (chest.y - 0.75)) * 0.5))) kept.push(ix[t], ix[t + 1], ix[t + 2]);
      }
      m.geometry.setIndex(kept);
    }
    // shaggy fur over the mantle, round the shin tops and the kilt's hem
    const shell = (colour, keep = () => true) => vertices(f).filter(v => v.m.userData.part === 'armour' && v.m.material.color.getHexString() === colour.slice(1) && keep(v));
    f.group.updateMatrixWorld(true);
    // (no tufts across the opening)
    const mantle = shell(FUR_DARK, v => !(v.p.z > chest.z + 0.1 && Math.abs(v.p.x - chest.x) < Math.max(0.1, (v.p.y - (chest.y - 0.75)) * 0.55)));
    tufts(f, mantle, 260, 0.27, [FUR, FUR, FUR_DARK]);
    const knee = (f.bones.shinL.y + f.bones.shinR.y) / 2;
    tufts(f, shell('#6a5646', v => v.p.y > knee - 0.25), 60, 0.2, [FUR_DARK, FUR]);
    tufts(f, shell(HIDE, v => v.p.y < knee + 0.45), 70, 0.22, [FUR_DARK, '#7a6a55']);
    dress(f);
    face(f);
    club(f);
    return f;
  }
  frostGiant.whole = true;
  return { frostgiant: frostGiant };
}
