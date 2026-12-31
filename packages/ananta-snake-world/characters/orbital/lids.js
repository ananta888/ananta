import * as T from "three";

// The approved clip owns Blink. Keep its scalar binding and the original
// iris, including its painted pupil. Correct the chord of the linear morph
// so the moving margin follows the convex cornea all the way to closure.
const columns = 41,
  rows = 14,
  half = columns * rows;
const openings = [0.93, 1.09, 0.98, 0.89, 0.83];
const { sin, cos, PI } = Math;
function pose(p, normals, role, blink, delta) {
  for (let col = 0; col < columns; col++) {
    const a = PI * (col / 40 - 0.5),
      x = sin(a),
      h = cos(a);
    // Outer corners meet first. The upper lid travels further than the lower.
    const gap = Math.max(0, 1 - blink * (1 + 1.6 * x * x));
    const seam = -0.18 * h;
    for (const sign of [-1, 1]) {
      const edge = seam + gap * ((sign > 0 ? openings[role] : -0.78) - seam) - sign * 0.012;
      for (let j = 0; j < rows; j++) {
        const k = (sign > 0 ? half : 0) + j * columns + col,
          u = j / 13;
        const arc = edge * (1 - u) + sign * PI * 0.5 * u;
        const y = h * sin(arc),
          z = h * cos(arc),
          rim = 1 + 0.1 * u ** 3;
        const weight = 1 / Math.hypot(x / 1.055, y / 0.96, z / 0.81);
        p.setXYZ(
          k,
          1.055 * x * rim,
          0.96 * y * rim - (delta ? blink * delta.getY(k) : 0),
          0.81 * z + 0.044 * (1 - u) - (delta ? blink * delta.getZ(k) : 0),
        );
        normals.setXYZ(k, (weight * x) / 1.055, (weight * y) / 0.96, (weight * z) / 0.81);
      }
    }
  }
}
function shape(source, role) {
  const g = source.clone();
  const { position: p, normal, color } = g.attributes;
  if (p.count !== 1638 || !g.morphTargetsRelative || g.index.count !== 8832)
    throw Error("Unbekannte Lidkontur");
  const delta = g.morphAttributes.position[0];
  const closed = p.clone();
  pose(closed, normal, role, 1);
  pose(p, normal, role, 0);
  // A soft fold of the original lid pigment instead of the straight gold
  // strip across the moving edge. The fixed rim rolls back into the socket.
  const hue = new T.Color().fromBufferAttribute(color, columns * 9);
  for (let k = 0; k < 2 * half; k++) {
    const j = Math.floor((k % half) / columns);
    delta.setXYZ(k, 0, closed.getY(k) - p.getY(k), closed.getZ(k) - p.getZ(k));
    if (j > 0) {
      const f = j === 1 ? (role === 1 ? 0.06 : 0.23) : 0.77 + 0.32 * sin((PI * j) / 13);
      color.setXYZ(k, hue.r * f, hue.g * f, hue.b * f);
    }
  }
  for (let j = 0; j <= 9; j++)
    for (let i = 0; i <= 48; i++) {
      const k = 2 * half + j * 49 + i,
        a = (PI * i) / 24,
        t = j / 9;
      const r = 1.09 + 0.45 * t;
      p.setXYZ(k, r * cos(a), r * 0.92 * sin(a), 0.16 - 1.08 * t * t);
      const n = Math.hypot(cos(a), sin(a) / 0.92, 0.58);
      normal.setXYZ(k, cos(a) / n, sin(a) / (0.92 * n), 0.58 / n);
      delta.setXYZ(k, 0, 0, 0);
      const f = 0.7 + 0.3 * sin(a) + 0.21 * cos(PI * t);
      color.setXYZ(k, hue.r * f, hue.g * f, hue.b * f);
    }
  // Both margins and the fixed rim must face out, including under PBR.
  for (let k = 0; k < g.index.count; k += 3) {
    const first = g.index.getX(k);
    if (first >= half && first < 2 * half) continue;
    const b = g.index.getX(k + 1);
    g.index.setX(k + 1, g.index.getX(k + 2));
    g.index.setX(k + 2, b);
  }
  g.boundingSphere = new T.Sphere(new T.Vector3(), 1.86);
  g.boundingBox = null;
  return g;
}

export function fitLid(lid, role) {
  const source = lid.geometry;
  if (lid.morphTargetInfluences?.length !== 1) throw Error("Blinkkanal fehlt");
  const g = shape(source, role);
  lid.geometry = g;
  let previous = 0;
  return {
    update() {
      const blink = lid.morphTargetInfluences[0];
      if (previous === blink) return;
      const { position, normal } = g.attributes;
      pose(position, normal, role, blink, g.morphAttributes.position[0]);
      position.needsUpdate = normal.needsUpdate = true;
      previous = blink;
    },
    restore() {
      lid.geometry = source;
      g.dispose();
    },
  };
}
