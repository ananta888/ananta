import test from "node:test";
import assert from "node:assert/strict";
import { room, flight, stick } from "./room.js";

import { validEquipment } from "../direct/game/crag/pick.js";
import { route } from "../direct/game/traverse/route.js";

const gear = (r, id = 0) => r.witness.at(-1).gear.find((row) => row[0] === id);
const jump = (r, id = 0) => r.send("move", { x: 0, z: 0, yaw: 0.5, jump: true }, id);
function bridge() {
  const r = room();
  r.step(9);
  r.walk(-1.3, 22, 9);
  r.send("use", { step: 0 });
  r.walk(0.35, 21.5, 8);
  r.send("use", { step: 1 });
  r.step(30);
  assert.equal(r.witness.at(-1).lift, 32);
  return r;
}
function wall(r, id = 0, x = 5.8, z = -23.78) {
  r.walk(5.8, 20.36, 20, false, id);
  r.walk(5.8, -20.4, 110, false, id);
  r.walk(x, z, 32, false, id);
  assert.ok(Math.hypot(r.self(id).x - x, r.self(id).z - z) < 0.15);
  return r;
}
function equip(r, id = 0) {
  r.send("pick", { out: true }, id);
  r.step(6);
  assert.deepEqual(gear(r, id), [id, 12, 0, 0, 0]);
}
test("Echte Bundle-Authority und Zwei-Empfänger-Protokoll", async () => {
  const r = room();
  r.step(5);
  const { gear, players } = r.history.at(-1);
  assert.ok(validEquipment(gear, players));
  for (const bad of [
    null,
    [],
    [...gear].reverse(),
    ...[
      [0, 13, 0, 0, 0],
      [0, 2, 0, 0, 0],
      [0, 0, 0, 1, 0],
      [0, 12, 1, 0, 0],
      [0, 1, 1, 1, 2],
    ].map((a) => [a, gear[1]]),
  ])
    assert.equal(validEquipment(bad, players), false);
});
test("Sprung vom selben Boden, ein Impuls, keine Luftsprünge, stabile Landung", () => {
  function arc(make, repeat) {
    const r = make();
    r.step(10);
    const floor = r.self().y,
      ys = [];
    jump(r);
    for (let i = 0; i < 22; i++) {
      if (repeat && i >= 1 && i < 9) jump(r);
      r.step();
      ys.push(r.self().y);
    }
    assert.ok(ys.slice(-3).every((y) => Math.abs(y - floor) < 0.03));
    assert.ok(r.history.some((m) => m.motions[0][1] === 6));
    return { gain: Math.max(...ys) - floor, ys };
  }
  const current = arc(room, false);
  assert.deepEqual(current, arc(room, true));
  assert.ok(current.gain > 2.1 && current.gain < 2.5);
});
for (const [x, z] of [
  [4.7, -23.86],
  [6.4, -22.54],
  [5.8, -21.35],
  [6.82, -22.46],
]) {
  test("Normaler Anlauf " + x + "/" + z + " · ohne Werkzeug abgewiesen, mit Griff über die Kante", () => {
    const r = wall(bridge(), 0, x, z);
    r.walk(route.x, -23.78, 18);
    r.step(5);
    assert.ok(r.self().canGrip);
    const floor = r.self().y;
    jump(r);
    r.step(7);
    assert.equal(gear(r)[4], 1);
    assert.equal(r.self().y, floor);
    r.send("pick", { out: true });
    r.step(2);
    assert.equal(gear(r)[1], 4);
    jump(r);
    r.step(4);
    assert.equal(r.self().mode, "walk");
    assert.equal(gear(r)[1], 12);
    assert.equal(gear(r, 1)[1], 0);
    jump(r);
    r.step(6);
    assert.equal(r.self().y, floor);
    const modes = new Set();
    let last = r.self();
    for (let n = 0; n < 45; n++) {
      stick(r, 0, n < 32 ? -1 : 0);
      const p = r.self();
      modes.add(p.mode);
      if (p.mode === "climb") {
        assert.ok(p.z - route.front >= 0.33 && p.z - route.front <= route.reach + 0.01);
        assert.equal(gear(r)[1], 12);
      }
      assert.ok(Math.hypot(p.y - last.y, p.z - last.z, p.x - last.x) < 0.36);
      assert.ok(p.z >= route.front || p.y >= route.top - 0.01);
      last = p;
    }
    assert.ok(modes.has("climb") && modes.has("crest"));
    assert.equal(last.mode, "walk");
    assert.equal(last.y, 4.65);
    assert.equal(r.witness.at(-1).tick, r.history.at(-1).tick);
  });
}
test("Abstieg unter Last, keine zweite Hand am selben Fels, Freigabe am Boden", () => {
  const r = wall(bridge());
  equip(r);
  jump(r);
  r.step(2);
  stick(r, 0, -1, 13);
  assert.equal(r.self().mode, "climb");
  assert.ok(r.self().y > 2.5);
  stick(r, 0, 1);
  assert.equal(gear(r)[3], 1);
  for (let n = 0; n < 18; n++) {
    const before = r.self();
    stick(r, 0, 1);
    assert.ok(before.y - r.self().y < 0.29 && r.self().y <= before.y + 0.02);
  }
  assert.equal(r.self().mode, "walk");
  assert.equal(gear(r)[3], 0);
  r.send("pick", { out: false });
  r.step(6);
  assert.equal(gear(r)[1], 0);
});
test("Erster Spieler blockiert die Kante, bis er wirklich weggeht", () => {
  const r = wall(bridge());
  equip(r);
  jump(r);
  r.step(2);
  stick(r, 0, -1, 32);
  stick(r, 0, 0, 10);
  wall(r, 1);
  equip(r, 1);
  assert.equal(r.self(1).canGrip, false);
  jump(r, 1);
  r.step(4);
  assert.equal(r.self(1).mode, "walk");
  assert.equal(gear(r, 1)[4], 1);
  r.walk(4.5, -25, 16);
  assert.equal(r.self(1).canGrip, true);
});
test("Kein Halt außerhalb der tragfähigen Kante, keine wall jump Kette", () => {
  const r = wall(bridge(), 0, 7.35, -23.78);
  equip(r);
  assert.equal(r.self().canGrip, false);
  for (let n = 0; n < 24; n++) {
    r.send("move", { x: 0, z: -1, yaw: 0, jump: true });
    r.step();
    assert.ok(!["crest", "climb"].includes(r.self().mode));
    assert.ok(r.self().y < route.top && r.self().z >= route.front + 0.32);
  }
});
test("Kein Fremdzugriff, Versions- oder Epochentrick, Replay oder bleibende Ausrüstung", () => {
  const r = room();
  r.step(5);
  for (const payload of [
    { id: 1 },
    { out: 1 },
    { generation: 2 },
    { version: 3 },
    { version: 4 },
    { seq: 1 },
  ]) {
    r.send("pick", { out: true, ...payload });
    r.step(2);
    assert.deepEqual(gear(r), [0, 0, 0, 0, 0]);
  }
  equip(r);
  r.send("close");
  r.send("open");
  r.step(3);
  assert.deepEqual(gear(r), [0, 0, 0, 0, 0]);
});
test("Echte Adlerreise nach dem Werkzeugaufstieg mit Abstieg am Horst", () => {
  const r = flight();
  assert.ok(r.history.some((m) => m.eagle[2] !== r.history[0].eagle[2]));
  assert.equal(r.bird().mode, "perch");
  assert.equal(gear(r)[1], 0);
});

