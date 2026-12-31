import { DoubleSide, ShaderMaterial } from "three";
import { daylight } from "../ravine/optics.js";

// Retain each cutout, including the autumn pigments, while lighting the
// backs of individual folded sprays with the same sun as the mountains.
export function leafLight(original, instanced, grain) {
  const material = new ShaderMaterial({
    name: instanced ? "Uferlaub" : "Berglaub",
    side: DoubleSide,
    vertexColors: !instanced,
    uniforms: { spray: { value: original.map }, cutoff: { value: original.alphaTest }, grain },
    vertexShader:
      daylight +
      `
      varying vec2 leaf;
      varying vec3 dye,point;
      varying float back;
      void main(){
        vec4 p=vec4(position,1.);
        vec3 n=normal;
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
          mat3 basis=mat3(instanceMatrix);
          n=basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));
          vec3 tone=instanceColor.rgb;
        #else
          vec3 tone=color.rgb;
        #endif
        point=(modelMatrix*p).xyz;
        n=normalize(mat3(modelMatrix)*n);
        vec3 sun=normalize(sunDirection);
        float normalLight=abs(dot(n,sun));
        float diffuse=abs(dot(n,normalize(valleyKey)));
        back=againstSun(normalize(point-cameraPosition))*(.32+.68*normalLight);
        leaf=uv;
        dye=tone*(vec3(.29,.415,.56)+vec3(.81,.68,.39)*diffuse+vec3(.57,.36,.15)*normalLight);
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:
      daylight +
      `
      varying vec2 leaf;
      varying vec3 dye,point;
      varying float back;
      uniform sampler2D spray,grain;
      uniform float cutoff;
      void main(){
        vec4 blade=texture2D(spray,leaf);
        if(blade.a<cutoff)discard;
        vec2 shadow=point.xz+point.y*vec2(1.59,3.62);
        float shaft=smoothstep(.47,.95,texture2D(grain,shadow*.036).r);
        float canopy=.35+.44*shaft+.25*leaf.y;
        vec3 lit=dye*blade.rgb*canopy;
        lit+=vec3(.73,.41,.091)*back*shaft*blade.r*(.14+.68*leaf.y);
        gl_FragColor=vec4(valleyAir(lit,point,.04),1.);
        #include <colorspace_fragment>
      }`,
  });
  // Three's light-space depth pass needs the same cutout as the colour pass.
  material.map = original.map;
  material.alphaTest = original.alphaTest;
  return material;
}
