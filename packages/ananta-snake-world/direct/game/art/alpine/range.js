import * as T from "three";
import { relief } from "../../biome.js";

// Bearings in radians, looking north from the centre of the lake. Setbacks
// and saddle heights keep the view of the sun open from both dock lenses.
const summits = [
  [-1.56, 31, 0.31],
  [-1.28, 37, 0.21],
  [-1.14, 31, 0.16],
  [-1.04, 33, 0.2],
  [-0.83, 24, 0.18],
  [-0.64, 28, 0.15],
  [-0.48, 35, 0.18],
  [-0.38, 30, 0.19],
  [-0.22, 40, 0.22],
  [-0.157, 45, 0.192],
  [-0.071, 39, 0.2],
  [0.04, 32, 0.14],
  [0.25, 39, 0.235],
  [0.38, 36, 0.17],
  [0.53, 42, 0.22],
  [0.69, 30, 0.21],
  [1.27, 34, 0.5],
];
const { sin, cos, abs, PI } = Math;
const smooth = T.MathUtils.smoothstep;
function skyline(a, far) {
  let h = 18 + 4 * sin(11 * a) + 3 * cos(18 * a);
  for (const [bearing, height, width] of summits) {
    const f = (a - bearing) / width;
    if (abs(f) < 1) h = Math.max(h, height - (height - 14) * Math.pow(abs(f), f < 0 ? 1.27 : 1.05));
  }
  const broken = relief(146 * a, far ? 31 : 61) * 2.4 + relief(495 * a, 14) * 1.61;
  return (far ? 1.08 * h : 8.5 + 0.39 * h + 3.1 * sin(17 * a)) + broken;
}

function position(a, u, far) {
  const bend = a + 0.036 * (1 - u) * sin(a * 14.1) + 0.008 * sin(a * 29.3 + u * 5);
  const bed = (far ? 86 : 70) + 5.75 * sin(6 * bend + 0.45) + 1.4 * cos(15 * bend);
  const run = far ? 30 : 19;
  const crest = 0.78 + 0.052 * cos(17 * bend) + 0.027 * sin(13 * bend);
  const h = skyline(bend + (far ? 0 : 0.295), far);
  const pitch = u / crest;
  const undulation = relief(198 * bend + u * 6, 7 * u + (far ? 39 : 0));
  const rib = abs(undulation) + 0.31 * abs(relief(357 * bend + 11 * u, 13 * u));
  const shelf = 1.4 * relief(711 * bend, 35 * u);
  const y =
    -3 +
    h * Math.max(0, 1 - abs(pitch - 1) * (pitch > 1 ? 2.45 : 0.97)) +
    smooth(u, 0, 0.4) * (4.9 * rib + shelf - 1.11);
  const r = bed + u * run;
  return [sin(a) * r, y, -cos(a) * r, rib];
}

// Include the return slope to keep the horizon volumetric in reflections.
// A narrow rear strip completes the ring without spending the north-face
// sampling density on the part hidden behind the forest.
export function mountainGeometry(far, low) {
  const rows = low ? 9 : 16,
    north = low ? 260 : 546,
    rear = low ? 100 : 180,
    cols = north + rear;
  const indices = [],
    xyz = [],
    tone = [],
    uv = [];
  for (let col = 0; col <= cols; col++) {
    const a = col <= north ? -PI / 2 + (PI * col) / north : PI / 2 + (PI * (col - north)) / rear;
    for (let j = 0; j <= rows; j++) {
      const [x, y, z, groove] = position(col === cols ? -PI / 2 : a, j / rows, far);
      xyz.push(x, y, z);
      uv.push((x - z * 0.39) / 13, y / 18);
      tone.push(groove);
      if (col && j) {
        const i = col * (rows + 1) + j,
          k = i - rows - 1;
        indices.push(k - 1, i - 1, k, k, i - 1, i);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("groove", new T.Float32BufferAttribute(tone, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
