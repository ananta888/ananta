import { random, terrain } from "./valley.js";

// Decorative objects are part of the existing instancing batches. All paths remain clear.
export function garden(add) {
  const next = random(692),
    { sin, cos, PI } = Math;
  function lantern(x, y, z) {
    add("log", 0x5b321e, x, y + 0.51, z, 0.024, 1.12, 0.024);
    add("log", 0xffdc7d, x, y - 0.22, z, 0.23, 0.49, 0.23);
    add("glow", 0xffedb5, x, y - 0.22, z, 0.29, 0.43, 0.29);
    for (const dy of [0, -0.46]) add("beam", 0x683328, x, y + dy, z, 0.52, 0.08, 0.52, 0.37);
    for (let i = 0; i < 4; i++)
      add(
        "beam",
        0x582d24,
        x + cos(0.37 + (i * PI) / 2) * 0.24,
        y - 0.23,
        z + sin(0.37 + (i * PI) / 2) * 0.24,
        0.05,
        0.49,
        0.05,
      );
    add("sprig", 0x9a4033, x, y + 0.14, z, 0.46, 0.3, 0.46, 0.37);
  }
  for (const s of [-1, 1]) {
    const x = s * 7.5,
      z = 21.7;
    add("log", 0x5b3827, x, 3.8, z, 0.72, 7.5, 0.75, 0, -s * 0.14);
    add("log", 0x754028, x - s * 1.54, 5.48, z, 0.32, 5, 0.36, 0, s * 0.99);
    for (let i = 0; i < 52; i++) {
      const u = x - s * next() * 5.4,
        v = z + 4 * (next() - 0.5),
        h = 6.9 + next() * 2.2;
      const palette = s === 1 ? [0xffac20, 0xff842a, 0xd95619] : [0x578929, 0xb5c043, 0x356734];
      add("leaf", palette[i % 3], u, h, v, 1.26, 0.83, 1.3, i * 2.39);
      add("leaf", palette[(i + 1) % 3], u, h - 1, v, 0.56, 0.58, 0.68, i * 2.39);
    }
    lantern(x - 3.42 * s, 5.7, z);
    lantern(x - 1.6 * s, 5.16, z + 0.22);
    for (let i = 0; i < 18; i++) {
      const a = next() * PI * 2,
        r = next() * 1.8,
        b = x + r * cos(a),
        d = z + r * sin(a);
      add("stone", 0x445752, b, terrain(b, d) + 0.04, d, 0.8, 0.68, 0.85, i);
      add("leaf", 0x749343, b, terrain(b, d) + 0.64, d, 0.69, 0.32, 0.7, i);
    }
    for (let i = 0; i < 95; i++) {
      const x = s * (2.9 + next() * 7),
        z = 18.9 + next() * 9,
        y = terrain(x, z);
      if (z < 23 && s < 0 && x > -5.7) continue;
      const tint = [0xa488f4, 0xffab39, 0xffefba, 0xf5a7bd][i % 4];
      const stem = 0.24 + next() * 0.39;
      add("log", 0x39833b, x, y + stem / 2, z, 0.028, stem, 0.024);
      for (let k = 0; k < 5; k++)
        add(
          "gem",
          tint,
          x + cos(k * 1.257) * 0.095,
          y + stem,
          z + sin(k * 1.257) * 0.095,
          0.087,
          0.07,
          0.111,
          k,
        );
      add("gem", 0xffcd38, x, y + stem + 0.032, z, 0.067);
    }
  }
  for (let i = 0; i < 146; i++) {
    const a = next() * PI * 2,
      r = 1.85 + next() * 0.32;
    const x = r * cos(a),
      z = 23 + r * sin(a);
    add("beam", 0x9a683b, x, terrain(x, z) + 0.123, z, 0.24, 0.055, 0.11, -a);
  }
  // Faceted cliffs with staggered, moss-covered shelves and a second waterfall lip.
  for (let i = -9; i <= 9; i++) {
    const x = i * 1.72,
      z = -35 - next() * 2,
      h = 15 + 3 * sin(i * 0.79) + 2 * cos(i * 1.2);
    add("log", i % 2 ? 0x365764 : 0x506875, x, h * 0.45, z, 3.8, h * 1.1, 3.35);
    for (let k = 0; k < 6; k++) {
      const xx = x + 2 * next() - 1,
        zz = z + next() * 3;
      add("leaf", k % 2 ? 0x68a338 : 0x417747, xx, h, zz, 1.84, 0.85, 1.68);
      if (k === 1) {
        add("log", 0x503932, xx, h + 1.6, zz, 0.21, 3.1, 0.2);
        add("leaf", 0x73982c, xx, h + 3, zz, 2.1, 1, 1.6);
      }
    }
  }
  for (let i = 0; i < 71; i++) {
    const x = next() * 28 - 14,
      z = -26.9 - next() * 0.8;
    if (Math.abs(x + 7) < 2.6 || Math.abs(x + 2) < 1 || Math.abs(x - 6) < 1.5) continue;
    const y = 2 + next() * 9;
    add("stone", 0x46656b, x, y, z, 1.32, 1.7, 1.11);
    add("leaf", 0x558743, x, y + 1.04, z, 1.3, 0.46, 1.12);
    add("sprig", 0x639348, x, y + 0.25, z + 0.83, 0.16, 2.34, 0.12, 0, PI);
  }
}
