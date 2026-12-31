// Coordinates in the local upright plane. Angle is the independent variable,
// the angular velocity is per second, never the bird's heading or bank.
function bounded(n, min, max) {
  if (!Number.isFinite(n) || n < min || n > max) throw new RangeError("Außerhalb des Modellbereichs");
  return n;
}
export function rotation(degrees, speed = 0) {
  const t = (bounded(degrees, -360, 360) * Math.PI) / 180;
  const w = (bounded(speed, -90, 90) * Math.PI) / 180;
  const x = Math.cos(t),
    y = Math.sin(t);
  return { t, x, y, dx: -w * y, dy: w * x, growth: Math.exp(t) };
}
export const layers = ["Kies", "Sand", "Ton", "Asche"];
export const structures = ["Ungestört", "Faltung", "Verwerfung", "Schichtlücke"];
// Two outcrops separated by a valley. Height is in local model metres.
// A missing band has zero thickness and cannot be selected on that wall.
export function section(mode, x) {
  bounded(x, -1, 1);
  if (!Number.isInteger(mode) || !structures[mode]) throw new RangeError("Struktur");
  const offset = mode === 1 ? 0.21 * Math.cos(x * 4.4) : mode === 2 && x > 0 ? 0.38 : 0;
  let y = offset;
  return layers.map((name, id) => {
    const base = y;
    const thickness = mode === 3 && id === 2 ? 0.32 * Math.max(0, -x) : [0.34, 0.28, 0.32, 0.22][id];
    y += thickness;
    return { name, id, base, top: y, thickness };
  });
}
export function clock(halves) {
  return 2 ** -bounded(halves, 0, 8);
}
export const soils = ["Lockersand", "Fels", "Wurzeln"];
// Illustrative rates per model year. Each tray starts with 100 kg
// erodible mass outside the bend. Inner-bank deposition is a terminal sink.
// No feedback into shared terrain, no unstated inflow or negative erosion.
export function erosion({ rain, slope, resistance, years }, dt = 1) {
  const force = ((bounded(rain, 0, 100) / 100) * bounded(slope, 0, 20)) / 20;
  const k = (force * 0.012) / bounded(resistance, 0.5, 2);
  if (!Number.isInteger(years) || ![1, 0.5].includes(dt)) throw new RangeError("Zeitschritt");
  const steps = bounded(years, 0, 1000) / dt;
  return [1, 0.14, 0.38].map((factor, id) => {
    let bank = 100,
      load = 0,
      deposit = 0,
      out = 0;
    for (let i = 0; i < steps; i++) {
      const loss = k * factor * bank * dt;
      const settle = 0.07 * load * dt;
      const exportMass = (0.015 + 0.12 * force) * load * dt;
      bank -= loss;
      load += loss - settle - exportMass;
      deposit += settle;
      out += exportMass;
    }
    return { name: soils[id], bank, loss: 100 - bank, load, deposit, out };
  });
}
