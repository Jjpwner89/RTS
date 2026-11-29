// The looks a named person (lord, kin, captain, vassal) can be given: twelve men and twelve women made from the game's
// own CC0 people on their two skeletons, told apart at a battle camera by silhouette (headgear, gown or armour, cloak)
// and colour, not by face. Each wears the house's colour (the game tints it). unit.person_<m|f>_<role> on foot, and
// unit.person_<m|f>_<role>_horse mounted, as V2 shows its riders. PEOPLE_LOOKS lists the roles in order, for a seed.
// Nothing here runs in the game: bake.js calls peopleUnits() and writes what it makes into assets/models.glb.
import * as SU from 'three/addons/utils/SkeletonUtils.js';

export const PEOPLE_LOOKS = {
  m: ['lord', 'oldlord', 'heir', 'steward', 'captain', 'knight', 'marshal', 'chaplain', 'huntsman', 'courtier', 'squire', 'veteran'],
  f: ['lady', 'dowager', 'heiress', 'chatelaine', 'captain', 'knight', 'shieldmaiden', 'abbess', 'huntress', 'courtier', 'maiden', 'widow'],
};

const GOLD = '#d8b04a', SILVER = '#cfd6dd', STEEL = '#b9c0c8', MAIL = '#7d848c', FUR = '#ece7da', BLACK = '#23222a', LINEN = '#eae6da';
const HAIR = { black: '#17110f', brown: '#4a2f1c', fair: '#c9a35c', ginger: '#9a4a1e', grey: '#8f8a82', white: '#e4e2da' };
const UPPER = ['Abdomen', 'Torso', 'Chest', 'ShoulderL', 'ShoulderR', 'UpperArmL', 'UpperArmR', 'Hips'], SLEEVES = ['LowerArmL', 'LowerArmR'], LEGS = ['Hips', 'UpperLegL', 'UpperLegR', 'LowerLegL', 'LowerLegR'];

