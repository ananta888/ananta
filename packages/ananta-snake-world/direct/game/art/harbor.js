import * as T from "three";
import { terrain } from "../valley.js";

// Inlays follow the ground. The walking surface and the winch stay where
// they are in the room solver, even when the decorative compass is hidden.
export function paving(batch, m) {
  const z = 23.38,
    y = terrain(0, z),
    disk = new T.CylinderGeometry(1, 1, 1, 48),
    spoke = new T.BoxGeometry(1, 1, 1),
    point = new T.ConeGeometry(1, 1, 4),
    put = batch.place;
  const layer = (key, mat, color, r, dy) => put(key, disk, mat, color, 0, y + dy, z, r, 0.038, r);
  layer("Kante", m.gold, 0xc17b35, 1.04, 0.016);
  layer("Einlage", m.wood, 0x6e3c21, 0.954, 0.038);
  layer("Kompass", m.gold, 0xe7a350, 0.76, 0.045);
  layer("Rosette", m.wood, 0x793f17, 0.712, 0.055);
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * i) / 4,
      dx = Math.sin(a),
      dz = Math.cos(a);
    put(
      "Windrose",
      point,
      m.gold,
      i % 2 ? 0xb97831 : 0xffcd6c,
      0.38 * dx,
      y + 0.086,
      z + 0.38 * dz,
      0.144,
      i % 2 ? 0.28 : 0.67,
      0.028,
      a,
      Math.PI / 2,
    );
    put("Beschlag", disk, m.gold, 0xfcc46e, 0.852 * dx, y + 0.064, z + 0.852 * dz, 0.042, 0.026, 0.042);
    if (i % 2 !== 0) continue;
    for (let j = 0; j < 3; j++) {
      const x = dx * (1.16 + j * 0.35),
        v = z + dz * (1.16 + j * 0.35);
      put("Wegzeichen", spoke, m.wood, 0xa05e2d, x, terrain(x, v) + 0.025, v, 0.34, 0.047, 0.29, a);
    }
  }
  layer("Kern", m.gold, 0xf8b966, 0.16, 0.106);
}
