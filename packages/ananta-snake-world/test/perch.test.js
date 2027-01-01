import assert from "node:assert/strict";
import test from "node:test";
import { room, stick, unpack, flight } from "./room.js";
import { route, decodeMotion } from "../direct/game/traverse/route.js";
import { canBoard, home, readBird, seatOffset } from "../direct/game/eagle/route.js";
import { command, bird } from "../direct/game/eagle/flight.js";
import { flightControls } from "../direct/game/eagle/controls.js";
import { lake } from "../direct/game/valley.js";

const rim = [
  [0, 24],
  [15, 26],
  [24, 14],
  [25, 0],
  [26, -15],
  [21, -22],
  [14, -22],
  [6.4, -22.54],
  [route.x, -23.78],
];

function hike(id) {
  const r = room();
  r.step(9);
  expectAction(r.guests[id].socket.frame, null);
  r.ride("mount", id);
  r.step(2);
  assert.equal(r.bird().owner, -1);
  for (const [x, z] of rim) {
    const dist = () => Math.hypot(x - r.self(id).x, z - r.self(id).z);
    for (let n = 0; n < 52 && dist() > 0.15; n++) r.walk(x, z, 1, false, id);
    assert.ok(dist() <= 0.15, JSON.stringify({ x, z, actual: r.self(id) }));
  }
  stick(r, 0, 0, 6, 0, id);
  assert.ok(r.self(id).canGrip);
  r.ride("mount", id);
  r.step(2);
  assert.equal(r.bird().owner, -1);
  r.send("pick", { out: true }, id);
  r.step(7);
  r.send("move", { x: 0, z: 0, yaw: 0.5, jump: true }, id);
  r.step(5);
  assert.equal(r.self(id).mode, "climb");
  stick(r, 0, id ? -27 / 34 : -1, 42, 0.5, id);
  stick(r, 0, 0, 7, 0.5, id);
  const p = r.self(id);
  assert.equal(p.mode, "walk");
  assert.equal(p.y, route.top);
  assert.ok(p.z <= route.front && p.z >= route.back && Math.abs(p.x - route.x) <= route.halfWidth);
  assert.ok(canBoard(p, r.bird()));
  const landings = r.history.filter((f) => f.motions[id][1] === 6 && f.players[id][3] / 100 <= route.front);
  assert.ok(landings.length > 0);
  assert.ok(landings.every((f) => f.players[id][2] === 465));
  for (const frame of r.history) {
    const [, x, , z] = frame.players.find(([slot]) => slot === id);
    assert.ok(lake(x / 100, z / 100) >= 1, "outside lake");
  }
  return r;
}

function controls(frame) {
  const elements = new Map();
  const sent = [];
  const canvas = new EventTarget();
  const root = {
    dataset: {},
    querySelector(key) {
      if (!elements.has(key)) elements.set(key, {});
      return elements.get(key);
    },
  };
  root.querySelector(".actions").append = (el) => elements.set("." + el.className, el);
  const scope = new AbortController();
  assert.ok(!("window" in globalThis) && !("document" in globalThis));
  try {
    globalThis.document = Object.assign(new EventTarget(), {
      createElement: () => Object.assign(new EventTarget(), { style: {} }),
    });
    globalThis.window = new EventTarget();
    const pilot = flightControls(
      root,
      canvas,
      {},
      (...args) => sent.push(args),
      () => {},
      scope.signal,
    );
    pilot.update(unpack(frame));
    const button = root.querySelector(".ride");
    const key = (repeat) =>
      canvas.dispatchEvent(Object.assign(new Event("keydown"), { code: "KeyF", repeat }));
    key(true);
    assert.deepEqual(sent, []);
    key(false);
    const keyboard = sent.splice(0);
    if (!button.hidden) button.onclick();
    return { hidden: button.hidden, label: button.textContent, keyboard, click: sent };
  } finally {
    scope.abort();
    delete globalThis.window;
    delete globalThis.document;
  }
}

function expectAction(frame, action, label) {
  const { hidden, label: text, keyboard, click } = controls(frame);
  assert.equal(hidden, !action);
  if (action) assert.equal(text, label);
  const intent = action ? [["ride", { action }]] : [];
  assert.deepEqual(keyboard, intent);
  assert.deepEqual(click, intent);
}

