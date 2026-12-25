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
function connect() {
  if (native) return;
  const port = browser.runtime.connectNative("local.ananta.trio");
  native = port;
  port.onMessage.addListener((data) => {
    if (native !== port) return;
    if (data.rights) {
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
  connect();
  panel.postMessage({ rights, hotkey: systemKey });
  panel.onMessage.addListener((msg) => {
    if (msg.id && !msg.id.startsWith(panel.name + ":")) return;
    if (!native) connect();
    native.postMessage(msg);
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
    native?.postMessage({ op: "grant", role, action: "toggle" });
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
      return browser.windows.update(existing.sender.tab.windowId, { focused: true });
    return;
  }
  const url =
    browser.runtime.getURL("panel.html") + "?" + new URLSearchParams(event);
  return browser.windows.create({ url, type: "popup", width: 410, height: 810 });
});
