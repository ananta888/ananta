import * as T from "three";
import { random } from "../../valley.js";
import { air, jet, spray } from "./light.js";
import { ripples } from "./water.js";

function droplets(scene, clock) {
  const seeds = random(20261229);
  const falls = scene.children.filter((m) => m.name === "Kaskade");
  const streams = falls
    .filter((_, i) => i % 3 === 0)
    .map((sheet) => {
      const positions = sheet.geometry.attributes.position;
      const foot = sheet.geometry.attributes.uv;
      const edge = [];
      for (let i = 0; i < positions.count; i++)
        if (foot.getY(i) < 0.001) edge.push(new T.Vector3().fromBufferAttribute(positions, i));
      return edge;
    });
  const material = new T.ShaderMaterial({
    uniforms: { time: clock },
    vertexShader: jet,
    fragmentShader: spray,
    depthWrite: false,
    transparent: true,
  });
  const mist = new T.InstancedMesh(new T.PlaneGeometry(1, 1), material, streams.length * 72);
  mist.name = "Sonnenfunken";
  mist.frustumCulled = false;
  mist.renderOrder = 4;
  // The shader consumes each column as emitter data, never as a transform.
  const attributes = new T.Matrix4();
  for (let i = 0; i < mist.count; i++) {
    const edge = streams[i % streams.length];
    const p = edge[Math.floor(seeds() * edge.length)];
    const duration = 0.52 + 0.68 * seeds();
    const a = attributes.elements;
    a[0] = 1 / duration;
    a[4] = 1.36 * (seeds() - 0.5);
    a[5] = 0.5 * 9.81 * duration * duration;
    a[6] = 0.58 + 1.5 * seeds();
    a[8] = 0.027 + 0.071 * seeds();
    a[12] = p.x;
    a[13] = p.y + 0.15;
    a[14] = p.z + 0.28;
    a[15] = seeds();
    mist.setMatrixAt(i, attributes);
  }
  scene.add(mist);
  return mist;
}
export function dawn(scene) {
  const lake = scene.getObjectByName("Spiegelsee"),
    sky = scene.getObjectByName("Abendhimmel");
  const water = ripples(lake);
  sky.material.fragmentShader = air;
  const mist = droplets(scene, lake.material.uniforms.time);
  return {
    update(low) {
      water.update(low);
      mist.visible = !low;
    },
    dispose() {
      water.dispose();
      scene.remove(mist);
      mist.dispose();
      mist.geometry.dispose();
      mist.material.dispose();
    },
  };
}
