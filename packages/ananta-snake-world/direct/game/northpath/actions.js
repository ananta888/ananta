import { fall, rainfall } from "./models.js";
import { results } from "./catalog.js";
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
function land(e, time) {
  const r = fall(e.height, e.mass, time);
  e.time = r.t;
  if (r.landed) {
    e.playing = false;
    e.comparison ||= !!e.previous && e.previous.height !== e.height;
    e.last = { height: e.height, duration: r.duration };
  }
}
function rain(e, k) {
  e.k = Math.min(e.n, k);
  if (e.k !== e.n) return;
  e.playing = false;
  if (e.series.size < 128) e.series.set(e.seed, results(e)[0].hits);
}
export function advance(e, seconds) {
  if (!e.playing || !Number.isFinite(seconds) || seconds <= 0) return;
  if (e.index === 3) land(e, e.time + seconds);
  if (e.index === 4) {
    e.elapsed = (e.elapsed ?? 0) + seconds * Math.max(5, e.n / 3);
    const step = Math.floor(e.elapsed);
    e.elapsed -= step;
    if (!step) return;
    rain(e, e.k + step);
  }
  e.revision++;
}
export function adjust(e, key, value) {
  if (!Number.isFinite(value)) return;
  e.playing = false;
  if (e.index === 3) {
    if (key === "height") {
      e.height = clamp(Math.round(value * 4) / 4, 0.25, 5);
      if (e.last && e.last.height !== e.height) e.previous = e.last;
      e.time = 0;
    } else if (key === "mass") e.mass = clamp(Math.round(value), 1, 5);
    else if (key === "position") land(e, (fall(e.height, e.mass, 0).duration * clamp(value, 0, 100)) / 100);
  } else if (e.index === 4 && (key === "p" || key === "other")) {
    const v = clamp(Math.round(value), 0, 100);
    if (e[key] !== v && key === "p") e.series.clear();
    e[key] = v;
    e.k = 0;
    e.elapsed = 0;
  }
  e.revision++;
}
export function action(e, key, reduced = false) {
  if (e.index === 3) {
    if (key === "drop") {
      e.time = 0;
      e.playing = !reduced;
      if (reduced) land(e, 2);
    }
    if (key === "pause") e.playing = false;
    if (key === "end") land(e, 2);
    if (key === "tick") land(e, e.time + 0.1);
  } else if (e.index === 4) {
    e.playing = false;
    if (key === "bowl") e.bowl = 1 - e.bowl;
    if (key === "count") {
      e.n = e.n === 10 ? 100 : e.n === 100 ? 1000 : 10;
      e.series.clear();
      e.k = 0;
      e.elapsed = 0;
      e.draws = rainfall(e.seed, e.n);
    }
    if (key === "tick") rain(e, e.k + 1);
    if (key === "rain" || key === "again" || key === "nextRain") {
      if (key === "nextRain") e.seed = e.seed === 0xffffffff ? 1 : e.seed + 1;
      e.k = 0;
      e.elapsed = 0;
      e.draws = rainfall(e.seed, e.n);
      e.playing = !reduced;
      if (reduced) rain(e, e.n);
    }
    if (key === "end") rain(e, e.n);
  } else if (e.index === 5) {
    if (key === "zone") {
      e.zone = 1 - e.zone;
      e.tests = [];
    }
    if (key === "positive" || key === "negative") {
      e.tests = [key === "positive" ? "+" : "-"];
      e.opened |= 1 << e.zone;
    }
    if (e.tests.length && ["copy", "plus", "minus"].includes(key))
      e.tests = [e.tests[0], { copy: "copy", plus: "+", minus: "-" }[key]];
  }
  e.revision++;
}
