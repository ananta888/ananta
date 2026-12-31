import * as T from "three";
// Pattern coordinates are measured on the undeformed accepted mesh. Only
// normals, lighting and the camera vector are evaluated after skinning.
const vertex = `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#ifdef THROAT
 attribute vec3 arc;
 varying vec3 throat;
 #endif
 varying vec3 bindPos,normalW,eyeW,base;
varying vec2 tile;
void main(){
 #include <beginnormal_vertex>
 #include <morphnormal_vertex>
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 #include <defaultnormal_vertex>
 #include <begin_vertex>
 #include <morphtarget_vertex>
 #include <skinning_vertex>
 #include <project_vertex>
 normalW=normalize(transformedNormal)*mat3(viewMatrix);
 eyeW=-mvPosition.xyz*mat3(viewMatrix);
 bindPos=position;base=color.rgb;
 #ifdef THROAT
 throat=arc;
 #elif !defined(HEAD)
 tile=uv;
 #endif
}`;
const fragment = `
varying vec3 bindPos,normalW,eyeW,base;
varying vec2 tile;
#ifdef THROAT
 varying vec3 throat;
 #endif
 uniform vec3 pivot;
uniform float actor;
float stroke(float dist,float width){
 float aa=max(.0004,.58*fwidth(dist));
 return 1.-smoothstep(width-aa,width+aa,abs(dist));
}
// Overlapping scallops: a rounded crown, a dark groove and a hairline light rim.
vec3 scaleCell(vec2 st){
 float fade=1.-smoothstep(.38,1.08,length(fwidth(st)));
 float row=floor(st.y);
 float x=fract(st.x+.5*row)-.5,y=fract(st.y);
 float d=y-.94+1.23*x*x;
 if(d>0.){x=fract(x)-.5;d=y-1.94+1.23*x*x;}
 float rim=exp(-19.*abs(d+.073));
 float groove=exp(-20.*abs(d));
 return fade*vec3(.17*rim-.46*groove-.48*x*x,.36*x,.23*rim+.17*d);
}
void main(){
 vec3 n=normalize(normalW),v=normalize(eyeW);
 vec3 tint=base;
 float metal=0.,gem=0.,smoothBelly=0.;
 vec2 st;
 #ifdef HEAD
 vec3 p=bindPos-pivot;
 st=vec2(p.x+p.z*.51,p.y+p.z*.24)*75.;
 if(actor<.5){
  // Frame of Ananta's original hood (local units, before the Look joint).
  p.xz=mat2(-.14865,.98889,-.98889,-.14865)*p.xz;
  float mid=-.063*smoothstep(.018,.19,p.y);
  float x=p.x-mid,y=p.y,z=p.z;
  float face=smoothstep(.034,.083,z)*smoothstep(.194,.224,y);
  float xface=x-.007;
  float belly=(1.-smoothstep(.020,.054,abs(p.x+.009)))*(1.-smoothstep(.165,.23,y))*smoothstep(-.095,-.014,z);
  float blue=clamp(.19+.76*base.b-.58*base.r,0.,1.);
  vec3 indigo=mix(vec3(.006,.013,.067),vec3(.008,.139,.355),blue);
  float sweep=sin(64.*abs(x)-19.*y+15.*z);
  indigo+=vec3(.0,.136,.19)*smoothstep(.38,.99,sweep);
  float smile=y-.239+.007*cos(41.*xface);
  vec3 jaw=mix(vec3(.38,.21,.103),vec3(.95,.698,.372),.51+.31*cos(65.*x)+.16*sin(212.*y));
  float chin=face*(1.-smoothstep(-.006,.013,smile));
  vec3 pigment=mix(indigo,jaw,max(belly,chin));
  float scute=stroke(sin(99.*y-8.*abs(p.x)),.115)*belly;
  pigment*=1.-.52*scute;smoothBelly=belly;
  float lip=stroke(smile+.003,.00165)*face;
  float nostril=length((vec2(abs(xface),y)-vec2(.016,.259))*vec2(.91,1.26));
  pigment=mix(pigment,vec3(.027,.011,.021),max(lip,face*stroke(nostril,.0045)));
  // A ridged gold piping follows both sides of the flared hood.
  float outline=.19-.133*pow(abs((y-.226)/.19),1.72);
  float piping=abs(x)-outline+.012;
  float guard=smoothstep(.072,.139,y)*(1.-smoothstep(.313,.35,y));
  metal=guard*max(stroke(piping,.0046),stroke(piping+.013,.0016));
  metal=max(metal,stroke(abs(p.x+.008)-.042,.0024)*belly);
  vec2 h=vec2(xface,(y-.309)*1.13);
  float a=atan(h.y,h.x+.000001);
  float star=length(h)-.0105/(1.-.61*pow(.5+.5*cos(a*6.),1.85));
  float crown=face*(1.-smoothstep(.001,.0035,star));
  float brow=face*stroke(y-.308+.23*abs(xface)-.009*cos(xface*61.),.0024)*smoothstep(.018,.03,abs(xface));
  metal=max(metal,max(crown,brow));
  gem=face*(1.-smoothstep(.010,.012,abs(h.x)+abs(h.y)*.87));
  tint=mix(base,pigment,.89*smoothstep(.005,.05,y));
  st=vec2(p.x+.16*p.z,y-.5*p.z+.26*abs(x))*vec2(71.,86.);
  st*=1.+.22*smoothstep(.10,.18,z);
 }
 #elif defined(THROAT)
 float angle=atan(throat.y,throat.x);
 st=vec2(angle*2.864789,throat.z*5.);
 float ventral=smoothstep(.35,.8,-throat.y);
 float fade=smoothstep(.0,.25,throat.z)*(1.-smoothstep(.85,1.,throat.z));
 float stripe=stroke(sin(throat.z*15.708+.55*abs(throat.x)),.15);
 tint*=1.-.33*stripe*ventral*fade;
 smoothBelly=ventral;
 if(actor<.5)metal=fade*stroke(throat.y+.42,.033);
 #else
 st=tile*2.;
 float belly=1.-smoothstep(.62,.85,-sin(tile.x*.6981317));
 smoothBelly=1.-belly;
 if(actor<.5||actor>2.5){
  float side=abs(sin(tile.x*.6981317)+.39);
  float longitudinal=tile.y*1.07;
  metal=stroke(side-.067-.037*sin(longitudinal*3.1),.029);
  tint=mix(tint,tint*vec3(.46,.51,.86),.84*belly);
  tint+=vec3(.0,.095,.15)*smoothstep(.43,1.,sin(tile.x*2.793+sin(longitudinal)));
 }
 #endif
 vec3 s=scaleCell(st)*(1.-.87*smoothBelly);
 #ifdef HEAD
 s*=smoothstep(0.,.04,bindPos.y-pivot.y);
 #endif
 tint*=1.+s.x;
 vec3 gold=vec3(.95,.48,.063)*(.81+.19*cos(11.*metal));
 tint=mix(tint,gold,metal);
 tint=mix(tint,vec3(.006,.76,.98),gem);
 vec3 sideAxis=normalize(cross(n,vec3(.003,1.,.017)));
 vec3 tangent=cross(n,sideAxis);
 n=normalize(n+(sideAxis*s.y+tangent*s.z)*(1.-metal));
 vec3 key=normalize(vec3(-.72,.89,.53));
 vec3 rimLight=normalize(vec3(-.52,.47,-.91));
 float diffuse=max(0.,dot(n,key));
 float rim=max(0.,dot(n,rimLight));
 float edge=pow(1.-clamp(dot(n,v),0.,1.),3.);
 float shiny=pow(max(0.,dot(n,normalize(v+key))),mix(35.,69.,metal));
 float gleam=pow(max(0.,dot(n,normalize(v+rimLight))),43.);
 vec3 light=mix(vec3(.22,.31,.52),vec3(.61,.71,.83),n.y*.5+.5)+vec3(1.02,.81,.51)*diffuse;
 vec3 c=tint*light+vec3(1.,.74,.44)*(.22+.83*metal)*shiny;
 c+=vec3(.97,.69,.36)*rim*(.12+edge*.53)+vec3(.69,.85,1.)*gleam*(.12+.72*metal);
 c+=vec3(.034,.11,.19)*edge+metal*vec3(.09,.041,.002)+gem*vec3(.09,.48,.73);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;
// Never unwrap angles across a seam in the flexible throat. Interpolate
// the unit ring vector, then reconstruct its angle in the fragment.
function throatCoordinates(guide) {
  const { loft, rim } = guide.join;
  const count = loft.geometry.attributes.position.count;
  const steps = (count - rim.length) / 36;
  const data = new T.BufferAttribute(new Float32Array(count * 3), 3);
  for (let j = 0; j < count; j++) {
    const k = j - rim.length,
      angle = (k < 0 ? j / rim.length : k / 36) * 2 * Math.PI;
    data.setXYZ(j, Math.cos(angle), Math.sin(angle), k < 0 ? 0 : (Math.floor(k / 36) + 1) / steps);
  }
  loft.geometry.setAttribute("arc", data);
  return loft;
}
export function enamel(guides) {
  const originals = [];
  for (const [i, guide] of guides.entries()) {
    const body = guide.snake.getObjectByName(guide.snake.name + "-skin");
    const loft = throatCoordinates(guide);
    for (const mesh of [guide.skull.skin, body, loft]) {
      const src = mesh.material;
      const mat = new T.ShaderMaterial({
        uniforms: { pivot: { value: guide.skull.pivot }, actor: { value: i } },
        vertexColors: true,
        side: src.side,
        defines: mesh === body ? {} : mesh === loft ? { THROAT: 1 } : { HEAD: 1 },
        vertexShader: vertex,
        fragmentShader: fragment,
      });
      mat.color = src.color;
      originals.push([mesh, src, mat]);
      mesh.material = mat;
    }
  }
  return () => {
    for (const [mesh, src, mat] of originals) {
      mesh.material = src;
      mat.dispose();
    }
  };
}
