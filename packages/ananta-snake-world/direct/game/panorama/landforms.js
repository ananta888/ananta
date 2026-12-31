import { BufferGeometry, Float32BufferAttribute, Color, Mesh } from "three";
import { relief } from "../biome.js";
import { random, terrain } from "../valley.js";
import { courses } from "./courses.js";

const { sin, cos, abs, sign, PI } = Math;
const round = (x) => sign(x) * abs(x) ** 0.66;

// Continuous closed outcrops with a fracture line, undercut lip and crown.
// The mineral shader reads exposure and moisture from the second coordinate pair.
function bank() {
  const pos = [],
    rgb = [],
    uv = [],
    ids = [];
  function point(x, y, z, color, light, wet) {
    pos.push(x, y, z);
    rgb.push(color.r, color.g, color.b);
    uv.push(light, wet);
  }
  function block(x, z, base, top, rx, rz, tilt, tone, lean = 0, flat = false) {
    const next = random((x * 94031 + z * 38149 + top * 947) | 0);
    const color = new Color(tone),
      start = pos.length / 3;
    const rings = flat
      ? [
          [0, 0.76, 0.53],
          [0.57, 1, 0.86],
          [0.91, 0.91, 1],
          [1, 0.59, 1],
        ]
      : [
          [0, 0.89, 0.54],
          [0.46, 1, 0.79],
          [0.5, 0.87, 0.49],
          [0.54, 0.99, 0.73],
          [0.87, 0.91, 0.86],
          [0.94, 0.97, 0.99],
          [1, 0.69, 1],
        ];
    const count = flat ? 9 : 15;
    for (let i = 0; i < count; i++) {
      const a = (i * 2 * PI) / count,
        groove = 0.88 + next() * 0.14,
        flank = next();
      for (const [j, [v, r, exposure]] of rings.entries()) {
        const radius = r * groove * (1 + 0.055 * sin(5 * a + 3 * v));
        const dx = rx * round(sin(a)) * radius,
          dz = rz * round(cos(a)) * radius;
        const h = v * (top - base);
        const y = base + h + Math.min(0.34, (top - base) * 0.085) * v * (sin(3 * a + tilt) + flank - 0.5);
        point(
          x + dx * cos(tilt) + dz * sin(tilt) + lean * v,
          y,
          z + dz * cos(tilt) - dx * sin(tilt),
          color,
          exposure * (0.67 + 0.34 * flank),
          v > 0.86 ? 0.76 + flank * 0.48 : 0.18 + 0.39 * flank,
        );
        if (!j) continue;
        const u = start + i * rings.length + j,
          b = start + ((i + 1) % count) * rings.length + j;
        ids.push(u - 1, b - 1, b, u - 1, b, u);
      }
    }
    const cap = pos.length / 3;
    point(x + lean, top, z, color, 1, 0.93);
    point(x, base, z, color, 0.42, 0.12);
    for (let i = 0; i < count; i++) {
      const a = start + i * rings.length,
        b = start + ((i + 1) % count) * rings.length;
      ids.push(a + rings.length - 1, b + rings.length - 1, cap, b, a, cap + 1);
    }
  }
  function finish(name, material) {
    const g = new BufferGeometry();
    for (const [key, data, n] of [
      ["position", pos, 3],
      ["color", rgb, 3],
      ["uv", uv, 2],
    ])
      g.setAttribute(key, new Float32BufferAttribute(data, n));
    g.setIndex(ids);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const mesh = new Mesh(g, material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  return { block, finish };
}

export function escarpment(material) {
  const wall = bank();
  const roots = [];
  // Staircase rising to the east. Beyond the flight lane the high crown
  // is outside the traversable map. The lower shoulders meet the water line.
  for (const [x, z, height, rx, rz, angle, lean, tree] of [
    [-3.14, -41.43, 18.42, 2.38, 2.46, 0.06, -0.12, 1.56],
    [5.51, -41.81, 17.92, 2.99, 2.68, -0.08, 0.14, 0],
    [-13.12, -29.4, 11.3, 1.93, 2.93, 0.16, -0.44, 2.7],
    [-7.2, -28.61, 8.85, 1.04, 2.15, 0.06, 0.24, 1.46],
    [-4.3, -29.2, 12.12, 1.38, 2.74, 0.19, 0.3, 2.37],
    [1.71, -29.2, 13.43, 1.01, 2.65, 0.03, -0.12, 1.38],
    [5.82, -29.4, 12.84, 0.93, 2.82, -0.03, 0.16, 0],
    [9.18, -29.21, 15.87, 1.09, 2.71, -0.08, 0.24, 1.74],
    [11.63, -32.12, 17.4, 1.65, 4.14, 0.11, 0.11, 0],
    [13.65, -39.55, 20.8, 2.83, 3.98, 0.17, 0.26, 2.42],
    [18.8, -44.5, 26.8, 5.24, 4.6, -0.19, 1.1, 3.88],
    [24.5, -45.9, 22.64, 4.86, 5.41, 0.11, 1.7, 3.19],
    [29.61, -45.24, 18.3, 3.31, 3.95, 0.32, 0.82, 2.73],
    [-37, -45.33, 16.3, 5.12, 4.17, 0.23, 0.7, 3.1],
  ]) {
    wall.block(x, z, -1.7, height, rx, rz, angle, 0x596878, lean);
    if (tree) roots.push([x + lean, height - 0.04, z, tree]);
  }
  // Support the actual intermediate pools. The near rim projects just
  // under the water, the top surface remains below the next overflow.
  for (const path of courses) {
    for (let i = 2; i < path.length; i += 2) {
      const [x, y, z, width] = path[i],
        a = path[i - 1];
      const depth = z - a[2];
      wall.block(
        (a[0] + x) / 2,
        z - depth * 0.55,
        -1.6,
        y - 0.24,
        width * 0.72,
        depth * 0.64 + 0.12,
        0,
        0x364556,
      );
    }
  }
  return { mesh: wall.finish("Quellstufen", material), roots };
}

export function shoreline(material) {
  const blocks = bank(),
    next = random(37132);
  // Clusters curve around the shallows. All are half-buried against the
  // surveyed bed. Leave both landings and Kurma's west-side track untouched.
  for (const angle of [0.15, 0.51, 0.84, 1.02, 2.54, 2.85, 3.34, 3.84, 4.11, 5.28, 5.74]) {
    for (let j = 0; j < 7; j++) {
      const a = angle + 0.039 * (j - 3);
      const r = 1.003 + 0.011 * sin(59 * a) + 0.014 * next();
      const x = 18 * cos(a) * r,
        z = 19 * sin(a) * r;
      const y = terrain(x, z),
        f = relief(6 * x, 4 * z);
      const size = 0.27 + 0.25 * next() + 0.39 * (1 - abs(j - 3) / 3);
      const top = y + 0.08 + 0.19 * size + 0.045 * f;
      blocks.block(
        x,
        z,
        y - 0.68,
        top,
        size,
        0.43 * size,
        -a + PI / 2,
        j % 3 === 0 ? 0x687779 : 0x506273,
        0,
        true,
      );
    }
  }
  return blocks.finish("Buchten", material);
}
