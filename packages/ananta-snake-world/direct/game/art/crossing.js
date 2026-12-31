import { truss } from "../massif/span.js";
import { plank, hang } from "../glade/timber.js";
import { timber, lash } from "../monsoon/bridge.js";
import * as T from "three";
import { lights } from "./light.js";
import { bridge, terrain, stations, random } from "../valley.js";
import { addMesh, batches } from "./surfaces.js";
const { sin, cos, PI } = Math;
export function crossing(scene, staticBatch, m) {
  const moving = new T.Group();
  scene.add(moving);
  const fixed = staticBatch.place,
    lift = batches(moving);
  const boards = timber(),
    wood = plank(),
    pole = new T.CylinderGeometry(0.96, 1, 1, 10),
    cap = new T.CylinderGeometry(0.28, 1, 1, 6),
    rod = new T.CylinderGeometry(1, 1, 1, 6);
  const next = random(547),
    lamps = lights(scene),
    travel = lights(moving);
  function lantern(put, x, y, z, s = 1) {
    (put === fixed ? lamps : travel).lamp(x, y, z, s);
    for (const a of [-1, 1]) {
      put("Bronze", pole, m.gold, 0x985121, x, y + a * 0.28 * s, z, 0.34 * s, 0.077 * s, 0.34 * s);
      for (const k of [-1, 1])
        put(
          "Rahmen",
          rod,
          m.gold,
          0x663827,
          x + a * 0.18 * s,
          y,
          z + k * 0.18 * s,
          0.026 * s,
          0.61 * s,
          0.026 * s,
        );
    }
    put("Laterne", pole, m.fire, 0xffed94, x, y, z, 0.222 * s, 0.53 * s, 0.222 * s);
    put("Dach", cap, m.wood, 0xb45c27, x, y + 0.402 * s, z, 0.39 * s, 0.223 * s, 0.39 * s);
    put("Knauf", pole, m.gold, 0xe29d3b, x, y + 0.56 * s, z, 0.058 * s, 0.132 * s, 0.058 * s);
  }
  for (let i = -49; i <= 49; i++) {
    const z = i * 0.4,
      put = Math.abs(z) < 16 ? lift.place : fixed;
    put(
      "Bohlen",
      wood,
      boards,
      [0xbd7444, 0xab623b, 0xd78f52, 0xc38953][i & 3],
      0,
      bridge(z) - 0.098,
      z,
      3.54 + 0.1 * next(),
      0.19,
      0.392,
      0.009 * next(),
    );
  }
  for (const s of [-1, 1]) {
    const x = s * 1.72;
    for (let i = -5; i <= 5; i++) {
      const z = i * 3.92,
        y = bridge(z),
        put = Math.abs(i) < 4 ? lift.place : fixed;
      put("Pfosten", pole, m.bark, 0x864522, x, y - 1.11, z, 0.153, 4.4, 0.153);
      for (const a of [0.56, 0.89, 0.97])
        put("Wicklung", pole, m.wood, 0xffc16e, x, y + a, z, 0.173, 0.058, 0.173);
      if (i % 2 !== 0) lantern(put, x, y + (i === 5 ? 1.32 : 1.41), z, i === 5 ? 0.78 : 0.92);
      if (i === 5) continue;
      const rope = (a, k) => bridge(z + a * 3.92) + k - 0.246 * sin(a * PI);
      lash(Math.abs(z + 1.96) < 15.68 ? lift.place : fixed, rod, m.wood, x, z, rope);
      for (const h of [0.59, 0.96])
        for (let j = 0; j < 10; j++) {
          const v = z + (j + 0.5) * 0.392,
            a = rope(j / 10, h),
            b = rope((j + 1) / 10, h);
          const knot = Math.abs(v) < 15.68 ? lift.place : fixed;
          knot(
            "Seil",
            rod,
            m.wood,
            0xf2bc71,
            x,
            (a + b) * 0.5,
            v,
            0.038,
            Math.hypot(0.392, b - a) + 0.028,
            0.038,
            0,
            Math.atan2(0.392, b - a),
          );
        }
    }
    for (const z of [-18.8, 19.5, 23.5, 29]) {
      const x = s > 0 ? 8.23 : z === 19.5 ? -9.9 : z === 23.5 ? -7.22 : s * (Math.abs(z) < 20 ? 5.65 : 6.42),
        y = terrain(x, z);
      fixed("Pfosten", pole, m.bark, 0x714029, x, y + 0.9, z, 0.105, 1.86, 0.105);
      lantern(fixed, x, y + 2, z, 0.86);
    }
  }
  hang(fixed, rod, m.gold, lantern);
  truss(fixed, lift.place, m.wood);
  lamps.finish();
  travel.finish();
  lift.finish();
  const winch = new T.Group();
  scene.add(winch);
  winch.scale.setScalar(0.68);
  winch.position.set(1.55, terrain(1.55, 20.8) + 1.07, 20.8);
  addMesh(
    winch,
    new T.TorusGeometry(0.56, 0.09, 9, 38),
    new T.MeshStandardMaterial({ color: 0x9a582b }),
    "Winde",
  );
  for (let i = 0; i < 4; i++) {
    const bar = addMesh(
      winch,
      new T.BoxGeometry(0.061, 1.18, 0.083),
      new T.MeshStandardMaterial({ color: 0xb27d41 }),
      "Speiche",
    );
    bar.rotation.z = (i * PI) / 4;
  }
  for (const { x, z } of stations) {
    const y = terrain(x, z);
    fixed("Sockel", pole, m.rock, 0x635659, x, y + 0.28, z, 0.27, 0.65, 0.27);
    fixed("Ring", pole, m.gold, 0xf5a435, x, y + 0.58, z, 0.33, 0.078, 0.33);
  }
  return (rise, rotation) => {
    moving.position.y = -4.5 * (1 - rise / 32);
    winch.rotation.z = rotation;
  };
}
