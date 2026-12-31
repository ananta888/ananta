// Plan a transition before queue admission, so loading the optional local
// module never waits for a new shadow or reflection program to compile.
// High LOD, more pixels and the actual particles apply in both detail tiers.
export function detailBudget(canvas, effects) {
  const stats = canvas.dataset;
  let enabled = false,
    settled = 0,
    pulseBefore = 0,
    pendingFrame = 0;
  function select(view, frames) {
    const active = !view.low && !view.still;
    if (active && !enabled) {
      pulseBefore = Number(stats.pulses ?? 0);
      pendingFrame = 0;
      settled = 0;
      effects.prepare();
    }
    enabled = active;
    const slow = stats.budget === "adaptive";
    if (view.low || slow) settled = 0;
    const confirmed = pendingFrame > 0 && Number(stats.presented) >= pendingFrame;
    const allowFull = !slow && (view.still || stats.effects === "unavailable" || (confirmed && settled >= 4));
    const compact = view.low || !allowFull;
    const tier = view.low ? "economy" : compact ? "detail" : "cinematic";
    if (stats.detailTier !== tier) stats.detailTier = tier;
    const limit = frames.limit(view.low);
    return { compact, active, limit: !view.low && compact ? Math.min(limit, 840) : limit };
  }
  function submitted() {
    if (!enabled) return;
    if (!pendingFrame && stats.effects === "effekseer" && Number(stats.pulses) > pulseBefore) {
      pendingFrame = Number(stats.submitted);
      stats.fxFrame = String(pendingFrame);
    }
    if (
      stats.budget === "native" &&
      Number(stats.presented) >= pendingFrame &&
      pendingFrame > 0 &&
      Number(stats.drawMs) < 22 &&
      Number(stats.frameMs) < 80
    )
      settled++;
    else settled = 0;
  }
  return { select, submitted };
}
