const $ = (id) => document.getElementById(id);
const agents = {
  luna: "Prüferin",
  ananta: "Koordinatorin",
  infinity: "Entdeckerin",
};
const caps = ["screen", "mouse", "keyboard"],
  roles = Object.keys(agents);
const name = (r) => r[0].toUpperCase() + r.slice(1);
const conf = {},
  sessions = {},
  pending = new Map();
let role = "ananta",
  rights = {},
  serial = 0,
  epoch = 0;
const query = new URLSearchParams(location.search);
let windowId = Number(query.get("win")) || null;
let port,
  remembered = [],
  requestedCrop = null;
async function start() {
  if (!windowId) windowId = (await browser.windows.getCurrent()).id;
  port = browser.runtime.connect({
    name: windowId + "-" + crypto.randomUUID(),
  });
  watch();
  await init();
  if (query.has("role")) selectPanel(Object.fromEntries(query));
}
function selectPanel(event) {
  if (!agents[event.role] || !conf[event.role]) return;
  role = event.role;
  const page = event.section;
  $("settings").open = page === "settings";
  if (page === "analysis" || page === "chat") sessions[role].mode = page;
  render();
  if (page === "follow") {
    $("mode").value = conf[role].mode === "follow" ? "still" : "follow";
    $("mode").onchange();
  } else if (page === "crop") {
    if (allowed(role, "screen")) $("crop").click();
    else showAccess();
  } else if (page === "settings") $("settings").scrollIntoView();
  else $("input").focus();
}
function showAccess() {
  requestedCrop = role;
  permissions();
  $("allow-screen").focus({ preventScroll: true });
  $("allow-screen").scrollIntoView({ block: "center" });
}
function notify(text) {
  $("status").textContent = text;
}
function grant(who, action) {
  port.postMessage({ op: "grant", role: who, action });
}
function allowed(r, cap) {
  return rights[r]?.includes(cap);
}
function permissions() {
  const any = roles.some((r) => rights[r]?.length);
  $("master").textContent = any ? "Alle aus" : "YOLO · alle";
  $("master").setAttribute("aria-pressed", any);
  $("toggle").textContent = rights[role]?.length ? "Sperren" : "YOLO";
  $("toggle").setAttribute("aria-pressed", !!rights[role]?.length);
  $("rights").textContent =
    name(role) +
    " · " +
    (rights[role]?.length || 0) +
    "/3 aktiv · Alt + Umschalt + " +
    (roles.indexOf(role) + 1);
  for (const r of roles) $(r).dataset.active = !!rights[r]?.length;
  for (const cap of caps) {
    $("allow-" + cap).setAttribute("aria-pressed", !!allowed(role, cap));
    $(cap).disabled = !allowed(role, cap);
  }
  const active = !!allowed(role, "screen"),
    saved = remembered.includes(role);
  $("rememberScreen").checked = saved;
  $("screenLink").hidden = active;
  $("screenLink").textContent = "Bild für " + name(role) + " freigeben →";
  $("scope").textContent =
    name(role) +
    " · " +
    (saved
      ? "In diesem Firefox-Profil gespeichert. Sperren löscht die Freigabe."
      : active
        ? "Bild bis zum Schließen aktiv."
        : "Mit „Bild“ einmalig oder hier dauerhaft erlauben.") +
    " Nur manuell gewählte Tab- und Desktop-Ausschnitte.";
  $("allow-screen").classList.toggle(
    "prompt",
    requestedCrop === role && !active,
  );
  $("resumeCrop").hidden = !(requestedCrop === role && active);
}
function watch() {
  port.onMessage.addListener((msg) => {
    if (msg.remembered) {
      remembered = msg.remembered;
      if (roles.every((r) => sessions[r])) permissions();
    }
    if (msg.saveError) $("saveError").hidden = false;
    if (msg.open) selectPanel(msg.open);
    if (msg.rights) {
      rights = msg.rights;
      epoch++;
      talk("cancel").catch(() => {});
      for (const r of roles)
        if (!allowed(r, "screen") && sessions[r]) {
          sessions[r].image = null;
          sessions[r].screen = null;
        }
      if (roles.every((r) => sessions[r])) render();
      $("state").textContent = msg.offline ? "Brücke fehlt" : "Lokal verbunden";
    }
    if (msg.hotkey)
      $("keys").textContent = "Strg + Alt + Y · systemweit · alle";
    if (msg.offline) {
      applySnapshot({});
      for (const p of pending.values()) p.reject(Error("Python-Brücke prüfen"));
      pending.clear();
    }
    if (msg.id && pending.has(msg.id)) {
      const entry = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) entry.reject(Error(msg.error));
      else entry.resolve(msg);
    }
  });
}
function call(r, op, data = {}) {
  return new Promise((resolve, reject) => {
    const id = port.name + ":" + ++serial;
    pending.set(id, { resolve, reject });
    port.postMessage({ id, op, role: r, ...data });
  });
}
async function tab() {
  return (await browser.tabs.query({ windowId, active: true }))[0];
}
async function talk(op, values) {
  const t = await tab();
  return browser.tabs.sendMessage(t.id, { op, values });
}
const voices = { luna: "Hedda", ananta: "Katja", infinity: "Stefan" };
let voiceBusy = false;
async function voice(r, op) {
  const s = sessions[r];
  if (voiceBusy) return;
  const text = op === "speak" ? s.history.at(-1)?.content : "";
  if (op === "speak" && !text) return;
  voiceBusy = true;
  s.status =
    op === "speak"
      ? "Wiedergabe · " + voices[r]
      : "Whisper · im Sprachfenster übernehmen oder abbrechen";
  render();
  try {
    const result = await call(r, op, { text });
    s.status = "";
    if (op === "record" && result.value) {
      const value = (s.draft ? s.draft + " " : "") + result.value;
      s.draft = value.slice(0, 4000);
      s.status =
        value.length > 4000
          ? "Diktat auf 4000 Zeichen gekürzt."
          : "Diktat prüfen und senden.";
    }
  } catch (e) {
    s.status = e.message;
  } finally {
    voiceBusy = false;
    render();
    if (role === r && op === "record") $("input").focus();
  }
}
function render() {
  const s = sessions[role],
    v = conf[role];
  $("role").textContent = agents[role];
  $("dictate").disabled = voiceBusy || !!s.busy;
  $("speak").disabled = voiceBusy || !s.history.length;
  $("autoSpeak").checked = !!v.autoSpeak;
  $("voiceName").textContent = voices[role];
  $("dialog").setAttribute("aria-pressed", s.mode === "chat");
  $("analysis").setAttribute("aria-pressed", s.mode === "analysis");
  $("send").textContent = s.mode === "analysis" ? "Analysieren" : "Senden";
  $("input").placeholder =
    s.mode === "analysis"
      ? "Text für die Analyse …"
      : "Was möchtest du wissen?";
  $("input").value = s.draft;
  for (const r of roles) $(r).setAttribute("aria-pressed", r === role);
  paintPrefs();
  $("chat").replaceChildren();
  for (const m of s.history.length
    ? s.history
    : [
        {
          content:
            "Ich bin " + name(role) + ". Was möchtest du gemeinsam anschauen?",
        },
      ]) {
    const p = document.createElement("p");
    p.className = m.role || "";
    p.textContent = m.content;
    $("chat").append(p);
  }
  $("chat").scrollTop = $("chat").scrollHeight;
  $("preview").hidden = !s.image;
  if (s.image) $("image").src = s.image;
  else $("image").removeAttribute("src");
  $("send").disabled =
    voiceBusy || s.busy || !!(s.image && !allowed(role, "screen"));
  $("analyse").disabled = s.busy;
  notify(s.status || "");
  permissions();
}
async function run(fn) {
  const r = role,
    s = sessions[r],
    stamp = epoch;
  if (s.busy) return;
  s.busy = true;
  s.status = "Arbeite …";
  render();
  try {
    s.status = (await fn(r, s, stamp)) || "";
  } catch (e) {
    s.status = e.message;
  } finally {
    s.busy = false;
    if (role === r) render();
  }
}
async function init() {
  const saved = await browser.storage.local.get([...roles, ...roles.map(r => "jev_" + r)]);
  for (const r of roles) jevEnabled[r] = saved["jev_" + r] !== false;
  $("jev").onchange = () => {
    jevEnabled[role] = $("jev").checked;
    sessions[role].screen = null;
    browser.storage.local.set({ ["jev_" + role]: jevEnabled[role] });
    paintPrefs();
  };
  for (const r of roles) {
    sessions[r] = { history: [], draft: "", mode: "chat" };
    conf[r] = {
      width: 640,
      height: 320,
      center: 1,
      autoMagic: true,
      vision: true,
      navigator: 0,
      mode: "still",
      gpu: "qwen",
      style: "normal",
      magic: "adaptive",
      lead: 160,
      language: "deu+eng",
      ...saved[r],
      size: saved[r]?.width
        ? saved[r].size
        : Math.round((saved[r]?.size || 114) / 1.14 / 5) * 5,
    };
    const b = document.createElement("button"),
      img = document.createElement("img");
    b.id = r;
    img.src = r + ".png";
    img.alt = "";
    b.append(img, name(r));
    b.onclick = () => {
      role = r;
      render();
    };
    $("agents").append(b);
  }
  for (const cap of caps) {
    $("allow-" + cap).onclick = () => grant(role, cap);
    $(cap).onclick = () =>
      run(async (r, s, t) => {
        const data = await call(r, cap);
        if (t !== epoch || !allowed(r, cap)) return "Freigabe geändert.";
        if (data.image) {
          s.image = data.image;
          s.screen = null;
        }
        return data.value || "Vorschau · lokal";
      });
  }
  $("dictate").onclick = () => voice(role, "record");
  $("speak").onclick = () => voice(role, "speak");
  $("master").onclick = () => grant("all", "toggle");
  $("lock").onclick = () => grant("all", "lock");
  $("toggle").onclick = () => grant(role, "toggle");
  $("analysis").onclick = () => selectPanel({ role, section: "analysis" });
  $("dialog").onclick = () => selectPanel({ role, section: "chat" });
  $("options").onclick = () => ($("settings").open = !$("settings").open);
  $("input").oninput = () => (sessions[role].draft = $("input").value);
  $("show").onclick = async () => {
    try {
      const t = await tab();
      if (!/^https?:/.test(t.url || "") || t.incognito) throw Error();
      await browser.scripting.executeScript({
        target: { tabId: t.id },
        files: ["frames.js", "trio.js"],
      });
      notify("Trio aktiv");
    } catch {
      notify(
        "Öffne eine Webseite und klicke dort auf das Ananta-Symbol in der Symbolleiste.",
      );
    }
  };
  $("hide").onclick = () =>
    talk("hide").catch(() => notify("Kein Trio im Tab."));
  $("screenLink").onclick = showAccess;
  $("rememberScreen").onchange = () =>
    port.postMessage({
      op: "remember",
      role,
      enabled: $("rememberScreen").checked,
    });
  $("resumeCrop").onclick = () => $("crop").click();
  $("crop").onclick = () => {
    if (!allowed(role, "screen")) return showAccess();
    requestedCrop = null;
    return run(async (r, s, t) => {
      const start = await tab();
      notify("Bereich ziehen · bis 960 × 640 · Esc bricht ab");
      const rect = await browser.tabs.sendMessage(start.id, {
        op: "select",
        magic: conf[r].autoMagic ? conf[r].magic : "raw",
      });
      if (!rect) return "Abgebrochen oder zu groß.";
      try {
        await new Promise((ok) => setTimeout(ok, 90));
        if (
          t !== epoch ||
          !allowed(r, "screen") ||
          (await tab()).id !== start.id
        )
          return "Abgebrochen";
        const image = await browser.tabs.captureVisibleTab(start.windowId, {
          format: "png",
          rect,
          scale: 1,
        });
        const check = new Image();
        check.src = image;
        await check.decode();
        if (
          t !== epoch ||
          (await tab()).id !== start.id ||
          check.width !== rect.width ||
          check.height !== rect.height
        )
          return "Ausschnitt verworfen.";
        s.image = image;
        s.screen = null;
        return "Vorschau · lokal";
      } finally {
        browser.tabs.sendMessage(start.id, { op: "visible" }).catch(() => {});
      }
    });
  };
  $("discard").onclick = () => {
    const s = sessions[role];
    s.image = s.screen = null;
    s.status = "";
    render();
  };
  $("analyse").onclick = () =>
    run(async (r, s, t) => {
      const image = s.image;
      if (!allowed(r, "screen") || !image) return;
      const data = await call(r, "analyse", {
        image,
        gpu: conf[r].gpu,
        language: conf[r].language,
        vision: conf[r].vision, manual_jev: jevEnabled[r] === true,
      });
      if (epoch !== t || s.image !== image) return "Verworfen";
      s.screen = { surface: data.surface, text: data.text };
      return [data.runtime, data.surface, data.text || "Kein lesbarer Text"]
        .filter(Boolean)
        .join(" · ");
    });
  $("send").onclick = () =>
    run(async (r, s, t) => {
      const message = s.draft.trim(),
        image = s.image;
      if (!message && !image) return "Bitte Nachricht eingeben.";
      if (image && !allowed(r, "screen")) return "Bildfreigabe fehlt.";
      const generation = links[r];
      const targetHistory = s.history;
      const gpu = conf[r].gpu;
      const active = () =>
        s.image === image &&
        t === epoch &&
        links[r] === generation &&
        allowed(r, "screen");
      if (image && !s.screen) {
        try {
          const hint = await call(r, "analyse", {
            image,
            gpu,
            language: conf[r].language,
            vision: conf[r].vision, manual_jev: jevEnabled[r] === true,
          });
          if (!active()) return "Bildanfrage abgebrochen.";
          s.screen = { surface: hint.surface, text: hint.text };
        } catch {
          // A photo or chart may have no OCR text or supported Decision category.
        }
      }
      if (image && !active()) return "Bildanfrage abgebrochen.";
      const reply = await call(r, image ? "picture" : "chat", {
        mode: s.mode,
        style: conf[r].style,
        message,
        history: s.history.slice(-8),
        ...(image
          ? { image, gpu, screen: s.screen || { surface: "unknown", text: "" } }
          : {}),
      });
      if (image && (!active() || reply.picture !== true))
        return "Keine lokale Bildantwort.";
      const device =
        { vulkan: "Radeon", cpu: "CPU", basalt: "RTX" }[reply.mode] || "lokal";
      const model = {
        qwen: "Qwen3-VL",
        inkling: "Inkling 2 Mini",
        qwen4: "Qwen4",
        basalt: "Basalt",
        nanbeige: "Nanbeige 4.3 3B",
      }[gpu];
      const question = image
        ? ("[Bild lokal · " + model + " · " + device + "] " + message).slice(
            0,
            4000,
          )
        : message;
      const response = reply.value.slice(0, 4000);
      if (generation) {
        const shared = await sync(r, {
          action: "turn",
          generation,
          question,
          reply: response,
        });
        if (!shared)
          return (
            "Kopplung geändert · Antwort nicht synchronisiert: " + response
          );
      } else
        targetHistory.push(
          { role: "user", content: question },
          { role: "assistant", content: response },
        );
      if (s.draft.trim() === message) s.draft = "";
      if (conf[r].autoSpeak && role === r && !voiceBusy)
        setTimeout(() => {
          if (role === r) voice(r, "speak");
        }, 0);
      return image
        ? "Bild aktiv · " + device + " · Für weitere Fragen angehängt"
        : "";
    });
  browser.runtime.onMessage.addListener(async (msg, sender) => {
    if (roles.includes(msg.zoom) && sender.tab?.id === (await tab()).id) {
      const size = Math.max(
        50,
        Math.min(225, conf[msg.zoom].size + (msg.step === 1 ? 5 : -5)),
      );
      return setField(msg.zoom, "size", size);
    }
    if (roles.includes(msg.pick) && sender.tab?.id === (await tab()).id) {
      role = msg.pick;
      render();
      if (msg.config) $("settings").open = true;
    }
  });
  render();
  await startProfiles();
}
start();
