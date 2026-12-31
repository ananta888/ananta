export const roles = Object.freeze(["Ananta", "Luna", "Infinity"]);
export const actions = Object.freeze({
  idle: "Ruhe",
  breathe: "Atmen und Blinzeln",
  listen: "Zuhören",
  speak: "Sprechen",
  move: "Bewegung",
  turn: "Kurve",
  gesture: "Winken",
  joy: "Freude",
  explain: "Erklären",
  change: "Rollenwechsel",
});
const scalar = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
const counter = (n) => Number.isSafeInteger(n) && n >= 0;
const fields = [
  "version",
  "role",
  "generation",
  "seq",
  "action",
  "speech",
  "look",
  "turn",
  "speed",
  "reduced",
];
export function accept(frame, role, generation, last) {
  return (
    frame !== null &&
    typeof frame === "object" &&
    Object.keys(frame).length === fields.length &&
    fields.every((k) => Object.hasOwn(frame, k)) &&
    frame.version === 1 &&
    frame.role === role &&
    counter(frame.generation) &&
    frame.generation === generation &&
    counter(frame.seq) &&
    frame.seq > last &&
    Object.hasOwn(actions, frame.action) &&
    typeof frame.action === "string" &&
    scalar(frame.speech, 0, 1) &&
    scalar(frame.look, -1, 1) &&
    scalar(frame.turn, -1, 1) &&
    scalar(frame.speed, 0, 1) &&
    typeof frame.reduced === "boolean"
  );
}

// Local projections only. No raw Meet, extension or native IPC message crosses this boundary.
export function project(host, ctx, signal) {
  if (!signal || !ctx) return null;
  const { role, generation, seq, reduced = false } = ctx;
  let waving, moving, speaking;
  switch (host) {
    case "meet":
      ({ show: waving, speed: moving, talking: speaking } = signal);
      break;
    case "firefox":
      waving = signal.wave > 0;
      moving = signal.velocity;
      speaking = signal.speaking;
      break;
    case "windows":
      waving = signal.clip === "waving";
      moving = signal.velocity;
      speaking = signal.speaking;
      break;
    default:
      return null;
  }
  if (!Number.isFinite(moving) || typeof speaking !== "boolean" || typeof waving !== "boolean") return null;
  const frame = {
    version: 1,
    role,
    generation,
    seq,
    reduced,
    action: waving ? "gesture" : moving ? "move" : speaking ? "speak" : "idle",
    speed: Math.min(1, Math.abs(moving)),
    turn: 0,
    look: 0,
    speech: speaking ? 1 : 0,
  };
  return accept(frame, role, generation, -1) && roles.includes(role) ? frame : null;
}
