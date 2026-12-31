import { reach } from "../valley.js";

// In the valley coordinate frame, on the western shore and existing footpath.
export const perch = { x: -4.25, z: 17.44 };
export const cairns = [
  { x: -14.8, z: 25.85 },
  { x: -23.55, z: 14.45 },
];
export const stops = [perch, perch, ...cairns];
const solutions = [1, 0, 0, 1];
export function incorrect(step, answer) {
  return answer !== solutions[step];
}
export function lakeStatus(game, p) {
  const step = game.lakeStep ?? 0,
    target = stops[step];
  const near = !!target && Math.hypot(p.x - target.x, p.z - target.z) <= reach;
  return { lake: [step, near, game.lakeStart ?? -1] };
}
export function answerLake(game, p, m, keys) {
  const [step, near] = lakeStatus(game, p).lake;
  if (
    !near ||
    m.step !== step ||
    incorrect(step, m.answer) ||
    !keys(m, ["type", "version", "generation", "seq", "op", "step", "answer"])
  )
    return false;
  if (step === 1) game.lakeStart = game.tick;
  game.lakeStep = step + 1;
  return true;
}
export function validLake(m) {
  const v = m?.lake;
  return (
    Array.isArray(v) &&
    v.length === 3 &&
    Number.isInteger(v[0]) &&
    v[0] >= 0 &&
    v[0] <= stops.length &&
    typeof v[1] === "boolean" &&
    Number.isSafeInteger(v[2]) &&
    (v[0] < 2 ? v[2] === -1 : v[2] >= 0 && v[2] <= m.tick)
  );
}
