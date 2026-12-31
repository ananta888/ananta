import * as T from "three";
// Woven pendants under the bough. A shared, stopped game clock also
// freezes the wind when reduced motion is enabled.
export function pennants(scene, time) {
  const xyz = [],
    st = [],
    indices = [];
  for (const sign of [-1, 1]) {
    const base = xyz.length / 3;
    for (let j = 0; j <= 16; j++)
      for (let k = 0; k <= 8; k++) {
        const u = k / 8,
          v = j / 16;
        const x = -6.23 + sign * 0.249 + 0.44 * (u - 0.5) - 0.28 * v * v;
        const y = 5.56 + 0.35 * (x + 6.23) - v * (1.17 - 0.22 * sign + 0.25 * (1 - Math.abs(2 * u - 1)));
        const z = 22.11 + 0.072 * Math.sin(u * 5.2 + sign + 0.69 * v);
        xyz.push(x, y, z);
        st.push(u, v);
        if (j && k) {
          const n = base + j * 9 + k;
          indices.push(n - 10, n - 1, n, n - 10, n, n - 9);
        }
      }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(st, 2));
  g.setIndex(indices);
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { time },
    vertexShader: `
 uniform float time;
 varying vec2 st;
 void main(){
  st=uv;
  vec3 p=position;
  p.z+=uv.y*.14*sin(2.1*time+position.x*5.-3.*uv.y);
  p.x+=.048*uv.y*uv.y*sin(2.1*time-2.6*uv.y);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
    fragmentShader: `
 varying vec2 st;
 void main(){
  float seam=min(min(st.x,1.-st.x),1.-st.y);
  vec2 p=(st-vec2(.5,.53))*vec2(1.,2.8);
  p.x=abs(p.x);
  float gold=1.-smoothstep(.028,.045,seam);
  float mid=length(vec2(p.x*3.1,p.y));
  float petal=length(mat2(1.,.85,-.85,1.)*vec2(p.x-.15,p.y+.02)*vec2(2.4,1.));
  gold=max(gold,1.-smoothstep(.22,.25,min(mid,petal)));
  vec3 c=mix(vec3(.29,.012,.046),vec3(.99,.48,.092),gold)*(.78+.26*sin(st.x*6.28+.5));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`,
  });
  const silk = new T.Mesh(g, mat);
  silk.name = "Lotuswimpel";
  scene.add(silk);
}
