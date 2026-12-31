import { ShaderMaterial } from "three";
import { daylight } from "../ravine/optics.js";

// The lip and joint depth come from geometry. Use two world projections for
// mineral breakup, with a separate horizontal patch mask for moss colonies.
export function mineral(grain, economy) {
  return new ShaderMaterial({
    name: "Schieferbruch",
    vertexColors: true,
    uniforms: { grain, economy },
    vertexShader: `
    varying vec3 vPoint,vNormal,vPigment;
    varying vec2 vBed;
    void main(){
      vPoint=position;
      vNormal=normal;
      vPigment=color;
      vBed=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    fragmentShader:
      daylight +
      `
    varying vec3 vPoint,vNormal,vPigment;
    varying vec2 vBed;
    uniform sampler2D grain;
    uniform bool economy;
    void main(){
      vec3 p=vPoint;
      vec3 dx=dFdx(p),dy=dFdy(p);
      vec3 f=normalize(cross(dx,dy));
      vec3 n=normalize(mix(vNormal,f,.31));
      vec3 ray=normalize(cameraPosition-p);
      vec3 sun=normalize(sunDirection);
      vec2 wall=vec2(p.x+.63*p.z,p.y+.13*p.x-.21*p.z);
      float joint=texture2D(grain,wall*vec2(.153,.035)).r;
      float flake=texture2D(grain,vec2(p.z-.47*p.x,wall.y)*vec2(.36,.92)+.14*joint).r;
      float sponge=texture2D(grain,p.xz*.33+.078*p.y+.24*flake).r;
      float grit=sponge;
      if(!economy) grit=texture2D(grain,vec2(wall.x-.42*p.z,wall.y+.52*p.z)*1.96+.08*sponge).r;
      float fracture=smoothstep(.22,.74,.66*joint+.34*flake);
      float toe=1.-smoothstep(.06,.61,p.y+.34*(sponge-.72));
      float side=smoothstep(.13,.78,n.y);
      float dew=max(toe,(1.-fracture)*(1.-side));
      float tuft=vBed.y+.47*side+1.23*(sponge-.77)+.71*(grit-.74)-.33*(1.-fracture);
      float edge=max(.085,.62*fwidth(tuft));
      float mat=smoothstep(.78-edge,.78+edge,tuft)*(1.-toe);
      vec3 sx=cross(dy,n),sy=cross(n,dx);
      float det=dot(dx,sx);
      float height=.075*joint+.042*flake+.021*grit+.035*mat;
      vec3 bump=sign(det)*(sx*dFdx(height)+sy*dFdy(height))/max(.000001,abs(det));
      n=normalize(n-bump*inversesqrt(1.+4.*dot(bump,bump)));
      float fleck=smoothstep(.43,.98,.44*sponge+.56*grit);
      vec3 shale=mix(vec3(.048,.074,.12),vPigment,.61)*(.53+.54*flake+.21*grit);
      vec3 velvet=mix(vec3(.034,.081,.013),vec3(.39,.46,.045),fleck);
      vec3 pigment=mix(shale*(1.-.33*dew),velvet,mat);
      vec3 ambient=mix(vec3(.16,.23,.36),vec3(.61,.71,.86),.5+.5*n.y);
      float diffuse=max(0.,dot(n,normalize(valleyKey)));
      float west=max(0.,dot(n,sun));
      float rim=pow(1.-clamp(dot(n,ray),0.,1.),3.);
      float spark=pow(max(0.,dot(n,normalize(sun+ray+vec3(0.,.0001,0.)))),48.);
      vec3 gold=vec3(1.,.666,.249);
      vec3 reflected=vec3(.065,.17,.22)*dew*rim+gold*dew*spark*.65;
      vec3 light=pigment*(ambient+vec3(.97,.84,.59)*diffuse+gold*west*1.14);
      light+=gold*rim*(.37*mat+.16)*west;
      light=(light+reflected)*vBed.x*(.52+.48*fracture);
      vec3 cave=vec3(-24.,2.9,-22.)-p;
      light+=pigment*vec3(.61,.21,1.)*max(0.,1.-dot(cave,cave)/118.);
      gl_FragColor=vec4(valleyAir(light,p,.44*(1.-fracture)),1.);
      #include <colorspace_fragment>
    }`,
  });
}
