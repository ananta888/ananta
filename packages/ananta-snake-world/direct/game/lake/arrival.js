import { clamp } from "../valley.js";

// Players enter beside the three guides. Look diagonally across the dock so
// that both hats are to the right of Infinity. Walking and camera share yaw.
export const arrivalYaw = 0.5;
export function frameArrival(camera, target, p, view, atDock) {
  const turn = Math.abs(Math.atan2(Math.sin(view.yaw - arrivalYaw), Math.cos(view.yaw - arrivalYaw)));
  const distance = Math.hypot(p.x - 0.425, p.z - 23);
  const weight =
    !atDock || view.first ? 0 : (1 - clamp((distance - 0.55) / 2.45, 0, 1)) * (1 - clamp(turn / 0.63, 0, 1));
  const narrow = clamp((1.3 - camera.aspect) / 0.84, 0, 1);
  const baseFov = clamp(64 / camera.aspect, 60, 81);
  const fov = baseFov + (60 + 52 * narrow - baseFov) * weight;
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  if (!weight) return;
  const radius = 6.68 - 0.21 * narrow;
  const mix = (v, a) => v + (a - v) * weight;
  const x = -1.67 - 0.52 * narrow,
    z = 21.5;
  camera.position.set(
    mix(camera.position.x, x - Math.sin(view.yaw) * radius),
    mix(camera.position.y, 4 + 0.14 * narrow - (view.pitch - 0.032) * 4),
    mix(camera.position.z, z + Math.cos(view.yaw) * radius),
  );
  target.set(mix(target.x, x), mix(target.y, 2.42), mix(target.z, z));
}
