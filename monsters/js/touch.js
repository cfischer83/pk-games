/* touch.js - page layout and the on-screen pad. Thumbs can slide between buttons without lifting. */
(function () {
  'use strict';
  const PK = window.PK, C = PK.C, $ = id => document.getElementById(id), body = document.body, NAMES = ['left', 'right', 'up', 'down', 'punch', 'kick', 'fire', 'start'];
  const screen = $('screen'), dpad = $('dpad'), zones = { left: $('left'), right: $('right') };
  const BUTTONS = [['fire', 0, -1, C.orange, 'FIRE'], ['punch', -1, 0, C.red, 'PUNCH'], ['kick', 1, 0, C.blue, 'KICK'], ['up', 0, 1, C.green, 'JUMP']];

  /* ---------- drawn with the game's own pixels ---------- */
  function disc(g, cx, cy, r, c) { g.fillStyle = c; for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r + r * 0.7 - y * y)); if (w > 0) g.fillRect(cx - w, cy + y, w * 2, 1); } }
  function face(c, colour, label, on) { const g = c.getContext('2d'), d = on ? 2 : 0; g.clearRect(0, 0, 48, 50); disc(g, 24, 26, 23, C.black); disc(g, 24, 23 + d, 21, colour); disc(g, 24, 24 + d, 19, C.black); disc(g, 24, 23 + d, 18, on ? colour : '#1c1c28'); PK.text(g, label, 24, 19 + d, on ? C.black : C.white, 'center'); }
  function cross(on) {
    const g = dpad.getContext('2d'), a = '#1c1c28', b = '#3a3a4c'; g.clearRect(0, 0, 72, 72);
    const plus = (o, w, c) => { g.fillStyle = c; g.fillRect(36 - w / 2, o, w, 72 - o * 2); g.fillRect(o, 36 - w / 2, 72 - o * 2, w); };
    plus(0, 28, C.black); plus(2, 24, b); plus(4, 20, a); disc(g, 36, 36, 6, b); disc(g, 36, 36, 5, C.black);
    for (const [n, x, y, s] of [['up', 32, 7, '^'], ['down', 32, 56, '_'], ['left', 7, 32, '<'], ['right', 56, 32, '>']]) PK.text(g, s, x, y, on[n] ? C.gold : C.grey);
  }
  const buttons = BUTTONS.map(([name, x, y, colour, label]) => { const c = document.createElement('canvas'); c.width = 48; c.height = 50; c.className = 'btn'; zones.right.appendChild(c); return { name, x, y, colour, label, c, on: null }; });

  /* ---------- fingers ---------- */
  const fingers = new Map(); let lit = '';
  function refresh() {
    const on = {}; for (const names of fingers.values()) for (const n of names) on[n] = true; for (const n of NAMES) PK.input.set(2, n, !!on[n]);
    for (const b of buttons) { const now = !!on[b.name]; if (b.on !== now) { b.on = now; if (PK.sheets.font.img) face(b.c, b.colour, b.label, now); } }
    const key = ['up', 'down', 'left', 'right'].filter(n => on[n]).join(); if (key !== lit) { lit = key; if (PK.sheets.font.img) cross(on); }
  }
  function steer(e) { const r = dpad.getBoundingClientRect(), R = r.width / 2, x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R, out = []; if (Math.hypot(x, y) < 0.2) return out; const a = Math.abs(x), b = Math.abs(y); if (a > b * 0.45) out.push(x < 0 ? 'left' : 'right'); if (b > a * 0.6) out.push(y < 0 ? 'up' : 'down'); return out; }
  function press(e) { let best = null, bd = 1e9; for (const b of buttons) { const r = b.c.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / r.width; if (d < bd) { bd = d; best = b; } } return best && bd < 0.95 ? [best.name] : []; }
  for (const [side, read] of [['left', steer], ['right', press]]) {
    const z = zones[side], put = e => { fingers.set(e.pointerId, read(e)); refresh(); }, lift = e => { if (fingers.delete(e.pointerId)) refresh(); };
    z.addEventListener('pointerdown', e => { e.preventDefault(); PK.audio.wake(); try { z.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ } put(e); });
    z.addEventListener('pointermove', e => { if (fingers.has(e.pointerId)) put(e); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(n, lift);
  }
  $('pause').addEventListener('pointerdown', e => { e.preventDefault(); PK.audio.wake(); PK.input.latch.start = true; });
  for (const n of ['touchend', 'pointerup']) addEventListener(n, () => PK.audio.wake(), { passive: true });      // some phones only unlock sound here
  addEventListener('contextmenu', e => { if (body.classList.contains('touch')) e.preventDefault(); });
  for (const n of ['touchstart', 'touchmove']) document.addEventListener(n, e => { if (!e.target.closest('a')) e.preventDefault(); }, { passive: false });      // no page scroll, no zoom

  /* ---------- layout ---------- */
  function touchMode(on) { if (body.classList.contains('touch') === on) return; body.classList.toggle('touch', on); layout(); }
  function layout() {
    const vw = innerWidth, vh = innerHeight, cs = getComputedStyle($('safe')), s = { t: parseFloat(cs.paddingTop) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0, r: parseFloat(cs.paddingRight) || 0 }, touch = body.classList.contains('touch'), tall = touch && vh > vw * 1.1;
    let k = tall ? Math.min(vw / 320, vh * 0.56 / 240) : Math.min(vw / 320, vh / 240);
    const dpr = window.devicePixelRatio || 1, whole = Math.floor(k * dpr) / dpr; if (whole > k * 0.84) k = whole;                            // square pixels when there is room for them
    const w = Math.round(320 * k), h = Math.round(240 * k), x = Math.round((vw - w) / 2), y = tall ? Math.round(s.t + Math.min(44, Math.max(0, (vh - h) * 0.08))) : Math.round((vh - h) / 2);
    Object.assign(screen.style, { width: w + 'px', height: h + 'px', left: x + 'px', top: y + 'px' });
    if (!touch) return;
    const top = tall ? y + h : 0, room = vh - top - s.b, gut = tall ? vw / 2 : Math.max(x, 0), R = tall ? Math.min(room * 0.62, vw * 0.4, 190) : Math.min(vh * 0.46, Math.max(gut - 10, 128), 180), cy = tall ? top + room * 0.46 : vh * 0.62, big = R / 2;
    body.classList.toggle('over', !tall && gut < R * 0.9);
    Object.assign(zones.left.style, { left: 0, top: top + 'px', width: (tall ? vw / 2 : Math.max(gut, R + 14)) + 'px', height: vh - top + 'px' });
    Object.assign(zones.right.style, { right: 0, top: top + 'px', width: (tall ? vw / 2 : Math.max(gut, R + 14)) + 'px', height: vh - top + 'px' });
    const zw = parseFloat(zones.left.style.width), lx = tall ? vw * 0.25 : Math.max(zw / 2, s.l + big + 4), rx = zw - (tall ? vw * 0.25 : Math.max(zw / 2, s.r + big + 4));
    Object.assign(dpad.style, { width: R + 'px', height: R + 'px', left: lx - big + 'px', top: cy - top - big + 'px' });
    const b = R * 0.41, off = R * 0.315; for (const q of buttons) Object.assign(q.c.style, { width: b + 'px', height: b * 50 / 48 + 'px', left: rx + q.x * off - b / 2 + 'px', top: cy - top + q.y * off - b / 2 + 'px' });
    Object.assign($('pause').style, tall ? { left: vw / 2 - 22 + 'px', right: 'auto', top: top + 8 + 'px' } : { left: 'auto', right: s.r + 8 + 'px', top: s.t + 8 + 'px' });
  }
  function dress() { for (const b of buttons) face(b.c, b.colour, b.label, false); cross({}); const g = $('pause').getContext('2d'); g.fillStyle = C.grey; g.fillRect(0, 0, 22, 14); g.fillStyle = C.black; g.fillRect(1, 1, 20, 12); g.fillStyle = C.white; g.fillRect(7, 4, 3, 6); g.fillRect(12, 4, 3, 6); }
  const wait = setInterval(() => { if (body.classList.contains('ready')) { clearInterval(wait); dress(); layout(); } }, 60);
  touchMode(!!(window.matchMedia && matchMedia('(hover: none) and (pointer: coarse)').matches));
  addEventListener('touchstart', () => touchMode(true), { passive: true });
  addEventListener('keydown', e => { if (e.isTrusted && !e.repeat && /^(Arrow|Key|Space)/.test(e.code)) touchMode(false); });
  for (const n of ['resize', 'orientationchange']) addEventListener(n, layout); if (window.visualViewport) visualViewport.addEventListener('resize', layout); layout();
})();
