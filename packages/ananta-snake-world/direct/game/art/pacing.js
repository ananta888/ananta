// A slow graphics device may have an entire frame queued even though
// render() returned. Drop only intermediate pictures, never simulation ticks.
function stillKey(state, view, width, height) {
  const { self, progress, lift, rotation, players, guides, lake, motions, orb, spin, eagle } = state;
  return JSON.stringify([
    width,
    height,
    self,
    progress,
    lift,
    rotation,
    players,
    guides,
    lake,
    motions,
    orb,
    spin,
    eagle?.[2] === 0 ? eagle.slice(0, -1) : eagle,
    view.first,
    view.yaw,
    view.pitch,
    view.low,
    view.panorama,
    view.lakeFocus,
  ]);
}
export function framePacer(gl, stats, clock = () => performance.now()) {
  let pending,
    previous,
    submitted = 0,
    started,
    lens,
    closed = false;
  function release() {
    if (pending) gl.deleteSync(pending);
    pending = null;
  }
  function ready() {
    if (closed) return false;
    if (!pending) return true;
    const result = gl.clientWaitSync(pending, 0, 0);
    if (result === gl.TIMEOUT_EXPIRED) return false;
    release();
    if (result === gl.WAIT_FAILED) throw Error("WebGL-Bildprüfung fehlgeschlagen");
    stats.frameMs = String(Math.round(clock() - started));
    stats.presented = String(submitted);
    stats.renderedLens = lens;
    return true;
  }
  return {
    begin(state, view, w, h) {
      if (!ready()) return false;
      const key = view.still ? stillKey(state, view, w, h) : undefined;
      if (view.still && previous === key) return false;
      previous = key;
      lens = view.panorama || "play";
      started = clock();
      return true;
    },
    submit() {
      pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!pending) throw Error("WebGL-Synchronisation fehlt");
      gl.flush();
      stats.submitted = String(++submitted);
    },
    dispose() {
      closed = true;
      release();
    },
  };
}
