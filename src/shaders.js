const noise = /* glsl */`
vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(dot(hash2(i), f), dot(hash2(i + vec2(1, 0)), f - vec2(1, 0)), u.x),
             mix(dot(hash2(i + vec2(0, 1)), f - vec2(0, 1)), dot(hash2(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y);
}
const mat2 rot = mat2(1.6, 1.2, -1.2, 1.6);
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = rot * p; a *= 0.5; } return s; }
float ridged(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { float n = 1.0 - abs(noise(p)); s += a * n * n; p = rot * p; a *= 0.5; } return s; }
`

/* terrain: ridged mountains, height contours, a faint survey grid and a red scan ring */
export const terrainVert = /* glsl */`
${noise}
varying vec3 vW;
varying float vH;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec2 q = w.xz * 0.011;
  float h = ridged(q) * 30.0 + fbm(q * 2.3) * 7.0 - 14.0;
  float valley = smoothstep(18.0, 0.0, abs(w.x)) * smoothstep(-30.0, 40.0, w.z) * 6.0;
  h -= valley;
  w.y += h;
  vH = h;
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`
export const terrainFrag = /* glsl */`
uniform vec3 uBg, uLine, uRed, uScan, uCam;
uniform float uScanR, uScanW, uFogNear, uFogFar, uTime;
varying vec3 vW;
varying float vH;
float lines(float v) { float c = abs(fract(v - 0.5) - 0.5) / fwidth(v); return 1.0 - min(c, 1.0); }
void main() {
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
  if (n.y < 0.0) n = -n;
  float light = clamp(dot(n, normalize(vec3(-0.45, 0.75, 0.35))), 0.0, 1.0);
  vec3 col = mix(vec3(0.004, 0.006, 0.008), vec3(0.028, 0.034, 0.04), light);
  float fine = lines(vH * 0.5);
  float major = lines(vH * 0.1);
  vec2 gv = vW.xz / 24.0;
  vec2 g = abs(fract(gv - 0.5) - 0.5) / fwidth(gv);
  float grid = 1.0 - min(min(g.x, g.y), 1.0);
  col += uLine * (fine * 0.035 + major * 0.13 + grid * 0.018);
  float d = length(vW.xz - uScan.xz);
  float ring = smoothstep(uScanW, 0.0, abs(d - uScanR)) * uScan.y * (1.0 - uScanR / 60.0);
  col += uRed * ring * 0.35;
  float fog = smoothstep(uFogNear, uFogFar, length(vW - uCam));
  col = mix(col, uBg, fog);
  gl_FragColor = vec4(col, 1.0);
}
`

/* hologram: fresnel rim glow with moving scanlines */
export const holoVert = /* glsl */`
varying vec3 vN;
varying vec3 vV;
varying float vY;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vV = normalize(cameraPosition - w.xyz);
  vY = w.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`
export const holoFrag = /* glsl */`
uniform vec3 uColor;
uniform float uTime, uAlpha;
varying vec3 vN;
varying vec3 vV;
varying float vY;
void main() {
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
  float scan = 0.5 + 0.5 * sin(vY * 16.0 - uTime * 3.0);
  float a = (f * 0.5 + 0.03 + scan * 0.03) * uAlpha;
  gl_FragColor = vec4(uColor * (0.35 + f * 0.9), a);
}
`

/* trails: routes and Monte Carlo runs, drawn up to uProg with optional marching dashes */
export const trailVert = /* glsl */`
attribute float aT;
varying float vT;
void main() {
  vT = aT;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`
export const trailFrag = /* glsl */`
uniform vec3 uColor;
uniform float uAlpha, uDash, uTime, uProg;
varying float vT;
void main() {
  if (vT > uProg) discard;
  vec3 col = uColor;
  float a = uAlpha;
  float dash = step(0.45, fract(vT * 60.0 - uTime * 1.2));
  a *= mix(1.0, dash, uDash);
  float head = smoothstep(uProg - 0.06, uProg, vT) * step(uProg, 0.999);
  col += head * 0.6;
  gl_FragColor = vec4(col, a);
}
`
