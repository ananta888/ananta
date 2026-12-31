import * as T from "three";
import { palette, batches } from "./surfaces.js";
import { grove } from "./grove.js";
import { basin } from "./basin.js";
import { crossing } from "./crossing.js";
import { waters } from "./water.js";
import { paving } from "./harbor.js";
import { footfall } from "./light.js";
import { lens } from "./photo.js";
import { sky } from "./sky.js";
import { lakeScene } from "../lake/scene.js";
import { shoreGuide, fetchCast } from "../lake/cast.js";
import { clamp } from "../valley.js";

export async function prepareCast(data) {
  // Inline only in the offline proof. Same scoped resources and digests as Meet.
  return fetchCast(data.catalog, new AbortController().signal, async (path) => {
    const encoded = data.assets[path.slice(1)];
    if (!encoded) throw Error("Figur fehlt");
    return new Response(Uint8Array.from(atob(encoded), (ch) => ch.charCodeAt(0)));
  });
}
export function artDirection(scene, camera, cast, ridge) {
  const m = palette(),
    batch = batches(scene),
    plant = grove(batch, m);
  const dome = sky(scene, m.map, ridge);
  basin(scene, batch, m, plant);
  paving(batch, m);
  const deck = crossing(scene, batch, m),
    lake = waters(scene, m.map),
    lod = batch.finish();
  const guides = (cast.guides ??= cast.actors.map(shoreGuide));
  for (const guide of guides) scene.add(guide.snake);
  const shade = footfall(scene, guides);
  const pair = lakeScene(scene, cast.pair, camera);
  for (const root of [...guides.map((g) => g.snake), cast.pair.scene]) {
    root.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      o.castShadow = true;
      o.receiveShadow = false;
      o.material.userData.originalColor ??= o.material.color.clone();
      o.material.color.copy(o.material.userData.originalColor).multiplyScalar(1.48);
      o.material.roughness = 0.43;
      o.material.metalness = 0.055;
    });
  }
  function setup(state, view, time) {
    shade();
    deck(state.lift, state.rotation);
    pair(state, view, time);
    if (view.lakeFocus && camera.aspect > 1.12) {
      camera.fov = 57;
      camera.updateProjectionMatrix();
    }
    if (!view.lakeFocus) lens(camera, view.panorama);
    dome.position.copy(camera.position);
    lod(camera, view.low);
  }
  function prepare(renderer, view, t) {
    renderer.shadowMap.enabled = !view.low;
    renderer.shadowMap.type = T.PCFShadowMap;
    lake.reflect(renderer, camera, view.low, t);
  }
  function dispose() {
    lake.dispose();
    m.map.dispose();
    for (const mat of Object.values(m)) mat.map?.dispose();
    scene.traverse((o) => {
      o.shadow?.dispose();
      if (o.material?.map) o.material.map.dispose();
    });
  }
  return { guides, setup, prepare, dispose };
}
export function framing(camera, target, p, view) {
  const narrow = clamp((1.28 - camera.aspect) / 0.83, 0, 1);
  const a = view.yaw + 0.37;
  const f = !view.first
    ? clamp(1 - Math.max(0, Math.hypot(p.x - 0.425, p.z - 23) - 0.47) / 5.5, 0, 1) *
      clamp(1 - Math.abs(a) / 0.89, 0, 1)
    : 0;
  const base = clamp(64 / camera.aspect, 60, 78);
  camera.fov = base + f * (49 + narrow * 37 - base);
  camera.updateProjectionMatrix();
  if (f === 0) return;
  const x = -0.58 - 1.11 * narrow,
    z = 21,
    y = 1.99;
  const d = 10.14 + 3.26 * narrow;
  const origin = new T.Vector3(
    x - Math.sin(view.yaw) * d,
    4.22 + narrow * 0.8 - (view.pitch - 0.032) * 4,
    z + Math.cos(view.yaw) * d,
  );
  const center = new T.Vector3(x + 0.56 * (1 - narrow), y + 1.63, z);
  camera.position.lerp(origin, f);
  target.lerp(center, f);
}
