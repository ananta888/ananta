// North is -Z. D8 chooses the largest strictly downhill grade on a bounded
// patch. Channel cells stop at first contact, before a confluence or lake.
import { reach, streams } from "../watershed/network.js";
const branches = streams.filter((r) => ["spring", "east", "step"].includes(r.id));
export function outlet(x, z, h) {
  const wet = reach(x, z);
  if (!wet || h >= wet.y || wet.dist > 1) return null;
  const branch = branches.find((r) => {
    const row = r.sample(z);
    return row.x === wet.x && row.z === wet.z;
  });
  return branch ? (branch.id === "step" ? "Stufenbach" : "Ostbach") : null;
}
export function drainage(height, accept = outlet) {
  const width = 13,
    depth = 9;
  const points = Array.from({ length: width * depth }, (_, id) => {
    const col = id % width,
      row = Math.floor(id / width);
    // Same vertices and precision as the 144 x 144 Rapier heightfield.
    const x = (96 * (76 + col)) / 144 - 48,
      z = (96 * (36 + row)) / 144 - 48;
    const h = Math.fround(height(x, z));
    if (!Number.isFinite(h)) throw new RangeError("Geländehöhe");
    const channel = accept(x, z, h);
    const edge = !col || !row || col === width - 1 || row === depth - 1;
    return { col, row, id, x, z, h, channel, next: null, end: channel ?? (edge ? "Rand" : null) };
  });
  for (const p of points) {
    if (p.end) continue;
    let best = 0;
    for (const dy of [-1, 0, 1])
      for (const dx of [-1, 0, 1]) {
        if (!dy && !dx) continue;
        const n = points[p.id + dy * width + dx];
        const slope = (p.h - n.h) / Math.hypot(n.x - p.x, n.z - p.z);
        if (slope > best) {
          best = slope;
          p.next = n.id;
        }
      }
    if (p.next === null) p.end = "Senke oder flach";
  }
  for (const p of [...points].sort((a, b) => a.h - b.h)) {
    if (!p.end) p.end = points[p.next].end;
  }
  function path(id) {
    const chain = [];
    for (let i = id; i !== null; i = points[i].next) chain.push(points[i]);
    return chain;
  }
  return { width, depth, points, path };
}
