import { streams } from "./network.js";
import { lake } from "../valley.js";

// Locate all five intersections against the same ellipse as the solver.
// No additional screen pass or render target. Only shade the rim of the lake.
export function mouths() {
  return streams
    .filter((s) => s.to === "lake" || s.id === "out")
    .map((s) => {
      let a = s.start,
        b = s.end;
      for (let i = 0; i < 24; i++) {
        const q = s.sample((a + b) / 2);
        if (lake(q.x, q.z) > 1 === (s.id === "out")) b = q.z;
        else a = q.z;
      }
      return { ...s.sample((a + b) / 2), id: s.id };
    });
}
// Both surfaces converge to the same moving colour field at the five
// joins. World coordinates keep the water pattern continuous across meshes.
export const confluence = `
vec3 meeting(vec2 p,float clock){
 float k=p.y*5.7-clock*4.8+.65*sin(4.2*p.x+p.y);
 float sheen=.5+.3*sin(k+1.6*sin(p.x*7.))+.2*sin(2.42*k-p.x*11.);
 return mix(vec3(.016,.194,.182),vec3(.143,.455,.379),sheen);
}`;
export function ripple(material) {
  const old = material.fragmentShader;
  const end = "gl_FragColor=vec4(c,1.);";
  if (!old.includes(end)) throw Error("Pegel des Sees fehlt");
  const fronts = mouths()
    .map(
      (q) =>
        `{vec2 d=p-vec2(${q.x.toFixed(5)},${q.z.toFixed(5)});
    float travel=length(d*vec2(.86,1.));
    float rippleWeight=1.-smoothstep(.0,2.4,travel);
    float phase=travel*14.${q.id === "out" ? "+" : "-"}5.6*time+1.31*crest;
    float wave=smoothstep(.35,1.,sin(phase))*(1.-smoothstep(.71,2.7,fwidth(phase)));
    float band=abs(length(p/vec2(18.,19.))-1.);
    float spread=1.-smoothstep(.007,.062,band);
    c=mix(c,vec3(.19,.62,.56),rippleWeight*wave*.24);
    c=mix(c,meeting(p,time),spread*(1.-smoothstep(1.45,2.52,travel)));}`,
    )
    .join("\n");
  material.fragmentShader = confluence + old.replace(end, `if(dot(p,p)>195.){ ${fronts} } ${end}`);
  material.needsUpdate = true;
  return () => {
    material.fragmentShader = old;
    material.needsUpdate = true;
  };
}
