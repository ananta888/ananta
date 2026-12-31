import * as T from "three";
import { random } from "../valley.js";

// Keep the western crown and lamp branches. Only the old cylinder at the
// fig's foot is redundant. Never remove by instance number or material.
export function retireTwin(scene) {
  const matches = [],
    m = new T.Matrix4(),
    p = new T.Vector3();
  for (const tree of scene.children) {
    if (!tree.isInstancedMesh || tree.name !== "Stamm") continue;
    for (let i = 0; i < tree.count; i++) {
      tree.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      if (Math.hypot(p.x + 7.5, p.z - 21.7) < 0.01) matches.push([tree, i]);
    }
  }
  if (matches.length !== 1) throw Error("Standort der Uferfeige ist nicht eindeutig");
  const [tree, index] = matches[0],
    last = tree.count - 1;
  const attrs = [tree.instanceMatrix, tree.instanceColor];
  const saved = attrs.map((a) => a.array.slice(index * a.itemSize, (index + 1) * a.itemSize));
  for (const attr of attrs) {
    const w = attr.itemSize;
    attr.array.copyWithin(index * w, last * w, (last + 1) * w);
    attr.needsUpdate = true;
  }
  tree.count = last;
  tree.computeBoundingSphere();
  return () => {
    tree.count = last + 1;
    attrs.forEach((attr, j) => {
      attr.array.set(saved[j], index * attr.itemSize);
      attr.needsUpdate = true;
    });
    tree.computeBoundingSphere();
  };
}

function sweep(data, path, radius, taper, steps, sides, phase, root = false) {
  const spline = new T.CatmullRomCurve3(path.map((q) => new T.Vector3(...q)));
  const u = new T.Vector3(1, 0, 0),
    v = new T.Vector3(),
    pt = new T.Vector3();
  const { vertices, colors, uv, indices, seams } = data;
  const n = vertices.length / 3,
    length = spline.getLength(),
    tiles = Math.max(1, Math.round(radius * 4));
  const base = new T.Color(0x865640),
    moss = new T.Color(0x8e9a43),
    tint = new T.Color();
  for (let j = 0; j <= steps; j++) {
    const t = j / steps,
      p = spline.getPointAt(t),
      axis = spline.getTangentAt(t);
    // Parallel transport keeps the grain continuous on returning branches.
    u.addScaledVector(axis, -u.dot(axis)).normalize();
    v.crossVectors(axis, u);
    const start = n + j * (sides + 1);
    seams.push([start, start + sides]);
    const scale = radius * (1 - t * taper) * (1 - 0.18 * Math.sin(t * 2.7));
    for (let i = 0; i <= sides; i++) {
      const a = (i * 2 * Math.PI) / sides;
      const flute = Math.sin(7 * a + 1.2 * Math.sin(5 * t + phase)) + 0.52 * Math.sin(13 * a - 6 * t + phase);
      const ridge = Math.cos(3 * a + phase + t * 5);
      const r = scale * (1 + 0.085 * flute + 0.08 * ridge);
      pt.copy(p)
        .addScaledVector(u, r * Math.cos(a))
        .addScaledVector(v, r * Math.sin(a));
      if (root) pt.y = p.y + 0.74 * (pt.y - p.y);
      vertices.push(pt.x, pt.y, pt.z);
      const up = T.MathUtils.smoothstep((pt.y - p.y) / r, 0.16, 0.73);
      const lichen = (0.33 + 0.27 * Math.sin(9 * t + 2 * a) + 0.14 * ridge) * (up + (root ? 0.22 : 0.06));
      tint
        .copy(base)
        .lerp(moss, Math.max(0, lichen))
        .multiplyScalar((root ? 0.73 : 0.97) + 0.17 * flute + 0.1 * ridge);
      colors.push(tint.r, tint.g, tint.b);
      uv.push((tiles * i) / sides, phase + 0.64 * t * length);
      if (!i || !j) continue;
      const k = start + i,
        prev = k - sides - 1;
      indices.push(prev - 1, prev, k, prev - 1, k, k - 1);
    }
  }
  if (root) data.tips.push([vertices.length / 3 - 1 - sides, sides]);
}

