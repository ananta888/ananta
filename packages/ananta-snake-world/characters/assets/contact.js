import * as T from "three";
export function surfaceGap(shell) {
  const v = (i) => shell.getVertexPosition(i, new T.Vector3()),
    map = new Map(),
    res = 0.01;
  const key = (x, z) => Math.floor(x / res) * 1000 + Math.floor(z / res);
  const is = shell.geometry.index.array;
  for (let i = 0; i < is.length; i += 3) {
    let a = v(is[i]),
      b = v(is[i + 1]),
      c = v(is[i + 2]);
    if (Math.max(a.y, b.y, c.y) < 0.05) continue;
    let x0 = Math.floor(Math.min(a.x, b.x, c.x) / res),
      x1 = Math.floor(Math.max(a.x, b.x, c.x) / res),
      z0 = Math.floor(Math.min(a.z, b.z, c.z) / res),
      z1 = Math.floor(Math.max(a.z, b.z, c.z) / res);
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++) {
        let k = x * 1000 + z;
        if (!map.has(k)) map.set(k, []);
        map.get(k).push([a, b, c]);
      }
  }

  return (p) => {
    let height = -Infinity;
    for (let [a, b, c] of map.get(key(p.x, p.z)) ?? []) {
      const D = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
      if (!D) continue;
      const l = ((b.z - c.z) * (p.x - c.x) + (c.x - b.x) * (p.z - c.z)) / D,
        m = ((c.z - a.z) * (p.x - c.x) + (a.x - c.x) * (p.z - c.z)) / D;
      if (l >= 0 && m >= 0 && l + m <= 1) {
        height = Math.max(height, l * a.y + m * b.y + (1 - l - m) * c.y);
      }
    }
    return p.y - height;
  };
}
