import { basin, channel, fill, slope } from "./models.js";
export const levels = ["Einstieg", "Grundlagen", "Fortgeschritten I", "Fortgeschritten II", "Profi"];
export const stations = [
  {
    id: "W01",
    name: "Das Gefälle",
    place: "Fallfuß · Nordufer",
    x: 9.36,
    y: 0.52,
    z: -23.39,
    question: "Wo fällt der Wasserspiegel stärker?",
    choices: ["Oben am Fall", "Vor dem See", "Gleich stark"],
    task: "Tippe zwei bis fünf Stellen am Bach an. Vergleiche den Anfang mit der Mündung.",
    lessons: [
      "Die Schwerkraft zieht das Wasser bergab. Die Stäbe zeigen den Weg. Prüfe, ob die Sohle genauso flach wird wie der Spiegel.",
      "Teile die Höhenänderung durch den waagerechten Weg. Der Faktor 100 liefert Prozent. Der Winkel hat die Einheit Grad.",
      "Verschiebe die Grenzen. Der mittlere Anstieg über eine Kurve kann flache Stellen verbergen.",
      "Die Sekante verbindet zwei Marken. Die lokale Tangente nähert die Ableitung dh/ds aus benachbarten Proben an.",
      "Die Richtungsableitung ist ∇h · u für eine horizontale Einheitsrichtung u. An einer Netzkante können die beiden Grenzwerte abweichen. Vergleiche kurze und lange Intervalle.",
    ],
    transfer: "3 m tiefer nach 12 m waagerechtem Weg. Wie groß ist die Steigung?",
    options: ["−25 %", "−25°", "+25 %"],
    correct: 0,
    hint: "Der Höhenunterschied ist negativ. Teile ihn durch 12 und multipliziere mit 100.",
    refs: [
      ["Differentialrechnung", "272040481"],
      [
        "USGS · Steigung",
        "https://www.usgs.gov/educational-resources/determine-percent-slope-and-angle-slope",
      ],
    ],
  },
  {
    id: "W02",
    name: "Der Druck im Rohr",
    place: "Steg · Auslauf",
    x: 9.16,
    y: 0.75,
    z: 17.69,
    question:
      "Die Pumpe hält den Durchfluss konstant. Was macht der Druck, wenn du den rechten Querschnitt halbierst?",
    choices: ["Er steigt", "Er fällt", "Er bleibt gleich"],
    task: "Stelle B rechts mit dem goldenen Schieber auf 100 cm² (A = 200 cm², 20 l/s). Vergleiche beide Wassersäulen.",
    lessons: [
      "Beobachte die hellen Perlen. Im engeren Rohr müssen sie schneller vorbei. Die Säulen zeigen den Druck.",
      "Um Liter pro Sekunde in m³/s umzurechnen, teile durch 1 000. Die Geschwindigkeit ist Durchfluss geteilt durch Fläche.",
      "Halbiere die Öffnung bei gleichem Durchfluss. Die Geschwindigkeit verdoppelt sich. Was geschieht bei halbem Durchfluss?",
      "Aus A₁v₁ = A₂v₂ und gleichem Höhenniveau folgt Δp = ρ(v₁² − v₂²)/2. Wasser hat hier ρ = 1 000 kg/m³.",
      "Die Energiehöhe z + p/(ρg) + v²/(2g) bleibt entlang einer Stromlinie konstant. Reibung würde eine Verlusthöhe abziehen. An der freien Bachoberfläche herrscht ungefähr Luftdruck.",
    ],
    transfer:
      "Bei 20 l/s wird die Öffnung von 100 auf 200 cm² vergrößert. Was geschieht mit der Geschwindigkeit?",
    options: ["Sie verdoppelt sich", "Sie bleibt gleich", "Sie halbiert sich"],
    correct: 2,
    hint: "Das gleiche Wasservolumen hat nun doppelt so viel Platz.",
    refs: [
      ["NASA · Bernoulli", "https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/bernoullis-equation/"],
      ["NASA · Massenstrom", "https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/mass-flow-rate/"],
    ],
  },
  {
    id: "W03",
    name: "Der Pegel",
    place: "Ostufer · hinter dem Steg",
    x: 12.35,
    y: 0.62,
    z: 14.57,
    question:
      "1 m³/s hinein, 0,6 m³/s hinaus. Wie steht das Wasser nach einer Minute ohne Regen und Verdunstung?",
    choices: ["Tiefer", "Gleich hoch", "Höher"],
    task: "Lass 60 Modellsekunden vergehen. Öffne dann rechts den Ablauf und beobachte den Pegel.",
    lessons: [
      "Bleibt mehr Wasser übrig, steigt die Linie am Becken. Kannst du den Pegel halten?",
      "Sekunden mal m³/s ergeben m³. Beim geraden Becken verteilst du das Volumen auf 200 m².",
      "Beobachte die Kurve. Bei gleichem Überschuss steigt der Pegel in einem nach oben breiteren Becken immer langsamer.",
      "Das Volumen ist das Integral der Oberfläche über die Höhe. dV/dh = A(h). Je größer A ist, desto kleiner ist dh/dt bei gleichem Überschuss.",
      "dV/dt = Qein − Qaus + (P − E) A(h). Bei wachsendem Abfluss Qaus(h) ist ein Gleichgewicht stabil, wenn die Nettozufuhr mit h fällt. Prüfe den pegelabhängigen Ablauf. Bei doppeltem Pegel verdoppelt sich hier der Abfluss.",
    ],
    transfer: "Es regnet. Kann der Pegel trotzdem fallen?",
    options: ["Nein", "Ja, wenn die Verluste überwiegen", "Nur im Winter"],
    correct: 1,
    hint: "Vergleiche den gesamten Zulauf einschließlich Regen mit Abfluss und Verdunstung.",
    refs: [
      ["Integralrechnung", "272382761"],
      ["USGS · Seebilanz", "https://pubs.usgs.gov/wri/1979/0063/report.pdf#page=27"],
    ],
  },
];
export function experiment(index, level = 0) {
  return {
    index,
    level,
    guess: null,
    phase: "predict",
    marks: [],
    cursor: 0,
    field: "wet",
    reverse: false,
    pipe: { a: 0.02, b: 0.02, q: 0.02 },
    flows: { input: 1, output: 0.6, rain: 0, evap: 0 },
    lake: basin(),
    series: [[0, 1]],
    speed: 1,
    playing: false,
    choice: null,
    observed: false,
    initial: 1,
    dependent: false,
  };
}
export function rates(e) {
  return e.dependent ? { ...e.flows, output: e.flows.output * e.lake.h } : e.flows;
}
export function ready(e) {
  if (e.index === 0) return e.marks.length >= 2;
  if (e.index === 1) return e.observed || (e.pipe.q === 0.02 && e.pipe.a === 0.02 && e.pipe.b === 0.01);
  return e.observed;
}
export function step(e, n) {
  for (let i = 0; i < n && e.lake.t < 600; i++) {
    e.lake = fill(e.lake, rates(e));
    if (
      e.lake.t === 60 &&
      !e.lake.wide &&
      e.lake.start === 200 &&
      Math.abs(e.lake.added - 60) < 1e-8 &&
      Math.abs(e.lake.taken - 36) < 1e-8 &&
      e.lake.rain === 0 &&
      e.lake.evap === 0
    )
      e.observed = true;
    e.series.push([e.lake.t, e.lake.h]);
  }
  if (e.lake.t >= 600) e.playing = false;
}
export function measure(e, points) {
  if (e.index === 1) return channel(e.pipe);
  if (e.index === 2) return e.lake;
  const list = e.marks.toSorted((a, b) => a - b);
  if (e.reverse) list.reverse();
  const p = points[e.cursor];
  const local = slope(
    points[Math.max(0, e.cursor - 1)],
    points[Math.min(points.length - 1, e.cursor + 1)],
    e.field,
  );
  const interval = list.length > 1 ? slope(points[list[0]], points[list.at(-1)], e.field) : null;
  return { p, local, interval, list };
}
export function outcome(e, points) {
  if (e.index === 0) {
    const m = Math.floor(points.length / 2);
    const a = slope(points[0], points[m]).m,
      b = slope(points[m], points.at(-1)).m;
    return {
      answer: a < b ? 0 : b < a ? 1 : 2,
      why:
        "Vom Fall bis zur mittleren Probe sind es " +
        pct(a) +
        " und danach " +
        pct(b) +
        ". Das Profil beschreibt die Oberfläche. Die Sohle liegt darunter.",
    };
  }
  if (e.index === 1) {
    const r = channel({ q: 0.02, a: 0.02, b: 0.01 });
    return {
      answer: 1,
      why:
        "Beim Ausgangsversuch mit 20 l/s steigt die Geschwindigkeit von " +
        r.u +
        " auf " +
        r.v +
        " m/s. Der statische Druck fällt um " +
        (-r.dp).toLocaleString("de-DE") +
        " Pa. Das gilt für ein gefülltes, waagerechtes Rohr bei gleichbleibendem Durchfluss ohne Reibung. Am offenen Bach verändern sich Tiefe und Reibung.",
    };
  }
  const base = experiment(2);
  step(base, 60);
  return {
    answer: 2,
    why:
      "Im Ausgangsversuch bleiben " +
      Math.round(base.lake.V - base.lake.start) +
      " m³ übrig. Auf 200 m² steigt der Pegel um " +
      Math.round(100 * (base.lake.h - 1)) +
      " cm. Der See im Tal bleibt unverändert.",
  };
}
const pct = (m) => (m * 100).toLocaleString("de-DE", { maximumFractionDigits: 2 }) + " %";
