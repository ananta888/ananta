import * as T from "three";
// A single repeating tile shared by the four bodies. The ridge follows the
// overlapping edge of a scale. Colour comes from the rig's vertex palette.
export function scales() {
  const n = 128,
    bytes = new Uint8Array(4 * n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x / n) * 2,
        v = (y / n) * 2;
      let height = 0;
      for (let row = -1; row <= 2; row++) {
        const dx = u + 0.5 * row - Math.round(u + 0.5 * row);
        const edge = 0.52 - 0.86 * dx * dx;
        const d = v - row - edge;
        const crown = Math.sqrt(Math.max(0, 1 - 4 * dx * dx));
        if (d <= 0 && d > -1.08) {
          const border = Math.exp(-Math.abs(d) * 22);
          const rim = Math.exp(-Math.abs(d + 0.067) * 25);
          height = 0.74 + crown * 0.19 - 0.28 * border + 0.135 * rim + 0.013 * Math.cos(32 * dx);
          break;
        }
      }
      const tone = Math.round(255 * Math.min(1, Math.max(0.35, height)));
      bytes.set([tone, tone, tone, 255], 4 * (y * n + x));
    }
  const map = new T.DataTexture(bytes, n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export function pattern(geometry, material, i) {
  // The seam has coincident positions, weights and normals but distinct UVs.
  const count = geometry.attributes.position.count;
  const uv = [];
  for (let j = 0; j < count; j++) {
    const k = j % 37;
    const ring = (j - k) / 37;
    uv.push((k / 36) * 9, (ring / 176) * [24, 22, 28, 21][i]);
  }
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  material.color.multiplyScalar(1.11);
}
