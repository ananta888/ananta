import * as previous from "../northpath/actions.js";
import { band } from "./catalog.js";
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
function visit(e, angle) {
  const n = angle / 90;
  e.visited |= 1 << (Math.abs(n) === 4 ? 4 : (n + 4) % 4);
}
function point(e, angle) {
  e.degrees = clamp(angle, -360, 360);
  if (e.degrees % 90 === 0) visit(e, e.degrees);
}
function select(e, side) {
  e.handle = side;
  do {
    e.bands[side] = (e.bands[side] + 1) % 4;
  } while (!band(e, side).thickness);
  if ((e.mode === 0 || e.mode === 2) && e.bands.every((id) => id === 1)) e.matched |= 1 << e.mode;
}
function restart(e) {
  e.playing = false;
  e.changed = false;
  e.years = 0;
  e.fraction = 0;
  e.original = false;
}
function age(e, amount) {
  e.original = false;
  e.years = Math.min(1000, e.years + amount);
  if (e.years === 1000) e.playing = false;
  if (e.years < 10) return;
  if (e.slope === 0) return;
  if (!e.baseline || e.baseline.slope !== e.slope || e.baseline.resistance !== e.resistance) {
    e.baseline = { rain: e.rain, slope: e.slope, resistance: e.resistance, years: e.years };
    e.seen = 0;
  }
  const b = e.baseline;
  e.changed = e.rain !== b.rain && e.years === b.years;
  e.seen |= 1 << e.handle;
}
function turn(e, k, reduce) {
  if (k === "units") e.radians = !e.radians;
  if (k === "speedPlay") {
    if (reduce) {
      point(e, e.degrees + (e.speed < 0 ? -15 : 15));
      e.playing = false;
    } else {
      if (e.degrees * Math.sign(e.speed) >= 360) point(e, 0);
      e.playing = !e.playing && e.speed !== 0;
    }
  }
  if (k === "quarter" || k === "target0") {
    e.playing = false;
    const sign = e.speed < 0 ? -1 : 1;
    const start = sign * e.degrees;
    point(e, sign * (start >= 360 ? 0 : 90 * (Math.floor(start / 90) + 1)));
  }
}
function rock(e, k) {
  if (k === "target0" || k === "target1") select(e, Number(k.at(-1)));
  if (k === "structure") {
    e.mode = (e.mode + 1) % 4;
    e.bands = [0, 3];
    e.handle = 0;
  }
}
function bend(e, k, reduce) {
  if (/^target[012]$/.test(k)) {
    e.handle = Number(k.at(-1));
    if (e.years >= 10 && !e.original) e.seen |= 1 << e.handle;
  }
  if (k === "year10" || k === "year100") {
    e.playing = false;
    age(e, k === "year10" ? 10 : 100);
  }
  if (k === "run") {
    if (reduce) {
      e.playing = false;
      age(e, 10);
      return;
    }
    e.original = false;
    e.playing = e.years < 1000 && !e.playing;
  }
  if (k === "compare" && e.baseline) {
    restart(e);
    age(e, e.baseline.years);
  }
  if (k === "dt") e.dt = e.dt === 1 ? 0.5 : 1;
  if (k === "initial") {
    e.playing = false;
    e.original = !e.original;
  }
  if (k === "restart") restart(e);
}
export function action(e, k, reduce) {
  if (e.index < 6) return previous.action(e, k, reduce);
  if (e.phase !== "measure") return;
  [turn, rock, bend][e.index - 6](e, k, reduce);
  e.revision++;
}
const limits = [
  { degrees: [-360, 360], speed: [-90, 90] },
  { halves: [0, 8] },
  { rain: [0, 100], slope: [0, 20], resistance: [0.5, 2] },
];
export function adjust(e, k, v) {
  if (e.index < 6) return previous.adjust(e, k, v);
  const spec = limits[e.index - 6];
  if (e.phase !== "measure" || !Number.isFinite(v) || !Object.hasOwn(spec, k)) return;
  const value = clamp(v, ...spec[k]);
  if (e[k] === value) return;
  if (e.index === 8) restart(e);
  if (k === "degrees") {
    e.playing = false;
    point(e, value);
  } else e[k] = value;
  if (k === "speed" && value === 0) e.playing = false;
  e.revision++;
}
export function advance(e, seconds) {
  if (e.index < 6) return previous.advance(e, seconds);
  if (!e.playing || !Number.isFinite(seconds) || seconds <= 0 || e.phase !== "measure") return;
  const dt = Math.min(0.5, seconds);
  if (e.index === 6) {
    const next = e.degrees + dt * e.speed;
    for (const angle of [-360, -270, -180, -90, 0, 90, 180, 270, 360]) {
      if ((angle - e.degrees) * (angle - next) <= 0) visit(e, angle);
    }
    point(e, next);
    if (Math.abs(e.degrees) >= 360) e.playing = false;
  } else if (e.index === 8) {
    e.fraction += dt * 50;
    const whole = Math.floor(e.fraction);
    if (!whole) return;
    e.fraction -= whole;
    age(e, whole);
  }
  e.revision++;
}
