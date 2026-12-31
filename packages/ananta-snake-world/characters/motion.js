import { Vector3, Quaternion } from "three";

const { sin, cos, PI } = Math;
const channel = (f, name) => Number(f.action === name);
export function channels(f) {
  return {
    move: f.speed,
    turn: f.turn,
    look: f.look,
    tilt: channel(f, "listen"),
    hint: channel(f, "explain"),
    wave: channel(f, "gesture"),
    joy: channel(f, "joy"),
    breath: channel(f, "breathe"),
    change: channel(f, "change"),
  };
}
export function blend(a, b, phase) {
  if (phase >= 1) return b;
  const w = phase * phase * (3 - 2 * phase);
  return Object.fromEntries(Object.keys(b).map((k) => [k, a[k] + (b[k] - a[k]) * w]));
}

// Target curve on the original spine. Project neighbours onto their bind
// lengths, starting at a loaded coil, so tail and neck can both settle.
export function makeSpine(bones, role) {
  const rest = [],
    length = [],
    points = [],
    axes = [],
    delta = new Vector3(),
    q = new Quaternion();
  const orientation = new Quaternion(),
    inverse = new Quaternion();
  for (const [i, b] of bones.entries()) {
    const p = (rest.at(-1)?.clone() ?? new Vector3()).add(b.position);
    rest.push(p);
    points.push(p.clone());
    length.push(b.position.length());
    axes.push(b.position.clone().normalize());
  }
  const anchor = role === "Luna" ? 27 : role === "Infinity" ? 18 : 12;
  const amplitude = role === "Luna" ? 0.19 : role === "Infinity" ? 0.15 : 0.27;
  function fix(i, from) {
    const p = points[i],
      base = points[from];
    delta.subVectors(p, base).setLength(length[Math.max(i, from)]);
    p.copy(base).add(delta);
  }
  return (t, c, distance) => {
    const phase = distance * 3.1;
    for (let i = 0; i < points.length; i++) {
      const u = i / (points.length - 1),
        neck = Math.exp(-i * 0.26),
        tail = u ** 7;
      const p = points[i].copy(rest[i]);
      const wave = sin(phase - u * PI * 3.5);
      p.x += neck * (0.055 * sin(t * 1.7) + 0.21 * c.look + 0.11 * c.wave * sin(t * 5) + 0.19 * c.turn);
      p.x +=
        c.move * (amplitude * wave + c.turn * 0.36 * (0.5 - u)) +
        tail * (0.095 * sin(t * 2.7) + c.wave * 0.42 * sin(t * 5.1 - 1));
      p.z += c.move * (0.18 * cos(phase - u * PI * 3.5) + 0.4 * neck) + neck * 0.14 * c.hint;
      p.y +=
        neck *
        ((0.045 + 0.051 * c.breath) * sin(t * 2.7) -
          0.13 * c.tilt -
          0.27 * c.move +
          0.19 * c.joy * Math.abs(sin(t * 4.8)) -
          0.14 * c.change);
      p.y += tail * (0.05 * sin(t * 2.7 - 0.6) + c.wave * 0.21) + 0.045 * c.move * wave * wave;
    }
    for (let i = anchor - 1; i >= 0; i--) fix(i, i + 1);
    for (let i = anchor + 1; i < points.length; i++) fix(i, i - 1);
    // Each child keeps its original local translation, only its parent turns.
    bones[0].position.copy(points[0]);
    inverse.identity();
    for (let i = 0; i < bones.length; i++) {
      if (i === bones.length - 1) orientation.identity();
      else
        orientation.setFromUnitVectors(axes[i + 1], delta.subVectors(points[i + 1], points[i]).normalize());
      bones[i].quaternion.copy(q.multiplyQuaternions(inverse, orientation));
      inverse.copy(orientation).invert();
    }
    // The head has its own look-at, independent of the first tangent.
    return bones[0].quaternion;
  };
}

export function makeFace(root, role) {
  const get = (name) => root.getObjectByName(name);
  const head = get("Head"),
    eyes = [get("LeftEye"), get("RightEye")],
    irises = [get("LeftIris"), get("RightIris")];
  const jaw = get("Jaw"),
    mouth = get("Mouth"),
    leaf = get("Leaf");
  const tilt = role === "Luna" ? 0.24 : role === "Infinity" ? 0.31 : 0;
  const blinkScale = role === "Luna" ? 0.6 : role === "Infinity" ? 0.84 : 1;
  const offset = role === "Luna" ? 0.47 : role === "Infinity" ? 1.3 : 0;
  const rotation = head.rotation.clone();
  const correction = new Quaternion();
  return (t, c, speech, neck, reduced) => {
    const blink = reduced ? 0 : Math.pow(Math.max(0, cos((t + offset) * 1.69 - 2.1)), 160);
    const open = speech * (reduced ? 0.35 : 0.18 + 0.82 * Math.abs(sin(t * 10.2) * cos(t * 3.5)));
    jaw.morphTargetInfluences[0] = open;
    jaw.morphTargetInfluences[1] = Math.min(1, c.joy * 0.6 + open * Math.max(0, sin(t * 6)));
    jaw.morphTargetInfluences[2] = open * Math.max(0, -sin(t * 6));
    mouth.visible = open > 0.01;
    mouth.scale.y = 0.103 * open;
    mouth.position.y = -0.268 - 0.074 * open;
    for (const eye of eyes) eye.scale.y = blinkScale * (1 - 0.955 * blink);
    for (const iris of irises) {
      iris.position.x = 0.043 * c.look;
      iris.position.y = -0.028 * c.hint + 0.014 * c.joy;
    }
    rotation.set(
      -0.11 + 0.047 * sin(t * 1.9) + 0.2 * c.hint + 0.11 * c.change + 0.04 * open,
      0.065 * sin(t * 1.56) + c.look * 0.46 + c.turn * 0.2,
      tilt + 0.046 * sin(t * 2.2) + 0.18 * c.tilt + 0.13 * c.wave * sin(t * 4.2),
    );
    head.quaternion.setFromEuler(rotation).premultiply(correction.copy(neck).invert());
    if (leaf) leaf.rotation.z = 0.23 * sin(t * 2.7 - 1.1) + 0.52 * c.wave * sin(t * 5 - 1.5);
  };
}
