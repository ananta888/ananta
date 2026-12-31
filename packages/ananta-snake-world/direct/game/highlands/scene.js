import { stoneMap, ledgeStone } from "./strata.js";
import { leafLight } from "./orchard.js";
import { ridgeForest } from "./ranges.js";
import { openPass } from "./pass.js";

const leaves = new Set(["Blätter", "Hanglaub", "Quellkronen", "Kammkronen"]);
export function highlands(scene, art) {
  const front = scene.getObjectByName("Talausläufer");
  const original = scene.getObjectByName("Bruchwand")?.material;
  const foliage = scene.children.filter((m) => leaves.has(m.name));
  if (
    !front ||
    !original?.uniforms?.grain ||
    !original.uniforms.economy ||
    !foliage.length ||
    foliage.some(
      (m) =>
        !m.material.map ||
        !m.geometry.attributes.normal ||
        !(m.isInstancedMesh ? m.instanceColor : m.geometry.attributes.color),
    )
  )
    throw Error("Hochwald · Talbasis fehlt");
  const tile = stoneMap(),
    forest = ridgeForest(tile, scene.getObjectByName("Blätter").material.map),
    stone = ledgeStone(original, tile);
  const changed = [],
    materials = new Map();
  const closePass = openPass(scene);
  for (const m of scene.children) {
    const src = m.material;
    if (src === original) {
      changed.push([m, src]);
      m.material = stone;
    } else if (leaves.has(m.name)) {
      if (!materials.has(src))
        materials.set(src, leafLight(src, !!m.isInstancedMesh, original.uniforms.grain));
      changed.push([m, src]);
      m.material = materials.get(src);
    }
  }
  const mask = front.layers.mask;
  front.layers.disableAll();
  scene.add(forest.mesh);
  const { dispose, prepare } = art;
  art.prepare = (renderer, view, t) => {
    forest.quality(view.low);
    prepare(renderer, view, t);
  };
  let closed = false;
  art.dispose = () => {
    if (closed) return;
    closed = true;
    front.layers.mask = mask;
    scene.remove(forest.mesh);
    closePass();
    for (const [m, source] of changed) m.material = source;
    for (const mat of materials.values()) mat.dispose();
    forest.mesh.geometry.dispose();
    forest.mesh.material.dispose();
    stone.dispose();
    tile.dispose();
    dispose();
  };
}
