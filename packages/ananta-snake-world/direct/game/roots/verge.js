import * as T from "three";
import { random } from "../valley.js";
import { relief } from "../biome.js";
import { trail } from "../art/basin.js";

function blades(data, bed, next, x, z, height, litter) {
  const count = litter ? 1 : 6;
  for (let j = 0; j < count; j++) {
    const a = next() * 0.85 + j * 2.4 + x * 2;
    const dx = Math.cos(a),
      dz = Math.sin(a);
    const length = height * (0.73 + 0.45 * next());
    const w = litter ? 0.033 : 0.009 + next() * 0.01;
    const extent = litter ? 0.142 : height * (0.42 + 0.76 * next());
    const px = x + 0.035 * dx,
      pz = z + 0.035 * dz,
      base = bed(px, pz);
    const first = data.p.length / 3,
      lean = next() - 0.5;
    const c = new T.Color(
      litter ? (next() < 0.5 ? 0xde9c49 : 0x9d5425) : next() < 0.35 ? 0xc1bd58 : 0x7d9d36,
    );
    for (let j = 0; j <= 3; j++) {
      const t = j / 3,
        forward = extent * (litter ? t : t ** 1.5);
      const width = w * (litter ? Math.sin(0.07 + 3 * t) : (0.58 + 0.62 * Math.sin(3 * t)) * (1 - t * t));
      const midX = px + forward * dx,
        midZ = pz + forward * dz;
      const h = litter
        ? bed(midX, midZ) + 0.004 + 0.015 * Math.sin(t * 3)
        : base - 0.009 + length * (Math.sin(t * 1.89) - 0.37 * t * t + lean * 0.42 * t);
      for (const side of j === 3 ? [0] : [-1, 1]) {
        const twist = width * side + lean * w * Math.sin(t * Math.PI);
        data.p.push(midX - twist * dz, h + side * width * 0.32, midZ + twist * dx);
        const value = (litter ? 0.65 : 0.27 + 0.76 * t) * (1 + side * 0.17);
        data.color.push(c.r * value, c.g * value, c.b * value);
      }
      if (j) {
        const i = first + j * 2;
        data.index.push(i - 2, i - 1, i);
        if (j < 3) data.index.push(i - 1, i + 1, i);
      }
    }
  }
}

function mesh(data, name, material) {
  const g = new T.BufferGeometry();
  for (const [key, src, width] of [
    ["position", data.p, 3],
    ["color", data.color, 3],
    ["uv", data.uv, 2],
  ]) {
    if (src) g.setAttribute(key, new T.Float32BufferAttribute(src, width));
  }
  g.setIndex(data.index);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  const o = new T.Mesh(g, material);
  o.name = name;
  o.receiveShadow = true;
  return o;
}

// One static tuft-and-leaf batch. Leave the centre line, actors, winch and
// swim exit free. Stray fallen leaves use the same bed as the foot roots.
export function verge(bed) {
  const next = random(258),
    data = { p: [], color: [], index: [] };
  const pockets = [
    [-7.6, 23.5, 2.4],
    [-5.7, 25, 1.3],
    [-8.75, 20.6, 1.7],
    [5.3, 25.15, 2],
    [6.8, 22.64, 1.5],
  ];
  for (const [cx, cz, r] of pockets) {
    for (let j = 0; j < 93; j++) {
      const a = next() * 6.283,
        d = Math.sqrt(next()) * r;
      const x = cx + Math.cos(a) * d,
        z = cz + Math.sin(a) * d;
      if (Math.hypot(x + 7.5, z - 21.7) < 1.07 || Math.hypot(x + 4.8, z - 22.1) < 1.73 || trail(x, z) < 0.97)
        continue;
      const seed = relief(6 * x, 6 * z);
      const fallen = seed < -0.17 || next() < 0.27;
      blades(data, bed, next, x, z, 0.095 + next() * 0.158 + 0.068 * seed, fallen);
    }
  }
  return mesh(data, "Waldsaum", new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
}

// Rounded split stones protrude by only a few centimetres. A second fixed
// batch gives wet stone its own specular response in the full light pass.
export function shingle(bed, soil) {
  const data = { p: [], color: [], index: [], uv: [] },
    next = random(8484);
  for (let i = 0; i < 730; i++) {
    const a = next() * Math.PI * 2,
      r = 0.966 + next() * 0.054;
    const x = 18 * r * Math.cos(a),
      z = 19 * r * Math.sin(a),
      y = bed(x, z);
    if (y < -0.12 || y > 0.33 || Math.abs(x) < 2.4 || relief(x * 6, z * 6) < -0.18) continue;
    const size = 0.035 + 0.116 * next() ** 2,
      turn = next() * 6.283;
    const c = new T.Color(next() < 0.25 ? 0xac916a : 0x798486).multiplyScalar(0.62 + next() * 0.63);
    const begin = data.p.length / 3;
    for (let j = 0; j < 3; j++) {
      for (let k = 0; k < 6; k++) {
        const angle = turn + (k * Math.PI) / 3;
        const rad = size * (0.87 + 0.22 * next()) * [1, 0.84, 0.38][j];
        const u = x + Math.cos(angle) * rad,
          v = z + Math.sin(angle) * rad * 0.71;
        data.p.push(u, bed(u, v) + size * [-0.16, 0.19, 0.32][j], v);
        data.uv.push((u * 1.82) / 43, (v * 1.82) / 43);
        const light = 0.46 + j * 0.31;
        data.color.push(c.r * light, c.g * light, c.b * light);
        const f = begin + j * 6 + k,
          n = begin + j * 6 + ((k + 1) % 6);
        if (j) data.index.push(f - 6, f, n, n, n - 6, f - 6);
      }
    }
    for (let j = 1; j <= 4; j++) data.index.push(begin + 12, begin + 13 + j, begin + 12 + j);
  }
  return mesh(
    data,
    "Nasskies",
    new T.MeshStandardMaterial({
      map: soil.map,
      bumpMap: soil.bumpMap,
      bumpScale: 0.006,
      roughness: 0.36,
      vertexColors: true,
    }),
  );
}
