import * as T from "three";
import { random } from "../valley.js";

// A linear albedo tile shared by the landings and all moving boards. The
// width follows the long axis of each plank, even when the lift is submerged.
export function timber() {
  const width = 512,
    height = 64,
    pixels = new Uint8Array(width * height * 4),
    rand = random(812),
    { abs, cos, sin, hypot, exp, min } = Math;
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const u = (i + 0.5) / width,
        v = (j + 0.5) / height;
      const knot = hypot((u - 0.29) * 5, v - 0.61);
      const warp = 0.019 * sin(11 * u + v * 3) + 0.043 * cos(6 * u - 2 * v) + 0.14 * exp(-knot * knot * 8);
      const line = sin(92 * (v + warp) + 0.43 * sin(230 * (v + warp)) + 1.1 * cos(9 * u + v * 23));
      const split = exp(-19 * abs(v - 0.31 - warp)) * (1 - T.MathUtils.smoothstep(u, 0.025, 0.27));
      const rim = min(v, 1 - v, u * 9, (1 - u) * 9);
      let value = 192 + 19 * line + 14 * sin(23 * (v + warp)) + 17 * (rand() - 0.5) - 87 * split;
      value += exp(-knot * knot * 6) * (35 * cos(65 * knot) - 50);
      value *= 0.54 + 0.46 * T.MathUtils.smoothstep(rim, 0, 0.052);
      if (rim > 0.03 && rim < 0.058) value += 27;
      // Paired recessed fasteners over the stringers.
      const dx = (min(u, 1 - u) - 0.132) * 9,
        dy = min(v, 1 - v) - 0.235;
      const r = hypot(dx, dy);
      if (r < 0.088) value = r < 0.059 ? 104 - 730 * dy : 52;
      const tone = T.MathUtils.clamp(value, 0, 255);
      pixels.set([tone, tone * 0.958, tone * 0.91, 255], 4 * (j * width + i));
    }
  const map = new T.DataTexture(pixels, width, height);
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.018, roughness: 0.79 });
}

// Use the existing rope batch on the corresponding section of the lift.
// No independent translation, collision surfaces or light sources.
export function lash(put, rod, material, x, z, rope) {
  for (const t of [0.25, 0.5, 0.75]) {
    const lower = rope(t, 0.59),
      upper = rope(t, 0.96);
    put("Seil", rod, material, 0xa9753f, x, (lower + upper) / 2, z + 3.92 * t, 0.019, upper - lower, 0.019);
  }
}
