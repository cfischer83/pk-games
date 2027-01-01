// The shaders of the 3D flight. Light: a low sun to the right and a little behind, the violet-to-gold evening sky of levels 1 and 5, haze between the houses.
import { TILE, SKIN } from './facades.js';
const n1 = v => Number(v).toFixed(4), list = Object.keys(SKIN).sort((a, b) => SKIN[a] - SKIN[b]);
const TILES = `const vec4 TILE[${list.length}] = vec4[${list.length}](${list.map(n => `vec4(${TILE[n].map(n1).join()})`).join()});`;

const COMMON = `
uniform vec3 uEye, uSun; uniform float uTime, uFog;
const float PI = 3.14159265;
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0., k = .5; for (int i = 0; i < 4; i++) { a += k * vn(p); p = p * 2.03 + 17.; k *= .5; } return a; }
// The evening sky without clouds: gold at the edge, then orange, rose and violet; warmer towards the sun.
vec3 dusk(vec3 d){
  float y = max(d.y, 0.), s = dot(normalize(vec3(d.x, 0., d.z) + 1e-4), normalize(vec3(uSun.x, 0., uSun.z))) * .5 + .5;
  vec3 c = mix(vec3(1.00, .66, .30), vec3(1.05, .78, .40), s);
  c = mix(c, mix(vec3(1.00, .30, .085), vec3(1.10, .42, .08), s), smoothstep(.015, .15, y));
  c = mix(c, vec3(.66, .085, .15), smoothstep(.12, .29, y));
  c = mix(c, vec3(.27, .035, .26), smoothstep(.25, .50, y));
  c = mix(c, vec3(.055, .03, .16), smoothstep(.5, .95, y));
  float g = max(dot(d, uSun), 0.); c += vec3(1., .52, .18) * (pow(g, 7.) * .20 + pow(g, 60.) * .5); return c;
}
vec3 haze(vec3 d){ float s = dot(normalize(vec3(d.x, 0., d.z) + 1e-4), normalize(vec3(uSun.x, 0., uSun.z))) * .5 + .5; return mix(vec3(.56, .21, .28), vec3(1.05, .52, .20), .16 + .84 * s * s) * .86; }
vec3 fogged(vec3 c, vec3 w, float k){ vec3 v = w - uEye; float d = length(v), low = exp(-max(w.y, 0.) * .0042); float f = 1. - exp(-pow(d * k * uFog * (.55 + .6 * low), 1.25)); return mix(c, haze(v / d), clamp(f, 0., .985)); }
vec3 tone(vec3 c){ c *= .90; c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
`;
const SHADOW = `
uniform sampler2DShadow uShadow; uniform mat4 uLight; uniform float uShadowPx;
float sunlit(vec3 w, vec3 n){ vec4 q = uLight * vec4(w + n * .35, 1.); vec3 p = q.xyz * .5 + .5; vec2 e = abs(p.xy - .5); float edge = smoothstep(.5, .44, max(e.x, e.y)); if (edge <= 0. || p.z > 1.) return .55;
  float s = 0.; vec2 o = vec2(uShadowPx); p.z -= .0009; s += texture(uShadow, vec3(p.xy + o * vec2(-.7, -.7), p.z)); s += texture(uShadow, vec3(p.xy + o * vec2(.7, -.7), p.z)); s += texture(uShadow, vec3(p.xy + o * vec2(-.7, .7), p.z)); s += texture(uShadow, vec3(p.xy + o * vec2(.7, .7), p.z)); return mix(.55, s * .25, edge); }
`;

