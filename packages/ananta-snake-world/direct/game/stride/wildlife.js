import { paths, locate, heading, wrap } from "./paths.js";
import { clamp, walls, trees } from "../valley.js";
const speeds = [0.54, 0.64, 0.79, 0.51, 0.61];
const step = (x, y, n) => x + clamp(y - x, -n, n);
function create() {
  return paths.map((_, i) => ({
    mode: 0,
    s: 0,
    speed: 0,
    yaw: locate(i, 0, 0).yaw,
    look: 0,
    attention: 0,
    next: 78 + i * 17,
    rest: 7 + 4 * i,
    visits: 0,
    ...locate(i, 0, 0),
  }));
}
function residents(game) {
  if (!game.residents) {
    game.residents = create();
    sync(game);
  }
  return game.residents;
}
function sync(game) {
  for (const g of game.guides) {
    const { x, y, z, yaw } = game.residents[g.id];
    Object.assign(g, { x, y, z, yaw });
  }
}
export function clear(i, p) {
  if (i < 4 && p.y < 0.025) return false;
  if (walls.some(([x, z, a, b]) => p.x > x - 0.17 && p.z > z - 0.17 && p.x < a + 0.17 && p.z < b + 0.17))
    return false;
  return !trees.some(
    (t) => Math.abs(p.x - t.x) < 1.15 && Math.hypot(p.x - t.x, p.z - t.z) < 0.16 + t.r * 0.32,
  );
}
function advance(game, g, i, all) {
  const path = paths[i],
    t = game.tick;
  let nearest = null,
    d = Infinity;
  for (const p of game.players.values()) {
    const range = Math.hypot(g.x - p.x, g.z - p.z);
    if (range < d) {
      nearest = p;
      d = range;
    }
  }
  const passing = g.mode === 1 && g.s < path.journey.length;
  if (t >= g.next) {
    const visit = ++g.visits;
    g.rest = t + 18 + ((visit * 19 + i * 11) % 34);
    g.next = g.rest + 83 + ((visit * 37 + i * 41) % 88);
  }
  // Only accepted quest state can trigger acknowledgement. No dialogue text
  // or participant identity is included in the world protocol.
  const conversation = [
    game.progress >= 1,
    game.progress >= 3,
    game.progress >= 5,
    (game.lakeStep ?? 0) >= 1,
    (game.lakeStep ?? 0) >= 2,
  ][i];
  if (conversation && !g.answered) {
    g.answered = true;
    g.rest = Math.max(g.rest, t + 24);
  }
  const notice = d < 2.1,
    alert = notice || t < g.rest;
  const desired =
    t < g.rest && !passing
      ? 0
      : passing
        ? i === 0
          ? 0.67
          : 1.55
        : speeds[i] * (notice ? 0.57 : 1) * (0.93 + 0.13 * Math.sin(0.071 * t + 2 * i));
  g.speed = step(g.speed, desired, 0.046);
  let s = g.s + 0.05 * g.speed,
    mode = g.mode;
  if (!mode && i < 3 && game.progress) {
    const exit = (Math.floor(g.s / path.start.length) + 1) * path.start.length;
    if (s >= exit) {
      s -= exit;
      mode = 1;
    }
  }
  if (mode && s > path.length + path.patrol.length + 4) s -= path.patrol.length;
  if (!mode && s > path.start.length * 4) s -= 3 * path.start.length;
  const next = locate(i, mode, s);
  const avoid = (o, gap) =>
    Math.hypot(next.x - o.x, next.z - o.z) < gap &&
    Math.hypot(next.x - o.x, next.z - o.z) < Math.hypot(g.x - o.x, g.z - o.z);
  const stop =
    !clear(i, next) ||
    all.some((o, j) => j !== i && avoid(o, i === 4 || j === 4 ? 1.06 : 0.45)) ||
    [...game.players.values()].some((p) => Math.abs(p.y - next.y) < 1.3 && avoid(p, i === 4 ? 1.12 : 0.45));
  if (stop) g.speed = 0;
  else Object.assign(g, { mode, s, x: next.x, y: next.y, z: next.z });
  g.yaw = wrap(g.yaw + clamp(wrap(next.yaw - g.yaw), -0.108, 0.108));
  g.attention = step(g.attention, alert || stop ? 1 : 0, 0.053);
  const look = notice
    ? clamp(wrap(heading(g, nearest) - g.yaw), -0.65, 0.65)
    : 0.16 * Math.sin(0.048 * t + i);
  g.look = step(g.look, look, 0.047);
}
export function roam(game) {
  const all = residents(game);
  all.forEach((g, i) => advance(game, g, i, all));
  sync(game);
}
// Self-contained snapshots for late joins. No new input operations.
export function wildlife(game) {
  return residents(game).map((g) => [
    g.mode,
    Math.round(g.s * 1000),
    Math.round(wrap(g.yaw) * 1000),
    Math.round(g.look * 1000),
    Math.round(g.attention * 100),
    Math.round(g.speed * 100),
  ]);
}
export function validWildlife(rows) {
  return (
    Array.isArray(rows) &&
    rows.length === 5 &&
    rows.every(
      (r, i) =>
        Array.isArray(r) &&
        r.length === 6 &&
        r.every(Number.isSafeInteger) &&
        (r[0] === 0 || (i < 3 && r[0] === 1)) &&
        r[1] >= 0 &&
        r[1] <= 300000 &&
        Math.abs(r[2]) <= 3142 &&
        Math.abs(r[3]) <= 650 &&
        r[4] >= 0 &&
        r[4] <= 100 &&
        r[5] >= 0 &&
        r[5] <= 160,
    )
  );
}
export function interpolateWildlife(a, b, f) {
  if (!a) return b;
  return b.map((r, i) => {
    const old = a[i];
    const loop = paths[i].start.length * 1000;
    let s = old[1];
    if (old[0] !== r[0]) s -= Math.round(s / loop) * loop;
    else if (old[1] > r[1] + 800) s -= r[0] ? paths[i].patrol.length * 1000 : 3 * loop;
    const mix = (j) => old[j] + (r[j] - old[j]) * f;
    return [
      r[0],
      Math.abs(r[1] - s) < 800 ? s + (r[1] - s) * f : r[1],
      old[2] + wrap((r[2] - old[2]) / 1000) * 1000 * f,
      mix(3),
      mix(4),
      mix(5),
    ];
  });
}
