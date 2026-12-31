import { framePacer } from "./pacing.js";

// A panel owns one graphics queue. Input sampling, state updates and Meet
// media run independently. Do not retain snapshots while a device is busy.
export function interactiveFrames(gl, canvas, now = () => performance.now()) {
  const stats = canvas.dataset;
  const queue = framePacer(gl, stats, now);
  const scope = new AbortController();
  const options = { capture: true, passive: true, signal: scope.signal };
  const root = canvas.closest("#world-panel") ?? canvas;
  let closed = false,
    drawingAt = 0,
    allowAt = 0,
    slow = false,
    fast = 0;
  let waits = 0,
    blocked = 0,
    lastStill;

  // A press and a release can arrive in separate browser tasks. Leave time
  // for hit testing, focus, click and accessibility activation between frames.
  const yieldToInput = (e) => {
    if (!e.target.closest?.("button, .stick, [role=button]")) return;
    if (e.type === "pointerover" && !slow) return;
    allowAt = Math.max(allowAt, now() + (slow ? 165 : 32));
  };
  for (const event of ["pointerover", "pointerdown", "pointerup", "click", "keydown"])
    root.addEventListener(event, yieldToInput, options);

  function pressure() {
    slow = true;
    fast = 0;
    stats.budget = "adaptive";
  }
  stats.budget = "native";
  return {
    limit(low) {
      // Preserve the canvas aspect, all actors, shadows, FX and controls.
      // Only the drawing buffer is capped when the measured work is too slow.
      return slow ? (low ? 640 : 1024) : low ? 840 : 1520;
    },
    begin(state, view, width, height) {
      if (closed) return false;
      const t = now();
      if (lastStill !== undefined && lastStill !== view.still)
        allowAt = Math.max(allowAt, t + (slow ? 260 : 32));
      lastStill = view.still;
      if (t < allowAt) return false;
      if (!queue.begin(state, view, width, height)) {
        if (stats.submitted !== stats.presented) {
          waits++;
          if (t - drawingAt > 120) pressure();
        }
        return false;
      }
      drawingAt = t;
      return true;
    },
    submit() {
      if (closed) return;
      queue.submit();
      const t = now(),
        work = t - drawingAt;
      if (work > 100) pressure();
      else if (slow && work < 20 && waits === 0) {
        if (++fast >= 30) {
          slow = false;
          stats.budget = "native";
          fast = 0;
        }
      } else fast = 0;
      if (slow) {
        // Yield at least one full input sample after long synchronous work.
        // Never block the browser waiting for a GPU sync object.
        allowAt = Math.max(allowAt, t + Math.min(180, Math.max(32, work * 0.4)));
      }
      blocked = Math.max(blocked, work);
      stats.drawMaxMs = String(Math.round(blocked));
      stats.drawMs = String(Math.round(work));
      stats.fenceWaits = String(waits);
      waits = 0;
    },
    dispose() {
      if (closed) return;
      closed = true;
      scope.abort();
      queue.dispose();
    },
  };
}
