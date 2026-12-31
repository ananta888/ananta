import { Box3, Frustum, Matrix4, Vector3 } from "three";

// Partition only immobile, opaque, world-space surfaces. A triangle belongs
// to one cell. The full bounds of all three corners determine visibility,
// so even triangles straddling several cells cannot be cut at their seams.
export function sectors(g, span = 8) {
  const pos = g.attributes.position,
    index = g.index;
  if (!index || g.groups.length || g.drawRange.start || g.drawRange.count !== Infinity)
    throw Error("Unerwarteter Geländeausschnitt");
  if (!g.boundingSphere) g.computeBoundingSphere();
  const original = index.array.slice(),
    bins = new Map(),
    p = new Vector3();
  for (let i = 0; i < original.length; i += 3) {
    const a = original[i],
      b = original[i + 1],
      c = original[i + 2];
    const x = Math.floor((pos.getX(a) + pos.getX(b) + pos.getX(c)) / (3 * span));
    const z = Math.floor((pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / (3 * span));
    const id = x + "," + z;
    let bin = bins.get(id);
    if (!bin) {
      bin = { box: new Box3(), ids: [], active: true };
      bins.set(id, bin);
    }
    bin.ids.push(a, b, c);
    for (let k = i; k < i + 3; k++) bin.box.expandByPoint(p.fromBufferAttribute(pos, original[k]));
  }
  const cells = Array.from(bins.values());
  for (const bin of cells) {
    bin.ids = new original.constructor(bin.ids);
    bin.box.expandByScalar(0.04);
  }
  let full = true;
  return (clip) => {
    if (!clip) {
      if (!full) {
        index.array.set(original);
        index.needsUpdate = true;
        g.setDrawRange(0, Infinity);
        for (const cell of cells) cell.active = true;
        full = true;
      }
      return;
    }
    let dirty = false;
    for (const cell of cells) {
      const active = clip.intersectsBox(cell.box);
      if (active !== cell.active) dirty = true;
      cell.active = active;
    }
    if (!dirty) return;
    let count = 0;
    for (const cell of cells)
      if (cell.active) {
        index.array.set(cell.ids, count);
        count += cell.ids.length;
      }
    g.setDrawRange(0, count);
    index.needsUpdate = true;
    full = false;
  };
}

export function terrainSelection(scene) {
  const staticNames = new Set(["Uferboden", "Uferblock", "Bruchwand"]);
  const groups = scene.children.filter((m) => staticNames.has(m.name));
  const identity = new Matrix4();
  const planes = new Frustum(),
    vp = new Matrix4();
  const cells = groups.map((m) => {
    m.updateMatrix();
    if (m.isInstancedMesh || !m.matrix.equals(identity) || m.material.transparent)
      throw Error("Sichtauswahl nur für festes Gelände");
    return sectors(m.geometry);
  });
  return (camera) => {
    if (camera) {
      camera.updateMatrixWorld();
      planes.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    }
    for (const select of cells) select(camera ? planes : null);
  };
}
