import { boardPress, tapValue } from "../waypost/press.js";
import { waypostCSS } from "../waypost/style.js";
import { brush } from "../catchment/brush.js";
import { index as catchment } from "../catchment/catalog.js";
import { displayCSS } from "../lookout/display.js";
import { sampleAt } from "../lookout/sampling.js";
import { css } from "../field/style.js";
import {
  levels,
  stations,
  narrator,
  site,
  experiment,
  step,
  outcome,
  readiness as ready,
} from "../pass/catalog.js";
import * as displayNorth from "../pass/readings.js";
import * as north from "../pass/actions.js";
import { basin } from "../learn/models.js";
import { stationSpace, layout, stationAt } from "./space.js";
import { projection } from "../pass-host/hologram.js";
import { readout, parameterControls, fmt } from "../learn/readings.js";
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const button = (id, label, primary = false) =>
  '<button data-act="' + id + '" class="' + (primary ? "primary" : "") + '">' + label + "</button>";
const choices = (key, values) =>
  '<div class="study-choice">' + values.map((v, i) => button(key + i, v)).join("") + "</div>";
function reading(station) {
  const refs = station.refs
    .map(([name, link]) => {
      const wiki = /^\d+$/.test(link);
      const url = wiki ? "https://de.wikipedia.org/w/index.php?oldid=" + link : link;
      return (
        '<a class="study-ref" rel="noopener noreferrer" target="_blank" href="' +
        url +
        '">' +
        name +
        (wiki ? " · Wikipedia " + link : "") +
        " ↗</a>"
      );
    })
    .join("");
  return (
    "<details><summary>Quellen &amp; CodeCompass</summary>" +
    refs +
    "<p>Im Lernpfad das Wiki öffnen und nach „" +
    ({
      W02: "Volumen",
      W04: "Freier Fall",
      W05: "Binomialverteilung",
      W06: "Satz von Bayes",
      M02: "Eulersche Formel",
      G01: "Stratigraphie",
      G02: "Erosion",
      G03: "Grundwasser",
      G04: "Gesteinskreislauf",
    }[station.id] ?? station.refs[0][0]) +
    "“ suchen. " +
    (station.id === "W02"
      ? "Das ist eine Ergänzung zur Durchflussmenge. Die Druckgleichung erklärt NASA Glenn."
      : "Das Stichwort ist ein Suchvorschlag im Lernpfad.") +
    "</p>" +
    '<a class="study-ref" rel="noopener noreferrer" target="_blank" href="https://webrtc.ananta.de/codecompass/#guide">CodeCompass · Lernpfad ↗</a></details>'
  );
}
export function attachLab(root, canvas, view, signal, focus) {
  const stroke = brush();
  const field = stationSpace(),
    shell = document.createElement("section");
  shell.className = "fieldbook";
  shell.setAttribute("aria-label", "Feldbuch des Wasserwegs");
  shell.innerHTML =
    "<style>" +
    css +
    displayCSS +
    waypostCSS +
    '</style><button class="interact" hidden data-act="activate"></button><nav class="top-tools" aria-label="Messansicht" hidden><button data-act="left" aria-label="Blick nach links">←</button><button data-act="right" aria-label="Blick nach rechts">→</button><button data-act="read" aria-pressed="false">Lesen</button><button data-act="back">Zurück</button></nav><button class="study-entry" data-act="book">◇ Wasserlabor</button><div class="study-mark" hidden></div><div class="study-target" hidden></div><section class="study-card" aria-label="Wasserlabor" hidden><header class="study-head"><div><small></small><b></b></div>' +
    button("close", "Zurück") +
    '</header><div class="study-content" tabindex="-1"></div><footer class="study-foot"></footer></section>';
  root.append(shell);
  const $ = (s) => shell.querySelector(s),
    entry = $(".study-entry"),
    card = $(".study-card"),
    content = $(".study-content"),
    foot = $(".study-foot"),
    label = $(".study-mark"),
    target = $(".study-target");
  const second = document.createElement("span");
  second.className = "other-handle";
  second.hidden = true;
  shell.append(second);
  const displayLayer = projection(shell),
    action = $(".interact"),
    tools = $(".top-tools");
  function activate(request) {
    if (
      !card.hidden ||
      unavailable ||
      near < 0 ||
      ["climb", "crest", "fall"].includes(pos?.mode) ||
      field.focus?.index !== near ||
      root.dataset.rider === "true" ||
      root.dataset.lens !== "play" ||
      root.querySelector(".lake-sheet:not([hidden])")
    )
      return false;
    const lesson = request ?? (near === 0 && selected === 3 ? 3 : near);
    if (site(lesson) !== near) return false;
    begin(lesson);
    return true;
  }
  let selected = -1,
    near = -1,
    e = null,
    level = 0,
    pos,
    lastTime,
    elapsed = 0,
    drag,
    dirty = true;
  const completed = new Set();
  let unavailable = false;
  const levelSelect = () =>
    '<label>Stufe <select aria-label="Lernstufe">' +
    levels
      .map(
        (name, i) =>
          '<option value="' +
          i +
          '" ' +
          (level === i ? "selected" : "") +
          ">L" +
          (i + 1) +
          " · " +
          name +
          "</option>",
      )
      .join("") +
    "</select></label>";
  const distance = (s) => Math.hypot(s.x - pos.x, s.z - pos.z);
  function guide() {
    if (!pos || unavailable) return;
    const i = site(selected) === near ? -1 : selected;
    let text = "◇ Wasserlabor";
    if (i >= 0) {
      const s = stations[i],
        theta = Math.atan2(s.x - pos.x, pos.z - s.z) - view.yaw;
      text =
        near === i
          ? "◆ " + s.name
          : "◇ " +
            s.id +
            " · " +
            ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][((Math.round((theta * 4) / Math.PI) % 8) + 8) % 8] +
            " " +
            Math.ceil(distance(s)) +
            " m";
    }
    if (entry.textContent !== text) entry.textContent = text;
  }
  function close() {
    if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
    if (e?.index >= catchment) {
      content.replaceChildren();
      foot.replaceChildren();
    }
    second.hidden = true;
    drag = e = null;
    field.clear();
    displayLayer.clear();
    tools.hidden = true;
    delete root.dataset.reading;
    card.hidden = target.hidden = label.hidden = true;
    entry.hidden = false;
    delete root.dataset.study;
    delete root.dataset.lessonPhase;
    guide();
    focus();
  }
  function display() {
    press.cancel();
    const station = e && stations[e.index];
    displayLayer.clear();
    action.hidden = true;
    tools.hidden = !e;
    delete root.dataset.reading;
    tools.querySelector('[data-act="read"]').setAttribute("aria-pressed", "false");
    entry.hidden = true;
    card.hidden = false;
    root.dataset.study = station?.id ?? "book";
    root.dataset.lessonPhase = e?.phase ?? "book";
    $(".study-head small").textContent = station
      ? station.id + "  /  " + station.place
      : "Expedition  ·  " + completed.size + " / " + stations.length;
    $(".study-head b").textContent = station?.name ?? "Durch das Tal";
    content.scrollTop = 0;
    foot.replaceChildren();
    label.hidden = !e;
    target.hidden = true;
    if (!e) {
      content.innerHTML =
        '<h3>Wasser, Flug und Gestein</h3><p>Wähle einen Ort und folge der Richtung zur Tafel. Drücke dort E oder tippe auf die goldene Aktion. Am Fallfuß beginnt die Reise. Die Brücke öffnest du mit Ananta. Zum Adlerkreis kletterst du am Fallfuß hinauf. Geh nach der Landung links vom Sattel zur Tafel.</p><div class="study-choice">' +
        stations
          .map((s, i) =>
            button(
              "go" + i,
              (completed.has(i) ? "✓ " : "") +
                s.id +
                " · " +
                s.name +
                "<br><small>" +
                s.place +
                " · " +
                (site(i) === near ? "Hier" : Math.ceil(distance(s)) + " m") +
                "</small>",
            ),
          )
          .join("") +
        "</div><p>Deine Messungen bleiben nur in diesem geöffneten Tal. Du kannst jede Station einzeln besuchen.</p>";
      foot.innerHTML = button("free", "Frei erkunden");
    } else {
      const s = station;
      tools.querySelector('[data-act="read"]').disabled = false;
      label.textContent = [
        "Ostbach · im Tal gemessen",
        "Rohrmodell · links A, rechts B",
        "Messbecken · Modellzeit",
        ...displayNorth.intro,
      ][e.index];
      if (e.phase === "predict") {
        content.innerHTML =
          '<p class="study-kicker">' +
          (station.id === "G04" ? "Kurma" : e.index === catchment ? "Vasuki" : "Infinity") +
          " · Deine Vermutung</p><h3>" +
          s.question +
          "</h3>" +
          (site(e.index) === 0
            ? button("switchFall", e.index === 0 ? "W04 · Fallzeit messen" : "W01 · Gefälle messen")
            : "") +
          choices("guess", s.choices) +
          "<small>Erst vermuten, dann ausprobieren. Du kannst alles zurücksetzen.</small>";
        tools.querySelector('[data-act="read"]').disabled = true;
        foot.innerHTML = levelSelect() + button("book", "Orte");
      } else if (e.phase === "measure") {
        content.innerHTML =
          '<p class="bubble"><span class="study-kicker">' +
          narrator(e) +
          " · L" +
          (level + 1) +
          "</span>" +
          s.task +
          '</p><div class="study-read" aria-live="off"></div><div class="controls">' +
          (e.index >= 3 ? displayNorth.controls(e, button) : parameterControls(e)) +
          '</div><p class="study-info" role="status"></p><small>' +
          [
            "Waagerechter Weg entlang der Bachmitte. Der goldene Stab folgt deiner Auswahl. Helle Linie = waagerechte Strecke. Goldpunkt = Modelltempo 1 m/s bachabwärts.",
            "Voll gefülltes, waagerechtes Rohr. Kein offener Bach. Beide Drücke relativ zur Luft.",
            "Modell ohne Grundwasser. 1 bis 600 Sekunden. Überlauf und fehlende Entnahme werden getrennt gezählt.",
            ...displayNorth.notes,
          ][e.index] +
          "</small>";
        foot.innerHTML = button("reset", "Neu") + button("explain", "Auswerten", true);
        refresh();
      } else {
        const result = outcome(e, field.rows);
        const done = e.choice === s.correct;
        content.innerHTML =
          '<div class="study-kicker">' +
          narrator(e) +
          " · L" +
          (level + 1) +
          '</div><div class="study-note"><strong>' +
          (e.guess === result.answer ? "Richtig vermutet" : "Vergleiche deine Vermutung") +
          "</strong><br>" +
          "Deine Wahl: " +
          s.choices[e.guess] +
          ". " +
          result.why +
          "</div><p>" +
          s.lessons[level] +
          '</p><div class="study-read">' +
          (e.index >= 3 ? displayNorth.read(e) : readout(e, field.rows)) +
          "</div><details><summary>Andere Erklärungstiefe</summary>" +
          levelSelect() +
          "</details>" +
          reading(s) +
          '<p class="study-kicker">Luna · Übertrage es</p><h3>' +
          s.transfer +
          "</h3>" +
          choices("pick", s.options) +
          '<p class="study-feedback" role="status">' +
          (done
            ? "Richtig! Auftrag abgeschlossen." + (e.index === 5 ? displayNorth.reveal(e) : "")
            : e.choice === null
              ? ""
              : s.hint) +
          "</p>";
        foot.innerHTML =
          button("reset", "Neu") +
          button("resume", "Messen") +
          (done ? button("next", e.index === stations.length - 1 ? "Feldbuch" : "Weiter", true) : "");
      }
    }
    content.focus({ preventScroll: true });
  }
  function refresh() {
    if (e?.phase !== "measure") return;
    if (e.index >= 3) return displayNorth.refresh(e, content, $('[data-act="explain"]'));
    if (!e.index && !field.rows) {
      $('[data-act="explain"]').disabled = true;
      return;
    }
    $(".study-read").innerHTML = readout(e, field.rows);
    for (const slider of content.querySelectorAll("input")) {
      const k = slider.dataset.param,
        value =
          k === "cursor"
            ? e.cursor
            : e.index === 1
              ? Math.round(e.pipe[k] * (k === "q" ? 1000 : 10000))
              : k === "initial"
                ? e.initial
                : e.flows[k];
      slider.value = String(value);
      const out = slider.parentElement.querySelector("output");
      out.textContent = fmt(value, 3) + " " + slider.dataset.unit;
      slider.setAttribute("aria-valuetext", out.textContent);
    }
    const act = (id) => $('[data-act="' + id + '"]');
    let hint = "";
    if (e.index === 1 && ready(e)) e.observed = true;
    if (e.index === 0) {
      const at = e.marks.includes(e.cursor);
      act("mark").disabled = at || e.marks.length === 5;
      act("undo").disabled = !e.marks.length;
      act("field").textContent = e.field === "floor" ? "Zum Spiegel" : "Zum Bett";
      act("reverse").setAttribute("aria-pressed", String(e.reverse));
      hint =
        e.marks.length +
        "/5 Stäbe · " +
        (e.field === "floor" ? "Bett" : "Spiegel") +
        " · " +
        (e.reverse ? "aufwärts" : "abwärts");
    } else if (e.index === 2) {
      act("play").textContent = e.playing ? "Pause" : "Start";
      act("speed").textContent = e.speed + "×";
      act("shape").textContent = e.lake.wide ? "Gerades Becken · Neustart" : "Breiteres Becken · Neustart";
      for (const k of ["play", "minute", "step"]) act(k).disabled = e.lake.t >= 600;
      hint = (e.lake.wide ? "A(h) = 160 + 40h in m²" : "A = 200 m²") + (e.lake.t >= 600 ? " · Ende" : "");
    }
    const valid = ready(e);
    if (e.index === 2 && !valid)
      hint += " · Erst den Startversuch mit +60 s messen. Bei abweichenden Werten „Neu“ wählen.";
    act("explain").disabled = !valid;
    $(".study-info").textContent =
      hint || (!valid ? "Zuerst den Startversuch einstellen." : "Messung bereit.");
  }
  function begin(i) {
    if (site(i) !== near) {
      selected = i;
      close();
      return;
    }
    selected = i;
    e = experiment(i, level);
    elapsed = 0;
    lastTime = undefined;
    dirty = true;
    display();
  }
  function mark() {
    if (!e.marks.includes(e.cursor) && e.marks.length < 5) e.marks.push(e.cursor);
  }
  function restartTank(wide) {
    e.lake = basin(e.initial, wide);
    e.series = [[0, e.initial]];
    e.playing = false;
    elapsed = 0;
  }
  function choose(k) {
    if (k === "activate") return activate();
    if (k === "left" || k === "right") {
      field.pan(field.direction + (k === "left" ? -0.65 : 0.65));
      return;
    }
    if (k === "read") {
      const value = root.dataset.reading !== "true";
      root.dataset.reading = String(value);
      tools.querySelector('[data-act="read"]').setAttribute("aria-pressed", String(value));
      content.scrollTop = 0;
      return;
    }
    if (k === "back" || k === "close") {
      selected = -1;
      return close();
    }
    if (k === "book") {
      e = null;
      field.clear();
      return display();
    }
    if (k === "free") {
      selected = -1;
      return close();
    }
    if (k.startsWith("go")) {
      selected = +k.slice(2);
      return close();
    }
    if (!e) return;
    if (k === "switchFall" && site(e.index) === 0 && near === 0 && e.phase === "predict")
      return begin(e.index === 0 ? 3 : 0);
    if (k === "reset") return begin(e.index);
    if (k === "next") {
      selected = e.index + 1;
      if (selected === stations.length) {
        selected = -1;
        e = null;
        field.clear();
        return display();
      }
      return close();
    }
    if (k.startsWith("guess")) {
      e.guess = +k.slice(-1);
      e.phase = "measure";
      return display();
    }
    if (k.startsWith("pick")) {
      e.choice = +k.slice(-1);
      if (e.choice === stations[e.index].correct) completed.add(e.index);
      if (e.index === 5) e.revision++;
      display();
      $(".study-feedback").scrollIntoView({ block: "nearest" });
      return;
    }
    if (k === "explain" && !ready(e)) return;
    if (e.index === 5 && k === "resume") {
      e.choice = null;
      e.revision++;
    }
    if (k === "explain" || k === "resume") {
      e.playing = false;
      e.phase = k === "explain" ? "explain" : "measure";
      return display();
    }
    if (e.index >= 3 && e.phase === "measure") {
      lastTime = undefined;
      north.action(e, k, matchMedia("(prefers-reduced-motion: reduce)").matches);
      return refresh();
    }
    switch (k) {
      case "mark":
        mark();
        break;
      case "undo": {
        const i = e.marks.indexOf(e.cursor);
        e.marks.splice(i < 0 ? -1 : i, 1);
        break;
      }
      case "reverse":
        e.reverse = !e.reverse;
        break;
      case "field":
        e.field = e.field === "floor" ? "wet" : "floor";
        break;
      case "step":
      case "minute":
        e.playing = false;
        step(e, k === "step" ? 1 : 60);
        break;
      case "play":
        e.playing = !e.playing;
        lastTime = undefined;
        break;
      case "speed":
        e.speed = e.speed === 1 ? 5 : e.speed === 5 ? 20 : 1;
        break;
      case "shape":
        restartTank(!e.lake.wide);
        break;
      case "dependent":
        e.dependent = !e.dependent;
        if (e.dependent) e.flows.output = Math.min(2, e.flows.output);
        return display();
    }
    refresh();
  }
  shell.onclick = (ev) => {
    const b = ev.target.closest("[data-act]");
    if (b) choose(b.dataset.act);
  };
  shell.onchange = (ev) => {
    if (ev.target.matches("select")) {
      level = e.level = +ev.target.value;
      display();
    }
  };
  function adjust(k, v) {
    if (e.index >= 3) {
      north.adjust(e, k, v);
      return refresh();
    }
    if (k === "cursor") e.cursor = v;
    else if (e.index === 1) {
      e.pipe[k] = v / (k === "q" ? 1000 : 10000);
    } else if (k === "initial") {
      e.initial = v;
      restartTank(e.lake.wide);
    } else e.flows[k] = v;
    if (e.index === 2 && (k === "input" || k === "output")) {
      e.handle = k === "input" ? 1 : 0;
      target.setAttribute("aria-label", k === "input" ? "Zulauf" : "Ablauf");
    }
    refresh();
  }
  shell.oninput = (ev) => {
    const x = ev.target;
    if (x.matches("input")) adjust(x.dataset.param, +x.value);
  };
  shell.onpointerdown = (ev) => {
    const graph = ev.target.closest(".study-chart");
    if (field.rows && graph && e?.phase === "measure" && e.index === 0) {
      const s =
        clamp(
          (new DOMPoint(ev.clientX, ev.clientY).matrixTransform(graph.getScreenCTM().inverse()).x - 34) / 242,
          0,
          1,
        ) * field.rows.at(-1).s;
      adjust(
        "cursor",
        field.rows.reduce(
          (best, p, i) => (Math.abs(p.s - s) < Math.abs(field.rows[best].s - s) ? i : best),
          0,
        ),
      );
    }
  };
  root.addEventListener(
    "keydown",
    (ev) => {
      if (card.hidden) {
        if (
          ev.target === canvas &&
          near === 0 &&
          !ev.repeat &&
          !ev.ctrlKey &&
          !ev.altKey &&
          !ev.metaKey &&
          (ev.code === "Digit4" || ev.code === "Digit1") &&
          activate(ev.code === "Digit4" ? 3 : 0)
        ) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
        }
        return;
      }
      if (ev.key === "Escape" || (ev.target === canvas && ev.code === "KeyE" && !ev.repeat)) {
        ev.preventDefault();
        ev.stopPropagation();
        close();
        return;
      }
      if (ev.target === canvas) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
      }
    },
    { capture: true, signal },
  );
  const press = boardPress(canvas, (x, y) => field.pick(x, y), activate);
  window.addEventListener("blur", press.cancel, { signal });
  document.addEventListener("visibilitychange", press.cancel, { signal });
  function worldInput(ev) {
    if (card.hidden) {
      if (press(ev)) ev.stopImmediatePropagation();
      return;
    }
    ev.stopImmediatePropagation();
    if (e?.phase !== "measure" || !field.targets) return;
    const rect = canvas.getBoundingClientRect(),
      x = ev.clientX - rect.left,
      y = ev.clientY - rect.top;
    if (e.index === catchment && e.page === "map") return stroke(ev, canvas, e, field.targets, x, y, refresh);
    if (ev.type === "pointerdown") {
      const distance = (p) => Math.hypot(x - p.x, y - p.y);
      if (e.index >= 3) {
        const i = field.targets.reduce((a, p, i) => (distance(p) < distance(field.targets[a]) ? i : a), 0);
        if (!field.targets[i].inside || distance(field.targets[i]) > 48) return;
        if (e.index >= 6) {
          choose("target" + i);
          return;
        }
        if (e.index === 3) {
          drag = { id: ev.pointerId, y, start: e.height };
          canvas.setPointerCapture(ev.pointerId);
        } else if (e.index === 4) {
          e.bowl = i;
          choose("rain");
        } else {
          if (e.zone !== i) choose("zone");
          choose("positive");
        }
        return;
      }
      if (e.index === 0) {
        const i = sampleAt(field.targets, e.cursor, distance);
        if (field.targets[i].inside && distance(field.targets[i]) < 48) {
          e.cursor = i;
          mark();
          refresh();
        }
        return;
      }
      const inlet = e.index === 2 && distance(field.targets[1]) < distance(field.targets[0]);
      const markPoint = field.targets[Number(inlet)];
      if (!markPoint.inside || distance(markPoint) > 48 || drag) return;
      const control = e.index === 1 ? "b" : inlet ? "input" : "output";
      drag = { id: ev.pointerId, x, y, control, start: e.index === 1 ? e.pipe.b * 10000 : e.flows[control] };
      canvas.setPointerCapture(ev.pointerId);
    } else if (ev.pointerId === drag?.id) {
      if (e.index === 1 || e.index === 2) {
        if (Math.hypot(drag.x - x, drag.y - y) > 7) drag.moved = true;
        if (!drag.moved && ev.type === "pointermove") return;
        if (!drag.moved && ev.type === "pointerup") {
          adjust(drag.control, tapValue(e.index, drag.start, e.dependent && drag.control === "output"));
        }
      }
      if (ev.type !== "pointermove") {
        drag = null;
        return;
      }
      const delta = drag.y - y;
      if (e.index === 3) return adjust("height", drag.start + delta / 42);
      if (e.index === 1) adjust("b", clamp(Math.round((drag.start + delta * 3) / 10) * 10, 100, 400));
      else
        adjust(
          drag.control,
          clamp(
            Math.round((drag.start + delta / 24) * 10) / 10,
            0,
            e.dependent && drag.control === "output" ? 2 : 4,
          ),
        );
    }
  }
  for (const name of ["pointerdown", "pointermove", "pointerup", "pointercancel", "lostpointercapture"])
    canvas.addEventListener(name, worldInput, { capture: true, signal });
  signal.addEventListener("abort", () => field.dispose(), { once: true });
  document.addEventListener(
    "visibilitychange",
    () => {
      lastTime = undefined;
      if (e?.playing) {
        e.playing = false;
        refresh();
      }
    },
    { signal },
  );
  function update(p) {
    pos = p;
    if (!pos) {
      near = -1;
      if (!card.hidden) close();
      return;
    }
    near = stationAt(p);
    if (e && near !== site(e.index)) close();
    guide();
  }
  function draw(scene, camera, time) {
    if (unavailable || (!e && !pos)) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const dock = e ? card.offsetHeight + 12 : 0;
    const box = { ...layout(w, h, dock), dock };
    if (e?.playing && e.index >= 3) {
      const now = performance.now();
      if (lastTime !== undefined) {
        north.advance(e, Math.min(0.5, (now - lastTime) / 1000));
        refresh();
      }
      lastTime = now;
    } else if (e?.playing) {
      const now = performance.now();
      if (lastTime !== undefined) elapsed += Math.min(0.5, (now - lastTime) / 1000) * e.speed;
      lastTime = now;
      if (elapsed >= 1) {
        const n = Math.floor(elapsed);
        elapsed -= n;
        step(e, n);
        refresh();
      }
    }
    try {
      field.draw(scene, camera, e, time, box, pos);
      if (e || card.hidden) displayLayer.show(field, e, box);
      const points = field.focus?.buttons;
      if (!e && card.hidden && points?.length) {
        const value = points
          .map(({ lesson, x, y }) => stations[lesson].id + "," + Math.round(x) + "," + Math.round(y))
          .join(";");
        if (canvas.dataset.keys3d !== value) canvas.dataset.keys3d = value;
      } else delete canvas.dataset.keys3d;
      const canUse =
        card.hidden &&
        near >= 0 &&
        !["climb", "crest", "fall"].includes(pos.mode) &&
        field.focus?.index === near;
      action.hidden = !canUse;
      if (canUse) {
        const text = "E · " + (near === 0 ? "1 Gefälle · 4 Fallzeit" : stations[near].name);
        if (action.textContent !== text) action.textContent = text;
        action.dataset.station = stations[near].id;
      }
    } catch {
      unavailable = true;
      close();
      field.dispose();
      entry.disabled = true;
      entry.textContent = "Messgeräte nicht verfügbar";
      return;
    }
    if (e && !field.targets) return;
    if (e && dirty) {
      dirty = false;
      refresh();
    }
    target.hidden = !e || e.phase !== "measure";
    if (!target.hidden && e.index === 2) {
      const choice = e.handle ?? 0;
      const pin = field.targets[1 - choice];
      second.hidden = !pin?.inside;
      if (pin?.inside) {
        second.style.left = pin.x + "px";
        second.style.top = pin.y + "px";
        second.textContent = choice ? "Ablauf" : "Zulauf";
      }
      target.dataset.handle = choice ? "Zulauf" : "Ablauf";
    } else second.hidden = true;
    if (!target.hidden) {
      const p =
        field.targets[
          (e.index === catchment && e.page === "map") || e.index === 0
            ? e.cursor
            : (e.handle ?? e.zone ?? e.bowl ?? 0)
        ];
      if (!p?.inside) {
        target.hidden = true;
        return;
      }
      target.style.left = p.x + "px";
      target.style.top = p.y + "px";
    }
  }
  return {
    draw,
    activate,
    update,
    get active() {
      return !card.hidden;
    },
  };
}
