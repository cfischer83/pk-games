// Optional browser regression test. The game itself has no build step or dependencies.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright-core');

async function verify(browser) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  // Step the actual browser game one tick at a time without waiting for vsync.
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0 });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
  await page.waitForFunction(() => G.mode === 'title', null, {polling:50, timeout:5000});
  const results = await page.evaluate(() => {
    muted = true;
    const runs = [];
    function tick(...keys) {
      for (const key of keys) if (!held(key)) tapped.add(key);
      activeKeys.set(0,keys);
      gameTick();
      if (G.age%97 === 0) draw();
    }
    function expect(mode) {
      if (G.mode !== mode) throw Error('Expected '+mode+', got '+G.mode+' in '+level().name);
    }
    function play(n) {
      const p=G.p, b=G.boss, keys=[];
      if (!b) {
        keys.push('right');
        const e=G.foes.find(e=>e.x>p.x-3 && e.x-p.x<66);
        if(level().guns[G.gun]-p.x<120 && p.energy>=50 && !p.action) keys.push('beam');
        if(e) keys.push(e.kind==='bird'?'punch':'kick');
        if(!p.action && G.shots.some(s=>s.y>180 && s.x-p.x>18 && s.x-p.x<43)) keys.push('up');
      } else {
        const dx=b.x-p.x, d=Math.abs(dx);
        if(d>38 || p.dir*dx<0) keys.push(dx>0?'right':'left');
        if(d<119 && p.energy>=50 && !p.action && p.dir*dx>0 && n%3===0) keys.push('beam');
        if(d<56) keys.push('punch');
      }
      tick(...keys);
    }
    for(const order of [[1,2,3],[1,3,2],[2,3,1],[2,1,3],[3,2,1],[3,1,2]]) {
      expect('title');
      tick('start');
      for (const id of [0,...order,4]) {
        if (id!==0) {
          expect('map');
          if(!G.routes.includes(id))throw Error('Missing route '+id);
          for(let i=0; i<G.routes.length && G.routes[G.choice]!==id; i++){tick('down');tick()}
          tick('start');
        }
        expect('fight');
        let lastGun=0;
        for(let n=0; n<9000 && G.mode!=='clear' && G.mode!=='lost'; n++) {
          if(G.mode==='intro')tick('start');
          else play(n);
          if(G.gun!==lastGun && G.gun%2===0 && G.gun<level().guns.length &&
             (checkpoint.where!=='midway' || checkpoint.gun!==G.gun))throw Error('Missed checkpoint');
          lastGun=G.gun;
        }
        expect('clear');
        if(G.id!==id || G.p.hp<=0 || G.gun!==level().guns.length || G.boss.hp>0)
          throw Error('Invalid clear in '+level().name);
        for(let j=0;j<60;j++) tick();
        tick('start');
      }
      expect('end');
      if(checkpoint) throw Error('Completed game still has a checkpoint');
      runs.push({route:order.map(id=>levels[id].name).join(' / '), score:G.score});
      tick('start');
    }
    return runs;
  });
  await page.evaluate(()=>{
    G.done=[];
    startField(0);
    G.schedule=[];
  });
  const step = n=>page.evaluate(n=>{ for(let i=0;i<n;i++)gameTick();draw() },n);
  const key = page.keyboard;
  await key.press('ArrowUp');
  await step(8);
  await key.down('ArrowDown');
  await key.down('Space');
  await step(14);
  assert(await page.evaluate(()=>G.p.y<FLOOR && G.p.action==='tail' && G.p.energy===100));
  await step(32);
  assert(await page.evaluate(()=>G.p.action==='tail' && G.p.age===13));
  await key.up('Space');
  await key.up('ArrowDown');
  await step(24);
  for(const [code,action] of [['j','punch'],['k','kick'],['l','beam']]){
    await key.press(code);
    await step(1);
    assert.equal(await page.evaluate(()=>G.p.action),action);
    await step(60);
  }
  await key.down('c');
  await key.press('l');
  await step(2);
  assert.equal(await page.evaluate(()=>G.p.action),'tail');
  await key.up('c');
  await page.evaluate(()=>{
    function check(ok,message){if(!ok)throw Error(message)}
    startField(0);
    const p=G.p;
    function kill(){
      damage({kind:'dart',x:150,y:165,h:13,hp:4},6,150,165);
    }
    kill();kill();
    check(!G.drops.length,'Life dropped too soon');
    kill();
    check(G.drops.length===1,'Missing life pickup');
    for(let i=0;i<299;i++)updateDrops();
    check(G.drops.length===1,'Pickup expired early');
    updateDrops();
    check(!G.drops.length,'Pickup did not expire');
    kill();kill();kill();
    p.x=150;p.hp-=9;
    for(let i=0;i<60;i++)updateDrops();
    check(p.hp===p.max-3 && !G.drops.length,'Pickup should heal once on contact');
    for(let id=0;id<levels.length;id++){
      startField(id,true);
      const boss=G.boss;
      check(boss.x-G.camera-bossFrames[id][bossPose(boss)][4]>=W,'Boss started on screen');
      for(let i=0;i<120;i++){
        const prev=boss.x;
        gameTick();
        check(prev>=boss.x && prev-boss.x<3,'Boss skipped its entrance');
      }
      check(G.mode==='fight' && boss.x===G.camera+244 && G.p.hp===G.p.max,'Bad arena start');
    }
    G.gun=4;
    save('midway');
    restore();
    check(G.gun===4 && G.p.x===level().guns[3],'Fourth gun checkpoint was lost');
  });
  assert.deepEqual(errors, []);
  assert.equal(results.length, 6);
  console.table(results);
}
(async () => {
  const browser = await chromium.launch();
  try { await verify(browser) }
  finally { await browser.close() }
})().catch(error => { console.error(error); process.exitCode = 1 });
