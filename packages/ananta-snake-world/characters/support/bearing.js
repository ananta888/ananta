import { lift, follow } from "../gesture/approach.js";
import { meshFloor } from "./floor.js";
import { terrain } from "../../direct/game/valley.js";
export const ground = meshFloor(terrain);

// The underside follows the arc measured from the skull. Taper the lift into
// a flat contact patch, so a change of pace cannot snap the head downward.
export function bearing(i, row, time) {
  if (i === 0) return lift(row, time);
  const attention = row[4] / 100;
  const breath = Math.sin(1.7 * time + 0.9 * i);
  return [0.128, 0.111, 0.108, 0.103][i] + [0.049, 0.045, 0.046, 0.04][i] * attention + 0.009 * breath;
}
export function height(h, s, r) {
  const span = Math.max(0.358, 1.98 * h);
  const fall = Math.max(0, 1 - s / span);
  return r * 0.92 * 1.01 + h * fall * fall * (3 - 2 * fall);
}
export function expression(neck, i, row, t, angle) {
  if (i === 0) return follow(neck, row, t, angle);
  const interest = row[4] / 100,
    look = row[3] / 1000;
  const rest = [0.065, -0.084, -0.079, -0.18][i];
  const phase = t * [1.45, 1.81, 2.1, 1.25][i] + i * 1.33;
  const nod = 0.026 * Math.sin(phase) + interest * 0.042 * Math.sin(1.63 * phase);
  const search = 0.035 * Math.sin(0.69 * phase) * (0.85 - interest * 0.53);
  const listen = -look * 0.155 + (0.02 + 0.034 * interest) * Math.cos(0.88 * phase);
  neck.rotation.set(rest + nod - 0.069 * interest, row[2] / 1000 + look + search, listen, "YXZ");
  neck.rotateY(angle);
}
