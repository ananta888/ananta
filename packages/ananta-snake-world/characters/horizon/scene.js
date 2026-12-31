import { castBounds } from "./bounds.js";
import { shellDetail } from "./shell.js";

export function horizon(art, camera, packet) {
  const { turtle, guides, prepare, dispose } = art;
  const bounds = castBounds([turtle.root, ...guides.map((g) => g.snake)]);
  const shell = shellDetail(turtle.skin, packet);
  let dead = false;
  art.prepare = (renderer, view, time) => {
    camera.updateMatrixWorld();
    bounds.update();
    shell.select(camera, renderer.domElement?.height, view.low === true);
    prepare(renderer, view, time);
  };
  art.dispose = () => {
    if (dead) return;
    dead = true;
    bounds.restore();
    shell.dispose();
    dispose();
  };
}
