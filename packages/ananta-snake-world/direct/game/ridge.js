// Offline LOD for the inaccessible skyline only. No WASM or meshoptimizer code reaches Meet.
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const lib = new URL(
  "../../node_modules/three/examples/jsm/libs/meshopt_simplifier.module.js",
  import.meta.url,
);
export async function ridge() {
  assert.equal(
    createHash("sha256")
      .update(await readFile(lib))
      .digest("hex"),
    "614402ffac05c8a40711f0d9a5d9a904dadc3ee2e7ed56d4568751dbd7fc8c35",
  );
  const { MeshoptSimplifier } = await import(lib);
  await MeshoptSimplifier.ready;
  const vertices = [],
    faces = [],
    cols = 180;
  for (let row = 0; row <= 16; row++)
    for (let col = 0; col <= cols; col++) {
      const t = (col / cols) * Math.PI * 2,
        k = row * (cols + 1) + col;
      const r = 46 + row * 2.7 + Math.sin(7 * t + row * 0.36) * 2.5;
      const h = (24 + 8 * Math.sin(13 * t) + 5 * Math.cos(t * 23)) * Math.sin((row * Math.PI) / 16);
      vertices.push(r * Math.sin(t), h - 2, r * Math.cos(t));
      if (col && row) faces.push(k - cols - 2, k - 1, k, k - cols - 2, k, k - cols - 1);
    }
  const [idx, error] = MeshoptSimplifier.simplify(
    new Uint32Array(faces),
    new Float32Array(vertices),
    3,
    3600,
    0.025,
    ["LockBorder"],
  );
  assert.ok(idx.length < faces.length && error <= 0.025);
  const map = new Map(),
    positions = [];
  for (const i of idx)
    if (!map.has(i)) {
      map.set(i, map.size);
      positions.push(...vertices.slice(i * 3, i * 3 + 3).map((v) => +v.toFixed(2)));
    }
  return {
    positions,
    indices: Array.from(idx, (i) => map.get(i)),
    stats: { original: faces.length / 3, triangles: idx.length / 3, error },
  };
}
