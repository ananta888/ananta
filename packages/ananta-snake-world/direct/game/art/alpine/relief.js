import { Mesh } from "three";
import { mountainGeometry } from "./range.js";
import { schist } from "./stone.js";

// Optional scenery layer for side-by-side review. Does not own the original
// scene assets or their textures. Review hosts can switch back without a reload.
export function mountainPass(scene, low) {
  const old = ["Bergkamm", "Felsgrat"].map((n) => scene.getObjectByName(n));
  const grain = scene.getObjectByName("Abendhimmel")?.material.uniforms.cloud.value;
  if (!grain || old.some((m) => !m)) throw Error("missing horizon");
  const was = old.map((m) => m.visible);
  const peaks = [false, true].map((far) => {
    const m = new Mesh(mountainGeometry(far, low), schist(grain, far));
    m.name = far ? "Schneegrat" : "Vorgebirge";
    return m;
  });
  scene.add(...peaks);
  const show = (active) => {
    old.forEach((m, i) => {
      m.visible = !active && was[i];
    });
    peaks.forEach((m) => {
      m.visible = active;
    });
  };
  show(true);
  return {
    show,
    dispose() {
      show(false);
      for (const peak of peaks) {
        scene.remove(peak);
        peak.material.dispose();
        peak.geometry.dispose();
      }
    },
  };
}
