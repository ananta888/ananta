browser.action.onClicked.addListener((tab) => {
  browser.sidebarAction.open().catch(() => {});
  attach(tab).catch(() =>
    browser.action.setBadgeText({ tabId: tab.id, text: "!" }),
  );
});
async function attach(tab) {
  if (!/^https?:/.test(tab.url || "") || tab.incognito) throw Error();
  await browser.scripting.executeScript({
    target: { tabId: tab.id },
    files: ["frames.js", "trio.js"],
  });
  await browser.action.setBadgeText({ tabId: tab.id, text: null });
}
const panels = new Set();
let native = null,
  rights = {},
  systemKey = false;
function broadcast(data) {
  for (const panel of panels) panel.postMessage(data);
}
// Keep the choice inside this Firefox profile, separate from synced agent settings.
const screenRoles = ["luna", "ananta", "infinity"];
const remembered = new Set();
const ready = browser.storage.local
  .get("rememberScreen")
  .then(({ rememberScreen }) => {
    for (const r of screenRoles)
      if (rememberScreen?.[r] === true) remembered.add(r);
  })
  .catch(() => {});
function saveScreens() {
  const rememberScreen = Object.fromEntries(
    [...remembered].map((r) => [r, true]),
  );
  broadcast({ remembered: [...remembered] });
  browser.storage.local.set({ rememberScreen }).catch(() => {
    broadcast({ saveError: true });
  });
}
function forget(role) {
  if (role === "all") {
    if (!remembered.size) return;
    remembered.clear();
  } else if (!remembered.delete(role)) return;
  saveScreens();
}
function request(msg) {
  if (msg.op === "remember") {
    if (!screenRoles.includes(msg.role)) return;
    if (!msg.enabled) {
      forget(msg.role);
      return;
    }
    remembered.add(msg.role);
    saveScreens();
    if (!rights[msg.role]?.includes("screen"))
      native.postMessage({ op: "grant", role: msg.role, action: "screen" });
    return;
  }
  if (
    msg.op === "grant" &&
    (msg.action === "lock" ||
      msg.action === "toggle" ||
      msg.action === "screen")
  )
    forget(msg.role);
  native.postMessage(msg);
}
function connect() {
  if (native) return;
  const port = browser.runtime.connectNative("local.ananta.trio");
  native = port;
  // Each new host starts locked. Restore only screen, before any panel commands.
  for (const role of remembered)
    port.postMessage({ op: "grant", role, action: "screen" });
  port.onMessage.addListener((data) => {
    if (native !== port) return;
    if (data.rights) {
      // Includes revocation via the system-wide shortcut in the native host.
      for (const r of screenRoles)
        if (
          rights[r]?.includes("screen") &&
          !data.rights[r]?.includes("screen")
        )
          forget(r);
      rights = data.rights;
      browser.action.setBadgeText({
        text: Object.values(rights).some((a) => a.length) ? "ON" : "",
      });
    }
    if (data.hotkey) systemKey = true;
    if (data.id) {
      const owner = [...panels].find((p) => p.name === data.id.split(":")[0]);
      if (owner) owner.postMessage(data);
    } else broadcast(data);
  });
  port.onDisconnect.addListener(() => {
    if (native !== port) return;
    native = null;
    rights = {};
    systemKey = false;
    browser.action.setBadgeText({ text: "" });
    broadcast({ offline: true, rights });
  });
}
browser.runtime.onConnect.addListener((panel) => {
  if (panel.sender.url?.split("?")[0] !== browser.runtime.getURL("panel.html"))
    return;
  panels.add(panel);
  ready.then(() => {
    if (!panels.has(panel)) return;
    connect();
    panel.postMessage({
      rights,
      hotkey: systemKey,
      remembered: [...remembered],
    });
  });
  panel.onMessage.addListener(async (msg) => {
    await ready;
    if (!panels.has(panel)) return;
    if (msg.id && !msg.id.startsWith(panel.name + ":")) return;
    if (!native) connect();
    request(msg);
  });
  panel.onDisconnect.addListener(() => {
    panels.delete(panel);
    if (!panels.size) {
      browser.action.setBadgeText({ text: "" });
      native?.disconnect();
      native = null;
      rights = {};
      systemKey = false;
    }
  });
});
browser.commands.onCommand.addListener((role) => {
  if (panels.size && ["all", "infinity", "luna", "ananta"].includes(role))
    if (native) request({ op: "grant", role, action: "toggle" });
});

browser.runtime.onMessage.addListener((msg, sender) => {
  const source = sender.tab;
  if (
    !source ||
    !source.active ||
    source.incognito ||
    !["ananta", "luna", "infinity"].includes(msg.openTrio) ||
    !["chat", "analysis", "crop", "settings", "follow"].includes(msg.section)
  )
    return;
  const event = {
    role: msg.openTrio,
    section: msg.section,
    tab: String(source.id),
    win: String(source.windowId),
  };
  const existing = [...panels].find((p) =>
    p.name.startsWith(source.windowId + "-"),
  );
  if (existing) {
    existing.postMessage({ open: event });
    if (existing.sender.tab?.windowId)
      return browser.windows.update(existing.sender.tab.windowId, {
        focused: true,
      });
    return;
  }
  const url =
    browser.runtime.getURL("panel.html") + "?" + new URLSearchParams(event);
  return browser.windows.create({
    url,
    type: "popup",
    width: 410,
    height: 810,
  });
});
