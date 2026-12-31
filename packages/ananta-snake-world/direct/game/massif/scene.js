import { headwaters } from "./headwaters.js";
import { crowns } from "./crowns.js";
import { terrainSelection } from "./sectors.js";
import { spray } from "./spray.js";

export function massif(scene, art, camera) {
  const restore = [headwaters(scene), crowns(scene), spray(scene)];
  const select = terrainSelection(scene);
  const { prepare, dispose } = art;
  art.prepare = (renderer, view, t) => {
    select(view.low ? camera : null);
    prepare(renderer, view, t);
  };
  let closed = false;
  art.dispose = () => {
    if (closed) return;
    closed = true;
    select(null);
    for (const release of restore.reverse()) release();
    dispose();
  };
}
