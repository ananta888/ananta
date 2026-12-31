import { clearShore } from "./clearance.js";
import { wake } from "../../../characters/stride/wake.js";
import { paths } from "./paths.js";
import * as T from "three";
import { snakeActor } from "../../../characters/stride/snake.js";
import { kurma } from "../../../characters/stride/kurma.js";
import { artDirection } from "../art/scene.js";

// The seated pair is retained in the original GLBs. The moving assembly
// releases the existing shell socket and shares its eye and neck clip clock.
function prepare(cast) {
  const { pair, actors } = cast;
  const shell = pair.scene.getObjectByName("guardian");
  if (!shell) throw Error("Vasuki fehlt");
  shell.removeFromParent();
  shell.scale.setScalar(1);
  shell.rotation.set(0, 0, 0);
  const turtle = kurma(pair);
  const guides = [...actors, { scene: shell, pose() {} }].map(snakeActor);
  return { turtle, guides };
}
export function movingCast(scene, camera, cast, ridge) {
  const { guides, turtle } = (cast.moving ??= prepare(cast));
  scene.add(turtle.root);
  for (const root of [turtle.root, ...guides.map((g) => g.snake)])
    root.traverse((o) => {
      if (o.isSkinnedMesh) {
        o.castShadow = true;
        o.receiveShadow = false;
      }
    });
  const art = artDirection(scene, camera, { guides, pair: { scene: new T.Group(), pose() {} } }, ridge);
  clearShore(scene);
  const setup = art.setup,
    ripple = wake(scene, paths[4]);
  art.walk = (state, view, t) => {
    const clock = view.still ? 0 : (state.wildClock ?? state.tick) / 20;
    turtle.water = turtle.pose(state.fauna[4], clock, view.still);
    ripple(state.fauna[4][1] / 1000, turtle.water, state.fauna[4][5]);
    for (const [i, g] of guides.entries()) {
      g.snake.visible = true;
      g.pose(state.fauna[i], clock, view.still);
    }
  };
  art.setup = (state, view, t) => {
    setup(state, view, t);
    if (view.lakeFocus) {
      const p = state.lake[0] === 0 ? guides[3].snake.position : turtle.root.position;
      camera.near = 0.08;
      camera.position.set(p.x + 2.01, p.y + 1.53, p.z + 3.09);
      camera.lookAt(p);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }
  };
  return { ...art, turtle };
}
