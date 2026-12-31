import * as base from "../catchment/readings.js";
import { index, readiness, station } from "./catalog.js";
import { names, processes } from "./rocks.js";
import { measurements } from "./section.js";
export { reveal } from "../catchment/readings.js";
export const intro = [...base.intro, station.prompt];
export const notes = [
  ...base.notes,
  "Schematischer Schnitt. Keine Altersbestimmung oder Vorhersage von Brüchen. Hebung und Abtrag sind eigene Eingriffe. Die Probe hat keine feste Umwandlungsdauer.",
];
const fmt = (v) => Number(v.toFixed(2)).toLocaleString("de-DE");
const mode = (e) => (e.form === "fold" ? "Faltung" : "Aufschiebung");
export function board(e) {
  if (e.index !== index) return base.board(e);
  if (e.phase === "predict") return "";
  if (e.page === "rock")
    return (
      "<b>Kurmas Probe · " +
      names[e.material] +
      "</b><div>" +
      e.results.length +
      " von 2 Wegen</div><small>" +
      e.hint +
      "</small>"
    );
  const { width, strain } = measurements(e);
  return (
    "<b>" +
    mode(e) +
    " · " +
    fmt(e.time) +
    " Mio. Modelljahre</b><div>10 → " +
    fmt(width) +
    " km · ε = " +
    fmt(strain) +
    "</div><small>" +
    (e.form === "fold" ? "Folge dem hellen Band." : "Suche den Versatz am Bruch.") +
    "</small>"
  );
}
export function read(e) {
  if (e.index !== index) return base.read(e);
  if (e.page === "rock")
    return (
      "<b>" +
      names[e.material] +
      "</b> · " +
      (e.route.map((k) => processes.find((row) => row[0] === k)[1]).join(" → ") || "Frische Probe") +
      "<br>Wege · " +
      (e.results.join(", ") || "noch keiner")
    );
  const { width, strain, stress, density } = measurements(e);
  return (
    mode(e) +
    " · " +
    fmt(width) +
    " km · ε = " +
    fmt(strain) +
    " (" +
    fmt(100 * strain) +
    " %)" +
    (e.level >= 3
      ? "<br>Separate Probe · ρ = " + fmt(density) + " kg/m³ · |σ| = " + fmt(stress) + " MPa"
      : "")
  );
}
function slider(key, title, unit, min, max, step) {
  return (
    "<label>" +
    title +
    ' <output></output><input type="range" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" data-param="' +
    key +
    '" data-unit="' +
    unit +
    '"></label>'
  );
}
export function controls(e, b) {
  if (e.index !== index) return base.controls(e, b);
  return (
    b("rock", "Probe") +
    b("profile", "Gebirgsschnitt") +
    '<div data-lab="rock">' +
    processes.map(([key, label]) => b(key, label)).join("") +
    b("fresh", "Neue Probe") +
    "</div>" +
    '<div data-lab="profile">' +
    b("fold", "Faltung") +
    b("fault", "Aufschiebung") +
    b("raise", "Hebung") +
    b("erode", "Abtrag") +
    b("run", "Zeitraffer") +
    slider("time", "Modellzeit", "Mio. Jahre", 0, 10, 0.5) +
    (e.level >= 3
      ? "<p>Laborprobe · 100 cm³, Druckfläche 10 cm²</p>" +
        slider("mass", "Masse", "g", 100, 400, 10) +
        slider("force", "Druckkraft", "N", 0, 5000, 100)
      : "") +
    "</div>"
  );
}
const steps = [
  ["fold", "Falte bis zum Ende der Modellzeit."],
  ["fault", "Prüfe die Aufschiebung bei 10 Mio. Jahren."],
  ["raise", "Hebe den Block."],
  ["erode", "Trage die oberste Lage ab."],
];
export function refresh(e, content, explain) {
  if (e.index !== index) return base.refresh(e, content, explain);
  const act = (k) => content.querySelector('[data-act="' + k + '"]');
  for (const el of content.querySelectorAll("[data-lab]")) el.hidden = el.dataset.lab !== e.page;
  for (const [k, isOn] of Object.entries({
    rock: e.page === "rock",
    profile: e.page === "profile",
    fold: e.form === "fold",
    fault: e.form === "fault",
    raise: e.raised,
    erode: e.eroded,
    run: e.playing,
  }))
    act(k).setAttribute("aria-pressed", String(isOn));
  act("run").textContent = e.playing
    ? "Pause"
    : matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "Endstand"
      : "Zeitraffer";
  for (const el of content.querySelectorAll("[data-param]")) {
    const v = e[el.dataset.param];
    el.value = v;
    const text = fmt(v) + " " + el.dataset.unit;
    el.parentElement.querySelector("output").textContent = text;
    el.setAttribute("aria-valuetext", text);
  }
  explain.disabled = !readiness(e);
  const task =
    e.results.length < 2
      ? "Versuche feste Umwandlung oder Schmelzen und Erstarren. Starte jeden Weg mit einer neuen Probe."
      : (steps.find(([k]) => !e.seen.has(k))?.[1] ?? "Vergleich fertig. Werte deinen Versuch aus.");
  const msg = content.querySelector(".study-info");
  const feedback = (e.page === "rock" ? e.hint + " " : "") + task;
  if (msg.textContent !== feedback) msg.textContent = feedback;
  content.querySelector(".study-read").innerHTML = read(e);
}
