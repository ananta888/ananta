import { readingCSS } from "./archway/layout.js";
import { observer as studyObserver } from "./strata/player.js";
import { attachDisplay } from "./lookout/display.js";
import { attachLab } from "./waypost-host/panel.js";
import { mountPick } from "./crag/controls.js";
import { mountVideo } from "./crag/video.js";
import { manualInput } from "./waypost/grip.js";
import { interpolateWildlife } from "./stride/wildlife.js";
import { flightControls } from "./eagle/controls.js";
import { blendBird } from "./eagle/route.js";
import { trail } from "./traverse/hud.js";
import { blendPhases } from "./traverse/route.js";
import { photoControl } from "./art/photo.js";
import { stops, validLake, incorrect } from "./lake/quests.js";
const pages = [
  [
    "Vasuki · Das Rätsel der Quelle",
    "Lausche einen Augenblick. Ich stürze über Felsen und bleibe doch am selben Ort. Du hörst mich, bevor du mich siehst. Was bin ich?",
    ["Ein Regentropfen", "Der Wasserfall"],
    "Ein Tropfen wandert weiter. Was bleibt an der Felskante zurück?",
  ],
  [
    "Kurma · Der verborgene Uferweg",
    "Vasuki nickt. „Das Wasser zieht weiter, der Fall bleibt.“ Kurma hebt den Kopf. „Geh langsam mit mir. Zwei Zeichen am Westufer erzählen, wie der See die Erde schützt.“",
    ["Kurmas Spur folgen"],
  ],
  [
    "Kurma · Das erste Zeichen",
    "Betrachte das Schilf. Der Wind bewegt die Halme. Was halten die Wurzeln am Ufer fest?",
    ["Die Erde", "Den Wind"],
    "Denk an die Erde zwischen den feinen Wurzeln.",
  ],
  [
    "Kurma · Die Lotusblüte",
    "Das Wurzelgeflecht hält den Boden. Sieh jetzt auf das breite Blatt. Wo bekommt es auf dem Wasser Licht?",
    ["Unter dem Schlamm", "An der Oberfläche"],
    "Schau auf die Seite, die der Sonne zugewandt ist.",
  ],
  [
    "Vasuki und Kurma · Das Wissen des Sees",
    "Die Lotusblüte öffnet sich. „Der Boden gibt Halt, die Oberfläche Licht“, sagt Kurma leise. Vasuki zeigt dir die leuchtenden Wegzeichen am Westufer. Der Pfad bleibt für alle im Tal sichtbar.",
    [],
  ],
];
export function lakeJournal(root, send, focus, view) {
  const section = document.createElement("section");
  section.className = "lake-journal";
  section.hidden = true;
  section.innerHTML = `<button class="lake-toggle" aria-expanded="false">Hüter am See</button>
 <section class="lake-sheet" hidden aria-label="Wissen am See">
 <small>FREIE ERZÄHLUNG AUS DEM TAL</small><h3></h3><p class="lake-line"></p>
 <div class="lake-answers"></div><p role="status"></p>
 <details><summary>Die Hüter und ihre Namen</summary><p>Vasuki, der aufmerksame Schlangenkönig, stellt Rätsel. Kurma, die geduldige Schildkröte, kennt die alten Wege. In der indischen Erzählung vom Quirlen des Milchozeans trägt Kurma den Berg Mandara. Vasuki dient als Seil. Ihre gemeinsame Reise am Wasserfallsee ist für dieses Spiel erfunden.</p></details>
 <button class="lake-close">Weitergehen</button>
 </section>`;
  root.append(section);
  const $ = (q) => section.querySelector(q),
    toggle = $(".lake-toggle"),
    sheet = $(".lake-sheet"),
    answers = $(".lake-answers");
  let previous = -1,
    wasNear = false;
  function open(show) {
    sheet.hidden = !show;
    view.lakeFocus = show && previous < 2;
    toggle.setAttribute("aria-expanded", String(show));
    if (show) $(".lake-close").focus({ preventScroll: true });
    else focus();
  }
  toggle.onclick = () => open(sheet.hidden);
  $(".lake-close").onclick = () => open(false);
  section.onkeydown = (e) => {
    if (e.key === "Escape") open(false);
  };
  return (state) => {
    if (!validLake(state)) {
      view.lakeFocus = false;
      section.hidden = true;
      return;
    }
    section.hidden = false;
    const [step, near] = state.lake,
      p = state.players.find((v) => v.id === state.self),
      goal = stops[step];
    root.dataset.lake = String(step);
    root.dataset.lakeAt = [p.x, p.z].join(",");
    root.dataset.lakeNear = String(near);
    let direction = "";
    if (goal && !near) {
      const x = goal.x - p.x,
        z = goal.z - p.z;
      const sector = (Math.round(((Math.atan2(x, -z) - view.yaw) * 4) / Math.PI) + 8) % 8;
      direction =
        ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][sector] + " " + Math.ceil(Math.hypot(x, z)) + " m";
    }
    const name = step === 0 ? "Vasuki & Kurma" : step < 4 ? "Kurma" : "Wissen am See";
    const text = name + (direction ? " · " + direction : near ? " · Zuhören" : " ✓");
    if (toggle.textContent !== text) toggle.textContent = text;
    if (previous === step && near === wasNear) return;
    const advance = previous !== -1 && previous !== step;
    previous = step;
    view.lakeFocus = !sheet.hidden && step < 2;
    wasNear = near;
    const [title, line, choices, hint] = pages[step];
    $("h3").textContent = title;
    $(".lake-line").textContent =
      near || !goal
        ? line
        : [
            "Links von der Brücke ziehen Vasuki und Kurma am Ufer entlang. Folge dem türkisfarbenen Licht am Ufer.",
            "Vasukis Rätsel ist gelöst. Kehre an den See zu Kurma zurück.",
            "Der Weg führt nach Westen. Suche das erste türkisfarbene Zeichen am Farnweg.",
            "Die Wurzeln halten die Erde fest. Folge dem Weg weiter Richtung Norden bis zur Lotusblüte.",
          ][step];
    $('[role="status"]').textContent = "";
    answers.replaceChildren();
    if (near)
      choices.forEach((choice, answer) => {
        const button = document.createElement("button");
        button.textContent = choice;
        button.onclick = () => {
          send("lake", { step, answer });
          if (hint && incorrect(step, answer)) $('[role="status"]').textContent = hint;
        };
        answers.append(button);
      });
    if (advance && !sheet.hidden) {
      sheet.scrollTop = 0;
      (answers.firstElementChild ?? $(".lake-close")).focus({ preventScroll: true });
    }
  };
}

