// Build only. The reviewed binary, its rig and its pigments stay immutable.
// Only triangles whose three vertices move rigidly with Shell may collapse.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { hash } from "../../scripts/pins.js";

const source = "ba6f1cb08e21862d031041f61ae899978065041002a1cc8112f51caae40436dc";
const library = new URL(
  "../../node_modules/three/examples/jsm/libs/meshopt_simplifier.module.js",
  import.meta.url,
);

function partition(mesh) {
  const {
    index,
    attributes: { skinIndex, skinWeight, position },
  } = mesh.geometry;
  const joint = mesh.skeleton.bones.findIndex((b) => b.name === "Shell");
  assert.ok(joint >= 0);
  const rigid = (i) => skinIndex.getX(i) === joint && skinWeight.getX(i) === 1;
  const locks = new Uint8Array(position.count),
    mask = new Uint8Array(Math.ceil(index.count / 24)),
    shell = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.array[i],
      b = index.array[i + 1],
      c = index.array[i + 2];
    if (rigid(a) && rigid(b) && rigid(c)) {
      mask[(i / 3) >> 3] |= 1 << ((i / 3) & 7);
      shell.push(a, b, c);
    } else locks[a] = locks[b] = locks[c] = 1;
  }
  return { locks, mask, shell: Uint32Array.from(shell) };
}

export async function bakeShell(bytes) {
  assert.equal(hash(bytes), source);
  assert.equal(
    hash(await readFile(library)),
    "614402ffac05c8a40711f0d9a5d9a904dadc3ee2e7ed56d4568751dbd7fc8c35",
  );
  const { MeshoptSimplifier: simplify } = await import(library);
  await simplify.ready;
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, "");
  const mesh = scene.getObjectByProperty("isSkinnedMesh", true);
  const {
    index,
    attributes: { position, color, normal },
  } = mesh.geometry;
  assert.ok(position.count < 65536 && index.array instanceof Uint16Array);
  const { locks, mask, shell } = partition(mesh);
  const attributes = new Float32Array(position.count * 6);
  for (let i = 0; i < position.count; i++) {
    for (let k = 0; k < 3; k++) {
      attributes[i * 6 + k] = color.array[i * 3 + k];
      attributes[i * 6 + 3 + k] = normal.array[i * 3 + k];
    }
  }
  const [reduced, error] = simplify.simplifyWithAttributes(
    shell,
    position.array,
    3,
    attributes,
    6,
    [0.018, 0.018, 0.018, 0.01, 0.01, 0.01],
    locks,
    3900 * 3,
    0.016,
    ["LockBorder"],
  );
  const data = Buffer.alloc(mask.length + reduced.length * 2);
  data.set(mask);
  for (let i = 0; i < reduced.length; i++) data.writeUInt16LE(reduced[i], mask.length + i * 2);
  return {
    source,
    original: index.count / 3,
    rigid: shell.length / 3,
    replacement: reduced.length / 3,
    error,
    digest: hash(data),
    packed: data.toString("base64"),
  };
}
