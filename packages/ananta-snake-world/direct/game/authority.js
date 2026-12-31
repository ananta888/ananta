import { equip } from "./crag/pick.js";
import { mounted, command } from "./eagle/flight.js";
import { answerLake, lakeStatus } from "./lake/quests.js";
import { ready } from "./rigid.js";
import { worldAuthority as previous } from "../authority.js";
import { createValley, spawn, steer, tick, use, withinReach, project, retire } from "./physics.js";

const exact = (object, keys) =>
  Object.keys(object).length === keys.length && keys.every((k) => Object.hasOwn(object, k));
const keys = ["type", "version", "generation", "seq", "op"];
const number = (n, bound) => Number.isFinite(n) && Math.abs(n) <= bound;
const schedule = (fn) => {
  const id = setInterval(fn, 50);
  id.unref();
  return () => clearInterval(id);
};

// The v1 endpoint is retained for old cached pages. No room ID or player ID is accepted in a v2 intent.
export function worldAuthority(ports) {
  const legacy = previous(ports),
    rooms = new Map(),
    limits = new WeakMap();
  const { members, send, authorize, now = Date.now, clock = schedule } = ports;
  function authorized(p, r) {
    if (
      !r ||
      r.expires <= now() ||
      p.machine ||
      p.mode !== "room" ||
      !p.authenticated ||
      p.socket.readyState !== 1 ||
      !members(p.roomId).includes(p)
    )
      return false;
    try {
      authorize(p);
      return true;
    } catch {
      return false;
    }
  }
  function remove(r, p) {
    const player = r.active.get(p);
    if (!player) return;
    r.active.delete(p);
    retire(r.game, player.id);
    if (!r.active.size) {
      r.cancel?.();
      r.cancel = null;
    }
  }
  function snapshot(r, p, state) {
    if (p.socket.bufferedAmount > 0) return;
    const player = r.active.get(p);
    send(
      p.socket,
      {
        type: "valley-state",
        valleyVersion: 5,
        epoch: r.epoch,
        self: player.id,
        canUse: withinReach(r.game, player),
        ...lakeStatus(r.game, player),
        ...state,
      },
      2048,
    );
  }
  function advance(r) {
    for (const p of r.active.keys()) if (!authorized(p, r)) remove(r, p);
    if (!r.active.size) return;
    tick(r.game);
    if (r.game.tick % 2 === 0) {
      const state = project(r.game);
      for (const p of r.active.keys()) snapshot(r, p, state);
    }
  }
  function topology(id, t) {
    legacy.topology(id, t);
    const r = rooms.get(id) ?? { game: createValley(), active: new Map(), resume: new WeakMap() };
    if (!t || r.epoch !== t.membershipEpoch || r.expires <= now()) {
      // Preserve position only for the same live peer. Never transfer inputs, slots or permissions.
      r.resume = new WeakMap();
      for (const [p, player] of r.active) {
        if (t && authorized(p, r) && !mounted(r.game, player))
          r.resume.set(p, { x: player.x, y: player.y, z: player.z, yaw: player.yaw });
        remove(r, p);
      }
    }
    if (!t) {
      rooms.delete(id);
      return;
    }
    r.epoch = t.membershipEpoch;
    r.expires = t.leaseExpiresAt;
    rooms.set(id, r);
  }
  function receive(p, raw) {
    if (raw.length > 1024) return false;
    let m;
    try {
      m = JSON.parse(raw.toString());
    } catch {
      return false;
    }
    if (m?.type !== "valley-control") return legacy.receive(p, raw);
    const r = rooms.get(p.roomId);
    if (
      !authorized(p, r) ||
      m.version !== 5 ||
      m.generation !== r.epoch ||
      !Number.isSafeInteger(m.seq) ||
      m.seq < 1
    )
      return true;
    const bucket = limits.get(p) ?? { seq: 0, times: [] };
    if (m.seq <= bucket.seq) return true;
    bucket.seq = m.seq;
    bucket.times = bucket.times.filter((time) => now() - time < 1000);
    limits.set(p, bucket);
    if (m.op === "close" && exact(m, keys)) {
      remove(r, p);
      return true;
    }
    if (bucket.times.length >= 16) return true;
    bucket.times.push(now());
    if (m.op === "open" && exact(m, keys)) {
      if (!ready) return true;
      if (!r.active.has(p)) {
        let slot = 0;
        while (r.game.players.has(slot)) slot++;
        if (slot >= 8) return true;
        const player = spawn(r.game, slot);
        if (r.resume.has(p)) {
          Object.assign(player, r.resume.get(p));
          r.resume.delete(p);
        }
        r.active.set(p, player);
        r.cancel ??= clock(() => advance(r));
      }
      snapshot(r, p, project(r.game));
      return true;
    }
    const player = r.active.get(p);
    if (!player) return true;
    if (m.op === "ride" || m.op === "fly") {
      command(r.game, player, m, exact, keys);
      return true;
    }
    if (mounted(r.game, player)) return true;
    if (m.op === "pick" && exact(m, [...keys, "out"]) && typeof m.out === "boolean") {
      equip(player, m.out);
      return true;
    }
    if (
      m.op === "move" &&
      exact(m, [...keys, "x", "z", "yaw", "jump"]) &&
      number(m.x, 1) &&
      number(m.z, 1) &&
      number(m.yaw, 3.15) &&
      typeof m.jump === "boolean"
    ) {
      steer(r.game, player, m.x, m.z, m.yaw, m.jump);
    } else if (m.op === "lake") {
      answerLake(r.game, player, m, exact);
    } else if (m.op === "use" && exact(m, [...keys, "step"]) && Number.isInteger(m.step)) {
      use(r.game, player, m.step);
    }
    return true;
  }
  return { topology, receive };
}
