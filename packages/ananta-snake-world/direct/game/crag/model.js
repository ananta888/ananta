import * as T from "three";
import { route, clamp } from "../traverse/route.js";
import { drawTicks } from "./pick.js";

export function gearPose(state, id) {
  const [, level, , down] = state.gear.find((row) => row[0] === id);
  return {
    draw: (state.pickPhase?.find((row) => row[0] === id)?.[1] ?? level) / drawTicks,
    lowering: !!down,
  };
}

// A tapered steel beak, broad rear adze, bronze socket and wrapped ash haft.
// Local -Z points toward the wall. The grip at the origin follows the wrist.
export const point = [0, 0.235, -0.216];
function hardware() {
  const group = new T.Group();
  const bronze = new T.MeshStandardMaterial({ color: 0xe9aa45, metalness: 0.36, roughness: 0.4 });
  const steel = new T.MeshStandardMaterial({ color: 0xd9eef3, metalness: 0.48, roughness: 0.34 });
  const wood = new T.MeshStandardMaterial({ color: 0xa45b27, roughness: 0.8 });
  const leather = new T.MeshStandardMaterial({ color: 0x442619 });
  function add(shape, material, y) {
    const mesh = new T.Mesh(shape, material);
    mesh.position.y = y;
    group.add(mesh);
    return mesh;
  }
  add(new T.CylinderGeometry(0.026, 0.019, 0.595, 10), wood, 0.017);
  add(new T.CylinderGeometry(0.026, 0.028, 0.17, 10), leather, -0.155);
  const band = new T.CylinderGeometry(0.032, 0.032, 0.025, 10);
  for (const y of [-0.256, -0.064, 0.225]) add(band, bronze, y);
  const edge = new T.Shape();
  edge.moveTo(point[2], point[1]);
  edge.quadraticCurveTo(-0.136, 0.343, 0, 0.319);
  edge.lineTo(0.139, 0.294);
  edge.lineTo(0.155, 0.218);
  edge.lineTo(0.033, 0.261);
  edge.quadraticCurveTo(-0.074, 0.304, point[2], point[1]);
  const blade = new T.ExtrudeGeometry(edge, { depth: 0.045, bevelEnabled: false, curveSegments: 6 });
  blade.translate(0, 0, -0.0225);
  blade.rotateY(-Math.PI / 2);
  add(blade, steel, 0);
  add(new T.BoxGeometry(0.091, 0.085, 0.084), bronze, 0.29);
  return group;
}

export function markFace(scene) {
  const crest = new T.Group();
  crest.name = "Quellfels · Spitzhacke";
  const border = new T.Mesh(
    new T.CylinderGeometry(0.277, 0.277, 0.055, 8),
    new T.MeshStandardMaterial({ color: 0xf0ad46 }),
  );
  border.rotation.x = Math.PI / 2;
  crest.add(border);
  const face = new T.Mesh(new T.CircleGeometry(0.249, 8), new T.MeshStandardMaterial({ color: 0x113c44 }));
  face.position.z = 0.032;
  crest.add(face);
  const tool = hardware();
  tool.scale.setScalar(0.56);
  tool.rotation.set(0, Math.PI / 2, -0.55, "ZXY");
  tool.position.z = 0.079;
  crest.add(tool);
  crest.position.set(route.x - 0.75, 2.38, route.front + 0.14);
  scene.add(crest);
}

const smooth = (t) => t * t * (3 - 2 * t);
export function pickaxe(root) {
  const axe = hardware();
  axe.name = "Kletterhacke";
  root.add(axe);
  const socket = new T.Vector3(),
    carry = new T.Vector3();
  return (p, local, hand, reach, lift) => {
    const progress = clamp(p.draw ?? 0, 0, 1);
    const reachTime = clamp((progress - 0.25) / 0.75, 0, 1);
    const u = smooth(reachTime);
    const arc = Math.sin(reachTime * Math.PI);
    socket.copy(local(0.117, 0.228, 0.329));
    carry.copy(local(0.365, 0.065, -0.145));
    if (reach > 0) {
      // The tip meets the gold hold. Withdraw it during the transfer only.
      carry.set(0.255, hand.y - point[1] - 0.034, route.front - p.z + 0.108 - point[2] + lift * 0.122);
      carry.lerp(local(0.365, 0.065, -0.145), 1 - reach);
    }
    axe.position.lerpVectors(socket, carry, u);
    axe.position.x += 0.32 * arc;
    axe.position.y += 0.31 * arc;
    axe.rotation.set(0, Math.PI * 0.5 * (1 - u), -0.52 * (1 - u), "ZXY");
    // Reach over the shoulder, then bring the same wrist and tool forward.
    hand.lerp(axe.position, smooth(clamp(progress * 4, 0, 1)));
  };
}
