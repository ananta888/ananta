import { validWildlife } from "./stride/wildlife.js";
import { validBird } from "./eagle/route.js";
import { validMotions } from "./traverse/route.js";
import { gamePanel } from "./panel.js";
import { tasks } from "./valley.js";

const pose = (row) => Array.isArray(row) && row.length === 5 && row.every(Number.isSafeInteger);
import { validEquipment } from "./crag/pick.js";
export function validFrame(m) {
  return (
    (m.canUse === undefined || typeof m.canUse === "boolean") &&
    Array.isArray(m.spin) &&
    m.spin.length === 4 &&
    m.spin.every(Number.isSafeInteger) &&
    Array.isArray(m.orb) &&
    m.orb.length === 3 &&
    m.orb.every(Number.isSafeInteger) &&
    Number.isSafeInteger(m.rotation) &&
    Number.isInteger(m.lift) &&
    m.lift >= 0 &&
    m.lift <= 32 &&
    Number.isSafeInteger(m.tick) &&
    m.tick >= 0 &&
    Number.isSafeInteger(m.progress) &&
    m.progress >= 0 &&
    m.progress <= tasks.length &&
    Array.isArray(m.players) &&
    m.players.length <= 8 &&
    m.players.every(pose) &&
    validEquipment(m.gear, m.players) &&
    validMotions(m.motions, m.players) &&
    validBird(m.eagle, m.players) &&
    m.players.some((p) => p[0] === m.self) &&
    Array.isArray(m.guides) &&
    m.guides.length === 3 &&
    m.guides.every(pose) &&
    validWildlife(m.fauna)
  );
}

// One adapter for both authenticated Angular entry paths, never a room grant or a second socket.
export function attachWorld(socket, createPanel = gamePanel) {
  let welcome,
    epoch,
    expires = 0,
    seq = 0,
    latest = -1,
    button,
    host,
    panel,
    dialog,
    deadline,
    timeout,
    observer,
    closed = false;
  const active = () => !closed && socket.readyState === 1 && expires > Date.now();
  function send(op, extra = {}) {
    if (active() && socket.bufferedAmount < 64000)
      socket.send(
        JSON.stringify({
          type: "valley-control",
          version: 4,
          generation: epoch,
          seq: ++seq,
          op,
          ...extra,
        }),
      );
  }
  function stop(unavailable = false) {
    clearTimeout(timeout);
    if (host) send("close");
    panel?.dispose();
    panel = null;
    host?.classList.remove("valley-on");
    host = null;
    latest = -1;
    if (button) {
      button.textContent = unavailable ? "3D erneut versuchen" : "3D-Welt öffnen";
      button.setAttribute("aria-expanded", "false");
    }
  }
  function close() {
    stop();
    closed = true;
    clearTimeout(deadline);
    observer?.disconnect();
    button?.remove();
    window.removeEventListener("pagehide", close);
    socket.removeEventListener("message", message);
  }
  function open(target) {
    if (!active() || !target || target === host) return;
    stop();
    host = target;
    if (button) button.textContent = "Tal wird geladen …";
    send("open");
    timeout = setTimeout(() => stop(true), 4000);
  }
  function mount() {
    if (!active()) return;
    if (host && !host.isConnected) stop();
    const workspace = document.querySelector(".live-workspace");
    const header = workspace && document.querySelector(".view-header .view-actions");
    if (button && (!button.isConnected || !workspace)) {
      button.remove();
      button = null;
    }
    if (header && !button) {
      button = document.createElement("button");
      button.id = "world-toggle";
      button.type = "button";
      button.textContent = "3D-Welt öffnen";
      button.setAttribute("aria-expanded", "false");
      button.onclick = () => (host ? stop() : open(workspace));
      header.append(button);
    }
    // Angular creates this dialog from the machine greeting and #ananta-3d deep link.
    // Keep its actual video, voice permission and back button mounted throughout.
    const next = document.querySelector(".jungle-stage[role=dialog]");
    if (next !== dialog) {
      dialog = next;
      if (dialog) open(dialog);
    }
  }
  function frame(m) {
    if (
      m.valleyVersion !== 4 ||
      !host ||
      !active() ||
      m.epoch !== epoch ||
      !validFrame(m) ||
      m.tick <= latest
    )
      return;
    latest = m.tick;
    clearTimeout(timeout);
    timeout = setTimeout(() => stop(true), 4000);
    try {
      if (!panel) {
        host.classList.add("valley-on");
        panel = createPanel(host, send, (exit) => {
          const back = host === dialog && dialog?.querySelector(":scope > button");
          stop(exit !== true);
          if (exit === true && back) back.click();
        });
        if (button) {
          button.textContent = "3D-Welt schließen";
          button.setAttribute("aria-expanded", "true");
        }
      }
      panel.update(m);
    } catch {
      stop(true);
    }
  }
  function message(event) {
    let m;
    try {
      m = JSON.parse(event.data);
    } catch {
      return;
    }
    if (m?.version !== 1) return;
    if (m.type === "welcome" && m.valleyVersion !== 4) return close();
    if (m.type === "valley-state") {
      event.stopImmediatePropagation();
      frame(m);
      return;
    }
    if (m.type === "welcome" && m.valleyVersion === 4 && m.authenticated && !m.machine && m.mode === "room")
      welcome = m.peerId;
    if (!welcome || m.type !== "topology-state") return;
    if (
      !m.peers?.includes(welcome) ||
      !Number.isSafeInteger(m.membershipEpoch) ||
      !Number.isFinite(m.leaseExpiresAt) ||
      m.leaseExpiresAt <= Date.now()
    )
      return close();
    const reopen = epoch !== m.membershipEpoch && host;
    if (reopen) stop();
    epoch = m.membershipEpoch;
    expires = m.leaseExpiresAt;
    clearTimeout(deadline);
    deadline = setTimeout(close, expires - Date.now());
    if (!observer) {
      observer = new MutationObserver(mount);
      observer.observe(document.body, { childList: true, subtree: true });
    }
    mount();
    if (reopen?.isConnected) open(reopen);
  }
  socket.addEventListener("message", message);
  socket.addEventListener("close", close, { once: true });
  window.addEventListener("pagehide", close, { once: true });
}
