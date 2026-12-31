import * as previous from "../northpath/catalog.js";
export { levels, site, step } from "../northpath/catalog.js";
import { section, erosion } from "./models.js";
const geology = "https://opentextbc.ca/physicalgeology2ed/chapter/";
const places = [
  {
    id: "M02",
    name: "Adlerkreis",
    place: "Adlerwarte · westlich des Sattels",
    x: 4.38,
    y: 4.65,
    z: -25.22,
    radius: 0.78,
    prompt: "Wo landet eine halbe Drehung?",
    question: "Du beginnst bei 1. Wohin führt eine halbe Drehung gegen den Uhrzeigersinn?",
    choices: ["Zu i", "Zu −1", "Zu iπ"],
    answer: 1,
    task: "Tippe den Zeiger an. Erkunde alle vier Richtungen und schließe die Runde bei 360°.",
    why: "Zweimal mit i multiplizieren ergibt i² = −1. Bei θ = π ist exp(iπ) = −1. Damit verbindet exp(iπ) + 1 = 0 die Zahlen e, i, π, 1 und 0. iπ liegt auf der imaginären Achse. Erst die Exponentialfunktion bildet es auf −1 ab.",
    lessons: [
      "Der Pfeil dreht sich um die Mitte. Er wird dabei nicht länger.",
      "90° sind π/2 Radiant. Nach vier Vierteldrehungen bist du wieder bei 1.",
      "Der x-Wert ist cos θ, der y-Wert sin θ. Ihre Quadrate ergeben zusammen 1.",
      "Für θ = ωt zeigt die Ableitung iω·exp(iθ) tangential. Negatives ω kehrt die Richtung um.",
      "f(0)=1 und f′(θ)=i f(θ) bestimmen f eindeutig. cos θ + i sin θ erfüllt beides. Reell gilt dagegen g′=g, g(0)=1. Daher dreht exp(iθ) mit konstantem Betrag, während exp(θ) wächst.",
    ],
    transfer: "Was ergibt i · i?",
    options: ["−1", "iπ", "1"],
    correct: 0,
    hint: "Drehe von i aus noch eine Viertelrunde nach links.",
    refs: [["NIST · Kreisfunktionen", "https://dlmf.nist.gov/4.14"]],
  },
  {
    id: "G01",
    name: "Kurmas Schichtentor",
    place: "Westufer · vor der Mondgrotte",
    x: -16,
    y: 0.51,
    z: -18.7,
    prompt: "Gleiche Höhe, gleiches Alter?",
    question: "Auf einer Seite ist der Fels abgesunken. Woran erkennst du dieselbe Modellschicht wieder?",
    choices: ["Nur an der Höhe", "An Folge und Korn", "Nur am Glanz"],
    answer: 1,
    task: "Tippe die beiden Marken an. Verbinde die Sandschicht auf beiden Seiten vor und nach dem Bruch.",
    why: "In diesem Modell verfolgen wir eine bekannte Folge. Bei der Verwerfung sind die Schichten versetzt. Ähnliche Körner allein beweisen in der Natur kein gleiches Alter.",
    lessons: [
      "Unten liegt Kies, darüber Sand, Ton und Asche. Verfolge das Band über die Lücke.",
      "Vergleiche die Unterkanten des Sandes vor und nach der Verschiebung in Modellmetern.",
      "Eine Faltung verbiegt die Schichten. Bei einer Verwerfung verschieben sich zwei Blöcke.",
      "Eine Schichtlücke steht hier für fehlende Ablagerung oder Abtragung. Aus der Lücke allein folgt keine Dauer.",
      "Die separate Modelluhr folgt N/N₀ = exp(−λt), T½ = ln(2)/λ. Für eine Datierung brauchen wir unter anderem eine geeignete Probe und ein geschlossenes System.",
    ],
    transfer: "Was verrät die ungestörte Abfolge allein?",
    options: ["Alter in Jahren", "Die Zerfallsrate", "Was zuerst abgelagert wurde"],
    correct: 2,
    hint: "Denk an die Reihenfolge, in der die Körner liegen bleiben.",
    refs: [
      ["Relative Zeit", geology + "8-2-relative-dating-methods/"],
      ["Isotopenuhr", geology + "8-4-isotopic-dating-methods/"],
    ],
  },
  {
    id: "G02",
    name: "Die wandernde Kurve",
    place: "Bachinsel · zwischen zwei Läufen",
    x: -6.45,
    y: 0.61,
    z: -22,
    prompt: "Wohin wandert das Ufer?",
    question: "Wo bleibt das erodierte Material im Modell, wenn ein Teil schon aus der Kurve hinausfließt?",
    choices: ["Nur am Innenufer", "Es verschwindet", "Ablagerung, Fracht und Export"],
    answer: 2,
    task: "Starte den Regen. Vergleiche die drei Kurven per Fingertipp und wiederhole den Versuch mit anderer Regenstärke.",
    why: "Die Außenbank verliert Masse. Ein Teil setzt sich innen ab, ein Teil bleibt unterwegs, der Rest verlässt den Ausschnitt. Zusammen ergeben sie den Abtrag.",
    lessons: [
      "Suche die sinkende Außenbank und den wachsenden Innenbogen.",
      "Jede Probe beginnt mit 100 kg. Vergleiche Abtrag und Ablagerung in kg.",
      "Bei gleichem Regen bremsen im Modell Wurzeln und Fels den Abtrag unterschiedlich stark.",
      "Der Abtrag je Jahr ist proportional zu verfügbarer Masse, Regen und Gefälle und umgekehrt proportional zum Widerstand.",
      "Explizite Zeitschritte verschieben gleichzeitig Masse aus jedem Vorrat. Vergleiche 1 Jahr mit ½ Jahr. Die Differenz zeigt die Schrittempfindlichkeit, keinen gemessenen Feldfehler.",
    ],
    transfer: "12 kg Abtrag, 5 kg abgelagert und 3 kg unterwegs. Wie viel ist hinausgeflossen?",
    options: ["7 kg", "4 kg", "9 kg"],
    correct: 1,
    hint: "Ziehe beide noch vorhandenen Mengen vom Abtrag ab.",
    refs: [["Abtrag und Ablagerung", geology + "13-3-stream-erosion-and-deposition/"]],
  },
];
export const stations = [...previous.stations, ...places];
export const intro = places.map((s) => s.prompt);
export const narrator = (e) => (e.index >= 7 ? "Kurma" : e.index === 5 ? "Vasuki" : "Ananta");
export function experiment(index, level = 0) {
  if (index < 6) return previous.experiment(index, level);
  const base = {
    index,
    level,
    phase: "predict",
    guess: null,
    choice: null,
    revision: 0,
    playing: false,
    handle: 0,
  };
  if (index === 6) return { ...base, degrees: 0, speed: 45, radians: false, visited: 1 };
  if (index === 7) return { ...base, mode: 0, bands: [0, 3], matched: 0, halves: 0 };
  if (index === 8)
    return {
      ...base,
      rain: 60,
      slope: 10,
      resistance: 1,
      years: 0,
      seen: 0,
      baseline: null,
      changed: false,
      dt: 1,
      fraction: 0,
      original: false,
    };
  throw new RangeError("Station");
}
export function readiness(e) {
  if (e.index < 6) return previous.readiness(e);
  if (e.index === 6) return e.visited === 31;
  if (e.index === 7) return e.matched === 5;
  return e.seen === 7 && e.changed && !e.original && e.years >= 10;
}
export function outcome(e, rows) {
  if (e.index < 6) return previous.outcome(e, rows);
  const { answer, why } = stations[e.index];
  return { answer, why };
}
export function band(e, side) {
  return section(e.mode, side ? 0.6 : -0.6)[e.bands[side]];
}
export function samples(e) {
  if (e.samplesAt !== e.revision) {
    e.samplesAt = e.revision;
    const params = e.original ? { ...e, years: 0 } : e;
    e.rows = erosion(params, e.dt);
    e.other = erosion(params, e.dt === 1 ? 0.5 : 1);
    e.control = e.baseline ? erosion(e.baseline, e.dt) : null;
  }
  return e.rows;
}
