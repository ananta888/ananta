// CSS pixels, in the canvas's local coordinate system. The first three rows
// belong to the controls. Keep the 3D timber edge out of that band as well.
export const band = Object.freeze({ inset: 6, row: 44, gap: 4, padding: 10 });
export const topEdge = band.inset + 3 * band.row + 2 * band.gap + band.padding;
export function boardCenter(y, width, w, h, focal) {
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
  if (w > 960 || h < 500) return clamp(y, Math.min(h * 0.4, 112 + width * 0.28), h * 0.6);
  // Frame, brass and front surfaces have different distances to the eye.
  // Reserve the near plane's perspective enlargement, not just half the width.
  const scale = width / 2.62;
  const near = 1 - (0.164 * scale) / focal;
  const half = 0.695 * scale + Math.max(0, h / 2 - topEdge) * (1 - near);
  const lo = topEdge + half;
  return clamp(y, lo, Math.max(lo, Math.min(h * 0.6, h - 206 - half)));
}
