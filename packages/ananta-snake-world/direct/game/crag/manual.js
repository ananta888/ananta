import { ready } from "./pick.js";
import { clamp } from "../traverse/route.js";
import { clearance, faceAt, gap, lateral, span, yawOf } from "./surfaces.js";

function contact(p) {
  const upper = faceAt(p, true);
  if (upper && Math.abs(p.y - upper.top) < 0.055 && gap(upper, p) <= 0.04) return upper;
  return faceAt(p);
}
export function available(game, p) {
  if (p.flight || p.climbing || game.tick < (p.release ?? 0)) return;
  const f = contact(p);
  if (!f) return;
  // Keep the landing and the selected lane free. Adjacent climbers are independent.
  for (const other of game.players.values()) {
    if (other === p || Math.abs(lateral(f, other) - lateral(f, p)) >= 0.76) continue;
    if (other.climbing === f || (other.y > f.top - 0.5 && Math.abs(gap(f, other)) < 0.92)) return;
  }
  return f;
}
function detach(game, p, body, f, push) {
  p.climbing = null;
  p.down = 0;
  p.release = game.tick + 5;
  p.until = 0;
  body.setGravityScale(1, true);
  body.setLinvel({ x: f.nx * push, y: Math.min(0, body.linvel().y), z: f.nz * push }, true);
}

// The client supplies only the ordinary movement vector. Resolve it back to
// stick axes on the server so that forward always climbs, regardless of orbit.
export function manualDrive(game, p, body, action) {
  if (!p.climbing) {
    if (!action || p.flight) return false;
    if (!contact(p)) return false;
    const face = available(game, p);
    if (!face || !ready(p)) {
      p.refused = game.tick + 36;
      body.setLinvel({ x: 0, y: body.linvel().y, z: 0 }, true);
      return true;
    }
    p.climbing = face;
    p.refused = 0;
    p.until = 0;
    body.setGravityScale(0, true);
  } else if (action || !ready(p)) {
    detach(game, p, body, p.climbing, 1.1);
    return true;
  }
  const f = p.climbing,
    d = gap(f, p),
    x = lateral(f, p),
    [lo, hi] = span(f, p.y);
  p.yaw = yawOf(f);
  if (d > 0.95 || d < -0.65 || p.y < 0.02 || p.y > f.top + 0.22 || x < lo - 0.12 || x > hi + 0.12) {
    detach(game, p, body, f, 0);
    return true;
  }
  const fresh = game.tick <= p.until;
  const c = Math.cos(p.controlYaw ?? 0),
    s = Math.sin(p.controlYaw ?? 0);
  const forward = fresh ? s * p.dx - c * p.dz : 0,
    right = fresh ? c * p.dx + s * p.dz : 0;
  const up = Math.abs(forward) > 0.08 ? forward : 0;
  const side = Math.abs(right) > 0.08 ? right : 0;
  p.down = Number(up < 0);
  if (up < 0 && !p.flight && p.y < f.top - 0.25) {
    p.neutral = true;
    detach(game, p, body, f, 0.9);
    return true;
  }
  let vertical = (up * 1.94) / Math.hypot(1, f.slope);
  const offset = clearance(f);
  let normal = -vertical * f.slope;
  if (up > 0 && (p.y >= f.top + 0.035 || (p.y > f.top - 0.02 && d < 0.04))) {
    if (d <= -0.43) {
      p.settle = game.tick + 7;
      p.neutral = true;
      detach(game, p, body, f, 0);
      return true;
    }
    // Once the centre clears the lip, lower the feet while the player
    // pulls forward. Limit descent to the remaining gap in this 50 ms tick.
    vertical = d <= 0 ? -clamp((p.y - f.top) / 0.05, 0, 0.9 * up) : 0;
    normal = -1.85 * up;
  } else if (up < 0 && p.y >= f.top - 0.015 && d < offset - 0.045) {
    vertical = clamp((f.top + 0.06 - p.y) * 8, 0, 0.65);
    normal = -1.72 * up;
  } else if (up || (side && p.y < f.top)) {
    normal += clamp((offset - d) * 8, -1.8, 1.8);
    if (up > 0 && d > offset + 0.13) vertical = 0;
  }
  // With no input both tangent and normal velocity are zero. No timer
  // pulls the player up the face or across the lip.
  const [a, b] = span(f, p.y + vertical * 0.05);
  const along = up || side ? clamp(side * 1.48, (a - x) * 20, (b - x) * 20) : 0;
  body.setLinvel({ x: f.nx * normal + f.nz * along, y: vertical, z: f.nz * normal - f.nx * along }, true);
  return true;
}
