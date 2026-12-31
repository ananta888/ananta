// Consume a board press before the look handler sees it, even when cancelled.
export function boardPress(canvas, hit, open) {
  let pending;
  function press(ev) {
    if (!pending && ev.type !== "pointerdown") return false;
    const rect = canvas.getBoundingClientRect();
    const key = () =>
      hit(
        ((ev.clientX - rect.left) * canvas.clientWidth) / rect.width,
        ((ev.clientY - rect.top) * canvas.clientHeight) / rect.height,
      );
    if (ev.type === "pointerdown") {
      if (pending) {
        pending.invalid = true;
        return true;
      }
      if (ev.isPrimary === false || ev.button !== 0) return false;
      const lesson = key();
      if (lesson == null) return false;
      pending = { lesson, x: ev.clientX, y: ev.clientY, id: ev.pointerId };
      canvas.setPointerCapture(ev.pointerId);
      canvas.focus({ preventScroll: true });
    }
    if (!pending || pending.id !== ev.pointerId) return false;
    ev.preventDefault();
    if (Math.hypot(ev.clientX - pending.x, ev.clientY - pending.y) > 9) pending.invalid = true;
    if (ev.type === "pointermove" || ev.type === "pointerdown") return true;
    const old = pending;
    pending = null;
    if (ev.type === "pointerup" && !old.invalid && key() === old.lesson) open(old.lesson);
    return true;
  }
  press.cancel = () => {
    pending = null;
  };
  return press;
}
export function tapValue(index, start, dependent = false) {
  const inc = index === 1 ? 10 : 0.1,
    max = index === 1 ? 400 : dependent ? 2 : 4;
  return Math.round((start >= max ? start - inc : start + inc) * 10) / 10;
}
