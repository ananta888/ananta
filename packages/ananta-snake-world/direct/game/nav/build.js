import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, mkdtemp, writeFile, rm } from "node:fs/promises";
import { resolve, isAbsolute } from "node:path";
import assert from "node:assert/strict";
import { navInput } from "./input.js";
import { routes, greetings } from "../valley.js";
import { promisify } from "node:util";
import { tmpdir } from "node:os";
import { pins } from "../../../scripts/pins.js";
const run = promisify(execFile);
const root = process.env.ASW_RECAST_DIR;
assert.ok(root && isAbsolute(root), "ASW_RECAST_DIR must point to the local Recast 1.6.0 source tree");
const files = await readFile(new URL("sources.sha256", import.meta.url), "utf8");
const sources = [];
for (const line of files.trim().split("\n")) {
  const [digest, file] = line.split("  ./");
  assert.match(file, /^(?:(?:Recast|Detour)\/(?:Include|Source)\/\w+\.(?:cpp|h)|License\.txt)$/);
  const local = resolve(root, file);
  const bytes = await readFile(local);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), digest, file);
  if (file.endsWith(".cpp")) sources.push(file);
}
const tmp = await mkdtemp(resolve(tmpdir(), "valley-nav-"));
try {
  const target = resolve(tmp, "bake");
  await run(
    "g++",
    [
      "-std=c++17",
      "-O2",
      "-IRecast/Include",
      "-IDetour/Include",
      resolve("direct/game/nav/bake.cpp"),
      ...sources,
      "-o",
      target,
    ],
    { cwd: root, stdio: ["ignore", "pipe", "pipe"], timeout: 90000 },
  );
  const { input, sha256 } = navInput();
  const bake = run(target, [], { encoding: "utf8", timeout: 10000 });
  bake.child.stdin.end(input);
  const rows = (await bake).stdout
    .trim()
    .split("\n")
    .map((row) => row.split(" ").map(Number));

  const [triangles, polygons] = rows.shift();
  const stats = { sha256, triangles, polygons, queries: rows.length, corridors: rows.map((r) => r[0]) };
  const paths = routes.map((loop, i) => {
    const journey = [],
      patrol = [];
    for (const [n, end] of [loop[0], ...loop.slice(1), loop[0]].entries()) {
      const [, x, z, ...rest] = rows.shift();
      const [sx, sz] = n === 0 ? greetings[i] : loop[n - 1];
      assert.ok(Math.hypot(sx - x, sz - z) < 0.1, "start snapped off course");
      const leg = n ? patrol : journey;
      for (let j = 0; j < rest.length; j += 2) leg.push(rest.slice(j, j + 2));
      assert.ok(Math.hypot(end[0] - leg.at(-1)[0], end[1] - leg.at(-1)[1]) < 0.1, "unreachable goal");
    }
    return { journey, patrol };
  });
  assert.equal(rows.length, 0);
  const url = new URL("paths.json", import.meta.url);
  const result = JSON.stringify({ stats, paths }, null, 2) + "\n";
  assert.equal(createHash("sha256").update(result).digest("hex"), pins.navigation);
  try {
    await writeFile(url, result, { flag: "wx" });
  } catch (e) {
    if (e.code !== "EEXIST") throw e;
    assert.equal(await readFile(url, "utf8"), result);
  }
  console.log(stats);
} finally {
  await rm(tmp, { recursive: true, force: true });
}
