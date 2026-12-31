import * as T from "three";

// Steepness controls the horizontal orbit. Displacement is visual only.
// The authoritative waterline and shallow wading contact remain at y=0.
export const waves = [
  // direction (radians), amplitude (m), wavelength (m), orbit ratio
  [1.32, 0.017, 5.1, 0.56],
  [2.26, 0.01, 3.35, 0.46],
  [-0.31, 0.006, 2.38, 0.38],
];
const number = (x) => x.toFixed(7);
const calls = waves
  .map(([a, h, length, q]) => {
    const k = (2 * Math.PI) / length;
    return `wave(vec2(${number(Math.cos(a))},${number(Math.sin(a))}),${number(h)},${number(k)},${number(Math.sqrt(9.81 * k))},${number(q)},base.xz,offset,du,dv);`;
  })
  .join("\n");

export const vertex = `
uniform float time;
varying vec3 lake;
varying vec3 swell;
void wave(vec2 d,float h,float k,float speed,float q,vec2 p,inout vec3 delta,inout vec3 du,inout vec3 dv){
 float phase=k*dot(d,p)-speed*time;
 float s=sin(phase),c=cos(phase);
 delta+=h*vec3(q*d.x*c,s,q*d.y*c);
 vec3 grad=h*k*vec3(-q*d.x*s,c,-q*d.y*s);
 du+=d.x*grad;
 dv+=d.y*grad;
}
void main(){
 vec3 base=(modelMatrix*vec4(position,1.)).xyz;
 vec3 offset=vec3(0.),du=vec3(0.),dv=vec3(0.);
 ${calls}
 // Smoothly pin the rim. Include the derivative of the fade in the normal.
 float radius=length(position.xz);
 float u=clamp((radius-.72)/.25,0.,1.);
 float mask=1.-u*u*(3.-2.*u);
 vec2 slope=-24.*u*(1.-u)*position.xz/(max(.001,radius)*vec2(18.,19.));
 lake=base+mask*offset;
 du=vec3(1.,0.,0.)+mask*du+slope.x*offset;
 dv=vec3(0.,0.,1.)+mask*dv+slope.y*offset;
 swell=normalize(cross(dv,du));
 gl_Position=projectionMatrix*viewMatrix*vec4(lake,1.);
}`;

export const fragment = `
uniform sampler2D mirrorMap,grain;
uniform mat4 mirrorVP;
uniform float time;
varying vec3 lake;
varying vec3 swell;
void main(){
 vec2 p=lake.xz;
 float edge=length(p/vec2(18.,19.));
 vec2 uv=vec2(dot(p,vec2(.055,.016)),p.y*.22);
 vec2 a=texture2D(grain,uv*.37+time*vec2(.009,.027)).rg;
 float b=texture2D(grain,uv*.86-time*vec2(.012,.036)).r;
 float lines=sin(dot(p,vec2(1.7,14.))+21.*a.x+15.*b+time*1.6);
 float micro=sin(27.*p.y+2.*p.x+time*3.+11.*b);
 vec3 ray=normalize(lake-cameraPosition);
 vec3 n=normalize(swell+vec3(.047*(a.x-.76),0.,.022*lines+.009*micro+.074*(b-.76)));
 vec3 r=reflect(ray,n);
 vec4 proj=mirrorVP*vec4(lake,1.);
 vec2 coord=proj.xy/proj.w*.5+.5+vec2(.23,.41)*n.xz;
 vec3 mirrored=texture2D(mirrorMap,clamp(coord,.001,.999)).rgb;
 float fresnel=pow(1.-clamp(-dot(ray,n),0.,1.),3.);
 float shoal=smoothstep(.43,1.,edge+.12*(a.x-.76));
 float caustic=pow(1.-min(1.,abs(a.x-b+.065*lines)),28.)*shoal;
 vec3 bottom=mix(vec3(.001,.111,.169),vec3(.009,.482,.398),shoal);
 vec3 col=mix(bottom,mirrored,.135+.48*fresnel);
 col+=vec3(.22,.62,.48)*caustic*.52;
 vec3 sun=normalize(vec3(-.684,.348,-1.));
 float spec=max(0.,dot(r,sun));
 col+=vec3(1.,.72,.31)*(pow(spec,340.)*1.65+.083*pow(spec,17.));
 float crest=smoothstep(.062,.102,n.z+.016*micro);
 col+=vec3(.82,.98,1.)*crest*(.15+.66*fresnel);
 float foam=smoothstep(.944,1.,edge+.012*lines+.104*(b-.76));
 col=mix(col,vec3(.70,.94,.87),.66*foam);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;

// Square-to-disk grid: the same shoreline footprint with no central fan.
export function disk(segments) {
  const g = new T.PlaneGeometry(2, 2, segments, segments).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    p.setXYZ(i, x * Math.sqrt(1 - (z * z) / 2), 0, z * Math.sqrt(1 - (x * x) / 2));
  }
  return g;
}

export function ripples(pond) {
  const coarse = disk(48),
    fine = disk(88);
  pond.geometry.dispose();
  pond.geometry = coarse;
  pond.material.vertexShader = vertex;
  pond.material.fragmentShader = fragment;
  return {
    update(low) {
      pond.geometry = low ? coarse : fine;
    },
    dispose() {
      (pond.geometry === coarse ? fine : coarse).dispose();
    },
  };
}
