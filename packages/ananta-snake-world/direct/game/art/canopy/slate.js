import * as T from "three";
// The basalt pillars share one material. World-space grain continues
// between adjacent instances and does not swim when the player moves.
export function slate(scene, grain) {
  const stone = new T.ShaderMaterial({
    uniforms: { grain: { value: grain } },
    vertexColors: true,
    vertexShader: `
  varying vec3 stone,tint,n;
  varying float height;
  void main(){
   vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
   stone=w.xyz;tint=instanceColor*color.rgb;
   height=position.y+.5;
   mat3 frame=mat3(instanceMatrix);
   n=normalize(frame*(normal/vec3(dot(frame[0],frame[0]),dot(frame[1],frame[1]),dot(frame[2],frame[2]))));
   gl_Position=projectionMatrix*viewMatrix*w;
  }`,
    fragmentShader: `
  uniform sampler2D grain;
  varying vec3 stone,tint,n;
  varying float height;
  void main(){
   vec2 st=vec2(stone.x+.36*stone.z,stone.y);
   float mass=texture2D(grain,st*vec2(.125,.038)).r;
   float chip=texture2D(grain,st*vec2(.64,.19)+.056*mass).r;
   float crack=abs(sin(st.x*4.+.39*st.y+mass*6.+.48*chip));
   float strata=texture2D(grain,st*vec2(.066,.55)).r;
   float face=dot(normalize(n),normalize(vec3(-.75,.65,.16)));
   float side=smoothstep(-.24,.63,face+.45*(chip-.73)+.35*(mass-.71));
   float rib=smoothstep(.04,.18,crack);
   float moss=smoothstep(.80,.977,height+.16*(mass-.69)+.12*(chip-.71));
   vec3 shade=mix(vec3(.086,.181,.35),vec3(.39,.50,.61),side);
   vec3 c=tint*shade*(.31+.55*mass+.46*chip+.21*strata)*(.59+.41*rib);
   c+=vec3(.62,.42,.18)*pow(side,4.)*max(0.,chip-.48);
   c=mix(c,vec3(.26,.41,.035)*(.07+.77*side+.28*chip),moss);
   vec3 mist=vec3(.42,.63,.89);
   float dist=length(stone-cameraPosition);
   c=mix(c,mist,1.-exp(-.000039*dist*dist));
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
  }`,
  });
  const pillars = scene.children.filter((m) => m.name === "Schiefer").map((m) => [m, m.material]);
  for (const [mesh] of pillars) mesh.material = stone;
  return () => {
    for (const [mesh, src] of pillars) mesh.material = src;
    stone.dispose();
  };
}
