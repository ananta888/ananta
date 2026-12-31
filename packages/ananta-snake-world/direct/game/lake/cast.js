import * as T from "three";
import { performer } from "../../../characters/assets/stage.js";
import { useSeat } from "../../../characters/assets/seat-fit.js";
import { names } from "../valley.js";
import { lakeScene } from "./scene.js";
import { validLake } from "./quests.js";

const ids = names.map((name) => name.toLowerCase());

// Fetch only the fixed, content-addressed resources from this application.
// SRI runs before any bytes enter the GLB parser. No membership credentials.
export async function fetchCast(files, signal, request = fetch) {
  const read = async (id) => {
    const { name, integrity, bytes } = files[id];
    const response = await request("/" + name, {
      signal,
      integrity,
      credentials: "omit",
      mode: "same-origin",
      redirect: "error",
      referrerPolicy: "no-referrer",
    });
    if (!response.ok) throw Error("Figur fehlt");
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength !== bytes) throw Error("Unvollständige Figur");
    return buffer;
  };
  const assets = await Promise.all([...ids, "turtle", "guardian", "fit"].map(read));
  signal.throwIfAborted();
  const fit = new Float32Array(assets.pop());
  const actors = await Promise.all(assets.map((b) => performer(b, "shore")));
  signal.throwIfAborted();
  const [turtle, guardian] = actors.splice(3);
  const pair = useSeat(turtle, guardian, fit);
  turtle.scene.name = "turtle";
  guardian.scene.name = "guardian";
  return { actors, pair };
}

// Standard guide port. Preserve the authoritative paths, visibility and
// camera occlusion of the base game, including its 0.78 outer scale.
export function shoreGuide(actor, i) {
  const snake = new T.Group();
  actor.pose(0);
  const box = new T.Box3().setFromObject(actor.scene, true);
  const scale = [2.19, 2.13, 2.04][i] / (0.78 * (box.max.z - box.min.z));
  const model = actor.scene;
  model.scale.setScalar(scale);
  model.position.y = -box.min.y * scale;
  model.rotation.y = -Math.PI / 2;
  model.name = ids[i];
  snake.add(model);
  return {
    snake,
    pose(time) {
      actor.pose((time + i * 1.41) % 8);
    },
  };
}

export function lakeCast({ scene, camera, canvas, guides, files, load = fetchCast }) {
  const controller = new AbortController();
  let draw,
    started = false,
    timeout;
  async function begin() {
    started = true;
    canvas.dataset.cast = "loading";
    timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const { actors, pair } = await load(files, controller.signal);
      controller.signal.throwIfAborted();
      const trio = actors.map(shoreGuide);
      draw = lakeScene(scene, pair, camera);
      for (const [i, actor] of trio.entries()) {
        guides[i].snake.visible = false;
        guides[i] = actor;
        scene.add(actor.snake);
      }
      canvas.dataset.cast = "ready";
    } catch {
      if (canvas.isConnected) canvas.dataset.cast = "fallback";
    } finally {
      clearTimeout(timeout);
    }
  }
  return {
    render(state, view, time) {
      if (!validLake(state)) return;
      if (!started) void begin();
      draw?.(state, view, time);
    },
    dispose() {
      clearTimeout(timeout);
      controller.abort();
    },
  };
}
