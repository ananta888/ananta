import { boardCenter } from "../archway/fit.js";
import {
  BoxGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Raycaster,
  SRGBColorSpace,
  Vector3,
} from "three";
import { stations } from "../pass/catalog.js";

const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
const names = [
  "Gefälle",
  "Druck im Rohr",
  "Pegel am See",
  "Fallzeit",
  "Regenfelder",
  "Vasukis Spur",
  "Adlerkreis",
  "Schichtentor",
  "Flusskurve",
  "Fels untersuchen",
  "Gebirge formen",
];

// Painted wood, inset vellum and engraved rims share the same world transform
// as the pickable brass keys. No DOM labels covering the writing.
function artwork(index, key) {
  const page = document.createElement("canvas");
  const w = (page.width = key ? 512 : 768),
    h = (page.height = key ? 144 : 400);
  const c = page.getContext("2d");
  const grain = c.createLinearGradient(0, 0, 0, h);
  grain.addColorStop(0, key ? "#236060" : "#99562e");
  grain.addColorStop(0.65, key ? "#103f43" : "#613218");
  grain.addColorStop(1, key ? "#092e32" : "#2d160e");
  c.fillStyle = grain;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 136; i++) {
    const y = (i * h) / 136;
    c.strokeStyle = i % 3 ? "#29120932" : "#efbe7b36";
    c.lineWidth = 1 + (i % 3);
    c.beginPath();
    c.moveTo(0, y);
    c.bezierCurveTo(w * 0.37, y + 9 * Math.sin(i), w * 0.68, y - 14 * Math.cos(i * 0.29), w, y);
    c.stroke();
  }
  c.strokeStyle = "#e9b568";
  c.lineWidth = 5;
  c.strokeRect(7, 7, w - 14, h - 14);
  c.textAlign = "center";
  c.textBaseline = "middle";
  if (key) {
    c.fillStyle = "#fff3c9";
    c.font = "bold 60px Georgia, serif";
    c.fillText(
      index === 0 ? "Gefälle  ›" : index === 3 ? "Fallzeit  ›" : "Ausprobieren  ›",
      w / 2,
      h / 2 + 2,
      w - 42,
    );
  } else {
    const paper = c.createLinearGradient(0, 0, w, 100);
    for (const [x, color] of [
      [0, "#bb8447"],
      [0.22, "#f7dda6"],
      [0.68, "#ffeac0"],
      [1, "#d0a264"],
    ])
      paper.addColorStop(x, color);
    c.fillStyle = paper;
    c.fillRect(39, 31, w - 78, 162);
    c.strokeStyle = "#865024";
    c.lineWidth = 3;
    c.strokeRect(49, 40, w - 98, 144);
    c.fillStyle = "#71401b";
    c.font = "bold 31px Georgia, serif";
    c.fillText("◆   " + (index === 0 ? "W01  ·  W04" : stations[index].id) + "   ◆", w / 2, 76);
    c.font = "bold 64px Georgia, serif";
    c.fillStyle = "#341d12";
    c.fillText(index === 0 ? "Am Wasserfall" : names[index], w / 2, 137, w - 137);
    for (const x of [25, w - 25])
      for (const y of [23, h - 23]) {
        c.fillStyle = "#f1c578";
        c.beginPath();
        c.arc(x, y, 10, 0, Math.PI * 2);
        c.fill();
      }
  }
  const map = new CanvasTexture(page);
  map.colorSpace = SRGBColorSpace;
  return new MeshBasicMaterial({ map, toneMapped: false });
}
function block(group, material, x, y, z, w, h, d) {
  const mesh = new Mesh(new BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}
function face(group, material, x, y, z, w, h) {
  const mesh = new Mesh(new PlaneGeometry(w, h), material);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

export function plaques(scene, paint = artwork) {
  const group = new Group(),
    wood = new MeshStandardMaterial({ color: 0x784226 }),
    stone = new MeshStandardMaterial({ color: 0x918672 }),
    brass = new MeshStandardMaterial({ color: 0xedbb63, metalness: 0.38, roughness: 0.48 });
  for (const [i, s] of stations.entries()) {
    const post = new Group();
    group.add(post);
    post.visible = false;
    if (i === 3) continue;
    post.position.set(s.x, s.y + 2.52, s.z);
    const panel = new Group();
    post.add(panel);
    post.userData.panel = panel;
    post.userData.buttons = [];
    for (const x of [-0.68, 0.68]) {
      block(post, stone, x, -2.36, 0, 0.39, 0.36, 0.41);
      block(post, wood, x, -1.23, 0, 0.145, 2.1, 0.145);
      block(post, brass, x, -2.08, 0, 0.17, 0.12, 0.17);
    }
    block(panel, wood, 0, 0, 0, 2.62, 1.39, 0.14);
    const vellum = face(panel, paint(i, false), 0, 0, 0.072, 2.6, 1.36);
    if (i !== 0) vellum.userData.lesson = i;
    for (const k of i === 0 ? [0, 3] : [i]) {
      const x = i === 0 ? (k === 0 ? -0.605 : 0.605) : 0,
        w = i === 0 ? 1.13 : 1.98;
      const rim = block(panel, brass, x, -0.345, 0.118, w + 0.04, 0.565, 0.088);
      const key = face(panel, paint(k, true), x, -0.345, 0.164, w, 0.52);
      key.name = stations[k].id + " · Versuch";
      key.userData.lesson = rim.userData.lesson = k;
      post.userData.buttons.push(key);
    }
  }
  scene.add(group);
  return group;
}

function screen(p, camera, w, h) {
  const v = p.clone().project(camera);
  return { x: (w * (1 + v.x)) / 2, y: (h * (1 - v.y)) / 2 };
}
export function frame(post, camera, w, h, near) {
  const panel = post.userData.panel;
  post.rotation.y = Math.atan2(camera.position.x - post.position.x, camera.position.z - post.position.z);
  panel.quaternion.copy(post.quaternion).invert().multiply(camera.quaternion);
  panel.position.set(0, 0, 0);
  panel.scale.setScalar(1);
  if (near) {
    // Fit the near sign inside portrait view. Only the hinged face turns.
    const z = -post.position.clone().applyMatrix4(camera.matrixWorldInverse).z;
    const pixels = (h * camera.projectionMatrix.elements[5]) / (2 * z);
    const width = Math.min(w - 32, Math.max(252, Math.min(342, 2.62 * pixels)));
    const scale = width / (2.62 * pixels);
    panel.scale.setScalar(scale);
    const pin = screen(post.position, camera, w, h),
      side = width * 0.53;
    const shiftX = clamp(pin.x, side, w - side) - pin.x;
    const shiftY = boardCenter(pin.y, width, w, h, pixels * z) - pin.y;
    const delta = new Vector3(shiftX / pixels, -shiftY / pixels, 0).applyQuaternion(panel.quaternion);
    panel.position.copy(delta);
  }
  post.updateWorldMatrix(true, true);
}
export function keyPositions(post, camera, w, h) {
  return post.userData.buttons.map((key) => {
    const v = key.getWorldPosition(new Vector3());
    return { lesson: key.userData.lesson, ...screen(v, camera, w, h) };
  });
}
export function pick(group, focus, camera, solids, x, y, w, h) {
  if (
    !group?.visible ||
    focus?.index == null ||
    !group.children[focus.index]?.visible ||
    x < 0 ||
    y < 0 ||
    x >= w ||
    y >= h
  )
    return;
  const ray = new Raycaster();
  ray.setFromCamera({ x: (x / w) * 2 - 1, y: 1 - (y / h) * 2 }, camera);
  const hits = ray.intersectObjects(
    group.children.filter((s) => s.visible),
    true,
  );
  const hit = hits[0];
  if (!hit || hit.object.parent !== group.children[focus.index].userData.panel) return;
  ray.far = hit.distance - 0.005;
  if (ray.intersectObjects(solids, false).length) return;
  return hit.object.userData.lesson;
}

// A second sign on the approach can sit directly between the follow camera
// and the tank (W02 in front of W03). Fold only foreground sign assemblies
// which overlap the reading area. Terrain and other occluders still win.
export function clearReadingLine(group, index, camera, w, h) {
  const active = group.children[index];
  const distance = (p) => -p.clone().applyMatrix4(camera.matrixWorldInverse).z;
  const panel = active.userData.panel;
  const at = panel.getWorldPosition(new Vector3());
  const z = distance(at),
    focal = (h * camera.projectionMatrix.elements[5]) / 2;
  const center = screen(at, camera, w, h);
  const factor = (focal * panel.scale.x) / z;
  for (const other of group.children) {
    if (!other.visible || other === active) continue;
    const d = distance(other.position);
    if (d <= -1.6 || d >= z + 0.18) continue;
    const pin = screen(other.position, camera, w, h);
    const radius = (1.62 * focal) / Math.max(0.05, d - 1.62);
    if (
      d <= 1.62 ||
      (Math.abs(pin.x - center.x) < factor * 1.35 + radius &&
        pin.y + radius * 2.1 > center.y - factor * 0.72 &&
        pin.y - radius < center.y + factor * 0.72)
    )
      other.visible = false;
  }
}
