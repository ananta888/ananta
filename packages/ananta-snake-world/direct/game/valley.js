import { bed, ground } from "./watershed/network.js";
import { shelf } from "./stride/shelf.js";
import { beach } from "./traverse/route.js";
import { relief } from "./biome.js";
// Metres, +Y up, north is -Z. Rendering and the room solver share these surfaces.
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const lake = (x, z) => (x / 18) ** 2 + (z / 19) ** 2;
export const bridge = (z) => 0.72 + 1.18 * Math.cos((Math.min(1, Math.abs(z) / 20) * Math.PI) / 2);

export const streamBed = (x, z) => bed(x, z, original(x, z));
export const terrain = (x, z) => ground(x, z, original(x, z));
function original(x, z) {
  const rim = shelf(x, z, lake(x, z), beach(x, z, lake(x, z), clamp((lake(x, z) - 0.84) * 9, 0, 1)));
  const garden = clamp((x - 19) / 16, 0, 1) * clamp((14 - z) / 18, 0, 1);
  return (
    -1.6 +
    rim *
      (2.2 +
        3 * garden +
        (0.26 + 0.48 * clamp((Math.abs(x) - 18) / 16, 0, 1)) * relief(x, z) +
        clamp((Math.abs(x) - 34) / 10, 0, 1) * 1.6)
  );
}

export const greetings = [
  [-2.15, 21],
  [-4.8, 21.5],
  [0.32, 20.35],
];
export const routes = [
  [
    [-1.6, 22],
    [-3.4, 23],
    [-3.2, 25],
    [-1.6, 24],
  ],
  [
    [-26, -22],
    [-30, -23],
    [-31, -21],
    [-27, -20.5],
  ],
  [
    [26, -15],
    [29, -18],
    [31, -14],
    [28, -12],
  ],
];
export const names = ["Ananta", "Luna", "Infinity"];
export const stations = [
  { name: "Brückenwinde", x: 1.55, z: 20.8 },
  { name: "Mondkristall", x: -34, z: -22 },
  { name: "Sonnenbeet", x: 33, z: -15 },
  { name: "Quellstein", x: 0, z: -23 },
];
export const tasks = [
  ["Ananta begrüßen", 0, "Ananta · Der See schläft. Hebt mit der Winde die Brücke an!"],
  [
    "Brücke anheben",
    3,
    "Die Planken steigen aus dem Wasser. Überquert den See und folgt links den violetten Lichtern.",
  ],
  [
    "Luna in der Grotte finden",
    1,
    "Luna · Im Inneren leuchtet ein Kristall. Holt den Mondkern für Infinity.",
  ],
  ["Mondkern lösen", 4, "Mondkern geborgen! Bringt ihn zum Sonnengarten im Osten."],
  ["Infinity ansprechen", 2, "Infinity · Setzt den Mondkern in das Sonnenbeet neben mir."],
  ["Mondkern einpflanzen", 5, "Der Baum blüht! Aktiviert den Quellstein am Wasserfall."],
  ["Quelle wecken", 6, "Das Tal leuchtet wieder. Erkundet gemeinsam die Ufer und die Grotte!"],
];
export const paths = [
  [
    [0, 40],
    [0, 20],
  ],
  [
    [0, -19],
    [0, -23],
    [-20, -22],
    [-34, -22],
  ],
  [
    [0, -23],
    [14, -22],
    [26, -15],
    [35, -15],
  ],
  [
    [0, 24],
    [15, 26],
    [24, 14],
    [25, 0],
    [26, -15],
  ],
  [
    [0, 24],
    [-15, 26],
    [-24, 14],
    [-25, 0],
    [-20, -22],
  ],
];
export const walls = [
  [-40, -26, -21, -25],
  [-40, -19, -21, -18],
  [-40, -26, -38, -18],
  [-15, -33, 12, -26],
];
export const inCave = (x, z) => x < -20 && z < -18 && z > -26;
export function zone(x, z) {
  if (inCave(x, z)) return "Mondgrotte";
  if (x > 19 && z < 4) return "Sonnengarten";
  if (z < -18) return "Quellterrassen";
  if (lake(x, z) < 1) return "Himmelsbrücke";
  if (z > 18) return "Laternenhafen";
  return x < 0 ? "Farnwald" : "Lotusufer";
}
export function random(seed = 43) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function nearTrail(x, z) {
  return paths.some((line) =>
    line.slice(1).some(([a, b], i) => {
      const [u, v] = line[i],
        dx = a - u,
        dz = b - v;
      const t = clamp(((x - u) * dx + (z - v) * dz) / (dx * dx + dz * dz), 0, 1);
      return Math.hypot(x - u - t * dx, z - v - t * dz) < 2.9;
    }),
  );
}
function grove() {
  const next = random(),
    trees = [];
  for (let i = 0; i < 380; i++) {
    const x = next() * 90 - 45,
      z = next() * 82 - 40,
      r = 0.65 + next() * 0.85;
    if (
      lake(x, z) < 1.32 ||
      nearTrail(x, z) ||
      (z < -10 && x < 20 && x > -41) ||
      (z > 17 && Math.abs(x) < 7) ||
      stations.some((t) => Math.hypot(t.x - x, t.z - z) < 4) ||
      routes.flat().some(([a, b]) => Math.hypot(a - x, b - z) < 4)
    )
      continue;
    if (trees.every((t) => Math.hypot(t.x - x, t.z - z) > 3.4)) trees.push({ x, z, r });
  }
  return trees;
}
export const trees = grove();
const cells = new Map();
for (const t of trees) {
  for (let x = Math.floor((t.x - 1) / 5); x <= Math.floor((t.x + 1) / 5); x++)
    for (let z = Math.floor((t.z - 1) / 5); z <= Math.floor((t.z + 1) / 5); z++) {
      const key = x * 100 + z;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(t);
    }
}
export function floor(x, z, raised) {
  if (Math.abs(x) > 44 || z > 41 || z < -39) return null;
  if (Math.hypot(Math.abs(x) - 7.5, z - 21.7) < 1.17) return null;
  if (walls.some(([a, b, c, d]) => x > a - 0.34 && z > b - 0.34 && x < c + 0.34 && z < d + 0.34)) return null;
  const nearby = cells.get(Math.floor(x / 5) * 100 + Math.floor(z / 5));
  if (nearby?.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < (0.34 + t.r * 0.32) ** 2)) return null;
  if (Math.abs(x) < 1.64 && Math.abs(z) < 20 && (raised || Math.abs(z) >= 16)) return bridge(z);
  if (lake(x, z) < 1.01) return null;
  return terrain(x, z);
}

export function destination(game) {
  const task = tasks[game.progress];
  if (!task) return null;
  const i = task[1];
  return i < 3 ? game.guides[i] : stations[i - 3];
}
export const reach = 3.25;
