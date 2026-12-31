import { MathUtils } from "three";
import { follow as original } from "../ananta/poise.js";
export { lift } from "../ananta/poise.js";

// The interpolator switches the mode while the station may still be negative.
// Keep the original hood orientation up to the fork. Transfer its look-ahead
// over one 42 cm preview length before the throat strip samples the neck.
export function follow(neck, row, time, angle) {
  const [mode, mm] = row;
  if (!mode || mm >= 420) return original(neck, row, time, angle);
  const shore = row.slice();
  shore[0] = 0;
  original(neck, shore, time, angle);
  if (mm <= 0) return;
  const from = neck.quaternion.clone();
  original(neck, row, time, angle);
  neck.quaternion.slerp(from, 1 - MathUtils.smoothstep(mm, 0, 420));
}
