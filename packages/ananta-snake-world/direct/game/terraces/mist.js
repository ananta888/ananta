import * as T from "three";

// Curved strips in fixed world space. Keep the middle distance clear
// around the climb. Both noise fields share the waterfall's pause clock.
export function mist(grain, time) {
  const pos = [],
    uv = [],
    index = [];
  for (const [cx, cy, cz, w, h, bank] of [
    [-19, 9.3, -34.2, 13, 2.4, 0.15],
    [16, 12.9, -34.6, 15, 3.8, 0.24],
    [27, 7.8, -33.5, 12, 2.9, -0.08],
    [-5.7, 1.35, -26.4, 8.5, 1.79, -0.08],
    [7.6, 2.4, -26.6, 7, 1.94, 0.09],
  ]) {
    const start = pos.length / 3;
    for (let j = 0; j <= 16; j++) {
      const t = j / 16,
        dx = w * (2 * t - 1);
      for (const side of [-1, 1]) {
        pos.push(
          cx + dx,
          cy + side * h + bank * dx + 0.39 * Math.sin(0.63 * dx + cx),
          cz - (1.6 * dx * dx) / (w * w),
        );
        uv.push(t, side);
      }
      if (j) {
        const a = start + 2 * j;
        index.push(a - 2, a, a + 1, a - 2, a + 1, a - 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  const mat = new T.ShaderMaterial({
    uniforms: { grain, time },
    depthWrite: false,
    transparent: true,
    vertexShader: `
 varying vec2 band;
 varying vec3 rock;
 void main(){
 band=uv;rock=position;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
    fragmentShader: `
 varying vec2 band;
 varying vec3 rock;
 uniform sampler2D grain;
 uniform float time;
 void main(){
 vec2 uv=rock.xy*vec2(.042,.18)+rock.z*.08;
 float mass=texture2D(grain,uv-vec2(.023,.018)*time).r;
 float wisp=texture2D(grain,uv*2.7+.23*mass+vec2(.026,-.036)*time).r;
 float falloff=4.*band.x*(1.-band.x)*max(0.,1.-band.y*band.y);
 float cloud=smoothstep(.57,.89,.67*mass+.33*wisp);
 vec3 c=mix(vec3(.48,.74,.91),vec3(1.,.91,.73),smoothstep(.53,.95,wisp));
 gl_FragColor=vec4(c,.56*falloff*falloff*cloud);
 #include <colorspace_fragment>
 }`,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.name = "Schluchtnebel";
  return mesh;
}
