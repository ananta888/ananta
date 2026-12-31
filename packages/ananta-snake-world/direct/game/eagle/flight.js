import { canBoard, airFloor, phase, home, limits, wrap, seatOffset } from "./route.js";
import { clamp } from "../traverse/route.js";

const tau = Math.PI * 2;
const step = (value, target, d) => value + clamp(target - value, -d, d);
function change(b, mode) {
  b.mode = mode;
  b.elapsed = 0;
}
function reset(b) {
  Object.assign(b, {
    ...home,
    mode: "perch",
    owner: null,
    yaw: Math.PI,
    bank: 0,
    pitch: 0,
    speed: 0,
    wing: 0,
    elapsed: 0,
    axes: null,
  });
}
export function bird(game) {
  if (!game.bird) {
    game.bird = {};
    reset(game.bird);
  }
  return game.bird;
}
export function mounted(game, p) {
  return game.bird?.owner === p;
}
function vacant(game, x, z) {
  return ![...game.players.values()].some(
    (p) => !mounted(game, p) && p.y > home.y - 0.55 && Math.hypot(x - p.x, z - p.z) < 0.78,
  );
}
export function releaseSeat(game, p) {
  if (!mounted(game, p)) return;
  const b = game.bird;
  b.owner = null;
  b.axes = null;
  if (["mount", "seated", "exit"].includes(b.mode)) reset(b);
  else if (b.mode !== "land") change(b, "approach");
}
export function command(game, p, m, exact, keys) {
  const b = bird(game);
  if (m.op === "ride" && exact(m, [...keys, "action"])) {
    if (m.action === "mount" && game.lift === 32 && canBoard(p, b) && vacantExceptRider(game, p)) {
      b.owner = p;
      p.jump = false;
      p.until = 0;
      b.last = game.tick;
      change(b, "mount");
    } else if (mounted(game, p)) {
      if (m.action === "launch" && b.mode === "seated") {
        b.last = game.tick;
        change(b, "launch");
      }
      if (m.action === "land" && ["glide", "flap"].includes(b.mode)) change(b, "approach");
      if (m.action === "exit" && b.mode === "seated" && vacant(game, home.x - 1, home.z)) change(b, "exit");
    }
  }
  if (
    m.op === "fly" &&
    mounted(game, p) &&
    ["flap", "glide", "launch"].includes(b.mode) &&
    exact(m, [...keys, "turn", "power", "rise"]) &&
    [m.turn, m.power, m.rise].every((v) => Number.isFinite(v) && Math.abs(v) <= 1)
  ) {
    b.axes = { turn: m.turn, power: m.power, rise: m.rise };
    b.last = game.tick;
  }
}
function vacantExceptRider(game, rider) {
  return ![...game.players.values()].some(
    (p) => p !== rider && p.y > home.y - 0.55 && Math.hypot(home.x - p.x, home.z - p.z) < 0.81,
  );
}
function towards(b, x, y, z, horizontal, vertical) {
  const dx = x - b.x,
    dz = z - b.z,
    n = Math.hypot(dx, dz),
    scale = Math.min(1, (horizontal * 0.05) / Math.max(0.00001, n));
  return { x: b.x + dx * scale, y: step(b.y, y, vertical * 0.05), z: b.z + dz * scale };
}
function turnTo(b, a) {
  const d = clamp(wrap(a - b.yaw), -0.105, 0.105);
  b.yaw = wrap(b.yaw + d);
  b.bank = step(b.bank, -d * 3, 0.062);
}
function steer(game, b) {
  const { turn, power, rise } = game.tick - b.last < 8 && b.axes ? b.axes : { turn: 0, power: 0, rise: 0 };
  const mode = power > 0.14 || rise > 0.04 ? "flap" : "glide";
  if (b.mode !== mode) change(b, mode);
  b.bank = step(b.bank, -0.62 * turn, 0.082);
  b.yaw = wrap(b.yaw - b.bank * 0.143);
  b.speed = step(b.speed, 6.6 + power * 4.15, 0.34);
  const vy = rise * 5.7 + (mode === "glide" ? -0.42 : 0);
  b.pitch = step(b.pitch, clamp(vy * 0.061, -0.38, 0.38), 0.044);
  const dx = b.speed * Math.sin(b.yaw) * 0.05,
    dz = -b.speed * Math.cos(b.yaw) * 0.05;
  let x = clamp(b.x + dx, limits.west, limits.east),
    z = clamp(b.z + dz, limits.north, limits.south);
  // Do not snap vertically when approaching a higher shelf. Stop at its
  // leading edge until the pilot has actually climbed above it.
  if (b.y < airFloor(x, z) - 0.0001) {
    x = b.x;
    z = b.z;
  }
  const y = clamp(b.y + vy * 0.05, airFloor(x, z), limits.ceiling - 0.005);
  if (game.tick - b.last > 240) change(b, "approach");
  return { x, y, z };
}
function flightPath(game, b) {
  if (b.mode === "launch") {
    b.pitch = step(b.pitch, 0.39, 0.042);
    b.speed = step(b.speed, 6, 0.22);
    const next = towards(b, home.x, 14, -16.3, Math.min(5, b.speed), 5.4);
    if (next.y >= 14 && next.z >= -16.31) change(b, "flap");
    return next;
  }
  if (b.mode === "approach") {
    // First clear the obstacle envelope, then turn into a fixed final approach.
    const dx = home.x - b.x,
      dz = -19.2 - b.z,
      d = Math.hypot(dx, dz);
    const altitude = 25.15;
    const ready = b.y >= 25.1;
    turnTo(b, d > 0.3 ? Math.atan2(dx, -dz) : Math.PI);
    b.pitch = step(b.pitch, ready ? 0 : 0.28, 0.04);
    b.speed = step(b.speed, ready ? Math.min(9, d * 3) : 0, 0.55);
    const next = towards(b, home.x, altitude, -19.2, ready ? Math.min(9, d * 4 + 0.4) : 0, 6.2);
    if (d < 0.05 && ready && Math.abs(wrap(b.yaw - Math.PI)) < 0.08 && vacant(game, home.x, home.z))
      change(b, "land");
    return next;
  }
  if (b.mode === "land") {
    turnTo(b, Math.PI);
    b.speed = step(b.speed, 0, 0.4);
    b.pitch = step(b.pitch, b.y > 8 ? -0.2 : 0.05, 0.04);
    if (!vacant(game, home.x, home.z) && b.y < 8) return { x: b.x, y: step(b.y, home.y + 2.7, 0.12), z: b.z };
    const y = step(b.y, home.y, 0.05 * clamp((b.y - home.y) * 2, 0.65, 6.5));
    const z = home.z + clamp((y - home.y) / 16, 0, 1) * 5.78;
    return towards(b, home.x, y, z, 4, 6.5);
  }
  return steer(game, b);
}
function advance(game, b) {
  b.elapsed++;
  if (["launch", "flap", "glide", "approach", "land"].includes(b.mode)) {
    b.wing = (b.wing + (b.mode === "glide" ? 0.051 : b.mode === "launch" ? 0.68 : 0.49)) % tau;
    return flightPath(game, b);
  }
  return home;
}
function driveTo(body, p, target, cap) {
  // Account for three semi-implicit Rapier gravity increments. Every
  // displacement still goes through the dynamic capsule and CCD.
  const dx = target.x - p.x,
    dy = target.y - p.y,
    dz = target.z - p.z;
  const k = Math.min(20, cap / Math.max(0.0001, Math.hypot(dx, dy, dz)));
  body.setLinvel({ x: k * dx, y: k * dy + (17 * 0.05 * 13) / 24, z: k * dz }, true);
}
export function pilot(game, p, body) {
  if (!mounted(game, p)) return false;
  const b = bird(game),
    next = advance(game, b);
  p.yaw = b.yaw;
  p.jump = false;
  if (b.mode === "exit") {
    driveTo(body, p, { x: home.x - 1, y: home.y, z: home.z }, 2.1);
  } else driveTo(body, p, { ...next, y: next.y + seatOffset }, b.mode === "mount" ? 2.2 : 14);
  return true;
}
export function sampleSeat(game, p) {
  if (!mounted(game, p)) return;
  const b = bird(game);
  p.canGrip = false;
  p.mode = "walk";
  if (b.mode === "mount") {
    if (Math.hypot(p.x - home.x, p.y - home.y - seatOffset, p.z - home.z) < 0.03) change(b, "seated");
    else if (b.elapsed > 32) releaseSeat(game, p);
    return;
  }
  if (b.mode === "exit") {
    if ((!p.flight && p.x < home.x - 0.86) || b.elapsed > 28) releaseSeat(game, p);
    return;
  }
  b.x = p.x;
  b.y = p.y - seatOffset;
  b.z = p.z;
  if (b.mode === "land" && Math.hypot(b.x - home.x, b.y - home.y, b.z - home.z) < 0.025) {
    b.axes = null;
    change(b, "seated");
  }
}
export function recover(game) {
  const b = bird(game);
  if (b.owner || b.mode === "perch") return;
  Object.assign(b, advance(game, b));
  if (b.mode === "land" && Math.hypot(b.x - home.x, b.y - home.y, b.z - home.z) < 0.005) reset(b);
}
export function snapshot(game) {
  const b = bird(game);
  return [
    1,
    b.owner?.id ?? -1,
    phase.indexOf(b.mode),
    ...[b.x, b.y, b.z].map((v) => Math.round(v * 100)),
    ...[b.yaw, b.bank, b.pitch].map((v) => Math.round(v * 1000)),
    Math.round(b.speed * 100),
    Math.round(b.wing * 1000),
    Math.min(65535, b.elapsed),
  ];
}
