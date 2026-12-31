import assert from "node:assert/strict";
import { named } from "./pins.js";
export function edit(source, anchor, replacement) {
  assert.equal(source.split(anchor).length, 2, "Missing or ambiguous integration point");
  return source.replace(anchor, () => replacement);
}

// Re-key a whole import chain bottom up. Fail instead of leaving a stale reference on a cycle.
export function rewriteGraph(original, entry, updated) {
  const changes = new Map(),
    pending = new Set();
  function rewrite(name) {
    if (changes.has(name)) return changes.get(name);
    assert.ok(!pending.has(name), "Review cyclic Meet imports");
    pending.add(name);
    let code = name === entry ? updated : original.get(name);
    for (const dependency of original.keys()) {
      if (!code.includes(dependency)) continue;
      code = code.replaceAll(dependency, rewrite(dependency).name);
    }
    pending.delete(name);
    const next = code === original.get(name) ? name : named(name.split("-")[0], code);
    const result = { name: next, code };
    changes.set(name, result);
    return result;
  }
  for (const name of original.keys()) rewrite(name);
  return new Map([...changes].filter(([name, item]) => name !== item.name));
}
