// The dashed ring marks the currently selected sample. A finger within its
// radius confirms it. Further taps still choose the nearest stream sample.
export function sampleAt(points, current, distance) {
  const selected = points[current];
  if (selected.inside && distance(selected) <= 13) return current;
  return points.reduce((a, p, i) => (distance(p) < distance(points[a]) ? i : a), 0);
}
