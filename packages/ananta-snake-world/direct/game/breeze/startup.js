// Start below the cold-start pixel budget. Keep adaptive scheduling active
// once the first real image is presented. A fence transition always gives
// input a separate browser task before another potentially expensive draw.
export function startup(canvas, queue, now = () => performance.now()) {
  const metrics = canvas.dataset;
  const start = now();
  let first = false,
    steady = 0,
    limit = 480,
    opened = false;
  return {
    limit(low) {
      return low ? Math.min(limit, queue.limit(true)) : queue.limit(false);
    },
    begin(state, view, width, height) {
      const n = queue.begin(state, view, width, height);
      if (!first && Number(metrics.presented) > 0) {
        first = true;
        metrics.firstPresentedMs = String(Math.round(now() - start));
        if (n && !view.still) return false;
      }
      return n;
    },
    submit() {
      queue.submit();
      if (!opened) {
        opened = true;
        metrics.firstDrawMs = metrics.drawMs;
      }
      const elapsed = Math.max(Number(metrics.drawMs), Number(metrics.frameMs ?? 0));
      if (elapsed > 145) {
        limit = 480;
        steady = 0;
      } else if (elapsed < 85 && ++steady >= 6) {
        limit = Math.min(840, limit + 180);
        steady = 0;
      } else if (elapsed >= 85) steady = 0;
    },
    dispose() {
      queue.dispose();
    },
  };
}
