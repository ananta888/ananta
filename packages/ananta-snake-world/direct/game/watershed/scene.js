import { sedges } from "./reeds.js";
import { ripple } from "./mouths.js";
import { runningWater } from "./flow.js";
import { cascades } from "./cascade.js";
import { scour } from "./erosion.js";
import { cobbles, crossing } from "./banks.js";
import { gorge, shelves } from "./gorge.js";
export function watershed(scene, art) {
  const original = scene.getObjectByName("Stufenläufe"),
    source = original.geometry;
  const { geometry, edges } = cascades(source);
  const ravine = gorge(
    scene.getObjectByName("Uferboden").geometry,
    scene.getObjectByName("Bruchwand").material,
  );
  const grasses = sedges(scene.getObjectByName("Uferboden").geometry);
  const lips = shelves(edges, ravine.material);
  const water = runningWater(original.material.uniforms),
    deck = crossing(),
    rocks = cobbles(scene.getObjectByName("Uferboden").geometry);
  const restore = scour(scene),
    restoreLake = ripple(scene.getObjectByName("Spiegelsee").material);
  original.geometry = geometry;
  scene.add(water, deck, rocks, ravine, lips, grasses);
  const { dispose } = art;
  let closed = false;
  art.dispose = () => {
    if (closed) return;
    closed = true;
    original.geometry = source;
    geometry.dispose();
    restoreLake();
    restore();
    for (const node of [water, deck, rocks, ravine, lips, grasses]) {
      scene.remove(node);
      node.geometry.dispose();
      if (node !== ravine && node !== lips) node.material.dispose();
      if (node.isInstancedMesh) node.dispose();
    }
    dispose();
  };
}
