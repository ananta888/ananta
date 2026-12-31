import * as old from "../northpath/readings.js";
import { intro as newIntro, band, readiness, samples } from "./catalog.js";
import { clock, rotation, structures, soils } from "./models.js";
import { fmt } from "../learn/readings.js";
export const intro = [...old.intro, ...newIntro];
export const notes = [
  ...old.notes,
  "Gold ist der Zeiger, Türkis zeigt, wie sich der Zeiger mit der Zeit bewegt. Bei Stillstand verschwindet die Tangente. Die Scheibe erklärt Drehungen in einer Ebene. Der Adler fliegt in drei Dimensionen.",
  "Schnittmodell mit bekannten Schichten. Die Beispieluhr hat keine Verbindung zum Gesteinsalter im Tal.",
  "Außenabtrag und Innenablagerung sind eine vereinfachte Tendenz. Frei gewählte Modellraten, kein Wetterbericht. 50 Modelljahre pro Sekunde, höchstens 1 000 Jahre. Änderungen starten bei null.",
];
export const reveal = old.reveal;
const gold = "#ffd47a",
  cyan = "#66e5ce";
const chart = (label, content) =>
  '<svg role="img" aria-label="' + label + '" class="study-chart" viewBox="0 0 300 92">' + content + "</svg>";
const bar = (x, y, w, h, fill) =>
  '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + fill + '"/>';
const label = (x, y, text, fill = "#fff2cd") =>
  '<text x="' + x + '" y="' + y + '" font-size="14" fill="' + fill + '">' + text + "</text>";
const wave = (fn, color) =>
  '<polyline stroke="' +
  color +
  '" stroke-width="2" fill="none" points="' +
  Array.from({ length: 81 }, (_, i) =>
    [10 + 3.45 * i, 37 - 29 * fn((Math.PI * (i - 40)) / 20)].join(","),
  ).join(" ") +
  '"/>';
