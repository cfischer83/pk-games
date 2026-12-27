// Two stacked canvases: `pixels` is the low-res game picture (224 rows, width follows the screen shape),
// `ui` is drawn at full device resolution in units where the screen is always 720 high.
export const PIX_H = 224, UI_H = 720;
const MIN_W = 320, MAX_W = 480;

export class View {
  constructor(settings) {
    this.settings = settings;
    this.pix = document.getElementById('pixels');
    this.uiCanvas = document.getElementById('ui'); this.film = document.getElementById('film');
    this.px = this.pix.getContext('2d', { alpha: false });
    this.ui = this.uiCanvas.getContext('2d');
    this.w = 400; this.h = PIX_H; this.uiW = 1280; this.uiH = UI_H;
    addEventListener('resize', () => this.resize());
    this.resize();
  }
  resize(forceW, forceH) {
    const W = forceW || innerWidth || 1280, H = forceH || innerHeight || 720, dpr = Math.min(3, devicePixelRatio || 1);
    this.w = Math.max(MIN_W, Math.min(MAX_W, 2 * Math.round(PIX_H * W / H / 2)));
    let scale = Math.min(W / this.w, H / PIX_H);
    if (this.settings.pixelPerfect) scale = Math.max(1 / dpr, Math.floor(scale * dpr) / dpr);
    const cw = Math.round(this.w * scale), ch = Math.round(PIX_H * scale);
    const left = Math.round((W - cw) / 2), top = Math.round((H - ch) / 2);
    for (const c of [this.pix, this.film, this.uiCanvas]) Object.assign(c.style, { width: cw + 'px', height: ch + 'px', left: left + 'px', top: top + 'px' });
    // Three real pixels per game pixel, so the picture can pull back smoothly at speed
    this.pix.width = this.w * 3; this.pix.height = PIX_H * 3; this.px.setTransform(3, 0, 0, 3, 0, 0);
    this.uiCanvas.width = Math.round(cw * dpr); this.uiCanvas.height = Math.round(ch * dpr);
    this.uiScale = this.uiCanvas.height / UI_H;
    this.uiW = this.uiCanvas.width / this.uiScale;
    this.rect = { left, top, w: cw, h: ch };
    this.px.imageSmoothingEnabled = false;
  }
  /** Clear the UI layer and return its context, scaled so the screen is uiW x 720. */
  beginUI() {
    const c = this.ui;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.uiCanvas.width, this.uiCanvas.height);
    c.setTransform(this.uiScale, 0, 0, this.uiScale, 0, 0);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    return c;
  }
  toUI(clientX, clientY) {
    return { x: (clientX - this.rect.left) * UI_H / this.rect.h, y: (clientY - this.rect.top) * UI_H / this.rect.h };
  }
}
