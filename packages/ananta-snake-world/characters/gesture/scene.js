import { Quaternion, Vector3 } from "three";
import { profiles } from "../stride/spine.js";
import { intent } from "./intent.js";

const up = new Vector3(0, 1, 0);
const counterpitch = [0.096, 0, -0.096];
function performer(root, i) {
  const angle = i === 4 ? 2.52 : -profiles[i].angle;
  const right = new Vector3(1, 0, 0).applyAxisAngle(up, angle);
  const forward = new Vector3(0, 0, 1).applyAxisAngle(up, angle);
  const eyes = [0, 1].map((n) => root.getObjectByName("Eye" + n));
  const links = [2, 4, 6].map((n) => {
    const bone = root.getObjectByName("Neck" + n);
    if (!bone?.isBone) throw Error("Halskette fehlt");
    return { bone, base: new Quaternion() };
  });
  const shell = i === 4 ? root.getObjectByName("Shell") : null;
  const eyeBases = eyes.map(() => 0);
  let applied = false;
  function restore() {
    if (!applied) return;
    for (const { bone, base } of links) bone.quaternion.copy(base);
    for (let k = 0; k < eyes.length; k++) eyes[k].rotation.y = eyeBases[k];
    applied = false;
  }
  function apply(row, water) {
    const { reach, yaw, pitch, roll, brace } = intent(i, row, water);
    // The mixer can omit unchanged tracks. Remember exactly what was read
    // this frame, including the original clip and the planted-foot solver.
    for (const [j, { bone, base }] of links.entries()) {
      base.copy(bone.quaternion);
      const share = j === 0 ? brace : j === 1 ? (1 - brace) * 0.63 : (1 - brace) * 0.37;
      bone.rotateY((yaw - (shell?.rotation.y ?? 0) * 0.62) * share);
      // Counterbalance the base tilt high on the neck for the swimmer.
      const level = shell ? water * counterpitch[j] : 0;
      bone.rotateOnAxis(right, pitch * share + level);
      bone.rotateOnAxis(forward, roll * share);
    }
    for (let k = 0; k < eyes.length; k++) {
      eyeBases[k] = eyes[k].rotation.y;
      eyes[k].rotation.y += reach;
    }
    applied = true;
  }
  return { apply, restore };
}

// Mount after the animation mixer and before the optional corrective lids.
// No filter history, audio or second simulation clock.
export function gestures(art) {
  const cast = [...art.guides.map((g) => g.snake), art.turtle.root].map(performer);
  const { walk, dispose } = art;
  const reset = () => {
    for (const actor of cast) actor.restore();
  };
  art.walk = (state, view, t) => {
    reset();
    walk(state, view, t);
    if (view.still) return;
    for (const [i, actor] of cast.entries()) actor.apply(state.fauna[i], i === 4 ? art.turtle.water : 0);
  };
  art.dispose = () => {
    reset();
    dispose();
  };
}
