// Read the actual CPU triangles before vertex-shader ripples. Restrict work to
// a single bank. Surface, bed and walkable deck must never be conflated.
import { Vector3 } from "three";
import { streams } from "../watershed/network.js";
import { profile } from "./models.js";

function sampleMesh(mesh, points, field) {
  if (!mesh?.geometry.index) throw new Error("Indiziertes Gewässer fehlt");
  mesh.updateWorldMatrix(true, false);
  const {
    index,
    attributes: { position },
  } = mesh.geometry;
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  function at(i, out) {
    return out.fromBufferAttribute(position, index.getX(i)).applyMatrix4(mesh.matrixWorld);
  }
  const start = points[0].z,
    step = points[1].z - start;
  for (let i = 0; i < index.count; i += 3) {
    at(i, a);
    at(i + 1, b);
    at(i + 2, c);
    if (Math.max(a.x, b.x, c.x) < 8 || Math.min(a.x, b.x, c.x) > 12) continue;
    const from = Math.max(0, Math.ceil((Math.min(a.z, b.z, c.z) - start) / step - 1e-5));
    const to = Math.min(points.length - 1, Math.floor((Math.max(a.z, b.z, c.z) - start) / step + 1e-5));
    if (to < from) continue;
    const dx = b.x - a.x,
      dz = b.z - a.z,
      ex = c.x - a.x,
      ez = c.z - a.z,
      det = dx * ez - ex * dz;
    if (Math.abs(det) < 1e-10) continue;
    for (let j = from; j <= to; j++) {
      const p = points[j],
        x = p.x - a.x,
        z = p.z - a.z;
      const u = (x * ez - z * ex) / det,
        v = (z * dx - x * dz) / det;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001)
        p[field] = Math.max(p[field], a.y + u * (b.y - a.y) + v * (c.y - a.y));
    }
  }
}
export function survey(scene) {
  const river = streams.find((s) => s.id === "east");
  const steps = Math.ceil((river.end - river.start) * 10);
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const { x, z } = river.sample(river.start + ((river.end - river.start) * i) / steps);
    return { x, z, wet: -Infinity, floor: -Infinity };
  });
  for (const name of ["Bachnetz", "Spiegelsee"]) sampleMesh(scene.getObjectByName(name), points, "wet");
  sampleMesh(scene.getObjectByName("Uferboden"), points, "floor");
  return profile(points);
}
