import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
export async function playAsset(buffer) {
  const { scene, animations } = await new GLTFLoader().parseAsync(buffer, "");
  if (animations.length !== 1 || animations[0].duration !== 8) throw Error("Clip");
  const mixer = new T.AnimationMixer(scene);
  const action = mixer.clipAction(animations[0]).setLoop(T.LoopOnce, 1).play();
  action.paused = true;
  action.clampWhenFinished = true;
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    if (o.isSkinnedMesh) o.frustumCulled = false;
  });
  function seek(seconds) {
    action.time = T.MathUtils.clamp(seconds, 0, 8);
    mixer.update(0);
    scene.updateMatrixWorld(true);
  }
  seek(0);
  return { scene, seek };
}
export function arrange(actors, mode) {
  const pair = mode === "Pair";
  for (const [role, { scene }] of Object.entries(actors)) {
    scene.visible = mode === role || pair;
    const turtle = role === "Turtle";
    scene.position.set(pair ? (turtle ? 1.24 : -2.05) : 0, 0, pair ? (turtle ? 1.08 : -1.7) : 0);
    scene.updateMatrixWorld(true);
  }
}
export const quest = [
  ["Turtle", "Suche die goldenen Wellen auf dem Panzer. Welcher Hüter trägt sie?"],
  ["Serpent", "Kurma trägt harte Hornschilder. Wo findest du bewegliche Bauchplatten?"],
  ["Pair", "Vasukis Bauchschuppen greifen am Boden. Vergleiche beide Tiere zusammen."],
  [null, "Das Uferzeichen leuchtet. Kurmas Füße stützen den Panzer. Vasuki stützt sich mit dem Rumpf ab."],
];
export function discover(step, focus) {
  return step < quest.length - 1 && quest[step][0] === focus ? step + 1 : step;
}
