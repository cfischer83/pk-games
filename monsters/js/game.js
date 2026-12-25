/* game.js - screens, HUD, speech, saving and the main loop. */
(function () {
  'use strict';
  const PK = window.PK, { W, H, FLOOR, T, C, clamp, text } = PK, I = PK.input;
  const screen = document.getElementById('screen'), g = screen.getContext('2d', { alpha: false });
  const track = a => { if (window.pkAnalytics) window.pkAnalytics(a, String(run ? run.stage + 1 : 1)); };

  /* ---------- saving ---------- */
  const KEY = 'monsters-on-planet-kodiak';
  const save = { stage: 0, kind: 'brimstoke', score: 0, freed: 0, best: 0, mute: false, done: false };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* private browsing: play on without saving */ }
  save.stage = clamp(save.stage | 0, 0, PK.STAGES.length - 1); if (!PK.HERO[save.kind]) save.kind = 'brimstoke';
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* nothing to do */ } };
  function mute(on) { save.mute = on; PK.audio.mute(on); store(); if (!on) PK.sfx('pick'); }

  /* ---------- drawing helpers ---------- */
  const fill = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  function box(x, y, w, h) { fill(C.black, x, y, w, h); fill(C.white, x + 2, y + 2, w - 4, h - 4); fill(C.black, x + 4, y + 4, w - 8, h - 8); }
  function backdrop(theme, cam, floor = true) {
    const S = PK.sheets;
    for (const [n, k] of [['far-' + theme, 0.18], ['near-' + theme, 0.45]]) { const s = S[n], o = Math.floor(cam * k) % s.w; for (let x = -o; x < W; x += s.w) g.drawImage(s.img, x, 0); }
    if (floor) { fill(C.black, 0, FLOOR, W, H - FLOOR); const s = S['ground-' + theme].img, o = Math.floor(cam) % 64; for (let x = -o; x < W; x += 64) g.drawImage(s, 0, 0, 64, 32, x, FLOOR, 64, 32); }
  }
  const pad = (n, w) => String(Math.floor(n)).padStart(w, '0'), clock = s => Math.floor(s / 60) + ':' + pad(s % 60, 2);

  /* ---------- menus: arrows and buttons, or a tap straight on the line ---------- */
  let spots = [];
  class Menu {
    constructor(items) { this.items = items; this.i = 0; }
    tick() {
      const n = this.items.length, d = (I.hit.down ? 1 : 0) - (I.hit.up ? 1 : 0); if (d) { this.i = (this.i + d + n) % n; PK.sfx('move'); }
      if (I.any()) this.choose(this.i);
    }
    choose(i) { this.i = i; PK.sfx('pick'); this.items[i][1](); }
    draw(x, y, gap = 13) { this.items.forEach(([label], i) => { const s = typeof label === 'function' ? label() : label, on = i === this.i; text(g, s, x, y + i * gap, on ? C.gold : C.white, 'center'); if (on && (clockT >> 4) & 1) { text(g, '>', x - s.length * 4 - 14, y + i * gap, C.red); } spots.push([x - 90, y + i * gap - 3, x + 90, y + i * gap + 10, () => this.choose(i)]); }); }
  }

  /* ---------- speech ---------- */
  class Talk {
    constructor(who, lines, done) { Object.assign(this, { who, lines, done, i: 0, n: 0, t: 0 }); this.page(); }
    page() { this.rows = PK.wrap(this.lines[this.i], 35); this.len = this.rows.join('').length; this.n = 0; }
    tick() {
      this.t++; if (this.n < this.len) { this.n += 0.75; if (this.t % 5 === 0) PK.sfx('talk'); }
      if (I.any()) { if (this.n < this.len) this.n = this.len; else if (++this.i < this.lines.length) { this.page(); PK.sfx('move'); } else this.done(); }
    }
    draw() {
      box(8, 28, 304, 26 + 11 * Math.max(3, this.rows.length)); text(g, this.who, 18, 35, C.gold); let left = Math.floor(this.n);
      this.rows.forEach((r, i) => { if (left > 0) text(g, r.slice(0, left), 18, 48 + i * 11); left -= r.length; });
      if (this.n >= this.len && (this.t >> 4) & 1) text(g, '_', 296, 33 + 11 * Math.max(3, this.rows.length) + 5, C.red);
    }
  }

  /* ---------- the run ---------- */
  let run = null, scene = null, clockT = 0, wipe = null;
  function go(next, ...args) { if (wipe) return; wipe = { t: 0, swap: () => { scene = next(...args); I.clear(); } }; }
  /* Start this stage again from the top, with a fresh set of lives and the score you came in with. */
  const again = () => { run.lives = 3; run.score = run.base; run.freed = run.baseFreed; };
  function newRun(kind, stage, score = 0, freed = 0) { run = { kind, stage, score, freed, lives: 3, time: 0, next: 25000, from: 0, base: score, opened: new Set() }; while (run.next <= score) run.next += 25000; }

  /* ---------- title ---------- */
  function Title() {
    PK.music('title'); let t = 0;
    const items = [['NEW GAME', () => go(Select)]];
    if (save.stage > 0 || save.done) items.unshift([save.done && !save.stage ? 'PLAY AGAIN' : 'CONTINUE STAGE ' + (save.stage + 1), () => { newRun(save.kind, save.stage, save.score, save.freed); go(Card); }]);
    items.push(['HOW TO PLAY', () => go(Help)], [() => 'SOUND ' + (save.mute ? 'OFF' : 'ON'), () => mute(!save.mute)]);
    const menu = new Menu(items);
    return {
      tick() { t++; menu.tick(); },
      draw() {
        backdrop('city', t * 0.5); const step = t >> 3, bx = (t * 0.9) % 620 - 60;
        PK.sprite(g, 'chopper.fly', t >> 1, 330 - bx, 96 + Math.sin(t / 20) * 5, true); PK.sprite(g, 'gnat.lead', t >> 2, 372 - bx, 88 + Math.sin(t / 14) * 7, true);
        g.drawImage(PK.sheets.logo.img, 24, 12);
        const h = items.length * 13 + 12; box(84, 100, 152, h); menu.draw(160, 108);
        PK.sprite(g, 'brimstoke.walk', step, 70, FLOOR); PK.sprite(g, 'kodiak.walk', step + 2, 266, FLOOR);
        text(g, 'BEST ' + pad(save.best, 6), 160, 224, C.cream, 'center');
      },
    };
  }
  function Help() {
    let t = 0; const rows = [['< >', 'MOVE'], ['^', 'JUMP, HOLD TO GLIDE (DRAGON)'], ['_', 'DUCK. ^ TOO: DROP DOWN'], ['Z / J', 'PUNCH. KEEP TAPPING TO CHAIN'], ['X / K', 'KICK OR POUND: BREAKS GUARDS'], ['SPACE', 'BREATH: HALF A METER'], ['_ + BUTTON', 'LOW ATTACK OR RUSH']];
    const touch = document.body.classList.contains('touch'); if (touch) { rows[3][0] = 'PUNCH'; rows[4][0] = 'KICK'; rows[5][0] = 'BREATH'; }
    return { tick() { t++; if (I.any() || tapped) { tapped = false; PK.sfx('pick'); go(Title); } },
      draw() { fill(C.black, 0, 0, W, H); text(g, 'HOW TO PLAY', 160, 12, C.gold, 'center'); rows.forEach(([k, v], i) => { text(g, k, 84, 34 + i * 15, C.orange, 'right'); text(g, v, 92, 34 + i * 15); });
        ['PUNCH SHELLS AND BOMBS BACK AT THEM.', 'EVERY BOSS LEAVES THEMSELVES OPEN.', 'WATCH WHAT THEY ARE LIKE, NOT JUST', 'WHAT THEY DO. X2 MEANS YOU FOUND IT.'].forEach((s, i) => text(g, s, 160, 148 + i * 12, C.ice, 'center'));
        if ((t >> 4) & 1) text(g, 'BACK', 160, 220, C.gold, 'center'); } };
  }

  /* ---------- choose your monster ---------- */
  const CARDS = {
    brimstoke: { x: 82, lines: ['QUICK AND', 'HOT-HEADED'], stats: [5, 3, 3], extra: ['GLIDES', 'TAIL SPIN', 'FIRE BREATH'] },
    kodiak: { x: 238, lines: ['SLOWER BUT', 'HARD TO MOVE'], stats: [3, 5, 5], extra: ['CLAW COMBO', 'GROUND POUND', 'RUSH + ROAR'] },
  };
  /* From the title it starts a new game. Mid-game (swap) it keeps your stage and score. */
  function Select(swap) {
    PK.music('title'); let t = 0, pick = swap ? run.kind : save.kind, chosen = 0;
    const choose = k => { if (chosen) return; pick = k; chosen = 1; PK.sfx(k === 'kodiak' ? 'roar' : 'breath'); };
    return {
      tick() { t++; if (chosen) { if (++chosen === 60) { save.kind = pick; if (swap) { run.kind = pick; again(); } else newRun(pick, 0); store(); track('start-' + pick); go(Card); } return; } if (I.hit.left || I.hit.right) { pick = pick === 'kodiak' ? 'brimstoke' : 'kodiak'; PK.sfx('move'); } if (I.any()) choose(pick); },
      draw() {
        fill(C.navy, 0, 0, W, H); for (let y = 0; y < H; y += 4) fill(C.black, 0, y, W, 1); text(g, 'CHOOSE YOUR MONSTER', 160, 9, C.gold, 'center');
        for (const k in CARDS) {
          const c = CARDS[k], h = PK.HERO[k], on = k === pick, x = c.x - 72; fill(on ? (t & 8 ? C.gold : C.orange) : C.dim, x - 2, 23, 148, 210); fill(C.black, x, 25, 144, 206); fill(on ? C.blue : C.navy, x + 4, 29, 136, 76); fill(on ? C.green : C.dim, x + 4, 97, 136, 8);
          g.save(); g.beginPath(); g.rect(x + 4, 29, 136, 76); g.clip(); PK.sprite(g, h.set + (chosen && on ? (k === 'kodiak' ? '.roar' : '.breath') : on ? '.walk' : '.idle'), chosen && on ? 1 + (chosen >> 3 & 1) : on ? t >> 3 : t >> 5, c.x, 99); if (chosen > 8 && on && k === 'brimstoke') PK.sprite(g, 'flame', 1 + (chosen >> 2) % 3, c.x + 37, 52); g.restore();
          text(g, h.name, c.x, 111, on ? C.gold : C.grey, 'center'); c.lines.forEach((s, i) => text(g, s, c.x, 124 + i * 10, on ? C.white : C.grey, 'center'));
          ['SPEED', 'POWER', 'TOUGH'].forEach((s, i) => { text(g, s, x + 12, 150 + i * 11, on ? C.ice : C.dim); for (let p = 0; p < 5; p++) fill(p < c.stats[i] ? (on ? C.red : C.grey) : C.dim, x + 62 + p * 14, 151 + i * 11, 11, 6); });
          c.extra.forEach((s, i) => text(g, s, c.x, 190 + i * 12, on ? C.cream : C.dim, 'center')); if (!chosen) spots.push([x, 25, x + 144, 231, () => (pick === k ? choose(k) : (pick = k, PK.sfx('move')))]);
        }
      },
    };
  }

  /* ---------- stage card ---------- */
  function Card() {
    PK.music('card'); const s = PK.STAGES[run.stage], rows = PK.wrap(s.card, 33); let t = 0; run.from = 0; run.opened = new Set(); run.base = run.score; run.baseFreed = run.freed; run.t0 = run.time;
    const on = () => go(Play); PK.warm([PK.HERO[run.kind].set, 'fleet', 'fx', s.boss, s.mid && s.mid[1]]);
    return {
      tick() { t++; if (t > 20 && (I.any() || tapped)) { tapped = false; PK.sfx('pick'); on(); } else if (t === 420) on(); },
      draw() {
        backdrop(s.theme, 200 + t * 0.4, false); fill(C.black, 0, 0, W, 22); fill(C.black, 0, 136, W, 104); for (let y = 128; y < 136; y += 2) fill(C.black, 0, y, W, 1);
        const n = PK.STAGES.length, x = i => 50 + i * 44; fill(C.dim, x(0), 11, x(n - 1) - x(0), 2); for (let i = 0; i < n; i++) { if (i < run.stage) text(g, '~', x(i) - 4, 8, C.red); else if (i === run.stage) PK.sprite(g, PK.HERO[run.kind].icon, 0, x(i), 12 - (t >> 3 & 1)); else PK.sprite(g, 'icon.boss', 0, x(i), 12); }
        text(g, 'STAGE ' + (run.stage + 1), 160, 144, C.orange, 'center'); text(g, s.name, 160, 157, C.gold, 'center'); let left = t; rows.forEach((r, i) => { if (left > 0) text(g, r.slice(0, left), 160 - r.length * 4, 178 + i * 12); left -= r.length; });
        if (t > 60 && (t >> 4) & 1) text(g, 'READY?', 160, 224, C.red, 'center');
      },
    };
  }

  /* ---------- playing ---------- */
  function Play() {
    const s = PK.STAGES[run.stage], w = new PK.World(s, run.kind, run.from, run.opened), hero = w.hero;
    let mode = 'play', t = 0, talk = null, wait = 0, got = 0, shown = 0; PK.music(s.song);
    const speak = (who, lines, then) => { mode = 'talk'; talk = new Talk(who, lines, () => { talk = null; mode = 'play'; then(); }); };
    const last = run.stage === PK.STAGES.length - 1;
    const pause = new Menu([['RESUME', () => { mode = 'play'; I.clear(); }], [() => 'SOUND ' + (save.mute ? 'OFF' : 'ON'), () => mute(!save.mute)], ['RESTART STAGE', () => { again(); go(Card); }], ['CHANGE MONSTER', () => go(Select, true)], ['QUIT TO TITLE', () => go(Title)]]);
    /* let somebody walk in, stop, and say their piece */
    let cue = null; const hold = (ready, then) => { cue = { ready, then, t: 0 }; };
    function events() {
      for (const e of w.events.splice(0)) {
        if (e === 'check') { run.from = w.check; w.notice('CHECKPOINT'); }
        if (e === 'boss') { run.from = Math.max(run.from, w.check); const b = w.boss, final = w.lock[0] === w.arena; PK.music(null); hold(() => hero.ground && Math.abs(w.cam - w.lock[0]) < 1, () => speak(b.name, final ? s.hello : s.greet[s.mid[1]], () => { b.begin(); PK.music(last ? 'final' : 'boss'); })); }
        if (e === 'mid') { run.from = Math.max(run.from, w.check); PK.music(s.song); w.notice('THE SISTERS ARE FREE!'); }
        if (e === 'won') { PK.music(null); const b = w.boss; hold(() => hero.ground && cue.t > 170, () => { hero.state = 'win'; hero.snare = 0; PK.music('clear'); const rude = b.honour === false && s.rude; hold(() => cue.t > 130, () => speak(b.name, rude || s.bye, () => { bank(); go(Clear, w); })); }); }
      }
    }
    function bank() { run.score += w.score - got; got = w.score; if (run.score >= run.next) { run.next += 25000; run.lives++; PK.sfx('free'); w.notice('EXTRA LIFE!'); } }
    function lose() { run.lives--; bank(); track('nap'); if (run.lives > 0) go(Play); else go(Over); }
    return {
      world: w, get paused() { return mode === 'pause'; }, get busy() { return mode !== 'play' || !!cue; },
      tap(y) { if (mode === 'talk') I.latch.punch = true; else if (y < PK.HUD) this.pause(); },
      pause() { if (mode === 'play' && !cue) { mode = 'pause'; pause.i = 0; PK.sfx('pause'); } },
      tick() {
        t++; if (mode === 'pause') { if (I.hit.start) { mode = 'play'; PK.sfx('pause'); I.clear(); } else pause.tick(); return; }
        if (mode === 'talk') { talk.tick(); for (const f of w.foes) if (f.big) f.tick(); hero.ward = true; w.t++; if (hero.state === 'free') { hero.pose = 'idle'; hero.frame = t >> 4 & 1; } else if (hero.state === 'win') hero.frame = t >> 4 & 1; return; }
        if (I.hit.start && !cue && hero.state !== 'asleep') { this.pause(); return; }
        if (cue) for (const n in I.down) I.down[n] = I.hit[n] = false;
        hero.ward = !!cue; run.time += 1 / 60; w.update(); bank(); events();
        if (cue) { cue.t++; if (cue.ready() || cue.t > 420) { const c = cue; cue = null; c.then(); } }
        if (w.over && !wipe) lose();
      },
      draw() {
        w.draw(g); if (debug) boxes(w); hud(w, shown = PK.near(shown || run.score, run.score, 97), last);
        if (w.note) { const y = 74, n = w.note.text.length * 8; fill(C.black, 160 - n / 2 - 6, y - 4, n + 12, 16); text(g, w.note.text, 160, y, w.note.t & 8 ? C.gold : C.white, 'center'); }
        if (t < 110 && mode === 'play' && !cue) { const n = s.name.length * 8; fill(C.black, 160 - n / 2 - 10, 62, n + 20, 32); text(g, 'STAGE ' + (run.stage + 1), 160, 67, C.gold, 'center'); text(g, s.name, 160, 81, C.white, 'center'); }
        if (talk) talk.draw(); if (mode === 'pause') { box(78, 78, 164, 97); text(g, 'PAUSED', 160, 87, C.orange, 'center'); pause.draw(160, 104); }
      },
    };
  }
  function hud(w, score) {
    const h = w.hero, b = w.boss || w.mini; fill(C.black, 0, 0, W, PK.HUD);
    PK.sprite(g, h.k.icon, 0, 11, 12); for (let i = 0; i < h.max; i++) fill(i < h.hp ? (h.hp <= h.max * 0.27 ? (w.t & 8 ? C.red : C.orange) : C.red) : C.dim, 22 + i * 4, 3, 3, 8);
    const half = h.heat >= 50; fill(C.dim, 22, 14, 87, 6); fill(half ? (h.heat >= 100 && w.t & 16 ? C.gold : C.orange) : C.grey, 22, 14, Math.round(87 * h.heat / 100), 6); fill(C.black, 65, 14, 1, 6);
    text(g, pad(score, 6), 116, 3); text(g, '~', 116, 14, C.red); text(g, run.lives, 126, 14); text(g, '*' + w.freed + '/' + w.cages, 141, 14, C.pink);
    if (b && b.st !== 'nap') { const k = clamp(b.hp / b.max, 0, 1), n = 120; text(g, b.name, 316, 3, C.gold, 'right'); fill(C.white, 194, 13, n + 2, 8); fill(C.black, 195, 14, n, 6); fill(b.flash > 3 ? C.white : k < 0.34 ? C.orange : C.green, 195 + Math.round(n * (1 - k)), 14, Math.round(n * k), 6); }
    else { text(g, 'STAGE ' + (run.stage + 1), 316, 3, C.gold, 'right'); const k = clamp(h.x / w.width, 0, 1); fill(C.dim, 236, 16, 80, 2); for (const t of w.totems) fill(t.lit ? C.gold : C.grey, 236 + Math.round(80 * t.x / w.width), 14, 2, 6); fill(C.red, 235 + Math.round(78 * k), 14, 3, 6); }
  }
  let debug = false;
  function boxes(w) { g.save(); g.translate(-Math.round(w.cam), 0); const o = (b, c) => { g.strokeStyle = c; g.strokeRect(Math.round(b[0]) + 0.5, Math.round(b[1]) + 0.5, Math.round(b[2] - b[0]) - 1, Math.round(b[3] - b[1]) - 1); }; o(w.hero.box(), '#0f0'); const m = w.hero.move; if (m && m.beats[w.hero.beat] && m.beats[w.hero.beat][3]) o(w.hero.reach(m.beats[w.hero.beat][3]), '#ff0'); for (const f of w.foes) { for (const b of f.boxes()) o(b, f.ghost ? '#888' : '#f0f'); if (f.touch) o(f.bite ? f.bite() : f.box(), '#f00'); } for (const s of w.shots) o(s.box(), '#fff'); g.restore(); }

  /* ---------- between stages ---------- */
  function Clear(w) {
    const s = PK.STAGES[run.stage], freed = w.freed, quiet = s.put.some(p => p[1] === 'waldrok') && !w.woke, secs = Math.round(run.time - (run.t0 || 0));
    const rows = [['TIME', clock(secs)], ['CRITTERS FREED', freed + '/' + w.cages], ['CRITTER BONUS', freed * 1500], ['STILL STANDING', w.hero.hp * 100]]; if (quiet) rows.push(['LET WALDROK SLEEP', 5000]);
    const bonus = freed * 1500 + w.hero.hp * 100 + (quiet ? 5000 : 0); let t = 0, left = bonus; run.freed += freed; const final = run.stage === PK.STAGES.length - 1; track('clear');
    const next = () => { run.score += left; left = 0; save.best = Math.max(save.best, run.score); if (final) { save.stage = 0; save.done = true; save.score = save.freed = 0; store(); go(Ending); return; } run.stage++; save.stage = run.stage; save.kind = run.kind; save.score = run.score; save.freed = run.freed; store(); go(Card); };
    const set = { ink: 'ink.free', mudge: 'mudge.free', clack: 'clack.free', brambull: 'brambull.free', strixa: 'strixa.free', warden: 'warden.dead' }[s.boss];
    return {
      tick() { t++; if (t > 70 && left > 0) { const n = Math.min(left, 137); left -= n; run.score += n; if (t % 4 === 0) PK.sfx('count'); } if (t > 30 && (I.any() || tapped)) { tapped = false; if (left > 0) { run.score += left; left = 0; t = Math.max(t, 80); } else next(); } },
      draw() {
        backdrop(s.theme, 300 + t * 0.2); fill(C.black, 0, 0, W, 44); for (let y = 44; y < 50; y += 2) fill(C.black, 0, y, W, 1); text(g, final ? 'THE WARDEN IS SCRAP!' : w.boss.name + ' IS FREE!', 160, 6, t & 8 ? C.gold : C.white, 'center'); text(g, s.name + ' CLEAR', 160, 19, C.orange, 'center'); text(g, 'SCORE ' + pad(run.score, 6), 160, 32, C.white, 'center');
        box(8, 54, 202, 14 + rows.length * 12); rows.forEach(([k, v], i) => { if (t > 12 + i * 12) { text(g, k, 18, 62 + i * 12, C.ice); text(g, v, 200, 62 + i * 12, C.white, 'right'); } });
        PK.sprite(g, PK.HERO[run.kind].set + '.win', t >> 4 & 1, 92, FLOOR); PK.sprite(g, set, final ? 0 : t >> 5 & 1, 268, FLOOR, true);
        if (t > 90 && left === 0 && (t >> 4) & 1) text(g, 'ONWARD >', 160, 226, C.gold, 'center');
      },
    };
  }
  function Over() {
    PK.music('over'); let t = 0; const h = PK.HERO[run.kind]; save.best = Math.max(save.best, run.score); store();
    const menu = new Menu([['TRY AGAIN', () => { again(); go(Card); }], ['CHANGE MONSTER', () => go(Select, true)], ['QUIT TO TITLE', () => go(Title)]]);
    return { tick() { t++; if (t > 30) menu.tick(); }, draw() { fill(C.black, 0, 0, W, H); for (let i = 0; i < 40; i++) fill(i % 5 ? C.dim : C.white, (i * 83 + 17) % W, (i * 47 + 9) % 130, 1, 1); PK.sprite(g, h.set + '.sleep', t >> 5 & 1, 160, 128); PK.sprite(g, 'mood.zzz', t >> 5 & 1, 196, 84 - (t >> 3) % 10); text(g, h.name + ' IS SLEEPING IT OFF', 160, 144, C.ice, 'center'); text(g, 'SCORE ' + pad(run.score, 6), 160, 160, C.white, 'center'); if (t > 30) menu.draw(160, 180, 15); } };
  }
  function Ending() {
    PK.music('ending'); let t = 0; track('finished'); const parade = [['brimstoke.walk', 3], ['kodiak.walk', 3], ['ink.stroll', 4], ['mudge.stroll', 4], ['clack.stroll', 3], ['niptuck.stroll', 2], ['niptuck.stroll', 2], ['brambull.stroll', 4], ['strixa.stroll', 3], ['waldrok.stroll', 4], ['fuzzy.pink', 3], ['fuzzy.teal', 3], ['fuzzy.gold', 3]], gap = 130, start = W + 80, len = gap * parade.length + start + 120;
    const lines = [...PK.ENDING, '', 'FINAL SCORE ' + pad(run.score, 6), 'CRITTERS FREED ' + run.freed + ' OF ' + PK.STAGES.length * 2, 'TIME ' + clock(Math.round(run.time)), '', 'THANK YOU FOR PLAYING'];
    return {
      tick() { t++; if (t > 240 && (I.any() || tapped)) { tapped = false; go(Title); } },
      draw() {
        backdrop('harbor', t * 0.6); parade.forEach(([a, r], i) => { const x = start + i * gap - (t * 0.8) % len; if (x > -110 && x < W + 110) PK.sprite(g, a, t >> r, x, a === 'strixa.stroll' ? FLOOR - 40 + Math.sin(t / 16) * 6 : FLOOR, true); });
        const k = Math.floor(t / 230) % lines.length, s = lines[k] || 'MONSTERS ON PLANET KODIAK', rows = PK.wrap(s, 34); box(12, 12, 296, 22 + rows.length * 12); rows.forEach((r, i) => text(g, r, 160, 20 + i * 12, C.white, 'center')); if (t > 700 && (t >> 5) & 1) text(g, 'THE END', 160, 226, C.gold, 'center');
      },
    };
  }

  /* ---------- keyboard, pad and pointer ---------- */
  const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', KeyZ: 'punch', KeyJ: 'punch', KeyX: 'kick', KeyK: 'kick', Space: 'fire', KeyL: 'fire', KeyC: 'fire', Enter: 'start', KeyP: 'start', Escape: 'start' };
  addEventListener('keydown', e => { PK.audio.wake(); if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.code === 'Backquote' && !e.repeat) debug = !debug; if (e.code === 'KeyM' && !e.repeat) mute(!save.mute); const n = KEYS[e.code]; if (!n) return; e.preventDefault(); if (!e.repeat) I.set(1, e.code === 'Enter' && scene && scene.paused ? 'punch' : n, true); });      // Enter picks the line in the pause menu; Escape and P go straight back
  addEventListener('keyup', e => { const n = KEYS[e.code]; if (n) I.set(1, n, false); if (e.code === 'Enter') I.set(1, 'punch', false); });
  let tapped = false;
  screen.addEventListener('pointerup', e => { PK.audio.wake(); const r = screen.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H, hit = spots.find(s => x >= s[0] && x <= s[2] && y >= s[1] && y <= s[3]); if (hit) hit[4](); else if (scene && scene.tap) scene.tap(y); else tapped = true; });
  const PADMAP = [[0, 'up'], [1, 'fire'], [2, 'punch'], [3, 'kick'], [5, 'fire'], [9, 'start'], [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']];
  /* The bottom button jumps in a fight and says yes in menus and speech. Held over from one to the other, it does nothing until let go. */
  let said = false;
  function pads() {
    const p = navigator.getGamepads && [...navigator.getGamepads()].find(Boolean); if (!p) return; const on = {}, [x, y] = p.axes, yes = !!(p.buttons[0] && p.buttons[0].pressed), menu = !scene || !scene.world || scene.busy;
    for (const [i, n] of PADMAP) if (i && p.buttons[i] && p.buttons[i].pressed) on[n] = true;
    if (!yes) said = false; else if (menu) { said = true; on.punch = true; } else if (!said) on.up = true;
    if (menu && y < -0.55) on.up = true;
    if (x < -0.45) on.left = true; if (x > 0.45) on.right = true; if (y > 0.55) on.down = true; for (const n of ['left', 'right', 'up', 'down', 'punch', 'kick', 'fire', 'start']) I.set(4, n, !!on[n]);
  }
  const nap = () => { I.clear(); if (scene && scene.pause) scene.pause(); };
  addEventListener('blur', nap); document.addEventListener('visibilitychange', () => { if (document.hidden) nap(); PK.audio.sleep(document.hidden); });

  /* ---------- main loop: always 60 steps a second, whatever the display does ---------- */
  function step() { clockT++; pads(); I.step(); if (wipe) { if (++wipe.t === 16) { spots = []; wipe.swap(); tapped = false; } if (wipe.t >= 32) wipe = null; else if (wipe.t < 16) return; } if (scene) scene.tick(); }
  function paint() { spots = []; if (scene) scene.draw(); if (wipe) { const k = wipe.t < 16 ? wipe.t / 16 : (32 - wipe.t) / 16; g.fillStyle = C.black; for (let i = 0; i < 20; i++) { const h = Math.round(H * clamp(k * 1.6 - (i % 2 ? 0.6 : 0), 0, 1) / 8) * 8; g.fillRect(i * 16, i % 2 ? H - h : 0, 16, h); } } }
  let then = 0, owed = 0;
  function frame(now) { requestAnimationFrame(frame); let dt = now - then; then = now; if (dt > 250) dt = PK.TICK; if (Math.abs(dt - PK.TICK) < 2) dt = PK.TICK; owed += dt; let n = 0; while (owed >= PK.TICK - 0.01 && n < 5) { step(); owed -= PK.TICK; n++; } if (n === 5) owed = 0; if (n) paint(); }

  PK.game = { step, paint, save, get scene() { return scene; }, get run() { return run; } };
  PK.audio.mute(save.mute);
  fill(C.black, 0, 0, W, H);
  PK.load('sprites/', k => { fill(C.dim, 100, 116, 120, 8); fill(C.red, 100, 116, Math.round(120 * k), 8); }).then(() => {
    const q = new URLSearchParams(location.search), n = parseInt(q.get('stage'), 10);                // ?stage=3&hero=kodiak jumps straight in, handy for testing
    if (n >= 1 && n <= PK.STAGES.length) { newRun(PK.HERO[q.get('hero')] ? q.get('hero') : save.kind, n - 1); scene = Card(); } else scene = Title();
    document.body.classList.add('ready'); requestAnimationFrame(t => { then = t; frame(t); });
  }).catch(e => { document.getElementById('note').textContent = e.message + '. Please reload the page.'; });
})();
