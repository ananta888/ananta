import * as T from "three";
// Low sun picking out the western edge of each rib. The snow line responds
// to the actual gradient and fine striations. These surfaces have no image
// data from the private concept art.
export function schist(grain, far) {
  return new T.ShaderMaterial({
    uniforms: { grain: { value: grain }, tier: { value: Number(far) } },
    side: T.DoubleSide,
    vertexShader: `
   attribute float groove;
   varying vec3 rock,N;
   varying vec2 st;
   varying float channel;
   void main(){
    channel=groove;st=uv;rock=position;N=normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
    fragmentShader: `
   varying vec3 rock,N;
   varying vec2 st;
   varying float channel;
   uniform sampler2D grain;
   uniform float tier;
   void main(){
     vec3 toSun=normalize(vec3(-.84,.39,-.65));
     vec3 n=normalize(N);
     vec3 v=normalize(rock-cameraPosition);
     float sun=pow(max(0.,dot(v,normalize(vec3(-.684,.348,-1.)))),27.);
     float cut=texture2D(grain,st*vec2(2.4,.46)+vec2(st.y*.74,0.)).r;
     float grainy=texture2D(grain,4.37*st).r;
     float bare=smoothstep(.03,.55,n.y);
     float dip=smoothstep(.18,.75,channel+(cut-.68)*.48);
     float light=smoothstep(-.12,.62,dot(n,toSun)+.28*(cut-.65));
     float snow=smoothstep(33.,40.,rock.y+4.*bare+7.*(grainy-.7)+6.*(cut-.72)-4.*dip);
     vec3 face=mix(vec3(.033,.072,.135),vec3(.11,.166,.28),bare);
     face=mix(face,vec3(.38,.47,.68),snow);
     face=mix(face,vec3(.022,.111,.094),.63*bare*(1.-tier)*(1.-smoothstep(12.,20.,rock.y)));
     face*=.71+.56*cut-.28*dip;
     face+=vec3(.9,.48,.21)*light*(.107+.29*snow+.167*bare+.14*cut);
     float cloud=texture2D(grain,rock.xy*vec2(.033,.156)+vec2(.18,.52)).r;
     float fog=(1.-smoothstep(7.,23.+tier*6.,rock.y+9.*(cloud-.64)));
     vec3 air=mix(vec3(.52,.67,.91),vec3(1.,.759,.6),sun);
     float density=clamp(.065+.13*tier+.49*fog+sun*.16,.05,.79);
     vec3 col=mix(face,air,density)+vec3(.6,.32,.14)*sun*(.16+.38*light);
     gl_FragColor=vec4(col,1.);
     #include <colorspace_fragment>
   }`,
  });
}
