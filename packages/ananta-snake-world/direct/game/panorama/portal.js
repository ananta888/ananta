import { BufferGeometry, Float32BufferAttribute, Mesh, Color, MeshBasicMaterial, MathUtils } from "three";
import { random } from "../valley.js";

// Splay the east-facing arch towards the lake. Only the upper return
// projects above the path. Do not cut a false doorway into the south wall.
export function reveal(original) {
  const geo = original.clone();
  const { position: p, color: c, uv } = geo.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const lip = MathUtils.smoothstep(x, -23.9, -20.4);
    const over = MathUtils.smoothstep(y, 2.95, 5.25);
    const north = MathUtils.smoothstep(-z, 19.5, 25);
    const arch = lip * over;
    p.setXYZ(
      i,
      x + arch * (0.48 + 3.45 * north),
      y + arch * (0.73 + 0.36 * Math.cos(1.23 * z)),
      z + arch * (0.88 + 0.69 * north),
    );
    if (uv.getY(i) < 0.2) {
      // Deeper recesses are shaded by the extended lintel, and pick up
      // reflected amethyst only inside the actual cave mouth.
      const k = 0.48 + 0.41 * lip;
      c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * (k + 0.19));
    }
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function amethyst() {
  const pos = [],
    rgb = [],
    idx = [],
    next = random(2159);
  // Cross-section of a six-sided prism, with one translucent-looking
  // internal band and a pointed termination. Opaque depth for both views.
  for (const [x, z, height, tilt] of [
    [-21.42, -19.05, 1.77, 0.22],
    [-21.74, -24.86, 2.96, 0.28],
    [-23.53, -24.78, 1.37, 0.11],
    [-25.12, -19.23, 1.25, -0.2],
  ]) {
    for (let i = 0; i < 7; i++) {
      const radius = i === 0 ? 0.34 : 0.084 + 0.14 * next();
      const cx = x + (next() - 0.5) * 0.81,
        cz = z + (next() - 0.5) * 0.34;
      const length = height * (i === 0 ? 1 : 0.21 + 0.46 * next());
      const base = pos.length / 3,
        lean = tilt + (next() - 0.5) * 0.45;
      for (let j = 0; j < 6; j++) {
        const angle = (Math.PI * j) / 3 + tilt;
        for (const [v, r, hue] of [
          [0, 0.61, 0x54267b],
          [0.19, 1, 0x9652db],
          [0.72, 0.87, 0xcf85ff],
          [1, 0, 0xffe6ff],
        ]) {
          const c = new Color(hue).multiplyScalar(0.64 + 0.55 * (0.5 + 0.5 * Math.sin(2.15 * j + i)));
          pos.push(
            cx + length * lean * v + radius * r * Math.cos(angle),
            0.33 + length * v,
            cz + radius * r * Math.sin(angle),
          );
          rgb.push(...c.toArray());
        }
      }
      for (let j = 0; j < 6; j++)
        for (let v = 0; v < 3; v++) {
          const a = base + 4 * j + v,
            b = base + 4 * ((j + 1) % 6) + v;
          idx.push(a, a + 1, b);
          if (v < 2) idx.push(b, a + 1, b + 1);
        }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new Float32BufferAttribute(rgb, 3));
  geo.setIndex(idx);
  const mesh = new Mesh(geo, new MeshBasicMaterial({ vertexColors: true }));
  mesh.name = "Amethystsaum";
  return mesh;
}
