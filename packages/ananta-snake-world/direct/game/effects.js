import { destination, terrain } from "./valley.js";

// Optional, self-hosted pass in Three's context. No second canvas, scheduler or audio.
export function effectPass(
  renderer,
  camera,
  load = async () => {
    if (typeof __VALLEY_FX__ === "undefined") return createEffects();
    const url = __VALLEY_FX__;
    return (await import(url)).createEffects();
  },
) {
  let pending = false,
    closed = false,
    runtime,
    context,
    ring,
    previous,
    last,
    water = -Infinity;
  const canvas = renderer.domElement;
  function release() {
    const c = context;
    context = null;
    try {
      if (c?.nativeptr) {
        c.stopAll();
        if (ring?.isLoaded) c.releaseEffect(ring);
      }
    } finally {
      if (c) runtime.releaseContext(c);
      ring = runtime = null;
    }
  }
  function stop(reason) {
    closed = true;
    try {
      release();
    } catch {
      /* Context may already have been lost. */
    }
    canvas.dataset.fxPhase = canvas.dataset.effects = reason;
  }
  async function begin() {
    pending = true;
    const start = performance.now();
    canvas.dataset.fxPhase = "loading";
    try {
      const data = await load();
      if (closed) return;
      const loaded = performance.now();
      canvas.dataset.fxLoadMs = String(Math.round(loaded - start));
      canvas.dataset.fxPhase = "initializing";
      runtime = data.runtime;
      context = runtime.createContext();
      context.init(renderer.getContext(), {
        instanceMaxCount: 192,
        squareMaxCount: 512,
        enableExtensionsByDefault: false,
      });
      ring = context.loadEffect(data.ring, 0.28);
      if (!ring.isLoaded || !ring.nativeptr || ring.resources.length) throw Error("ring");
      canvas.dataset.fxInitMs = String(Math.round(performance.now() - loaded));
      canvas.dataset.fxPhase = "ready";
      renderer.resetState();
    } catch {
      stop("unavailable");
    }
  }
  function splash(x, y, z, color) {
    const handle = context.play(ring, x, y, z);
    if (!handle) return;
    handle.setRotation(Math.PI / 2, 0, 0);
    handle.setAllColor(...color);
    canvas.dataset.pulses = String(1 + Number(canvas.dataset.pulses ?? 0));
  }
  return {
    prepare() {
      if (!pending && !closed) void begin();
    },
    draw(state, time, enabled) {
      if (closed) return;
      if (!enabled) {
        if (context && last !== undefined) context.stopAll();
        last = undefined;
        water = -Infinity;
        previous = state.progress;
        return;
      }
      if (!pending) void begin();
      if (!context) return;
      try {
        if (time - water > 1.3) {
          const x = [-7, -2, 6][Math.floor(time / 1.3) % 3];
          splash(x, 0.98, -24.95, [140, 235, 255, 190]);
          water = time;
        }
        if (previous !== undefined && previous < state.progress) {
          const goal = destination({ ...state, progress: state.progress - 1 });
          if (goal) splash(goal.x, (goal.y ?? terrain(goal.x, goal.z)) + 0.22, goal.z, [255, 203, 75, 255]);
        }
        previous = state.progress;
        context.setProjectionMatrix(camera.projectionMatrix.elements);
        context.setCameraMatrix(camera.matrixWorldInverse.elements);
        context.update(last === undefined ? 1 : Math.min(5, (time - last) * 60));
        last = time;
        context.draw();
        canvas.dataset.effects = "effekseer";
        if (canvas.dataset.fxPhase !== "drawn") canvas.dataset.fxPhase = "drawn";
      } catch {
        stop("unavailable");
      } finally {
        renderer.resetState();
      }
    },
    dispose: () => stop("closed"),
  };
}
