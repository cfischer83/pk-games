// Small helpers around WebGL2.
export function program(gl, name, vs, fs) {
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;\n' + src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${name}: ${gl.getShaderInfoLog(s)}`); return s; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${name}: ${gl.getProgramInfoLog(p)}`);
  const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i), n = a.name.replace(/\[0\]$/, ''); u[n] = { at: gl.getUniformLocation(p, a.name), type: a.type }; }
  const F = { [gl.FLOAT]: 'uniform1f', [gl.FLOAT_VEC2]: 'uniform2fv', [gl.FLOAT_VEC3]: 'uniform3fv', [gl.FLOAT_VEC4]: 'uniform4fv', [gl.INT]: 'uniform1i', [gl.SAMPLER_2D]: 'uniform1i', [gl.SAMPLER_2D_ARRAY]: 'uniform1i', [gl.SAMPLER_2D_SHADOW]: 'uniform1i' };
  return { p, use() { gl.useProgram(p); return this; }, set(o) { for (const k in o) { const q = u[k]; if (!q) continue; if (q.type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(q.at, false, o[k]); else gl[F[q.type]](q.at, o[k]); } return this; } };
}
export const buffer = (gl, data, kind = gl.ARRAY_BUFFER, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, use); return b; };
/** attrs: [[location, how many floats, offset in floats, per instance?], ...] of one buffer with `stride` floats. */
export function attach(gl, buf, stride, attrs, start = 0) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const [loc, n, off, inst] of attrs) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride * 4, (start * stride + off) * 4); gl.vertexAttribDivisor(loc, inst ? 1 : 0); } }
export function texture(gl, src, { srgb = true, mips = true, wrap = gl.CLAMP_TO_EDGE, premul = false } = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premul); gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t;
}
export function textureArray(gl, layers, size, { srgb = true } = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(size)) + 1, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, size, size, layers.length); layers.forEach((d, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, d)); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
  const af = gl.getExtension('EXT_texture_filter_anisotropic'); if (af) gl.texParameterf(gl.TEXTURE_2D_ARRAY, af.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); return t;
}
/** A picture to draw into: `samples` > 0 smooths edges and has to be resolved into another one. */
export function target(gl, w, h, { samples = 0, depth = false } = {}) {
  const f = gl.createFramebuffer(), o = { f, w, h }; gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  if (samples) { o.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, o.rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, o.rb); }
  else { o.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, o.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.t, 0); }
  if (depth) { o.d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, o.d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, o.d); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); return o;
}
export function drop(gl, o) { if (!o) return; gl.deleteFramebuffer(o.f); if (o.rb) gl.deleteRenderbuffer(o.rb); if (o.d) gl.deleteRenderbuffer(o.d); if (o.t) gl.deleteTexture(o.t); }
export function shadowTarget(gl, n) {
  const f = gl.createFramebuffer(), t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { f, t, n };
}

// ---- a little vector and matrix arithmetic. The camera looks along `fwd`; x is right, y up, z ahead
export const norm = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** From world to clip space for a camera { eye, right, up, fwd }. */
export function perspective({ eye: e, right: r, up: u, fwd: f }, fy, aspect, near, far, out = new Float32Array(16)) {
  const fx = fy / aspect, a = (far + near) / (far - near), b = -2 * far * near / (far - near), er = -dot(e, r), eu = -dot(e, u), ef = -dot(e, f);
  for (let i = 0; i < 3; i++) { out[i * 4] = r[i] * fx; out[i * 4 + 1] = u[i] * fy; out[i * 4 + 2] = f[i] * a; out[i * 4 + 3] = f[i]; } out[12] = er * fx; out[13] = eu * fy; out[14] = ef * a + b; out[15] = ef; return out;
}
/** The same for parallel light: covers `half` on both sides of `at`, and `deep` along the light. */
export function parallel({ at, right: r, up: u, fwd: f }, half, deep, out = new Float32Array(16)) {
  const k = 1 / half, d = 1 / deep; for (let i = 0; i < 3; i++) { out[i * 4] = r[i] * k; out[i * 4 + 1] = u[i] * k; out[i * 4 + 2] = f[i] * d; out[i * 4 + 3] = 0; } out[12] = -dot(at, r) * k; out[13] = -dot(at, u) * k; out[14] = -dot(at, f) * d; out[15] = 1; return out;
}
