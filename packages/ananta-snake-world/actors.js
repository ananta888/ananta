import * as T from "three";
const { sin, cos, PI } = Math,
  tau = 2 * PI,
  V = T.Vector3;
export const palette = {
  Ananta: [0x17418e, 0x39e2ff, 0xffcf88],
  Luna: [0xd3a5ed, 0xe596ff, 0xffdeee],
  Infinity: [0x6da02e, 0xd1e23c, 0xffdd94],
};

function primitives(scene) {
  function group(parent = scene) {
    const g = new T.Group();
    parent.add(g);
    return g;
  }
  const sphere = new T.SphereGeometry(1, 18, 12),
    materials = new Map();
  function mat(color) {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({ color, roughness: 0.31, metalness: 0.18, fog: false }),
      );
    return materials.get(color);
  }
  function mesh(parent, geo, color, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geo, typeof color === "number" ? mat(color) : color);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function oval(parent, c, x, y, z, w, h, d) {
    const m = mesh(parent, sphere, c, x, y, z);
    m.scale.set(w, h, d);
    return m;
  }

  return { group, mesh, oval };
}

export function createActor(role, scene) {
  const { group, mesh, oval } = primitives(scene);
  const snake = group(),
    head = group(snake);
  const luna = role === "Luna",
    ivy = role === "Infinity";
  const [skin, irid, belly] = palette[role];
  const dark = 0x030f25,
    white = new T.MeshBasicMaterial({ color: 0xffffff });
  const eyes = [],
    jaw = oval(head, belly, 0, -0.252, 0.31, 0.456, 0.185, 0.326);
  oval(head, skin, 0, 0.08, 0, 0.755, 0.58, 0.57);
  oval(head, skin, 0, -0.115, 0.3, 0.509, 0.25, 0.386);
  const tongue = group(head);
  tongue.position.set(0, -0.26, 0.62);
  oval(tongue, 0xff557c, 0, 0, 0.22, 0.035, 0.02, 0.28);
  for (const side of [-1, 1]) {
    oval(tongue, 0xff557c, side * 0.055, 0, 0.56, 0.022, 0.015, 0.15).rotation.y = side * 0.39;
    const eye = group(head);
    eyes.push(eye);
    eye.position.set(side * 0.36, 0.066, 0.433);
    eye.rotation.y = side * 0.33;
    oval(eye, dark, 0, 0, 0, 0.25, 0.29, 0.145);
    oval(eye, ivy ? 0xe59635 : irid, 0, -0.015, 0.046, 0.221, 0.244, 0.134);
    oval(eye, 0x021024, 0, 0.015, 0.097, 0.149, 0.222, 0.111);
    oval(eye, white, -0.056, 0.107, 0.194, 0.054, 0.052, 0.025);
    oval(eye, white, 0.049, -0.08, 0.195, 0.024, 0.024, 0.015);
    if (luna) {
      eye.rotation.z = side * 0.19;
      eye.scale.x = 1.1;
      for (let j = 0; j < 4; j++)
        oval(
          eye,
          0x280f43,
          side * (0.14 + j * 0.034),
          0.22 - j * 0.04,
          0.025,
          0.018,
          0.142,
          0.017,
        ).rotation.z = -side * (0.28 + j * 0.21);
      oval(head, 0xff91b7, side * 0.466, -0.114, 0.446, 0.113, 0.048, 0.045);
    }
    oval(head, dark, side * 0.122, -0.096, 0.678, 0.038, 0.023, 0.02);
    if (ivy)
      for (let k = 0; k < 3; k++) {
        oval(
          head,
          irid,
          side * (0.07 + k * 0.07),
          0.36 + k * 0.06,
          0.501 - k * 0.05,
          0.037,
          0.103,
          0.042,
        ).rotation.z = -side * 1.04;
      }
    if (!luna && !ivy)
      for (let i = 0; i < 5; i++) {
        oval(
          head,
          belly,
          side * (0.1 + i * 0.092),
          0.319 + 0.075 * sin(i * 0.78),
          0.501 - i * 0.016,
          0.054,
          0.028,
          0.03,
        );
      }
  }
  // One continuous cervical hood, tapering into the neck below the jaw.
  const hood = new T.Shape();
  hood.moveTo(0, 0.595);
  hood.bezierCurveTo(0.59, 0.595, 1.08, 0.22, 1.09, -0.273);
  hood.bezierCurveTo(1.09, -0.76, 0.46, -0.96, 0.28, -1.49);
  hood.lineTo(-0.28, -1.49);
  hood.bezierCurveTo(-0.46, -0.96, -1.09, -0.76, -1.09, -0.273);
  hood.bezierCurveTo(-1.08, 0.22, -0.59, 0.595, 0, 0.595);
  const collar = group(head);
  mesh(
    collar,
    new T.ExtrudeGeometry(hood, { depth: 0.085, bevelSize: 0.045, bevelThickness: 0.05, bevelSegments: 4 }),
    skin,
    0,
    -0.08,
    -0.43,
  );
  for (const side of [-1, 1]) {
    const curve = new T.CatmullRomCurve3([
      new V(0.5 * side, 0.41, -0.24),
      new V(0.9 * side, 0.105, -0.24),
      new V(1.055 * side, -0.355, -0.24),
      new V(0.86 * side, -0.76, -0.24),
      new V(0.43 * side, -1.23, -0.24),
    ]);
    mesh(collar, new T.TubeGeometry(curve, 24, 0.018, 6, false), belly);
    for (let k = 0; k < 4; k++)
      oval(collar, irid, side * (0.83 - 0.106 * k), -0.414 - k * 0.154, -0.245, 0.04, 0.055, 0.034);
  }
  const gem = group(head);
  gem.position.set(0, 0.448, 0.481);
  for (let i = 0; i < 4; i++) {
    const ray = mesh(gem, new T.OctahedronGeometry(0.086), belly);
    ray.rotation.z = (i * PI) / 4;
    ray.scale.set(0.55, i % 2 ? 1.52 : 2.55, 0.65);
  }
  oval(gem, irid, 0, 0, 0.05, 0.06, 0.065, 0.044);
  collar.visible = !luna && !ivy;
  gem.visible = !ivy;
  if (luna) {
    gem.scale.setScalar(0.67);
    head.scale.set(1.27, 1.24, 1.12);
    mesh(head, new T.TorusGeometry(0.098, 0.021, 8, 24, PI * 1.5), 0xffcf78, -0.29, 0.41, 0.437).rotation.z =
      0.15;
  }
  if (ivy) head.scale.set(0.98, 1.09, 1);
  const sprout = group(snake);
  sprout.visible = ivy;
  for (const side of [-1, 1]) {
    oval(sprout, side === 1 ? 0xc2dc24 : 0x78b62a, side * 0.145, 0.18, 0, 0.12, 0.29, 0.066).rotation.z =
      -side * 0.71;
    oval(sprout, 0xf5ea8b, side * 0.12, 0.152, 0.055, 0.013, 0.21, 0.012).rotation.z = -side * 0.71;
  }
  const moons = [];
  if (luna)
    for (let i = 0; i < 15; i++) {
      const star = group(snake);
      for (let j = 0; j < 2; j++)
        mesh(star, new T.OctahedronGeometry(0.088), new T.MeshBasicMaterial({ color: 0xffdd88 })).scale.set(
          j ? 0.21 : 1.04,
          j ? 1.31 : 0.2,
          0.2,
        );
      moons.push(star);
    }
  const smile = new T.CatmullRomCurve3([
    new V(-0.365, -0.198, 0.517),
    new V(-0.19, -0.258, 0.61),
    new V(0, -0.271, 0.637),
    new V(0.19, -0.258, 0.61),
    new V(0.365, -0.198, 0.517),
  ]);
  mesh(head, new T.TubeGeometry(smile, 20, 0.014, 6, false), dark);
  const plates = Array.from({ length: luna ? 0 : ivy ? 9 : 11 }, () =>
    oval(snake, belly, 0, 0, 0, ivy ? 0.225 : 0.262, 0.124, 0.068),
  );
  const rings = 95,
    sides = 18,
    geo = new T.BufferGeometry(),
    positions = new Float32Array(rings * sides * 3);
  const colors = [],
    index = [];
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < sides; j++) {
      const n = i * sides + j,
        b = i * sides + ((j + 1) % sides);
      if (i) index.push(n - sides, b - sides, n, b - sides, b, n);
      const a = (j * tau) / sides;
      const mark = Math.abs((i % 9) - 4) + Math.abs(j - 5) < 3;
      const c = new T.Color(
        ivy
          ? mark
            ? 0xc1db41
            : skin
          : luna
            ? mark
              ? 0xf9d3ff
              : skin
            : sin(a) < -0.45
              ? belly
              : mark
                ? irid
                : skin,
      );
      c.multiplyScalar(0.84 + 0.16 * cos((i + (j % 2)) * PI));
      colors.push(c.r, c.g, c.b);
    }
  geo.setAttribute("position", new T.BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  mesh(
    snake,
    geo,
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.37, fog: false }),
  ).frustumCulled = false;
  const shadow = oval(
    snake,
    new T.MeshBasicMaterial({ color: 0x00101e, transparent: true, opacity: 0.32, depthWrite: false }),
    0,
    0.015,
    0,
    2.3,
    0.035,
    1.15,
  );

  function pose(t, state) {
    const { speed, show, slot, talking } = state;
    const stride = show || state.together ? 0 : Math.min(0.83, Math.abs(speed) * 0.94),
      direction = Math.tanh(speed * 3);
    const sway = sin(2.5 * t + slot) * 0.21,
      talk = talking;
    const lead = new V(
      0.35 * sway + 0.16 * speed + (show ? 0.56 : 0),
      2.71 - stride * 0.84 + 0.1 * sin(t * 2.8) + (talk ? 0.07 * sin(t * 14) : 0),
      0.33,
    );
    if (luna) lead.set(0.07 + 0.14 * sin(t), 2.23 + 0.062 * sin(t * 2.7) + (talk ? 0.14 : 0), 0.5);
    if (ivy) lead.set(-0.38 + 0.23 * sin(t * 1.65), 2.95 + 0.072 * sin(t * 2.8), 0.44);
    head.position.copy(lead);
    head.rotation.set(
      -0.13 + 0.07 * sin(2 * t),
      state.together
        ? -slot * 0.31 + 0.09 * sin(t)
        : show
          ? 0.27
          : 0.115 * sin(t * 1.9) + Math.tanh(speed) * 0.17,
      -0.1 * sin(t * 2.5),
    );
    if (luna) head.rotation.z = 0.24 + 0.055 * sin(t);
    if (ivy) head.rotation.z = 0.31 + 0.072 * sin(t * 1.57);
    jaw.position.y = -0.256 - (talk ? 0.17 * Math.abs(sin(t * 11)) : 0);
    tongue.visible = !talk && t % 5 < 0.4;
    tongue.scale.z = Math.max(0.02, sin((t % 5) * 7.85));
    for (const e of eyes)
      e.scale.y = (luna ? 0.52 : ivy ? 0.84 : 1) * (1 - 0.96 * Math.pow(Math.max(0, cos(t * 1.57)), 200));
    const points = [
      lead,
      new V(lead.x - 0.14, 2.21 - stride * 0.72, 0.25),
      new V(-0.14 + 0.135 * sin(t * 2.6 - 0.9), 1.49 - stride * 0.51, 0.105),
      new V(-0.16 + 0.2 * sin(t * 2.6 - 1.6), 0.74, -0.08),
    ];
    for (let j = 0; j <= 30; j++) {
      const u = j / 30,
        a = u * tau * 1.28 + 0.28 * sin(t * 2.5 - u * 6),
        r = 0.44 + u * 1.24;
      const coil = new V(
        r * sin(a) - speed * 0.38 * u + 0.19 * sin(3 * t - u * 10),
        0.41 - 0.25 * u,
        r * cos(a) * 0.67 + 0.12 * sin(2 * t - 7 * u),
      );
      const phase = 3.1 * t - u * 11;
      const crawl = new V(
        -direction * u * 3.1 + 0.2 * sin(phase),
        0.38 - 0.24 * u + 0.05 * sin(phase * 2),
        0.73 * sin(phase),
      );
      points.push(coil.lerp(crawl, stride));
    }
    if (luna) {
      points.length = 1;
      points.push(new V(0.04, 1.72, 0.05));
      for (let k = 0; k <= 66; k++) {
        const u = k / 66,
          a = u * tau * 2.82,
          r = 0.69 + u * 0.88;
        points.push(new V(r * sin(a) + 0.11 * sin(t * 2 - u * 6), 1.61 - 1.35 * u, 0.89 * cos(a)));
      }
      for (let i = 0; i < 15; i++)
        points.push(new V(1.15 + 0.56 * sin(i * 0.36), 0.5 + i * 0.095 + 0.82 * sin(i * 0.18), -0.71));
    }
    if (ivy) {
      points.length = 1;
      points.push(new V(-0.1, 2.38, 0.54), new V(0.17, 1.87, 0.69), new V(0.18, 1.38, 0.85));
      for (let k = 0; k <= 58; k++) {
        const a = (k * tau) / 58;
        points.push(new V(-1.6 * sin(a), 0.92 - 0.655 * sin(a * 2) + 0.052 * sin(t * 2 - a), 0.51 * cos(a)));
      }
      points.push(
        new V(-0.4, 0.74, -0.76),
        new V(0.74, 0.52, -0.9),
        new V(1.57, 1.43, -0.65),
        new V(1.31, 2.01, -0.53),
        new V(1.17 + 0.11 * sin(t * 2), 2.37, -0.35),
      );
      sprout.position.copy(points[points.length - 1]);
    }
    const path = new T.CatmullRomCurve3(points),
      samples = path.getSpacedPoints(rings - 1);
    plates.forEach((m, k) => {
      m.position.copy(samples[k + 1]);
      m.position.z += ivy ? 0.268 : 0.33;
    });
    moons.forEach((star, k) => {
      star.position.copy(samples[5 + k * 5]);
      star.position.z += 0.394;
      star.scale.setScalar(0.69 + 0.35 * sin(t * 2 + k));
    });
    head.updateWorldMatrix(true, false);
    const base = head.worldToLocal(snake.localToWorld(samples[10].clone()));
    collar.matrixAutoUpdate = false;
    collar.matrix.set(1, -base.x / 1.53, 0, 0, 0, 1, 0, 0, 0, -base.z / 1.53, 1, 0, 0, 0, 0, 1);
    collar.matrixWorldNeedsUpdate = true;
    const side = new V(1, 0, 0),
      vertex = new V();
    for (let i = 0; i < rings; i++) {
      const tangent = new V()
        .subVectors(samples[Math.min(i + 1, rings - 1)], samples[Math.max(0, i - 1)])
        .normalize();
      side.addScaledVector(tangent, -side.dot(tangent)).normalize();
      const up = new V().crossVectors(tangent, side);
      const radius = luna
        ? 0.415 * Math.min(1, (rings - i) / 11)
        : ivy
          ? 0.292 * Math.min(1, (rings - i + 3) / 18)
          : (0.35 + 0.057 * sin(i * 0.054)) * Math.min(1, (rings - i) / 33);
      for (let j = 0; j < sides; j++) {
        const a = (tau * j) / sides,
          p = vertex
            .copy(samples[i])
            .addScaledVector(side, radius * cos(a))
            .addScaledVector(up, radius * sin(a));
        p.toArray(positions, (i * sides + j) * 3);
      }
    }
    shadow.position.set(-speed * 0.25, 0.015, 0);
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return { snake, pose };
}

