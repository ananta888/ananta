import * as T from "three";

// Merge outstanding writes even when a hidden batch skipped its last upload.
// Each immutable instance group owns both attributes exclusively.
function mark(attribute, first, end) {
  const prior = attribute.updateRanges[0];
  const start = first * attribute.itemSize,
    stop = end * attribute.itemSize;
  if (prior) {
    const right = Math.max(stop, prior.start + prior.count);
    prior.start = Math.min(start, prior.start);
    prior.count = right - prior.start;
  } else attribute.addUpdateRange(start, stop - start);
  attribute.needsUpdate = true;
}

// Static, directly mounted vegetation only. The full bounds remain conservative
// even when the working instance prefix holds just one camera's survivors.
function batch(mesh) {
  const { instanceMatrix: matrix, instanceColor: color, count, geometry } = mesh;
  const rows = matrix.array.slice(),
    colors = color.array.slice();
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  if (!mesh.boundingSphere) mesh.computeBoundingSphere();
  mesh.updateWorldMatrix(true, false);
  const group = mesh.boundingSphere.clone().applyMatrix4(mesh.matrixWorld);
  group.radius += 0.18;
  const m = new T.Matrix4(),
    bounds = [],
    active = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    mesh.getMatrixAt(i, m);
    const sphere = geometry.boundingSphere.clone().applyMatrix4(m.premultiply(mesh.matrixWorld));
    sphere.radius += 0.18;
    bounds.push(sphere);
    active[i] = i;
  }
  return (frustum) => {
    if (frustum && !frustum.intersectsSphere(group)) {
      mesh.count = 0;
      return;
    }
    let n = 0,
      first = count,
      end = 0;
    for (let i = 0; i < count; i++) {
      if (frustum && !frustum.intersectsSphere(bounds[i])) continue;
      if (active[n] !== i) {
        for (let j = 0; j < 16; j++) matrix.array[16 * n + j] = rows[16 * i + j];
        for (let j = 0; j < 3; j++) color.array[3 * n + j] = colors[3 * i + j];
        active[n] = i;
        first = Math.min(first, n);
        end = n + 1;
      }
      n++;
    }
    mesh.count = n;
    if (end) {
      mark(matrix, first, end);
      mark(color, first, end);
    }
  };
}

export function visibility(scene) {
  const names = new Set(["Farn", "Blüte", "Pollen", "Moos", "Ast", "Ranken"]);
  const sets = scene.children
    .filter(
      (m) =>
        names.has(m.name) &&
        m.isInstancedMesh &&
        m.instanceColor &&
        m.count >= 16 &&
        m.frustumCulled &&
        !m.material.isShaderMaterial &&
        (m.name !== "Farn" || m.geometry.attributes.color),
    )
    .map(batch);
  const cone = new T.Frustum(),
    vp = new T.Matrix4(),
    previous = new T.Matrix4();
  let cropped = false;
  return (camera, low) => {
    if (!low) {
      if (cropped) for (const select of sets) select(null);
      cropped = false;
      return;
    }
    camera.updateMatrixWorld();
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (cropped && vp.equals(previous)) return;
    cone.setFromProjectionMatrix(vp);
    for (const select of sets) select(cone);
    previous.copy(vp);
    cropped = true;
  };
}
