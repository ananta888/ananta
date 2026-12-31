import { Color, MathUtils } from "three";
import { relief } from "../biome.js";
import { lake, nearTrail } from "../valley.js";

// The existing bed's heights and normals stay authoritative for movement,
// the water's absorption field, and rooted plants. Change only dry/wet pigment.
export function strand(scene) {
  const { position: p, color: c } = scene.getObjectByName("Uferboden").geometry.attributes;
  const before = c.array.slice(),
    tint = new Color(),
    wet = new Color(0x314547),
    sand = new Color(0xb79a66);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      h = p.getY(i);
    if (lake(x, z) > 1.24 || Math.abs(x) < 2.45 || h < -0.48 || h > 0.85 || nearTrail(x, z)) continue;
    const wedge = relief(5 * x - 11, 4 * z + 8);
    const stain = 1 - MathUtils.smoothstep(h + 0.13 * wedge, 0.02, 0.46);
    const silt = MathUtils.smoothstep(wedge, -0.32, 0.37);
    const fade = 1 - MathUtils.smoothstep(h, 0.33, 0.79);
    tint
      .fromBufferAttribute(c, i)
      .lerp(sand, 0.38 * fade * silt)
      .lerp(wet, 0.67 * stain);
    c.setXYZ(i, tint.r, tint.g, tint.b);
  }
  c.needsUpdate = true;
  return () => {
    c.array.set(before);
    c.needsUpdate = true;
  };
}
