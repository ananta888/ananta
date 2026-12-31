import * as previous from "../strata/actions.js";
import { index } from "./catalog.js";
export { advance } from "../strata/actions.js";
export function assessment(e) {
  const expected = e.map.points.filter((p) => !p.channel && p.end === "Stufenbach");
  const hits = expected.filter((p) => e.marked.has(p.id)).length;
  return { expected: expected.length, hits, extra: e.marked.size - hits };
}
export function paint(e, id, add) {
  if (e.phase !== "measure" || e.page !== "map" || e.checked) return;
  const p = e.map.points[id];
  if (!p || p.channel) return;
  e.cursor = id;
  if (add) e.marked.add(id);
  else e.marked.delete(id);
  e.revision++;
}
function switchPage(e, page) {
  e.page = page;
  e.handle = 0;
}
function mapAction(e, k) {
  const { width, depth, points } = e.map;
  const p = points[e.cursor];
  if (k === "trace") paint(e, e.cursor, !e.marked.has(e.cursor));
  if (k === "west" && p.col > 0) e.cursor--;
  if (k === "east" && p.col < width - 1) e.cursor++;
  if (k === "north" && p.row > 0) e.cursor -= width;
  if (k === "south" && p.row < depth - 1) e.cursor += width;
  if (k === "check" && e.marked.size) e.checked = true;
  if (k === "redraw") {
    e.marked.clear();
    e.checked = false;
    e.cut.reset();
    e.stage = 0;
    e.cycleDone = false;
  }
}
function openCut(e, scenario) {
  if (!e.checked) return;
  if (e.cut.view().phase === "predict" && !e.cut.predict(e.guess)) return;
  e.cut.show(scenario);
  switchPage(e, "cut");
  e.handle = scenario === "A" ? 0 : 1;
}
export function action(e, k, reduce) {
  if (e.index !== index) return previous.action(e, k, reduce);
  if (e.phase !== "measure" || e.guess === null) return;
  if (k === "map") switchPage(e, "map");
  else if (k === "show") openCut(e, e.cut.view().scenario ?? "A");
  else if (k === "cycle" && e.cut.view().compared) switchPage(e, "cycle");
  else if (k === "darcy" && e.cut.view().compared) switchPage(e, "darcy");
  else if (e.page === "map") mapAction(e, k);
  else if (e.page === "cut" && (k === "target0" || k === "target1")) openCut(e, k === "target0" ? "A" : "B");
  else if (e.page === "cycle" && (k === "target0" || k === "nextStage")) {
    e.stage = (e.stage + 1) % 6;
    if (e.stage === 5) e.cycleDone = true;
  } else if (e.page === "darcy" && k === "target0") e.drop = e.drop === 0.5 ? 1 : 0.5;
  e.revision++;
}
export function adjust(e, k, v) {
  if (e.index !== index) return previous.adjust(e, k, v);
  if (e.phase !== "measure" || !Number.isFinite(v)) return;
  if (k === "infiltration" && e.page === "cycle" && v >= 0 && v <= 100 && Number.isInteger(v)) {
    e.infiltration = v;
    e.stage = 0;
    e.cycleDone = false;
  } else if (e.page === "darcy" && k === "drop" && v >= 0 && v <= 2) e.drop = v;
  else if (e.page === "darcy" && k === "length" && v >= 1 && v <= 20) e.length = v;
  else return;
  e.revision++;
}
