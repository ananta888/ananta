const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const background = fs.readFileSync(
  path.resolve(__dirname, "../../desktop/firefox/extension/background.js"),
  "utf8",
);

function event() {
  return {
    addListener(handler) {
      this.fire = handler;
    },
  };
}
async function boot(storage) {
  const messages = [];
  const host = {
    onMessage: event(),
    onDisconnect: event(),
    postMessage: (m) => messages.push(JSON.stringify(m)),
  };
  const runtime = {
    onConnect: event(),
    onMessage: event(),
    connectNative: () => host,
    getURL: (s) => s,
  };
  const local = {
    get: async () => storage,
    set: async (data) => Object.assign(storage, data),
  };
  const browser = {
    runtime,
    storage: { local },
    commands: { onCommand: event() },
    action: { onClicked: event(), setBadgeText() {} },
  };
  vm.runInNewContext(background, { browser });
  const panel = {
    sender: { url: "panel.html" },
    onMessage: event(),
    onDisconnect: event(),
    postMessage() {},
  };
  runtime.onConnect.fire(panel);
  await new Promise((resolve) => setImmediate(resolve));
  return {
    send: (msg) => panel.onMessage.fire(msg),
    rights: (roles) => host.onMessage.fire({ rights: roles }),
    messages: () => messages.map((m) => JSON.parse(m)),
  };
}

test("only explicit screen grants survive a fresh background and a native lock revokes them", async () => {
  const storage = {};
  const first = await boot(storage);
  first.rights({ luna: ["mouse"], infinity: ["screen", "keyboard"] });
  await first.send({ op: "remember", role: "luna", enabled: true });
  const second = await boot(storage);
  assert.deepEqual(second.messages(), [
    { op: "grant", role: "luna", action: "screen" },
  ]);
  second.rights({ luna: ["screen"] });
  second.rights({ luna: [] });
  assert.deepEqual((await boot(storage)).messages(), []);
});
test("lock all clears saved choices before the host replies", async () => {
  const storage = {
    rememberScreen: { ananta: true, luna: true, infinity: true },
  };
  const first = await boot(storage);
  assert.equal(first.messages().length, 3);
  await first.send({ op: "grant", role: "all", action: "lock" });
  assert.deepEqual((await boot(storage)).messages(), []);
});
