// Optional browser regression test. The game itself has no build step or dependencies.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright-core');

async function loadGame(page) {
  // Step the actual browser game one tick at a time without waiting for vsync.
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0 });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
  await page.waitForFunction(() => G.mode === 'title', null, {polling:50, timeout:5000});
  assert(await page.evaluate(()=>!window.gtag),'Local runs should not load GA4');
  await page.evaluate(()=>{muted=true});
}
async function verifyTouch(browser) {
  const page = await browser.newPage({hasTouch:true,isMobile:true});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await loadGame(page);
  const client=await page.context().newCDPSession(page);
  const touch=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
  await page.evaluate(()=>{
    window.nativeTouches=[];
    for(const name of ['touchstart','touchmove'])window.addEventListener(name,e=>{
      if(!e.defaultPrevented)window.nativeTouches.push(name);
    });
    newRun();G.schedule=[];
  });
  async function point(name,id) {
    const r=await page.locator('[data-key='+name+']').boundingBox();
    assert(r && r.width>0 && r.height>0,'Missing '+name+' button');
    return {x:r.x+r.width/2,y:r.y+r.height/2,id};
  }
  const portrait={width:390,height:844},landscape={width:820,height:380};
  let initial;
  for(const viewport of [portrait,landscape,portrait]){
    await page.setViewportSize(viewport);
    await page.waitForFunction(({width,height})=>{
      const r=cabinet.getBoundingClientRect();
      return r.width===width && r.height===height && visualViewport.scale===1 &&
        !activeKeys.size && !cabinet.querySelector('.active');
    },viewport,{polling:25,timeout:2000});
    if(initial)await touch('touchEnd');
    const centers={};
    for(const key of ['up','down','left','right','beam','tail','punch','kick']){
      const center=centers[key]=await point(key,0);
      await touch('touchStart',center);
      assert(await page.evaluate(k=>held(k) && activeKeys.size===1,key),'Misaligned '+key);
      await touch('touchEnd');
    }
    if(initial && viewport===portrait)assert.deepEqual(centers,initial);
    initial??=centers;
    await page.evaluate(()=>{newRun();G.schedule=[]});
    const up=await point('up',0),spin=await point('tail',1);
    await touch('touchStart',up);
    await page.evaluate(()=>{for(let i=0;i<8;i++)gameTick()});
    await touch('touchStart',up,spin);
    assert(await page.evaluate(()=>{
      for(let i=0;i<46;i++)gameTick();
      return G.p.y<FLOOR && G.p.action==='tail' && G.p.age===13 && G.p.energy===100 && !held('down');
    }),'Jump with held Spin failed');
    await touch('touchEnd');
    assert(await page.evaluate(()=>!held('tail') && !held('up')),'Touch release failed');
    // Rotate mid-press. A stale capture must not steer or attack after rotation.
    await touch('touchStart',centers.left);
    await touch('touchStart',centers.left,spin);
    await touch('touchMove',{...centers.left,x:centers.left.x-12},{...spin,x:spin.x+12});
    assert(await page.evaluate(()=>held('left') && held('tail') && visualViewport.scale===1));
  }
  await touch('touchEnd');
  assert.deepEqual(await page.evaluate(()=>window.nativeTouches),[]);
  assert(await page.evaluate(()=>['gesturestart','gesturechange','selectstart','contextmenu'].every(
    name=>!pad.dispatchEvent(new Event(name,{bubbles:true,cancelable:true})))));
  assert.deepEqual(errors,[]);
  await page.close();
}
async function verify(browser) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await loadGame(page);
  const orders=[[1,2,3],[1,3,2],[2,3,1],[2,1,3],[3,2,1],[3,1,2]];
  const results = await page.evaluate(orders => {
    window.analyticsCalls=[];
    window.gtag=(...args)=>window.analyticsCalls.push(args);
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
    for(const order of orders) {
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
        if(id===4 && !runs.length) {
          for(let j=60;j<144;j++) tick();
        } else tick('start');
      }
      expect('finale');
      const score=G.score;
      if(!runs.length){
        for(let j=0;j<finaleLength;j++)tick();
      } else {
        for(let j=0;j<60;j++)tick();
        tick('start');
      }
      expect('end');
      if(G.score!==score)throw Error('Final score changed during ending');
      if(checkpoint) throw Error('Completed game still has a checkpoint');
      runs.push({route:order.map(id=>levels[id].name).join(' / '), score:G.score});
      tick('start');
    }
    return runs;
  },orders);
  const event=(id,action)=>['event','PlayGodzilla2',{
    game_action:action, game_level:String(id+1), game_difficulty:'normal',
    game_details:'normal:level'+(id+1)+':'+action
  }];
  const calls=()=>page.evaluate(()=>window.analyticsCalls.splice(0));
  assert.deepEqual(await calls(),orders.flatMap(order=>[0,...order,4].flatMap(
    id=>[event(id,'start'),event(id,'win')])));
  await page.evaluate(()=>{
    G.done=[];
    startField(0);
    G.schedule=[];
    pause();resume();
  });
  assert.deepEqual(await calls(),[event(0,'start')]);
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
    for(let i=0;i<299;i++){
      updateDrops();
      check(G.drops[0].y===FLOOR-38,'Capsule moved away from chest height');
    }
    check(G.drops.length===1,'Pickup expired early');
    updateDrops();
    check(!G.drops.length,'Pickup did not expire');
    kill();kill();kill();
    p.x=150;p.hp-=9;
    updateDrops();
    check(p.hp===p.max-3 && !G.drops.length,'Pickup should heal once on contact');
    kill();kill();kill();
    p.action='tail';p.y=FLOOR-64;
    updateDrops();
    check(G.drops.length===1,'Collected while jumping clear of capsule');
    p.y=FLOOR-20;
    updateDrops();
    check(p.hp===p.max && !G.drops.length,'Air spin missed capsule or overfilled life');
    kill();kill();kill();
    p.y=FLOOR;
    updateDrops();
    check(p.hp===p.max && !G.drops.length && G.fx.at(-1).str==='LIFE FULL','Missed full-life pickup');
    p.y=FLOOR-42;p.hp=1;
    hurtPlayer(4,120);
    const x=p.x, tick=G.tick;
    check(G.mode==='dying' && !p.hp,'Missing defeat animation');
    for(let i=1;i<300;i++){
      tapped.add('start');
      gameTick();
      check(G.mode==='dying' && G.tick===tick && p.x===x && p.hurt===9,'Death pose changed');
      if(i===18)check(p.y===FLOOR-42 && G.fx.some(f=>f.kind==='blast'),'Missing freeze or explosions');
      if(i===150)check(p.y>FLOOR-42 && p.y<FLOOR+65,'Missing sinking animation');
    }
    gameTick();
    check(G.mode==='lost' && p.y>=FLOOR+65 && !G.fx.length,'Defeat did not finish cleanly');
    tapped.add('start');gameTick();
    check(G.mode==='fight' && G.p.hp===G.p.max,'Retry failed');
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
  assert.deepEqual(await calls(),[
    event(0,'start'),event(0,'lose'),event(0,'start'),
    ...[0,1,2,3,4].map(id=>event(id,'start')),event(4,'start')
  ]);
  assert.deepEqual(errors, []);
  assert.equal(results.length, 6);
  console.table(results);
}
(async () => {
  const browser = await chromium.launch();
  try { await verify(browser);await verifyTouch(browser) }
  finally { await browser.close() }
})().catch(error => { console.error(error); process.exitCode = 1 });
