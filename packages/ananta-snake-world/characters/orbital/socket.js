import * as T from "three";
import { fitLid } from "./lids.js";

// Corrections in each approved socket's local frame. Yaw and pitch follow
// the measured surface normals, limited to keep both pupils facing forward.
// Depth is in corneal radii. Roll lifts the outer corners towards the temples.
const seats = [
  [
    [-0.57, -0.09, -0.3],
    [0.05, -0.03, -0.05],
  ],
  [
    [-0.14, 0.03, -0.28],
    [0.1, 0.04, 0.055],
  ],
  [
    [-0.39, -0.1, -0.13],
    [0.05, 0.05, -0.21],
  ],
  [
    [-0.28, 0.09, -0.13],
    [0.39, 0.31, -0.03],
  ],
  [
    [-0.28, -0.06, -0.3],
    [0.49, -0.14, -0.17],
  ],
];
const slope = [0.16, 0.22, 0.21, 0.19, 0.085];
export function seat(root, role, side) {
  const socket = root.getObjectByName("Socket" + side),
    eye = root.getObjectByName("Eye" + side);
  const lid = root.getObjectByName("Lid" + side);
  if (!socket || socket !== eye?.parent || socket !== lid?.parent || socket.parent.name !== "Look")
    throw Error("Augenhöhle fehlt");
  const [yaw, pitch, depth] = seats[role][side];
  const initial = socket.clone(false),
    auto = eye.matrixAutoUpdate;
  const surface = fitLid(lid, role);
  socket
    .rotateY(yaw)
    .rotateX(pitch)
    .rotateZ((side ? 1 : -1) * slope[role]);
  socket.translateZ(depth * socket.scale.z);
  eye.matrixAutoUpdate = false;
  const radii = new T.Matrix4().makeScale(1, 0.9, 0.74);
  const inverse = radii.clone().invert();
  return {
    update() {
      // Rotate the gaze in a unit ball and map it back to the original
      // oblate lens. Looking sideways no longer pushes it through the lid.
      eye.matrix.makeRotationFromQuaternion(eye.quaternion).premultiply(radii).multiply(inverse);
      eye.matrixWorldNeedsUpdate = true;
      surface.update();
    },
    restore() {
      socket.position.copy(initial.position);
      socket.quaternion.copy(initial.quaternion);
      eye.matrixAutoUpdate = auto;
      eye.updateMatrix();
      surface.restore();
    },
  };
}
