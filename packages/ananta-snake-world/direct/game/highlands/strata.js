import { ShaderMaterial } from "three";
import { texture } from "../art/surfaces.js";
import { random } from "../valley.js";
import { daylight } from "../ravine/optics.js";

// Periodic stone field in rock coordinates. Displaced fault lines continue
// across both seams. R height, G fissure occlusion, B moss moisture, A roughness.
export function stoneMap() {
  const size = 128,
    bytes = new Uint8Array(size * size * 4),
    next = random(1989);
  const fields = [4, 8, 16, 32, 64].map((n) => {
    const f = Float32Array.from({ length: n * n }, next);
    return (u, v) => {
      const x = Math.floor(u * n),
        y = Math.floor(v * n),
        tx = u * n - x,
        ty = v * n - y;
      const at = (i, j) => f[(i & (n - 1)) + n * (j & (n - 1))];
      return (
        (at(x, y) * (1 - tx) + at(x + 1, y) * tx) * (1 - ty) +
        (at(x, y + 1) * (1 - tx) + at(x + 1, y + 1) * tx) * ty
      );
    };
  });
  const byte = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255);
  const seam = (t) => Math.max(0, 1 - Math.abs(t - Math.round(t)) * 12);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size;
      const [a, b, c, d, e] = fields.map((sample) => sample(u, v));
      const band = v * 5 + u + 0.48 * a + 0.22 * b + 0.085 * d;
      const split = seam(u * 6 + 0.14 * b + 0.28 * fields[2](u, 0) + 0.16 * c + 0.06 * d);
      const gap = Math.max(seam(band), split * (0.25 + 0.75 * b));
      const wet = 0.38 * a + 0.26 * b + 0.2 * c + 0.16 * d;
      const height =
        0.18 + 0.24 * a + 0.25 * c + 0.16 * d + 0.14 * e - 0.31 * gap + 0.07 * Math.sin(6.283185 * band);
      bytes.set(
        [byte(height), byte(1 - gap), byte(wet), byte(0.16 + 0.48 * e + 0.34 * d)],
        4 * (x + y * size),
      );
    }
  return texture(bytes, size);
}

export function ledgeStone(rock, map) {
  return new ShaderMaterial({
    name: "Glimmerschiefer",
    vertexColors: true,
    vertexShader: rock.vertexShader,
    uniforms: { ...rock.uniforms, sediment: { value: map } },
    fragmentShader:
      daylight +
      `
      uniform sampler2D sediment;
      uniform bool economy;
      varying vec3 vPoint,vNormal,vPigment;
      varying vec2 vBed;
      void main(){
        vec3 p=vPoint, dx=dFdx(p),dy=dFdy(p);
        vec3 n=normalize(vNormal+.29*normalize(cross(dx,dy)));
        vec2 st=vec2(p.x+.69*p.z,p.y-.18*p.z-.105*p.x);
        vec4 slab=texture2D(sediment,st*vec2(.108,.132));
        vec4 vein=texture2D(sediment,vec2(p.z-.47*p.x,p.y+.13*p.x)*vec2(.19,.28)+.17*slab.r);
        vec4 colony=texture2D(sediment,p.xz*.19+.043*p.y+.07*vein.r);
        float fine=colony.a;
        if(!economy)fine=texture2D(sediment,st*.92+.12*slab.b).r;
        float crack=1.-slab.g*mix(vein.g,1.,.32);
        float shelf=smoothstep(.04,.77,n.y);
        float moss=smoothstep(.71,1.14,.44*vBed.y+.64*shelf+.77*colony.b+.62*(fine-.5)-.24*crack);
        float pool=1.-smoothstep(.06,.68,p.y+.41*(colony.b-.5));
        moss*=1.-pool;
        float wet=max(pool,(1.-shelf)*smoothstep(.42,.89,vein.b+.21*crack));
        float h=.16*slab.r+.079*vein.r+.029*fine+.053*moss;
        vec3 sx=cross(dy,n),sy=cross(n,dx);
        float det=dot(dx,sx);
        vec3 slope=sign(det)*(sx*dFdx(h)+sy*dFdy(h))/max(abs(det),.000001);
        n=normalize(n-slope*inversesqrt(1.+2.8*dot(slope,slope)));
        vec3 stone=mix(vec3(.062,.085,.116),vPigment,.42)*(.51+.91*slab.r+.28*fine);
        vec3 growth=mix(vec3(.021,.055,.018),vec3(.265,.331,.074),smoothstep(.23,.82,colony.b+.38*(fine-.47)));
        vec3 base=mix(stone*(1.-.33*wet),growth,moss);
        vec3 view=normalize(cameraPosition-p), sun=normalize(sunDirection);
        float rim=1.-clamp(dot(view,n),0.,1.);
        float key=max(0.,dot(n,normalize(valleyKey)));
        float glancing=max(0.,dot(n,sun));
        float roughness=mix(.52+.38*slab.a,.21,wet);
        float spec=pow(max(0.,dot(n,normalize(sun+view+vec3(.0001)))),mix(90.,6.,roughness));
        vec3 sky=mix(vec3(.151,.213,.305),vec3(.58,.68,.78),.5+.5*n.y);
        vec3 gold=vec3(1.,.73,.39);
        vec3 light=base*(sky+vec3(1.,.88,.71)*key+1.32*gold*glancing);
        light+=gold*(rim*rim*glancing*(.049+.29*moss)+spec*wet*.53)+vec3(.06,.137,.185)*wet*rim;
        light*=vBed.x*(1.-.54*crack);
        vec3 cave=vec3(-24.,2.9,-22.)-p;
        light+=base*vec3(.39,.19,.68)*pow(max(0.,1.-dot(cave,cave)/35.),2.)*(1.-shelf);
        gl_FragColor=vec4(valleyAir(light,p,.22*crack),1.);
        #include <colorspace_fragment>
      }`,
  });
}
