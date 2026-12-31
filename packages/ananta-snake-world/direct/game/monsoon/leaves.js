import * as T from "three";
import { texture } from "../art/surfaces.js";
import { random } from "../valley.js";

// The existing bent fan leaves have a centre rib and two side rails.
// Attach coordinates to those rails so venation follows each leaf's bend.
export function veins(scene) {
  const plant = scene.getObjectByName("Blattfächer"),
    g = plant.geometry;
  if (g.attributes.position.count !== 21 || g.attributes.uv || plant.material.map) throw Error("Blattprofil");
  const coords = [];
  for (let j = 0; j <= 6; j++)
    for (let k = 0; k < 3; k++) coords.push(0.01 + 0.49 * k, 0.01 + (0.98 * j) / 6);
  g.setAttribute("uv", new T.Float32BufferAttribute(coords, 2));
  const n = 128,
    bytes = new Uint8Array(n * n * 4),
    random01 = random(975);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = Math.abs((2 * x + 1) / n - 1),
        v = (y + 0.5) / n;
      const vein = v * 8.15 - 0.78 * u - 0.29 * u * u + 0.035 * Math.sin(u * 19);
      const rib = Math.exp(-u * 32),
        liber = Math.exp(-19 * Math.abs(vein - Math.round(vein)));
      const edge = u ** 9;
      const tone = 125 + 30 * v + 18 * u + 54 * rib + 32 * liber * (1 - u) + 30 * edge + 14 * random01();
      bytes.set([tone * (0.91 + 0.14 * v), tone * 1.04, tone * 0.86, 255], 4 * (y * n + x));
    }
  const map = texture(bytes, n);
  plant.material.map = map;
  return () => {
    plant.material.map = null;
    g.deleteAttribute("uv");
    map.dispose();
  };
}

// Bake a gradient and small ribs into existing crown cutouts. Alpha,
// instance transforms, side visibility and all silhouettes remain original.
export function canopyLight(scene) {
  const leaf = scene.getObjectByName("Blätter");
  const map = leaf.material.map;
  const { data, width, height } = map.image;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const x = ((i / 4) % width) / width - 0.5,
      y = Math.floor(i / 4 / width) / height;
    const opening = 0.5 + 0.5 * Math.sin(28 * x + 13 * y + 1.9 * Math.sin(16 * y));
    const bounce = 0.59 + 0.36 * y + 0.18 * Math.abs(x) + 0.16 * opening;
    data[i] = Math.min(255, data[i] * bounce * (0.84 + 0.25 * y));
    data[i + 1] = Math.min(255, data[i + 1] * bounce);
    data[i + 2] = Math.min(255, data[i + 2] * (0.85 + 0.22 * (1 - y)));
  }
  map.needsUpdate = true;
}
