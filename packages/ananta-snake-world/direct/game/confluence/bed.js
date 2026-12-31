import { BufferGeometry, Float32BufferAttribute, MathUtils } from "three";
import { courses } from "../panorama/courses.js";
const { sin, cos, PI, sqrt } = Math;

// Cross-section of a lip. Each lane crosses the rock edge at its own
// elevation and depth, on the same lateral coordinate through the pool.
function lip(p, u, k, i) {
  const [x, y, z, width] = p;
  const phase = k * 1.163 + i * 0.73;
  const flute = 0.56 * cos(u * 8 + phase) + 0.28 * sin(17 * u - phase) + 0.16 * sin(u * 29 + 2 * phase);
  const ledge = i > 0 && i < courses[k].length - 1;
  const shoulder = 2 * u - 1;
  return [
    x + shoulder * width * (0.63 + 0.042 * sin(phase * 3)) + 0.11 * sin(6 * u + phase),
    y + flute * (ledge ? 0.36 : 0.145) - 0.13 * shoulder * shoulder,
    z + 0.27 * flute + 0.23 * (1 - shoulder * shoulder),
  ];
}

// The pool and both falls use the very same indexed row. The second UV
// measures cumulative transit time, including on the shelves.
function section(path, k, i, u, t) {
  const a = lip(path[i - 1], u, k, i - 1),
    b = lip(path[i], u, k, i);
  const pool = i % 2 === 0;
  const progress = pool ? t : t * t;
  const arc = sin(t * PI);
  const phase = k * 1.163;
  const rib = sin(14 * u + phase) + 0.38 * cos(25 * u + phase);
  const x = a[0] + (b[0] - a[0]) * t + arc * (0.24 * sin(5 * u + phase + 2 * t) + 0.12 * rib);
  const y = a[1] + (b[1] - a[1]) * progress + arc * (pool ? 0.045 : 0.12) * rib;
  const z = a[2] + (b[2] - a[2]) * t + arc * (pool ? 0.036 : 0.34 + 0.14 * rib);
  // Constrain the two inside banks to the surveyed sides of the climb.
  const west = k === 7 && z > -26.36;
  const east = k === 8 && z > -26.36;
  const fade = MathUtils.smoothstep(z, -26.36, -26.04);
  const bank = west ? Math.min(x, 3.83 + 0.08 * u) : east ? Math.max(x, 7.72 + 0.08 * u) : x;
  return [x + (bank - x) * fade, y, z];
}

export function riverbed() {
  const pos = [],
    uv = [],
    flow = [],
    index = [],
    runs = [];
  for (const [k, path] of courses.entries()) {
    const width = Math.max(...path.map((p) => p[3]));
    const count = Math.ceil(width * 3.35) + 3;
    const start = pos.length / 3,
      junctions = [];
    let clock = 0;
    for (let i = 1; i < path.length; i++) {
      const pool = i % 2 === 0;
      const a = path[i - 1],
        b = path[i];
      const duration = pool ? Math.hypot(b[0] - a[0], b[2] - a[2]) / 3.6 : sqrt((2 * (a[1] - b[1])) / 9.81);
      const n = pool ? Math.max(4, Math.ceil(duration * 5)) : 14;
      for (let j = i === 1 ? 0 : 1; j <= n; j++) {
        const t = j / n;

        const shallow = pool ? MathUtils.smoothstep(t, 0, 0.46) : 1 - MathUtils.smoothstep(t, 0, 0.21);
        const froth = pool ? 1 - MathUtils.smoothstep(t, 0, 0.7) : MathUtils.smoothstep(t, 0.62, 1);
        for (let l = 0; l <= count; l++) {
          const u = l / count,
            id = pos.length / 3;
          pos.push(...section(path, k, i, u, t));
          uv.push(u, clock + duration * t);
          flow.push(0.53 + 1.163 * k, width, shallow, froth);
          if (l && id > start + count)
            index.push(id - count - 2, id - count - 1, id, id - count - 2, id, id - 1);
        }
      }
      clock += duration;
      if (i + 1 < path.length) junctions.push(pos.length / 3 - count - 1);
    }
    runs.push({ start, end: pos.length / 3, count, junctions });
  }
  const g = new BufferGeometry();
  for (const [key, data, size] of [
    ["position", pos, 3],
    ["uv", uv, 2],
    ["current", flow, 4],
  ])
    g.setAttribute(key, new Float32BufferAttribute(data, size));
  g.setIndex(index);
  g.computeBoundingSphere();
  return { geometry: g, runs };
}
