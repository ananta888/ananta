import * as T from "three";
const smooth = T.MathUtils.smoothstep;

// Same local frame and lip curve as the accepted Ananta enamel shader.
// The lower jaw pivots below the cheeks. Both corners fade to zero.
function landmarks(p, i, pivot) {
  const dx = p.getX(i) - pivot.x,
    dz = p.getZ(i) - pivot.z;
  const x = -0.14865 * dx - 0.98889 * dz + 0.056,
    y = p.getY(i) - pivot.y,
    z = 0.98889 * dx - 0.14865 * dz;
  const gap = y - 0.236 + 0.007 * Math.cos(41 * x);
  return { x, y, z, gap };
}
function hinge({ x, y, z }) {
  const w = smooth(z, 0.096, 0.137) * (1 - smooth(Math.abs(x), 0.031, 0.055)) * smooth(y, 0.169, 0.207);
  const s = Math.sin(0.242),
    c = Math.cos(0.242) - 1;
  const up = (y - 0.237) * c - (z - 0.088) * s;
  const front = (y - 0.237) * s + (z - 0.088) * c;
  return [0.98889 * front * w, up * w, -0.14865 * front * w, w];
}

function rotateNormal(normals, i, w) {
  const y = normals[i * 3 + 1],
    z = 0.98889 * normals[i * 3] - 0.14865 * normals[i * 3 + 2];
  const s = Math.sin(0.242),
    c = Math.cos(0.242) - 1;
  const front = w * (s * y + c * z);
  return [0.98889 * front, w * (c * y - s * z), -0.14865 * front];
}

