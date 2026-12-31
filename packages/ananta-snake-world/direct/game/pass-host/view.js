import { index as catchment } from "../catchment/catalog.js";
import { nearby } from "../catchment/sight.js";
import { instruments } from "../pass/instruments.js";
import { lineOfSight, project } from "../foothold-host/space.js";
export function northView() {
  let rig, owner, lens, original, sightKey, visible;
  function clear() {
    if (!rig) return;
    rig.dispose();
    lens.clearViewOffset();
    Object.assign(lens, original);
    lens.updateProjectionMatrix();
    owner = rig = lens = original = sightKey = visible = undefined;
  }
  function draw(scene, camera, e, box, direction, solids) {
    if (owner !== e) {
      clear();
      owner = e;
      lens = camera;
      original = { aspect: camera.aspect, fov: camera.fov };
      rig = instruments(scene, e);
    }
    const { width: w, height: h, leftWidth: vw, topHeight: vh, ox, oy } = box;
    original.aspect = w / h;
    original.fov = Math.max(60, Math.min(81, 64 / original.aspect));
    const { anchor, tags, handles } = rig.update(e);
    camera.position.copy(rig.eye);
    camera.lookAt(rig.center);
    camera.translateX(direction * (e.index === 3 ? 0.62 : 0.17));
    camera.fov = Math.max(
      rig.angle,
      (2 * Math.atan(((e.index === 5 ? 0.82 : e.index >= 6 ? 0.51 : 0.55) * vh) / vw) * 180) / Math.PI,
    );
    camera.setViewOffset(vw, vh, -ox, -oy, w, h);
    camera.updateMatrixWorld();
    const screen = (p) => project(camera, p, w, h);
    const relief = e.index === catchment && e.page === "map";
    const key = relief
      ? "map/" + direction
      : [
          direction,
          w,
          h,
          vh,
          e.page,
          e.zone,
          e.height,
          ...(e.index >= 6 ? handles.flatMap((p) => p.toArray()) : []),
        ].join("/");
    if (key !== sightKey) {
      sightKey = key;
      const obstacles = relief ? nearby(solids, camera.position, handles) : solids;
      visible = [anchor, ...handles].map((p) => lineOfSight(camera.position, p, obstacles));
    }
    const targets = handles.map((p, i) => {
      const hit = screen(p);
      hit.inside &&= visible[i + 1] && hit.y > oy && hit.y < oy + vh;
      return hit;
    });
    const pin = screen(anchor);
    const focus = {
      pin,
      visible: pin.inside && visible[relief ? e.cursor + 1 : 0],
      tags: tags.map((t) => ({ ...t, p: screen(t.p) })),
    };
    return { focus, targets };
  }
  return { draw, clear };
}
