// Width and time are schematic. All mesh coordinates below are local display units.
export function measurements({ time, mass, force }) {
  if (
    !Number.isFinite(time) ||
    time < 0 ||
    time > 10 ||
    !Number.isFinite(mass) ||
    mass <= 0 ||
    !Number.isFinite(force) ||
    force < 0
  )
    throw RangeError("Messbereich");
  const width = 10 - 0.2 * time;
  // 100 cm³ = 0.0001 m³. A 10 cm² face is 0.001 m². Compressive stress magnitude.
  return { width, strain: (width - 10) / 10, density: mass * 10, stress: force / 1000 };
}
export const layers = [0x523d49, 0xad6a4e, 0xffe6a1, 0x76505a, 0xcc9462, 0x789354];
export function section(e) {
  const q = e.time / 10,
    span = 1 - 0.2 * q;
  const lift = e.raised ? 0.12 : 0;
  const breaks = e.form === "fault";
  const strips = [];
  // In the fault view the left block slides up and to the right by
  // (0.4 q, 0.264 q). All points on both cut faces lie on the same line.
  for (const side of [-1, 1]) {
    const rise = breaks && side < 0 ? 0.264 * q : 0;
    const rows = [];
    for (let i = 0; i <= layers.length; i++) {
      const y = -0.52 + 0.115 * i;
      const seam = breaks ? (y + 0.175) / 0.66 - 0.2 * q + rise / 0.66 : 0;
      const points = [];
      for (let j = 0; j <= 32; j++) {
        const u = j / 32,
          x = seam * (1 - u) + span * side * u;
        const bend = breaks ? 0 : q * (0.13 * Math.cos((x / span) * Math.PI * 1.6) + 0.09);
        const top = i === layers.length;
        const erosion = top && e.eroded ? 0.06 * (1 - 0.45 * x * x) : 0;
        const ridge = top ? 0.014 * Math.sin(x * 18) + 0.011 * Math.cos(x * 7) : 0;
        const along = breaks && top ? ((ridge - erosion) * (1 - u)) / 0.66 : 0;
        points.push([x + along, y + rise + bend + lift + ridge - erosion]);
      }
      rows.push(points);
    }
    strips.push(rows);
  }
  return { strips, span };
}
