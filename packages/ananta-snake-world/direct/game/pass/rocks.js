// A small directed subgraph. Every comparison starts with the same fresh rock.
export const names = {
  igneous: "Magmatit",
  loose: "Lockere Körner",
  bed: "Sedimentlage",
  stone: "Sedimentgestein",
  changed: "Metamorphit",
  melt: "Schmelze",
};
const solid = ["igneous", "stone", "changed"];
export const processes = [
  [
    "weather",
    "Verwittern",
    solid,
    "loose",
    "Freigelegtes Gestein zerfällt hier in einzelne Körner.",
    "Dafür muss festes Gestein freiliegen.",
  ],
  [
    "deposit",
    "Ablagern",
    ["loose"],
    "bed",
    "Transportierte Körner setzen sich als Schicht ab.",
    "Erzeuge zuerst lose Körner durch Verwitterung.",
  ],
  [
    "cement",
    "Verfestigen",
    ["bed"],
    "stone",
    "Verdichtung und Zementation machen die Lage fest.",
    "Lege zuerst eine Sedimentschicht ab.",
  ],
  [
    "alter",
    "Fest umwandeln",
    ["igneous", "stone"],
    "changed",
    "Minerale bilden sich bei Druck und Wärme neu. Die Probe bleibt fest.",
    "Hier brauchst du einen Magmatit oder ein verfestigtes Sediment.",
  ],
  [
    "melt",
    "Schmelzen",
    solid,
    "melt",
    "Im Modell schmilzt das Gestein vollständig.",
    "Wähle für diesen Versuch festes Gestein.",
  ],
  [
    "cool",
    "Erstarren",
    ["melt"],
    "igneous",
    "Die Schmelze kühlt ab. Kristalle wachsen.",
    "Erst eine Schmelze kann erstarren.",
  ],
];
export function sample() {
  return {
    material: "igneous",
    route: [],
    results: [],
    hint: "Wähle einen Prozess. Mit „Neue Probe“ beginnst du einen zweiten Weg.",
  };
}
export function transform(e, key) {
  if (key === "fresh") {
    Object.assign(e, sample(), { results: e.results });
    return true;
  }
  const row = processes.find(([k]) => k === key);
  if (!row) return false;
  const [, , from, to, yes, no] = row;
  if (!from.includes(e.material)) {
    e.hint = no;
    return true;
  }
  if (e.route.length >= 8) {
    e.hint = "Acht Versuche auf dieser Probe. Nimm eine neue Probe.";
    return true;
  }
  e.material = to;
  e.route.push(key);
  e.hint = yes;
  // Credit only complete routes from independent samples, never a partial melt.
  const goal = { alter: "Fest", "weather/deposit/cement": "Sediment", "melt/cool": "Schmelze" }[
    e.route.join("/")
  ];
  if (goal && !e.results.includes(goal)) e.results.push(goal);
  return true;
}
