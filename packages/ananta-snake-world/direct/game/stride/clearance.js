import { departure } from "../../../characters/roaming/rest.js";
import * as T from "three";
import { paths } from "./paths.js";

// The existing vegetation generator predates animal travel. Remove only
// ground cover in the new paths, keeping the seed and distant forest intact.
export function clearShore(scene) {
  const mat = new T.Matrix4(),
    color = new T.Color();
  const footprint = paths.slice(3).flatMap(({ start }, j) =>
    Array.from({ length: 92 }, (_, k) => ({
      ...start.point((start.length * k) / 92),
      r: j ? 0.99 : 0.34,
    })),
  );

  for (let s = -3; s <= 3; s += 0.07) {
    footprint.push({ ...departure(paths[2]).point(0, s), r: 0.37 });
  }
  for (const mesh of scene.children) {
    if (!mesh.isInstancedMesh || !["Blüte", "Pollen", "Farn", "Seerose", "Lotus"].includes(mesh.name))
      continue;
    let next = 0;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, mat);
      const x = mat.elements[12],
        z = mat.elements[14];
      if (
        x < 6.4 &&
        x > -11 &&
        z > 11 &&
        z < 22 &&
        footprint.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < q.r * q.r)
      )
        continue;
      if (next !== i) {
        mesh.getColorAt(i, color);
        mesh.setMatrixAt(next, mat);
        mesh.setColorAt(next, color);
      }
      next++;
    }
    mesh.count = next;
  }
}
