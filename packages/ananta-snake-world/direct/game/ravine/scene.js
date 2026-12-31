import { ShaderMaterial } from "three";
import { rockVertex, rockFragment } from "./stone.js";
import { waterFragment } from "./lake.js";
import { vapourFragment } from "./spray.js";
import { shoalLight } from "../floodplain/shoal.js";

function surfaces(scene) {
  const lake = scene.getObjectByName("Spiegelsee")?.material;
  const vapour = scene.getObjectByName("Schluchtnebel")?.material;
  const grain = scene.getObjectByName("Abendhimmel")?.material.uniforms.cloud;
  const bank = scene.getObjectByName("Moos")?.geometry;
  if (
    !bank ||
    !grain?.value ||
    lake?.fragmentShader !== shoalLight ||
    !lake.uniforms.catchment ||
    vapour?.uniforms?.grain !== grain ||
    !vapour.uniforms.time
  )
    throw Error("Streiflicht · Talbasis fehlt");
  const patches = [];
  const modes = new Set();
  for (const node of scene.children) {
    let mode;
    if (node.name === "Schichtkämme") mode = "ridge";
    else if (node.name === "Schiefer") mode = "pillar";
    else if (node.geometry === bank && node.name === "Fels") mode = "shore";
    else if (node.geometry === bank && node.name === "Moos") mode = "moss";
    else continue;
    if (
      !node.geometry.attributes.color ||
      !node.geometry.attributes.normal ||
      (mode !== "ridge" && (!node.isInstancedMesh || !node.instanceColor))
    )
      throw Error("Felsprofil fehlt");
    patches.push({ node, mode, original: node.material });
    modes.add(mode);
  }
  if (modes.size !== 4) throw Error("Felsgruppe fehlt");
  return { patches, grain, lake, vapour };
}

// Compile two variants of the same rock program (instanced vs. ridge).
// No change to render targets, clock ownership, lights or canvas settings.
export function bindRavine(scene) {
  const { patches, grain, lake, vapour } = surfaces(scene);
  const economy = { value: true };
  const materials = new Map();
  for (const { node, mode } of patches) {
    if (!materials.has(mode)) {
      const habitat = { value: [Number(mode === "moss"), Number(mode === "pillar")] };
      materials.set(
        mode,
        new ShaderMaterial({
          name: "Streiflicht-" + mode,
          vertexColors: true,
          uniforms: { grain, economy, habitat },
          vertexShader: rockVertex,
          fragmentShader: rockFragment,
        }),
      );
    }
    node.material = materials.get(mode);
  }
  const oldMist = vapour.fragmentShader;
  function set(water, fog) {
    lake.fragmentShader = water;
    vapour.fragmentShader = fog;
    lake.needsUpdate = vapour.needsUpdate = true;
  }
  set(waterFragment, vapourFragment);
  let closed = false;
  return {
    quality(low) {
      economy.value = low === true;
    },
    dispose() {
      if (closed) return;
      closed = true;
      for (const { node, original } of patches) node.material = original;
      for (const mat of materials.values()) mat.dispose();
      set(shoalLight, oldMist);
    },
  };
}
export function ravine(scene, art) {
  const layer = bindRavine(scene);
  const { prepare, dispose } = art;
  art.prepare = (renderer, view, t) => {
    layer.quality(view.low);
    prepare(renderer, view, t);
  };
  art.dispose = () => {
    layer.dispose();
    dispose();
  };
}
