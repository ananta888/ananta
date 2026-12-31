import FastNoiseLite from "./vendor/FastNoiseLite.js";

// Same seed and spatial scale in the terrain mesh, navmesh bake and Rapier heightfield.
const field = new FastNoiseLite(827);
field.SetFrequency(0.079);
field.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
field.SetFractalType(FastNoiseLite.FractalType.FBm);
field.SetFractalOctaves(3);
export const relief = (x, z) => field.GetNoise(x, z);
export const moisture = (x, z) => field.GetNoise(119 + x * 0.66, 216 + z * 0.66);
