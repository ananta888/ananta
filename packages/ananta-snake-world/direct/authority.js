import { initial, step, intent } from "../simulation.js";

const exact = (object, keys) =>
  object && Object.keys(object).length === keys.length && keys.every((key) => Object.hasOwn(object, key));

// One instance per signaling server. No identities or room names come from a game action.
export function worldAuthority({ members, authorize, send, now = Date.now }) {
  const rooms = new Map();
  const subscribers = new WeakMap();
  const limits = new WeakMap();

  function eligible(peer, room) {
    if (
      !room ||
      room.expires <= now() ||
      peer.machine ||
      !peer.authenticated ||
      peer.mode !== "room" ||
      peer.socket.readyState !== 1 ||
      !members(peer.roomId).includes(peer)
    )
      return false;
    try {
      authorize(peer);
      return true;
    } catch {
      return false;
    }
  }

  function publish(peer, room) {
    const sub = subscribers.get(peer);
    if (!sub || sub.generation !== room.generation || !eligible(peer, room)) return;
    if (peer.socket.bufferedAmount > 0) {
      // Coalesce to the current complete state. A stale retry cannot outlive this subscription.
      if (!sub.timer) {
        sub.timer = setTimeout(() => {
          sub.timer = null;
          if (subscribers.get(peer) === sub && rooms.get(peer.roomId) === room) publish(peer, room);
        }, 100);
        sub.timer.unref();
      }
      return;
    }
    send(
      peer.socket,
      {
        type: "world-state",
        room: peer.roomId,
        session: peer.id,
        generation: room.generation,
        sequence: room.sequence,
        state: room.state,
      },
      1024,
    );
  }

  function topology(roomId, topology) {
    const old = rooms.get(roomId);
    if (!topology) {
      rooms.delete(roomId);
      return;
    }
    const room = old ?? { state: initial(), sequence: 0 };
    if (room.generation !== topology.membershipEpoch || room.expires <= now()) {
      for (const peer of members(roomId)) subscribers.delete(peer);
    }
    room.generation = topology.membershipEpoch;
    room.expires = topology.leaseExpiresAt;
    rooms.set(roomId, room);
  }

  function receive(peer, raw) {
    if (raw.length > 1024) return false;
    let message;
    try {
      message = JSON.parse(raw.toString());
    } catch {
      return false;
    }
    if (message?.type !== "world-control") return false;
    const room = rooms.get(peer.roomId);
    if (
      !eligible(peer, room) ||
      message.version !== 1 ||
      message.generation !== room.generation ||
      message.session !== peer.id ||
      message.room !== peer.roomId
    )
      return true;
    const keys = ["version", "type", "room", "session", "generation", "op"];
    if (message.op === "close" && exact(message, keys)) {
      subscribers.delete(peer);
      return true;
    }
    const recent = (limits.get(peer) ?? []).filter((time) => now() - time < 1000);
    if (recent.length >= 5) return true;
    recent.push(now());
    limits.set(peer, recent);
    if (message.op === "open" && exact(message, keys)) {
      if (!subscribers.has(peer)) subscribers.set(peer, { generation: room.generation });
      publish(peer, room);
      return true;
    }
    const sub = subscribers.get(peer);
    if (
      message.op !== "act" ||
      !sub ||
      sub.generation !== room.generation ||
      !exact(message, [...keys, "sequence", "action"]) ||
      message.sequence !== room.sequence
    )
      return true;
    const action = intent(message.action);
    if (!action || action.type === "reset" || !exact(message.action, ["type", "value"])) return true;
    room.state = step(room.state, action);
    room.sequence++;
    for (const recipient of members(peer.roomId)) publish(recipient, room);
    return true;
  }
  return { topology, receive };
}
