import { BufferGeometry, Float32BufferAttribute } from "three";

// Successive source -> toe -> overflow positions in metres. A run with
// a shelf ends at the *same* vertex row that starts the following pool.
// The central climb at x=5.8, z=-24.2 stays in front of the water.
export const courses = [
  [
    [-15, 13.3, -47, 1.9],
    [-14.3, 0.8, -45.5, 2.4],
  ],
  [
    [-19.1, 11.4, -48, 1.8],
    [-19.8, 0.85, -46.1, 2.5],
  ],
  [
    [-13, 12.4, -39.6, 3.4],
    [-12.6, 8.5, -37.9, 4.4],
  ],
  [
    [17, 12.7, -40, 2.1],
    [16.4, 0.66, -38, 3.1],
  ],
  [
    [-9.22, 11.63, -27.44, 1.95],
    [-9.26, 4.47, -26.91, 2.53],
    [-8.9, 4.36, -26.43, 2.99],
    [-9.24, 0.53, -25.03, 4.1],
  ],
  [
    [-5.86, 7.85, -27.9, 1.14],
    [-5.48, 0.6, -25.31, 2.25],
  ],
  [
    [-2.92, 18.42, -39.35, 2.86],
    [-2.48, 12.35, -36.95, 3.54],
    [-1.62, 11.61, -28.13, 3.75],
    [-1.4, 6.52, -26.88, 4.25],
    [-1.02, 6.41, -26.19, 3.68],
    [-1.36, 0.63, -24.95, 5.08],
  ],
  [
    [5.72, 17.69, -39.53, 4.18],
    [6.26, 12.58, -37.13, 4.85],
    [3.93, 12.19, -27.93, 2.28],
    [3.18, 3.24, -26.74, 2.37],
    [2.98, 3.14, -26.3, 1.81],
    [2.51, 0.55, -25.32, 2.59],
  ],
  [
    [8.15, 11.72, -28.6, 1.68],
    [8.93, 0.6, -25.42, 2.23],
  ],
  [
    [11.18, 14.67, -28.19, 1.44],
    [10.9, 8.95, -26.92, 1.78],
    [10.77, 8.78, -26.23, 1.16],
    [10.29, 0.69, -25.31, 2.04],
  ],
];
const { sin, cos, PI } = Math;
export function channel(a, b, u, t, pool, seed) {
  const edge = u - 0.5,
    arc = sin(PI * t);
  // A falling sheet accelerates vertically. In a pool the stream meanders
  // laterally with a shallow gradient instead of falling through the shelf.
  const fraction = pool ? t : t * t;
  const x = a[0] + (b[0] - a[0]) * t + edge * (a[3] + (b[3] - a[3]) * t);
  const y = a[1] + (b[1] - a[1]) * fraction;
  const z = a[2] + (b[2] - a[2]) * t;
  return [
    x + arc * ((pool ? 0.22 : 0.06) * sin(seed + 4 * t) + 0.06 * sin(15 * u + seed)),
    y + 0.042 * sin(seed + u * 7) + 0.043 * arc * cos(15 * u + seed + 4 * t),
    z + 0.095 * cos(seed + u * 11) + 0.16 * arc * sin(8 * u + seed + 3 * t),
  ];
}

export function waterways() {
  const xyz = [],
    st = [],
    seeds = [],
    channelData = [],
    indices = [];
  for (const [k, path] of courses.entries()) {
    const seed = 0.53 + k * 1.163;
    const nx = Math.ceil(Math.max(...path.map((point) => point[3])) * 2.7) + 4;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i],
        pool = i % 2 === 0;
      const width = Math.max(a[3], b[3]);
      const rows = pool ? Math.max(3, Math.ceil(b[2] - a[2])) : 12;
      for (let j = 0; j <= rows; j++)
        for (let n = 0; n <= nx; n++) {
          const u = n / nx,
            t = j / rows,
            id = xyz.length / 3;
          xyz.push(...channel(a, b, u, t, pool, seed));
          st.push(u, t);
          seeds.push(seed);
          channelData.push(pool ? 1 : 0, width);
          if (n && j) indices.push(id - nx - 2, id - nx - 1, id, id - nx - 2, id, id - 1);
        }
    }
  }
  const geo = new BufferGeometry();
  for (const [name, data, size] of [
    ["position", xyz, 3],
    ["uv", st, 2],
    ["seed", seeds, 1],
    ["course", channelData, 2],
  ])
    geo.setAttribute(name, new Float32BufferAttribute(data, size));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}
