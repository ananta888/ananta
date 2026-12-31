import * as T from "three";
import { random, terrain } from "../../valley.js";

// One sweep mesh for the fissured trunk, exposed roots and irregular forks.
// Its foot stays in the existing tree collider. The forks start above head height.
const axis = new T.Vector3(0, 0, 1);
function limb(buffers, path, radius, taper, steps, sides, phase) {
  const spline = new T.CatmullRomCurve3(path.map((v) => new T.Vector3(...v)));
  const { xyz, rgb, indices, uv } = buffers,
    offset = xyz.length / 3;
  const u = new T.Vector3(),
    v = new T.Vector3(),
    q = new T.Vector3();
  for (let j = 0; j <= steps; j++) {
    const t = j / steps,
      p = spline.getPoint(t),
      d = spline.getTangent(t);
    u.crossVectors(d, Math.abs(d.z) > 0.96 ? new T.Vector3(1, 0, 0) : axis).normalize();
    v.crossVectors(d, u);
    for (let k = 0; k <= sides; k++) {
      const a = (2 * Math.PI * k) / sides;
      const crease =
        Math.cos(11 * a + 2.6 * t + 0.43 * Math.sin(10 * t + phase)) + 0.48 * Math.cos(21 * a - 7 * t);
      const r = radius * (1 - t * taper) * (1 + 0.067 * crease + 0.049 * Math.sin(3 * a + phase + t * 9));
      q.copy(p)
        .addScaledVector(u, r * Math.sin(a))
        .addScaledVector(v, r * Math.cos(a));
      xyz.push(...q.toArray());
      const tone = 0.79 + 0.29 * crease + 0.13 * Math.cos(5 * a + 2 * t);
      const moss =
        T.MathUtils.smoothstep(q.y - p.y, 0.47 * r, 0.88 * r) * (0.5 + 0.41 * Math.sin(12 * t + a));
      const tint = new T.Color(0x714029).lerp(new T.Color(0x88a428), moss);
      rgb.push(...tint.multiplyScalar(tone).toArray());
      uv.push((3 * k) / sides, 1.9 * t);
      if (!j || !k) continue;
      const id = offset + j * (sides + 1) + k,
        prev = id - sides - 1;
      indices.push(prev - 1, id - 1, id, prev - 1, id, prev);
    }
  }
}
function crown(scene, grain) {
  const data = { xyz: [], rgb: [], indices: [], uv: [] };
  const y = terrain(-7.5, 21.7);
  limb(
    data,
    [
      [-7.5, y - 0.23, 21.7],
      [-7.44, 1.46, 21.76],
      [-7.64, 3.35, 21.76],
      [-7.05, 4.7, 21.85],
      [-5.58, 5.93, 22.07],
      [-3.4, 6.27, 22.83],
      [-1.3, 6.81, 22.21],
    ],
    0.921,
    0.94,
    43,
    48,
    3,
  );
  limb(
    data,
    [
      [-7.43, 3.45, 21.75],
      [-7.02, 4.44, 22.62],
      [-5.86, 5.71, 23.28],
      [-4.32, 5.87, 23.78],
      [-2.81, 6.05, 24.25],
    ],
    0.38,
    0.93,
    21,
    19,
    2,
  );
  limb(
    data,
    [
      [-5.88, 5.63, 22.14],
      [-4.42, 5.92, 21.36],
      [-2.37, 6.4, 20.86],
      [0.48, 6.16, 21.03],
    ],
    0.29,
    0.94,
    21,
    17,
    0,
  );
  for (let j = 0; j < 7; j++) {
    const a = j * 2.399,
      dx = Math.sin(a),
      dz = Math.cos(a);
    limb(
      data,
      [
        [-7.5 + 0.37 * dx, 1.7, 21.7 + 0.35 * dz],
        [-7.5 + 0.78 * dx, 0.83, 21.7 + 0.78 * dz],
        [-7.5 + 1.18 * dx, 0.64, 21.7 + 1.18 * dz],
        [-7.5 + 1.5 * dx, 0.44, 21.7 + 1.5 * dz],
      ],
      0.28,
      0.94,
      9,
      10,
      j,
    );
  }
  const mesh = new T.BufferGeometry();
  for (const [key, attr, n] of [
    ["position", data.xyz, 3],
    ["color", data.rgb, 3],
    ["uv", data.uv, 2],
  ])
    mesh.setAttribute(key, new T.Float32BufferAttribute(attr, n));
  mesh.setIndex(data.indices);
  mesh.computeVertexNormals();
  const trunk = new T.Mesh(
    mesh,
    new T.MeshLambertMaterial({ map: grain, vertexColors: true, side: T.DoubleSide }),
  );
  trunk.name = "Uferfeige";
  trunk.castShadow = trunk.receiveShadow = true;
  scene.add(trunk);
}
function leaves() {
  const g = new T.BufferGeometry(),
    pts = [],
    idx = [],
    color = [];
  for (let j = 0; j <= 6; j++) {
    const f = j / 6,
      b = 0.225 * Math.sin(Math.PI * f) ** 0.74;
    for (let k = -1; k <= 1; k++) {
      pts.push(k * b, 0.17 * Math.sin(f * 3.1) - Math.abs(k) * b * 0.39 - 0.315 * f * f, f);
      const l = (k === 0 ? 1.13 : k > 0 ? 0.77 : 0.56) * (0.52 + 0.55 * f);
      color.push(l, l, l * 0.85);
    }
    if (j) for (const i of [3 * j, 3 * j + 1]) idx.push(i - 3, i, i + 1, i - 3, i + 1, i - 2);
  }
  g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export function bough(scene, grain) {
  crown(scene, grain);
  const next = random(506),
    pivot = new T.Object3D(),
    list = [];
  const greens = [0xb2c82f, 0x679323, 0x2d7925, 0xe3c43b, 0x75972c];
  function fan(x, y, z, scale, pitch, colors) {
    for (let j = 0; j < 8; j++) {
      const blade = scale * (0.52 + 0.58 * next());
      pivot.position.set(x, y, z);
      pivot.rotation.set(pitch + next() * 0.59, j * 2.4 + next() * 0.4, (next() - 0.5) * 1.31, "YXZ");
      pivot.scale.setScalar(blade);
      pivot.updateMatrix();
      list.push([pivot.matrix.clone(), new T.Color(colors[Math.floor(next() * colors.length)])]);
    }
  }
  for (let j = 0; j < 81; j++) {
    const t = next(),
      z = 21.24 + next() * 2.9;
    fan(
      -7.39 + t * 6.6,
      5.69 + 0.66 * t + 0.53 * (next() - 0.5) - 0.19 * (z - 22),
      z,
      0.35 + 0.44 * next(),
      -0.05,
      greens,
    );
  }
  for (let i = 0; i < 57; i++) {
    const a = next() * Math.PI * 2,
      r = 1.1 + next() * 1.71;
    const x = -7.55 + Math.sin(a) * r,
      z = 21.8 + Math.cos(a) * r;
    if (x > -6.73 && z < 22.6) continue;
    const y = terrain(x, z),
      s = 0.34 + next() * 0.49;
    fan(x, y - 0.05, z, s, -1.16, greens);
    if (i % 2) fan(x, y + s * 0.49, z, s * 0.36, -0.56, [0xa652eb, 0xe29cff, 0xe966b6]);
  }
  for (let i = 0; i < 89; i++) {
    const side = i % 2 ? -1 : 1;
    const x = side * (1.95 + next() * 5.31),
      z = 23.94 + next() * 1.51;
    const y = terrain(x, z);
    if (Math.hypot(x + 5, z - 23) < 1.86 || Math.abs(x) < 2.1) continue;
    const s = 0.38 + next() * 0.56;
    fan(x, y - 0.07, z, s, -1.15, greens);
    if (i % 3 === 0)
      fan(x, y + s * 0.42, z, s * 0.36, -0.48, i % 4 ? [0x8e51d9, 0xc378ff, 0xd78dfa] : [0xffc526, 0xff8938]);
  }
  const plant = new T.InstancedMesh(
    leaves(),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    list.length,
  );
  plant.name = "Blattfächer";
  list.forEach(([m, c], i) => {
    plant.setMatrixAt(i, m);
    plant.setColorAt(i, c);
  });
  plant.castShadow = plant.receiveShadow = true;
  scene.add(plant);
  const center = new T.Vector3(-3, 4, 22);
  return (camera, low) => {
    plant.count = low ? Math.floor(list.length * 0.67) : list.length;
    plant.visible = camera.position.distanceToSquared(center) < (low ? 21 : 34) ** 2;
  };
}
