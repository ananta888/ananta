import * as T from "three";
import { group, oval, curve, workshop, colors as c, grid } from "../guardians/craft.js";
import { plume, wing } from "./plumes.js";
import { saddle, airborne, home } from "../../direct/game/eagle/route.js";
const { sin, cos, PI } = Math;
const bone = (p, name, pos) => group(p, name, pos, true);
function crown(root) {
  const neck = bone(root, "Neck", [0, 0.94, -0.44]);
  const head = bone(neck, "Head", [0, 0.38, -0.315]);
  const jaw = bone(head, "Beak", [0, -0.077, -0.19]);
  const { add, finish } = workshop(head),
    ruff = workshop(neck),
    mandible = workshop(jaw);
  ruff.add(oval([0, 0.14, -0.098], [0.348, 0.444, 0.37], 22, [-0.44, 0, 0]), 0xdfac58);
  for (let i = 0; i < 22; i++) {
    const a = (i * PI) / 11;
    ruff.add(
      oval([0.31 * sin(a), 0.035 + 0.05 * sin(3 * a), -0.128 + 0.324 * cos(a)], [0.108, 0.272, 0.103], 10, [
        -0.22 * cos(a),
        0,
        0.41 * sin(a),
      ]),
      i % 2 ? 0xe8c785 : 0xffe6a3,
    );
  }
  ruff.finish();
  add(oval([0, 0, 0], [0.294, 0.282, 0.346], 24, [-0.09, 0, 0]), 0xffecb9);
  // Curved culmen, sharp hook, dark cere and independent lower bill.
  add(
    grid(23, 16, (u, t) => {
      const a = PI * 2 * u,
        r = 0.151 * (1 - 0.96 * t ** 2);
      return [
        r * cos(a),
        -0.023 + 0.111 * sin(PI * t) - 0.19 * t ** 3 + r * 0.78 * sin(a),
        -0.19 - 0.386 * t + 0.041 * t ** 4,
      ];
    }),
    (u, t) => (t > 0.81 ? 0x45223a : t > 0.55 ? 0xce6720 : 0xffb52c),
    "horn",
  );
  mandible.add(oval([0, -0.046, -0.139], [0.125, 0.059, 0.179], 16, [0.09, 0, 0]), 0xd9791c, "horn");
  mandible.finish();
  const eyes = [];
  for (const side of [-1, 1]) {
    const eye = bone(head, "Eye" + (side < 0 ? "L" : "R"), [side * 0.213, 0.038, -0.187]);
    const e = workshop(eye);
    e.add(oval([0, 0, 0], [0.081, 0.084, 0.093]), 0x312232);
    e.add(oval([side * 0.035, 0.004, -0.041], [0.057, 0.069, 0.069]), 0xff9d19, "eye");
    e.add(oval([side * 0.059, 0.004, -0.069], [0.038, 0.052, 0.045]), 0x090716, "eye");
    e.add(oval([side * 0.078, 0.033, -0.092], [0.014, 0.016, 0.018], 9), 0xffffff);
    e.finish();
    eyes.push(eye);
    add(
      curve(
        [
          [side * 0.076, 0.076, -0.294],
          [side * 0.21, 0.119, -0.244],
          [side * 0.292, 0.139, -0.047],
          [side * 0.282, 0.131, 0.099],
        ],
        0.036,
        13,
      ),
      0x9d5429,
    );
    add(oval([side * 0.11, 0.01, -0.345], [0.018, 0.021, 0.047], 10), 0x642e1c);
    for (let i = 0; i < 6; i++)
      add(
        oval([side * (0.21 - 0.026 * i), 0.086 + 0.038 * i, 0.181], [0.077, 0.063, 0.272 + 0.015 * i], 11, [
          -0.28 - 0.06 * i,
          side * 0.33,
          0,
        ]),
        i % 2 ? 0xd8832c : 0xffd675,
      );
    add(
      curve(
        [
          [0, 0.18, -0.247],
          [side * 0.168, 0.211, -0.113],
          [side * 0.269, 0.14, 0.026],
          [side * 0.193, 0.112, 0.216],
        ],
        0.022,
        16,
      ),
      c.gold,
      "metal",
    );
  }
  add(oval([0, 0.199, -0.224], [0.062, 0.081, 0.037]), c.gold, "metal");
  add(oval([0, 0.198, -0.253], [0.043, 0.061, 0.023]), c.jade, "gem");
  finish();
  return (t, f, bank, beat) => {
    neck.rotation.x = -0.44 * f + 0.047 * sin(beat) * f + 0.025 * sin(2 * t);
    head.rotation.set(
      0.365 * f + 0.05 * sin(1.63 * t),
      0.28 * sin(t * 1.28) * (1 - f) - bank * 0.43,
      -bank * 0.68,
    );
    jaw.rotation.x = -0.09 * (1 + sin(beat)) * (0.5 + 0.5 * cos(2 * t));
    for (const eye of eyes) eye.scale.y = 1 - 0.93 * Math.exp(-((sin(t * 0.87) * 24) ** 2));
  };
}
function leg(root, s) {
  const name = s < 0 ? "L" : "R";
  const knee = bone(root, "Knee" + name, [s * 0.207, 0.589, 0.063]),
    foot = bone(knee, "Talons" + name, [0, -0.506, -0.042]);
  const thigh = workshop(knee),
    toes = workshop(foot);
  thigh.add(oval([0, -0.076, 0.038], [0.166, 0.239, 0.21], 14, [-0.39, 0, 0]), 0x813e24);
  thigh.add(
    curve(
      [
        [0, -0.13, 0],
        [0, -0.269, 0.069],
        [0, -0.496, -0.04],
      ],
      0.055,
      11,
    ),
    c.gold,
    "horn",
  );
  thigh.add(oval([0, -0.348, 0.031], [0.082, 0.054, 0.084]), 0x23867d);
  for (let i = -1; i < 3; i++) {
    const x = i < 2 ? i * 0.12 : 0,
      z = i < 2 ? -0.245 : 0.174;
    toes.add(
      curve(
        [
          [0, 0, 0],
          [x * 0.5, 0.014, z * 0.5],
          [x, -0.016, z],
        ],
        0.039,
        8,
        6,
      ),
      0xf3a624,
    );
    toes.add(
      curve(
        [
          [x, -0.016, z],
          [x * 1.04, -0.035, z * 1.18],
          [x * 1.06, -0.071, z * 1.24],
        ],
        0.019,
        7,
        5,
      ),
      c.ink,
      "horn",
    );
  }
  toes.finish();
  thigh.finish();
  return (f) => {
    knee.rotation.x = -1.42 * f;
    foot.rotation.x = 0.44 * f;
  };
}
export function eagle(scene) {
  const seat = group(scene, "Saddle"),
    root = bone(seat, "Breast", [0, -saddle, 0]);
  const { add, finish } = workshop(root);
  add(oval([0, 0.771, 0.055], [0.47, 0.426, 0.841], 24, [0.072, 0, 0]), 0x653129);
  add(oval([0, 0.72, -0.303], [0.444, 0.44, 0.49], 20), 0xae602c);
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 7; i++) {
        const z = -0.564 + i * 0.158 + 0.064 * row;
        add(
          oval(
            [side * (0.366 + 0.049 * sin((PI * i) / 7) - 0.023 * row), 0.852 - row * 0.127, z],
            [0.092, 0.147, 0.194],
            10,
            [0.57, side * 0.16, 0],
          ),
          [0x904120, 0xd9903e, 0x793519][row],
        );
      }
    add(
      curve(
        [
          [side * 0.096, 1.08, -0.54],
          [side * 0.394, 0.92, -0.505],
          [side * 0.385, 0.63, -0.558],
          [side * 0.084, 0.497, -0.628],
        ],
        0.04,
      ),
      c.gold,
      "metal",
    );
  }
  add(oval([0, 1.132, 0.012], [0.356, 0.087, 0.346]), 0x117977);
  add(oval([0, 1.191, 0], [0.276, 0.065, 0.301]), 0x643229);
  for (const z of [-0.244, 0.236])
    add(
      curve(
        [
          [-0.238, 1.152, z],
          [0, 1.275, z],
          [0.238, 1.152, z],
        ],
        0.029,
      ),
      0xe2a348,
      "horn",
    );
  finish();
  const tail = bone(root, "Fan", [0, 0.788, 0.553]),
    fan = workshop(tail);
  for (let i = -5; i <= 5; i++) {
    const t = i / 5;
    plume(
      fan.add,
      [t * 0.126, 0.044 - 0.049 * Math.abs(t), 0],
      [t * 0.68, -0.08, 1.35 - 0.328 * t * t],
      0.162,
      0x481e26,
      i % 2 ? 0xffba57 : 0xffda8b,
      0,
      0.1,
    );
    plume(
      fan.add,
      [t * 0.097, 0.118, 0],
      [t * 0.45, 0.09, 0.69 - 0.125 * t * t],
      0.124,
      0x197e7e,
      0x44ddd1,
      0,
      0.051,
      false,
    );
  }
  fan.finish();
  const gaze = crown(root),
    wings = [wing(root, -1), wing(root, 1)],
    feet = [leg(root, -1), leg(root, 1)];
  seat.traverse((m) => {
    if (m.isMesh) {
      m.geometry.deleteAttribute("uv");
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  function pose(b, t, still = false) {
    const f = airborne(b.mode) ? T.MathUtils.smoothstep(b.y - home.y, 0, 2.4) : 0;
    const ease = T.MathUtils.smoothstep(b.elapsed, 0, 7);
    const stroke =
      b.mode === "glide"
        ? 1 - 0.94 * ease
        : b.mode === "flap"
          ? 0.06 + 0.94 * ease
          : b.mode === "approach"
            ? 0.44
            : 0.97;
    const amp = (still ? 0.21 : 1) * f * stroke;
    seat.position.set(b.x, b.y + saddle, b.z);
    seat.rotation.set(b.pitch, -b.yaw, b.bank, "YXZ");
    tail.scale.z = 0.55 + 0.45 * f;
    tail.rotation.set(0.99 * (1 - f) + 0.063 * sin(b.wing) * amp, 0.18 * b.bank, 0);
    tail.scale.x = 1 + 0.48 * Math.abs(b.bank);
    for (const flap of wings) flap(f, b.wing, amp, b.bank);
    for (const foot of feet) foot(f);
    gaze(still ? 0 : t, f, b.bank, b.wing);
  }
  return { seat, pose };
}
