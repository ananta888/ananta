import { plumeBank } from "./spindrift.js";
import { riverbed } from "./bed.js";
import { veil } from "./veil.js";
import { carvedBank } from "./karst.js";

// Reuse the existing panorama draws, including the reflection, mist and LOD
// contracts. Return the original resources to their owners before teardown.
export function confluence(scene, art) {
  const river = scene.getObjectByName("Stufenläufe"),
    mouth = scene.getObjectByName("Mondgewölbe");
  const mist = scene.getObjectByName("Gischtvolumen");
  const economy = mouth?.material.uniforms.economy;
  if (!mist?.geometry.index || !river?.material.uniforms.grain || !economy)
    throw Error("Quellwasser oder Schiefer fehlt");
  const prior = [river.geometry, river.material, mouth.geometry, mist.geometry];
  const vapor = plumeBank(mist.geometry);
  const { geometry } = riverbed();
  const water = veil(river.material.uniforms, economy);
  const stone = carvedBank();
  mist.geometry = vapor;
  river.geometry = geometry;
  river.material = water;
  mouth.geometry = stone;
  const { dispose } = art;
  let closed = false;
  art.dispose = () => {
    if (closed) return;
    closed = true;
    [river.geometry, river.material, mouth.geometry, mist.geometry] = prior;
    for (const owned of [geometry, water, stone, vapor]) owned.dispose();
    dispose();
  };
}
