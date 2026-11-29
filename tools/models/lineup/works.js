// V3's great works and wyrdstone, composed in the bake from the CC0 Quaternius Fantasy RTS and Medieval Village packs
// and pieces made here. Each is one vertex-coloured mesh like every other building, facing +z, sized across its widest
// side. The Academy, a walled court of halls round a tall tower, a little wider than the cathedral; the Observatory,
// the pack's stone temple with its spire off and a dome and telescope on; the Conclave, a dark tower (or hall) of
// slate behind a blank wall; wyrdstone, as an outcrop and as a working; and Norrhold's jarl's hall, hold and Winter
// Throne, made wholly here. (The Conclave is now a plain stone town house; the dark ones are kept beside it.)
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

  // ---- the Conclave's first make, timber (kept for comparison: building.conclave.timber) ----
  async function conclaveTimber() {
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

  // ---- shared shapes ----
  // A mesh from triangles given as points (three to a triangle), wound both ways: the game draws one side of a face.
  function tris(g, points, colour) {
    const both = [...points];
    for (let i = 0; i < points.length; i += 3) both.push(points[i], points[i + 2], points[i + 1]);
    const geo = new THREE.BufferGeometry().setFromPoints(both);
    geo.computeVertexNormals();
    return add(g, geo, colour);
  }
  const quad = (a, b, c, d) => [a, b, c, a, c, d];
  // a gable roof over `w` (across x) by `l` (along z), its eaves at y, its ridge `h` higher; the gable ends filled
  function gable(g, w, l, h, colour, ends, x, y, z) {
    const X = w / 2, Z = l / 2, p = (a, b, c) => V(x + a, y + b, z + c);
    tris(g, [...quad(p(-X, 0, -Z), p(-X, 0, Z), p(0, h, Z), p(0, h, -Z)), ...quad(p(X, 0, Z), p(X, 0, -Z), p(0, h, -Z), p(0, h, Z))], colour);
    if (ends) tris(g, [p(-X, 0, Z), p(X, 0, Z), p(0, h, Z), p(X, 0, -Z), p(-X, 0, -Z), p(0, h, -Z)], ends);
  }
  // a narrow window lit from within, on a wall facing `ry`
  const slit = (g, x, y, z, ry, colour, h = 1.5, w = 0.28) => {
    box(g, w + 0.18, h + 0.18, 0.1, '#101218', x, y - 0.09, z, { ry });
    box(g, w, h, 0.14, colour, x, y, z, { ry });
  };
  // a high blank wall round a yard, with one heavy shut door in the front: nothing is seen over it
  function yard(g, H, tall, stone, cap, door) {
    const t = 0.8;
    box(g, H * 2 + t, tall, t, stone, 0, 0, -H);
    box(g, t, tall, H * 2 - t, stone, -H, 0, 0);
    box(g, t, tall, H * 2 - t, stone, H, 0, 0);
    for (const s of [-1, 1]) box(g, H - 1.2, tall, t, stone, s * (H + 1.2) / 2, 0, H);
    box(g, H * 2 + t + 0.2, 0.35, t + 0.25, cap, 0, tall, -H);
    for (const s of [-1, 1]) {
      box(g, t + 0.25, 0.35, H * 2, cap, s * H, tall, 0);
      box(g, H - 1.2, 0.35, t + 0.25, cap, s * (H + 1.2) / 2, tall, H);
      box(g, 0.8, tall + 1.1, 1.2, cap, s * 1.6, 0, H);
      cone(g, 0.66, 1.1, cap, s * 1.6, tall + 1.1, H, 4);
    }
    box(g, 4.0, 0.8, 1.0, cap, 0, tall - 0.3, H);
    box(g, 2.4, tall - 0.3, 0.3, door, 0, 0, H + 0.1);
    for (const y of [0.7, 2.2, 3.5]) if (y < tall - 0.4) box(g, 2.4, 0.2, 0.36, '#0c0d11', 0, y, H + 0.1);
  }

  const SLATE = '#525b6c', SLATE_DARK = '#3b4250', NIGHT_STONE = '#2a2f3a', ROOF = '#1d202a', VIOLET = '#c296ff', DOOR = '#231a1c';

  // ---- an earlier Conclave: a squat tower of dark slate behind a blank wall (building.conclave.tower) ----
  async function conclaveTower() {
    const g = new THREE.Group(), H = 7;
    box(g, H * 2, 0.2, H * 2, NIGHT_STONE);
    yard(g, H, 5.2, SLATE_DARK, ROOF, DOOR);
    const R = 4.3, C = -0.8;
    drum(g, R + 0.7, R + 0.3, 2.2, NIGHT_STONE, 0, 0, C);
    drum(g, R + 0.1, R - 0.35, 11.5, SLATE, 0, 2.2, C);
    // a stout crown stepping out over the drum, then a low heavy roof
    drum(g, R - 0.35, R + 0.55, 0.9, NIGHT_STONE, 0, 13.0, C);
    drum(g, R + 0.55, R + 0.55, 2.2, SLATE_DARK, 0, 13.9, C);
    drum(g, R + 0.8, R + 0.8, 0.4, ROOF, 0, 16.1, C);
    cone(g, R + 0.6, 5.4, ROOF, 0, 16.5, C);
    cone(g, 0.28, 2.2, '#4b3470', 0, 21.4, C, 4);
    // four buttresses
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2, x = Math.sin(a) * (R + 0.25), z = C + Math.cos(a) * (R + 0.25);
      box(g, 1.0, 8.5, 1.3, SLATE_DARK, x, 0, z, { ry: a });
      cone(g, 0.8, 1.7, ROOF, x, 8.5, z, 4);
    }
    // few windows, narrow, faint violet: one high over the door, one each side, a ring in the crown
    const face = R * Math.cos(Math.PI / 8);
    for (const a of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
      slit(g, Math.sin(a) * (face - 0.12), 8.2 + (a ? 0 : 1.4), C + Math.cos(a) * (face - 0.12), a, VIOLET, 2.1, 0.32);
      slit(g, Math.sin(a) * (face + 0.5), 14.3, C + Math.cos(a) * (face + 0.5), a, VIOLET, 1.3, 0.34);
    }
    // two cold lamps at the one door
    for (const s of [-1, 1]) add(g, new THREE.OctahedronGeometry(0.3, 0), VIOLET, s * 1.6, 4.4, H + 0.75);
    return done(g, 15);
  }

  // ---- the Conclave, second variant: a long closed hall under a steep black roof ----
  async function conclaveHall() {
    const g = new THREE.Group(), H = 7, W = 7.6, L = 9.6, wall = 8.4, Z = -0.9;
    box(g, H * 2, 0.2, H * 2, NIGHT_STONE);
    yard(g, H, 4.6, SLATE_DARK, ROOF, DOOR);
    box(g, W + 0.7, 1.2, L + 0.7, NIGHT_STONE, 0, 0, Z);
    box(g, W, wall, L, SLATE, 0, 0, Z);
    gable(g, W + 1.2, L + 0.5, 7.4, ROOF, SLATE_DARK, 0, wall, Z);
    box(g, 0.35, 0.4, L + 0.8, '#4b3470', 0, wall + 7.2, Z);
    // deep buttresses down both long sides
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const z = Z - L / 2 + 0.6 + i * (L - 1.2) / 3;
      box(g, 1.1, wall - 1.2, 0.9, SLATE_DARK, s * (W / 2 + 0.35), 0, z);
      cone(g, 0.72, 1.6, ROOF, s * (W / 2 + 0.35), wall - 1.2, z, 4);
      if (i < 3) slit(g, s * (W / 2 + 0.02), 4.6, z + (L - 1.2) / 6, Math.PI / 2, VIOLET, 2.2, 0.3);
    }
    // the front gable: one tall lancet and two small, and horns at the ridge
    const front = Z + L / 2;
    slit(g, 0, wall - 0.6, front + 0.05, 0, VIOLET, 3.6, 0.42);
    for (const s of [-1, 1]) {
      slit(g, s * 2.2, wall - 1.6, front + 0.05, 0, VIOLET, 1.8, 0.28);
      drum(g, 0.75, 0.62, wall + 3.2, SLATE_DARK, s * (W / 2), 0, front);
      cone(g, 0.95, 4.2, ROOF, s * (W / 2), wall + 3.2, front);
      drum(g, 0.75, 0.62, wall + 1.4, SLATE_DARK, s * (W / 2), 0, Z - L / 2);
      cone(g, 0.95, 3.2, ROOF, s * (W / 2), wall + 1.4, Z - L / 2);
    }
    for (const s of [-1, 1]) add(g, new THREE.OctahedronGeometry(0.3, 0), VIOLET, s * 1.6, 3.9, H + 0.75);
    return done(g, 15);
  }

  // ---- the Conclave: a house that keeps its secrets by not drawing the eye ----
  // A plain two-storey stone town house in the pale stone of the town's great buildings, under a roof a shade darker
  // than the town's other roofs (slate grey, or deep brown for building.conclave.brown), well kept; few
  // windows, high, narrow and shuttered; one modest door; a walled yard behind a shut gate. Its one tell is the
  // lantern by the door, with faint violet glass. Nothing else sets it apart.
  const HOUSE_STONE = '#b0b1a6', HOUSE_BASE = '#888880', HOUSE_TRIM = '#c2c3b8', HOUSE_OAK = '#886a42', HOUSE_OAK_DARK = '#6b5030';
  // (two courses of each, a little apart, as the pack's roofs shade)
  const SLATE_ROOF = ['#656d76', '#5a626b'], BROWN_ROOF = ['#6e4a38', '#614031'];
  async function conclave([TILE, TILE_DARK] = SLATE_ROOF) {
    const g = new THREE.Group();
    // the house on the left, its eaves to the street (+z); the yard to its right
    const X = -2.6, W = 9.6, D = 9, Z = -0.5, wall = 6.4, front = Z + D / 2;
    box(g, W + 0.35, 0.7, D + 0.35, HOUSE_BASE, X, 0, Z);
    box(g, W, wall, D, HOUSE_STONE, X, 0, Z);
    box(g, W + 0.18, 0.24, D + 0.18, HOUSE_TRIM, X, 3.25, Z);
    box(g, W + 0.3, 0.3, D + 0.3, HOUSE_TRIM, X, wall - 0.1, Z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 7; i++)
      box(g, i % 2 ? 0.75 : 0.55, 0.42, i % 2 ? 0.55 : 0.75, HOUSE_TRIM, X + sx * (W / 2 - (i % 2 ? 0.3 : 0.2)), 0.75 + i * 0.8, Z + sz * (D / 2 - (i % 2 ? 0.2 : 0.3)));
    // a steep tiled roof, ridge along the street, stone gables and two chimneys
    const rise = 3.9, half = D / 2 + 0.5, y = wall + 0.18, x0 = X - W / 2 - 0.25, x1 = X + W / 2 + 0.25, p = (x, t, s) => V(x, y + rise * t, Z + s * half * (1 - t));
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
      const a = i / 6, b = (i + 1) / 6;
      tris(g, [...quad(p(x0, a, s), p(x1, a, s), p(x1, b, s), p(x0, b, s))], i % 2 ? TILE : TILE_DARK);
    }
    for (const x of [X - W / 2, X + W / 2]) tris(g, [V(x, y, Z - D / 2), V(x, y, Z + D / 2), V(x, y + rise * (1 - 0.5 / half), Z)], HOUSE_STONE);
    box(g, W + 0.7, 0.2, 0.3, TILE_DARK, X, y + rise - 0.1, Z);
    for (const s of [-1, 1]) {
      box(g, 0.9, 2.6, 0.9, HOUSE_STONE, X + s * (W / 2 - 0.9), y + 2.2, Z);
      box(g, 1.1, 0.25, 1.1, HOUSE_BASE, X + s * (W / 2 - 0.9), y + 4.8, Z);
    }
    // a window high and narrow, its shutters closed, on a wall facing `ry`
    const shut = (x, wy, z, ry, h = 1.25, w = 0.8) => {
      const face = new THREE.Group();
      face.position.set(x, wy, z);
      face.rotation.y = ry;
      g.add(face);
      box(face, w + 0.3, 0.18, 0.28, HOUSE_TRIM, 0, -0.18, 0);
      box(face, w + 0.24, 0.2, 0.22, HOUSE_TRIM, 0, h, 0);
      for (const s of [-1, 1]) {
        box(face, w / 2 - 0.02, h, 0.12, HOUSE_OAK, s * w / 4, 0, 0);
        box(face, w / 2 - 0.1, 0.09, 0.15, IRON, s * w / 4, h * 0.22, 0);
        box(face, w / 2 - 0.1, 0.09, 0.15, IRON, s * w / 4, h * 0.72, 0);
      }
    };
    for (const x of [-3, 0, 3]) shut(X + x, 4.2, front + 0.02, 0);
    shut(X - 3, 1.5, front + 0.02, 0, 0.9, 0.55);
    for (const s of [-1.6, 1.6]) shut(X - W / 2 - 0.02, 4.2, Z + s, -Math.PI / 2);
    shut(X, 4.2, Z - D / 2 - 0.02, Math.PI);
    // one modest door, shut, with a step
    const dx = X + 1.5;
    box(g, 1.75, 2.75, 0.2, HOUSE_TRIM, dx, 0, front);
    box(g, 1.25, 2.4, 0.28, HOUSE_OAK_DARK, dx, 0, front);
    for (const yy of [0.5, 1.7]) box(g, 1.2, 0.1, 0.32, IRON, dx, yy, front);
    box(g, 2.0, 0.22, 0.8, HOUSE_BASE, dx, 0, front + 0.35);
    // the one tell: a lantern by the door, its glass faintly violet
    const lx = dx + 1.35;
    box(g, 0.08, 0.08, 0.5, IRON, lx, 2.75, front + 0.2);
    box(g, 0.3, 0.42, 0.3, '#b39ad6', lx, 2.25, front + 0.42);
    box(g, 0.4, 0.07, 0.4, IRON, lx, 2.67, front + 0.42);
    box(g, 0.36, 0.06, 0.36, IRON, lx, 2.2, front + 0.42);
    cone(g, 0.27, 0.22, IRON, lx, 2.74, front + 0.42, 4);
    // the yard: a stone wall higher than a man's head, a shut gate to the street, and nothing to see inside
    const yx0 = X + W / 2, yx1 = 7.3, back = Z - D / 2 + 0.3, tall = 3.1, mid = (yx0 + yx1) / 2, span = yx1 - yx0;
    const run = (w, d, x, z) => {
      box(g, w, tall, d, HOUSE_STONE, x, 0, z);
      box(g, w + 0.18, 0.22, d + 0.18, HOUSE_BASE, x, tall, z);
    };
    run(span, 0.55, mid, back);
    run(0.55, front - back, yx1, (front + back) / 2);
    for (const s of [-1, 1]) {
      const w = (span - 2.2) / 2;
      run(w, 0.55, mid + s * (1.1 + w / 2), front - 0.28);
    }
    box(g, 2.6, 0.45, 0.65, HOUSE_TRIM, mid, tall - 0.12, front - 0.28);
    box(g, 2.2, 2.98, 0.24, HOUSE_OAK, mid, 0, front - 0.22);
    for (let i = -4; i <= 4; i++) box(g, 0.04, 2.98, 0.26, HOUSE_OAK_DARK, mid + i * 0.24, 0, front - 0.22);
    for (const yy of [0.5, 2.3]) box(g, 2.15, 0.12, 0.3, IRON, mid, yy, front - 0.22);
    return done(g, 15);
  }

  // ---- Norrhold ----
  const TIMBER = '#5a4130', TIMBER_DARK = '#3c2b21', SHINGLE = '#4a3a30', SNOW = '#e9eef2', SNOW_SHADE = '#cdd8e2';
  // a stake palisade along a line, uneven, sharpened; `gap` leaves out stakes it returns true for
  function stakes(g, x0, z0, x1, z1, tall, y = 0, snow = false, gap) {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.55));
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n, h = tall + rand() * 0.5, r = 0.24 + rand() * 0.07, tone = i % 3 ? (i % 3 === 1 ? TIMBER : TIMBER_DARK) : '#6a4e39';
      if (gap && gap(x, z)) continue;
      drum(g, r, r * 0.92, h, tone, x, y, z, 5);
      cone(g, r * 0.92, 0.6, snow && i % 2 ? SNOW : tone, x, y + h, z, 5);
    }
  }
  // A boat-roofed longhouse, its length along z, its door in the +z gable: the walls bowed out amidships like a
  // hull, the ridge sweeping up toward both ends, and the gable beams crossed high over it.
  function longhouse(g, { x = 0, y = 0, z = 0, W = 8, L = 18, H = 3, rise = 4, lift = 2, snow = 0, beams = true }) {
    const N = 10, at = i => i / N * 2 - 1;                                     // -1 at the back gable, 1 at the front
    const half = t => W / 2 * (0.74 + 0.26 * (1 - t * t)), ridge = t => H + rise + lift * t * t, zz = t => z + t * L / 2;
    const eave = t => V(x - half(t) - 0.6, y + H - 0.25, zz(t)), eaveR = t => V(x + half(t) + 0.6, y + H - 0.25, zz(t));
    const mid = (t, s) => V(x + s * half(t) * 0.62, y + H + (ridge(t) - H) * 0.56, zz(t)), top = t => V(x, y + ridge(t), zz(t));
    const roof = [[], []], white = [], walls = [], trim = [];
    for (let i = 0; i < N; i++) {
      const a = at(i), b = at(i + 1);
      for (const s of [-1, 1]) {
        const low = t => s < 0 ? eave(t) : eaveR(t);
        roof[i % 2].push(...quad(low(a), low(b), mid(b, s), mid(a, s)), ...quad(mid(a, s), mid(b, s), top(b), top(a)));
        walls.push(...quad(V(x + s * half(a), y, zz(a)), V(x + s * half(b), y, zz(b)), V(x + s * half(b), y + H, zz(b)), V(x + s * half(a), y + H, zz(a))));
        if (snow) {
          // snow lying on the upper roof, thicker toward the ridge
          const lift3 = V(0, 0.09, 0);
          // (`snow` is how far down from the ridge it lies: 0.5 to the break of the roof, 1 to the eaves)
          const upper = Math.min(1, snow * 2), under = Math.max(0, snow * 2 - 1), edge = (t, k) => k < 0 ? top(t).lerp(mid(t, s), upper).add(lift3) : mid(t, s).lerp(low(t), k).add(lift3);
          white.push(...quad(edge(a, -1), edge(b, -1), top(b).add(lift3), top(a).add(lift3)));
          if (under) white.push(...quad(edge(a, under), edge(b, under), mid(b, s).add(lift3), mid(a, s).add(lift3)));
        }
      }
    }
    tris(g, roof[0], SHINGLE);
    tris(g, roof[1], '#554439');
    if (white.length) tris(g, white, SNOW);
    tris(g, walls, TIMBER);
    for (const t of [-1, 1]) {
      tris(g, [V(x - half(t), y, zz(t)), V(x + half(t), y, zz(t)), V(x + half(t), y + H, zz(t)), V(x - half(t), y, zz(t)), V(x + half(t), y + H, zz(t)), V(x - half(t), y + H, zz(t)),
        V(x - half(t), y + H, zz(t)), V(x + half(t), y + H, zz(t)), top(t)], TIMBER_DARK);
      if (!beams) continue;
      // the barge boards, running on past the ridge and crossing
      for (const s of [-1, 1]) {
        const from = V(x + s * (half(t) + 0.9), y + H - 0.55, zz(t) + t * 0.2), peak = top(t).add(V(0, 0, t * 0.2)), d = peak.clone().sub(from), end = peak.clone().addScaledVector(d, 0.34);
        const len = end.distanceTo(from), m = add(g, new THREE.BoxGeometry(0.34, len, 0.34), '#8a6742');
        m.position.copy(from).lerp(end, 0.5);
        m.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
        const head = add(g, new THREE.ConeGeometry(0.28, 1.1, 5), '#8a6742');
        head.position.copy(end).add(V(s * -0.28, 0.28, 0));
        head.rotation.z = s * -1.15;
      }
    }
    // posts along the walls, the great door and its step
    for (let i = 1; i < N; i += 2) for (const s of [-1, 1]) box(g, 0.34, H + 0.2, 0.34, TIMBER_DARK, x + s * (half(at(i)) + 0.12), y, zz(at(i)));
    const f = zz(1) + 0.08, dw = Math.min(2.4, W * 0.3), dh = Math.min(3.1, H * 0.95);
    box(g, dw + 0.6, dh + 0.35, 0.18, '#8a6742', x, y, f);
    box(g, dw, dh, 0.26, DOOR, x, y, f);
    box(g, 0.1, dh, 0.3, IRON, x, y, f);
    box(g, dw + 1.2, 0.25, 0.9, STONE_DARK, x, y, f + 0.45);
  }

  // The jarl's hall: the longhouse in its own stockade.
  async function jarlHall() {
    seed = 21;
    const g = new THREE.Group(), X = 8.6, Z = 12;
    longhouse(g, { W: 9.4, L: 19, H: 3.4, rise: 4.4, lift: 2.4, snow: 0.18, z: -0.6 });
    const gap = (x, z) => z > Z - 0.1 && Math.abs(x) < 2.1;
    stakes(g, -X, -Z, X, -Z, 2.7);
    stakes(g, -X, Z, X, Z, 2.7, 0, false, gap);
    stakes(g, -X, -Z, -X, Z, 2.7);
    stakes(g, X, -Z, X, Z, 2.7);
    for (const s of [-1, 1]) {
      drum(g, 0.42, 0.36, 5.2, TIMBER_DARK, s * 2.4, 0, Z, 6);
      box(g, 0.2, 1.6, 0.9, '#7a2f28', s * 2.4, 2.9, Z + 0.45);
      cone(g, 0.45, 0.8, '#8a6742', s * 2.4, 5.2, Z, 6);
    }
    box(g, 5.6, 0.35, 0.4, TIMBER_DARK, 0, 4.3, Z);
    return done(g, 25);
  }

  // A timber watchtower with a snowy cap.
  function watch(g, x, y, z, tall) {
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(g, 0.34, tall, 0.34, TIMBER_DARK, x + a * 1.05, y, z + b * 1.05, { rz: a * 0.03, rx: -b * 0.03 });
    box(g, 2.9, 0.3, 2.9, TIMBER, x, y + tall - 2, z);
    for (const a of [-1, 1]) {
      box(g, 2.9, 0.9, 0.18, TIMBER, x, y + tall - 1.7, z + a * 1.36);
      box(g, 0.18, 0.9, 2.9, TIMBER, x + a * 1.36, y + tall - 1.7, z);
    }
    cone(g, 2.3, 1.9, SHINGLE, x, y + tall, z, 4);
    cone(g, 1.55, 1.3, SNOW, x, y + tall + 0.68, z, 4);
  }
  // A hut with a steep snow-laden gable.
  function hut(g, x, y, z, ry, w = 4, l = 5) {
    const h = new THREE.Group();
    h.position.set(x, y, z);
    h.rotation.y = ry;
    g.add(h);
    box(h, w, 2.2, l, TIMBER, 0, 0, 0);
    gable(h, w + 0.8, l + 0.5, 2.7, SHINGLE, TIMBER_DARK, 0, 2.2, 0);
    gable(h, (w + 0.8) * 0.7, l + 0.62, 1.92, SNOW, null, 0, 3.05, 0);
    box(h, 1.1, 1.7, 0.12, DOOR, 0, 0, l / 2);
  }

  // The northern hold: a palisaded hill with a gate and towers, its roofs under snow.
  async function northHold() {
    seed = 31;
    const g = new THREE.Group(), N = 14, R = 12.4, top = 3.4;
    // the mound: bare earth and rock on its sides, snow on top
    drum(g, 17, 15.4, 1.5, '#6f685d', 0, 0, 0, N);
    drum(g, 15.4, 13.6, 1.6, '#837c70', 0, 1.5, 0, N);
    drum(g, 13.6, 13.2, 0.35, SNOW_SHADE, 0, 3.1, 0, N);
    for (let i = 0; i < 26; i++) {
      const a = rand() * Math.PI * 2, d = 14 + rand() * 2.4;
      if (Math.abs(Math.sin(a) * d) < 3 && Math.cos(a) > 0) continue;
      add(g, new THREE.DodecahedronGeometry(0.5 + rand() * 0.8, 0), i % 3 ? '#8d8f8c' : SNOW, Math.sin(a) * d, 0.6 + (16.4 - d) * 0.9, Math.cos(a) * d);
    }
    // the ramp up to the gate
    for (let i = 0; i < 8; i++) box(g, 4.2, 0.42 * (i + 1), 0.9, i % 2 ? '#a9a294' : '#b8b2a4', 0, 0, 18.6 - i * 0.82);
    const pts = Array.from({ length: N }, (_, i) => { const a = (i + 0.5) / N * Math.PI * 2; return [Math.sin(a) * R, Math.cos(a) * R]; });
    const gap = (x, z) => z > R * 0.85 && Math.abs(x) < 2.6;
    pts.forEach(([x, z], i) => { const [u, w] = pts[(i + 1) % N]; stakes(g, x, z, u, w, 2.7, top, true, gap); });
    for (const s of [-1, 1]) watch(g, s * 3.7, top, R - 0.2, 6.4);
    box(g, 5.2, 0.5, 0.6, TIMBER_DARK, 0, top + 3.3, R + 0.1);
    box(g, 4.4, 3.2, 0.25, DOOR, 0, top, R + 0.15);
    for (const y of [0.6, 2.2]) box(g, 4.4, 0.22, 0.3, IRON, 0, top + y, R + 0.15);
    watch(g, -R + 0.4, top, -2.5, 6.8);
    watch(g, R - 0.4, top, -2.5, 6.8);
    longhouse(g, { y: top, z: -2.8, W: 7, L: 12.5, H: 2.6, rise: 3.4, lift: 1.6, snow: 0.85 });
    hut(g, -7, top, 3.6, 0.5, 3.6, 4.4);
    hut(g, 7, top, 3.4, -0.5, 3.6, 4.4);
    return done(g, 34);
  }

  // The Winter Throne's hall: the last fortress, black stone and ice, and a crown of ice over it.
  const BLACK = '#262b35', BLACK_LIT = '#353c49', BLACK_DEEP = '#191c24', ICE = ['#a9dcef', '#d4f2fb', '#7fb8d6'], PALE = '#bff2ff';
  function ice(g, at, way, len, r) {
    const d = way.clone().normalize(), m = add(g, new THREE.ConeGeometry(r, len, 5), ICE[Math.floor(rand() * 3)]);
    m.position.copy(at).addScaledVector(d, len / 2);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d);
  }
  function spire(g, x, z, r, tall, roof) {
    drum(g, r * 1.15, r, tall * 0.2, BLACK_DEEP, x, 0, z);
    drum(g, r, r * 0.86, tall * 0.8, BLACK, x, tall * 0.2, z);
    drum(g, r * 0.86, r * 1.12, 0.8, BLACK_LIT, x, tall, z);
    cone(g, r * 1.05, roof, BLACK_DEEP, x, tall + 0.8, z);
    cone(g, r * 0.5, roof * 0.5, SNOW, x, tall + 0.8 + roof * 0.53, z);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      ice(g, V(x + Math.sin(a) * r * 1.08, tall + 0.6, z + Math.cos(a) * r * 1.08), V(Math.sin(a) * 0.12, -1, Math.cos(a) * 0.12), 1 + rand() * 1.6, 0.2);
    }
    for (const a of [0, Math.PI / 2, -Math.PI / 2]) slit(g, x + Math.sin(a) * r * 0.86, tall * 0.68, z + Math.cos(a) * r * 0.86, a, PALE, 1.8, 0.34);
  }
  async function winterThrone() {
    seed = 41;
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) box(g, 30 - i * 1.6, 0.6, 30 - i * 1.6, i % 2 ? BLACK_DEEP : BLACK_LIT, 0, i * 0.6, -1);
    for (let i = 0; i < 5; i++) box(g, 9 - i * 0.5, 0.36, 1.1, i % 2 ? BLACK_DEEP : BLACK_LIT, 0, i * 0.36, 17.2 - i * 0.75);
    // the great hall, buttressed, under a steep iced roof
    const W = 17, L = 17, wall = 11.5;
    box(g, W, wall, L, BLACK, 0, 1.8, 0);
    gable(g, W + 1.4, L + 0.8, 8.5, BLACK_DEEP, BLACK_LIT, 0, wall + 1.8, 0);
    gable(g, (W + 1.4) * 0.52, L + 1.0, 4.5, SNOW, null, 0, wall + 1.8 + 4.12, 0);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const z = -L / 2 + 2 + i * (L - 4) / 3;
        box(g, 1.8, wall - 1.5, 1.4, BLACK_LIT, s * (W / 2 + 0.6), 1.8, z);
        cone(g, 1.15, 2.6, BLACK_DEEP, s * (W / 2 + 0.6), wall + 0.3, z, 4);
        if (i < 3) slit(g, s * (W / 2 + 0.05), 6, z + (L - 4) / 6, Math.PI / 2, PALE, 4, 0.55);
      }
      for (let i = 0; i < 22; i++) ice(g, V(s * (W / 2 + 0.7), wall + 1.7, -L / 2 + 0.4 + i * (L - 0.8) / 21), V(0, -1, 0), 0.6 + rand() * 1.8, 0.17);
    }
    // the front: a high arch, the great door, three lancets over it
    const front = L / 2;
    box(g, 6.8, 8.6, 0.6, BLACK_LIT, 0, 1.8, front + 0.1);
    tris(g, [V(-3.4, 10.4, front + 0.42), V(3.4, 10.4, front + 0.42), V(0, 14.2, front + 0.42)], BLACK_LIT);
    box(g, 4.6, 7.2, 0.5, '#10131a', 0, 1.8, front + 0.4);
    box(g, 0.22, 7.2, 0.56, PALE, 0, 1.8, front + 0.4);
    for (const y of [3.2, 5.4, 7.6]) box(g, 4.6, 0.34, 0.62, IRON, 0, y, front + 0.4);
    for (const x of [-1.8, 0, 1.8]) slit(g, x, 14.6 - Math.abs(x) * 0.5, front + 0.45, 0, PALE, x ? 2.2 : 3.4, 0.5);
    // four towers at the corners and the great tower behind, crowned in ice
    for (const x of [-11, 11]) { spire(g, x, 9.5, 2.7, 15, 7); spire(g, x, -11, 2.7, 18, 8); }
    const TZ = -6.5, TR = 5, TH = 27;
    drum(g, TR * 1.1, TR, 12, BLACK, 0, 1.8, TZ);
    drum(g, TR, TR * 0.82, TH - 12, BLACK_LIT, 0, 13.8, TZ);
    drum(g, TR * 0.82, TR * 1.18, 1.4, BLACK_DEEP, 0, TH + 1.8, TZ);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2, out = V(Math.sin(a), 0, Math.cos(a)), tall = i % 2 ? 4.6 : 7.8;
      ice(g, V(0, TH + 2.8, TZ).addScaledVector(out, TR * 0.96), V(out.x * 0.28, 1, out.z * 0.28), tall, i % 2 ? 0.7 : 1.05);
    }
    ice(g, V(0, TH + 3, TZ), V(0, 1, 0), 10.5, 1.9);
    for (const a of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) slit(g, Math.sin(a) * TR * 0.82, 23, TZ + Math.cos(a) * TR * 0.82, a, PALE, 3.2, 0.6);
    // ice grown up out of the ground round it
    for (const [x, z, k] of [[-14, 14, 1.2], [14.2, 13, 1], [-15, -2, 0.8], [15, -3, 1.1], [-6.5, 11.5, 0.6], [7, 11, 0.7], [-13, -15, 1], [12, -15.5, 0.9]]) {
      for (let i = 0; i < 6; i++) ice(g, V(x + (rand() - 0.5) * 2.4 * k, 0, z + (rand() - 0.5) * 2.4 * k), V((rand() - 0.5) * 0.5, 1, (rand() - 0.5) * 0.5), (1.5 + rand() * 4) * k, (0.35 + rand() * 0.4) * k);
    }
    return done(g, 36);
  }

  return { academy, observatory, conclave: () => conclave(), 'conclave.brown': () => conclave(BROWN_ROOF), 'conclave.tower': conclaveTower, 'conclave.hall': conclaveHall, 'conclave.timber': conclaveTimber, 'wyrd.outcrop': outcrop, 'wyrd.working': working,
    jarlhall: jarlHall, northhold: northHold, winterthrone: winterThrone };
}