const waves = wave(Math.cos, gold) + wave(Math.sin, cyan);
function circle(e) {
  const r = rotation(e.degrees, e.speed);
  const plot = chart(
    "Kosinus in Gold und Sinus in Türkis von −360° bis 360°",
    waves +
      bar(148 + (138 * e.degrees) / 360, 3, 1.8, 66, "white") +
      label(5, 87, "−360°") +
      label(86, 87, "cos", gold) +
      label(142, 87, "0°") +
      label(191, 87, "sin", cyan) +
      label(254, 87, "360°"),
  );
  const angle = e.radians ? fmt(r.t, 3) + " rad" : fmt(e.degrees, 1) + "°";
  return [
    Math.abs(e.degrees) === 180 ? "exp(iθ) = −1" : "exp(iθ) = cos θ + i sin θ",
    plot,
    "θ = " +
      angle +
      " · ω = " +
      fmt(e.radians ? (e.speed * Math.PI) / 180 : e.speed) +
      (e.radians ? " rad/s" : " °/s"),
    "x " + fmt(r.x) + " · y " + fmt(r.y) + " · |z| = 1",
    "Gleicher Parameter θ. Reell exp(θ) = " +
      fmt(r.growth, 3) +
      ". Tangentialtempo |ω| = " +
      fmt(Math.hypot(r.dx, r.dy), 3) +
      " pro Sekunde. iπ ist (0, π).",
  ];
}
function walls(e) {
  const a = band(e, 0),
    b = band(e, 1);
  const ratio = clock(e.halves);
  return [
    structures[e.mode],
    chart(
      "Höhen der beiden Unterkanten und separate Modelluhr",
      [a, b]
        .map(
          (s, i) =>
            label(3, 18 + 24 * i, i ? "B" : "A") +
            bar(51 + Math.min(0, s.base * 119), 7 + 24 * i, 119 * Math.abs(s.base), 12, i ? cyan : gold) +
            bar(51, 4 + 24 * i, 1, 18, "white") +
            label(231, 18 + 24 * i, fmt(s.base) + " m"),
        )
        .join("") +
        label(3, 68, "Separate Uhr · " + fmt(e.halves) + " T½") +
        bar(3, 74, 291 * ratio, 10, "#e1afff"),
    ),
    "A · " + a.name + " / B · " + b.name,
    "B − A = " + fmt(b.base - a.base) + " m",
    "Höhen relativ zum Modellnullpunkt. " +
      (e.mode === 3 ? "Rechts fehlt Ton. " : "") +
      "Uhr · N/N₀ = 2^(−t/T½) = " +
      fmt(100 * ratio, 2) +
      " %. Keine Altersmessung.",
  ];
}
function curve(e) {
  const rows = samples(e),
    r = rows[e.handle],
    delta = Math.abs(e.other[e.handle].loss - r.loss);
  const summary = rows
    .map(
      (s, i) =>
        label(2, 15 + i * 24, s.name) +
        bar(96, 4 + i * 24, s.loss * 1.35, 12, i === e.handle ? gold : cyan) +
        label(236, 15 + i * 24, fmt(s.loss, 1)),
    )
    .join("");
  return [
    r.name + " · " + (e.original ? "Ausgangsform" : e.years + " Jahre"),
    chart("Abtrag je Probe in Kilogramm", summary + label(96, 89, "Abtrag in kg")),
    "Abtrag " + fmt(r.loss) + " kg",
    "Innen +" + fmt(r.deposit) + " kg",
    "Fracht " +
      fmt(r.load) +
      " kg · Export " +
      fmt(r.out) +
      " kg · Außenbank " +
      fmt(r.bank) +
      " kg. Δt = " +
      fmt(e.dt) +
      " a. Differenz des Abtrags bei 1 und ½ Jahr Schrittweite " +
      fmt(delta, 4) +
      " kg. " +
      (e.baseline
        ? "Erster Regen " +
          e.baseline.rain +
          " % bei " +
          e.baseline.slope +
          " % Gefälle und Widerstand " +
          fmt(e.baseline.resistance) +
          ". Nach " +
          e.baseline.years +
          " Jahren " +
          fmt(e.control[e.handle].loss) +
          " kg Abtrag."
        : ""),
  ];
}
function values(e) {
  return [circle, walls, curve][e.index - 6](e);
}
export function board(e) {
  if (e.index < 6) return old.board(e);
  const [title, plot, a, b] = values(e);
  return "<b>" + title + "</b>" + plot + "<div>" + a + "</div><div>" + b + "</div>";
}
export function read(e) {
  if (e.index < 6) return old.read(e);
  const [title, , a, b, text] = values(e);
  return '<div class="study-data">' + [title, a, b, text].join("<br>") + "</div>";
}
export function controls(e, button) {
  if (e.index < 6) return old.controls(e, button);
  const slider = (key, name, min, max, step, unit) =>
    "<label>" +
    name +
    ' <output></output><input type="range" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" data-unit="' +
    unit +
    '" data-param="' +
    key +
    '"></label>';
  const row = (...buttons) => '<div class="study-row">' + buttons.join("") + "</div>";
  if (e.index === 6)
    return (
      row(
        button("quarter", "Vierteldrehung", true),
        button("units", "Grad / rad"),
        button("speedPlay", "Start"),
      ) +
      slider("degrees", "Winkel", -360, 360, 1, "°") +
      slider("speed", "Drehgeschwindigkeit", -90, 90, 5, "°/s")
    );
  if (e.index === 7)
    return (
      row(button("target0", "Band A"), button("target1", "Band B"), button("structure", "Verformen", true)) +
      slider("halves", "Separate Uhr", 0, 8, 0.5, "T½")
    );
  return (
    row(button("year10", "+10 Jahre", true), button("year100", "+100 Jahre"), button("run", "Start")) +
    row(...soils.map((s, i) => button("target" + i, s))) +
    slider("rain", "Regenstärke", 0, 100, 5, "%") +
    slider("slope", "Gefälle", 0, 20, 1, "%") +
    slider("resistance", "Widerstand", 0.5, 2, 0.1, "×") +
    row(
      button("compare", "Gleiche Zeit"),
      button("dt", "Schrittweite"),
      button("initial", "Vorher"),
      button("restart", "Zeit zurück"),
    )
  );
}
export function refresh(e, content, explain) {
  if (e.index < 6) return old.refresh(e, content, explain);
  const act = (k) => content.querySelector('[data-act="' + k + '"]');
  explain.disabled = !readiness(e);
  content.querySelector(".study-read").innerHTML = read(e);
  for (const input of content.querySelectorAll("input")) {
    const v = e[input.dataset.param];
    input.value = v;
    const text = fmt(v) + " " + input.dataset.unit;
    input.parentElement.querySelector("output").textContent = text;
    input.setAttribute("aria-valuetext", text);
  }
  let tip;
  if (e.index === 6) {
    act("speedPlay").textContent = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "15° weiter"
      : e.playing
        ? "Pause"
        : "Start";
    tip =
      "Positionen · " +
      [0, 90, 180, 270, 360].map((v, i) => ((e.visited >> i) & 1 ? "✓ " : "") + v + "°").join("  ");
  } else if (e.index === 7) {
    act("structure").textContent = "Weiter · " + structures[(e.mode + 1) % 4];
    tip = !(e.matched & 1)
      ? "Wähle zweimal Sand im ungestörten Schnitt."
      : "Finde Sand auf beiden Seiten der Verwerfung.";
  } else {
    act("run").textContent = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "+10 Jahre"
      : e.playing
        ? "Pause"
        : "Start";
    act("compare").disabled = !e.baseline;
    act("initial").textContent = e.original ? "Nachher" : "Vorher";
    act("dt").textContent = "Δt · " + fmt(e.dt) + " a";
    tip =
      e.slope === 0
        ? "Stelle ein Gefälle größer null ein."
        : e.seen !== 7
          ? "Nach 10 Jahren alle drei Proben ansehen."
          : "Ändere nur den Regen und wähle „Gleiche Zeit“.";
  }
  const info = content.querySelector(".study-info");
  const message = explain.disabled ? tip : "Messung bereit.";
  if (info.textContent !== message) info.textContent = message;
}
