import { roam, wildlife } from "./stride/wildlife.js";
import { releaseSeat, recover, snapshot } from "./eagle/flight.js";
import { motions } from "./traverse/route.js";
import { dynamics, origin } from "./rigid.js";
import { greetings, destination, reach, terrain } from "./valley.js";
export const dt = 0.05;
import navigation from "./nav/paths.json" with { type: "json" };
export function createValley() {
  return {
    tick: 0,
    lift: 0,
    rotation: 0,
    orb: [...origin],
    spin: [0, 0, 0, 1],
    progress: 0,
    players: new Map(),
    guides: navigation.paths.map((_, i) => {
      const [x, z] = greetings[i];
      return { x, z, yaw: 0, y: terrain(x, z), leaving: true, next: 0, id: i };
    }),
  };
}
export function spawn(game, id) {
  const x = (id % 4) * 0.85,
    z = 23 + Math.floor(id / 4) * 1.2;
  const player = {
    id,
    x,
    z,
    y: terrain(x, z),
    vy: 0,
    dx: 0,
    dz: 0,
    yaw: 0,
    flight: false,
    until: 0,
    jump: false,
  };
  game.players.set(id, player);
  return player;
}
export { destination, reach } from "./valley.js";
export function withinReach(game, player) {
  const goal = destination(game);
  return !!goal && Math.hypot(player.x - goal.x, player.z - goal.z) <= reach;
}
export function use(game, p, expected) {
  // A previous snapshot can never authorize a later interaction.
  if (expected !== game.progress || !withinReach(game, p)) return false;
  game.progress++;
  return true;
}
export function steer(game, p, dx, dz, yaw, jump) {
  const scale = 1 / Math.max(1, Math.hypot(dx, dz));
  if (!dx && !dz) p.neutral = false;
  p.dx = dx * scale;
  p.dz = dz * scale;
  p.controlYaw = yaw;
  if (!p.climbing) p.yaw = yaw;
  p.until = game.tick + 7;
  if (jump && (!p.flight || p.climbing || p.mode === "swim")) p.jump = true;
}
export function retire(game, id) {
  releaseSeat(game, game.players.get(id));
  game.sim?.remove(id);
  game.players.delete(id);
  if (!game.players.size && game.sim) {
    game.sim.dispose();
    game.sim = null;
  }
}
export function tick(game) {
  game.tick++;
  recover(game);
  if (game.players.size) {
    game.sim ??= dynamics(game);
    game.sim.step();
  }
  roam(game);
}
const cm = (n) => Math.round(n * 100);
const pose = (p) => [p.id, cm(p.x), cm(p.y), cm(p.z), cm(p.yaw ?? 0)];
import { equipment } from "./crag/pick.js";
export function project(game) {
  return {
    tick: game.tick,
    lift: game.lift,
    orb: game.orb.map(cm),
    spin: game.spin.map(cm),
    rotation: cm(game.rotation),
    progress: game.progress,
    players: Array.from(game.players.values(), pose),
    gear: equipment(game),
    motions: motions(game),
    eagle: snapshot(game),
    fauna: wildlife(game),
    guides: game.guides.map(pose),
  };
}
