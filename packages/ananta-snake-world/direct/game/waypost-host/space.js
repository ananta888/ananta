import { Vector3, Raycaster, Mesh, MeshBasicMaterial, BoxGeometry, Group } from "three";
import { northView } from "../pass-host/view.js";
import { stations, intro } from "../pass/catalog.js";
import { measure, rates } from "../foothold/stations.js";
import { fieldView } from "../foothold-host/world.js";
import { discard } from "../foothold-host/instruments.js";
import { overlay } from "../field/overlays.js";
import { fmt } from "../learn/readings.js";

export function project(camera, p, w, h) {
  const ndc = p.clone().project(camera);
  const x = (w * (1 + ndc.x)) / 2,
    y = (h * (1 - ndc.y)) / 2;
  return { x, y, inside: ndc.z >= -1 && ndc.z <= 1 && x >= 0 && x < w && y >= 0 && y < h };
}
export function lineOfSight(from, to, solids) {
  const vector = to.clone().sub(from),
    distance = vector.length();
  if (distance <= 0.05) return true;
  const ray = new Raycaster(from, vector.normalize(), 0.025, distance - 0.025);
  return ray.intersectObjects(solids, false).length === 0;
}
function obstructions(scene) {
  const result = [];
  scene.traverse((o) => {
    if (
      o.isMesh &&
      o.visible &&
      /^(Uferboden|Bruchwand|Felsbehang|Uferblock|Steinwand|Grottenbogen|Mondgewölbe|Mondkristall|Stamm|Felswand|Klippe)/.test(
        o.name,
      )
    ) {
      o.updateWorldMatrix(true, false);
      result.push(o);
    }
  });
  return result;
}
const point = (x, y, z) => new Vector3(x, y, z);
const questions = [
  "Gefälle oder Fallzeit?",
  "Enger heißt schneller. Und der Druck?",
  "Wann steigt der See?",
  "Wie lange fällt ein Tropfen?",
  "Wie viele Tropfen versickern?",
  "Was bedeutet das Leuchten?",
  ...intro,
];
export function stationAt(p) {
  return p
    ? stations.findIndex(
        (s) =>
          (!["G03", "G04"].includes(s.id) || (p.mode === "walk" && Math.abs(p.y - s.y) < 0.22)) &&
          Math.abs(p.y - s.y) < 1.15 &&
          Math.hypot(s.x - p.x, s.z - p.z) <= (s.radius ?? 1.95) &&
          (s.id !== "M02" || (p.mode === "walk" && Math.abs(p.y - s.y) < 0.055)),
      )
    : -1;
}
import { plaques, frame, pick, keyPositions, clearReadingLine } from "../waypost/boards.js";
function nearest(signs, camera, p, w, h, solids, cache) {
  let best;
  const active = stationAt(p);
  for (const [index, s] of stations.entries()) {
    if (index === 3) {
      signs.children[index].visible = false;
      continue;
    }
    const sign = signs.children[index],
      at = sign.position;
    const distance = at.distanceTo(point(p.x, p.y + 1, p.z));
    sign.visible = distance < 18;
    if (!sign.visible) continue;
    frame(sign, camera, w, h, false);
    if (active !== -1 && index !== active) continue;
    if (distance > 9 || distance >= (best?.distance ?? Infinity)) continue;
    const pin = project(camera, at, w, h);
    if (!pin.inside) continue;
    const old = cache[index];
    // Test static obstacles again when the eye or the observer moves.
    if (!old || !old.eye.equals(camera.position) || old.x !== p.x || old.z !== p.z || old.y !== p.y) {
      cache[index] = {
        eye: camera.position.clone(),
        x: p.x,
        y: p.y,
        z: p.z,
        visible:
          lineOfSight(camera.position, at, solids) && lineOfSight(point(p.x, p.y + 1.22, p.z), at, solids),
      };
    }
    if (!cache[index].visible) continue;
    const ready = index === active;
    if (ready) frame(sign, camera, w, h, true);
    const buttons = ready ? keyPositions(sign, camera, w, h) : [];
    best = {
      index,
      pin,
      buttons,
      camera,
      w,
      h,
      distance,
      question: questions[index],
      id: index === 0 ? "W01 · W04" : s.id,
    };
  }
  if (best?.buttons.length) clearReadingLine(signs, best.index, camera, w, h);
  return best;
}
export function layout(w, h, dock) {
  const top = h <= 500 ? 54 : 64;
  const room = Math.max(100, h - dock - top);
  const side = w >= 740;
  const dx = side ? Math.min(338, w * 0.32) : 0;
  const dy = side ? 0 : Math.min(153, room * 0.38);
  return { width: w, height: h, leftWidth: w - dx, topHeight: room - dy, ox: dx, oy: top + dy, side, top };
}
function tag(text, color, p) {
  return { text, color, p };
}
import { valves } from "../waypost/valves.js";
function points(e, rows, rig) {
  if (!e.index) {
    const { p, interval, local } = measure(e, rows);
    const index = e.cursor;
    const marker = point(p.x, p.wet + 1.24, p.z);
    const peer = rows[index < 60 ? 100 : 12];
    return {
      anchor: point(9.7, 1.76, -19.45),
      tags: [
        tag("h " + fmt(p[e.field], 3) + " m", "sun", marker),
        tag(
          interval ? "Δh " + fmt(interval.dh, 3) + " m" : "m ≈ " + fmt(local.percent) + " %",
          "aqua",
          point(peer.x, peer.wet + 0.12, peer.z),
        ),
      ],
    };
  }
  const local = (...a) => rig.localToWorld(point(...a));
  if (e.index === 1) {
    const r = measure(e);
    return {
      anchor: local(0, 1.96, 0),
      tags: [
        tag("A · " + fmt(r.u) + " m/s", "aqua", local(-0.86, 0.49 + 0.86 * r.head1, -0.15)),
        tag("B · " + fmt(r.v) + " m/s", "sun", local(0.86, 0.49 + 0.86 * r.head2, -0.15)),
      ],
      handle: local(1.3, 0.48 + e.pipe.b * 15, 0.34),
    };
  }
  const h = e.lake.h;
  return {
    anchor: local(0, 1.74, -1.02),
    tags: [
      tag("↓ " + fmt(e.flows.input) + " m³/s", "aqua", local(-1.22, 1.6, 0)),
      tag("h " + fmt(h, 3) + " m", "sun", local(0.28, 0.115 + 0.7 * h, 0.33)),
      tag("→ " + fmt(rates(e).output) + " m³/s", "aqua", local(1.78, 0.18, 0)),
    ],
    handle: local(1.6, 0.55, 0),
  };
}
export function stationSpace() {
  const north = northView();
  const world = fieldView(),
    sight = [];
  let solids,
    signs,
    targets,
    focus,
    previous,
    details,
    direction = 0;
  function clear() {
    north.clear();
    details?.dispose();
    details = null;
    world.clear();
    focus = targets = previous = null;
    direction = 0;
  }
  function draw(scene, camera, e, time, box, player) {
    const { width: w, height: h, ox, oy } = box;
    if (!signs) {
      signs = plaques(scene);
      solids = obstructions(scene);
    }
    if (e?.index >= 3) {
      if (previous !== e) {
        clear();
        previous = e;
      }
      signs.visible = false;
      ({ focus, targets } = north.draw(scene, camera, e, box, direction, solids));
      return;
    }
    north.clear();
    world.draw(scene, camera, e, time, box);
    signs.visible = !e;
    if (!e) {
      camera.updateMatrixWorld();
      focus = nearest(signs, camera, player, w, h, solids, sight);
      return;
    }
    if (previous !== e) {
      previous = e;
      direction = 0;
      details = overlay(scene.getObjectByName(stations[e.index].id), e, world.rows);
    }
    details.update(e, time);
    // A user-driven lateral camera move. Reproject the actual handle after
    // changing the camera so the pointer and the visible grip stay together.
    camera.translateX(direction * (e.index === 0 ? 1.45 : 0.51));
    camera.setViewOffset(box.leftWidth, box.topHeight, -ox, -oy, w, h);
    camera.updateMatrixWorld();
    const rig = scene.getObjectByName(stations[e.index].id);
    const { anchor, tags, handle } = points(e, world.rows, rig);
    const screen = (p) => project(camera, p, w, h);
    targets = handle
      ? e.index === 2
        ? valves(rig, e).map(screen)
        : [screen(handle)]
      : world.rows.map((p) => screen(point(p.x, p.wet + 0.1, p.z)));
    const pin = screen(anchor);
    const key = [e.index, direction, w, h, box.topHeight].join("/");
    const visible =
      pin.inside && (focus?.key === key ? focus.visible : lineOfSight(camera.position, anchor, solids));
    focus = { key, visible, pin, tags: tags.map((t) => ({ ...t, p: screen(t.p) })) };
  }
  return {
    draw,
    clear,
    pick(x, y) {
      if (!focus?.buttons?.length) return;
      return pick(signs, focus, focus.camera, solids, x, y, focus.w, focus.h);
    },
    get rows() {
      return world.rows;
    },
    get targets() {
      return targets;
    },
    get focus() {
      return focus;
    },
    get direction() {
      return direction;
    },
    pan(value) {
      direction = Math.max(-1, Math.min(1, value));
    },
    dispose() {
      clear();
      world.dispose();
      if (signs) {
        signs.traverse((o) => o.material?.map?.dispose());
        discard(signs);
      }
      signs = solids = focus = targets = previous = null;
    },
  };
}
