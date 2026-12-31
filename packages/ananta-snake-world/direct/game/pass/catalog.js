import * as base from "../catchment/catalog.js";
import { sample } from "./rocks.js";
export { levels, site, step } from "../catchment/catalog.js";
export const index = base.stations.length;
const source = (chapter) => "https://opentextbc.ca/physicalgeology2ed/chapter/" + chapter + "/";
export const station = {
  id: "G04",
  name: "Gebirge formen",
  place: "Westpass hinter der Bayes-Probe",
  x: -23.55,
  y: 0.48,
  z: -22,
  radius: 1.45,
  prompt: "Muss jeder Stein schmelzen?",
  question: "Kurma zeigt dir einen Magmatit. Kann daraus ein anderes Gestein werden, ohne dass er schmilzt?",
  choices: ["Ja, im festen Zustand", "Nein, nur über Schmelze", "Nur durch Erstarren"],
  answer: 0,
  task: "Finde zwei Wege ab derselben Gesteinsart. Untersuche dann den Gebirgsschnitt.",
  why: "Bei der Metamorphose verändert sich festes Gestein. Schmelzen und erneutes Erstarren sind ein anderer Weg.",
  lessons: [
    "Die helle Lage hilft beim Vergleichen. Verfolge sie mit dem Finger vom linken zum rechten Rand.",
    "Im Faltenmodell bleibt die Lage zusammenhängend. Bei der Aufschiebung ist sie am Bruch versetzt.",
    "Die Enden rücken von 10 auf 8 km zusammen. Die Änderung der Breite beträgt −2 km, also −20 %. Das ist keine Messung der gekrümmten Schichtlänge.",
    "ρ = m / V misst Dichte. Der Betrag der mittleren Normalspannung ist F / A. Die Dehnung ε = ΔL / L₀ ist dimensionslos.",
    "Temperatur, Material und Verformungsgeschwindigkeit beeinflussen, ob ein Gestein bricht oder sich verformt. Aus dem Schnitt allein folgen weder Spannungsfeld noch Alter.",
  ],
  transfer: "Ein zweiter Ausschnitt wird von 5 auf 4 km verkürzt. Wie groß ist ε?",
  options: ["−1 km", "−0,2", "0,8"],
  correct: 1,
  hint: "Teile die Änderung −1 km durch die ursprünglichen 5 km.",
  refs: [
    ["Earle · Gesteinskreislauf", source("3-1-the-rock-cycle")],
    ["Spannung und Dehnung", source("12-1-stress-and-strain")],
    ["Falten", source("12-2-folding")],
    ["Verwerfungen", source("12-3-fracturing-and-faulting")],
  ],
};
export const stations = [...base.stations, station],
  intro = [...base.intro, station.prompt];
export const narrator = (e) => (e.index === index ? "Kurma" : base.narrator(e));
export function experiment(id, level = 0, terrain) {
  if (id !== index) return base.experiment(id, level, terrain);
  return {
    index,
    level,
    phase: "predict",
    guess: null,
    choice: null,
    revision: 0,
    playing: false,
    page: "rock",
    handle: 0,
    ...sample(),
    form: "fold",
    time: 0,
    raised: false,
    eroded: false,
    mass: 270,
    force: 2000,
    seen: new Set(),
  };
}
export const readiness = (e) =>
  e.index === index
    ? e.results.length >= 2 && ["fold", "fault", "raise", "erode"].every((k) => e.seen.has(k))
    : base.readiness(e);
export const outcome = (e, rows) =>
  e.index === index ? { answer: station.answer, why: station.why } : base.outcome(e, rows);
