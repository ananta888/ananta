import { route, clamp } from "../traverse/route.js";
export const home = Object.freeze({ x: route.x + 0.94, y: route.top, z: route.front - 0.78 });
export const limits = Object.freeze({ west: -13, east: 13, north: -32, south: 12, ceiling: 29 });
export const phase = ["perch", "mount", "seated", "launch", "flap", "glide", "approach", "land", "exit"];
export const airborne = (mode) => ["launch", "flap", "glide", "approach", "land"].includes(mode);
export const saddle = 1.27;
export const hip = 0.79;
export const seatOffset = saddle - hip;
// Keep the whole span on the clear side of the northern basalt and canopy,
// including on a diagonal approach. Coordinates refer to talons above sea level.
export function airFloor(x, z) {
  if (z < -28) return 25;
  if (z < -21) return 22;
  if (z < -17) return 13;
  if (Math.abs(x) > 10 && z > 7) return 16;
  return 8.6;
}
export function canBoard(p, b) {
  return (
    b.mode === "perch" &&
    !p.flight &&
    !p.climbing &&
    Math.abs(p.y - home.y) < 0.055 &&
    p.z <= route.front - 0.08 &&
    Math.hypot(p.x - home.x, p.z - home.z) < 1.55
  );
}
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function readBird(data) {
  const [id, owner, mode, x, y, z, yaw, bank, pitch, speed, wing, elapsed] = data;
  return {
    id,
    owner,
    mode: phase[mode],
    x: x / 100,
    y: y / 100,
    z: z / 100,
    yaw: yaw / 1000,
    bank: bank / 1000,
    pitch: pitch / 1000,
    speed: speed / 100,
    wing: wing / 1000,
    elapsed,
  };
}
export function validBird(data, players) {
  if (!Array.isArray(data) || data.length !== 12 || !data.every(Number.isSafeInteger)) return false;
  const b = readBird(data);
  return (
    b.id === 1 &&
    !!b.mode &&
    (b.owner === -1 || players.some((p) => p[0] === b.owner)) &&
    b.x >= -13.1 &&
    b.x <= 13.1 &&
    b.z >= -32.1 &&
    b.z <= 12.1 &&
    b.y >= 4.5 &&
    b.y <= 29.1 &&
    Math.abs(b.yaw) < 3.15 &&
    Math.abs(b.bank) <= 0.85 &&
    Math.abs(b.pitch) < 0.7 &&
    b.speed >= 0 &&
    b.speed < 15 &&
    b.wing >= 0 &&
    b.wing < 6.29 &&
    b.elapsed >= 0
  );
}
export function blendBird(a, b, f) {
  if (!a || a[1] !== b[1]) return b;
  return b.map((val, i) => {
    if (i < 3 || i === 11) return val;
    const delta = i === 6 || i === 10 ? 1000 * wrap((val - a[i]) / 1000) : val - a[i];
    return a[i] + delta * clamp(f, 0, 1);
  });
}
