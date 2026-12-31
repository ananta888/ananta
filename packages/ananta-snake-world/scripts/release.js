// Historical offline comparison only. No deployment, archive output or test promotion.
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join, isAbsolute } from "node:path";
import { compile } from "./build.js";
import { hash, named } from "./pins.js";
import { edit, rewriteGraph } from "./imports.js";
import { pack } from "./archive.js";
const root = process.env.ASW_REVIEW_INPUTS;
const auth = process.env.ASW_AUTH_MODULES;
assert.ok(root && auth && isAbsolute(root) && isAbsolute(auth), "missing protected input directories");
const web = "dist/browser/",
  index = web + "index.html",
  server = "src/server.js";
const old = "world-client-v2-30872a4039ff7d4f14b1.js",
  oldModule = "src/snake-world-authority-9773d769601419ef7142.js";
const chunk = "chunk-923be328ad2d027e3675.js",
  main = "main-fb1431a1ffa1d2a72857.js";
const sums = (entries) => [...entries].map(([key, data]) => hash(data) + "  " + key + "\n").join("");
function inventory(map, pub, relative = false) {
  return [...map]
    .filter(([key]) => !pub || key.startsWith(web))
    .map(
      ([key, value]) =>
        value + "  " + (pub ? (relative ? "" : "/") + key.slice(web.length) : "/app/" + key) + "\n",
    )
    .join("");
}

async function readParent() {
  const list = await readFile(join(root, "checks/before.sha256"));
  assert.equal(hash(list), "d8483b3fd89a245bac6ed3b453d8e93807c17b6962ee17de02d90363dcf0cec5");
  const before = new Map(
    list
      .toString()
      .trimEnd()
      .split("\n")
      .map((line) => line.split("  /app/").reverse()),
  );
  assert.equal(before.size, 440);
  const original = async (key) => {
    const body = await readFile(join(root, "restore", key));
    assert.equal(hash(body), before.get(key), key);
    return body;
  };
  const modules = new Map();
  for (const file of (await readdir(auth)).sort()) {
    assert.match(file, /^(index\.html|styles-[a-f0-9]{20}\.css|[a-zA-Z0-9.-]+\.js)$/);
    const data = await readFile(join(auth, file));
    assert.equal(hash(data), before.get(web + file), file);
    if (file.endsWith(".js")) modules.set(file, data.toString());
  }
  assert.equal(modules.size, 29);
  return {
    before,
    modules,
    html: await original(index),
    app: await original(server),
    previous: await original(oldModule),
  };
}
async function compose({ modules, html, app, previous }) {
  const client = await compile("client"),
    authority = await compile("authority");
  const clientName = named("world-client-v2", client),
    moduleName = named("snake-world-authority", authority);
  const graph = rewriteGraph(modules, chunk, edit(modules.get(chunk), old, clientName));
  assert.ok(graph.has(main) && graph.has(chunk) && graph.size === 13);
  const files = new Map([
    ["restore/" + index, html],
    ["candidate/" + web + clientName, client],
  ]);
  let page = html.toString();
  for (const [prev, { name, code }] of graph) {
    files.set("candidate/" + web + name, Buffer.from(code));
    page = page.replaceAll(prev, name);
  }
  const anchor = 'valleyVersion: peer.authenticated && !peer.machine && peer.mode === "room" ? ';
  const updated = edit(
    edit(app.toString(), oldModule.slice(4), moduleName),
    anchor + "3 : undefined",
    anchor + "4 : undefined",
  );
  files.set("candidate/" + index, Buffer.from(page));
  files.set("restore/" + server, app);
  files.set("restore/" + oldModule, previous);
  files.set("candidate/" + server, Buffer.from(updated));
  files.set("candidate/src/" + moduleName, authority);
  assert.equal(files.size, 20);
  assert.equal(hash(sums(files)), "de96b5823594eac5e9d05b631a208a92f8c788ea8078f10fa742140f7a5911f5");
  return files;
}
function inventories(entries, before) {
  const additions = new Map(),
    replace = new Map();
  for (const [name, data] of entries) {
    if (!name.startsWith("candidate/")) continue;
    const key = name.slice(10);
    if ([server, index].includes(key)) replace.set(key, hash(data));
    else {
      assert.ok(!before.has(key));
      additions.set(key, hash(data));
    }
  }
  assert.equal(additions.size, 15);
  const staged = new Map([...before, ...additions]);
  const switched = new Map(staged).set(server, replace.get(server));
  const after = new Map([...switched, ...replace]);
  const rollback = new Map(after);
  for (const key of [server, index, oldModule]) rollback.set(key, hash(entries.get("restore/" + key)));
  assert.deepEqual(rollback, staged);
  entries.set("PAYLOAD.sha256", sums(entries));
  entries.set("checks/auth-public.sha256", inventory(before, true, true));
  for (const [name, map] of Object.entries({ before, additions, staged, switched, after, rollback })) {
    entries.set("checks/" + name + ".sha256", inventory(map, false));
    entries.set("checks/" + name + "-public.sha256", inventory(map, true));
  }
}
const parent = await readParent();
const entries = await compose(parent);
inventories(entries, parent.before);
// Preserve original metadata separately. Never issue or regenerate historical review receipts.
const audit = await readFile(join(root, "transition.json"));
assert.equal(hash(audit), "6844caaf0bc277e60811e234034141576c62746f2852b5a1195b4900a5e5772e");
entries.set("transition.json", audit);
entries.set("SHA256SUMS", sums(entries));
const rebuilt = hash(await pack(entries));
assert.equal(rebuilt, "ad46d16f6b2ad8e66dda9f465695c93d3fdd41e6a9bb91f328acf01d02629499");
console.log({ payload: hash(entries.get("PAYLOAD.sha256")), archive: rebuilt, productionEvidence: false });
