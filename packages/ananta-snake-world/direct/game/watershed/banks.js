import { gridOf } from "../floodplain/basin.js";
import { bedAt } from "../floodplain/reeds.js";
import {
  BoxGeometry,
  Color,
  DodecahedronGeometry,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
} from "three";
import { random } from "../valley.js";
import { streams, reach, deck, span, deckTop } from "./network.js";

// The Detour path passes diagonally across the outlet. Plank centres follow
// the same dry support heights that the Rapier grid and wildlife sample.
function instances(name, geometry, rows) {
  const mesh = new InstancedMesh(geometry, new MeshStandardMaterial({ roughness: 0.89 }), rows.length);
  const temp = new Object3D();
  for (const [i, [x, y, z, sx, sy, sz, tone, yaw, roll]] of rows.entries()) {
    temp.scale.set(sx, sy, sz);
    temp.rotation.set(0, yaw, roll);
    temp.position.set(x, y, z);
    temp.updateMatrix();
    mesh.setMatrixAt(i, temp.matrix);
    mesh.setColorAt(i, new Color(tone));
  }
  mesh.name = name;
  mesh.receiveShadow = mesh.castShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}
export function crossing() {
  const rows = [],
    seed = random(441),
    { x, z, angle, length, width } = span;
  const place = (u, v, ...data) =>
    rows.push([
      x + u * Math.cos(angle) + v * Math.sin(angle),
      data[0],
      z - u * Math.sin(angle) + v * Math.cos(angle),
      ...data.slice(1),
      angle,
      0,
    ]);
  const step = length / 24;
  for (let i = 0; i < 24; i++) {
    const u = -length / 2 + step * (i + 0.5);
    place(u, 0, deckTop(u) - 0.073, step - 0.008, 0.146, width + seed() * 0.08, i % 2 ? 0xa66936 : 0x956338);
  }
  for (const s of [-1, 1]) {
    const v = s * (width / 2 - 0.08);
    place(0, v, 0.5, length, 0.23, 0.15, 0x71442b);
    for (const t of [-1, 1]) place(t * (length / 2 - 0.45), v, 0.32, 0.134, 1.44, 0.134, 0x70462c);
  }
  return instances("Bachsteg", new BoxGeometry(), rows);
}
export function cobbles(ground) {
  const grid = gridOf(ground);
  const rows = [],
    seed = random(4821);
  for (const stream of streams)
    for (let z = stream.start; z < Math.min(stream.end, 49); z += 0.18 + seed() * 0.36) {
      const q = stream.sample(z);
      for (const sign of [-1, 1]) {
        const x = q.x + sign * q.width * (1.15 + seed() * 0.52);
        if (deck(x, z) || reach(x, z).dist < 1.02 || Math.abs(x) < 2.1 || (Math.abs(x - 5.8) < 1.02 && z < 0))
          continue;
        const h = bedAt(ground.attributes.position, grid, x, z),
          r = 0.068 + seed() ** 3 * 0.24;
        if (h < q.y - 0.135) continue;
        rows.push([
          x,
          h - 0.37 * r,
          z,
          r,
          r * (0.64 + seed() * 0.36),
          r * 1.38,
          seed() > 0.6 ? 0x68744c : 0x637273,
          seed() * 6,
          seed() - 0.5,
        ]);
      }
    }
  return instances("Bachkiesel", new DodecahedronGeometry(1), rows);
}
