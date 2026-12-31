import * as T from "three";
const tau = 2 * Math.PI;
const sides = 36,
  steps = 12,
  join = 5;
const wrap = (t) => t - tau * Math.floor(t / tau);

// Trace only the open throat boundary. Eye and crown openings are separate
// loops higher up the original GLB. Keep every edge, including concavities.
function boundary(skull, profile) {
  const {
    index,
    attributes: { position: p, color },
  } = skull.skin.geometry;
  const edges = new Map();
  for (let j = 0; j < index.count; j++) {
    const a = index.getX(j),
      b = index.getX(j % 3 === 2 ? j - 2 : j + 1);
    if (p.getY(a) > profile.cut + 0.022 || p.getY(b) > profile.cut + 0.022) continue;
    if (!edges.delete(b + ":" + a)) edges.set(a + ":" + b, [a, b]);
  }
  const next = new Map(edges.values());
  const loops = [];
  while (next.size) {
    let current = next.keys().next().value;
    const path = [];
    while (next.has(current)) {
      path.push(current);
      const old = current;
      current = next.get(old);
      next.delete(old);
    }
    if (path[0] === current && path.length >= 24) loops.push(path);
  }
  if (loops.length !== 1) throw Error("Keine eindeutige Halskontur bei " + profile.id);
  const ring = loops[0].map((vertex) => {
    const point = new T.Vector3()
      .fromBufferAttribute(p, vertex)
      .sub(skull.pivot)
      .multiplyScalar(profile.scale);
    return {
      vertex,
      point,
      angle: wrap(profile.angle - Math.atan2(point.z, point.x)),
      normal: new T.Vector3().fromBufferAttribute(skull.skin.geometry.attributes.normal, vertex),
      tint: new T.Color().fromBufferAttribute(color, vertex),
    };
  });
  const first = ring.reduce((a, b) => (a.angle < b.angle ? a : b));
  const start = ring.indexOf(first);
  return ring.slice(start).concat(ring.slice(0, start));
}

