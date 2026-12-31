import { random } from "../valley.js";

export const gravity = 9.81;
function finite(value, low, high) {
  if (!Number.isFinite(value) || value < low || value > high)
    throw new RangeError("Außerhalb des Modellbereichs");
  return value;
}
export function fall(height, mass, time) {
  finite(height, 0, 5);
  finite(mass, 0.1, 10);
  const duration = Math.sqrt((2 * height) / gravity);
  const t = Math.min(duration, finite(time, 0, 60));
  const s = t === duration ? height : 0.5 * gravity * t * t;
  const v = t * gravity;
  return {
    duration,
    t,
    s,
    v,
    potential: mass * gravity * (height - s),
    kinetic: (mass * v * v) / 2,
    landed: t === duration,
  };
}
export function eulerDistance(duration, hz) {
  finite(duration, 0, 2);
  if (![30, 60].includes(hz)) throw new RangeError("Schrittweite");
  let s = 0,
    v = 0;
  for (let i = 0; i < Math.ceil(duration * hz); i++) {
    const dt = Math.min(1 / hz, duration - i / hz);
    s += dt * v;
    v += dt * gravity;
  }
  return s;
}
export function rainfall(seed, n) {
  if (![10, 100, 1000].includes(n) || !Number.isSafeInteger(seed) || seed < 1 || seed > 0xffffffff)
    throw new RangeError("Regenserie");
  // Spread adjacent series across the generator period before the first drop.
  const draw = random(Math.imul(seed, 0x9e3779b1) >>> 0);
  return Array.from({ length: n }, () => draw());
}
export function countRain(samples, p, k) {
  finite(p, 0, 1);
  if (!Number.isInteger(k) || k < 0 || k > samples.length) throw new RangeError("Anzahl");
  let hits = 0;
  for (let i = 0; i < k; i++) if (samples[i] < p) hits++;
  const n = samples.length;
  return { hits, runoff: k - hits, expected: n * p, sd: Math.sqrt(n * p * (1 - p)) };
}
// Natural frequencies in a reference population. A copy shares its evidence.
export function stoneTest(prior, results = [], sensitivity = 0.8, falsePositive = 0.2) {
  let ore = 1000 * finite(prior, 0, 1),
    empty = 1000 - ore;
  finite(sensitivity, 0, 1);
  finite(falsePositive, 0, 1);
  if (results.length > 2) throw new RangeError("Zwei Proben");
  const history = [];
  for (const test of results) {
    if (test === "copy" && history.length) continue;
    if (test !== "+" && test !== "-") throw new RangeError("Unbekannte Probe");
    ore *= test === "+" ? sensitivity : 1 - sensitivity;
    empty *= test === "+" ? falsePositive : 1 - falsePositive;
    if (ore + empty === 0) throw new RangeError("Keine passenden Steine");
    history.push({ ore, empty });
  }
  return {
    ore: Math.round(ore * 1e9) / 1e9,
    total: Math.round((ore + empty) * 1e9) / 1e9,
    posterior: ore / (ore + empty),
    history,
  };
}
