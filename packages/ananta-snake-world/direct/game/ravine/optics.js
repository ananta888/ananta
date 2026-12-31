// Directions follow the existing Abendhimmel sun disc and valley key light.
// All mixing is in linear light, before Three's single output conversion.
export const optics = {
  sun: [-0.44, 0.276, -1],
  key: [-17, 27, 4],
  extinction: [2.26, 0.94, 0.71],
  haze: 0.000038,
  waterF0: 0.0204,
};
const vec = (a) => "vec3(" + a.map((n) => n.toFixed(5)).join(",") + ")";
export const daylight = `
const vec3 sunDirection=${vec(optics.sun)};
const vec3 valleyKey=${vec(optics.key)};
const vec3 absorption=${vec(optics.extinction)};
const float waterF0=${optics.waterF0.toFixed(6)};
const float airDensity=${optics.haze.toFixed(8)};
float againstSun(vec3 ray){
 float mu=max(0.,dot(ray,normalize(sunDirection)));
 return pow(mu,14.);
}
vec3 valleyAir(vec3 lit,vec3 p,float veil){
 vec3 d=p-cameraPosition;
 float d2=dot(d,d);
 float low=1.-smoothstep(3.,21.,.55*p.y+.45*cameraPosition.y);
 float optical=d2*airDensity*(.83+.58*low+.84*veil);
 float scatter=againstSun(d*inversesqrt(max(d2,.00001)));
 vec3 haze=mix(vec3(.35,.545,.76),vec3(.99,.74,.46),scatter);
 return mix(lit,haze,1.-exp(-optical));
}
`;
