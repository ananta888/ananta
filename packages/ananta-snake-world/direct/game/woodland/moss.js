import * as T from "three";
import { relief } from "../biome.js";

// Pick the actual bank boulders by shared geometry. The separate climbing
// ledges also have the name Fels and must keep their original shading.
export function moss(scene) {
  const seed = scene.getObjectByName("Moos").geometry;
  const stone = seed.clone(),
    { position: p, normal: n } = stone.attributes;
  const surface = new T.Vector3(),
    radial = new T.Vector3(),
    pigment = [];
  for (let i = 0; i < p.count; i++) {
    radial.fromBufferAttribute(p, i).normalize();
    surface.fromBufferAttribute(n, i).lerp(radial, 0.67).normalize();
    n.setXYZ(i, surface.x, surface.y, surface.z);
    const light = 0.71 + 0.27 * radial.y + 0.29 * relief(32 * radial.x + 11 * radial.y, 38 * radial.z);
    pigment.push(light * 0.92, light, light * 1.04);
  }
  stone.setAttribute("color", new T.Float32BufferAttribute(pigment, 3));
  const plants = new T.MeshLambertMaterial({
    vertexColors: true,
    map: scene.getObjectByName("Abendhimmel").material.uniforms.cloud.value,
  });
  const old = [];
  for (const node of scene.children) {
    if (node.geometry !== seed || !node.isInstancedMesh) continue;
    old.push([node, node.material]);
    node.geometry = stone;
    if (["Moos", "Bewuchs"].includes(node.name)) node.material = plants;
  }
  return () => {
    for (const [mesh, mat] of old) {
      mesh.geometry = seed;
      mesh.material = mat;
    }
    stone.dispose();
    plants.dispose();
  };
}
