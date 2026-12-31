import { slate } from "./slate.js";
import { enamel } from "./scutes.js";
import * as T from "three";
import { dawn } from "../dawn/scene.js";
import { pennants } from "./silk.js";
import { lakeLight } from "./lake.js";
import { bough } from "./bough.js";
import { trees } from "../../valley.js";

// Bake ambient occlusion into the existing ground colours. The same
// occlusion survives in the single-pass mobile renderer without shadow maps.
function shadeGround(floor) {
  const { position: p, color: c } = floor.geometry.attributes;
  const locations = [...trees, { x: -7.5, z: 21.7, r: 2.55 }, { x: 7.5, z: 21.7, r: 2.2 }];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    let light = 0.99;
    for (const tree of locations) {
      const dx = x - tree.x,
        dz = z - tree.z,
        r = tree.r;
      if (Math.abs(dx) > 5 * r || Math.abs(dz) > 5 * r) continue;
      const shade = 1 - T.MathUtils.smoothstep(Math.hypot(dx - r * 0.93, dz - r * 1.35) / r, 0.35, 2.85);
      const patch = 0.72 + 0.23 * Math.cos(3.2 * x + Math.sin(z * 1.41) * 3) * Math.sin(z * 5.2);
      light = Math.min(
        light,
        1 - 0.93 * shade * patch,
        0.23 + 0.77 * T.MathUtils.smoothstep(Math.hypot(dx, dz) / r, 0.15, 1.3),
      );
    }
    c.setXYZ(i, c.getX(i) * light, c.getY(i) * (0.94 * light + 0.055), c.getZ(i) * (0.64 * light + 0.42));
  }
  c.needsUpdate = true;
}
export function evening(scene, camera, art) {
  const sky = scene.getObjectByName("Abendhimmel"),
    pond = scene.getObjectByName("Spiegelsee");
  const sunrise = dawn(scene);
  pennants(scene, pond.material.uniforms.time);
  const rock = slate(scene, sky.material.uniforms.cloud.value);
  const arbor = bough(scene, sky.material.uniforms.cloud.value);
  shadeGround(scene.getObjectByName("Uferboden"));
  pond.material.fragmentShader = lakeLight;
  sky.material.fragmentShader = sky.material.fragmentShader.replace("-.684,.348,-1.", "-.44,.276,-1.");
  const { prepare, dispose } = art,
    restore = enamel(art.guides);
  let released = false;
  art.prepare = (renderer, view, t) => {
    sunrise.update(view.low);
    arbor(camera, view.low);
    prepare(renderer, view, t);
  };
  art.dispose = () => {
    if (released) return;
    released = true;
    restore();
    rock();
    sunrise.dispose();
    dispose();
  };
}