// One vertex shader for everything built from the simple shapes: houses, bridges, cars, drones
const PLACE = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in float aA;
layout(location=3) in vec4 iA; layout(location=4) in vec4 iB; layout(location=5) in vec4 iC; layout(location=6) in vec4 iD; layout(location=7) in vec4 iQ;
uniform float uInk;
vec3 spin(vec3 v){ return v + 2. * cross(iQ.xyz, cross(iQ.xyz, v) + iQ.w * v); }
vec3 turn(vec3 v, float a){ float c = cos(a), s = sin(a); return spin(vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x)); }
vec3 place(out vec3 l, out float k){ k = mix(1., iB.w, aP.y); vec3 z = iB.xyz + uInk * 2.; l = vec3(aP.x * k, aP.y, aP.z * k) * z - vec3(0., uInk, 0.); return turn(l, iA.w) + iA.xyz; }
`;
export const CITY_VS = COMMON + PLACE + `
uniform mat4 uView;
out vec3 vW, vN, vT; out vec2 vUV; out vec3 vH; flat out vec4 vC, vD;
void main(){
  vec3 l; float k; vec3 w = place(l, k), n = aN; vec3 t = vec3(-n.z, 0., n.x); 
  if (abs(n.y) < .8 || aA >= 10.) { float an = aA >= 10. ? aA - 10. : aA; float span = abs(dot(iB.xz, vec2(abs(t.x), abs(t.z)))); vH = vec3(span * .5 * k, span * .5, iB.y); vUV = aA >= 0. ? vec2(an * PI * iB.x, aP.y * iB.y) : vec2(dot(l.xz, t.xz), aP.y * iB.y); if (aA >= 0.) vH = vec3(1e4, 0., iB.y); if (aA < 10.) n = normalize(vec3(n.x, n.y + abs(dot(iB.xz, abs(n.xz))) * .5 * (1. - iB.w) / max(iB.y, .01), n.z)); else n = normalize(vec3(n.x / iB.x, n.y / iB.y, n.z / iB.z)); }
  else { vH = vec3(iB.x * .5 * k, iB.z * .5 * k, 0.); vUV = l.xz; t = vec3(1., 0., 0.); }
  vW = w; vN = turn(n, iA.w); vT = turn(t, iA.w); vC = iC; vD = iD; gl_Position = uView * vec4(w, 1.);
}`;
export const DEPTH_VS = PLACE + `uniform mat4 uView; void main(){ vec3 l; float k; gl_Position = uView * vec4(place(l, k), 1.); }`;
export const DEPTH_FS = 'void main(){}';
export const INK_FS = COMMON + 'out vec4 o; void main(){ o = vec4(.030, .026, .070, 0.); }';

/* kinds: 0 facade, 1 plain painted, 2 light, 3 leaves, 4 sign, 5 glass shell, 6 metal, 7 roof garden */
export const CITY_FS = COMMON + SHADOW + TILES + `
in vec3 vW, vN, vT; in vec2 vUV; in vec3 vH; flat in vec4 vC, vD;
uniform sampler2DArray uSkin, uRelief; uniform vec4 uBlob; uniform float uLift; uniform sampler2D uRooms, uSigns; uniform float uFine; uniform vec4 uTower;
out vec4 o;
// What a pane mirrors: the sky, and the dark outlines of the houses across the street
vec3 mirror(vec3 r, vec3 w, float blur){ vec3 s = dusk(normalize(vec3(r.x, abs(r.y) + .02, r.z))); float az = atan(r.x, r.z) * 9. + floor(w.x * .02) + floor(w.z * .02), top = .10 + .34 * h11(floor(az)) * (.5 + .5 * h11(floor(az * .37) + 7.)), wall = smoothstep(top + .012, top - .012, r.y + (w.y - 30.) * .0012); vec3 c = mix(vec3(.17, .12, .24), vec3(.36, .20, .22), h11(floor(az) + 3.)) + .10 * mix(step(.6, fract(r.y * 46.)), .4, blur) * vec3(1., .6, .3) * h11(floor(az) + 9.); return mix(mix(s, c, wall * .82), mix(s, vec3(.30, .18, .25), smoothstep(.36, .16, r.y) * .8), blur); }      // what is finer than a pixel is only seen as its average
void main(){
  int kind = int(vC.z + .5); float seed = vC.y; vec3 n = normalize(vN), v = normalize(vW - uEye), tint = vD.rgb; float far = length(vW - uEye);
  bool up = n.y > .8 && vH.z == 0.; vec3 col, c; float glass = 0., glow = 0., rough = 1., hollow = 1.; vec3 lamp = vec3(0.); vec3 N = n;
  if (kind == 2) { vec3 e = tint * vD.a; o = vec4(tone(fogged(e, vW, .00042)), clamp(vD.a * .30, 0., 1.)); return; }
  if (kind == 4) { vec2 q = vec2((vUV.x / vH.x) * .5 + .5, vUV.y / vH.z); float k = floor(vC.x + .5); vec2 a = (vec2(mod(k, 4.), floor(k / 4.)) + clamp(vec2(q.x, 1. - q.y), .01, .99)) / 4.; vec3 s = texture(uSigns, a).rgb; float flick = .92 + .08 * sin(uTime * 9. + seed * 40.) * step(.8, fract(seed * 7.)); vec3 e = s * s * tint * vD.a * flick; if (abs(n.y) > .5) e = tint * .1; o = vec4(tone(fogged(e, vW, .0005)), clamp(dot(e, vec3(.33)) * .55, 0., .8)); return; }
  int layer = int(vC.x + .5); vec4 tile = TILE[layer];
  if (up && kind == 0) { layer = ${SKIN.roof}; tile = TILE[layer]; vec4 t = texture(uSkin, vec3(vUV / tile.xy, float(layer))); c = t.rgb * mix(vec3(.80, .76, .80), tint, .35); vec2 e = vH.xy - abs(vUV); float rim = min(e.x, e.y); c *= mix(1.15, .62, smoothstep(.25, .5, rim)) * mix(1., 1.45, smoothstep(.6, 2.6, rim)); N = n; }
  else if (kind == 3) { vec2 q = vUV * vec2(1., 1.) + seed * 9.; float b = vn(q * 3.1) * .45 + vn(q * 7.3) * .35 + h21(floor(q * 9.)) * .2 * smoothstep(90., 20., far); c = tint * (.22 + 1.25 * b * b + .35 * clamp(n.y, 0., 1.)); N = normalize(n + 1.1 * (vec3(vn(q * 4.), vn(q * 4. + 7.), vn(q * 4. + 13.)) - .5)); hollow = .6 + .4 * b; }
  else {
    vec2 at = vec2(vH.y > 0. ? vUV.x / max(vH.x, .001) * vH.y + vH.y : vUV.x, vUV.y + vC.w), q = at / tile.xy; if (up) q = vUV / tile.xy;
    vec4 t = texture(uSkin, vec3(q, float(layer))), r = texture(uRelief, vec3(q, float(layer))); c = t.rgb; hollow = r.b; vec2 rn = r.xy * 2. - 1.; float near = smoothstep(260., 60., far) * uFine; vec3 T = normalize(vT), B = cross(n, T); if (B.y < 0.) B = -B; N = normalize(n + (T * rn.x + B * rn.y) * (.35 + .9 * near));
    glass = kind == 0 ? t.a : 0.; if (kind == 5) { glass = .9; float rib = max(smoothstep(.06, .0, abs(fract(q.x * 6.) - .5) - .44), smoothstep(.05, .0, abs(fract(q.y * 5.) - .5) - .45)); c = mix(vec3(.5, .56, .72), vec3(1.), rib); glass *= 1. - rib; }
    // every pane has a mind of its own: a slightly different angle, a blind, or somebody at home
    if (glass > .01) {
      vec2 cell = at / tile.xy * tile.zw, id = floor(cell), px = fwidth(cell); float blur = smoothstep(.20, .62, max(px.x, px.y)), own = h21(id + seed * 57.), other = h21(id.yx * 1.7 + seed * 13. + 5.), a = mix(own, .5, blur), b = mix(other, .5, blur);
      vec3 tiltN = normalize(n + T * (a - .5) * .05 + B * (b - .5) * .045); vec3 R = reflect(v, tiltN); float f = .20 + .80 * pow(1. - clamp(dot(-v, n), 0., 1.), 3.);
      vec3 seen = mirror(R, vW, blur), inside = mix(vec3(.030, .028, .060), vec3(.10, .085, .11), step(.72, b)); vec3 pane = mix(inside, seen, clamp(f + .16, 0., 1.)) * mix(vec3(1.), tint * 1.35, .66); float sunS = pow(max(dot(R, uSun), 0.), 220.); pane += vec3(1., .74, .40) * sunS * 7. * (1. - blur);
      // lit rooms, seen with depth: the picture slides as we pass
      float on = step(1. - vD.a, h11(own * 311. + id.y * .13)), mean = vD.a; vec2 w = fract(cell); vec3 L = vec3(dot(v, T), dot(v, B), max(.25, -dot(v, n))); vec2 slide = clamp(L.xy / L.z * .16, -.3, .3), rq = clamp(vec2(w.x, w.y) * .72 + .14 + slide, .01, .99); float rk = floor(other * 16.); vec3 room = texture(uRooms, (vec2(mod(rk, 4.), floor(rk / 4.)) + vec2(rq.x, 1. - rq.y)) / 4.).rgb; room *= room;
      vec3 flat_ = other < .78 || blur > .5 ? vec3(1., .56, .22) : vec3(.62, .80, 1.); room = mix(flat_ * .72, room * 1.35, near * (1. - blur)); lamp = room * mix(on, mean, blur) * (.85 + .5 * a); if (kind == 5) lamp *= .25;
      col = pane; c = mix(c * tint, c, .0); float k = glass; vec3 lit = vec3(0.);
      col = pane * mix(1., hollow, .5); glow = max(lamp.r, lamp.g) * k * .16 + sunS * .5 * k * (1. - blur); lamp *= k; 
    } else col = vec3(0.);
    c *= tint;
    if (kind == 6) { vec3 R = reflect(v, N); c = c * .55 + mirror(R, vW, smoothstep(300., 900., far)) * tint * .55 * (.35 + .65 * pow(1. - max(dot(-v, n), 0.), 3.)); }
    // corners and the ground-line, where grime and shade collect
    if (kind == 0) { float cor = vH.x - abs(vUV.x); c *= mix(.80, 1., smoothstep(.0, .5, cor)); c += .05 * smoothstep(.22, .12, cor); }
  }
  if (up) c *= 1. - uBlob.w * smoothstep(uBlob.z, uBlob.z * .35, length((vW.xz - uBlob.xy) * vec2(1., 1.5)));
  float day = sunlit(vW, n), sun = max(dot(N, uSun), 0.) * day;
  float open = mix(.42, 1., smoothstep(-4., 74., vW.y)), side = dot(n, normalize(vec3(uSun.x, 0., uSun.z))) * .5 + .5;
  vec3 sky = mix(mix(vec3(.17, .15, .40), vec3(.60, .37, .40), side), vec3(.36, .28, .54), clamp(N.y, 0., 1.)) * open + vec3(.11, .06, .06) * clamp(.35 - N.y, 0., 1.) + vec3(.38, .18, .08) * exp(-vW.y * .13) * (1. - abs(n.y) * .4);
  sky += uLift * vec3(.95, .86, .92) * (.35 + .65 * max(dot(N, normalize(vec3(-v.x, .5 - v.y, -v.z))), 0.));      // drones are always lit from our side, so that they stand out
  vec3 light = sky * mix(.55, 1., hollow) + vec3(3.3, 1.72, .70) * sun;
  vec3 r = mix(c * light, col * mix(.9, 1.1, day), glass) + lamp;
  if (uTower.w > 0. && distance(vW.xz, uTower.xy) < uTower.z) { float d = length(vW - uEye); vec3 h = haze(v); float f = min(.62, (1. - exp(-pow(d * .00016, 1.2))) * mix(1., .55, smoothstep(0., 1300., vW.y))); o = vec4(tone(mix(r, h, f)), clamp(glow * (1. - f), 0., 1.)); return; }
  vec3 fo = fogged(r, vW, .00054); float d2 = exp(-far * .0011); o = vec4(tone(fo), clamp(glow * d2, 0., 1.));
}`;

// The ground: streets with lanes and crossings, pavements, squares, and the river
export const GROUND_VS = COMMON + `layout(location=0) in vec2 aP; uniform mat4 uView; uniform vec4 uArea; out vec3 vW; void main(){ vW = vec3(uArea.xy + aP * uArea.zw, 0.); vW = vec3(vW.x, 0., vW.y); gl_Position = uView * vec4(vW, 1.); }`;
export const GROUND_FS = COMMON + SHADOW + `
in vec3 vW; out vec4 o; uniform vec4 uBlob; uniform vec4 uRiver; uniform vec4 uTower; uniform float uBlock, uHalf;
float line(float d, float w){ float a = fwidth(d); return smoothstep(w + a, w - a, abs(d)); }
void main(){
  vec2 g = vW.xz; float far = length(vW - uEye); vec3 v = normalize(vW - uEye), n = vec3(0., 1., 0.);
  float rv = max(abs(vW.z - uRiver.x) - uRiver.y, 0.);
  if (rv <= 0. && uRiver.y > 0.) {
    float t = uTime, calm = smoothstep(700., 60., far); vec2 e = vec2(.35, 0.), q = g * vec2(.030, .075) + vec2(t * .10, t * .16), r = g * vec2(.11, .26) - vec2(t * .22, -t * .3), k = g * vec2(.42, .95) + vec2(-t * .5, t * .7);
    vec2 w = vec2(vn(q + e) - vn(q - e), vn(q + e.yx) - vn(q - e.yx)) * .10 + (vec2(vn(r + e) - vn(r - e), vn(r + e.yx) - vn(r - e.yx)) * .10 + vec2(vn(k + e) - vn(k - e), vn(k + e.yx) - vn(k - e.yx)) * .09) * calm;
    vec3 N = normalize(vec3(w.x, 1., w.y)), R = reflect(v, N); R.y = abs(R.y) + .01; vec3 s = dusk(normalize(R)); float az = atan(R.x, R.z) * 16., top = .10 + .20 * h11(floor(az)), wall = smoothstep(top + .03, top - .03, R.y); s = mix(s, mix(vec3(.16, .11, .27), vec3(.30, .17, .26), h11(floor(az) + 2.)) + vec3(.9, .55, .25) * .35 * step(.78, h21(vec2(floor(az * 4.), floor(R.y * 90.)))), wall * .85);
    float f = .30 + .70 * pow(1. - max(dot(-v, N), 0.), 3.); vec3 c = mix(vec3(.055, .060, .17), s, f); float sp = pow(max(dot(reflect(v, normalize(vec3(w.x * 1.6, 1., w.y * 1.6))), uSun), 0.), 240.); c += vec3(1., .66, .32) * sp * 3.; o = vec4(tone(fogged(c, vW, .0005)), min(sp * .8, .6)); return;
  }
  vec2 m = abs(mod(g + uBlock * .5, uBlock) - uBlock * .5); bool sx = m.x < uHalf, sz = m.y < uHalf; float road = uHalf - 6.5; float day = sunlit(vW, n), wet = 0., glow = 0.;
  vec3 c; float grain = h21(floor(g * 4.)) * .06 + vn(g * .35) * .10; vec2 T = abs(g - uTower.xy); float sq = max(T.x, T.y);
  if (sq < uTower.z) { vec2 k = g / 8., i = floor(k), f = abs(fract(k) - .5); float seam = smoothstep(.485, .5, max(f.x, f.y)); c = mix(vec3(.40, .34, .44), vec3(.33, .28, .39), mod(i.x + i.y, 2.)) * (1. - seam * .4) + grain * .5; float ring = line(mod(length(g - uTower.xy), 90.) - 45., 2.4); c = mix(c, vec3(.80, .58, .30), ring * .7); float av = line(m.x * step(T.x, 60.) + 99. * step(60., T.x) - 9., .5); c = mix(c, vec3(.30, .85, 1.05), av * .9); glow = av * .16; wet = .7; }
  else if ((sx && m.x < road) || (sz && m.y < road)) {
    c = vec3(.155, .145, .185) + grain * .5; bool cross_ = m.x < road && m.y < road; float along = m.x < road ? g.y : g.x, off = m.x < road ? m.x : m.y, to = m.x < road ? m.y : m.x; wet = .55 + .45 * vn(g * .06);
    if (!cross_) { float dash = smoothstep(.48, .52, abs(fract(along / 9.) - .5) * 2.); float L = line(off - .35, .11) + line(off - 5.6, .11) * dash + line(off - 11., .11) * dash; c = mix(c, vec3(.96, .86, .62), clamp(L, 0., 1.) * .85); float zeb = step(road + 1.5, to) * step(to, road + 6.); c = mix(c, vec3(.80, .76, .80), zeb * step(.5, fract(off / 2.2)) * .8); }
    c *= mix(.78, 1., smoothstep(road, road - 1.4, off));
  } else if (sx || sz) { vec2 k = g / 2.2; vec2 f = abs(fract(k) - .5); float seam = smoothstep(.46, .5, max(f.x, f.y)) * smoothstep(120., 30., far); c = vec3(.46, .42, .49) * (1. - seam * .35) + grain; float off = sx && sz ? min(m.x, m.y) : sx ? m.x : m.y; c = mix(c, vec3(.80, .77, .82), smoothstep(road + .55, road + .4, off)); c *= mix(.62, 1., smoothstep(uHalf, uHalf - 2.6, off)); wet = .16; }
  else { vec2 e = m - uHalf; float path = min(abs(e.x - e.y), 30.); float grass = vn(g * .9) * .5 + h21(floor(g * 3.)) * .5; c = mix(vec3(.12, .24, .15), vec3(.22, .36, .19), grass); float p = min(min(e.x, e.y), abs(e.x - e.y)); c = mix(vec3(.62, .54, .52) + grain, c, smoothstep(2.2, 2.7, p)); }
  c *= 1. - uBlob.w * smoothstep(uBlob.z, uBlob.z * .35, length((vW.xz - uBlob.xy) * vec2(1., 1.5))); vec3 light = vec3(.25, .19, .36) + vec3(.18, .09, .05) + vec3(3.1, 1.62, .66) * day * uSun.y * 1.5; c *= light;
  vec3 R = reflect(v, normalize(vec3((vn(g * .7) - .5) * .05, 1., (vn(g * .7 + 9.) - .5) * .05))); float f = pow(1. - max(dot(-v, n), 0.), 4.); c = mix(c, dusk(R) * .8, f * wet * .55);
  o = vec4(tone(fogged(c, vW, .00054)), glow);
}`;

export const SKY_VS = `layout(location=0) in vec2 aP; out vec2 vP; void main(){ vP = aP; gl_Position = vec4(aP, .99999, 1.); }`;
export const SKY_FS = COMMON + `
in vec2 vP; out vec4 o; uniform vec3 uRight, uUp, uFwd; uniform vec2 uLens; uniform sampler2D uClouds;
void main(){
  vec3 d = normalize(uFwd + uRight * vP.x * uLens.x + uUp * vP.y * uLens.y); vec3 c = dusk(d); float y = d.y;
  float s = smoothstep(.22, .6, y); vec2 q = d.xz / (y + .35) * 90.; vec2 i = floor(q); float st = h21(i); if (st > .985) { vec2 f = fract(q) - .5; c += vec3(.9, .8, 1.) * smoothstep(.28, .0, length(f)) * s * (st - .985) * 60. * (.7 + .3 * sin(uTime * 2. + st * 900.)); }
  // long evening clouds: rose above, lit gold from below
  if (y > .005) { vec2 p = d.xz / (y + .11); p = vec2(p.x * .34 + uTime * .0011, p.y * .92); float a = texture(uClouds, p * .115).r, b = texture(uClouds, p * .115 + vec2(.012, .03)).r; float k = smoothstep(.50, .80, a) * smoothstep(.02, .10, y) * smoothstep(.62, .30, y); float lit = clamp((a - b) * 5. + .5, 0., 1.); vec3 cl = mix(vec3(.42, .14, .34), vec3(1.05, .56, .40), lit); cl = mix(cl, vec3(1.1, .72, .42), smoothstep(.16, .03, y)); float g = max(dot(d, uSun), 0.); cl += vec3(1., .5, .2) * pow(g, 12.) * .6 * lit; c = mix(c, cl, k * .86); }
  float disc = smoothstep(.99955, .99972, dot(d, uSun)); c += vec3(3., 2.2, 1.2) * disc; c = mix(c, haze(d), smoothstep(.055, -.02, y)); o = vec4(tone(c), disc * .9 + pow(max(dot(d, uSun), 0.), 400.) * .5);
}`;

// Pictures standing in space: Flash, light, sparks, smoke
export const CARD_VS = COMMON + `
layout(location=0) in vec2 aP; layout(location=3) in vec4 iA; layout(location=4) in vec4 iB; layout(location=5) in vec4 iC; layout(location=6) in vec4 iD;
uniform mat4 uView; uniform vec3 uRight, uUp, uFwd; out vec2 vQ; out vec2 vT; flat out vec4 vC; flat out vec2 vK; out vec3 vW;
// iA: place, turn   iB: width, height, long, how far along that direction   iC: colour   iD: u, v, w, h of the picture, or kind in w < 0
void main(){ vec2 q = aP; float c = cos(iA.w), s = sin(iA.w); vec2 r = vec2(c * q.x * iB.x - s * q.y * iB.y, s * q.x * iB.x + c * q.y * iB.y); vec3 w = iA.xyz + uRight * r.x + uUp * r.y; vQ = q * 2.; vT = iD.xy + (q + .5) * vec2(iD.z, iD.w); vC = iC; vK = vec2(iB.z, iB.w); vW = w; gl_Position = uView * vec4(w, 1.); gl_Position.z -= iB.w * gl_Position.w * .0001; }`;
export const CARD_FS = COMMON + `
in vec2 vQ, vT; flat in vec4 vC; flat in vec2 vK; in vec3 vW; out vec4 o; uniform sampler2D uPic;
void main(){ int k = int(vK.x + .5); float r = length(vQ);
  if (k == 0) { float a = max(0., 1. - r); a = a * a * (1.8 - .8 * a); o = vec4(vC.rgb * a * vC.a, a * vC.a * .5); return; }                                  // soft light
  if (k == 1) { float a = smoothstep(1., .82, r) * smoothstep(vC.a > 1. ? .70 : .72, .86, r); o = vec4(vC.rgb * a, a * .5) * min(vC.a, 1.); return; }          // ring
  if (k == 2) { float a = smoothstep(1., .0, abs(vQ.x)) * smoothstep(1., .55, abs(vQ.y)); a *= a; o = vec4(mix(vC.rgb, vec3(1.), a * a) * a * vC.a, a * vC.a * .7); return; }      // beam
  if (k == 3) { float d = vn(vQ * 2.2 + vC.a * 7.) * .7 + vn(vQ * 5. - vC.a * 5.) * .3; float a = smoothstep(1., .35, r + d * .6 - .25) * vC.a; o = vec4(pow(vC.rgb, vec3(.6)) * a, 0.); o.a = a; return; }      // smoke, laid over
  if (k == 4) { vec2 q = abs(vQ); float a = max(smoothstep(.16, .0, q.x) * smoothstep(1., .1, q.y), smoothstep(.16, .0, q.y) * smoothstep(1., .1, q.x)) + smoothstep(.45, .0, r); o = vec4(vC.rgb * a, a * .6) * vC.a; return; }      // glint
  o = vec4(0.); }`;
export const HERO_FS = COMMON + `
in vec2 vQ, vT; flat in vec4 vC; flat in vec2 vK; in vec3 vW; out vec4 o; uniform sampler2D uPic; uniform vec4 uTone; uniform float uWarm;
void main(){ vec4 t = texture(uPic, vT); if (t.a < .02) discard; vec3 c = t.rgb / max(t.a, .001); vec3 g = c * mix(vec3(.90, .84, 1.0), vec3(1.10, .98, .86), clamp(vQ.x * .5 + .5 + vQ.y * .22, 0., 1.)) * uWarm; g = mix(g, uTone.rgb, uTone.a); o = vec4(clamp(g, 0., 1.) * t.a * vC.a, t.a * vC.a); }`;

export const COPY_VS = `layout(location=0) in vec2 aP; out vec2 vU; void main(){ vU = aP * .5 + .5; gl_Position = vec4(aP, 0., 1.); }`;
export const BRIGHT_FS = `in vec2 vU; out vec4 o; uniform sampler2D uPic; uniform vec2 uPx; void main(){ vec4 s = vec4(0.); for (int i = 0; i < 4; i++) { vec4 t = texture(uPic, vU + uPx * (vec2(i & 1, i >> 1) * 2. - 1.)); vec3 c = t.rgb * t.rgb; s.rgb += c * t.a * 2.2 + max(c - .78, 0.) * .5; } o = vec4(s.rgb * .25, 1.); }`;
export const BLUR_FS = `in vec2 vU; out vec4 o; uniform sampler2D uPic; uniform vec2 uPx; void main(){ vec3 c = texture(uPic, vU).rgb * .2270; c += (texture(uPic, vU + uPx * 1.3846).rgb + texture(uPic, vU - uPx * 1.3846).rgb) * .3162; c += (texture(uPic, vU + uPx * 3.2308).rgb + texture(uPic, vU - uPx * 3.2308).rgb) * .0703; o = vec4(c, 1.); }`;
export const FINAL_FS = `in vec2 vU; out vec4 o; uniform sampler2D uPic, uBloom, uWide; uniform vec4 uTint; uniform float uRush, uGrey;
void main(){ vec2 q = vU - .5; vec3 c = texture(uPic, vU).rgb; if (uRush > .01) { vec3 s = c; for (int i = 1; i < 7; i++) s += texture(uPic, vU - q * (float(i) * .011 * uRush * smoothstep(.12, .7, length(q)))).rgb; c = s / 7.; }
  vec3 b = texture(uBloom, vU).rgb * .85 + texture(uWide, vU).rgb * .95; c = c * c; c += b * (1. - c * .5); c = sqrt(clamp(c, 0., 1.)); float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, 1.08 - uGrey); c = mix(c, c * c * (3. - 2. * c), .22); c *= 1. - dot(q, q) * .42; c = mix(c, uTint.rgb, uTint.a); o = vec4(c, 1.); }`;
