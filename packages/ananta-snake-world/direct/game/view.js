import { jettyClearance } from "./jetty/clearance.js";
import { estuary } from "./estuary/scene.js";
import { openGorge, clearBanks } from "./watershed/erosion.js";
import { watershed } from "./watershed/scene.js";
import { highlands } from "./highlands/scene.js";
import { sunbank } from "./sunbank/scene.js";
import { fitRoof, foamChannels } from "./confluence/crown.js";
import { confluence } from "./confluence/scene.js";
import { panorama } from "./panorama/scene.js";
import { bankView as frameHarbor } from "./sunbank/landing.js";
import { massif } from "./massif/scene.js";
import { prepareBanks, glade } from "./glade/scene.js";
import { outcrop } from "./outcrop/scene.js";
import { ravine } from "./ravine/scene.js";
import { portraits as fitPortraits } from "../../characters/portrait/scene.js";
import { gestures } from "../../characters/gesture/scene.js";
import { orbital } from "../../characters/orbital/scene.js";
import { horizon } from "../../characters/horizon/scene.js";
import { performanceRig } from "../../characters/ananta/scene.js";
import { roots } from "./roots/scene.js";
import { woodland } from "./woodland/scene.js";
import { monsoon } from "./monsoon/scene.js";
import { evening } from "./art/canopy/scene.js";
import { detailBudget } from "./pulse/detail.js";
import { daylight } from "./breeze/daylight.js";
import { startup } from "./breeze/startup.js";
import { scales } from "../../characters/roaming/scales.js";
import { movingCast } from "./stride/cast.js";
import { interactiveFrames } from "./art/interactive.js";
import { aeries, chase } from "./eagle/view.js";
import { artDirection, framing, prepareCast } from "./art/scene.js";
import { effectPass } from "./effects.js";
import * as T from "three";
import { guide, scaleRelief } from "./characters.js";
import { landscape, mesh } from "./scenery.js";
import { names, terrain, stations, clamp, walls, tasks } from "./valley.js";

