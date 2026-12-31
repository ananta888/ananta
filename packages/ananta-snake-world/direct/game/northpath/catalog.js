import * as water from "../foothold/stations.js";
import { fall, countRain, rainfall, stoneTest } from "./models.js";
export const levels = water.levels;
export const stations = [
  ...water.stations,
  {
    ...water.stations[0],
    id: "W04",
    name: "Der freie Fall",
    place: "Fallfuß · am Messring",
    question: "Vierfache Fallhöhe aus Ruhe. Wie lange fällt der Tropfen?",
    choices: ["Doppelt so lang", "Viermal so lang", "Gleich lang"],
    task: "Ziehe die goldene Marke am Lot. Vergleiche zwei Landungen bei verschiedenen Höhen.",
    hint: "Die Strecke wächst mit dem Quadrat der Zeit.",
    lessons: [
      "Der Tropfen wird beim Fallen schneller. Vergleiche 1,25 m und 5 m.",
      "Die gelbe Spur zeigt den letzten Versuch. Die Zeit wächst langsamer als die Höhe.",
      "Abwärts positiv. Aus Ruhe gilt s = gt²/2. Löse nach der Zeit auf.",
      "Die Steigung der Wegkurve ist v = gt. Verdopple die Masse und beobachte die Energie.",
      "m/s² mal s² ergibt m. Explizites Euler-Verfahren mit gekürztem letztem Schritt. Halbiere die Schrittweite und vergleiche den Wegfehler. Luftwiderstand würde die mechanische Energie mindern.",
    ],
    transfer: "Gleiche Höhe, doppelte Masse. Was verdoppelt sich?",
    options: ["Fallzeit", "Energie", "Geschwindigkeit"],
    correct: 1,
    refs: [
      [
        "NASA Glenn · Freier Fall",
        "https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/free-fall-without-air-resistance/",
      ],
    ],
  },
  {
    id: "W05",
    name: "Zwei Regenfelder",
    place: "Nordweg · Bodenproben",
    x: -12,
    y: 0.648,
    z: -22,
    question: "30 % Chance je Tropfen. Was gilt für 100 Tropfen?",
    choices: ["Genau 30 Treffer", "Im Mittel 30", "Höchstens 30"],
    task: "Tippe eine Schale an. Vergleiche die Regenserie mit einer neuen Folge. Türkis = versickert, Gold = abgeflossen.",
    hint: "Ein einzelner Tropfen weiß nichts vom vorigen.",
    lessons: [
      "Zähle beide Ausgänge zusammen. Jeder Tropfen hat genau einen Ausgang.",
      "Beide Schalen bekommen dieselben Ziehungen. Vergleiche, welche Tropfen die Seite wechseln.",
      "Ein Tropfen ist ein Bernoulli-Versuch, ihre Summe X ist binomialverteilt.",
      "E[X] = np, Var[X] = np(1−p). Im Histogramm zählt jede neue abgeschlossene Serie einmal.",
      "Die Streuung des Anteils ist σ/n. Bei Sättigung wäre p nicht konstant. Gepaarte Schalen sind keine unabhängigen Wiederholungen.",
    ],
    transfer: "Was bringt ein erneutes Abspielen derselben Folge?",
    options: ["Neue Stichprobe", "Gleiche Ziehungen", "Sicher 30 Treffer"],
    correct: 1,
    refs: [["Penn State · Binomialverteilung", "https://online.stat.psu.edu/stat414/Lesson10"]],
  },
  {
    id: "W06",
    name: "Vasukis Spur",
    place: "Mondgrotte · Felsfenster",
    x: -19.2,
    y: 0.67,
    z: -22,
    question:
      "10 % Adern. Der Test leuchtet bei 80 % mit und 20 % ohne Ader. Ist ein leuchtender Stein sicher ein Fund?",
    choices: ["Ja, sicher", "Nein, etwa 31 %", "Immer 80 %"],
    task: "Öffne am Fels eine Probe. Vergleiche zwei Gebiete und begründe, ob ein zweiter Test neue Information liefert.",
    hint: "Die Kopie stammt vom selben Test.",
    lessons: [
      "Gold markiert eine Ader. Beim Leuchten bleiben auch Steine ohne Ader übrig.",
      "Zähle nur die zum Befund passenden Steine. Wie viele davon tragen eine Ader?",
      "P(H|E) = P(E|H) · P(H) / P(E). H bedeutet Ader, E den Befund. Teile die echten Treffer durch alle passenden Befunde. Die Gebiete haben verschiedene Ausgangsanteile.",
      "Bayes gewichtet beide Gruppen getrennt. Bei 30 % liegen 240 echte unter 380 positiven Proben.",
      "Ein bedingt unabhängiger positiver Test vervierfacht die Chancen. Log-Odds steigen um ln 4. Eine Kopie ändert nichts. Sensitivität und Spezifität betragen hier je 80 %. Reale Trefferquoten müssten erst kalibriert werden.",
    ],
    transfer: "Welche Probe liefert neue Evidenz?",
    options: ["Foto desselben Tests", "Kopie", "Bedingt unabhängiger Test"],
    correct: 2,
    refs: [["Penn State · Bayes", "https://online.stat.psu.edu/stat414/Lesson06"]],
  },
];
export const site = (index) => (index === 3 ? 0 : index);
export function experiment(index, level = 0) {
  if (index < 3) return water.experiment(index, level);
  const base = { index, level, phase: "predict", guess: null, choice: null, revision: 0, playing: false };
  if (index === 3) return { ...base, height: 1.25, mass: 1, time: 0, previous: null, comparison: false };
  if (index === 4)
    return {
      ...base,
      n: 10,
      p: 30,
      other: 60,
      seed: 43,
      k: 0,
      draws: rainfall(43, 10),
      series: new Map(),
      bowl: 0,
    };
  if (index === 5) return { ...base, zone: 0, tests: [], opened: 0 };
  throw new RangeError("Station");
}
export function readiness(e) {
  if (e.index === 3) return e.comparison;
  if (e.index === 4) return e.k === e.n && e.series.size >= 2;
  if (e.index === 5) return e.opened === 3 && e.tests.length === 2;
  return water.ready(e);
}
export function outcome(e, rows) {
  if (e.index < 3) return water.outcome(e, rows);
  return [
    {
      answer: 0,
      why: "Für 1,25 m braucht der Tropfen rund 0,50 s, für 5 m rund 1,01 s. Die Masse fällt aus der Gleichung für die Zeit heraus.",
    },
    {
      answer: 1,
      why: "Regen ist hier eine Folge von Bernoulli-Versuchen. Die Druckgleichung am Kanal beschreibt etwas anderes. 30 ist der Erwartungswert von 100 unabhängigen Versuchen mit p = 0,3. Auch andere Ergebnisse sind möglich.",
    },
    {
      answer: 1,
      why: "In Gebiet A leuchten 80 von 100 Steinen mit Ader und 180 von 900 ohne Ader. Das ergibt 80 von 260, also rund 30,77 %.",
    },
  ][e.index - 3];
}
export const results = (e) =>
  e.index === 3
    ? fall(e.height, e.mass, e.time)
    : e.index === 4
      ? [countRain(e.draws, e.p / 100, e.k), countRain(e.draws, e.other / 100, e.k)]
      : stoneTest(e.zone ? 0.3 : 0.1, e.tests);
export const step = water.step;

// Predetermined teaching examples, independent of the selected observation.
// The grid is grouped by H. A new filter moves the marker within its class,
// never across classes. Both tests can produce a false positive or negative.
const sealed = [
  { id: "A-17", ore: false },
  { id: "B-04", ore: true },
];
export function specimen(e) {
  const sample = sealed[e.zone];
  const r = results(e);
  const rank = sample.ore ? Math.floor(r.ore / 2) : r.ore + Math.floor((r.total - r.ore) / 2);
  return { ...sample, rank, open: e.phase === "explain" && e.choice === stations[5].correct };
}
