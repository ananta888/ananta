export const roles = ["Ananta", "Luna", "Infinity"];
export const sites = [
  {
    id: "falls",
    name: "Wasserfall",
    point: [-3.63, 3.2, -4.95],
    target: [-1.6, -2.05],
    fact: "Am Wasserfall mischt sich Luft ins Wasser. Winzige Blasen streuen das Licht und lassen die Gischt weiß erscheinen.",
  },
  {
    id: "pads",
    name: "Seerosen",
    point: [2.62, 0.22, 1.58],
    target: [1.65, -0.65],
    fact: "Seerosenblätter schwimmen auf dem Wasser. Durch winzige Öffnungen auf der Oberseite nehmen sie Luft auf.",
  },
  {
    id: "bank",
    name: "Ufer",
    point: [-0.85, 0.46, 3.05],
    target: [-0.55, 1.08],
    fact: "Wurzeln halten die Erde zwischen den Steinen fest. So spült das Wasser weniger Boden vom Ufer weg.",
  },
];
export const initial = () => ({ cast: "Trio", visited: [], target: null });
const cast = (value) => value === "Trio" || roles.includes(value);
const site = (value) => sites.some((s) => s.id === value);

export function intent(input) {
  if (input?.type === "reset") return { type: "reset" };
  if (input?.type === "cast" && cast(input.value)) return { type: "cast", value: input.value };
  if (input?.type === "visit" && site(input.value)) return { type: "visit", value: input.value };
  return null;
}
export function step(state, input) {
  const action = intent(input);
  if (!action) return state;
  if (action.type === "reset") return { ...initial(), cast: state.cast };
  if (action.type === "cast") return { ...state, cast: action.value };
  const target = action.value;
  return {
    ...state,
    target,
    visited: state.visited.includes(target) ? state.visited : [...state.visited, target],
  };
}
export function snapshot(value) {
  if (!cast(value?.cast) || !Array.isArray(value.visited) || value.visited.length > sites.length) return null;
  const { visited, target } = value;
  if (!visited.every(site) || new Set(visited).size !== visited.length) return null;
  if (visited.length ? !visited.includes(target) : target !== null) return null;
  return { cast: value.cast, visited: [...visited], target };
}
export function localWorld(onChange) {
  let state = initial();
  onChange(state);
  return {
    send(action) {
      state = step(state, action);
      onChange(state);
    },
    dispose() {
      onChange = () => {};
    },
  };
}
