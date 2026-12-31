import { MathUtils, BufferAttribute } from "three";
import { seat } from "./socket.js";

// The existing crest, snout, jaw, throat seam, pigmentation and joints
// remain in place. Fan out only the two lateral wings behind the cheeks.
function mantle({ skin, pivot }) {
  const original = skin.geometry;
  const p = original.attributes.position;
  if (
    skin.morphTargetDictionary?.JawOpen !== 0 ||
    !original.morphTargetsRelative ||
    original.morphAttributes.position.length !== 1
  )
    throw Error("Kieferbasis fehlt");
  const wing = new BufferAttribute(new Float32Array(p.count * 3), 3),
    normal = wing.clone();
  wing.name = "Hood";
  const n = original.attributes.normal;
  const smooth = MathUtils.smoothstep;
  for (const i of new Set(original.index.array)) {
    const dx = p.getX(i) - pivot.x,
      y = p.getY(i) - pivot.y,
      dz = p.getZ(i) - pivot.z;
    const x = -0.14865 * dx - 0.98889 * dz + 0.056,
      z = 0.98889 * dx - 0.14865 * dz;
    const w =
      smooth(Math.abs(x), 0.079, 0.176) *
      smooth(y, 0.046, 0.179) *
      (1 - smooth(y, 0.268, 0.369)) *
      (1 - smooth(z, -0.043, 0.017));
    if (!w) continue;
    const spread = 0.145 * w * x,
      curl = 0.023 * w * w;
    wing.setXYZ(i, -0.14865 * spread + 0.98889 * curl, 0, -0.98889 * spread - 0.14865 * curl);
    const lateral = -0.14865 * n.getX(i) - 0.98889 * n.getZ(i),
      front = 0.98889 * n.getX(i) - 0.14865 * n.getZ(i);
    const bend = -w * (0.125 * lateral + 0.19 * Math.sign(x) * front);
    normal.setXYZ(i, -0.14865 * bend, 0, -0.98889 * bend);
  }
  // Use additive deltas before skinning. The enamel shader still reads
  // the exact original bind coordinates for the star and the gold edging.
  const { morphTargetInfluences: weights, morphTargetDictionary: names } = skin;
  original.morphAttributes.position.push(wing);
  original.morphAttributes.normal.push(normal);
  skin.morphTargetInfluences = [weights[0], 1];
  skin.morphTargetDictionary = { ...names, Hood: 1 };
  return () => {
    original.morphAttributes.position.pop();
    original.morphAttributes.normal.pop();
    skin.morphTargetInfluences = weights;
    skin.morphTargetDictionary = names;
  };
}
export function orbital(art) {
  const { walk, dispose } = art;
  const roots = [...art.guides.map((g) => g.snake), art.turtle.root];
  const eyes = roots.flatMap((root, i) => [seat(root, i, 0), seat(root, i, 1)]);
  const restore = mantle(art.guides[0].skull);
  art.walk = (state, view, t) => {
    walk(state, view, t);
    for (const eye of eyes) eye.update();
  };
  art.dispose = () => {
    for (const eye of eyes) eye.restore();
    restore();
    dispose();
  };
}
