// The Meet shell and encrypted video can start without the world assets.
// Each opened panel owns one complete set of rigs and its cancellation.
export function deferredView(canvas, load, create, timeout = 30000) {
  const abort = new AbortController();
  let view,
    failed = false,
    closed = false;
  canvas.dataset.cast = "loading";
  const timer = setTimeout(() => {
    failed = true;
    abort.abort();
  }, timeout);
  const ready = load(abort.signal)
    .then((data) => {
      if (!closed && !abort.signal.aborted) view = create(canvas, data);
    })
    .catch(() => {
      failed = true;
      abort.abort();
    })
    .finally(() => clearTimeout(timer));
  return {
    ready,
    render(...args) {
      if (failed) throw Error("Figuren nicht verfügbar");
      view?.render(...args);
    },
    dispose() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      abort.abort();
      view?.dispose();
      view = null;
    },
  };
}
