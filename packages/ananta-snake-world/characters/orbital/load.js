import { MathUtils } from "three";
import { girth, segments } from "../stride/spine.js";
const smooth = MathUtils.smoothstep;

// Retain each centreline and the lowest point of each contact ring. Spread
// the two adjoining ventral scutes into a wider, load-bearing contact patch.
export function belly(g, role) {
  const p = g.attributes.position,
    n = g.attributes.normal;
  if (p.count !== 37 * (4 * segments + 1)) throw Error("Bauchkontur fehlt");
  for (let j = 21; j < 4 * segments; j++) {
    const r = girth(role, j / (4 * segments)),
      base = 37 * j;
    const low = p.getY(base + 27);
    const amount = smooth(j, 21, 48) * (1 - smooth(j, 124, 165));
    for (let d = -4; d <= 4; d++) {
      if (!d) continue;
      const k = base + 27 + d;
      const w = amount * (1 - smooth(Math.abs(d), 1, 4));
      p.setY(k, MathUtils.lerp(p.getY(k), low + (role === 3 ? 0.0105 : 0.0045) * r * d * d, w));
      p.setX(k, p.getX(k) * (1 + 0.045 * w));
      n.setX(k, n.getX(k) * (1 - 0.73 * w));
    }
  }
}

// Shift the shell away from the unloaded foot. Its four siblings in the
// approved skeleton keep their solved world targets. Fade out at the shore.
export function transfer(shell, feet, water) {
  for (const foot of feet) {
    if (foot.phase <= 0.764) continue;
    const load = Math.sin((Math.PI * (foot.phase - 0.764)) / 0.236) ** 2 * (1 - water);
    const a = foot.anchor,
      d = Math.hypot(a.x, a.z);
    shell.position.x -= (0.008 * load * a.x) / d;
    shell.position.z -= (0.008 * load * a.z) / d;
    shell.position.y -= 0.003 * load;
  }
}