for (const phase of [0, 1]) {
  test("Quellfels · Touch-Stick 27/34 · erster Kontakt, Sendetakt " + phase, () => {
    const r = wall(bridge(), 1);
    r.step(5);
    equip(r, 1);
    jump(r, 1);
    r.step(9);
    assert.equal(r.self(1).mode, "climb");
    r.ticks(phase);
    const top = Math.round(route.top * 100);
    const start = r.witness.length;
    stick(r, 0, -27 / 34, 42, 0.5, 1);
    stick(r, 0, 0, 7, 0.5, 1);
    const contacts = [];
    for (const frame of r.witness.slice(start)) {
      const i = frame.players.findIndex(([id]) => id === frame.self);
      const [, x, y, z] = frame.players[i];
      if (frame.motions[i][1] !== 6) continue;
      assert.ok(Math.abs(x / 100 - route.x) <= route.halfWidth);
      assert.ok(z / 100 >= route.back && z / 100 <= route.front);
      contacts.push(y);
    }
    assert.ok(contacts.length >= 3);
    assert.ok(contacts.every((cm) => cm >= top && cm <= top + 5), JSON.stringify(contacts));
    assert.equal(contacts.at(-1), top);
    assert.equal(r.self(1).mode, "walk");
    assert.equal(r.self(1).y, route.top);
  });
}

test("Ohne Vorwärtsdruck kein Absetzen oder Nachziehen auf der Kante", () => {
  const r = wall(bridge());
  equip(r);
  jump(r);
  r.step(6);
  for (let n = 0; n < 42 && r.self().z >= route.front; n++) stick(r, 0, -27 / 34);
  const a = r.self();
  assert.ok(a.mode === "crest" && a.z < route.front && a.y > route.top);
  stick(r, 0, 0, 10);
  const b = r.self();
  assert.deepEqual([b.mode, b.x, b.y, b.z], [a.mode, a.x, a.y, a.z]);
  stick(r, 0, -27 / 34, 20);
  assert.equal(r.self().mode, "walk");
  assert.equal(r.self().y, route.top);
});
