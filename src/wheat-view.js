// Flex just the existing wheat at the working edge of a furrow. Rest positions
// come from the unbent field. Its planted height and the shape of its soil stay put.
const patches = new WeakMap();

export function brushWheat(field, original, bed, strokes) {
  let cached = patches.get(field);
  if (!cached && !strokes.length) return;
  if (!cached) { cached = new Map(); patches.set(field, cached); }
  const p = field.attributes.position, rest = original.attributes.position;
  let moved = false;
  for (const patch of cached.values()) {
    patch.used = false;
    if (!patch.bent) continue;
    for (const [i] of patch.vertices) p.setZ(i, rest.getZ(i));
    patch.bent = false;
    moved = true;
  }
  const angle = bed.angle || 0, c = Math.cos(angle), s = Math.sin(angle);
  for (const {spot, phase} of strokes) {
    if (!spot || spot.row == null) continue;
    let patch = cached.get(spot);
    if (!patch) {
      const forward = Math.cos(spot.yaw - angle), dx = spot.x-bed.x, dz = spot.z-bed.z;
      const x = dx*c-dz*s-.31*forward, z = dx*s+dz*c+1.16*forward;
      const vertices = [], color = original.attributes.color;
      for (let i=0; i<rest.count; i++) {
        // The field model uses dark brown for soil and ochre for stalks.
        if (rest.getY(i)<.45 || color.getX(i)<.23) continue;
        const distance = Math.hypot(rest.getX(i)-x, rest.getZ(i)-z);
        if (distance<.98) vertices.push([i, (1-distance/.98)*(rest.getY(i)-.45)*forward]);
      }
      patch = {vertices}; cached.set(spot,patch);
    }
    patch.used = true;
    const t = ((phase+.94)%1+1)%1;
    const bend = .32*Math.exp(-Math.pow(Math.min(t,1-t)/.13,2));
    if (bend < .002) continue;
    for (const [i, weight] of patch.vertices) p.setZ(i,p.getZ(i)+weight*bend);
    patch.bent = true;
    moved = true;
  }
  for (const [spot, patch] of cached) if (!patch.used) cached.delete(spot);
  if (moved) p.needsUpdate = true;
}
