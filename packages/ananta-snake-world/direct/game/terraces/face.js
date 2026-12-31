import * as T from "three";

// Preserve the painted pupils (including Vasuki's narrower pupil) and
// the two independent blink morphs. Work only on the visible iris band.
function insert(src, anchor, block) {
  if (src.split(anchor).length !== 2) throw Error("Unbekannte Gesichtsfassung");
  return src.replace(anchor, block + "\n" + anchor);
}
export function eyes(art) {
  const glass = art.turtle.root.getObjectByName("Eye0").material;
  glass.fragmentShader = insert(
    glass.fragmentShader,
    "gl_FragColor=vec4(c,1.);",
    `
 vec2 disk=localLens.xy*vec2(1.,1.11111);
 float r=length(disk);
 float angle=atan(disk.y,disk.x+.00001);
 float strand=sin(angle*39.+r*7.)*.6+sin(angle*22.-r*14.)*.4;
 float band=smoothstep(.38,.54,r)*(1.-smoothstep(.69,.82,r));
 float iris=band*(1.-pupil)*(1.-smoothstep(.011,.09,fwidth(r)));
 float occlusion=smoothstep(.23,.91,disk.y);
 c*=1.+iris*(.25*strand+.19)-.45*occlusion;
 c*=1.-.4*smoothstep(.69,.86,r);
 c+=vec3(.053,.21,.23)*iris*max(-disk.y,0.);
 `,
  );
  for (const guide of art.guides) {
    const skin = guide.skull.skin,
      mat = skin.material;
    skin.updateWorldMatrix(true, false);
    const sockets = [0, 1].map((side) => {
      const eye = guide.snake.getObjectByName("Eye" + side);
      const origin = skin.worldToLocal(eye.getWorldPosition(new T.Vector3()));
      const radius = skin.worldToLocal(eye.localToWorld(new T.Vector3(1, 0, 0))).distanceTo(origin);
      return new T.Vector4(origin.x, origin.y, origin.z, radius);
    });
    mat.uniforms.socketA = { value: sockets[0] };
    mat.uniforms.socketB = { value: sockets[1] };
    mat.fragmentShader =
      "uniform vec4 socketA,socketB;\n" +
      insert(
        mat.fragmentShader,
        "gl_FragColor=vec4(c,1.);",
        `
 vec3 a=(bindPos-socketA.xyz)/socketA.w;
 vec3 b=(bindPos-socketB.xyz)/socketB.w;
 vec3 eye=dot(a,a)<dot(b,b)?a:b;
 float contour=length(eye*vec3(1.,1.13,1.));
 float shade=1.-smoothstep(1.03,1.76,contour);
 float brow=smoothstep(.26,1.17,eye.y)*(1.-smoothstep(.06,.29,abs(contour-1.6)));
 c*=1.-.51*shade;
 c+=vec3(.21,.125,.061)*brow;
 `,
      );
  }
}
