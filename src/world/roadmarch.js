// A moving target is a position on a real road. Only its two junctions enter an army's path.
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const endsOf = a => a.at ? [a.at] : [...new Set([a.last, a.path?.[0] || a.roadEnd].filter(Boolean))];
export const linked = (a, b) => a === b || a?.links?.includes(b) || b?.links?.includes(a);

export function routeFrom(w, a, dest, pass) {
  let best = null;
  for (const end of endsOf(a)) {
    if (pass && end !== dest && end !== a.at && !pass(end)) continue;
    const r = w.route(end, dest, pass);
    const length = distance(a, end) + r.length;
    if (Number.isFinite(length) && (!best || length < best.length))
      best = { length, path: end === a.at ? r.path : [end, ...r.path] };
  }
  return best;
}

export function setPath(a, path) {
  const oldEnd = a.path[0] || a.roadEnd;
  if (!a.at && path[0] === a.last && oldEnd && oldEnd !== a.last) a.last = oldEnd;
  a.path = path;
  a.roadEnd = null;
  if (path.length) a.at = null;
}

export function stopOnRoad(a) {
  a.roadEnd = a.path[0] || a.roadEnd;
  a.path = [];
  a.target = null;
  a.approach = null;
  a.pursue = null;
}

export function roadMark(a) {
  const [from, to = from] = endsOf(a);
  return from && linked(from, to) ? { from, to, x: a.x, z: a.z } : null;
}

export function planApproach(w, a, mark, pass) {
  const { from, to } = mark, ends = endsOf(a);
  if (!from || !to || from.gone || to.gone || !linked(from, to)) return null;
  if (ends.length && ends.every(p => p === from || p === to)) return { path: [], length: distance(a, mark) };
  let best = null;
  for (const end of new Set([from, to])) {
    if (pass && distance(end, mark) > 0.01 && !pass(end)) continue;
    const plan = routeFrom(w, a, end, pass);
    if (!plan) continue;
    const length = plan.length + distance(end, mark);
    if (!best || length < best.length) best = { path: plan.path, length };
  }
  return best;
}

function walk(a, point, step) {
  const d = distance(a, point);
  if (d > 0) {
    a.heading = Math.atan2(point.x - a.x, point.z - a.z);
    const k = Math.min(1, step / d);
    a.x += (point.x - a.x) * k;
    a.z += (point.z - a.z) * k;
  }
  return d <= step;
}

// Replan at a change of road. On the same road, follow the target's actual position at normal march speed.
export function approach(w, a, mark, step, pass) {
  if (!mark) return false;
  const { from, to } = mark;
  const ends = endsOf(a);
  if (ends.length && ends.every(p => p === from || p === to)) {
    if (distance(a, mark) < 0.001) return true;
    const toward = distance(mark, to) < distance(a, to) ? to : from;
    setPath(a, [toward]);
    a.last = toward === to ? from : to;
    walk(a, mark, step);
    if (distance(a, toward) < 0.001) { a.at = a.last = toward; a.path = []; }
    a.approach = null;
    return true;
  }
  if (!a.approach || a.approach.from !== from || a.approach.to !== to || !a.path.length) {
    const plan = planApproach(w, a, mark, pass);
    if (!plan?.path.length) return false;
    setPath(a, plan.path);
    a.approach = { from, to };
  }
  const end = a.path[0];
  if (pass && !pass(end) && distance(end, mark) > 0.01) return false;
  if (walk(a, end, step)) {
    a.last = end;
    a.path.shift();
    if (!a.path.length) a.at = end;
  }
  return true;
}

export function tracks(w) {
  return [...w.roads, ...w.pois.filter(p => p.hideout).flatMap(a => a.links.map(b => ({ a, b })))];
}

// Older saves can have a band riding across open country. Resume it on the nearest road
// once on load, keeping the band, its destination and everything it was carrying.
export function restoreRoadMarch(w, a) {
  if (a.wagon || a.camped !== undefined || !(a.stalk || a.hide || a.target?.hideout || a.last?.hideout)) return;
  const path = a.path || [], dest = a.target || path.at(-1);
  const broken = path.some((p, i) => !linked(i ? path[i - 1] : a.at || a.last, p));
  const legacyStalk = a.stalk && !a.ambush && !a.at && !path.length && !a.roadEnd && distance(a, a.last) > 0.01;
  if (!broken && !legacyStalk) return;
  const nearest = tracks(w).map(({ a: from, b: to }) => project(a, from, to)).reduce((best, mark) =>
    !best || distance(a, mark) < distance(a, best) ? mark : best, null);
  if (!nearest) return;
  Object.assign(a, { x: nearest.x, z: nearest.z, last: nearest.from, at: null, path: [], roadEnd: nearest.to, approach: null });
  if (dest && !a.stalk) {
    const falling = a.retreating;
    a.retreating = false;
    w.order(a, dest);
    a.retreating = falling;
  }
}

export function project(point, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const k = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return { from: a, to: b, x: a.x + k * dx, z: a.z + k * dz };
}
