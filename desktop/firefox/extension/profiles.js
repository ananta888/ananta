// The desktop is authoritative while linked. Private conversations stay in memory.
const jevEnabled = {};
const fields = [
  "width",
  "height",
  "language",
  "style",
  "vision",
  "size",
  "mode",
  "center",
  "lead",
  "navigator",
  "magic",
  "autoMagic",
  "gpu",
  "autoSpeak",
];
const choices = {
  language: ["deu+eng", "deu", "eng"],
  style: ["normal", "brief", "deep"],
  mode: ["play", "follow", "predict", "lurk", "still"],
  magic: ["adaptive", "block", "border", "line", "raw"],
  gpu: ["qwen", "inkling", "qwen4", "basalt", "nanbeige"],
};
const switches = ["vision", "autoMagic", "autoSpeak"];
const localHistory = {},
  localPrefs = {},
  links = {};
let connected = false,
  lastSnapshot = "",
  linkQueue = Promise.resolve(),
  polling = false;
function decodePrefs(values) {
  const v = {};
  fields.forEach((key, i) => {
    v[key] = choices[key]
      ? choices[key][values[i]]
      : switches.includes(key)
        ? !!values[i]
        : values[i];
  });
  return v;
}
function encoded(key, value) {
  return choices[key] ? choices[key].indexOf(value) : Number(value);
}
function paintLinks() {
  const linked = !!links[role];
  $("connection").textContent = connected
    ? linked
      ? "Desktop gekoppelt · Chat & Einstellungen"
      : "Getrennt · eigenes Firefox-Profil"
    : "Desktop nicht verbunden";
  $("pairOne").textContent = name(role) + (linked ? " trennen" : " koppeln");
  $("pairAll").textContent = roles.some((r) => links[r])
    ? "Alle trennen"
    : "Alle koppeln";
  $("pairAll").disabled = $("pairOne").disabled = !connected;
  $("navigator").disabled = !linked;
  $("navAgent").textContent =
    "Agent · " +
    (role === "infinity"
      ? "DeepSeek Flash"
      : role === "ananta"
        ? "Astra Low"
        : "Astra High");
  for (const r of roles) $(r).dataset.linked = !!links[r];
}
function paintPrefs() {
  const v = conf[role];
  for (const k of fields) {
    if (switches.includes(k)) $(k).checked = !!v[k];
    else $(k).value = v[k];
  }
  $("scaleValue").textContent = v.size + " %";
  $("jev").checked = jevEnabled[role] === true;
  $("analyse").textContent = v.vision ? (jevEnabled[role] ? "OCR + Jev" : "OCR + Vision") : "Nur OCR";
  paintLinks();
}
function storeDisplay(r) {
  const { mode, size, lead } = conf[r];
  browser.storage.local.set({ ["display_" + r]: { mode, size, lead } });
}
function applySnapshot(snapshot) {
  const profiles = snapshot.profiles || {};
  connected = !!snapshot.profiles;
  const stamp = JSON.stringify(profiles);
  if (stamp === lastSnapshot) {
    paintLinks();
    return;
  }
  lastSnapshot = stamp;
  let redraw = false;
  for (const r of roles) {
    const profile = profiles[r];
    if (!profile && !links[r]) continue;
    const before = JSON.stringify([conf[r], sessions[r].history]);
    if (!links[r] && profile) {
      localHistory[r] = sessions[r].history;
      localPrefs[r] = conf[r];
    }
    if (
      (links[r] || null) !== (profile?.generation || null) &&
      sessions[r].image
    ) {
      sessions[r].image = sessions[r].screen = null;
      if (role === r) redraw = true;
    }
    links[r] = profile?.generation || null;
    conf[r] = profile ? decodePrefs(profile.values) : localPrefs[r];
    sessions[r].history = profile ? profile.history : localHistory[r];
    if (before !== JSON.stringify([conf[r], sessions[r].history])) {
      storeDisplay(r);
      if (role === r) redraw = true;
    }
  }
  if (redraw) render();
  else paintLinks();
}
function sync(r = "all", data = { action: "state" }) {
  const job = linkQueue.then(async () => {
    try {
      const reply = await call(r, "desktop", data);
      applySnapshot(reply);
      if (!reply.profiles && data.action !== "state")
        throw Error("Desktop nicht erreichbar.");
      return !!reply.profiles;
    } catch (e) {
      if (data.action === "state") applySnapshot({});
      else {
        paintPrefs();
        notify(e.message);
      }
      return false;
    }
  });
  linkQueue = job.catch(() => false);
  return job;
}
async function setField(r, key, value) {
  if (links[r]) {
    return sync(r, {
      action: "patch",
      generation: links[r],
      index: fields.indexOf(key),
      value: encoded(key, value),
    });
  }
  conf[r][key] = value;
  await browser.storage.local.set({ [r]: conf[r] });
  storeDisplay(r);
  if (role === r) paintPrefs();
  return true;
}
async function startProfiles() {
  $("pairOne").onclick = () =>
    sync(role, { action: "link", enabled: !links[role] });
  $("pairAll").onclick = () =>
    sync("all", { action: "link", enabled: !roles.some((r) => links[r]) });
  for (const key of fields)
    $(key).onchange = () => {
      const input = $(key);
      if (!input.checkValidity() || input.value === "") {
        input.reportValidity();
        paintPrefs();
        return;
      }
      const value = switches.includes(key)
        ? input.checked
        : choices[key]
          ? input.value
          : Number(input.value);
      setField(role, key, value);
    };
  for (const r of roles) storeDisplay(r);
  await sync();
  setInterval(async () => {
    if (polling || document.hidden || $("state").textContent === "Brücke fehlt")
      return;
    polling = true;
    try {
      await sync();
    } finally {
      polling = false;
    }
  }, 2000);
}
