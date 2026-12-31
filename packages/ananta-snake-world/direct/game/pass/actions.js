import * as base from "../catchment/actions.js";
import { index } from "./catalog.js";
import { transform } from "./rocks.js";
function record(e) {
  if (e.time === 10) e.seen.add(e.form);
  e.revision++;
}
export function action(e, k, reduce = false) {
  if (e.index !== index) return base.action(e, k, reduce);
  if (e.phase !== "measure" || e.guess === null) return;
  if (k === "rock" || k === "profile") {
    e.page = k;
    e.playing = false;
    e.handle = 0;
  } else if (e.page === "rock") {
    if (!transform(e, { target0: "alter", target1: "melt" }[k] ?? k)) return;
    e.handle = k === "target1" || k === "melt" ? 1 : 0;
  } else if (k === "fault" || k === "fold") e.form = k;
  else if (k === "raise" || k === "erode") {
    const prop = k === "raise" ? "raised" : "eroded";
    e[prop] = !e[prop];
    e.seen.add(k);
  } else if (k === "target0" || k === "target1") {
    e.handle = k === "target0" ? 0 : 1;
    e.playing = false;
    e.time = e.time >= 10 ? 0 : Math.min(10, Math.floor(e.time) + 2);
  } else if (k === "run") {
    if (e.time >= 10) e.time = 0;
    if (reduce) {
      e.time = 10;
      e.playing = false;
    } else e.playing = !e.playing;
  } else return;
  record(e);
}
export function adjust(e, k, v) {
  if (e.index !== index) return base.adjust(e, k, v);
  if (e.phase !== "measure" || e.page !== "profile" || !Number.isFinite(v)) return;
  const limits = { time: [0, 10], mass: [100, 400], force: [0, 5000] };
  if (!Object.hasOwn(limits, k) || v < limits[k][0] || v > limits[k][1]) return;
  e[k] = v;
  if (k === "time") e.playing = false;
  record(e);
}
export function advance(e, dt) {
  if (e.index !== index) return base.advance(e, dt);
  if (!e.playing || e.phase !== "measure" || e.page !== "profile" || !Number.isFinite(dt) || dt <= 0) return;
  e.time = Math.min(10, e.time + Math.min(0.5, dt) * 2);
  if (e.time === 10) e.playing = false;
  record(e);
}
