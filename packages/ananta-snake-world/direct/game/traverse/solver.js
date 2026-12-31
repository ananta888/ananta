import { route as r, clamp } from "./route.js";
import { lake } from "../valley.js";

export function addShelf(place, C) {
  place(
    C.cuboid(r.halfWidth, (r.top + 1) / 2, (r.front - r.back) / 2).setTranslation(
      r.x,
      (r.top - 1) / 2,
      (r.front + r.back) / 2,
    ),
  );
}
function nearFace(p) {
  return (
    Math.abs(p.x - r.x) < 0.54 &&
    p.z - r.front >= 0.3 &&
    p.z - r.front <= r.reach &&
    p.y > 0.08 &&
    p.y < 1.17 &&
    !p.flight
  );
}
function freeHand(game, p) {
  return ![...game.players.values()].some(
    (q) =>
      q !== p && (q.climbing || (Math.abs(q.x - r.x) < 0.84 && q.z < r.front + 0.12 && q.y > r.top - 0.52)),
  );
}
const water = (game, p) => game.lift === 32 && p.x > 2.14 && lake(p.x, p.z) < 1 && p.y < -0.01;
const push = (body, x, y, z) => body.setLinvel({ x, y, z }, true);

// Desired velocity only. The same dynamic capsule, contacts, CCD and three
// 60 Hz substeps are used on land, on the face and in the water.
import { ready, lower, liftSpeed, pullSpeed } from "../crag/pick.js";
export function drive(game, p, body) {
  const fresh = game.tick <= p.until;
  const dx = fresh ? p.dx : 0,
    dz = fresh ? p.dz : 0;
  const action = p.jump && !p.turnPick;
  p.jump = false;
  if (
    p.climbing &&
    (!ready(p) ||
      p.z < r.back ||
      game.tick - p.climbing > r.maxTicks ||
      Math.abs(p.x - r.x) > 0.8 ||
      p.z > r.front + 1.12)
  ) {
    p.climbing = p.down = 0;
    p.release = game.tick + 6;
  }
  if ((p.release ?? 0) > game.tick) {
    push(body, 0, body.linvel().y, 2.4);
    return;
  }

  if (p.climbing) {
    if (action && game.tick - p.climbing >= 8 && p.y < r.top && p.z >= r.front + 0.29) p.down = 1;
    if (lower(game, p, body)) return;
  } else if (action && nearFace(p)) {
    if (game.lift !== 32 || !freeHand(game, p) || !ready(p)) {
      p.refused = game.tick + 36;
      push(body, 0, body.linvel().y, 0);
      return;
    }
    p.climbing = game.tick;
    p.refused = 0;
  }
  if (p.climbing) {
    const gap = p.z - r.front;
    const lateral = clamp((r.x - p.x) * 6, -1.45, 1.45);
    p.yaw = 0;
    if (p.y < r.top + 0.055 && gap > 0.025) {
      const reach = clamp((0.386 - gap) * 8, -1.8, 0.85);
      push(body, lateral, pullSpeed(p, gap), reach);
    } else if (gap > -0.61) {
      push(body, lateral, clamp((r.top + 0.12 - p.y) * 8 + 0.57, -1, 1.45), -1.92);
    } else {
      p.climbing = 0;
      p.settle = game.tick + 7;
      push(body, 0, 0, 0);
    }
    return;
  }
  if (water(game, p)) {
    const velocity = body.linvel().y,
      immersion = clamp(-p.y / 1.13, 0, 1.75);
    // Net acceleration includes the same -17 m/s² gravity as the dry path.
    // Deeper immersion pushes the swimmer up. Drag damps the return.
    const accel = clamp(17 * immersion + 23 * (immersion - 1) - 8.8 * velocity, 0, 60);
    if (action && p.mode === "swim" && game.tick >= (p.kickUntil ?? 0)) p.kickUntil = game.tick + 22;
    const kick = (p.kickUntil ?? 0) - game.tick > 14;
    const speed = p.mode === "swim" ? (kick ? 5.25 : 3.85) : 4.18;
    push(body, dx * speed, clamp(velocity + accel * 0.05, -2.36, 2.87), dz * speed);
    return;
  }
  push(body, 6.4 * dx, action && !p.flight && p.mode === "walk" ? liftSpeed : body.linvel().y, 6.4 * dz);
}

export function classify(game, p, old) {
  const wet = water(game, p);
  if (old.mode === "fall" && !p.flight && !wet) p.settle = game.tick + 5;
  if (p.climbing) p.mode = p.y >= r.top || p.z < r.front + 0.17 ? "crest" : "climb";
  else if (wet) p.mode = p.y < (old.mode === "swim" ? -0.69 : -0.87) ? "swim" : "wade";
  else if (p.flight && (p.settle ?? 0) > game.tick && old.mode === "crest") p.mode = "crest";
  else if (p.flight && p.vy < -2.35) p.mode = "fall";
  else if (!p.flight && (p.settle ?? 0) > game.tick) p.mode = "land";
  else p.mode = "walk";
  p.canGrip = game.lift === 32 && nearFace(p) && freeHand(game, p);
  const ds = Math.hypot(p.x - old.x, p.z - old.z);
  p.phase = ((p.phase ?? 0) + Math.round(ds * 100)) % 4096;
  if (p.mode === "swim" && ds > 0.012) p.yaw = Math.atan2(p.x - old.x, old.z - p.z);
}
