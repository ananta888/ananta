import { random } from "../valley.js";
import { texture } from "../art/surfaces.js";

// A tile of intersecting mineral plates. The closest two sites determine
// the fractured edges. Sample across tile boundaries before packing
// slope X, slope Y, exposed mineral and surface roughness into one map.
export function cleavage() {
  const n = 128,
    cells = 6,
    next = random(93951);
  const sites = Array.from({ length: cells * cells }, () => [
    0.12 + 0.76 * next(),
    0.12 + 0.76 * next(),
    next(),
  ]);
  const elevation = new Float32Array(n * n),
    bytes = new Uint8Array(4 * n * n);
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = i + j * n,
        u = i / n,
        v = j / n;
      const x = u * cells + 0.086 * Math.sin(12.56637 * v) + 0.023 * Math.cos(37.69911 * (u + v)),
        y = v * cells + 0.156 * Math.sin(6.283185 * (u - v)) + 0.032 * Math.sin(31.41593 * u);
      let first = 9,
        second = 9,
        iron = 0;
      const cx = Math.floor(x),
        cy = Math.floor(y);
      for (let b = cy - 1; b <= cy + 1; b++)
        for (let a = cx - 1; a <= cx + 1; a++) {
          const [sx, sy, ore] = sites[((a + cells) % cells) + cells * ((b + cells) % cells)];
          const d = (x - a - sx) ** 2 + (y - b - sy) ** 2;
          if (d < first) {
            second = first;
            first = d;
            iron = ore;
          } else if (d < second) second = d;
        }
      const gap = Math.sqrt(second) - Math.sqrt(first);
      const vein = Math.exp(-21 * gap);
      const chip = next() - 0.5;
      const strata = Math.sin(6.283185 * (11 * v + 2 * u) + 1.4 * Math.cos(12.56637 * u) + 0.78 * iron);
      elevation[k] = 0.26 * iron - 0.42 * vein + 0.068 * strata + 0.134 * chip;
      bytes[k * 4 + 2] = byte(0.56 + 0.24 * iron - 0.35 * vein + 0.078 * strata + 0.26 * chip);
      bytes[k * 4 + 3] = byte(0.82 - 0.24 * iron + 0.18 * vein + 0.09 * chip);
    }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const slope = (a, b) => byte(0.5 + 0.88 * (elevation[a] - elevation[b]));
      bytes[4 * k] = slope(j * n + ((i + n - 1) % n), j * n + ((i + 1) % n));
      bytes[4 * k + 1] = slope(((j + n - 1) % n) * n + i, ((j + 1) % n) * n + i);
    }
  const map = texture(bytes, n);
  map.name = "Schieferrelief";
  return map;
}
