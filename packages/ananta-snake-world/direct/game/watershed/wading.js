import { drive } from "../traverse/solver.js";
import { lake } from "../valley.js";
import { reach, deck } from "./network.js";

export function inCreek(p) {
  if (p.climbing || deck(p.x, p.z) || lake(p.x, p.z) < 1) return false;
  const section = reach(p.x, p.z);
  return section && section.dist < 1.24 && p.y < section.y - 0.036;
}
export function currentDrive(game, p, body) {
  if (!inCreek(p)) return drive(game, p, body);
  const fresh = game.tick <= p.until;
  const y = p.jump && !p.flight ? 6.1 : body.linvel().y;
  p.jump = false;
  body.setLinvel({ x: fresh ? p.dx * 4.18 : 0, y, z: fresh ? p.dz * 4.18 : 0 }, true);
}
export function classifyCreek(p) {
  if (inCreek(p)) p.mode = "wade";
}
