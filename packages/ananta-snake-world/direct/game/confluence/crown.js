import { MathUtils } from "three";
import { relief } from "../biome.js";

const { sin, cos, PI } = Math;
// Cross-sections from the inside of the vault to the ridge behind it.
// At the lake-facing lip the roof must extend past the inherited shore
// rock at x = -19.8. The ground and the walkable inner bore stay in place.
const ledges = [
  [-20.72, 5.26, 3.39],
  [-19.68, 5.42, 3.61],
  [-18.58, 5.85, 4.12],
  [-17.96, 7.07, 4.71],
  [-18.34, 8.29, 5.37],
  [-19.87, 9.16, 5.72],
  [-23.63, 9.56, 6.05],
  [-27.41, 9.24, 6.41],
  [-30.3, 8.83, 6.81],
];

export function fitRoof(geometry) {
  const { position: p, uv, color } = geometry.attributes;
  const stride = 49;
  if (p.count !== 13 * stride + 12 * 65 || geometry.index.count !== 6912)
    throw Error("Unbekanntes Gewölbeprofil");
  for (const [j, [x, height, radius]] of ledges.entries()) {
    for (let i = 0; i < stride; i++) {
      const index = (j + 4) * stride + i;
      const a = (PI * i) / (stride - 1);
      const flank = cos(a),
        arch = sin(a);
      const shoulder = MathUtils.smoothstep(arch, 0.18, 0.81);
      const forward = MathUtils.smoothstep(j, 0, 3) * (1 - MathUtils.smoothstep(j, 4, 8));
      const groove = relief(18 * flank + 0.4 * j, 3.4 * j + 4 * arch);
      const flute = 0.47 * cos(11 * a + j * 0.2) + 0.28 * sin(17 * a) + 0.5 * groove;
      const lip = x - 1.23 * flank + forward * (0.63 * flute + 0.46 * sin(4 * a));
      const y = (height + 0.56 + (0.27 + forward * 0.55) * flute + 0.51 * flank) * arch ** 0.78 - 0.56;
      const z = -22 + flank * (radius + 0.4 * flute) + 0.47 * arch;
      p.setXYZ(
        index,
        MathUtils.lerp(p.getX(index), lip, shoulder),
        MathUtils.lerp(p.getY(index), y, shoulder),
        MathUtils.lerp(p.getZ(index), z, shoulder),
      );
      // Recesses remain cool, upper ledges hold damp colonies of moss.
      if (j >= 3) {
        const mat = shoulder * MathUtils.smoothstep(j, 2, 5);
        uv.setY(index, MathUtils.lerp(uv.getY(index), 0.82 + 0.39 * groove, mat));
        color.setX(index, color.getX(index) + mat * 0.052);
      }
    }
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
}

// Break up the saturated sheet at the base of each drop. Do not disturb
// the shared topological seam, phase, transit time or depth of the shelves.
export function foamChannels(geometry) {
  const { current, uv } = geometry.attributes;
  for (let i = 0; i < current.count; i++) {
    const phase = current.getX(i);
    const lane = uv.getX(i) * current.getY(i);
    const wash = 0.63 + 0.23 * sin(10 * lane + phase) + 0.12 * cos(22 * lane - phase);
    current.setW(i, current.getW(i) * wash);
  }
}
