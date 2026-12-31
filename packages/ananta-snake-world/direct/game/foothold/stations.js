// The survey still uses the east channel. Only the observation post moves
// from the narrow, sloping ridge to the existing dry bank between the falls.
import { stations as original } from "../learn/stations.js";
export { levels, experiment, measure, outcome, rates, ready, step } from "../learn/stations.js";
export const stations = original.map((s) =>
  s.id !== "W01"
    ? s
    : {
        ...s,
        x: 6.4,
        y: 0.765,
        z: -22.54,
        place: "Fallfuß · Aussicht am Westufer",
      },
);
