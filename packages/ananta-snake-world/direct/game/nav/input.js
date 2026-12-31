import { floor as walkable, greetings, routes, bridge, clamp, lake } from "../valley.js";
import { relief } from "../biome.js";
import { createHash } from "node:crypto";

// The published Detour corridors were baked on the original valley.
// Keep its height function separate from the current riverbed solver.
export function terrain(x, z) {
  const rim = clamp((lake(x, z) - 0.84) * 9, 0, 1);
  const garden = clamp((x - 19) / 16, 0, 1) * clamp((14 - z) / 18, 0, 1);
  return (
    -1.6 +
    rim *
      (2.2 +
        3 * garden +
        (0.26 + 0.48 * clamp((Math.abs(x) - 18) / 16, 0, 1)) * relief(x, z) +
        clamp((Math.abs(x) - 34) / 10, 0, 1) * 1.6)
  );
}

function floor(x, z, raised) {
  if (walkable(x, z, raised) === null) return null;
  if (Math.abs(x) < 1.64 && Math.abs(z) < 20 && (raised || Math.abs(z) >= 16)) return bridge(z);
  return terrain(x, z);
}

// All patrols are closed. The ferry gap stays blocked even if the bridge opens mid-journey.
export function navInput() {
  const data = [];
  for (let z = -39; z <= 41; z += 0.25)
    for (let x = -44; x <= 44; x += 0.25) {
      const y = floor(x, z, false);
      data.push(y === null ? -9 : +y.toFixed(4));
    }
  for (const [i, loop] of routes.entries()) {
    const points = [greetings[i], ...loop, loop[0]];
    const xyz = ([x, z]) => [x, terrain(x, z), z];
    for (let n = 1; n < points.length; n++) data.push(...xyz(points[n - 1]), ...xyz(points[n]));
  }
  const input = data.join(" ") + "\n";
  return { input, sha256: createHash("sha256").update(input).digest("hex") };
}
