import { MathUtils } from "three";

// Open a descending saddle north of the flyable area. One spatial warp
// for the ledges, their tree skeletons and their foliage prevents drift.
const shoulder = new Set([
  "Schichtkämme",
  "Windäste",
  "Hanglaub",
  "Quellstufen",
  "Quellbäume",
  "Quellkronen",
]);
export function saddleY(x, y, z) {
  const step = MathUtils.smoothstep;
  const amount = step(-z, 35, 40) * step(-x, 14, 21) * (1 - step(-x, 32, 40));
  return y - Math.max(0, y - 3.5) * amount * (0.43 + 0.08 * Math.sin(x * 0.45));
}
export function openPass(scene) {
  const changes = [];
  for (const m of scene.children) {
    if (!shoulder.has(m.name)) continue;
    const original = m.geometry;
    const geo = original.clone(),
      p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, saddleY(p.getX(i), p.getY(i), p.getZ(i)));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    changes.push([m, original]);
    m.geometry = geo;
  }
  return () => {
    for (const [mesh, original] of changes) {
      mesh.geometry.dispose();
      mesh.geometry = original;
    }
  };
}
