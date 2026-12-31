import { limits } from "./cutaway.js";

// The same two readings drive the labels at the rock and the reading view.
// Only fixed copy and values from comparison().view() enter this text.
export function gauges(view) {
  if (view.phase !== "measure") return [];
  return view.outlets.map(({ label, line, marker, rate, litres }) => ({
    label,
    line,
    marker,
    text: label + " · " + rate + " L/s · " + litres + " L in " + view.seconds + " s",
  }));
}
export function readout(view) {
  const rows = gauges(view);
  if (!rows.length) return "";
  return [
    limits,
    "Fall " + view.scenario + " · Zufluss " + view.inlet + " L/s",
    ...rows.map((r) => (r.marker === "triangle" ? "▲ ━ " : "○ ┄ ") + r.text),
    "Am Modellrand gezählt. Der spätere Quellaustritt zählt kein zweites Mal.",
  ].join("\n");
}
