import * as T from "three";
import { relief } from "../biome.js";
import { random } from "../valley.js";

// x, z, summit, half width, depth, bedding slope, lean. Leave a saddle
// above the cascades and the old arch open in front of the western spurs.
const spurs = [
  [-34, -42, 15, 7, 4, 0.28, 2.1],
  [-28, -41, 18.3, 4.7, 3.8, 0.34, 1.9],
  [-25, -39.8, 14.4, 3.9, 3, -0.25, -1],
  [-19.5, -43, 20.4, 5.1, 4.6, -0.38, -1.7],
  [-14, -41, 16.9, 5, 3.8, -0.4, -1.6],
  [-10, -39.7, 13.4, 3.4, 2.7, 0.15, -1],
  [9.4, -40.6, 15.2, 3.1, 3.2, 0.35, 1.7],
  [14.5, -42.4, 20.7, 4.7, 4.2, 0.37, 1],
  [19, -43, 24.5, 4.5, 4.6, -0.32, 1.6],
  [23.6, -42, 21.5, 5, 4, -0.31, -0.9],
  [27.5, -40.4, 18.7, 5.8, 3.5, -0.35, 1.9],
  [34, -41, 13.4, 6.8, 3, 0.21, 1],
  [18.1, -38.5, 16.1, 3.1, 2.3, 0.32, 1.6],
  [22.8, -38, 11.3, 4.6, 2.2, -0.18, 0.4],
];
const tau = 2 * Math.PI;
const beds = [
  [0, 1.17],
  [0.36, 1.03],
  [0.46, 0.98],
  [0.48, 1.07],
  [0.59, 1.02],
  [0.64, 0.8],
  [0.8, 0.85],
  [0.82, 0.94],
  [0.93, 0.89],
  [0.993, 0.75],
  [1, 0.49],
];
const segments = 17;
export function ridge() {
  const next = random(3921),
    pos = [],
    tints = [],
    index = [],
    roots = [];
  for (const [x, z, h, w, d, slope, lean] of spurs) {
    const phase = next() * tau;
    const base = pos.length / 3;
    const centre = x + lean;
    for (const [j, [t, r]] of beds.entries()) {
      for (let k = 0; k < segments; k++) {
        const angle = (tau * k) / segments + phase + 0.13 * t;
        const cut =
          1 +
          0.14 * Math.cos(3 * angle + phase) +
          0.085 * Math.sin(7 * angle + 1.6 * t) +
          0.07 * Math.sin(angle * 5 - t * 3);
        const dx = w * r * cut * Math.sin(angle),
          dz = d * r * cut * Math.cos(angle);
        const px = x + lean * t + dx,
          pz = z + dz;
        const g = relief(4 * px, 4 * pz);
        const y = -2 + (h + 2) * t + t * (dx * slope + g * 0.93);
        pos.push(px, y, pz - 1.6);
        const green = j === 10 || j === 9 || j === 5;
        const pigment = new T.Color(
          green ? (j === 9 ? 0x527332 : 0x96a846) : j === 2 || j === 6 ? 0x273342 : 0x686676,
        );
        tints.push(...pigment.multiplyScalar((0.54 + 0.5 * t) * (0.93 + 0.48 * g + 0.14 * next())).toArray());
        if (j === 9 && k % 2 === 0) roots.push([px, y - 0.12, pz - 1.6, 0.55 + next() * 0.81]);
        if (!j) continue;
        const a = base + (j - 1) * segments + k,
          b = base + (j - 1) * segments + ((k + 1) % segments);
        index.push(a, b, b + segments, a, b + segments, a + segments);
      }
    }
    const cap = pos.length / 3;
    pos.push(centre, h + 0.06, z - 1.6);
    tints.push(...new T.Color(0x73962e).toArray());
    for (let k = 0; k < segments; k++)
      index.push(cap - segments + k, cap - segments + ((k + 1) % segments), cap);
    roots.push([centre, h, z - 1.6, 2.28 + next() * 0.9]);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return { geo, roots };
}

export function escarpment(geo, grain) {
  const mat = new T.ShaderMaterial({
    vertexColors: true,
    uniforms: { grain },
    vertexShader: `
 varying vec3 rock,n,tint;
 varying float depth;
 void main(){
 rock=position; n=normal; tint=color.rgb;
 vec4 p=modelViewMatrix*vec4(position,1.);
 depth=-p.z;
 gl_Position=projectionMatrix*p;
 }`,
    fragmentShader: `
 uniform sampler2D grain;
 varying vec3 rock,n,tint;
 varying float depth;
 void main(){
 vec2 plane=vec2(rock.x+.53*rock.z,rock.y+.17*rock.x);
 float seam=texture2D(grain,plane*vec2(.12,.25)).r;
 float chip=texture2D(grain,plane*vec2(.46,.19)+.13*seam).r;
 float bed=texture2D(grain,plane*vec2(.061,.8)+.22*chip).r;
 float exposure=smoothstep(-.16,.83,dot(normalize(n),normalize(vec3(-.72,.59,.22)))+.6*(chip-.62));
 vec3 c=tint*mix(vec3(.16,.29,.45),vec3(1.46,1.29,.89),exposure);
 c*=.24+.44*seam+.72*chip+.42*bed;
 float haze=1.-exp(-.000042*depth*depth);
 gl_FragColor=vec4(mix(c,vec3(.39,.60,.82),haze),1.);
 #include <colorspace_fragment>
 }`,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.name = "Schichtkämme";
  return mesh;
}
