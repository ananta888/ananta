import * as T from "three";

// Replace the flat sprays of the two shoreline groves by a folded spray.
// The same alpha cutout, branch matrices and spatial visibility still apply.
function spray() {
  const g = new T.PlaneGeometry(1, 1, 2, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i);
    p.setXYZ(
      i,
      x * (1 - 0.23 * y),
      y - 0.42 * x * x + 0.06 * x,
      0.24 - 0.91 * x * x - 0.4 * y * y + 0.11 * x,
    );
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export function shadeGroves(leaves) {
  const folded = spray(),
    changed = [],
    m = new T.Matrix4(),
    point = new T.Vector3(),
    c = new T.Color();
  for (const mesh of leaves) {
    const pigment = mesh.instanceColor,
      original = pigment.array.slice();
    let near = false;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      point.setFromMatrixPosition(m);
      if (Math.abs(point.x) < 16 && point.z > 14 && point.z < 30) near = true;
      // Cool the understory and let individual high sprays catch a warm rim.
      const sun = T.MathUtils.smoothstep(point.y + 0.8 * Math.cos(point.x) + 0.6 * Math.sin(point.z), 3, 9);
      mesh.getColorAt(i, c);
      pigment.setXYZ(
        i,
        c.r * (0.49 + 0.69 * sun),
        c.g * (0.68 + 0.37 * sun),
        c.b * (1.14 - 0.21 * sun) + 0.017,
      );
    }
    changed.push([mesh, mesh.geometry, original]);
    pigment.needsUpdate = true;
    if (near) {
      mesh.geometry = folded;
      mesh.computeBoundingSphere();
    }
  }
  return () => {
    for (const [mesh, geometry, colors] of changed) {
      mesh.geometry = geometry;
      mesh.instanceColor.array.set(colors);
      mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    folded.dispose();
  };
}
