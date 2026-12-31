import { Box3, Matrix4, Sphere, Vector3 } from "three";

// Enclose only indexed vertices: the extracted heads still carry unused body
// vertices. Every nonzero influence gets the complete rest point and jaw
// excursion. Linear blend skinning stays inside the convex union bounds.
function influenceBoxes(mesh) {
  const { geometry: g, skeleton } = mesh;
  const { position, skinWeight, skinIndex } = g.attributes;
  const deltas = g.morphAttributes.position ?? [];
  if (deltas.length && !g.morphTargetsRelative) throw Error("Unbekannte Gesichtsdaten");
  const boxes = skeleton.bones.map((bone, i) => ({
    bone,
    bind: new Matrix4().multiplyMatrices(skeleton.boneInverses[i], mesh.bindMatrix),
    box: new Box3(),
  }));
  const seen = new Uint8Array(position.count),
    lo = new Vector3(),
    hi = new Vector3();
  for (const i of g.index.array) {
    if (seen[i]) continue;
    seen[i] = 1;
    lo.fromBufferAttribute(position, i);
    hi.copy(lo);
    for (const delta of deltas) {
      for (const axis of [0, 1, 2]) {
        const v = delta.getComponent(i, axis);
        if (v < 0) lo.setComponent(axis, lo.getComponent(axis) + v);
        else hi.setComponent(axis, hi.getComponent(axis) + v);
      }
    }
    let sum = 0;
    for (let k = 0; k < 4; k++) {
      const weight = skinWeight.getComponent(i, k);
      if (weight === 0) continue;
      if (!(weight > 0)) throw Error("Ungültiges Gelenkgewicht");
      const { box } = boxes[skinIndex.getComponent(i, k)];
      box.expandByPoint(lo).expandByPoint(hi);
      sum += weight;
    }
    if (Math.abs(sum - 1) > 0.0001) throw Error("Ungebundener Hautpunkt");
  }
  return boxes.filter((b) => !b.box.isEmpty());
}

function animated(mesh) {
  const parts = influenceBoxes(mesh),
    bounds = new Box3(),
    scratch = new Box3(),
    transform = new Matrix4();
  const prior = mesh.boundingSphere,
    sphere = new Sphere();
  mesh.boundingSphere = sphere;
  return {
    update() {
      bounds.makeEmpty();
      for (const { bone, bind, box } of parts) {
        transform.multiplyMatrices(mesh.bindMatrixInverse, bone.matrixWorld).multiply(bind);
        bounds.union(scratch.copy(box).applyMatrix4(transform));
      }
      bounds.getBoundingSphere(sphere);
      sphere.radius += 0.002;
    },
    restore() {
      mesh.boundingSphere = prior;
    },
  };
}

// Neck loft and contact strips rewrite their small position buffers per pose.
function surface(g) {
  const prior = g.boundingSphere;
  g.boundingSphere = new Sphere();
  return {
    update() {
      g.computeBoundingSphere();
    },
    restore() {
      g.boundingSphere = prior;
    },
  };
}

// Keep object.visible and animation clocks untouched. Three checks these
// bounds independently for the main camera, mirror and each shadow camera.
export function castBounds(roots) {
  const entries = [];
  for (const root of roots)
    root.traverse((mesh) => {
      if (!mesh.isMesh || (!mesh.isSkinnedMesh && mesh.frustumCulled)) return;
      const cull = mesh.frustumCulled;
      const box = mesh.isSkinnedMesh ? animated(mesh) : surface(mesh.geometry);
      entries.push({ mesh, cull, box });
    });
  return {
    update() {
      for (const root of roots) root.updateMatrixWorld(true);
      for (const { mesh, box } of entries) {
        box.update();
        mesh.frustumCulled = true;
      }
    },
    restore() {
      for (const { mesh, box, cull } of entries) {
        box.restore();
        mesh.frustumCulled = cull;
      }
    },
  };
}
