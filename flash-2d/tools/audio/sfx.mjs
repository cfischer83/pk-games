// Makes every sound effect from scratch:  node tools/audio/sfx.mjs [name ...]
// Built from filtered noise, struck-metal and struck-body resonances, sweeps and a small room.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 44100, TAU = Math.PI * 2, ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let seed = 1; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };
const buf = sec => new Float32Array(Math.round(sec * SR));
const exp = (t, d) => Math.exp(-t / d), lerp = (a, b, k) => a + (b - a) * k, clamp = v => Math.max(0, Math.min(1, v)), val = (v, t) => typeof v === 'function' ? v(t) : v;
const sweep = (a, b, d) => t => a * (b / a) ** clamp(t / d);
const ad = (a, d) => t => t < a ? t / a : exp(t - a, d);
const mix = (...l) => { const o = new Float32Array(Math.max(...l.map(x => x.length))); for (const x of l) for (let i = 0; i < x.length; i++) o[i] += x[i]; return o; };
const at = (sec, x) => { const n = Math.round(sec * SR), o = new Float32Array(n + x.length); o.set(x, n); return o; };
const gain = (x, g) => x.map((v, i) => v * val(g, i / SR));
const drive = (x, k) => x.map(v => Math.tanh(v * k) / Math.tanh(k));
/** Tone. shape: 0 sine .. 1 rich. */
function tone(sec, f, env, { shape = 0, vib = 0, vibf = 6, det = 0 } = {}) {
  const o = buf(sec); let p = 0, q = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, hz = val(f, t) * (1 + vib * Math.sin(TAU * vibf * t)); p += hz / SR; q += hz * (1 + det) / SR; let v = Math.sin(TAU * p); if (shape) v += shape * (Math.sin(TAU * 2 * p) * 0.5 + Math.sin(TAU * 3 * p) * 0.33 + Math.sin(TAU * 4 * p) * 0.2 + Math.sin(TAU * 5 * p) * 0.14); if (det) v = (v + Math.sin(TAU * q)) * 0.6; o[i] = v * val(env, t); } return o;
}
/** Noise through a resonant filter whose centre can move. type: lp, bp, hp */
function noise(sec, fc, env, { q = 0.7, type = 'bp' } = {}) {
  const o = buf(sec); let l = 0, b = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, f = 2 * Math.sin(Math.PI * Math.min(0.15, val(fc, t) / SR)), h = rnd() - l - b / q; b += f * h; l += f * b; o[i] = (type === 'lp' ? l : type === 'hp' ? h : b) * val(env, t); } return o;
}
/** Something struck: a set of decaying partials. */
const struck = (sec, base, ratios, decay, amps = null, bend = 0) => mix(...ratios.map((r, k) => tone(sec, bend ? t => base * r * (1 + bend * exp(t, 0.03)) : base * r, t => (amps?.[k] ?? 0.5 / (1 + k * 0.6)) * Math.min(1, t * 900) * exp(t, decay / (1 + k * 0.35)))));
const METAL = [1, 1.483, 1.932, 2.546, 2.63, 3.897, 5.12], PLATE = [1, 1.72, 2.41, 3.36, 4.1, 5.3], BELL = [0.5, 1, 1.19, 1.5, 2, 2.76, 4.07];
const thump = (f, d, k = 2.4) => tone(d * 5, t => f * (1 + k * exp(t, 0.022)), t => Math.min(1, t * 700) * exp(t, d));
/** Small room: eight delay lines feeding each other. */
function room(x, { size = 1, decay = 0.6, wet = 0.25, tail = 0.6, damp = 0.45 } = {}) {
  const N = [1123, 1361, 1583, 1777, 1997, 2239, 2473, 2683].map(n => Math.round(n * size)), L = N.map(n => new Float32Array(n)), P = N.map(() => 0), lp = N.map(() => 0), o = buf(x.length / SR + tail);
  for (let i = 0; i < o.length; i++) { const s = x[i] || 0; const r = L.map((l, k) => l[P[k]]); const sum = r.reduce((a, b) => a + b, 0) / 4; let w = 0; for (let k = 0; k < 8; k++) { lp[k] += (r[k] - sum - lp[k]) * (1 - damp); L[k][P[k]] = s * 0.5 + lp[k] * decay ** (N[k] / SR); P[k] = (P[k] + 1) % N[k]; w += k & 1 ? r[k] : -r[k]; } o[i] = s + w * wet; } return o;
}
const boomy = (f, d, bright, sec) => mix(gain(thump(f, d), 1.1), noise(sec, sweep(bright, 180, d * 2.4), ad(0.002, d * 0.9), { type: 'lp', q: 0.8 }), gain(noise(sec, sweep(bright * 1.6, 500, d), ad(0.001, d * 0.25)), 0.7));
const crackle = (sec, rate, f, env) => { const o = buf(sec); let v = 0, b = 0; for (let i = 0; i < o.length; i++) { if (rnd() * 0.5 + 0.5 < rate / SR) v += rnd() * 1.4; v *= 0.86; b += (v - b) * f; o[i] = b * val(env, i / SR); } return o; };
const voiceLaugh = (n, f0, gap) => mix(...Array.from({ length: n }, (_, k) => at(k * gap, (() => { const f = f0 * (1 - k * 0.045), d = 0.07, e = t => Math.min(1, t * 70) * exp(Math.max(0, t - 0.03), d); const src = tone(0.3, t => f * (1 + 0.12 * exp(t, 0.04)), e, { shape: 1, det: 0.011 }); return mix(formant(src, 620, 5), gain(formant(src, 1080, 7), 0.55), gain(noise(0.3, 1700, t => e(t) * 0.25), 0.5)); })())));
function formant(x, f, q) { let l = 0, b = 0; const k = 2 * Math.sin(Math.PI * f / SR); return x.map(v => { const h = v - l - b / q; b += k * h; l += k * b; return b * 0.5; }); }
const chordTone = (fs, sec, d, o = {}) => mix(...fs.map((f, i) => at(i * (o.gap ?? 0), struck(sec, f, o.r ?? [1, 2, 3.01, 4.2], d, [1, 0.4, 0.18, 0.08]))));

