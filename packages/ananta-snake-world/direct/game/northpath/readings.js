import { fmt } from "../learn/readings.js";
import { results, readiness, specimen } from "./catalog.js";
import { eulerDistance } from "./models.js";
const gold = "#ffd47a",
  cyan = "#66e5ce";
const text = (x, y, label, color = "#f7eed2") =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="15">${label}</text>`;
const svg = (name, body) =>
  `<svg role="img" aria-label="${name}" class="study-chart" viewBox="0 0 300 94">${body}</svg>`;
const bar = (x, y, w, h, fill) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${fill}"/>`;
function trajectory(e, r) {
  const u = r.t / r.duration;
  const line = (d, stroke) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="2.4"/>`;
  const paths = line("M12 72Q148 72 284 11", cyan) + line("M12 72L284 11", gold);
  const x = 12 + 272 * u;
  const total = r.kinetic + r.potential;
  const width = (140 * r.potential) / total;
  return svg(
    "Fallstrecke und Tempo über die Zeit. Unten die Aufteilung in Lage- und Bewegungsenergie.",
    paths +
      line("M" + x + " 10V73", "#dbeae2") +
      [u, u * u]
        .map((v, i) => `<circle cx="${x}" cy="${72 - 61 * v}" r="4" fill="${i ? cyan : gold}"/>`)
        .join("") +
      text(10, 16, "v / vₑ", gold) +
      text(12, 35, "s / h", cyan) +
      text(8, 89, "0 s") +
      bar(59, 80, width, 9, "#bcabff") +
      bar(59 + width, 80, 140 - width, 9, "#ffaf66") +
      text(222, 89, fmt(r.duration) + " s"),
  );
}
function rainGraph(e, r) {
  const n = e.series.size;
  if (n < 2)
    return svg(
      "Versickerung und Abfluss",
      r
        .map(
          (v, i) =>
            text(5, 24 + i * 38, i ? "Dicht" : "Sand") +
            bar(65, 10 + i * 38, (215 * v.hits) / e.n, 18, cyan) +
            bar(65 + (215 * v.hits) / e.n, 10 + i * 38, (215 * v.runoff) / e.n, 18, gold),
        )
        .join("") +
        text(10, 90, "Versickert", cyan) +
        text(177, 90, "Abfluss", gold),
    );
  const width = Math.ceil((e.n + 1) / 20),
    bins = Array(Math.ceil((e.n + 1) / width)).fill(0);
  for (const x of e.series.values()) bins[Math.floor(x / width)]++;
  const max = Math.max(...bins),
    dx = 278 / bins.length;
  return svg(
    "Häufigkeit der Trefferzahl im Sand",
    bins.map((c, i) => bar(10 + i * dx, 69 - (c / max) * 42, dx - 2, (c / max) * 42, cyan)).join("") +
      text(8, 16, n + " Serien · Klasse " + width + " · max. " + max) +
      text(8, 88, "0") +
      text(100, 88, "Treffer X") +
      text(250, 88, e.n),
  );
}
function tree(e, r) {
  const has = e.zone ? 300 : 100,
    correct = fmt(r.ore, 1),
    other = fmt(r.total - r.ore, 1);
  return svg(
    "Häufigkeitsbaum der Modellsteine",
    '<path d="M56 47L91 21H176 M56 47L91 73H176" fill="none" stroke="#abd3ce"/>' +
      text(7, 51, "1000") +
      text(96, 16, has + " Adern", gold) +
      text(96, 89, 1000 - has + " ohne", cyan) +
      text(182, 26, "→ " + correct, gold) +
      text(182, 77, "→ " + other, cyan) +
      text(90, 51, e.tests.join(" · ").replace("copy", "Kopie") || "Vor der Probe"),
  );
}
function reading(e) {
  const r = results(e);
  if (e.index === 3) {
    const a = fmt(r.t) + " s · " + fmt(r.s) + " m · " + fmt(r.v) + " m/s";
    const b = "Lage " + fmt(r.potential) + " J · Bewegung " + fmt(r.kinetic) + " J";
    const last = e.previous
      ? "Voriger Fall aus " + fmt(e.previous.height) + " m in " + fmt(e.previous.duration) + " s. "
      : "";
    const error = (hz) => fmt((e.height - eulerDistance(r.duration, hz)) * 100, 2) + " cm";
    return [
      "s = ½gt² · v = gt",
      trajectory(e, r),
      a,
      b,
      last +
        "Ideale Fallzeit " +
        fmt(r.duration, 3) +
        " s. " +
        (e.level === 4
          ? "Wegfehler Euler bei 30 / 60 Hz: " + error(30) + " / " + error(60)
          : "Ohne Luftwiderstand. g = 9,81 m/s²."),
    ];
  }
  if (e.index === 4) {
    const a = r[0];
    return [
      "X ∼ Bin(n, p)",
      rainGraph(e, r),
      "Sand " + a.hits + " · Dicht " + r[1].hits + " von " + e.k,
      "E[X] = " + fmt(a.expected) + " · σ = " + fmt(a.sd),
      "Sand: " +
        a.hits +
        " versickert, " +
        a.runoff +
        " abgeflossen. Verdichtet: " +
        r[1].hits +
        " versickert, " +
        r[1].runoff +
        " abgeflossen. " +
        (e.k ? "Anteil Sand " + fmt((a.hits / e.k) * 100) + " %. " : "") +
        "Startwert " +
        e.seed +
        " · " +
        e.series.size +
        " Serien. Gleiche Ziehungen in beiden Schalen. Bei n = 1000 fasst jeder Platz zehn Tropfen zusammen. Konstantes p, keine Sättigung.",
    ];
  }
  return [
    "P(Ader | Befund)",
    tree(e, r),
    fmt(r.ore) + " / " + fmt(r.total) + " = " + fmt(100 * r.posterior) + " %",
    "Gold · Ader   |   Türkis · ohne",
    "Gebiet " +
      (e.zone ? "B · 30 %" : "A · 10 %") +
      " vor der Probe. Trefferquote 80 %, Fehlalarm 20 %. " +
      (e.tests[1] === "copy"
        ? "Kopie ohne neue Information."
        : e.tests.length === 2
          ? "Zweite Probe als bedingt unabhängig angenommen."
          : "Ein positiver Befund ist kein sicherer Fund.") +
      " Nur ein Modell.",
  ];
}
export function reveal(e) {
  const sample = specimen(e);
  return (
    " Versiegelter Modellstein " +
    sample.id +
    " (weiß markiert): " +
    (sample.ore ? "mit Ader." : "ohne Ader.") +
    " Der Einzelfall ändert die Modellquote nicht."
  );
}
export function board(e) {
  let [title, chart, a, b] = reading(e);
  if (e.index === 5 && specimen(e).open) title = specimen(e).ore ? "Stein mit Ader" : "Stein ohne Ader";
  return "<b>" + title + "</b>" + chart + "<div>" + a + "</div><div>" + b + "</div>";
}
export function read(e) {
  const [title, , a, b, detail] = reading(e);
  return '<div class="study-data">' + [title, a, b, detail].join("<br>") + "</div>";
}
export const intro = [
  "Wie lange fällt ein Tropfen?",
  "Wie oft versickert Regen?",
  "Was verrät ein leuchtender Stein?",
];
export const notes = [
  "Freier Fall aus Ruhe. Gold = Geschwindigkeit, Türkis = Weg, jeweils relativ zum Endwert. Keine Luftreibung. Balken: Lageenergie mgh (violett), Bewegungsenergie ½mv² (orange). Gischt ist Dekoration.",
  "Modellwerte für zwei Böden. Gleiche Ziehung pro Paar. Nur neue vollständige Sandserien zählen im Histogramm.",
  "Erfundene Adern. 80 % Treffer, 20 % Fehlalarm. Nur bei bedingter Unabhängigkeit werden die beiden Testwahrscheinlichkeiten multipliziert.",
];
export function controls(e, button) {
  const slider = (key, label, min, max, step, unit) =>
    `<label>${label} <output></output><input type="range" min="${min}" max="${max}" step="${step}" data-unit="${unit}" data-param="${key}"></label>`;
  const row = (...buttons) => '<div class="study-row">' + buttons.join("") + "</div>";
  if (e.index === 3)
    return (
      row(button("drop", "Fallen lassen", true), button("tick", "+ 0,1 s"), button("pause", "Pause")) +
      slider("height", "Höhe", 0.25, 5, 0.25, "m") +
      slider("mass", "Masse", 1, 5, 1, "kg") +
      slider("position", "Zeit", 0, 100, 1, "%")
    );
  if (e.index === 4)
    return (
      row(button("rain", "Regen", true), button("tick", "+ 1"), button("end", "Bis zum Ende")) +
      row(button("again", "Wiederholen"), button("nextRain", "Neuer Regen"), button("count", "Anzahl")) +
      slider("p", "Sand", 0, 100, 1, "%") +
      slider("other", "Verdichtet", 0, 100, 1, "%")
    );
  return (
    row(
      button("zone", "Gebiet wechseln"),
      button("positive", "Leuchtet", true),
      button("negative", "Dunkel"),
    ) + row(button("copy", "Kopie"), button("plus", "Neuer Test +"), button("minus", "Neuer Test −"))
  );
}
export function refresh(e, content, explain) {
  const $ = (s) => content.querySelector(s),
    act = (id) => $('[data-act="' + id + '"]');
  const ok = readiness(e);
  explain.disabled = !ok;
  $(".study-read").innerHTML = read(e);
  for (const input of content.querySelectorAll("input")) {
    const k = input.dataset.param;
    const r = k === "position" ? results(e) : null;
    const value = r ? Math.round((r.t / r.duration) * 100) : e[k];
    input.value = value;
    const label = fmt(value) + " " + input.dataset.unit;
    input.parentElement.querySelector("output").textContent = label;
    input.setAttribute("aria-valuetext", label);
  }
  if (e.index === 4) act("count").textContent = "n = " + e.n;
  if (e.index === 5) for (const k of ["copy", "plus", "minus"]) act(k).disabled = !e.tests.length;
  $(".study-info").textContent = ok
    ? "Messung bereit."
    : e.index === 3
      ? e.last
        ? "Ändere die Höhe und starte erneut."
        : "Lass den Tropfen bis ins Wasser fallen."
      : e.index === 4
        ? "Sand · Serie " + e.seed + " · " + e.series.size + " von 2 Reihen"
        : e.opened !== 3
          ? "Nimm in beiden Gebieten eine Probe."
          : "Vergleiche Kopie und neuen Test.";
}
