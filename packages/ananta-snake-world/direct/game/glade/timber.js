import { BufferGeometry, Float32BufferAttribute } from "three";

// Coordinates describe the chain anchor on the underside
// of one of the two sweeping limbs of the western fig.
export const lamps = [
  { at: [-5.58, 5.93, 22.07], drop: 1.55, scale: 0.55 },
  { at: [-4.42, 5.92, 21.36], drop: 0.99, scale: 0.48 },
];
export function hang(put, rod, metal, lantern) {
  for (const {
    at: [x, y, z],
    drop,
    scale,
  } of lamps) {
    const chain = drop - 0.59 * scale;
    put("Kette", rod, metal, 0x714431, x, y - chain / 2, z, 0.012, chain, 0.012);
    lantern(put, x, y - drop, z, scale);
  }
}

// Planed edges with physical 12 mm bevels. The upper walking surface,
// total span and parent lift transform stay at the original bounds.
export function plank() {
  const pos = [],
    uv = [],
    idx = [];
  const rim = [
    [0.496, 0.5],
    [0.5, 0.37],
    [0.5, -0.4],
    [0.496, -0.5],
    [-0.496, -0.5],
    [-0.5, -0.4],
    [-0.5, 0.37],
    [-0.496, 0.5],
  ];
  const rings = [
    [-0.5, 0.994],
    [-0.469, 1],
    [0.469, 1],
    [0.5, 0.994],
  ];
  // First bevel along the length, then soften the two end-grain caps.
  for (const [j, [z, k]] of rings.entries())
    for (const [i, [x, h]] of rim.entries()) {
      const y = h;
      pos.push(x * k, y * (k === 1 ? 1 : 0.87), z);
      uv.push(0.5 + x * k, z + 0.5);
      if (j === 0) continue;
      const a = j * 8 + i,
        b = j * 8 + ((i + 1) % 8);
      idx.push(a - 8, a, b, b, b - 8, a - 8);
    }
  for (let i = 1; i < 7; i++) idx.push(0, i, i + 1, 24, 24 + i + 1, 24 + i);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
