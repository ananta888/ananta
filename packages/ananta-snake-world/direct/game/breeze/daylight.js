import * as T from "three";
// Economy light uses the valley's two sun directions and hemisphere.
// Three's vertex chunks keep the same bone, eyelid and instance transforms.
const vertex = `
#include <common>
#include <color_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
uniform vec3 tint;
uniform vec2 repeatUV;
varying vec3 shade;
varying vec2 tile;
varying float mist;
void main(){
 #include <color_vertex>
 #include <morphinstance_vertex>
 #include <morphcolor_vertex>
 #include <beginnormal_vertex>
 #include <morphnormal_vertex>
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 #include <defaultnormal_vertex>
 #include <begin_vertex>
 #include <morphtarget_vertex>
 #include <skinning_vertex>
 #include <project_vertex>
 vec3 n=normalize(transformedNormal)*mat3(viewMatrix);
 vec3 light=mix(vec3(.116,.175,.299),vec3(.52,.47,.42),.5+.5*n.y);
 light+=vec3(1.075,.795,.444)*max(dot(n,normalize(vec3(-17.,27.,4.))),0.);
 light+=vec3(.776,.545,.231)*max(dot(n,normalize(vec3(-20.,11.,-29.))),0.);
 vec3 w=mvPosition.xyz*mat3(viewMatrix)+cameraPosition;
 vec3 cave=vec3(-24.,2.9,-22.)-w;
 light+=vec3(.52,.18,1.)*max(0.,1.-dot(cave,cave)/144.)*max(dot(normalize(cave),n),.08);
 shade=tint*light;
 #if defined(USE_COLOR) || defined(USE_INSTANCING_COLOR)
 shade*=vColor.rgb;
 #endif
 #ifdef ASW_TEX
 tile=uv*repeatUV;
 #else
 tile=vec2(0.);
 #endif
 mist=1.-exp(-.00007056*mvPosition.z*mvPosition.z);
}`;
const fragment = `
uniform sampler2D grain;
uniform vec3 emission;
uniform float cut;
varying vec3 shade;
varying vec2 tile;
varying float mist;
void main(){
 #ifdef ASW_TEX
 vec4 texel=texture2D(grain,tile);
 #else
 vec4 texel=vec4(1.);
 #endif
 if(texel.a<cut)discard;
 gl_FragColor=vec4(mix(texel.rgb*shade+emission,vec3(.386,.604,.831),mist),1.);
 #include <colorspace_fragment>
}`;
export function daylight() {
  const white = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  white.needsUpdate = true;
  const cache = new Map(),
    swaps = [];
  function substitute(node) {
    const src = node.material;
    if (
      !node.isMesh ||
      (!src?.isMeshStandardMaterial && !src?.isMeshLambertMaterial) ||
      src.transparent ||
      !node.geometry.attributes.normal
    )
      return;
    let mat = cache.get(src);
    if (!mat) {
      mat = new T.ShaderMaterial({
        defines: src.map ? { ASW_TEX: 1 } : {},
        vertexShader: vertex,
        fragmentShader: fragment,
        side: src.side,
        vertexColors: src.vertexColors,
        uniforms: {
          tint: { value: src.color },
          emission: { value: src.emissive },
          grain: { value: src.map ?? white },
          repeatUV: { value: (src.map ?? white).repeat },
          cut: { value: src.alphaTest },
        },
      });
      cache.set(src, mat);
    }
    swaps.push(node, src);
    node.material = mat;
  }
  return {
    render(renderer, scene, camera, low) {
      if (!low) return renderer.render(scene, camera);
      try {
        scene.traverseVisible(substitute);
        renderer.render(scene, camera);
      } finally {
        while (swaps.length) {
          const src = swaps.pop();
          swaps.pop().material = src;
        }
      }
    },
    dispose() {
      for (const mat of cache.values()) mat.dispose();
      cache.clear();
      white.dispose();
    },
  };
}
