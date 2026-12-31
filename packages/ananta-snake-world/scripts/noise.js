// Keep the upstream MIT source byte-exact, including the formatting of its legal comment.
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { hash } from "./pins.js";
const source = process.env.ASW_FASTNOISE_JS;
assert.ok(source && isAbsolute(source), "ASW_FASTNOISE_JS must point to upstream FastNoise Lite 1.1.1");
const bytes = await readFile(source);
assert.equal(hash(bytes), "5429dd4a9ca8bd7aaabd167157e058304efb75f237094d1ea3fd87464215aa65");
const file = new URL("../direct/game/vendor/FastNoiseLite.js", import.meta.url);
try {
  await writeFile(file, bytes, { flag: "wx" });
} catch (error) {
  if (error.code !== "EEXIST") throw error;
  assert.deepEqual(await readFile(file), bytes);
}
