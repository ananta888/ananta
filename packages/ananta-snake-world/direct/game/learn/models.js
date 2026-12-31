// SI internally. UI conversions belong at the input boundary.
export function bounded(value, min, max) {
  if (!Number.isFinite(value) || value < min || value > max)
    throw new RangeError("Messbereich überschritten");
  return value;
}
export function profile(points) {
  let s = 0;
  return points.map(({ x, z, wet, floor }, i) => {
    if (![x, z, wet, floor].every(Number.isFinite) || floor >= wet)
      throw new RangeError("Keine eindeutige Wassertiefe");
    if (i) {
      const ds = Math.hypot(x - points[i - 1].x, z - points[i - 1].z);
      if (ds < 1e-6) throw new RangeError("Zwei verschiedene Orte wählen");
      s += ds;
    }
    return { x, z, wet, floor, s };
  });
}
export function slope(a, b, key = "wet") {
  const ds = Math.abs(b.s - a.s);
  if (!Number.isFinite(ds) || ds < 1e-6 || !["wet", "floor"].includes(key))
    throw new RangeError("Messpunkte prüfen");
  const dh = b[key] - a[key],
    m = dh / ds;
  if (!Number.isFinite(m)) throw new RangeError("Höhe fehlt");
  return { ds, dh, m, percent: m * 100, degrees: (Math.atan(m) * 180) / Math.PI };
}
export function channel({ q, a, b }) {
  bounded(q, 0, 0.03);
  bounded(a, 0.01, 0.04);
  bounded(b, 0.01, 0.04);
  const u = q / a,
    v = q / b,
    dp = 500 * (u * u - v * v),
    p = 10000 + dp;
  return { u, v, dp, p, head1: 10000 / 9810, head2: p / 9810, energy: (10000 + 500 * u * u) / 9810 };
}
// Basin 2 widens linearly from 160 to 240 m² over the 2 m range.
export const area = (h, wide) => (wide ? 160 + 40 * h : 200);
export const volume = (h, wide) => (wide ? 160 * h + 20 * h * h : 200 * h);
export const height = (v, wide) => (wide ? (2 * v) / (160 + Math.sqrt(25600 + 80 * v)) : v / 200);
export function basin(h = 1, wide = false) {
  bounded(h, 0, 2);
  const start = volume(h, wide);
  return { start, h, wide, V: start, t: 0, added: 0, taken: 0, spill: 0, short: 0, rain: 0, evap: 0 };
}
export function fill(state, params, dt = 1) {
  const { input, output, rain, evap } = params;
  bounded(dt, 0, 1);
  bounded(input, 0, 4);
  bounded(output, 0, 4);
  bounded(rain, 0, 180);
  bounded(evap, 0, 18);
  const { wide, V, h } = state,
    surface = area(h, wide);
  const rainV = (rain * dt * surface) / 3600000,
    requestE = (evap * dt * surface) / 3600000;
  const added = input * dt + rainV,
    demand = output * dt + requestE;
  const taken = Math.min(V + added, demand),
    available = V + added - taken;
  const spill = Math.max(0, available - volume(2, wide)),
    after = available - spill;
  return {
    ...state,
    h: height(after, wide),
    V: after,
    t: state.t + dt,
    added: state.added + added,
    taken: state.taken + taken,
    spill: state.spill + spill,
    short: state.short + demand - taken,
    rain: state.rain + rainV,
    evap: state.evap + (demand > 0 ? (requestE * taken) / demand : 0),
  };
}
