import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";

// Draw fine, tapering chains of leaflets from the actual lip vertices.
// Fixed in world space. No camera-facing sprites or animation buffers.
export function curtains() {
  const position = [],
    color = [],
    uv = [],
    index = [];
  function trail(rim, next, m) {
    const center = new Vector3().setFromMatrixPosition(m);
    for (const root of rim) {
      const radial = root.clone().sub(center).setY(0).normalize();
      if (radial.z < -0.5 || next() > 0.46) continue;
      const runs = 2 + Math.floor(next() * 6);
      const r = 0.11 + 0.14 * next();
      const p = root.clone(),
        phase = next() * 6;
      for (let j = 0; j <= runs; j++) {
        const w = r * (1 - (0.89 * j) / runs);
        const start = position.length / 3;
        const light = 0.92 - (0.51 * j) / runs;
        for (const s of [-1, 1]) {
          position.push(p.x + s * radial.z * w, p.y, p.z - s * radial.x * w);
          color.push(0.116 * light, 0.283 * light, 0.022 * light);
          uv.push(s < 0 ? 0.01 : 0.99, j % 2 ? 0.01 : 0.99);
        }
        if (j) index.push(start - 2, start, start + 1, start - 2, start + 1, start - 1);
        const wave = 0.065 * Math.sin(phase + j * 1.3);
        p.addScaledVector(radial, j === 0 ? 0.135 : 0.012);
        p.x += radial.z * wave;
        p.z -= radial.x * wave;
        p.y -= 0.31 + next() * 0.23;
      }
    }
  }
  function finish() {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(position, 3));
    g.setAttribute("color", new Float32BufferAttribute(color, 3));
    g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
  return { trail, finish };
}
