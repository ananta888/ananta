import { route } from "../traverse/route.js";

// The exact same vertices define the Rapier convex hull and the visible rock.
// Each slope recedes by run metres per metre climbed. The trail at x=0 stays free.
function buttress(x, z, width, depth, top, run, title) {
  const cap = 0.16,
    end = 0.2;
  const ring = (y) => {
    const a = width - cap * y,
      b = depth - end * y,
      front = z + run * y;
    return [
      [x - a, y, front],
      [x + a, y, front],
      [x + a, y, z + b],
      [x - a, y, z + b],
    ];
  };
  const corners = [...ring(-0.45), ...ring(top)];
  const faces = [
    [x, z, 0, -1, width, run, cap],
    [x + width, z + depth / 2, 1, 0, depth / 2, cap, 0],
    [x, z + depth, 0, 1, width, end, cap],
    [x - width, z + depth / 2, -1, 0, depth / 2, cap, 0],
  ].map(([x, z, nx, nz, half, slope, taper], side) => ({
    x,
    z,
    nx,
    nz,
    half,
    slope,
    taper,
    top,
    side,
    run,
    end,
    title,
  }));
  return { corners, faces, title };
}
export const rocks = [
  buttress(-3.85, 29.9, 2.1, 5.25, 4.35, 0.43, "Schieferhang"),
  buttress(3.55, 30.5, 1.98, 4.45, 4.95, 0.235, "Granitgrat"),
];
const spring = {
  x: route.x,
  z: route.front,
  nx: 0,
  nz: 1,
  slope: 0,
  taper: 0,
  top: route.top,
  half: route.halfWidth,
  side: 0,
  title: "Quellfels",
};
export const surfaces = [spring, ...rocks.flatMap((r) => r.faces)];
export const yawOf = (f) => Math.atan2(-f.nx, f.nz);
export const clearance = (f) => 0.34 * (Math.hypot(1, f.slope) - f.slope) + 0.028;
export const gap = (f, p) => (p.x - f.x) * f.nx + (p.z - f.z) * f.nz + Math.min(f.top, p.y) * f.slope;
export const lateral = (f, p) => (p.x - f.x) * f.nz - (p.z - f.z) * f.nx;
export function span(f, y) {
  if (f.side === 1 || f.side === 3) {
    const a = -f.half + f.run * y + 0.38,
      b = f.half - f.end * y - 0.38;
    return f.side === 1 ? [-b, -a] : [a, b];
  }
  const half = f.half - f.taper * y - 0.38;
  return [-half, half];
}
export function faceAt(p, attached = false) {
  return surfaces.find((f) => {
    if (p.y < 0.05 || p.y > f.top + 0.3) return false;
    const d = gap(f, p),
      x = lateral(f, p),
      [lo, hi] = span(f, p.y);
    return (
      x >= lo - 0.02 &&
      x <= hi + 0.02 &&
      d >= (attached ? -0.7 : clearance(f) - 0.115) &&
      d <= (attached ? 0.98 : clearance(f) + 0.39)
    );
  });
}

// Limit the normal component before Rapier resolves contact, otherwise a
// frictionless capsule pushed continuously into a slope gains upward speed.
export function walkingVector(p, dx, dz) {
  for (const f of surfaces) {
    if (f.slope === 0 || p.y >= f.top || p.y < 0) continue;
    const d = gap(f, p),
      normal = dx * f.nx + dz * f.nz;
    if (normal >= 0 || d < 0 || d > 0.8) continue;
    const [lo, hi] = span(f, p.y),
      x = lateral(f, p);
    if (x < lo - 0.64 || x > hi + 0.64) continue;
    const cap = Math.min(0, (clearance(f) - d) / 0.32);
    if (normal < cap) {
      dx += (cap - normal) * f.nx;
      dz += (cap - normal) * f.nz;
    }
  }
  return [dx, dz];
}

export function insideRock(x, y, z, pad = 0) {
  if (z < 29 - pad || z > 36 + pad) return false;
  return rocks.some(
    (rock) => y < rock.faces[0].top + pad && rock.faces.every((f) => gap(f, { x, y, z }) < pad),
  );
}
