import { decodeMotion } from "../traverse/route.js";
// Learn uses the same admitted pose and motion channel as the climb HUD.
export function observer(state, id = state.self) {
  const pose = state.players.find((p) => p.id === id);
  return pose && decodeMotion(state.motions, pose);
}
