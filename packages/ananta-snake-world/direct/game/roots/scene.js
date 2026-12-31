import * as T from "three";
import { gridOf } from "../floodplain/basin.js";
import { bedAt } from "../floodplain/reeds.js";
import { fig, retireTwin } from "./fig.js";
import { finish, release } from "./materials.js";
import { visibility } from "./visibility.js";
import { shingle, verge } from "./verge.js";
import { relief } from "../biome.js";

function unfold(fan) {
  const old = fan.geometry,
    g = old.clone(),
    p = g.attributes.position;
  if (p.count !== 21) throw Error("Unerwartete Blattspreite");
  for (let i = 0; i < 21; i++) {
    const t = Math.floor(i / 3) / 6,
      edge = (i % 3) - 1;
    const w = p.getX(i) * (0.62 + 0.16 * t + 0.081 * edge);
    p.setXYZ(
      i,
      w + 0.076 * t * t,
      p.getY(i) * 0.78 + 0.48 * w * Math.sin(t * 5.2) - 0.046 * t ** 3,
      0.83 * t + 0.048 * edge * Math.sin(t * Math.PI),
    );
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  fan.geometry = g;
  fan.computeBoundingSphere();
  return () => {
    fan.geometry = old;
    fan.computeBoundingSphere();
    g.dispose();
  };
}

function duff(ground) {
  const { position: p, color } = ground.attributes,
    original = color.array.slice();
  const c = new T.Color(),
    leaf = new T.Color(0x86532f),
    earth = new T.Color(0x64482e);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      d = Math.hypot(x + 7.5, z - 21.7);
    if (d > 4.5) continue;
    const fleck = relief(x * 7, z * 7),
      shade = 1 - T.MathUtils.smoothstep(d, 0.74, 2.38 + 0.66 * fleck);
    c.fromBufferAttribute(color, i).lerp(fleck < 0 ? earth : leaf, shade * 0.58);
    c.multiplyScalar(1 - 0.48 * shade);
    color.setXYZ(i, c.r, c.g, c.b);
  }
  color.needsUpdate = true;
  return () => {
    color.array.set(original);
    color.needsUpdate = true;
  };
}

export function roots(scene, art, camera) {
  const floor = scene.getObjectByName("Uferboden"),
    tree = scene.getObjectByName("Uferfeige");
  const grid = gridOf(floor.geometry),
    bed = (x, z) => bedAt(floor.geometry.attributes.position, grid, x, z);
  const oldFig = tree.geometry,
    oldBark = tree.material,
    oldSoil = floor.material;
  const restoreTwin = retireTwin(scene),
    restoreFan = unfold(scene.getObjectByName("Blattfächer"));
  const restoreSoil = duff(floor.geometry);
  tree.geometry = fig(bed);
  tree.material = finish("bark");
  floor.material = finish("soil");
  const banks = [verge(bed), shingle(bed, floor.material)];
  scene.add(...banks);
  const select = visibility(scene);
  const { prepare, dispose } = art;
  art.prepare = (renderer, view, t) => {
    // Restore every shadow caster before the planar reflection pass.
    select(camera, view.low);
    prepare(renderer, view, t);
  };
  let dead = false;
  art.dispose = () => {
    if (dead) return;
    dead = true;
    select(camera, false);
    scene.remove(...banks);
    for (const node of banks) {
      node.geometry.dispose();
      node.material.dispose();
    }
    tree.geometry.dispose();
    release(tree.material);
    release(floor.material);
    tree.geometry = oldFig;
    tree.material = oldBark;
    floor.material = oldSoil;
    restoreTwin();
    restoreFan();
    restoreSoil();
    dispose();
  };
}
