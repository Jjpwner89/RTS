// Temporary file positions on an ordinary march past a partial obstruction.
// Coordinates u and v run along and across the march. Soldiers keep their slot numbers.
export const FILE_PASS = { react: 0.75, reform: 0.5 };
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
  const bands = [];
  for (const box of boxes) {
    const prev = bands[bands.length - 1];
    if (!prev || box.near > prev.far) { bands.push(box); continue; }
    prev.far = Math.max(prev.far, box.far);
    prev.lo = Math.min(prev.lo, box.lo); prev.hi = Math.max(prev.hi, box.hi);
  }
  const passages = [];
  let coversCentre = null;
  for (const band of bands) {
    const left = band.lo > -half, right = band.hi < half, centre = band.lo <= 0 && band.hi >= 0;
    const canSplit = (left || right) && !(centre && band.far >= d);
    if (centre && band.far >= 0 && coversCentre === null) coversCentre = canSplit;
    if (!canSplit) continue;
    const split = !left ? -1 : !right ? Math.ceil(2 * half / laneWidth) : Math.floor(((band.lo + band.hi) / 2 + half) / laneWidth);
    band.splitAt = split * laneWidth - half;
    passages.push(band);
  }
  return passages.length ? { x: r.x, z: r.z, ux, uz, spacing, laneWidth, packed: Math.min(laneWidth, 2 * body),
    coversCentre, passages } : null;
}

export function passingSlot(b, s, slot) {
  const p = s.reg.filePass, x = slot.x - p.x, z = slot.z - p.z;
  const u = x * p.ux + z * p.uz, v = x * p.uz - z * p.ux;
  const at = (s.x - p.x) * p.ux + (s.z - p.z) * p.uz;
  const lead = b.fileDistances.react * p.spacing, tail = b.fileDistances.reform * p.spacing;
  let offset = 0, weight = 0, slope = 0;
  for (const band of p.passages) {
    if (u + lead < band.near) break;
    const enter = lead ? clamp(1 + (u - band.near) / lead) : +(u >= band.near);
    const clear = Math.min(u, at) - band.far;
    const leave = tail ? clamp(1 - clear / tail) : +(clear <= 0);
    const share = Math.min(enter, leave);
    if (!share) continue;
    const left = v < band.splitAt + p.laneWidth / 2;
    const lane = left ? Math.min(v, band.lo - Math.max(0, (band.splitAt - v) / p.laneWidth) * p.packed)
      : Math.max(v, band.hi + Math.max(0, (v - band.splitAt - p.laneWidth) / p.laneWidth) * p.packed);
    // Between two obstacles a rank can be reforming from one and opening for the
    // next. Blend their slots, while ranks further back still use the first passage.
    offset += (lane - v) * share; weight += share;
    slope = Math.max(slope, Math.abs(lane - v) / Math.max(p.spacing, u < band.near ? lead : tail));
  }
  offset /= Math.max(1, weight);
  if (Math.abs(offset) < 0.01) return slot;
  return { x: slot.x + p.uz * offset, z: slot.z - p.ux * offset, face: slot.face, stride: Math.hypot(1, slope) };
}
