import { accept } from "../contract.js";

// Caller supplies a trusted role generation and an elapsed presentation clock.
// Only a matching scalar cue drives the jaw. Speech expires automatically.
export function envelope(generation) {
  if (!Number.isSafeInteger(generation) || generation < 0) throw Error("Generation fehlt");
  let seq = -1,
    from = 0,
    to = 0,
    start = -Infinity,
    last = -Infinity,
    closed = false;
  function value(now) {
    if (closed || !Number.isFinite(now) || now < last || now - last >= 0.32) return 0;
    const t = now - start,
      w = Math.min(1, t / (from < to ? 0.048 : 0.078));
    const u = Math.max(0, (now - last - 0.19) / 0.13);
    return (from + (to - from) * w * w * (3 - 2 * w)) * (1 - u * u * (3 - 2 * u));
  }
  return {
    push(frame, now) {
      if (closed || !Number.isFinite(now) || now < last || !accept(frame, "Ananta", generation, seq))
        return false;
      const target = frame.reduced || !["speak", "explain"].includes(frame.action) ? 0 : frame.speech;
      // A stream of identical cues must not restart the attack or release.
      if (target !== to || frame.reduced || now - last > 0.19) {
        from = frame.reduced ? 0 : value(now);
        to = target;
        start = now;
      }
      last = now;
      seq = frame.seq;
      return true;
    },
    value,
    revoke() {
      closed = true;
      from = to = 0;
    },
  };
}
