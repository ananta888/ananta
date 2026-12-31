import test from "node:test";
import assert from "node:assert/strict";
import { mountVideo } from "../direct/game/crag/video.js";
function open(storage, dialog = true) {
  const children = [],
    classes = new Set(),
    scope = new AbortController();
  const host = {
    matches: (key) => dialog && key === ".jungle-stage",
    ownerDocument: {
      createElement() {
        const node = new EventTarget();
        return Object.assign(node, {
          attributes: {},
          setAttribute(name, value) {
            node.attributes[name] = value;
          },
          append(child) {
            node.button = child;
          },
          remove() {
            children.splice(children.indexOf(node), 1);
          },
        });
      },
    },
    classList: {
      toggle: (k, on) => (on ? classes.add(k) : classes.delete(k)),
      remove: (k) => classes.delete(k),
    },
    append(child) {
      children.push(child);
    },
  };
  mountVideo(host, { focus() {} }, scope.signal, storage);
  return { scope, children, button: children[0]?.button, hidden: () => classes.has("valley-video-hidden") };
}
test("Nur lokaler Sichtstatus bleibt, Zurück und Schließen geben die Bühne frei", () => {
  const data = new Map(),
    storage = () => ({ setItem: (k, v) => data.set(k, v), getItem: (k) => data.get(k) });
  const a = open(storage),
    other = open(() => null);
  assert.ok(!a.hidden());
  a.button.dispatchEvent(new Event("click"));
  assert.ok(a.hidden() && !other.hidden());
  assert.deepEqual([...data.values()], ["1"]);
  assert.equal(a.button.attributes["aria-controls"], "jungle-video");
  a.scope.abort();
  assert.equal(a.children.length, 0);
  assert.ok(!a.hidden());
  const b = open(storage);
  assert.ok(b.hidden());
  b.button.dispatchEvent(new Event("click"));
  assert.ok(!b.hidden());
  assert.ok(!open(storage).hidden());
  assert.equal(open(storage, false).children.length, 0);
});
test("Gesperrter Speicher blockiert weder Umschalten noch Entfernen", () => {
  const host = open(() => {
    throw Error("denied");
  });
  host.button.dispatchEvent(new Event("click"));
  assert.ok(host.hidden());
  host.scope.abort();
  assert.ok(!host.hidden());
});
