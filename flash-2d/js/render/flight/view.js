// Draws the 3D flight with WebGL2: shadows, the city, moving things, Flash, light and smoke, then the glow around bright spots.
import { attach, buffer, cross, dot, drop, norm, parallel, perspective, program, shadowTarget, target, texture, textureArray } from './gl.js';
import { clouds, facades, rooms, signs } from './facades.js';
import { PART, SHAPES } from './city.js';
import * as S from './shaders.js';
import { BLOCK, STREET } from '../../sim/route.js';
import { drawText } from '../lettering.js';

const A = 100 * Math.PI / 180, E = 27 * Math.PI / 180; export const SUN = [Math.sin(A) * Math.cos(E), Math.sin(E), Math.cos(A) * Math.cos(E)];
/** From a phone up to a fast computer. `scale` is the sharpness, which also follows how fast the pictures come. */
export const TIERS = { low: { scale: 0.7, msaa: 2, shadow: 1024, fine: 300, far: 2600, rooms: 0 }, mid: { scale: 0.85, msaa: 4, shadow: 1536, fine: 420, far: 4200, rooms: 1 }, high: { scale: 1, msaa: 4, shadow: 2048, fine: 620, far: 7000, rooms: 1 } };
const MOVING = 1800, CARDS = 900, FREE = PART + 4;      // moving parts also carry which way they are turned

export class FlightView {
  constructor(canvas) {
    this.canvas = canvas; const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('This device has no WebGL2'); this.tier = TIERS.high; this.scale = 1;
    canvas.addEventListener('webglcontextlost', this.lost = e => { e.preventDefault(); this.gone = true; }); canvas.addEventListener('webglcontextrestored', this.back = () => { this.gone = false; this.w = 0; if (this.city) this.setup(this.city, this.sheet); });
  }
  /** Phones and small chips start lower. */
  pick(coarse) { const gl = this.gl, x = gl.getExtension('WEBGL_debug_renderer_info'), name = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; this.tier = coarse || /swiftshader|llvmpipe|mali|adreno|powervr/i.test(name) ? TIERS.low : /intel/i.test(name) ? TIERS.mid : TIERS.high; this.name = name; return this.tier; }

