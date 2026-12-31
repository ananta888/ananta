import { margin } from "./margin.js";
import { Mesh } from "three";
import { sediment } from "./profile.js";
import { curtains } from "./trails.js";
import { mineral } from "./mineral.js";

// The inherited LOD hook rewrites visibility and instance prefixes each frame.
// Mask the superseded batches in every pass, including the reflection and
// shadow cameras. Restore their exact layer masks before parent disposal.
export function weather(scene) {
  const groups = scene.children.filter((m) => m.isInstancedMesh);
  const columns = groups.filter((m) => m.name === "Schiefer");
  const stone = scene.getObjectByName("Moos")?.geometry;
  const low = groups.filter((m) => m.name === "Fels" && m.geometry === stone);
  const caps = groups.filter((m) => m.name === "Moos" && m.geometry === stone);
  const vines = groups.filter((m) => m.name === "Ranken");
  const original = [...columns, ...low, ...caps, ...vines];
  const grain = scene.getObjectByName("Abendhimmel")?.material.uniforms.cloud;
  if (
    !grain ||
    !columns[0]?.material.uniforms?.economy ||
    !low.length ||
    !caps.length ||
    !vines[0]?.material.map ||
    original.some((m) => !m.layers.mask || m.count !== m.instanceMatrix.count || !m.instanceColor)
  )
    throw Error("Felsbestand unvollständig");
  const rock = mineral(grain, columns[0].material.uniforms.economy);
  const leaf = vines[0].material.clone();
  leaf.vertexColors = true;
  const added = [];
  let bank;
  function mount(g, mat, name, shadow) {
    const mesh = new Mesh(g, mat);
    mesh.name = name;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    added.push(mesh);
  }
  try {
    for (const batch of [...columns, ...low]) {
      const tall = batch.name === "Schiefer";
      const vines = curtains();
      mount(sediment().bake(batch, vines.trail), rock, tall ? "Bruchwand" : "Uferblock", batch.castShadow);
      if (tall) mount(vines.finish(), leaf, "Felsbehang", false);
    }
    bank = margin(scene.getObjectByName("Uferboden").geometry, low);
    added.push(bank.plant);
  } catch (e) {
    release();
    throw e;
  }
  const masks = original.map((m) => m.layers.mask);
  for (const m of original) m.layers.disableAll();
  scene.add(...added);
  function release() {
    for (const m of added) m.geometry.dispose();
    bank?.restore();
    bank?.plant.material.dispose();
    leaf.dispose();
    rock.dispose();
  }
  let closed = false;
  return () => {
    if (closed) return;
    closed = true;
    scene.remove(...added);
    original.forEach((m, i) => (m.layers.mask = masks[i]));
    release();
  };
}

export function outcrop(scene, art) {
  const restore = weather(scene);
  const dispose = art.dispose;
  art.dispose = () => {
    restore();
    dispose();
  };
}
