import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three";
import { random } from "../valley.js";
const { sin, cos, PI } = Math;

// A folded blade with a central crease. The tip, midrib and both flanks
// receive distinct pigment. Its margins carry the thin-leaf light response.
export function spray(seed) {
  const next = random(seed),
    pos = [],
    rgb = [],
    edge = [],
    idx = [];
  function vertex(p, c, gain, rim) {
    const n = edge.length;
    pos.push(p.x, p.y, p.z);
    rgb.push(c.r * gain, c.g * gain, c.b * gain);
    edge.push(rim);
    return n;
  }
  function blade(root, angle, rise, length, width, curl, color, rim) {
    const dx = cos(angle),
      dz = sin(angle),
      c = new Color(color);
    const v = (t, s, z, k, r) =>
      vertex(
        new Vector3(
          root.x + dx * t * length - dz * s * width,
          root.y + rise * t + z * curl,
          root.z + dz * t * length + dx * s * width,
        ),
        c,
        k,
        r,
      );
    const a = v(0, 0, 0, 0.26, 0);
    v(0.42, -1, 0.54, 0.75, rim);
    v(0.54, 0, 1, 1.22, 0);
    v(0.42, 1, 0.62, 0.94, rim);
    v(0.82, -0.66, 0.47, 0.86, rim);
    v(0.82, 0.66, 0.42, 1.12, rim);
    v(1, 0, 0, 1.31, rim);
    for (const k of [0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 6, 2, 6, 5, 2, 5, 3]) idx.push(a + k);
  }
  function stem(p, q, r, tip, tone) {
    const c = new Color(tone),
      axis = q.clone().sub(p).normalize();
    const side = axis
        .clone()
        .cross(new Vector3(0, 0, 1))
        .normalize(),
      up = axis.clone().cross(side);
    const base = edge.length;
    for (let j = 0; j < 5; j++) {
      const a = (2 * PI * j) / 5,
        d = side.clone().multiplyScalar(cos(a)).addScaledVector(up, sin(a));
      const gain = 0.62 + 0.37 * d.y;
      vertex(p.clone().addScaledVector(d, r), c, gain, 0);
      vertex(q.clone().addScaledVector(d, tip), c, gain * 1.35, 0);
      const k = base + 2 * j,
        n = base + 2 * ((j + 1) % 5);
      idx.push(k, k + 1, n, n, k + 1, n + 1);
    }
  }
  function finish(name) {
    const g = new BufferGeometry();
    for (const [key, data, size] of [
      ["position", pos, 3],
      ["color", rgb, 3],
      ["margin", edge, 1],
    ])
      g.setAttribute(key, new Float32BufferAttribute(data, size));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const m = new ShaderMaterial({
      side: DoubleSide,
      vertexColors: true,
      vertexShader: `
       attribute float margin;
       varying vec3 dye;
       void main(){
         vec3 eye=normalize(cameraPosition-position);
         vec3 sun=normalize(vec3(-.44,.276,-1.));
         float forward=pow(max(0.,dot(-eye,sun)),6.);
         float back=abs(dot(normal,sun));
         float diffuse=.57+.6*back+.29*normal.y;
         float edge=margin*(.1+.92*forward)*(.58+.42*back);
         dye=color*diffuse+vec3(1.,.55,.069)*edge;
         gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
       }`,
      fragmentShader: `varying vec3 dye;
       void main(){
         gl_FragColor=vec4(dye,1.);
         #include <colorspace_fragment>
       }`,
    });
    const mesh = new Mesh(g, m);
    mesh.name = name;
    return mesh;
  }
  return { blade, stem, next, finish };
}
