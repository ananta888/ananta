import { BufferGeometry, Float32BufferAttribute, Vector3, Matrix4, Color } from "three";
import { random } from "../valley.js";

// One ring stack per original stone. Each column has a recessed fault,
// a lip and a bevel, at different elevations. Low stones have worn shoulders.
function strata(tall, next) {
  if (!tall)
    return [
      [-0.98, 0.61, 0.56],
      [-0.21, 0.98, 0.79],
      [0.49 + 0.15 * next(), 0.91, 0.96],
      [0.87, 0.71, 1],
      [0.98, 0.39, 1],
    ];
  const split = -0.18 + 0.34 * next(),
    bite = 0.15 + 0.11 * next();
  return [
    [-0.5, 1.04, 0.59],
    [split - 0.07, 0.99, 0.73],
    [split, 1 - bite, 0.49],
    [split + 0.025, 0.985, 0.79],
    [0.33, 0.945, 0.94],
    [0.435, 0.99, 1],
    [0.485, 0.88, 1],
    [0.5, 0.57, 1],
  ];
}

export function sediment() {
  const pos = [],
    rgb = [],
    uv = [],
    index = [];
  function point(v, c, shade, moss) {
    pos.push(v.x, v.y, v.z);
    rgb.push(c.r, c.g, c.b);
    uv.push(shade, moss);
  }
  function finish() {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new Float32BufferAttribute(rgb, 3));
    g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
  // Directions increase from +Z towards +X. The same ordered ring
  // supplies the base, closed sides and top, without overlapping caps.
  function stone(m, c, tall, trail) {
    const e = m.elements;
    const seed =
      Math.imul(Math.round(e[12] * 1000), 73856093) ^ Math.imul(Math.round(e[14] * 1000), 19349663);
    const next = random(seed);
    const rings = strata(tall, next);
    const size = Math.hypot(e[0], e[2]);
    const n = tall ? 18 : size < 0.48 ? 7 : 10;
    const base = pos.length / 3,
      phase = next() * Math.PI * 2;
    const tilt = (next() - 0.5) * (tall ? 0.07 : 0.32),
      skew = next() * 0.14 - 0.07;
    const fall = (next() * n) | 0;
    const p = new Vector3();
    const rim = [];
    for (let k = 0; k < n; k++) {
      const a = phase + (Math.PI * 2 * (k + 0.25 * (next() - 0.5))) / n;
      const x = Math.sin(a),
        z = Math.cos(a);
      // A broken joint cuts through the whole face. Broad, almost planar
      // facets alternate with small rounded shoulders and short ledges.
      const groove = (k === fall || k === (fall + 7) % n) && tall;
      const corner = 1 / Math.pow(x ** 4 + z ** 4, 0.25);
      const width = (0.87 + 0.13 * next()) * (1 + 0.58 * (corner - 1)) * (groove ? 0.81 : 1);
      const crown = tilt * x + (tall ? 0.021 : 0.073) * (next() - 0.5);
      const seep = 0.5 + 0.5 * Math.sin(3 * a + phase);
      for (const [j, [height, r, exposure]] of rings.entries()) {
        const t = j / (rings.length - 1);
        const radial = width * r * (0.975 + 0.05 * next());
        const y = height + crown * t;
        p.set(radial * x + t * skew, y, radial * z).applyMatrix4(m);
        const moss = tall
          ? (0.11 + 0.78 * seep) * (groove ? 0.91 : 0.58) + 0.78 * Math.max(0, (height - 0.37) / 0.13)
          : 0.51 * seep + 0.66 * Math.max(0, height) - 0.14;
        point(p, c, exposure * (groove ? 0.61 : 0.91 + 0.09 * next()), moss);
        if (tall && j === 5) rim.push(p.clone());
      }
    }
    const rows = rings.length,
      top = pos.length / 3;
    point(p.set(skew, tall ? 0.5 : 1, 0).applyMatrix4(m), c, 1, 0.96);
    point(p.set(0, rings[0][0], 0).applyMatrix4(m), c, 0.45, 0);
    for (let k = 0; k < n; k++) {
      const a = base + k * rows,
        b = base + ((k + 1) % n) * rows;
      for (let j = 1; j < rows; j++) {
        index.push(a + j - 1, b + j - 1, b + j, a + j - 1, b + j, a + j);
      }
      index.push(a + rows - 1, b + rows - 1, top, b, a, top + 1);
    }
    if (tall) trail(rim, next, m);
  }
  function bake(batch, trail) {
    const m = new Matrix4(),
      c = new Color();
    for (let i = 0; i < batch.count; i++) {
      batch.getMatrixAt(i, m);
      batch.getColorAt(i, c);
      stone(m, c, batch.name === "Schiefer", trail);
    }
    return finish();
  }
  return { bake };
}
