import { Mesh, MeshStandardMaterial, TorusGeometry } from "three";

// Fit the rims to the two rotating brass handles already on G04's tank.
// The rig owns disposal and the local coordinates used for both projections.
export function valves(rig, experiment) {
  let wheels = rig.userData.valves;
  if (!wheels) {
    const geometry = new TorusGeometry(0.205, 0.031, 7, 32);
    wheels = [
      [1.6, 0.55],
      [-1.6, 1.91],
    ].map(([x, y], i) => {
      const wheel = new Mesh(
        geometry,
        new MeshStandardMaterial({ color: 0xf5bd59, roughness: 0.43, metalness: 0.34 }),
      );
      wheel.name = i ? "Zulauf" : "Ablauf";
      wheel.position.set(x, y, 0);
      wheel.rotation.x = Math.PI / 2;
      rig.add(wheel);
      return wheel;
    });
    rig.userData.valves = wheels;
  }
  return wheels.map((wheel, i) => {
    wheel.material.emissive.setHex(i === (experiment.handle ?? 0) ? 0x804209 : 0x251200);
    return rig.localToWorld(wheel.position.clone());
  });
}
