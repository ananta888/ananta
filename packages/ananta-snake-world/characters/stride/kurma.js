import { step as transfer } from "../portrait/step.js";
import { gaze } from "../support/gaze.js";
import { stance } from "../support/stance.js";
import * as T from "three";
import { ground as terrain } from "../support/bearing.js";
import { clamp } from "../../direct/game/valley.js";
import { locate, paths } from "../../direct/game/stride/paths.js";
const TAU = Math.PI * 2,
  scale = 1.94,
  angle = 2.52;
const up = new T.Vector3(0, 1, 0);
const order = [1, 3, 0, 2];
const step = paths[4].length / 35;
function floorPoint(s, anchor) {
  const point = locate(4, 0, s);
  const pivot = anchor
    .clone()
    .multiplyScalar(scale)
    .applyAxisAngle(up, point.yaw - angle);
  pivot.x += point.x;
  pivot.z += point.z;
  pivot.y = terrain(pivot.x, pivot.z);
  return pivot;
}
export function kurma(pair) {
  const root = pair.scene,
    turtle = root.getObjectByName("turtle");
  root.name = "Kurma";
  root.scale.setScalar(scale);
  const rest = turtle.getObjectByName("Rest").position;
  const shell = turtle.getObjectByName("Shell");
  const skin = turtle.children.find((n) => n.isSkinnedMesh);
  const tail = new T.Group();
  tail.position.set(-0.178, -0.115, 0.233);
  tail.rotation.y = angle;
  const tip = new T.Mesh(
    new T.ConeGeometry(0.053, 0.21, 14),
    new T.MeshStandardMaterial({ color: 0x775637, roughness: 0.65 }),
  );
  tip.rotation.x = -1.85;
  tip.position.z = -0.106;
  tail.add(tip);
  turtle.add(tail);
  const feet = order.map((order, i) => {
    const joint = turtle.getObjectByName("Foot" + i),
      index = skin.skeleton.bones.indexOf(joint);
    const anchor = new T.Vector3().setFromMatrixPosition(skin.skeleton.boneInverses[index].clone().invert());
    const p = skin.geometry.attributes.position;
    let min = 0;
    for (let j = 0; j < p.count; j++)
      if (Math.hypot(anchor.x - p.getX(j), anchor.z - p.getZ(j)) < 0.136) min = Math.min(min, p.getY(j));
    const sole = [];
    for (let j = 0; j < p.count; j++)
      if (Math.hypot(anchor.x - p.getX(j), anchor.z - p.getZ(j)) < 0.136 && p.getY(j) < min + 0.01)
        sole.push({
          vertex: j,
          offset: new T.Vector3().fromBufferAttribute(p, j).sub(anchor).multiplyScalar(scale),
        });
    return { joint, order, anchor, sole };
  });
  const corner = new T.Vector3(),
    turnFoot = new T.Quaternion();
  const target = new T.Vector3(),
    inverse = new T.Quaternion(),
    local = new T.Vector3();
  const neck = turtle.getObjectByName("Neck3"),
    neutral = neck.quaternion.clone();
  const shade = stance(root, feet),
    focus = gaze(turtle, 4);
  function pose(row, time, still) {
    const [, mm, yaw, , interest] = row,
      s = mm / 1000;
    const t = still ? 0 : time;
    neck.quaternion.copy(neutral);
    pair.pose(t % 8, (t + 0.63) % 8);
    const p = locate(4, 0, s),
      water = T.MathUtils.smoothstep(-p.y, -0.08, 0.48);
    const stroke = (s / step) * TAU;
    tail.rotation.y = angle + 0.22 * Math.sin(stroke);
    tail.rotation.x = 0.16 * Math.sin(0.63 * stroke);
    const forward = paths[4].point(0, s + 0.42),
      back = paths[4].point(0, s - 0.42);
    const ground = (q) => Math.max(-0.35, terrain(q.x, q.z));
    const tilt = clamp(Math.atan2(ground(back) - ground(forward), 0.84), -0.38, 0.38);
    const turn = yaw / 1000;
    root.position.set(
      p.x,
      T.MathUtils.lerp(Math.max(p.y, -0.3) + scale * 0.264, 0.087 + 0.026 * Math.sin(stroke * 0.5), water),
      p.z,
    );
    root.rotation.set(
      tilt * (1 - water) + water * 0.065 * Math.sin(stroke),
      turn,
      0.028 * Math.sin(stroke * 2),
      "YXZ",
    );
    root.rotateY(-angle);
    shell.position.copy(rest).negate();
    shell.position.y += 0.004 * (1 - Math.cos(4 * stroke));
    shell.quaternion.setFromAxisAngle(up, 0.027 * Math.sin(stroke));
    inverse.copy(root.quaternion).invert();
    for (const f of feet) {
      const u = s / step - f.order * 0.25,
        phase = u - Math.floor(u),
        start = (Math.floor(u) + f.order * 0.25) * step;
      const load = start + 0.382 * step;
      const swing = clamp((phase - 0.764) / 0.236, 0, 1);
      const from = floorPoint(load, f.anchor),
        to = floorPoint(load + step, f.anchor);
      target.lerpVectors(from, to, T.MathUtils.smoothstep(swing, 0, 1));
      const planted = locate(4, 0, load + step * T.MathUtils.smoothstep(swing, 0, 1)).yaw;
      turnFoot.setFromAxisAngle(up, planted - angle);
      let level = f.load === load && !swing ? f.level : -Infinity;
      if (!Number.isFinite(level) && water < 1)
        for (const { offset } of f.sole) {
          corner.copy(offset).applyQuaternion(turnFoot);
          level = Math.max(level, terrain(target.x + corner.x, target.z + corner.z) - corner.y);
        }
      if (water === 1) level = 0;
      else if (!swing) {
        f.level = level;
        f.load = load;
      }
      target.y = level + 0.118 * Math.sin(Math.PI * swing) ** 2;
      local.copy(target).sub(root.position).applyQuaternion(inverse).divideScalar(scale);
      const dir = f.anchor.x + f.anchor.z > 0 ? 1 : -1;
      const beat = TAU * (u + f.order * 0.09);
      const paddle = f.anchor.clone();
      paddle.x += 0.103 * Math.sin(beat) + 0.052 * dir;
      paddle.z -= 0.079 * Math.sin(beat) - 0.045 * dir;
      paddle.y += 0.115 + 0.084 * Math.cos(beat);
      f.joint.position.copy(local).lerp(paddle, water).sub(rest);
      f.joint.quaternion.copy(inverse).multiply(turnFoot);
      turnFoot.setFromEuler(
        new T.Euler(0.55 * Math.cos(beat), 0.47 * Math.sin(beat), 0.35 * dir * Math.cos(beat), "YXZ"),
      );
      f.joint.quaternion.slerp(turnFoot, water);
      f.phase = phase;
      f.contact = water === 0 && swing === 0;
    }
    neutral.copy(neck.quaternion);
    neck.rotateZ(0.125 * water + (0.085 * interest) / 100);
    neck.rotateY(row[3] / 2200);
    transfer(shell, feet, water);
    root.updateMatrixWorld(true);
    shade(water);
    focus(row, t, still);
    return water;
  }
  return { root, pose, feet, skin };
}
