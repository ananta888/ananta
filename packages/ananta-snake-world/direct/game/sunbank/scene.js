import { foothills } from "./foothills.js";
import { lanes } from "./lanes.js";
import { gridOf } from "../floodplain/basin.js";
import { bedAt } from "../floodplain/reeds.js";
import { pool, ranges } from "./optics.js";
import { moss, blossoms } from "./garden.js";
import { bower } from "./bower.js";

export function sunbank(scene, art, camera) {
  const ground = scene.getObjectByName("Uferboden").geometry;
  const grid = gridOf(ground),
    bed = (x, z) => bedAt(ground.attributes.position, grid, x, z);
  const release = pool(scene.getObjectByName("Spiegelsee").material);
  const free = lanes();
  const stones = moss(bed, scene.getObjectByName("Bruchwand").material, free);
  const flowers = blossoms(bed, free),
    tree = bower(ground);
  const plants = [flowers, tree.mesh];
  const spurs = foothills();
  scene.add(spurs, stones, ...plants);
  const { dispose, prepare } = art;
  let closed = false;
  art.prepare = (renderer, view, t) => {
    for (const p of plants) {
      const max = view.low ? 16 : 37;
      p.visible = p.geometry.boundingSphere.distanceToPoint(camera.position) < max + (p.visible ? 1.8 : 0);
    }
    prepare(renderer, view, t);
  };
  art.dispose = () => {
    if (closed) return;
    closed = true;
    scene.remove(spurs, stones, ...plants);
    spurs.geometry.dispose();
    spurs.material.dispose();
    stones.geometry.dispose();
    for (const m of plants) {
      m.geometry.dispose();
      m.material.dispose();
    }
    release();
    tree.restore();
    dispose();
  };
  return ranges(scene);
}
