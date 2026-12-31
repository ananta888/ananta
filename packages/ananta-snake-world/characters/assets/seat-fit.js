import * as T from "three";
import { support } from "./support.js";
import { surfaceGap } from "./contact.js";
import { performer, seated } from "./stage.js";

// This is an offline, pose-specific displacement for the coupled scene.
// Both original GLBs remain independent, including their rig and bind coordinates.
export async function fitSeat(kurma, vasuki) {
  const turtle = await performer(kurma, "shore"),
    guardian = await performer(vasuki, "shore");
  const pair = seated(turtle, guardian);
  const shell = turtle.scene.children.find((x) => x.isSkinnedMesh),
    snake = guardian.scene.children.find((x) => x.isSkinnedMesh);
  const mount = guardian.scene.parent;
  mount.position.add(offset);
  pair.pose(0, 0);
  const gap = surfaceGap(shell);
  const geometry = snake.geometry,
    pos = geometry.attributes.position;
  const up = new T.Vector3(0, 1, 0),
    P = new T.Vector3();
  const rest = Array.from({ length: pos.count }, (_, i) =>
    snake.getVertexPosition(i, P).clone().applyMatrix4(snake.matrixWorld),
  );
  // Gravity pulls down to the local support limit. The upper neck and face
  // move as a unit with the mount, while adjacent vertices share the load.
  const limits = Float64Array.from(rest, (p) => Math.min(0.105, gap(p) - 0.0012, p.y - 0.167));
  // Keep the tube round by sharing support across each cross section.
  const bins = new Map(),
    cell = 0.012,
    key = (x, z) => 1000 * x + z;
  for (const [i, p] of rest.entries()) {
    const x = Math.floor(p.x / cell),
      z = Math.floor(p.z / cell);
    const id = key(x, z);
    bins.set(id, Math.min(limits[i], bins.get(id) ?? Infinity));
  }
  const envelope = rest.map((p) => {
    const x = Math.floor(p.x / cell),
      z = Math.floor(p.z / cell);
    let low = 0.11;
    for (let a = -9; a <= 9; a++)
      for (let b = -9; b <= 9; b++) {
        const d = bins.get(key(x + a, z + b));
        if (d !== undefined) low = Math.min(low, d + Math.hypot(a, b) * cell * 0.89);
      }
    return low;
  });
  const desired = rest.map((p, i) => envelope[i] * (1 - T.MathUtils.smoothstep(p.y, 0.293, 0.407)));
  const near = Array.from(rest, () => new Set());
  const ix = geometry.index.array;
  for (let j = 0; j < ix.length; j++) {
    const a = ix[j],
      b = ix[j % 3 === 2 ? j - 2 : j + 1];
    near[a].add(b);
    near[b].add(a);
  }
  let drop = Float64Array.from(desired, (d, i) => Math.min(d, limits[i]));
  const weights = near.map((s, i) =>
    [...s].map((j) => [j, 1 / Math.max(0.001, rest[i].distanceTo(rest[j]))]),
  );
  for (let pass = 0; pass < 150; pass++) {
    const prev = drop;
    drop = prev.map((value, i) => {
      let sum = desired[i] * 24,
        weight = 24;
      for (const [j, w] of weights[i]) {
        sum += w * prev[j];
        weight += w;
      }
      return Math.min(limits[i], sum / weight);
    });
  }
  const vertical = new Float32Array(pos.count * 3),
    mat = new T.Matrix4(),
    delta = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const basis = [0, 1, 2].map((k) => {
      P.set(0, 0, 0).setComponent(k, 1).add(delta.fromBufferAttribute(pos, i));
      return snake.applyBoneTransform(i, P).clone().applyMatrix4(snake.matrixWorld).sub(rest[i]);
    });
    mat.makeBasis(...basis).invert();
    delta
      .copy(up)
      .multiplyScalar(-1)
      .applyMatrix4(mat)
      .toArray(vertical, i * 3);
  }
  // Measure contact after deformation. Project each binding constraint
  // onto the three contributing weights. Later lifts can only increase
  // clearance at earlier witnesses. Local deformation stays off the head.
  const result = new Float32Array(vertical.length);
  for (let i = 0; i < pos.count; i++)
    for (let k = 0; k < 3; k++) {
      const j = i * 3 + k;
      result[j] = vertical[j] * drop[i];
      pos.array[j] += result[j];
    }
  const { rows, top } = support(shell, snake);
  const settle = Float64Array.from(top, (p) => 0.00135 * (1 - T.MathUtils.smoothstep(p.y, 0.281, 0.346)));
  for (const { indices, weights, gap } of rows) {
    let excess = 0.000001 - gap,
      norm = 0;
    for (let i = 0; i < 3; i++) {
      excess += weights[i] * settle[indices[i]];
      norm += weights[i] ** 2;
    }
    if (excess > 0) for (let i = 0; i < 3; i++) settle[indices[i]] -= (excess * weights[i]) / norm;
  }
  for (let j = 0; j < result.length; j++) result[j] += vertical[j] * settle[Math.floor(j / 3)];
  return result;
}
export const offset = /* @__PURE__ */ new T.Vector3(0.025, -0.054, -0.057);
export function useSeat(turtle, guardian, delta) {
  const pair = seated(turtle, guardian);
  guardian.scene.parent.position.add(offset);
  const mesh = guardian.scene.children.find((x) => x.isSkinnedMesh);
  const geometry = mesh.geometry,
    pos = geometry.attributes.position;
  if (delta.length !== pos.count * 3) throw Error("Sitzpose");
  for (let i = 0; i < delta.length; i++) pos.array[i] += delta[i];
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  pair.pose(0);
  const bases = Array.from({ length: 9 }, (_, i) =>
    guardian.scene.getObjectByName("Tail" + i).quaternion.clone(),
  );
  return {
    scene: pair.scene,
    pose(t, g = t) {
      pair.pose(t, g);
      bases.forEach((q, i) => guardian.scene.getObjectByName("Tail" + i).quaternion.copy(q));
      pair.scene.updateMatrixWorld(true);
    },
  };
}
