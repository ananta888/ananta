import * as T from "three";
import { useSeat } from "../../../characters/assets/seat-fit.js";
import { performer } from "../../../characters/assets/stage.js";
import { perch, cairns } from "./quests.js";
import { terrain } from "../valley.js";
import { mesh } from "../scenery.js";

const unpack = (s) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0)).buffer;
export async function residents(data) {
  const turtle = await performer(unpack(data.turtle), "shore");
  const guardian = await performer(unpack(data.guardian), "shore");
  const pair = useSeat(turtle, guardian, new Float32Array(unpack(data.fit)));
  pair.scene.name = "Kurma und Vasuki";
  turtle.scene.name = "turtle";
  guardian.scene.name = "guardian";
  return pair;
}
function bloom(root, x, y, z) {
  const flower = new T.Group();
  root.add(flower);
  flower.position.set(x, y, z);
  const petals = [];
  for (let i = 0; i < 14; i++) {
    const node = new T.Group();
    node.rotation.y = i * 2.4;
    const petal = mesh(node, new T.SphereGeometry(1, 10, 7), i < 7 ? 0xf9a8b7 : 0xffe6c4);
    petal.scale.set(0.13, 0.41, 0.105);
    petal.position.y = 0.36;
    flower.add(node);
    petals.push(petal);
  }
  return (open) =>
    petals.forEach((p, i) => {
      const angle = open ? (i < 7 ? 1.31 : 0.87) : 0.21;
      p.rotation.x = angle;
      p.position.set(0, 0.35 * Math.cos(angle), 0.35 * Math.sin(angle));
    });
}
export function lakeScene(scene, pair, camera) {
  const stage = new T.Group();
  scene.add(stage);
  const stone = mesh(stage, new T.CylinderGeometry(1.48, 1.89, 0.96, 24), 0x526765);
  stone.position.set(perch.x, 0.13, perch.z);
  const ring = mesh(stage, new T.TorusGeometry(1.38, 0.022, 6, 56), 0xdda64b);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(perch.x, 0.618, perch.z);
  const actor = pair.scene;
  actor.rotation.y = -1.98;
  actor.scale.setScalar(2.42);
  actor.position.set(perch.x, 0.61 + 0.264 * 2.42, perch.z);
  stage.add(actor);
  const flower = bloom(stage, cairns[1].x, terrain(cairns[1].x, cairns[1].z) + 0.12, cairns[1].z);
  const beacons = [perch, ...cairns].map(({ x, z }, i) => {
    const beacon = new T.Group();
    stage.add(beacon);
    beacon.position.set(x, i ? terrain(x, z) : 0.62, z);
    const jewel = mesh(beacon, new T.OctahedronGeometry(0.21), 0x80ffe6, false);
    jewel.position.y = i ? 1.31 : 3.34;
    const hoop = mesh(beacon, new T.TorusGeometry(0.34, 0.026, 6, 28), 0xffd484, false);
    hoop.position.y = jewel.position.y;
    return beacon;
  });
  const trail = [],
    guideGeom = new T.IcosahedronGeometry(0.09),
    guideMat = new T.MeshBasicMaterial({ color: 0x8fffe7 });
  for (const [a, b] of [
    [{ x: -3, z: 22 }, cairns[0]],
    [cairns[0], cairns[1]],
  ]) {
    for (let i = 1; i < 13; i++) {
      const x = a.x + ((b.x - a.x) * i) / 13,
        z = a.z + ((b.z - a.z) * i) / 13;
      const m = new T.Mesh(guideGeom, guideMat);
      stage.add(m);
      m.position.set(x, terrain(x, z) + 0.25, z);
      trail.push(m);
    }
  }
  return (state, view, time) => {
    const [step, , start] = state.lake;
    const p = state.players.find((v) => v.id === state.self);
    const dist = Math.hypot(p.x - perch.x, p.z - perch.z);
    // A close view of the existing stage only. The player's body, the
    // authoritative reach check and the follow-camera heading never move.
    if (camera && camera.near !== (view.lakeFocus ? 1.77 : 0.08)) {
      camera.near = view.lakeFocus ? 1.77 : 0.08;
      camera.updateProjectionMatrix();
    }
    if (view.lakeFocus && camera) {
      const narrow = camera.aspect < 1.12;
      camera.position.set(perch.x + 1.36, 2.71, perch.z + 3.38);
      camera.lookAt(perch.x - (narrow ? 0 : 0.96), narrow ? 0.79 : 1.89, perch.z);
      camera.updateMatrixWorld();
    }
    actor.visible = view.lakeFocus || dist < 27;
    if (actor.visible) {
      const seconds = start === -1 ? 0 : Math.min(8, (state.tick - start) * 0.05);
      pair.pose(view.still ? 0 : seconds, view.still ? 0 : time % 8);
    }
    beacons.forEach((m, i) => {
      m.visible = i === 0 ? !view.lakeFocus : step >= i + 1;
      m.rotation.y = time * 0.47;
    });
    trail.forEach((m, i) => (m.visible = step >= (i < 12 ? 2 : 3)));
    flower(step === 4);
  };
}
