// One closed, invented water parcel in litres. Each stage transfers mass
// between stores. Waiting times and real atmospheric transport are excluded.
export const stages = [
  "Wolke",
  "Niederschlag",
  "Versickerung",
  "Quellaustritt",
  "Verdunstung",
  "Kondensation",
];
export function cycle(stage, infiltration) {
  if (
    !Number.isInteger(stage) ||
    stage < 0 ||
    stage >= stages.length ||
    !Number.isInteger(infiltration) ||
    infiltration < 0 ||
    infiltration > 100
  )
    throw new RangeError("Wasservorrat");
  const pool = { cloud: 100, rain: 0, surface: 0, ground: 0, lake: 0, vapour: 0 };
  function move(a, b, litres = pool[a]) {
    pool[a] -= litres;
    pool[b] += litres;
  }
  if (stage >= 1) move("cloud", "rain");
  if (stage >= 2) {
    move("rain", "ground", infiltration);
    move("rain", "surface");
  }
  if (stage >= 3) {
    move("surface", "lake");
    move("ground", "lake");
  }
  if (stage >= 4) move("lake", "vapour");
  if (stage >= 5) move("vapour", "cloud");
  return pool;
}

// Saturated, laminar, one-dimensional sample. Hydraulic head drop in m.
// The illustrative karst fracture is deliberately outside this equation.
export function darcy({ K, area, drop, length }) {
  if (![K, area, drop, length].every(Number.isFinite) || K < 0 || area <= 0 || drop < 0 || length <= 0)
    throw new RangeError("Ungültige Porenprobe");
  const m3s = K * area * (drop / length);
  if (!Number.isFinite(m3s * 1000)) throw new RangeError("Durchfluss");
  return { m3s, litres: m3s * 1000 };
}
