import * as T from "three";
import { rocks } from "./surfaces.js";
import { surface } from "../art/surfaces.js";

// Split the five exposed planes into weathered courses without changing their contact surface.
export function stoneMesh(rock, grain) {
  const data = [],
    uv = [],
    colors = [];
  const pts = rock.corners.map((a) => new T.Vector3(...a));
  const shade = new T.Color();
  function plane(a, b, c, d, cap) {
    const rows = cap ? 6 : 15,
      cols = 10;
    function vertex(i, j) {
      const u = i / cols,
        v = j / rows;
      const at = pts[a].clone().lerp(pts[b], u).lerp(pts[d].clone().lerp(pts[c], u), v);
      data.push(...at.toArray());
      uv.push(at.x + at.z * 0.9, cap ? at.z : at.y + 0.08 * Math.sin(at.x * 3));
      const fleck = Math.sin(i * 15 + j * 19) + Math.cos(j * 2.9 + i * 0.6);
      shade.setHex(cap ? 0x759149 : j % 5 === 1 ? 0x806950 : 0x736c5c);
      shade.lerp(new T.Color(0x557039), cap ? 0.28 : Math.max(0, (v - 0.74) * 2 + fleck * 0.13));
      shade.multiplyScalar(1 + fleck * 0.1);
      colors.push(...shade.toArray());
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        vertex(i, j);
        vertex(i, j + 1);
        vertex(i + 1, j);
        vertex(i + 1, j);
        vertex(i, j + 1);
        vertex(i + 1, j + 1);
      }
  }
  for (let i = 0; i < 4; i++) plane(i, (i + 1) % 4, ((i + 1) % 4) + 4, i + 4, false);
  plane(4, 5, 6, 7, true);
  const geo = new T.BufferGeometry();
  for (const [name, values, n] of [
    ["position", data, 3],
    ["uv", uv, 2],
    ["color", colors, 3],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(values, n));
  geo.computeVertexNormals();
  const mat = surface(grain, 0.48, 0.87, 0.22);
  mat.vertexColors = true;
  const mesh = new T.Mesh(geo, mat);
  mesh.name = rock.title;
  mesh.receiveShadow = true;
  return mesh;
}
export function ridges(scene, grain, put, block, rockMat, bronze) {
  for (const rock of rocks) {
    scene.add(stoneMesh(rock, grain));
    for (const f of rock.faces) {
      const angle = Math.atan2(f.nx, f.nz);
      for (let i = 0, y = 1; y < f.top - 0.12; i++, y += 0.39) {
        const s = i % 2 ? 0.25 : -0.25;
        const x = f.x + f.nz * s - f.nx * f.slope * y,
          z = f.z - f.nx * s - f.nz * f.slope * y;
        put(
          "Griffleiste",
          block,
          rockMat,
          i % 2 ? 0xa78b64 : 0x887258,
          x,
          y,
          z,
          0.39,
          0.075,
          0.105,
          angle,
          0,
          0.06 * Math.sin(i),
        );
        if (i % 3 === 0)
          put(
            "Messingstift",
            block,
            bronze,
            0xf0b961,
            x + 0.061 * f.nx,
            y,
            z + 0.061 * f.nz,
            0.108,
            0.056,
            0.031,
            angle,
          );
      }
    }
  }
}
