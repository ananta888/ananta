// Match each rendered triangle on the Uferboden mesh. Heights and spacing
// follow the float32 vertices. The diagonal joins NE with SW, not NW with SE.
export function meshFloor(terrain) {
  const last = 152,
    step = 99 / last;
  const axis = Float32Array.from({ length: last + 1 }, (_, i) => i * step - 49.5);
  const cache = new Float32Array(axis.length ** 2).fill(NaN);
  function vertex(i, j) {
    const key = i + axis.length * j;
    if (Number.isNaN(cache[key])) cache[key] = terrain(axis[i], axis[j]);
    return cache[key];
  }
  return (x, z) => {
    const i = Math.floor((x + 49.5) / step),
      j = Math.floor((z + 49.5) / step);
    if (i < 0 || j < 0 || i >= last || j >= last) return terrain(x, z);
    const u = (x - axis[i]) / (axis[i + 1] - axis[i]),
      v = (z - axis[j]) / (axis[j + 1] - axis[j]);
    const b = vertex(i + 1, j),
      c = vertex(i, j + 1);
    return u + v <= 1
      ? (1 - u - v) * vertex(i, j) + u * b + v * c
      : (u + v - 1) * vertex(i + 1, j + 1) + (1 - v) * b + (1 - u) * c;
  };
}
