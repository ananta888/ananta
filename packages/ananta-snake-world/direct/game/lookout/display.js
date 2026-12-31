import { fitInlinePanel } from "../mobile/workspace.js";

// Only Meet's embedded header entry shares the scroll area with the sticky
// navigation. The chat entry already has its own stage and return button.
export function attachDisplay(root, canvas, signal, viewport = window) {
  const host = root.parentElement;
  if (!host?.matches(".live-workspace")) return;
  const doc = root.ownerDocument;
  const frame = doc.createElement("dialog");
  if (typeof frame.showModal !== "function") return;
  frame.className = "valley-display";
  frame.setAttribute("aria-label", "Wasserfalltal in Großansicht");
  const button = doc.createElement("button");
  button.type = "button";
  button.className = "display-mode";
  const label = (expanded) => {
    button.textContent = expanded ? "Kleinansicht" : "Großansicht";
    button.setAttribute("aria-expanded", String(expanded));
  };
  label(false);
  root.querySelector(".options").append(button);
  function restore() {
    if (frame.open) frame.close();
    if (root.parentElement === frame) frame.before(root);
    frame.remove();
    label(false);
    if (!signal.aborted && root.isConnected) {
      canvas.focus({ preventScroll: true });
      fitInlinePanel(root, canvas, viewport);
    }
  }
  button.addEventListener(
    "click",
    () => {
      if (frame.open) return restore();
      if (!root.isConnected || root.parentElement !== host) return;
      // Keep the WebGL context, media, controls and room subscription intact.
      root.before(frame);
      frame.append(root);
      try {
        frame.showModal();
      } catch (error) {
        restore();
        if (error.name !== "InvalidStateError") throw error;
        return;
      }
      label(true);
      canvas.focus({ preventScroll: true });
    },
    { signal },
  );
  frame.addEventListener(
    "cancel",
    (event) => {
      event.preventDefault();
      if (!root.dataset.study) restore();
    },
    { signal },
  );
  signal.addEventListener(
    "abort",
    () => {
      if (frame.open) frame.close();
      frame.remove();
    },
    { once: true },
  );
  fitInlinePanel(root, canvas, viewport);
}

export const displayCSS = `
dialog.valley-display:modal {
  position:fixed;inset:0;margin:0;padding:0;border:0;border-radius:0;
  width:100dvw;height:100dvh;max-width:none;max-height:none;overflow:clip;
  background:#082f37;overscroll-behavior:contain
}
dialog.valley-display:modal > #world-panel.expedition {
  width:100%;height:100%;max-width:none;max-height:none!important;
  border-radius:0;box-sizing:border-box
}
dialog.valley-display:modal::backdrop {background:#082f37}
#world-panel.expedition .display-mode {color:#ffe59d}
#world-panel.expedition[data-study=W01] .study-target {
  width:26px;height:26px;pointer-events:none;border-style:dashed
}
`;
