import * as THREE from 'three';
import { MID } from './soft';
export const shared = { uSky0: { value: new THREE.Color() }, uSky1: { value: new THREE.Color() }, uSky2: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uLeft: { value: new THREE.Color() }, uRight: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uRes: { value: new THREE.Vector2(1, 1) } };
const REVEAL = /* glsl */ `
uniform float uReveal; attribute vec2 fx; 
float revealOf(){ float k = clamp((uReveal * 1.32 - fx.x) / 0.32, 0., 1.); float s = k - 1.; return k <= 0. ? 0. : clamp(1. + 2.2 * s * s * s + 1.2 * s * s, 0., 1.1); }`;
export function worldMaterial(uReveal: { value: number }) {
  const m = new THREE.ShaderMaterial({
    lights: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, {}]),
    vertexShader: /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
${REVEAL}
attribute vec3 color; varying vec3 vC; varying vec3 vN; varying float vY; varying float vG; varying float vK;
void main(){
  vec3 objectNormal = normal; vec3 transformedNormal = normalMatrix * objectNormal; vec3 transformed = position; float k = revealOf(); vK = clamp(k, 0., 1.);
  vec4 worldPosition = modelMatrix * vec4(transformed, 1.); vY = worldPosition.y; worldPosition.y -= (1. - k) * 5.5; vC = color; vG = fx.y; vN = normalize(mat3(modelMatrix) * normal);
  vec4 mvPosition = viewMatrix * worldPosition; gl_Position = projectionMatrix * mvPosition;
  #include <shadowmap_vertex>
}`,
    fragmentShader: /* glsl */ `
#include <common>
#include <packing>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
uniform vec3 uSky0, uSky1, uSky2, uTop, uLeft, uRight, uShade; uniform vec2 uRes; uniform vec3 uLight;
varying vec3 vC; varying vec3 vN; varying float vY; varying float vG; varying float vK;
void main(){
  if (vK < .02) discard;
  vec3 n = normalize(vN); vec3 w = n * n; vec3 tint = (n.y > 0. ? uTop : uShade) * w.y + (n.z >= 0. ? uLeft : uShade) * w.z + (n.x >= 0. ? uRight : uShade) * w.x;
  float sh = dot(n, uLight) > .02 ? getShadowMask() : .55;
  vec3 c = vC * tint; c *= mix(mix(uShade, vec3(1.), .24), vec3(1.), sh); c *= .9 + .12 * clamp((vY + 3.) / 11., 0., 1.); c = mix(c, min(vec3(1.), vC * 1.04 + .05), vG * .85);
  float v = 1. - gl_FragCoord.y / uRes.y; vec3 sky = v < ${MID} ? mix(uSky0, uSky1, v / ${MID}) : mix(uSky1, uSky2, (v - ${MID}) / ${(1 - MID).toFixed(3)});
  float mist = 1. - smoothstep(-4.6, -.7, vY); c = mix(c, sky, max(mist, 1. - smoothstep(0., .75, vK))); gl_FragColor = vec4(c, 1.);
}`,
  });
  Object.assign(m.uniforms, shared, { uReveal, uLight: { value: new THREE.Vector3(0.42, 1, 0.78).normalize() } }); return m;
}
export function depthMaterial(uReveal: { value: number }) {
  const m = new THREE.MeshDepthMaterial(); m.onBeforeCompile = (s) => { s.uniforms.uReveal = uReveal; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${REVEAL}`).replace('#include <project_vertex>', 'vec4 mvPosition = modelMatrix * vec4(transformed, 1.); mvPosition.y -= (1. - revealOf()) * 5.5; mvPosition = viewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;'); }; return m;
}
