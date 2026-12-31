import * as T from "three";
import { ground } from "./bearing.js";

// One batch for the contact penumbra beneath the body and all four toes.
// Clip strength follows stance, lift and immersion on the low profile.
export function stance(root, feet) {
  const patches = [
    { joint: root, radius: 0.89 },
    ...feet.map((foot) => ({ joint: foot.joint, foot, radius: 0.285 })),
  ];
  const n = 8,
    side = n + 1;
  const g = new T.BufferGeometry(),
    indices = [],
    colors = [];
  const pos = new T.BufferAttribute(new Float32Array(patches.length * side * side * 3), 3);
  for (let i = 0; i < patches.length; i++) {
    for (let j = 0; j <= n; j++)
      for (let k = 0; k <= n; k++) {
        const v = i * side * side + j * side + k;
        colors.push(0.03, 0.018, 0.009, 0);
        if (j && k) indices.push(v - side - 1, v - 1, v - side, v - side, v - 1, v);
      }
  }
  const color = new T.Float32BufferAttribute(colors, 4);
  g.setIndex(indices);
  g.setAttribute("position", pos);
  g.setAttribute("color", color);
  const mat = new T.MeshBasicMaterial({
    transparent: true,
    vertexColors: true,
    side: T.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const shade = new T.Mesh(g, mat);
  shade.name = "Kurma-Bodenkontakt";
  shade.frustumCulled = false;
  root.add(shade);
  const local = new T.Matrix4(),
    v = new T.Vector3(),
    p = new T.Vector3();
  return (water) => {
    shade.visible = water < 0.85;
    if (!shade.visible) return;
    local.copy(root.matrixWorld).invert();
    for (const [i, { joint, foot, radius }] of patches.entries()) {
      p.setFromMatrixPosition(joint.matrixWorld);
      const phase = foot?.phase ?? 0;
      const lift = Math.sin(Math.PI * T.MathUtils.clamp((phase - 0.764) / 0.236, 0, 1)) ** 2;
      const fade = (foot ? 0.51 - 0.39 * lift : 0.39) * (1 - T.MathUtils.smoothstep(water, 0, 0.85));
      for (let j = 0; j <= n; j++)
        for (let k = 0; k <= n; k++) {
          const at = i * side * side + j * side + k;
          const dx = (2 * k) / n - 1,
            dz = (2 * j) / n - 1;
          const x = p.x + radius * dx,
            z = p.z + radius * dz;
          v.set(x, ground(x, z) + 0.006, z).applyMatrix4(local);
          pos.setXYZ(at, v.x, v.y, v.z);
          color.setW(at, fade * Math.max(0, 1 - dx * dx - dz * dz) ** 2);
        }
    }
    pos.needsUpdate = color.needsUpdate = true;
  };
}
