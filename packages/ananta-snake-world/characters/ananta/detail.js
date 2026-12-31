import * as T from "three";

// Keep every bone, attachment and painted surface. Only change the index
// range of the generated body. The last ring of the throat has 36 edges.
const sides = 36,
  pitch = 37,
  last = 176;
function strip(out, a, b, across, previous) {
  let x = 0,
    y = 0;
  while (x < sides || y < sides) {
    const u = a * pitch + x,
      v = b * pitch + y;
    if (y + across <= x + previous && y < sides) {
      out.push(u, v, v + across);
      y += across;
    } else {
      out.push(u, v, u + previous);
      x += previous;
    }
  }
}
function topology(start, along, across) {
  const index = [];
  for (let j = start; j < last; j += along) strip(index, j, j + along, across, j === start ? 1 : across);
  return index;
}
function choose(px, level) {
  if (px >= 42 || (level === 0 && px > 34)) return 0;
  if (px >= 15 || (level === 1 && px > 11)) return 1;
  return 2;
}

export function bodyDetail(guide) {
  const mesh = guide.snake.getObjectByName(guide.snake.name + "-skin");
  const g = mesh.geometry,
    old = g.index,
    { start, count } = g.drawRange;
  const ring = guide.join.join * 4;
  if (g.attributes.position.count !== pitch * (last + 1) || start !== ring * sides * 6 || ring !== 20)
    throw Error("Unerwarteter Körperanschluss");
  const middle = topology(ring, 2, 1),
    far = topology(ring, 4, 3);
  const full = old.count - start;
  const offsets = [0, full, full + middle.length],
    sizes = [full, middle.length, far.length];
  const indices = new Uint16Array(full + middle.length + far.length);
  indices.set(old.array.subarray(start));
  indices.set(middle, full);
  indices.set(far, full + middle.length);
  g.setIndex(new T.BufferAttribute(indices, 1));
  g.setDrawRange(0, full);
  let level = 0;
  return {
    select(camera, height) {
      const m = camera.matrixWorldInverse.elements;
      let depth = Infinity;
      for (const p of guide.chain.points)
        depth = Math.min(depth, -(m[2] * p.x + m[6] * p.y + m[10] * p.z + m[14]));
      // Use the nearest part of the animal and the actual drawing buffer.
      const pixels = (height * camera.projectionMatrix.elements[5] * 0.17) / Math.max(0.01, depth - 0.17);
      const next = choose(pixels, level);
      if (next !== level) {
        level = next;
        g.setDrawRange(offsets[level], sizes[level]);
      }
      return level;
    },
    dispose() {
      g.dispose();
      g.setIndex(old);
      g.setDrawRange(start, count);
    },
  };
}
