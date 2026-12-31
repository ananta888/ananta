import * as T from "three";
import { relief } from "../biome.js";
import { addMesh } from "./surfaces.js";
export function sky(scene, grain, ridge) {
  scene.fog = new T.FogExp2(0xa7cceb, 0.0084);
  const dome = addMesh(
    scene,
    new T.SphereGeometry(171, 36, 22),
    new T.ShaderMaterial({
      uniforms: { cloud: { value: grain } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;uniform sampler2D cloud;
  void main(){vec3 v=normalize(dir);float sun=max(0.,dot(v,normalize(vec3(-.684,.348,-1.))));
  vec3 c=mix(vec3(1.,.72,.45),vec3(.06,.38,.85),smoothstep(.025,.43,v.y));
  vec2 uv=v.xz/max(v.y+.095,.03);float n=texture2D(cloud,uv*.19).r*.68+.32*texture2D(cloud,uv*.52).r;
  c=mix(c,vec3(1.,.91,.86),smoothstep(.79,.99,n)*smoothstep(.015,.25,v.y));
  c+=vec3(1.,.43,.075)*(.42*pow(sun,28.)+1.04*pow(sun,185.))+vec3(1.,.83,.44)*2.8*smoothstep(.9989,.9995,sun);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }`,
    }),
    "Abendhimmel",
  );
  dome.renderOrder = -5;
  const geo = new T.BufferGeometry(),
    positions = [],
    colors = [];
  for (let i = 0; i < ridge.positions.length; i += 3) {
    const [x, y, z] = ridge.positions.slice(i, i + 3);
    const v = relief(x * 2, z * 2),
      h = (y + 1) * (0.84 + 0.34 * v) + 1.26 * Math.sin(x * 1.6 + z * 2.6);
    positions.push(x * 1.28, h, z * 1.27);
    const c = new T.Color(0x536183);
    c.lerp(new T.Color(0xece5e3), T.MathUtils.smoothstep(h + v * 7, 19, 30));
    colors.push(...c.toArray());
  }
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(ridge.indices);
  geo.computeVertexNormals();
  addMesh(
    scene,
    geo,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, flatShading: true }),
    "Bergkamm",
  );
  // Craggy ridge between the distant meshopt skyline and the basalt terraces.
  const layer = new T.PlaneGeometry(176, 1, 260, 16),
    p = layer.attributes.position,
    tones = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      v = p.getY(i) + 0.5;
    const folds = relief(x * 1.7, -74 + v * 5) * 4 + relief(x * 7, v * 14) * 2.1;
    const peak = 13 + 14 * Math.pow(1 - Math.abs(Math.sin(0.084 * x + 0.38)), 1.6) + folds;
    const y = v * peak;
    p.setXYZ(i, x, y, -64 - 14 * v + 3.1 * relief(2 * x, y * 0.77) + 0.71 * folds);
    const c = new T.Color(0x465989).lerp(new T.Color(0x99a6ba), v * 0.56 + 0.14 * folds);
    c.lerp(new T.Color(0xffefd7), T.MathUtils.smoothstep(y + folds, 22, 32));
    tones.push(...c.toArray());
  }
  layer.setAttribute("color", new T.Float32BufferAttribute(tones, 3));
  layer.computeVertexNormals();
  addMesh(scene, layer, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), "Felsgrat");
  const sun = new T.DirectionalLight(0xffdfac, 3.38);
  sun.position.set(-17, 27, 19);
  sun.target.position.set(0, 0, 15);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -22, right: 22, bottom: -20, top: 20, near: 0.5, far: 74 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.027;
  sun.shadow.bias = -0.00015;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target, new T.HemisphereLight(0xfff3e8, 0x829dc8, 1.63));
  const fill = new T.DirectionalLight(0xffda92, 2.44);
  fill.position.set(-20, 11, -29);
  scene.add(fill);
  const cave = new T.PointLight(0xc069ff, 98, 12);
  cave.position.set(-24, 2.9, -22);
  scene.add(cave);
  return dome;
}
