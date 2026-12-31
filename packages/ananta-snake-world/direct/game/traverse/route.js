// Fixed world coordinates shared by the solver, prop builder and route guide.
// A human-only link. None of the three Detour patrols can consume this edge.
export const route = Object.freeze({
  x: 5.8,
  front: -24.2,
  back: -26,
  halfWidth: 1.75,
  top: 4.65,
  step: 0.39,
  firstGrip: 1.13,
  reach: 0.82,
  approach: 18,
  maxTicks: 86,
});
export const modes = ["walk", "wade", "swim", "climb", "crest", "fall", "land"];
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
export function beach(x, z, radius, old) {
  // A gently sloping submerged shelf on the eastern side of the existing
  // ellipse. Keep the land, west shore, stage and bridge footprint intact.
  if (x <= 2.46 || radius >= 1) return old;
  const blend = clamp((x - 2.46) / 1.12, 0, 1);
  return old + (clamp((radius - 0.57) / 0.43, 0, 1) - old) * blend;
}
export function motions(game) {
  return [...game.players.values()].map((p) => [
    p.id,
    modes.indexOf(p.mode ?? "walk"),
    p.canGrip ? 1 : 0,
    p.phase ?? 0,
  ]);
}
export function decodeMotion(list, p) {
  const row = list?.find((v) => v[0] === p.id);
  if (!row) return { ...p, mode: "walk", canGrip: false, phase: 0 };
  return { ...p, mode: modes[row[1]], canGrip: Boolean(row[2]), phase: row[3] };
}
export function validMotions(list, players) {
  return (
    Array.isArray(list) &&
    list.length === players.length &&
    list.every(
      (v, i) =>
        Array.isArray(v) &&
        v.length === 4 &&
        v.every(Number.isSafeInteger) &&
        players[i][0] === v[0] &&
        v[1] >= 0 &&
        v[1] < modes.length &&
        (v[2] === 0 || v[2] === 1) &&
        v[3] >= 0 &&
        v[3] < 4096,
    )
  );
}
export function blendPhases(a, b, f) {
  return b.map((row) => {
    const last = a.find((v) => v[0] === row[0])?.[3] ?? row[3];
    return [...row.slice(0, 3), (last + ((row[3] - last + 4096) % 4096) * f) % 4096];
  });
}
