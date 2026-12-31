import { BoxGeometry } from "three";
import { bridge } from "../valley.js";

// A bowed frame below each bay, with two longitudinal stringers and
// diagonal knee braces. Split the frame exactly at the lift boundaries.
export function truss(fixed, lift, wood) {
  const beam = new BoxGeometry();
  for (const side of [-1, 1]) {
    for (let i = -5; i < 5; i++) {
      const origin = i * 3.92;
      const put = Math.abs(origin + 1.96) < 15.68 ? lift : fixed;
      function brace(x, z0, y0, z1, y1, w, h) {
        const length = Math.hypot(z1 - z0, y1 - y0);
        put(
          "Tragwerk",
          beam,
          wood,
          0x6a3b22,
          x,
          (y0 + y1) / 2,
          (z0 + z1) / 2,
          w,
          h,
          length + 0.014,
          0,
          -Math.atan2(y1 - y0, z1 - z0),
        );
      }
      const top = (t) => bridge(origin + t * 3.92) - 0.264;
      for (let j = 0; j < 4; j++) {
        const a = j / 4,
          b = a + 0.25;
        const arc = (t) => top(t) - 0.05 - 0.89 * (2 * t - 1) ** 2;
        brace(1.34 * side, origin + 3.92 * a, top(a), origin + 3.92 * b, top(b), 0.205, 0.162);
        brace(1.67 * side, origin + 3.92 * a, arc(a), origin + 3.92 * b, arc(b), 0.145, 0.147);
      }
      // Tie each post directly into the longitudinal beams.
      for (const t of i === 4 ? [0, 0.5, 1] : [0, 0.5]) {
        const z = origin + t * 3.92;
        put("Tragwerk", beam, wood, 0x80472a, side * 0.903, bridge(z) - 0.422, z, 1.81, 0.171, 0.22);
      }
    }
  }
}
