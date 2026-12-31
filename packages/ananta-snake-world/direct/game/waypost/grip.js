import { route } from "../traverse/route.js";
import { observer } from "../strata/player.js";

// A voluntary final approach. Only ordinary move packets go through the existing
// sampler. The authoritative capsule, free hand, grip and jump remain unchanged.
export function approachZone(p, lift) {
  return (
    lift === 32 &&
    p?.mode === "walk" &&
    p.y > 0.08 &&
    p.y < 1.17 &&
    Math.abs(p.x - route.x) <= 1.65 &&
    p.z >= route.front + 0.29 &&
    p.z <= route.front + 3.75
  );
}
export function approachStep(p) {
  const x = route.x - p.x,
    z = route.front + 0.5 - p.z;
  if (p.canGrip || Math.hypot(x, z) < 0.09) return null;
  const scale = Math.min(0.51, 0.42 / Math.hypot(x, z));
  return { x: x * scale, z: z * scale };
}
export function gripGuide(input, view, now = () => performance.now()) {
  let active = false,
    stop = false,
    pose,
    until,
    fresh,
    epoch,
    protectUntil = 0,
    allowed = false;
  function cancel() {
    if (active) stop = true;
    active = false;
  }
  return {
    cancel,
    get active() {
      return active;
    },
    update(p, lift, generation, free) {
      if (epoch !== generation) protectUntil = 0;
      allowed = free && approachZone(p, lift);
      if (!allowed || epoch !== generation || p?.canGrip) cancel();
      pose = p;
      epoch = generation;
      fresh = now();
      return allowed && !p.canGrip;
    },
    toggle() {
      if (active) return cancel();
      if (allowed && !pose.canGrip && now() - fresh < 450) {
        active = true;
        until = now() + 4200;
      }
    },
    read() {
      const manual = input.read();
      if (manual && (manual.x || manual.z || manual.jump)) {
        active = stop = false;
        // The same server action means release after the first grip. A
        // bouncing tap must not drop the climber on the next 100 ms sample.
        if (manual.jump && (pose?.canGrip || pose?.mode === "climb")) {
          if (now() < protectUntil) return { ...manual, jump: false };
          if (pose.mode === "walk") protectUntil = now() + 420;
        }
        return manual;
      }
      if (view.study.active || now() >= until || now() - fresh > 450) cancel();
      if (active) {
        const step = approachStep(pose);
        if (step) return { ...step, yaw: view.yaw, jump: false };
        cancel();
      }
      if (!stop) return manual;
      stop = false;
      return { x: 0, z: 0, yaw: view.yaw, jump: false };
    },
  };
}

export function mountGrip(root, canvas, view, input, signal) {
  const guide = gripGuide(input, view),
    button = document.createElement("button");
  button.className = "approach-grip";
  button.hidden = true;
  button.setAttribute("aria-keyshortcuts", "K");
  root.querySelector(".actions").prepend(button);
  const label = () => {
    button.textContent = guide.active ? "Stopp" : "Zum Griff · K";
  };
  function begin() {
    if (button.hidden || view.study.active) return;
    canvas.focus({ preventScroll: true });
    guide.toggle();
    label();
  }
  button.addEventListener("click", begin, { signal });
  canvas.addEventListener(
    "blur",
    (ev) => {
      if (ev.relatedTarget !== button) guide.cancel();
    },
    { signal },
  );
  canvas.addEventListener(
    "keydown",
    (ev) => {
      if (ev.code === "KeyK" && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        ev.preventDefault();
        begin();
      }
    },
    { signal },
  );
  for (const [target, event] of [
    [window, "blur"],
    [document, "visibilitychange"],
  ])
    target.addEventListener(event, guide.cancel, { signal });
  return {
    input: guide,
    update(state) {
      const p = observer(state);
      const free =
        !view.study.active &&
        root.dataset.rider !== "true" &&
        root.dataset.lens === "play" &&
        !root.querySelector(".lake-sheet:not([hidden])");
      const offered = guide.update(p, state.lift, state.epoch, free);
      if (p?.mode === "climb") root.querySelector(".jump").textContent = "Loslassen";
      button.hidden = !offered;
      if (!offered) return;
      label();
      const near = !approachStep(p);
      button.disabled = near;
      if (near) button.textContent = "Griff belegt";
      root.querySelector(".distance").textContent = near
        ? "Griff noch belegt"
        : guide.active
          ? "Zum Fels · Bewegen bricht ab"
          : "Zum Griff gehen, dann Klettern";
    },
  };
}
