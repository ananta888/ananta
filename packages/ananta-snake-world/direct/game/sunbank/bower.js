import { Vector3, MathUtils } from "three";
import { spray } from "./botany.js";
import { relief } from "../biome.js";

// Branch origins coincide with the two live forks of Uferfeige. Bake
// their overlapping shadows only on existing terrain colours.
export function bower(ground) {
  const { blade, stem, next, finish } = spray(37214);
  const patches = [];
  const palette = [0x304f14, 0x597c1b, 0x7d9723, 0x4e7111, 0x728c16];
  const limb = (from, to, r, n) => {
    let a = new Vector3(...from);
    const end = new Vector3(...to);
    for (let i = 0; i < n; i++) {
      const b = a.clone().lerp(end, 1 / (n - i));
      b.y += 0.21 * Math.sin(1.37 * i);
      b.z += 0.13 * Math.cos(i * 1.14);
      stem(a, b, r * (1 - i / n), r * (1 - (i + 0.92) / n), 0x6b391c);
      for (const sign of [-1, 1]) {
        const tip = b
          .clone()
          .add(new Vector3(0.26 + next() * 0.42, 0.23 * next() - 0.24, sign * (0.35 + 0.64 * next())));
        stem(b, tip, 0.041, 0.013, 0x8c5729);
        patches.push(tip);
        for (let l = 0; l < 5; l++) {
          const base = b.clone().lerp(tip, l / 5);
          const axis = l * 2.39 + next();
          const q = base
            .clone()
            .add(new Vector3(0.49 * Math.cos(axis), 0.37 * next() - 0.16, 0.49 * Math.sin(axis)));
          stem(base, q, 0.013, 0.004, 0x785020);
          for (let k = 0; k < 8; k++) {
            const root = base.clone().lerp(q, (k + 1) / 8);
            const size = 0.48 + 0.72 * next();
            blade(
              root,
              axis + (k % 2 ? 1 : -1) * (0.63 + 0.87 * next()),
              size * (0.32 * next() - 0.29),
              size * 0.51,
              0.135 * size,
              0.116 * size,
              palette[(next() * palette.length) | 0],
              0.06 + 0.48 * next(),
            );
          }
        }
      }
      a = b;
    }
  };
  limb([-4.32, 5.87, 23.78], [2.43, 6.67, 25.24], 0.181, 8);
  limb([-2.81, 6.05, 24.25], [0.96, 6.79, 22.37], 0.126, 6);
  limb([0.48, 6.16, 21.03], [3.59, 7.07, 21.32], 0.083, 4);
  const { position: p, color: c } = ground.attributes,
    old = c.array.slice();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    if (x < -8 || x > 10 || z < 17 || z > 30) continue;
    let density = 0;
    for (const tip of patches) {
      const dh = tip.y - p.getY(i),
        dx = x - tip.x - (17 * dh) / 27,
        dz = z - tip.z + (4 * dh) / 27;
      density += Math.max(0, 1 - (dx * dx + dz * dz) * 0.32);
    }
    const crown = MathUtils.smoothstep(density, 0, 2.4);
    if (!crown) continue;
    const sun = MathUtils.smoothstep(relief(9 * x + 21, 11 * z) + 0.39 * relief(22 * x, 27 * z), -0.24, 0.29);
    const d = 1 + crown * (sun * 1.38 - 0.6);
    c.setXYZ(i, c.getX(i) * d, c.getY(i) * (0.17 + 0.83 * d), c.getZ(i) * (0.58 + 0.42 * d));
  }
  c.needsUpdate = true;
  return {
    mesh: finish("Goldlaub"),
    restore() {
      c.array.set(old);
      c.needsUpdate = true;
    },
  };
}
