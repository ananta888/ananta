import * as T from "three";
import { layers, section } from "./section.js";
// A persistent cutaway with a front face, a roof, a back and two exposed edges per layer.
function band(color) {
  const geo = new T.BufferGeometry();
  const points = new T.Float32BufferAttribute(new Float32Array(33 * 4 * 3), 3);
  geo.setAttribute("position", points);
  const indices = [];
  function quad(a, b, c, d) {
    indices.push(a, b, c, a, c, d);
  }
  for (let i = 0; i < 128; i += 4)
    for (let k = 0; k < 4; k++) {
      const next = (k + 1) % 4;
      quad(i + k, i + next, i + 4 + next, i + 4 + k);
    }
  quad(0, 1, 2, 3);
  quad(128, 129, 130, 131);
  geo.setIndex(indices);
  const mesh = new T.Mesh(
    geo,
    color === layers[2]
      ? new T.MeshBasicMaterial({ color, side: T.DoubleSide })
      : new T.MeshStandardMaterial({
          color,
          side: T.DoubleSide,
          roughness: 0.92,
          emissive: color,
          emissiveIntensity: 0.18,
        }),
  );
  function set(low, high) {
    for (let j = 0; j <= 32; j++) {
      const [x, y] = low[j],
        [u, v] = high[j];
      points.setXYZ(j * 4, x, y, 0.13);
      points.setXYZ(j * 4 + 1, u, v, 0.13);
      points.setXYZ(j * 4 + 2, u, v, -0.37);
      points.setXYZ(j * 4 + 3, x, y, -0.37);
    }
    points.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }
  return { mesh, set };
}
export function cutaway() {
  const root = new T.Group();
  root.name = "G04-Schnitt";
  const bands = [-1, 1].map(() =>
    layers.map((color, i) => {
      const b = band(color);
      b.mesh.name = i === 2 ? "Leitband" : "Gestein";
      root.add(b.mesh);
      return b;
    }),
  );
  function update(e) {
    const { strips, span } = section(e);
    bands.forEach((side, i) => side.forEach((b, j) => b.set(strips[i][j], strips[i][j + 1])));
    return span;
  }
  return { root, update };
}
export function specimen() {
  const root = new T.Group();
  root.name = "G04-Probe";
  const rough = new T.DodecahedronGeometry(1, 0),
    slab = new T.BoxGeometry(1, 1, 1);
  const rock = new T.InstancedMesh(rough, new T.MeshStandardMaterial({ roughness: 0.84 }), 72);
  const sheets = new T.InstancedMesh(slab, new T.MeshStandardMaterial({ roughness: 0.88 }), 9);
  const lava = new T.Mesh(
    new T.SphereGeometry(0.55, 32, 14),
    new T.MeshStandardMaterial({ color: 0xff9a32, emissive: 0xdf3905, emissiveIntensity: 0.9 }),
  );
  lava.scale.set(1.38, 0.49, 0.8);
  lava.position.y = -0.22;
  root.add(rock, sheets, lava);
  const obj = new T.Object3D();
  function place(mesh, i, x, y, z, w, h, d, r, color) {
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.set(0, 0, r);
    obj.updateMatrix();
    mesh.setMatrixAt(i, obj.matrix);
    mesh.setColorAt(i, new T.Color(color));
  }
  let previous;
  function update(material) {
    if (material === previous) return;
    previous = material;
    lava.visible = material === "melt";
    rock.count = sheets.count = 0;
    if (material === "igneous") {
      place(rock, 0, 0, 0, -0.05, 0.72, 0.58, 0.54, -0.22, 0x797581);
      rock.count = 1;
      for (let i = 0; i < 38; i++) {
        const a = i * 2.4,
          r = Math.sqrt(i / 39);
        place(
          rock,
          rock.count++,
          0.57 * r * Math.cos(a),
          0.44 * r * Math.sin(a),
          0.46 * Math.sqrt(1 - r * r),
          0.058,
          0.032,
          0.028,
          a,
          [0xf4cdb0, 0xb5b3b0, 0x292f39][i % 3],
        );
      }
    } else if (material === "bed" || material === "loose") {
      for (let i = 0; i < 72; i++) {
        const row = Math.floor(i / 12),
          col = i % 12;
        const packed = material === "bed";
        place(
          rock,
          rock.count++,
          (col - 5.5) * 0.136,
          -0.45 + row * (packed ? 0.105 : 0.147) + (packed ? 0 : 0.046 * Math.sin(i * 12)),
          0.09 * Math.sin(i),
          0.074,
          packed ? 0.052 : 0.071,
          0.08,
          i * 0.3,
          [0xc6946b, 0xeabd77, 0xbd7450][(packed ? row : i) % 3],
        );
      }
    } else if (material !== "melt") {
      const tilt = material === "changed" ? 0.38 : 0;
      for (let i = 0; i < 9; i++) {
        const offset = (i - 4) * 0.096;
        place(
          sheets,
          sheets.count++,
          -offset * Math.sin(tilt),
          offset * Math.cos(tilt),
          0,
          1.35,
          0.098,
          0.48,
          tilt,
          tilt ? [0x493b51, 0xbfb1ad, 0x837185][i % 3] : [0xad6741, 0xd19460, 0xe7bd87][Math.floor(i / 3)],
        );
      }
    }
    for (const m of [rock, sheets]) {
      m.visible = m.count > 0;
      if (!m.visible) continue;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    }
  }
  return { root, update };
}
