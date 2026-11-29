// V3's great works and wyrdstone, composed in the bake from the CC0 Quaternius Fantasy RTS and Medieval Village packs
// and pieces made here. Each is one vertex-coloured mesh like every other building, facing +z, sized across its widest
// side. The Academy, a walled court of halls round a tall tower, a little wider than the cathedral; the Observatory,
// the pack's stone temple with its spire off and a dome and telescope on; the Conclave, the pack's tall timber temple
// darkened and walled in; and wyrdstone, as an outcrop and as a working.
// Nothing here runs in the game: bake.js adds these to its buildings and writes them into assets/models.glb.

// Wyrdstone: a pale blue-green (the V3-1 spec says violet veins; change it here).
const WYRD = ['#8fded0', '#c4fbee', '#5fb9b0'];
const ACADEMY_ROOF = '#47538a', STONE = '#b4b4a9', STONE_DARK = '#888880', WALLS = '#c4c5bb', WOOD = '#886a42', IRON = '#3b3f45';

export function workBuildings({ THREE, R, C, split }) {
  let seed = 3;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const flat = c => new THREE.MeshLambertMaterial({ color: c });
  const add = (g, geo, colour, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0 } = {}) => {
    const m = new THREE.Mesh(geo, flat(colour));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };
  const box = (g, w, h, d, colour, x = 0, y = 0, z = 0, turn) => add(g, new THREE.BoxGeometry(w, h, d), colour, x, y + h / 2, z, turn);
  // a round (n-sided) body standing on y, and a pointed roof
  const drum = (g, r0, r1, h, colour, x, y, z, n = 8) => add(g, new THREE.CylinderGeometry(r1, r0, h, n), colour, x, y + h / 2, z, { ry: Math.PI / n });
  const cone = (g, r, h, colour, x, y, z, n = 8) => add(g, new THREE.ConeGeometry(r, h, n), colour, x, y + h / 2, z, { ry: Math.PI / n });
  // a spike of crystal from `at` leaning along `way`
  function shard(g, at, way, len, r, colour = WYRD[Math.floor(rand() * 3)]) {
    const d = way.clone().normalize(), m = add(g, new THREE.CylinderGeometry(r * 0.75, r, len * 0.72, 6), colour), tip = add(g, new THREE.ConeGeometry(r * 0.75, len * 0.28, 6), WYRD[1]);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d);
    m.position.copy(at).addScaledVector(d, len * 0.36);
    tip.position.copy(at).addScaledVector(d, len * 0.86);
    m.quaternion.copy(q);
    tip.quaternion.copy(q);
  }
  const cluster = (g, at, size, count = 5, spread = 0.9) => {
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2, lean = i ? 0.25 + rand() * spread : 0.1;
      shard(g, at.clone().add(V(Math.cos(a) * size * 0.25 * (i ? 1 : 0), 0, Math.sin(a) * size * 0.25 * (i ? 1 : 0))), V(Math.cos(a) * lean, 1, Math.sin(a) * lean), size * (i ? 0.45 + rand() * 0.45 : 1), size * (i ? 0.09 + rand() * 0.05 : 0.16));
    }
  };

  // A pack model with its materials recoloured (`tint`: a colour, or a factor to darken by) and any triangle `drop`
  // picks (its material and the height of its middle) left out.
  async function pack(name, { tint = {}, drop, maker = R.rtsModel } = {}) {
    const o = await maker(name);
    o.updateMatrixWorld(true);
    const gone = [];
    o.traverse(m => {
      if (!m.isMesh) return;
      const mats = [].concat(m.material).map(x => {
        const c = x.clone(), t = tint[x.name];
        if (typeof t === 'number') c.color.multiplyScalar(t);
        else if (t) c.color.set(t);
        return c;
      });
      m.material = mats.length === 1 ? mats[0] : mats;
      if (!drop || mats.length > 1) return;
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(), P = g.attributes.position, keep = [], v = V(0, 0, 0);
      for (let i = 0; i < P.count; i += 3) {
        let y = 0;
        for (let k = 0; k < 3; k++) y += v.fromBufferAttribute(P, i + k).applyMatrix4(m.matrixWorld).y / 3;
        if (!drop(mats[0].name, y)) keep.push(i, i + 1, i + 2);
      }
      const out = new THREE.BufferGeometry();
      for (const [key, A] of Object.entries(g.attributes)) {
        const a = new Float32Array(keep.length * A.itemSize);
        keep.forEach((s, k) => { for (let j = 0; j < A.itemSize; j++) a[k * A.itemSize + j] = A.array[s * A.itemSize + j]; });
        out.setAttribute(key, new THREE.BufferAttribute(a, A.itemSize));
      }
      m.geometry = out;
      if (!keep.length) gone.push(m);
    });
    for (const m of gone) m.parent.remove(m);
    return o;
  }
  const place = (g, o, x, z, ry = 0, k = 1, y = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = ry;
    o.scale.multiply(V(...[].concat(k.length ? k : [k, k, k])));
    g.add(o);
    return o;
  };
  const done = (g, width) => split(C.fit(g, width)).gear;

  // ---- the Academy ----
  async function academy() {
    seed = 3;
    const g = new THREE.Group(), H = 10.2, tall = 3.6, thick = 0.9;
    box(g, H * 2, 0.3, H * 2, '#a6a79c');
    box(g, 3.4, 0.31, H * 2 - 1, '#c2c1b2', 0, 0.01, 0.5);
    // the curtain round the court, a gate in the front
    const wall = (len, x, z, along) => {
      box(g, along ? len : thick, tall, along ? thick : len, STONE, x, 0, z);
      box(g, along ? len : thick + 0.24, 0.3, along ? thick + 0.24 : len, STONE_DARK, x, tall, z);
      for (let t = -len / 2 + 0.7; t < len / 2 - 0.3; t += 1.5) box(g, along ? 0.75 : thick, 0.6, along ? thick : 0.75, STONE, x + (along ? t : 0), tall + 0.3, z + (along ? 0 : t));
    };
    wall(H * 2, 0, -H, true);
    wall(H * 2, -H, 0, false);
    wall(H * 2, H, 0, false);
    for (const s of [-1, 1]) {
      wall(H - 2.2, s * (H + 2.2) / 2, H, true);
      drum(g, 1.1, 1.0, 5.4, WALLS, s * 2.7, 0, H, 8);
      cone(g, 1.45, 2.6, ACADEMY_ROOF, s * 2.7, 5.4, H);
    }
    box(g, 3.4, 1.0, thick, WALLS, 0, 3.7, H);
    box(g, 3.2, 3.4, 0.25, '#5a4030', 0, 0.3, H - 0.1);
    box(g, 0.12, 3.4, 0.3, IRON, 0, 0.3, H - 0.08);
    for (let i = 0; i < 3; i++) box(g, 4.6 - i * 0.5, 0.15, 0.5, STONE_DARK, 0, i * 0.12, H + 1.2 - i * 0.4);
    // turrets at the corners
    for (const x of [-H, H]) for (const z of [-H, H]) {
      drum(g, 1.75, 1.55, 6.6, WALLS, x, 0, z);
      drum(g, 1.85, 1.85, 0.4, STONE_DARK, x, 6.2, z);
      cone(g, 2.15, 4.2, ACADEMY_ROOF, x, 6.6, z);
      cone(g, 0.22, 1.0, '#d8b04a', x, 10.6, z, 4);
      for (const a of [0, 1, 2, 3]) box(g, 0.4, 0.9, 0.12, '#2c2c34', x + Math.sin(a * Math.PI / 2) * 1.6, 4.4, z + Math.cos(a * Math.PI / 2) * 1.6, { ry: a * Math.PI / 2 });
    }
    // the lesser halls along the sides and at the back
    const roofs = { Main: ACADEMY_ROOF, Walls: WALLS };
    for (const s of [-1, 1]) place(g, await pack('Houses_SecondAge_2_Level2', { tint: roofs }), s * 6.4, 2.2, s * -Math.PI / 2, [1.05, 1.15, 0.9], 0.3);
    for (const s of [-1, 1]) place(g, await pack('Houses_SecondAge_1_Level2', { tint: roofs }), s * 6.0, -6.2, 0, [0.95, 1.2, 0.95], 0.3);
    // the great tower, the pack's stone temple drawn up tall, a crystal of wyrdstone over its spire
    const tower = await pack('Temple_SecondAge_Level1', { tint: roofs });
    place(g, tower, 0, -3.4, 0, [1.12, 2.15, 1.02], 0.3);
    const top = new THREE.Box3().setFromObject(tower), c = top.getCenter(V(0, 0, 0));
    // (the spire's own point, found among its highest vertices)
    let point = V(c.x, -Infinity, c.z);
    tower.updateMatrixWorld(true);
    tower.traverse(m => { if (!m.isMesh) return; const P = m.geometry.attributes.position, v = V(0, 0, 0); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); if (v.y > point.y) point = v.clone(); } });
    add(g, new THREE.TorusGeometry(0.75, 0.13, 6, 14), '#d8b04a', point.x, point.y + 0.15, point.z, { rx: Math.PI / 2 });
    add(g, new THREE.OctahedronGeometry(1, 0).scale(0.85, 1.7, 0.85), WYRD[0], point.x, point.y + 1.7, point.z);
    for (let i = 0; i < 4; i++) shard(g, V(point.x, point.y + 0.2, point.z), V(Math.cos(i * Math.PI / 2), 0.9, Math.sin(i * Math.PI / 2)), 1.4, 0.16);
    return done(g, 23.2);   // (about 21.7 m across: the rotated halls pad the box it is sized by)
  }

  // ---- the Observatory ----
  async function observatory() {
    const g = new THREE.Group(), CUT = 13.9;
    const body = await pack('Temple_SecondAge_Level2', { tint: { Main: '#4f6675' }, drop: (mat, y) => mat === 'Main' && y > CUT });
    g.add(body);
    // the top of the drum the spire stood on
    g.updateMatrixWorld(true);
    const b = new THREE.Box3(), v = V(0, 0, 0);
    body.traverse(m => { if (!m.isMesh) return; const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); if (v.y > CUT - 1.2 && v.y < CUT + 0.8) b.expandByPoint(v); } });
    if (b.isEmpty()) throw new Error('observatory: no drum found under the spire');
    const c = b.getCenter(V(0, 0, 0)), size = b.getSize(V(0, 0, 0)), r = Math.max(size.x, size.z) / 2 * 1.08, y = b.max.y;
    drum(g, r * 1.12, r * 1.12, 0.45, STONE_DARK, c.x, y - 0.25, c.z, 12);
    drum(g, r, r, 0.7, WALLS, c.x, y + 0.2, c.z, 12);
    const dome = y + 0.9, open = 0.34;
    // the dome in copper gone green, with the slit open to the front
    add(g, new THREE.SphereGeometry(r, 14, 6, Math.PI / 2 + open, Math.PI * 2 - open * 2, 0, Math.PI / 2).toNonIndexed(), '#6fae9b', c.x, dome, c.z);
    add(g, new THREE.SphereGeometry(r * 0.9, 10, 5, Math.PI / 2 - open * 1.2, open * 2.4, 0, Math.PI / 2).toNonIndexed(), '#1d242a', c.x, dome, c.z);
    for (const s of [-1, 1]) add(g, new THREE.TorusGeometry(r * 1.005, 0.1, 4, 14, Math.PI / 2), '#4c7f70', c.x + s * Math.sin(open) * r * 0.96, dome, c.z, { ry: -Math.PI / 2 });
    // the telescope, out through the slit and up at the sky
    const way = V(0, Math.sin(0.72), Math.cos(0.72)), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), way), root = V(c.x, dome + r * 0.15, c.z);
    for (const [from, to, radius, colour] of [[0.2, 1.5, 0.17, '#b8913f'], [1.5, 1.92, 0.22, '#b8913f'], [0.9, 1.02, 0.2, '#6b5327'], [1.9, 2.02, 0.25, '#6b5327']]) {
      const m = add(g, new THREE.CylinderGeometry(r * radius, r * radius, r * (to - from), 10), colour);
      m.position.copy(root).addScaledVector(way, r * (from + to) / 2);
      m.quaternion.copy(q);
    }
    cone(g, 0.16, 1.3, '#d8b04a', c.x, dome + r - 0.1, c.z - r * 0.15, 6);
    return done(g, 15);
  }

  // ---- the Conclave ----
  async function conclave() {
    seed = 11;
    const g = new THREE.Group(), H = 6.6;
    place(g, await pack('Temple_FirstAge_Level3', { tint: { Wood: 0.34, Wood_Light: 0.5, Main: '#4a2a66' } }), 0, -0.4, 0, [1.05, 1.08, 1.05]);
    // a close black palisade all round, one narrow door in it, shut
    const tones = ['#3a2e29', '#302523', '#46372f'];
    const run = (x0, z0, x1, z1) => {
      const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.52);
      for (let i = 0; i <= n; i++) {
        const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, h = 3.7 + rand() * 0.45, r = 0.25 + rand() * 0.06, tone = tones[i % 3];
        if (Math.abs(x) < 0.95 && z > H - 0.1) continue;
        drum(g, r, r * 0.94, h, tone, x, 0, z, 6);
        cone(g, r * 0.94, 0.55, tone, x, h, z, 6);
      }
    };
    run(-H, -H, H, -H); run(-H, H, H, H); run(-H, -H, -H, H); run(H, -H, H, H);
    for (const s of [-1, 1]) {
      drum(g, 0.45, 0.42, 5.4, '#1c1614', s * 1.1, 0, H, 6);
      cone(g, 0.55, 1.2, '#4a2a66', s * 1.1, 5.4, H, 6);
      // a pale lamp by the door, and a long dark hanging
      add(g, new THREE.OctahedronGeometry(0.22, 0), '#b58cff', s * 1.1, 4.1, H + 0.55);
    }
    box(g, 1.9, 0.45, 0.6, '#1c1614', 0, 3.9, H);
    box(g, 1.75, 3.6, 0.22, '#3a2c26', 0, 0, H);
    for (const y of [0.5, 1.8, 3.0]) box(g, 1.7, 0.16, 0.27, IRON, 0, y, H);
    box(g, 0.1, 3.6, 0.26, '#120d0c', 0, 0, H);
    for (const x of [-4.2, 4.2]) box(g, 0.9, 2.6, 0.1, '#5a3280', x, 1.2, H + 0.34);
    return done(g, 15);
  }

  // ---- wyrdstone ----
  const pale = { Stone: '#9ea8a6' };
  async function rocks(g, list) {
    for (const [name, x, z, k, ry] of list) place(g, await pack(name, { tint: pale }), x, z, ry, k, -0.15);
  }
  async function outcrop() {
    seed = 5;
    const g = new THREE.Group();
    await rocks(g, [['Resource_Rock_1', -0.5, -0.4, 0.9, 0.4], ['Resource_Rock_2', 1.5, 0.5, 0.75, 2.1], ['Resource_Rock_2', -1.4, 1.2, 0.5, 4], ['Resource_Rock_1', 0.9, -1.3, 0.45, 1]]);
    cluster(g, V(0.2, 1.4, 0.5), 2.7, 7);
    cluster(g, V(1.7, 0.7, 1.2), 1.4, 5);
    cluster(g, V(-1.8, 0.4, 0.9), 1.1, 4);
    cluster(g, V(-0.9, 2.2, -0.7), 1.2, 4);
    // veins running out of the foot of it
    for (let i = 0; i < 14; i++) {
      const a = rand() * Math.PI * 2, d = 1.9 + rand() * 1.1;
      shard(g, V(Math.cos(a) * d, 0, Math.sin(a) * d), V(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4), 0.3 + rand() * 0.45, 0.09);
    }
    return done(g, 6);
  }
  async function working() {
    seed = 9;
    const g = new THREE.Group();
    // the pack's mine head cut into pale rock, the seam showing beside its mouth
    place(g, await pack('Mine', { tint: pale }), -1.2, -1.0, 0, 1);
    await rocks(g, [['Resource_Rock_1', 3.3, -2.4, 0.85, 1.2], ['Resource_Rock_2', 2.8, -0.4, 0.55, 0.3]]);
    cluster(g, V(2.7, 1.5, -1.7), 2.4, 8);
    cluster(g, V(2.3, 0.4, 0.5), 1.1, 5);
    cluster(g, V(-1.6, 5.4, -1.6), 1.3, 5);
    for (let i = 0; i < 9; i++) shard(g, V(1.4 + i * 0.28 + rand() * 0.2, 0.1 + rand() * 0.2, -0.2 - i * 0.2), V(rand() - 0.5, 1, 0.5), 0.35 + rand() * 0.35, 0.1);
    // a timber hoist over a shaft, its wheel, rope and bucket
    const hx = 2.2, hz = 2.6;
    box(g, 1.5, 0.35, 1.5, STONE_DARK, hx, 0, hz);
    box(g, 1.1, 0.36, 1.1, '#17201f', hx, 0.02, hz);
    for (const s of [-1, 1]) for (const t of [-1, 1]) box(g, 0.18, 3.5, 0.18, WOOD, hx + s * 0.95, 0, hz + t * 0.55, { rz: s * 0.14, rx: -t * 0.14 });
    box(g, 1.7, 0.2, 0.2, '#6b5030', hx, 3.2, hz);
    add(g, new THREE.TorusGeometry(0.42, 0.07, 5, 12), IRON, hx, 3.3, hz);
    box(g, 0.05, 1.9, 0.05, '#c9bd9a', hx + 0.42, 1.4, hz);
    drum(g, 0.24, 0.3, 0.42, '#6b4a2e', hx + 0.42, 1.0, hz, 8);
    cluster(g, V(hx + 0.42, 1.35, hz), 0.45, 4);
    // a cart and a crate of what has come up
    const cart = await pack('Cart', { maker: R.mvpModel });
    place(g, cart, -3.0, 2.8, 0.5, 0.75);
    cluster(g, V(-3.0, 0.7, 2.8), 0.8, 6, 1.4);
    place(g, await pack('Crate', { maker: R.mvpModel }), -0.2, 3.4, 0.3, 0.8);
    cluster(g, V(-0.2, 0.75, 3.4), 0.6, 5, 1.2);
    return done(g, 10);
  }

  return { academy, observatory, conclave, 'wyrd.outcrop': outcrop, 'wyrd.working': working };
}
