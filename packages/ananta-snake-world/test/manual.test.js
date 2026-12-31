import test from "node:test";
import assert from "node:assert/strict";
import { room, stick } from "./room.js";
import { rocks, gap, clearance } from "../direct/game/crag/surfaces.js";
import { manualInput } from "../direct/game/waypost/grip.js";
const gear = (r, id = 0) => r.witness.at(-1).gear.find((row) => row[0] === id);
const press = (r, id = 0) => r.send("move", { x: 0, z: 0, yaw: 0, jump: true }, id);
const xyz = ({ x, y, z }) => [x, y, z];
function approach(rock) {
  const r = room(),
    f = rock.faces[0];
  r.step(9);
  r.send("pick", { out: true });
  r.step(7);
  assert.deepEqual(gear(r), [0, 12, 0, 0, 0]);
  assert.equal(gear(r, 1)[1], 0);
  r.walk(f.x, 26, 16);
  r.walk(f.x, f.z - 0.09, 19);
  stick(r, 0, 0, 4);
  assert.ok(r.self().canGrip);
  assert.equal(r.history.at(-1).lift, 0);
  assert.equal(r.history.at(-1).progress, 0);
  return r;
}
for (const rock of rocks) {
  const f = rock.faces[0];
  test(rock.title + " · manuell, seitlich, ohne Drift, Absatz und Rückweg vor der ersten Aufgabe", () => {
    const r = approach(rock),
      base = r.self();
    press(r);
    r.step(9);
    assert.equal(r.self().mode, "climb");
    assert.deepEqual(xyz(r.self()), xyz(base));
    stick(r, 0, -1, 10, 1.3);
    const midpoint = r.self();
    assert.ok(midpoint.y > base.y + 1.6);
    stick(r, 0, 0, 55);
    assert.deepEqual(xyz(r.self()), xyz(midpoint));
    stick(r, 1, 0, 4, -1.62);
    assert.ok(r.self().x < midpoint.x - 0.53);
    assert.equal(r.self().y, midpoint.y);
    stick(r, -1, 0, 4, 0.7);
    stick(r, 0, 1, 3);
    assert.ok(r.self().y < midpoint.y - 0.5);
    assert.equal(gear(r)[3], 1);
    for (let n = 0; n < 38 && r.self().mode !== "land"; n++) {
      const a = r.self();
      stick(r, 0, -1);
      const b = r.self();
      assert.ok(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) < 0.28);
      if (b.mode === "climb") assert.ok(Math.abs(gap(f, b) - clearance(f)) < 0.08);
    }
    stick(r, 0, 0, 6);
    assert.equal(r.self().y, f.top);
    assert.ok(r.self().canGrip);
    press(r);
    r.step(4);
    assert.equal(r.self().mode, "crest");
    stick(r, 0, 1, 35);
    stick(r, 0, 0, 8);
    assert.equal(r.self().mode, "walk");
    assert.ok(r.self().y < 1);
    assert.equal(r.history.at(-1).progress, 0);
  });
  test(rock.title + " · Loslassen, Schwerkraft und keine Rampe durch dauernden Schub", () => {
    const r = approach(rock);
    stick(r, 0, 1, 42);
    assert.ok(r.self().y < 1);
    press(r);
    r.step(2);
    stick(r, 0, -1, 13);
    assert.ok(r.self().y > 2.65);
    r.send("pick", { out: false });
    r.step(15);
    assert.ok(r.witness.some((m) => m.motions[0][1] === 5));
    assert.equal(gear(r)[1], 0);
    assert.equal(r.self().mode, "walk");
    assert.ok(r.self().y < 1);
  });
}
test("Ausbleibende Eingaben enden, beim Epochenwechsel fällt der Spieler ohne Fremdgriff", () => {
  const r = approach(rocks[0]);
  press(r);
  r.step(2);
  stick(r, 0, -1, 6);
  r.step(5);
  const before = r.self();
  r.step(23);
  assert.deepEqual(xyz(r.self()), xyz(before));
  r.renew(2);
  for (const id of [0, 1]) r.send("open", { generation: 2 }, id);
  r.step(16);
  assert.equal(r.history.at(-1).epoch, 2);
  assert.equal(gear(r)[1], 0);
  assert.equal(r.self().mode, "walk");
  assert.ok(r.self().y < 1);
});
test("Kein erzeugter Weg, kein Doppeltipp zum Absturz", () => {
  let move = null,
    time = 0;
  const input = manualInput({ read: () => move }, { holdAvailable: true }, () => time);
  assert.equal(input.read(), null);
  move = { x: 0, z: 0, jump: true, yaw: 0.5 };
  assert.ok(input.read().jump);
  time = 140;
  assert.equal(input.read().jump, false);
  time = 500;
  assert.ok(input.read().jump);
  move = null;
  assert.equal(input.read(), null);
});

