import { Group, Vector3, Mesh, MeshBasicMaterial, SphereGeometry, ConeGeometry } from "three";
import { discard } from "../foothold-host/instruments.js";
import { instruments as parent } from "../clearview-host/instruments.js";
import { mountSection } from "../clearview/mount.js";
import { index, station } from "./catalog.js";
import { specimen, cutaway } from "./model.js";
const v = (...args) => new Vector3(...args);
export function instruments(scene, e) {
  if (e.index !== index) return parent(scene, e);
  const group = new Group(),
    rock = specimen(),
    profile = cutaway();
  group.name = station.id;
  mountSection(group, station);
  scene.add(group);
  group.add(rock.root, profile.root);
  const gold = new MeshBasicMaterial({ color: 0xffce65 }),
    sphere = new SphereGeometry(0.088, 14, 10),
    triangle = new ConeGeometry(0.065, 0.13, 4);
  const grips = [-1, 1].map((side) => {
    const p = new Mesh(sphere, gold),
      arrow = new Mesh(triangle, gold);
    group.add(p, arrow);
    arrow.rotation.z = (side * Math.PI) / 2;
    return { side, p, arrow };
  });
  const world = (p) => p.clone().add(group.position);
  let state, key;
  return {
    center: group.position.clone(),
    eye: world(v(0, 0.14, 3.38)),
    angle: 44,
    update(current) {
      const next = current.phase + "/" + current.revision;
      if (next === key) return state;
      key = next;
      const sample = current.page === "rock";
      profile.root.visible = !sample;
      rock.root.visible = sample;
      const width = sample ? 0.86 : profile.update(current);
      if (sample) rock.update(current.material);
      const handles = grips.map(({ side, p, arrow }) => {
        p.visible = current.phase !== "predict";
        p.position.set(side * width, -0.63, 0.24);
        arrow.visible = !sample;
        arrow.position.set(side * (width - 0.17), -0.63, 0.24);
        return world(p.position);
      });
      const tag = (text, x, y, color) => ({ text, p: world(v(x, y, 0.23)), color });
      const tags = sample
        ? [tag("Fest umwandeln", -0.72, -0.44, "aqua"), tag("Schmelzen", 0.68, -0.44, "sun")]
        : [
            tag("Leitband", width * 0.76, -0.23 + (current.raised ? 0.12 : 0), "sun"),
            tag("Einengen", 0, -0.73, "aqua"),
          ];
      state = {
        handles,
        tags,
        anchor: current.phase === "predict" ? world(v(0, 0.28, 0.15)) : handles[current.handle],
      };
      return state;
    },
    dispose: () => discard(group),
  };
}
