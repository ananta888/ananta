import { moss } from "./moss.js";
import { mist } from "../terraces/mist.js";
import { eyes } from "../terraces/face.js";
import { floodplain } from "../floodplain/scene.js";
import { upland } from "./upland.js";
import { windbreak } from "./windbreak.js";
import { lace } from "./fronds.js";
import { petals } from "./petals.js";

// Mount directly on Monsun. In particular Kurma retains its actual GLB
// material, skin pigments, bone weights and motion in both quality tiers.
export function woodland(scene, art) {
  const grain = scene.getObjectByName("Abendhimmel").material.uniforms.cloud;
  const clock = scene.getObjectByName("Quellfälle").material.uniforms.time;
  const leaves = scene.getObjectByName("Blätter").material.map;
  const { rock, roots } = upland(grain);
  const objects = [rock, ...windbreak(roots, leaves), mist(grain, clock)];
  eyes(art);
  floodplain(scene, art);
  const restoreMoss = moss(scene),
    restoreFerns = lace(scene),
    restoreFlowers = petals(scene);
  scene.add(...objects);
  const dispose = art.dispose;
  let released = false;
  art.dispose = () => {
    if (released) return;
    released = true;
    scene.remove(...objects);
    for (const item of objects) {
      item.geometry.dispose();
      item.material.dispose();
    }
    restoreFlowers();
    restoreFerns();
    restoreMoss();
    dispose();
  };
}
