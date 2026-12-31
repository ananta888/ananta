import { Box3, Matrix4, Vector3 } from "three";
import { stations } from "../learn/stations.js";

// Only the short path around the measuring jetty needs the extra follow-camera
// constraint. Derive the footprint from the rendered trunks, including their lean.
const deck = stations.find((station) => station.id === "W02");
const ramp = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
function footprints(scene) {
  const shapes = [];
  const matrix = new Matrix4(),
    point = new Vector3(),
    bounds = new Box3();
  scene.traverse((mesh) => {
    if (!mesh.isInstancedMesh || !["Stamm", "Dach", "Knauf"].includes(mesh.name) || !mesh.visible) return;
    mesh.updateWorldMatrix(true, false);
    const vertices = mesh.geometry.getAttribute("position");
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      matrix.premultiply(mesh.matrixWorld);
      point.setFromMatrixPosition(matrix);
      if (Math.hypot(deck.x - point.x, deck.z - point.z) > 10) continue;
      bounds.makeEmpty();
      for (let j = 0; j < vertices.count; j++)
        bounds.expandByPoint(point.fromBufferAttribute(vertices, j).applyMatrix4(matrix));
      bounds.getCenter(point);
      const radius = Math.max(bounds.max.x - point.x, bounds.max.z - point.z);
      shapes.push({ lantern: mesh.name !== "Stamm", x: point.x, z: point.z, radius, top: bounds.max.y });
    }
  });
  return shapes;
}

export function jettyClearance() {
  let shapes;
  return (scene, eye, target, p, view) => {
    if (view.first || view.lakeFocus || view.study?.active || (view.panorama && view.panorama !== "play"))
      return;
    const weight = ramp((3.6 - Math.hypot(p.x - deck.x, p.z - deck.z)) / 1.5);
    if (!weight || Math.abs(p.y - deck.y) > 1.5) return;
    const dx = eye.x - target.x,
      dz = eye.z - target.z;
    const arm = Math.hypot(dx, dz);
    if (arm < 1.65) return;
    shapes ??= footprints(scene);
    let shorten = 0;
    for (const tree of shapes) {
      if (tree.lantern) continue;
      const x = tree.x - target.x,
        z = tree.z - target.z;
      const along = (x * dx + z * dz) / arm;
      if (along <= 0 || tree.top < Math.min(eye.y, target.y)) continue;
      const side = Math.abs(x * dz - z * dx) / arm;
      // Leave space for the plaque and the near plane. Ease off when the
      // player turns away. The aim point, input yaw and player stay fixed.
      const blend = ramp((tree.radius + 1.25 - side) / 0.75);
      const safe = Math.max(1.65, along - tree.radius - 0.42);
      shorten = Math.max(shorten, blend * (1 - safe / arm));
    }
    if (shorten > 0) eye.lerp(target, weight * shorten);
    // The lantern cap stands in front of the fig. Lift over it instead of
    // pushing the lens into the avatar. Keep the azimuth unchanged.
    const length = Math.hypot(eye.x - target.x, eye.z - target.z);
    const start = eye.y;
    for (const lamp of shapes) {
      if (!lamp.lantern) continue;
      const x = lamp.x - target.x,
        z = lamp.z - target.z;
      const along = (x * dx + z * dz) / arm;
      if (along <= 0 || along > length + 0.85) continue;
      const side = Math.abs(x * dz - z * dx) / arm;
      const coverage = ramp((lamp.radius + 1.05 - side) / 0.67) * ramp((length + 0.85 - along) / 0.65);
      const near = Math.max(0.7, along - lamp.radius);
      const height = target.y + ((lamp.top + 0.52 - target.y) * length) / near;
      const lift = Math.min(1.95, height - start);
      eye.y = Math.max(eye.y, start + weight * coverage * lift);
    }
  };
}
