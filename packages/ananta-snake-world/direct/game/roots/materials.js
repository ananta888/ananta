import * as T from "three";
import { texture } from "../art/surfaces.js";
import { random } from "../valley.js";

// Periodic, elongated growth channels and lenticels for the fig. The bed
// uses the same tiling primitive at different scales for grit and alluvium.
const size = 256;
function layer(next, w, h) {
  const cells = Float32Array.from({ length: w * h }, next);
  return (u, v) => {
    const x = u * w,
      y = v * h,
      ix = Math.floor(x),
      iy = Math.floor(y);
    const a = ix & (w - 1),
      b = (ix + 1) & (w - 1),
      c = (iy & (h - 1)) * w,
      d = ((iy + 1) & (h - 1)) * w;
    const f = x - ix,
      g = y - iy,
      s = f * f * (3 - 2 * f),
      t = g * g * (3 - 2 * g);
    return (
      (1 - t) * (cells[a + c] + s * (cells[b + c] - cells[a + c])) +
      t * (cells[a + d] + s * (cells[b + d] - cells[a + d]))
    );
  };
}

function bark(next) {
  const drift = layer(next, 8, 4),
    grain = layer(next, 64, 8),
    broken = layer(next, 16, 32);
  return (u, v, noise) => {
    const bend = drift(u, v) - 0.5,
      cut = broken(u, v);
    const x = u + 0.057 * bend + 0.006 * (cut - 0.5);
    const g = grain(x, v);
    const angle = 119.38052 * x + 2.7 * g;
    const ridge = 0.5 + 0.5 * Math.cos(angle);
    const furrow = Math.max(0, 1 - 7 * ridge) * (0.38 + 0.55 * cut);
    const crack = Math.max(0, 1 - 38 * Math.abs(cut - 0.47)) * Math.max(0, 0.71 - g);
    return 0.44 + 0.23 * ridge + 0.27 * g + 0.13 * bend + 0.13 * noise - 0.45 * furrow - 0.39 * crack;
  };
}
function soil(next) {
  const beds = layer(next, 8, 8),
    gravel = layer(next, 64, 64),
    grit = layer(next, 128, 128);
  return (u, v, noise) => {
    const pocket = beds(u, v),
      rock = gravel(u + 0.017 * pocket, v);
    const silt = grit(u, v);
    const rim = Math.max(0, 1 - 13 * Math.abs(rock - 0.67));
    return (
      0.29 +
      0.37 * pocket +
      0.24 * rock +
      0.23 * silt +
      0.17 * noise -
      0.155 * rim +
      0.16 * T.MathUtils.smoothstep(rock, 0.68, 0.78)
    );
  };
}

// The compact path samples colour only. Bake a grazing highlight into that
// map, leaving the full path a separate scalar bump field with real shadows.
export function finish(kind) {
  const wood = kind === "bark",
    next = random(wood ? 1537 : 2953);
  const fn = wood ? bark(next) : soil(next);
  const n = size * size,
    h = new Float32Array(n);
  const color = new Uint8Array(4 * n),
    depth = new Uint8Array(4 * n);
  for (let i = 0; i < n; i++) h[i] = fn((i % size) / size, (i >>> 8) / size, next() - 0.5);
  const byte = (v) => Math.min(255, Math.max(0, Math.round(v * 255)));
  for (let i = 0; i < n; i++) {
    const l = h[(i & ~255) | ((i - 1) & 255)],
      b = h[(i - size) & (n - 1)];
    const light = h[i] + 0.37 * (h[i] - l) + 0.22 * (h[i] - b);
    const tint = h[i] - 0.68;
    color[4 * i] = byte(light + 0.12 * tint);
    color[4 * i + 1] = byte(light - 0.025 * tint);
    color[4 * i + 2] = byte(light - 0.24 * tint);
    depth[4 * i] = depth[4 * i + 1] = depth[4 * i + 2] = byte(h[i]);
    color[4 * i + 3] = depth[4 * i + 3] = 255;
  }
  const map = texture(color, size),
    bumpMap = texture(depth, size);
  if (!wood) for (const t of [map, bumpMap]) t.repeat.set(43, 43);
  const material = new T.MeshStandardMaterial({
    map,
    bumpMap,
    vertexColors: true,
    bumpScale: wood ? 0.043 : 0.028,
    roughness: wood ? 0.82 : 0.94,
    side: wood ? T.DoubleSide : T.FrontSide,
  });
  return material;
}

export function release(material) {
  material.map.dispose();
  material.bumpMap.dispose();
  material.dispose();
}
