import * as T from "three";
import { terrain, random, lake } from "../valley.js";
import { texture } from "./surfaces.js";
import { trail } from "./basin.js";
const { sin, cos, PI } = Math;

// A cutout spray of overlapping leaves, lit on both sides. Each crown
// consists of angled sprays on real branches, never a camera-facing disk.
function spray() {
  const n = 256,
    data = new Uint8Array(n * n * 4),
    next = random(35);
  for (let i = 0; i < 354; i++) {
    const a = next() * PI * 2,
      r = Math.sqrt(next()),
      u = 128 + 106 * r * cos(a),
      v = 128 + 98 * r * sin(a),
      angle = next() * PI,
      k = (1.34 - 0.58 * r) * (0.7 + 0.9 * next()),
      s = sin(angle),
      c = cos(angle),
      l = 0.54 + next() * 0.39 - v * 0.0006;
    for (let y = -22; y <= 22; y++)
      for (let x = -22; x <= 22; x++) {
        const f = (x * c + y * s) / (10 * k),
          g = (-x * s + y * c) / (4.1 * k);
        if (Math.abs(f) > 1 || Math.abs(g) > 1 - f * f) continue;
        const value = Math.min(255, 255 * l * (1.14 + 0.15 * g + 0.12 * Math.abs(f)));
        data.set([value, value, Math.min(255, value * 0.9), 255], 4 * (((u + x) | 0) + ((v + y) | 0) * n));
      }
  }
  const map = texture(data, n);
  return new T.MeshLambertMaterial({ map, alphaTest: 0.39, side: T.DoubleSide });
}
function blades(count, petal = false) {
  const positions = [],
    indices = [],
    colors = [],
    next = random(303);
  for (let i = 0; i < count; i++) {
    const a = i * 2.4,
      r = 0.51 + next() * 0.49,
      q = 0.43 + next() * 0.56,
      width = petal ? 0.29 : 0.135;
    const start = positions.length / 3;
    const x = cos(a),
      z = sin(a);
    for (let j = 0; j <= 4; j++) {
      const f = j / 4,
        y = petal ? 0.55 * f : q * sin(f * 1.95),
        w = width * sin(f * 2.96 + 0.04);
      for (const sign of [-1, 1]) {
        positions.push(x * r * f + z * w * sign, y + w * 0.16 * sign, z * r * f - x * w * sign);
        const l = 0.23 + 0.77 * f;
        colors.push(l, l, l);
      }
      const p = start + 2 * j;
      if (j) indices.push(p - 2, p - 1, p, p, p - 1, p + 1);
    }
  }
  const g = new T.BufferGeometry();
  for (const [name, arr] of [
    ["position", positions],
    ["color", colors],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(arr, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export function grove(b, materials) {
  const next = random(481),
    { place } = b,
    plane = new T.PlaneGeometry(1, 1),
    leaves = spray(),
    trunk = new T.CylinderGeometry(0.54, 1, 1, 8, 3),
    blade = blades(6),
    petal = blades(5, true),
    heart = new T.OctahedronGeometry(1, 0);
  const plants = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const forest = [0x86b82b, 0xbbce41, 0x45933a, 0x76a02c, 0x256334],
    autumn = [0xffb019, 0xf65918, 0xffcb32, 0xfa7a0a, 0xb63b13];
  const p = trunk.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setX(i, p.getX(i) * (1 + 0.41 * Math.max(0, -y * 2)) + 0.18 * sin(y * 5));
  }
  trunk.computeVertexNormals();
  function plant(x, y, z, r, orange, hero = false) {
    const palette = orange ? autumn : forest;
    const h = r * (hero ? 7.3 : 4.9),
      v = hero ? 0.71 : 0.33 * r;
    place(
      "Stamm",
      trunk,
      materials.bark,
      0x754529,
      x,
      y + h * 0.46,
      z,
      v,
      h * 1.09,
      v,
      next() * 4,
      0,
      hero ? 0.14 : next() * 0.19 - 0.095,
    );
    const branches = hero ? 12 : 5;
    for (let i = 0; i < branches; i++) {
      const a = i * 2.4 + (x + z) * 0.34,
        d = (hero ? 3.2 : 1.75) * r * (0.5 + next() * 0.59),
        f = h * (0.41 + next() * 0.32),
        dx = sin(a) * d,
        dz = cos(a) * d,
        dy = (0.35 + next() * 0.2) * h;
      const bx = x + dx,
        by = y + f + dy + (hero ? 1.12 : 0),
        bz = z + dz;
      place(
        "Ast",
        trunk,
        materials.bark,
        0x6a3f26,
        x + dx * 0.5,
        y + f + 0.5 * dy,
        z + dz * 0.5,
        v * 0.48,
        Math.hypot(d, dy) * 1.13,
        v * 0.49,
        a,
        Math.atan2(d, dy),
      );
      const radius = (hero ? 2.45 : 2.87) * r;
      for (let k = 0; k < (hero ? 22 : 7); k++) {
        const t = k * 2.3999,
          rr = next() * 0.38 * radius,
          cy = by + (next() - 0.46) * radius * 0.56;
        const color = palette[cy > by + 0.25 ? i % 2 : 2 + (k % 3)];
        place(
          "Blätter",
          plane,
          leaves,
          color,
          bx + rr * cos(t),
          cy,
          bz + rr * sin(t),
          radius * 1.31,
          radius * (0.66 + next() * 0.37),
          1,
          t,
          -0.2 - next() * 1.3,
          cos(t) * 0.43,
        );
      }
    }
  }
  for (const s of [-1, 1]) plant(7.5 * s, terrain(7.5 * s, 21.7), 21.7, 1.3, s === 1, true);
  // Low bough over the hanging lamps with a sunlit line of new leaves.
  place("Ast", trunk, materials.bark, 0x71442b, -5.51, 6.99, 22.17, 0.429, 5.63, 0.414, 1.38, 1.17);
  for (let i = 0; i < 32; i++) {
    const k = i / 32,
      x = -7.19 + 5.23 * k,
      y = 6.93 + k * 0.86 + 0.32 * cos(i);
    place(
      "Blätter",
      plane,
      leaves,
      forest[i % 5],
      x,
      y,
      21.8 + 0.72 * sin(i),
      2.1,
      1.28,
      1,
      i,
      0.4 + 0.4 * sin(i),
    );
  }
  // Dense ground cover by the trail and on the water's edge.
  for (let i = 0; i < 2730; i++) {
    const x = (next() - 0.5) * (i < 1280 ? 30 : 87),
      z = i < 1280 ? 16 + next() * 13 : next() * 79 - 39,
      d = trail(x, z);
    if (d < 1.53 || lake(x, z) < 0.99 || (z < -18 && x < -19) || (Math.abs(x) < 5.92 && z > 19.65 && z < 23))
      continue;
    const y = terrain(x, z),
      r = 0.19 + next() * 0.43;
    place(
      "Farn",
      blade,
      plants,
      forest[i % 5],
      x,
      y - 0.04,
      z,
      r,
      r * (0.66 + next() * 0.47),
      r,
      i,
      0,
      0,
      i % 3 === 0,
    );
    if (next() > 0.39) continue;
    for (let j = 0; j < 2; j++) {
      const u = x + 0.3 * cos(j * 2.4),
        v = z + 0.3 * sin(j * 2.4),
        h = y + 0.64 * r + next() * 0.16,
        k = 0.076 + next() * 0.085;
      place(
        "Blüte",
        petal,
        plants,
        [0xff9ec6, 0xffaf12, 0xffeff1, 0xae79ff, 0xff5e53][i % 5],
        u,
        h,
        v,
        k,
        k,
        k,
        j,
        0.45,
        0,
        j > 0,
      );
      place("Pollen", heart, materials.fire, 0xffcf61, u, h + 0.019, v, 0.031, 0.034, 0.031, j, 0, 0, j > 0);
    }
  }
  for (let i = 0; i < 114; i++) {
    const a = next() * PI * 2,
      d = 0.67 + next() * 0.24,
      x = 18 * cos(a) * d,
      z = 19 * sin(a) * d;
    if (Math.abs(x) < 2.1) continue;
    place("Seerose", pad, materials.leaf, i % 3 ? 0x74b642 : 0x478652, x, 0.034, z, 0.44, 0.03, 0.43, a);
    if (i % 3 === 1)
      for (let k = 0; k < 2; k++)
        place(
          "Lotus",
          petal,
          plants,
          k ? 0xffefeb : 0xff899d,
          x,
          0.062 + k * 0.041,
          z,
          0.31 - 0.1 * k,
          0.29,
          0.29 - 0.075 * k,
          a + k,
        );
  }
  return plant;
}
const pad = new T.CylinderGeometry(1, 1, 1, 20, 1, false, 0.24, PI * 1.87);
