import { BufferGeometry, Float32BufferAttribute, Mesh } from "three";
import { streams, ease } from "./network.js";

// Continue below the playable map edge until the far side of the massif.
// The cut meets the last row of the signed 99 m terrain grid.
export function gorge(ground, material) {
  const p = ground.attributes.position,
    n = Math.sqrt(p.count);
  const xyz = [],
    uv = [],
    rgb = [],
    ids = [];
  const channel = streams.at(-1);
  const first = Math.floor(n * 0.5),
    last = Math.floor(n * 0.75);
  for (let j = 0; j <= 38; j++) {
    const z = 49.5 + j * 0.25,
      q = channel.sample(z);
    for (let i = first; i <= last; i++) {
      const k = p.count - n + i,
        x = p.getX(k);
      const edge = Math.abs(x - q.x) / q.width;
      const ledge = ease(1.4, 5.1, edge);
      const rim = 0.84 + 0.19 * Math.sin(0.84 * x + 0.38 * z) + 0.115 * Math.sin(1.57 * x - 0.68 * z);
      const h = q.y - 0.41 + Math.max(0, edge - 0.58) * 0.79 + ledge * (1.4 + 5.9 * ease(52, 59, z)) * rim;
      const join = ease(49.5, 51.25, z);
      const height = p.getY(k) * (1 - join) + h * join;
      const id = xyz.length / 3;
      xyz.push(x, height, z);
      rgb.push(0.158 * rim, 0.183 * rim, 0.113 * rim);
      uv.push(0.74 * rim, 0.91 * rim);
      const stride = last - first + 1;
      if (i !== first && j) ids.push(id - stride - 1, id - 1, id - stride, id - 1, id, id - stride);
    }
  }
  const g = new BufferGeometry();
  for (const [key, a, size] of [
    ["position", xyz, 3],
    ["color", rgb, 3],
    ["uv", uv, 2],
  ])
    g.setAttribute(key, new Float32BufferAttribute(a, size));
  g.setIndex(ids);
  g.computeVertexNormals();
  const mesh = new Mesh(g, material);
  mesh.name = "Talausgang";
  return mesh;
}

// A stone apron under each high pool, with a folded crest behind each
// spring. Leave the thin airborne part of every fall free of stone.
export function shelves(edges, material) {
  const p = [],
    co = [],
    uv = [],
    ids = [];
  function strip(rows) {
    const n = 10;
    for (const [j, row] of rows.entries()) {
      for (let i = 0; i <= n; i++) {
        const u = i / n - 0.5,
          a = p.length / 3;
        const lip = Math.abs(u) ** 4 * 4.8;
        const dx = u * row.width * 1.17;
        p.push(row.x + dx, row.y - 0.22 + lip + 0.038 * Math.cos(8 * dx + row.z), row.z);
        co.push(0.16, 0.211, 0.256);
        uv.push(0.8, 0.71 + lip);
        if (i && j) ids.push(a - n - 2, a - 1, a - n - 1, a - 1, a, a - n - 1);
      }
    }
  }
  for (const { samples } of edges) {
    const first = samples[0];
    const lip = [-1.6, -0.65, 0, 0.19, 0.32].map((dz, i) => ({
      ...first,
      z: first.z + dz,
      y: first.y + [0.14, 0.11, 0.08, -0.28, -1.34][i],
    }));
    strip(lip);
    let group = [];
    for (const q of samples.slice(1)) {
      if (q.shelf) group.push(q);
      else if (group.length) {
        strip(group);
        group = [];
      }
    }
  }
  const geo = new BufferGeometry();
  for (const [key, data, size] of [
    ["position", p, 3],
    ["color", co, 3],
    ["uv", uv, 2],
  ])
    geo.setAttribute(key, new Float32BufferAttribute(data, size));
  geo.setIndex(ids);
  geo.computeVertexNormals();
  const mesh = new Mesh(geo, material);
  mesh.name = "Überlauf";
  return mesh;
}
