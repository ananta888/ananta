// Fixed to the G03 outcrop. The camera and projected grips share this origin.
// Keep the lowest edge above both walking players, even on the high side of
// the permitted bank. No change to the interaction point or to the player.
export function mountSection(group, station) {
  const highBank = 0.22,
    walkingHeight = 1.8,
    lowerEdge = 0.86,
    clearance = 0.22;
  group.position.set(
    station.x,
    station.y + highBank + walkingHeight + lowerEdge + clearance,
    station.z - 1.6,
  );
}
