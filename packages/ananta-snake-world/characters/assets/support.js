import * as T from "three";

// Compare both triangulations in Kurma's shell frame. A minimum of two
// piecewise-linear height fields must occur at an original corner or where
// two projected edges meet. Checking only Vasuki's vertices misses the latter.
function inFace(p, a, b, c) {
  const d = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
  if (Math.abs(d) < 1e-14) return;
  const u = ((b.z - c.z) * (p.x - c.x) + (c.x - b.x) * (p.z - c.z)) / d;
  const v = ((c.z - a.z) * (p.x - c.x) + (a.x - c.x) * (p.z - c.z)) / d;
  if (u >= 0 && v >= 0 && u + v <= 1) return [u, v, 1 - u - v];
}
function edges(a, b, c, d) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    sx = d.x - c.x,
    sz = d.z - c.z;
  const det = dx * sz - dz * sx;
  if (Math.abs(det) < 1e-14) return;
  const u = ((c.x - a.x) * sz - (c.z - a.z) * sx) / det;
  const v = ((c.x - a.x) * dz - (c.z - a.z) * dx) / det;
  if (u >= 0 && u <= 1 && v >= 0 && v <= 1) return [u, v];
}
function compare(top, base, accept) {
  for (let i = 0; i < 3; i++) {
    const p = top[i],
      q = base[i];
    const floor = inFace(p, ...base);
    if (floor)
      accept([+(i === 0), +(i === 1), +(i === 2)], p.y - floor.reduce((sum, w, k) => sum + w * base[k].y, 0));
    const ceiling = inFace(q, ...top);
    if (ceiling) accept(ceiling, ceiling.reduce((sum, w, k) => sum + w * top[k].y, 0) - q.y);
    for (let j = 0; j < 3; j++) {
      const next = (i + 1) % 3,
        a = base[j],
        b = base[(j + 1) % 3];
      const hit = edges(p, top[next], a, b);
      if (!hit) continue;
      const [u, v] = hit,
        w = [0, 0, 0];
      w[i] = 1 - u;
      w[next] = u;
      accept(w, p.y + (top[next].y - p.y) * u - a.y - (b.y - a.y) * v);
    }
  }
}
function vertices(mesh, matrix) {
  return Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) =>
    mesh.getVertexPosition(i, new T.Vector3()).applyMatrix4(matrix),
  );
}
function cells(a, b, c, fn) {
  const xMin = Math.floor(Math.min(a.x, b.x, c.x) * 65),
    xMax = Math.floor(Math.max(a.x, b.x, c.x) * 65);
  const zMin = Math.floor(Math.min(a.z, b.z, c.z) * 65),
    zMax = Math.floor(Math.max(a.z, b.z, c.z) * 65);
  for (let x = xMin; x <= xMax; x++) for (let z = zMin; z <= zMax; z++) fn(x * 1000 + z);
}
export function support(shell, snake) {
  const frame = shell.skeleton.getBoneByName("Shell").matrixWorld.clone().invert();
  const points = vertices(shell, frame.clone().multiply(shell.matrixWorld)),
    grid = new Map();
  const index = shell.geometry.index.array;
  for (let j = 0; j < index.length; j += 3) {
    const face = [points[index[j]], points[index[j + 1]], points[index[j + 2]]];
    if (Math.max(face[0].y, face[1].y, face[2].y) < 0.05) continue;
    cells(...face, (key) => {
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(face);
    });
  }
  const top = vertices(snake, frame.multiply(snake.matrixWorld)),
    ix = snake.geometry.index.array;
  const rows = [],
    near = new Set();
  for (let j = 0; j < ix.length; j += 3) {
    const indices = [ix[j], ix[j + 1], ix[j + 2]],
      face = indices.map((i) => top[i]);
    const low = Math.min(face[0].y, face[1].y, face[2].y);
    if (low > 0.36) continue;
    near.clear();
    cells(...face, (key) => {
      for (const region of grid.get(key) ?? []) near.add(region);
    });
    for (const base of near) {
      if (low > Math.max(base[0].y, base[1].y, base[2].y) + 0.008) continue;
      compare(face, base, (weights, gap) => {
        if (gap <= 0.008) rows.push({ indices, weights, gap });
      });
    }
  }
  return { rows, top };
}
export function distribution({ rows, top }, limit = 0.0001) {
  let min = Infinity;
  const sectors = new Set(),
    faces = new Set();
  for (const { indices, weights, gap } of rows) {
    min = Math.min(min, gap);
    if (gap > limit) continue;
    const p = new T.Vector3();
    for (let j = 0; j < 3; j++) p.addScaledVector(top[indices[j]], weights[j]);
    sectors.add(Math.floor(((Math.atan2(p.z, p.x) + Math.PI) * 6) / Math.PI) % 12);
    faces.add(indices);
  }
  return { min, faces: faces.size, sectors: sectors.size };
}
