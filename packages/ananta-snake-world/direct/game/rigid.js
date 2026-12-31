import { rocks } from "./crag/surfaces.js";
import { advancePick, resetPick } from "./crag/pick.js";
import { currentDrive, classifyCreek } from "./watershed/wading.js";
import { home } from "./eagle/route.js";
import { pilot, sampleSeat } from "./eagle/flight.js";
import { drive, classify, addShelf } from "./traverse/solver.js";
import R from "@dimforge/rapier3d-compat";
import { bridge, terrain, trees, walls } from "./valley.js";

// This module is included only in the signaling module and the standalone playtest.
export const ready = await R.init().then(
  () => true,
  () => false,
);
export const engineVersion = () => R.version();
const v = (x, y, z) => ({ x, y, z }),
  zero = v(0, 0, 0);
const { ColliderDesc: C, RigidBodyDesc: B } = R;
const q = (angle) => ({ x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) });
export const origin = [3.6, 4.7, 22.5];
const cellCount = 144;
let heights;
function ground() {
  if (!heights) {
    heights = new Float32Array((cellCount + 1) ** 2);
    for (let i = 0; i <= cellCount; i++)
      for (let j = 0; j <= cellCount; j++) {
        const x = (96 * i) / cellCount - 48,
          z = (96 * j) / cellCount - 48;
        const deck = Math.abs(x) <= 2 && Math.abs(z) <= 19.5;
        heights[i * (cellCount + 1) + j] = deck ? bridge(z) : terrain(x, z);
      }
  }
  return C.heightfield(cellCount, cellCount, heights, v(96, 1, 96));
}
function boundaries(world) {
  const put = (d) => world.createCollider(d);
  put(ground());
  addShelf(put, C);
  for (const rock of rocks) put(C.convexHull(Float32Array.from(rock.corners.flat())));
  const coast = [];
  for (const [x, z, u, w] of [
    ...walls,
    [-45, -41, -44, 42],
    [44, -41, 45, 42],
    [-45, -40, 45, -39],
    [-45, 41, 45, 42],
  ]) {
    put(C.cuboid((u - x) / 2, 6, (w - z) / 2).setTranslation((u + x) / 2, 4, (w + z) / 2));
  }
  for (const { x, z, r } of [...trees, { x: -7.5, z: 21.7, r: 2.55 }, { x: 7.5, z: 21.7, r: 2.55 }]) {
    put(C.cylinder(3.1, r * 0.32).setTranslation(x, terrain(x, z) + 2.6, z));
  }
  for (let i = 0; i < 96; i++) {
    const a = (2 * Math.PI * i) / 96,
      x = 17.8 * Math.sin(a),
      z = 18.8 * Math.cos(a);
    if (Math.abs(x) < 2.5) continue;
    const barrier = put(C.cuboid(0.68, 3, 0.18).setTranslation(x, 1, z).setRotation(q(a)));
    if (x > 2.5) coast.push(barrier);
  }
  for (const sign of [-1, 1]) put(C.cuboid(0.11, 3, 19.1).setTranslation(1.86 * sign, 1, 0));
  return coast.concat([-1, 1].map((s) => put(C.cuboid(1.8, 3, 0.1).setTranslation(0, 1, 15.72 * s))));
}
function winch(world) {
  const x = 1.55,
    z = 20.8,
    y = terrain(x, z) + 1.4;
  const fixed = world.createRigidBody(B.fixed().setTranslation(x, y, z));
  const wheel = world.createRigidBody(B.dynamic().setTranslation(x, y, z).setAngularDamping(0.2));
  // Radial inertia without an invisible solid blocking the approach to the handle.
  world.createCollider(C.ball(0.5).setSensor(true).setMass(2), wheel);
  const hinge = world.createImpulseJoint(R.JointData.revolute(zero, zero, v(0, 0, 1)), fixed, wheel, true);
  return { wheel, hinge };
}
export function dynamics(game) {
  if (!ready) throw Error("valley_physics_unavailable");
  const world = new R.World(v(0, -17, 0));
  world.timestep = 1 / 60;
  const post = world.createCollider(C.cylinder(0.43, 0.39).setTranslation(home.x, home.y + 0.47, home.z));
  let blocked = true;
  const guards = boundaries(world),
    { hinge, wheel } = winch(world);
  const ball = world.createRigidBody(
    B.dynamic()
      .setTranslation(...game.orb)
      .setRotation({ x: game.spin[0], y: game.spin[1], z: game.spin[2], w: game.spin[3] })
      .setCcdEnabled(true)
      .setLinearDamping(0.9)
      .setAngularDamping(1.6),
  );
  world.createCollider(C.ball(0.48).setRestitution(0.62).setFriction(0.67).setMass(0.42), ball);
  const actors = new Map();
  function add(p) {
    const body = world.createRigidBody(
      B.dynamic()
        .setTranslation(p.x, p.y + 0.84, p.z)
        .lockRotations()
        .setCcdEnabled(true),
    );
    const collider = world.createCollider(C.capsule(0.5, 0.34).setFriction(0).setMass(6), body);
    actors.set(p.id, { body, collider });
  }
  function remove(id) {
    const actor = actors.get(id);
    if (actor) world.removeRigidBody(actor.body);
    actors.delete(id);
  }
  function prepare(p) {
    if (!actors.has(p.id)) add(p);
    const { body } = actors.get(p.id);
    if (!pilot(game, p, body)) {
      advancePick(p);
      currentDrive(game, p, body);
    } else resetPick(p);
  }
  function sample(p) {
    const { body, collider } = actors.get(p.id),
      pos = body.translation();
    const old = { x: p.x, y: p.y, z: p.z, mode: p.mode };
    p.x = pos.x;
    p.y = pos.y - 0.84;
    p.z = pos.z;
    p.vy = body.linvel().y;
    const support = world.castRay(
      new R.Ray(pos, v(0, -1, 0)),
      0.89,
      true,
      R.QueryFilterFlags.EXCLUDE_SENSORS,
      undefined,
      collider,
    );
    p.flight = !support || p.vy > 0.6;
    classify(game, p, old);
    classifyCreek(p);
    sampleSeat(game, p);
  }
  let closed;
  function step() {
    const perched = game.bird?.mode === "perch";
    if (blocked !== perched) {
      post.setEnabled(perched);
      blocked = perched;
    }
    for (const p of game.players.values()) prepare(p);
    const moving = game.progress >= 2 && game.lift < 32;
    if (moving) {
      hinge.configureMotorVelocity(8, 28);
      wheel.wakeUp();
    }
    if (closed !== game.lift < 32) {
      closed = game.lift < 32;
      for (const wall of guards) wall.setEnabled(closed);
    }
    for (let i = 0; i < 3; i++) world.step();
    if (moving) {
      game.rotation = Math.min(4 * Math.PI, game.rotation + Math.max(0, wheel.angvel().z) * 0.05);
      game.lift = Math.floor((game.rotation * 8) / Math.PI);
      if (game.lift === 32) {
        hinge.configureMotorVelocity(0, 28);
        wheel.setAngvel(zero, true);
      }
    }
    for (const p of game.players.values()) sample(p);
    let pos = ball.translation();
    if (pos.y < -4) {
      pos = v(...origin);
      ball.setTranslation(pos, true);
      ball.setLinvel(zero, true);
      ball.setAngvel(zero, true);
    }
    game.orb = [pos.x, pos.y, pos.z];
    const { x, y, z, w } = ball.rotation();
    game.spin = [x, y, z, w];
  }
  return {
    step,
    remove,
    dispose: () => world.free(),
    counts: () => ({
      bodies: world.bodies.len(),
      colliders: world.colliders.len(),
      joints: world.impulseJoints.len(),
    }),
  };
}
