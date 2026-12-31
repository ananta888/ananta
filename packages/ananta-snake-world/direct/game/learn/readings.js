import { measure, rates } from "./stations.js";
import { channel } from "./models.js";
export const fmt = (n, d = 2) => n.toLocaleString("de-DE", { maximumFractionDigits: d });
export function plot(e, rows) {
  if (e.index === 0) return rows.map((p) => [p.s, p[e.field]]);
  if (e.index === 1)
    return Array.from({ length: 31 }, (_, i) => [
      100 + i * 10,
      channel({ ...e.pipe, b: (100 + i * 10) / 10000 }).v,
    ]);
  return e.series;
}
function graph(e, rows) {
  const values = plot(e, rows);
  const maxX = [rows?.at(-1)?.s, 400, Math.max(60, e.lake.t)][e.index],
    minX = e.index === 1 ? 100 : 0;
  const [minY, maxY] = [
    [-0.8, 0.55],
    [0, 3],
    [0, 2],
  ][e.index];
  const x = (v) => 34 + (242 * (v - minX)) / (maxX - minX),
    y = (v) => 79 - (68 * (v - minY)) / (maxY - minY);
  const marker =
    e.index === 0 ? e.cursor : e.index === 1 ? Math.round(e.pipe.b * 1000) - 10 : values.length - 1;
  const dot = (i, r, color) =>
    '<circle cx="' + x(values[i][0]) + '" cy="' + y(values[i][1]) + '" r="' + r + '" fill="' + color + '"/>';
  const path = values.map(([a, b]) => x(a).toFixed(2) + "," + y(b).toFixed(2)).join(" ");
  const units = ["Weg (m) · Höhe (m)", "Fläche B (cm²) · v (m/s)", "Zeit (s) · Pegel (m)"][e.index];
  let tangent = "";
  if (e.index === 0 && e.marks.length >= 2) {
    const { list } = measure(e, rows),
      [pa, ha] = values[list[0]],
      [pb, hb] = values[list.at(-1)];
    tangent =
      '<path d="M' +
      x(pa) +
      " " +
      y(ha) +
      " H" +
      x(pb) +
      " V" +
      y(hb) +
      ' Z" stroke="#ffe0a6" stroke-dasharray="4 2" fill="none"/>';
  }
  if (e.index === 0 && e.level >= 3) {
    const { local, p } = measure(e, rows);
    const dy = local.m * 0.8;
    tangent +=
      '<line stroke="#f8a365" stroke-width="2" x1="' +
      x(p.s - 0.8) +
      '" x2="' +
      x(p.s + 0.8) +
      '" y1="' +
      y(p[e.field] - dy) +
      '" y2="' +
      y(p[e.field] + dy) +
      '"/>';
  }
  return (
    '<svg class="study-chart" viewBox="0 0 290 104" role="img" aria-label="' +
    units +
    '">' +
    '<path d="M34 10V79H276 M34 45H276 M34 11H276" stroke="#54817f" fill="none"/>' +
    '<polyline stroke="#62e7d2" fill="none" stroke-width="2.4" points="' +
    path +
    '"/>' +
    tangent +
    e.marks.map((i) => dot(i, 3.8, "#fff")).join("") +
    dot(marker, 4.6, "#ffbe56") +
    '<g font-family="system-ui" font-size="10" fill="#e1fcf4"><text x="2" y="13">' +
    fmt(maxY) +
    '</text><text x="2" y="80">' +
    fmt(minY) +
    '</text><text x="29" y="96">' +
    minX +
    '</text><text x="154" y="96" text-anchor="middle">' +
    units +
    '</text><text x="285" y="96" text-anchor="end">' +
    fmt(maxX, 1) +
    "</text></g></svg>"
  );
}
export function readout(e, rows) {
  const r = measure(e, rows);
  let data;
  if (e.index === 0) {
    const { p, local, interval: m } = r;
    data =
      "Weg " +
      fmt(p.s) +
      " m · Spiegel " +
      fmt(p.wet, 3) +
      " m · Bett " +
      fmt(p.floor, 3) +
      " m<br>" +
      (m
        ? "Δh " +
          fmt(m.dh, 3) +
          " m auf " +
          fmt(m.ds) +
          " m · " +
          fmt(m.percent) +
          " % · " +
          fmt(m.degrees) +
          "°"
        : "Mindestens zwei Stäbe setzen.") +
      (e.level >= 3 ? "<br>Tangente bachabwärts ≈ " + fmt(local.percent) + " %" : "");
  } else if (e.index === 1) {
    data =
      "A → B · " +
      fmt(r.u) +
      " → " +
      fmt(r.v) +
      " m/s<br>Druck 10 000 → " +
      fmt(r.p, 0) +
      " Pa · Δp " +
      fmt(r.dp, 0) +
      " Pa<br>Wassersäulen " +
      fmt(r.head1 * 100, 1) +
      " / " +
      fmt(r.head2 * 100, 1) +
      " cm" +
      (e.level === 4 ? "<br>Energiehöhe " + fmt(r.energy, 3) + " m über Rohrachse" : "");
  } else {
    data =
      fmt(r.t) +
      " s · " +
      fmt(r.h, 4) +
      " m · " +
      fmt(r.V, 3) +
      " m³<br>Zugang " +
      fmt(r.added, 3) +
      " m³ · Entnahme " +
      fmt(r.taken, 3) +
      " m³" +
      "<br>Überlauf " +
      fmt(r.spill, 3) +
      " m³" +
      (r.short > 0 ? " · Nicht verfügbar " + fmt(r.short, 3) + " m³" : "") +
      (e.level > 1 ? "<br>Regen " + fmt(r.rain, 4) + " m³ · Verdunstet " + fmt(r.evap, 4) + " m³" : "");
  }
  if (e.index === 2 && e.dependent) data += "<br>Momentaner Ablauf " + fmt(rates(e).output, 3) + " m³/s";
  return graph(e, rows) + '<div class="study-data">' + data + "</div>";
}
export function parameterControls(e) {
  const slider = (id, label, unit, min, max, step, v) =>
    "<label>" +
    label +
    ' <output data-value="' +
    id +
    '">' +
    fmt(v, 3) +
    " " +
    unit +
    '</output><input type="range" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" value="' +
    v +
    '" data-param="' +
    id +
    '" data-unit="' +
    unit +
    '" aria-label="' +
    label +
    " (" +
    unit +
    ')"></label>';
  if (e.index === 0)
    return (
      slider("cursor", "Messpunkt", "", 0, 118, 1, e.cursor) +
      '<div class="study-row"><button data-act="mark">Stab setzen</button><button data-act="undo">Entfernen</button></div><div class="study-row"><button data-act="field">Zum Bett</button><button data-act="reverse">Richtung drehen</button></div>'
    );
  if (e.index === 1)
    return (
      slider("b", "Öffnung B", "cm²", 100, 400, 10, e.pipe.b * 10000) +
      slider("a", "Zulauf A", "cm²", 100, 400, 10, e.pipe.a * 10000) +
      slider("q", "Pumpe", "l/s", 0, 30, 1, e.pipe.q * 1000)
    );
  return (
    '<div class="study-row"><button data-act="play">Start</button><button data-act="step">+1 s</button><button data-act="minute">+60 s</button><button data-act="speed">1×</button></div>' +
    slider("input", "Zulauf", "m³/s", 0, 4, 0.1, e.flows.input) +
    slider(
      "output",
      e.dependent ? "Ablauf bei 1 m" : "Ablauf",
      "m³/s",
      0,
      e.dependent ? 2 : 4,
      0.1,
      e.flows.output,
    ) +
    slider("rain", "Regen", "mm/h", 0, 180, 5, e.flows.rain) +
    slider("evap", "Verdunstung", "mm/h", 0, 18, 1, e.flows.evap) +
    slider("initial", "Startpegel · Neustart", "m", 0, 2, 0.1, e.initial) +
    '<button data-act="shape">Breiteres Becken · Neustart</button>' +
    (e.level === 4
      ? '<button data-act="dependent" aria-pressed="' +
        e.dependent +
        '">Ablauf proportional zum Pegel</button>'
      : "")
  );
}
