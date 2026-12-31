import { Color, Vector3, Sphere } from "three";

// Fitted from the two independent orbital sections of each approved GLB.
// Yaw, pitch and inset in local radii, then width, height, relief and pigment.
const fits = [
  [[-0.36, 0.09, 0.024], [0.13, 0.02, 0.025], 0.88, 0.75, 0.73, 0x214873],
  [[-0.12, 0.04, -0.018], [0.1, 0.04, -0.018], 0.93, 0.84, 0.9, 0x966b9b],
  [[0.25, 0.04, -0.068], [0.16, -0.02, -0.018], 1, 0.88, 0.94, 0x658237],
  [[0.12, 0.04, 0.034], [0.12, 0.18, 0.12], 0.98, 0.82, 0.86, 0x435277],
  [[-0.16, 0.16, -0.064], [0.16, 0.11, 0.015], 1, 0.92, 0.94, 0x5c6070],
];
const { sin, cos, PI } = Math;
export function contour(root, role, side) {
  const socket = root.getObjectByName("Socket" + side),
    lid = root.getObjectByName("Lid" + side);
  const original = socket.clone(false);
  const [left, right, x, y, z, tint] = fits[role];
  const [yaw, pitch, depth] = side ? right : left;
  socket.rotateY(yaw).rotateX(pitch);
  socket.translateZ(-depth * socket.scale.z);
  socket.scale.multiply(new Vector3(x, y, z));
  const g = lid.geometry,
    { position: p, normal: n, color: c } = g.attributes;
  if (p.count !== 1638) throw Error("Lidrand fehlt");
  const pigment = new Color(tint),
    ink = new Color(0x171323),
    gold = new Color(0xcb933c);
  // Upper and lower mobile plates still follow the GLB blink. Keep a narrow
  // lash at their free margins, bringing the facial pigment up to its edge.
  for (let k = 0; k < 1148; k++) {
    const j = Math.floor((k % 574) / 41),
      upper = k >= 574;
    const shade = pigment.clone().multiplyScalar((upper ? 1 : 0.76) * (0.85 + 0.14 * sin(j * 0.46)));
    if (j === 0 || (j === 1 && upper)) shade.lerp(ink, role === 1 ? 0.96 : 0.81);
    c.setXYZ(k, shade.r, shade.g, shade.b);
  }
  // Reuse the fixed 49 x 10 strip as an almond-shaped supraorbital fold.
  // Roll it into the cheek instead of ending in a round black collar.
  const normal = new Vector3();
  for (let j = 0; j <= 9; j++)
    for (let a = 0; a <= 48; a++) {
      const k = 1148 + j * 49 + a,
        u = (a * PI) / 24,
        t = j / 9;
      const h = sin(u),
        w = cos(u),
        brow = Math.max(0, h),
        outer = Math.max(0, (side ? 1 : -1) * w);
      const length = 1.01 + t * (0.56 + 0.61 * outer);
      const height = (h > 0 ? 0.775 : 0.68) + t * (0.64 + 0.24 * brow);
      const ridge = sin(PI * t) * (0.12 + 0.26 * brow);
      const lip = 0.31 + 0.34 * h * h + 0.046 * brow;
      const inset = role === 0 && !side ? 1.65 * outer : 0;
      p.setXYZ(
        k,
        w * length,
        h * height * (1 - 0.18 * w * w) + 0.16 * outer * t,
        lip + ridge - (1.4 + inset) * t * t,
      );
      normal.set(w * (0.23 + t), h * (0.41 + t), 0.92 - 0.57 * t).normalize();
      n.setXYZ(k, normal.x, normal.y, normal.z);
      const shade = pigment.clone().multiplyScalar(0.77 + 0.25 * h + 0.31 * sin(PI * t));
      if (!j) shade.lerp(ink, 0.55);
      if (role === 1 && j <= 1) shade.lerp(ink, Math.min(1, brow * 0.75 + outer * 0.48));
      if ((role === 3 || role === 0) && j === 3) shade.lerp(gold, brow * (role === 3 ? 0.92 : 0.43));
      c.setXYZ(k, shade.r, shade.g, shade.b);
    }
  g.boundingSphere = new Sphere(new Vector3(), 4);
  return () => {
    socket.scale.copy(original.scale);
    socket.position.copy(original.position);
    socket.quaternion.copy(original.quaternion);
  };
}
