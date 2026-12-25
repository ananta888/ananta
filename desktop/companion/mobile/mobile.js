const $ = (id) => document.getElementById(id);
let pin = location.hash.slice(1);
history.replaceState(null, "", location.pathname);
let token = sessionStorage.getItem("ananta"),
  role = "ananta",
  rights = [],
  view = false,
  point,
  frame,
  busy = false,
  inFlight = false,
  epoch = 0;
const names = { luna: "Luna", ananta: "Ananta", infinity: "Infinity" },
  sessions = {};
function stopView() {
  view = false;
  epoch++;
  point = frame = null;
  $("target").hidden = $("frame").hidden = true;
  $("empty").hidden = false;
  if ($("frame").src) URL.revokeObjectURL($("frame").src);
  $("frame").removeAttribute("src");
  $("text").value = "";
  controls();
}
function reset() {
  stopVoice();
  sessionStorage.removeItem("ananta");
  token = null;
  rights = [];
  stopView();
  $("status").textContent = "Neu koppeln";
  $("empty").textContent = "QR am Laptop scannen";
}
function controls() {
  const shown = !!(view && frame && rights.includes("screen"));
  $("live").disabled = view || !rights.includes("screen");
  $("pause").disabled = !view;
  $("stop").disabled = !token;
  $("send").disabled = !token || busy;
  $("dictate").disabled = !token || busy;
  $("speak").disabled = !token || busy || !sessions[role]?.length;
  $("click").disabled = !(shown && point && rights.includes("mouse"));
  $("type").disabled = $("text").disabled = !(
    shown && rights.includes("keyboard")
  );
  $("empty").textContent = rights.includes("screen")
    ? "Vorschau pausiert"
    : "Bild am Laptop freigeben";
  $("hint").textContent = rights.includes("mouse")
    ? "Ziel antippen, dann Markierung anklicken."
    : "Maus am Laptop gesperrt";
}
async function api(op, body = {}) {
  const res = await fetch("/api", {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + (op === "pair" ? pin : token),
    },
    body: JSON.stringify({ op, role, ...body }),
  });
  if (res.status === 401) reset();
  if (!res.ok)
    throw Error(
      res.status === 409
        ? "Bild veraltet. Ziel erneut wählen."
        : "Verbindung oder Freigabe prüfen.",
    );
  return op === "frame" ? res : res.json();
}
function render() {
  for (const id in names) $(id).setAttribute("aria-pressed", id === role);
  $("heading").textContent = "Chat mit " + names[role];
  $("messages").replaceChildren();
  for (const m of sessions[role]) {
    const p = document.createElement("p");
    p.textContent = m.content;
    p.className = m.role;
    $("messages").append(p);
  }
  $("messages").scrollTop = $("messages").scrollHeight;
  controls();
}
let nextFrame = 0;
async function tick() {
  if (!token || inFlight || document.hidden) return;
  const t = epoch;
  inFlight = true;
  try {
    const state = await api("state");
    if (t !== epoch) return;
    rights = state.rights;
    $("status").textContent = rights.length + "/3 aktiv";
    if (!rights.includes("screen") && view) stopView();
    if (view && !point && performance.now() >= nextFrame) {
      const response = await api("frame");
      nextFrame = performance.now() + 400;
      const data = await response.blob();
      if (t !== epoch || point || !view) return;
      const img = new Image();
      img.src = URL.createObjectURL(data);
      await img.decode();
      if (t !== epoch || point || !view) {
        URL.revokeObjectURL(img.src);
        return;
      }
      if ($("frame").src) URL.revokeObjectURL($("frame").src);
      $("frame").src = img.src;
      frame = response.headers.get("X-Frame");
      $("frame").hidden = false;
      $("empty").hidden = true;
    }
    controls();
  } catch (e) {
    if (token) {
      rights = [];
      stopView();
      $("status").textContent = "Verbindung prüfen";
    }
  } finally {
    inFlight = false;
  }
}
for (const id in names) {
  sessions[id] = [];
  const btn = document.createElement("button"),
    img = new Image();
  img.src = id + ".png";
  img.alt = "";
  btn.id = id;
  btn.append(img, names[id]);
  btn.onclick = () => {
    stopVoice();
    role = id;
    rights = [];
    stopView();
    $("prompt").value = "";
    render();
    tick();
  };
  $("pets").append(btn);
}
$("live").onclick = () => {
  view = true;
  controls();
  tick();
};
$("pause").onclick = stopView;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopView();
  else tick();
});
$("frame").onclick = (e) => {
  if (!rights.includes("mouse")) return;
  const b = e.target.getBoundingClientRect();
  point = {
    x: (e.clientX - b.left) / b.width,
    y: (e.clientY - b.top) / b.height,
  };
  Object.assign($("target").style, {
    left: point.x * 100 + "%",
    top: point.y * 100 + "%",
  });
  $("target").hidden = false;
  controls();
  const held = point;
  setTimeout(() => {
    if (point === held) {
      point = null;
      $("target").hidden = true;
      controls();
      tick();
    }
  }, 4400);
};
async function input(op, body) {
  try {
    await api(op, { frame, ...body });
    if (op === "keyboard") $("text").value = "";
  } catch (e) {
    $("status").textContent = e.message;
  } finally {
    point = null;
    frame = null;
    $("target").hidden = true;
    controls();
    tick();
  }
}
$("click").onclick = () => input("mouse", point);
$("typing").onsubmit = (e) => {
  e.preventDefault();
  if (!$("type").disabled && $("text").value)
    input("keyboard", { text: $("text").value });
};
$("stop").onclick = async () => {
  try {
    await api("stop");
    reset();
  } catch {
    $("status").textContent = "Trennen am Laptop prüfen";
  }
};
$("chat").onsubmit = async (e) => {
  e.preventDefault();
  const message = $("prompt").value.trim(),
    r = role;
  if (!token || !message || busy) return;
  busy = true;
  controls();
  try {
    const result = await api("chat", {
      message,
      history: sessions[r].slice(-8),
    });
    sessions[r].push(
      { role: "user", content: message },
      { role: "assistant", content: result.reply },
    );
    if (role === r && $("prompt").value.trim() === message)
      $("prompt").value = "";
  } catch {
    $("status").textContent = "Chat nicht verfügbar";
  } finally {
    busy = false;
    render();
  }
};
function stopVoice() {
  const player = $("player");
  player.pause();
  if (player.src) URL.revokeObjectURL(player.src);
  player.removeAttribute("src");
  player.hidden = true;
  $("speechStatus").textContent =
    "Bis 45 s · Aufnahme zur Erkennung an deinen Laptop";
}
async function voiceData(op, file) {
  if (busy || !token) return;
  busy = true;
  controls();
  stopVoice();
  const r = role;
  try {
    let data = { role: r, op };
    if (op === "dictate") {
      if (file.size > 10000000) throw Error("Datei zu groß.");
      $("speechStatus").textContent = "Whisper erkennt den Text …";
      const context = new OfflineAudioContext(1, 1, 16000);
      const sound = await context.decodeAudioData(await file.arrayBuffer());
      if (sound.duration > 45 || sound.duration < 0.25)
        throw Error("Bitte 0,25 bis 45 Sekunden wählen.");
      const values = sound.getChannelData(0),
        bytes = new Uint8Array(values.length * 2),
        view = new DataView(bytes.buffer);
      for (let i = 0; i < values.length; i++)
        view.setInt16(
          i * 2,
          Math.max(-1, Math.min(1, values[i])) * 32767,
          true,
        );
      const chunks = [];
      for (let i = 0; i < bytes.length; i += 12000)
        chunks.push(String.fromCharCode(...bytes.subarray(i, i + 12000)));
      data.pcm = btoa(chunks.join(""));
    } else {
      data.text = sessions[r].at(-1).content;
      $("speechStatus").textContent = "Stimme wird vorbereitet …";
    }
    if (role !== r || !token) return;
    const response = await fetch("/voice", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify(data),
    });
    if (!response.ok) throw Error("Sprachdienst prüfen.");
    if (role !== r || !token) return;
    if (op === "read") {
      const player = $("player");
      player.src = URL.createObjectURL(await response.blob());
      player.hidden = false;
      $("speechStatus").textContent = "Antwort von " + names[r];
      await player.play().catch(() => {});
    } else {
      const result = await response.json();
      if (role !== r || !token) return;
      if (!result.text) throw Error("Keine Sprache erkannt.");
      const text = ($("prompt").value + " " + result.text).trim();
      $("prompt").value = text.slice(0, 2000);
      $("speechStatus").textContent =
        text.length > 2000
          ? "Auf 2000 Zeichen gekürzt."
          : "Diktat prüfen und senden.";
    }
  } catch (e) {
    $("speechStatus").textContent = e.message;
  } finally {
    busy = false;
    controls();
  }
}
$("dictate").onclick = () => {
  $("audioFile").value = "";
  $("audioFile").click();
};
$("audioFile").onchange = () => {
  const file = $("audioFile").files[0];
  if (file) voiceData("dictate", file);
};
$("speak").onclick = () => voiceData("read");
async function start() {
  render();
  if (pin) {
    try {
      const data = await api("pair");
      token = data.token;
      sessionStorage.setItem("ananta", token);
    } catch {
      reset();
    } finally {
      pin = "";
    }
  }
  if (!token) {
    reset();
    return;
  }
  await tick();
  setInterval(tick, 1050);
}
start();
