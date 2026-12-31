import assert from "node:assert/strict";
import { readBird, validBird } from "../direct/game/eagle/route.js";
import { route, decodeMotion } from "../direct/game/traverse/route.js";
import { readFile } from "node:fs/promises";
import { hash, pins } from "../scripts/pins.js";
const file = new URL("../dist/snake-world-authority-" + pins.authority.slice(0, 20) + ".js", import.meta.url);
assert.equal(hash(await readFile(file)), pins.authority);
const { worldAuthority } = await import(file);
function decode(list) {
  return list.map(([id, x, y, z, yaw]) => ({ id, x: x / 100, y: y / 100, z: z / 100, yaw: yaw / 100 }));
}
export function unpack(m) {
  return {
    ...m,
    players: decode(m.players),
    guides: decode(m.guides),
    rotation: m.rotation / 100,
    orb: m.orb.map((v) => v / 100),
    spin: m.spin.map((v) => v / 100),
  };
}
export function room() {
  const guests = [0, 1].map(() => ({
    socket: { readyState: 1, bufferedAmount: 0 },
    mode: "room",
    roomId: "a",
    authenticated: true,
    seq: 0,
  }));
  const history = [],
    witness = [];
  let advance,
    now = 0,
    bytes = 0;
  const host = worldAuthority({
    now: () => now,
    members: (id) => (id === "a" ? guests : []),
    authorize: (g) => assert.ok(guests.includes(g)),
    send: (socket, m, max) => {
      const s = JSON.stringify(m);
      bytes = Math.max(bytes, Buffer.byteLength(s));
      assert.ok(bytes <= max);
      assert.ok(validBird(m.eagle, m.players), JSON.stringify(m.eagle));
      socket.frame = JSON.parse(s);
    },
    clock: (cb) => {
      advance = cb;
      return () => (advance = null);
    },
  });
  const renew = (epoch) => host.topology("a", { membershipEpoch: epoch, leaseExpiresAt: now + 120000 });
  renew(1);
  const send = (op, fields = {}, i = 0) => {
    const g = guests[i];
    host.receive(
      g,
      JSON.stringify({ type: "valley-control", version: 5, generation: 1, op, seq: ++g.seq, ...fields }),
    );
  };
  const self = (i = 0) => {
    const m = unpack(guests[i].socket.frame);
    return decodeMotion(
      m.motions,
      m.players.find((p) => p.id === m.self),
    );
  };
  function step(count = 1) {
    ticks(2 * count);
  }
  // Input and physics run at 20 Hz. Both peers receive one snapshot per two ticks.
  function ticks(count) {
    while (count-- > 0) {
      now += 50;
      advance?.();
      if (now % 100 !== 0) continue;
      const [first, other] = guests.map((g) => g.socket.frame);
      if (first.tick === other.tick && first.players.length === 2) {
        assert.notEqual(first.self, other.self);
        for (const key of [
          "gear",
          "eagle",
          "fauna",
          "lake",
          "players",
          "guides",
          "motions",
          "progress",
          "lift",
          "tick",
          "epoch",
        ])
          assert.deepEqual(first[key], other[key]);
        history.push(first);
        witness.push(other);
      }
    }
  }
  const bird = (i = 0) => readBird(guests[i].socket.frame.eagle);
  const ride = (action, i) => send("ride", { action }, i);
  function walk(x, z, count, jump = false, i = 0) {
    for (let j = 0; j < count; j++) {
      const p = self(i),
        dx = x - p.x,
        dz = z - p.z,
        k = Math.max(1, Math.hypot(dx, dz));
      send("move", { x: dx / k, z: dz / k, yaw: 0, jump: jump && j === 0 }, i);
      step();
    }
  }
  function fly(n, turn = 0, power = 0, rise = 0, i = 0) {
    for (let j = 0; j < n; j++) {
      send("fly", { turn, power, rise }, i);
      step();
    }
  }
  const wait = (mode, n = 120, i = 0) => {
    while (n-- > 0 && bird(i).mode !== mode) step();
    assert.equal(bird(i).mode, mode, JSON.stringify(bird(i)));
  };
  send("open");
  send("open", {}, 1);
  return {
    history,
    witness,
    guests,
    ride,
    fly,
    bird,
    send,
    walk,
    step,
    ticks,
    wait,
    self,
    renew,
    get bytes() {
      return bytes;
    },
  };
}
export function stick(r, x, z, steps = 1, yaw = 0, id = 0) {
  for (let n = 0; n < steps; n++) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    r.send("move", { x: c * x - s * z, z: s * x + c * z, yaw, jump: false }, id);
    r.step();
  }
}
export function reach(r = room()) {
  r.step(9);
  r.walk(-1.3, 22, 9);
  r.send("use", { step: 0 });
  r.walk(0.35, 21.5, 8);
  r.send("use", { step: 1 });
  r.walk(route.x, 20.45, 22);
  r.walk(route.x, -23.85, 114);
  assert.ok(r.self().canGrip);
  r.send("pick", { out: true });
  r.step(7);
  r.send("move", { x: 0, z: 0, yaw: 0, jump: true });
  r.step(3);
  assert.equal(r.self().mode, "climb");
  stick(r, 0, -1, 32);
  stick(r, 0, 0, 6);
  assert.equal(r.self().y, route.top);
  return r;
}
export function takeoff(r = reach()) {
  r.ride("mount");
  r.wait("seated", 14);
  r.step(6);
  r.ride("launch");
  r.wait("flap", 40);
  return r;
}
export function flight() {
  const r = takeoff();
  r.fly(15, 0, 0.62, 1);
  r.fly(13, 0.95, 0.18, 0.76);
  r.fly(5, 0, 0, 0);
  r.fly(7, 0.94, 0, 0);
  r.fly(28, 0, 0.45, 0.26);
  r.fly(13, 0, 0, -0.55);
  r.fly(19, 0.85, 0, 0);
  r.ride("land");
  r.wait("seated", 165);
  r.step(7);
  r.ride("exit");
  r.wait("perch", 20);
  r.walk(5.15, -24.86, 8);
  r.step(6);
  return r;
}
