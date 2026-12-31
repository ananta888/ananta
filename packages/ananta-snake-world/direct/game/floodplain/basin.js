import * as T from "three";
import { relief } from "../biome.js";

const smooth = T.MathUtils.smoothstep;
const clamp = (x) => Math.max(0, Math.min(1, x));

// Map the existing north-to-south ground grid to texel centres. The red
// channel is the signed bed height in [-1.6, .4] m. No second heightfield.
export function gridOf(ground) {
  const p = ground.attributes.position;
  const side = Math.sqrt(p.count),
    x = p.getX(0),
    z = p.getZ(0);
  if (!Number.isInteger(side) || side < 3) throw Error("Bodenraster fehlt");
  const dx = (p.getX(side - 1) - x) / (side - 1),
    dz = (p.getZ(p.count - 1) - z) / (side - 1);
  if (!(dx > 0 && dz > 0)) throw Error("Bodenachsen vertauscht");
  const uv = new T.Vector4(1 / (side * dx), 1 / (side * dz), (0.5 - x / dx) / side, (0.5 - z / dz) / side);
  return { side, dx, dz, x, z, uv };
}

// Project each actual crown onto the valley floor along the scene's key
// light. Composite transmittance in a bounded patch, once per opening.
function shadeCanopy(grid, leaves) {
  const { side, x, z, dx, dz } = grid;
  const light = new Float32Array(side * side).fill(1);
  const matrix = new T.Matrix4(),
    scale = new T.Vector3(),
    center = new T.Vector3();
  for (const mesh of leaves) {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      center.setFromMatrixPosition(matrix);
      scale.setFromMatrixScale(matrix);
      const height = Math.max(0, center.y - 0.6);
      const u = (center.x + (height * 17) / 27 - x) / dx,
        v = (center.z - (height * 4) / 27 - z) / dz;
      const rx = Math.max(0.85, (0.46 * scale.x) / dx),
        ry = Math.max(0.85, (0.49 * scale.y) / dz);
      for (let row = Math.max(0, Math.ceil(v - ry)); row <= Math.min(side - 1, v + ry); row++) {
        const radial = ((row - v) / ry) ** 2;
        for (let col = Math.max(0, Math.ceil(u - rx)); col <= Math.min(side - 1, u + rx); col++) {
          const r = radial + ((col - u) / rx) ** 2;
          if (r < 1) light[row * side + col] *= 1 - 0.29 * (1 - r) ** 2;
        }
      }
    }
  }
  return light;
}

export function catchment(ground, leaves) {
  const grid = gridOf(ground),
    { side, x, z, dx, dz } = grid;
  const { position: p, normal: n } = ground.attributes;
  const light = shadeCanopy(grid, leaves);
  const rgba = new Uint8Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i),
      pz = p.getZ(i),
      h = p.getY(i);
    if (Math.abs(x + (i % side) * dx - px) > 0.0001 || Math.abs(z + Math.floor(i / side) * dz - pz) > 0.0001)
      throw Error("Unerwartete Bodenkoordinaten");
    const slope = 1 - clamp(n.getY(i));
    const deposit = clamp(0.51 + 0.84 * relief(3.9 * px + 6, 3.9 * pz - 11));
    rgba[4 * i] = Math.round(255 * clamp((h + 1.6) / 2));
    rgba[4 * i + 1] = Math.round(255 * light[i]);
    rgba[4 * i + 2] = Math.round(255 * deposit);
    rgba[4 * i + 3] = Math.round(255 * smooth(slope, 0.025, 0.41));
  }
  const map = new T.DataTexture(rgba, side, side);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return { grid, map };
}

// Preserve the underlying pigments (trails, moon cave and root occlusion).
// A shallow shelf grades from wet mineral silt to a drier, seeded meadow.
export function tintBank(ground, { map }) {
  const { position: p, color: src } = ground.attributes;
  const { data } = map.image,
    colors = src.clone();
  const c = new T.Color(),
    silt = new T.Color(0x9d8b63),
    shale = new T.Color(0x465964);
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i),
      wet = 1 - smooth(h, 0.015, 0.52);
    const shade = 1 - data[4 * i + 1] / 255,
      patch = data[4 * i + 2] / 255,
      steep = data[4 * i + 3] / 255;
    c.fromBufferAttribute(src, i);
    const soil = smooth(c.r - c.g, -0.035, 0.13);
    const seed = (patch - 0.5) * (1 - 0.71 * soil);
    c.r *= 0.91 + 0.58 * seed;
    c.g *= 0.94 + 0.34 * seed;
    c.b *= 1.08 - 0.32 * seed;
    c.lerp(silt, wet * (0.32 + 0.34 * patch));
    c.lerp(shale, steep * (0.48 + 0.38 * wet));
    c.multiplyScalar(1 - 0.32 * wet);
    colors.setXYZ(i, c.r * (1 - 0.59 * shade), c.g * (1 - 0.46 * shade), c.b * (1 - 0.18 * shade));
  }
  return colors;
}
