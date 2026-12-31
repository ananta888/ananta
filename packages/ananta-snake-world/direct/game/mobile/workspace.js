// The inline Meet panel shares its scroll container with cameras and chat.
// Align it once on entry. Never move the viewport while a player is steering.
export function fitInlinePanel(root, canvas, viewport = window) {
  if (viewport.innerWidth > 740 || !root.parentElement.matches(".live-workspace")) return;
  const doc = root.ownerDocument;
  if (!root.isConnected || doc.activeElement !== canvas) return;
  let ceiling = 0;
  for (const selector of [".topbar", ".side-menu"]) {
    const node = doc.querySelector(selector);
    if (!node) continue;
    const style = viewport.getComputedStyle(node);
    if (!["sticky", "fixed"].includes(style.position)) continue;
    const offset = parseFloat(style.top);
    if (Number.isFinite(offset)) ceiling = Math.max(ceiling, offset + node.getBoundingClientRect().height);
  }
  const top = Math.ceil(ceiling) + 8;
  const available = viewport.innerHeight - top - 8;
  if (available < 380) return;
  const box = root.getBoundingClientRect();
  if (box.height > available) root.style.maxHeight = "max(380px, 100dvh - " + (top + 8) + "px)";
  const delta = box.top - top;
  if (delta < 0 || delta + Math.min(box.height, available) > available)
    viewport.scrollBy({ top: delta, behavior: "instant" });
}
