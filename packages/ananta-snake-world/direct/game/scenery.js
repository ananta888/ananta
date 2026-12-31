import { moisture } from "./biome.js";
import { garden } from "./garden.js";
import * as T from "three";
import { terrain, trees, random, paths, bridge, lake, nearTrail, walls, stations } from "./valley.js";

const { sin, cos, PI } = Math;
export function mesh(parent, geometry, color, lit = true) {
  const item = new T.Mesh(
    geometry,
    lit ? new T.MeshLambertMaterial({ color, flatShading: true }) : new T.MeshBasicMaterial({ color }),
  );
  parent.add(item);
  return item;
}

// A handful of batches for thousands of stones, leaves, roof beams and flowers.
function batch(parent) {
  const kinds = {
    leaf: new T.DodecahedronGeometry(1),
    stone: new T.IcosahedronGeometry(1),
    beam: new T.BoxGeometry(),
    log: new T.CylinderGeometry(0.76, 1, 1, 7),
    gem: new T.OctahedronGeometry(),
    glow: new T.OctahedronGeometry(),
    sprig: new T.ConeGeometry(1, 1, 5),
  };
  const sets = new Map(),
    tmp = new T.Object3D();
  function add(kind, color, x, y, z, w, h = w, d = w, ry = 0, rz = 0, rx = 0) {
    if (!sets.has(kind)) sets.set(kind, []);
    tmp.position.set(x, y, z);
    tmp.rotation.set(rx, ry, rz);
    tmp.scale.set(w, h, d);
    tmp.updateMatrix();
    sets.get(kind).push([tmp.matrix.clone(), new T.Color(color)]);
  }
  function finish() {
    for (const [kind, items] of sets) {
      const shape = new T.InstancedMesh(
        kinds[kind],
        kind === "glow" ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial({ flatShading: true }),
        items.length,
      );
      items.forEach(([matrix, color], i) => {
        shape.setMatrixAt(i, matrix);
        shape.setColorAt(i, color);
      });
      parent.add(shape);
    }
  }
  return { add, finish };
}
function ground(scene, next) {
  const g = new T.PlaneGeometry(104, 104, 144, 144).rotateX(-PI / 2),
    p = g.attributes.position,
    colors = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      h = terrain(x, z);
    p.setY(i, h);
    const color = new T.Color(
      lake(x, z) < 1.17 ? 0xd4c893 : z < -18 && x < -19 ? 0x76688b : x > 18 && z < 4 ? 0xb5ca67 : 0x68ab71,
    );
    const wet = moisture(x, z);
    if (lake(x, z) > 1.17 && z > -18)
      color.lerp(new T.Color(wet > 0 ? 0x177762 : 0xc9d36c), Math.min(0.86, Math.abs(wet) * 1.45));
    color.multiplyScalar(0.87 + next() * 0.19 + wet * 0.15);
    colors.push(color.r, color.g, color.b);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  mesh(scene, g, 0xffffff).material.vertexColors = true;
  const mountains = new T.BufferGeometry();
  const ridgeData = __RIDGE__;
  mountains.setAttribute("position", new T.Float32BufferAttribute(ridgeData.positions, 3));
  mountains.setIndex(ridgeData.indices);
  const ridge = mesh(scene, mountains, 0x457876);
  ridge.material.side = T.DoubleSide;
  mountains.computeVertexNormals();
}
function woods(add, next) {
  for (const { x, z, r } of trees) {
    const y = terrain(x, z),
      gold = (x > 18 && z < 5) || moisture(x, z) < -0.39;
    add("log", 0x6a4830, x, y + 2.25 * r, z, 0.32 * r, 5 * r, 0.32 * r);
    for (let i = 0; i < 5; i++) {
      const a = i * 2.39;
      add(
        "leaf",
        gold ? [0xffab43, 0xe47242, 0xffcf57][i % 3] : [0x176151, 0x22906a, 0x93c64a, 0x42a760, 0x68b527][i],
        x + cos(a) * r,
        y + (3.6 + i * 0.57) * r,
        z + sin(a) * r,
        r * 1.95,
        r * 1.55,
        r * 1.8,
        a,
      );
    }
  }
  for (let i = 0; i < 1350; i++) {
    const x = next() * 86 - 43,
      z = next() * 80 - 40,
      y = terrain(x, z),
      r = 0.13 + next() * 0.28;
    if (lake(x, z) < 1.08 || nearTrail(x, z) || (z < -18 && x < -20)) continue;
    for (let k = -1; k <= 1; k++)
      add(
        "sprig",
        k === 0 ? 0x539146 : 0x91c351,
        x + 0.12 * k,
        y + 0.22,
        z,
        r * 0.48,
        r * 2,
        r * 0.46,
        k,
        k * 0.65,
      );
    if (i % 4 === 0) add("leaf", [0xffb534, 0xff7482, 0xffeee0][i % 3], x, y + 0.42, z, 0.155, 0.13, 0.16);
  }
  for (const line of paths)
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1],
        [u, v] = line[i],
        len = Math.hypot(u - x, v - z);
      for (let j = 0; j < len; j += 0.55) {
        const a = x + ((u - x) * j) / len,
          b = z + ((v - z) * j) / len;
        add(
          "stone",
          j % 3 < 1 ? 0xd9b481 : 0xe9ce95,
          a,
          terrain(a, b) - 0.04,
          b,
          1.56 + next() * 0.42,
          0.16,
          0.89,
          Math.atan2(u - x, v - z),
        );
      }
    }
}
function cliffs(add, next) {
  for (let i = -6; i <= 6; i++) {
    const x = i * 2,
      h = 10 + next() * 4;
    for (let k = 0; k < 4; k++) {
      const z = -31 + next() * 1.7;
      add(
        "stone",
        [0x426674, 0x536e76, 0x345766, 0x557673][k],
        x,
        (h * k) / 4,
        z,
        3.8,
        h * 0.34,
        3,
        i * 0.71,
      );
      if (k === 3) add("leaf", 0x428656, x, h * 0.93, z, 3, 1.3, 3);
    }
  }
  for (const [a, b, c, d] of walls.slice(0, 3)) {
    add("beam", 0x47385f, (a + c) / 2, 3, (b + d) / 2, c - a, 6, d - b);
    for (let x = a; x <= c; x += 1.1)
      for (let z = b; z <= d; z += 1.2)
        add("stone", next() < 0.5 ? 0x65577f : 0x504863, x, 2.4, z, 1.4, 4 + next() * 2, 1.1);
  }
  for (let x = -39; x <= -21; x += 1.4) {
    add("stone", 0x434964, x, 7, -22, 3, 2.3, 5, x);
    add("leaf", 0x367b61, x, 8.35, -22, 2.5, 1.2, 5);
    for (const z of [-19.45, -24.55]) {
      add("gem", 0xb987ec, x, 1.1, z, 0.45, 1.2 + next(), 0.4, 0, next() - 0.5);
      add("glow", 0xd9acff, x, 1.4, z + 0.18, 0.17, 0.6, 0.18);
    }
  }
  for (let i = 0; i < 78; i++) {
    const a = next() * 2 * PI,
      x = cos(a) * 18,
      z = sin(a) * 19;
    if (Math.abs(x) < 3) continue;
    add("stone", 0x537b75, x, 0.02, z, 0.8 + next(), 0.35 + next() * 0.65, 0.7 + next(), a);
    if (i % 2 === 0) add("leaf", 0x74a941, x, 0.53, z, 0.78, 0.34, 0.68);
  }
}
function crossing(scene, add) {
  const lift = new T.Group();
  scene.add(lift);
  const center = batch(lift);
  for (let i = -25; i <= 25; i++) {
    const z = i * 0.78,
      y = bridge(z),
      put = Math.abs(z) < 16 ? center.add : add;
    put("beam", i % 2 === 0 ? 0xa16840 : 0xc38d56, 0, y - 0.09, z, 3.53, 0.2, 0.748);
    for (const s of [-1, 1]) {
      const x = s * 1.71;
      put("beam", 0x6d3e2d, x, y + 0.77, z, 0.095, 0.105, 0.81, 0, 0, 0.088 * sin(z * 0.0785));
      if (i % 4) continue;
      put("log", 0x6a3d2c, x, y - 0.95, z, 0.135, 4.1, 0.135);
      put("beam", 0x472d28, x, y + 1.12, z, 0.4, 0.1, 0.4);
      put("glow", 0xffd97a, x, y + 1.38, z, 0.25, 0.37, 0.25, 0.8);
      put("sprig", 0x97432e, x, y + 1.7, z, 0.37, 0.25, 0.37, 0.8);
    }
  }
  center.finish();
  return lift;
}
function water(scene, next) {
  const geo = new T.CircleGeometry(1, 96).rotateX(-PI / 2);
  const mat = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
    fragmentShader: `varying vec3 v;uniform float time;
    void main(){vec2 p=v.xz;float d=length(p/vec2(18.,19.));
    float wave=sin(p.x*3.+sin(p.y*6.+time)*1.8+time)+sin(p.y*13.+sin(p.x*2.+time*1.6));
    vec3 col=mix(vec3(.016,.35,.47),vec3(.09,.82,.75),smoothstep(.12,1.,d+.028*wave));
    float ray=exp(-.068*pow(abs(p.x+5.+sin(2.4*p.y+time)*.37),2.));
    col+=vec3(.38,.31,.16)*ray*smoothstep(.5,1.7,wave);
    col+=.048*wave+smoothstep(1.81,2.,wave)*.46;
    col=mix(col,vec3(.8,1.,.94),smoothstep(.94,.97,d+wave*.018));
    gl_FragColor=vec4(col,1.);}`,
  });
  const pond = new T.Mesh(geo, mat);
  pond.scale.set(18, 1, 19);
  scene.add(pond);
  const mist = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshBasicMaterial({ color: 0xe1ffff }),
    195,
  );
  const tmp = new T.Object3D();
  scene.add(mist);
  mist.frustumCulled = false;
  const drops = [];
  const sheets = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `varying vec2 st; void main(){st=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 st;uniform float time;
      void main(){
        float x=st.x*114.+sin(st.y*13.+time*4.)*.4;
        float y=st.y*32.+time*9.;
        float flow=.48+.18*sin(x+sin(y))+.2*sin(x*3.1+y*.35)+.14*sin(x*.69);
        float fringe=smoothstep(.0,.13,min(st.x,1.-st.x)+.05*sin(x+y));
        float mist=pow(1.-st.y,4.);
        gl_FragColor=vec4(mix(vec3(.32,.74,.85),vec3(.99,1.,1.),clamp(flow+mist,0.,1.)),fringe*.94);
      }`,
  });
  for (const [x, y, z, w, h] of [
    [-7, 6.6, -25.15, 5.6, 12.4],
    [-2, 5.4, -25.14, 2.4, 10.4],
    [6, 4.9, -25.18, 3.3, 9.3],
    [-4, 13.7, -30.3, 5.1, 7.8],
    [5.3, 12.9, -30.1, 4, 8.5],
    [10.5, 12, -30.5, 2.6, 7.2],
  ]) {
    const sheet = new T.Mesh(new T.PlaneGeometry(w, h), sheets);
    sheet.position.set(x, y, z);
    scene.add(sheet);
  }
  for (const [x, w, h] of [
    [-7, 5, 12],
    [-2, 2, 10],
    [6, 2.8, 9],
  ]) {
    const band = mesh(scene, new T.BoxGeometry(w, h, 0.45), 0x51d5e0, false);
    band.position.set(x, h / 2 + 0.5, -25.5);
    const pool = mesh(scene, new T.CylinderGeometry(w * 0.75, w * 0.75, 0.16, 28), 0x40b8c2, false);
    pool.position.set(x, 0.85, -25.35);
    pool.scale.z = 0.52;
    for (let i = 0; i < 65; i++) drops.push([x + w * (next() - 0.5), h, next(), next()]);
  }
  return (time) => {
    sheets.uniforms.time.value = time;
    mat.uniforms.time.value = time;
    drops.forEach(([x, h, a, b], i) => {
      const f = (a + time * (0.5 + b * 0.32)) % 1;
      if (i % 3) {
        tmp.position.set(x, h * (1 - f) + 0.55, -25.18 + b * 0.1);
        tmp.scale.set(0.04 + 0.09 * b, 0.44 + b * 1.15, 0.048);
      } else {
        tmp.position.set(x, 1 + sin(f * PI) * b, -25.2 + f * 1.83);
        tmp.scale.setScalar(0.32 * (1 - f) + 0.03);
      }
      tmp.updateMatrix();
      mist.setMatrixAt(i, tmp.matrix);
    });
    mist.instanceMatrix.needsUpdate = true;
  };
}
export function landscape(scene) {
  const next = random(83),
    { add, finish } = batch(scene);
  garden(add);
  ground(scene, next);
  woods(add, next);
  cliffs(add, next);
  const lift = crossing(scene, add),
    flow = water(scene, next);
  const winch = new T.Group();
  scene.add(winch);
  winch.position.set(1.55, terrain(1.55, 20.8) + 1.4, 20.8);
  mesh(winch, new T.TorusGeometry(0.56, 0.09, 7, 18), 0x804324);
  for (let i = 0; i < 4; i++) {
    const bar = mesh(winch, new T.BoxGeometry(0.06, 1.56, 0.075), 0xfbc667);
    bar.rotation.z = (i * PI) / 4;
  }
  for (const [x, z] of [
    [-5, 20],
    [5, 20],
    [-7, 25],
    [7, 25],
    [-19, -18],
    [18, -18],
    [21, -16],
    [33, -21],
    [-20, -26],
  ]) {
    const y = terrain(x, z);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.39;
      add(
        "leaf",
        i % 2 ? 0x167964 : 0x57ad4b,
        x + cos(a) * 1.1,
        y + 0.36,
        z + sin(a),
        0.24,
        0.19,
        1.55,
        PI / 2 - a,
        0,
        -0.48,
      );
      add(
        "gem",
        i % 2 ? 0xf78e49 : 0xffcc59,
        x + cos(a),
        y + 1 + next() * 0.4,
        z + sin(a),
        0.13,
        0.37,
        0.14,
        0,
        0.4,
      );
    }
  }
  // Low stone embankments bracket the cataracts without obstructing the crossing.
  for (const side of [-1, 1])
    for (let i = 0; i < 16; i++) {
      const x = side * (2.2 + i * 0.68);
      add("stone", i % 3 ? 0x496d75 : 0x789688, x, 0.25, -24.4 + next() * 0.53, 1.2, 0.65 + next() * 0.7, 1);
      add("leaf", 0x58ab65, x, 1.21, -24.3, 0.7, 0.45, 0.6);
    }
  for (const { x, z } of stations) {
    const y = terrain(x, z);
    add("log", 0x435f68, x, y + 0.33, z, 0.57, 0.72, 0.57);
    add("log", 0xf4bc53, x, y + 0.7, z, 0.6, 0.08, 0.6);
  }
  for (let i = 0; i < 55; i++) {
    const a = next() * PI * 2,
      r = 11 + next() * 5,
      x = r * cos(a),
      z = r * sin(a);
    if (Math.abs(x) < 3) continue;
    add("log", 0x70b448, x, 0.04, z, 0.59, 0.056, 0.55);
    if (i % 3 === 0)
      for (let k = 0; k < 6; k++)
        add("gem", 0xff9ecb, x + 0.16 * cos(k), 0.2, z + 0.16 * sin(k), 0.16, 0.19, 0.14, k);
  }
  finish();
  const blossom = new T.Group();
  scene.add(blossom);
  const flowers = batch(blossom);
  flowers.add("log", 0x663831, 33, 6, -15, 0.52, 6, 0.5);
  for (let i = 0; i < 25; i++)
    flowers.add(
      "leaf",
      i % 3 ? 0xff86ad : 0xffced4,
      33 + cos(i * 4) * next() * 3,
      8 + next() * 3,
      -15 + sin(i * 4) * next() * 3,
      2,
      1.36,
      1.6,
    );
  flowers.finish();
  return (time, step, rise, rotation) => {
    flow(time);
    blossom.visible = step >= 6;
    lift.position.y = -4.5 * (1 - rise / 32);
    winch.rotation.z = rotation;
  };
}
