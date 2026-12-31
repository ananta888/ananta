import { readBird, canBoard, airborne } from "./route.js";
import { clamp } from "../traverse/route.js";
export function axes(input, yaw, rise) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    { x, z } = input ?? { x: 0, z: 0 };
  return { turn: clamp(c * x + s * z, -1, 1), power: clamp(s * x - c * z, -1, 1), rise };
}
export function flightControls(root, canvas, view, send, focus, signal) {
  const el = (q) => root.querySelector(q);
  const controls = el(".actions");
  const jump = el(".jump"),
    use = el(".use");
  const held = new Set();
  const make = (key, label) => {
    const b = document.createElement("button");
    b.type = "button";
    b.hidden = true;
    b.className = key;
    b.textContent = label;
    b.style.touchAction = "none";
    controls.append(b);
    return b;
  };
  const up = make("ascend", "↑ Steigen"),
    down = make("descend", "↓ Sinken"),
    ride = make("ride", "Aufsteigen"),
    exit = make("dismount", "Absteigen");
  let mode = "",
    mine = false,
    action = "",
    level = 0,
    quest;
  const opts = { signal };
  for (const [b, key] of [
    [up, "Space"],
    [down, "ShiftLeft"],
  ]) {
    b.addEventListener(
      "pointerdown",
      (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        held.add(key);
      },
      opts,
    );
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
      b.addEventListener(name, () => held.delete(key), opts);
  }
  function act(action) {
    if (action) send("ride", { action });
    focus();
  }
  ride.onclick = () => act(action);
  exit.onclick = () => act("exit");
  canvas.addEventListener(
    "keydown",
    (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if ((e.code === "KeyF" && action) || (e.code === "KeyX" && mine && mode === "seated")) {
        e.preventDefault();
        if (!e.repeat) act(e.code === "KeyF" ? action : "exit");
      }
      if (mine && ["ShiftLeft", "ShiftRight", "Space"].includes(e.code)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        held.add(e.code);
      }
    },
    { capture: true, signal },
  );
  window.addEventListener("keyup", (e) => held.delete(e.code), opts);
  for (const [target, key] of [
    [window, "blur"],
    [document, "visibilitychange"],
    [canvas, "blur"],
  ]) {
    target.addEventListener(key, () => held.clear(), opts);
  }
  const set = (selector, text) => {
    if (el(selector).textContent !== text) el(selector).textContent = text;
  };
  return {
    wrap(input) {
      return {
        read() {
          const m = input.read();
          if (!mine) return m;
          if (!["flap", "glide", "launch"].includes(mode) || document.hidden) return null;
          const rise = Number(held.has("Space")) - Number(held.has("ShiftLeft") || held.has("ShiftRight"));
          return axes(m, view.yaw, rise);
        },
      };
    },
    move(op, body) {
      if (mine) send("fly", body);
      else send(op, body);
    },
    update(state) {
      const b = readBird(state.eagle),
        p = state.players.find((p) => p.id === state.self);
      const was = mine;
      mine = b.owner === p.id;
      mode = b.mode;
      if (was !== mine) {
        if (mine) quest = el("h2").textContent;
        else if (quest) set("h2", quest);
        held.clear();
        view.first = false;
        set(".camera", "Ich-Sicht");
      }
      const mounted = mine && mode === "seated";
      const flies = mine && ["flap", "glide"].includes(mode);
      const ready = state.lift === 32 && canBoard(p, b);
      action = ready ? "mount" : mounted ? "launch" : flies ? "land" : "";
      ride.hidden = !action;
      exit.hidden = !mounted;
      jump.hidden = mine;
      up.hidden = down.hidden = !flies;
      if (mine) use.hidden = true;
      else if (was) use.hidden = state.progress >= 7;
      el(".camera").disabled = mine;
      root.dataset.eagle = mode;
      root.dataset.rider = String(mine);
      if (!mine && !ready) return;
      const title = ready ? "Aufsteigen" : mounted ? "Abheben" : "Landen";
      if (ride.textContent !== title) ride.textContent = title;
      set(
        ".keys",
        ready
          ? "F · Aufsteigen"
          : mounted
            ? "F · Abheben     X · Absteigen"
            : "A/D · Kurve     W/S · Tempo     Leertaste / Umschalt · Höhe     F · Landen",
      );
      if (ready) {
        el(".guide").hidden = false;
        set(".distance", "Sonnenadler · Aufsteigen");
        return;
      }
      const name = {
        mount: "Aufsitzen",
        seated: "Im Sattel",
        launch: "Start",
        flap: "Flügelschlag",
        glide: "Gleitflug",
        approach: "Zum Landeplatz",
        land: "Landeanflug",
        exit: "Absteigen",
      }[mode];
      set(".zone", "Sonnenadler · " + name);
      set("h2", mounted ? "Bereit zum Abflug" : "Über dem Wasserfallsee");
      level = Math.round(b.y);
      set(
        ".distance",
        airborne(mode)
          ? level + " m · " + (level < 22 ? "Vor dem Grat steigen" : "Grat in Sicht")
          : "Am Quellfels",
      );
      root.querySelector(".guide").hidden = false;
    },
  };
}
