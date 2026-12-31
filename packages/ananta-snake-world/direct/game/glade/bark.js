import { CylinderGeometry, Float32BufferAttribute } from "three";

// Distant and near trees share their placement, height and canopy forks.
// Three fluted profiles vary by stand, using the existing fig bark texture.
function trunk(type) {
  const sides = 16,
    steps = 9;
  const g = new CylinderGeometry(0.54, 1, 1, sides, steps);
  const { position: p, uv } = g.attributes;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i),
      t = h + 0.5,
      a = Math.atan2(p.getX(i), p.getZ(i));
    const ridge = Math.sin(6 * a + type * 2 + 2 * t) + 0.47 * Math.cos(11 * a - 3 * t);
    const rib = Math.max(0, Math.cos(4 * a + type + t * 3));
    const base = Math.max(0, 1 - t * 3);
    const r = (1 + 0.09 * ridge) * (1 + base * (0.14 + 0.43 * rib));
    const x = p.getX(i) * r + 0.18 * Math.sin(h * 5);
    const z = p.getZ(i) * r + 0.19 * Math.sin(Math.PI * t) * Math.sin(type * 2.7 + t * 2);
    p.setXYZ(i, x, h, z);
    uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 3);
    const light = (0.77 + 0.17 * ridge + 0.23 * t) * (1 - 0.29 * base);
    colors.push(
      light * (1.08 - 0.12 * type),
      light * (0.9 + 0.08 * type + 0.24 * base),
      light * (0.8 + 0.16 * type),
    );
  }
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let j = 0; j <= steps; j++) {
    const i = j * (sides + 1),
      k = i + sides;
    const x = n.getX(i) + n.getX(k),
      y = n.getY(i) + n.getY(k),
      z = n.getZ(i) + n.getZ(k);
    const mag = Math.hypot(x, y, z);
    for (const at of [i, k]) n.setXYZ(at, x / mag, y / mag, z / mag);
  }
  g.computeBoundingSphere();
  return g;
}

export function bark(scene) {
  const profiles = [0, 1, 2].map(trunk);
  const material = scene.getObjectByName("Uferfeige").material.clone();
  const originals = [];
  for (const node of scene.children) {
    if (node.name !== "Stamm" || !node.isInstancedMesh) continue;
    originals.push([node, node.material, node.geometry]);
    node.geometry = profiles[(originals.length - 1) % 3];
    node.material = material;
    node.computeBoundingSphere();
  }
  return () => {
    for (const [node, old, geo] of originals) {
      node.geometry = geo;
      node.material = old;
      node.computeBoundingSphere();
    }
    for (const g of profiles) g.dispose();
    material.dispose();
  };
}
