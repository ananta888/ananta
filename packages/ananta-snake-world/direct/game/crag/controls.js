import { observer } from "../strata/player.js";
import { drawTicks } from "./pick.js";
import { approachZone } from "../waypost/grip.js";

export function mountPick(root, canvas, send, view, signal) {
  const style = document.createElement("style");
  style.textContent = pickStyle;
  root.append(style);
  const button = document.createElement("button");
  button.className = "pickaxe";
  button.hidden = true;
  button.setAttribute("aria-keyshortcuts", "P");
  const actions = root.querySelector(".actions");
  actions.prepend(button);
  const jump = actions.querySelector(".jump");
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
      if (ev.code !== "KeyP" || ev.ctrlKey || ev.metaKey || ev.altKey || ev.repeat) return;
      toggle();
    },
    { signal },
  );
  return {
    update(state) {
      const p = observer(state);
      const [, level, dir, down, denied] = state.gear.find(([id]) => id === p.id);
      equipped = level === drawTicks && !dir;
      const at = approachZone(p, state.lift);
      const free =
        !view.study.active &&
        root.dataset.rider !== "true" &&
        root.dataset.lens === "play" &&
        !root.querySelector(".lake-sheet:not([hidden])");
      const status = dir ? "ziehen" : equipped ? "bereit" : "Rucksack";
      root.dataset.pick = status;
      root.dataset.hook = down ? "ab" : p.mode === "climb" ? "auf" : "frei";
      root.dataset.refused = String(Boolean(denied));
      button.hidden = !free || p.mode !== "walk" || (!(at && p.canGrip) && !dir && !equipped);
      button.disabled = !!dir;
      button.setAttribute("aria-pressed", String(equipped));
      const label = dir ? "Umgreifen …" : equipped ? "Verstauen · P" : "Spitzhacke · P";
      if (button.textContent !== label) button.textContent = label;
      if (!free) return;
      const hint = (text) => {
        root.querySelector(".distance").textContent = text;
      };
      if (p.mode === "climb") {
        jump.textContent = down ? "Abstieg" : "Absteigen";
        jump.disabled = !!down;
        hint(down ? "Abstieg am Fels" : "Leertaste · Absteigen");
      } else if (p.canGrip) {
        jump.disabled = !!dir;
        hint(
          dir
            ? "Spitzhacke umgreifen"
            : equipped
              ? "Einhaken · Leertaste"
              : denied
                ? "Kein Halt · Erst Spitzhacke ziehen"
                : "Spitzhacke aus dem Rucksack · P",
        );
      }
    },
  };
}

export const pickStyle = `
#world-panel.expedition .actions .pickaxe {
  min-height:48px; background:#472d1c; color:#ffe7ab; border:2px solid #eabb62;
  touch-action:manipulation; font-weight:700; padding:6px 10px
}
#world-panel.expedition .actions .pickaxe[aria-pressed=true]{background:#12474a}
#world-panel.expedition .actions .pickaxe[hidden],
#world-panel.expedition .actions:has(.pickaxe:not([hidden])) .use:disabled{display:none}
#world-panel.expedition[data-refused=true] .distance{color:#ffdc76;font-weight:bold}
`;