import { movementPump } from "./lake/movement.js";
import { renderView } from "./view.js";
import { reach, destination } from "./valley.js";
import { tasks, clamp, zone } from "./valley.js";
import { controls } from "./controls.js";

function decode(poses) {
  return poses.map(([id, x, y, z, yaw]) => ({ id, x: x / 100, y: y / 100, z: z / 100, yaw: yaw / 100 }));
}
export function interpolate(a, b, f) {
  return b.map((p) => {
    const old = a.find((v) => v.id === p.id);
    if (!old) return p;
    const mix = (k) => old[k] + (p[k] - old[k]) * f;
    return { ...p, x: mix("x"), y: mix("y"), z: mix("z") };
  });
}
export function gamePanel(host, send, fallback) {
  const root = document.createElement("section"),
    abort = new AbortController();
  root.id = "world-panel";
  root.className = "expedition";
  root.setAttribute("aria-label", "Wasserfalltal");
  root.innerHTML = `
    <canvas tabindex="0" aria-label="Wasserfalltal. WASD zum Gehen, ziehen zum Umsehen, K für Spitzhacke, Leertaste für Sprung, Schub oder Einhaken, am Fels mit WASD klettern und E zum Interagieren."></canvas>
    <div class="trail"><div class="zone"></div><h2></h2><div class="progress"></div></div>
    <div class="options"><button class="camera">Ich-Sicht</button><button class="quality">Details +</button><button class="exit">Schließen</button></div>
    <div class="guide"><span class="needle" aria-hidden="true">➤</span><span class="distance"></span></div>
    <div class="speech" role="status"></div>
    <div class="stick" aria-label="Gehen"><span></span></div>
    <div class="actions"><button class="jump">Sprung</button><button class="use" disabled>Aktion</button></div>
    <div class="keys">WASD · Gehen &nbsp; Ziehen · Blick &nbsp; Leertaste · Sprung &nbsp; E · Aktion</div>`;
  const el = (k) => root.querySelector(k),
    canvas = el("canvas"),
    action = el(".use");
  const view = { yaw: 0.5, pitch: 0.032, first: false, low: true };
  const graphics = renderView(canvas);
  host.prepend(root);
  let frame,
    current,
    prior,
    received,
    lastDraw = -Infinity,
    previousStep = -1,
    notice,
    disposed = false;
  const focus = () => canvas.focus({ preventScroll: true });
  const act = () => {
    if (current && !action.disabled) send("use", { step: current.progress });
    focus();
  };
  el(".quality").textContent = view.low ? "Details +" : "Details −";
  const journal = lakeJournal(root, send, focus, view);
  photoControl(root, view, abort.signal, focus);
  const study = attachLab(root, canvas, view, abort.signal, focus);
  view.study = study;
  const input = controls(
    canvas,
    el(".stick"),
    view,
    () => {
      if (!study.activate()) act();
    },
    abort.signal,
  );
  const pilot = flightControls(root, canvas, view, send, focus, abort.signal);
  const tools = mountPick(root, canvas, send, view, abort.signal);
  const sheet = document.createElement("style");
  sheet.textContent = readingCSS;
  root.append(sheet);
  mountVideo(host, canvas, abort.signal);
  movementPump(canvas, el(".stick"), pilot.wrap(manualInput(input, view)), pilot.move, abort.signal);
  canvas.addEventListener("webglcontextlost", fallback, { once: true, signal: abort.signal });
  el(".exit").onclick = () => fallback(true);
  el(".jump").onclick = () => {
    focus();
    input.jump();
  };
  action.onclick = act;
  el(".camera").onclick = (e) => {
    view.first = !view.first;
    e.currentTarget.textContent = view.first ? "Folgen" : "Ich-Sicht";
    focus();
  };
  el(".quality").onclick = (e) => {
    view.low = !view.low;
    e.currentTarget.textContent = view.low ? "Details +" : "Details −";
    focus();
  };
  const set = (selector, text) => {
    const target = el(selector);
    if (target.textContent !== text) target.textContent = text;
  };
  function show(state) {
    const p = state.players.find((v) => v.id === state.self),
      goal = destination(state);
    const name = zone(p.x, p.z);
    set(".zone", name + "  ·  " + state.players.length + " im Tal");
    root.dataset.zone = name;
    root.dataset.progress = state.progress;
    root.dataset.lift = state.lift;
    root.dataset.players = state.players.length;
    root.dataset.position = [p.x, p.y, p.z].map(Math.round).join(",");
    if (previousStep !== state.progress) {
      previousStep = state.progress;
      set("h2", tasks[state.progress]?.[0] ?? "Das Tal ist erwacht");
      set(".progress", "◆ ".repeat(state.progress) + "◇ ".repeat(tasks.length - state.progress));
      clearTimeout(notice);
      set(".speech", tasks[state.progress - 1]?.[2] ?? "Folge dem goldenen Zeichen zu Ananta.");
      notice = setTimeout(() => set(".speech", ""), 6500);
    }
    if (state.progress === 2 && state.lift < 32) set(".distance", "Brücke steigt");
    if (!goal) {
      el(".guide").hidden = true;
      action.hidden = true;
      return;
    }
    const crossing = state.progress === 2 && p.z > -20 && Math.abs(p.x) < 16;
    const dx = (crossing ? 0 : goal.x) - p.x,
      dz = (crossing ? -22 : goal.z) - p.z,
      dist = Math.hypot(goal.x - p.x, goal.z - p.z);
    if (state.progress !== 2 || state.lift === 32)
      set(".distance", crossing ? "Zur Brücke" : Math.ceil(dist) + " m");
    el(".needle").style.transform = "rotate(" + (Math.atan2(dx, -dz) - view.yaw - Math.PI / 2) + "rad)";
    // Current servers decide before centimetre quantization. Older v2
    // fixtures have no hint and still recheck every interaction.
    const enabled = state.canUse ?? dist <= reach;
    action.disabled = !enabled;
    set(
      ".use",
      enabled
        ? ["Sprechen", "Kurbeln", "Sprechen", "Lösen", "Sprechen", "Pflanzen", "Wecken"][state.progress]
        : "Näher gehen",
    );
  }
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  function paint(now) {
    if (disposed) return;
    const still = motion.matches;
    view.still = still;
    if (current && !document.hidden && now - lastDraw >= (still ? 115 : view.low ? 40 : 23)) {
      lastDraw = now;
      const f = clamp((now - received) / 100, 0, 1);
      const state = {
        ...current,
        spin: current.spin.map((v) => v / 100),
        orb: current.orb.map((v, i) => (prior.orb[i] + (v - prior.orb[i]) * f) / 100),
        rotation: (prior.rotation + (current.rotation - prior.rotation) * f) / 100,
        lift: prior.lift + (current.lift - prior.lift) * f,
        eagle: blendBird(prior.eagle, current.eagle, f),
        motions: blendPhases(prior.motions, current.motions, f),
        players: interpolate(prior.players, current.players, f),
        pickPhase: current.gear.map(([id, n]) => {
          const before = prior.gear.find((row) => row[0] === id)?.[1] ?? n;
          return [id, before + (n - before) * f];
        }),
        wildClock: prior.tick + (current.tick - prior.tick) * f,
        fauna: interpolateWildlife(prior.fauna, current.fauna, f),
        guides: interpolate(prior.guides, current.guides, f),
      };
      try {
        graphics.render(state, view, still ? 1 : now / 1000);
      } catch {
        fallback();
        return;
      }
    }
    frame = requestAnimationFrame(paint);
  }
  frame = requestAnimationFrame(paint);
  focus();
  attachDisplay(root, canvas, abort.signal);
  return {
    update(data) {
      received = performance.now();
      prior = current;
      current = { ...data, players: decode(data.players), guides: decode(data.guides) };
      prior ??= current;
      // Input and action labels must not wait for a GPU frame.
      show(current);
      journal(current);
      trail(current, root, set, view);
      pilot.update(current);
      study.update(studyObserver(current));
      view.holdAvailable = root.dataset.grip === "true" || ["climb", "crest"].includes(root.dataset.gait);
      tools.update(current);
    },
    dispose() {
      disposed = true;
      abort.abort();
      cancelAnimationFrame(frame);
      clearTimeout(notice);

      root.remove();
      graphics.dispose();
    },
  };
}
