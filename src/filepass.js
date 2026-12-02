// Temporary file positions on an ordinary march past a partial obstruction.
// Coordinates u and v run along and across the march. Soldiers keep their slot numbers.
export const FILE_PASS = { react: 3, reform: 2 };
const clamp = a => Math.max(0, Math.min(1, a));

export function filePass(b, r, x, z, formation) {
  if (!r.dest || r.posts || r.pinch || r.engine || r.T.lone || r.targetWall || r.swim) return null;
  if (b.river && b.river.bank(r.x, r.z) !== b.river.bank(x, z)) return null;
  const files = Math.min(r.files, r.alive), dx = x - r.x, dz = z - r.z, d = Math.hypot(dx, dz);
  if (files < 2 || d < 0.4) return r.filePass && d < 0.4 ? r.filePass : null;
  const ux = dx / d, uz = dz / d;
  if (ux * Math.sin(r.angle) + uz * Math.cos(r.angle) < Math.SQRT1_2) return null;
  const spacing = r.T.spacing * formation.spacing * b.tuning.room;
  const rankDepth = (r.T.depth || r.T.spacing) * formation.depth * b.tuning.room;
  let laneWidth = spacing, half = (files - 1) * spacing / 2, depth = Math.ceil(r.alive / files) * rankDepth;
  if (r.formation === 'wedge') {
    const ranks = Math.floor(Math.sqrt(r.alive - 1));
    laneWidth *= 0.75; half = ranks * laneWidth; depth = (ranks + 1) * rankDepth;
  } else if (r.formation === 'square') {
    b.ringSlot(r, 0, spacing);
    half = r._rings.rings[0].r; depth = 2 * half + spacing;
  }
  const body = r.T.mounted ? 1.1 : 0.55;
  const boxes = [];
  function add(cx, cz, du, dv) {
    const x = cx - r.x, z = cz - r.z, u = x * ux + z * uz, v = x * uz - z * ux;
    const near = u - du - body, far = u + du + body, lo = v - dv - body, hi = v + dv + body;
    if (near > d || far < -depth - (b.fileDistances.reform + 1) * spacing || lo > half || hi < -half) return;
    boxes.push({ near, far, lo, hi });
  }
  if (b.nav.any) for (const q of b.nav.marchBlocks(r.side)) {
    add(q.x, q.z, Math.abs(ux) * q.w + Math.abs(uz) * q.h, Math.abs(uz) * q.w + Math.abs(ux) * q.h);
  }
  for (const h of b.structures?.() || []) {
    if (h.state !== 'active' || !h.B || h.B.gather?.node === 'field') continue;
    const radius = h.B.radius * 0.8 + 0.6;
    add(h.x, h.z, radius, radius);
  }
  if (!boxes.length) return null;
  boxes.sort((a, b) => a.near - b.near);
  const p = boxes[0];
  // Touching grid strips are one wall. Treat nearby simultaneous obstructions as
  // one passage so the right side of one cannot feed into the left of another.
  for (const q of boxes.slice(1)) {
    if (q.near > p.far) break;
    p.far = Math.max(p.far, q.far); p.lo = Math.min(p.lo, q.lo); p.hi = Math.max(p.hi, q.hi);
  }
  const left = p.lo > -half, right = p.hi < half;
  if ((!left && !right) || (p.far >= d && p.lo <= 0 && p.hi >= 0)) return null;
  const split = !left ? -1 : !right ? Math.ceil(2 * half / laneWidth) : Math.floor(((p.lo + p.hi) / 2 + half) / laneWidth);
  return { ...p, x: r.x, z: r.z, ux, uz, spacing, laneWidth, splitAt: split * laneWidth - half,
    packed: Math.min(laneWidth, 2 * body), coversCentre: p.lo <= 0 && p.hi >= 0 };
}

export function passingSlot(b, s, slot) {
  const p = s.reg.filePass, x = slot.x - p.x, z = slot.z - p.z;
  const u = x * p.ux + z * p.uz, v = x * p.uz - z * p.ux;
  const at = (s.x - p.x) * p.ux + (s.z - p.z) * p.uz;
  const lead = b.fileDistances.react * p.spacing, tail = b.fileDistances.reform * p.spacing;
  const enter = lead ? clamp(1 + (u - p.near) / lead) : +(u >= p.near);
  const clear = Math.min(u, at) - p.far;
  const leave = tail ? clamp(1 - clear / tail) : +(clear <= 0);
  const share = Math.min(enter, leave);
  if (!share) return slot;
  const left = v < p.splitAt + p.laneWidth / 2;
  const lane = left ? Math.min(v, p.lo - Math.max(0, (p.splitAt - v) / p.laneWidth) * p.packed)
    : Math.max(v, p.hi + Math.max(0, (v - p.splitAt - p.laneWidth) / p.laneWidth) * p.packed);
  const offset = (lane - v) * share;
  if (Math.abs(offset) < 0.01) return slot;
  return { x: slot.x + p.uz * offset, z: slot.z - p.ux * offset, face: slot.face,
    stride: Math.hypot(1, (lane - v) / Math.max(p.spacing, u < p.near ? lead : tail)) };
}
