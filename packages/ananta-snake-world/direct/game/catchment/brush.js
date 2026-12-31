import { paint } from "./actions.js";

// Consume hits from the same world projection that the other stations use.
// A single stroke only adds OR removes, even if the pointer doubles back.
export function brush() {
  let stroke;
  return (event, canvas, e, points, x, y, refresh) => {
    if (event.type === "pointerdown") {
      if (!event.isPrimary) return;
      stroke = { id: event.pointerId };
      canvas.setPointerCapture(event.pointerId);
    }
    if (stroke?.id !== event.pointerId) return;
    if (!["pointermove", "pointerdown"].includes(event.type)) {
      stroke = null;
      return;
    }
    let id = -1,
      closest = Infinity;
    for (const [i, p] of points.entries()) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (p.inside && d < closest) {
        id = i;
        closest = d;
      }
    }
    if (id < 0 || id === stroke.last) return;
    const near = points[id % e.map.width === e.map.width - 1 ? id - 1 : id + 1];
    if (closest > Math.min(42, 0.82 * Math.hypot(near.x - points[id].x, near.y - points[id].y))) return;
    stroke.last = id;
    e.cursor = id;
    e.revision++;
    if (!e.map.points[id].channel && !e.checked) {
      stroke.add ??= !e.marked.has(id);
      paint(e, id, stroke.add);
    }
    refresh();
  };
}
