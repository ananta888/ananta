import * as T from "three";
import { curve, grid, group, oval, workshop, colors as c } from "../guardians/craft.js";
const { sin, cos, PI } = Math;
// A separate curved vane on either side of the rachis. The ends narrow
// asymmetrically and sweep backwards. Colour follows the feather, not world UV.
export function plume(add, start, end, width, base, accent, curl = 0.045, arch = 0.05, detail = true) {
  const dx = end[0] - start[0],
    dz = end[2] - start[2],
    d = Math.hypot(dx, dz) || 1;
  const vane = grid(detail ? 8 : 4, detail ? 17 : 9, (u, t) => {
    const q = 2 * u - 1,
      w = width * (0.036 + 0.97 * sin(t * PI) ** 0.56) * (1 + 0.12 * q);
    const barb = q * w + curl * t * t;
    return [
      start[0] + dx * t - (dz * barb) / d,
      start[1] + (end[1] - start[1]) * t + arch * sin(PI * t) - 0.038 * q * q * sin(PI * t),
      start[2] + dz * t + (dx * barb) / d,
    ];
  });
  const dark = new T.Color(base),
    tip = new T.Color(accent),
    gold = new T.Color(c.gold);
  add(vane, (u, t) => {
    const edge = Math.abs(2 * u - 1);
    const v = dark.clone().lerp(tip, t * 0.59 + 0.33 * (t > 0.89));
    if (t > 0.72 && t < 0.81) v.lerp(gold, 0.84);
    if (u === 0.5) v.lerp(gold, 0.29);
    return v.multiplyScalar((1 - 0.49 * edge) * (0.88 + 0.12 * cos(36 * t - 5 * edge)));
  });
}
export function wing(chest, side) {
  const label = side > 0 ? "R" : "L";
  const joint = (p, n, at) => group(p, n + label, at, true);
  const shoulder = joint(chest, "Shoulder", [side * 0.285, 0.91, -0.32]);
  const elbow = joint(shoulder, "Elbow", [side * 0.78, 0.02, 0]);
  const wrist = joint(elbow, "Wrist", [side * 0.88, 0.04, -0.11]);
  const coverts = joint(elbow, "Secondaries", [0, 0, 0]);
  const primaries = joint(wrist, "Primaries", [0, 0, 0]);
  function layer(parent, fn) {
    const { add, finish } = workshop(parent);
    fn(add);
    finish();
    if (side === -1)
      for (const m of parent.children)
        if (m.isMesh) {
          // Reflection changes the winding as well as the normals.
          m.geometry.scale(-1, 1, 1);
          const a = m.geometry.index.array;
          for (let i = 0; i < a.length; i += 3) {
            const j = a[i + 1];
            a[i + 1] = a[i + 2];
            a[i + 2] = j;
          }
        }
  }
  for (const [bone, len, count] of [
    [shoulder, 0.78, 7],
    [elbow, 0.88, 8],
  ]) {
    layer(bone, (add) => {
      add(oval([len * 0.52, 0, 0.135], [len * 0.76, 0.145, 0.378], 16), 0x6a392a);
      add(
        curve(
          [
            [-0.05, 0.05, -0.094],
            [len * 0.52, 0.094, -0.193],
            [len, 0.036, -0.1],
          ],
          0.044,
          14,
        ),
        0xd39942,
        "horn",
      );
      for (let i = 0; i < count; i++) {
        const x = ((i + 0.28) * len) / count;
        if (bone === shoulder)
          plume(
            add,
            [x, -0.022, 0.03],
            [x + 0.09, -0.18, 0.98 + 0.12 * sin(PI * x)],
            0.143,
            0x563325,
            0xf4af51,
          );
        for (let row = 0; row < 3; row++) {
          const z = 0.14 - row * 0.137;
          plume(
            add,
            [x - 0.09, 0.112 + 0.034 * row, z],
            [x + 0.15, 0.04 + row * 0.046, z + 0.59 - 0.06 * row],
            0.134,
            row === 0 ? 0x924329 : row === 1 ? 0x167981 : 0x9c5527,
            row === 1 ? 0x63efd0 : 0xffce68,
            0.038,
            0.052,
            false,
          );
        }
      }
    });
  }
  layer(coverts, (add) => {
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      plume(
        add,
        [t * 0.87, 0.01, 0.095],
        [t * 1.14 + 0.09, -0.154 + 0.044 * t, 0.99 - 0.08 * t],
        0.148,
        0x301f35,
        0xc17739,
        0.032,
      );
    }
  });
  layer(primaries, (add) => {
    for (let i = 0; i < 10; i++) {
      const t = i / 9,
        a = 0.03 + t * 1.35;
      const len = 1.84 - 0.68 * t + 0.12 * sin(PI * t);
      plume(
        add,
        [-0.14 + 0.09 * t, 0.015 - 0.017 * i, 0.12 * t],
        [len * cos(a), 0.035 - 0.19 * t, len * sin(a) - 0.27 + 0.11 * t],
        0.148 + 0.044 * t,
        0x251c33,
        i % 2 ? 0xa35032 : 0xbe783b,
        0.076,
        0.087,
      );
    }
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      plume(
        add,
        [-0.09, 0.125, 0.02],
        [1.11 * cos(t * 1.36), 0.065 - 0.13 * t, 0.89 * sin(t * 1.36) - 0.06],
        0.183,
        0x97411c,
        0xf1b54f,
        0.03,
        0.067,
        false,
      );
      plume(
        add,
        [-0.156, 0.184, -0.085],
        [0.72 * cos(t * 1.41), 0.157 - 0.096 * t, 0.598 * sin(t * 1.41) - 0.088],
        0.12,
        0x153245,
        0x54dbc3,
        0.041,
        0.046,
        false,
      );
    }
  });
  return (spread, beat, amplitude, bank) => {
    const fold = 1 - spread;
    const stroke = (shift) => amplitude * sin(beat - shift);
    shoulder.rotation.set(
      0.71 * fold,
      -side * 1.44 * fold,
      side * (0.1 + stroke(0) * 0.55 - 0.42 * fold) - bank * 0.15,
      "ZYX",
    );
    elbow.rotation.set(0.03, side * (2.96 * fold + 0.12), side * (-0.1 + stroke(0.66) * 0.26));
    wrist.rotation.set(
      0.23 * fold,
      -side * (3.04 * fold + 0.18),
      side * (0.09 - 0.09 * fold + 0.19 * stroke(1.19)),
    );
    primaries.rotation.x = 0.095 * stroke(1.06) + 0.26 * fold;
    coverts.rotation.x = 0.18 * stroke(0.82) + 0.46 * fold;
  };
}