  /** city: what City built. sheet: the picture of Flash's flight frames. */
  setup(city, sheet) {
    const gl = this.gl; this.city = city; this.sheet = sheet; const P = (n, v, f) => program(gl, n, v, f);
    this.prog = { city: P('city', S.CITY_VS, S.CITY_FS), depth: P('depth', S.DEPTH_VS, S.DEPTH_FS), ink: P('ink', S.DEPTH_VS, S.INK_FS), ground: P('ground', S.GROUND_VS, S.GROUND_FS), sky: P('sky', S.SKY_VS, S.SKY_FS), card: P('card', S.CARD_VS, S.CARD_FS), hero: P('hero', S.CARD_VS, S.HERO_FS), bright: P('bright', S.COPY_VS, S.BRIGHT_FS), blur: P('blur', S.COPY_VS, S.BLUR_FS), final: P('final', S.COPY_VS, S.FINAL_FS) };
    const f = this.skins ??= facades(); this.tex = { skin: textureArray(gl, f.color, f.size), relief: textureArray(gl, f.relief, f.size, { srgb: false }), rooms: texture(gl, rooms()), signs: texture(gl, signs(drawText)), clouds: texture(gl, clouds(), { srgb: false, wrap: gl.REPEAT }), hero: texture(gl, this.tier === TIERS.low ? shrink(sheet) : sheet, { srgb: false, premul: true }) };
    this.shapes = {}; for (const k in SHAPES) this.shapes[k] = { buf: buffer(gl, new Float32Array(SHAPES[k])), n: SHAPES[k].length / 7 };
    const pack = this.packed ??= city.pack(); this.groups = pack.groups; const data = buffer(gl, pack.data), INST = [3, 4, 5, 6].map((l, i) => [l, 4, i * 4, true]);
    const FREE_INST = [...INST, [7, 4, PART, true]], vao = (shape, inst, start, free) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); attach(gl, this.shapes[shape].buf, 7, [[0, 3, 0], [1, 3, 3], [2, 1, 6]]); attach(gl, inst, free ? FREE : PART, free ? FREE_INST : INST, start); gl.bindVertexArray(null); return v; };
    for (const g of this.groups) g.vao = vao(g.shape, data, g.start);
    // things that move get their numbers anew for every picture
    this.moving = buffer(gl, MOVING * FREE * 4, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); this.movingData = new Float32Array(MOVING * FREE); this.movingVao = {}; for (const k in SHAPES) this.movingVao[k] = vao(k, this.moving, 0, true); this.INST = FREE_INST; gl.vertexAttrib4f(7, 0, 0, 0, 1);
    const quad = buffer(gl, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])), half = buffer(gl, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5])); const v2 = b => { const v = gl.createVertexArray(); gl.bindVertexArray(v); attach(gl, b, 2, [[0, 2, 0]]); gl.bindVertexArray(null); return v; }; this.full = v2(quad);
    this.cardBuf = buffer(gl, CARDS * 16 * 4, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); this.cardVao = gl.createVertexArray(); gl.bindVertexArray(this.cardVao); attach(gl, half, 2, [[0, 2, 0]]); attach(gl, this.cardBuf, 16, INST); gl.bindVertexArray(null);
    // the ground in strips, fine enough for smooth haze
    const G = [], n = 24; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = i / n * 2 - 1, b = j / n * 2 - 1, s = 2 / n; G.push(a, b, a, b + s, a + s, b, a + s, b, a, b + s, a + s, b + s); } this.groundVao = v2(buffer(gl, new Float32Array(G))); this.groundN = G.length / 2;
    this.shadow = shadowTarget(gl, this.tier.shadow); this.view = new Float32Array(16); this.light = new Float32Array(16);
  }
  resize(w, h) {
    w = Math.max(16, Math.round(w * this.scale)); h = Math.max(16, Math.round(h * this.scale)); if (w === this.w && h === this.h) return; const gl = this.gl; this.w = this.canvas.width = w; this.h = this.canvas.height = h; for (const k of ['main', 'flat', 'b1', 'b2', 'w1', 'w2']) drop(gl, this[k]);
    const q = v => Math.max(2, Math.round(v)); this.main = target(gl, w, h, { samples: Math.min(this.tier.msaa, gl.getParameter(gl.MAX_SAMPLES)), depth: true }); this.flat = target(gl, w, h); this.b1 = target(gl, q(w / 4), q(h / 4)); this.b2 = target(gl, q(w / 4), q(h / 4)); this.w1 = target(gl, q(w / 14), q(h / 14)); this.w2 = target(gl, q(w / 14), q(h / 14));
  }
  /** cam: { eye, at, roll, fov (degrees, top to bottom) }.  parts: { shape: [numbers of Crowd] }, inked: the same, with an outline.  cards (in front of Flash), back (behind him), smoke: flat lists of card().  hero: { x, y, z, frame, size, roll, sx, sy, tone, alpha } */
  render({ cam, parts = {}, inked = {}, blob = [0, 0, 1, 0], cards = [], back = [], smoke = [], heroes = [], time = 0, tint = [0, 0, 0, 0], rush = 0, grey = 0, fog = 1 }) {
    if (this.gone || !this.city) return; const gl = this.gl, { prog, tex, tier } = this, W = this.w, H = this.h;
    const fwd = norm([cam.at[0] - cam.eye[0], cam.at[1] - cam.eye[1], cam.at[2] - cam.eye[2]]); let right = norm(cross([0, 1, 0], fwd)), up = cross(fwd, right); const cr = Math.cos(cam.roll || 0), sr = Math.sin(cam.roll || 0); [right, up] = [right.map((v, i) => v * cr + up[i] * sr), up.map((v, i) => v * cr - right[i] * sr)];
    const fy = 1 / Math.tan(cam.fov * Math.PI / 360), aspect = W / H, view = perspective({ eye: cam.eye, right, up, fwd }, fy, aspect, 1.1, 24000, this.view), C = this.camera = { eye: cam.eye, right, up, fwd, fy, aspect };
    // moving parts, one run per shape
    let n = 0; const runs = []; for (const [ink, list] of [[1, inked], [0, parts]]) for (const k in list) { const d = list[k], m = Math.min(d.length / FREE, MOVING - n); if (m <= 0) continue; this.movingData.set(m * FREE < d.length ? d.slice(0, m * FREE) : d, n * FREE); runs.push([k, n, m, ink]); n += m; } gl.bindBuffer(gl.ARRAY_BUFFER, this.moving); if (n) gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.movingData, 0, n * FREE);
    const shape = (g, vao, count) => { gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.shapes[g].n, count); }, movers = only => { for (const [k, a, m, ink] of runs) { if (only && !ink) continue; gl.bindVertexArray(this.movingVao[k]); attach(gl, this.moving, FREE, this.INST, a); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.shapes[k].n, m); } };

    // ---- 1. the shadows: the city as the sun sees it, around the stretch ahead
    const lf = SUN.map(v => -v), lr = norm(cross([0, 1, 0], lf)), lu = cross(lf, lr), half = 250, px = 2 * half / tier.shadow, mid = [cam.eye[0] + fwd[0] * 190, 30, cam.eye[2] + fwd[2] * 190], a = Math.round(dot(mid, lr) / px) * px, b = Math.round(dot(mid, lu) / px) * px, c = dot(mid, lf), at = [0, 1, 2].map(i => lr[i] * a + lu[i] * b + lf[i] * c), light = parallel({ at, right: lr, up: lu, fwd: lf }, half, 620, this.light);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadow.f); gl.viewport(0, 0, tier.shadow, tier.shadow); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.frontFace(gl.CW); gl.clear(gl.DEPTH_BUFFER_BIT); prog.depth.use().set({ uView: light, uInk: 0 }); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3);
    for (const g of this.groups) { const X = (g.x0 + g.x1) / 2 - at[0], Y = g.top / 2 - at[1], Z = (g.z0 + g.z1) / 2 - at[2], R = Math.hypot(g.x1 - g.x0, g.top, g.z1 - g.z0) / 2; if (g.top > 900 || Math.abs(X * lr[0] + Y * lr[1] + Z * lr[2]) > half + R || Math.abs(X * lu[0] + Y * lu[1] + Z * lu[2]) > half + R || (g.fine && Math.hypot(g.x0 - cam.eye[0], g.z0 - cam.eye[2]) > 380)) continue; shape(g.shape, g.vao, g.n); } movers(); gl.disable(gl.POLYGON_OFFSET_FILL);

    // ---- 2. the picture
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.main.f); gl.viewport(0, 0, W, H); gl.clearColor(0.4, 0.2, 0.3, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const T = this.city.tower, common = { uEye: cam.eye, uSun: SUN, uTime: time, uFog: fog, uView: view, uLight: light, uShadow: 0, uSkin: 1, uRelief: 2, uRooms: 3, uSigns: 4, uClouds: 5, uPic: 6, uShadowPx: 1 / tier.shadow, uTower: [T.x, T.z, T.size * 0.29, 1], uRight: right, uUp: up, uFwd: fwd };
    [[gl.TEXTURE_2D, this.shadow.t], [gl.TEXTURE_2D_ARRAY, tex.skin], [gl.TEXTURE_2D_ARRAY, tex.relief], [gl.TEXTURE_2D, tex.rooms], [gl.TEXTURE_2D, tex.signs], [gl.TEXTURE_2D, tex.clouds], [gl.TEXTURE_2D, tex.hero]].forEach(([k, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(k, t); });
    prog.city.use().set({ ...common, uFine: tier.rooms, uInk: 0, uBlob: blob, uLift: 0 }); this.drawn = 0; gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    const inside = this.frustum(C), D = tier.far, seen = []; for (const g of this.groups) { const dx = Math.max(g.x0 - cam.eye[0], 0, cam.eye[0] - g.x1), dz = Math.max(g.z0 - cam.eye[2], 0, cam.eye[2] - g.z1), d = Math.hypot(dx, dz); if (g.top < 900 && d > (g.fine ? tier.fine : D) || !inside(g)) continue; g.near = d; seen.push(g); this.drawn += g.n; }
    seen.sort((a, b) => a.near - b.near); for (const g of seen) shape(g.shape, g.vao, g.n);      // the nearest first: what they hide need not be painted
    prog.city.set({ uLift: 1 }); movers(); prog.ink.use().set({ uView: view, uInk: 0.085 }); gl.cullFace(gl.FRONT); movers(true); gl.disable(gl.CULL_FACE);
    const R = this.city.river; prog.ground.use().set({ ...common, uTower: [T.x, T.z, T.size * 0.29 + 90 + 64, 1], uArea: [cam.eye[0], cam.eye[2], 9000, 9000], uRiver: R ? [R.z, R.half, 0, 0] : [0, 0, 0, 0], uBlock: BLOCK, uHalf: STREET, uBlob: blob }); gl.bindVertexArray(this.groundVao); gl.drawArrays(gl.TRIANGLES, 0, this.groundN);
    gl.depthMask(false); prog.sky.use().set({ ...common, uLens: [aspect / fy, 1 / fy] }); gl.bindVertexArray(this.full); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // laid over: smoke, then Flash, then everything that shines
    gl.enable(gl.BLEND); gl.bindVertexArray(this.cardVao); const lay = d => { const m = Math.min(CARDS, d.length / 16); if (!m) return; gl.bindBuffer(gl.ARRAY_BUFFER, this.cardBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(d), 0, m * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m); };
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); prog.card.use().set(common); lay(smoke); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); lay(back);
    for (const h of heroes) { gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, h.tex ?? tex.hero); prog.hero.use().set({ ...common, uTone: h.tone ?? [0, 0, 0, 0], uWarm: h.warm ?? 1 }); const [fx, fyy, fw, fh, ax, ay] = h.frame, k = h.size, sw = h.tex ? fw : this.sheet.width, sh = h.tex ? fh : this.sheet.height, sx = h.sx ?? 1, sy = h.sy ?? 1, cx = (fw / 2 - ax) * k * sx, cy = (ay - fh / 2) * k * sy, co = Math.cos(h.roll), si = Math.sin(h.roll), ox = co * cx - si * cy, oy = si * cx + co * cy;
      lay([h.x + right[0] * ox + up[0] * oy, h.y + right[1] * ox + up[1] * oy, h.z + right[2] * ox + up[2] * oy, h.roll, fw * k * sx, fh * k * sy, 0, h.lift ?? 0, 1, 1, 1, h.alpha ?? 1, fx / sw, (fyy + fh) / sh, fw / sw, -fh / sh]); }
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); prog.card.use().set(common); lay(cards); gl.disable(gl.BLEND); gl.depthMask(true);

    // ---- 3. glow, and on to the screen
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.main.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.flat.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.full); gl.activeTexture(gl.TEXTURE0);
    const pass = (p, from, to, o) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : W, to ? to.h : H); gl.bindTexture(gl.TEXTURE_2D, from.t); p.use().set({ uPic: 0, ...o }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }, { b1, b2, w1, w2 } = this;
    pass(prog.bright, this.flat, b1, { uPx: [1 / W, 1 / H] }); pass(prog.blur, b1, b2, { uPx: [1 / b1.w, 0] }); pass(prog.blur, b2, b1, { uPx: [0, 1 / b1.h] }); pass(prog.blur, b1, w1, { uPx: [1.5 / b1.w, 0] }); pass(prog.blur, w1, w2, { uPx: [1 / w1.w, 0] }); pass(prog.blur, w2, w1, { uPx: [0, 1 / w1.h] });
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b1.t); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, w1.t); gl.activeTexture(gl.TEXTURE0); pass(prog.final, this.flat, null, { uBloom: 1, uWide: 2, uTint: tint, uRush: rush, uGrey: grey }); gl.bindVertexArray(null);
  }
  /** One more picture to stand in the 3D world: give the result to a hero as `tex`. */
  picture(img) { return texture(this.gl, img, { srgb: false, premul: true }); }
  /** Is any of a group's box in the picture? */
  frustum({ eye, right, up, fwd, fy, aspect }) {
    const tx = aspect / fy, ty = 1 / fy, planes = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => { const k = a ? tx : ty, n = fwd.map((f, i) => f * k + right[i] * a + up[i] * b); return [...n, -dot(n, eye)]; });
    return g => { for (const [a, b, c, d] of planes) if (a * (a > 0 ? g.x1 : g.x0) + b * (b > 0 ? g.top + 2 : 0) + c * (c > 0 ? g.z1 : g.z0) + d < 0) return false; return true; };
  }
  /** Where a point in the world lies in the picture: x and y from -1 to 1, and how far ahead. */
  project(x, y, z, o = {}) { const C = this.camera, d = [x - C.eye[0], y - C.eye[1], z - C.eye[2]], w = dot(d, C.fwd); o.d = w; o.x = dot(d, C.right) * C.fy / C.aspect / w; o.y = dot(d, C.up) * C.fy / w; return o; }
  /** Lets go of the big pictures while the flight is not on the screen. The next resize() makes them again. */
  rest() { for (const k of ['main', 'flat', 'b1', 'b2', 'w1', 'w2']) { drop(this.gl, this[k]); this[k] = null; } this.w = 0; }
  free() { this.canvas.removeEventListener('webglcontextlost', this.lost); this.canvas.removeEventListener('webglcontextrestored', this.back); const gl = this.gl; for (const k of ['main', 'flat', 'b1', 'b2', 'w1', 'w2']) drop(gl, this[k]); if (this.tex) for (const k in this.tex) gl.deleteTexture(this.tex[k]); if (this.shadow) { gl.deleteTexture(this.shadow.t); gl.deleteFramebuffer(this.shadow.f); } if (this.prog) for (const k in this.prog) gl.deleteProgram(this.prog[k].p); this.city = null; this.w = 0; }
}
/** Half the size, for phones. */
const shrink = im => { const c = document.createElement('canvas'); c.width = im.width >> 1; c.height = im.height >> 1; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); return c; };
export function card(out, x, y, z, w, h, color, alpha = 1, { kind = 0, turn = 0, lift = 0 } = {}) { out.push(x, y, z, turn, w, h, kind, lift, color[0], color[1], color[2], alpha, 0, 0, 1, 1); }
