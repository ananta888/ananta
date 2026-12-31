import * as T from "three";
import { paths, heading, wrap } from "../../direct/game/stride/paths.js";
const smooth = T.MathUtils.smoothstep;

// Assign weight by speed and attention. Keep the same path and fixed segment
// lengths. The rise tapers into the existing solver's contact patch.
export function lift(row, t) {
  const moving = smooth(row[5], 0, 66),
    focus = row[4] / 100;
  return 0.116 - 0.016 * moving + 0.046 * focus + 0.005 * Math.sin(1.7 * t) * (1 - 0.46 * moving);
}

export function follow(neck, row, time, angle) {
  const [mode, mm, yaw, look, interest, pace] = row;
  const s = mm / 1000,
    path = paths[0],
    ahead = path.point(mode, s + 0.42),
    back = path.point(mode, s - 0.32);
  const turn = T.MathUtils.clamp(wrap(heading(back, ahead) - yaw / 1000), -0.27, 0.27);
  const moving = smooth(pace, 0, 66),
    listen = interest / 100;
  const lead = turn * 0.55;
  const pitch = 0.07 + 0.009 * moving - 0.045 * listen + 0.013 * Math.sin(time * 1.77) * (1 - 0.4 * moving);
  // Eyes acquire a nearby visitor first. Transfer sustained focus to the head.
  const attention = (0.065 * look) / 1000 + 0.365 * Math.sign(look) * smooth(Math.abs(look), 178, 650);
  const lean = -0.23 * lead - 0.12 * attention + 0.011 * Math.cos(1.47 * time);
  neck.rotation.set(pitch, yaw / 1000 + lead + attention, lean, "YXZ");
  neck.rotateY(angle);
}
