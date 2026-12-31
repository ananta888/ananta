// Compact views trace the ray to the far bank and the north wall. Full
// views sample the existing planar reflection. Both share the displaced
// surface and the same ripple normals. No second framebuffer in compact mode.
export const lakeLight = `
uniform sampler2D mirrorMap,grain;
uniform bool simpleSky;
uniform mat4 mirrorVP;
uniform float time;
varying vec3 lake,swell;
vec3 banks(vec3 p,vec3 r){
 vec2 v=r.xz/vec2(18.,19.),o=p.xz/vec2(18.,19.);
 float a=max(dot(v,v),.00001),b=dot(o,v);
 float farBank=(-b+sqrt(max(0.,b*b+a*(1.-dot(o,o)))))/a;
 vec3 bank=p+farBank*r;
 float wind=texture2D(grain,bank.xz*.052).x;
 vec3 c=mix(vec3(.016,.09,.055),vec3(.23,.36,.076),smoothstep(.48,.98,wind));
 c=mix(c,vec3(.65,.84,.93),smoothstep(3.,11.,bank.y+wind*3.));
 if(r.z<-.1){
  vec3 wall=p+r*((p.z+25.)/-r.z);
  float mask=(1.-smoothstep(10.,17.,abs(wall.x)))*(1.-smoothstep(11.,16.,wall.y));
  float fall=texture2D(grain,wall.xy*vec2(.082,.009)).x;
  vec3 cliff=mix(vec3(.03,.095,.15),vec3(.75,.91,1.),smoothstep(.61,.96,fall));
  c=mix(c,cliff,mask);
 }
 return c;
}
void main(){
 vec2 p=lake.xz;
 float edge=length(p/vec2(18.,19.));
 vec2 uv=vec2(dot(p,vec2(.055,.016)),p.y*.22);
 float a=texture2D(grain,uv*.37+time*vec2(.009,.027)).r;
 float b=texture2D(grain,uv*.86-time*vec2(.012,.036)).r;
 float broad=texture2D(grain,p*.043+time*.003).r-.72;
 float lines=sin(dot(p,vec2(1.7,14.))+21.*a+15.*b+time*1.6);
 float micro=sin(27.*p.y+2.*p.x+time*3.+11.*b);
 vec3 ray=normalize(lake-cameraPosition);
 vec3 n=normalize(swell+vec3(.04*(a-.76),0.,.019*lines+.009*micro+.064*(b-.76)));
 vec3 r=reflect(ray,n);
 vec3 mirrored;
 if(simpleSky)mirrored=banks(lake,r);
 else{
  vec4 proj=mirrorVP*vec4(lake,1.);
  vec2 coord=proj.xy/proj.w*.5+.5+vec2(.21,.32)*n.xz;
  mirrored=texture2D(mirrorMap,clamp(coord,.001,.999)).rgb;
 }
 float fresnel=pow(1.-clamp(-dot(ray,n),0.,1.),3.);
 float shoal=smoothstep(.55,1.,edge+.31*broad);
 float caustic=pow(1.-min(1.,abs(a-b+.085*lines)),28.)*shoal;
 vec3 bottom=mix(vec3(.001,.067,.105),vec3(.003,.40,.32),shoal);
 bottom*=1.+.82*broad;
 vec3 c=mix(bottom,mirrored,.09+.53*fresnel);
 c+=vec3(.17,.57,.45)*caustic*.44;
 vec3 sun=normalize(vec3(-.44,.276,-1.));
 float spec=max(0.,dot(r,sun));
 c+=vec3(1.,.72,.31)*(pow(spec,530.)*2.35+.095*pow(spec,25.));
 // Warm streaks from the actual pair of fixed lanterns at the far landing.
 float dist=max(.25,(-19.6-p.y)/min(-.001,r.z));
 vec2 delta=vec2(abs(p.x+dist*r.x)-1.72,p.y+dist*r.z+19.6);
 float lamp=(1.-smoothstep(.02,.43,abs(delta.x)))*(1.-smoothstep(.22,1.3,abs(r.y*dist-2.2)));
 c+=vec3(1.,.50,.12)*lamp*smoothstep(.0,.52,-r.z);
 float foam=smoothstep(.963,1.,edge+.006*lines+.086*broad);
 c=mix(c,vec3(.65,.89,.80),.65*foam);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;
