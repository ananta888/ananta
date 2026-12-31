import { Vector3, MathUtils, Quaternion } from "three";
import { transfer } from "../orbital/load.js";
const angle = 2.52,
  axis = new Vector3(Math.cos(angle), 0, -Math.sin(angle));
const forward = new Vector3(Math.sin(angle), 0, Math.cos(angle));
// Swing follows the authoritative travelled distance. All four stance
// targets and the existing paddle stroke remain the solver's responsibility.
export function step(shell, feet, water) {
  transfer(shell, feet, water);
  if (water === 1) return;
  for (const f of feet) {
    const u = MathUtils.clamp((f.phase - 0.764) / 0.236, 0, 1);
    if (u === 0 || u === 1) continue;
    const pulse = Math.sin(Math.PI * u) ** 2 * (1 - water);
    const pitch = 0.48 * Math.sin(2 * Math.PI * u) * pulse;
    const q = new Quaternion().setFromAxisAngle(axis, pitch);
    const pivot = forward.clone().multiplyScalar(0.092 * Math.cos(Math.PI * u));
    const offset = pivot.clone().applyQuaternion(q);
    f.joint.position.add(pivot.sub(offset).applyQuaternion(f.joint.quaternion));
    f.joint.quaternion.multiply(q);
    // The scapular girdle leans off the lifting foot, opposing the foot roll.
    const side = Math.sign(f.anchor.dot(axis));
    shell.rotateOnAxis(forward, 0.039 * side * pulse);
    shell.position.y -= 0.004 * pulse;
  }
}
