import { DoubleSide, ShaderMaterial } from "three";
import { daylight } from "../ravine/optics.js";

// One advected noise field on both sides of each lip. The same flow
// coordinate drives crest, spray and the finer strands in detail mode.
export function veil(uniforms, economy) {
  const material = new ShaderMaterial({
    uniforms: { time: uniforms.time, grain: uniforms.grain, economy },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `
      attribute vec4 current;
      varying vec4 run;
      varying vec2 lane;
      varying vec3 shore;
      void main(){
        lane=uv; run=current; shore=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:
      daylight +
      `
      uniform sampler2D grain;
      uniform float time;
      uniform bool economy;
      varying vec4 run;
      varying vec2 lane;
      varying vec3 shore;
      void main(){
        float phase=run.x;
        float age=lane.y-time;
        float u=lane.x;
        float width=run.y;
        float fold=texture2D(grain,vec2(phase+u*.8,age*.17)).r;
        float r=u+.095*(fold-.72)+.014*sin(phase+lane.y*4.+u*12.);
        vec2 st=vec2(phase+r*width,.29*age);
        float thread=texture2D(grain,st*vec2(1.34,.66)).r;
        float churn=texture2D(grain,vec2(st.x*.68,age*.93+phase)).g;
        float fine=thread;
        if(!economy)fine=texture2D(grain,vec2(3.43*st.x,.48*age)+.12*fold).r;
        float depth=smoothstep(.47,.95,.48*thread+.31*fold+.21*fine);
        float border=abs(2.*r-1.);
        float fringe=(1.-smoothstep(.52,.98,border+.54*(.73-thread)));
        float strike=smoothstep(.22,.96,run.w+.66*(churn-.6));
        float lace=clamp(strike+.44*smoothstep(.61,.95,churn)+.31*(fine-.7),0.,1.);
        vec3 n=normalize(cross(dFdx(shore),dFdy(shore)));
        float light=max(0.,dot(n,normalize(valleyKey)));
        float shaft=smoothstep(-.8,.85,sin(.41*shore.x-.25*shore.y+phase)+.44*light);
        vec3 sun=mix(vec3(.57,.77,.94),vec3(1.,.876,.674),shaft);
        vec3 clear=mix(vec3(.014,.11,.17),vec3(.11,.47,.54),depth);
        float density=clamp(depth*(.76-.49*run.z)+.68*lace,0.,1.);
        vec3 lit=mix(clear,sun,density);
        float opacity=fringe*clamp(.19+.63*depth+.58*lace+.42*run.z,.15,.98);
        gl_FragColor=vec4(valleyAir(lit,shore,.46*lace),opacity);
        #include <colorspace_fragment>
      }`,
  });
  material.forceSinglePass = true;
  return material;
}
