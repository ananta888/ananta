// Send the first movement from the input event itself. Under software WebGL,
// a key can go down and up before a scheduled timer gets a turn. Subsequent
// samples (including stop) remain on the same bounded 10 Hz clock.
export function movementPump(canvas, pad, input, send, signal, clock = globalThis) {
  let timer;
  function sample() {
    timer = undefined;
    if (signal.aborted) return;
    const movement = input.read();
    if (!movement) return;
    send("move", movement);
    timer = clock.setTimeout(sample, 100);
  }
  function wake() {
    if (timer === undefined) sample();
  }
  const opts = { signal };
  canvas.addEventListener(
    "keydown",
    (event) => {
      if (!event.repeat && event.defaultPrevented && /^(Key[WASD]|Space|ArrowUp|ArrowDown)$/.test(event.code))
        wake();
    },
    opts,
  );
  for (const name of ["pointerdown", "pointermove"]) pad.addEventListener(name, wake, opts);
  // Left/right look and the on-screen jump button also need polling when idle.
  const idle = clock.setInterval(wake, 100);
  signal.addEventListener(
    "abort",
    () => {
      clock.clearTimeout(timer);
      clock.clearInterval(idle);
    },
    { once: true },
  );
}