export function peopleUnits({ THREE, R, put, plain, headAt, mount, teamMat, kettleHat, greatHelm, parts }) {
  const { skirt, strip, cloth, legWeights, trunkWeights, frontAt, flip, dark, slot, quad, LEGS_UNDER } = parts;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const team = shade => teamMat(shade);
  // a colour as it goes into an armour shell: 'team' or a hex
  const shell = (bones, colour, push = 0.028, metal = false) => ({ bones, colour, color: colour, push, metal });
  const mat = c => (c === 'team' ? teamMat(1) : plain(c));

  // A figure with one pack body and another's head (the modular people share a skeleton).
  async function figureOf(body, head) {
    const a = await R.C.gltf(`assets/qmod/${body}.glb`);
    if (!head || head === body) return { root: a.scene, clips: a.animations };
    const b = await R.C.gltf(`assets/qmod/${head}.glb`), o = SU.clone(a.scene), h = SU.clone(b.scene);
    let skeleton = null;
    const old = [], fresh = [];
    o.traverse(m => { if (m.isSkinnedMesh) { skeleton ||= m.skeleton; if (/_Head/.test(m.parent.name) || /_Head$/.test(m.name)) old.push(m); } });
    h.traverse(m => { if (m.isSkinnedMesh && (/_Head/.test(m.parent.name) || /_Head$/.test(m.name))) fresh.push(m); });
    if (!old.length || !fresh.length) throw new Error(`people: no head to swap between ${body} and ${head}`);
    if (fresh[0].skeleton.bones.some((x, i) => skeleton.bones[i]?.name !== x.name)) throw new Error(`people: ${head}'s skeleton is not ${body}'s`);
    const holder = old[0].parent === o ? o : old[0].parent.parent;
    for (const m of old) m.parent.remove(m);
    const group = new THREE.Group();
    group.name = fresh[0].parent.name;
    for (const m of fresh) { m.bind(skeleton, m.bindMatrix); group.add(m); }
    holder.add(group);
    return { root: o, clips: a.animations };
  }

  // ---- heads and what goes on them (each rides the head) ----
  const onHead = (fig, geo, material, x, y, z) => { const m = put(fig, geo, typeof material === 'string' ? plain(material) : material, x, y, z); m.userData.attach = 'Head'; return m; };
  const shellBoth = (fig, geo, material, x, y, z) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    onHead(fig, g, material, x, y, z);
    return onHead(fig, flip(g), material, x, y, z);
  };
  const R0 = s => Math.max(s.x, Math.min(s.z, s.x * 1.15)) * 0.54;
  function coronet(fig, colour = GOLD, points = 5, tall = 0.1) {
    // (a solid band, not a thin cylinder: the simplifier swallows those and leaves the points floating)
    const { c, s, top } = headAt(fig), r = R0(s) * 0.86, y = top - s.y * 0.2;
    onHead(fig, new THREE.TorusGeometry(r, 0.022, 4, 14).rotateX(Math.PI / 2).scale(1, 1.7, 1), colour, c.x, y, c.z);
    for (let i = 0; i < points; i++) { const a = i / points * Math.PI * 2; onHead(fig, new THREE.ConeGeometry(0.03, tall, 4), colour, c.x + Math.sin(a) * r, y + 0.035 + tall / 2, c.z + Math.cos(a) * r); }
  }
  function cap(fig, colour, { tall = 0.09, wide = 1.12, brim = 0 } = {}) {
    const { c, s, top } = headAt(fig), r = R0(s) * wide, y = top - s.y * 0.16;
    onHead(fig, new THREE.CylinderGeometry(r * 0.92, r, tall, 12), colour, c.x, y + tall / 2, c.z - 0.01);
    if (brim) onHead(fig, new THREE.CylinderGeometry(r * brim, r * brim, 0.025, 12), colour, c.x, y + 0.012, c.z - 0.01);
  }
  // a fat padded roll round the head, with a tail of cloth falling from it
  function roll(fig, material, tail) {
    const { c, s, top } = headAt(fig), r = R0(s) * 1.05, y = top - s.y * 0.14;
    onHead(fig, new THREE.TorusGeometry(r, 0.075, 6, 14).rotateX(Math.PI / 2), material, c.x, y, c.z - 0.01);
    onHead(fig, new THREE.SphereGeometry(r * 0.95, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1), material, c.x, y, c.z - 0.01);
    if (tail) { const m = onHead(fig, new THREE.BoxGeometry(0.1, 0.46, 0.04), material, c.x - r - 0.03, y - 0.2, c.z - 0.03); m.rotation.z = -0.16; }
  }
  // a hood or coif or veil: round the head, open at the face, `down` how far it falls (in head heights)
  function drape(fig, material, { open = 0.8, down = 0.55, wide = 1, back = 0 } = {}) {
    const { c, s } = headAt(fig), r = Math.max(s.x, s.z) * 0.6 * wide;
    const geo = new THREE.SphereGeometry(r, 14, 9, Math.PI / 2 + open, Math.PI * 2 - open * 2, 0, Math.PI * 0.74).scale(0.97, 1.12, 1.04);
    const P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i), z = P.getZ(i), low = Math.max(0, -y / r - 0.3);
      P.setXYZ(i, P.getX(i) * (1 + low * 0.35), y - low * down * s.y * 1.4, z * (1 + (z < 0 ? low * back : 0)));
    }
    geo.computeVertexNormals();
    shellBoth(fig, geo, material, c.x, c.y + s.y * 0.03, c.z - 0.015);
  }
  // a wimple: white linen round the face and under the chin
  function wimple(fig) {
    drape(fig, plain(LINEN), { open: 0.72, down: 0.75, wide: 0.97 });
    const { c, s } = headAt(fig);
    onHead(fig, new THREE.CylinderGeometry(s.x * 0.34, s.x * 0.5, s.y * 0.3, 10, 1, true, -1.2, 2.4).toNonIndexed(), LINEN, c.x, c.y - s.y * 0.44, c.z + 0.01);
  }
  // a veil hanging from the crown down the back
  function veil(fig, colour, len = 0.62) {
    const { c, s, top } = headAt(fig), r = R0(s) * 1.1;
    const geo = new THREE.CylinderGeometry(r, r * 1.7, len, 10, 1, true, Math.PI * 0.55, Math.PI * 0.9);
    geo.translate(0, -len / 2, 0);
    shellBoth(fig, geo, colour, c.x, top - s.y * 0.1, c.z - 0.02);
    onHead(fig, new THREE.SphereGeometry(r * 0.98, 10, 4, 0, Math.PI * 2, 0, Math.PI * 0.36), colour, c.x, top - r * 0.88, c.z - 0.02);
  }
  // a tall pointed headdress with a veil trailing from its tip
  function hennin(fig, material, veilColour) {
    const { c, s, top } = headAt(fig), r = R0(s) * 0.82, tall = 0.46;
    const m = onHead(fig, new THREE.ConeGeometry(r, tall, 10), material, c.x, top + tall * 0.28, c.z - 0.1);
    m.rotation.x = -0.5;
    const v = onHead(fig, new THREE.ConeGeometry(0.16, 0.75, 6, 1, true).toNonIndexed(), veilColour, c.x, top + 0.02, c.z - 0.34);
    v.rotation.x = 0.28;
  }
  function plume(fig, material) {
    const { c, s, top } = headAt(fig);
    for (let i = 0; i < 4; i++) {
      const m = onHead(fig, new THREE.ConeGeometry(0.075 - i * 0.006, 0.34, 6), material, c.x, top + 0.2 + i * 0.055 - i * i * 0.012, c.z - i * 0.085);
      m.rotation.x = -0.25 - i * 0.38;
    }
  }
  function feather(fig, colour) {
    const { c, s, top } = headAt(fig);
    const m = onHead(fig, new THREE.ConeGeometry(0.035, 0.42, 4), colour, c.x + s.x * 0.5, top + 0.1, c.z - 0.06);
    m.rotation.set(-0.6, 0, -0.35);
  }
  // a thick braid down the back, and long loose hair
  function braid(fig, colour) {
    const { c, s, top } = headAt(fig);
    for (let i = 0; i < 7; i++) put(fig, new THREE.SphereGeometry(0.065 - i * 0.005, 6, 4).scale(1, 1.25, 1), plain(colour), c.x + (i % 2 ? 0.022 : -0.022), top - s.y * 0.75 - i * 0.082, c.z - s.z * 0.5 - Math.min(i, 2) * 0.025).userData.attach = i < 2 ? 'Head' : 'Chest';
  }
  function loose(fig, colour) {
    const { c, s, top } = headAt(fig);
    const geo = new THREE.CylinderGeometry(s.x * 0.5, s.x * 0.72, s.y * 1.35, 10, 1, true, Math.PI * 0.45, Math.PI * 1.1);
    shellBoth(fig, geo, colour, c.x, top - s.y * 0.85, c.z - 0.025);
  }
  // a tonsure: a ring of hair round a bare crown
  function tonsure(fig, colour) {
    const { c, s, top } = headAt(fig), r = R0(s) * 0.86;
    onHead(fig, new THREE.TorusGeometry(r, 0.045, 5, 14).rotateX(Math.PI / 2), colour, c.x, top - s.y * 0.2, c.z - 0.02);
  }

  // ---- cloaks, collars and what hangs on them ----
  // A cloak down the back from the shoulders to `to` metres off the ground; its lower part swings with the legs.
  function cloak(fig, S, material, to, riding) {
    const sh = fig.bones.shL.clone().add(fig.bones.shR).multiplyScalar(0.5), w = fig.bones.shL.distanceTo(fig.bones.shR) * 0.5 + 0.13, h = fig.bones.hips, N = 8, rows = 6;
    const end = riding ? h.y - 0.35 : to, top = sh.y + 0.04;
    const at = (i, j) => {
      const t = j / rows, y = top + (end - top) * t, a = i / N * 2 - 1;
      const behind = riding ? 0.17 + 0.55 * Math.max(0, t - 0.4) : 0.17 + 0.2 * t;
      return V(sh.x + a * w * (1 + 0.55 * t), y, sh.z - behind * (1 - 0.28 * a * a) - (i % 2 ? 0.012 : -0.012) * t);
    };
    const tris = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) tris.push(...quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)));
    const waist = h.y + 0.12;
    const skin = p => (riding ? (p.y > waist ? trunkWeights({ top: waist }, p.y) : { bones: [slot('Hips'), 0, 0, 0], weights: [1, 0, 0, 0] })
      : p.y > waist ? trunkWeights({ top: waist }, p.y) : legWeights(S || { cx: h.x, top: waist, hem: 0.2, knee: 0.5 }, p.x, p.y));
    cloth(fig, tris, material, skin);
    const inner = [];
    for (let i = 0; i < tris.length; i += 3) inner.push(tris[i], tris[i + 2], tris[i + 1]);
    cloth(fig, inner, material, skin);
  }
  const onChest = (fig, geo, colour, p) => { const m = put(fig, geo, typeof colour === 'string' ? plain(colour) : colour, p.x, p.y, p.z); m.userData.attach = 'Chest'; return m; };
  // a chain of office, keys at the belt, a purse
  function chain(fig) {
    const sh = fig.bones.shL.clone().add(fig.bones.shR).multiplyScalar(0.5);
    for (let i = -4; i <= 4; i++) {
      const x = sh.x + i * 0.033, y = sh.y - 0.04 - (16 - i * i) * 0.0095;
      onChest(fig, new THREE.OctahedronGeometry(i ? 0.022 : 0.052, 0), GOLD, V(x, y, frontAt(fig, x, y) + 0.025));
    }
  }
  function keys(fig, S) {
    const z = S.cz + S.rings[0].rz * 1.2;
    const ring = put(fig, new THREE.TorusGeometry(0.045, 0.01, 4, 10), plain(SILVER), S.cx - 0.14, S.top - 0.07, z);
    ring.userData.attach = 'Hips';
    for (const [x, len] of [[-0.03, 0.14], [0, 0.18], [0.03, 0.12]]) put(fig, new THREE.BoxGeometry(0.016, len, 0.012), plain(SILVER), S.cx - 0.14 + x, S.top - 0.1 - len / 2, z).userData.attach = 'Hips';
  }
  const brooch = (fig, colour) => { const sh = fig.bones.shL.clone().add(fig.bones.shR).multiplyScalar(0.5), y = sh.y - 0.11; onChest(fig, new THREE.OctahedronGeometry(0.055, 0), colour, V(sh.x, y, frontAt(fig, sh.x, y) + 0.02)); };
  const slung = (fig, wood) => {
    // a bow across the back
    const sh = fig.bones.shL.clone().add(fig.bones.shR).multiplyScalar(0.5);
    const bow = put(fig, new THREE.TorusGeometry(0.55, 0.018, 4, 16, Math.PI * 0.75), plain(wood), sh.x + 0.02, sh.y - 0.2, sh.z - 0.24);
    bow.rotation.z = Math.PI * 0.85;
    bow.userData.attach = 'Chest';
    for (let i = 0; i < 3; i++) put(fig, new THREE.BoxGeometry(0.018, 0.4, 0.018), plain('#c9bd9a'), sh.x - 0.13 + i * 0.035, sh.y + 0.02, sh.z - 0.2).userData.attach = 'Chest';
  };

  // ---- the looks ----
  // body and head: pack files; hair: its colour; robe: colour of a long gown ('team' or hex), else none; tunic: colour of
  // a short coat to the knee; armour: 'mail' | 'plate'; surcoat; cape: colour of a shoulder cape; fur: a collar;
  // cloak: colour of a long cloak; sash; add: headgear and the rest.
  const man = 'Male_Adventurer', old = 'Male_King', young = 'Male_Beach', bald = 'Male_Farmer';
  const woman = 'Female_Medieval', witch = 'Female_Witch';
  const LOOKS = {
    m_lord: { head: old, hair: HAIR.brown, robe: '#3a2c4c', cloak: 'team', fur: FUR, sash: GOLD, add: f => { coronet(f, GOLD, 7, 0.13); chain(f); } },
    m_oldlord: { head: old, hair: HAIR.white, robe: BLACK, cape: 'team', fur: '#9a8d78', sash: '#5a4630', add: f => { cap(f, '#6b5a44', { tall: 0.17, wide: 1.2 }); chain(f); } },
    m_heir: { head: young, hair: HAIR.fair, tunic: 'team', cape: '#e8e4da', sash: GOLD, sword: true, add: f => coronet(f, SILVER, 3, 0.07) },
    m_steward: { head: bald, hair: HAIR.grey, robe: '#6b6152', sash: 'team', add: (f, S) => { cap(f, BLACK, { tall: 0.08, wide: 1.28 }); chain(f); if (S) keys(f, S); } },
    m_captain: { head: man, hair: HAIR.brown, armour: 'mail', surcoat: 'team', sword: true, add: f => kettleHat(f) },
    m_knight: { head: young, hair: HAIR.brown, armour: 'plate', surcoat: 'team', sword: true, shield: true, add: f => { greatHelm(f); plume(f, team(1)); } },
    m_marshal: { head: man, hair: HAIR.black, armour: 'plate', surcoat: '#2c2a31', cloak: '#2c2a31', cape: 'team', sword: true, add: f => { cap(f, STEEL, { tall: 0.11, wide: 1.08 }); const { c, top } = headAt(f); onHead(f, new THREE.BoxGeometry(0.045, 0.1, 0.34), team(1), c.x, top + 0.04, c.z - 0.01); } },
    m_chaplain: { head: bald, hair: HAIR.brown, robe: '#5a4128', cowl: '#5a4128', stole: 'team', sash: '#d9cfb4', add: f => tonsure(f, HAIR.brown) },
    m_huntsman: { head: man, hair: HAIR.ginger, tunic: '#4c6136', cape: 'team', sash: '#5a4030', add: f => { drape(f, plain('#4c6136'), { open: 0.85, down: 0.5 }); feather(f, '#e8e4da'); slung(f, '#6b4a2e'); } },
    m_courtier: { head: bald, hair: HAIR.black, tunic: '#6e2438', fur: FUR, sash: GOLD, add: f => { roll(f, team(1), true); chain(f); } },
    m_squire: { head: young, hair: HAIR.ginger, tunic: 'team', sleeves: '#e8e4da', sash: '#5a4030', sword: true, add: () => {} },
    m_veteran: { head: old, hair: HAIR.grey, armour: 'mail', surcoat: '#55504a', cloak: 'team', sword: true, add: f => drape(f, plain(MAIL), { open: 0.85, down: 0.6 }) },
    f_lady: { head: witch, hair: HAIR.brown, robe: 'team', fur: FUR, sash: GOLD, cloak: '#3a2c4c', add: f => { coronet(f, GOLD, 7, 0.12); loose(f, HAIR.brown); } },
    f_dowager: { head: witch, hair: HAIR.grey, robe: BLACK, cape: 'team', sash: '#8a7c60', add: f => { wimple(f); coronet(f, SILVER, 5, 0.06); } },
    f_heiress: { head: witch, hair: HAIR.fair, robe: '#e9e2cc', stole: 'team', sash: GOLD, add: f => { coronet(f, SILVER, 3, 0.07); loose(f, HAIR.fair); } },
    f_chatelaine: { head: witch, hair: HAIR.brown, robe: '#7a5c40', sash: 'team', add: (f, S) => { drape(f, plain(LINEN), { open: 0.95, down: 0.15, wide: 0.96 }); if (S) keys(f, S); } },
    f_captain: { head: witch, hair: HAIR.black, armour: 'mail', surcoat: 'team', sword: true, add: f => kettleHat(f) },
    f_knight: { head: witch, hair: HAIR.brown, armour: 'plate', surcoat: 'team', sword: true, shield: true, add: f => { greatHelm(f); plume(f, team(1)); } },
    f_shieldmaiden: { head: witch, hair: HAIR.ginger, armour: 'mail', surcoat: '#5a4630', cloak: 'team', fur: '#9a8d78', sword: true, shield: true, add: f => braid(f, HAIR.ginger) },
    f_abbess: { head: witch, hair: HAIR.grey, robe: BLACK, stole: 'team', sash: '#d9cfb4', add: f => { wimple(f); veil(f, BLACK, 0.58); } },
    f_huntress: { head: witch, hair: HAIR.ginger, tunic: '#4c6136', cape: 'team', sash: '#5a4030', add: f => { drape(f, plain('#4c6136'), { open: 0.9, down: 0.45 }); feather(f, '#e8e4da'); slung(f, '#6b4a2e'); } },
    f_courtier: { head: witch, hair: HAIR.black, robe: '#2f5a55', stole: 'team', fur: FUR, sash: GOLD, add: f => hennin(f, team(1), LINEN) },
    f_maiden: { head: witch, hair: HAIR.fair, robe: '#b9d0c0', sleeves: '#e9e2cc', sash: 'team', add: f => { loose(f, HAIR.fair); braid(f, HAIR.fair); } },
    f_widow: { head: witch, hair: HAIR.brown, robe: BLACK, sash: BLACK, hemOnly: true, add: f => { veil(f, BLACK, 0.85); brooch(f, SILVER); } },
  };

  async function person(key, riding) {
    const L = LOOKS[key], female = key.startsWith('f_'), body = female ? witch : man, armoured = !!L.armour;
    const metal = L.armour === 'plate' ? '#c3c8ce' : MAIL, coat = L.robe || L.tunic;
    const upper = armoured ? metal : coat;
    const armour = [shell(UPPER, upper, 0.028, armoured), shell(SLEEVES, L.sleeves || (armoured ? metal : coat), 0.034, armoured)];
    if (L.surcoat) armour.push(shell(['Abdomen', 'Torso', 'Chest', 'Hips'], L.surcoat, 0.035));
    // (short coats and armour lie on the thighs and move with them; in the saddle everything does)
    if (L.surcoat) armour.push(shell(['Hips', 'UpperLegL', 'UpperLegR'], L.surcoat, 0.05));
    else if (L.tunic && !riding) armour.push(shell(['Hips', 'UpperLegL', 'UpperLegR'], L.tunic, 0.05));
    if (riding && coat && !L.surcoat) armour.push(shell(LEGS, coat, 0.05));
    if (armoured) armour.push(shell(['LowerLegL', 'LowerLegR'], metal, 0.02, true));
    if (L.cowl) armour.push(shell(['Chest', 'ShoulderL', 'ShoulderR'], dark(L.cowl, 0.8), 0.05));
    if (L.cape) armour.push(shell(['Chest', 'ShoulderL', 'ShoulderR', 'UpperArmL', 'UpperArmR'], L.cape, 0.055));
    if (L.fur) armour.push(shell(['Chest', 'ShoulderL', 'ShoulderR'], L.fur, 0.075));
    const covered = !!L.robe && !riding;
    const headWear = f => /_Head$/.test(f);
    const tint = female
      ? { Purple: coat || upper, Gold: L.robe ? dark(L.robe === 'team' ? '#c9a54a' : L.robe, L.robe === 'team' ? 1 : 1.3) : '#8a6a3a', Brown: '#4a3422', Brown2: '#3a2a1c', Hair_Black: L.hair }
      : { Green: coat || '#4a4640', LightGreen: coat || '#4a4640', Brown: '#4a3b2e', Brown2: '#3a2a1c', Grey: '#3a2a1c', Black: '#241a12', Blue: coat || '#4a4640', Beige: '#a39577',
        LightBlue: '#4a4640', Hair: L.hair, Hair_White: L.hair, Eyebrows: L.hair, LightBrown: coat || '#4a4640', Red_Dark: '#4a3b2e', White: '#a39577' };
    if (tint.Purple === 'team') tint.Gold = '#c9a54a';
    const head = female ? null : L.head;
    const f = await R.bake('glb', `assets/qmod/${body}.glb`, {
      rig: 'qmod', team: 0, clip: 'Idle', height: 1.8, skin: female ? 'female' : 'male', seated: riding, hold: L.sword ? ['Hold_Sword_R', ...(L.shield ? ['Hold_Shield_L'] : [])] : [],
      // (tucked under a helm or a man's hat; a woman's head is bare skin above its hair without the Witch's hat, so
      // otherwise hers is left as it is)
      trimHair: !female || (armoured && key !== 'f_shieldmaiden'), armour, model: await figureOf(body, head), tint,
      drop: n => n === 'Backpack' || n === 'Sword',
      omit: (mesh, m, y) => (female && headWear(mesh) && (m === 'Purple' || m === 'Gold'))      // the Witch's hat
        || (!female && headWear(mesh) && ((head === old && m === 'Gold') || (head === bald && (m === 'Beige' || m === 'Red'))))   // the King's crown, the farmer's hat
        || (covered && /_(Legs|Pants)$/.test(mesh) && y > LEGS_UNDER),
    });
    let S = null;
    if (covered) {
      S = skirt(f, L.robe === 'team' ? '#333333' : L.robe, L.robe === 'team' ? { body: team(0.92), foot: team(0.65) } : { body: plain(L.robe), foot: L.hemOnly ? team(0.85) : plain(dark(L.robe, 0.7)) });
    }
    // the sash or belt round the waist
    if (L.sash) {
      const h = f.bones.hips, r = S ? S.rings[0] : { rx: 0.17, rz: 0.13 };
      const belt = put(f, new THREE.CylinderGeometry(r.rx * 1.1, r.rx * 1.12, 0.11, 14, 1, true).scale(1, 1, r.rz / r.rx * 1.04).toNonIndexed(), mat(L.sash), S ? S.cx : h.x, h.y + 0.14, S ? S.cz : h.z);
      belt.userData.attach = 'Hips';
      if (S) strip(f, S, S.cx + 0.09, 0.06, S.top - 0.001, S.top - 0.42, mat(L.sash), 0.03);
    }
    const Sx = S || { cx: f.bones.hips.x, cz: f.bones.hips.z, top: f.bones.hips.y + 0.13, hem: 0.14, knee: (f.bones.shinL.y + f.bones.shinR.y) / 2, rings: [{ rx: 0.17, rz: 0.14 }], at: () => ({ rx: 0.19, rz: 0.16 }) };
    if (L.stole) {
      const sh = f.bones.shL.clone().add(f.bones.shR).multiplyScalar(0.5);
      for (const side of [-1, 1]) strip(f, Sx, sh.x + side * 0.08, 0.085, sh.y + 0.02, riding || !S ? Sx.top : Sx.top - 0.6, mat(L.stole), 0.024);
    }
    if (L.cloak) cloak(f, S, mat(L.cloak), 0.28, riding);
    await L.add(f, S);
    if (L.sword || riding) await R.hang(f, R.KIT.sword[0]);
    if (L.shield) await R.hang(f, R.KIT.sword[1]);
    if (!riding) return f;
    return mount(f, { caparison: /_(lord|lady|knight|heir|heiress)$/.test(key) });
  }

  const out = {};
  for (const [sex, roles] of Object.entries(PEOPLE_LOOKS)) for (const role of roles) for (const riding of [false, true]) {
    const key = `${sex}_${role}`, make = () => person(key, riding);
    make.cap = riding ? 4600 : 3400;
    make.budget = riding ? 2000 : 1100;
    out[`person_${key}${riding ? '_horse' : ''}`] = make;
  }
  return out;
}
