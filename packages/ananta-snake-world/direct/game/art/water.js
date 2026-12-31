import { spill } from "../monsoon/falls.js";
import * as T from "three";
import { random } from "../valley.js";
import { addMesh } from "./surfaces.js";
const waterFS = `
uniform sampler2D mirrorMap,grain;uniform bool simpleSky;
uniform float time;
uniform mat4 mirrorVP;
varying vec3 lake;
void main(){
 vec2 p=lake.xz,uv=vec2(dot(p,vec2(.31,.1)),p.y)*vec2(.16,.27);
 float edge=length(p/vec2(18.,19.));
 vec2 wide=texture2D(grain,uv*.29+time*vec2(.014,.02)).rg;
 float wx=texture2D(grain,uv*.66-vec2(.017,.037)*time).x;
 float x=(wide.x-.76)*.48;
 float v=sin(1.7*p.x+p.y*14.+27.*wide.x+14.*wx+time*1.6)+.53*sin(27.*p.y+2.*p.x+time*3.+11.*wx);
 vec3 ray=normalize(lake-cameraPosition);
 vec3 n=normalize(vec3(.037*x,1.,.022*v+.14*(wx-.76)));
 vec3 r=reflect(ray,n);
 vec4 proj=mirrorVP*vec4(lake,1.);
 vec2 coord=proj.xy/proj.w*.5+.5+vec2(.007*x,.009*v+.039*(wx-.76));
 vec3 reflection=simpleSky?mix(vec3(.09,.24,.31),vec3(.61,.86,.98),smoothstep(.0,.56,r.y+.21*wide.r)):texture2D(mirrorMap,clamp(coord,.001,.999)).rgb;
 float fresnel=pow(1.-clamp(-dot(ray,n),0.,1.),3.);
 float sun=pow(max(0.,dot(normalize(vec3(-.72,.31,-1.)),r)),96.);
 float caustic=pow(1.-min(1.,abs(wide.x-.66+.07*v)),18.);
 vec3 deep=mix(vec3(.001,.265,.29),vec3(.007,.55,.44),smoothstep(.38,1.,edge+x));
 vec3 col=mix(deep,reflection,.12+.52*fresnel);
 col+=vec3(.35,.68,.59)*caustic*smoothstep(.55,1.,edge)*.45;
 col+=vec3(1.,.74,.35)*sun*(.14+max(v,0.)*.35);
 col+=vec3(.76,.97,.99)*smoothstep(1.22,1.52,v)*(.038+.19*fresnel);
 col=mix(col,vec3(.74,.97,.88),.72*smoothstep(.93,.985,edge+.013*v));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;
const fallsFS = `
uniform sampler2D grain;
uniform float time;
varying vec2 st;
varying vec3 worldPos;
void main(){
 float v=st.y,x=st.x,run=time*1.73+worldPos.x*.19;
 float t=texture2D(grain,vec2(x*1.16,v*.066+run*.035)).r;
 float foam=texture2D(grain,vec2(x*1.57,v*.56+run*.31)).r;
 float w=x+.018*sin(19.*v+3.*run+26.*x)+.065*(t-.79);
 float alpha=smoothstep(.0,.12,min(w,1.-w))*(.21+.79*smoothstep(.5,.82,t));
 float threads=sin(367.*w+sin(v*4.+run)*2.)*.074;
 float white=clamp(.025+1.13*(t-.5)+.91*(foam-.5)+threads+.74*pow(1.-v,3.),.0,1.);
 vec3 c=mix(vec3(.033,.186,.32),vec3(.82,.93,.99),white);
 c+=vec3(.2,.14,.065)*pow(1.-x,4.);
 gl_FragColor=vec4(c,alpha*clamp(.24+.67*white,.1,.97));
 #include <colorspace_fragment>
}`;

function cataracts(scene, grain, time) {
  const mat = new T.ShaderMaterial({
    uniforms: { time, grain: { value: grain } },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 st;varying vec3 worldPos;void main(){st=uv;worldPos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(worldPos,1.);}`,
    fragmentShader: fallsFS,
  });
  const next = random(931);
  const plumes = [];
  for (const [x, z, height, width, foot] of [
    [-9, -27.1, 10.6, 2.4, 0.53],
    [-5.6, -26.8, 7.3, 1.6, 0.6],
    [-1.2, -26.7, 11.3, 4, 0.65],
    [4.1, -26.8, 11.3, 2.65, 0.53],
    [7.2, -26.8, 11.1, 2.05, 0.6],
    [11.3, -26.8, 13.1, 1.3, 0.7],
    [-15, -47, 13.3, 1.9, 0.8],
    [-19.1, -48, 11.4, 1.8, 0.85],
    [1, -39.2, 16.8, 3.8, 10.6],
    [6, -39.2, 16.1, 4.4, 10.35],
    [-13, -39.6, 11.3, 3.4, 8.5],
    [17, -40, 10, 2.4, 0.66],
  ]) {
    for (let layer = 0; layer < 3; layer++) {
      const g = new T.PlaneGeometry(1, 1, 18, 16),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i),
          v = p.getY(i) + 0.5;
        p.setXYZ(
          i,
          x + u * width * (1.07 + 0.12 * layer + 0.33 * (1 - v)) + 0.083 * Math.sin(16 * u + v * 5),
          foot + v * (height - foot) + 0.31 * Math.sin(7 * u) * v,
          z +
            0.16 * layer +
            1.23 * Math.sqrt(1 - v) +
            0.22 * Math.sin(14 * u + layer + v * 3) -
            0.45 * Math.pow(v, 6),
        );
      }
      spill(g, x, height, foot, layer);
      const mesh = addMesh(scene, g, mat, "Kaskade");
      mesh.renderOrder = 2;
    }
    for (let j = 0; j < 12; j++)
      plumes.push([x + (next() - 0.5) * width * 1.55, foot, z + 1.68 + next(), 1.3 + next() * 3, next()]);
  }
  const fog = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { grain: { value: grain }, time },
      vertexShader: `varying vec2 st;void main(){st=uv;vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec2 st;uniform sampler2D grain;uniform float time;void main(){float n=texture2D(grain,st*.65+vec2(time*.03,-time*.08)).x;
  float soft=1.-smoothstep(.07,.5,length(st-.5));gl_FragColor=vec4(.9,.969,1.,soft*n*.28);}`,
    }),
    plumes.length,
  );
  fog.renderOrder = 3;
  fog.frustumCulled = false;
  scene.add(fog);
  const bow = addMesh(
    scene,
    new T.PlaneGeometry(19, 12),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st;void main(){float r=length((st-vec2(.54,.04))*vec2(1.58,1.));float t=(r-.55)*13.;
 vec3 c=.5+.5*cos(6.28*(t*.8+vec3(.24,.56,.85)));gl_FragColor=vec4(c+.22,.29*(.97-st.x)*smoothstep(.07,.26,st.y)*(1.-smoothstep(.24,.53,abs(t-.5))));}`,
    }),
    "Regenbogen",
  );
  bow.position.set(0.4, 5.25, -22.6);
  bow.renderOrder = 4;
  const marker = new T.Object3D();
  return () => {
    plumes.forEach(([x, y, z, s, a], i) => {
      const angle = time.value * 0.67 + 12 * a;
      marker.position.set(x + 0.52 * Math.sin(angle), y + 0.22 * s + 0.41 * Math.cos(angle), z);
      marker.scale.set(s * 1.52, s * 1.2, 1);
      marker.updateMatrix();
      fog.setMatrixAt(i, marker.matrix);
    });
    fog.instanceMatrix.needsUpdate = true;
  };
}
export function waters(scene, grain) {
  const time = { value: 0 },
    mirror = new T.PerspectiveCamera(),
    vp = new T.Matrix4(),
    target = new T.Vector3();
  const fb = new T.WebGLRenderTarget(640, 360, { depthBuffer: true });
  const pond = addMesh(
    scene,
    new T.CircleGeometry(1, 164).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: {
        time,
        grain: { value: grain },
        simpleSky: { value: true },
        mirrorVP: { value: vp },
        mirrorMap: { value: fb.texture },
      },
      vertexShader: `varying vec3 lake;void main(){lake=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(lake,1.);}`,
      fragmentShader: waterFS,
    }),
    "Spiegelsee",
  );
  pond.scale.set(18, 1, 19);
  const spray = cataracts(scene, grain, time);
  const plane = new T.Plane(new T.Vector3(0, 1, 0), -0.012);
  let last = -Infinity,
    previous = new T.Vector3(1e4, 0, 0),
    look = new T.Vector3(),
    lastLook = new T.Vector3();
  function reflect(renderer, camera, low, t) {
    time.value = t;
    spray();
    pond.material.uniforms.simpleSky.value = low;
    if (low) return;
    camera.getWorldDirection(look);
    const max = low ? 320 : 640,
      w = Math.max(1, Math.round(max * Math.min(camera.aspect, 1))),
      h = Math.max(1, Math.round(max / Math.max(1, camera.aspect)));
    if (
      w === fb.width &&
      h === fb.height &&
      previous.distanceTo(camera.position) < 0.09 &&
      lastLook.dot(look) > 0.9997 &&
      t - last < (low ? 0.26 : 0.09)
    )
      return;
    last = t;
    previous.copy(camera.position);
    lastLook.copy(look);
    fb.setSize(w, h);
    mirror.copy(camera);
    mirror.position.y *= -1;
    target.copy(look).add(camera.position);
    target.y *= -1;
    mirror.up.set(0, -1, 0);
    mirror.lookAt(target);
    mirror.updateMatrixWorld();
    vp.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    const old = renderer.getRenderTarget(),
      clip = renderer.clippingPlanes,
      shadows = renderer.shadowMap.autoUpdate;
    try {
      pond.visible = false;
      renderer.clippingPlanes = [plane];
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(fb);
      renderer.render(scene, mirror);
    } finally {
      renderer.setRenderTarget(old);
      renderer.clippingPlanes = clip;
      renderer.shadowMap.autoUpdate = shadows;
      pond.visible = true;
    }
  }
  return { reflect, dispose: () => fb.dispose() };
}