// A single strip joins unlike vertex counts at the GLB and tube seams.
function stitch(rim, indices, at) {
  const n = rim.length;
  let r = 0,
    k = 0;
  while (k < sides || r < n) {
    if (
      k === sides ||
      (r < n && (r + 1 < n ? rim[r + 1].angle : tau + rim[0].angle) < ((k + 1) * tau) / sides)
    ) {
      indices.push(r % n, at(1, k), (r + 1) % n);
      r++;
    } else {
      indices.push(r % n, at(1, k), at(1, k + 1));
      k++;
    }
  }
}
function palette(cross, tints, indices, at, profile) {
  for (let j = 1; j <= steps; j++) {
    const t = j / steps;
    for (let k = 0; k < sides; k++) {
      const { tint, field, to } = cross[k];
      const c = tint
        .clone()
        .lerp(field, T.MathUtils.smoothstep(t, 0, 0.81))
        .lerp(to, T.MathUtils.smoothstep(t, 0.89, 1));
      // Two slim ornamental scale rows around the natural throat.
      if (j === 4 || j === 6) c.lerp(new T.Color(profile.belly), j === 4 ? 0.53 : 0.28);
      if (j > 2 && j < steps) c.multiplyScalar(1 + 0.071 * Math.cos(j * Math.PI + k * Math.PI * 0.5));
      tints.push(...c.toArray());
      if (j > 1)
        indices.push(at(j - 1, k), at(j, k), at(j, k + 1), at(j, k + 1), at(j - 1, k + 1), at(j - 1, k));
    }
  }
}
// The first ring of the sweep is the real GLB contour. The last matches
// the skinned 36-sided body ring exactly. Intermediate cross sections bend
// from the pitched skull into the tangent of the ground-following spine.
export function throat(snake, neck, skull, body, chain, profile) {
  const rim = boundary(skull, profile),
    n = rim.length;
  const g = new T.BufferGeometry(),
    indices = [],
    tints = [];
  const pos = new T.BufferAttribute(new Float32Array((n + steps * sides) * 3), 3);
  g.setAttribute("position", pos);
  g.setAttribute("normal", pos.clone());
  const at = (j, k) => n + (j - 1) * sides + (k % sides);
  const src = body.geometry.attributes,
    offset = join * 4 * (sides + 1);
  body.geometry.setDrawRange(join * 4 * sides * 6, Infinity);
  const circle = [],
    cross = [];
  for (const a of rim) tints.push(...a.tint.toArray());
  stitch(rim, indices, at);
  for (let k = 0; k < sides; k++) {
    const a = (k * tau) / sides;
    const near = rim.reduce((best, p) => (Math.cos(a - p.angle) > Math.cos(a - best.angle) ? p : best));
    const p = new T.Vector3().fromBufferAttribute(src.position, offset + k);
    circle.push(p);
    cross.push({
      unit: new T.Vector3(Math.cos(a), Math.sin(a), 0),
      x: near.point.length() * Math.cos(a),
      y: near.point.length() * Math.sin(a),
      tint: near.tint,
      normal: near.normal,
      end: new T.Vector3().fromBufferAttribute(src.normal, offset + k),
      field: new T.Color().fromBufferAttribute(src.color, offset + k + sides + 1).multiplyScalar(0.96),
      to: new T.Color().fromBufferAttribute(src.color, offset + k).multiplyScalar(0.96),
    });
  }
  palette(cross, tints, indices, at, profile);
  g.setIndex(indices);
  g.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
  const loft = new T.Mesh(
    g,
    new T.MeshStandardMaterial({ roughness: 0.43, metalness: 0.055, vertexColors: true, side: T.DoubleSide }),
  );
  loft.name = profile.id + "-throat";
  loft.frustumCulled = false;
  loft.castShadow = true;
  snake.add(loft);
  const down = new T.Vector3(),
    forward = new T.Vector3(),
    delta = new T.Vector3(),
    q0 = new T.Quaternion(),
    q = new T.Quaternion(),
    v = new T.Vector3(),
    c = new T.Vector3();
  const align = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, -profile.angle, 0, "YXZ"));
  const store = (index, p) => pos.setXYZ(index, p.x, p.y, p.z);
  function update() {
    // artDirection applies final exposure after cast construction.
    loft.material.color.copy(skull.skin.material.color);
    for (let j = 0; j < n; j++) store(j, v.copy(rim[j].point).applyQuaternion(neck.quaternion));
    delta.subVectors(chain.points[join], chain.points[0]);
    q0.copy(neck.quaternion).multiply(align);
    const q1 = chain.frames[join];
    down
      .set(0, 0, -1)
      .applyQuaternion(q0)
      .multiplyScalar(0.82 * chain.ds * join);
    forward
      .set(0, 0, -1)
      .applyQuaternion(q1)
      .multiplyScalar(chain.ds * join);
    for (let j = 1; j <= steps; j++) {
      const t = j / steps,
        f = 1 - t,
        w = t * t * (3 - 2 * t);
      c.copy(delta)
        .multiplyScalar(w)
        .addScaledVector(down, t * f * f)
        .addScaledVector(forward, -t * t * f);
      q.copy(q0).slerp(q1, t);
      for (let k = 0; k < sides; k++) {
        const a = cross[k],
          b = circle[k];
        v.set(a.x * (1 - w) + b.x * w, a.y * (1 - w) + b.y * w, 0)
          .applyQuaternion(q)
          .add(c);
        store(at(j, k), v);
      }
    }
    pos.needsUpdate = true;
    normals(q1);
  }
  function normals(q1) {
    // Blend lighting from both adjoining meshes across the bend.
    const normal = g.attributes.normal;
    for (let j = 0; j < n; j++) {
      v.copy(rim[j].normal).applyQuaternion(neck.quaternion);
      normal.setXYZ(j, v.x, v.y, v.z);
    }
    for (let j = 1; j <= steps; j++) {
      const t = j / steps;
      q.copy(q0).slerp(q1, t);
      for (let k = 0; k < sides; k++) {
        const a = cross[k];
        v.copy(a.unit).applyQuaternion(q);
        if (t < 0.5) c.copy(a.normal).applyQuaternion(neck.quaternion);
        else c.copy(a.end).applyQuaternion(q1);
        v.lerp(c, Math.abs(2 * t - 1) ** 2).normalize();
        normal.setXYZ(at(j, k), v.x, v.y, v.z);
      }
    }
    normal.needsUpdate = true;
  }
  return { update, rim: rim.map((a) => a.vertex), loft, join };
}
