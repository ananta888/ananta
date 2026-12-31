import * as T from "three";
// Render only the selected patch, with one instanced draw per mark type.
const up = new T.Vector3(0, 1, 0);
function instances(group, shape, n) {
  const batch = new T.InstancedMesh(shape, new T.MeshBasicMaterial(), n);
  batch.count = 0;
  batch.frustumCulled = false;
  group.add(batch);
  return batch;
}
function stamp(batch, part, color) {
  part.updateMatrix();
  batch.setMatrixAt(batch.count, part.matrix);
  batch.setColorAt(batch.count++, new T.Color(color));
}
const tilt = 1.02;
export function relief(group, map) {
  const count = map.points.length;
  const land = instances(group, new T.BoxGeometry(0.172, 1, 0.172), count);
  const marks = instances(group, new T.TorusGeometry(0.053, 0.01, 5, 14), count);
  const tips = instances(group, new T.ConeGeometry(0.035, 0.095, 6), count);
  const boundary = instances(group, new T.BoxGeometry(0.016, 0.017, 0.19), count * 2);
  const part = new T.Object3D();
  const positions = map.points.map(
    (p) => new T.Vector3((p.col - 6) * 0.18, (p.h - 0.26) * 0.23, (p.row - 4) * 0.18),
  );
  const axis = new T.Vector3(1, 0, 0);
  const handles = positions.map((p) => p.clone().addScaledVector(up, 0.025).applyAxisAngle(axis, tilt));
  for (const layer of [land, marks, tips, boundary]) layer.rotation.x = tilt;
  function tile(p) {
    if (p.channel) return 0x259cbd;
    return new T.Color(0x93724c).lerp(new T.Color(0xa6c475), Math.max(0, Math.min(1, p.h)));
  }
  for (const p of map.points) {
    const top = positions[p.id],
      height = top.y + 0.28;
    part.position.copy(top).addScaledVector(up, -height / 2);
    part.scale.set(1, height, 1);
    stamp(land, part, tile(p));
  }
  // Draw only the known divide between opposing drainage destinations.
  // Never infer a continuation into unknown or flat cells.
  part.scale.setScalar(1);
  for (const p of map.points) {
    for (const step of [1, map.width]) {
      const q = map.points[p.id + step];
      if (!q || Math.abs(q.col - p.col) > 1 || p.channel || q.channel) continue;
      if (![p.end, q.end].includes("Ostbach") || ![p.end, q.end].includes("Stufenbach")) continue;
      const a = positions[p.id],
        b = positions[q.id];
      part.position.copy(a).lerp(b, 0.5);
      part.position.y = Math.max(a.y, b.y) + 0.034;
      part.rotation.set(0, step === 1 ? 0 : Math.PI / 2, 0);
      stamp(boundary, part, 0xffcb69);
    }
  }
  boundary.name = "G03-Wasserscheide";
  return (e) => {
    boundary.visible = e.checked;
    const path = new Set(e.checked ? map.path(e.cursor).map((p) => p.id) : []);
    marks.count = tips.count = 0;
    part.scale.setScalar(1);
    for (const p of map.points) {
      const top = positions[p.id];
      if (e.checked) {
        const color = path.has(p.id) ? 0xe4954e : tile(p);
        land.setColorAt(p.id, new T.Color(color));
      } else land.setColorAt(p.id, new T.Color(tile(p)));
      if (e.marked.has(p.id)) {
        part.position.copy(top).addScaledVector(up, 0.012);
        part.rotation.set(-Math.PI / 2, 0, 0);
        stamp(marks, part, 0xfff0a3);
      }
      if (e.checked && p.next !== null) {
        const dir = positions[p.next].clone().sub(top).normalize();
        part.position.copy(top).addScaledVector(up, 0.052);
        part.quaternion.setFromUnitVectors(up, dir);
        stamp(tips, part, p.end === "Stufenbach" ? 0x17274b : 0xfffdf3);
      }
    }
    land.instanceColor.needsUpdate = true;
    for (const layer of [marks, tips]) {
      layer.instanceMatrix.needsUpdate = true;
      if (layer.instanceColor) layer.instanceColor.needsUpdate = true;
    }
    return { handles, labels: [] };
  };
}
