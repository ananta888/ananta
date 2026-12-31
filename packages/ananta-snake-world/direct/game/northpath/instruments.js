import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  SphereGeometry,
  Vector3,
} from "three";
import { discard } from "../foothold-host/instruments.js";
import { results, specimen } from "./catalog.js";
import { fmt } from "../learn/readings.js";
import { Raycaster } from "three";

const gold = 0xffc653,
  aqua = 0x5cf4ee,
  ink = 0x13343b,
  ivory = 0xfff0c1;
const v = (...args) => new Vector3(...args);
const tag = (text, p, color = "sun") => ({ text, p, color });
function kit(group) {
  const cube = new BoxGeometry(),
    materials = new Map();
  function material(color, opacity = 1) {
    const id = color + "/" + opacity;
    if (!materials.has(id))
      materials.set(
        id,
        new MeshBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: opacity === 1 }),
      );
    return materials.get(id);
  }
  function shape(parent, position, size, color, opacity = 1, geometry = cube) {
    const mesh = new Mesh(geometry, material(color, opacity));
    mesh.position.copy(position);
    mesh.scale.set(...size);
    parent.add(mesh);
    return mesh;
  }
  function batch(parent, color, max, round = false) {
    const mesh = new InstancedMesh(round ? new SphereGeometry(0.5, 6, 4) : cube, material(color), max);
    mesh.frustumCulled = false;
    parent.add(mesh);
    mesh.count = 0;
    const point = new Object3D();
    return {
      reset() {
        mesh.count = 0;
        mesh.instanceMatrix.needsUpdate = true;
      },
      add(x, y, z, s, h = s) {
        point.position.set(x, y, z);
        point.scale.set(s, h, s);
        point.updateMatrix();
        mesh.setMatrixAt(mesh.count++, point.matrix);
      },
    };
  }
  return { shape, batch };
}
function waterfall(g, scene) {
  const { shape, batch } = kit(g);
  // The axis is surveyed against the indexed lip in learn-sites/north.test.js.
  const pool = scene.getObjectByName("Bachnetz");
  const [hit] = new Raycaster(v(10, 9, -24.95), v(0, -1, 0), 0, 10).intersectObject(pool, false);
  if (!hit) throw Error("Kein Messpegel");
  const base = hit.point;
  g.position.copy(base);
  const ticks = batch(g, ivory, 21);
  ticks.reset();
  for (let i = 0; i <= 20; i++) ticks.add(-0.29, i * 0.25, 0, i % 4 ? 0.05 : 0.115, 0.018);
  shape(g, v(-0.36, 2.5, 0), [0.04, 5, 0.04], gold);
  shape(g, v(0, 0, 0), [1.04, 0.05, 0.22], ivory);
  const ledge = shape(g, v(0, 0, 0), [0.83, 0.08, 0.23], gold);
  const drop = shape(g, v(0, 0, 0), [0.23, 0.32, 0.23], aqua, 1, new SphereGeometry(0.5, 16, 10));
  const trail = shape(g, v(0, 0, 0), [0.045, 1, 0.045], aqua);
  const previous = shape(g, v(0.34, 0, 0), [0.04, 1, 0.04], gold, 0.68);
  return {
    eye: v(7.5, 3.8, -19),
    center: v(10, 2.96, -24.95),
    angle: 55,
    update(e) {
      const r = results(e);
      ledge.position.y = e.height;
      drop.position.set(0, e.height - r.s, 0.14);
      trail.position.y = e.height - r.s / 2;
      trail.scale.y = Math.max(0.001, r.s);
      previous.visible = !!e.previous;
      if (e.previous) {
        previous.scale.y = e.previous.height;
        previous.position.y = e.previous.height / 2;
      }
      const handle = base.clone().add(v(0, e.height, 0));
      return {
        anchor: base.clone().add(v(-0.3, 2.5, 0)),
        handles: [handle],
        tags: [
          tag(fmt(e.height) + " m", handle),
          tag(fmt(r.v) + " m/s", base.clone().add(drop.position), "aqua"),
        ],
      };
    },
  };
}
function trays(g) {
  const { shape, batch } = kit(g);
  const bowls = [-12.55, -11.45].map((x, i) => {
    const group = new Group();
    g.add(group);
    group.position.set(x, i ? 0.676 : 0.665, -22);
    shape(group, v(0, 0.085, 0), [1, 0.16, 1.05], ink);
    shape(group, v(0, 0.18, 0), [0.91, 0.042, 0.96], i ? 0x935344 : 0xd9a45b);
    for (const side of [-1, 1]) shape(group, v(side * 0.48, 0.18, 0), [0.045, 0.09, 1], ivory);
    const line = shape(group, v(0, 0.23, 0.49), [0.9, 0.055, 0.04], gold);
    const yes = batch(group, aqua, 100, true),
      no = batch(group, gold, 100),
      drops = batch(group, ivory, 10, true);
    const glass = shape(group, v(0, 0.3, -0.48), [0.72, 1, 0.12], aqua, 0.74);
    return { line, yes, no, drops, glass, handle: group.position.clone().add(v(0, 0.28, 0)) };
  });
  let revision = -1;
  return {
    eye: v(-12, 3.18, -19.9),
    center: v(-12, 1, -22),
    angle: 48,
    update(e) {
      const rows = results(e);
      if (revision !== e.revision) {
        revision = e.revision;
        bowls.forEach(({ yes, no, drops, line, glass }, i) => {
          line.visible = e.bowl === i;
          yes.reset();
          no.reset();
          drops.reset();
          const r = rows[i],
            p = (i ? e.other : e.p) / 100;
          const size = e.n === 10 ? 0.119 : 0.063,
            cols = e.n === 10 ? 5 : 10;
          const stride = e.n === 1000 ? 10 : 1;
          for (let j = 0; j < e.k; j += stride) {
            const k = j / stride,
              x = 0.81 * ((k % cols) / (cols - 1) - 0.5),
              z = e.n === 10 ? (k < 5 ? -0.14 : 0.14) : 0.72 * (Math.floor(k / 10) / 9 - 0.5);
            let hits = 0;
            for (let t = j; t < Math.min(j + stride, e.k); t++) if (e.draws[t] < p) hits++;
            if (hits) yes.add(x, 0.24, z, size, 0.05 + (0.08 * hits) / stride);
            if (hits < Math.min(stride, e.k - j)) no.add(x, 0.25, z + 0.027, size * 0.52, 0.06);
          }
          if (e.playing)
            for (let k = 0; k < 10; k++)
              drops.add(
                ((k % 5) - 2) * 0.16,
                0.33 + ((e.k + k * 3) % 11) * 0.057,
                k < 5 ? -0.15 : 0.15,
                0.04,
                0.11,
              );
          glass.scale.y = Math.max(0.002, (0.56 * r.hits) / e.n);
          glass.position.y = 0.2 + glass.scale.y / 2;
        });
      }
      return {
        anchor: v(-12, 1.25, -22),
        handles: bowls.map((b) => b.handle),
        tags: bowls.map((b, i) =>
          tag(
            (i ? "Dicht " : "Sand ") + rows[i].hits,
            b.handle.clone().add(v(0, 0.39, -0.4)),
            i ? "aqua" : "sun",
          ),
        ),
      };
    },
  };
}
function quarry(g) {
  const { shape, batch } = kit(g);
  // Anchor slightly in front of the two first-hit rock patches, with a folded mica cover.
  const panels = [v(-25.161, 1.9, -24.683), v(-24.102, 1.9, -19.304)].map((hit, i) => {
    const plane = new Group();
    g.add(plane);
    plane.position.copy(hit).lerp(v(-19.2, 1.9, -22), 0.19);
    plane.lookAt(-19.2, 1.9, -22);
    shape(plane, v(0, 0, 0), [1.65, 1.48, 0.06], ink, 0.88);
    const hinge = new Group();
    plane.add(hinge);
    hinge.position.set(-0.81, 0, 0.08);
    shape(hinge, v(0.81, 0, 0), [1.62, 1.45, 0.055], 0xb8a5da, 0.44);
    for (let j = -2; j <= 2; j++) {
      const vein = shape(hinge, v(0.81, j * 0.24, 0.041), [1.54, 0.034, 0.02], i ? gold : aqua, 0.7);
      vein.rotation.z = 0.115 * Math.sin(j + 1);
    }
    const ore = batch(plane, gold, 1000),
      blank = batch(plane, aqua, 1000);
    const pin = shape(plane, v(0, -0.87, 0.14), [0.18, 0.18, 0.18], gold, 1, new SphereGeometry(0.5, 12, 8));
    const outline = shape(plane, v(0, 0, 0.09), [0.08, 0.08, 0.033], ivory);
    return { hinge, ore, blank, pin, outline, handle: plane.localToWorld(pin.position.clone()) };
  });
  let revision = -1;
  return {
    eye: v(-19.2, 1.9, -22),
    center: v(-23.6, 1.9, -22),
    angle: 65,
    update(e) {
      const r = results(e);
      if (revision !== e.revision) {
        revision = e.revision;
        panels.forEach(({ hinge, ore, blank, pin, outline }, i) => {
          const active = e.zone === i;
          const sample = specimen(e);
          outline.visible = active && sample.open;
          if (outline.visible)
            outline.position.set(
              ((sample.rank % 40) - 19.5) * 0.037,
              0.6 - Math.floor(sample.rank / 40) * 0.05,
              0.09,
            );
          hinge.rotation.y = active && e.tests.length ? -1.27 : 0;
          pin.scale.setScalar(active ? 0.27 : 0.16);
          ore.reset();
          blank.reset();
          const a = active ? r.ore : i ? 300 : 100,
            n = active ? r.total : 1000;
          for (let j = 0; j < n; j++)
            (j < a ? ore : blank).add(
              ((j % 40) - 19.5) * 0.037,
              0.6 - Math.floor(j / 40) * 0.05,
              0.05,
              0.029,
              0.035,
            );
        });
      }
      return {
        anchor: panels[e.zone].handle,
        handles: panels.map((p) => p.handle),
        tags: panels.map((p, i) =>
          tag(i ? "B · 30 %" : "A · 10 %", p.handle.clone().add(v(0, 1.72, 0)), i ? "aqua" : "sun"),
        ),
      };
    },
  };
}
export function instruments(scene, e) {
  const group = new Group();
  group.name = "W0" + (e.index + 1);
  scene.add(group);
  try {
    return { ...[waterfall, trays, quarry][e.index - 3](group, scene), dispose: () => discard(group) };
  } catch (error) {
    discard(group);
    throw error;
  }
}
