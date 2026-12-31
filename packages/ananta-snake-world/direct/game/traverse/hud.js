import { decodeMotion, route } from "./route.js";
export function trail(state, root, set, view) {
  const p = decodeMotion(
    state.motions,
    state.players.find((a) => a.id === state.self),
  );
  const { mode, canGrip } = p;
  root.dataset.gait = mode;
  root.dataset.grip = String(canGrip);
  root.dataset.height = String(p.y);
  const action = canGrip
    ? "Klettern"
    : ["climb", "crest"].includes(mode)
      ? "Loslassen"
      : mode === "swim"
        ? "Schub"
        : "Sprung";
  set(".jump", action);
  root.querySelector(".jump").disabled = false;
  set(".keys", "K · Klettern     WASD · Bewegen     Leertaste · " + action + "     E · Aktion");
  if (mode === "swim" || mode === "wade") {
    root.dataset.zone = "Wasserfallsee";
    set(".zone", "Wasserfallsee  ·  " + state.players.length + " im Tal");
  }
  if (state.lift !== 32) return;
  if (state.progress === 2 && Math.abs(p.x) < 2.2 && p.z > 19) {
    set(".distance", "Brücke oder rechts zum See");
  }
  const onTop = p.y >= route.top - 0.1 && p.z < route.front;
  const optional = p.x > 2.2 && p.x < 12 && p.z < 23;
  if (!optional) return;
  const x = route.x - p.x,
    z = (p.z > 19 ? 19 : route.front) - p.z;
  const heading = Math.atan2(x, -z) - view.yaw;
  const next = onTop
    ? "Quellfels · Oben angekommen"
    : canGrip
      ? "Am Fels · Jetzt klettern"
      : mode === "climb"
        ? "Aufstieg · Griff für Griff"
        : mode === "crest"
          ? "Über die Kante"
          : mode === "swim"
            ? "Schwimmen · Zum Nordufer"
            : mode === "wade"
              ? "Am Ufer · Waten"
              : p.z > 16
                ? "Zum Wasser · Türkise Lichter"
                : "Zu den goldenen Griffen";
  set(".distance", next);
  root.querySelector(".needle").style.transform = "rotate(" + (heading - Math.PI / 2) + "rad)";
  root.querySelector(".guide").hidden = false;
}
