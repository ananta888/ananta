import { BufferGeometry, Float32BufferAttribute, Mesh, MeshLambertMaterial, DoubleSide } from "three";
import { gridOf } from "../floodplain/basin.js";
import { bedAt } from "../floodplain/reeds.js";
import { random } from "../valley.js";
import { streams, deck, reach } from "./network.js";

export function sedges(ground) {
  const grid = gridOf(ground),
    p = [],
    rgb = [],
    ids = [],
    next = random(63851);
  for (const stream of streams)
    for (let z = stream.start; z < Math.min(stream.end, 48); z += 0.58 + next() * 1.04) {
      const q = stream.sample(z);
      const x = q.x + (next() < 0.5 ? 1 : -1) * q.width * (1.16 + next() * 0.33);
      if (deck(x, z) || reach(x, z).dist < 1.23 || Math.abs(x) < 2.16 || (Math.abs(x - 5.8) < 1.2 && z < 0))
        continue;
      const y = bedAt(ground.attributes.position, grid, x, z);
      if (y < q.y + 0.01) continue;
      for (let i = 0; i < 13; i++) {
        const a = i * 2.39 + next() * 0.4,
          c = Math.cos(a),
          s = Math.sin(a);
        const length = 0.12 + next() * 0.33,
          width = 0.018 + 0.024 * next(),
          r = 0.14 * next(),
          shade = 0.7 + 0.3 * next();
        const k = p.length / 3;
        for (const [t, side] of [
          [0, -1],
          [0, 1],
          [0.6, -1],
          [0.6, 1],
          [1, 0],
        ]) {
          const d = r + 0.57 * length * t * t;
          p.push(x + d * c + side * s * width, y - 0.14 + t * length, z + d * s - side * c * width);
          rgb.push(shade * (0.04 + 0.24 * t * t), shade * (0.09 + 0.37 * t), 0.023 + 0.043 * t);
        }
        ids.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4);
      }
    }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(p, 3));
  geo.setAttribute("color", new Float32BufferAttribute(rgb, 3));
  geo.setIndex(ids);
  geo.computeVertexNormals();
  const mesh = new Mesh(geo, new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }));
  mesh.name = "Bachseggen";
  return mesh;
}
