// Follow a participant with the original iris meshes. The baked eyelid
// morph, socket scale and Look bone remain under the approved GLB clip.
export function gaze(root, i) {
  const eyes = [0, 1].map((k) => root.getObjectByName("Eye" + k));
  if (eyes.some((o) => !o?.isMesh)) throw Error("Augenpaar fehlt");
  const phase = [0.23, 1.21, 0.49, 0.94, 1.79][i];
  return (row, t, still) => {
    if (still) {
      for (const eye of eyes) eye.rotation.set(0, 0, 0);
      return;
    }
    const attention = row[4] / 100;
    const shift = Math.tanh(5 * Math.sin(1.37 * t + phase) + 1.45 * Math.sin(2.93 * t + i));
    const glance = (1 - attention) * 0.093 * shift;
    const track = (row[3] / 1000) * 0.26;
    const pitch = 0.047 * Math.cos(1.77 * t + phase) - 0.116 * attention;
    for (const [k, eye] of eyes.entries()) {
      const inward = (k === 0 ? 1 : -1) * 0.034 * attention;
      eye.rotation.set(pitch, glance + track + inward, 0, "YXZ");
    }
  };
}
