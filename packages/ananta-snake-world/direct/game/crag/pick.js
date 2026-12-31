// Equipment belongs to the admitted player, never to the browser or a slot cache.
export const drawTicks = 12;
export const liftSpeed = 8.95;
export function equip(p, out) {
  if (p.turnPick || p.jump) return;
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
  if (!p.turnPick) return;
  p.pick = (p.pick ?? 0) + p.turnPick;
  if (p.pick === drawTicks || !p.pick) p.turnPick = 0;
}
export function ready(p) {
  return p.pick === drawTicks && !p.turnPick;
}
