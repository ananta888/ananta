const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
// A shallow shelf along Kurma's path. Heightfield and the rendered bank
// use the same function. The original climbing beach stays untouched.
export function shelf(x, z, r, old) {
  if (x > -4.65 || x < -9.4 || z < 11 || z > 19.5) return old;
  const weight = clamp(
    Math.min((-x - 4.65) / 1.12, (x + 9.4) / 1.04, (z - 11) / 1.9, (19.5 - z) / 0.9),
    0,
    1,
  );
  return old + (clamp((r - 0.6) / 0.4, 0, 1) - old) * weight;
}
