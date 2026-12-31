// Match the existing backlight direction in the schist shader and lake.
// Approximate single scattering along a view ray. No volume ray march.
export const air = `
varying vec3 dir;
uniform sampler2D cloud;
void main(){
 vec3 v=normalize(dir),sun=normalize(vec3(-.684,.348,-1.));
 float mu=clamp(dot(v,sun),-1.,1.);
 float height=max(v.y,.013);
 vec3 optical=vec3(.039,.081,.151)/(.056+height);
 vec3 transmit=exp(-optical);
 float rayleigh=.75*(1.+mu*mu);
 float forward=.082/pow(1.59-1.54*mu,1.42);
 vec3 horizon=mix(vec3(.79,.81,.95),vec3(1.,.61,.305),smoothstep(.19,1.,mu));
 vec3 c=mix(horizon,vec3(.022,.223,.62),smoothstep(.015,.6,height));
 c+=.25*rayleigh*(1.-transmit)*vec3(.44,.67,1.);
 vec2 uv=v.xz/(height+.12);
 vec2 p=uv*vec2(.078,.113);
 float base=texture2D(cloud,p).r;
 float wisps=texture2D(cloud,p*2.7+.054*base).r;
 float bank=.72*base+.28*wisps;
 float shade=texture2D(cloud,p+vec2(-.021,-.014)).r;
 float rim=clamp(2.4*(bank-shade),0.,1.);
 vec3 cloudColor=mix(vec3(.44,.53,.74),vec3(1.,.934,.855),smoothstep(.53,.87,bank));
 cloudColor+=vec3(.44,.25,.085)*rim;
 c=mix(c,cloudColor,.87*smoothstep(.71,.91,bank)*smoothstep(.026,.17,height));
 c+=vec3(1.,.53,.17)*forward*(.28+.28*rim);
 c+=vec3(1.,.74,.35)*(1.1*pow(max(0.,mu),310.)+2.7*smoothstep(.99967,.99986,mu));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;

// Reuse a single instanced quad batch. Each droplet has a continuous ballistic
// path and fades out before recycling. The clock stops with reduced motion.
export const jet = `
uniform float time;
varying vec2 pointUV;
varying float strength;
void main(){
 vec4 seed=instanceMatrix[3];
 float u=fract(seed.w+time*instanceMatrix[0].x);
 vec3 speed=instanceMatrix[1].xyz;
 vec3 p=seed.xyz+speed*u;
 p.y-=speed.y*u*u;
 float r=instanceMatrix[2].x*(1.+u);
 vec4 eye=modelViewMatrix*vec4(p,1.);
 eye.xy+=position.xy*r;
 pointUV=uv;
 strength=smoothstep(.0,.13,u)*(1.-smoothstep(.46,1.,u));
 gl_Position=projectionMatrix*eye;
}`;
export const spray = `
varying vec2 pointUV;
varying float strength;
void main(){
 float f=max(0.,1.-4.*dot(pointUV-.5,pointUV-.5));
 gl_FragColor=vec4(1.,.94,.76,strength*f*f*.78);
}`;
