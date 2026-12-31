import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  Color,
  Vector3,
  Matrix4,
  DoubleSide,
  MeshLambertMaterial,
} from "three";
import { trees, random, nearTrail, lake } from "../valley.js";
import { bedAt } from "../floodplain/reeds.js";
import { gridOf } from "../floodplain/basin.js";

function batch() {
  const xyz = [],
    rgb = [],
    uv = [],
    indices = [];
  return {
    point(x, y, z, c, u, v, shade = 1) {
      const i = xyz.length / 3;
      xyz.push(x, y, z);
      rgb.push(c.r * shade, c.g * shade, c.b * shade);
      uv.push(u, v);
      return i;
    },
    quad(a, b, c, d) {
      indices.push(a, b, c, a, c, d);
    },
    finish(name, map) {
      const g = new BufferGeometry();
      for (const [key, src, width] of [
        ["position", xyz, 3],
        ["color", rgb, 3],
        ["uv", uv, 2],
      ])
        g.setAttribute(key, new Float32BufferAttribute(src, width));
      g.setIndex(indices);
      g.computeVertexNormals();
      g.computeBoundingSphere();
      const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, map });
      const mesh = new Mesh(g, material);
      mesh.name = name;
      mesh.receiveShadow = true;
      return mesh;
    },
  };
}

// Buttress ribs are tangent to the actual leaning trunk. The outer
// shoulders sink below the triangles before leaving its collider.
function buttress(data, bed, m, r, next) {
  const e = m.elements,
    count = 20,
    phase = next() * 6;
  const base = new Color(0x563722),
    moss = new Color(0x67742c);
  const p = new Vector3(),
    tint = new Color();
  let start;
  for (const [j, t] of [0, 0.16, 0.37, 0.69, 1].entries()) {
    const h = -0.42 + t * 0.43;
    p.set(0.18 * Math.sin(h * 5), h, 0).applyMatrix4(m);
    for (let i = 0; i < count; i++) {
      const a = (2 * Math.PI * i) / count;
      const rib = Math.max(0, Math.cos(5 * a + phase + t * 0.72)) ** 2;
      const direction = (0.85 + 0.22 * Math.sin(3 * a + phase)) * (1 + 0.07 * Math.cos(9 * a));
      const radius = r * ((0.49 + 0.42 * rib * direction) * (1 - t) ** 3 + 0.45 * (1 - t) + 0.21);
      const x = p.x + radius * Math.sin(a),
        z = p.z + radius * Math.cos(a);
      const y0 = bed(x, z);
      const reach = Math.hypot(x - e[12], z - e[14]) / (0.34 + 0.32 * r);
      const fade = Math.min(1, Math.max(0, (1 - reach) * 4));
      const y = y0 - 0.064 + (Math.max(0, p.y - y0) * t + 0.19 * rib * (1 - t) * Math.sin(t * 3.14)) * fade;
      tint.copy(base).lerp(moss, 0.45 * (1 - t) * (0.5 + 0.5 * Math.sin(3 * a + phase)));
      const id = data.point(
        x,
        y,
        z,
        tint,
        (i / count) * 3,
        t * 2,
        0.68 + 0.64 * rib + 0.14 * Math.sin(a - phase),
      );
      if (i === 0) start = id;
      if (j) {
        const k = start + ((i + 1) % count);
        data.quad(id - count, k - count, k, id);
      }
    }
  }
}

