import * as T from "three";

// Draw each flow as one batch of parallel sheets with a different seed
// at each depth. Transport time follows the square root of the drop.
const flow = `
uniform float time;
uniform sampler2D grain;
varying vec2 st;
varying vec3 worldPos;
varying float offset;
void main(){
 float x=st.x,y=st.y;
 float flight=sqrt(max(.0,1.02-y));
 float t=time*.52-flight;
 float phase=offset*.49+worldPos.x*.063;
 float turbulence=texture2D(grain,vec2(.67*x+phase,.19*t+phase)).r-.76;
 float sheet=x+.028*sin(21.*x+t*8.+phase)+.147*turbulence*flight;
 float threads=texture2D(grain,vec2(1.76*sheet+phase,t*.092)).r;
 float width=.38+.21*flight+.061*sin(phase*17.);
 float mask=1.-smoothstep(width-.19,width+.018,abs(sheet-.5)+.185*(.73-threads));
 float splash=texture2D(grain,vec2(.6*sheet+phase,t*.71)).r;
 float density=clamp(2.35*(threads-.66)+.96*(splash-.56)+.38*turbulence,.0,1.);
 float rim=1.-smoothstep(.0,.13,1.-y);
 float foam=1.-smoothstep(.0,.28,y-.29*turbulence);
 float breaks=sin(sheet*298.+phase*111.+t*7.9+22.*turbulence)*.103;
 float bubble=clamp(.05+.72*density+.59*foam+.32*rim+breaks,.0,1.);
 vec3 deep=vec3(.024,.141,.205);
 vec3 tint=mix(deep,vec3(.39,.704,.785),smoothstep(.1,.79,bubble));
 vec3 crest=mix(vec3(.81,.928,1.),vec3(1.,.876,.643),.49*(1.-x));
 tint=mix(tint,crest,smoothstep(.43,1.,bubble));
 gl_FragColor=vec4(tint,mask*(.19+.57*density+.14*foam));
 #include <colorspace_fragment>
}`;

// Bake the existing world-space vertices unchanged. Flat attributes on
// each sheet survive batching; submitted geometry stays identical in size.
function pack(sheets) {
  const xyz = [],
    st = [],
    seeds = [],
    indices = [];
  for (const [i, s] of sheets.entries()) {
    const g = s.geometry,
      base = xyz.length / 3;
    xyz.push(...g.attributes.position.array);
    st.push(...g.attributes.uv.array);
    for (let j = 0; j < g.attributes.position.count; j++) seeds.push((i * 1.67) % 5.3);
    for (const k of g.index.array) indices.push(k + base);
  }
  const mesh = new T.BufferGeometry();
  for (const [k, v, n] of [
    ["position", xyz, 3],
    ["uv", st, 2],
    ["seed", seeds, 1],
  ])
    mesh.setAttribute(k, new T.Float32BufferAttribute(v, n));
  mesh.setIndex(indices);
  mesh.computeBoundingSphere();
  return mesh;
}
export function cascadePass(scene) {
  const sheets = scene.children.filter((m) => m.name === "Kaskade");
  if (!sheets.length || sheets.some((s) => !s.geometry.index || s.material !== sheets[0].material))
    throw Error("cascade source");
  const current = sheets.map((s) => s.visible);
  const material = new T.ShaderMaterial({
    uniforms: sheets[0].material.uniforms,
    vertexShader: `
    attribute float seed; varying vec2 st;varying float offset; varying vec3 worldPos;
    void main(){st=uv;offset=seed;worldPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
    fragmentShader: flow,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  // The surfaces are seen from both sides when crossing the spring path.
  // Both faces contain the same water, so do not sort another transparent pass.
  material.forceSinglePass = true;
  const batch = new T.Mesh(pack(sheets), material);
  batch.name = "Quellfälle";
  batch.renderOrder = 2;
  scene.add(batch);
  const show = (active) => {
    sheets.forEach((s, i) => {
      s.visible = !active && current[i];
    });
    batch.visible = active;
  };
  show(true);
  return {
    show,
    dispose() {
      show(false);
      scene.remove(batch);
      batch.geometry.dispose();
      material.dispose();
    },
  };
}
