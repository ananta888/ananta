import * as T from "three";
const { sin, cos, PI, pow, exp, sqrt } = Math;
const V = T.Vector3,
  tau = 2 * PI;
export function mesh(parent, name, geometry, color, roughness = 0.42, metalness = 0.025) {
  const material = new T.MeshStandardMaterial({ color, roughness, metalness, side: T.DoubleSide });
  const obj = new T.Mesh(geometry, material);
  obj.name = name;
  parent.add(obj);
  return obj;
}
export function oval(parent, name, p, size, color, rough = 0.39, metal = 0.025) {
  const m = mesh(parent, name, new T.SphereGeometry(1, 32, 22), color, rough, metal);
  m.position.set(...p);
  m.scale.set(...size);
  return m;
}
export function grid(nx, ny, fn) {
  const g = new T.BufferGeometry(),
    verts = [],
    uv = [],
    indices = [];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const u = i / nx,
        v = j / ny;
      verts.push(...fn(u, v));
      uv.push(u, v);
      const a = j * (nx + 1) + i;
      if (i && j) indices.push(a - nx - 2, a - nx - 1, a, a - nx - 2, a, a - 1);
    }
  g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
export function sweep(parent, name, controls, width, color, rough = 0.35, metal = 0.07) {
  const path = new T.CatmullRomCurve3(controls.map((v) => new V(...v)));
  return mesh(parent, name, new T.TubeGeometry(path, 36, width, 10, false), color, rough, metal);
}
export function shapes(obj, targets) {
  const g = obj.geometry;
  g.morphTargetsRelative = true;
  g.morphAttributes.position = Object.entries(targets).map(([name, target]) => {
    const a = target.attributes.position.clone(),
      base = g.attributes.position;
    for (let j = 0; j < a.array.length; j++) a.array[j] -= base.array[j];
    a.name = name;
    return a;
  });
  obj.updateMorphTargets();
}

const blue = 0x143fa5,
  ink = 0x070b2a,
  gold = 0xffbd36,
  sun = 0xffdc64,
  cyan = 0x02eaff;
export function eye(head, side) {
  const suffix = side < 0 ? "L" : "R";
  const orbit = new T.Group();
  orbit.name = "Orbit" + suffix;
  head.add(orbit);
  orbit.position.set(side * 0.435, 0.057, 0.464);
  orbit.rotation.set(-0.024, side * 0.37, -side * 0.09);
  oval(orbit, "Socket" + suffix, [0, 0, -0.045], [0.29, 0.336, 0.19], 0x143685, 0.43);
  const ball = oval(orbit, "Eye" + suffix, [0, 0, 0], [0.255, 0.295, 0.171], ink, 0.22);
  ball.material.metalness = 0.08;
  const iris = new T.Group();
  iris.name = "Gaze" + suffix;
  orbit.add(iris);
  const disk = grid(96, 18, (u, v) => {
    const a = u * tau,
      r = 0.53 + 0.47 * Math.min(1, (v * 18) / 16);
    return [
      0.219 * r * sin(a),
      0.247 * r * cos(a) - 0.009,
      0.193 - 0.076 * r * r - 0.095 * Math.max(0, v * 9 - 8),
    ];
  });
  const pigment = [];
  for (let j = 0; j <= 18; j++)
    for (let i = 0; i <= 96; i++) {
      const y = cos((i * tau) / 96),
        r = j / 16;
      const c = new T.Color(0x003374).lerp(
        new T.Color(cyan),
        (0.56 - 0.42 * y) * (0.77 + 0.21 * sin(i * 3.1)) * (1 - 0.5 * r),
      );
      if (j > 16) c.set(ink);
      pigment.push(c.r, c.g, c.b);
    }
  disk.setAttribute("color", new T.Float32BufferAttribute(pigment, 3));
  const ring = mesh(iris, "Iris" + suffix, disk, 0xffffff, 0.2);
  ring.material.vertexColors = true;
  oval(iris, "Pupil" + suffix, [0, -0.008, 0.141], [0.15, 0.202, 0.061], 0x01031a, 0.125, 0.09);
  for (const [j, [x, y, r]] of [
    [-0.065, 0.094, 0.048],
    [0.064, -0.09, 0.019],
    [-0.103, 0.04, 0.012],
  ].entries()) {
    const sparkle = oval(iris, "Glint" + suffix + j, [x, y, 0.182], [r, r * 0.86, r * 0.36], 0xf2fcff, 0.1);
    sparkle.material.emissive.set(0xd0f6ff);
  }
  // Upper and lower lids sweep ON the convex cornea. Eyeballs stay round.
  for (const sign of [-1, 1]) {
    const lid = (closed) =>
      grid(40, 12, (u, v) => {
        const a = (u - 0.5) * PI,
          b = sign * (v * 1.6 + (1 - v) * (1 - closed) * (sign > 0 ? 1.12 : 1.24));
        return [0.271 * sin(a), 0.323 * cos(a) * sin(b), 0.247 * cos(a) * cos(b)];
      });
    const part = mesh(orbit, (sign > 0 ? "Upper" : "Lower") + suffix, lid(0), 0x133990);
    shapes(part, { Blink: lid(1) });
  }
  sweep(
    orbit,
    "Brow" + suffix,
    [
      [-0.2 * side, 0.271, -0.03],
      [-0.05 * side, 0.342, -0.026],
      [0.105 * side, 0.34, -0.153],
      [0.195 * side, 0.29, -0.185],
    ],
    0.023,
    gold,
    0.27,
    0.54,
  );
}

