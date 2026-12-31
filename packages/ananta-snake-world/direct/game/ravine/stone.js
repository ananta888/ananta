import { daylight } from "./optics.js";

// One instance program for the boulders, caps and pillars. Apply inverse
// scale before rotating normals on the flattened, nonuniform clumps.
export const rockVertex = `
 varying vec3 rock,faceNormal,basePigment;
 varying float crest;
 void main(){
  vec4 point=vec4(position,1.);
  vec3 norm=normal;
  basePigment=color.rgb;
  crest=0.;
  #ifdef USE_INSTANCING
   point=instanceMatrix*point;
   mat3 frame=mat3(instanceMatrix);
   vec3 len2=vec3(dot(frame[0],frame[0]),dot(frame[1],frame[1]),dot(frame[2],frame[2]));
   norm=frame*(norm/max(len2,vec3(.00001)));
   basePigment*=instanceColor;
   crest=position.y+.5;
  #endif
  faceNormal=normalize(mat3(modelMatrix)*norm);
  vec4 p=modelMatrix*point;
  rock=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
 }`;

export const rockFragment =
  daylight +
  `
 varying vec3 rock,faceNormal,basePigment;
 varying float crest;
 uniform sampler2D grain;
 uniform bool economy;
 uniform vec2 habitat;
 void main(){
  vec3 n=normalize(faceNormal);
  vec3 viewDir=normalize(cameraPosition-rock);
  vec3 key=normalize(valleyKey);
  vec3 sun=normalize(sunDirection);
  // Two crossed projections keep the joints vertical. The third uses
  // both horizontal axes, so the top of a ledge has a different grain.
  vec2 slope=vec2(rock.x+.43*rock.z,rock.y-.16*rock.x);
  float body=texture2D(grain,slope*vec2(.114,.042)).r;
  float cleft=texture2D(grain,vec2(.31*rock.z-.27*rock.x,.069*rock.y)+body*.072).r;
  float top=texture2D(grain,rock.xz*.19+.036*rock.y).r;
  float chip=texture2D(grain,slope*vec2(.62,.42)+.095*top).r;
  float lichen=top;
  if(!economy){
   lichen=texture2D(grain,(rock.xz+vec2(.18,-.43)*rock.y)*1.24+.09*chip).r;
  }
  float plane=rock.y*.61+.133*rock.x-.09*rock.z+.42*body+.11*chip;
  float aa=fwidth(plane);
  float bedding=(1.-smoothstep(.012,.058+aa,abs(fract(plane)-.5)))*(1.-smoothstep(.16,.48,aa));
  float split=1.-smoothstep(.32,.68,.78*cleft+.22*chip);
  float runoff=1.-smoothstep(.2,2.1,abs(rock.y)+.62*(body-.74));
  float seep=1.-smoothstep(.28,.92,abs(rock.x)*.04+abs(rock.z+26.7)*.22);
  float wet=max(runoff,seep*(.48+.52*split));
  float shelf=smoothstep(.22,.91,n.y);
  float rim=habitat.y*smoothstep(.81,1.05,crest+.22*(body-.7));
  float cover=.65*shelf+.77*rim+.56*habitat.x+.94*(top-.67)+.69*(lichen-.72);
  float moss=smoothstep(.39,.84,cover-.48*runoff-.27*split);
  // Reconstruct tangent-space height differences per visible footprint.
  // Limit perturbation at grazing angles and beyond the first terraces.
  vec3 dx=dFdx(rock),dy=dFdy(rock);
  float h=.063*chip+.085*cleft-.017*bedding+.024*lichen;
  vec3 sx=cross(dy,n),sy=cross(n,dx);
  float area=dot(dx,sx);
  vec3 bump=sign(area)*(dFdx(h)*sx+dFdy(h)*sy)/max(.000001,abs(area));
  n=normalize(n-bump*inversesqrt(1.+6.*dot(bump,bump)));
  float diffuse=max(0.,dot(n,key));
  float grazing=pow(max(0.,1.-clamp(dot(n,viewDir),0.,1.)),3.);
  float back=max(0.,dot(n,sun));
  float spec=pow(max(0.,dot(n,normalize(sun+viewDir+vec3(0.,.0001,0.)))),48.);
  float mineral=.73*body+.27*chip;
  vec3 slate=mix(vec3(.026,.05,.083),vec3(.182,.189,.205),smoothstep(.4,.99,mineral));
  slate=mix(slate,basePigment,.29*(1.-habitat.x));
  slate*=1.-.53*split-.23*wet+.26*bedding;
  vec3 velvet=mix(vec3(.028,.075,.016),vec3(.28,.357,.046),smoothstep(.38,1.,.55*lichen+.45*top));
  vec3 albedo=mix(slate,velvet,moss);
  vec3 fill=mix(vec3(.22,.325,.54),vec3(.56,.64,.76),.5+.5*n.y);
  vec3 lit=albedo*(fill+vec3(1.05,.82,.48)*diffuse);
  lit+=vec3(1.,.66,.25)*((.13+.38*moss)*back*(.20+.80*grazing)+.52*wet*spec);
  lit+=vec3(.115,.19,.25)*grazing*wet;
  float drift=(1.-smoothstep(3.,10.,abs(rock.y-7.)))*smoothstep(28.,45.,-rock.z)*top;
  gl_FragColor=vec4(valleyAir(lit,rock,drift),1.);
  #include <colorspace_fragment>
 }`;
