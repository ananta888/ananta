// The circle, its arc and the paired graph use the same angle.
// Only expose the measured identity after the prediction.
import * as previous from "../strata/readings.js";
export { intro, notes, controls, reveal } from "../strata/readings.js";
export function identity(e) {
  if (e.index !== 6 || e.phase === "predict") return "";
  if (e.degrees === 90) return "¼ Runde · 1 × i = i";
  if (e.degrees === 180) return "½ Runde · e<sup>iπ</sup> = −1";
  if (e.degrees === 270) return "¾ Runde · −1 × i = −i";
  if (Math.abs(e.degrees) === 360) return "Ganze Runde · zurück bei 1";
  return "";
}
export function board(e) {
  const original = previous.board(e),
    title = identity(e);
  if (!title) return original;
  const close = original.indexOf("</b>");
  if (close < 3 || !original.startsWith("<b>")) throw Error("Beschriftung des Adlerkreises");
  return "<b>" + title + original.slice(close);
}
function explanation(e) {
  return e.index === 6 && e.degrees === 180 && e.phase !== "predict"
    ? "<p>Von 1 über i nach −1. Zweimal 90° ergeben π Radiant. cos π = −1 und sin π = 0. Darum gilt e<sup>iπ</sup> + 1 = 0. Der Punkt iπ selbst liegt bei (0, π).</p>"
    : "";
}
export const read = (e) => previous.read(e) + explanation(e);
export function refresh(e, content, explain) {
  previous.refresh(e, content, explain);
  const detail = explanation(e);
  if (detail) content.querySelector(".study-read").insertAdjacentHTML("beforeend", detail);
}
