import { Mesh, ShaderMaterial, DoubleSide } from "three";
import { daylight } from "../ravine/optics.js";
import { waterways } from "./courses.js";

// One batch for both lips and pools. The parent owns the pause clock and
// noise texture. Advect spray along the flight time of each parabola.
const vertexShader = `
  attribute vec2 course;
  attribute float seed;
  varying vec2 band, kind;
  varying float phase;
  varying vec3 point;
  void main(){
    band=uv; kind=course; phase=seed; point=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const fragmentShader =
  daylight +
  `
  uniform float time;
  uniform sampler2D grain;
  varying vec2 band, kind;
  varying float phase;
  varying vec3 point;
  void main(){
    float u=band.x, t=band.y, pool=kind.x;
    float clock=time*(.47+.034*sin(phase));
    float path=t-clock;
    float crest=1.-smoothstep(.0,.28,t);
    float impact=smoothstep(.71,1.,t);
    vec2 sampleAt=vec2(u*kind.y*.53+phase,.104*path+phase);
    float current=texture2D(grain,sampleAt).r;
    float rill=u+.18*(current-.74)*t+.023*sin(phase+t*9.+clock*4.);
    float streak=texture2D(grain,vec2(rill*kind.y*1.9+phase,.16*path)).r;
    float bubbles=texture2D(grain,vec2(1.7*rill+phase,.86*path)).r;
    float edge=abs(rill-.5)+.19*(.76-streak);
    float feather=1.-smoothstep(.31,.506,edge);
    float ribbons=smoothstep(.48,.97,.48*current+.52*streak);
    float lace=smoothstep(.47,.89,bubbles);
    float thread=kind.y*55.*rill+path*7.+phase;
    float glint=cos(thread)*(1.-smoothstep(.64,3.1,fwidth(thread)));
    float foam=clamp(.65*impact+.27*crest+.62*lace-.29,0.,1.);
    float sun=clamp(.83-.58*u+.25*sin(phase),.15,1.);
    vec3 stream=mix(vec3(.026,.12,.19),vec3(.39,.73,.89),ribbons);
    vec3 white=mix(vec3(.73,.88,1.),vec3(1.,.945,.84),sun);
    float light=clamp(.58*ribbons+.74*foam+.09*glint+.16*sun,0.,1.);
    vec3 sheet=mix(stream,white,light);
    vec3 eddy=mix(vec3(.014,.24,.286),vec3(.23,.71,.72),lace);
    vec3 basin=mix(eddy,white,clamp(.86*crest+.2*impact+.38*foam,0.,1.));
    float alpha=feather*mix(clamp(.27+.67*ribbons+.37*foam,.21,.97),.97,pool);
    gl_FragColor=vec4(valleyAir(mix(sheet,basin,pool),point,.34*foam),alpha);
    #include <colorspace_fragment>
  }`;
export function streams(source) {
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: source.material.uniforms,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  material.forceSinglePass = true;
  const mesh = new Mesh(waterways(), material);
  mesh.name = "Stufenläufe";
  mesh.renderOrder = source.renderOrder;
  return mesh;
}
