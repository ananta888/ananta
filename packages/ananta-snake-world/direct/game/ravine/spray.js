import { daylight } from "./optics.js";

// Only the existing five curved banks of drifting vapour. The opacity
// fades near the observer, at mesh edges and below the splash line.
export const vapourFragment =
  daylight +
  `
 varying vec2 band;
 varying vec3 rock;
 uniform sampler2D grain;
 uniform float time;
 void main(){
 vec2 uv=rock.xy*vec2(.045,.147)+rock.z*.081;
 float mass=texture2D(grain,uv-vec2(.014,.019)*time).r;
 float wisp=texture2D(grain,uv*2.74+.13*mass+vec2(.018,-.028)*time).r;
 vec3 d=rock-cameraPosition;
 float nearFade=smoothstep(2.,11.,length(d));
 float scatter=againstSun(d*inversesqrt(max(dot(d,d),.00001)));
 float edge=4.*band.x*(1.-band.x)*max(0.,1.-band.y*band.y);
 float suspended=smoothstep(.48,.91,.61*mass+.39*wisp);
 float splash=1.-smoothstep(2.1,7.1,rock.y);
 float density=edge*edge*nearFade*suspended*(.72+.35*splash);
 float alpha=1.-exp(-density);
 vec3 shade=mix(vec3(.4,.61,.8),vec3(.86,.95,1.),wisp);
 vec3 sun=vec3(1.,.805,.52)*scatter*(.25+.64*mass);
 gl_FragColor=vec4(shade+sun,alpha);
 #include <colorspace_fragment>
 }`;
