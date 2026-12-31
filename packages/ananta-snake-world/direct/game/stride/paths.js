import navigation from "../nav/paths.json" with { type: "json" };
import { terrain, clamp } from "../valley.js";

// Baked Detour waypoints outside the harbour. The first curves give each
// animal room for an approach before anyone has solved the first objective.
const sites = [
  [
    [-1.95, 21.36],
    [-1.42, 22.17],
    [-1.93, 23.12],
    [-3.04, 23.28],
    [-3.31, 22.4],
    [-3.03, 21.39],
  ],
  [
    [-4.9, 21.36],
    [-5.7, 21.55],
    [-6.03, 22.62],
    [-5.46, 23.76],
    [-4.34, 23.4],
    [-4.04, 22.22],
  ],
  [
    [3.49, 20.21],
    [4.6, 20.04],
    [5.06, 21.33],
    [4.25, 22.64],
    [2.85, 23.22],
    [2.13, 22.65],
    [2.67, 21.4],
  ],
  [
    [-3.74, 19.21],
    [-2.81, 19.39],
    [-2.5, 20.32],
    [-3.55, 20.76],
    [-4.8, 20.26],
    [-5.08, 19.53],
    [-4.58, 19.18],
  ],
  [
    [-6.85, 20.24],
    [-7.87, 19.42],
    [-8.23, 17.52],
    [-7.57, 15.38],
    [-6.05, 13.7],
    [-4.58, 13.61],
    [-4.17, 14.54],
    [-5.88, 15.57],
    [-6.75, 17.38],
    [-6.22, 19.04],
  ],
];
const mod = (a, b) => a - b * Math.floor(a / b);
const position = (a, b, c, d, t) =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
function curve(points, loop = true, amplitude = 0, period = 2.2) {
  // Subdivide long Detour corridors before smoothing. Otherwise a 23 m
  // chord can invert the tangent of an adjacent 1 m turn.
  const dense = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i],
      q = points[(i + 1) % points.length];
    dense.push(p);
    if (!loop && i === points.length - 1) break;
    const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.85);
    for (let k = 1; k < n; k++) dense.push(p.map((x, j) => x + ((q[j] - x) * k) / n));
  }
  points = dense;
  const n = points.length,
    knots = [];
  const at = (i) => points[loop ? mod(i, n) : clamp(i, 0, n - 1)];
  let distance = 0;
  for (let j = 0; j < n - (loop ? 0 : 1); j++) {
    const steps = Math.max(32, Math.ceil(Math.hypot(at(j + 1)[0] - at(j)[0], at(j + 1)[1] - at(j)[1]) * 24));
    for (let k = j ? 1 : 0; k <= steps; k++) {
      const xy = (i) => position(at(j - 1)[i], at(j)[i], at(j + 1)[i], at(j + 2)[i], k / steps);
      const p = { x: xy(0), z: xy(1) },
        prev = knots.at(-1);
      if (prev) distance += Math.hypot(p.x - prev.x, p.z - prev.z);
      knots.push({ ...p, s: distance });
    }
  }
  const count = Math.max(1, Math.round(distance / period));
  let length = 0;
  const samples = knots.map((p, i) => {
    const left = knots[i - 1] ?? (loop ? knots.at(-2) : p),
      right = knots[i + 1] ?? (loop ? knots[1] : p);
    const a = Math.atan2(right.x - left.x, right.z - left.z);
    const lateral =
      amplitude *
      Math.sin((Math.PI * 2 * count * p.s) / distance) *
      (loop ? 1 : Math.min(1, p.s, distance - p.s));
    return { x: p.x + Math.cos(a) * lateral, z: p.z - Math.sin(a) * lateral };
  });
  for (const [i, p] of samples.entries()) {
    if (i) length += Math.hypot(p.x - samples[i - 1].x, p.z - samples[i - 1].z);
    p.s = length;
  }
  return {
    length,
    point(t) {
      const u = loop ? mod(t, length) : clamp(t, 0, length);
      let lo = 0,
        hi = samples.length - 1;
      while (hi > lo + 1) {
        const m = (hi + lo) >> 1;
        if (samples[m].s > u) hi = m;
        else lo = m;
      }
      const a = samples[lo],
        b = samples[hi],
        f = (u - a.s) / (b.s - a.s);
      return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f };
    },
  };
}
// Vary the approach on subsequent visits. The final body length is common
// to all three curves so a quest can branch without losing the tail history.
function excursions(path, i) {
  const { length } = path;
  return {
    length,
    point(s) {
      const q = path.point(s);
      const u = mod(s, length),
        visit = mod(Math.floor(s / length), 3);
      if (!visit || u >= length - 3.1) return q;
      const envelope = Math.sin((Math.PI * u) / (length - 3.1)) ** 2;
      const side = (visit === 1 ? 1 : -1) * envelope * [0.14, 0.12, 0.19, 0.09, 0.13][i];
      return { x: q.x + side, z: q.z + 0.45 * side };
    },
  };
}
const waves = [0.065, 0.071, 0.104, 0.063, 0];
export const paths = sites.map((points, i) => {
  const start = excursions(curve(points, true, waves[i], [2.5, 2.1, 2.35, 2.23, 1][i]), i);
  const trip = navigation.paths[i];
  if (!trip) return { start, length: start.length, point: (mode, s) => start.point(s) };
  const entering = i === 0 ? [[-1.42, 21.67]] : i === 2 ? [[4.06, 19.84]] : [];
  const targets = i === 2 ? trip.journey.slice(1) : trip.journey;
  const journey = curve([points[0], ...entering, ...targets], false, 0.052, 2.37);
  const patrol = curve([trip.journey.at(-1), ...trip.patrol.slice(0, -1)], true, 0.067, 2.33);
  return {
    start,
    journey,
    patrol,
    length: journey.length + patrol.length,
    point: (mode, s) =>
      !mode || s < 0
        ? start.point(s)
        : s < journey.length
          ? journey.point(s)
          : patrol.point(s - journey.length),
  };
});
export const heading = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function locate(i, mode, s) {
  const path = paths[i],
    p = path.point(mode, s);
  const y = terrain(p.x, p.z);
  const yaw = heading(path.point(mode, s - 0.13), path.point(mode, s + 0.13));
  return { ...p, y, yaw };
}
