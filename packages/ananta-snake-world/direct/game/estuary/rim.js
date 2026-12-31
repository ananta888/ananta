import { BufferGeometry, Float32BufferAttribute, Mesh, MeshLambertMaterial, DoubleSide } from "three";
import { random } from "../valley.js";
import { streams } from "../watershed/network.js";
import { canyon } from "./downstream.js";

// Plant on actual mesh vertices, not on the uncut height function.
// Broad, staggered banks of conifers frame the saddle below the play area.
export function timberline(terrain) {
  const seed = random(824543),
    p = [],
    rgb = [],
    idx = [];
  function point(x, y, z, shade, gain) {
    p.push(x, y, z);
    rgb.push(...shade.map((v) => v * gain));
    return p.length / 3 - 1;
  }
  function crown(x, y, z, height) {
    const n = 18,
      angle = seed() * 6,
      lean = seed() * 0.5 - 0.25,
      wood = [0.111, 0.069, 0.032];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257,
        b = (i + 1) * 1.257;
      idx.push(
        point(x + 0.13 * Math.cos(a), y - 0.3, z + 0.13 * Math.sin(a), wood, 0.62),
        point(x + 0.13 * Math.cos(b), y - 0.3, z + 0.13 * Math.sin(b), wood, 0.62),
        point(x + lean, y + height, z, wood, 1),
      );
    }
    const shade = seed() > 0.5 ? [0.083, 0.204, 0.132] : [0.052, 0.137, 0.11];
    for (let j = 0; j < 5; j++) {
      const r = (0.22 + 0.09 * seed()) * height * (1 - 0.13 * j);
      const v = y + height * (0.18 + j * 0.142);
      const k = point(x + lean, v + height * (0.39 - 0.03 * j), z, shade, 1.14 + j * 0.13);
      for (let i = 0; i < n; i++) {
        const a = angle + (i * 6.283) / n + j * 0.74,
          b = r * ((i % 2 ? 0.69 : 0.96) + 0.25 * seed());
        const l = point(
          x + (lean * j) / 5 + b * Math.cos(a),
          v + seed() * 0.32 + (i % 2 ? 0.16 : 0),
          z + b * Math.sin(a),
          shade,
          0.32 + seed() * 0.49 + 0.1 * j,
        );
        idx.push(k, k + 1 + ((i + 1) % n), l);
      }
    }
  }
  const pos = terrain.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = pos.getY(i);
    if (z < 51 || z > 78 || x < 4 || x > 25 || y > 10 || seed() > 0.062) continue;
    const q = (z < 59 ? streams.at(-1) : canyon).sample(z);
    if (Math.abs(x - q.x) < q.width + 1.15 || y < q.y + 0.64) continue;
    crown(x, y, z, 2.1 + seed() ** 2 * 5.45);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(p, 3));
  geo.setAttribute("color", new Float32BufferAttribute(rgb, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const trees = new Mesh(
    geo,
    new MeshLambertMaterial({ emissive: 0x172b22, vertexColors: true, side: DoubleSide }),
  );
  trees.name = "Südkamm";
  return trees;
}
