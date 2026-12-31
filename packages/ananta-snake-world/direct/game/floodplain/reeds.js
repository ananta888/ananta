import * as T from "three";
import { random } from "../valley.js";

// The plane is indexed along the NW-SE grid with a SW-NE split.
// Match the actual triangle at each root instead of hovering on the
// analytical height function between coarse samples.
export function bedAt(p, grid, x, z) {
  const u = (x - grid.x) / grid.dx,
    v = (z - grid.z) / grid.dz;
  const col = Math.floor(u),
    row = Math.floor(v),
    fx = u - col,
    fz = v - row;
  if (col < 0 || row < 0 || col + 1 >= grid.side || row + 1 >= grid.side)
    throw Error("Außerhalb des Ufergitters");
  const i = col + row * grid.side;
  const b = p.getY(i + 1),
    c = p.getY(i + grid.side);
  return fx + fz <= 1
    ? p.getY(i) * (1 - fx - fz) + b * fx + c * fz
    : p.getY(i + grid.side + 1) * (fx + fz - 1) + b * (1 - fz) + c * (1 - fx);
}

// Fixed clusters on the side banks. Leave both landings, the eastern
// shallows and the southern turtle trail open for the existing route.
export function rushes(ground, grid) {
  const next = random(1293),
    pos = [],
    index = [],
    tint = [];
  const p = ground.attributes.position;
  for (const [x, z, r] of [
    [-16, 8, 2],
    [-17.9, 1, 1.8],
    [-15, -10, 2],
    [-12, -14, 1.7],
    [15, 8, 2.1],
    [16, -6, 2.4],
    [13, -11, 2],
  ]) {
    for (let tuft = 0; tuft < 45; tuft++) {
      const a = next() * Math.PI * 2,
        d = Math.sqrt(next()) * r;
      const px = x + d * Math.cos(a),
        pz = z + d * Math.sin(a);
      const y = bedAt(p, grid, px, pz);
      if (y < -0.22 || y > 0.66) continue;
      const size = 0.21 + 0.59 * next();
      const sun = new T.Color(next() < 0.25 ? 0xdaba54 : 0xa8c558);
      for (let blade = 0; blade < 7; blade++) {
        const angle = blade * 2.4 + next() * 0.59,
          h = size * (0.64 + 0.44 * next()),
          bend = 0.19 + 0.55 * next();
        const ux = Math.sin(angle),
          uz = Math.cos(angle);
        const id = pos.length / 3;
        for (let k = 0; k < 3; k++) {
          const t = k * 0.5,
            w = (0.022 - 0.016 * t * t) * (0.68 + h);
          const dx = h * bend * t * t + 0.076 * t;
          const color = new T.Color(0x173b29).lerp(sun, t * t);
          for (const sign of [-1, 1]) {
            pos.push(
              px + dx * ux + w * uz * sign,
              y - 0.027 + h * (t - 0.21 * bend * t * t),
              pz + dx * uz - w * ux * sign,
            );
            tint.push(...color.toArray());
          }
          if (k) {
            const b = id + 2 * k;
            index.push(b - 2, b - 1, b, b, b - 1, b + 1);
          }
        }
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  mesh.name = "Uferschilf";
  return mesh;
}
