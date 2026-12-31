import { curtain } from "./falls.js";
import { veins, canopyLight } from "./leaves.js";
import { portraits } from "./portrait.js";

// Called once, after the route has packed its waterfall and the original
// cast has been attached, before material compilation in either light tier.
export function monsoon(scene, art) {
  const falls = scene.getObjectByName("Quellfälle");
  falls.material.fragmentShader = curtain;
  const restoreEyes = portraits(art),
    restoreLeaves = veins(scene);
  canopyLight(scene);
  const dispose = art.dispose;
  let released = false;
  art.dispose = () => {
    if (released) return;
    released = true;
    restoreEyes();
    restoreLeaves();
    dispose();
  };
}
