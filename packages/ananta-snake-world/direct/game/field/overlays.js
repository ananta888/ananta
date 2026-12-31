import { Group, Mesh, MeshBasicMaterial, BoxGeometry, SphereGeometry, ConeGeometry, Vector3 } from "three";
import { measure, rates } from "../learn/stations.js";
import { discard } from "../learn/instruments.js";
const aqua = 0x5cfff3,
  gold = 0xffd26a;
function add(g, geometry, color, x, y, z) {
  const m = new Mesh(geometry, new MeshBasicMaterial({ color }));
  m.position.set(x, y, z);
  g.add(m);
  return m;
}
function arrow(g, color, x, y, z, angle) {
  const a = new Group();
  g.add(a);
  a.position.set(x, y, z);
  a.rotation.z = angle;
  add(a, new BoxGeometry(0.034, 0.32, 0.034), color, 0, 0, 0);
  add(a, new ConeGeometry(0.085, 0.14, 8), color, 0, 0.2, 0);
  return a;
}
function stream(g, rows) {
  const bead = add(g, new SphereGeometry(0.115, 9, 7), gold, 0, 0, 0);
  const tangent = add(g, new BoxGeometry(1, 0.048, 0.048), gold, 0, 0, 0);
  const axis = new Vector3(1, 0, 0);
  const end = rows.at(-1).s;
  return (e, time) => {
    const { p, local } = measure(e, rows);
    const left = rows[Math.max(0, e.cursor - 5)],
      right = rows[Math.min(rows.length - 1, e.cursor + 5)];
    const dir = new Vector3(right.x - left.x, local.m * (right.s - left.s), right.z - left.z);
    tangent.visible = e.level >= 3;
    tangent.scale.x = 1.6;
    tangent.position.set(p.x, p.wet + 0.42, p.z);
    tangent.quaternion.setFromUnitVectors(axis, dir.normalize());
    // A teaching tracer moving at one prescribed horizontal metre per second.
    const s = time % end;
    const i = Math.max(
        1,
        rows.findIndex((r) => r.s >= s),
      ),
      a = rows[i - 1],
      b = rows[i];
    const f = (s - a.s) / (b.s - a.s);
    bead.position.set(a.x + f * (b.x - a.x), a.wet + 0.16 + f * (b.wet - a.wet), a.z + f * (b.z - a.z));
  };
}
function gauges(g) {
  const rails = [-1, 1].map((s) =>
    add(g, new BoxGeometry(0.055, 1, 0.43), s < 0 ? aqua : gold, s * 0.47, 0.31, 0),
  );
  return (e) => {
    rails[0].scale.y = e.pipe.a * 16;
    rails[1].scale.y = e.pipe.b * 16;
  };
}
function lake(g) {
  const inlet = arrow(g, aqua, -1.23, 1.22, 0.29, Math.PI),
    outlet = arrow(g, gold, 1.56, 0.36, 0.25, -Math.PI / 2);
  return (e) => {
    const { input, output } = rates(e);
    inlet.visible = input > 0;
    outlet.visible = output > 0 && e.lake.h > 0;
    inlet.scale.y = 0.5 + Math.sqrt(input) * 0.46;
    outlet.scale.y = 0.5 + Math.sqrt(output) * 0.46;
  };
}
export function overlay(rig, e, rows) {
  const g = new Group();
  rig.add(g);
  const update = [stream, gauges, lake][e.index](g, rows);
  return { update, dispose: () => discard(g) };
}
