import { MathUtils } from "three";
import { arrivalYaw } from "../lake/arrival.js";
import { frameHarbor } from "../panorama/frame.js";

// Only the orbit boom moves. The player's yaw, the axis of the working
// span and the view during a quest, swim, flight or first-person walk stay owned by Meet.
export function bankView(camera, target, p, view) {
  frameHarbor(camera, target, p, view);
  if (view.first || view.still || view.lakeFocus || view.panorama) return;
  const smooth = MathUtils.smoothstep;
  const offset = Math.atan2(Math.sin(view.yaw - arrivalYaw), Math.cos(view.yaw - arrivalYaw));
  const mix =
    (1 - smooth(Math.hypot(p.x - 0.425, p.z - 23), 0.54, 4.2)) *
    (1 - smooth(Math.abs(view.pitch - 0.032), 0.08, 0.38)) *
    (1 - smooth(Math.abs(offset), 0.035, 0.96));
  if (!mix) return;
  const narrow = 1 - smooth(camera.aspect, 0.55, 1.42);
  const a =
    Math.atan2(target.x - camera.position.x, camera.position.z - target.z) - mix * (0.074 + 0.077 * narrow);
  let length =
    Math.hypot(target.x - camera.position.x, target.z - camera.position.z) + mix * (0.39 + 0.77 * narrow);
  target.x += mix * (0.39 + 1.55 * narrow);
  target.z -= mix * (1.18 - 0.25 * narrow);
  target.y += mix * (0.035 - 0.61 * narrow);
  const s = Math.sin(a),
    c = Math.cos(a);
  for (const x of [-7.5, 7.5]) {
    const dx = x - target.x,
      dz = 21.7 - target.z;
    const back = dz * c - dx * s;
    if (back > 1.5)
      length -= Math.max(0, length - back + 1.36) * (1 - smooth(Math.abs(dx * c + dz * s), 1.22, 2.7));
  }
  camera.position.set(
    target.x - length * s,
    camera.position.y - mix * (0.68 - 0.25 * narrow),
    target.z + length * c,
  );
  camera.fov += mix * (4.5 + 1 * narrow);
  camera.updateProjectionMatrix();
}
