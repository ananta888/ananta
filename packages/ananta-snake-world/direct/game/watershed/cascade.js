import { courses } from "../panorama/courses.js";
import { riverbed } from "../confluence/bed.js";
import { level, streams } from "./network.js";

// Retire four detached background curtains. Preserve every indexed seam of
// the six fed cascades. Regrade their shelves and sink the toes into water.
export function cascades(original) {
  const { geometry, runs } = riverbed();
  const p = geometry.attributes.position;
  const ref = original.attributes.position;
  if (p.count !== ref.count || runs.length !== 10) throw Error("Unbekannte Kaskaden");
  for (const name of ["uv", "current"]) geometry.attributes[name].copy(original.attributes[name]);
  let skip = 0;
  const edges = [];
  // Highest solid surfaces along the three buried lips measured by section.js.
  // Keep the drop pegged to the crest rather than ending inside the cliff.
  const crests = { 4: 12.06, 8: 15.24, 9: 16.05 };
  for (const [k, r] of runs.entries()) {
    if (k < 4) {
      skip += 6 * r.count * ((r.end - r.start) / (r.count + 1) - 1);
      continue;
    }
    const path = courses[k],
      stream = streams[k - 4],
      stride = r.count + 1;
    const marks = [r.start, ...r.junctions, r.end - stride],
      samples = [];
    for (let i = 1; i < marks.length; i++) {
      const a = marks[i - 1],
        b = marks[i];
      for (let j = a; j <= b; j += stride) {
        if (j === a && i > 1) continue;
        const t = (j - a) / (b - a);
        const y0 = i === 1 ? (crests[k] ?? path[0][1]) : path[i - 1][1],
          y1 = i === marks.length - 1 ? level(stream.start) - 0.045 : path[i][1];
        const y = y0 + (y1 - y0) * (i % 2 ? t * t : t);
        for (let n = 0; n < stride; n++) {
          const lane = n / r.count - 0.5;
          p.setY(j + n, y - 0.14 * lane * lane);
          if (crests[k]) {
            const clock = geometry.attributes.uv;
            const dt =
              Math.sqrt((2 * (crests[k] - path[1][1])) / 9.81) -
              Math.sqrt((2 * (path[0][1] - path[1][1])) / 9.81);
            clock.setY(j + n, clock.getY(j + n) + dt * (i === 1 ? t : 1));
          }
          if (j === b && i === marks.length - 1) {
            const pool = stream.sample(stream.start);
            p.setXYZ(
              j + n,
              pool.x + 1.79 * lane * pool.width,
              y - 0.14 * lane * lane,
              pool.z + 0.16 * (1 - 4 * lane * lane),
            );
          }
        }
        const l = j + Math.floor(stride / 2),
          m = j + Math.floor(r.count / 2);
        samples.push({
          shelf: i % 2 === 0 || j === marks[0],
          x: (p.getX(l) + p.getX(m)) / 2,
          y,
          width: p.getX(j + r.count) - p.getX(j),
          z: (p.getZ(l) + p.getZ(m)) / 2,
        });
      }
    }
    edges.push({ k, id: stream.id, samples });
  }
  geometry.setIndex(Array.from(geometry.index.array.slice(skip)));
  geometry.computeBoundingSphere();
  return { geometry, edges };
}