export function muzzle(head) {
  // Join the lip back to the cheek so the open jaw also reads in profile.
  const lip = grid(60, 14, (u, v) => {
    const x = 2 * u - 1,
      w = 1 - x * x;
    return [0.51 * x, -0.193 - 0.138 * w + 0.16 * v, 0.497 + 0.261 * w + 0.018 * sin(PI * v) - 0.2 * v * v];
  });
  mesh(head, "Lip", lip, blue);
  // Curved mouth line and jaw share a hinge at each corner.
  const shape = (open, wide, round, inside) =>
    grid(60, 14, (u, v) => {
      const x = 2 * u - 1,
        w = Math.max(0, 1 - x * x),
        curve = sqrt(w);
      const seam = -0.193 - 0.138 * w;
      const gap = curve * (0.019 + 0.127 * open + 0.05 * round);
      const y = inside ? seam - v * gap : seam - gap - 0.141 * curve * sin(v * 2.85) + 0.11 * v ** 4;
      const z =
        0.497 +
        0.261 * w +
        (inside ? 0.012 * sin(PI * v) : 0.006 + 0.022 * sin(v * PI * 2) - 0.398 * v * v) * curve;
      return [0.51 * x * (1 + 0.1 * wide - 0.13 * round), y, z + round * 0.039 * curve];
    });
  for (const inside of [true, false]) {
    const form = (a, b, c) => shape(a, b, c, inside);
    const surface = mesh(
      head,
      inside ? "Mouth" : "Jaw",
      form(0, 0, 0),
      inside ? 0x3f0e2b : gold,
      inside ? 0.72 : 0.39,
    );
    shapes(surface, { Open: form(1, 0, 0), Wide: form(0, 1, 0), Round: form(0, 0, 1) });
  }
  for (const side of [-1, 1]) {
    const nostril = oval(
      head,
      "Nose" + (side < 0 ? "L" : "R"),
      [side * 0.142, -0.175, 0.777],
      [0.043, 0.025, 0.014],
      0x070c2d,
    );
    nostril.rotation.z = side * 0.37;
  }
}

function hood(root) {
  const collar = new T.Group();
  collar.name = "Mantle";
  root.add(collar);
  const outline = [
    [0.375, -1.47],
    [0.465, -1.16],
    [0.73, -0.84],
    [1.04, -0.53],
    [1.2, -0.18],
    [1.13, 0.14],
    [0.94, 0.37],
    [0.61, 0.565],
    [0.3, 0.671],
    [0, 0.7],
  ];
  const path = new T.CatmullRomCurve3(outline.map(([x, y]) => new V(x, y, 0)));
  const span = (v) => path.getPoint(v);
  const shell = grid(96, 55, (u, v) => {
    const { x, y } = span(v);
    return [x * sin(tau * u), y, -0.49 + 0.15 * cos(tau * u) * sin(v * PI * 0.88) - 0.05 * x];
  });
  mesh(collar, "Hood", shell, 0x102e85);
  for (const k of [-1, 1]) {
    const label = k < 0 ? "L" : "R";
    const rim = Array.from({ length: 24 }, (_, j) => {
      const { x, y } = span(0.065 + (j / 24) * 0.84);
      return [k * x * 0.947, y, -0.492 - 0.04 * x + 0.084];
    });
    sweep(collar, "Piping" + label, rim, 0.021, gold, 0.27, 0.57);
    for (let j = 0; j < 4; j++) {
      const x = 0.9 - j * 0.13;
      oval(
        collar,
        "Jewel" + label + j,
        [k * x, -0.285 - j * 0.165, -0.405],
        [0.06, 0.06, 0.053],
        cyan,
        0.2,
        0.26,
      );
    }
  }
}
export function sculpt(root) {
  hood(root);
  const head = new T.Group();
  head.name = "Head";
  root.add(head);
  // One continuous cheek, cranium and projected muzzle. Density follows
  // curvature instead of overlapping ellipsoids for the principal surface.
  const surface = grid(112, 72, (u, v) => {
    const a = (u - 0.5) * tau,
      b = (v - 0.5) * PI;
    const cheek = cos(b),
      y = 0.61 * sin(b) + 0.03,
      x = 0.795 * sin(a) * cheek,
      z = 0.65 * cos(a) * cheek;
    const front = pow(Math.max(0, cos(a)), 3),
      nose = 0.198 * exp(-(((y + 0.175) / 0.213) ** 2)) * front;
    const socket =
      0.051 * exp(-(((Math.abs(x) - 0.447) / 0.19) ** 2 + ((y - 0.045) / 0.23) ** 2)) * Math.max(0, cos(a));
    return [x * (1 + 0.04 * sin(b)), y, z + nose - socket];
  });
  mesh(head, "Cranium", surface, blue);
  for (const side of [-1, 1]) eye(head, side);
  muzzle(head);
  const star = new T.Group();
  star.name = "Star";
  star.position.set(0, 0.47, 0.451);
  star.rotation.x = -0.71;
  head.add(star);
  for (let i = 0; i < 4; i++) {
    const ray = mesh(star, "Ray" + i, new T.OctahedronGeometry(1), sun, 0.23, 0.55);
    ray.rotation.z = (i * PI) / 4;
    ray.scale.set(0.031, i % 2 ? 0.113 : 0.195, 0.034);
  }
  oval(star, "Cabochon", [0, 0, 0.03], [0.048, 0.057, 0.032], cyan, 0.2, 0.3);
  return head;
}