function denyInvalidMounts(r, id) {
  const g = r.guests[id];
  const deny = () => {
    r.step(2);
    assert.equal(r.bird().owner, -1);
    assert.equal(r.bird().mode, "perch");
  };
  for (const fields of [{ version: 4 }, { generation: 2 }, { seq: 1 }, { lift: 32 }, { id }]) {
    r.send("ride", { action: "mount", ...fields }, id);
    deny();
  }
  g.authenticated = false;
  r.ride("mount", id);
  g.authenticated = true;
  deny();
  r.step(10);
}

function sharedTrip(r, id) {
  const phases = [
    "perch",
    "mount",
    "seated",
    "launch",
    "flap",
    "glide",
    "approach",
    "land",
    "seated",
    "exit",
    "perch",
    "mount",
    "seated",
    "exit",
    "perch",
  ];
  let airborne = 0,
    top = 0,
    bank = 0;
  for (const f of r.witness) {
    const b = readBird(f.eagle);
    if (b.mode === phases[0]) phases.shift();
    assert.equal(b.owner, b.mode === "perch" ? -1 : id);
    if (["perch", "mount", "exit"].includes(b.mode)) continue;
    const [, x, y, z] = f.players.find(([slot]) => slot === id);
    assert.ok(Math.hypot(x / 100 - b.x, y / 100 - b.y - seatOffset, z / 100 - b.z) < 0.018);
    if (b.mode === "flap" || b.mode === "glide") {
      airborne++;
      top = Math.max(top, b.y);
      bank = Math.max(bank, Math.abs(b.bank));
    }
  }
  assert.deepEqual(phases, []);
  assert.ok(top > 19 && top <= 29 && bank > 0.37 && airborne >= 25, JSON.stringify({ top, bank, airborne }));
}

for (const id of [0, 1])
  test("Freier Horst · Spieler " + id, () => {
    const r = hike(id);
    const frame = (id ? r.witness : r.history).at(-1);
    assert.equal(frame.progress, 0);
    assert.equal(frame.lift, 0);
    expectAction(frame, "mount", "Aufsteigen");
    denyInvalidMounts(r, id);
    r.ride("mount", id);
    r.wait("seated", 14, id);
    expectAction(r.guests[id].socket.frame, "launch", "Abheben");
    expectAction(r.guests[1 - id].socket.frame, null);
    assert.equal(r.bird().owner, id);
    r.ride("mount", 1 - id);
    r.ride("exit", 1 - id);
    r.step(2);
    assert.equal(r.bird().owner, id);
    assert.equal(r.bird().mode, "seated");
    r.ride("launch", id);
    r.wait("flap", 40, id);
    r.fly(15, 0, 0.62, 1, id);
    r.fly(13, 0.95, 0.18, 0.76, id);
    r.fly(5, 0, 0, 0, id);
    assert.equal(r.bird().mode, "glide");
    assert.ok(r.bird().y > 19);
    expectAction(r.guests[id].socket.frame, "land", "Landen");
    r.ride("land", id);
    r.wait("seated", 165, id);
    r.step(7);
    r.ride("exit", id);
    r.wait("perch", 20, id);
    r.step(7);
    assert.equal(r.bird().owner, -1);
    assert.equal(r.self(id).y, route.top);
    assert.equal(r.self(id).mode, "walk");
    expectAction(r.guests[id].socket.frame, "mount", "Aufsteigen");
    r.ride("mount", id);
    r.wait("seated", 14, id);
    r.ride("exit", id);
    r.wait("perch", 20, id);
    r.step(7);
    assert.equal(r.self(id).y, route.top);
    assert.equal(r.self(id).mode, "walk");
    sharedTrip(r, id);
    assert.ok(r.history.every((f) => f.progress === 0 && f.lift === 0 && f.rotation === 0));
    assert.equal(r.history.length, r.witness.length);
    assert.equal(r.history.length * 2, r.history.at(-1).tick);
    console.log("Horst", id, frame.tick, r.history.length, r.self(id).y);
  });

test("Ohne Winde bleibt die Querung gesperrt", () => {
  const r = room();
  r.step(9);
  r.walk(0, -10, 32);
  assert.ok(r.self().z < 17 && r.self().z > 15.72);
  assert.ok(r.history.every((f) => f.progress === 0 && f.lift === 0 && f.rotation === 0));
});