test("Kollision und sichtbare Oberfläche verwenden dieselben Flächen, alle vier Seiten tragen", async () => {
  const { stoneMesh } = await import("../direct/game/crag/stone.js");
  const { DataTexture } = await import("three");
  const { faceAt, insideRock } = await import("../direct/game/crag/surfaces.js");
  for (const rock of rocks) {
    const mesh = stoneMesh(rock, new DataTexture());
    const { position, normal } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const p = { x: position.getX(i), y: position.getY(i), z: position.getZ(i) };
      assert.ok(insideRock(p.x, p.y, p.z, 0.001));
      const f = rock.faces[Math.floor(i / (6 * 15 * 10))];
      if (f) {
        assert.ok(Math.abs(gap(f, p)) < 0.00001);
        assert.ok(f.nx * normal.getX(i) + f.nz * normal.getZ(i) > 0.9);
      } else assert.ok(normal.getY(i) > 0.999);
    }
    for (const f of rock.faces) {
      const y = 2,
        d = clearance(f) - f.slope * y;
      assert.equal(faceAt({ x: f.x + d * f.nx, y, z: f.z + d * f.nz }), f);
    }
    mesh.geometry.dispose();
    mesh.material.map.dispose();
    mesh.material.dispose();
  }
});
test("Zwei Steilhänge gleichzeitig, Loslassen nur für den eigenen Spieler", () => {
  const r = approach(rocks[0]);
  r.walk(3.55, 26, 17, false, 1);
  r.walk(3.55, 30.34, 14, false, 1);
  r.send("pick", { out: true }, 1);
  r.step(7);
  for (const id of [0, 1]) press(r, id);
  r.step(3);
  for (let n = 0; n < 11; n++) {
    for (const id of [0, 1]) r.send("move", { x: 0, z: -1, yaw: 0, jump: false }, id);
    r.step();
  }
  for (const id of [0, 1]) r.send("move", { x: 0, z: 0, yaw: 0, jump: false }, id);
  r.step(2);
  const other = r.self(1);
  assert.equal(other.mode, "climb");
  assert.equal(r.self().mode, "climb");
  press(r);
  r.step(18);
  assert.equal(r.self().mode, "walk");
  assert.deepEqual(r.self(1), other);
});
for (const rock of rocks)
  test(rock.title + " · beide Flanken und Rückseite sind vom Steg zu Fuß erreichbar", () => {
    for (const f of rock.faces.slice(1)) {
      const r = room();
      r.step(6);
      r.send("pick", { out: true });
      r.step(7);
      const out = f.x + f.nx * 1.35;
      if (f.side === 2) {
        r.walk(0, 36.7, 36);
        r.walk(f.x, 36.7, 23);
      } else {
        r.walk(out, 26, 22);
        r.walk(out, f.z, 19);
      }
      r.walk(f.x + f.nx * 0.15, f.z + f.nz * 0.15, 22);
      stick(r, 0, 0, 3);
      assert.ok(r.self().canGrip);
      press(r);
      r.step(6);
      assert.equal(r.self().mode, "climb");
      stick(r, 0, -1, 50);
      stick(r, 0, 0, 8);
      assert.equal(r.self().y, f.top);
      assert.equal(r.self().mode, "walk");
      assert.equal(r.history.at(-1).progress, 0);
    }
  });
test("Alte Steuerbefehle und erfundene Zielhöhen ändern keinen Spieler", () => {
  const r = room();
  r.step(10);
  const before = xyz(r.self());
  r.send("pick", { out: true, version: 4 });
  r.send("move", { x: 1, z: 0, yaw: 0, jump: true, version: 4 });
  r.send("pick", { out: true, face: 2 });
  r.send("move", { x: 1, z: 0, yaw: 0, jump: true, y: 25 });
  r.step(10);
  assert.deepEqual(xyz(r.self()), before);
  assert.equal(gear(r)[1], 0);
});

