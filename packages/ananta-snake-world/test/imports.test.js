import test from "node:test";
import assert from "node:assert/strict";
import { edit, rewriteGraph } from "../scripts/imports.js";

test("Der Meet-Einstieg muss genau einmal vorkommen", () => {
  for (const text of ["", "alt alt"]) assert.throws(() => edit(text, "alt", "neu"), /ambiguous/);
});
test("Der neue Name erreicht alle Importierenden und lässt Dritte unverändert", () => {
  const graph = new Map([
    ["main-a.js", "import './chunk-b.js'"],
    ["chunk-b.js", "import './world-old.js'"],
    ["chunk-c.js", "export const unrelated = true"],
  ]);
  const changes = rewriteGraph(graph, "chunk-b.js", "import './world-new.js'");
  assert.equal(changes.size, 2);
  assert.equal(changes.get("main-a.js").code, "import './" + changes.get("chunk-b.js").name + "'");
  assert.ok(!changes.has("chunk-c.js"));
  assert.equal(graph.get("chunk-b.js"), "import './world-old.js'");
  graph.set("chunk-b.js", "import './main-a.js'");
  assert.throws(() => rewriteGraph(graph, "main-a.js", graph.get("main-a.js")), /cyclic/);
});