test("Brückenweg mit Winde und Quest bleibt spielbar", () => {
  const r = flight();
  const beforeMount = r.history.slice(
    0,
    r.history.findIndex((f) => f.eagle[1] === 0),
  );
  const tops = beforeMount.filter((f) => f.lift === 32 && f.players[0][2] === 465);
  const mode = (f) => decodeMotion(f.motions, unpack(f).players[0]).mode;
  const edge = tops.find((f) => mode(f) === "crest" && f.players[0][3] / 100 > route.front);
  const top = tops.find((f) => mode(f) === "walk");
  assert.ok(edge && top && edge.tick < top.tick);
  expectAction(edge, null);
  expectAction(top, "mount", "Aufsteigen");
  assert.ok(r.history.some((f) => f.lift > 0 && f.lift < 32));
  assert.ok(r.history.every((f) => f.progress >= 2 || (f.lift === 0 && f.rotation === 0)));
  assert.ok(r.witness.some((f) => f.eagle[1] === 0 && f.eagle[4] > 1900));
  assert.equal(r.bird().mode, "perch");
  assert.equal(r.self().y, route.top);
  assert.equal(r.history.at(-1).progress, 2);
  assert.equal(r.history.at(-1).lift, 32);
});

function board(game, p) {
  const exact = (m, keys) => keys.length === Object.keys(m).length && keys.every((k) => Object.hasOwn(m, k));
  command(game, p, { op: "ride", action: "mount" }, exact, ["op"]);
  return bird(game).owner;
}

test("Sattel und Landeplatz bleiben exklusiv, auch während die Brücke steigt", () => {
  for (const lift of [0, 1, 31, 32]) {
    const p = { ...home, x: home.x - 1, id: 0 };
    const q = { ...home, x: home.x + 0.7, id: 1 };
    const game = {
      tick: 1,
      lift,
      players: new Map([
        [0, p],
        [1, q],
      ]),
    };
    assert.ok(canBoard(p, bird(game)));
    assert.equal(board(game, p), null);
    q.x = home.x - 0.92;
    q.z = home.z - 0.88;
    assert.ok(canBoard(q, bird(game)));
    assert.equal(board(game, p), p);
    assert.equal(board(game, q), p);
    assert.equal(game.lift, lift);
  }
});

test("Kein Einstieg aus der Luft, vom Griff, unterhalb der Kante oder außerhalb des Radius", () => {
  for (const change of [
    { flight: true },
    { climbing: {} },
    { y: home.y - 0.06 },
    { y: home.y + 0.06 },
    { z: route.front },
    { x: home.x - 1.56 },
  ]) {
    const p = { ...home, id: 0, x: home.x - 1, ...change };
    const game = { tick: 1, lift: 0, players: new Map([[0, p]]) };
    assert.equal(board(game, p), null, JSON.stringify(change));
  }
});

test("Quellfels · erster Sitzkontakt nach dem Aufstieg vom Ostufer", () => {
  for (const parity of [0, 1]) {
    const r = room();
    r.step(9);
    for (const [x, z] of [...rim.slice(0, -1), [5.752, -23.78]]) {
      const remaining = () => Math.hypot(r.self().x - x, r.self().z - z);
      for (let n = 0; n < 52 && remaining() > 0.15; n++) r.walk(x, z, 1);
      assert.ok(remaining() <= 0.15);
    }
    stick(r, 0, 0, 6);
    r.send("pick", { out: true });
    r.step(7);
    r.send("move", { x: 0, z: 0, yaw: 0.5, jump: true });
    r.step(5);
    stick(r, 0, -27 / 34, 42, 0.5);
    stick(r, 0, 0, 7, 0.5);
    const p = r.self();
    assert.deepEqual([p.x, p.y, p.z], [5.79, 4.65, -24.64]);
    r.ticks(parity);
    r.ride("mount");
    r.wait("seated", 14);
    for (const stream of [r.history, r.witness]) {
      const m = stream.find((f) => readBird(f.eagle).mode === "seated");
      const b = readBird(m.eagle);
      assert.equal(b.owner, 0);
      assert.deepEqual([m.progress, m.rotation, m.lift], [0, 0, 0]);
      const [, x, y, z] = m.players.find(([id]) => id === b.owner);
      const error = Math.hypot(x / 100 - b.x, y / 100 - b.y - seatOffset, z / 100 - b.z);
      assert.ok(error < 0.018, JSON.stringify({ parity, tick: m.tick, error }));
    }
  }
});