// Each rosette is built in world space around a shared buried base.
// Separate curved, pinnate leaves keep the silhouette open from above.
function fern(data, bed, x, z, size, next) {
  const y = bed(x, z) - 0.018;
  const shadow = new Color(0x174135),
    tip = new Color(next() > 0.42 ? 0x9ca938 : 0x769a3e);
  const c = new Color();
  for (let j = 0; j < 5; j++) {
    const a = j * 2.399 + next() * 0.42,
      dx = Math.sin(a),
      dz = Math.cos(a);
    const length = size * (0.72 + 0.35 * next()),
      lift = 0.52 + 0.44 * next();
    for (let i = 0; i <= 6; i++) {
      const t = i / 6,
        r = length * (0.15 * t + 0.7 * t * t);
      const py = y + length * (lift * t + 0.18 * Math.sin(4.5 * t) - 0.19 * t * t);
      c.copy(shadow).lerp(tip, t ** 1.45);
      const px = x + r * dx,
        pz = z + r * dz;
      const w = length * (0.007 + 0.005 * (1 - t));
      const k = data.point(px + w * dz, py, pz - w * dx, c, 0.49, t);
      data.point(px - w * dz, py, pz + w * dx, c, 0.51, t);
      if (i) data.quad(k - 2, k - 1, k + 1, k);
    }
    for (let i = 1; i <= 5; i++) {
      const t = i / 6,
        r = length * (0.15 * t + 0.7 * t * t);
      const py = y + length * (lift * t + 0.18 * Math.sin(4.5 * t) - 0.19 * t * t);
      const reach = length * (0.062 + 0.15 * Math.sin(t * 3.14159));
      for (const side of [-1, 1]) {
        let k;
        for (const f of [0, 0.56, 1]) {
          const d = r + reach * (f * 0.5 + 0.09 * side * f),
            b = reach * f * side;
          const y1 = py + reach * (0.28 * f + 0.17 * Math.sin(f * 3.14));
          for (const edge of [-1, 1]) {
            const s = (0.009 + 0.155 * Math.sin(f * 3.14159)) * edge * reach;
            const id = data.point(
              x + dx * (d + s) + dz * b,
              y1 + s * 0.37,
              z + dz * (d + s) - dx * b,
              c,
              0.5 + 0.49 * edge,
              f,
              0.76 + 0.45 * f,
            );
            if (edge === -1) k = id;
          }
          if (f) data.quad(k - 2, k - 1, k + 1, k);
        }
      }
    }
  }
}

export function verge(scene) {
  const g = scene.getObjectByName("Uferboden").geometry;
  const grid = gridOf(g),
    bed = (x, z) => bedAt(g.attributes.position, grid, x, z);
  const m = new Matrix4(),
    next = random(3819),
    bark = batch(),
    pockets = [];
  const trunks = scene.children.filter((n) => n.name === "Stamm" && n.isInstancedMesh);
  for (const mesh of trunks)
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      const [x, , z] = m.elements.slice(12);
      const tree = trees.find((t) => Math.hypot(t.x - x, t.z - z) < 0.001);
      if (!tree || Math.hypot(x, z) > 31) continue;
      buttress(bark, bed, m, tree.r, next);
    }
  for (const [cx, cz, d] of [
    [-6.1, 24, 1.35],
    [-9.6, 20.5, 1.52],
    [7.6, 21.4, 1.39],
    [5.8, 24.6, 1.21],
    [16, 10.6, 1.74],
    [-16.3, 10.8, 1.9],
    [18.9, 5.3, 1.75],
    [-17, -10.65, 1.43],
    [12.9, -14.5, 1.43],
  ]) {
    const leaves = batch();
    let plants = 0;
    for (let i = 0; i < 16; i++) {
      const a = next() * 6.283,
        r = d * Math.sqrt(next()),
        x = cx + r * Math.sin(a),
        z = cz + r * Math.cos(a);
      if (lake(x, z) < 1.02 || nearTrail(x, z) || Math.hypot(x + 4.8, z - 22.1) < 1.8) continue;
      fern(leaves, bed, x, z, 0.21 + 0.38 * next(), next);
      plants++;
    }
    if (plants) pockets.push(leaves.finish("Saumfarne", scene.getObjectByName("Blattfächer").material.map));
  }
  const roots = bark.finish("Brettwurzeln", scene.getObjectByName("Uferfeige").material.map);
  return [roots, ...pockets];
}
