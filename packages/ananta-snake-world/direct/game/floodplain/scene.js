import { catchment, tintBank } from "./basin.js";
import { rushes } from "./reeds.js";
import { shadeGroves } from "./canopy.js";
import { bindWater } from "./shoal.js";

// Offline art study. No simulation input, extra pass or per-frame CPU work.
export function floodplain(scene, art) {
  const ground = scene.getObjectByName("Uferboden").geometry;
  const leaves = scene.children.filter((m) => m.name === "Blätter" && m.isInstancedMesh);
  if (!leaves.length) throw Error("Baumkronen fehlen");
  const lake = scene.getObjectByName("Spiegelsee").material;
  const pigment = ground.attributes.color,
    original = pigment.array.slice();
  const field = catchment(ground, leaves),
    colors = tintBank(ground, field);
  const sedges = rushes(ground, field.grid);
  const restoreWater = bindWater(lake, field),
    restoreCrown = shadeGroves(leaves);
  pigment.array.set(colors.array);
  pigment.needsUpdate = true;
  scene.add(sedges);
  const dispose = art.dispose;
  let released = false;
  art.dispose = () => {
    if (released) return;
    released = true;
    scene.remove(sedges);
    sedges.geometry.dispose();
    sedges.material.dispose();
    restoreWater();
    restoreCrown();
    pigment.array.set(original);
    pigment.needsUpdate = true;
    field.map.dispose();
    dispose();
  };
}
