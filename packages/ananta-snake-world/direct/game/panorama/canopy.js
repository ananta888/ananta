import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshLambertMaterial,
  Vector3,
} from "three";
import { random } from "../valley.js";

// Folded, tapered individual leaves on the three lamp-bearing limbs of
// the existing fig. Each spray grows from a world-space twig, never a lens.
export function canopy() {
  const xyz = [],
    rgb = [],
    idx = [],
    next = random(12944);
  function point(p, c, k) {
    xyz.push(...p.toArray());
    rgb.push(c.r * k, c.g * k, c.b * k);
  }
  function shoot(start, end, count, size) {
    const axis = end.clone().sub(start);
    const v = axis.clone().normalize();
    const side = new Vector3(0, 1, 0).cross(v).normalize();
    const up = v.clone().cross(side);
    const wood = new Color(0x71412b);
    const base = xyz.length / 3;
    for (let j = 0; j < 5; j++) {
      const a = (j * 2 * Math.PI) / 5;
      const r = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
      point(start.clone().addScaledVector(r, 0.027), wood, 0.78);
      point(end.clone().addScaledVector(r, 0.005), wood, 1.08);
      const s = base + j * 2,
        t = base + ((j + 1) % 5) * 2;
      idx.push(s, t, t + 1, s, t + 1, s + 1);
    }
    for (let j = 1; j <= count; j++) {
      const s = j % 2 ? 1 : -1;
      const color = new Color([0x4b7822, 0x93aa2b, 0x496b16, 0x9ea338, 0x799533][Math.floor(next() * 5)]);
      const foot = start.clone().lerp(end, j / count);
      const along = side
        .clone()
        .multiplyScalar(s * (0.55 + 0.47 * next()))
        .addScaledVector(v, 0.48 + next() * 0.41);
      along.y += next() * 0.4 - 0.34;
      const across = new Vector3(0, 1, 0).cross(along).normalize();
      const length = size * (0.55 + 0.55 * next());
      const id = xyz.length / 3;
      point(foot, color, 0.54);
      for (const t of [0.29, 0.63]) {
        const mid = foot.clone().addScaledVector(along, length * t);
        mid.y += length * t * (0.28 - 0.46 * t);
        for (const k of [-1, 0, 1]) {
          const p = mid.clone().addScaledVector(across, length * k * (t > 0.5 ? 0.166 : 0.202));
          p.y += length * (k === 0 ? 0.054 : k * s * 0.042);
          point(p, color, k === 0 ? 1.27 : k * s > 0 ? 0.73 : 0.97);
        }
      }
      const tip = foot.clone().addScaledVector(along, length);
      tip.y -= length * 0.22;
      point(tip, color, 1.19);
      for (const k of [0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3, 4, 7, 5, 5, 7, 6])
        idx.push(id + k);
    }
  }
  for (const [x, y, z, sign] of [
    [-7.05, 4.7, 21.85, -1],
    [-5.58, 5.93, 22.07, -1],
    [-4.32, 5.87, 23.78, 1],
    [-2.81, 6.05, 24.25, 1],
    [-3.4, 6.27, 22.83, -1],
    [-1.3, 6.81, 22.21, 1],
    [-2.37, 6.4, 20.86, -1],
  ]) {
    for (let k = 0; k < 4; k++) {
      const p = new Vector3(x, y, z),
        q = p.clone().add(new Vector3(0.37 + 0.85 * next(), 0.02 + next() * 0.59, sign * (0.29 + next())));
      shoot(p, q, 9, 0.44);
      shoot(p.clone().lerp(q, 0.57), q.clone().add(new Vector3(-0.2, 0.27, sign * 0.67)), 6, 0.26);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(xyz, 3));
  g.setAttribute("color", new Float32BufferAttribute(rgb, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  const tree = new Mesh(g, new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  tree.name = "Lampenlaub";
  return tree;
}
