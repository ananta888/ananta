import { mountSection } from "../clearview/mount.js";
import * as T from "three";
import { discard } from "../foothold-host/instruments.js";
import { instruments as parent } from "../strata/instruments.js";
import { station, index } from "../catchment/catalog.js";
import { cycle, darcy } from "../catchment/cycle.js";
import { relief } from "../catchment/relief.js";
const v = (...args) => new T.Vector3(...args);
const aqua = 0x65efef,
  gold = 0xffcf6d,
  ice = 0xddfaff;
function tools(group) {
  const sphere = new T.SphereGeometry(1, 16, 10),
    bar = new T.BoxGeometry(),
    paint = new Map();
  function mesh(shape, p, color) {
    if (!paint.has(color)) paint.set(color, new T.MeshBasicMaterial({ color }));
    const item = new T.Mesh(shape, paint.get(color));
    group.add(item);
    item.position.copy(p);
    return item;
  }
  function dot(p, r, color) {
    const part = mesh(sphere, p, color);
    part.scale.setScalar(r);
    return part;
  }
  function slab(p, w, h, d, color) {
    const part = mesh(bar, p, color);
    part.scale.set(w, h, d);
    return part;
  }
  function link(a, b, tone, r) {
    const part = slab(a.clone().lerp(b, 0.5), a.distanceTo(b), r, r, tone);
    part.quaternion.setFromUnitVectors(v(1, 0, 0), b.clone().sub(a).normalize());
    return part;
  }
  return { mesh, dot, slab, link };
}
function section(group) {
  const { dot, slab, mesh, link } = tools(group);
  // A split in a stylised layered block. The spring is beyond both gauges.
  for (let i = 0; i < 5; i++) {
    const shelf = slab(
      v(0.04 * Math.sin(i), 0.18 - 0.185 * i, -0.12),
      1.85 + i * 0.055,
      0.172,
      0.42,
      [0x557852, 0xa17953, 0x765251, 0x584754, 0x3c353d][i],
    );
    shelf.rotation.z = 0.025 * Math.sin(i * 3);
  }
  const start = v(-0.81, 0.49, 0.21),
    fork = v(-0.56, 0.36, 0.21);
  link(start, fork, aqua, 0.07);
  const surface = link(fork, v(0.9, 0.26, 0.21), aqua, 0.06);
  const path = [fork, v(-0.48, -0.22, 0.21), v(-0.22, -0.4, 0.21), v(0.9, -0.4, 0.21)];
  const segments = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      n = Math.ceil(a.distanceTo(b) / 0.17);
    for (let j = 0; j < n; j++)
      segments.push(link(a.clone().lerp(b, j / n), a.clone().lerp(b, (j + 0.69) / n), ice, 0.05));
  }
  const tip = new T.ConeGeometry(0.054, 0.1, 3),
    ring = new T.TorusGeometry(0.048, 0.014, 6, 16);
  for (const x of [-0.12, 0.32, 0.76]) {
    mesh(tip, v(x, 0.32 - x * 0.068, 0.28), gold).rotation.z = -Math.PI / 2;
    mesh(ring, v(x, -0.4, 0.28), ice);
  }
  link(v(0.9, 0.49, 0.31), v(0.9, -0.59, 0.31), gold, 0.018);
  link(v(0.9, -0.4, 0.21), v(1.11, -0.09, 0.21), ice, 0.034);
  const handles = [v(-0.8, -0.72, 0.24), v(0.8, -0.72, 0.24)];
  const knobs = handles.map((p) => dot(p, 0.08, gold));
  return (e) => {
    const view = e.cut.view(),
      [upper, lower] = view.outlets;
    surface.scale.y = 0.024 + 0.011 * upper.rate;
    for (const s of segments) s.scale.y = 0.024 + 0.011 * lower.rate;
    knobs.forEach((m, i) => m.scale.setScalar(i === e.handle ? 0.104 : 0.067));
    return {
      handles,
      labels: [
        ["▲ Bach " + upper.rate + " L/s", v(0.45, 0.37, 0.27)],
        ["○ Spalt " + lower.rate + " L/s", v(0.48, -0.29, 0.27)],
      ],
    };
  };
}
function circulation(group) {
  const { link, dot, slab } = tools(group);
  const sites = {
    cloud: v(0.02, 0.58, 0),
    rain: v(-0.69, 0.29, 0.12),
    surface: v(-0.3, -0.03, 0.15),
    ground: v(-0.55, -0.49, 0.18),
    lake: v(0.45, -0.28, 0.19),
    vapour: v(0.85, 0.25, 0.14),
  };
  slab(v(-0.28, -0.38, -0.16), 1.41, 0.63, 0.24, 0x81624e);
  slab(v(0.59, -0.34, -0.16), 0.75, 0.22, 0.33, 0x277da3);
  for (const [a, b] of [
    ["cloud", "rain"],
    ["rain", "surface"],
    ["rain", "ground"],
    ["ground", "lake"],
    ["surface", "lake"],
    ["lake", "vapour"],
    ["vapour", "cloud"],
  ])
    link(sites[a], sites[b], ice, 0.016);
  const water = Object.entries(sites).map(([id, p]) => [id, dot(p, 0.1, aqua)]);
  const next = v(0.74, -0.64, 0.17);
  dot(next, 0.083, gold);
  const names = {
    cloud: "Wolke",
    rain: "Regen",
    surface: "Bach",
    ground: "Grundwasser",
    lake: "See",
    vapour: "Dampf",
  };
  return (e) => {
    const stores = cycle(e.stage, e.infiltration);
    const labels = [];
    for (const [id, m] of water) {
      const litres = stores[id];
      m.visible = litres > 0;
      m.scale.setScalar(0.17 * Math.cbrt(litres / 100));
      if (litres) labels.push([names[id] + " " + litres + " L", sites[id]]);
    }
    return { handles: [next], labels };
  };
}
function pores(group) {
  const { dot, slab, link } = tools(group);
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 3; j++)
      dot(v((i - 3.5) * 0.165 + (j % 2) * 0.048, j * 0.165 - 0.22, 0), 0.076, 0xbb926d);
  const input = slab(v(-0.86, 0, 0), 0.23, 1, 0.22, aqua);
  slab(v(0.86, -0.1, 0), 0.23, 0.52, 0.22, aqua);
  const flow = link(v(-0.83, -0.04, 0.15), v(0.83, -0.04, 0.15), ice, 0.03);
  const knob = dot(v(-0.86, 0, 0.1), 0.084, gold);
  return (e) => {
    input.scale.y = 0.52 + e.drop * 0.25;
    input.position.y = -0.1 + e.drop * 0.125;
    knob.position.y = 0.16 + e.drop * 0.25;
    flow.visible = e.drop > 0;
    flow.scale.y = 0.014 + 0.05 * Math.sqrt(darcy(e).litres);
    return {
      handles: [knob.position.clone()],
      labels: [
        ["Δh " + e.drop.toLocaleString("de-DE") + " m", knob.position],
        ["L " + e.length + " m", v(0.24, -0.5, 0.1)],
      ],
    };
  };
}
export function instruments(scene, e) {
  if (e.index !== index) return parent(scene, e);
  const group = new T.Group();
  group.name = station.id;
  mountSection(group, station);
  scene.add(group);
  const world = (p) => p.clone().add(group.position);
  let rig, update, page, revision, state;
  return {
    center: group.position.clone(),
    eye: world(v(0, 0.14, 3.38)),
    angle: 44,
    update(current) {
      if (revision === current.revision && page === current.page) return state;
      if (page !== current.page) {
        if (rig) discard(rig);
        rig = new T.Group();
        page = current.page;
        rig.name = "G03-" + page;
        group.add(rig);
        update = { map: relief, cut: section, cycle: circulation, darcy: pores }[page](rig, current.map);
      }
      const { handles, labels } = update(current);
      revision = current.revision;
      state = {
        anchor: world(handles[page === "map" ? current.cursor : current.handle]),
        handles: handles.map(world),
        tags: labels.map(([text, p], i) => ({ text, p: world(p), color: i ? "aqua" : "sun" })),
      };
      return state;
    },
    dispose: () => discard(group),
  };
}
