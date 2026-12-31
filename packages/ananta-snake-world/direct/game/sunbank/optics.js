import { MathUtils } from "three";
import { waterFragment } from "../ravine/lake.js";
import { relief } from "../biome.js";

// Keep wave displacement, shallow bed texture and both existing reflected
// views. At glancing angles a frosted sheen still shows the darker channel.
export function pool(material) {
  const before = material.fragmentShader;
  const start = before.indexOf(" vec3 transmit="),
    end = before.indexOf(" float light=max");
  if (before !== waterFragment || start < 0 || end <= start) throw Error("Tiefenprofil des Sees fehlt");
  material.fragmentShader =
    before.slice(0, start) +
    `
 float edgeDepth=clamp(depth/1.6,0.,1.);
 float turbidity=clamp(.11+.61*gravel.y+.24*(1.-gravel.x),0.,1.);
 float reach=depth/max(.46,angle);
 vec3 transmittance=exp(-vec3(2.94,.83,.62)*reach*(.87+.28*turbidity));
 vec3 pebbles=bottom*vec3(.64,1.18,1.09);
 float dune=clamp(.38*gravel.x+.81*broad+.19*sin(p.x*1.35+p.y*.55+a*.61),0.,1.);
 vec3 shallows=mix(vec3(.015,.54,.39),vec3(.033,.77,.57),dune);
 vec3 deeps=mix(vec3(.001,.117,.146),vec3(.001,.325,.305),dune);
 vec3 scatter=mix(shallows,deeps,smoothstep(.18,1.,edgeDepth-.16*broad));
 float shaft=beam*beam*(.18+.82*shelf)*smoothstep(.0,.4,depth);
 vec3 under=(mix(scatter,pebbles,transmittance)+vec3(.095,.28,.19)*shaft)*(.51+.57*sunlit);
 float reflection=.063+fresnel*(.50+.32*smoothstep(.79,.997,1.-angle));
 vec3 c=mix(under,mirror*vec3(.81,1.,1.02),reflection);
` +
    before.slice(end);
  material.needsUpdate = true;
  return () => {
    material.fragmentShader = before;
    material.needsUpdate = true;
  };
}

// Open a saddle above the west bank. Give the second, more distant ridge
// a discontinuous snowline through the gap. Reapply on actual LOD rebuilds.
export function ranges(scene) {
  let last;
  return () => {
    if (last?.parent === scene) return;
    const far = scene.getObjectByName("Schneegrat");
    if (!far) return;
    for (const peak of [scene.getObjectByName("Vorgebirge"), far]) {
      const { geometry: g, material: m } = peak;
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          z = p.getZ(i),
          h = p.getY(i);
        const angle = Math.atan2(x, -z);
        const gap = Math.exp(-((angle + 0.64) ** 2) / 0.088);
        const high = MathUtils.smoothstep(h, 4, 22);
        const teeth = 1 - Math.min(1, Math.abs(angle + 0.615 + 0.05 * Math.sin(24 * angle)) / 0.155);
        const flank = relief(2.4 * x, 1.6 * z + h * 0.5);
        const y =
          peak === far
            ? gap * (5.2 + 10 * teeth + 2.6 * flank) - 4 * Math.exp(-((angle + 0.12) ** 2) / 0.03)
            : gap * (-8.4 + 1.9 * flank);
        p.setY(i, h + high * y);
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
      g.computeBoundingSphere();
      const anchor = "gl_FragColor=vec4(col,1.);";
      if (!m.fragmentShader.includes(anchor)) throw Error("Berghorizont fehlt");
      m.fragmentShader = m.fragmentShader.replace(
        anchor,
        `
       float pass=exp(-pow(abs(atan(rock.x,-rock.z)+.64)*2.56,2.));
       float bank=1.-smoothstep(8.,29.,rock.y+13.*(cloud-.65));
       float backLight=pass*(.28+.72*light);
       vec3 upland=mix(vec3(.09,.232,.226),vec3(.91,.67,.40),backLight);
       vec3 frost=mix(vec3(.285,.391,.61),vec3(1.,.817,.62),.65*light+.28*snow);
       vec3 mistTint=mix(vec3(.51,.682,.81),vec3(.99,.835,.638),pass);
       vec3 haze=mix(mix(upland,frost,tier),mistTint,bank*(.61+.28*tier));
       col=mix(col,haze,pass*(.39+.31*bank));
       gl_FragColor=vec4(col,1.);`,
      );
      m.needsUpdate = true;
    }
    last = far;
  };
}
