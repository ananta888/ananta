// North is -Z. Sections are [z, centre x, hydraulic half-width] in metres.
// The four former scenic drops behind the massif have no receiving basins.
// Only the six cascades facing the player remain in the catchment.
const clamp = (x) => Math.max(0, Math.min(1, x));
export function ease(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export const level = (z, x = 0) =>
  z < 0
    ? 0.31 * (1 - ease(-24.7, -20.4, z)) +
      0.15 * (1 - ease(-21.7, -18.95 + 2.02 * ease(5, 8, Math.abs(x)), z))
    : z <= 16.7
      ? 0
      : -0.019 * (z - 16.7) - 0.115 * ease(23, 25, z) - 0.19 * ease(35, 38, z) - 0.3 * ease(42, 45, z);
export function channel(id, to, points) {
  const start = points[0][0],
    end = points.at(-1)[0];
  function sample(z) {
    z = Math.max(start, Math.min(end, z));
    let i = 1;
    while (points[i][0] < z) i++;
    const a = points[i - 1],
      b = points[i],
      dz = b[0] - a[0],
      t = (z - a[0]) / dz;
    const before = points[i - 2] ?? a,
      after = points[i + 1] ?? b;
    const ma = (b[1] - before[1]) / (b[0] - before[0]),
      mb = (after[1] - a[1]) / (after[0] - a[0]);
    const x = a[1] + (b[1] - a[1]) * ease(0, 1, t) + dz * t * (1 - t) * ((1 - t) * ma - t * mb);
    const dx = (6 * t * (1 - t) * (b[1] - a[1])) / dz + (1 - t) * (1 - 3 * t) * ma + t * (3 * t - 2) * mb;
    const width = a[2] + (b[2] - a[2]) * ease(0, 1, t);
    return { x, z, width, dx, y: level(z, x) };
  }
  return { id, to, start, end, sample };
}
export const streams = [
  channel("west", "lake", [
    [-25.03, -9.24, 2.38],
    [-24.2, -9.42, 1.71],
    [-22.7, -8.6, 0.89],
    [-21.4, -8.3, 0.75],
    [-19.1, -9.22, 0.96],
    [-17.85, -8.83, 0.91],
    [-15, -7.76, 1.32],
  ]),
  channel("fern", "middle", [
    [-25.31, -5.48, 1.42],
    [-24.35, -5.3, 1.04],
    [-23.2, -4.75, 0.71],
    [-22.05, -4.42, 0.66],
    [-21.3, -3.69, 0.89],
  ]),
  channel("middle", "lake", [
    [-24.95, -1.36, 2.96],
    [-24.18, -1.96, 1.74],
    [-23.24, -3.05, 0.89],
    [-21.3, -3.69, 0.89],
    [-20.32, -3.35, 0.96],
    [-18.85, -3.84, 1.04],
    [-17.47, -4.41, 1.18],
  ]),
  channel("step", "lake", [
    [-25.32, 2.51, 1.43],
    [-24.32, 2.56, 1.09],
    [-22.9, 3.08, 0.72],
    [-21.35, 2.83, 0.72],
    [-19.8, 3.52, 0.88],
    [-17.23, 3.36, 1.16],
  ]),
  channel("spring", "east", [
    [-25.42, 8.93, 1.3],
    [-24.49, 8.85, 1.03],
    [-23.45, 8.33, 0.75],
    [-22.56, 8.46, 0.71],
    [-21.55, 9.78, 0.93],
  ]),
  channel("east", "lake", [
    [-25.31, 10.29, 1.29],
    [-24.25, 10.84, 1.23],
    [-22.95, 10.62, 0.76],
    [-21.55, 9.78, 0.93],
    [-20.32, 9.2, 1.04],
    [-18.95, 9.88, 0.89],
    [-17.7, 10.18, 0.88],
    [-15.72, 9.04, 1.21],
    [-13.55, 8.65, 1.53],
  ]),
  channel("out", "valley", [
    [14.36, 9.43, 1.37],
    [16.65, 9.16, 1.12],
    [19.1, 9.52, 0.99],
    [21.52, 10.88, 1.13],
    [23.69, 12.76, 0.94],
    [25.35, 12.42, 1.15],
    [28.1, 10.08, 1.01],
    [30.8, 8.64, 0.94],
    [33, 8.72, 0.88],
    [35.8, 10.26, 1.04],
    [38.3, 11.9, 1.21],
    [41.4, 11.3, 1.05],
    [44.2, 10.59, 1.25],
    [47.4, 11.8, 1.28],
    [51, 11.55, 1.18],
    [53.5, 10.75, 1.22],
    [56, 12.62, 1.31],
    [59, 16.35, 1.37],
  ]),
];
// Uniform half-metre lookup bins bound the work per terrain query.
const bins = new Map();
for (const s of streams)
  for (let k = Math.floor((s.start - 1.6) * 2); k <= Math.floor((s.end + 1.6) * 2); k++) {
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push(s);
  }
export function reach(x, z) {
  if (x < -15 || x > 19) return null;
  const options = bins.get(Math.floor(z * 2));
  if (!options) return null;
  let best = null,
    dist = Infinity;
  for (const stream of options) {
    const row = stream.sample(z);
    const d = Math.hypot((x - row.x) / row.width, (z - row.z) / 1.21);
    if (d < dist) {
      best = row;
      dist = d;
    }
  }
  return { ...best, dist };
}
// Shallow gradients at crossings, deep receiving apron below every fall.
// Bed and dry deck are distinct. Water is free to pass underneath.
export function bed(x, z, h) {
  const q = reach(x, z);
  if (!q) return h;
  const shoulder = 2.04 + 1.75 * ease(20, 36, z);
  if (q.dist >= shoulder) return h;
  const cut =
    q.y -
    0.34 -
    0.12 * (1 - ease(-24.9, -23, z)) +
    0.035 * Math.sin(x * 3.2 + z * 1.6) * ease(0, 0.68, q.dist);
  const bank = ease(0.48, 1.69, q.dist);
  const blend = 1 - ease(1.34, shoulder, q.dist);
  const height = cut + (q.y + 0.22 - cut) * bank;
  return Math.min(h, h + (height - h) * blend);
}
export const span = Object.freeze({ x: 9.16, z: 17.69, angle: Math.atan(0.61), length: 6, width: 2.5 });
const cos = Math.cos(span.angle),
  sin = Math.sin(span.angle);
export const along = (x, z) => (x - span.x) * cos - (z - span.z) * sin;
export const deck = (x, z) =>
  Math.abs(along(x, z)) < span.length / 2 &&
  Math.abs((z - span.z) * cos + (x - span.x) * sin) < span.width / 2;
export const deckTop = (u) => 0.655 + 0.095 * Math.cos((u * Math.PI) / span.length);
export function ground(x, z, h) {
  return deck(x, z) ? deckTop(along(x, z)) : bed(x, z, h);
}
