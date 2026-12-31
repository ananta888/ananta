import { ridges } from "../crag/stone.js";
import * as T from "three";
import { route as r, clamp } from "./route.js";
import { batches, surface } from "../art/surfaces.js";
import { mountainPass } from "../art/alpine/relief.js";
import { cascadePass } from "../art/alpine/cascade.js";
import { basalt } from "../art/basin.js";
import { random, terrain } from "../valley.js";

export function shore(scene) {
  const grain = scene.getObjectByName("Abendhimmel").material.uniforms.cloud.value;
  const rock = surface(grain, 1.9, 1.2, 0.25),
    moss = surface(grain, 1, 0.75, 0.14);
  const brass = new T.MeshStandardMaterial({ roughness: 0.48, metalness: 0.18 }),
    light = new T.MeshBasicMaterial();
  const chunk = new T.DodecahedronGeometry(1, 1),
    block = new T.BoxGeometry(),
    marker = new T.OctahedronGeometry();
  const batch = batches(scene),
    put = batch.place,
    next = random(412);
  const z = (r.front + r.back) / 2,
    depth = r.front - r.back;
  put(
    "Fels",
    block,
    rock,
    0x535e66,
    r.x,
    (r.top - 1) / 2,
    z - 0.18,
    2 * r.halfWidth - 0.14,
    r.top + 1,
    depth - 0.36,
  );
  const columns = basalt(),
    slate = rock.clone();
  slate.vertexColors = true;
  for (let j = -4; j <= 4; j++) {
    const h = r.top + 0.63 - next() * 0.18;
    const x = r.x + j * 0.38;
    put(
      "Fels",
      columns,
      slate,
      j % 2 ? 0x809199 : 0x778387,
      x,
      h / 2 - 0.47,
      r.front - 0.37,
      0.45,
      h,
      0.454,
      next() * 0.11,
      0,
      (next() - 0.5) * 0.045,
    );
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const h = 3.97 - next() * 1.14;
      const x = r.x + s * (1.28 + j * 0.14);
      put(
        "Fels",
        columns,
        slate,
        0x758890,
        x,
        h / 2 + 0.24,
        r.front - 0.75 - j * 0.36,
        0.45,
        h,
        0.67,
        next() * 0.35,
        0,
        -s * 0.14,
      );
      for (let k = 0; k < 6; k++) {
        put(
          "Polster",
          chunk,
          moss,
          k % 2 ? 0x5b8924 : 0x829e38,
          x + 0.35 * next(),
          h + 0.21,
          r.front - 0.75 - j * 0.36 + next() * 0.57,
          0.32,
          0.11,
          0.25,
        );
      }
    }
    for (let j = 0; j < 10; j++) {
      const length = 3 + Math.floor(next() * 15),
        x = r.x + s * (0.74 + next() * 0.9);
      for (let k = 0; k < length; k++) {
        const w = 0.155 * (1 - k / length) + 0.034;
        put(
          "Farn",
          marker,
          moss,
          k % 3 ? 0x487223 : 0x82a72b,
          x + 0.07 * Math.sin(k * 1.41),
          r.top - k * 0.114,
          r.front + 0.117,
          w,
          0.19,
          w * 0.66,
          k,
          0.12,
          0.17 * Math.cos(k),
        );
      }
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const x = r.x + s * (0.64 + 0.96 * next()),
        y = r.top - 0.04,
        z = r.front - next() * depth;
      put("Polster", chunk, moss, i % 2 ? 0x8eaa32 : 0x5d9525, x, y, z, 0.39, 0.148, 0.35);
      for (let j = 0; j < 4; j++)
        put(
          "Blüten",
          marker,
          light,
          j % 2 ? 0xffbe61 : 0xfff0a3,
          x + 0.24 * next(),
          y + 0.12 + 0.11 * next(),
          z,
          0.045,
          0.085,
          0.044,
          next(),
          0,
          next() - 0.5,
          true,
        );
    }
    for (const sign of [-1, 1]) {
      const x = r.x + s * 1.35,
        z = sign * (r.approach + 0.62),
        y = terrain(x, z);
      put("Pfosten", block, rock, 0x885738, x, y + 0.41, z, 0.103, 1.08, 0.103);
      put("Weglicht", marker, light, 0x77ffeb, x, y + 1.12, z, 0.15, 0.25, 0.15);
      put("Beschlag", chunk, brass, 0xffbb4e, x, y + 0.92, z, 0.157, 0.076, 0.157);
    }
  }
  for (let i = -1; r.firstGrip + i * r.step < r.top; i++) {
    const y = r.firstGrip + i * r.step,
      x = r.x + (i % 2 ? 0.255 : -0.255);
    put("Tritt", columns, slate, 0xb08c5f, x, y - 0.057, r.front + 0.043, 0.232, 0.121, 0.156, 0, 0, -0.04);
    put("Griff", chunk, light, 0xffcc68, x, y + 0.008, r.front + 0.1, 0.182, 0.033, 0.08);
  }
  ridges(scene, grain, put, block, rock, brass);
  const lod = batch.finish(),
    falls = cascadePass(scene);
  let mountains, small;
  return {
    update(camera, low) {
      if (!mountains || small !== low) {
        mountains?.dispose();
        small = low;
        mountains = mountainPass(scene, low);
      }
      lod(camera, low);
    },
    dispose() {
      falls.dispose();
      mountains?.dispose();
    },
  };
}
export function follow(camera, target, p, view) {
  if (view.first || view.lakeFocus || view.panorama) return;
  if (p.mode === "climb" || p.mode === "crest") {
    camera.position.set(
      p.x - Math.sin(p.yaw) * 3.48,
      p.y + 2.35 - view.pitch * 2,
      p.z + Math.cos(p.yaw) * 3.48,
    );
    target.set(p.x, p.y + 1.15, p.z);
    return;
  }
  const swim = clamp(-p.y / 0.8, 0, 1);
  const near = clamp((4 - Math.hypot(p.x - r.x, p.z - r.front)) / 2.6, 0, 1);
  const w = Math.max(swim, near);
  if (!w) return;
  const back = 3.12 + 0.66 * swim;
  const angle = view.yaw;
  const pos = new T.Vector3(
    p.x - Math.sin(angle) * back,
    p.y + 2.18 + 0.16 * swim - view.pitch * 2.35,
    p.z + Math.cos(angle) * back,
  );
  if (near && pos.z < r.front + 0.36 && pos.y < r.top + 0.25) {
    pos.z = r.front + 0.36;
    if (Math.abs(pos.x - p.x) < 1.9) pos.x = p.x + (Math.sin(angle) > 0 ? -2.1 : 2.1);
  }
  pos.y = Math.max(pos.y, 0.76);
  camera.position.lerp(pos, w);
  target.y = T.MathUtils.lerp(target.y, p.y + 1.14 + 0.26 * swim, w);
}
