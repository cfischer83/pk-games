// Textures for the set pieces, drawn in code in the game's palette: tower facades, pyramid hull, transit tube.
const LV = [0, 36, 72, 109, 145, 182, 218, 255], c32 = (r, g, b) => (255 << 24 | LV[b] << 16 | LV[g] << 8 | LV[r]) >>> 0;
const make = (w, h, fn) => { const px = new Uint32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px[y * w + x] = fn(x, y); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer), w, h), 0, 0); return { w, h, px, img: c }; };
const hash = (x, y, s = 1) => { let n = (x * 374761393 + y * 668265263 + s * 69069) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function setPieceTextures() {
  return {
    // a glass-and-steel tower front, many panes dark or broken, a few with fire behind them
    facade: make(192, 224, (x, y) => { const px = x % 24, py = y % 28, X = (x / 24) | 0, Y = (y / 28) | 0; if (px < 3) return px === 0 ? c32(3, 4, 5) : px === 1 ? c32(2, 2, 3) : c32(0, 0, 1); if (py < 5) return py === 0 ? c32(3, 3, 4) : py < 3 ? c32(1, 2, 3) : c32(0, 0, 1); const h = hash(X, Y, 3), e = px === 13; if (e) return c32(1, 1, 2);
      if (h < 0.1) return py > 14 + 4 * hash(x, Y, 5) ? c32(7, 3, 0) : py > 9 ? c32(4, 1, 0) : c32(1, 0, 1); if (h < 0.3) return (px + py * 2) % 17 < 1 + 5 * hash(X, Y, 9) ? c32(2, 3, 4) : c32(0, 0, 1); const g = (px + py + ((X * 5) | 0)) % 26; return g < 4 ? c32(3, 4, 5) : g < 6 ? c32(2, 3, 4) : py > 22 ? c32(0, 1, 2) : c32(1, 2, 3); }),
    // running surface and body of a pyramid
    pyr: make(192, 28, (x, y) => { if (y < 1) return c32(7, 7, 4); if (y < 3) return c32(7, 5, 1); if (y === 3) return c32(4, 1, 0); if (x % 48 < 2) return c32(3, 1, 0); if (y > 20) return y === 21 ? c32(3, 1, 0) : c32(5, 2, 0); return (x % 48 === 2 || y === 4) ? c32(7, 4, 0) : c32(6, 3, 0); }),
    hull: make(128, 128, (x, y) => { const X = (x / 32) | 0, Y = (y / 32) | 0, px = x % 32, py = y % 32; if (px === 0 || py === 0) return c32(3, 1, 0); if (px === 1 || py === 1) return c32(6, 3, 0); if ((px + py) % 32 === 8 && hash(X, Y) < 0.4) return c32(4, 1, 0); if ((px === 4 || px === 28) && (py === 4 || py === 28)) return c32(3, 1, 0); return hash(X, Y, 7) < 0.25 ? c32(4, 2, 0) : c32(5, 2, 0); }),
  };
}
export const RGB = c32;
