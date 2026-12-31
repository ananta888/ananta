// Follow each cliff crest back into the rock and let the wider sheets
// spread over intermediate shelves. Leave the splash anchors and the
// climbable ledge unchanged. All coordinates are in world metres.
export function spill(geometry, x, height, foot, layer) {
  const p = geometry.attributes.position,
    uv = geometry.attributes.uv;
  const front = foot < 1 && height > 7;
  const ledge = front && (x === -9 || x === -1.2 || x === 4.1);
  const level = x < -2 ? 0.36 : x < 0 ? 0.55 : 0.25;
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i) - 0.5,
      v = uv.getY(i);
    if (v === 0) continue;
    const roll = Math.exp(-(((1 - v) * 16) ** 2));
    const flow = 4 * v * (1 - v);
    const apron = ledge ? Math.exp(-(((v - level) * 8) ** 2)) : 0;
    const edge = Math.sin(9 * u + layer * 0.6 + x);
    p.setX(i, p.getX(i) + flow * (0.33 * Math.sin(x * 5) + 0.095 * edge) + 0.68 * u * apron);
    p.setZ(i, p.getZ(i) - 0.69 * roll + 0.64 * apron + flow * (0.23 * edge + 0.08 * layer));
    p.setY(i, p.getY(i) + 0.13 * roll + 0.16 * apron * edge);
  }
  p.needsUpdate = true;
}

// Keep the batched waterfall and its original transported time. Varying
// curtains split at the crest and reunite in a low sunlit fan of foam.
export const curtain = `
uniform float time;
uniform sampler2D grain;
varying vec2 st;
varying vec3 worldPos;
varying float offset;
void main(){
 float x=st.x,y=st.y;
 float descent=sqrt(max(.0,1.015-y));
 float phase=offset*.49+worldPos.x*.063;
 float t=time*(.45+.026*offset)-descent;
 float n=texture2D(grain,vec2(.73*x+phase,.18*t+phase)).r-.76;
 float sheet=x+.017*sin(21.*x+t*8.+phase)+.162*n*descent;
 float threads=texture2D(grain,vec2(1.63*sheet+phase,t*.092)).r;
 float froth=texture2D(grain,vec2(.67*sheet+phase,t*.77)).r;
 float shelf=worldPos.x< -3.?.36:worldPos.x<1.?.55:.25;
 float stepMist=(1.-smoothstep(.0,.13,abs(y-shelf+.086*n)))*step(-30.,worldPos.z)*
   (1.-smoothstep(1.2,1.95,min(abs(worldPos.x+9.),min(abs(worldPos.x+1.2),abs(worldPos.x-4.1)))));
 float lower=1.-smoothstep(0.,.26,y-.33*n);
 float crest=smoothstep(.87,1.,y);
 float mist=max(lower,stepMist*.74);
 float side=abs(sheet-.5)+.163*(.74-threads);
 float width=.35+.16*descent+.082*sin(phase*17.)+.13*mist;
 float alpha=1.-smoothstep(width-.14,width+.008,side);
 float dense=clamp(2.4*(threads-.64)+1.16*(froth-.56)+.6*n,0.,1.);
 float ribs=sin(sheet*154.+phase*23.+t*7.9+22.*n)*.078;
 float light=clamp(.17+.75*dense+.46*mist+.47*crest+ribs,0.,1.);
 vec3 sky=mix(vec3(.06,.21,.33),vec3(.41,.70,.80),smoothstep(.16,.68,light));
 vec3 sun=mix(vec3(.76,.88,1.),vec3(1.,.884,.68),(.42+.54*crest)*(1.-x));
 vec3 tint=mix(sky,sun,smoothstep(.48,.98,light));
 gl_FragColor=vec4(tint,alpha*min(.92,.10+.59*dense+.19*mist+.15*crest));
 #include <colorspace_fragment>
}`;