// Preserve all original vertex numbers, including the throat seam.
// Each cut edge owns one upper and one lower sample plus three lining
// samples. Linear interpolation retains source colour and skin weights.
export function articulate(skull) {
  const skin = skull.skin,
    src = skin.geometry;
  const { position, normal, color, skinWeight, skinIndex } = src.attributes;
  if (src.morphAttributes.position || position.count !== 19950 || skull.faces !== 14344)
    throw Error("Anantas Kopf hat sich geändert");
  const arrays = {
    position: Array.from(position.array),
    normal: Array.from(normal.array),
    color: Array.from(color.array),
    skinWeight: Array.from(skinWeight.array),
    skinIndex: Array.from(skinIndex.array),
  };
  const deltas = new Array(position.count * 3).fill(0),
    normalDeltas = new Array(position.count * 3).fill(0),
    lining = new Array(position.count).fill(0);
  const points = new Map(),
    cuts = new Map(),
    idx = [],
    seam = [];
  const faces = src.index.array;
  for (const i of new Set(faces)) {
    const mark = landmarks(position, i, skull.pivot);
    points.set(i, mark);
    if (mark.gap < 0 && mark.z > 0.096 && Math.abs(mark.x) < 0.055) {
      const delta = hinge(mark);
      const change = rotateNormal(normal.array, i, delta[3]);
      for (let k = 0; k < 3; k++) {
        deltas[3 * i + k] = delta[k];
        normalDeltas[3 * i + k] = change[k];
      }
    }
  }
  function edge(a, b) {
    const key = Math.min(a, b) * position.count + Math.max(a, b);
    if (cuts.has(key)) return cuts.get(key);
    const from = points.get(a),
      to = points.get(b),
      f = from.gap / (from.gap - to.gap);
    const weights = new Map();
    for (const [vertex, blend] of [
      [a, 1 - f],
      [b, f],
    ])
      for (let k = 0; k < 4; k++) {
        const joint = skinIndex.array[vertex * 4 + k];
        weights.set(joint, (weights.get(joint) ?? 0) + blend * skinWeight.array[vertex * 4 + k]);
      }
    const first = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = first.reduce((n, [, w]) => n + w, 0);
    const mark = {};
    for (const k of ["x", "y", "z"]) mark[k] = T.MathUtils.lerp(from[k], to[k], f);
    const [dx, dy, dz, weight] = hinge(mark);
    function append(t, shade) {
      const i = lining.length;
      for (const name of ["position", "normal", "color"]) {
        const source = src.attributes[name].array;
        for (let j = 0; j < 3; j++)
          arrays[name].push(T.MathUtils.lerp(source[3 * a + j], source[3 * b + j], f));
      }
      for (let j = 0; j < 4; j++) {
        arrays.skinIndex.push(first[j]?.[0] ?? 0);
        arrays.skinWeight.push((first[j]?.[1] ?? 0) / sum);
      }
      const inset = t === 0.5 ? -0.65 * dy : 0;
      deltas.push(dx * t - 0.98889 * inset, dy * t, dz * t + 0.14865 * inset);
      normalDeltas.push(...rotateNormal(arrays.normal, i, t * weight));
      lining.push(shade);
      return i;
    }
    const pair = {
      upper: append(0, 0),
      lower: append(1, 0),
      inner: [append(0, 1), append(0.5, 2), append(1, 1)],
    };
    cuts.set(key, pair);
    seam.push(pair);
    return pair;
  }
  function polygon(ids) {
    for (let j = 2; j < ids.length; j++) idx.push(ids[0], ids[j - 1], ids[j]);
  }
  for (let i = 0; i < faces.length; i += 3) {
    const tri = [faces[i], faces[i + 1], faces[i + 2]];
    if (
      !tri.some((j) => points.get(j).z > 0.08 && Math.abs(points.get(j).x) < 0.078) ||
      tri.every((j) => points.get(j).gap < 0) ||
      tri.every((j) => points.get(j).gap >= 0)
    ) {
      idx.push(...tri);
      continue;
    }
    const top = [],
      bottom = [],
      bridge = [];
    for (let j = 0; j < 3; j++) {
      const a = tri[j],
        b = tri[(j + 1) % 3],
        upper = points.get(a).gap >= 0;
      (upper ? top : bottom).push(a);
      const nextUpper = points.get(b).gap >= 0;
      if (upper === nextUpper) continue;
      const crossing = edge(a, b);
      top.push(crossing.upper);
      bottom.push(crossing.lower);
      bridge[upper ? 0 : 1] = crossing.inner;
    }
    polygon(top);
    polygon(bottom);
    const [a, b] = bridge;
    for (let j = 0; j < 2; j++) idx.push(a[j], a[j + 1], b[j], b[j], a[j + 1], b[j + 1]);
  }
  if (seam.length < 15) throw Error("Lippenkontur fehlt");
  const g = new T.BufferGeometry();
  for (const [name, data] of Object.entries(arrays)) {
    const attr = src.attributes[name];
    g.setAttribute(
      name,
      new T.BufferAttribute(new attr.array.constructor(data), attr.itemSize, attr.normalized),
    );
  }
  g.setAttribute("lining", new T.Float32BufferAttribute(lining, 1));
  const target = new T.Float32BufferAttribute(deltas, 3);
  target.name = "JawOpen";
  g.morphAttributes.position = [target];
  g.morphAttributes.normal = [new T.Float32BufferAttribute(normalDeltas, 3)];
  g.morphTargetsRelative = true;
  g.setIndex(idx);
  const mat = skin.material,
    { vertexShader, fragmentShader } = mat;
  const before = skin.morphTargetInfluences,
    dictionary = skin.morphTargetDictionary;
  const anchor = "gl_FragColor=vec4(c,1.);";
  if (!vertexShader.includes("bindPos=position;") || fragmentShader.split(anchor).length !== 2)
    throw Error("Gesichtsmaterial fehlt");
  mat.vertexShader =
    "attribute float lining; varying float cavity;\n" +
    vertexShader.replace("bindPos=position;", "cavity=lining; bindPos=position;");
  mat.fragmentShader =
    "varying float cavity;\n" +
    fragmentShader.replace(
      anchor,
      "if(cavity>.5)c=mix(vec3(.085,.012,.021),vec3(.007,.002,.006),cavity-1.);\n" + anchor,
    );
  mat.needsUpdate = true;
  skin.geometry = g;
  skin.updateMorphTargets();
  return {
    seam,
    set(amount) {
      skin.morphTargetInfluences[0] = Number.isFinite(amount) ? T.MathUtils.clamp(amount, 0, 1) : 0;
    },
    dispose() {
      skin.geometry = src;
      skin.morphTargetInfluences = before;
      skin.morphTargetDictionary = dictionary;
      mat.vertexShader = vertexShader;
      mat.fragmentShader = fragmentShader;
      mat.needsUpdate = true;
      g.dispose();
    },
  };
}
