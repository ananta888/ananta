import { lakeLight } from "../art/canopy/lake.js";

// Keep both original reflection paths and the lanterns. Replace the
// elliptical foam line with depth, slope and exposure at the actual bank.
const reflection = lakeLight.indexOf(" float shoal=");
const sun = lakeLight.indexOf(" vec3 sun=", reflection);
const foam = lakeLight.indexOf(" float foam=", sun);
const output = lakeLight.indexOf(" gl_FragColor=", foam);
if (reflection < 0 || sun <= reflection || foam <= sun || output <= foam)
  throw Error("Unbekanntes Seeprofil");

export const shoalLight =
  `
uniform sampler2D catchment;
uniform vec4 gridUV;
` +
  lakeLight.slice(0, reflection) +
  `
 vec4 bed=texture2D(catchment,p*gridUV.xy+gridUV.zw);
 float depth=max(0.,1.6-2.*bed.r);
 float sunlit=.39+.61*bed.g;
 float shelf=1.-smoothstep(.01,1.14,depth);
 float reach=depth/max(.25,-ray.y);
 vec3 transmit=exp(-vec3(2.28,1.01,.76)*reach);
 vec3 sand=mix(vec3(.23,.27,.15),vec3(.69,.56,.27),bed.b);
 sand=mix(sand,vec3(.094,.16,.17),bed.a*.74);
 float shoal=smoothstep(.48,1.,edge+.12*broad+.079*(bed.b-.5));
 vec3 water=mix(vec3(.002,.078,.115),vec3(.002,.386,.34),shoal);
 vec3 bottom=mix(water,sand,transmit);
 float gap=abs(a-b+.085*lines);
 float caustic=pow(1.-min(1.,gap),22.)*shoal;
 bottom*=sunlit*(.92+.48*broad+.13*bed.b);
 bottom+=vec3(.15,.55,.42)*caustic*sunlit*(.20+.47*shelf);
 vec3 c=mix(bottom,mirrored,.08+.56*fresnel);
` +
  lakeLight.slice(sun, foam) +
  `
 float waveline=depth+.038*lines+.12*(b-.74);
 float fade=1.-smoothstep(.04,.31,abs(waveline));
 float lace=smoothstep(.61,.96,a+.12*micro);
 c=mix(c,vec3(.78,.93,.91)*sunlit,.60*fade*lace);
` +
  lakeLight.slice(output);

export function bindWater(material, { map, grid }) {
  if (material.fragmentShader !== lakeLight || material.uniforms.catchment || material.uniforms.gridUV)
    throw Error("Seeprofil bereits belegt");
  material.uniforms.catchment = { value: map };
  material.uniforms.gridUV = { value: grid.uv };
  material.fragmentShader = shoalLight;
  material.needsUpdate = true;
  return () => {
    material.fragmentShader = lakeLight;
    delete material.uniforms.catchment;
    delete material.uniforms.gridUV;
    material.needsUpdate = true;
  };
}
