import { Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { accept, roles } from "./contract.js";
import { makeSpine, makeFace, blend, channels } from "./motion.js";

// Accept only this release's in-memory GLB format. A host must verify its
// package/signature first. External resources and loader plugins are excluded.
export async function loadCharacter(bytes, role, generation) {
  if (!roles.includes(role) || !Number.isSafeInteger(generation) || generation < 0)
    throw Error("Rolle oder Generation");
  const view = new DataView(bytes);
  if (
    bytes.byteLength > 4 * 1024 * 1024 ||
    view.getUint32(0, true) !== 0x46546c67 ||
    view.getUint32(4, true) !== 2 ||
    view.getUint32(8, true) !== bytes.byteLength ||
    view.getUint32(16, true) !== 0x4e4f534a
  )
    throw Error("GLB");
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, view.getUint32(12, true))));
  if (
    doc.buffers?.length !== 1 ||
    "uri" in doc.buffers[0] ||
    doc.images?.length ||
    doc.extensionsUsed?.length
  )
    throw Error("Fremde Ressourcen");
  const { scene } = await new GLTFLoader().parseAsync(bytes, "");
  const root = scene.getObjectByName(role),
    body = root?.getObjectByName("Body");
  if (root?.userData.rig !== 1 || root?.userData.role !== role || body?.skeleton?.bones.length !== 48)
    throw Error("Rig");
  body.frustumCulled = false;
  const spine = makeSpine(body.skeleton.bones, role),
    face = makeFace(root, role);
  // Only vertices near the support plane in this pinned rig can contact the
  // flat laboratory floor. Tests rescan the entire mesh, including on turns.
  const floorVertices = [];
  const positions = body.geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) if (positions.getY(i) < 0.6) floorVertices.push(i);
  const point = new Vector3();
  let last = -1,
    frame,
    from,
    to,
    start = 0,
    dead = false;
  const state = (t) => blend(from, to, Math.min(1, Math.max(0, (t - start) / 0.32)));
  function sample(t, distance = 0) {
    if (dead || !frame || !Number.isFinite(t) || t < 0 || !Number.isFinite(distance)) return false;
    const c = frame.reduced ? channels({ ...frame, speed: 0, turn: 0, action: "idle" }) : state(t);
    const time = frame.reduced ? 0 : t;
    face(time, c, frame.speech, spine(time, c, distance), frame.reduced);
    root.position.y = 0;
    scene.updateMatrixWorld(true);
    let min = Infinity;
    for (const i of floorVertices) min = Math.min(min, body.getVertexPosition(i, point).y);
    root.position.y = -min;
    scene.updateMatrixWorld(true);
    return true;
  }
  function send(next, t) {
    if (dead || !Number.isFinite(t) || t < 0 || !accept(next, role, generation, last)) return false;
    const current = frame ? state(t) : channels(next);
    const target = channels(next);
    if (!frame || Object.keys(target).some((k) => target[k] !== to[k])) {
      from = current;
      to = target;
      start = t;
    }
    last = next.seq;
    frame = { ...next };
    return sample(t);
  }
  function dispose() {
    if (dead) return;
    if (frame) {
      frame.speech = 0;
      sample(0);
    }
    dead = true;
    scene.visible = false;
    scene.removeFromParent();
    const resources = new Set([body.skeleton]);
    scene.traverse((n) => {
      if (n.isMesh) {
        resources.add(n.geometry);
        resources.add(n.material);
      }
    });
    for (const item of resources) item.dispose();
  }
  return Object.freeze({ scene, send, sample, dispose });
}
