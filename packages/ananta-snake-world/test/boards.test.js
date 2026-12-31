import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { follow } from "../direct/game/traverse/shore.js";
import * as boards from "../direct/game/waypost/boards.js";
import { band, topEdge } from "../direct/game/archway/fit.js";
const p = { x: 6.4, y: 0.76, z: -22.54 },
  pitch = 0.032;
function scene(a, w, h, angle) {
  const cam = new T.PerspectiveCamera(Math.max(60, Math.min(78, (64 * h) / w)), w / h, 0.08, 220);
  cam.position.set(p.x - Math.sin(angle) * 5.25, p.y + 3.1 - pitch * 4, p.z + Math.cos(angle) * 5.25);
  const target = new T.Vector3(p.x, p.y + 1.85, p.z);
  follow(cam, target, p, { yaw: angle, pitch });
  cam.lookAt(target);
  cam.updateMatrixWorld();
  const group = a.plaques(new T.Scene(), () => new T.MeshBasicMaterial()),
    post = group.children[0];
  post.visible = true;
  a.frame(post, cam, w, h, true);
  return { cam, group, post, buttons: a.keyPositions(post, cam, w, h) };
}
for (const [w, h] of [
  [320, 720],
  [390, 844],
  [1440, 940],
])
  test(w + " · dieselbe Bank, beide räumlichen Tasten und echter Strahl", () => {
    for (const yaw of [0.5, 0.4, 0.6]) {
      const { cam, group, post, buttons } = scene(boards, w, h, yaw);

      const panel = post.userData.panel;
      const edge = panel.localToWorld(new T.Vector3(0, 0.695, 0.07)).project(cam);
      if (w <= 960) assert.ok((h * (1 - edge.y)) / 2 >= topEdge);
      assert.equal(buttons.length, 2);
      for (const { x, y, lesson } of buttons)
        for (const dx of [-22, -19, 0, 19, 22])
          for (const dy of [-22, -19, 0, 19, 22]) {
            const a = Math.round(x) + dx,
              b = Math.round(y) + dy;
            assert.ok(
              a >= 0 && a < w && b > band.inset + 3 * band.row + 2 * band.gap && b < h - 200,
              JSON.stringify({ a, b, w, h }),
            );
            assert.equal(boards.pick(group, { index: 0 }, cam, [], a, b, w, h), lesson);
          }
      const blocker = new T.Mesh(new T.BoxGeometry(10, 10, 0.5), new T.MeshBasicMaterial());
      blocker.position.copy(cam.position).lerp(post.position, 0.5);
      blocker.updateMatrixWorld();
      for (const { x, y } of buttons)
        assert.equal(boards.pick(group, { index: 0 }, cam, [blocker], x, y, w, h), undefined);
    }
  });
