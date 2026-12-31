import { MathUtils } from "three";
import { relief } from "../biome.js";

// Regrade only the remote, non-walkable mountain meshes. Preserve the
// rear slope, light direction and the existing noise sampler. No second sky.
export function ridgeLight(scene) {
  let previous;
  return () => {
    if (previous?.parent === scene) return;
    const far = scene.getObjectByName("Schneegrat");
    if (!far || far === previous) return;
    const near = scene.getObjectByName("Vorgebirge");
    for (const peak of [far, near]) {
      const { geometry: g, material: m } = peak;
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          z = p.getZ(i),
          h = p.getY(i);
        const ridge = MathUtils.smoothstep(-z, 43, 79) * MathUtils.smoothstep(h, 6, 28);
        const notch = 1 - MathUtils.smoothstep(Math.abs(x + 0.43 * -z), 4, 32);
        const spine = Math.exp(-((x + 12) ** 2) / 240);
        const cut = relief(4 * x - 1.6 * h, 2 * z + 0.12 * h);
        const gain = peak === far ? 6.6 * spine - 9.4 * notch + 3.1 * cut : -6.3 * notch + cut;
        p.setY(i, h + ridge * gain);
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
      g.computeBoundingSphere();
      const anchor = "float density=clamp(";
      if (m.fragmentShader.split(anchor).length !== 2) throw Error("Fernsicht fehlt");
      m.fragmentShader = m.fragmentShader.replace("-.684,.348,-1.", "-.44,.276,-1.").replace(
        anchor,
        `
       float layer=1.-smoothstep(8.,26.,rock.y+7.*(cloud-.78)+3.*sin(rock.x*.13));
       float west=pow(max(0.,dot(v,normalize(vec3(-.44,.276,-1.)))),12.);
       float edge=smoothstep(.35,.8,dot(n,toSun)*.5+.5);
       face+=vec3(.39,.26,.12)*edge*west*(.21+.59*snow);
       air=mix(air,vec3(.96,.805,.664),.61*west*layer);
       fog=max(fog,layer*(.73+.27*tier));
       float density=clamp(`,
      );
      m.needsUpdate = true;
    }
    previous = far;
  };
}
