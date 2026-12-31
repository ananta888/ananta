import { index as catchment } from "../catchment/catalog.js";
import { board as northBoard, intro } from "../pass/readings.js";
import { fmt, readout } from "../learn/readings.js";
import { measure, rates } from "../learn/stations.js";
const clamp = (x, low, high) => Math.max(low, Math.min(x, high));
export function lessonText(e, rows) {
  const r = measure(e, rows);
  if (e.index === 0) {
    const m = r.interval;
    return [
      m ? "Δh / Δs = " + fmt(m.percent) + " %" : "Steigung = Δh / Δs",
      "s " + fmt(r.p.s) + " m · " + (e.field === "wet" ? "Spiegel " : "Bett ") + fmt(r.p[e.field], 3) + " m",
      m ? fmt(m.dh, 3) + " m / " + fmt(m.ds) + " m · " + fmt(m.degrees) + "°" : "Goldpunkt · Modell 1 m/s",
    ];
  }
  if (e.index === 1)
    return [
      "Q = A · v   |   Δp = ½ ρ (v₁² − v₂²)",
      '<span class="aqua">A ' +
        fmt(e.pipe.a * 1e4) +
        ' cm²</span> → <span class="sun">B ' +
        fmt(e.pipe.b * 1e4) +
        " cm²</span>",
      "Δp " + fmt(r.dp, 0) + " Pa · " + fmt(r.head1 * 100, 1) + " / " + fmt(r.head2 * 100, 1) + " cm",
    ];
  return [
    "ΔV / Δt = Qein − Qaus + (P − E) A",
    fmt(r.t) + " s · " + fmt(r.h, 4) + " m · " + fmt(r.V, 3) + " m³",
    "↓ " + fmt(e.flows.input) + "  → " + fmt(rates(e).output) + " m³/s · Überlauf " + fmt(r.spill) + " m³",
  ];
}
export function instrumentsHTML(e, rows) {
  const [formula, legend, value] = lessonText(e, rows);
  const graph = readout(e, rows).split('<div class="study-data">')[0];
  return "<b>" + formula + "</b>" + graph + "<div>" + legend + "</div><div>" + value + "</div>";
}
export function projection(shell) {
  const $ = (q) => shell.querySelector(q);
  const layer = document.createElement("div");
  layer.className = "projection";
  layer.innerHTML =
    '<svg class="tie" aria-hidden="true"><path/></svg><div class="teaser" hidden></div><div class="floating" hidden></div><div class="labels"></div>';
  shell.append(layer);
  const board = $(".floating"),
    teaser = $(".teaser"),
    line = $(".tie path"),
    labels = $(".labels");
  let key;
  function clear() {
    if (key == null && board.hidden && teaser.hidden) return;
    key = null;
    line.removeAttribute("d");
    board.hidden = teaser.hidden = true;
    labels.replaceChildren();
  }
  function show(field, e, box) {
    const f = field.focus,
      { width: w, height: h, side, top } = box;
    if (!e) {
      if (!f) {
        clear();
        return;
      }
      if (key !== f.id) {
        key = f.id;
        teaser.innerHTML =
          "<small>" +
          f.id +
          (f.id.startsWith("W") ? " · Wasserweg" : " · Talexpedition") +
          "</small>" +
          f.question;
      }
      teaser.hidden = false;
      const x = clamp(f.pin.x, teaser.offsetWidth / 2 + 6, w - teaser.offsetWidth / 2 - 6);
      const y = clamp(f.pin.y - 43, teaser.offsetHeight / 2 + 10, h - teaser.offsetHeight / 2 - 10);
      teaser.style.transform = "translate(" + x + "px," + y + "px) translate(-50%,-50%)";
      line.setAttribute("d", "M" + x + " " + y + " L" + f.pin.x + " " + f.pin.y);
      return;
    }
    if (!f?.visible) {
      clear();
      return;
    }
    if (e.phase === "predict") {
      const x = clamp(f.pin.x, 105, w - 105),
        y = clamp(f.pin.y - 50, top + 22, h - box.dock - 32);
      teaser.hidden = false;
      if (key !== "intro") {
        key = "intro";
        teaser.innerHTML =
          (e.index === catchment + 1
            ? "<small>Kurma · Stufe "
            : e.index === catchment
              ? "<small>Vasuki · Stufe "
              : "<small>Infinity · Stufe ") +
          (e.level + 1) +
          "</small>" +
          ["Wo ist es steiler?", "Was zeigt Säule B?", "Wie hoch steigt das Wasser?", ...intro][e.index];
      }
      teaser.style.transform = "translate(" + x + "px," + y + "px) translate(-50%,-50%)";
      line.setAttribute("d", "M" + x + " " + y + " L" + f.pin.x + " " + f.pin.y);
      return;
    }
    teaser.hidden = true;
    const id =
      e.index >= 3
        ? e.index + "/" + e.revision + "/" + e.phase + "/" + e.level
        : [
            e.index,
            e.level,
            e.cursor,
            e.field,
            e.reverse,
            ...e.marks,
            e.pipe.a,
            e.pipe.b,
            e.pipe.q,
            e.lake.t,
            e.lake.h,
            e.lake.wide,
            e.flows.input,
            e.flows.output,
            e.dependent,
          ].join("/");
    if (key !== id) {
      key = id;
      board.innerHTML = e.index >= 3 ? northBoard(e) : instrumentsHTML(e, field.rows);
      labels.replaceChildren(
        ...f.tags.map((t) => {
          const el = document.createElement("span");
          el.className = t.color;
          el.textContent = t.text;
          return el;
        }),
      );
    }
    board.hidden = false;
    const bw = board.offsetWidth,
      bh = board.offsetHeight;
    const x = clamp(side ? f.pin.x - box.leftWidth * 0.5 - bw * 0.58 : f.pin.x - bw / 2, 6, w - bw - 6);
    const y = clamp(side ? f.pin.y - bh * 0.46 : top + (f.pin.y - top) * 0.035, top, h - box.dock - bh - 5);
    board.style.transform = "translate(" + x + "px," + y + "px)";
    const bx = side ? x + bw : x + bw * 0.5,
      by = side ? y + bh * 0.52 : y + bh;
    line.setAttribute("d", "M" + bx + " " + by + " L" + f.pin.x + " " + f.pin.y);
    const occupied = [{ x, y, w: bw, h: bh }];
    const grip = e.index ? field.targets[0] : null;
    if (e.index >= 4)
      for (const p of field.targets.slice(1)) occupied.push({ x: p.x - 25, y: p.y - 25, w: 50, h: 50 });
    if (grip) occupied.push({ x: grip.x - 25, y: grip.y - 25, w: 50, h: 50 });
    for (const [i, t] of f.tags.entries()) {
      const el = labels.children[i];
      el.hidden = !t.p.inside;
      if (el.hidden) continue;
      const width = el.offsetWidth,
        height = el.offsetHeight;
      const left = clamp(t.p.x - width / 2, 3, w - width - 3);
      let placed = false;
      for (const offset of [-height - 8, 10, -height - 38, 40]) {
        const y = t.p.y + offset;
        if (
          y < top ||
          y + height > h - box.dock - 3 ||
          occupied.some(
            (b) =>
              left < b.x + b.w + 4 && left + width + 4 > b.x && y < b.y + b.h + 3 && y + height + 3 > b.y,
          )
        )
          continue;
        el.style.transform = "translate(" + left + "px," + y + "px)";
        occupied.push({ x: left, y, w: width, h: height });
        placed = true;
        break;
      }
      el.hidden = !placed;
    }
  }
  return { show, clear };
}
