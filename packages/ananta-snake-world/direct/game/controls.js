import { clamp } from "./valley.js";
export function controls(canvas, pad, view, act, signal) {
  const keys = new Set(),
    opts = { signal };
  let touchX = 0,
    touchZ = 0,
    look,
    stick,
    jump = false,
    previous = false;
  const reset = () => {
    keys.clear();
    look = stick = null;
    touchX = touchZ = 0;
    jump = false;
    pad.firstElementChild.style.transform = "";
  };
  window.addEventListener("blur", reset, opts);
  document.addEventListener("visibilitychange", reset, opts);
  canvas.addEventListener(
    "keydown",
    (event) => {
      if (event.altKey || event.metaKey || event.ctrlKey) return;
      const k = event.code;
      if (
        ![
          "KeyW",
          "KeyS",
          "KeyA",
          "KeyD",
          "KeyE",
          "Space",
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
        ].includes(k)
      )
        return;
      event.preventDefault();
      if (k === "KeyE" && !event.repeat) act();
      if (k === "Space" && !event.repeat) jump = true;
      keys.add(k);
    },
    opts,
  );
  // Focusing the pad can blur the canvas after pointerdown. Releasing
  // keyboard state must not cancel the independently captured thumb.
  canvas.addEventListener(
    "blur",
    () => {
      keys.clear();
      look = null;
      jump = false;
    },
    opts,
  );
  window.addEventListener("keyup", (e) => keys.delete(e.code), opts);
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (look) return;
      canvas.focus({ preventScroll: true });
      canvas.setPointerCapture(e.pointerId);
      look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    },
    opts,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (look?.id !== e.pointerId) return;
      view.yaw += (e.clientX - look.x) * 0.006;
      view.pitch = clamp(view.pitch - (e.clientY - look.y) * 0.005, -0.55, 0.49);
      look.x = e.clientX;
      look.y = e.clientY;
    },
    opts,
  );
  canvas.addEventListener("lostpointercapture", () => (look = null), opts);
  function drag(e) {
    if (e.pointerId !== stick) return;
    const rect = pad.getBoundingClientRect();
    const x = (e.clientX - rect.left - rect.width / 2) / 34,
      z = (e.clientY - rect.top - rect.height / 2) / 34;
    const length = Math.max(1, Math.hypot(x, z));
    touchX = x / length;
    touchZ = z / length;
    pad.firstElementChild.style.transform = "translate(" + touchX * 31 + "px," + touchZ * 31 + "px)";
  }
  pad.addEventListener(
    "pointerdown",
    (e) => {
      if (stick != null) return;
      pad.setPointerCapture(e.pointerId);
      stick = e.pointerId;
      drag(e);
    },
    opts,
  );
  pad.addEventListener("pointermove", drag, opts);
  function releaseStick(e) {
    if (e.pointerId !== stick) return;
    stick = null;
    touchX = touchZ = 0;
    pad.firstElementChild.style.transform = "";
  }
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
    pad.addEventListener(event, releaseStick, opts);
  const pressed = (k) => Number(keys.has(k));
  return {
    jump() {
      jump = true;
    },
    read() {
      if (view.study?.active) reset();
      view.yaw += 0.15 * (pressed("ArrowRight") - pressed("ArrowLeft"));
      view.yaw = Math.atan2(Math.sin(view.yaw), Math.cos(view.yaw));
      const dx = pressed("KeyD") - pressed("KeyA") + touchX;
      const dz = pressed("KeyS") - pressed("KeyW") + pressed("ArrowDown") - pressed("ArrowUp") + touchZ;
      const moving = !!(dx || dz || jump),
        send = moving || previous;
      previous = moving;
      if (!send) return null;
      const scale = 1 / Math.max(1, Math.hypot(dx, dz)),
        c = Math.cos(view.yaw),
        s = Math.sin(view.yaw);
      const input = {
        x: clamp((c * dx - s * dz) * scale, -1, 1),
        z: clamp((s * dx + c * dz) * scale, -1, 1),
        yaw: view.yaw,
        jump,
      };
      jump = false;
      return input;
    },
  };
}