export const SFX = {
  jump: () => room(mix(noise(0.22, sweep(500, 2100, 0.14), ad(0.012, 0.05), { q: 1.4 }), gain(tone(0.2, sweep(190, 430, 0.12), ad(0.008, 0.05), { shape: 0.2 }), 0.55)), { wet: 0.12, tail: 0.15 }),
  double: () => room(mix(noise(0.34, sweep(900, 4200, 0.16), ad(0.01, 0.08), { q: 1.6 }), gain(tone(0.3, sweep(300, 820, 0.16), ad(0.008, 0.07), { shape: 0.25 }), 0.5), gain(noise(0.3, 7000, ad(0.02, 0.06)), 0.25)), { wet: 0.2, tail: 0.25 }),
  land: () => mix(thump(82, 0.05), gain(noise(0.18, sweep(900, 250, 0.1), ad(0.002, 0.035), { type: 'lp' }), 0.7)),
  launch: () => noise(0.5, sweep(400, 1800, 0.25), t => Math.sin(Math.PI * clamp(t / 0.5)) ** 2, { q: 1.2 }),
  rev: () => mix(noise(0.3, sweep(700, 2900, 0.2), ad(0.02, 0.09), { q: 2.4 }), gain(tone(0.3, sweep(95, 260, 0.2), ad(0.015, 0.09), { shape: 1, det: 0.02 }), 0.45)),
  spindash: () => room(mix(noise(0.6, sweep(3600, 500, 0.4), ad(0.006, 0.14), { q: 1.3 }), gain(tone(0.5, sweep(330, 90, 0.35), ad(0.004, 0.12), { shape: 1, det: 0.02 }), 0.5), thump(70, 0.07)), { wet: 0.18, tail: 0.25 }),
  roll: () => noise(0.35, sweep(1500, 600, 0.25), ad(0.03, 0.09), { q: 2 }),
  skid: () => gain(noise(0.4, t => 2600 + 500 * Math.sin(t * 160), t => Math.min(1, t * 60) * exp(t, 0.13), { q: 5 }), 0.8),
  airdash: () => room(mix(noise(0.42, t => 900 + 3600 * Math.sin(Math.PI * clamp(t / 0.3)), ad(0.02, 0.1), { q: 1.2 }), thump(95, 0.05)), { wet: 0.15, tail: 0.2 }),
  homing: () => room(mix(noise(0.45, t => 1200 + 4200 * Math.sin(Math.PI * clamp(t / 0.32)), ad(0.012, 0.11), { q: 1.4 }), gain(tone(0.36, sweep(420, 1250, 0.2), ad(0.01, 0.09), { shape: 0.4, det: 0.015 }), 0.45), thump(110, 0.05)), { wet: 0.2, tail: 0.25 }),
  laser: () => room(mix(gain(tone(0.3, sweep(2300, 260, 0.16), ad(0.002, 0.055), { shape: 0.7, det: 0.03 }), 0.6), noise(0.25, sweep(6000, 900, 0.14), ad(0.001, 0.045), { q: 1.2 }), gain(thump(150, 0.03), 0.8)), { wet: 0.22, tail: 0.3 }),
  laserhit: () => mix(noise(0.2, sweep(5200, 1300, 0.1), ad(0.001, 0.035), { q: 1.1 }), gain(struck(0.25, 1450, PLATE, 0.04), 0.3)),
  clang: () => room(mix(gain(struck(0.9, 640, METAL, 0.22), 0.6), noise(0.08, 4500, ad(0.001, 0.012)), gain(thump(140, 0.04), 0.7)), { wet: 0.25, tail: 0.4 }),
  hit: () => room(mix(thump(125, 0.055), noise(0.22, sweep(3800, 500, 0.1), ad(0.001, 0.04), { q: 0.8 }), gain(struck(0.3, 380, PLATE, 0.06), 0.4)), { wet: 0.15, tail: 0.2 }),
  boom: () => room(drive(boomy(74, 0.12, 3600, 0.7), 1.5), { wet: 0.3, tail: 0.6, decay: 0.5 }),
  bigboom: () => room(drive(mix(boomy(52, 0.22, 3000, 1.2), at(0.07, gain(boomy(66, 0.12, 4200, 0.6), 0.6)), gain(crackle(1, 160, 0.3, t => exp(t, 0.3)), 0.8)), 1.7), { size: 1.4, wet: 0.35, tail: 1, decay: 0.55 }),
  bomb: () => room(drive(boomy(60, 0.17, 2600, 0.9), 1.6), { size: 1.2, wet: 0.3, tail: 0.8, decay: 0.5 }),
  hurt: () => room(mix(thump(150, 0.07), gain(tone(0.5, sweep(620, 150, 0.35), ad(0.004, 0.13), { shape: 0.9, vib: 0.05, vibf: 32 }), 0.45), crackle(0.5, 700, 0.6, t => exp(t, 0.11)), noise(0.2, 2600, ad(0.001, 0.05))), { wet: 0.2, tail: 0.3 }),
  die: () => room(mix(drive(boomy(58, 0.2, 2000, 1), 1.4), gain(tone(1.4, sweep(520, 70, 1.1), t => Math.min(1, t * 50) * exp(t, 0.45), { shape: 0.8, det: 0.012 }), 0.4)), { size: 1.6, wet: 0.4, tail: 1.2, decay: 0.7 }),
  bolt: () => room(mix(chordTone([1175, 1760, 2349], 0.6, 0.13, { gap: 0.045 }), gain(crackle(0.3, 900, 0.7, t => exp(t, 0.06)), 0.5), gain(noise(0.4, 8500, ad(0.03, 0.09)), 0.12)), { wet: 0.3, tail: 0.5 }),
  beacon: () => room(mix(chordTone([587, 740, 880, 1175], 1.3, 0.4, { gap: 0.09, r: BELL }), gain(noise(0.6, sweep(800, 3000, 0.4), t => Math.sin(Math.PI * clamp(t / 0.6)) * 0.3), 0.6)), { size: 1.4, wet: 0.35, tail: 1, decay: 0.7 }),
  oneup: () => room(chordTone([587, 740, 880, 1175, 1480], 1.2, 0.35, { gap: 0.1 }), { size: 1.3, wet: 0.35, tail: 0.9, decay: 0.7 }),
  spring: () => room(mix(tone(0.5, t => 210 + 520 * clamp(t / 0.22) + 40 * Math.sin(t * 190) * exp(t, 0.12), ad(0.003, 0.13), { shape: 0.8 }), gain(struck(0.5, 520, METAL, 0.1), 0.35), thump(120, 0.05)), { wet: 0.2, tail: 0.3 }),
  boost: () => room(mix(noise(0.6, sweep(700, 4600, 0.3), t => Math.min(1, t * 22) * exp(Math.max(0, t - 0.1), 0.14), { q: 1.2 }), gain(tone(0.5, sweep(120, 420, 0.3), ad(0.02, 0.15), { shape: 1, det: 0.014 }), 0.4)), { wet: 0.2, tail: 0.35 }),
  gate: () => mix(gain(tone(0.35, 120, ad(0.01, 0.12), { shape: 1, det: 0.02 }), 0.5), crackle(0.3, 1200, 0.6, t => exp(t, 0.07))), zap: () => mix(crackle(0.45, 1500, 0.75, t => Math.min(1, t * 80) * exp(t, 0.13)), gain(tone(0.4, t => 180 + 60 * Math.sin(t * 240), ad(0.005, 0.1), { shape: 1 }), 0.35)),
  crack: () => mix(crackle(0.5, 260, 0.45, t => exp(t, 0.16)), gain(thump(95, 0.05), 0.6)),
  crumble: () => room(mix(crackle(0.9, 420, 0.35, t => Math.min(1, t * 20) * exp(t, 0.28)), noise(0.9, 320, t => Math.min(1, t * 14) * exp(t, 0.25), { type: 'lp' }), thump(62, 0.1)), { wet: 0.2, tail: 0.4 }),
  smash: () => room(mix(thump(135, 0.045), crackle(0.4, 700, 0.55, t => exp(t, 0.09)), gain(struck(0.3, 310, [1, 1.6, 2.3, 3.2], 0.05), 0.7), noise(0.25, sweep(3000, 700, 0.12), ad(0.001, 0.05))), { wet: 0.15, tail: 0.25 }),
  aim: () => room(mix(...[0, 0.09].map(t => at(t, struck(0.12, 1240, [1, 2.02], 0.03)))), { wet: 0.15, tail: 0.15 }),
  eshot: () => room(mix(gain(tone(0.26, sweep(900, 170, 0.18), ad(0.002, 0.07), { shape: 1 }), 0.5), noise(0.24, sweep(2600, 500, 0.15), ad(0.001, 0.05)), thump(110, 0.04)), { wet: 0.2, tail: 0.25 }),
  dive: () => tone(0.6, sweep(1100, 300, 0.5), t => Math.min(1, t * 16) * exp(t, 0.25) * 0.7, { shape: 0.8, vib: 0.03, vibf: 28 }), drop: () => tone(0.55, sweep(1350, 480, 0.5), t => Math.min(1, t * 20) * 0.6 * (1 - clamp(t / 0.55)), { shape: 0.1 }),
  pop: () => mix(noise(0.16, sweep(3200, 900, 0.08), ad(0.001, 0.03)), gain(tone(0.2, sweep(760, 240, 0.08), ad(0.001, 0.03)), 0.6)),
  wizin: () => room(mix(noise(0.9, sweep(500, 5200, 0.7), t => clamp(t / 0.6) ** 2 * (t > 0.62 ? exp(t - 0.62, 0.06) : 1), { q: 2.2 }), gain(tone(0.8, sweep(140, 560, 0.62), t => clamp(t / 0.6) ** 2 * (t > 0.62 ? exp(t - 0.62, 0.05) : 1), { shape: 0.6, det: 0.02 }), 0.4), at(0.6, gain(struck(0.6, 880, BELL, 0.2), 0.3))), { size: 1.5, wet: 0.4, tail: 0.8, decay: 0.7 }),
  wizout: () => room(mix(noise(0.7, sweep(5200, 400, 0.5), ad(0.01, 0.17), { q: 2.2 }), gain(tone(0.6, sweep(620, 110, 0.45), ad(0.005, 0.15), { shape: 0.6, det: 0.02 }), 0.4)), { size: 1.5, wet: 0.45, tail: 0.9, decay: 0.7 }),
  laugh: () => room(voiceLaugh(6, 118, 0.165), { size: 1.7, wet: 0.5, tail: 1.1, decay: 0.75, damp: 0.3 }),
  charge: () => room(mix(tone(0.62, sweep(150, 620, 0.55), t => clamp(t / 0.5) ** 1.5 * (t > 0.55 ? exp(t - 0.55, 0.03) : 1), { shape: 0.7, det: 0.025, vib: 0.02, vibf: 18 }), gain(noise(0.62, sweep(1000, 5000, 0.55), t => clamp(t / 0.5) ** 2 * (t > 0.55 ? exp(t - 0.55, 0.03) : 1), { q: 2 }), 0.6)), { wet: 0.25, tail: 0.4 }),
  orb: () => room(mix(gain(tone(0.45, sweep(720, 180, 0.3), ad(0.004, 0.12), { shape: 0.4, det: 0.03 }), 0.7), noise(0.4, sweep(3600, 700, 0.25), ad(0.003, 0.08), { q: 1.5 }), thump(88, 0.06)), { wet: 0.3, tail: 0.45, decay: 0.6 }),
  rain: () => room(noise(0.8, sweep(6500, 900, 0.5), t => Math.min(1, t * 20) * exp(t, 0.24), { q: 1.6 }), { wet: 0.35, tail: 0.6, decay: 0.6 }), lance: () => room(mix(noise(0.2, sweep(4200, 900, 0.1), ad(0.001, 0.04)), gain(struck(0.35, 980, METAL, 0.07), 0.3), gain(thump(105, 0.04), 0.7)), { wet: 0.25, tail: 0.35 }),
  burst: () => room(drive(mix(boomy(70, 0.14, 3200, 0.7), gain(tone(0.6, sweep(500, 90, 0.4), ad(0.002, 0.14), { shape: 0.6, det: 0.03 }), 0.5)), 1.4), { wet: 0.35, tail: 0.7, decay: 0.6 }),
  tired: () => room(mix(...[0, 0.42].map(t => at(t, gain(noise(0.4, u => 900 - 900 * u, u => Math.sin(Math.PI * clamp(u / 0.4)) ** 2, { q: 1.6 }), 0.8)))), { size: 1.4, wet: 0.35, tail: 0.5 }),
  bosshit: () => room(drive(mix(thump(84, 0.11), noise(0.4, sweep(4600, 400, 0.2), ad(0.001, 0.08)), gain(struck(0.7, 420, METAL, 0.16), 0.5), gain(tone(0.5, sweep(900, 140, 0.3), ad(0.002, 0.1), { shape: 0.8, det: 0.03 }), 0.4)), 1.5), { size: 1.3, wet: 0.35, tail: 0.7, decay: 0.6 }),
  bossdown: () => room(drive(mix(boomy(44, 0.5, 2600, 2.4), at(0.25, gain(boomy(60, 0.25, 3800, 1.2), 0.7)), at(0.6, gain(boomy(52, 0.3, 3000, 1.4), 0.7)), gain(tone(2.2, sweep(700, 50, 2), t => Math.min(1, t * 8) * exp(t, 0.8), { shape: 0.7, det: 0.02 }), 0.35)), 1.6), { size: 1.9, wet: 0.45, tail: 1.8, decay: 0.8 }),
  shatter: () => room(mix(noise(0.12, 5200, ad(0.001, 0.02)), ...Array.from({ length: 15 }, (_, i) => at(0.004 + i * i * 0.0021, gain(struck(0.4, 1900 + ((i * 733) % 2600), [1, 1.51, 2.27, 3.1], 0.035 + (i % 4) * 0.012), 0.34))), gain(thump(150, 0.04), 0.7), crackle(0.6, 420, 0.8, t => exp(t, 0.16))), { size: 1.2, wet: 0.28, tail: 0.5 }),
  collapse: () => room(drive(mix(boomy(44, 0.5, 1700, 2.2), at(0.18, gain(boomy(56, 0.3, 2400, 1.2), 0.7)), crackle(2, 300, 0.28, t => Math.min(1, t * 6) * exp(t, 0.7)), noise(2, 170, t => Math.min(1, t * 4) * exp(t, 0.8), { type: 'lp' })), 1.5), { size: 1.6, wet: 0.35, tail: 1.1, decay: 0.7 }),
  overdrive: () => room(mix(noise(0.7, sweep(500, 6000, 0.12), ad(0.012, 0.16), { q: 0.9 }), thump(62, 0.12), gain(tone(0.5, sweep(160, 520, 0.2), ad(0.01, 0.12), { shape: 0.7, det: 0.02 }), 0.35)), { size: 1.4, wet: 0.35, tail: 0.6 }),
  tubein: () => room(mix(noise(0.6, sweep(500, 3000, 0.35), t => Math.min(1, t * 10) * exp(Math.max(0, t - 0.25), 0.1), { q: 2.4 }), gain(tone(0.6, sweep(120, 620, 0.4), ad(0.05, 0.2), { shape: 0.6 }), 0.4)), { wet: 0.3, tail: 0.5 }),
  beam: () => loopable(drive(mix(gain(tone(3.4, 84, 0.6, { shape: 1, det: 0.02 }), 0.6), noise(3.4, t => 1500 + 300 * Math.sin(TAU * t / 0.85), 0.5, { q: 1.2 }), crackle(3.4, 260, 0.6, 0.7)), 1.3)), tube: () => loopable(mix(noise(3.4, t => 520 + 90 * Math.sin(TAU * t / 1.7), 0.8, { q: 3 }), gain(tone(3.4, 150, 0.3, { shape: 0.4, det: 0.01 }), 0.5))),
  menu_move: () => mix(struck(0.09, 620, [1, 2.7], 0.018), gain(noise(0.05, 3200, ad(0.001, 0.008)), 0.4)), menu_ok: () => room(mix(chordTone([587, 880], 0.5, 0.12, { gap: 0.05 }), thump(120, 0.03)), { wet: 0.25, tail: 0.4 }), menu_back: () => room(chordTone([587, 440], 0.4, 0.09, { gap: 0.05 }), { wet: 0.2, tail: 0.3 }), pause: () => room(chordTone([440, 587], 0.4, 0.1, { gap: 0.06 }), { wet: 0.25, tail: 0.4 }), tally: () => room(mix(struck(0.25, 880, [1, 2.01, 3], 0.06), thump(140, 0.03)), { wet: 0.2, tail: 0.25 }),
  // a jet from far off to right overhead and gone: the pitch drops as it passes
  jet: () => { const T = 1.0, pass = t => 1 / (1 + ((t - T) / 0.3) ** 2), rise = t => (t < T ? 0.05 + 0.95 * (t / T) ** 3 : exp(t - T, 0.55)), drop = t => (t < T ? 1 : 0.62 + 0.38 * exp(t - T, 0.12)); return room(drive(mix(noise(2.8, t => 520 * drop(t) + 1500 * pass(t), rise, { type: 'lp', q: 0.9 }), gain(noise(2.8, t => 2300 * drop(t), t => rise(t) * 0.5, { q: 3 }), 0.7), gain(tone(2.8, t => 640 * drop(t), t => rise(t) * 0.14, { shape: 0.5, det: 0.012 }), 0.6), gain(tone(2.8, t => 58 * drop(t), t => pass(t) * 0.8, { shape: 0.8 }), 0.7)), 1.5), { size: 1.7, wet: 0.25, tail: 0.9, decay: 0.7 }); },
  // the wall of fire arriving
  shock: () => room(drive(mix(boomy(34, 0.7, 2200, 3), at(0.06, gain(noise(2.6, sweep(3200, 260, 1.4), t => Math.min(1, t * 12) * exp(t, 0.6), { type: 'lp', q: 0.8 }), 1)), gain(crackle(2.8, 300, 0.25, t => Math.min(1, t * 6) * exp(t, 0.9)), 0.9)), 1.8), { size: 2, wet: 0.45, tail: 1.6, decay: 0.82 }),
  sizzle: () => mix(gain(noise(0.6, sweep(2200, 5200, 0.6), t => Math.min(1, t * 3) * 0.4, { q: 1.6 }), 0.6), crackle(0.6, 160, 0.4, t => 0.3 + t)),
  vent: () => drive(mix(gain(thump(70, 0.08), 0.6), noise(1, sweep(900, 420, 0.8), t => Math.min(1, t * 30) * exp(Math.max(0, t - 0.55), 0.12), { type: 'lp', q: 1 }), gain(crackle(1, 220, 0.3, t => exp(Math.max(0, t - 0.6), 0.1)), 0.6)), 1.5),
  avalanche: () => room(drive(mix(noise(2.6, sweep(140, 420, 1.6), t => Math.min(1, t * 1.6) * exp(Math.max(0, t - 1.3), 0.45), { type: 'lp', q: 1.1 }), gain(tone(2.6, t => 41 + 5 * Math.sin(t * 5), t => Math.min(1, t * 2) * exp(Math.max(0, t - 1.4), 0.4), { shape: 0.9, det: 0.03 }), 0.55), gain(crackle(2.6, 240, 0.22, t => Math.min(1, t * 1.5) * exp(Math.max(0, t - 1.4), 0.4)), 0.9)), 1.4), { size: 1.9, wet: 0.4, tail: 1.2, decay: 0.75 }),
  burn: () => room(mix(noise(0.6, sweep(5200, 900, 0.4), ad(0.006, 0.13), { q: 0.8 }), gain(noise(0.6, 420, ad(0.01, 0.14), { type: 'lp' }), 0.9), crackle(0.6, 380, 0.5, t => exp(t, 0.17)), gain(thump(92, 0.07), 0.7)), { wet: 0.18, tail: 0.3 }),
  falling: () => room(mix(gain(tone(2.5, sweep(760, 105, 2.4), t => Math.min(1, t * 1.4) * (0.35 + 0.65 * t / 2.5), { shape: 0.8, det: 0.02, vib: 0.012, vibf: 9 }), 0.4), noise(2.5, sweep(2600, 500, 2.4), t => (t / 2.5) ** 1.4, { q: 0.9 }), gain(crackle(2.5, 120, 0.4, t => 0.4 + t * 0.2), 0.6)), { size: 1.5, wet: 0.35, tail: 0.5 }),
  impact: () => room(drive(mix(boomy(40, 0.6, 2600, 2.8), at(0.1, gain(boomy(54, 0.3, 3800, 1.4), 0.8)), at(0.42, gain(boomy(46, 0.35, 2000, 1.5), 0.6)), gain(struck(1.6, 210, METAL, 0.45), 0.25), crackle(2.4, 260, 0.26, t => Math.min(1, t * 8) * exp(t, 0.8))), 1.7), { size: 2, wet: 0.45, tail: 1.8, decay: 0.82 }),
  rockfall: () => room(mix(...[0, 0.11, 0.19, 0.33, 0.4].map((t, i) => at(t, gain(mix(thump(150 - i * 14, 0.035), noise(0.12, 1400 - i * 150, ad(0.001, 0.022))), 1 - i * 0.12))), gain(crackle(0.7, 200, 0.35, t => exp(t, 0.25)), 0.6)), { size: 1.2, wet: 0.22, tail: 0.4 }),
  rockhit: () => room(mix(thump(74, 0.085), noise(0.3, sweep(1700, 300, 0.12), ad(0.001, 0.05), { type: 'lp' }), gain(crackle(0.4, 420, 0.4, t => exp(t, 0.1)), 0.7)), { size: 1.2, wet: 0.2, tail: 0.35 }),
  leaves: () => mix(...[0, 0.05, 0.12].map((t, i) => at(t, gain(noise(0.4, u => 3400 + 900 * Math.sin(u * 70 + i), ad(0.012, 0.07), { q: 0.8 }), 0.8 - i * 0.2))), gain(crackle(0.45, 900, 0.8, t => Math.min(1, t * 40) * exp(t, 0.12)), 0.5)),
  roar: () => loopable(drive(mix(noise(3.4, t => 210 + 60 * Math.sin(TAU * t / 1.5), t => 0.8 + 0.2 * Math.sin(TAU * t / 0.75), { type: 'lp', q: 1 }), gain(tone(3.4, 46, 0.4, { shape: 0.9, det: 0.03 }), 0.5), crackle(3.4, 110, 0.35, 1.1), gain(noise(3.4, 900, 0.16), 0.8)), 1.3)),
  wind: () => loopable(noise(3.4, t => 700 + 260 * Math.sin(TAU * t / 1.7), 0.7, { q: 0.9 })), fire: () => loopable(mix(gain(noise(3.4, 260, t => 0.7 + 0.2 * Math.sin(TAU * t / 0.85), { type: 'lp' }), 0.6), crackle(3.4, 60, 0.4, 1.3), gain(noise(3.4, 1500, 0.08), 0.6))),
  story_rumble: () => room(mix(noise(4.2, 95, t => Math.sin(Math.PI * clamp(t / 4.2)) ** 0.8, { type: 'lp', q: 1.2 }), gain(tone(4.2, t => 38 + 3 * Math.sin(t * 2), t => Math.sin(Math.PI * clamp(t / 4.2)), { shape: 0.8, det: 0.02 }), 0.6)), { size: 1.8, wet: 0.35, tail: 1.2, decay: 0.8 }),
  story_boom: () => room(drive(mix(boomy(46, 0.42, 2400, 2), at(0.12, gain(boomy(60, 0.2, 3600, 1), 0.6)), gain(crackle(1.6, 220, 0.3, t => exp(t, 0.5)), 0.7)), 1.7), { size: 1.9, wet: 0.45, tail: 1.6, decay: 0.8 }),
  story_fire: () => mix(gain(noise(3, 300, t => Math.min(1, t * 2) * Math.min(1, (3 - t) * 2), { type: 'lp' }), 0.6), crackle(3, 70, 0.4, t => Math.min(1, t * 2) * Math.min(1, (3 - t) * 2) * 1.4)), story_chain: () => room(mix(...[0, 0.09, 0.2, 0.27, 0.41, 0.62, 0.7].map((t, i) => at(t, gain(struck(0.4, 1500 + 420 * ((i * 7) % 5), METAL, 0.05), 0.5)))), { size: 1.3, wet: 0.3, tail: 0.6 }),
  story_whoosh: () => room(noise(0.8, t => 400 + 3200 * Math.sin(Math.PI * clamp(t / 0.7)), t => Math.sin(Math.PI * clamp(t / 0.8)) ** 1.5, { q: 1.1 }), { wet: 0.25, tail: 0.5 }), story_hit: () => room(drive(mix(boomy(50, 0.3, 2800, 1.4), gain(chordTone([147, 220, 294, 440], 1.4, 0.4), 0.5), gain(struck(1.6, 480, METAL, 0.5), 0.2)), 1.5), { size: 1.8, wet: 0.45, tail: 1.4, decay: 0.8 }),
};
function loopable(x) { const n = Math.round(0.4 * SR), len = x.length - n, o = x.slice(0, len); for (let i = 0; i < n; i++) { const k = i / n; o[i] = x[i] * Math.sqrt(k) + x[len + i] * Math.sqrt(1 - k); } return o; }
// Loudness relative to each other (peak level after limiting)
const LEVEL = { jet: .75, shock: .9, sizzle: .3, vent: .5, avalanche: .8, burn: .6, falling: .6, impact: .9, rockfall: .5, rockhit: .55, leaves: .42, roar: .6, jump: .42, double: .45, land: .4, launch: .3, rev: .5, spindash: .62, roll: .35, skid: .3, airdash: .5, homing: .55, laser: .5, laserhit: .4, clang: .55, hit: .65, boom: .75, bigboom: .85, bomb: .75, hurt: .75, die: .85, bolt: .5, beacon: .55, oneup: .55, spring: .55, boost: .55, gate: .35, zap: .35, crack: .45, crumble: .6, smash: .6, aim: .35, eshot: .5, dive: .3, drop: .28, pop: .4, wizin: .5, wizout: .5, laugh: .7, charge: .45, orb: .55, rain: .5, lance: .45, burst: .7, tired: .4, bosshit: .8, bossdown: .95, shatter: .7, collapse: .85, overdrive: .55, tubein: .5, beam: .4, tube: .4, menu_move: .3, menu_ok: .45, menu_back: .4, pause: .4, tally: .4, wind: .35, fire: .35, story_rumble: .7, story_boom: .9, story_fire: .4, story_chain: .5, story_whoosh: .5, story_hit: .85 };

