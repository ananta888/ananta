import { Vector3, MathUtils, Color } from "three";

// Work only in the guardian's original eye frame. Keep the throat boundary,
// jaw joints, vertex layout, skin weights and crown. Dampen short alternating
// ridges from reconstruction without changing the snout's main silhouette.
export function refine(skull) {
  const skin = skull.skin,
    original = skin.geometry;
  const { socketA: a, socketB: b } = skin.material.uniforms;
  const centre = new Vector3().addVectors(a.value, b.value).multiplyScalar(0.5);
  const lateral = new Vector3().subVectors(b.value, a.value).normalize();
  const front = new Vector3().crossVectors(lateral, new Vector3(0, 1, 0)).normalize();
  const g = original.clone(),
    { position: p, color: c } = g.attributes,
    ix = g.index.array;
  const graph = new Map();
  for (let j = 0; j < ix.length; j++) {
    const k = ix[j];
    if (!graph.has(k)) graph.set(k, []);
    graph.get(k).push(ix[j % 3 === 2 ? j - 2 : j + 1]);
  }
  const v = new Vector3(),
    avg = new Vector3(),
    temp = new Vector3();
  const { smoothstep } = MathUtils;
  const weight = new Map();
  const slate = new Color(0x263957),
    brass = new Color(0xe4ac4c);
  const ink = new Color(0x0d1523),
    ivory = new Color(0xdac29a),
    jade = new Color(0x137272);
  for (const k of graph.keys()) {
    v.fromBufferAttribute(p, k).sub(centre);
    const x = v.dot(lateral),
      z = v.dot(front);
    const mask =
      smoothstep(v.y, -0.087, -0.044) * smoothstep(z, -0.115, -0.04) * (1 - smoothstep(v.y, 0.044, 0.088));
    if (!mask) continue;
    weight.set(k, mask);
    // The original muzzle runs slightly diagonally across the eye frame.
    // Leave the rear of the hood untouched. Trace its actual sloping lip.
    const ridge = x + 0.39 * z - 0.006;
    const band = 0.024 - 0.22 * z + 0.005 * Math.cos(50 * z);
    const brow = 1 - smoothstep(Math.abs(v.y - band), 0.001, 0.008);
    const col = new Color().fromBufferAttribute(c, k);
    const pigment = smoothstep(v.y, -0.086, -0.041) * smoothstep(z, -0.072, -0.02);
    const lip = v.y + 0.015 + 0.3 * z + 0.005 * Math.sin(z * 30);
    const chin = 1 - smoothstep(lip, -0.012, -0.003);
    const crown = Math.hypot((ridge - 0.009) / 0.022, (v.y - 0.067) / 0.022);
    const enamel = (1 - smoothstep(crown, 0.5, 0.83)) * smoothstep(z, 0.015, 0.045);
    const edge = (1 - smoothstep(Math.abs(crown - 1), 0.065, 0.3)) * smoothstep(z, 0.015, 0.04);
    const mouth = 1 - smoothstep(Math.abs(lip), 0.0018, 0.0068);
    const nostril = Math.hypot((Math.abs(ridge) - 0.015) / 0.006, (v.y + 0.012) / 0.005);
    col
      .lerp(slate, 0.58 * pigment)
      .lerp(ivory, 0.68 * chin * pigment)
      .lerp(
        ink,
        0.98 * pigment * Math.max(mouth, (1 - smoothstep(nostril, 0.38, 1.25)) * smoothstep(z, 0.072, 0.089)),
      )
      .lerp(brass, Math.max(edge, 0.93 * mask * brow * smoothstep(Math.abs(ridge), 0.013, 0.038)))
      .lerp(jade, enamel);
    c.setXYZ(k, col.r, col.g, col.b);
  }
  const prev = p.clone();
  for (const amount of [0.48, 0.48, 0.42, 0.3, -0.24]) {
    prev.copyArray(p.array);
    for (const [k, mask] of weight) {
      const links = graph.get(k);
      avg.setScalar(0);
      for (const j of links) avg.add(temp.fromBufferAttribute(prev, j));
      avg.divideScalar(links.length);
      v.fromBufferAttribute(prev, k).lerp(avg, amount * mask);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  // Soften the downward hook of the reconstructed beak. Preserve the
  // eye centres, temple and throat, lifting and broadening just the lip.
  for (const k of weight.keys()) {
    v.fromBufferAttribute(p, k);
    temp.copy(v).sub(centre);
    const z = temp.dot(front),
      x = temp.dot(lateral) + 0.39 * z - 0.006;
    const tip = smoothstep(z, 0.043, 0.1) * (1 - smoothstep(temp.y, 0.006, 0.052));
    v.y += 0.018 * tip;
    v.addScaledVector(lateral, 0.2 * tip * x);
    p.setXYZ(k, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  for (const k of graph.keys()) {
    v.fromBufferAttribute(original.attributes.normal, k)
      .lerp(temp.fromBufferAttribute(g.attributes.normal, k), weight.get(k) ?? 0)
      .normalize();
    g.attributes.normal.setXYZ(k, v.x, v.y, v.z);
  }
  skin.geometry = g;
  return () => {
    skin.geometry = original;
    g.dispose();
  };
}
