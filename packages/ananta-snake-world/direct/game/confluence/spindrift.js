import { BufferGeometry, Float32BufferAttribute } from "three";
import { courses } from "../panorama/courses.js";

// Wide, shallow impact clouds over the steps, taller plumes over the
// lake. Keep the existing analytic ray/ellipsoid pass and sampling tiers.
// Entries identify the real falling segment, then its three half axes.
const breaks = [
  [6, 1, 2.4, 0.91, 1.31],
  [7, 1, 2.7, 0.84, 1.56],
  [9, 1, 1.21, 0.69, 0.63],
  [4, 1, 1.66, 0.65, 0.71],
  [6, 3, 2.83, 0.87, 0.94],
  [7, 3, 1.09, 0.62, 0.56],
  [4, 3, 2.61, 1.23, 1.55],
  [5, 1, 1.49, 0.94, 1.19],
  [6, 5, 3.54, 1.46, 1.79],
  [9, 3, 1.87, 1.04, 1.22],
];
export function plumeBank(source) {
  const pos = [],
    origins = [],
    axes = [],
    indices = [];
  const old = source.index.array.slice(0, 36);
  if (old.length !== 36 || old.some((i) => i > 7)) throw Error("Unbekanntes Gischtvolumen");
  for (const [k, i, a, b, c] of breaks) {
    const path = courses[k],
      [x, y, z] = path[i];
    const ground = i === path.length - 1;
    const center = [x, y + (ground ? 0.46 : 0.27) * b, z + 0.26 * c];
    const start = pos.length / 3;
    for (const dz of [-c, c])
      for (const dy of [-b, b])
        for (const dx of [-a, a]) {
          pos.push(center[0] + dx, center[1] + dy, center[2] + dz);
          origins.push(...center);
          axes.push(a, b, c);
        }
    for (const id of old) indices.push(start + id);
  }
  const geo = new BufferGeometry();
  for (const [key, data] of [
    ["position", pos],
    ["origin", origins],
    ["radii", axes],
  ])
    geo.setAttribute(key, new Float32BufferAttribute(data, 3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}
