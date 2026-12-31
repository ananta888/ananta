// Guard against a duplicated touch while the server acknowledges a grip.
// Never generate a movement vector, waypoint or jump on behalf of the player.
export function manualInput(input, view, now = () => performance.now()) {
  let guard = 0;
  return {
    read() {
      const move = input.read();
      if (move?.jump && view.holdAvailable) {
        const time = now();
        if (time < guard) return { ...move, jump: false };
        guard = time + 420;
      }
      return move;
    },
  };
}
