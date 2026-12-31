import * as T from "three";
import { texture } from "../art/surfaces.js";

// Rasterise a midrib with alternating, arched leaflets in blade space.
// Colour and opacity share the existing compact renderer's texture path.
function leaflets(trailing) {
  const n = 128,
    pixels = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const t = (y + 0.5) / n,
        u = (2 * (x + 0.5)) / n - 1;
      const s = trailing ? 1 - t : t;
      const mid = trailing ? 0.086 * Math.sin(6.283 * s) : 0.032 * Math.sin(5.1 * s);
      const lateral = u - mid,
        r = Math.abs(lateral);
      const course =
        s * (trailing ? 3.7 : 10.4) + (lateral > 0 ? 0.46 : 0) - r * (trailing ? 0.44 : 0.68) - 0.21 * r * r;
      const line = course - Math.round(course);
      const reach = trailing
        ? 0.74 + 0.16 * Math.cos(Math.round(course) * 2.34)
        : 0.9 - 0.11 * s + 0.06 * Math.sin(18 * s);
      const width = (trailing ? 0.53 : 0.43) * Math.sqrt(Math.max(0, 1 - ((r - 0.41) / 0.53) ** 2));
      const rib = r < (trailing ? 0.069 : 0.054);
      const blade = r < reach && Math.abs(line) < width && s > 0.04 && s < 0.987;
      const tone = rib
        ? 0.91
        : 0.58 + 0.17 * s + 0.11 * Math.cos(6.28 * line) + 0.11 * r + 0.08 * Math.sin(39 * s + 8 * r);
      pixels.set(
        [
          Math.min(255, 235 * tone),
          Math.min(255, 247 * tone),
          Math.min(255, 212 * tone),
          rib || blade ? 255 : 0,
        ],
        4 * (y * n + x),
      );
    }
  return texture(pixels, n);
}

function fern(source) {
  const g = source.clone(),
    p = g.attributes.position,
    uv = [];
  if (p.count !== 60) throw Error("Farngeometrie unbekannt");
  for (let i = 0; i < p.count; i++) {
    const j = Math.floor(i / 10),
      side = i % 2 ? 1 : -1,
      t = Math.floor((i % 10) / 2) / 4;
    const a = j * 2.4 + 0.24 * Math.sin(j * 3.1) * t;
    const reach = (0.46 + 0.47 * (0.5 + 0.5 * Math.cos(j * 2.41))) * t;
    const arch = (0.47 + 0.28 * Math.sin(j * 4.3)) * Math.sin(2.07 * t) + 0.18 * t;
    const width = 0.19 * Math.sin(Math.PI * (0.048 + 0.92 * t)) ** 0.78;
    p.setXYZ(
      i,
      Math.cos(a) * reach + side * Math.sin(a) * width,
      arch + side * 0.21 * width,
      Math.sin(a) * reach - side * Math.cos(a) * width,
    );
    uv.push(0.01 + 0.98 * (i % 2), 0.01 + 0.98 * t);
  }
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// Two crossed, fixed planes per old octahedron. These never face the
// viewer and keep their original positions and taper along the vines.
function hanging() {
  const g = new T.BufferGeometry(),
    p = [],
    uv = [],
    idx = [];
  for (const a of [0.28, 1.87]) {
    const dx = 0.88 * Math.cos(a),
      dz = 0.88 * Math.sin(a),
      k = p.length / 3;
    for (const sign of [-1, 1])
      for (const side of [-1, 1]) {
        p.push(side * dx, sign * 1.16, side * dz);
        uv.push(side < 0 ? 0.01 : 0.99, sign < 0 ? 0.01 : 0.99);
      }
    idx.push(k, k + 1, k + 3, k, k + 3, k + 2);
  }
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function lace(scene) {
  const plants = scene.children.filter(
    (m) => m.isInstancedMesh && m.name === "Farn" && m.geometry.attributes.color,
  );
  const vines = scene.children.filter((m) => m.isInstancedMesh && m.name === "Ranken");
  if (!plants.length || !vines.length) throw Error("Uferbewuchs fehlt");
  const originals = [],
    owned = [];
  for (const [list, trailing] of [
    [plants, false],
    [vines, true],
  ]) {
    const mesh = trailing ? hanging() : fern(plants[0].geometry);
    const material = new T.MeshLambertMaterial({
      map: leaflets(trailing),
      side: T.DoubleSide,
      alphaTest: 0.32,
      vertexColors: !trailing,
    });
    owned.push(mesh, material, material.map);
    for (const m of list) {
      originals.push([m, m.geometry, m.material]);
      m.geometry = mesh;
      m.material = material;
      m.computeBoundingSphere();
    }
  }
  return () => {
    for (const [m, g, mat] of originals) {
      m.geometry = g;
      m.material = mat;
      m.computeBoundingSphere();
    }
    for (const item of owned) item.dispose();
  };
}
