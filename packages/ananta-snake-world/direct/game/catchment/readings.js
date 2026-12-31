import * as base from "../meridian/readings.js";
import { regionCard } from "../karst/card.js";
import { limits } from "../karst/cutaway.js";
import { readout } from "../karst/readings.js";
import { index, station, readiness } from "./catalog.js";
import { assessment } from "./actions.js";
import { cycle, stages, darcy } from "./cycle.js";
export { reveal } from "../meridian/readings.js";
export const intro = [...base.intro, station.prompt];
export const notes = [
  ...base.notes,
  "Das Relief zeigt einen Ausschnitt der Spielwelt. Höhen überzeichnet. Offene Ränder und flache Senken bleiben ungeklärt. Der Spalt ist erfunden.",
];
const fmt = (x, n = 2) => Number(x.toFixed(n)).toString().replace(".", ",");
const coordinate = (p) => String.fromCharCode(65 + p.col) + (1 + p.row);
const inventory = (e) => {
  const b = cycle(e.stage, e.infiltration);
  return [
    "Wolke " + b.cloud,
    "Regen " + b.rain,
    "Bach " + b.surface,
    "Untergrund " + b.ground,
    "See " + b.lake,
    "Dampf " + b.vapour,
  ]
    .map((v) => v + " L")
    .join(" · ");
};
function mapText(e) {
  const p = e.map.points[e.cursor];
  const here = coordinate(p) + " · h " + fmt(p.h, 3) + " m";
  if (!e.checked) return here + " · " + e.marked.size + " Markierungen<br>Links Stufenbach · rechts Ostbach";
  const a = assessment(e);
  return (
    here + " → " + p.end + "<br>" + a.hits + " von " + a.expected + " getroffen · " + a.extra + " außerhalb"
  );
}
export function board(e) {
  if (e.index !== index) return base.board(e);
  if (e.page === "map")
    return (
      "<b>Talhöhen · Norden oben</b><div>" +
      mapText(e) +
      "</div><small>" +
      (e.checked ? "Gold trennt die Bäche. Pfeile folgen dem Gefälle." : "Zeichne, was links entwässert.") +
      "</small>"
    );
  if (e.page === "cut") {
    const {
      outlets: [{ rate: surface }, { rate: underground }],
      scenario,
    } = e.cut.view();
    return (
      "<b>" +
      scenario +
      " · 10 L/s = " +
      surface +
      " L/s + " +
      underground +
      " L/s</b><div>▲ Bach " +
      surface +
      " · ○ Spalt " +
      underground +
      " L/s</div><small>" +
      limits +
      "</small>"
    );
  }
  if (e.page === "cycle")
    return (
      "<b>Modell · " +
      stages[e.stage] +
      "</b><div>" +
      inventory(e) +
      "</div><small>Σ 100 L · kein Zeitmaßstab</small>"
    );
  return (
    "<b>Porenprobe · Q = K A Δh/L</b><div>" +
    fmt(darcy(e).litres, 4) +
    " L/s · Δh " +
    fmt(e.drop) +
    " m · L " +
    e.length +
    " m</div><small>Gesättigt und laminar · kein Karstspalt</small>"
  );
}
export function read(e) {
  if (e.index !== index) return base.read(e);
  if (e.page === "map") {
    const path = e.checked
      ? e.map
          .path(e.cursor)
          .map((p) => coordinate(p) + " (" + fmt(p.h, 3) + " m)")
          .join(" → ")
      : "";
    return (
      "<p>" +
      mapText(e) +
      "</p>" +
      (path ? "<p>" + path + "</p>" : "") +
      "<p>Am Rasterpunkt gilt die steilste Abwärtsrichtung unter acht Nachbarn. Geländemodell mit ⅔ m Rasterabstand. Die Bachfläche selbst gehört nicht zur gesuchten Hangfläche.</p>"
    );
  }
  if (e.page === "cut") return "<p>" + readout(e.cut.view()).replaceAll("\n", "<br>") + "</p>";
  if (e.page === "cycle")
    return (
      "<p>" +
      inventory(e) +
      "</p><p>Ein geschlossenes Beispiel mit 100 Litern. Alles Grundwasser tritt hier wieder aus. Die Zwischenvorräte sind keine zusätzlichen Zuflüsse.</p>"
    );
  return (
    "<p>Eigene gesättigte Probe · K = 0,001 m/s · A = 2 m² · Δh = " +
    fmt(e.drop) +
    " m · L = " +
    e.length +
    " m. Q = " +
    fmt(darcy(e).m3s, 7) +
    " m³/s. Δh ist der Verlust an hydraulischer Höhe.</p>"
  );
}
const slider = (key, name, min, max, step, unit) =>
  "<label>" +
  name +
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
  '"></label>';
