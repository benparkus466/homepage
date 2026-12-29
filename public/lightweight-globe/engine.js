// Lightweight Globe: an engraved globe drawn with two families of crossing lines.
//   1. Only the visible cap is touched. A parallel at latitude p is visible for |l - lc| < acos((cos r - sin p sin pc) / (cos p cos pc)).
//   2. Lines sit on a power-of-two ladder, so their spacing on screen stays between s0 and 2 s0 at any zoom.
//   3. Each strip zigzags: even samples carry the upper edge and odd samples the lower one, so no sample is computed twice.
//   4. Line width = tone x local spacing, so ink coverage equals the tone everywhere, also at the limb.
//   5. The second family is made of rhumb lines, l = l0 + tan(b) ln tan(pi/4 + p/2), which cross every parallel at one angle.
// Tone is read only at the line samples, never per pixel. Nothing is drawn while nothing moves.
export const RAD = Math.PI / 180, TAU = 2 * Math.PI;
const { sin, cos, tan, acos, asin, atan2, sqrt, log, log2, floor, ceil, round, min, max, abs, PI } = Math;
export const clamp = (x, a, b) => min(b, max(a, x));
export const vec = (lo, la) => { const c = cos(la * RAD); return [c * cos(lo * RAD), c * sin(lo * RAD), sin(la * RAD)]; };
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const wrap = lo => ((lo + 540) % 360 + 360) % 360 - 180;
export const lonlat = p => [atan2(p[1], p[0]) / RAD, asin(clamp(p[2] / Math.hypot(...p), -1, 1)) / RAD];

// Subsolar point and sidereal time from the low-precision almanac formulas (about 0.01 degree).
export function sun(t) {
  const d = +t / 864e5 - 10957.5, g = (357.529 + 0.98560028 * d) * RAD;
  const L = (280.459 + 0.98564736 * d + 1.915 * sin(g) + 0.02 * sin(2 * g)) * RAD, e = (23.439 - 3.6e-7 * d) * RAD;
  const gmst = (280.46061837 + 360.98564736629 * d) % 360;
  return { lo: wrap(atan2(cos(e) * sin(L), cos(L)) / RAD - gmst), la: asin(sin(e) * sin(L)) / RAD, gmst };
}

