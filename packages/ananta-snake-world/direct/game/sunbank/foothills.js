import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from "three";
import { relief } from "../biome.js";

// Two receding spurs over the northwest valley, beyond the walkable map.
// Cross sections have a convex crest and a return slope visible in flight.
export function foothills() {
  const p = [],
    tint = [],
    index = [];
  for (let ridge = 0; ridge < 2; ridge++) {
    const start = p.length / 3,
      rows = 10;
    for (let i = 0; i <= 104; i++) {
      const t = i / 104;
      const theta = -1.42 + 1.23 * t;
      const spur = ridge ? Math.exp(-((theta + 0.82) ** 2) * 14) : Math.exp(-((theta + 0.34) ** 2) * 24);
      const h =
        10 +
        ridge * 5 +
        12 * spur +
        2.6 * Math.cos(21 * theta + 3 * ridge) +
        2.3 * relief(132 * theta, 72 * ridge);
      for (let j = 0; j <= rows; j++) {
        const s = j / rows;
        const cut = relief(198 * theta + 4 * s, 12 * s + 9 * ridge);
        const run = 52 + ridge * 12 + 16 * s + 1.42 * Math.sin(13 * theta) + cut;
        const hip = 0.63 + 0.046 * Math.cos(22 * theta);
        const y =
          -2 +
          Math.sin(Math.PI * t) ** 0.4 *
            (h * (1 - Math.abs(hip - s) / (s <= hip ? hip : 1 - hip)) +
              2.54 * cut +
              relief(theta * 534, s * 26));
        p.push(run * Math.sin(theta), y, -run * Math.cos(theta));
        tint.push(ridge, cut);
        if (!i || !j) continue;
        const d = start + i * (rows + 1) + j;
        index.push(d - rows - 2, d - 1, d - rows - 1, d - rows - 1, d - 1, d);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(p, 3));
  geo.setAttribute("strata", new Float32BufferAttribute(tint, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mat = new ShaderMaterial({
    side: DoubleSide,
    vertexShader: `
    attribute vec2 strata;
    varying vec3 pigment;
    void main(){
      float t=strata.x;
      float sun=smoothstep(-.24,.7,dot(normal,normalize(vec3(-.84,.39,-.65))));
      float fleck=.5+.5*strata.y;
      float gap=1.-smoothstep(6.,22.+t*4.,position.y);
      vec3 forest=mix(vec3(.021,.101,.116),vec3(.236,.326,.128),sun*fleck);
      vec3 face=mix(forest,vec3(.206,.246,.375),.38*t);
      vec3 vapor=mix(vec3(.48,.638,.725),vec3(.973,.751,.432),sun*.52);
      pigment=mix(face,vapor,clamp(.17+.16*t+.57*gap+.15*strata.y,0.,.91));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader: `varying vec3 pigment;
    void main(){
      gl_FragColor=vec4(pigment,1.);
      #include <colorspace_fragment>
    }`,
  });
  const m = new Mesh(geo, mat);
  m.name = "Talausläufer";
  return m;
}
