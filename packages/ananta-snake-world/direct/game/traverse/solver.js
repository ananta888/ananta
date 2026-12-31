import { route as r, clamp } from "./route.js";
import { walkingVector } from "../crag/surfaces.js";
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
const water = (game, p) => game.lift === 32 && p.x > 2.14 && lake(p.x, p.z) < 1 && p.y < -0.01;
const push = (body, x, y, z) => body.setLinvel({ x, y, z }, true);

// Desired velocity only. The same dynamic capsule, contacts, CCD and three
// 60 Hz substeps are used on land, on the face and in the water.
import { liftSpeed } from "../crag/pick.js";
import { available, manualDrive } from "../crag/manual.js";
export function drive(game, p, body) {
  const fresh = game.tick <= p.until;
  const dx = fresh ? p.dx : 0,
    dz = fresh ? p.dz : 0;
  const action = p.jump && !p.turnPick;
  p.jump = false;
  if (manualDrive(game, p, body, action)) return;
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
  // A missing repeat stops motion, but cannot end the climbing gesture.
  // Only steer() receiving neutral axes re-arms walking after a mantle or descent.
  const [vx, vz] = p.neutral ? [0, 0] : walkingVector(p, dx, dz);
  push(body, 6.4 * vx, action && !p.flight && p.mode === "walk" ? liftSpeed : body.linvel().y, 6.4 * vz);
}

export function classify(game, p, old) {
  const wet = water(game, p);
  if (old.mode === "fall" && !p.flight && !wet) p.settle = game.tick + 5;
  if (p.climbing) p.mode = p.y >= p.climbing.top - 0.015 ? "crest" : "climb";
  else if (wet) p.mode = p.y < (old.mode === "swim" ? -0.69 : -0.87) ? "swim" : "wade";
  else if (p.flight && (p.settle ?? 0) > game.tick && old.mode === "crest") p.mode = "crest";
  else if (p.flight && p.vy < -2.35) p.mode = "fall";
  else if (!p.flight && (p.settle ?? 0) > game.tick) p.mode = "land";
  else p.mode = "walk";
  p.canGrip = Boolean(available(game, p));
  const ds = Math.hypot(p.x - old.x, p.z - old.z, p.climbing ? p.y - old.y : 0);
  p.phase = ((p.phase ?? 0) + Math.round(ds * 100)) % 4096;
  if (p.mode === "swim" && ds > 0.012) p.yaw = Math.atan2(p.x - old.x, old.z - p.z);
}
