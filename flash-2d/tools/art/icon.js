// The app icon: Flash's head from the title art, over the burning sky.   npx electron tools/canvas.mjs tools/art/icon.js
export default async ({ loadImage, save, canvas }) => {
  const S = 1024, m = 88, R = 186, c = canvas(S, S), g = c.getContext('2d'), sky = await loadImage('img/story2/ruin_sky.webp'), him = await loadImage('img/story2/flash_hero.webp');
  g.save(); g.beginPath(); g.roundRect(m, m, S - 2 * m, S - 2 * m, R); g.clip(); const h = (S - 2 * m) * 1.25, w = sky.width * h / sky.height; g.filter = 'saturate(1.25) brightness(1.35)'; g.drawImage(sky, S / 2 - w * 0.55, m - 20, w, h); g.filter = 'none';
  const glow = g.createRadialGradient(S * 0.5, S * 0.62, 20, S * 0.5, S * 0.62, 460); glow.addColorStop(0, 'rgba(255,132,30,.85)'); glow.addColorStop(1, 'rgba(255,90,10,0)'); g.fillStyle = glow; g.fillRect(0, 0, S, S);
  const k = 1.12 * (him.height / 1434) ** -1, W = him.width * k * 0.92, H = him.height * k * 0.92; g.drawImage(him, S / 2 - W * 0.265, S / 2 - H * 0.385, W, H); g.restore();
  g.lineWidth = 16; g.strokeStyle = '#0b0a16'; g.beginPath(); g.roundRect(m, m, S - 2 * m, S - 2 * m, R); g.stroke(); save(c, 'img/ui/icon.png');
};
