// Verify the source build only. Host integration and the published asset catalog
// have separate owners and must be checked against the selected Meet release.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { compile } from "./build.js";
import { hash, named, pins } from "./pins.js";

for (const [kind, name] of [
  ["authority", "snake-world-authority"],
  ["client", "world-client-v2"],
]) {
  const built = await compile(kind);
  const path = "dist/" + named(name, built);
  const bytes = await readFile(path);
  assert.equal(hash(bytes), pins[kind]);
  assert.deepEqual(bytes, built);
  console.log(hash(bytes), path);
}
