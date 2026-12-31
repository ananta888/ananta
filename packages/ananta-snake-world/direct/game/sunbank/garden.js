import { BufferGeometry, Color, Float32BufferAttribute, Mesh, Vector3 } from "three";
import { relief } from "../biome.js";
import { random } from "../valley.js";
import { spray } from "./botany.js";
const { PI, sin, cos } = Math;

// Keep the low ornamental beds outside the winch, landing, guide and swimmer lanes.
const beds = [
  [6.82, 22.58, 0.81, 0.72],
  [6.14, 22.92, 0.52, 0.52],
  [6.64, 21.8, 0.61, 0.41],
  [5.94, 20.86, 0.42, 0.4],
  [2.28, 18.75, 0.56, 0.45],
  [3.04, 18.41, 0.4, 0.32],
  [2.85, 26.67, 0.81, 0.53],
  [4.11, 26.9, 0.63, 0.4],
  [4.1, 18.42, 0.51, 0.44],
  [6.68, 20.56, 0.81, 0.61],
  [7.54, 21.14, 0.91, 0.7],
  [8.95, 19.5, 0.75, 0.49],
  [3.81, 23.89, 0.71, 0.49],
  [1.68, 24.32, 0.53, 0.42],
  [-3.61, 23.25, 0.44, 0.44],
  [-5.64, 24.85, 0.78, 0.53],
  [-7.43, 21.82, 0.85, 0.58],
  [-9.55, 20.15, 1.1, 0.71],
  [10.74, 18.92, 1.14, 0.71],
  [-12.6, 17.42, 1.04, 0.68],
  [13.2, 16.35, 0.86, 0.54],
  [6.82, 23.41, 0.84, 0.59],
  [8.9, 22.17, 0.78, 0.61],
  [-7.24, 23.53, 0.61, 0.48],
];
export function moss(bed, mat, free) {
  const p = [],
    co = [],
    uv = [],
    ids = [],
    next = random(1624);
  for (const [cx, cz, size, ht] of beds) {
    for (let j = 0; j < 4; j++) {
      const x = cx + (j ? 1.18 * cos(j * 2.39) : 0) * size,
        z = cz + (j ? 0.85 * sin(j * 2.39) : 0) * size;
      const r = size * (j ? 0.24 + 0.26 * next() : 1),
        h = ht * (j ? 0.28 + 0.35 * next() : 1);
      if (!free(x, z, 1.13 * r) || bed(x, z) < 0.06) continue;
      const base = bed(x, z),
        start = p.length / 3,
        pigment = new Color(j % 2 ? 0x68706a : 0x5c6366);
      const rings = [
        [1.03, -0.31],
        [1, 0.09],
        [0.86, 0.57],
        [0.64, 0.86],
        [0.32, 0.97],
      ];
      for (const [k, [radius, high]] of rings.entries()) {
        for (let n = 0; n < 14; n++) {
          const a = (n * PI) / 7,
            fold = 0.93 + 0.091 * sin(3 * a + cx) + 0.068 * cos(7 * a + j);
          const u = x + r * radius * cos(a) * fold,
            v = z + r * radius * sin(a) * fold * 0.76;
          const grain = relief(9 * u, 9 * v);
          const y = k === 0 ? bed(u, v) - 0.24 : base + h * high + 0.11 * r * grain - 0.08 * r * cos(a);
          p.push(u, y, v);
          co.push(...pigment.toArray());
          uv.push(0.55 + 0.16 * k, 0.18 + 0.21 * k + 0.58 * grain);
          const i = start + k * 14 + n,
            t = start + k * 14 + ((n + 1) % 14);
          if (k) ids.push(i - 14, i, t, t, t - 14, i - 14);
        }
      }
      const tip = p.length / 3;
      p.push(x, base + h, z);
      co.push(...pigment.toArray());
      uv.push(1.13, 1.05);
      for (let i = 0; i < 14; i++) ids.push(tip, tip - 14 + ((i + 1) % 14), tip - 14 + i);
    }
  }
  const g = new BufferGeometry();
  for (const [key, arr, n] of [
    ["position", p, 3],
    ["color", co, 3],
    ["uv", uv, 2],
  ])
    g.setAttribute(key, new Float32BufferAttribute(arr, n));
  g.setIndex(ids);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  const m = new Mesh(g, mat);
  m.name = "Mooskissen";
  return m;
}
export function blossoms(bed, free) {
  const { blade, stem, next, finish } = spray(9917);
  const palette = [0xcc60fb, 0xff5580, 0xffa512, 0x9665ff, 0xffe6d1, 0xff61bb];
  for (const [x, z, r] of beds) {
    const hue = Math.floor(next() * palette.length);
    for (let j = 0; j < (z > 18 && x > 0 && x < 7.6 ? 34 : 16); j++) {
      const a = 2.4 * j + next() * 0.41,
        d = r * (0.89 + next() * 0.59);
      const u = x + d * cos(a),
        v = z + 0.68 * d * sin(a);
      if (Math.abs(u) < 1.66 || Math.hypot(u - 1.55, v - 20.8) < 1.28) continue;
      if (!free(u, v, 0.46)) continue;
      const root = new Vector3(u, bed(u, v) - 0.018, v);
      if (root.y < 0.14) continue;
      const size = 0.78 + 0.8 * next();
      const foot = root.clone();
      foot.y += 0.038;
      for (let i = 0; i < 6; i++)
        blade(
          foot,
          a + 2.4 * i,
          size * (0.062 + 0.18 * next()),
          size * (0.14 + 0.15 * next()),
          0.057 * size,
          0.085 * size,
          i % 3 ? 0x52952a : 0x9abb31,
          0.076,
        );
      if (next() < 0.18) continue;
      const tip = root
        .clone()
        .add(new Vector3(0.084 * cos(a), size * (0.24 + 0.19 * next()), 0.084 * sin(a)));
      stem(root, tip, 0.01, 0.006, 0x659730);
      const color = palette[(hue + (j % 4 === 0 ? 2 : 0)) % palette.length];
      for (let n = 0; n < 6; n++)
        blade(
          tip,
          a + (n * PI) / 3,
          size * (0.054 + 0.042 * cos(a + n)),
          0.139 * size,
          0.069 * size,
          -0.023 * size,
          color,
          0.12,
        );
      stem(tip, tip.clone().add(new Vector3(0.004, 0.045 * size, 0)), 0.033 * size, 0.011 * size, 0xffc222);
    }
  }
  return finish("Blütensaum");
}
