import { daylight } from "./optics.js";
import { lakeLight } from "../art/canopy/lake.js";

// Keep the verified compact bank reflection and the planar render in detail.
// Both use the same three-wave vertex displacement and waterline as Passage.
const entry = lakeLight.indexOf("void main(){");
if (entry < 0 || !lakeLight.slice(0, entry).includes("vec3 banks(")) throw Error("Uferspiegel fehlt");
export const waterFragment =
  lakeLight.slice(0, entry) +
  daylight +
  `
uniform sampler2D catchment;
uniform vec4 gridUV;
void main(){
 vec2 p=lake.xz;
 vec3 ray=normalize(lake-cameraPosition);
 vec2 uv=vec2(.073*p.x+.038*p.y,.174*p.y-.043*p.x);
 float a=texture2D(grain,uv*.47+vec2(.017,.041)*time).r;
 float b=texture2D(grain,vec2(uv.y,-uv.x)*.85+vec2(.041,-.015)*time).r;
 float broad=texture2D(grain,p*.043+time*.003).r-.72;
 // Filter wave crests before they get narrower than a pixel.
 float phase=dot(p,vec2(2.63,13.4))+8.*a+5.*b+time*2.7;
 float crossPhase=dot(p,vec2(-8.1,6.6))+9.*b+time*1.6;
 float crest=sin(phase)*(1.-smoothstep(.8,3.14,fwidth(phase)));
 float crossWind=sin(crossPhase)*(1.-smoothstep(.8,3.14,fwidth(crossPhase)));
 vec3 n=normalize(swell+vec3(.049*(a-.73)+.012*crossWind,0.,.017*crest+.05*(b-.73)));
 vec3 r=reflect(ray,n);
 vec3 mirror;
 if(simpleSky) mirror=banks(lake,r);
 else{
  vec4 clip=mirrorVP*vec4(lake,1.);
  vec2 coord=clip.xy/max(.0001,clip.w)*.5+.5+vec2(.18,.29)*n.xz;
  mirror=texture2D(mirrorMap,clamp(coord,.001,.999)).rgb;
 }
 vec2 bedUV=p*gridUV.xy+gridUV.zw;
 vec4 bed=texture2D(catchment,bedUV);
 float depth=max(0.,1.6-2.*bed.r);
 float angle=clamp(dot(n,-ray),0.,1.);
 float grazing=pow(1.-angle,5.);
 float fresnel=waterF0+(1.-waterF0)*grazing;
 float sunlit=.39+.61*bed.g;
 float shelf=1.-smoothstep(.025,1.27,depth);
 vec2 gravel=bed.ba;
 if(!simpleSky){
  vec3 through=refract(ray,n,.75);
  vec2 travel=through.xz*depth/max(.3,-through.y);
  gravel=texture2D(catchment,bedUV+travel*gridUV.xy).ba;
 }
 vec3 bottom=mix(vec3(.145,.183,.154),vec3(.59,.53,.27),gravel.x);
 bottom=mix(bottom,vec3(.052,.109,.138),gravel.y*.84);
 float channel=max(.0,abs(a-b+.073*crest+.055*crossWind));
 float beam=1.-smoothstep(.0,.046+min(.061,fwidth(channel)),channel);
 float lightWeb=beam*beam*shelf*sunlit*(1.-smoothstep(.13,.5,fwidth(channel)));
 bottom+=vec3(.31,.53,.39)*lightWeb;
 vec3 transmit=exp(-absorption*depth/max(.34,angle));
 vec3 scatter=mix(vec3(.001,.105,.15),vec3(.004,.386,.333),smoothstep(.15,.93,shelf+.24*broad+.19*bed.b));
 vec3 under=mix(scatter,bottom,transmit)*sunlit*(.91+.51*broad+.16*bed.b);
 // Surface reflection strengthens towards the horizon. Keep enough
 // underwater scattering to read the depth at the near shore.
 vec3 c=mix(under,mirror,.075+.72*fresnel);
 float light=max(0.,dot(r,normalize(sunDirection)));
 float shimmer=(.41+.59*smoothstep(-.4,.74,crest+crossWind))*sunlit;
 c+=vec3(1.,.71,.32)*shimmer*(1.68*pow(light,670.)+.12*pow(light,38.));
 // Actual paired lamps at the north landing.
 float dist=(-19.6-p.y)/min(-.001,r.z);
 float lamp=(1.-smoothstep(.04,.40,abs(abs(p.x+dist*r.x)-1.72)))*
            (1.-smoothstep(.19,1.3,abs(r.y*dist-2.2)));
 c+=vec3(1.,.49,.12)*lamp*smoothstep(.0,.52,-r.z);
 float lace=1.-smoothstep(.013,.18,abs(depth+.033*crest+.18*(b-.72)));
 c=mix(c,vec3(.71,.91,.85)*sunlit,.48*lace*smoothstep(.57,.98,a+.13*crossWind));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;
