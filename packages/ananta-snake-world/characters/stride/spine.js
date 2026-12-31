import { bearing, height } from "../support/bearing.js";
import { departure } from "../roaming/rest.js";
import * as T from "three";
import { paths } from "../../direct/game/stride/paths.js";
import { ground as terrain } from "../support/bearing.js";

export const profiles = [
  {
    id: "ananta",
    cut: -0.032,
    scale: 2.33,
    angle: -2.27,
    r: 0.154,
    length: 2.53,
    rise: 0.44,
    back: 0x154878,
    edge: 0x348bb0,
    belly: 0xe6b067,
  },
  {
    id: "luna",
    cut: -0.02,
    scale: 2.04,
    angle: -2.18,
    r: 0.155,
    length: 2.31,
    rise: 0.25,
    back: 0x996cba,
    edge: 0xe6aed7,
    belly: 0xffddbf,
  },
  {
    id: "infinity",
    cut: 0.105,
    scale: 2.43,
    angle: -2.3,
    r: 0.129,
    length: 2.94,
    rise: 0.22,
    back: 0x287135,
    edge: 0x90bf42,
    belly: 0xf8cf52,
  },
  {
    id: "guardian",
    cut: -0.033,
    scale: 1.75,
    angle: -2.55,
    r: 0.114,
    length: 2.05,
    rise: 0.26,
    back: 0x17304d,
    edge: 0x337e82,
    belly: 0xca9751,
  },
];
export const segments = 44;
export function girth(i, u) {
  const a = profiles[i];
  const taper = 1 - 0.96 * T.MathUtils.smoothstep(u, 0.58, 1);
  return a.r * taper * (0.91 + 0.12 * Math.sin(Math.PI * u) + 0.07 * Math.cos(4 * Math.PI * u));
}
export function backbone(i) {
  const a = profiles[i],
    path = i === 2 ? departure(paths[i]) : paths[i],
    ds = a.length / segments;
  const points = Array.from({ length: segments + 1 }, () => new T.Vector3());
  const ahead = new T.Vector3(),
    side = new T.Vector3(),
    up = new T.Vector3(),
    basis = new T.Matrix4();
  const frames = points.map(() => new T.Quaternion());
  function solve(row, time) {
    const [mode, mm, , look, interest, pace] = row;
    const h = bearing(i, row, time);
    let s = mm / 1000;
    for (let j = 0; j <= segments; j++) {
      const u = j / segments,
        p = points[j],
        prev = points[j - 1];
      const offset = height(h, j * ds, girth(i, u));
      let dist = 0;
      for (let iteration = 0; iteration < 9; iteration++) {
        const q = path.point(mode, s - dist);
        p.set(q.x, terrain(q.x, q.z) + offset, q.z);
        if (!prev) break;
        const err = ds - p.distanceTo(prev);
        if (Math.abs(err) < 1e-6) break;
        dist = Math.max(0, dist + err);
      }
      s -= dist;
    }
    for (let j = 0; j <= segments; j++) {
      const q = points[Math.max(0, j - 1)],
        p = points[Math.min(segments, j + 1)];
      ahead.subVectors(q, p).normalize();
      side.set(ahead.z, 0, -ahead.x).normalize();

      up.crossVectors(ahead, side);
      frames[j].setFromRotationMatrix(basis.makeBasis(side, up, ahead));
    }
    return points;
  }
  return { points, frames, solve, ds };
}
