import { windbreak } from "../woodland/windbreak.js";
import { escarpment, shoreline } from "./landforms.js";
import { streams } from "./flow.js";
import { amethyst, reveal } from "./portal.js";
import { canopy } from "./canopy.js";
import { splash } from "./splash.js";
import { ridgeLight } from "./air.js";

export function panorama(scene, art) {
  const original = scene.getObjectByName("Quellfälle");
  const entrance = scene.getObjectByName("Mondgewölbe");
  const rock = scene.getObjectByName("Bruchwand").material;
  const atlas = scene.getObjectByName("Blätter").material.map;
  const wall = escarpment(rock);
  const trees = windbreak(wall.roots, atlas);
  trees[0].name = "Quellbäume";
  trees[1].name = "Quellkronen";
  const lip = reveal(entrance.geometry);
  const prior = entrance.geometry;
  const borrowed = [wall.mesh, shoreline(rock)];
  const owned = [...trees, streams(original), amethyst(), canopy()];
  const nodes = [...borrowed, ...owned];
  const restoreMist = splash(scene);
  const mask = original.layers.mask;
  original.layers.disableAll();
  entrance.geometry = lip;
  scene.add(...nodes);
  const { dispose } = art;
  let closed = false;
  art.dispose = () => {
    if (closed) return;
    closed = true;
    scene.remove(...nodes);
    restoreMist();
    entrance.geometry = prior;
    original.layers.mask = mask;
    for (const node of nodes) node.geometry.dispose();
    for (const node of owned) node.material.dispose();
    lip.dispose();
    dispose();
  };
  // The route owns the ephemeral mountain LOD. It replaces both meshes
  // together and disposes their materials itself on every quality switch.
  return ridgeLight(scene);
}
