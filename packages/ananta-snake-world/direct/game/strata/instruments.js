import * as T from "three";
import { discard } from "../foothold-host/instruments.js";
import { instruments as shared } from "../northpath/instruments.js";
import { stations, band, samples } from "./catalog.js";
import { rotation, section } from "./models.js";
import { fmt } from "../learn/readings.js";
const v = (...a) => new T.Vector3(...a);
const aqua = 0x5deee4,
  gold = 0xffce68,
  white = 0xfffae7;
function kit(root) {
  const paints = new Map(),
    sphere = new T.SphereGeometry(1, 12, 8),
    rod = new T.CylinderGeometry(1, 1, 1, 8);
  function mesh(geometry, color, lit = false) {
    const key = color + "/" + lit;
    if (!paints.has(key)) {
      const Paint = lit ? T.MeshStandardMaterial : T.MeshBasicMaterial;
      paints.set(key, new Paint({ color, side: T.DoubleSide }));
    }
    const part = new T.Mesh(geometry, paints.get(key));
    root.add(part);
    return part;
  }
  function dot(p, r, color) {
    const marker = mesh(sphere, color);
    marker.scale.setScalar(r);
    marker.position.copy(p);
    return marker;
  }
  function segment(color, r) {
    const part = mesh(rod, color);
    return (a, b) => {
      const d = b.clone().sub(a);
      part.visible = d.length() > 1e-5;
      part.position.copy(a).lerp(b, 0.5);
      part.scale.set(r, d.length(), r);
      if (part.visible) part.quaternion.setFromUnitVectors(v(0, 1, 0), d.normalize());
    };
  }
  // Closed cross-sections along a path. Edges and index remain fixed on edits.
  function strip(name, color, n) {
    const geometry = new T.BufferGeometry(),
      pos = new T.BufferAttribute(new Float32Array((n + 1) * 12), 3);
    const indices = [0, 1, 2, 0, 2, 3];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 4; j++) {
        const a = i * 4 + j,
          b = i * 4 + ((j + 1) % 4);
        indices.push(a, a + 4, b, b, a + 4, b + 4);
      }
    const k = n * 4;
    indices.push(k, k + 2, k + 1, k, k + 3, k + 2);
    geometry.setIndex(indices);
    geometry.setAttribute("position", pos);
    const item = mesh(geometry, color, true);
    item.name = name;
    return (row, visible = true) => {
      item.visible = visible;
      if (!visible) return;
      for (let i = 0; i <= n; i++) row(i / n).forEach((p, j) => pos.setXYZ(i * 4 + j, ...p));
      pos.needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
    };
  }
  function grains() {
    const pebbles = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 0),
      new T.MeshStandardMaterial({ roughness: 1 }),
      160,
    );
    root.add(pebbles);
    const stamp = new T.Object3D();
    pebbles.frustumCulled = false;
    // Keep individual grain coordinates fixed while the strata deform.
    return (mode) => {
      let slot = 0;
      for (const sign of [-1, 1])
        for (const layer of [0, 1])
          for (let i = 0; i < (layer ? 56 : 24); i++) {
            const x = sign * (0.234 + (0.73 * ((i * 23) % 59)) / 58);
            const rock = section(mode, x)[layer];
            const radius = layer ? 0.009 : 0.029;
            stamp.position.set(
              x,
              rock.base - 0.72 + rock.thickness * (0.13 + (0.74 * ((17 * i) % 29)) / 28),
              0.24 + 0.04 * Math.sin(13 * x),
            );
            stamp.scale.set(radius * 1.25, radius * 0.78, radius * 0.7);
            stamp.rotation.z = 0.38 * Math.sin(17 * i);
            stamp.updateMatrix();
            pebbles.setMatrixAt(slot, stamp.matrix);
            pebbles.setColorAt(slot++, new T.Color(i % 3 === 0 ? 0x5c4235 : 0xffe6ac));
          }
      pebbles.instanceMatrix.needsUpdate = true;
      pebbles.instanceColor.needsUpdate = true;
    };
  }
  return { mesh, dot, segment, strip, grains };
}
function dial({ mesh, dot, segment }) {
  mesh(new T.TorusGeometry(0.8, 0.019, 6, 64), white);
  segment(white, 0.008)(v(-1, 0, 0), v(1, 0, 0));
  segment(white, 0.008)(v(0, -1, 0), v(0, 1, 0));
  const arrow = segment(gold, 0.024),
    tangent = segment(aqua, 0.018),
    xLine = segment(gold, 0.009),
    yLine = segment(aqua, 0.009);
  const head = dot(v(), 0.087, gold),
    tip = dot(v(), 0.047, aqua);
  const arc = Array.from({ length: 24 }, () => segment(0xff9d42, 0.012));
  const at = (t) => v(Math.cos(t) * 0.32, Math.sin(t) * 0.32, 0.04);
  return (e) => {
    const { x, y, t, dx, dy } = rotation(e.degrees, e.speed);
    const p = v(x * 0.8, y * 0.8, 0.065);
    head.position.copy(p);
    arrow(v(0, 0, 0.065), p);
    tip.visible = e.speed !== 0;
    tip.position.copy(p).add(v(0.28 * dx, 0.28 * dy, 0));
    tangent(p, tip.position);
    xLine(p, v(p.x, 0, 0.06));
    yLine(p, v(0, p.y, 0.06));
    arc.forEach((draw, i) => draw(at((t * i) / 24), at((t * (i + 1)) / 24)));
    return {
      handles: [p],
      labels: [
        ["1", v(1, 0, 0)],
        ["i", v(0, 1, 0)],
        ["−1", v(-1, 0, 0)],
        ["−i", v(0, -1, 0)],
      ],
    };
  };
}
function outcrops({ strip, dot, segment, grains }) {
  const deposit = grains();
  let lastMode;
  const faces = [-1, 1].map((sign, i) => ({
    sign,
    marker: dot(v(), 0.075, i ? aqua : gold),
    bands: [0x98603c, 0xe7bd75, 0x748884, 0xeee3d1].map((c, k) => strip("Schicht-" + i + "-" + k, c, 24)),
  }));
  const link = segment(gold, 0.011);
  return (e) => {
    const handles = [],
      labels = [];
    const reshape = lastMode !== e.mode;
    if (reshape) {
      deposit(e.mode);
      lastMode = e.mode;
    }
    faces.forEach(({ sign, marker, bands }, i) => {
      if (reshape)
        bands.forEach((draw, k) =>
          draw(
            (u) => {
              const x = sign * (0.2 + 0.8 * u);
              const { base, top } = section(e.mode, x)[k];
              const a = base - 0.72,
                b = top - 0.72,
                front = 0.24 + 0.04 * Math.sin(13 * x);
              return [
                [x, a, -0.24],
                [x, a, front],
                [x, b, front],
                [x, b, -0.24],
              ];
            },
            !(e.mode === 3 && k === 2 && sign > 0),
          ),
        );
      const s = band(e, i);
      const p = v(sign * 0.6, (s.base + s.top) / 2 - 0.72, 0.32);
      marker.position.copy(p);
      handles.push(p);
      labels.push([(i ? "B · " : "A · ") + s.name, p]);
    });
    if (e.bands[0] === e.bands[1]) link(...handles);
    else link(v(), v());
    return { handles, labels };
  };
}
function bends({ strip, dot }) {
  const trays = [-0.82, 0, 0.82].map((x, i) => ({
    x,
    marker: dot(v(x, 0.05, 0.4), 0.065, white),
    outer: strip("Außenbank-" + i, [0xe4ae63, 0x998e86, 0x75b440][i], 18),
    water: strip("Gerinne-" + i, 0x31a8b8, 18),
    inner: strip("Innenbank-" + i, 0xe1bb79, 18),
  }));
  return (e) => {
    const handles = [],
      labels = [];
    samples(e).forEach((s, i) => {
      const { x, marker, outer, inner, water } = trays[i];
      function row(u, kind) {
        const a = Math.sin(u * Math.PI),
          flow = x - 0.12 * a + 0.055;
        const left = flow - 0.075 - (a * 0.085 * s.loss) / 100,
          right = flow + 0.075 - (a * 0.06 * s.deposit) / 100;
        const [lo, hi, h] =
          kind === 0
            ? [x - 0.36, left, 0.23 - (0.22 * a * s.loss) / 100]
            : kind === 1
              ? [left, right, 0.025]
              : [right, x + 0.36, 0.1 + (0.22 * a * s.deposit) / 100];
        const z = 1.48 * (u - 0.5),
          y = (0.15 * (0.5 - u) * e.slope) / 20;
        return [
          [lo, -0.19, z],
          [hi, -0.19, z],
          [hi, h + y, z],
          [lo, h + y, z],
        ];
      }
      outer((u) => row(u, 0));
      water((u) => row(u, 1));
      inner((u) => row(u, 2));
      marker.scale.setScalar(i === e.handle ? 0.084 : 0.052);
      marker.position.set(x, 0.32, 0.54);
      handles.push(marker.position.clone());
      labels.push([s.name + " −" + fmt(s.loss, 1) + " kg", v(x, 0.35, -0.65)]);
    });
    return { handles, labels };
  };
}
export function instruments(scene, e) {
  if (e.index < 6) return shared(scene, e);
  const group = new T.Group(),
    s = stations[e.index];
  group.name = s.id;
  const height = [1.93, 1.52, 1.06][e.index - 6];
  group.position.set(s.x, s.y + height, s.z - (e.index === 6 ? 0.42 : 1.55));
  scene.add(group);
  const world = (p) => p.clone().add(group.position);
  let state, key;
  try {
    const build = [dial, outcrops, bends][e.index - 6](kit(group));
    return {
      center: group.position.clone(),
      eye: world(e.index === 8 ? v(0, 2.52, 1.95) : v(0, 0.26, 2.85)),
      angle: e.index === 8 ? 53 : 49,
      update(current) {
        if (key !== current.revision) {
          const { handles, labels } = build(current);
          const points = handles.map(world);
          state = {
            anchor: points[current.handle],
            handles: points,
            tags: labels.map(([text, p], i) => ({ text, p: world(p), color: i % 2 ? "aqua" : "sun" })),
          };
          key = current.revision;
        }
        return state;
      },
      dispose: () => discard(group),
    };
  } catch (error) {
    discard(group);
    throw error;
  }
}
