import { bark } from "./bark.js";
import { stone } from "./stone.js";
import { verge } from "./grove.js";
import { strand } from "./shore.js";
import { curtain } from "./falls.js";

// Skip the superseded source groups before the inherited compact culler
// captures its instance prefixes. Restore them before the parent cleanup.
export function prepareBanks(scene, art, install) {
  const previous = scene.children.filter(
    (m) => m.isInstancedMesh && !m.layers.mask && ["Fels", "Schiefer", "Moos", "Ranken"].includes(m.name),
  );
  if (!previous.length) throw Error("Felsquelle fehlt");
  scene.remove(...previous);
  const parent = art.dispose;
  let released = false;
  art.dispose = () => {
    if (released) return;
    released = true;
    scene.add(...previous);
    parent();
  };
  install();
}

export function glade(scene, art, camera) {
  const falls = scene.getObjectByName("Quellfälle").material;
  const original = falls.fragmentShader;
  const foliage = verge(scene);
  const restoreRock = stone(scene),
    restoreBank = strand(scene),
    restoreBark = bark(scene);
  falls.fragmentShader = curtain;
  falls.needsUpdate = true;
  scene.add(...foliage);
  const { dispose, prepare } = art;
  const pockets = foliage.slice(1);
  art.prepare = (renderer, view, t) => {
    for (const fern of pockets) {
      const d = fern.geometry.boundingSphere.distanceToPoint(camera.position);
      fern.visible = !view.low || d < (fern.visible ? 18 : 16);
    }
    prepare(renderer, view, t);
  };
  let closed = false;
  art.dispose = () => {
    if (closed) return;
    closed = true;
    scene.remove(...foliage);
    for (const node of foliage) {
      node.geometry.dispose();
      node.material.dispose();
    }
    falls.fragmentShader = original;
    falls.needsUpdate = true;
    restoreBark();
    restoreBank();
    restoreRock();
    dispose();
  };
}
