import { build } from "esbuild";
import assert from "node:assert/strict";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { ridge } from "../direct/game/ridge.js";
import { verifiedShell, cast } from "./catalog.js";
import { hash, named, pins } from "./pins.js";
// Inline at source load to retain the historical minifier's identifier frequencies.
function shellInput(packed) {
  return {
    name: "shell-lod",
    setup(context) {
      context.onLoad({ filter: /[/]direct[/]game[/]view[.]js$/ }, async ({ path }) => {
        const source = await readFile(path, "utf8");
        assert.equal(source.split("__SHELL_LOD__").length, 2);
        return { contents: source.replace("__SHELL_LOD__", JSON.stringify(packed)), loader: "js" };
      });
    },
  };
}
export async function compile(kind) {
  assert.ok(["client", "authority"].includes(kind));
  assert.equal(hash(await readFile("direct/game/nav/paths.json")), pins.navigation, "run npm run nav");
  const browser = kind === "client";
  const { outputFiles } = await build({
    entryPoints: ["direct/game/" + kind + ".js"],
    write: false,
    bundle: true,
    platform: browser ? "browser" : "node",
    format: "esm",
    target: "es2022",
    minify: true,
    external: browser ? [] : ["three", "three/*"],
    plugins: browser ? [shellInput(await verifiedShell())] : [],
    define: browser
      ? {
          __RIDGE__: JSON.stringify(await ridge()),
          __VALLEY_FX__: JSON.stringify("./valley-effekseer-3b4f19c715e5cc80a5c3.js"),
          __CAST_FILES__: JSON.stringify(cast),
        }
      : {},
  });
  const result = Buffer.from(outputFiles[0].contents);
  assert.equal(hash(result), pins[kind], kind);
  return result;
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await mkdir("dist", { recursive: true, mode: 0o700 });
  for (const [kind, name] of [
    ["authority", "snake-world-authority"],
    ["client", "world-client-v2"],
  ]) {
    const body = await compile(kind),
      file = "dist/" + named(name, body);
    try {
      await writeFile(file, body, { mode: 0o600, flag: "wx" });
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
      assert.deepEqual(await readFile(file), body);
    }
    console.log(hash(body), file);
  }
}
