import * as T from "three";
import { relief } from "../biome.js";
import { ridge, escarpment } from "../terraces/ridge.js";

// Split the skyline along inclined faults, using exactly the same warp
// for the planting points and the underlying rock. Keep the low foot fixed.
function strata(x, y, z) {
  const t = T.MathUtils.smoothstep(y, 4, 22);
  const cut = relief(5 * x + 88, 3 * z);
  const seam = Math.sin(0.94 * x + 0.37 * z - 0.16 * y);
  const lip = 0.27 * Math.sin(1.7 * y + 0.41 * x) + 0.21 * Math.sin(3.2 * y - 0.14 * x);
  return [
    x + t * (0.85 * cut + 0.4 * seam),
    y + t * (1.46 * cut + 0.71 * seam),
    z + t * (lip - 0.85 * Math.abs(cut)),
  ];
}

export function upland(grain) {
  const { geo, roots } = ridge();
  const { position: p, color: c } = geo.attributes;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = strata(p.getX(i), p.getY(i), p.getZ(i));
    p.setXYZ(i, x, y, z);
    const fault = relief(x * 7.1 + y * 0.4, z * 3.1 + y * 1.6);
    const ore = 0.92 + 0.48 * fault;
    c.setXYZ(i, c.getX(i) * ore, c.getY(i) * ore, c.getZ(i) * (0.94 + 0.31 * fault));
  }
  geo.computeVertexNormals();
  const rock = escarpment(geo, grain);
  const anchor = "float haze=";
  if (rock.material.fragmentShader.split(anchor).length !== 2) throw Error("Felsprofil fehlt");
  rock.material.fragmentShader = rock.material.fragmentShader.replace(
    anchor,
    `
 // Broken wet clefts, lighter tilted sediment seams and moss on ledges.
 float seamY=rock.y*.57+rock.x*.17-.23*seam+.22*chip;
 float dip=abs(fract(seamY)-.5);
 float aa=max(.002,fwidth(seamY));
 float strata=(1.-smoothstep(.012,.06+aa,dip))*(1.-smoothstep(.14,.55,aa));
 float wet=1.-smoothstep(.43,.69,chip+.17*bed);
 c*=1.-.33*wet+.25*strata;
 float shelf=smoothstep(.35,.8,normalize(n).y)*smoothstep(.53,.86,seam);
 c=mix(c,vec3(.081,.158,.037)*(.47+exposure),.59*shelf);
 float haze=`,
  );
  return { rock, roots: roots.map(([x, y, z, s]) => [...strata(x, y, z), s]) };
}
