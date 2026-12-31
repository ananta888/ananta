import { daylight } from "../ravine/optics.js";

// One advected curtain program for the existing three layers at each
// source. Split streams at the crest and widen the foam at actual shelves.
export const curtain =
  daylight +
  `
 uniform float time;
 uniform sampler2D grain;
 varying vec2 st;
 varying vec3 worldPos;
 varying float offset;
 void main(){
  float v=st.y;
  float fall=sqrt(max(.002,1.-v));
  float travel=time*(.47+.013*offset)-fall;
  float across=st.x+.018*sin(19.*v+offset+time*1.52);
  float phase=offset*.49+worldPos.x*.063;
  float mainFlow=texture2D(grain,vec2(.83*across+phase,.064*travel+phase)).r;
  float stream=across+.19*fall*(mainFlow-.72);
  float streak=texture2D(grain,vec2(2.61*stream+phase,.095*travel)).r;
  float foam=texture2D(grain,vec2(.88*stream+phase,travel*.76)).r;
  float crest=smoothstep(.86,1.,v);
  float toe=1.-smoothstep(.0,.26,v-.22*(foam-.72));
  float shelf=worldPos.x< -3.?.36:worldPos.x<1.?.55:.25;
  float edge=min(abs(worldPos.x+9.),min(abs(worldPos.x+1.2),abs(worldPos.x-4.1)));
  float stepMist=(1.-smoothstep(.0,.09,abs(v-shelf+.16*(foam-.75))))*step(-30.,worldPos.z)*(1.-smoothstep(.96,1.66,edge));
  float mist=max(toe,.87*stepMist);
  float width=.335+.136*fall+.13*mist+.089*sin(offset*4.3);
  float shoulder=abs(stream-.5)+.19*(.77-streak);
  float veil=1.-smoothstep(width-.114,width+.035,shoulder);
  float channel=.52*streak+.48*mainFlow;
  float density=smoothstep(.47,.887,channel+.138*(foam-.72));
  float threads=stream*134.+travel*4.+mainFlow*11.;
  float ribs=sin(threads)*(1.-smoothstep(.65,3.,fwidth(threads)));
  float sunSide=smoothstep(.18,.92,1.-across+.29*(streak-.7));
  float depth=clamp(.19+.58*density+.31*mist+.13*crest+.09*ribs,0.,1.);
  vec3 cool=mix(vec3(.019,.084,.144),vec3(.412,.741,.833),depth);
  vec3 bright=mix(vec3(.664,.844,.988),vec3(1.,.928,.74),sunSide*(.5+.45*crest));
  vec3 c=mix(cool,bright,smoothstep(.49,.95,depth+.2*(foam-.73)));
  gl_FragColor=vec4(valleyAir(c,worldPos,.45*mist),veil*min(.92,.075+.66*density+.23*mist+.102*crest));
  #include <colorspace_fragment>
 }`;
