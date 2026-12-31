import * as T from "three";
import { createActor } from "../../actors.js";

// The existing trio is deformed on the CPU, not skinned. Expose a mirrored
// UV seam and one linear height channel for a tileable Material Maker export.
export function scaleRelief() {
  const size = 128,
    pixels = new Uint8Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let high = 0;
      for (let offset = 0; offset <= 1; offset++) {
        const row = Math.floor(y / 16) + offset;
        const dx = (((x + (row % 2) * 8) % 16) - 8) / 8;
        const dy = (y - row * 16) / 11;
        high = Math.max(high, 1 - dx * dx - dy * dy);
      }
      pixels[y * size + x] = Math.round(255 * high);
    }
  return new T.DataTexture(pixels, size, size, T.RedFormat);
}
export function guide(name, scene, height) {
  const actor = createActor(name, scene);
  let body;
  actor.snake.traverse((o) => {
    if (o.isMesh && o.material.vertexColors && o.geometry.attributes.position.count === 95 * 18) body = o;
  });
  if (!body) return actor;
  const uv = [];
  for (let i = 0; i < 95; i++) for (let j = 0; j < 18; j++) uv.push(Math.min(j, 18 - j) / 9, i / 94);
  body.geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  height.wrapS = height.wrapT = T.RepeatWrapping;
  height.repeat.set(1, 5);
  height.magFilter = T.LinearFilter;
  height.minFilter = T.LinearMipmapLinearFilter;
  height.generateMipmaps = true;
  height.needsUpdate = true;
  body.material.bumpMap = height;
  body.material.bumpScale = 0.032;
  body.material.roughness = 0.43;
  return actor;
}
