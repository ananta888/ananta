import { Vector3 } from "three";
// Broad phase for the 117 relief probes. Drop only static triangle meshes
// with no triangle overlapping the entire eye-to-board volume. The original
// line-of-sight raycaster still decides every individual hit.
export function nearby(solids, eye, handles) {
  const lo = eye.clone(),
    hi = eye.clone();
  for (const p of handles) {
    lo.min(p);
    hi.max(p);
  }
  lo.addScalar(-0.001);
  hi.addScalar(0.001);
  return solids.filter((mesh) => {
    const geo = mesh.geometry,
      pos = geo?.attributes?.position;
    if (
      !pos ||
      mesh.isInstancedMesh ||
      mesh.isSkinnedMesh ||
      geo.morphAttributes.position ||
      mesh.isBatchedMesh
    )
      return true;
    const a = new Vector3(),
      b = new Vector3(),
      c = new Vector3();
    function read(v, i) {
      const idx = geo.index ? geo.index.getX(i) : i;
      return v.fromBufferAttribute(pos, idx).applyMatrix4(mesh.matrixWorld);
    }
    for (let i = 0; i < (geo.index?.count ?? pos.count); i += 3) {
      read(a, i);
      read(b, i + 1);
      read(c, i + 2);
      if (
        Math.max(a.x, b.x, c.x) < lo.x ||
        Math.min(a.x, b.x, c.x) > hi.x ||
        Math.max(a.z, b.z, c.z) < lo.z ||
        Math.min(a.z, b.z, c.z) > hi.z ||
        Math.max(a.y, b.y, c.y) < lo.y ||
        Math.min(a.y, b.y, c.y) > hi.y
      )
        continue;
      return true;
    }
    return false;
  });
}
