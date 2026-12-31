import * as T from "three";
import { random } from "../valley.js";

// Periodic multiscale colour and relief, shared by every instance of a material.
export function grain(seed = 51) {
  const n = 256,
    next = random(seed),
    field = new Float32Array(n * n);
  for (let grid = 4; grid <= n; grid *= 2) {
    const values = Float32Array.from({ length: grid * grid }, () => next() - 0.5);
    const at = (x, y) => values[(x % grid) + (y % grid) * grid];
    for (let i = 0; i < field.length; i++) {
      const u = ((i % n) * grid) / n,
        v = (Math.floor(i / n) * grid) / n,
        x = u | 0,
        y = v | 0;
      field[i] +=
        Math.pow(4 / grid, 0.42) *
        T.MathUtils.lerp(
          T.MathUtils.lerp(at(x, y), at(x + 1, y), u - x),
          T.MathUtils.lerp(at(x, y + 1), at(x + 1, y + 1), u - x),
          v - y,
        );
    }
  }
  const data = new Uint8Array(n * n * 4);
  for (let i = 0; i < field.length; i++) {
    const h = field[i],
      vein = Math.sin(23 * h + 5 * Math.sin(((i % n) * Math.PI) / 32) + 0.49 * (i % n));
    const l = T.MathUtils.clamp(198 + 129 * h + 42 * (next() - 0.5) + 17 * vein, 63, 255);
    data.set([l, l * 0.985, Math.min(255, l * 1.013), 255], i * 4);
  }
  return texture(data, n);
}
export function texture(data, n) {
  const t = new T.DataTexture(data, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
export function surface(map, repeatX, repeatY, bumpScale = 0.09) {
  const detail = map.clone();
  detail.repeat.set(repeatX, repeatY);
  detail.needsUpdate = true;
  return new T.MeshStandardMaterial({ map: detail, bumpMap: detail, bumpScale, roughness: 0.86 });
}
// Groups are partitioned spatially for frustum culling. Detail groups are
// disabled by the mobile setting; the physical footprint never changes.
export function batches(scene) {
  const groups = new Map(),
    tmp = new T.Object3D(),
    items = [];
  function place(key, geo, mat, color, x, y, z, w, h, d, yaw = 0, tilt = 0, roll = 0, detail = false) {
    const id =
      key + "-" + Math.floor((x + 18) / 44) + "-" + Math.floor((z + 14) / 44) + (detail ? "-fine" : "");
    let set = groups.get(id);
    if (!set) {
      set = { geo, mat, detail, key, rows: [] };
      groups.set(id, set);
    }
    tmp.position.set(x, y, z);
    tmp.rotation.set(tilt, yaw, roll, "YXZ");
    tmp.scale.set(w, h, d);
    tmp.updateMatrix();
    set.rows.push([tmp.matrix.clone(), new T.Color(color)]);
  }
  function finish() {
    for (const { geo, mat, detail, key, rows } of groups.values()) {
      const m = new T.InstancedMesh(geo, mat, rows.length);
      m.name = key;
      rows.forEach(([matrix, color], i) => {
        m.setMatrixAt(i, matrix);
        m.setColorAt(i, color);
      });
      m.receiveShadow = true;
      m.castShadow = ["Stamm", "Blätter", "Ast", "Pfosten", "Seil", "Bohlen", "Fels"].includes(key);
      m.computeBoundingSphere();
      scene.add(m);
      items.push({ m, detail });
    }
    groups.clear();
    return (camera, low) => {
      for (const { m, detail } of items)
        m.visible =
          !detail ||
          (!low && m.boundingSphere.center.distanceTo(camera.position) < m.boundingSphere.radius + 34);
    };
  }
  return { place, finish };
}
export function addMesh(scene, g, m, name) {
  const item = new T.Mesh(g, m);
  item.name = name;
  item.receiveShadow = true;
  scene.add(item);
  return item;
}
export function palette(seed = 22) {
  const map = grain(seed);
  return {
    map,
    rock: surface(map, 2.1, 1.22, 0.21),
    bark: surface(map, 3, 0.75, 0.22),
    wood: surface(map, 0.42, 2.4, 0.09),
    leaf: new T.MeshLambertMaterial({ side: T.DoubleSide }),
    gold: new T.MeshStandardMaterial({ metalness: 0.22, roughness: 0.34 }),
    fire: new T.MeshBasicMaterial(),
    ground: surface(map, 32, 32, 0.12),
  };
}
