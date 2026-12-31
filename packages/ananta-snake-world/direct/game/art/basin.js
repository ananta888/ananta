import { streamBed } from "../valley.js";
import * as T from "three";
import { terrain, paths, lake, random, clamp, trees, nearTrail } from "../valley.js";
import { relief, moisture } from "../biome.js";
import { addMesh } from "./surfaces.js";
const { sin, cos, PI } = Math;
export function trail(x, z) {
  let d = 99;
  for (const line of paths)
    for (let i = 1; i < line.length; i++) {
      const [a, b] = line[i - 1],
        [u, v] = line[i],
        dx = u - a,
        dz = v - b;
      const t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz), 0, 1);
      d = Math.min(d, Math.hypot(x - a - t * dx, z - b - t * dz));
    }
  return d;
}
function earth(scene, materials) {
  const g = new T.PlaneGeometry(99, 99, 152, 152).rotateX(-PI / 2),
    p = g.attributes.position,
    colors = [];
  const soil = new T.Color(0xe4b57d),
    turf = new T.Color(0x779638),
    teal = new T.Color(0x267052),
    shore = new T.Color(0x789794);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      h = streamBed(x, z),
      f = relief(4 * x, 4 * z);
    p.setY(i, h);
    const dusty = 1 - T.MathUtils.smoothstep(trail(x, z) + 0.45 * f, 1, 1.96);
    const c = turf
      .clone()
      .lerp(teal, clamp(0.18 + moisture(x, z) * 0.9, 0, 1))
      .lerp(soil, dusty);
    c.lerp(shore, clamp((1.17 - lake(x, z)) * 4, 0, 1));
    if (z < -17 && z > -27 && x < -19) c.lerp(new T.Color(0x433655), clamp((-19 - x) / 3, 0, 1));
    colors.push(...c.multiplyScalar(1.12 + 0.31 * f).toArray());
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  materials.ground.vertexColors = true;
  return addMesh(scene, g, materials.ground, "Uferboden");
}
// Fluted vertical joints, alternating hard beds and bevelled upper ledges.
export function basalt() {
  const g = new T.CylinderGeometry(1, 1, 1, 19, 7);
  const p = g.attributes.position,
    colors = [];
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getX(i), p.getZ(i)),
      h = p.getY(i) + 0.5;
    const r =
      1 +
      0.088 * sin(5 * a + 2 * h) +
      0.063 * cos(8 * a - h) +
      0.066 * cos(16 * a) +
      0.038 * sin(28 * h + 2 * a) -
      Math.max(0, h - 0.84) * 1.2;
    const edge = h > 0.89;
    p.setXYZ(i, p.getX(i) * r + 0.09 * h, p.getY(i) + 0.023 * sin(5 * a + h * 8), p.getZ(i) * r);
    const c = new T.Color().setScalar((0.54 + 0.52 * h) * (1 + 0.13 * sin(a * 7) + 0.09 * sin(h * 21)));
    if (edge) c.lerp(new T.Color(0x9ca847), 0.37);
    colors.push(...c.toArray());
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
export function basin(scene, b, materials, plant) {
  const next = random(207),
    place = b.place,
    column = basalt(),
    stone = new T.IcosahedronGeometry(1, 1),
    tendril = new T.OctahedronGeometry(0.95);
  const slate = materials.rock.clone();
  slate.vertexColors = true;
  const floor = earth(scene, materials);
  const pp = stone.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const x = pp.getX(i),
      y = pp.getY(i),
      z = pp.getZ(i),
      k = 1 + 0.105 * sin(x * 8 + y * 4) * cos(z * 7);
    pp.setXYZ(i, x * k, Math.sign(y) * Math.pow(Math.abs(y), 0.76) * k, z * k);
  }
  stone.computeVertexNormals();
  function rock(x, y, z, r, h, d, t = 0x6d7782, cap = true) {
    const a = next() * PI;
    place("Fels", stone, materials.rock, t, x, y, z, r, h, d, a);
    if (cap)
      place(
        "Moos",
        stone,
        materials.rock,
        next() < 0.42 ? 0x9eae39 : 0x70932e,
        x,
        y + h * 0.72,
        z,
        r * 0.85,
        h * 0.38,
        d * 0.83,
        a,
      );
  }
  function cliff(x, z, h, w, d, top = true) {
    const angle = next() * 0.48;
    place(
      "Schiefer",
      column,
      slate,
      [0x536479, 0x697882, 0x576a7a, 0x47576a, 0x727c8a][Math.floor(next() * 5)],
      x,
      h / 2 - 1,
      z,
      w,
      h + 2,
      d,
      angle,
    );
    for (let j = 0; j < 4; j++) {
      const a = (PI * 2 * j) / 4 + angle;
      rock(
        x + sin(a) * w * 0.53,
        h - 0.2,
        z + cos(a) * d * 0.55,
        w * 0.55,
        0.6 + next() * 0.55,
        d * 0.54,
        0x556b58,
      );
    }
    if (top) plant(x, h + 0.12, z, 0.48 + next() * 0.48, false);
    for (let j = 0; j < 6; j++) {
      const a = (next() - 0.5) * 1.8;
      const length = 3 + Math.floor(next() * 9);
      for (let i = 0; i < length; i++) {
        const f = 1 - i / length;
        place(
          "Ranken",
          tendril,
          materials.leaf,
          i % 3 === 0 ? 0x5c9123 : 0x31662c,
          x + w * 0.97 * sin(a) + 0.11 * sin(i),
          h - 0.37 * i,
          z + d * cos(a),
          0.37 * f + 0.07,
          0.4,
          0.32 * f + 0.05,
          i,
        );
      }
    }
  }
  // The front lip follows the impassable waterfall wall, behind the spring path.
  for (let i = -5; i <= 5; i++) {
    const x = i * 2.52;
    cliff(
      x,
      -30.45 + next() * 0.9,
      8.64 + 2.6 * cos(x * 0.61) + next() * 2,
      2.4 + next() * 0.73,
      2.55,
      next() > 0.61,
    );
  }
  for (let i = 0; i < 21; i++) {
    const x = -38 + 3.8 * i;
    cliff(
      x,
      -45 - next() * 3,
      9 + 4.4 * cos(x * 0.25) + Math.max(0, 6.6 - Math.abs(x - 10) * 0.34) + next() * 4,
      4 + next() * 2.2,
      4.7,
    );
  }
  for (let i = 0; i < 35; i++) {
    const a = (2 * PI * i) / 35,
      x = 54 * cos(a),
      z = 53 * sin(a);
    if (z < -37) continue;
    cliff(x, z, 5 + next() * 10, 5 + next() * 3, 5.4, next() > 0.46);
  }
  // A weathered arch across the back terraces, beyond the playable north wall.
  for (let i = 0; i <= 18; i++) {
    const a = (PI * i) / 18;
    place(
      "Bogen",
      stone,
      materials.rock,
      0x637277,
      -19 + 6.6 * cos(a),
      1.2 + 7.86 * sin(a),
      -36.6,
      1.36,
      1.43,
      2.38,
      0,
      0,
      a,
    );
    if (i > 1 && i < 17)
      place(
        "Bewuchs",
        stone,
        materials.leaf,
        0x6b9726,
        -19 + 7.29 * cos(a),
        1.32 + 8.76 * sin(a),
        -36.6,
        0.94,
        0.71,
        2.16,
        0,
        0,
        a,
      );
  }
  // Cave opening aligns with the collision corridor, facing east.
  for (let i = 0; i < 10; i++) {
    for (const z of [-25.8, -18.45]) cliff(-39 + i * 1.94, z, 5.7 + next() * 2, 1.65, 0.91, false);
    rock(-39 + i * 1.94, 7.3, -22, 2.3, 1.42, 4.6, 0x554966);
  }
  cliff(-39.6, -22, 7.3, 1.26, 4, false);
  const crystal = new T.CylinderGeometry(0.02, 0.31, 1, 6, 2);
  const glow = new T.MeshStandardMaterial({
    emissive: 0x812bdc,
    emissiveIntensity: 0.82,
    roughness: 0.19,
    flatShading: true,
  });
  for (let i = 0; i < 66; i++) {
    const x = -20.8 - next() * 16,
      z = (i % 2 ? -19.55 : -24.68) + next() * 0.5,
      s = 0.35 + next();
    place(
      "Mondkristall",
      crystal,
      glow,
      i % 2 ? 0xe1b4ff : 0x9147ff,
      x,
      0.68 + s,
      z,
      s,
      2.2 * s,
      s,
      i,
      0,
      0.4 - next() * 0.8,
    );
  }
  for (let i = 0; i < 240; i++) {
    const a = i * 2.399,
      r = 0.91 + next() * 0.19,
      x = 18 * cos(a) * r,
      z = 19 * sin(a) * r;
    if (
      Math.abs(x - 5.8) < 1.8 ||
      Math.abs(x) < 2.9 ||
      Math.hypot(x + 4.25, z - 17.44) < 2 ||
      Math.hypot(x - 1.6, z - 20.8) < 2
    )
      continue;
    const k = 0.16 + next() ** 3 * 1.1;
    if (!(z > 12 && z < 21 && x > -9.7 && x < -4))
      rock(x, Math.max(-0.15, terrain(x, z) - 0.35), z, k, 0.81 * k, 0.81 * k, 0x78818a, k > 0.48);
  }
  for (let i = 0; i < 20; i++) {
    const k = i * 0.31;
    const x = -20.8 - 0.51 * cos(k),
      z = -21.99 + (i % 2 ? -1 : 1) * (1.95 + 0.51 * sin(k));
    place(
      "Mondkristall",
      crystal,
      glow,
      i % 2 ? 0xb078ff : 0xf2bcff,
      x,
      1.4,
      z,
      0.57,
      1.53 + 1.91 * Math.abs(sin(k)),
      0.63,
      i,
      0.23,
      cos(k) * 0.46,
    );
  }
  for (const { x, z, r } of trees) plant(x, terrain(x, z), z, r, x > 16 && z < 11);
  for (let i = 0; i < 410; i++) {
    const x = next() * 88 - 44,
      z = next() * 80 - 39;
    if (lake(x, z) < 1.17 || nearTrail(x, z) || (z < -18 && x < -20) || Math.hypot(x, z - 21) < 7) continue;
    const k = 0.32 + next() * 0.56;
    rock(x, terrain(x, z) - k * 0.51, z, k * 1.4, k, k * 1.2);
  }
  return floor;
}
