import { BufferGeometry, Float32BufferAttribute, Mesh, ShaderMaterial } from "three";

// Each proxy encloses a physical ellipsoid in world space. Intersect
// the eye ray with it, then integrate seeded mist over the positive chord.
// The boxes face out. No second camera or full-screen depth pass.
const plumes = [
  [-9, 1.46, -25.1, 2.4, 1.28, 1.46],
  [-5.6, 1.29, -24.94, 1.81, 0.98, 1.18],
  [-1.22, 1.54, -24.9, 3.31, 1.61, 1.74],
  [10.33, 1.37, -25.35, 2.37, 1.4, 1.45],
  [-1.21, 6.42, -26, 2.34, 0.75, 0.91],
  [1.01, 11.44, -37.4, 3.5, 1.54, 2.1],
  [6.26, 11.33, -37.2, 3.9, 1.47, 2.16],
];
function volume() {
  const p = [],
    centers = [],
    radii = [],
    indices = [];
  for (const [x, y, z, rx, ry, rz] of plumes) {
    const base = p.length / 3;
    for (const k of [-1, 1])
      for (const j of [-1, 1])
        for (const i of [-1, 1]) {
          p.push(x + i * rx, y + j * ry, z + k * rz);
          centers.push(x, y, z);
          radii.push(rx, ry, rz);
        }
    for (const [a, b, c, d] of [
      [0, 2, 3, 1],
      [4, 5, 7, 6],
      [0, 4, 6, 2],
      [1, 3, 7, 5],
      [0, 1, 5, 4],
      [2, 6, 7, 3],
    ]) {
      for (const i of [a, b, c, a, c, d]) indices.push(base + i);
    }
  }
  const geo = new BufferGeometry();
  for (const [key, arr] of [
    ["position", p],
    ["origin", centers],
    ["radii", radii],
  ])
    geo.setAttribute(key, new Float32BufferAttribute(arr, 3));
  geo.setIndex(indices);
  return geo;
}
export function spray(scene) {
  const { grain, time } = scene.getObjectByName("Quellfälle").material.uniforms;
  const economy = scene.getObjectByName("Bruchwand").material.uniforms.economy;
  const mat = new ShaderMaterial({
    uniforms: { grain, time, economy },
    transparent: true,
    depthWrite: false,
    vertexShader: `
    attribute vec3 origin, radii;
    varying vec3 eye, delta, focus;
    void main() {
      eye=(cameraPosition-origin)/radii;
      delta=(position-cameraPosition)/radii;
      focus=origin;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    fragmentShader: `
    varying vec3 eye,delta,focus;
    uniform sampler2D grain;
    uniform float time;
    uniform bool economy;
    void main(){
      vec3 ray=normalize(delta);
      float mid=-dot(eye,ray);
      vec3 axis=eye+ray*mid;
      float span=1.-dot(axis,axis);
      if(span<=0.||mid<=0.)discard;
      float halfWidth=sqrt(span);
      float sum=0.;
      float count=economy?3.:6.;
      for(int i=0;i<6;i++) {
        if(float(i)>=count)break;
        vec3 p=axis+ray*halfWidth*(2.*(float(i)+.5)/count-1.);
        vec2 st=p.xy*.27+vec2(.31,-.18)*p.z+focus.xz*.19;
        vec2 noise=texture2D(grain,st+vec2(time*.061,-time*.133)).rg;
        float vapor=smoothstep(.52,.92,noise.r*.72+.28*noise.g);
        sum+=vapor*(1.-dot(p,p))*(.9-.38*p.y);
      }
      float fog=1.-exp(-1.27*halfWidth*sum/count);
      vec3 tint=mix(vec3(.39,.64,.78),vec3(.99,.96,.85),clamp(.53+.45*axis.y-.27*axis.x,0.,1.));
      gl_FragColor=vec4(tint,fog*smoothstep(1.6,3.4,length(eye)));
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new Mesh(volume(), mat);
  mesh.name = "Gischtvolumen";
  mesh.renderOrder = 3;
  scene.add(mesh);
  return () => {
    scene.remove(mesh);
    mesh.geometry.dispose();
    mat.dispose();
  };
}