const K = 32, A = K - 2, BETA = 30 * RAD, TB = tan(BETA), CB = cos(BETA);
const BORDER = [-1, -.5, 0, .5, 1].flatMap(k => [[k, -1], [k, 1], [-1, k], [1, k]]);
const TEX = ['uDay', 'uNight', 'uHeight', 'uCloud', 'uIds', 'uShare', 'uIcon', 'uTint', 'uPatch', 'uMilky', 'uMaskA', 'uMaskB', 'uShelf', 'uMoon', 'uNames', 'uNear', 'uIce'];
export const MODES = { satellite: 0, relief: 1, ev: 2, paper: 3 };

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
const float PI = 3.141592653589793;`;
// Share of the sea under ice, month by month: two maps seen from above the poles, 12 for the north and 12 for the south. uFloe is the month, 0 for the middle of January, and below 0 there is no ice.
const FLOE = `
uniform sampler2D uIce; uniform float uFloe, uThaw;
float floeAt(float i, vec2 k) { vec2 g = vec2(mod(i, 4.), floor(i / 4.)); return textureLod(uIce, (g + k) / vec2(4., 6.), 0.).r; }
float floe(vec3 P) {
  float z = abs(P.z); if (uFloe < 0. || z < .65) return 0.; float r = 2. * sqrt(max(1. - z, 0.) / (1. + z)), a = atan(P.y, P.x);
  vec2 k = clamp(vec2(.5 + r * sin(a) / 1.8652, .5 + r * cos(a) / 1.8652), .5 / 320., 1. - .5 / 320.); float m = floor(uFloe), s = P.z > 0. ? 0. : 12.;
  return mix(floeAt(mod(m, 12.) + s, k), floeAt(mod(m + 1., 12.) + s, k), uFloe - m) - 1.1 * uThaw;
}`;
const CAMERA = `
uniform vec3 uC, uR, uU, uB; uniform float uF; uniform vec2 uHalf, uOff;
vec4 clip(vec2 px) { return vec4((px + uOff) / uHalf, 0., 1.); }
vec3 rel(vec3 p) { vec3 d = p - uC; return vec3(dot(d, uR), dot(d, uU), -dot(d, uB)); }
vec2 jac(vec3 d, vec3 q) { float b = dot(d, uB); return uF / q.z * vec2(dot(d, uR) + q.x / q.z * b, dot(d, uU) + q.y / q.z * b); }`;
// The same tone function feeds the lines (once per sample) and the comparison renderer (once per pixel).
const SHADE = FLOE + `
uniform sampler2D uDay, uNight, uHeight, uCloud, uIds, uShare;
uniform vec3 uSun; uniform int uMode, uSel; uniform float uLodD, uLodN, uYear, uClouds, uLights, uLit, uExag, uRelief;
uniform vec3 uEye;
float height(vec2 uv) { return textureLod(uHeight, uv, 0.).r; }
vec4 shade(vec3 P, vec2 uv) {
  float sd = dot(P, uSun), lit = mix(1., smoothstep(-.12, .22, sd), uLit), noon = mix(1., .34 + .72 * sqrt(max(sd, 0.)), uLit);
  float rim = 1. - max(dot(P, normalize(uEye - P)), 0.);
  float h = height(uv); bool land = h > .05;
  vec3 c;
  if (uMode == 3) {
    // Dark is high. The texture holds roughly the square root of the height, so squaring it gives metres back (1 is 5,500 m).
    // Low but steep ranges, such as the Appalachians, are found by comparing a place with a ring 2 degrees around it, from
    // eight sides, so a range shows whichever way it runs.
    float s = .30;
    if (land) {
      float e = clamp((h - .16) / .76, 0., 1.), ring = 0., w = .0055 / max(cos((.5 - uv.y) * PI), .2);
      for (int i = 0; i < 8; i++) { float a = float(i) * PI / 4.; ring += max(height(uv + vec2(cos(a) * w, sin(a) * .011)), .16) / 8.; }
      s = clamp(.05 + uRelief * (.62 * pow(e, 1.6) + min(4.2 * max(h - ring - .02, 0.), .45)), .03, .84);
    }
    s += (land ? .10 : .22) * rim * rim;
    // the second ink: a strip of 256 values, one for each country
    float t = land ? texelFetch(uShare, ivec2(int(texelFetch(uIds, ivec2(fract(uv.x) * float(textureSize(uIds, 0).x), clamp(uv.y, 0., .9999) * float(textureSize(uIds, 0).y)), 0).r * 255. + .5) % textureSize(uShare, 0).x, 0), 0).r : 0.;
    return vec4(t, 0., 0., clamp(s + .30 * t, 0., .9));
  }
  if (uMode == 0) {
    c = pow(textureLod(uDay, uv, uLodD).rgb, vec3(.62)) * 1.12;
    if (!land) c = mix(mix(c, vec3(.13, .30, .58), .42), vec3(.86, .92, .97), smoothstep(.10, .50, floe(P)));
    float snow = smoothstep(.60, .90, min(c.r, min(c.g, c.b))); c = mix(c, vec3(.40, .62, .95), .55 * rim * rim * rim);
    c *= noon * lit; c += snow * uLit * (1. - lit) * vec3(.19, .24, .32);
  } else if (uMode == 1) {
    float hx = height(uv + vec2(.0007, 0.)) - height(uv - vec2(.0007, 0.)), hy = height(uv + vec2(0., .0014)) - height(uv - vec2(0., .0014));
    c = land ? mix(vec3(.20, .34, .36), mix(vec3(.72, .60, .42), vec3(1.), smoothstep(.55, .95, h)), smoothstep(.1, .6, h)) * clamp(1. - 5. * (hx + hy), .35, 1.7) : vec3(.05, .13, .24);
    c *= mix(1., .45 + .6 * lit, uLit);
  } else {
    int id = int(texelFetch(uIds, ivec2(fract(uv.x) * 4096., clamp(uv.y, 0., .9999) * 2048.), 0).r * 255. + .5);
    c = vec3(.045, .10, .17);
    if (id > 0) {
      vec2 at = vec2((float(id) + .5) / 256., (uYear + .5) / 16.);
      float s = textureLod(uShare, at, 0.).r;
      c = s > .999 ? vec3(.17, .20, .23) : mix(vec3(.16, .30, .36), vec3(.42, 1., .66), pow(s / .98, .55));
      if (id == uSel) c = mix(c, vec3(1.), .45);
    }
    c *= mix(1., .55 + .45 * lit, uLit);
  }
  if (uClouds > 0. && uMode == 0) { float k = textureLod(uCloud, uv, 0.).r * uClouds; c = mix(c, vec3(.93, .96, 1.) * noon * lit, k); }
  float n = textureLod(uNight, uv, uLodN).r * uLights * (1. - lit) * (uMode == 2 ? .55 : 1.);
  c += vec3(1., .76, .42) * min(n * 1.5, 1.) + vec3(.016, .024, .046) * (land ? 2.1 : 1.);
  float m = max(c.r, max(c.g, c.b));
  return vec4(c / max(m, 1e-4), clamp(m, 0., 1.));
}`;

const LINE_V = HEAD + CAMERA + SHADE + `
layout(location = 0) in vec4 seg;
uniform float uS0, uD0, uD1, uInk; uniform vec3 uPaper, uSecond;
out vec3 vInk; out vec2 vEdge;
void main() {
  float side = float(gl_VertexID & 1) * 2. - 1., u = seg.y + seg.z * float(gl_VertexID);
  bool two = seg.w > 31.5; float tz = two ? seg.w - 32. : seg.w;
  if (two) u = clamp(u, -1.53, 1.53);
  float la = two ? u : seg.x, lo = two ? seg.x + ${TB.toFixed(9)} * log(tan(PI / 4. + la / 2.)) : u;
  float cl = cos(la), sl = sin(la), co = cos(lo), so = sin(lo);
  vec3 P = vec3(cl * co, cl * so, sl), E = vec3(-so, co, 0.), N = vec3(-sl * co, -sl * so, cl);
  vec2 uv = vec2(lo / (2. * PI) + .5, .5 - la / PI);
  float front = dot(P, uC) - 1.;
  vec3 q = rel(P);
  vInk = vec3(0.); vEdge = vec2(0.);
  // a hidden sample keeps its place with no width, so the strip folds to nothing there
  if (front < -.02 || q.z < 1e-4) { gl_Position = q.z < 1e-4 ? vec4(0., 0., 0., 1.) : clip(uF * q.xy / q.z); return; }
  // local spacing of the finest lines, before and after foreshortening
  float d = (two ? uD1 * cl * ${CB.toFixed(9)} : uD0), x = log2(d * uF / (length(P - uC) * uS0));
  float k = max(0., ceil(-x)), g = smoothstep(0., .85, x + k), own = smoothstep(0., .85, x + tz);
  vec3 T = two ? ${CB.toFixed(9)} * N + ${sin(BETA).toFixed(9)} * E : E, M = two ? ${CB.toFixed(9)} * E - ${sin(BETA).toFixed(9)} * N : N;
  vec2 t2 = jac(T, q), n2 = jac(M, q); float tl = length(t2);
  float gap = d * abs(t2.x * n2.y - t2.y * n2.x) / max(tl, 1e-6) * exp2(k + 1.) / (1. + g);
  vec4 s = shade(P, uv);
  float A = min(s.a, .93), b = .82 * A * smoothstep(uInk, uInk + .35, A), a = 1. - (1. - A) / (1. - b);
  float w = (two ? b : a) * gap * own * smoothstep(-.02, .004, front);
  if (w < .012) { gl_Position = clip(uF * q.xy / q.z); return; }
  float rise = 1. + uExag * height(uv) * height(uv);
  vec3 r = rel(P * rise);
  vec2 px = uF * r.xy / r.z + vec2(-t2.y, t2.x) / max(tl, 1e-6) * side * (w * .5 + 1.);
  gl_Position = clip(px); vInk = uMode == 3 ? mix(uPaper, uSecond, smoothstep(0., .35, s.r)) : s.rgb; vEdge = vec2(side * (w * .5 + 1.), w * .5);
}`;
const COVER = `float cover(float v, float h) { return clamp(min(abs(v) + .5, h) - max(abs(v) - .5, -h), 0., 1.); }`;
const LINE_F = HEAD + `
in vec3 vInk; in vec2 vEdge; out vec4 o;` + COVER + `
void main() { float a = cover(vEdge.x, vEdge.y); o = vec4(vInk * a, a); }`;

const VECT_V = HEAD + CAMERA + `
layout(location = 0) in vec4 ab; uniform float uW, uLift, uExag; uniform sampler2D uHeight; out float vFront; out vec2 vEdge;
vec3 at(vec2 p) { p *= vec2(PI, PI / 2.); return vec3(cos(p.y) * cos(p.x), cos(p.y) * sin(p.x), sin(p.y)); }
void main() {
  vec3 A = at(ab.xy), B = at(ab.zw); bool e = gl_VertexID > 1; float s = float(gl_VertexID & 1) * 2. - 1.;
  float fa = dot(A, uC) - 1., fb = dot(B, uC) - 1.;
  vec3 qa = rel(A * uLift), qb = rel(B * uLift);
  if ((fa < 0. && fb < 0.) || qa.z < 1e-4 || qb.z < 1e-4) { gl_Position = vec4(2., 2., 0., 1.); return; }
  vec2 a = uF * qa.xy / qa.z, b = uF * qb.xy / qb.z, t = b - a; float l = max(length(t), 1e-4); t /= l;
  gl_Position = clip((e ? b : a) + vec2(-t.y, t.x) * s * (uW * .5 + 1.) + t * (e ? .3 : -.3)); vFront = e ? fb : fa; vEdge = vec2(s * (uW * .5 + 1.), uW * .5);
}`;
const VECT_F = HEAD + `in float vFront; in vec2 vEdge; uniform vec4 uCol; out vec4 o;` + COVER + `
void main() { if (vFront < 0.) discard; o = uCol * cover(vEdge.x, vEdge.y); }`;

const STAR_V = HEAD + CAMERA + `
layout(location = 0) in vec2 rd; layout(location = 1) in vec2 mc; uniform float uSkyF, uDpr, uGain; uniform mat3 uCel; out vec4 vCol;
void main() {
  float ra = rd.x * 2. * PI, de = rd.y * PI / 2.; vec3 d = vec3(cos(de) * cos(ra), cos(de) * sin(ra), sin(de)) * uCel;
  vec3 q = vec3(dot(d, uR), dot(d, uU), -dot(d, uB)); vec2 at = uSkyF * q.xy / q.z; vec3 w = normalize(uR * (at.x - uOff.x) + uU * (at.y - uOff.y) - uB * uF); float b = dot(uC, w), disc = b * b - dot(uC, uC) + 1.;
  float m = mc.x * 255. / 32. - 1.5, f = pow(2.512, -m * .5), bv = mc.y * 2.55 - .4;
  gl_Position = q.z < .05 || (disc > 0. && b < 0.) ? vec4(2., 2., 0., 1.) : vec4(at / uHalf, 0., 1.);
  gl_PointSize = uDpr * clamp(1.9 + 3. * f, 2., 7.);
  vCol = vec4(mix(vec3(.72, .82, 1.), vec3(1., .82, .62), clamp(bv / 1.6, 0., 1.)), uGain * clamp(.42 + 1.1 * f, .4, 1.));
}`;
const STAR_F = HEAD + `in vec4 vCol; out vec4 o; void main() { float r = length(gl_PointCoord - .5) * 2., a = vCol.a * exp(-3.2 * r * r) * smoothstep(1., .8, r); o = vec4(vCol.rgb * a, a); }`;

// Atmosphere: fine concentric rings outside the limb whose width falls off with height.
const AIR_V = HEAD + CAMERA + `
uniform vec3 uSun; out float vH, vS; const float TOP = .085;
void main() {
  float D = length(uC), a = float(gl_VertexID >> 1) / 128. * 2. * PI, h = float(gl_VertexID & 1);
  vec3 c = uC / D, x = normalize(abs(c.z) < .9 ? cross(c, vec3(0., 0., 1.)) : cross(c, vec3(1., 0., 0.))), y = cross(c, x), e = cos(a) * x + sin(a) * y;
  vec3 P = c / D + sqrt(1. - 1. / (D * D)) * e * (1. + h * TOP); vec3 q = rel(P);
  gl_Position = q.z < 1e-4 ? vec4(2., 2., 0., 1.) : clip(uF * q.xy / q.z); vH = h; vS = smoothstep(-.35, .45, dot(e, uSun));
}`;
const AIR_F = HEAD + `in float vH, vS; uniform float uRings; out vec4 o;` + COVER + `
void main() {
  float t = exp(-5.2 * vH) * vS * .9, y = vH * uRings, w = fwidth(y), v = abs(fract(y) - .5);
  float a = clamp((t * .5 + w * .5 - v) / max(w, 1e-4), 0., 1.); a = mix(a, t, smoothstep(.35, .7, w));
  o = vec4(vec3(.44, .68, 1.) * a, a) * smoothstep(1., .85, vH);
}`;

const ICON_V = HEAD + CAMERA + `
layout(location = 0) in vec4 ip; uniform float uSize; out float vA;
void main() {
  float la = ip.y * PI / 180., lo = ip.x * PI / 180.; vec3 P = vec3(cos(la) * cos(lo), cos(la) * sin(lo), sin(la)), q = rel(P * 1.004);
  float f = (dot(P, uC) - 1.) / (length(uC) - 1.); vA = smoothstep(0., .12, f);
  gl_Position = f < 0. || ip.z <= 0. ? vec4(2., 2., 0., 1.) : clip(uF * q.xy / q.z); gl_PointSize = max(uSize * ip.z, 1.);
}`;
const ICON_F = HEAD + `in float vA; uniform sampler2D uIcon; uniform vec4 uCol, uHalo; out vec4 o;
void main() { vec2 m = texture(uIcon, gl_PointCoord).rg; float a = m.r * vA, h = max(m.g - m.r, 0.) * vA; o = uCol * a + uHalo * h; }`;

// Comparison only: the same picture shaded once per pixel on an ordinary sphere mesh.
const MESH_V = HEAD + CAMERA + `
layout(location = 0) in vec2 g; out vec3 vP; out vec2 vUv;
void main() {
  float lo = (g.x - .5) * 2. * PI, la = (.5 - g.y) * PI; vP = vec3(cos(la) * cos(lo), cos(la) * sin(lo), sin(la)); vUv = g;
  vec3 q = rel(vP); gl_Position = vec4((uF * q.xy + uOff * q.z) / uHalf, 0., q.z);
}`;
const MESH_F = HEAD + SHADE + `in vec3 vP; in vec2 vUv; out vec4 o; void main() { vec4 s = shade(normalize(vP), vUv); o = vec4(s.rgb * s.a, 1.); }`;

// The everyday picture: one full-screen triangle. Every pixel solves one quadratic to find the sphere, so there is no mesh,
// the edge is exact at any zoom, and the air is a closed-form fall-off with the height at which the ray passes the ground.
const FULL_V = HEAD + `uniform vec2 uHalf; out vec2 px; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; px = p * uHalf; gl_Position = vec4(p, 0., 1.); }`;
const FULL_F = HEAD + `
in vec2 px; out vec4 o;
uniform vec3 uC, uR, uU, uB, uSun; uniform vec2 uOff; uniform float uF, uSkyF, uSky, uLit, uLights, uClouds, uDayW, uCloudW, uBump, uFade, uSpec, uMix, uSeaLevel; uniform mat3 uCel; uniform int uMode, uSel, uKind;
uniform vec4 uBox, uMaskCol, uHole; uniform vec3 uBase;` + FLOE + `
uniform sampler2D uDay, uNight, uHeight, uCloud, uIds, uTint, uPatch, uMilky, uMaskA, uMaskB, uShelf, uNear; uniform vec4 uBoxB;
float grain(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec3 sky(vec2 q) {
  if (uSky <= 0.) return vec3(0.); vec3 d = uCel * normalize(uR * q.x + uU * q.y - uB * uSkyF);
  vec2 uv = vec2(.5 - atan(d.y, d.x) / (2. * PI), .5 - asin(clamp(d.z, -1., 1.)) / PI); vec3 c = textureLod(uMilky, uv, 0.).rgb; return uSky * c * c * vec3(.80, .86, 1.) * .62;
}
void main() {
  vec2 q = px - uOff; vec3 d = normalize(uR * q.x + uU * q.y - uB * uF); float b = dot(uC, d), cc = dot(uC, uC) - 1., disc = b * b - cc;
  // signed distance of the ray from the limb, in pixels, for a smooth edge
  float miss = sqrt(max(cc + 1. - b * b, 0.)), pxl = max(-b, .02) / uF, edge = clamp((1. - miss) / pxl + .5, 0., 1.); if (b > 0.) edge = 0.;
  vec3 col = vec3(0.);
  if (edge < 1.) {
    col = sky(px); if (b < 0. && uFade > 0.) { float h = max(miss - 1., 0.); vec3 n = normalize(uC - b * d); float s = mix(1., smoothstep(-.30, .45, dot(n, uSun)), uLit);
      col = col * (1. - .8 * exp(-h * 160.)) + uFade * s * (vec3(.30, .56, 1.) * exp(-h * 62.) * .95 + vec3(.16, .32, .85) * exp(-h * 17.) * .22); }
  }
  if (edge > 0.) {
    float t = -b - sqrt(max(disc, 0.)); vec3 P = normalize(uC + t * d); if (dot(P, uHole.xyz) > uHole.w) { o = vec4(0., 0., 0., 1.); return; } float mu = max(-dot(P, d), 0.);
    float cl = sqrt(max(1. - P.z * P.z, 1e-6)); vec3 E = vec3(-P.y, P.x, 0.) / cl, N = vec3(-P.z * P.x, -P.z * P.y, cl * cl) / cl;
    vec2 uv = vec2(atan(P.y, P.x) / (2. * PI) + .5, acos(clamp(P.z, -1., 1.)) / PI); float foot = t / uF / max(mu, .22), lod = log2(foot * uDayW / (2. * PI));
    vec2 e = vec2(1. / 2048., 1. / 1024.) * max(1., foot * 2048. / (2. * PI)); float h = textureLod(uHeight, uv, 0.).r, hx = textureLod(uHeight, uv + vec2(e.x, 0.), 0.).r - textureLod(uHeight, uv - vec2(e.x, 0.), 0.).r, hy = textureLod(uHeight, uv - vec2(0., e.y), 0.).r - textureLod(uHeight, uv + vec2(0., e.y), 0.).r;
    float land = smoothstep(.03, .10, h); vec3 n = normalize(P - land * uBump * (hx * E / max(cl, .2) + hy * N));
    float sd = dot(P, uSun), day = mix(1., smoothstep(-.14, .20, sd), uLit), dif = mix(clamp(.55 + .62 * dot(n, normalize(uC * .25 + uU - uR * .8 + P * .9)), .2, 1.25), .16 + 1.02 * pow(max(dot(n, uSun), 0.), .72), uLit); vec3 c;
    bool sat = uMode == 0 || uMode == 3;
    if (sat) {
      c = textureLod(uDay, uv, max(lod, 0.)).rgb; vec2 w = (uv - uBox.xy) / max(uBox.zw, 1e-6); if (uBox.z > 0. && all(greaterThan(w, vec2(0.))) && all(lessThan(w, vec2(1.)))) { vec2 f = smoothstep(vec2(0.), vec2(.06), min(w, 1. - w)); c = mix(c, texture(uPatch, w).rgb, f.x * f.y); }
      c = pow(c, vec3(.70)) * 1.10; c = mix(mix(c, vec3(.045, .16, .37), .40), c, land); if (uMode == 3) { float g = dot(c, vec3(.3, .55, .15)); c = mix(vec3(g), c, .35) * vec3(.62, .66, .72); }
    } else if (uMode == 4) { c = uBase; land = 0.; }
    else if (uMode == 1) c = mix(vec3(.035, .11, .22), mix(mix(vec3(.17, .33, .30), vec3(.55, .50, .33), smoothstep(.12, .42, h)), mix(vec3(.62, .47, .34), vec3(.98), smoothstep(.62, .95, h)), smoothstep(.36, .7, h)), land);
    else c = mix(uBase * .62, uBase * 1.9 + .02, land);
    if (uMode == 2 || uMode == 3 || uSel > 0) { int id = int(texelFetch(uIds, ivec2(fract(uv.x) * 4096., clamp(uv.y, 0., .9999) * 2048.), 0).r * 255. + .5); if (id > 0) { vec4 k = texelFetch(uTint, ivec2(id, 0), 0); c = mix(c, k.rgb, k.a); if (id == uSel) c = mix(c, vec3(1., .78, .42), .22); } }
    float ice = 0.; if (sat && land < 1.) { ice = floe(P); if (ice > 0.) { vec2 g = P.xy * 420.; float fine = smoothstep(.006, .0012, foot), z = grain(g) * .5 + grain(g * 2.9 + 5.) * .3 + grain(g * 8.3 + 2.) * .2; ice = (1. - land) * smoothstep(.08, .46, ice + (z - .5) * mix(.10, .42, fine)); c = mix(c, vec3(.84, .90, .95) * (uMode == 3 ? .62 : 1.) * (.94 + .12 * z), ice); } }
    if (uSeaLevel < 0.) { float z = textureLod(uShelf, uv, 0.).r * 260. - 200.; float dry = smoothstep(uSeaLevel - 4., uSeaLevel + 4., z) * (1. - smoothstep(-1., 1., z)) * (1. - land); c = mix(c, vec3(.42, .37, .26), dry * .85); }
    float snow = uMode == 0 ? smoothstep(.55, .85, min(c.r, min(c.g, c.b))) : 0.;
    c *= sat || uMode == 1 ? dif : mix(1., .35 + .75 * dif, .6); c += snow * uLit * (1. - day) * vec3(.19, .24, .32);   // snow and ice stay visible in the polar night
    float spec = 0.; if (uSpec > 0. && uLit > 0.) { vec3 H = normalize(uSun - d); spec = uSpec * (1. - land) * (1. - ice) * day * pow(max(dot(P, H), 0.), 90.) * .55; }
    c += spec * vec3(1., .93, .8);
    if (uKind > 0) { float m = mix(textureLod(uMaskA, uv, 0.).r, textureLod(uMaskB, uv, 0.).r, uMix);
      if (uKind == 1) { float w = max(fwidth(m), .004), a = smoothstep(.5 - w, .5 + w, m), l = 1. - smoothstep(w, 3. * w, abs(m - .5)); c = mix(c, uMaskCol.rgb * (.45 + .55 * dif), a * uMaskCol.a); c = mix(c, uMaskCol.rgb * 1.3, l * .9); }
      else { float a = smoothstep(.02, .07, m); c = mix(c, mix(vec3(.62, .78, .90), vec3(1.), smoothstep(.05, .7, m)) * (.35 + .75 * dif), a * uMaskCol.a); } }
    vec2 wn = (uv - uBoxB.xy) / max(uBoxB.zw, 1e-6); float inn = 0.; vec2 close = vec2(0.); if (uBoxB.z > 0. && all(greaterThan(wn, vec2(0.))) && all(lessThan(wn, vec2(1.)))) { vec2 f = smoothstep(vec2(0.), vec2(.08), min(wn, 1. - wn)); inn = f.x * f.y; close = texture(uNear, wn).rg; }
    if (uClouds > 0. && uMode == 0) { float k = mix(textureLod(uCloud, uv, max(log2(foot * uCloudW / (2. * PI)), 0.)).r, close.r, inn), fine = smoothstep(.0012, .0003, foot);
      if (k > .004 && fine > 0.) { vec2 g = uv * vec2(9000., 4500.); float z = grain(g) * .56 + grain(g * 2.7 + 7.) * .34 + grain(g * 7.1 + 3.) * .10; k = clamp(k + (z - .5) * 1.1 * k * (1. - k) * 2.2 * fine, 0., 1.); }
      k *= uClouds; c = mix(c, vec3(.95, .97, 1.) * (uLit > 0. ? .04 + 1.02 * pow(max(sd, 0.), .6) : 1.), k); }
    if (uLit > 0. && uLights > 0.) { float g = mix(textureLod(uNight, uv, max(log2(foot * 2048. / (2. * PI)), 0.)).r, close.g, inn) * uLights * (1. - day); c += vec3(1., .74, .40) * g * g * 1.25 + vec3(1., .62, .26) * g * .35; }
    c += vec3(.010, .016, .032) * uLit * (1. - day); float rim = pow(1. - mu, 3.2); c = mix(c, vec3(.36, .60, 1.) * mix(1., day, uLit), rim * .62 * uFade);
    col = mix(col, c, edge);
  }
  o = vec4(col + (hash(gl_FragCoord.xy) - .5) / 255., 1.);
}`;

const LAY_F = HEAD + `uniform sampler2D uKept; uniform vec2 uHalf, uBy; in vec2 px; out vec4 o; void main() { o = vec4(textureLod(uKept, (px - uBy + uHalf) / (2. * uHalf), 0.).rgb, 1.); }`;

const MOON_V = HEAD + `uniform vec2 uHalf; uniform vec3 uAt; out vec2 q; void main() { q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; gl_Position = vec4((uAt.xy + q * (uAt.z + 1.5)) / uHalf, 0., 1.); q *= 1. + 1.5 / uAt.z; }`;
const MOON_F = HEAD + `in vec2 q; out vec4 o; uniform sampler2D uMoon; uniform vec3 uLight, uAt, uC, uR, uU, uB; uniform vec2 uOff; uniform float uF, uBack; void main() { float r = length(q), a = clamp((1. - r) * uAt.z + .5, 0., 1.); if (uBack > 0.) { vec2 s = uAt.xy + q * uAt.z - uOff; vec3 d = normalize(uR * s.x + uU * s.y - uB * uF); float b = dot(uC, d), m = sqrt(max(dot(uC, uC) - b * b, 0.)); if (b < 0.) a *= clamp((m - 1.) * uF / -b, 0., 1.) * (1. - .75 * exp(-max(m - 1., 0.) * 60.)); } if (a <= 0.) discard; vec3 n = vec3(q, sqrt(max(1. - r * r, 0.))); vec2 uv = vec2(atan(n.x, n.z) / (2. * PI) + .5, acos(clamp(n.y, -1., 1.)) / PI);
  float t = texture(uMoon, uv).r, l = pow(max(dot(n, uLight), 0.), .7); o = vec4(vec3(1., .985, .95) * (t * 1.25 * l + .012) * a, a); }`;

// Names lie on the ground: each is a ribbon of 24 pieces along its parallel, so it bends, leans and foreshortens with the globe.
const NAME_V = HEAD + CAMERA + `
layout(location = 0) in vec4 at; layout(location = 1) in vec4 box; layout(location = 2) in vec2 ink; out vec2 vT; out float vA; flat out float vHot;
void main() {
  float u = float(gl_VertexID >> 1) / 24., v = float(gl_VertexID & 1), la = at.y + (v - .5) * 2. * at.w, lo = at.x + (u - .5) * 2. * at.z / max(cos(at.y), .12);
  vec3 P = vec3(cos(la) * cos(lo), cos(la) * sin(lo), sin(la)), q = rel(P * 1.0008); float f = (dot(P, uC) - 1.) / (length(uC) - 1.);
  vA = abs(ink.x) * smoothstep(.02, .22, f); vHot = ink.y; vT = vec2(mix(box.x, box.z, u), mix(box.w, box.y, v)); gl_Position = q.z < 1e-4 ? vec4(2., 2., 0., 1.) : clip(uF * q.xy / q.z);
}`;
const NAME_F = HEAD + `in vec2 vT; in float vA; flat in float vHot; uniform sampler2D uNames; out vec4 o; void main() { vec2 m = texture(uNames, vT, -.4).rg; float a = m.r * vA, h = max(m.g - m.r, 0.) * vA * .62; o = vec4(mix(vec3(1.), vec3(1., .78, .42), vHot) * a, a + h); }`;

export async function bytes(url, log) {
  const r = await fetch(url); if (!r.ok) throw Error(url + ' ' + r.status);
  let b = await r.arrayBuffer(); log?.(url, b.byteLength); const u = new Uint8Array(b);
  if (u[0] === 31 && u[1] === 139) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return new Uint8Array(b);
}
export async function lines(url, log) {
  const u = await bytes(url, log), kinds = [[], [], []]; let i = 0;
  const z = () => { let s = 0, v = 0, b; do { b = u[i++]; v |= (b & 127) << s; s += 7; } while (b > 127); return (v >>> 1) ^ -(v & 1); };
  while (i < u.length) { const k = u[i++], n = z(), a = kinds[k]; let x = z(), y = z(); for (let j = 1; j < n; j++) { const X = x + z(), Y = y + z(); a.push(x, y, X, Y); x = X; y = Y; } }
  return kinds.map(a => new Int16Array(a));
}

export function fine(u, tile, S = 30) { // one tile of the 1:10 million map: positions in 1/2000 degree from its corner
  const k = [[], [], [], []], x0 = -180 + tile % 12 * S, y0 = -90 + floor(tile / 12) * S; let i = 0; const z = () => { let s = 0, v = 0, b; do { b = u[i++]; v |= (b & 127) << s; s += 7; } while (b > 127); return (v >>> 1) ^ -(v & 1); };
  while (i < u.length) { const a = k[u[i++]], n = z(); let x = z(), y = z(); for (let j = 1; j < n; j++) { const X = x + z(), Y = y + z(); a.push((x0 + x / 2000) / 180, (y0 + y / 2000) / 90, (x0 + X / 2000) / 180, (y0 + Y / 2000) / 90); x = X; y = Y; } }
  return k.map(a => new Float32Array(a));
}
export { HEAD, CAMERA };

export class Globe {
  constructor(canvas, o = {}) {
    this.canvas = canvas; this.o = { pitch: 4, step: 7, cross: .16, budget: 220000, transparent: false, ink: [.13, .12, .11], second: [.18, .435, .25], ...o };
    const gl = this.gl = canvas.getContext('webgl2', { alpha: !!this.o.transparent, antialias: false, depth: false, stencil: false, powerPreference: this.o.power || 'default', preserveDrawingBuffer: !!this.o.keep });
    if (!gl) throw Error('WebGL 2 is not available');
    this.view = { lo: 127, la: 24, range: 3, yaw: 0, tilt: 0 }; this.mode = 0; this.year = 15; this.sel = 0; this.sunAt = [1, 0, 0]; this.sid = 0;
    this.clouds = 0; this.lights = 1; this.lit = 1; this.exag = .012; this.off = [0, 0]; this.bytes = 0; this.stats = {};
    this.log = (u, n) => { this.bytes += n; };
    this.p = {}; this.q = {}; this.par = gl.getExtension('KHR_parallel_shader_compile'); this.seg = new Float32Array(4 * 16384); this.segBuf = gl.createBuffer(); this.vao = {};
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.tex = {}; for (const n of TEX) this.texture(n, new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.vect = {}; this.lineVao = this.attr(this.segBuf, [[0, 4, gl.FLOAT, false, 16, 0]], 1); this.none = gl.createVertexArray();
    this.resize();
  }
  // A program can be handed to the driver long before it is needed. start() returns at once, ready() asks without waiting, program() waits if it must.
  start(n, v, f) {
    if (this.p[n] || this.q[n]) return; const gl = this.gl, p = gl.createProgram();
    const s = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, c]) => { const h = gl.createShader(t); gl.shaderSource(h, c); gl.compileShader(h); gl.attachShader(p, h); return h; });
    gl.linkProgram(p); this.q[n] = { p, s };
  }
  ready(n) { const q = this.q[n]; return q ? !this.par || !!this.gl.getProgramParameter(q.p, this.par.COMPLETION_STATUS_KHR) : !!this.p[n]; }
  program(n, v, f) {
    if (this.p[n]) return this.p[n]; this.start(n, v, f); const gl = this.gl, { p, s } = this.q[n]; delete this.q[n];
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(n + ': ' + (s.map(h => gl.getShaderInfoLog(h)).find(Boolean) || gl.getProgramInfoLog(p)));
    const u = {}; for (let i = 0, c = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < c; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; }
    return this.p[n] = { p, u };
  }
  use(q, more = {}) {
    const gl = this.gl, c = this.cam, T = TEX; gl.useProgram(q.p);
    const all = { uC: c.C, uR: c.R, uU: c.U, uB: c.B, uF: c.F, uHalf: [this.W / 2, this.H / 2], uOff: c.off, uEye: c.C, uSun: this.sunAt, uMode: this.mode, uSel: this.sel, uYear: this.year, uClouds: this.clouds, uLights: this.lights, uLit: this.lit, uFloe: this.floe ?? -1, uThaw: this.thaw || 0, uExag: this.exag, uRelief: this.relief ?? 1, uDpr: this.dpr,
      uLodD: max(0, log2(this.dayW / TAU / (this.stats.scale || 500) * this.o.step * this.dpr * .5)), uLodN: max(0, log2(2048 / TAU / (this.stats.scale || 500) * this.o.step * this.dpr * .75)), ...more };
    for (const n in q.u) { const [l, t] = q.u[n], v = all[n], i = T.indexOf(n);
      if (i >= 0) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex[n]); gl.uniform1i(l, i); }
      else if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.INT) gl.uniform1i(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_MAT3) gl.uniformMatrix3fv(l, false, v); else gl.uniform4fv(l, v); }
  }
  attr(buf, list, div) {
    const gl = this.gl, a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (const [i, n, t, norm, st, of] of list) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, st, of); if (div) gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null); return a;
  }
  buffer(data) { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; }
  texture(n, src, w, h, { mip = false, near = false, one = false, two = false, half = false } = {}) {
    const gl = this.gl; if (this.tex[n]) gl.deleteTexture(this.tex[n]); const t = this.tex[n] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + 15); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); const F = half ? [gl.R16F, gl.RED] : two ? [gl.RG8, gl.RG] : one ? [gl.R8, gl.RED] : [gl.RGBA8, gl.RGBA];
    if (ArrayBuffer.isView(src)) gl.texImage2D(gl.TEXTURE_2D, 0, F[0], w, h, 0, F[1], half ? gl.FLOAT : gl.UNSIGNED_BYTE, src); else { gl.texImage2D(gl.TEXTURE_2D, 0, F[0], F[1], gl.UNSIGNED_BYTE, src); w = src.width; h = src.height; }
    const f = near ? gl.NEAREST : gl.LINEAR; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, near ? gl.CLAMP_TO_EDGE : gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    (this.mem ||= {})[n] = w * h * (one ? 1 : two ? 2 : 4) * (mip ? 4 / 3 : 1); if (n === 'uDay') this.dayW = w; if (n === 'uCloud') this.cloudW = w;
  }
  async image(n, url, opt) { const r = await fetch(url); if (!r.ok) throw Error(url); const b = await r.blob(); this.log(url, b.size); const m = await createImageBitmap(b, { colorSpaceConversion: 'none' }); this.texture(n, m, 0, 0, opt); m.close(); }
  addLines(name, arrays) { this.vect[name]?.forEach(v => { this.gl.deleteBuffer(v.b); this.gl.deleteVertexArray(v.a); }); this.vect[name] = arrays.map(d => { const b = this.buffer(d); return { b, n: d.length / 4, a: this.attr(b, [[0, 4, this.gl.SHORT, true, 8, 0]], 1) }; }); }
  addFine(name, kinds) { this.vect[name]?.forEach(v => { this.gl.deleteBuffer(v.b); this.gl.deleteVertexArray(v.a); }); this.vect[name] = kinds.map(d => { const b = this.buffer(d); return { b, n: d.length / 4, a: this.attr(b, [[0, 4, this.gl.FLOAT, false, 16, 0]], 1) }; }); }
  addStars(u) { const b = this.buffer(u), gl = this.gl; this.starN = u.length / 6; this.stars = this.attr(b, [[0, 1, gl.UNSIGNED_SHORT, true, 6, 0], [1, 2, gl.UNSIGNED_BYTE, true, 6, 4]]);
    // right ascension is unsigned and declination signed, so they are widened once to a float pair
    const f = new Float32Array(this.starN * 2), v = new DataView(u.buffer, u.byteOffset, u.length); for (let i = 0; i < this.starN; i++) { f[2 * i] = v.getUint16(6 * i, true) / 65535; f[2 * i + 1] = v.getInt16(6 * i + 2, true) / 32767; }
    const c = this.buffer(f); gl.bindVertexArray(this.stars); gl.bindBuffer(gl.ARRAY_BUFFER, c); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); gl.bindVertexArray(null); }
  setIcons(f) { const gl = this.gl; if (!this.iconBuf) { this.iconBuf = gl.createBuffer(); this.icons = this.attr(this.iconBuf, [[0, 4, gl.FLOAT, false, 16, 0]]); } gl.bindBuffer(gl.ARRAY_BUFFER, this.iconBuf); gl.bufferData(gl.ARRAY_BUFFER, f, gl.DYNAMIC_DRAW); this.iconN = f.length / 4; }
  resize() { const c = this.canvas, d = this.dpr = (this.o.dpr || min(devicePixelRatio || 1, this.o.maxDpr || 2)) * (this.scale || 1), w = round((this.o.width || c.clientWidth) * d) || 1, h = round((this.o.height || c.clientHeight) * d) || 1; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } this.W = w; this.H = h; }
  focal() { return this.o.focal ? this.o.focal * min(this.W, this.H) : 1.55 * min(this.H, this.W * 1.25); }

  camera() {
    const v = this.view, T = vec(v.lo, v.la), N = [-sin(v.la * RAD) * cos(v.lo * RAD), -sin(v.la * RAD) * sin(v.lo * RAD), cos(v.la * RAD)], E = cross(N, T);
    const y = v.yaw * RAD, t = v.tilt * RAD, f = N.map((n, i) => cos(y) * n + sin(y) * E[i]);
    const B = T.map((n, i) => cos(t) * n - sin(t) * f[i]), U = T.map((n, i) => cos(t) * f[i] + sin(t) * n), R = cross(U, B), C = T.map((n, i) => n + v.range * B[i]), F = this.focal();
    const D = Math.hypot(...C); return this.cam = { C, R, U, B, F, D, T, off: [this.off[0] * this.dpr, this.off[1] * this.dpr] };
  }
  ray(x, y) { // device pixels from the canvas centre (y up) to a point on the sphere, or null
    const c = this.cam, d = c.R.map((r, i) => r * (x - c.off[0]) + c.U[i] * (y - c.off[1]) - c.B[i] * c.F), l = Math.hypot(...d), u = d.map(k => k / l), b = dot(c.C, u), q = b * b - c.D * c.D + 1;
    return q < 0 || b > 0 ? null : c.C.map((k, i) => k + (-b - sqrt(q)) * u[i]);
  }
  pick(px, py) { const p = this.ray(px * this.dpr - this.W / 2, this.H / 2 - py * this.dpr); return p && lonlat(p); }
  project(lo, la, lift = 1) {
    const c = this.cam, p = vec(lo, la), front = dot(p, c.C) - 1, d = p.map((k, i) => k * lift - c.C[i]), w = -dot(d, c.B);
    return { x: (this.W / 2 + c.off[0] + c.F * dot(d, c.R) / w) / this.dpr, y: (this.H / 2 - c.off[1] - c.F * dot(d, c.U) / w) / this.dpr, front: front > 0 && w > 0, depth: front / (c.D - 1) };
  }

  edge(x, y) { // the point of the horizon nearest to a ray that misses the globe
    const c = this.cam, d = c.R.map((r, i) => r * (x - c.off[0]) + c.U[i] * (y - c.off[1]) - c.B[i] * c.F), n = c.C.map(k => k / c.D), l = Math.hypot(...d), t = -dot(c.C, d) / (l * l);
    const p = c.C.map((k, i) => k + max(t, 0) * d[i]), h = dot(p, n), e = p.map((k, i) => k - h * n[i]), m = Math.hypot(...e) || 1, s = sqrt(1 - 1 / (c.D * c.D)); return n.map((k, i) => k / c.D + s * e[i] / m);
  }
  fits() { // is the whole disc inside the window?
    const c = this.cam, w = dot(c.C, c.B); if (w <= 1) return false; const r = c.F / sqrt(max(w * w - 1, 1e-6)) * 1.12, x = -c.F * dot(c.C, c.R) / w + c.off[0], y = -c.F * dot(c.C, c.U) / w + c.off[1];
    return abs(x) + r < this.W / 2 && abs(y) + r < this.H / 2;
  }

  // Choose the line segments for this view. Everything here is closed form; no geometry is stored.
  layout() {
    const c = this.cam, D = c.D, F = c.F, s0 = this.o.pitch * this.dpr, st = this.o.step * this.dpr;
    const [sl, sp] = [atan2(c.C[1], c.C[0]), asin(c.C[2] / D)], rh = acos(1 / D) + .012;
    // Bound what the window can show by a second cap: rays through the window's border, bent to the horizon where they miss.
    const a = this.W / 2, b = this.H / 2, seen = []; for (const [x, y] of BORDER) seen.push(this.ray(x * a, y * b) || this.edge(x * a, y * b));
    const mid = [0, 1, 2].map(i => seen.reduce((q, h) => q + h[i], 0)), ml = Math.hypot(...mid), axis = ml < .5 ? c.C.map(k => k / D) : mid.map(k => k / ml);
    let vl = atan2(axis[1], axis[0]), vp = asin(clamp(axis[2], -1, 1)), rv = max(...seen.map(h => acos(clamp(dot(h, axis), -1, 1)))) * 1.04 + 1e-4;
    const away = acos(clamp(dot(axis, c.C) / D, -1, 1)), near = sqrt(1 + D * D - 2 * D * cos(max(0, away - rv)));
    this.cap = { axis, r: rv };
    if (away + rh < rv * 1.02) { rv = PI; vl = sl; vp = sp; }
    vl += TAU * round((sl - vl) / TAU);
    const S = this.stats.scale = F / near; let n = 0, seg = this.seg;
    // a strip is kept only if its bounding ball meets the four side planes of the view
    const C0 = c.C, { R, U, B } = c, hx = this.W / 2, hy = this.H / 2, ox = c.off[0], oy = c.off[1], nx1 = Math.hypot(hx - ox, F), nx2 = Math.hypot(hx + ox, F), ny1 = Math.hypot(hy - oy, F), ny2 = Math.hypot(hy + oy, F), all = this.fits();
    const put = (x, y, h, t, p, l, r) => {
      if (!all) { const cp = cos(p), a = cp * cos(l) - C0[0], b = cp * sin(l) - C0[1], d = sin(p) - C0[2], X = a * R[0] + b * R[1] + d * R[2], Y = a * U[0] + b * U[1] + d * U[2], Z = -(a * B[0] + b * B[1] + d * B[2]);
        if ((hx - ox) * Z - F * X < -r * nx1 || (hx + ox) * Z + F * X < -r * nx2 || (hy - oy) * Z - F * Y < -r * ny1 || (hy + oy) * Z + F * Y < -r * ny2) return; }
      if (n * 4 + 4 > seg.length) { const g = new Float32Array(seg.length * 2); g.set(seg); seg = this.seg = g; }
      const o = n++ * 4; seg[o] = x; seg[o + 1] = y; seg[o + 2] = h; seg[o + 3] = t;
    };
    const tz = i => i ? min(15, 31 - Math.clz32(i & -i)) : 15;
    const dh = sqrt(D * D - 1) * 1.02, capAt = dist => dist >= dh ? rh : dist <= D - 1 ? 0 : min(rh, acos(clamp((1 + D * D - dist * dist) / (2 * D), -1, 1)));
    const whole = rv >= PI, sph = sin(sp), cph = cos(sp), svp = sin(vp), cvp = cos(vp), crv = cos(rv); let x0 = 0, x1 = 0;
    // the visible stretch of a parallel (sine, cosine given) inside a cap of cosine cr; result in x0, x1
    const span = (cr, sn, cs) => {
      let k = (cr - sn * sph) / max(cs * cph, 1e-9); if (k >= 1) return false; const h = k <= -1 ? PI : acos(k); x0 = sl - h; x1 = sl + h; if (whole) return true;
      k = (crv - sn * svp) / max(cs * cvp, 1e-9); if (k >= 1) return false; if (k <= -1) return true; const g = acos(k); if (h === PI) { x0 = vl - g; x1 = vl + g; } else { x0 = max(x0, vl - g); x1 = min(x1, vl + g); } return x1 > x0;
    };
    // family 1: parallels
    const D0 = PI / 2 ** floor(log2(PI * S / s0));
    for (let t = 0; t < 20; t++) {
      const dist = F * D0 * 2 ** t / s0, r = capAt(dist), last = dist >= dh; if (!r) continue;
      const cr = cos(r), lo = max(sp - r, vp - rv, -PI / 2 + 1e-3), hi = min(sp + r, vp + rv, PI / 2 - 1e-3), q = D0 * 2 ** t;
      for (let i = ceil(lo / q); i <= hi / q; i++) { if (!last && !(i & 1)) continue;
        const p = i * q, cs = cos(p); if (!span(cr, sin(p), cs)) continue; const h = TAU / 2 ** max(5, floor(log2(TAU * S * cs / st))), z = min(15, t + tz(i)), len = h * A * .5;
        for (let m = 2 * floor(x0 / h / 2), e = x1 / h; m < e; m += A) put(p, m * h, h, z, p, m * h + len, len * cs * 1.07); }
      if (last) break;
    }
    const first = n;
    // family 2: rhumb lines, found by walking rows of latitude through the visible cap
    const D1 = TAU / 2 ** floor(log2(TAU * S * CB / s0)), M = 40, lo = max(sp - rh, vp - rv, -1.49), hi = min(sp + rh, vp + rv, 1.49), h = PI / 2 ** floor(log2(PI * S / CB / st));
    if (hi > lo) {
      const row = this.row ||= new Float64Array(320); for (let i = 0; i < M; i++) { const p = lo + (hi - lo) * i / (M - 1); row[5 * i] = p; row[5 * i + 1] = TB * log(tan(PI / 4 + p / 2)); row[5 * i + 2] = sin(p); row[5 * i + 3] = cos(p); }
      for (let t = 0; t < 20; t++) {
        const q = D1 * 2 ** t; let last = true, a = 1e9, b = -1e9;
        for (let i = 0; i < M; i++) { const dist = F * q * CB * row[5 * i + 3] / s0; if (dist < dh) last = false; const r = capAt(dist); row[200 + 2 * i] = 1; row[201 + 2 * i] = 0;
          if (r && span(cos(r), row[5 * i + 2], row[5 * i + 3])) { const u = ceil((x0 - row[5 * i + 1]) / q), w = floor((x1 - row[5 * i + 1]) / q); row[200 + 2 * i] = u; row[201 + 2 * i] = w; if (u <= w) { a = min(a, u); b = max(b, w); } } }
        if (b >= a) {
          const N = b - a + 1; if (!this.from || this.from.length < N) { this.from = new Uint8Array(N * 2); this.to = new Uint8Array(N * 2); } const from = this.from.fill(255, 0, N), to = this.to;
          for (let i = 0; i < M; i++) for (let j = row[200 + 2 * i] - a, e = row[201 + 2 * i] - a; j <= e; j++) { if (from[j] === 255) from[j] = i; to[j] = i; }
          for (let k = 0; k < N; k++) { const j = k + a; if (from[k] === 255 || (!last && !(j & 1))) continue;
            const z = 32 + min(15, t + tz(j)), mu = j * q, e = row[5 * min(M - 1, to[k] + 1)] / h, len = h * A * .5;
            for (let m = 2 * floor(row[5 * max(0, from[k] - 1)] / h / 2); m < e; m += A) { const pm = clamp(m * h + len, -1.52, 1.52); put(mu, m * h, h, z, pm, mu + TB * log(tan(PI / 4 + pm / 2)), len / CB * 1.07); } } }
        if (last) break;
      }
    }
    this.D0 = D0; this.D1 = D1; this.n = n; Object.assign(this.stats, { strips: n, samples: n * K, parallels: first, scale: S });
  }

  // the matrix from the sky seen on screen to right ascension and declination: true by default, or a fixed studio view
  celestial() { if (this.cel) return this.cel; const a = this.sid * RAD, c = cos(a), s = sin(a); return [c, s, 0, -s, c, 0, 0, 0, 1]; }
  paint(o = {}) {
    const gl = this.gl, c = this.cam; this.stats.scale = c.F / (c.D - 1); gl.disable(gl.BLEND);
    this.use(this.program('full', FULL_V, FULL_F), { uSkyF: this.skyF(), uSky: 1, uCel: this.celestial(), uDayW: this.dayW || 1024, uCloudW: this.cloudW || 1024, uBump: 3.2, uFade: 1, uSpec: 1, uMix: 0, uSeaLevel: 0, uKind: 0, uBox: [0, 0, 0, 0], uHole: [0, 0, 0, 2], uMaskCol: [1, 1, 1, 1], uBase: [.10, .17, .26], ...this.look, ...o });
    gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND); this.draws++;
  }
  // keep() stores what has been drawn so far, lay() puts it down again, moved by as much as the picture has been shaken since
  keep() {
    const gl = this.gl, k = this.kept ||= { t: gl.createTexture() }; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, k.t); k.off = this.cam.off;
    if (k.w === this.W && k.h === this.H) return gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, k.w, k.h);
    gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, 0, 0, k.w = this.W, k.h = this.H, 0); for (const [n, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
  }
  lay() {
    const gl = this.gl, k = this.kept, { p, u } = this.program('lay', FULL_V, LAY_F), o = this.cam.off; gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, k.t); gl.uniform1i(u.uKept[0], 0); gl.uniform2f(u.uHalf[0], this.W / 2, this.H / 2); gl.uniform2f(u.uBy[0], o[0] - k.off[0], o[1] - k.off[1]);
    gl.disable(gl.BLEND); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND); this.draws++; this.stats.scale = this.cam.F / (this.cam.D - 1);
  }
  skyF() { return this.cam.F * (this.skyK || .55); }
  // a body at a fixed place beside the Earth: it turns, grows and hides behind the globe with the view
  body(P, r) { const c = this.cam, d = [0, 1, 2].map(i => P[i] - c.C[i]), z = -dot(d, c.B); if (z < .05) return; const x = c.F * dot(d, c.R) / z + c.off[0], y = c.F * dot(d, c.U) / z + c.off[1], k = c.F * r / z; if (Math.abs(x) - k > this.W / 2 || Math.abs(y) - k > this.H / 2) return; this.moon((x + this.W / 2) / this.dpr, (this.H / 2 - y) / this.dpr, k / this.dpr, z > c.D); }
  moon(x, y, r, back) { const gl = this.gl, c = this.cam, d = this.dpr, S = this.sunAt, l = [dot(S, c.R), dot(S, c.U), dot(S, c.B)]; this.use(this.program('moon', MOON_V, MOON_F), { uAt: [x * d - this.W / 2, this.H / 2 - y * d, r * d], uLight: l, uBack: back ? 1 : 0 }); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); this.draws++; }
  // names: one texture drawn once, then one small rectangle of numbers per name
  setNames(list, px = 36) {
    const W = 2048, font = `600 ${px}px "Segoe UI", Helvetica, Arial, "Noto Sans", "Malgun Gothic", "Apple SD Gothic Neo", "Nirmala UI", "Leelawadee UI", "Myanmar Text", Ebrima, sans-serif`, h = round(px * 1.62), m = new OffscreenCanvas(8, 8).getContext('2d'); m.font = font; let x = 0, y = 0;
    this.names = list.map(n => { const w = ceil(m.measureText(n.text).width) + 14; if (x + w > W) { x = 0; y += h; } const b = { ...n, w, h, x, y }; x += w; return b; }); const H = 2 ** ceil(log2(y + h)), c = new OffscreenCanvas(W, H), p = c.getContext('2d', { willReadFrequently: true }), rg = new Uint8Array(W * H * 2); p.font = font; p.textBaseline = 'middle'; p.lineJoin = 'round'; p.fillStyle = p.strokeStyle = '#fff';
    for (const halo of [0, 1]) { p.clearRect(0, 0, W, H); p.lineWidth = 8; for (const n of this.names) halo ? p.strokeText(n.text, n.x + 7, n.y + h / 2) : p.fillText(n.text, n.x + 7, n.y + h / 2); const d = p.getImageData(0, 0, W, H).data; for (let i = 0; i < W * H; i++) rg[2 * i + halo] = d[4 * i + 3]; }
    this.texture('uNames', rg, W, H, { mip: true, two: true }); this.names.forEach(n => { n.box = [n.x / W, n.y / H, (n.x + n.w) / W, (n.y + n.h) / H]; n.k = n.h / n.w; }); this.nameF = new Float32Array(list.length * 10);
  }
  // each name asks for a share of its country; it is shown while that is readable, and the larger country wins a clash
  drawNames({ small = 13, large = 46, hot = 0, grow = 1, sizes } = {}) {
    if (!this.names) return []; const gl = this.gl, d = this.dpr, S = this.cam.F / d, f = this.nameF, box = []; this.nameAt = new Map(); let i = 0;
    for (const n of this.names) {
      const p = this.project(n.lo, n.la); if (!p.front || p.depth < .06) continue; const dist = (this.cam.D - 1) + (1 - p.depth) * .3, unit = S / dist; // css pixels per radian here, roughly
      let hw = min(n.r * RAD * .80 * grow, .42), hh = hw * n.k; const lim = large / unit / 2 * 1.62; if (hh > lim) { hw *= lim / hh; hh = lim; } const low = small / unit / 2 * 1.62; if (hh < low) { const k = low / hh; if (k > (n.stretch || 2.1) && n.id !== hot) continue; hw *= k; hh = low; }
      const a = hw * unit, b = hh * unit, tall = .35 + .65 * p.depth; if (n.id !== hot && box.some(q => abs(q[0] - p.x) < (q[2] + a) * .93 && abs(q[1] - p.y) < (q[3] + b * tall) * .8)) continue; box.push([p.x, p.y, a, b * tall]); this.nameAt.set(n.id, box.at(-1));
      f.set([n.lo * RAD, n.la * RAD, hw, hh, ...n.box, 1, n.id === hot ? 1 : 0], i * 10); i++;
    }
    if (!this.nameBuf) { this.nameBuf = gl.createBuffer(); this.nameVao = this.attr(this.nameBuf, [[0, 4, gl.FLOAT, false, 40, 0], [1, 4, gl.FLOAT, false, 40, 16], [2, 2, gl.FLOAT, false, 40, 32]], 1); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.nameBuf); gl.bufferData(gl.ARRAY_BUFFER, f.subarray(0, i * 10), gl.STREAM_DRAW); this.use(this.program('name', NAME_V, NAME_F)); gl.bindVertexArray(this.nameVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 50, i); this.draws++; return box;
  }
  begin(clear = [0, 0, 0, this.o.transparent ? 0 : 1]) { const gl = this.gl; this.camera(); gl.viewport(0, 0, this.W, this.H); gl.clearColor(...clear); gl.clear(gl.COLOR_BUFFER_BIT); this.draws = 0; }
  engrave() {
    const gl = this.gl, keep = this.o.pitch; this.layout();
    // a budget for steep views: coarser lines rather than a slower frame
    for (let i = 0; i < 4 && this.n * K > this.o.budget; i++) { this.o.pitch *= 1.3; this.layout(); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.segBuf); gl.bufferData(gl.ARRAY_BUFFER, this.seg.subarray(0, this.n * 4), gl.STREAM_DRAW);
    this.use(this.program('line', LINE_V, LINE_F), { uS0: this.o.pitch * this.dpr, uD0: this.D0, uD1: this.D1, uInk: this.o.cross, uPaper: this.o.ink, uSecond: this.o.second });
    gl.bindVertexArray(this.lineVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, K, this.n); this.draws++; this.o.pitch = keep;
  }
  perPixel() {
    const gl = this.gl; if (!this.mesh) { const X = 128, Y = 64, v = [], ix = []; for (let y = 0; y <= Y; y++) for (let x = 0; x <= X; x++) v.push(x / X, y / Y); for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const a = y * (X + 1) + x; ix.push(a, a + X + 1, a + 1, a + 1, a + X + 1, a + X + 2); }
      const b = this.buffer(new Float32Array(v)), a = this.attr(b, [[0, 2, gl.FLOAT, false, 8, 0]]); gl.bindVertexArray(a); const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null); this.mesh = { a, n: ix.length }; }
    this.stats.scale = this.cam.F / (this.cam.D - 1); this.use(this.program('mesh', MESH_V, MESH_F)); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.bindVertexArray(this.mesh.a); gl.drawElements(gl.TRIANGLES, this.mesh.n, gl.UNSIGNED_SHORT, 0); gl.disable(gl.CULL_FACE); this.draws++;
  }
  sky() { const gl = this.gl; if (!this.stars) return; this.use(this.program('star', STAR_V, STAR_F), { uSkyF: this.skyF(), uCel: this.celestial(), uGain: 1 }); gl.bindVertexArray(this.stars); gl.drawArrays(gl.POINTS, 0, this.starN); this.draws++; }
  air() { const gl = this.gl, c = this.cam, px = c.F / sqrt(c.D * c.D - 1) * .085; this.use(this.program('air', AIR_V, AIR_F), { uRings: clamp(px / (3.2 * this.dpr), 6, 60) }); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 258); this.draws++; }
  strokes(name, i, col, w, lift = 1.0006) { const gl = this.gl, v = this.vect[name]?.[i]; if (!v?.n) return; this.use(this.program('vect', VECT_V, VECT_F), { uW: w * this.dpr, uLift: lift, uCol: col.slice(0, 3).map(k => k * col[3]).concat(col[3]) }); gl.bindVertexArray(v.a); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, v.n); this.draws++; this.strokeN = (this.strokeN || 0) + v.n; }
  sprites(size, col, halo = [0, 0, 0, 0]) { const gl = this.gl; if (!this.iconN) return; this.use(this.program('icon', ICON_V, ICON_F), { uSize: size * this.dpr, uCol: col.slice(0, 3).map(k => k * col[3]).concat(col[3]), uHalo: halo.slice(0, 3).map(k => k * halo[3]).concat(halo[3]) }); gl.bindVertexArray(this.icons); gl.drawArrays(gl.POINTS, 0, this.iconN); this.draws++; }
  setSun(t) { const s = sun(t); this.sunAt = vec(s.lo, s.la); this.sid = s.gmst; return s; }
}

// A small electric car, drawn once into a texture: red channel is the car, green is a slightly larger halo.
export const CAR = 'M4 41C4 36 5 33 9 32L14.5 31 21.5 21.5C23.3 19 25 18 28 18H39.5C42.6 18 45 19 47.2 21.2L55.5 29.8 59 31.2C61 32 62 33.6 62 36V41.5C62 43.4 61 44.5 59 44.5H57.2A7.2 7.2 0 0 0 42.8 44.5H23.7A7.2 7.2 0 0 0 9.3 44.5H7C5 44.5 4 43.4 4 41Z';
export const BOLT = 'M35.8 20.8 25.6 33.6H32L29.4 42.6 40.2 29.6H33.6Z';
export function carTexture(globe, size = 128) {
  const c = new OffscreenCanvas(size, size), x = c.getContext('2d', { willReadFrequently: true }), k = size / 66, out = new Uint8Array(size * size * 4);
  const pass = (halo, ch) => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, size, size); x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = x.strokeStyle = '#fff'; x.lineJoin = 'round'; const b = new Path2D(CAR); x.fill(b); if (halo) { x.lineWidth = 5; x.stroke(b); }
    for (const q of [16.5, 50]) { x.beginPath(); x.arc(q, 45.5, halo ? 7.4 : 5.1, 0, 7); x.fill(); }
    if (!halo) { x.globalCompositeOperation = 'destination-out'; x.fill(new Path2D(BOLT)); x.globalCompositeOperation = 'source-over'; }
    const d = x.getImageData(0, 0, size, size).data; for (let i = 0; i < size * size; i++) out[4 * i + ch] = d[4 * i + 3]; };
  pass(false, 0); pass(true, 1); globe.texture('uIcon', out, size, size, { mip: true });
}
