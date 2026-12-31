import * as T from "three";
// Each crest remains where a stroke displaced the surface.
export function wake(scene, path) {
  const material = new T.MeshBasicMaterial({
    color: 0xc2fff2,
    transparent: true,
    opacity: 0.46,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const marks = Array.from({ length: 3 }, (_, i) => {
    const ring = new T.Mesh(new T.RingGeometry(0.961, 1, 42, 1, 0.46, Math.PI * 1.38), material.clone());
    ring.geometry.rotateX(-Math.PI / 2);
    scene.add(ring);
    return ring;
  });
  material.dispose();
  return (s, wet, speed) => {
    const segment = path.length / 32;
    for (const [i, m] of marks.entries()) {
      const offset = (s % segment) + i * segment,
        age = offset / (3 * segment);
      const p = path.point(0, s - offset);
      m.visible = wet > 0.01 && speed > 0;
      m.position.set(p.x, 0.011, p.z);
      m.rotation.y = 1.5 * i;
      m.scale.setScalar(0.54 + age * 0.88);
      m.material.opacity = 0.57 * wet * (1 - age) * Math.min(1, age * 9, speed / 35);
    }
  };
}
