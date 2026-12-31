import { confluence } from "../watershed/mouths.js";

// Advect two scales of the very same noise field across both meshes.
// A narrow tongue of foam breaks up along its edges and disperses in the lake.
const join = `
vec3 meeting(vec2 p,float clock,sampler2D field){
 vec2 drift=vec2(p.x,p.y-.86*clock);
 float roll=texture2D(field,drift*vec2(.31,.14)).r;
 drift.x+=.12*sin(2.4*drift.y+4.*roll)+.17*roll;
 float striae=texture2D(field,drift*vec2(.97,.36)).g;
 float broken=texture2D(field,drift*vec2(2.11,1.42)+roll*.21).r;
 float light=sin(drift.y*14.+roll*12.+striae*7.);
 float lace=smoothstep(.81,.985,broken*.56+striae*.34+.08*light+.08*roll);
 vec3 tide=mix(vec3(.009,.10,.118),vec3(.132,.53,.427),.56*roll+.29*striae+.09*light);
 return mix(tide,vec3(.62,.85,.77),lace*.64);
}`;
function change(src, from, to) {
  if (!src.includes(from)) throw Error("Wasserübergang fehlt");
  return src.replaceAll(from, to);
}
export function exchange(pond, stream) {
  const lake = pond.fragmentShader,
    flow = stream.fragmentShader;
  let l = change(lake, confluence, join);
  l = change(l, "meeting(p,time)", "meeting(p,time,grain)");
  l = change(
    l,
    "float spread=1.-smoothstep(.007,.062,band);",
    `
   float foamFront=.085+.027*sin(d.x*3.1+crest*.48)+.011*crossWind;
   float spread=1.-smoothstep(.008,max(.036,foamFront),band);`,
  );
  let s = change(flow, confluence, join);
  s = change(
    s,
    "col=mix(col,meeting(at.xz,time),1.-smoothstep(.007,.064,margin-1.));",
    `
 if(margin<1.135){
  float tongue=.095+.024*sin(at.x*3.1+roll)+.014*(fleck-.5);
  col=mix(col,meeting(at.xz,time,grain),1.-smoothstep(.008,tongue,margin-1.));
 }`,
  );
  pond.fragmentShader = l;
  stream.fragmentShader = s;
  pond.needsUpdate = stream.needsUpdate = true;
  return () => {
    pond.fragmentShader = lake;
    stream.fragmentShader = flow;
    pond.needsUpdate = stream.needsUpdate = true;
  };
}