test("Richtung zum Fels berücksichtigt die Kamera und ändert den Spieler nicht", async () => {
  const { bearing } = await import("../direct/game/crag/controls.js");
  const p = Object.freeze({ x: 3.55, z: 23 });
  assert.match(bearing(p, 0), /^↓ Granitgrat/);
  assert.match(bearing(p, Math.PI), /^↑ Granitgrat/);
});

// A possible 20 Hz delivery schedule for one stick gesture over a slow frame.
// These are input vectors and elapsed ticks, never injected player positions.
function crestAttempt(gapTicks, repeatTicks) {
  const r = room();
  const guest = () => r.self(1);
  const c = Math.cos(0.5),
    s = Math.sin(0.5);
  function drag(x, z, jump = false) {
    r.send("move", { x: (x * c - z * s) / 34, z: (x * s + z * c) / 34, yaw: 0.5, jump }, 1);
  }
  function gesture(x, z, intervals) {
    for (const ticks of intervals) {
      drag(x, z);
      r.ticks(ticks);
    }
    drag(0, 0);
    r.ticks(11);
  }
  r.step(9);
  r.send("pick", { out: true }, 1);
  r.step(7);
  r.walk(3.57, 26.14, 16, false, 1);
  r.walk(3.57, 30.39, 20, false, 1);
  drag(0, 0);
  r.step(6);
  assert.deepEqual(xyz(guest()), [3.57, 0.47, 30.31]);
  drag(0, 0, true);
  r.step(15);
  gesture(0, -14, [6, 6, 6, 6, 5, 5, 5]);
  assert.deepEqual(xyz(guest()), [3.57, 1.99, 30.67]);
  gesture(9, 0, [5, 5, 4, 4, 4, 4]);
  assert.deepEqual(xyz(guest()), [3.06, 1.99, 30.67]);
  gesture(0, 10, [6, 5, 5, 5, 5]);
  assert.deepEqual(xyz(guest()), [3.06, 1.27, 30.5]);
  for (let i = 0; i < 12; i++) {
    drag(0, -27);
    r.ticks(5);
  }
  assert.equal(guest().mode, "crest");
  r.ticks(gapTicks);
  const landed = guest();
  assert.equal(landed.mode, "walk");
  assert.equal(landed.y, 4.95);
  const start = r.witness.length;
  if (repeatTicks) {
    drag(0, -27);
    r.ticks(repeatTicks);
  }
  drag(0, 0);
  r.step(32);
  assert.deepEqual(xyz(guest()), xyz(landed));
  for (const frame of r.witness.slice(start)) {
    assert.equal(frame.progress, 0);
    assert.equal(frame.lift, 0);
    assert.deepEqual(frame.players[1].slice(1, 4), [306, 495, 3212]);
    assert.equal(frame.motions[1][1], 0);
  }
  // With the stick released a separate deliberate walk must still work.
  // Align with the 10 Hz witness before measuring the next two 50 ms steps.
  if (repeatTicks % 2) r.ticks(1);
  stick(r, 0, 1, 1, 0, 1);
  assert.ok(guest().z > landed.z + 0.5);
}
test("Granitgrat · ohne erneuten Impuls bleibt die Landung stabil", () => crestAttempt(24, 0));
test("Granitgrat · 14 Pakete mit verspätetem Vorwärtsimpuls und anschließendem Stopp", () =>
  crestAttempt(24, 5));
test("Granitgrat · auch nach langer Pause erst nach neutraler Eingabe wieder gehen", () =>
  crestAttempt(90, 7));

for (const rock of rocks)
  test(rock.title + " · gehaltenes W nach der Landung bleibt Klettereingabe", () => {
    const r = approach(rock);
    press(r);
    r.step(5);
    stick(r, 0, -1, 36, 0.5);
    const top = r.self();
    assert.equal(top.y, rock.faces[0].top);
    assert.equal(top.mode, "walk");
    r.step(15);
    stick(r, 0, -1, 9, 0.5);
    assert.deepEqual(xyz(r.self()), xyz(top));
    stick(r, 0, 0, 4);
    stick(r, 0, 1, 1);
    assert.ok(r.self().z > top.z + 0.5);
  });
