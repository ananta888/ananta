import { MathUtils } from "three";
import { paths, heading, wrap } from "../../direct/game/stride/paths.js";

const smooth = MathUtils.smoothstep;
const speeds = [57, 68, 85, 54, 64];
const lead = [0.43, 0.29, 0.55, 0.32, 0.62];

// Read the bend from the path that generated the room snapshot. Compare
// secants rather than consecutive display frames. A paused or late joining
// viewer evaluates the same gesture, including near ±pi and route changes.
function sample(i, mode, distance, yaw) {
  const path = paths[i];
  const p = path.point(mode, distance);
  const next = path.point(mode, distance + lead[i]);
  const last = path.point(mode, distance - lead[i]);
  const bend = wrap(heading(p, next) - heading(last, p));
  // The head tracks a longer chord than the 26 cm span used to orient
  // the root. Counter short yaw spikes without changing the route.
  const forward = heading(next, path.point(mode, distance + lead[i] * 1.48));
  const gaze = Math.tanh(wrap(forward - heading(p, next)) * 1.6);
  return {
    bend: Math.tanh(bend * 1.35),
    gaze,
    level: 0.19 * Math.tanh(wrap(heading(last, next) - yaw) / 0.19),
  };
}

function blend(a, b, f) {
  return {
    bend: MathUtils.lerp(a.bend, b.bend, f),
    level: MathUtils.lerp(a.level, b.level, f),
    gaze: MathUtils.lerp(a.gaze, b.gaze, f),
  };
}
// Successive excursions vary at the start of each circuit. At their shared
// departure tangent the new mode no longer includes a lap number. Ease into
// one common sightline on both sides until the next route is known.
export function course(i, mode, s, yaw) {
  const path = paths[i];
  if (!path.journey) return sample(i, mode, s, yaw);
  if (!mode) {
    const lap = Math.round(s / path.start.length),
      local = s - lap * path.start.length;
    const span = 1.48 * lead[i];
    if (lap && Math.abs(local) < span) {
      const common = sample(i, 0, local, yaw);
      if (local === 0) return common;
      return blend(common, sample(i, 0, s, yaw), smooth(Math.abs(local), 0, span));
    }
    return sample(i, 0, s, yaw);
  }
  if (s >= lead[i]) return sample(i, 1, s, yaw);
  const a = sample(i, 0, s, yaw);
  if (s <= 0) return a;
  return blend(a, sample(i, 1, s, yaw), smooth(s, 0, lead[i]));
}

// Values in radians, additive to the approved neck clip. Head turns are
// shared between the upper neck and the supporting joints. "reach" is
// the longer gaze preview. "brace" is the share borne by the neck base.
export function intent(i, row, water = 0) {
  const [mode, mm, yaw, look, attention, pace] = row;
  const watching = smooth(attention, 0, 100);
  const moving = smooth(pace, 0, speeds[i]);
  const { bend: turn, level, gaze } = course(i, mode, mm / 1000, yaw / 1000);
  const target = look / 650;
  const bend = turn * moving * (1 - 0.65 * watching);
  const ahead = (turn * 0.32 + gaze * 0.68) * moving * (1 - 0.65 * watching);
  const lift = watching * (1 - moving);
  const glance = target * watching;
  switch (i) {
    case 0:
      // Ananta orientates the gaze before turning the heavy spread hood.
      return {
        reach: 0.14 * ahead + 0.11 * target * (1 - watching),
        yaw: 0.84 * level + 0.095 * bend + 0.07 * glance,
        pitch: -0.067 * lift + 0.022 * moving,
        roll: -0.045 * bend,
        brace: 0.31,
      };
    case 1:
      // Luna cocks her head towards a visitor, then eases out of the tilt.
      return {
        reach: 0.085 * ahead + 0.05 * glance,
        yaw: 0.71 * level + 0.075 * bend - 0.14 * glance,
        pitch: -0.048 * watching + 0.027 * moving,
        roll: (0.14 - 0.09 * target) * lift - 0.036 * bend,
        brace: 0.46,
      };
    case 2:
      // Infinity tracks a bend early, banks into it and levels on stopping.
      return {
        reach: 0.15 * ahead,
        yaw: 0.57 * level + 0.16 * bend - 0.11 * glance,
        pitch: 0.036 * moving - 0.038 * lift,
        roll: -0.144 * bend,
        brace: 0.58,
      };
    case 3:
      // Vasuki keeps the crown level and raises the chin on attention.
      return {
        reach: 0.063 * ahead + 0.032 * glance,
        yaw: 0.87 * level + 0.048 * bend - 0.24 * glance,
        pitch: -0.076 * watching,
        roll: 0.059 * glance - 0.018 * bend,
        brace: 0.23,
      };
    case 4:
      // Kurma looks into the turn on land. In water the neck extends
      // forward, with the head counter-rotating above the shell.
      return {
        reach: 0.064 * ahead,
        yaw: 0.68 * level + 0.068 * bend + 0.07 * glance,
        pitch: -0.055 * lift - 0.096 * water,
        roll: -0.025 * bend,
        brace: 0.44,
      };
    default:
      throw Error("Figur fehlt");
  }
}