export function createExhibit(scene, role) {
  const { group, mesh, oval } = primitives(scene);
  const exhibit = group(),
    [, irid, belly] = palette[role];
  const halo = new T.MeshBasicMaterial({ color: irid, transparent: true, opacity: 0.55 });
  for (const r of [1.32, 1.43])
    mesh(exhibit, new T.TorusGeometry(r, 0.012, 6, 80), halo, 0, -1.47, 0).rotation.x = PI / 2;
  const shapes = group(exhibit),
    models = {};
  for (const [key, g] of Object.entries({
    cube: new T.BoxGeometry(1.7, 1.7, 1.7),
    sphere: new T.SphereGeometry(1.16, 28, 16),
    pyramid: new T.ConeGeometry(1.4, 2.2, 4),
    torus: new T.TorusGeometry(0.87, 0.33, 24, 64),
  })) {
    const obj = (models[key] = group(shapes));
    mesh(obj, g, 0x147b9a);
    obj.add(
      new T.LineSegments(
        key === "sphere" || key === "torus" ? new T.WireframeGeometry(g) : new T.EdgesGeometry(g),
        new T.LineBasicMaterial({
          color: 0x9dffff,
          transparent: true,
          opacity: key === "sphere" || key === "torus" ? 0.2 : 1,
        }),
      ),
    );
  }
  const atom = (models.atom = group(shapes));
  for (let i = 0; i < 7; i++)
    oval(
      atom,
      i % 2 ? 0xff8673 : 0xffddaa,
      0.22 * cos(i * 2.4),
      0.21 * sin(i * 2.4),
      0.18 * cos(i),
      0.21,
      0.21,
      0.21,
    );
  const orbits = [];
  for (let i = 0; i < 3; i++) {
    const g = group(atom);
    g.rotation.set(i * 0.89, 0.45 + i * 0.67, i * 0.64);
    orbits.push(g);
    mesh(g, new T.TorusGeometry(1.22, 0.014, 6, 88), irid);
    oval(g, irid, 1.22, 0, 0, 0.095, 0.095, 0.095);
  }
  const dna = (models.dna = group(shapes));
  for (let i = 0; i < 17; i++) {
    const g = group(dna);
    g.position.y = (i - 8) * 0.16;
    g.rotation.y = i * 0.44;
    oval(g, 0xff8c82, -0.65, 0, 0, 0.15, 0.15, 0.15);
    oval(g, irid, 0.65, 0, 0, 0.15, 0.15, 0.15);
    oval(g, belly, 0, 0, 0, 0.64, 0.04, 0.04);
  }

  return (t, state) => {
    exhibit.visible = Boolean(state.model);
    if (!exhibit.visible) return;
    for (const [k, obj] of Object.entries(models)) obj.visible = k === state.model;
    exhibit.position.set(state.together ? 0 : 0.75, state.together ? 3.5 : 2.25, -0.6);
    exhibit.scale.setScalar(state.zoom * (state.together ? 0.49 : 0.84));
    shapes.rotation.set(0.24 + 0.09 * sin(t), t * 0.42 + state.angle, 0.12);
    for (const orbit of orbits) orbit.rotation.z = t * 1.6;
  };
}
