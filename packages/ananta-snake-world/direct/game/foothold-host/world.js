import { Vector3, Group } from "three";
import { beacons, discard, instrument, markers } from "./instruments.js";
import { survey } from "../learn/survey.js";

// Lifetime is the existing Meet panel's. No extra canvas or animation loop.
export function fieldView() {
  let camera, scene, landmarks, rig, previous, posts, surveyRows, projection, original, activeKey;
  function clear() {
    if (rig) discard(rig.g);
    if (original) {
      camera.clearViewOffset();
      camera.fov = original.fov;
      camera.aspect = original.aspect;
      camera.updateProjectionMatrix();
    }
    original = rig = previous = posts = projection = activeKey = null;
  }
  function draw(world, lens, e, time, box) {
    if (!scene) {
      scene = world;
      camera = lens;
      landmarks = beacons(scene);
    }
    landmarks.visible = !e;
    if (!e) {
      if (rig) clear();
      return;
    }
    if (previous !== e) {
      clear();
      previous = e;
      if (e.index === 0) surveyRows ??= survey(scene);
      rig = instrument(scene, e.index);
      original = { aspect: camera.aspect, fov: camera.fov };
    }
    const { width: w, height: h, leftWidth: vw, topHeight: vh } = box;
    if (!w || !h || !vw || !vh) return;
    const aspect = vw / vh;
    // Match the base lens after a resize during an experiment.
    if (original.width !== undefined && (original.width !== w || original.height !== h)) {
      original.aspect = w / h;
      original.fov = Math.max(60, Math.min(81, 64 / original.aspect));
    }
    original.width = w;
    original.height = h;
    camera.fov = 48;
    // Render the normal world in the full canvas. Offset its projection so the
    // occupied part of the sheet never covers either instrument on narrow screens.
    camera.setViewOffset(vw, vh, 0, 0, w, h);
    if (e.index === 0) {
      const d = Math.max(9.4, 4 / aspect);
      camera.position.set(9.62 + d * 0.32, d * 1.52, -19.45 + d * 0.48);
      camera.lookAt(9.62, 0.38, -19.45);
      const key = [e.cursor, e.reverse, e.field, ...e.marks].join("/");
      if (activeKey !== key) {
        if (posts) discard(posts);
        posts = new Group();
        rig.g.add(posts);
        markers(posts, surveyRows, e);
        activeKey = key;
      }
    } else {
      const center = rig.g.position.clone();
      center.y += 0.86;
      const d = Math.max(3.2, 5.75 / aspect);
      camera.position.copy(
        new Vector3(e.index === 1 ? -1.35 : 0, 0.54 * d, d).applyQuaternion(rig.g.quaternion).add(center),
      );
      camera.lookAt(center);
      rig.update(e, time);
    }
    camera.updateMatrixWorld();
    const project = (pos) => {
      const p = pos.project(camera);
      return { x: ((1 + p.x) * w) / 2, y: ((1 - p.y) * h) / 2 };
    };
    if (e.index === 0) projection = surveyRows.map((p) => project(new Vector3(p.x, p.wet + 0.1, p.z)));
    else projection = [project(rig.handle.getWorldPosition(new Vector3()))];
  }
  return {
    draw,
    clear,
    get rows() {
      return surveyRows;
    },
    get targets() {
      return projection;
    },
    dispose() {
      clear();
      if (landmarks) discard(landmarks);
      scene = landmarks = camera = surveyRows = null;
    },
  };
}
