import * as T from "three";

// A cupped surface runs from the flower centre to the lip. The lateral
// edges round off independently, keeping petals and the stamen together.
function flower() {
  const pos = [],
    rgb = [],
    idx = [];
  for (let j = 0; j < 5; j++) {
    const phase = 2.39996 * j + 0.09 * Math.sin(j + 1),
      size = 0.75 + 0.21 * Math.cos(4 * j);
    for (let k = 0; k <= 3; k++) {
      const t = k / 3,
        arch = Math.sin(Math.PI * t);
      const yaw = phase + 0.17 * Math.sin(2.07 * j) * t;
      for (const side of [-1, 0, 1]) {
        const r = t * size * (1 - 0.094 * side * side),
          w = side * (0.015 + 0.345 * Math.sin(Math.PI * t ** 1.4) ** 0.62);
        const y = 0.43 * t + 0.127 * arch + 0.079 * side * side * arch + 0.08 * Math.sin(phase * 3) * t;
        pos.push(r * Math.sin(yaw) + w * Math.cos(yaw), y, r * Math.cos(yaw) - w * Math.sin(yaw));
        const col = new T.Color(0xff9642).lerp(new T.Color(0xfff9f2), Math.min(1, 1.14 * t));
        rgb.push(...col.multiplyScalar(0.94 - 0.12 * side + 0.14 * arch).toArray());
        const i = pos.length / 3 - 1;
        if (k && side !== -1) idx.push(i - 4, i - 1, i, i - 4, i, i - 3);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function petals(scene) {
  const bloom = flower(),
    fan = scene.getObjectByName("Blattfächer");
  const leaf = fan.geometry.clone(),
    p = leaf.attributes.position;
  for (let j = 0; j < p.count; j++) {
    const t = Math.floor(j / 3) / 6,
      x = p.getX(j);
    const bend = 0.105 * Math.sin(Math.PI * t) * t;
    p.setXYZ(j, 0.66 * x + bend, p.getY(j) + 0.52 * x * t - 0.12 * t * t, p.getZ(j) - 0.08 * Math.abs(x));
  }
  leaf.computeVertexNormals();
  const original = [];
  for (const node of scene.children) {
    if (node !== fan && node.name !== "Blüte" && node.name !== "Lotus") continue;
    original.push([node, node.geometry]);
    node.geometry = node === fan ? leaf : bloom;
    node.computeBoundingSphere();
  }
  return () => {
    for (const [node, g] of original) {
      node.geometry = g;
      node.computeBoundingSphere();
    }
    leaf.dispose();
    bloom.dispose();
  };
}
