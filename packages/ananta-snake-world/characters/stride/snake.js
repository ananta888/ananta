import { gaze } from "../support/gaze.js";
import { expression } from "../support/bearing.js";
import { throat } from "../support/throat.js";
import { contactStrip } from "./contact.js";
import * as T from "three";
import { backbone, profiles, segments } from "./spine.js";
import { body } from "./skin.js";

// Select just the connected head above the measured throat plane. This
// matters at Infinity's crossing, where another loop rises above the plane.
function head(scene, cut) {
  const skin = scene.children.find((o) => o.isSkinnedMesh),
    g = skin.geometry;
  const p = g.attributes.position,
    ix = g.index.array;
  const graph = Array.from({ length: p.count }, () => []);
  for (let i = 0; i < ix.length; i++) {
    const a = ix[i],
      b = ix[i % 3 === 2 ? i - 2 : i + 1];
    graph[a].push(b);
    graph[b].push(a);
  }
  let top = 0;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > p.getY(top)) top = i;
  const kept = new Set([top]),
    rim = new Set(),
    faces = [];
  for (const a of kept)
    for (const b of graph[a]) {
      if (p.getY(b) >= cut) kept.add(b);
      else rim.add(a);
    }
  for (let i = 0; i < ix.length; i += 3)
    if (kept.has(ix[i]) && kept.has(ix[i + 1]) && kept.has(ix[i + 2]))
      faces.push(ix[i], ix[i + 1], ix[i + 2]);
  if (!faces.length || !rim.size) throw Error("Schnitt am Hals fehlt");
  g.setIndex(faces);
  const box = new T.Box3(),
    v = new T.Vector3();
  for (const j of rim) box.expandByPoint(v.fromBufferAttribute(p, j));
  const pivot = box.getCenter(new T.Vector3());
  // Remove animation influence just at the new attachment. All facial
  // vertices, their vertex colours, original eye meshes and lids survive.
  for (const j of kept) {
    const u = T.MathUtils.smoothstep(p.getY(j) - cut, 0.013, 0.069);
    if (u === 1) continue;
    const w = g.attributes.skinWeight,
      joint = g.attributes.skinIndex;
    let slot = 0;
    for (let k = 1; k < 4; k++) if (w.array[4 * j + k] < w.array[4 * j + slot]) slot = k;
    for (let k = 0; k < 4; k++) if (joint.array[4 * j + k] === 0) slot = k;
    for (let k = 0; k < 4; k++) w.array[4 * j + k] *= u;
    if (joint.array[4 * j + slot] !== 0) {
      w.array[4 * j + ((slot + 1) % 4)] += w.array[4 * j + slot];
      w.array[4 * j + slot] = 0;
    }
    joint.array[4 * j + slot] = 0;
    w.array[4 * j + slot] += 1 - u;
  }
  scene.position.copy(pivot).negate();
  return { pivot, faces: faces.length / 3, skin };
}
function leaf(parent) {
  const mat = new T.MeshStandardMaterial({ color: 0x9aca38, roughness: 0.48, metalness: 0.09 });
  for (const d of [-1, 1]) {
    const petal = new T.Mesh(new T.SphereGeometry(1, 14, 9), mat);
    petal.scale.set(0.052, 0.021, 0.113);
    petal.position.set(0.048 * d, 0.065, -0.076);
    petal.rotation.y = -0.51 * d;
    petal.rotation.x = 0.39;
    parent.add(petal);
  }
}
export function snakeActor(actor, i) {
  const profile = profiles[i],
    chain = backbone(i);
  const { mesh, bones } = body(i),
    snake = new T.Group(),
    neck = new T.Group();
  snake.name = profile.id;
  snake.add(mesh, neck);
  const contact = contactStrip(i, snake, chain);
  const skull = head(actor.scene, profile.cut);
  neck.add(actor.scene);
  neck.scale.setScalar(profile.scale);
  const join = throat(snake, neck, skull, mesh, chain, profile),
    focus = gaze(actor.scene, i);
  if (i === 2) leaf(bones[segments]);
  function pose(row, time, still = false) {
    const t = still ? 0 : time;
    actor.pose((t + 1.23 * i) % 8);
    const pts = chain.solve(row, t);
    snake.position.copy(pts[0]);
    contact();
    for (const [j, bone] of bones.entries()) {
      bone.position.subVectors(pts[j], pts[0]);
      bone.quaternion.copy(chain.frames[j]);
    }
    expression(neck, i, row, t, profile.angle);
    join.update();
    focus(row, t, still);
    return pts;
  }
  return { snake, pose, chain, skull, neck, join };
}
