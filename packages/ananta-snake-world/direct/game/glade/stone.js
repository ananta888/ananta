import { daylight } from "../ravine/optics.js";
import { cleavage } from "./cleavage.js";

// The cave lamp can illuminate the inner walls and the lip of the entrance.
// Its irradiance must die away behind both walls, including their roofs.
export const gate = { x: -20.4, center: -22, half: 2.35, roof: 5.25 };
export const fragment =
  daylight +
  `
 varying vec3 vPoint,vNormal,vPigment;
 varying vec2 vBed;
 uniform sampler2D grain,plates;
 uniform bool economy;
 float opening(vec3 p){
    float portal=1.-smoothstep(${gate.x},${gate.x + 1.25},p.x);
    float sides=1.-smoothstep(${gate.half},${gate.half + 0.7},abs(p.z-(${gate.center}.0)));
    float lintel=1.-smoothstep(${gate.roof - 1},${gate.roof},p.y);
    return portal*sides*lintel;
 }
 void main(){
   vec3 p=vPoint;
   vec3 facet=normalize(cross(dFdx(p),dFdy(p)));
   vec3 n=normalize(mix(vNormal,facet,.46));
   vec3 axis=abs(n);axis*=axis;axis*=axis;axis/=max(.001,axis.x+axis.y+axis.z);
   vec3 V=normalize(cameraPosition-p);
   vec2 wall=vec2(p.x+.53*p.z,p.y+.13*p.x-.21*p.z);
   float mass=texture2D(grain,wall*vec2(.17,.043)).r;
   float scatter=texture2D(grain,p.xz*.164+wall*.082).r;
   vec3 tile=p*vec3(.39,.229,.39);
   tile.y+=.072*p.x-.033*p.z+.19*mass;
   vec4 a=texture2D(plates,tile.zy);
   vec4 b=texture2D(plates,tile.xz);
   vec4 c=texture2D(plates,tile.xy);
   vec4 layer=a*axis.x+b*axis.y+c*axis.z;
   vec3 micro=vec3(0.,a.g-.5,a.r-.5)*axis.x+vec3(b.r-.5,0.,b.g-.5)*axis.y+vec3(c.r-.5,c.g-.5,0.)*axis.z;
   float smoothRock=smoothstep(.57,.84,layer.b);
   float slope=smoothstep(.21,.89,n.y);
   float wet=1.-smoothstep(.0,.48,p.y+.21*(mass-.72));
   float colony=texture2D(grain,p.xz*.65+wall*.13+mass*.14).r;
   float lobe=.63*vBed.y+.47*slope+1.46*(scatter-.79)+.76*(colony-.73)+.35*(smoothRock-.5);
   float fuzz=max(.086,.7*fwidth(lobe));
   float cover=smoothstep(.755-fuzz,.755+fuzz,lobe)*(1.-wet);
   float veins=layer.b;
   if(!economy){
     vec4 flint=texture2D(plates,vec2(wall.x-.96*p.z,wall.y+.45*p.z)*1.43);
     veins=mix(veins,flint.b,.32);
     micro+=.23*vec3(flint.r-.5,flint.g-.5,.5-flint.r);
   }
   n=normalize(n+(micro-dot(micro,n)*n)*(.66+.24*wet));
   float crack=smoothstep(.31,.77,veins+.38*(mass-.75));
   vec3 mineral=mix(vec3(.051,.077,.113),vPigment,.45)*(.55+.97*veins+.24*mass);
   vec3 growth=mix(vec3(.018,.056,.014),vec3(.212,.293,.034),smoothstep(.48,.98,.62*colony+.38*veins));
   vec3 albedo=mix(mineral*(1.-.33*wet),growth,cover);
   float rough=clamp(layer.a-.39*wet+.1*cover,.25,.96);
   vec3 sun=normalize(sunDirection);
   float rim=pow(1.-clamp(dot(n,V),0.,1.),3.);
   float key=max(0.,dot(normalize(valleyKey),n));
   float west=max(0.,dot(sun,n));
   vec3 gold=vec3(1.,.697,.384);
   vec3 ambient=mix(vec3(.125,.212,.343),vec3(.69,.75,.86),.5+.5*n.y);
   float shade=vBed.x*(.52+.48*crack);
   vec3 lit=albedo*(ambient+gold*west*1.35+vec3(.93,.8,.58)*key)*shade;
   float spec=pow(max(0.,dot(n,normalize(sun+V+vec3(0.,.0001,0.)))),mix(106.,10.,rough));
   lit+=gold*shade*(.31*west*cover*rim+.53*spec*(1.-rough));
   lit+=vec3(.058,.136,.185)*wet*rim;
   vec3 cave=vec3(-24.,2.9,-22.)-p;
   float aperture=opening(p)*max(0.,1.-dot(cave,cave)/49.);
   lit+=albedo*vec3(.54,.196,.83)*aperture*(.23+max(0.,dot(n,normalize(cave+vec3(.0001)))));
   gl_FragColor=vec4(valleyAir(lit,p,.29*(1.-crack)),1.);
   #include <colorspace_fragment>
 }`;

export function stone(scene) {
  const mat = scene.getObjectByName("Bruchwand").material;
  const old = mat.fragmentShader;
  const map = cleavage();
  mat.uniforms.plates = { value: map };
  mat.fragmentShader = fragment;
  mat.needsUpdate = true;
  return () => {
    mat.fragmentShader = old;
    delete mat.uniforms.plates;
    mat.needsUpdate = true;
    map.dispose();
  };
}
