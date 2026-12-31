import * as T from "three";
import { group, oval, curve, workshop } from "../../../characters/guardians/craft.js";
import { eagle } from "../../../characters/eagle/rig.js";
import { home, readBird, saddle, airborne } from "./route.js";
import { clamp } from "../traverse/route.js";
function passenger(anchor) {
  const mount = group(anchor, "Rider"),
    { add, finish } = workshop(mount);
  const torso = new T.Mesh(new T.SphereGeometry(1, 18, 12), new T.MeshStandardMaterial({ roughness: 0.7 }));
  torso.position.set(0, 0.222, -0.031);
  torso.scale.set(0.246, 0.338, 0.18);
  mount.add(torso);
  add(oval([0, 0.063, 0], [0.232, 0.119, 0.162]), 0x163948);
  add(oval([0, 0.432, -0.064], [0.228, 0.071, 0.172]), 0x19625c);
  add(oval([0, 0.604, -0.088], [0.173, 0.206, 0.17]), 0xce8859);
  add(oval([0, 0.639, -0.034], [0.186, 0.191, 0.146]), 0x362333);
  add(oval([0, 0.736, -0.099], [0.276, 0.035, 0.25]), 0x226568);
  add(oval([0, 0.799, -0.09], [0.199, 0.127, 0.186]), 0x226568);
  add(oval([0, 0.774, -0.094], [0.203, 0.049, 0.19]), 0xf7b65a);
  add(oval([0, 0.26, 0.139], [0.197, 0.218, 0.12]), 0x733e29);
  add(oval([0, 0.29, 0.185], [0.185, 0.18, 0.091]), 0x36726d);
  add(oval([0, 0.28, 0.266], [0.054, 0.064, 0.023]), 0xf4b153);
  for (const d of [-1, 1]) {
    add(oval([d * 0.068, 0.623, -0.245], [0.02, 0.024, 0.014]), 0x251d22);
    add(
      curve(
        [
          [d * 0.124, 0.047, 0],
          [d * 0.382, -0.151, -0.17],
          [d * 0.453, -0.232, -0.091],
        ],
        0.102,
        12,
      ),
      0x1d4855,
    );
    add(
      curve(
        [
          [d * 0.453, -0.227, -0.101],
          [d * 0.463, -0.418, -0.012],
          [d * 0.445, -0.512, 0.062],
        ],
        0.091,
        11,
      ),
      0x56362a,
    );
    add(oval([d * 0.445, -0.507, -0.007], [0.095, 0.079, 0.157]), 0x251c28);
    add(
      curve(
        [
          [d * 0.169, 0.398, -0.042],
          [d * 0.277, 0.247, -0.197],
          [d * 0.18, 0.216, -0.387],
        ],
        0.077,
        11,
      ),
      0x125865,
    );
    add(oval([d * 0.18, 0.216, -0.389], [0.078, 0.08, 0.094]), 0xffbd67);
    add(
      curve(
        [
          [d * 0.179, 0.214, -0.4],
          [d * 0.309, 0.088, -0.44],
          [d * 0.272, -0.09, -0.612],
        ],
        0.019,
        9,
      ),
      0xbf7929,
    );
  }
  finish();
  return (p, b) => {
    mount.visible = !!p && !["mount", "exit"].includes(b.mode);
    if (!mount.visible) return;
    torso.material.color.setHex([0xd87725, 0x317cb1, 0xa84465, 0x1e8172][p.id % 4]);
    mount.rotation.set(-0.08 - (0.15 * b.speed) / 11, 0, -b.bank * 0.25);
  };
}
export function aeries(scene) {
  const { seat, pose } = eagle(scene),
    seated = passenger(seat);
  const pad = new T.Mesh(
    new T.CircleGeometry(0.54, 32),
    new T.MeshStandardMaterial({ color: 0x9a672b, roughness: 0.87 }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(home.x, home.y + 0.012, home.z);
  scene.add(pad);
  const ring = new T.Mesh(
    new T.TorusGeometry(0.525, 0.023, 7, 40),
    new T.MeshBasicMaterial({ color: 0xffd770 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.copy(pad.position);
  scene.add(ring);
  return (state, view, t) => {
    const b = readBird(state.eagle),
      p = state.players.find((p) => p.id === b.owner);
    pose(b, t, view.still);
    seated(p, b);
    const rider = p && !["mount", "exit"].includes(b.mode);
    return { b, rider: rider ? b.owner : -1 };
  };
}
export function chase(camera, target, p, view, { b }) {
  if (view.panorama || view.lakeFocus) return;
  const owner = b.owner === p.id;
  if (!owner && !(Math.abs(p.y - home.y) < 0.45 && Math.hypot(p.x - home.x, p.z - home.z) < 2.4)) return;
  if (!owner && view.first) return;
  // The north face is behind the mount. Stay on the lake side until the
  // whole camera boom clears it, then sweep around to the pilot's heading.
  const flight = airborne(b.mode);
  const high = flight
    ? b.mode === "launch" || b.mode === "land"
      ? T.MathUtils.smoothstep(b.y, 6.6, 14)
      : 1
    : 0;
  const a = flight ? b.yaw : Math.PI;
  const f = clamp((1.13 - camera.aspect) / 0.67, 0, 1);
  const d = 4.32 + f * 1.52 + high * (3.04 + f * 3.4);
  const bearing = high < 1 ? -0.39 + (-Math.PI + 0.39) * high : a;
  const focus = owner ? b : home;
  const margin = flight ? Math.sin(high * Math.PI) * 1.42 : 0;
  camera.position.set(
    focus.x - (d + margin) * Math.sin(bearing),
    focus.y + 2.18 + margin + high * (3.43 + f * 0.42) - view.pitch * 2,
    focus.z + (d + margin) * Math.cos(bearing),
  );
  if (flight && camera.position.z < -24.55 && camera.position.y < 17.5) camera.position.z = -24.55;
  target.set(
    focus.x - (owner ? 0 : 0.45) + high * 0.51 * Math.sin(a),
    focus.y + 1.05 - high * 0.73,
    focus.z - high * 0.51 * Math.cos(a),
  );
  camera.fov = 52 + high * 10 + f * 20;
  camera.updateProjectionMatrix();
}
