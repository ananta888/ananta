import { BufferGeometry, Float32BufferAttribute } from "three";
import { channel, streams, ease } from "../watershed/network.js";

// Outside the navigable grid. Continue the same outlet around the spur,
// with its banks shielding the far boundary from a walker at the ford.
const outlet = streams.at(-1),
  start = outlet.sample(outlet.end);
export const canyon = channel("canyon", "lower-valley", [
  [start.z, start.x, start.width],
  [61.5, 19.5, 1.48],
  [65, 21.2, 1.54],
  [69, 19.8, 1.78],
  [75, 13.2, 2.1],
  [81, 12.2, 2.16],
  [87, 17.4, 2.58],
  [95, 26.8, 3.2],
]);

export function slope(x, z, q) {
  const across = Math.abs(x - q.x) / q.width;
  const stone = Math.sin(0.69 * x + 0.23 * z) * 0.55 + 0.45 * Math.sin(x * 1.23 - 0.43 * z);
  const fold = 0.8 + 0.23 * Math.cos(0.26 * x + 0.14 * z) + 0.12 * Math.sin(0.31 * x - 0.47 * z);
  const scree = ease(0.45, 1.82, across) * (0.76 + 0.17 * stone);
  const ledge = ease(1.48, 5.3, across) * (0.64 + 0.36 * fold);
  const ridge = ease(3.2, 9, across);
  const rise = 6.9 + 3.1 * Math.sin(0.27 * z + 0.12 * x) + 2 * stone;
  return q.y - 0.42 + scree + ledge * rise + ridge * (7.6 * fold + 2.7 * stone);
}
function connect(ids, i, n) {
  ids.push(i - n - 1, i - 1, i - n, i - 1, i, i - n);
}
function extend(g, rows) {
  const coords = Array.from(g.attributes.position.array),
    idx = Array.from(g.index.array);
  const attributes = {};
  for (const k of Object.keys(g.attributes))
    if (k !== "position" && k !== "normal") attributes[k] = Array.from(g.attributes[k].array);
  rows(coords, attributes, idx);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(coords, 3));
  for (const [k, v] of Object.entries(attributes))
    geo.setAttribute(k, new Float32BufferAttribute(v, g.attributes[k].itemSize));
  geo.setIndex(idx);
  if (g.attributes.normal) geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}
export function valleySides(g) {
  return extend(g, (p, { color, uv }, idx) => {
    const row = [];
    for (let i = 0; i < p.length; i += 3) if (p[i + 2] === start.z) row.push([p[i], p[i + 1]]);
    if (row.length < 12) throw Error("Südlicher Geländerand fehlt");
    const n = row.length;
    for (let j = 1; j <= 72; j++) {
      const z = start.z + j * 0.5,
        q = canyon.sample(z);
      for (let i = 0; i < n; i++) {
        const [x0, h0] = row[i],
          u = i / (n - 1),
          k = p.length / 3;
        const spread = u * 2 - 1;
        const x = x0 + (q.x + spread * (10 + 20 * spread * spread) - x0) * ease(59, 64, z);
        const relief = 0.82 + 0.17 * Math.sin(0.78 * x + 0.35 * z) + 0.08 * Math.sin(1.87 * z - x);
        const blend = ease(59, 62, z);
        const height = h0 * (1 - blend) + slope(x, z, q) * blend;
        p.push(x, height, z);
        color.push(0.15 * relief, 0.206 * relief, 0.132 * relief);
        uv.push(0.51 + 0.17 * relief, 0.55 + 0.23 * relief);
        if (i) connect(idx, k, n);
      }
    }
  });
}
export function beyondBend(g) {
  return extend(g, (p, { runoff }, idx) => {
    const edge = [];
    for (let i = 0; i < p.length; i += 3) if (p[i + 2] === start.z) edge.push(i / 3);
    edge.sort((a, b) => p[3 * a] - p[3 * b]);
    const n = edge.length;
    if (n < 10) throw Error("Südlicher Gewässerrand fehlt");
    let previous = edge;
    for (let j = 1; j <= 72; j++) {
      const z = start.z + j * 0.5,
        q = canyon.sample(z),
        row = [];
      for (let i = 0; i < n; i++) {
        const side = (p[3 * edge[i]] - start.x) / start.width,
          k = p.length / 3;
        p.push(q.x + side * q.width, q.y, z);
        runoff.push(side, 0.82 + 0.28 * Math.abs(q.dx), 0, 0.019);
        if (i) idx.push(previous[i - 1], k - 1, previous[i], k - 1, k, previous[i]);
        row.push(k);
      }
      previous = row;
    }
  });
}
