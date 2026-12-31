// Optional measurement within G03. The host owns E/touch, proximity, level
// selection, transfer and progress. This module owns only one local comparison.
import { minute } from "./balance.js";
export const prompt = Object.freeze({
  speaker: "Vasuki",
  action: "Fels untersuchen",
  question:
    "Im Bach fließt weniger Wasser. Kann insgesamt trotzdem gleich viel Wasser aus dem Schnitt fließen?",
  choices: Object.freeze(["Ja", "Nein", "Noch unsicher"]),
});
export const limits = "Fiktives Modell · stationär · keine Verluste · keine Speicherung";
export function comparison() {
  let prediction = null;
  let active = null;
  const seen = new Set();
  return {
    predict(choice) {
      if (prediction !== null || !Number.isInteger(choice) || !Object.hasOwn(prompt.choices, choice))
        return false;
      prediction = choice;
      return true;
    },
    show(scenario) {
      if (prediction === null) return false;
      const reading = minute(scenario);
      active = reading;
      seen.add(scenario);
      return true;
    },
    // This projection intentionally omits the player's prediction and any IDs.
    view() {
      if (!active) return { phase: prediction === null ? "predict" : "reveal" };
      const { scenario, seconds, inlet, surface, underground, surfaceLitres, undergroundLitres } = active;
      return {
        phase: "measure",
        scenario,
        seconds,
        inlet,
        compared: seen.size === 2,
        outlets: [
          { label: "Bach", line: "solid", marker: "triangle", rate: surface, litres: surfaceLitres },
          {
            label: "Untergrund",
            line: "dashed",
            marker: "ring",
            rate: underground,
            litres: undergroundLitres,
          },
        ],
      };
    },
    reset() {
      prediction = active = null;
      seen.clear();
    },
  };
}