const want = process.argv.slice(2), dir = path.join(ROOT, 'audio/sfx'); fs.mkdirSync(dir, { recursive: true }); const jf = path.join(ROOT, 'audio/audio.json'), meta = fs.existsSync(jf) ? JSON.parse(fs.readFileSync(jf)) : { music: {}, sfx: {} }; let bytes = 0;
for (const [name, make] of Object.entries(SFX)) {
  if (want.length && !want.includes(name)) continue; seed = [...name].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7); let x = make(), pk = 0; const loop = ['wind', 'fire', 'beam', 'tube', 'roar'].includes(name);
  if (!loop) { let e = x.length - 1; const m = x.reduce((a, v) => Math.max(a, Math.abs(v)), 0) * 0.0025; while (e > 0 && Math.abs(x[e]) < m) e--; x = x.slice(0, e + 1); const f = Math.min(x.length, Math.round(0.02 * SR)); for (let i = 0; i < f; i++) x[x.length - 1 - i] *= i / f; }
  for (const v of x) pk = Math.max(pk, Math.abs(v)); const g = (LEVEL[name] ?? 0.5) / pk, pcm = Buffer.alloc(44 + x.length * 2); pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + x.length * 2, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i] * g)) * 32767), 44 + i * 2);
  let file = `sfx/${name}.wav`; fs.writeFileSync(path.join(ROOT, 'audio', file), pcm);
  if (x.length > SR * 1.3 && !loop) { const mp3 = `sfx/${name}.mp3`; execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(ROOT, 'audio', file), '-c:a', 'libmp3lame', '-b:a', '112k', path.join(ROOT, 'audio', mp3)]); fs.rmSync(path.join(ROOT, 'audio', file)); file = mp3; }
  meta.sfx[name] = { file }; bytes += fs.statSync(path.join(ROOT, 'audio', file)).size; const rms = Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length) * g; if (!Number.isFinite(rms) || rms < 0.002) console.log('SUSPICIOUS', name, rms); if (want.length) console.log(name, (x.length / SR).toFixed(2) + 's', 'rms', rms.toFixed(3));
}
fs.writeFileSync(jf, JSON.stringify(meta, null, 1)); console.log(Object.keys(meta.sfx).length, 'sounds,', Math.round(bytes / 1024), 'KB');
