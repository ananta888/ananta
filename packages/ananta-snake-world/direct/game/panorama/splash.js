import { channel, courses } from "./courses.js";
import { random } from "../valley.js";

// Carry the existing seven world volumes and the detail pass' emitter
// seeds to the new impact points. Preserve all lifetimes and velocities.
const hits = [
  [4, 3],
  [5, 1],
  [6, 5],
  [9, 3],
  [6, 3],
  [6, 1],
  [7, 1],
];
export function splash(scene) {
  const mesh = scene.getObjectByName("Gischtvolumen");
  const drops = scene.getObjectByName("Sonnenfunken");
  const { origin, position } = mesh.geometry.attributes;
  if (origin.count !== hits.length * 8 || drops.instanceMatrix.itemSize !== 16)
    throw Error("Gischtquellen stimmen nicht überein");
  const originals = [origin, position, drops.instanceMatrix].map((a) => [a, a.array.slice()]);
  for (const [i, [k, end]] of hits.entries()) {
    const [x, y, z] = courses[k][end];
    const base = i * 8,
      dx = x - origin.getX(base),
      dy = y + (i < 4 ? 0.81 : 0.09) - origin.getY(base),
      dz = z - origin.getZ(base);
    for (const a of [origin, position])
      for (let n = base; n < base + 8; n++) {
        a.setXYZ(n, a.getX(n) + dx, a.getY(n) + dy, a.getZ(n) + dz);
      }
  }
  const impacts = courses.flatMap((path, k) =>
    path.flatMap((point, j) => (j % 2 ? [[path[j - 1], point, k]] : [])),
  );
  const next = random(86);
  for (let i = 0; i < drops.count; i++) {
    const [a, b, k] = impacts[i % impacts.length];
    const [x, y, z] = channel(a, b, 0.12 + 0.76 * next(), 1, false, 0.53 + 1.163 * k);
    drops.instanceMatrix.array.set([x, y + 0.15, z + 0.28], i * 16 + 12);
  }
  function refresh() {
    for (const [a] of originals) a.needsUpdate = true;
    mesh.geometry.computeBoundingSphere();
  }
  refresh();
  return () => {
    for (const [a, values] of originals) a.array.set(values);
    refresh();
  };
}
