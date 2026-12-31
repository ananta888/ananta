// The rear half of Infinity starts on a coiled trail, tangent to the first
// real step. Each joint leaves it in sequence at its own arc-length station.
// Positive stations (including subsequent loops and the quest) stay unchanged.
export function departure(path) {
  const a = path.point(0, 0),
    b = path.point(0, 0.028);
  const yaw = Math.atan2(b.x - a.x, b.z - a.z);
  const radius = 0.56;
  return {
    point(mode, s) {
      if (mode || s >= 0) return path.point(mode, s);
      const angle = yaw + s / radius;
      return {
        x: a.x + radius * (Math.cos(yaw) - Math.cos(angle)),
        z: a.z + radius * (Math.sin(angle) - Math.sin(yaw)),
      };
    },
  };
}
