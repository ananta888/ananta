import * as T from "three";
import { random } from "../valley.js";

// A wind-pruned upper treeline. All forks share a single opaque batch.
// Bent leaf sprays attach to the tips, not to the camera. They reuse
// the valley's alpha-tested foliage atlas without taking ownership of it.
function batch() {
  const points = [],
    indices = [],
    colors = [],
    uv = [];
  return {
    add(p, c, u = 0, v = 0) {
      const id = points.length / 3;
      points.push(p.x, p.y, p.z);
      colors.push(c.r, c.g, c.b);
      uv.push(u, v);
      return id;
    },
    quad(a, b, c, d) {
      indices.push(a, b, c, a, c, d);
    },
    finish(name, material) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      if (material.map) g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.setIndex(indices);
      g.computeVertexNormals();
      const obj = new T.Mesh(g, material);
      obj.name = name;
      return obj;
    },
  };
}
const v = (x, y, z) => new T.Vector3(x, y, z);
function fork(bark, base, tip, width) {
  const axis = tip.clone().sub(base).normalize();
  const u = v(0, 0, 1).cross(axis).normalize(),
    w = axis.clone().cross(u);
  const brown = new T.Color(0x564028);
  const end = new T.Color(0x78623c);
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5;
    const offset = u
      .clone()
      .multiplyScalar(width * Math.cos(a))
      .addScaledVector(w, width * Math.sin(a));
    const foot = bark.add(base.clone().add(offset), brown);
    bark.add(tip.clone().addScaledVector(offset, 0.42), end);
    const left = foot - 2 * i + ((i + 1) % 5) * 2;
    bark.quad(foot, left, left + 1, foot + 1);
  }
}
function spray(leaves, origin, span, angle, lean, color) {
  const across = v(Math.cos(angle), 0, Math.sin(angle)),
    dir = v(-across.z, 0, across.x);
  const shade = color.clone().multiplyScalar(0.47),
    sun = color.clone().multiplyScalar(1.26);
  for (let j = 0; j <= 2; j++) {
    const t = j / 2;
    for (let i = 0; i <= 2; i++) {
      const u = i / 2,
        offset = u - 0.5;
      const p = origin
        .clone()
        .addScaledVector(across, offset * span)
        .addScaledVector(dir, (t - 0.48) * span * 0.63);
      p.y += span * (lean * (t - 0.5) - 0.55 * offset * offset + 0.11 * Math.sin(3.14 * t));
      const k = leaves.add(p, shade.clone().lerp(sun, t), u, t);
      if (i && j) leaves.quad(k - 4, k - 1, k, k - 3);
    }
  }
}

export function windbreak(roots, map) {
  const next = random(10371),
    bark = batch(),
    leaves = batch();
  const palette = [0x4c8832, 0x80952b, 0x356f42, 0x9ca941, 0x62913a, 0x56834a];
  for (const [x, y, z, s] of roots) {
    const tall = s > 2;
    // Keep exposed ledges and open spaces between the taller windbreaks.
    if (!tall && next() < 0.39) continue;
    const tone = new T.Color(palette[Math.floor(next() * palette.length)]);
    const base = v(x, y - 0.22, z);
    const size = s * (0.68 + 0.54 * next()),
      wind = next() * 0.54 + 0.12;
    const knee = base.clone().add(v(size * wind * 0.55, size * (tall ? 0.72 : 0.36), 0.07 * size));
    const peak = knee.clone().add(v(-size * 0.13, size * (tall ? 0.57 : 0.25), -0.16 * size));
    fork(bark, base, knee, 0.083 * size);
    fork(bark, knee, peak, 0.058 * size);
    const count = tall ? 7 : 4;
    for (let j = 0; j < count; j++) {
      const a = next() * 0.56 + j * 2.39996,
        u = j / count;
      const branch = knee.clone().lerp(peak, u);
      const reach = (0.46 + next() * 0.48) * (1 - 0.56 * u) * size;
      const tip = branch
        .clone()
        .add(v(reach * (Math.sin(a) + wind), size * (0.07 + 0.23 * next()), reach * Math.cos(a) * 0.67));
      fork(bark, branch, tip, 0.037 * size);
      const color = tone.clone().lerp(new T.Color(0xb7af46), 0.37 * u);
      for (let k = 0; k < (tall ? 5 : 3); k++) {
        const theta = k * 2.399 + next() * 0.68;
        const loc = tip
          .clone()
          .add(
            v(0.18 * size * Math.cos(theta), size * (next() - 0.46) * 0.26, 0.15 * size * Math.sin(theta)),
          );
        spray(leaves, loc, size * (0.71 + 0.52 * next()), theta, 0.36 + 0.89 * next(), color);
      }
    }
  }
  return [
    bark.finish("Windäste", new T.MeshLambertMaterial({ vertexColors: true })),
    leaves.finish(
      "Hanglaub",
      new T.MeshLambertMaterial({ map, alphaTest: 0.33, vertexColors: true, side: T.DoubleSide }),
    ),
  ];
}