import { insideRock } from "./crag/surfaces.js";
import { markFace, gearPose } from "./crag/model.js";
import { ranger } from "./traverse/ranger.js";
import { shore, follow } from "./traverse/shore.js";
import { decodeMotion } from "./traverse/route.js";
function limitCamera(target, position) {
  const v = new T.Vector3().subVectors(position, target);
  for (let i = 1; i <= 16; i++) {
    const f = i / 16,
      x = target.x + v.x * f,
      z = target.z + v.z * f;
    if (insideRock(x, target.y + v.y * f, z, 0.12)) {
      position.copy(target).addScaledVector(v, (i - 1) / 16);
      return;
    }
    if (walls.some(([a, b, c, d]) => x > a - 0.42 && x < c + 0.42 && z > b - 0.5 && z < d + 0.5)) {
      position.copy(target).addScaledVector(v, (i - 1) / 16);
      return;
    }
  }
}
export function buildScene(cast) {
  const scene = new T.Scene(),
    clearJetty = jettyClearance(),
    camera = new T.PerspectiveCamera(60, 1, 0.08, 220);
  const art = movingCast(scene, camera, cast, __RIDGE__),
    guides = art.guides,
    heroes = new Map();

  const tile = scales();
  for (const g of guides) g.snake.getObjectByName(g.snake.name + "-skin").material.map = tile;
  evening(scene, camera, art);
  const birdPose = aeries(scene),
    routeView = shore(scene);
  markFace(scene);
  monsoon(scene, art);
  woodland(scene, art);
  ravine(scene, art);
  outcrop(scene, art);
  prepareBanks(scene, art, () => {
    clearBanks(scene, art);
    roots(scene, art, camera);
  });
  glade(scene, art, camera);
  openGorge(scene, art);
  massif(scene, art, camera);
  const mountains = panorama(scene, art);
  confluence(scene, art);
  fitRoof(scene.getObjectByName("Mondgewölbe").geometry);
  foamChannels(scene.getObjectByName("Stufenläufe").geometry);
  const skyline = sunbank(scene, art, camera);
  highlands(scene, art);
  watershed(scene, art);
  estuary(scene, art);
  performanceRig(art, camera);
  gestures(art);
  orbital(art);
  fitPortraits(art);
  horizon(art, camera, __SHELL_LOD__);
  const gems = stations.map(({ x, z }, i) => {
    const part = mesh(
      scene,
      new T.OctahedronGeometry(0.17),
      [0xffbf40, 0xb08dff, 0x72f68c, 0x52defa][i],
      false,
    );
    part.position.set(x, terrain(x, z) + 1.45, z);
    return part;
  });
  const lights = new T.InstancedMesh(
    new T.OctahedronGeometry(0.066),
    new T.MeshBasicMaterial({ color: 0xffea87 }),
    128,
  );
  const spark = new T.Object3D();
  lights.frustumCulled = false;
  scene.add(lights);
  const orb = new T.Group();
  scene.add(orb);
  const ball = mesh(orb, new T.IcosahedronGeometry(0.471, 2), 0x198f9b);
  ball.material.emissive.setHex(0x074956);
  for (let i = 0; i < 3; i++) {
    const ring = mesh(orb, new T.TorusGeometry(0.466, 0.026, 6, 36), 0xffbd47);
    ring.rotation.set(i === 1 ? Math.PI / 2 : 0, i === 2 ? Math.PI / 2 : 0, 0);
  }
  for (const sign of [-1, 1]) {
    const jewel = mesh(orb, new T.OctahedronGeometry(0.105), 0xffed91, false);
    jewel.position.set(0, 0.465 * sign, 0);
  }
  const pointer = mesh(scene, new T.OctahedronGeometry(0.134), 0xffdd59, false);
  const halo = mesh(scene, new T.TorusGeometry(0.96, 0.016, 5, 32), 0xffe270, false);
  halo.rotation.x = Math.PI / 2;
  const target = new T.Vector3();
  function draw(state, view, time) {
    const flight = birdPose(state, view, time);
    orb.position.fromArray(state.orb);
    orb.quaternion.fromArray(state.spin).normalize();
    for (const [id, hero] of heroes) hero.root.visible = false;
    for (const p of state.players) {
      if (!heroes.has(p.id)) heroes.set(p.id, ranger(scene, p.id));

      const actor = heroes.get(p.id);
      actor.root.visible =
        flight.rider !== p.id &&
        (p.id !== state.self || !(view.study?.active || view.first || view.panorama || view.lakeFocus));
      actor.pose({ ...decodeMotion(state.motions, p), ...gearPose(state, p.id) }, view, time);
    }
    const p = state.players.find((v) => v.id === state.self);
    art.walk(state, view, time);
    gems.forEach((g, i) => {
      g.rotation.y = time;
      g.visible = !view.panorama && (i !== 1 || state.progress < 4);
    });
    const dest = tasks[state.progress]?.[1],
      goal = dest < 3 ? state.guides[dest] : stations[dest - 3];
    pointer.visible = halo.visible = !!goal && !view.panorama;
    if (goal) {
      const y = goal.y ?? terrain(goal.x, goal.z);
      pointer.position.set(goal.x, y + (dest < 3 ? 3.5 : 2.5) + 0.19 * Math.sin(time * 3), goal.z);
      pointer.rotation.y = time;
      halo.position.set(goal.x, y + 0.16, goal.z);
    }
    lights.visible = state.progress === tasks.length;
    if (lights.visible) {
      for (let i = 0; i < 128; i++) {
        const a = i * 2.4 + time * 0.09,
          r = 2 + ((i * 79) % 17);
        spark.position.set(Math.sin(a) * r, 1.8 + Math.sin(a * 7) + (i % 4), Math.cos(a) * r);
        spark.updateMatrix();
        lights.setMatrixAt(i, spark.matrix);
      }
      lights.instanceMatrix.needsUpdate = true;
    }
    const yaw = view.yaw,
      pitch = view.pitch;
    const dx = Math.sin(yaw),
      dz = -Math.cos(yaw);
    target.set(p.x, p.y + 1.49, p.z);
    if (view.first) {
      camera.position.copy(target);
      target.add(new T.Vector3(dx, Math.tan(pitch), dz));
    } else {
      const greeting = !state.progress && Math.abs(p.x) < 4 && p.z > 19 && p.z < 27;
      const back = 5.25 + (greeting ? clamp((1 - camera.aspect) * 6, 0, 3.8) : 0);
      if (greeting && camera.aspect < 1) target.x -= 1.3 * (1 - camera.aspect);
      camera.position.set(target.x - dx * back, p.y + 3.1 - pitch * 4, p.z - dz * back);
      limitCamera(target, camera.position);
      camera.position.y = Math.max(camera.position.y, 0.9 + terrain(camera.position.x, camera.position.z));
      target.y += 0.36;
    }
    // Hide a guide directly between the follow camera and the player.
    // Avoid rendering through the back of a moving character in narrow passages.
    if (!view.first && view.panorama !== "bank")
      state.guides.forEach((g, i) => {
        const x = g.x - p.x,
          z = g.z - p.z,
          behind = -(x * dx + z * dz);
        if (Math.hypot(x, z) < 0.71 || (behind > 0.15 && behind < 5.9 && Math.abs(x * dz - z * dx) < 1.02))
          guides[i].snake.visible = false;
      });
    framing(camera, target, p, view);
    frameHarbor(camera, target, p, view);
    follow(camera, target, decodeMotion(state.motions, p), view);
    chase(camera, target, p, view, flight);
    clearJetty(scene, camera.position, target, p, view);
    camera.lookAt(target);
    routeView.update(camera, view.low);
    mountains();
    skyline();
    view.study?.draw(scene, camera, time);
    art.setup(state, view, time);
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
  }
  return { scene, camera, draw, art, routeView };
}
function preparedView(canvas, approved) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: "low-power",
  });
  const created = performance.now();
  const { scene, camera, draw, art, routeView } = buildScene(approved);
  canvas.dataset.buildMs = Math.round(performance.now() - created);
  canvas.dataset.cast = "ready";
  const effects = effectPass(renderer, camera),
    detail = detailBudget(canvas, effects);
  const frames = startup(canvas, interactiveFrames(renderer.getContext(), canvas)),
    sun = daylight();
  let w = 0,
    h = 0;
  return {
    render(state, view, time) {
      const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
      if (!aspect) return;
      const tier = detail.select(view, frames);
      const scale = Math.min(
        1.5,
        devicePixelRatio,
        tier.limit / Math.max(canvas.clientWidth, canvas.clientHeight),
      );
      const width = Math.round(canvas.clientWidth * scale),
        height = Math.round(canvas.clientHeight * scale);
      if (!frames.begin(state, view, width, height)) return;
      if (w !== width || h !== height) {
        w = width;
        h = height;
        renderer.setSize(w, h, false);
        camera.aspect = aspect;
        camera.fov = clamp(64 / aspect, 60, 81);
        camera.updateProjectionMatrix();
      }

      const first = !canvas.dataset.submitted,
        t0 = first ? performance.now() : 0;
      draw(state, view, time);
      const t1 = first ? performance.now() : 0;
      art.prepare(renderer, tier.compact ? { ...view, low: true } : view, time);
      const t2 = first ? performance.now() : 0;
      sun.render(renderer, scene, camera, tier.compact);
      if (first)
        Object.assign(canvas.dataset, {
          poseMs: Math.round(t1 - t0),
          waterMs: Math.round(t2 - t1),
          renderMs: Math.round(performance.now() - t2),
          programs: renderer.info.programs.length,
          triangles: renderer.info.render.triangles,
          startWidth: w,
          startHeight: h,
        });
      effects.draw(state, time, tier.active);
      frames.submit();
      detail.submitted();
    },
    dispose() {
      sun.dispose();
      frames.dispose();
      routeView.dispose();
      art.dispose();
      effects.dispose();
      const all = new Set();
      scene.traverse((m) => {
        if (m.skeleton) all.add(m.skeleton);
        if (m.geometry) all.add(m.geometry);
        if (m.material) all.add(m.material);
        if (m.material?.bumpMap) all.add(m.material.bumpMap);
        if (m.isInstancedMesh) all.add(m);
      });
      for (const x of all) x.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

import { deferredView } from "./traverse/loader.js";
import { fetchCast } from "./lake/cast.js";
export function renderView(canvas) {
  return deferredView(canvas, (signal) => fetchCast(__CAST_FILES__, signal), preparedView);
}
