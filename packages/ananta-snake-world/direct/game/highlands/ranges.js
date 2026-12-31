import { BufferGeometry, DoubleSide, Float32BufferAttribute, MathUtils, Mesh, ShaderMaterial } from "three";
import { relief } from "../biome.js";
import { random } from "../valley.js";
import { daylight } from "../ravine/optics.js";
const { sin, cos, abs, PI } = Math;

// Sample the two sides of each pass. The ridges overlap in projection but
// have distinct ground footprints. Positive bearings are east of the falls.
const profiles = [
  [54, 7, [-1.25, 16, -0.98, 14, -0.79, 10, -0.58, 12, -0.46, 8, -0.31, 16, -0.12, 12]],
  [66, 10, [-1.25, 18, -0.95, 14, -0.76, 20, -0.57, 14, -0.42, 17, -0.25, 22, -0.12, 16]],
  [81, 11, [-1.25, 20, -0.91, 24, -0.77, 21, -0.6, 27, -0.41, 19, -0.22, 23, -0.12, 21]],
];
function altitude(a, knots) {
  for (let i = 2; i < knots.length; i += 2)
    if (a <= knots[i]) {
      const f = MathUtils.smoothstep(a, knots[i - 2], knots[i]);
      return knots[i - 1] + f * (knots[i + 1] - knots[i - 1]);
    }
  return knots.at(-1);
}

