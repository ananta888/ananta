import { BufferGeometry, Float32BufferAttribute, Mesh, ShaderMaterial } from "three";
import { level, reach, ease } from "./network.js";
import { confluence } from "./mouths.js";
import { lake } from "../valley.js";

// A single surface for wet cells. Branches share vertices even in a confluence.
// Edges extend into the corresponding sloping banks, which depth-test the water.
export function surface() {
  const p = [],
    wet = [],
    ids = [];
  function area(x0, z0, cols, rows, step) {
    const vertices = new Map();
    function point(i, j) {
      const key = i + j * (cols + 1);
      if (vertices.has(key)) return vertices.get(key);
      const id = p.length / 3,
        x = x0 + i * step,
        z = z0 + j * step,
        q = reach(x, z);
      const y = level(z, x);
      const bend = q ? Math.abs(q.dx) : 0;
      const grade = Math.max(0, level(z - 0.32, x) - level(z + 0.32, x)) / 0.64;
      const plunge = 1 - ease(-24.96, -23.25, z);
      p.push(x, y, z);
      wet.push(q ? (x - q.x) / q.width : 2, 0.77 + 2.7 * grade + 0.28 * bend, plunge, grade);
      vertices.set(key, id);
      return id;
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const x = x0 + (i + 0.5) * step,
          z = z0 + (j + 0.5) * step,
          q = reach(x, z);
        if (!q || q.dist > 1.82 || lake(x, z) < 0.89) continue;
        const a = point(i, j),
          b = point(i + 1, j),
          c = point(i, j + 1),
          d = point(i + 1, j + 1);
        ids.push(a, c, b, b, c, d);
      }
  }
  area(-14, -27, 112, 57, 0.25);
  area(6, 13, 52, 184, 0.25);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(p, 3));
  g.setAttribute("runoff", new Float32BufferAttribute(wet, 4));
  g.setIndex(ids);
  g.computeBoundingSphere();
  return g;
}

export function runningWater(source) {
  const material = new ShaderMaterial({
    uniforms: { grain: source.grain, time: source.time },
    vertexShader: `
 attribute vec4 runoff;
 varying vec3 at;
 varying vec4 flow;
 void main(){flow=runoff;at=position;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,
    fragmentShader:
      confluence +
      `
 uniform float time;
 uniform sampler2D grain;
 varying vec3 at;
 varying vec4 flow;
 void main(){
 float margin=length(at.xz/vec2(18.,19.));
 if(margin<.997)discard;
 float r=flow.x;
 // Integrated downstream clock. Acceleration changes knot spacing, never direction.
 float z=at.z;
 float phase=z*.86+at.y*2.7-time;
 vec2 track=vec2(r*.71+.053*sin(5.*phase+r),phase*.21);
 float rip=texture2D(grain,track).r;
 float a=texture2D(grain,track*vec2(2.42,1.65)+rip*.07).g;
 float fleck=texture2D(grain,vec2(r*4.32,.93*phase+.61*rip)).r;
 float wave=sin(phase*18.+15.*a+9.*rip);
 float side=smoothstep(.45,1.16,abs(r));
 float inlet=1.-smoothstep(.0,.13,margin-1.);
 float roll=.53+.31*wave+.2*fleck;
 float energy=flow.z+.28*inlet+flow.w*1.14+.089*flow.y;
 float shade=texture2D(grain,at.xz*.08).r;
 float dapple=smoothstep(.57,.98,shade+.12*rip);
 float lace=smoothstep(.87,1.06,.47*a+.53*fleck+.07*roll+.075*side);
 float white=clamp(energy*lace+.18*flow.z+.12*inlet*roll,0.,.97);
 vec3 gravel=mix(vec3(.09,.12,.083),vec3(.39,.34,.19),a);
 vec3 clear=mix(vec3(.003,.071,.074),vec3(.006,.292,.256),rip*.71+roll*.23);
 vec3 col=mix(clear,gravel,side*.46);
 float sun=smoothstep(.69,.94,rip+.09*wave);
 col*=.54+.53*dapple;
 col+=vec3(.16,.28,.28)*sun*(.16+.19*dapple);
 vec3 ray=normalize(at-cameraPosition);
 float glancing=pow(1.-abs(ray.y),4.);
 col=mix(col,vec3(.34,.55,.57),glancing*(.23+.32*roll));
 col=mix(col,vec3(.79,.95,.93),white);
 col=mix(col,meeting(at.xz,time),1.-smoothstep(.007,.064,margin-1.));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  });
  const mesh = new Mesh(surface(), material);
  mesh.name = "Bachnetz";
  return mesh;
}
