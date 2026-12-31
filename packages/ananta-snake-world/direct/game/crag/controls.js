import { observer } from "../strata/player.js";
import { drawTicks } from "./pick.js";
import { videoStyle } from "./video.js";
import { faceAt, surfaces } from "./surfaces.js";

// Only guide the eye. Facing and walking stay entirely with the player.
export function bearing(p, yaw) {
  const approach = surfaces
    .map((f) => {
      const dx = f.x + f.nx * 0.25 - p.x,
        dz = f.z + f.nz * 0.25 - p.z;
      return { distance: Math.hypot(dx, dz), title: f.title, heading: Math.atan2(dx, -dz) - yaw };
    })
    .sort((a, b) => a.distance - b.distance)[0];
  const direction = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][
    (Math.round((approach.heading * 4) / Math.PI) + 8) % 8
  ];
  return direction + " " + approach.title + " · " + Math.ceil(approach.distance) + " m";
}

export function mountPick(root, canvas, send, view, signal) {
  const style = document.createElement("style");
  style.textContent = pickStyle + videoStyle;
  const button = document.createElement("button");
  button.className = "pickaxe";
  button.type = "button";
  button.hidden = true;
  button.setAttribute("aria-keyshortcuts", "K P");
  const hint = document.createElement("div");
  hint.className = "climb-hint";
  hint.hidden = true;
  hint.setAttribute("role", "status");
  root.append(style, button, hint);
  const jump = root.querySelector(".jump");
  let equipped = false;
  function toggle() {
    if (button.hidden || button.disabled || view.study.active) return;
    canvas.focus({ preventScroll: true });
    send("pick", { out: !equipped });
  }
  button.addEventListener("click", toggle, { signal });
  canvas.addEventListener(
    "keydown",
    (ev) => {
      if (!["KeyK", "KeyP"].includes(ev.code) || ev.ctrlKey || ev.metaKey || ev.altKey || ev.repeat) return;
      ev.preventDefault();
      toggle();
    },
    { signal },
  );
  return {
    update(state) {
      const p = observer(state);
      const [, level, dir, down, denied] = state.gear.find(([id]) => id === p.id);
      const attached = p.mode === "climb" || p.mode === "crest";
      equipped = level === drawTicks && !dir;
      const free =
        !view.study.active &&
        root.dataset.rider !== "true" &&
        root.dataset.lens === "play" &&
        !root.querySelector(".lake-sheet:not([hidden])");
      root.dataset.pick = dir ? "ziehen" : equipped ? "bereit" : "Rucksack";
      root.dataset.hook = down ? "ab" : attached ? "Halt" : "frei";
      root.dataset.refused = String(Boolean(denied));
      button.hidden = !free;
      button.disabled = !!dir;
      button.setAttribute("aria-pressed", String(equipped));
      const label = dir ? "Umgreifen …" : equipped ? "Verstauen · K" : "Klettern · K";
      button.setAttribute(
        "aria-label",
        equipped ? "Spitzhacke verstauen und loslassen" : "Klettermodus · Spitzhacke ziehen",
      );
      if (button.textContent !== label) button.textContent = label;
      const wet = p.mode === "swim" || p.mode === "wade";
      hint.hidden = !free || wet || (!attached && !p.canGrip && !denied && !equipped && !dir);
      if (!free) return;
      if (attached || p.canGrip) {
        jump.disabled = !!dir;
        jump.textContent = attached ? "Loslassen" : "Einhaken";
      }
      const place = faceAt(p, true)?.title ?? "Fels";
      const text = dir
        ? "Spitzhacke umgreifen …"
        : attached
          ? "W/S ↕ · A/D ↔ · Stick lösen für Halt"
          : p.canGrip
            ? equipped
              ? place + " · Einhaken mit Leertaste"
              : place + " · Erst Spitzhacke ziehen"
            : denied
              ? "Griff belegt oder außer Reichweite"
              : bearing(p, view.yaw);
      if (hint.textContent !== text) hint.textContent = text;
    },
  };
}
const pickStyle = `
#world-panel.expedition .actions .jump{min-height:44px;min-width:44px}
#world-panel.expedition > .pickaxe{
  position:absolute; z-index:3; left:14px; bottom:148px; min-width:106px; min-height:48px;
  background:#472d1c; color:#ffe7ab; border:2px solid #eabb62;
  touch-action:manipulation; font-weight:700; padding:6px 10px
}
#world-panel.expedition > .pickaxe[aria-pressed=true]{background:#12474a}
#world-panel.expedition > .climb-hint{
  position:absolute; pointer-events:none; left:50%; transform:translateX(-50%); bottom:72px;
  max-width:min(420px,55%); background:#102f32eb; color:#fff0c7;
  border:1px solid #f6cc83; border-radius:12px; padding:6px 10px; text-align:center;
  font:600 14px/1.24 system-ui
}
#world-panel.expedition > :is(.pickaxe,.climb-hint)[hidden]{display:none}
#world-panel.expedition:has(.climb-hint:not([hidden])) .guide{visibility:hidden}
@media(max-width:960px),(pointer:coarse){
 #world-panel.expedition > .climb-hint{bottom:202px;width:max-content;max-width:88%;font-size:13px}
 .jungle-stage.valley-on #world-panel.expedition > .pickaxe{bottom:218px}
 .jungle-stage.valley-on #world-panel.expedition > .climb-hint{bottom:274px}
}
`;
