import { BufferGeometry, Float32BufferAttribute, Color } from "three";
import { relief } from "../biome.js";
import { courses } from "../panorama/courses.js";
const { sin, cos, PI, abs } = Math;

// The walkable bore goes west. Its seaward end opens obliquely to
// the south and the roof tapers back into the hill, behind the crystals.
// Rows proceed from the dark inner wall around the lip to the outer roof.
const ribs = [
  [-29.4, 2.77, 4.59, 0.41],
  [-26.1, 2.91, 4.74, 0.34],
  [-24.2, 2.96, 5.08, 0.46],
  [-22.4, 3.12, 5.31, 0.54],
  [-21.45, 3.25, 5.48, 0.63],
  [-20.85, 3.47, 5.62, 0.83],
  [-20.65, 3.84, 5.96, 0.97],
  [-20.98, 4.24, 6.35, 1.08],
  [-21.62, 4.63, 6.81, 1.16],
  [-22.94, 5.25, 7.23, 1.12],
  [-24.57, 5.81, 7.81, 0.97],
  [-27.52, 6.29, 8.47, 0.84],
  [-30.3, 6.81, 8.76, 0.66],
];

function entrance(point, connect) {
  const steps = 48;
  for (const [j, [cx, w, h, bounce]] of ribs.entries()) {
    for (let i = 0; i <= steps; i++) {
      const angle = (PI * i) / steps,
        arch = sin(angle),
        flank = cos(angle);
      const seam = relief(22 * flank + cx * 1.35, 21 * arch + j * 0.81);
      const exterior = j > 5;
      const flutes = 0.46 * sin(8 * angle + cx * 0.54) + 0.22 * cos(17 * angle + 0.48 * j) + 0.52 * seam;
      const irregular = exterior ? flutes + 0.46 * seam : 0.34 * flutes;
      const port = 1 - abs(j - 6) / 6;
      const x = cx + port * (1.13 * arch - 1.42 * flank + 0.67 * flutes);
      const z = -22 + flank * (w + irregular) + 0.54 * arch * port;
      const y = -0.56 + (h + 0.56 + irregular + 0.55 * flank) * arch ** 0.78;
      const sun = exterior ? Math.max(0, arch - 0.58 * flank) : 0;
      const stone = new Color(exterior ? 0x727d7b : 0x404963);
      stone.r += sun * 0.154;
      stone.g += sun * 0.078;
      stone.b += 0.076 * (1 - sun) * (1 - bounce);
      const moss = exterior ? 0.29 + arch * 0.58 + 0.35 * seam : 0.09;
      point([x, y, z], stone, bounce * (0.95 + 0.19 * seam), moss);
      if (i && j) connect(steps + 1);
    }
  }
}

// Partially buried, fluted ribs break up the contact line at the six
// shelves. Keep the middle of the spillway open and the ascent bank clear.
function shoulders(point, connect) {
  const rings = [
    [0, 0.48],
    [0.52, 1],
    [0.77, 0.84],
    [0.93, 0.63],
    [1, 0.09],
  ];
  for (const [k, path] of courses.entries()) {
    for (let i = 2; i < path.length; i += 2) {
      const [x, y, z, width] = path[i];
      for (const side of [-1, 1]) {
        const base = x + side * 0.49 * width;
        const radius = 0.68 + 0.16 * width;
        const height = 0.39 + 0.23 * cos(i * 4 + k * 3 + side);
        for (const [j, [h, r]] of rings.entries()) {
          for (let n = 0; n <= 12; n++) {
            const angle = (PI * n) / 6,
              layer = relief(k * 12 + sin(angle) * 9, i * 5 + cos(angle) * 7 + 3 * h);
            const scale = r * radius * (1 + 0.33 * layer);
            const px = base + sin(angle) * scale + 0.21 * side * h;
            const py = y - 1.52 + (1.52 + height + 0.34 * layer) * h;
            const pz = z - 0.59 + cos(angle) * scale * 0.71;
            const amber = h * Math.max(0, -sin(angle));
            const pigment = new Color(0x475465);
            pigment.r += 0.14 * amber;
            pigment.g += 0.088 * amber;
            point([px, py, pz], pigment, 0.59 + 0.48 * h, 0.14 + 0.72 * h + 0.27 * layer);
            if (j && n) connect(13);
          }
        }
      }
    }
  }
}
export function carvedBank() {
  const p = [],
    rgb = [],
    uv = [],
    ids = [];
  function point(pos, c, bounce, wet) {
    p.push(...pos);
    rgb.push(c.r, c.g, c.b);
    uv.push(bounce, wet);
  }
  function connect(stride) {
    const d = p.length / 3 - 1,
      c = d - 1,
      b = d - stride,
      a = b - 1;
    ids.push(a, b, d, a, d, c);
  }
  entrance(point, connect);
  shoulders(point, connect);
  const g = new BufferGeometry();
  for (const [key, data, size] of [
    ["position", p, 3],
    ["color", rgb, 3],
    ["uv", uv, 2],
  ])
    g.setAttribute(key, new Float32BufferAttribute(data, size));
  g.setIndex(ids);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
