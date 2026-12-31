import * as T from "three";
import { ground } from "../../../characters/support/bearing.js";
import { girth, segments } from "../../../characters/stride/spine.js";

// Tight ambient occlusion below the loaded scutes. The outer penumbra
// and the raised neck fade separately with the local ground clearance.
const offsets = [-1.92, -1.13, -0.65, 0, 0.65, 1.13, 1.92];
const opacity = [0, 0.24, 0.64, 0.84, 0.64, 0.24, 0];
export function contactStrip(i, group, chain) {
  const width = offsets.length,
    size = (segments + 1) * width;
  const geometry = new T.BufferGeometry(),
    indices = [];
  const p = new T.BufferAttribute(new Float32Array(size * 3), 3);
  const color = new T.BufferAttribute(new Float32Array(size * 4), 4);
  for (let j = 0; j < size; j++) {
    color.setXYZW(j, 0.027, 0.018, 0.009, 0);
    if (j >= width && j % width) indices.push(j - width - 1, j - width, j - 1, j - 1, j - width, j);
  }
  geometry.setIndex(indices);
  geometry.setAttribute("position", p);
  geometry.setAttribute("color", color);
  const mat = new T.MeshBasicMaterial({
    transparent: true,
    vertexColors: true,
    side: T.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  mat.forceSinglePass = true;
  const shade = new T.Mesh(geometry, mat);
  shade.frustumCulled = false;
  group.add(shade);
  const side = new T.Vector3();
  return () => {
    for (const [j, v] of chain.points.entries()) {
      const r = girth(i, j / segments);
      const gap = v.y - ground(v.x, v.z) - r * 0.92;
      const load = (1 - T.MathUtils.smoothstep(gap, 0.004, 0.205)) * T.MathUtils.smoothstep(j, 0, 4);
      side.set(1, 0, 0).applyQuaternion(chain.frames[j]).multiplyScalar(r);
      for (let k = 0; k < width; k++) {
        const n = j * width + k,
          x = v.x + offsets[k] * side.x,
          z = v.z + offsets[k] * side.z;
        p.setXYZ(n, x - group.position.x, ground(x, z) + 0.004 - group.position.y, z - group.position.z);
        color.setW(n, load * opacity[k]);
      }
    }
    p.needsUpdate = color.needsUpdate = true;
  };
}
