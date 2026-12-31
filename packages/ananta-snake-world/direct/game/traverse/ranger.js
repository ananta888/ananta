import { faceAt, gap } from "../crag/surfaces.js";
import * as T from "three";
import { route as r, clamp } from "./route.js";
const up = new T.Vector3(0, 1, 0),
  tau = Math.PI * 2;
const v = (x, y, z) => new T.Vector3(x, y, z);
const cloth = 0x165461,
  leather = 0x643a29,
  cuff = 0xe3aa49,
  boots = 0x2a2433;

// The hands and feet transfer between alternating real ledges. Hold one
// contact for most of a stride, then lift that limb to its next support.
export function contact(y, side, arm) {
  const offset = arm ? 1.36 : 0.17;
  const base = r.firstGrip + (side > 0 ? r.step : 0);
  const index = (y + offset - base) / (2 * r.step) + 0.35;
  const frac = index - Math.floor(index);
  const transfer = clamp((frac - 0.64) / 0.36, 0, 1);
  const height = base + 2 * r.step * (Math.floor(index) + transfer * transfer * (3 - 2 * transfer));
  return [clamp(height, r.firstGrip - r.step, r.top) - y, Math.sin(transfer * Math.PI)];
}
function spray(root) {
  const wake = new T.Group();
  root.add(wake);
  const water = new T.MeshBasicMaterial({
    color: 0xc2fff6,
    transparent: true,
    opacity: 0.67,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const rings = Array.from({ length: 3 }, () => {
    const ring = new T.Mesh(new T.RingGeometry(0.96, 1, 40), water);
    ring.rotation.x = -Math.PI / 2;
    wake.add(ring);
    return ring;
  });
  const drops = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), water, 24),
    tmp = new T.Object3D();
  drops.frustumCulled = false;
  wake.add(drops);
  return (p, t, view, speed) => {
    wake.visible = p.mode === "swim" || p.mode === "wade";
    if (!wake.visible) return;
    wake.position.y = 0.044 - p.y;
    const a = view.still ? 0 : t;
    rings.forEach((m, i) => {
      const f = (i / 3 + a * 0.94) % 1;
      m.scale.set(0.29 + 0.61 * f, 0.47 + 0.52 * f, 1);
      m.position.set(0, i * 0.003, f * speed * 1.52);
    });
    drops.visible = !view.still && speed > 0.04;
    if (!drops.visible) return;
    drops.count = view.low ? 10 : 24;
    for (let i = 0; i < drops.count; i++) {
      const f = (i * 0.618 + a * 2.7) % 1;
      tmp.position.set(
        (i % 2 ? 1 : -1) * (0.31 + f * 0.42),
        0.023 + f * (1 - f) * (0.52 + 0.14 * (i % 6)),
        f * 0.9 - 0.41 + 0.18 * Math.cos(3 * i + a * 5),
      );
      tmp.scale.set(0.023, 0.055, 0.021).multiplyScalar((1 - f) * speed);
      tmp.updateMatrix();
      drops.setMatrixAt(i, tmp.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
  };
}
import { pickaxe } from "../crag/model.js";
export function ranger(scene, id) {
  const root = new T.Group(),
    tmp = new T.Object3D(),
    dir = new T.Vector3();
  scene.add(root);
  const wake = spray(root),
    axe = pickaxe(root);
  const jacket = [0xd87725, 0x317cb1, 0xa84465, 0x1e8172][id % 4];
  // One draw for the articulated outfit, including both elbows and knees.
  const body = new T.InstancedMesh(
    new T.SphereGeometry(1, 12, 9),
    new T.MeshStandardMaterial({ roughness: 0.72 }),
    48,
  );
  body.frustumCulled = false;
  body.castShadow = true;
  root.add(body);
  let count = 0,
    last,
    effort = 0;
  function shape(color, pos, w, h, d, pitch = 0) {
    tmp.position.copy(pos);
    tmp.scale.set(w, h, d);
    if (typeof pitch === "number") tmp.rotation.set(pitch, 0, 0);
    else tmp.quaternion.setFromUnitVectors(up, pitch);
    tmp.updateMatrix();
    body.setMatrixAt(count, tmp.matrix);
    body.setColorAt(count++, new T.Color(color));
  }
  function bone(a, b, rad, color) {
    dir.subVectors(b, a);
    const length = dir.length();
    shape(color, a.clone().lerp(b, 0.5), rad, length * 0.5 + rad * 0.58, rad, dir.normalize());
  }
  function pose(p, view, t) {
    root.position.set(p.x, p.y, p.z);
    root.rotation.y = -p.yaw;
    const distance = last ? Math.hypot(p.x - last.x, p.z - last.z, p.mode === "climb" ? p.y - last.y : 0) : 0;
    last = p;
    effort = distance > 0.001 ? 1 : effort * 0.75;
    const swimming = clamp((-p.y - 0.43) / 0.54, 0, 1);
    const climbing = p.mode === "climb" || p.mode === "crest";
    const face = climbing ? faceAt(p, true) : null;
    const reach = face ? clamp((face.top + 0.1 - p.y) / 0.68, 0, 1) : 0;
    const distanceToRock = face ? gap(face, p) : 0;
    const stroke = (p.phase * tau) / 256,
      step = stroke;
    const sway = swimming * Math.sin(stroke) * 0.12;
    const bend = -1.24 * swimming - 0.095 * reach - 0.08 * effort;
    const hip = v(
      0,
      0.79 + 0.23 * swimming - 0.082 * (p.mode === "land") + 0.024 * effort * Math.cos(2 * step),
      0.12 * swimming,
    );
    const local = (x, y, z) =>
      v(x, y, z)
        .applyAxisAngle(up, sway)
        .applyAxisAngle(v(1, 0, 0), bend)
        .add(hip);
    count = 0;
    shape(cloth, hip, 0.228, 0.165, 0.161, bend);
    shape(jacket, local(0, 0.225, 0), 0.253, 0.352, 0.18, bend);
    shape(leather, local(0, 0.04, 0), 0.247, 0.067, 0.182, bend);
    shape(cloth, local(0, 0.47, 0), 0.238, 0.084, 0.183, bend);
    shape(leather, local(0, 0.26, 0.154), 0.192, 0.239, 0.116, bend);
    shape(0x337777, local(0, 0.29, 0.198), 0.18, 0.19, 0.09, bend);
    shape(cuff, local(0, 0.28, 0.28), 0.046, 0.059, 0.022, bend);
    const head = local(0, 0.638, -0.041);
    head.y += 0.045 * swimming;
    shape(0xc78151, head, 0.178, 0.207, 0.167);
    shape(0x342535, head.clone().add(v(0, 0.048, 0.061)), 0.194, 0.193, 0.151);
    const hat = head.clone().add(v(0, 0.127, 0));
    shape(0x226568, hat, 0.281, 0.038, 0.259);
    shape(0x266a65, hat.clone().add(v(0, 0.057, 0)), 0.194, 0.132, 0.188);
    shape(cuff, hat.clone().add(v(0, 0.037, 0)), 0.201, 0.055, 0.194);
    for (const side of [-1, 1]) {
      const swing = side * Math.sin(step) * effort;
      shape(boots, head.clone().add(v(0.069 * side, 0.019, -0.153)), 0.02, 0.028, 0.017);
      for (const arm of [true, false]) {
        const a = local(side * (arm ? 0.222 : 0.122), arm ? 0.404 : 0, 0);
        const b = a.clone().add(v(side * 0.083, arm ? -0.522 : -0.676, (arm ? 1 : -1) * swing * 0.32));
        b.y += (arm ? 0.04 : 0.13) * Math.max(0, swing);
        if (p.mode === "fall") {
          b.x += side * (arm ? 0.3 : 0.06);
          b.y += arm ? 0.5 : 0.06;
        }
        const angle = stroke + (side > 0 ? Math.PI : 0);
        const wet = arm
          ? v(
              side * (0.4 + 0.12 * Math.sin(angle)),
              0.15 + 0.39 * Math.sin(angle),
              -0.43 - 0.54 * Math.cos(angle),
            )
          : v(side * 0.15, -0.14 + 0.14 * side * Math.cos(stroke * 2), 0.85);
        b.lerp(wet.add(hip), swimming);
        const [anchor, lift] = contact(p.y, side, arm);
        const h =
          anchor + (face ? Math.min(0.06, effort * 0.058) * Math.sin(4 * step + side * (arm ? 1 : -1)) : 0);
        b.lerp(
          v(
            0.255 * side,
            h + (arm ? 0.042 : 0.078),
            -distanceToRock - (face?.slope ?? 0) * h + 0.1 + lift * 0.19,
          ),
          reach,
        );
        if (arm && side === 1) axe(p, local, b, reach, lift);
        const joint = a.clone().lerp(b, 0.5);
        joint.z += (arm ? 0.1 : -0.11) * (1 - swimming) + reach * (arm ? 0.063 : -0.015);
        joint.x += side * ((arm ? 0.087 : 0) + swimming * 0.085 + reach * (arm ? 0.045 : 0.14));
        joint.y += swimming * (arm ? 0.16 : -0.055);
        bone(a, joint, arm ? 0.099 : 0.116, arm ? jacket : cloth);
        bone(joint, b, arm ? 0.081 : 0.097, arm ? cloth : leather);
        shape(arm ? cuff : boots, b, 0.09, 0.089, arm ? 0.096 : 0.141);
      }
    }
    body.count = count;
    body.instanceMatrix.needsUpdate = true;
    body.instanceColor.needsUpdate = true;
    wake(p, t, view, effort);
  }
  return { root, pose };
}
