import { BufferAttribute, Vector3 } from "three";

// The small offline patch contains a deletion bit per original triangle and
// replacement indices only. Both draw ranges share every vertex attribute.
function ranges(geometry, packet) {
  const full = geometry.index.array,
    n = full.length / 3,
    offset = Math.ceil(n / 8);
  const bytes = atob(packet);
  if (!(full instanceof Uint16Array) || n !== 67880 || bytes.length < offset || (bytes.length - offset) % 6)
    throw Error("Falsches Panzermodell");
  // Fixed to the checked build output. Fill the second range directly to
  // avoid a transient growable array of 128,163 JavaScript numbers.
  const protectedEnd = full.length + 42721 * 3;
  const combined = new Uint16Array(full.length + 46620 * 3);
  combined.set(full);
  let k = full.length;
  for (let i = 0; i < n; i++) {
    if (bytes.charCodeAt(i >> 3) & (1 << (i & 7))) continue;
    combined[k++] = full[3 * i];
    combined[k++] = full[3 * i + 1];
    combined[k++] = full[3 * i + 2];
  }
  if (k !== protectedEnd || k + (bytes.length - offset) / 2 !== combined.length)
    throw Error("Falscher Panzerumfang");
  for (let i = offset; i < bytes.length; i += 2, k++) {
    const v = bytes.charCodeAt(i) | (bytes.charCodeAt(i + 1) << 8);
    if (v >= geometry.attributes.position.count) throw Error("Ungültiger Panzerindex");
    combined[k] = v;
  }
  return new BufferAttribute(combined, 1);
}

export function shellDetail(mesh, packet) {
  const g = mesh.geometry,
    original = g.index,
    { start, count } = g.drawRange;
  const combined = ranges(g, packet);
  g.setIndex(combined);
  g.setDrawRange(0, original.count);
  const eye = new Vector3();
  let far = false;
  return {
    select(camera, height, economy) {
      // Always use full detail for the mirror + shadow passes. In economy,
      // use the closest depth of the entire animated animal, including feet.
      const bounds = mesh.boundingSphere;
      const radius = bounds.radius * mesh.matrixWorld.getMaxScaleOnAxis();
      eye.copy(bounds.center).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      const depth = -eye.z - radius;
      const diameter = (height * camera.projectionMatrix.elements[5] * radius) / depth;
      const next =
        economy &&
        camera.isPerspectiveCamera &&
        depth > camera.near &&
        diameter > 0 &&
        diameter < (far ? 116 : 92);
      if (next !== far) {
        far = next;
        g.setDrawRange(far ? original.count : 0, far ? combined.count - original.count : original.count);
      }
    },
    dispose() {
      g.dispose();
      g.setIndex(original);
      g.setDrawRange(start, count);
    },
  };
}
