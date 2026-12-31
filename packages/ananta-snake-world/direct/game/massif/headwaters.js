import { Mesh, Vector3 } from "three";
import { sediment } from "../outcrop/profile.js";
import { curtains } from "../outcrop/trails.js";
import { windbreak } from "../woodland/windbreak.js";
import { vault } from "./portico.js";

// x, z, height, horizontal radii, bedding angle. The eastern heights
// build up behind the water. Notches admit the falls at their real crests.
const beds = [
  [-12.5, -30.8, 13.4, 2.4, 3.8, 0.14],
  [-10.9, -29.3, 9.3, 1.26, 2.42, -0.22],
  [-7.3, -29.24, 8.5, 1.02, 2.36, 0.1],
  [-4.3, -29.75, 11.86, 1.25, 2.76, -0.07],
  [1.71, -30.4, 13.92, 1.48, 3.6, 0.02],
  [2.43, -29.38, 7.9, 0.86, 2.26, 0.1],
  [5.82, -31, 12.28, 0.97, 3.17, 0.08],
  [9.57, -29.8, 15.46, 1.63, 2.92, -0.13],
  [10.33, -28.9, 8.3, 0.73, 1.77, 0.23],
  [12.68, -31.37, 12.9, 1.7, 3.6, 0.09],
  [8.98, -36.74, 17.35, 2.7, 4.35, -0.18],
  [12.28, -36.41, 18.54, 2.58, 3.18, 0.2],
  [15.32, -37.3, 16.76, 1.87, 3.25, 0.25],
  [9.93, -40.86, 21.98, 2.46, 3.39, 0.05],
  [7.28, -41.3, 18.45, 2.28, 1.8, 0.3],
  [-1.48, -41.97, 16.79, 4.19, 2.11, -0.16],
  [-7.51, -38.61, 14.74, 2.96, 2.73, 0.14],
  [-9.28, -37.82, 13.53, 1.61, 2.66, 0.35],
];
// Keep clear of the actual climb and perch, even in the outlying
// overhangs. Each vertical tower is rooted inside the original rock mass.
export function headwaters(scene) {
  const rock = scene.getObjectByName("Bruchwand").material;
  const leaf = scene.getObjectByName("Felsbehang").material;
  const map = scene.getObjectByName("Blätter").material.map;
  const vines = curtains(),
    roots = [];
  const scale = new Vector3();
  const profile = {
    name: "Schiefer",
    count: beds.length,
    getMatrixAt(i, m) {
      const [x, z, h, w, d, a] = beds[i];
      m.makeRotationY(a)
        .scale(scale.set(w, h + 2, d))
        .setPosition(x, h / 2 - 1, z);
    },
    getColorAt(i, c) {
      c.set([0x576a78, 0x596875, 0x6d808c, 0x394d65][i % 4]);
    },
  };
  let bed = 0;
  const shape = sediment().bake(profile, (rim, next, m) => {
    const [x, z, h, w] = beds[bed++];
    vines.trail(rim, next, m);
    if (w > 1.3) roots.push([x, h - 0.06, z, Math.min(w * 1.14, h > 20 ? 1.54 : h > 16 ? 1.88 : 2.45)]);
  });
  const newRocks = new Mesh(shape, rock),
    opening = new Mesh(vault(), rock),
    curtain = new Mesh(vines.finish(), leaf);
  newRocks.name = "Quellmassiv";
  opening.name = "Mondgewölbe";
  curtain.name = "Hangranken";
  newRocks.castShadow = opening.castShadow = true;
  const trees = windbreak(roots, map);
  trees[0].name = "Kammholz";
  trees[1].name = "Kammkronen";
  const objects = [newRocks, opening, curtain, ...trees];
  scene.add(...objects);
  return () => {
    scene.remove(...objects);
    for (const obj of objects) obj.geometry.dispose();
    for (const tree of trees) tree.material.dispose();
  };
}
