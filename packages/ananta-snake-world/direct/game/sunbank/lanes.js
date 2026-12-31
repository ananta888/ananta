import { paths } from "../stride/paths.js";
import { trail } from "../art/basin.js";

// Sample once while planting. The world still owns all trajectories. Include
// the three roaming variants, then the Detour route out of the landing.
export function lanes() {
  const buckets = new Map();
  for (const [role, path] of paths.entries()) {
    const reserve = [0.49, 0.47, 0.52, 0.45, 1.04][role];
    for (const [mode, len] of [
      [0, path.start.length * 3],
      [1, path.journey?.length ?? 0],
    ]) {
      for (let d = 0; d < len; d += 0.09) {
        const { x, z } = path.point(mode, d);
        if (z < 10) continue;
        const key = Math.floor(x / 3);
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push({ x, z, reserve });
      }
    }
  }
  return (x, z, r) => {
    if (trail(x, z) < 1.17 + r || Math.hypot(x - 1.55, z - 20.8) < 1.15 + r) return false;
    for (let i = Math.floor((x - r - 1.1) / 3); i <= Math.floor((x + r + 1.1) / 3); i++) {
      for (const q of buckets.get(i) ?? []) {
        if ((x - q.x) ** 2 + (z - q.z) ** 2 < (q.reserve + r) ** 2) return false;
      }
    }
    return true;
  };
}
