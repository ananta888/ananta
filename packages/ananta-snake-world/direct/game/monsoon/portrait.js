import * as T from "three";

// The approved iris mesh carries a dark pupil and the actor's original
// colour. The lid is a separate morphing surface. Leave it on its GLB clip.
export const corneaVertex = `
 varying vec3 pigment,normalW,eyeW;
 varying vec3 localLens;
 void main(){
   vec4 eye=modelViewMatrix*vec4(position,1.);
   normalW=normalize(normalMatrix*normal)*mat3(viewMatrix);
   eyeW=-eye.xyz*mat3(viewMatrix);
   localLens=position;
   pigment=color.rgb;
   gl_Position=projectionMatrix*eye;
 }`;
export const corneaFragment = `
 varying vec3 pigment,normalW,eyeW,localLens;
 void main(){
   vec3 n=normalize(normalW),v=normalize(eyeW);
   vec3 reflected=reflect(-v,n);
   float rim=1.-clamp(dot(n,v),0.,1.);
   float sky=smoothstep(.02,.84,reflected.y);
   float edge=1.-smoothstep(.76,.97,length(localLens.xy*vec2(1.,1.11)));
   float light=dot(reflected,normalize(vec3(-.55,.76,.35)));
   float source=pow(max(0.,light),48.);
   float glint=pow(max(0.,dot(reflected,normalize(vec3(.58,.42,-.45)))),84.);
   float pupil=1.-smoothstep(.024,.135,max(max(pigment.r,pigment.g),pigment.b));
   vec3 c=pigment*(1.15+.48*edge-.44*localLens.y);
   c=mix(c,vec3(.003,.006,.02),pupil*.54);
   c+=vec3(.11,.2,.3)*sky*(.25+.75*rim)+vec3(.037,.081,.099)*rim*rim;
   c+=vec3(1.,.89,.71)*source*1.52+vec3(.45,.81,1.)*glint*.86;
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
 }`;

// The existing enamel material is private to each attached mesh. Keep its
// bind-space coordinates, gold mask, original pigments and joint transform.
function luster(mat) {
  const anchor = "tint*=1.+s.x;";
  if (!mat.fragmentShader.includes(anchor)) throw Error("Schuppenprofil fehlt");
  mat.fragmentShader = mat.fragmentShader.replace(
    anchor,
    `
 #ifdef HEAD
   // Avoid dark, over-accentuated grooves across the mobile jaw.
   float faceSoft=smoothstep(.06,.22,bindPos.y-pivot.y);
   s*=1.-.33*faceSoft;
 #endif
 float width=length(fwidth(st));
 float glintBand=(1.-smoothstep(.18,.84,width))*(1.-smoothBelly);
 float notch=fract(st.y+.08*sin(st.x*6.283185));
 float bevel=glintBand*smoothstep(.48,.91,notch)*(1.-smoothstep(.90,1.,notch));
 s.z+=.095*bevel;
 tint*=1.+s.x+.094*bevel;
 `,
  );
}
export function portraits(art) {
  const original = [];
  const glass = new T.ShaderMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    vertexShader: corneaVertex,
    fragmentShader: corneaFragment,
  });
  for (const guide of art.guides) {
    for (const node of [
      guide.skull.skin,
      guide.join.loft,
      guide.snake.getObjectByName(guide.snake.name + "-skin"),
    ])
      luster(node.material);
  }
  for (const root of [...art.guides.map((g) => g.snake), art.turtle.root]) {
    for (const side of [0, 1]) {
      const eye = root.getObjectByName("Eye" + side);
      if (
        !eye?.isMesh ||
        !eye.geometry.attributes.color ||
        !root.getObjectByName("Lid" + side)?.morphTargetInfluences
      )
        throw Error("Augenpaar fehlt");
      original.push([eye, eye.material]);
      eye.material = glass;
    }
  }
  return () => {
    for (const [eye, material] of original) eye.material = material;
    glass.dispose();
  };
}
