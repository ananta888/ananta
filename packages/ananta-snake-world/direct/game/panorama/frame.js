import { MathUtils } from "three";
import { arrivalYaw } from "../lake/arrival.js";

// Limit the composition to the arrival apron. Ease the bearing in polar
// space so a left turn never crosses through the right-hand view and back.
export function frameHarbor(camera, target, p, view) {
  if (view.first || view.panorama || view.lakeFocus || view.still) return;
  const smooth = MathUtils.smoothstep;
  const offset = Math.atan2(Math.sin(view.yaw - arrivalYaw), Math.cos(view.yaw - arrivalYaw));
  const dist = Math.hypot(p.x - 0.425, p.z - 23);
  const position = (1 - smooth(dist, 0.54, 4.2)) * (1 - smooth(Math.abs(view.pitch - 0.032), 0.08, 0.38));
  const weight = position * (1 - smooth(Math.abs(offset), 0.045, 1.91));
  if (!weight) return;
  const portrait = 1 - smooth(camera.aspect, 0.55, 1.41);
  const mix = (a, b) => a + (b - a) * weight;
  const heading = Math.atan2(target.x - camera.position.x, camera.position.z - target.z);
  const angle = heading - (arrivalYaw + 0.344 - 0.208 * portrait) * weight;
  const oldDistance = Math.hypot(target.x - camera.position.x, target.z - camera.position.z);
  let radius = mix(oldDistance, 10.22 + 2.35 * portrait);
  target.set(
    mix(target.x, 0.31 - 1.42 * portrait),
    mix(target.y, 3.54 + 0.33 * portrait),
    mix(target.z, 20.72),
  );
  // The two fixed lamp trees share their foot positions with the world
  // solver. Shorten the boom before entering either trunk during a turn.
  for (const x of [-7.5, 7.5]) {
    const dx = x - target.x,
      dz = 21.7 - target.z;
    const along = -dx * Math.sin(angle) + dz * Math.cos(angle);
    const across = Math.abs(dx * Math.cos(angle) + dz * Math.sin(angle));
    if (along > 1.55 && across < 2.8) {
      const blend = 1 - smooth(across, 1.22, 2.8);
      radius -= Math.max(0, radius - along + 1.4) * blend;
    }
  }
  camera.position.set(
    target.x - radius * Math.sin(angle),
    mix(camera.position.y, 4.72 + 0.66 * portrait - 5 * (view.pitch - 0.032)),
    target.z + radius * Math.cos(angle),
  );
  camera.fov = mix(camera.fov, 48 + 38 * portrait);
  camera.updateProjectionMatrix();
}