export function controls(e, b) {
  if (e.index !== index) return base.controls(e, b);
  return [
    b("map", "Relief"),
    b("show", "Schnitt zeigen"),
    b("cycle", "Wasserkreislauf"),
    b("darcy", "Porenprobe"),
    '<div data-page="map">' +
      b("west", "← West") +
      b("north", "↑ Nord") +
      b("south", "↓ Süd") +
      b("east", "→ Ost") +
      b("trace", "Markieren") +
      b("check", "Fläche prüfen", true) +
      b("redraw", "Neu zeichnen") +
      "</div>",
    '<div data-page="cut">' + b("target0", "Fall A") + b("target1", "Fall B") + regionCard() + "</div>",
    '<div data-page="cycle">' +
      b("nextStage", "Nächster Schritt") +
      slider("infiltration", "Versickerung", 0, 100, 5, "%") +
      "</div>",
    '<div data-page="darcy">' +
      slider("drop", "Höhenverlust", 0, 2, 0.1, "m") +
      slider("length", "Probenlänge", 1, 20, 1, "m") +
      "</div>",
  ].join("");
}
export function refresh(e, content, explain) {
  if (e.index !== index) return base.refresh(e, content, explain);
  const act = (k) => content.querySelector('[data-act="' + k + '"]');
  const trial = e.cut.view();
  const activeTip = {
    map: station.task,
    cut: "Vergleiche A und B am Fels. Wie verändern sich die beiden Ausgänge?",
    cycle: "Verfolge 100 Liter von der Wolke bis zur Kondensation. Tippe auf die goldene Kugel.",
    darcy: "Ziehe am Regler oder tippe die Säule an. Halbiert sich Q bei doppelter Länge?",
  };
  const bubble = content.querySelector(".bubble");
  if (bubble.dataset.pageHint !== e.page) {
    bubble.lastChild.textContent = activeTip[e.page];
    bubble.dataset.pageHint = e.page;
  }
  for (const node of content.querySelectorAll("[data-page]")) node.hidden = node.dataset.page !== e.page;
  act("show").disabled = !e.checked;
  act("cycle").disabled = act("darcy").disabled = !e.checked || !trial.compared;
  act("check").disabled = e.checked || !e.marked.size;
  act("trace").disabled = e.checked || !!e.map.points[e.cursor].channel;
  act("trace").textContent = e.marked.has(e.cursor) ? "Entfernen" : "Markieren";
  for (const k of ["map", "show", "cycle", "darcy"])
    act(k).setAttribute("aria-pressed", String((k === "show" ? "cut" : k) === e.page));
  for (const k of [0, 1]) act("target" + k).setAttribute("aria-pressed", String(trial.scenario === "AB"[k]));
  for (const el of content.querySelectorAll("[data-param]")) {
    el.value = e[el.dataset.param];
    const text = fmt(e[el.dataset.param]) + " " + el.dataset.unit;
    el.parentElement.querySelector("output").textContent = text;
    el.setAttribute("aria-valuetext", text);
  }
  explain.disabled = !readiness(e);
  content.querySelector(".study-read").innerHTML = read(e);
  const info = content.querySelector(".study-info");
  const message = !e.checked
    ? "Tippen oder streichen. Alternativ die Richtungstasten im Feldbuch und „Markieren“ wählen."
    : trial.phase !== "measure"
      ? "Öffne jetzt den Schnitt."
      : !trial.compared
        ? "Tippe beide goldenen Griffe an."
        : !e.cycleDone
          ? "Gehe im Kreislauf bis zur Kondensation."
          : "Versuch bereit. Du kannst noch die Porenprobe verändern.";
  if (info.textContent !== message) info.textContent = message;
}
