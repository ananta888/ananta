import { BufferGeometry, Float32BufferAttribute } from "three";

// Replace flat leaf sprays with drooping forks. Preserve UVs, the atlas,
// instanced pigments, wind axes and all branch attachment transforms.
function spray(k) {
  const curve = 0.092 + 0.022 * k;
  const g = new BufferGeometry();
  const pos = [],
    uv = [],
    idx = [];
  for (let j = 0; j < 3; j++) {
    const t = j * 0.5;
    for (let i = 0; i < 3; i++) {
      const s = i * 0.5;
      const lobe = Math.sin(Math.PI * s) * Math.sin(Math.PI * t);
      const x = (s - 0.5) * (0.92 + 0.19 * t) + 0.06 * Math.sin(t * 5 + k);
      const y = t - 0.5 + 0.13 * Math.cos(4 * s + k) * t;
      pos.push(x, y, curve * (1.9 * lobe - 0.65) + 0.076 * (2 * s - 1) * Math.sin(k + t * 3));
      uv.push(s, t);
      if (i && j) {
        const n = i + j * 3;
        idx.push(n - 4, n - 3, n, n - 4, n, n - 1);
      }
    }
  }
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export function crowns(scene) {
  const variants = [0, 1, 2].map(spray);
  const old = [];
  for (const mesh of scene.children) {
    if (mesh.name !== "Blätter" || !mesh.isInstancedMesh) continue;
    if (![4, 9].includes(mesh.geometry.attributes.position.count)) throw Error("Kronenansatz fehlt");
    // Keep fine bends on the two banks. A distant fork spans too few pixels.
    if (!mesh.boundingSphere) mesh.computeBoundingSphere();
    const p = mesh.boundingSphere.center;
    if (mesh.geometry.attributes.position.count === 4 && (Math.abs(p.x) > 34 || Math.abs(p.z) > 34)) continue;
    old.push([mesh, mesh.geometry]);
    mesh.geometry = variants[old.length % 3];
    mesh.computeBoundingSphere();
  }
  return () => {
    for (const [m, g] of old) {
      m.geometry = g;
      m.computeBoundingSphere();
    }
    for (const g of variants) g.dispose();
  };
}
