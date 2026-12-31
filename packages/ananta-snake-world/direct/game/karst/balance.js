import { basin, fill } from "../learn/models.js";

// Two steady teaching cases, in L/s. The internal infiltration and the spring
// beyond the boundary are not additional fluxes across the two gauges.
const inlet = 10;
const seconds = 60;
export function minute(scenario) {
  if (scenario !== "A" && scenario !== "B") throw new RangeError("Unbekannter Modellfall");
  const surface = scenario === "A" ? 7 : 2;
  const underground = inlet - surface;
  const flows = { input: inlet / 1000, output: (surface + underground) / 1000, rain: 0, evap: 0 };
  // Fresh control volume. Never step the player's W03 lake.
  let state = basin();
  for (let n = 0; n < seconds; n++) state = fill(state, flows, 1);
  return {
    scenario,
    seconds,
    inlet,
    surface,
    underground,
    surfaceLitres: surface * seconds,
    undergroundLitres: underground * seconds,
    control: {
      inputM3: state.added,
      outputM3: state.taken,
      changeM3: state.V - state.start,
      spillM3: state.spill,
      shortM3: state.short,
    },
  };
}