function buttresses(data, bed) {
  const first = data.vertices.length;
  const next = random(1532);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.399 + 0.17 * next(),
      sign = i % 2 ? -1 : 1;
    const reach = 1.54 + next() * 0.85;
    function at(d, h, bend = 0) {
      const x = -7.5 + d * Math.cos(a) - sign * bend * Math.sin(a);
      const z = 21.7 + d * Math.sin(a) + sign * bend * Math.cos(a);
      return [x, bed(x, z) + h, z];
    }
    const junction = at(0.91, 0.077, 0.098);
    sweep(
      data,
      [
        at(0.39, 0.89 + next() * 0.53),
        at(0.68, 0.32, 0.034),
        junction,
        at(1.17, -0.023, 0.18),
        at(reach * 0.85, -0.016, 0.12),
        at(reach, -0.07, 0.22),
      ],
      0.26 + next() * 0.067,
      0.96,
      16,
      12,
      i,
      true,
    );
    if (i % 3 !== 0)
      sweep(
        data,
        [junction, at(1.06, 0.015, -0.05), at(1.26, -0.012, -0.24), at(0.84 * reach + 0.18, -0.055, -0.32)],
        0.092,
        0.94,
        9,
        8,
        i + 0.3,
        true,
      );
  }
  // The uncollided ends fade flush with the walking surface outside the
  // existing collider. Keep relief on the buttresses inside its radius.
  for (let i = first; i < data.vertices.length; i += 3) {
    const x = data.vertices[i],
      z = data.vertices[i + 2];
    const blend = T.MathUtils.smoothstep(Math.hypot(x + 7.5, z - 21.7), 0.995, 1.17);
    const y = data.vertices[i + 1];
    data.vertices[i + 1] = y - Math.max(0, y - bed(x, z) - 0.014) * blend;
  }
}

export function fig(bed) {
  const data = { vertices: [], uv: [], colors: [], seams: [], indices: [], tips: [] };
  sweep(
    data,
    [
      [-7.5, bed(-7.5, 21.7) - 0.28, 21.7],
      [-7.44, 1.46, 21.76],
      [-7.64, 3.35, 21.76],
      [-7.05, 4.7, 21.85],
      [-5.58, 5.93, 22.07],
      [-3.4, 6.27, 22.83],
      [-1.3, 6.81, 22.21],
    ],
    0.897,
    0.965,
    52,
    48,
    3,
  );
  sweep(
    data,
    [
      [-7.6, 3.28, 21.76],
      [-7.69, 4.31, 21.6],
      [-7.46, 5.5, 21.74],
      [-7.58, 6.9, 21.7],
      [-7.49, 7.96, 21.71],
      [-8.23, 9.3, 21.4],
    ],
    0.52,
    0.88,
    24,
    24,
    1,
  );
  sweep(
    data,
    [
      [-7.56, 3.46, 21.75],
      [-7.02, 4.44, 22.62],
      [-5.86, 5.71, 23.28],
      [-4.32, 5.87, 23.78],
      [-2.81, 6.05, 24.25],
    ],
    0.38,
    0.96,
    23,
    20,
    2,
  );
  sweep(
    data,
    [
      [-5.88, 5.63, 22.14],
      [-4.42, 5.92, 21.36],
      [-2.37, 6.4, 20.86],
      [0.48, 6.16, 21.03],
    ],
    0.29,
    0.94,
    19,
    16,
    0,
  );
  buttresses(data, bed);
  const g = new T.BufferGeometry();
  for (const [key, attr, width] of [
    ["position", data.vertices, 3],
    ["color", data.colors, 3],
    ["uv", data.uv, 2],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(attr, width));
  g.setIndex(data.indices);
  g.computeVertexNormals();
  const normal = g.attributes.normal,
    p = new T.Vector3(),
    q = new T.Vector3();
  for (const [a, b] of data.seams) {
    p.fromBufferAttribute(normal, a).add(q.fromBufferAttribute(normal, b)).normalize();
    normal.setXYZ(a, p.x, p.y, p.z);
    normal.setXYZ(b, p.x, p.y, p.z);
  }
  g.userData.tips = data.tips;
  return g;
}
