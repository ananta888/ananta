import { BufferGeometry, Float32BufferAttribute, Color } from "three";
import { random } from "../valley.js";

// Eroded cross-sections along the east-facing passage. Each rib is a
// complete return from the lit outer mantle to the cool inner soffit.
export function vault() {
  const pos = [],
    rgb = [],
    uv = [],
    ids = [];
  const next = random(25009);
  const axis = [
    [-23.9, 0.12, 0.62],
    [-22.4, 0.31, 0.71],
    [-21.74, 0.07, 0.45],
    [-21.55, 0.29, 0.85],
    [-20.85, 0.13, 0.8],
    [-20.39, 0, 0.92],
  ];
  const section = [
    [2.83, 0],
    [2.83, 2.52],
    [2.65, 3.54],
    [2.2, 4.17],
    [1.53, 4.8],
    [0.54, 5.23],
    [-0.4, 5.33],
    [-1.42, 5.15],
    [-2.25, 4.54],
    [-2.75, 3.56],
    [-2.84, 2.42],
    [-2.84, 0],
    [-4.06, 0],
    [-4.5, 2.21],
    [-4.38, 4.9],
    [-3.72, 6.65],
    [-2.61, 7.48],
    [-0.64, 8.17],
    [1.32, 7.7],
    [2.35, 7.46],
    [3.93, 6.12],
    [4.43, 4.53],
    [4.52, 2.64],
    [4.31, 0],
  ];
  const count = section.length;
  for (const [j, [x, bump, value]] of axis.entries()) {
    for (const [i, [z, y]] of section.entries()) {
      const outer = i >= 12;
      const roof = Math.max(0, Math.min(1, (y - 2.8) / 2.3));
      const lip = roof * (0.98 + 0.23 * Math.cos(z * 2.7));
      const depth = x + (j / (axis.length - 1)) * (lip - 1.09 + 0.64 * roof) + 0.14 * (next() - 0.5);
      const width = z + Math.sign(z) * (bump + 0.15 * next());
      pos.push(depth, y === 0 ? -0.3 : y + 0.24 * (next() - 0.5) + 0.46 * bump, width - 22);
      const pigment = new Color(outer ? 0x6a7981 : 0x493d61).multiplyScalar(value * (0.79 + 0.31 * next()));
      rgb.push(...pigment.toArray());
      uv.push(outer ? 0.9 : 0.47 + (0.39 * j) / (axis.length - 1), outer && y > 5 ? 0.93 : 0.05);
      if (j) {
        const a = (j - 1) * count + i,
          b = (j - 1) * count + ((i + 1) % count);
        ids.push(a, b, a + count, b, b + count, a + count);
      }
    }
  }
  // The return into the tunnel faces west. The walking passage stays open.
  for (let i = 0; i < 11; i++) ids.push(i, 23 - i, i + 1, i + 1, 23 - i, 22 - i);
  // Close the east-facing ring with a fluted band and a beveled inner lip.
  const start = (axis.length - 1) * count;
  for (let i = 0; i < 12; i++) {
    const a = start + i,
      b = start + count - 1 - i;
    for (let k = 1; k <= 2; k++) {
      const t = k / 3,
        j = pos.length / 3;
      for (let d = 0; d < 3; d++)
        pos.push(
          pos[a * 3 + d] * (1 - t) + pos[b * 3 + d] * t + (d === 0 ? 0.34 + 0.17 * Math.sin(i * 4) : 0),
        );
      rgb.push(0.13, 0.16, 0.185);
      uv.push(0.65 + 0.16 * next(), i >= 3 && i <= 8 ? 0.68 : 0.1);
      if (i) {
        const u = k === 1 ? a - 1 : j - 3,
          v = k === 1 ? a : j - 1;
        ids.push(u, v, j - 2, v, j, j - 2);
        if (k === 2) ids.push(j - 2, j, b + 1, j, b, b + 1);
      }
    }
  }
  const g = new BufferGeometry();
  for (const [name, data, size] of [
    ["position", pos, 3],
    ["color", rgb, 3],
    ["uv", uv, 2],
  ])
    g.setAttribute(name, new Float32BufferAttribute(data, size));
  g.setIndex(ids);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
