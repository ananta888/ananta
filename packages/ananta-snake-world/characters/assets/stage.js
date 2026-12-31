import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { loadCharacter } from "../player.js";
import { playAsset } from "../guardians/player.js";
import { project } from "../contract.js";
export async function performer(buffer, kind, role) {
  if (kind === "legacy") {
    if (["Turtle", "Serpent"].includes(role)) {
      const player = await playAsset(buffer);
      return { scene: player.scene, pose: (t) => player.seek(t * 2) };
    }
    const rig = await loadCharacter(buffer, role, 1);
    rig.send(project("meet", { role, generation: 1, seq: 1 }, { show: false, speed: 0, talking: false }), 0);
    return { scene: rig.scene, pose: (t) => rig.sample(t) };
  }
  const { scene, animations } = await new GLTFLoader().parseAsync(buffer, "");
  if (kind === "approved") return { scene, pose: () => {} };
  if (animations.length !== 1 || animations[0].name !== (kind === "shore" ? "Uferwache" : "Uferblick"))
    throw Error("Clip");
  const mixer = new T.AnimationMixer(scene);
  const action = mixer.clipAction(animations[0]).play();
  action.paused = true;
  action.clampWhenFinished = true;
  action.setLoop(T.LoopOnce, 1);
  scene.traverse((o) => {
    if (o.isSkinnedMesh) o.frustumCulled = false;
  });
  return {
    scene,
    pose(t) {
      action.time = t;
      mixer.update(0);
      scene.updateMatrixWorld(true);
    },
  };
}
export function seated(turtle, guardian) {
  const parent = turtle.scene.getObjectByName("ShellAnchor");
  if (!parent || guardian.scene.parent) throw Error("Anker");
  const mount = new T.Group();
  mount.name = "GuardianSeat";
  mount.position.set(-0.04, 0.1608, -0.093);
  mount.scale.setScalar(0.59);
  parent.add(mount);
  mount.add(guardian.scene);
  const scene = new T.Group();
  scene.add(turtle.scene);
  const tail = Array.from({ length: 10 }, (_, i) => guardian.scene.getObjectByName("Tail" + i));
  let basis;
  if (tail[0]) {
    mount.rotation.y = 0.08;
    mount.position.set(-0.055, 0.1652, -0.091);
  }
  return {
    scene,
    pose(t, guardianTime = t) {
      turtle.pose(t);
      if (basis) tail.forEach((b, i) => b.quaternion.copy(basis[i]));
      guardian.pose(guardianTime);
      if (tail[0]) {
        basis = tail.map((b) => b.quaternion.clone());
        const bend = [0, -0.17, -0.37, -0.43, -0.11, 0.1, -0.12, 0, 0, 0];
        tail.forEach((b, i) =>
          b.rotateY([0, 0.07, 0.29, 0.26, 0.23, 0.33, 0.2, 0.17, 0, 0][i]).rotateX(bend[i]),
        );
      }
      if (!tail[0]) turtle.scene.rotation.y = 0.27 * Math.sin(t * Math.PI * 0.5);
      scene.updateMatrixWorld(true);
    },
  };
}
