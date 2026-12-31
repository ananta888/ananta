import { belly as spread } from "../orbital/load.js";
import { pattern } from "../roaming/scales.js";
import * as T from "three";
import { segments, profiles, girth } from "./spine.js";

export function body(i) {
  const a = profiles[i],
    verts = [],
    colors = [],
    joints = [],
    weights = [],
    indices = [];
  const sides = 36,
    rings = segments * 4;
  const back = new T.Color(a.back),
    belly = new T.Color(a.belly),
    edge = new T.Color(a.edge);
  for (let j = 0; j <= rings; j++) {
    const u = j / rings,
      at = u * segments,
      lo = Math.floor(at),
      f = at - lo;
    for (let k = 0; k <= sides; k++) {
      const theta = (k * Math.PI * 2) / sides,
        c = Math.cos(theta),
        v = Math.sin(theta);
      const shingle =
        0.5 + 0.5 * Math.cos(Math.PI * 0.5 * j + 1.6 * Math.cos(12 * theta + Math.PI * Math.floor(j / 4)));
      const scale =
        girth(i, u) * (1.013 + (0.028 * shingle - 0.013) * T.MathUtils.smoothstep(v, -0.96, -0.65));
      verts.push(scale * c, scale * v * 0.92, 0);
      const under = T.MathUtils.smoothstep(-v, 0.49, 0.79);
      const wave = 0.5 + 0.5 * Math.cos(10 * theta + 24 * u + 2 * Math.cos(u * 11));
      const base = back.clone().lerp(edge, 0.18 + 0.41 * wave * shingle + 0.13 * v);
      if (i !== 1 && u < 0.81 && Math.abs(v + 0.41) < 0.07) base.lerp(belly, 0.64);
      if (i === 3 && j % 19 < 2) base.lerp(belly, 0.75);
      base.lerp(belly, under).multiplyScalar(0.78 + 0.34 * shingle);
      colors.push(...base.toArray());
      joints.push(lo, Math.min(segments, lo + 1), 0, 0);
      weights.push(1 - f, f, 0, 0);
      if (j && k < sides) {
        const l = j * (sides + 1) + k,
          r = l + 1;
        indices.push(l - sides - 1, l, r, r, r - sides - 1, l - sides - 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  for (const [name, data, size] of [
    ["position", verts, 3],
    ["color", colors, 3],
    ["skinWeight", weights, 4],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(data, size));
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(joints, 4));
  g.setIndex(indices);
  // Ring-space normals. Bind frames share the ring origin, and the sampled
  // world-space bone transforms place them along the measured trail.
  const normals = [];
  for (let j = 0; j <= rings; j++)
    for (let k = 0; k <= sides; k++) {
      const t = (k * Math.PI * 2) / sides;
      normals.push(Math.cos(t), Math.sin(t), 0.11 * Math.sin((Math.PI * j) / 2 + 1.5 * Math.cos(12 * t)));
    }
  g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  const mat = new T.MeshStandardMaterial({
    roughness: 0.43,
    metalness: 0.1,
    vertexColors: true,
    side: T.DoubleSide,
  });
  spread(g, i);
  pattern(g, mat, i);
  const mesh = new T.SkinnedMesh(g, mat);
  mesh.name = a.id + "-skin";
  const bones = Array.from({ length: segments + 1 }, (_, j) => {
    const bone = new T.Bone();
    bone.name = "Spine" + j;
    mesh.add(bone);
    return bone;
  });
  mesh.bind(new T.Skeleton(bones));
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, bones };
}
