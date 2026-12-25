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
