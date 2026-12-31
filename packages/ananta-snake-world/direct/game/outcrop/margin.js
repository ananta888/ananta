import {
  BufferGeometry,
  Float32BufferAttribute,
  Matrix4,
  Vector3,
  Mesh,
  Color,
  DoubleSide,
  MeshLambertMaterial,
} from "three";
import { gridOf } from "../floodplain/basin.js";
import { bedAt } from "../floodplain/reeds.js";
import { random, lake } from "../valley.js";

// Project the buried part of each bank stone onto the existing triangulated
// bed. The contact tint is local, with the longer lobe away from the sky key.
function shelter(grid, p, weights, center, r) {
  const u = (center.x - grid.x) / grid.dx,
    v = (center.z - grid.z) / grid.dz;
  const span = 1.6 * r + 0.25;
  const w = Math.ceil(span / grid.dx) + 1;
  for (let i = Math.floor(v) - w; i <= Math.ceil(v) + w; i++)
    for (let j = Math.floor(u) - w; j <= Math.ceil(u) + w; j++) {
      const n = i * grid.side + j;
      const x = p.getX(n) - center.x,
        z = p.getZ(n) - center.z;
      const d = ((x - 0.21 * r) ** 2 + (z + 0.075 * r) ** 2) / span ** 2;
      if (d < 1) weights[n] = Math.max(weights[n], (1 - d) ** 2);
    }
}

// Asymmetric, cupped leaves with a raised vein. Unlike the rushes, these
// grow sideways into small rosettes at the damp toes of bank boulders.
function rosette(patch, root, r, next) {
  const { pos, rgb, idx } = patch;
  const h = (0.082 + 0.14 * next()) * (0.68 + 0.46 * r);
  const base = new Color(0x193d2d),
    tip = new Color(next() < 0.18 ? 0xe2bc47 : 0x9ec348);
  for (let k = 0; k < 6; k++) {
    const a = 2.4 * k + next() * 0.59;
    const dx = Math.cos(a),
      dz = Math.sin(a);
    const reach = h * (0.62 + next() * 0.92),
      rise = h * (0.65 + next() * 0.8);
    const scale = next() * 0.16 + 0.17;
    const i = pos.length / 3;
    for (const t of [0, 0.38, 0.72, 1]) {
      const arch = t * (1.46 - 0.61 * t);
      const width = h * scale * Math.sin(t * Math.PI) ** 0.72;
      const along = reach * t;
      for (const s of t === 0 || t === 1 ? [0] : [-1, 0, 1]) {
        const edge = s * width + 0.091 * h * t * t;
        pos.push(
          root.x + dx * along - dz * edge,
          root.y - 0.018 + rise * arch - Math.abs(s) * width * 0.36,
          root.z + dz * along + dx * edge,
        );
        const c = base
          .clone()
          .lerp(tip, t * t * 0.92)
          .multiplyScalar(s === 0 ? 1.13 : 0.77);
        rgb.push(c.r, c.g, c.b);
      }
    }
    for (const a of [1, 2])
      idx.push(
        i,
        i + a,
        i + a + 1,
        i + a,
        i + a + 3,
        i + a + 1,
        i + a + 1,
        i + a + 3,
        i + a + 4,
        i + a + 3,
        i + 7,
        i + a + 4,
      );
  }
}

export function margin(ground, groups) {
  const grid = gridOf(ground),
    { position: p, color } = ground.attributes;
  const weights = new Float32Array(p.count),
    next = random(9001);
  const patch = { pos: [], rgb: [], idx: [] };
  const m = new Matrix4(),
    center = new Vector3(),
    root = new Vector3();
  for (const group of groups)
    for (let i = 0; i < group.count; i++) {
      group.getMatrixAt(i, m);
      center.setFromMatrixPosition(m);
      const ratio = lake(center.x, center.z);
      if (ratio < 0.78 || ratio > 1.24 || Math.abs(center.x) < 4.4 || Math.abs(center.z) > 16) continue;
      const r = Math.hypot(m.elements[0], m.elements[2]);
      const groundY = bedAt(p, grid, center.x, center.z);
      if (Math.abs(groundY - center.y) > r * 1.1) continue;
      shelter(grid, p, weights, center, r);
      if (r < 0.28) continue;
      const start = next() * 6;
      for (let j = 0; j < 4; j++) {
        const a = start + j * 0.61,
          d = r * (0.91 + 0.25 * next());
        const x = center.x + d * Math.cos(a),
          z = center.z + d * Math.sin(a);
        const y = bedAt(p, grid, x, z);
        if (y < -0.04 || y > 0.78 || Math.abs(z) > 16 || Math.abs(x) < 4.4) continue;
        rosette(patch, root.set(x, y, z), r, next);
      }
    }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(patch.pos, 3));
  geo.setAttribute("color", new Float32BufferAttribute(patch.rgb, 3));
  geo.setIndex(patch.idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const plant = new Mesh(geo, new MeshLambertMaterial({ side: DoubleSide, vertexColors: true }));
  plant.name = "Uferrosetten";
  const old = color.array.slice();
  for (let i = 0; i < p.count; i++) {
    const shadow = weights[i];
    if (!shadow) continue;
    const wet = 1 - Math.min(1, Math.abs(p.getY(i)) / 0.4);
    color.setXYZ(
      i,
      color.getX(i) * (1 - shadow * (0.42 + 0.2 * wet)),
      color.getY(i) * (1 - shadow * 0.38),
      color.getZ(i) * (1 - shadow * 0.24),
    );
  }
  color.needsUpdate = true;
  return {
    plant,
    restore() {
      color.array.set(old);
      color.needsUpdate = true;
    },
  };
}
