import * as T from "three";
import { terrain } from "../valley.js";

// Close to the ground a small occlusion patch follows the contour even in
// the low profile, where the full directional shadow pass is switched off.
export function footfall(scene, guides) {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 st;void main(){float a=1.-smoothstep(.0,.51,length(st-.5));gl_FragColor=vec4(.036,.024,.044,.34*a);}`,
  });
  const pads = guides.map(() => {
    const pad = new T.Mesh(new T.PlaneGeometry(1.37, 1.26, 10, 6).rotateX(-Math.PI / 2), material);
    scene.add(pad);
    return pad;
  });
  return () => {
    for (const [i, pad] of pads.entries()) {
      const { snake } = guides[i];
      pad.visible = snake.visible;
      if (!pad.visible) continue;
      const { x, z } = snake.position;
      const a = -snake.rotation.y,
        c = Math.cos(a),
        s = Math.sin(a);
      pad.position.set(x, 0, z);
      pad.rotation.y = -a;
      const p = pad.geometry.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const u = p.getX(j),
          v = p.getZ(j);
        p.setY(j, terrain(x + c * u - s * v, z + s * u + c * v) + 0.009);
      }
      p.needsUpdate = true;
    }
  };
}

export function lights(scene) {
  const locations = [];
  function lamp(x, y, z, scale) {
    locations.push([x, y, z, scale]);
  }
  function finish() {
    const glow = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        vertexShader: `varying vec2 st;void main(){st=uv;vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);p.z+=.32;p.xy+=position.xy*instanceMatrix[0].x;gl_Position=projectionMatrix*p;}`,
        fragmentShader: `varying vec2 st;void main(){float f=1.-smoothstep(0.,.5,length(st-.5));gl_FragColor=vec4(1.,.51,.1,.76*f*f*f);}`,
      }),
      locations.length,
    );
    for (const [i, [x, y, z, s]] of locations.entries())
      glow.setMatrixAt(i, new T.Matrix4().makeScale(2.4 * s, 2.4 * s, 1).setPosition(x, y, z));
    glow.renderOrder = 5;
    scene.add(glow);
  }
  return { lamp, finish };
}