function ridgeGeometry() {
  const p = [],
    color = [],
    idx = [],
    trees = [],
    next = random(25263);
  const point = (x, y, z, tier, groove, crown) => {
    p.push(x, y, z);
    color.push(tier, groove, crown);
  };
  const columns = 108;
  const section = [
    [0, -0.08],
    [0.15, 0.22],
    [0.26, 0.59],
    [0.38, 0.67],
    [0.41, 0.84],
    [0.53, 1],
    [0.71, 0.78],
    [0.91, 0.37],
    [1, -0.12],
  ];
  for (const [tier, [radius, width, knots]] of profiles.entries()) {
    for (let i = 0; i <= columns; i++) {
      const t = i / columns,
        a = -1.42 + 1.41 * t,
        fade = MathUtils.smoothstep(Math.min(t, 1 - t), 0, 0.115);
      const h =
        altitude(a, knots) +
        1.4 * sin(27 * a + tier) +
        2.7 * relief(186 * a, 77 * tier) +
        1.1 * relief(482 * a, 34 * tier);
      for (const [j, [u, v]] of section.entries()) {
        const fold = relief(264 * a + 2 * u, 15 * u + 63 * tier);
        const r = radius + width * u + 1.26 * sin(17 * a + 2 * tier) + fold;
        const y = -1.4 + fade * (v * h + 1.64 * fold + relief(671 * a, 33 * u));
        const x = sin(a) * r,
          z = -cos(a) * r;
        point(x, y, z, tier, fold, -1);
        if (i && j) {
          const k = p.length / 3 - 1,
            q = k - section.length;
          idx.push(q - 1, k - 1, q, q, k - 1, k);
        }
        // Keep the root at an actual crest or shoulder vertex, in both LODs.
        if ((j === 5 || j === 3) && y > 5 && next() < (j === 5 ? 0.87 : 0.42)) trees.push(p.length / 3 - 1);
      }
    }
  }
  // Bent interlocking sprays use the actual leaf cutout. Neither axis
  // follows the camera. The foot of each fan is rooted in the slope.
  function crown([x, y, z, tier, fold], fine) {
    const radius = (fine ? 0.63 : 1.04) * (0.62 + 0.71 * next());
    const height = radius * (1.12 + next() * 1.45 - tier * 0.08);
    const theta = next() * PI;
    for (let arm = 0; arm < 2; arm++) {
      const a = theta + arm * 1.54;
      const start = p.length / 3,
        lean = 0.14 + 0.26 * next();
      for (let j = 0; j < 3; j++) {
        const span = (j - 1) * radius,
          bend = j === 1 ? radius * 0.28 : 0;
        for (let top = 0; top <= 1; top++) {
          const dx = span * cos(a) - bend * sin(a) + top * height * lean;
          const dz = span * sin(a) + bend * cos(a);
          point(
            x + dx,
            y + (top ? height * (1.05 - 0.19 * abs(j - 1)) : -0.48),
            z + dz,
            tier,
            fold,
            j * 2 + top,
          );
        }
        if (j) {
          const k = start + 2 * j;
          idx.push(k - 2, k, k - 1, k - 1, k, k + 1);
        }
      }
    }
  }
  // The secondary crown bases interpolate along actual edges. A horizontal
  // offset alone would leave the downslope half of a thicket suspended.
  function rootOnEdge(vertex, offset) {
    const i = vertex * 3,
      j = (vertex + offset) * 3;
    const u = offset === 0 ? 0 : 0.26 + 0.36 * next();
    const at = (k) => p[i + k] + (p[j + k] - p[i + k]) * u;
    return [at(0), at(1), at(2), color[i], color[i + 1]];
  }
  for (const k of trees) crown(rootOnEdge(k, 0), false);
  const compact = idx.length;
  for (const k of trees) for (const edge of [1, -section.length]) crown(rootOnEdge(k, edge), true);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(p, 3));
  geo.setAttribute("band", new Float32BufferAttribute(color, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return { geo, compact };
}
export function ridgeForest(map, atlas) {
  const { geo, compact } = ridgeGeometry();
  const mat = new ShaderMaterial({
    name: "Staffellicht",
    side: DoubleSide,
    uniforms: { sediment: { value: map }, leaves: { value: atlas } },
    vertexShader:
      daylight +
      `
   attribute vec3 band;
   varying vec3 dye,world;
   varying float grove; varying vec2 leaf;
   void main(){
     world=position;
     vec3 key=normalize(valleyKey);
     float sun=max(0.,dot(normal,key));
     float contour=.44+.44*sun+.21*normal.y+.2*band.y;
     grove=step(0.,band.z);
     leaf=vec2(.5*floor(band.z*.5),mod(band.z,2.));
     float height=leaf.y*grove;
     vec3 exposed=mix(vec3(.048,.092,.146),vec3(.195,.206,.187),sun);
     float shelf=smoothstep(.22,.91,normal.y+band.y*.36);
     vec3 heath=mix(vec3(.021,.071,.061),vec3(.151,.238,.082),contour);
     vec3 wood=mix(vec3(.008,.025,.031),vec3(.145,.213,.062),height*height);
     vec3 body=mix(mix(exposed,heath,shelf),wood,grove)*(.57+.79*contour);
     float low=1.-smoothstep(5.,22.,position.y);
     float sunward=againstSun(normalize(world-cameraPosition));
     vec3 air=mix(vec3(.36,.51,.73),vec3(.92,.715,.49),sunward*.79);
     float dist=length(world-cameraPosition);
     float fade=.055+.073*band.x+.15*low+min(.31,dist*.0022);
     dye=mix(body,air,fade)+vec3(.24,.145,.05)*max(0.,height)*sunward*sun;
     gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
    fragmentShader: `
   varying vec3 dye,world;
   varying float grove; varying vec2 leaf;
   uniform sampler2D sediment,leaves;
   void main(){
     vec4 stratum=texture2D(sediment,vec2(world.x-.37*world.z,world.y+.13*world.x)*.084);
     vec4 sprig=texture2D(leaves,leaf);
     if(grove>.5 && sprig.a<.32)discard;
     float face=.69+.38*stratum.r+.14*stratum.g;
     gl_FragColor=vec4(dye*mix(face,.81+.32*sprig.r,grove),1.);
     #include <colorspace_fragment>
   }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.name = "Hochwald";
  return {
    mesh,
    quality(low) {
      geo.setDrawRange(0, low ? compact : geo.index.count);
    },
  };
}
