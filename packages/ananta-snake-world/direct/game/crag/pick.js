import { route, clamp } from "../traverse/route.js";

// Equipment belongs to the admitted player, never to the browser or a slot cache.
export const drawTicks = 12;
export const liftSpeed = 8.95;
export function equip(p, out) {
  if (p.flight || p.climbing || p.mode !== "walk" || p.turnPick || p.jump) return;
  if (out === ((p.pick ?? 0) === drawTicks)) return;
  p.turnPick = out ? 1 : -1;
  p.refused = 0;
}
export function equipment(game) {
  return Array.from(game.players.values(), (p) => [
    p.id,
    p.pick ?? 0,
    p.turnPick ?? 0,
    Number(!!p.down),
    Number(game.tick < p.refused),
  ]);
}
export function validEquipment(list, players) {
  return (
    Array.isArray(list) &&
    list.length === players.length &&
    list.every((row, i) => {
      if (!Array.isArray(row) || row.length !== 5 || !row.every(Number.isSafeInteger)) return false;
      const [id, level, dir, down, refused] = row;
      return (
        players[i][0] === id &&
        level >= 0 &&
        level <= drawTicks &&
        Math.abs(dir) <= 1 &&
        (dir !== 0 || !level || level === drawTicks) &&
        (dir !== 1 || level < drawTicks) &&
        (dir !== -1 || level > 0) &&
        (down === 0 || (down === 1 && level === drawTicks && !dir)) &&
        (refused === 0 || refused === 1)
      );
    })
  );
}
export function resetPick(p) {
  p.pick = p.turnPick = p.down = p.refused = 0;
}
export function advancePick(p) {
  if (p.mode === "swim" || p.mode === "wade") return resetPick(p);
  if (!p.turnPick) return;
  p.pick = (p.pick ?? 0) + p.turnPick;
  if (p.pick === drawTicks || !p.pick) p.turnPick = 0;
}
export function ready(p) {
  return p.pick === drawTicks && !p.turnPick;
}
export function lower(game, p, body) {
  if (!p.down) return false;
  const gap = p.z - route.front;
  if (!p.flight || p.y < 0.83) {
    p.climbing = p.down = 0;
    p.release = game.tick + 4;
    body.setLinvel({ x: 0, y: Math.min(0, body.linvel().y), z: 1.55 }, true);
  } else {
    p.yaw = 0;
    body.setLinvel(
      {
        x: clamp((route.x - p.x) * 6, -1.45, 1.45),
        y: -1.97,
        z: clamp((0.386 - gap) * 8, -1.8, 0.85),
      },
      true,
    );
  }
  return true;
}

// Close the gap under capsule collision before loading the alternating holds.
export function pullSpeed(p, gap) {
  if (gap > 0.47 || Math.abs(p.x - route.x) > 0.17) return 0.51;
  return 2.02 - 0.34 * Math.cos((2 * Math.PI * (p.y - route.firstGrip)) / route.step);
}
