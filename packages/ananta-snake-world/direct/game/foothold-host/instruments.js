import * as T from "three";
import { area, channel } from "../learn/models.js";
import { stations, rates } from "../foothold/stations.js";
const gold = 0xffc15c,
  pale = 0xfff3c2,
  blue = 0x16e9d1,
  ink = 0x103538,
  copper = 0xac6126;
export function discard(root) {
  root.removeFromParent();
  const all = new Set();
  root.traverse((o) => {
    if (o.geometry) all.add(o.geometry);
    if (o.material) all.add(o.material);
    if (o.isInstancedMesh) all.add(o);
  });
  for (const item of all) item.dispose();
}
function tools(root) {
  const materials = new Map(),
    box = new T.BoxGeometry(),
    rod = new T.CylinderGeometry(0.5, 0.5, 1, 16),
    gem = new T.OctahedronGeometry(0.5);
  function shape(geo, color, x, y, z, w, h, d, alpha = 1) {
    const key = color + "/" + alpha;
    if (!materials.has(key))
      materials.set(
        key,
        alpha < 1
          ? new T.MeshBasicMaterial({
              color,
              transparent: true,
              opacity: alpha,
              depthWrite: false,
              side: T.DoubleSide,
            })
          : new T.MeshStandardMaterial({
              color,
              roughness: 0.43,
              metalness: color === gold ? 0.42 : 0.1,
              emissive: color,
              emissiveIntensity: color === blue || color === pale ? 0.78 : 0.19,
            }),
      );
    const m = new T.Mesh(geo, materials.get(key));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    root.add(m);
    return m;
  }
  return {
    bar: (...args) => shape(box, ...args),
    post: (...args) => shape(rod, ...args),
    jewel: (...args) => shape(gem, ...args),
    line(color, a, b, r = 0.018) {
      const length = a.distanceTo(b),
        m = shape(rod, color, ...a.clone().lerp(b, 0.5).toArray(), r, Math.max(length, 0.0001), r);
      if (length > 0) m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      return m;
    },
  };
}
export function beacons(scene) {
  const group = new T.Group();
  group.name = "Messorte";
  scene.add(group);
  const { jewel, post } = tools(group);
  for (const p of stations) {
    post(ink, p.x, p.y + 0.25, p.z, 0.042, 0.7, 0.042);
    jewel(gold, p.x, p.y + 0.69, p.z, 0.26, 0.4, 0.26);
    jewel(blue, p.x, p.y + 0.96, p.z, 0.12, 0.17, 0.12);
  }
  return group;
}
function dots(root, n, color, size) {
  const instances = new T.InstancedMesh(
    new T.SphereGeometry(size, 7, 5),
    new T.MeshBasicMaterial({ color }),
    n,
  );
  instances.frustumCulled = false;
  root.add(instances);
  const matrix = new T.Matrix4();
  return (count, pos) => {
    instances.count = count;
    for (let k = 0; k < count; k++) instances.setMatrixAt(k, matrix.makeTranslation(...pos(k)));
    instances.instanceMatrix.needsUpdate = true;
  };
}
function pipe(g) {
  const { bar, post, jewel } = tools(g);
  bar(ink, 0, -0.095, 0, 3.8, 0.18, 0.91);
  bar(gold, 0, -0.015, 0.45, 3.77, 0.035, 0.035);
  for (const x of [-1.52, 1.52]) {
    post(copper, x, -0.36, 0, 0.13, 0.69, 0.13);
    bar(gold, x, 0.26, 0, 0.11, 0.52, 0.52);
  }
  const parts = [-1, 1].map((s, i) => {
    const x = s * 0.86;
    const tube = bar(0x169fbf, x, 0.31, 0, 1.69, 0.36, 0.38, 0.72);
    const rail = bar(gold, x, 0.52, 0.205, 1.7, 0.038, 0.045);
    const fluid = post(blue, x, 0.8, -0.15, 0.095, 1, 0.095);
    post(0xc3fff3, x, 1.06, -0.15, 0.15, 1.52, 0.15, 0.19);
    post(ink, x - 0.15, 1.08, -0.2, 0.036, 1.6, 0.036);
    for (let j = 0; j <= 6; j++)
      bar(pale, x - 0.12, 0.53 + j * 0.19, -0.17, j % 2 ? 0.07 : 0.14, 0.015, 0.025);
    const cap = post(gold, x, 1.36, -0.15, 0.16, 0.046, 0.16);
    const arrow = bar(pale, x, 0.32, 0.227, 0.6, 0.035, 0.04);
    const tip = jewel(pale, x, 0.32, 0.227, 0.17, 0.14, 0.12);
    return { tube, rail, fluid, cap, arrow, tip, x };
  });
  const gate = bar(gold, 1.3, 0.7, 0.34, 0.31, 0.16, 0.15);
  bar(copper, 1.3, 0.66, 0.29, 0.05, 0.86, 0.05);
  const flow = dots(g, 56, 0xf6ffdb, 0.033);
  let travelled = 0,
    last;
  return {
    handle: gate,
    update(e, time) {
      const r = channel(e.pipe);
      const dt = Math.max(0, Math.min(0.2, time - (last ?? time)));
      last = time;
      travelled += dt * e.pipe.q;
      for (const [i, p] of parts.entries()) {
        const area = i ? e.pipe.b : e.pipe.a,
          head = i ? r.head2 : r.head1,
          speed = i ? r.v : r.u;
        p.tube.scale.y = area * 16;
        p.rail.position.y = 0.31 + area * 8;
        p.fluid.scale.y = head * 0.86;
        p.fluid.position.y = 0.49 + head * 0.43;
        p.cap.position.y = 0.49 + head * 0.86;
        p.arrow.visible = p.tip.visible = speed > 0;
        p.arrow.scale.x = 0.32 * speed;
        p.tip.position.x = p.x + p.arrow.scale.x / 2 + 0.065;
      }
      gate.position.y = 0.48 + e.pipe.b * 15;
      const { a, b } = e.pipe,
        capacity = 1.69 * (a + b);
      flow(56, (k) => {
        const v = (travelled + (k / 56) * capacity) % capacity,
          left = v < 1.69 * a;
        return [
          left ? v / a - 1.69 : (v - 1.69 * a) / b,
          0.31 + (((k * 17) % 19) / 19 - 0.5) * 12 * (left ? a : b),
          0.206,
        ];
      });
    },
  };
}
function tank(g) {
  const { bar, post, jewel } = tools(g);
  bar(ink, 0, -0.08, 0, 3.9, 0.16, 1.62);
  for (const x of [-1.35, 1.35]) {
    post(copper, x, -0.37, 0, 0.14, 0.64, 0.14);
    bar(gold, x, 0.72, 0.68, 0.055, 1.47, 0.05);
    bar(ink, x, 0.74, -0.68, 0.09, 1.51, 0.1);
  }
  bar(0xc1f9ff, 0, 0.72, 0, 2.7, 1.45, 1.35, 0.105);
  const water = bar(0x0dcacc, 0, 0.35, 0, 2.6, 0.7, 1.28, 0.77);
  water.geometry = water.geometry.clone();
  const corners = water.geometry.attributes.position;
  const original = corners.array.slice();
  const line = bar(pale, 0, 0.74, 0.675, 2.7, 0.026, 0.03);
  for (let j = 0; j <= 10; j++) bar(pale, -1.2, 0.04 + 0.14 * j, 0.71, j % 5 ? 0.07 : 0.17, 0.015, 0.025);
  const buoy = jewel(gold, 0.28, 0.7, 0.33, 0.2, 0.26, 0.2);
  const handles = [-1, 1].map((s) => {
    const x = s * 1.6,
      h = s < 0 ? 1.64 : 0.28;
    bar(copper, x, h, 0, 0.77, 0.13, 0.14);
    post(ink, x, h / 2, 0, 0.15, h, 0.15);
    post(gold, x, h + 0.13, 0, 0.044, 0.27, 0.044);
    return bar(gold, x, h + 0.27, 0, 0.41, 0.068, 0.12);
  });
  const entry = bar(blue, -1.23, 1.2, 0, 0.08, 0.75, 0.08);
  const exit = bar(blue, 1.79, 0.16, 0, 0.1, 0.31, 0.1);
  const overflow = bar(pale, 1.44, 0.76, 0.55, 0.13, 1.42, 0.12);
  const rain = dots(g, 32, 0xc3f9ff, 0.029),
    vapor = dots(g, 18, pale, 0.023);
  const side = [-1, 1].map((s) => bar(gold, s * 1.0833, 0.74, 0.701, 0.025, 1.42, 0.02));
  return {
    handle: handles[1],
    update(e, time) {
      const { h, wide } = e.lake,
        { input, output, rain: P, evap: E } = rates(e);
      const y = 0.04 + 0.7 * h;
      water.scale.y = Math.max(0.001, y - 0.04);
      water.position.y = (y + 0.04) / 2;
      // Fixed depth. Horizontal sections match A(h), including the smaller base.
      const width = (height) => (wide ? (2.6 * area(height, true)) / 240 : 2.6);
      for (let i = 0; i < corners.count; i++)
        corners.setX(i, (original[3 * i] * width(corners.getY(i) > 0 ? h : 0)) / 2.6);
      corners.needsUpdate = true;
      line.position.y = y;
      line.scale.x = width(h);
      buoy.position.y = y + 0.075;
      for (const [i, bar] of side.entries()) {
        bar.visible = wide;
        bar.rotation.z = i ? -0.3002 : 0.3002;
      }
      handles[0].rotation.y = input * 0.6;
      handles[1].rotation.y = output * 0.6;
      entry.visible = input > 0;
      entry.scale.x = entry.scale.z = 0.085 * Math.sqrt(input);
      entry.scale.y = 1.62 - y;
      entry.position.y = (1.62 + y) / 2;
      exit.visible = output > 0 && h > 0;
      exit.scale.x = exit.scale.z = 0.085 * Math.sqrt(output);
      overflow.visible = h >= 2 && input + ((P - E) * area(h, wide)) / 3600000 > output;
      const drop = (k) => (((Math.sin((k + 1) * 124.46) * 8143.29) % 1) + 1) % 1;
      rain(Math.ceil((P * 32) / 180), (k) => [
        (drop(k) - 0.5) * 2.18,
        y + ((0.5 + ((drop(k + 3) - time * 1.3) % 1) + 1) % 1) * 1.36 + 0.07,
        drop(k * 3) - 0.5,
      ]);
      vapor(h > 0 ? Math.ceil(E) : 0, (k) => [
        (drop(k + 2) - 0.5) * 2.1,
        y + 0.14 + ((drop(k) + time * 0.35) % 1) * 0.52,
        0.56,
      ]);
    },
  };
}
export function markers(g, rows, e) {
  const { bar, post, jewel, line } = tools(g);
  const xyz = (p, h) => new T.Vector3(p.x, h, p.z);
  for (let i = 8; i < rows.length; i += 9) {
    const p = rows[i],
      q = rows[i + 1],
      dir = Math.atan2(q.x - p.x, q.z - p.z) + (e.reverse ? Math.PI : 0);
    for (const sign of [-1, 1]) {
      const m = bar(
        pale,
        p.x + Math.sin(dir + sign * 2.52) * 0.13,
        p.wet + 0.085,
        p.z + Math.cos(dir + sign * 2.52) * 0.13,
        0.052,
        0.04,
        0.32,
      );
      m.rotation.y = dir + sign * 2.52;
    }
  }
  for (const i of new Set([...e.marks, e.cursor])) {
    const p = rows[i],
      color = i === e.cursor ? gold : blue;
    post(ink, p.x, p.wet + 0.54, p.z, 0.095, 1.2, 0.095);
    post(color, p.x, p.wet + 0.58, p.z, 0.105, 0.7, 0.105);
    jewel(color, p.x, p.wet + 1.23, p.z, 0.42, 0.51, 0.42);
  }
  const ids = e.marks.toSorted((a, b) => a - b);
  if (ids.length > 1) {
    const path = rows.slice(ids[0], ids.at(-1) + 1);
    if (e.reverse) path.reverse();
    const a = path[0],
      b = path.at(-1),
      start = a[e.field] + 1.65,
      end = b[e.field] + 1.65;
    // Both traces follow actual plan-view chainage, not the chord across a bend.
    function trace(color, height) {
      const geo = new T.BufferGeometry().setFromPoints(path.map((p) => xyz(p, height(p))));
      g.add(new T.Line(geo, new T.LineBasicMaterial({ color })));
    }
    trace(pale, () => start);
    trace(blue, (p) => start + ((end - start) * (p.s - a.s)) / (b.s - a.s));
    line(gold, xyz(b, start), xyz(b, end), 0.064);
  }
}
export function instrument(scene, index) {
  const g = new T.Group(),
    s = stations[index];
  g.name = s.id;
  scene.add(g);
  if (index === 0) return { g };
  const heading = index === 1 ? 0.548 : 0.74;
  g.rotation.y = heading;
  g.position.set(s.x, s.y + 0.68, s.z);
  if (index === 1) g.translateZ(-0.32);
  else g.translateZ(-0.74);
  const rig = index === 1 ? pipe(g) : tank(g);
  return { g, ...rig };
}
