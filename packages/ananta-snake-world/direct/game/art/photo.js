// Fixed lenses only in this offline art review. They never reposition a
// player or unlock actions; moving returns straight to the normal controls.
export function lens(camera, mode) {
  const portrait = camera.aspect < 1;
  if (mode === "shore") {
    camera.position.set(-2.05, 3.54, 28.2);
    camera.lookAt(-2.95, 2.5, 14);
    camera.fov = portrait ? 82 : 49;
  } else if (mode === "trio") {
    camera.position.set(-1.67, 2.33, portrait ? 31.1 : 26.91);
    camera.fov = portrait ? 86 : 46;
    camera.lookAt(-2.27, 1.42, 20.8);
  } else if (mode === "bridge") {
    camera.position.set(6.7, 4.17, 27);
    camera.fov = portrait ? 87 : 52;
    camera.lookAt(-0.6, 3.54, 17.8);
  } else if (mode === "bank") {
    camera.position.set(-1.59, 10.4, 9.12);
    camera.lookAt(-1.59, 0.48, 18.65);
    camera.fov = Math.max(54, Math.min(114, (2 * Math.atan(0.72 / camera.aspect) * 180) / Math.PI));
  } else return;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
export function photoControl(root, view, signal, focus) {
  const button = document.createElement("button");
  button.className = "lens";
  root.querySelector(".options").prepend(button);
  function choose(mode) {
    view.panorama = mode;
    button.textContent =
      mode === "trio"
        ? "Brücke ansehen"
        : mode === "bridge"
          ? "Uferblick"
          : mode === "bank"
            ? "Abendlicht"
            : mode === "shore"
              ? "Zum Spiel"
              : "Nahansicht";
    button.setAttribute("aria-pressed", String(Boolean(mode)));
    root.dataset.lens = mode || "play";
  }
  choose(null);
  button.onclick = () => {
    choose(
      !view.panorama
        ? "trio"
        : view.panorama === "trio"
          ? "bridge"
          : view.panorama === "bridge"
            ? "bank"
            : view.panorama === "bank"
              ? "shore"
              : null,
    );
    focus();
  };
  root.addEventListener(
    "pointerdown",
    (e) => {
      if (e.target !== button && view.panorama) choose(null);
    },
    { signal },
  );
  root.addEventListener(
    "keydown",
    (e) => {
      if (e.target !== button && view.panorama) choose(null);
    },
    { signal },
  );
}
