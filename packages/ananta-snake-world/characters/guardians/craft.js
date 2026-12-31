import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { grid } from "../revision/sculpt.js";
export { grid };
export const tau = Math.PI * 2;
export const v = (x, y, z) => new T.Vector3(x, y, z);
export const colors = {
  deep: 0x101f35,
  steel: 0x365374,
  slate: 0x263e60,
  light: 0x597491,
  ivory: 0xecd4a0,
  cream: 0xffe6bd,
  gold: 0xe9b35d,
  bronze: 0x95602c,
  bright: 0xffdd89,
  ink: 0x040c1b,
  jade: 0x52d3b9,
  cyan: 0x1d9eab,
};
export function group(parent, name, at = [0, 0, 0], bone = false) {
  const node = bone ? new T.Bone() : new T.Group();
  node.name = name;
  node.position.set(...at);
  parent.add(node);
  return node;
}
export function curve(controls, r, segments = 22, sides = 7, loop = false) {
  return new T.TubeGeometry(
    new T.CatmullRomCurve3(
      controls.map((p) => (Array.isArray(p) ? v(...p) : p)),
      loop,
    ),
    segments,
    r,
    sides,
    loop,
  );
}
export function oval(at, size, n = 16, rotation = [0, 0, 0]) {
  const g = new T.SphereGeometry(1, n, Math.max(6, Math.floor(n * 0.64)));
  return g
    .scale(...size)
    .applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation)))
    .translate(...at);
}
export function paint(g, color) {
  const normals = g.attributes.normal;
  // Repeated vertices at the tip of a petal share the nearest patch normal.
  for (let i = 0; i < normals.count; i++) {
    const n = v().fromBufferAttribute(normals, i);
    if (n.lengthSq() < 1e-12) {
      for (let step = 1; step < normals.count; step++) {
        if (i + step < normals.count && n.fromBufferAttribute(normals, i + step).lengthSq() > 0.1) break;
        if (i >= step && n.fromBufferAttribute(normals, i - step).lengthSq() > 0.1) break;
      }
      if (n.lengthSq() < 1e-12) throw Error("Leere Oberflächennormale");
      normals.setXYZ(i, n.x, n.y, n.z);
    }
  }
  const pos = g.attributes.position,
    arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const c =
      typeof color === "function" ? color(g.attributes.uv.getX(i), g.attributes.uv.getY(i), i) : color;
    (c.isColor ? c : new T.Color(c)).toArray(arr, i * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(arr, 3));
  return g;
}
export function material(kind) {
  const [roughness, metalness] = {
    metal: [0.3, 0.68],
    gem: [0.16, 0.22],
    skin: [0.52, 0.045],
    horn: [0.42, 0.12],
    eye: [0.145, 0.05],
  }[kind];
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness, metalness });
  mat.name = kind;
  return mat;
}
// Batching is local to one rigid attachment. A movable head or ankle keeps
// its own transform. No static material grouping crosses a joint.
export function workshop(parent) {
  const sets = new Map();
  function add(g, color, kind = "skin") {
    if (!sets.has(kind)) sets.set(kind, []);
    sets.get(kind).push(paint(g, color));
  }
  function finish() {
    for (const [kind, parts] of sets) {
      const geometry = mergeGeometries(parts);
      if (!geometry) throw Error("Materialgruppe " + kind);
      const mesh = new T.Mesh(geometry, material(kind));
      mesh.name = parent.name + "_" + kind;
      parent.add(mesh);
      for (const g of parts) g.dispose();
    }
    sets.clear();
  }
  return { add, finish };
}
export function drop(parent, name, anchor, length) {
  const joint = group(parent, name, anchor, true),
    { add, finish } = workshop(joint);
  for (let j = 0; j < 3; j++)
    add(
      oval([0, -0.045 * j, 0], [0.038, 0.036, 0.038]),
      j === 1 ? colors.jade : colors.gold,
      j === 1 ? "gem" : "metal",
    );
  add(oval([0, -0.144, 0], [0.067, 0.058, 0.067]), colors.gold, "metal");
  for (let j = 0; j < 13; j++) {
    const a = (tau * j) / 13;
    add(
      curve(
        [
          v(0.03 * Math.sin(a), -0.17, 0.03 * Math.cos(a)),
          v(0.04 * Math.sin(a), -length * 0.62, 0.04 * Math.cos(a)),
          v(0.071 * Math.sin(a) + 0.045, -length + 0.012 * Math.sin(5 * a), 0.07 * Math.cos(a)),
        ],
        0.012,
        8,
        5,
      ),
      j % 3 === 0 ? colors.jade : colors.cyan,
    );
  }
  finish();
  return joint;
}
export function lotus(add, at, r) {
  const [x, y, z] = at;
  for (let j = 0; j < 10; j++) {
    const a = (tau * j) / 10;
    const petal = grid(10, 9, (u, t) => {
      const w = Math.sin(Math.PI * t) ** 0.83,
        rad = r * (0.19 + 0.88 * t),
        b = a + 0.32 * (2 * u - 1) * w;
      return [
        x + rad * Math.sin(b),
        y + r * (0.7 * t * t + 0.13 * Math.cos(tau * u) * w),
        z + rad * Math.cos(b),
      ];
    });
    add(
      petal,
      (u, t) =>
        new T.Color(colors.bronze).lerp(
          new T.Color(colors.bright),
          0.43 + 0.4 * Math.cos(u * tau) + 0.16 * t,
        ),
      "metal",
    );
  }
  add(oval([x, y + r * 0.49, z], [r * 0.475, r * 0.45, r * 0.475], 28), colors.jade, "gem");
}
