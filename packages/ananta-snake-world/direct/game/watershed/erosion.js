import { reach, ease, deck } from "./network.js";

// Move whole joined boulders aside in the southern gorge. Moving just
// the centre vertices would leave spanning triangles across the outlet.
function erode(g) {
  const p = g.attributes.position,
    ids = g.index.array;
  const parent = Int32Array.from({ length: p.count }, (_, i) => i);
  function root(i) {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  }
  for (let i = 0; i < ids.length; i += 3) {
    parent[root(ids[i + 1])] = root(ids[i]);
    parent[root(ids[i + 2])] = root(ids[i]);
  }
  const spans = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = root(i),
      x = p.getX(i),
      z = p.getZ(i);
    if (z < 44 || x < 2 || x > 22) continue;
    const span = spans.get(key) ?? [Infinity, -Infinity];
    span[0] = Math.min(span[0], x);
    span[1] = Math.max(span[1], x);
    spans.set(key, span);
  }
  for (let i = 0; i < p.count; i++) {
    const span = spans.get(root(i));
    if (!span) continue;
    const dx = span[0] + span[1] < 22 ? Math.min(0, 7.88 - span[1]) : Math.max(0, 14.05 - span[0]);
    p.setX(i, p.getX(i) + dx);
  }
}

export function scour(scene, early = false) {
  const changed = [];
  const rocks = new Set([
    "Uferblock",
    "Bruchwand",
    "Felsbehang",
    "Mooskissen",
    "Blütensaum",
    "Uferrosetten",
    "Buchten",
    "Saumfarne",
    "Nasskies",
    "Waldsaum",
    "Quellstufen",
  ]);
  for (const m of scene.children) {
    if (m.isInstancedMesh || !rocks.has(m.name)) continue;
    if (early !== ["Uferblock", "Bruchwand", "Felsbehang"].includes(m.name)) continue;
    const original = m.geometry;
    original.computeBoundingBox();
    const { min, max } = original.boundingBox;
    if (max.x < -13 || min.x > 17) continue;
    const geo = original.clone(),
      p = geo.attributes.position;
    if (max.z > 44) erode(geo);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      const row = reach(x, z);
      if (
        ["Blütensaum", "Uferrosetten", "Saumfarne", "Waldsaum"].includes(m.name) &&
        (row?.dist < 1.89 || deck(x, z)) &&
        y < 2.8
      ) {
        p.setY(i, Math.min(row?.y ?? 0, y) - 0.62);
      } else if (deck(x, z) && y < 2.8) {
        p.setY(i, Math.min(y, -0.48));
      } else if (row && row.dist < 1.6 && z < 44 && y < 2.8) {
        const floor = row.y - 0.27;
        p.setY(i, y - Math.max(0, y - floor) * (1 - ease(0.91, 1.56, row.dist)));
      }
      if (z < -27 && z > -36 && x > -5 && x < 1) {
        const cap = 11.15 - 0.085 * (z + 28);
        p.setY(i, Math.min(y, cap + 1.6 * Math.max(0, Math.abs(x + 1.85) - 1.04)));
      }
    }
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    m.geometry = geo;
    changed.push([m, original]);
  }
  return () => {
    for (const [mesh, geometry] of changed) {
      mesh.geometry.dispose();
      mesh.geometry = geometry;
    }
  };
}

// The inherited economy culler must index the modified rock positions.
export function openGorge(scene, art) {
  const restore = scour(scene, true),
    dispose = art.dispose;
  art.dispose = () => {
    restore();
    dispose();
  };
}

// Maintain active instance ordering used by economy LOD. Move intersecting
// clumps below the riverbed and restore the exact matrices before teardown.
function clearFord(scene) {
  const changed = [];
  for (const m of scene.children) {
    if (!m.isInstancedMesh || !["Farn", "Blüte", "Pollen", "Lotus", "Seerose"].includes(m.name)) continue;
    const a = m.instanceMatrix.array;
    for (let i = 12; i < a.length; i += 16) {
      const x = a[i],
        z = a[i + 2];
      if (!deck(x, z) && !(reach(x, z)?.dist < 1.93)) continue;
      changed.push([m, i + 1, a[i + 1]]);
      a[i + 1] = -5;
    }
    m.instanceMatrix.needsUpdate = true;
  }
  return () => {
    for (const [m, i, y] of changed) {
      m.instanceMatrix.array[i] = y;
      m.instanceMatrix.needsUpdate = true;
    }
  };
}

// The vegetation culler stores a private copy of the input matrices.
// Clear the crossing before that snapshot and restore after the culler.
export function clearBanks(scene, art) {
  const restore = clearFord(scene),
    dispose = art.dispose;
  art.dispose = () => {
    restore();
    dispose();
  };
}
