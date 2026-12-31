import * as previous from "../strata/catalog.js";
import { comparison, prompt } from "../karst/cutaway.js";
import { drainage } from "./drainage.js";
import { terrain } from "../valley.js";
export { levels, site, step } from "../strata/catalog.js";

export const index = previous.stations.length;
export const station = {
  id: "G03",
  name: "Fels untersuchen",
  place: "Am Ostufer beim Zusammenfluss",
  x: 13,
  y: 0.49,
  z: -22,
  radius: 1.35,
  prompt: "Wo bleiben die zehn Liter?",
  question: prompt.question,
  choices: prompt.choices,
  answer: 0,
  task: "Zeichne das Gebiet des Stufenbachs auf das Relief. Prüfe deinen Umriss und öffne dann den Fels.",
  why: "Im zweiten Fall fließen fünf Liter pro Sekunde mehr unterirdisch und ebenso viel weniger im Bach. Die Summe bleibt gleich.",
  lessons: [
    "Folge den Dreiecken am Bach und den Ringen im Spalt. Beide Wege verlassen den Fels.",
    "Multipliziere L/s mit 60 Sekunden. Aus 10 L/s werden 600 Liter in einer Minute.",
    "Nur für die gesättigte Porenprobe bei laminarer Strömung gilt hier Q = K · A · Δh / L. Δh ist der Verlust an hydraulischer Höhe in Flussrichtung.",
    "Porosität ist ein Volumenanteil. Die Leitfähigkeit K beschreibt, wie leicht Wasser durch die Probe fließt. Eine Öffnungsweite allein bestimmt K nicht.",
    "Die Wasserscheide im Relief begrenzt nur den oberirdischen Abfluss. Gleiche Gesamtraten belegen keinen unterirdischen Weg. Dafür fehlen unabhängige Beobachtungen des Wasserwegs.",
  ],
  transfer: "10 L/s kommen an, 2 L/s bleiben im Bach. Wie viel verlässt den Schnitt unterirdisch?",
  options: ["3 L/s", "8 L/s", "12 L/s"],
  correct: 1,
  hint: "Ziehe den Bach vom gesamten Zufluss ab. Zähle die Quelle nicht noch einmal.",
  refs: [
    ["LfU · Karst", "https://www.lfu.bayern.de/boden/bodenreise/06_br/index.htm#karstlandschaften"],
    ["USGS · Darcy, S. 6", "https://pubs.usgs.gov/pp/1331/report.pdf#page=6"],
  ],
};
export const stations = [...previous.stations, station];
export const intro = [...previous.intro, station.prompt];
export const narrator = (e) => (e.index === index ? prompt.speaker : previous.narrator(e));
export function experiment(id, level = 0, sample = terrain) {
  if (id !== index) return previous.experiment(id, level);
  return {
    index,
    level,
    phase: "predict",
    guess: null,
    choice: null,
    revision: 0,
    playing: false,
    map: drainage(sample),
    marked: new Set(),
    checked: false,
    handle: 0,
    cursor: 44,
    cut: comparison(),
    page: "map",
    stage: 0,
    infiltration: 40,
    cycleDone: false,
    K: 0.001,
    drop: 0.5,
    area: 2,
    length: 10,
  };
}
export function readiness(e) {
  if (e.index !== index) return previous.readiness(e);
  return e.checked && e.cut.view().compared && e.cycleDone;
}
export function outcome(e, rows) {
  return e.index === index ? { answer: station.answer, why: station.why } : previous.outcome(e, rows);
}
