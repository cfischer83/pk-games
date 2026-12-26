'use strict';
// Physics and attack windows are measured in 60 Hz ticks. Positions describe
// the feet. Widths describe each side of a hurtbox, excluding tails and wings.
const duration={punch:17,kick:24,tail:32,beam:54};
const beamWidth=age=>8*clamp((age-17)*2,0,12);
const heroHeight=p=>p.guard||p.action==='tail'?43:59;
// Health, hurtbox half-width, height, starting altitude.
const enemyStats={
  tank:[4,14,15,0],bird:[4,18,24,71],runner:[8,25,32,0],saucer:[3,9,11,89],
  turret:[14,19,64,0],interceptor:[4,21,14,94],dart:[4,18,13,18],
  cruiser:[9,19,15,52],rotor:[4,11,15,70],pod:[6,13,16,0]
};
function wreck(x,y){
  G.fx.push({kind:'wreck',x,y,age:0,life:26});
}
function dropLife(e){
  if(++G.kills%3!==0)return;
  G.drops.push({x:e.x,y:e.y-e.h/2,vy:-2.1,age:0});
}
function updateDrops(){
  const p=G.p;
  G.drops=G.drops.filter(drop=>{
    if(++drop.age>=300 || drop.x<G.camera-8)return false;
    drop.vy+=.13;
    drop.y+=drop.vy;
    if(drop.y>=FLOOR-9) {
      drop.y=FLOOR-9;
      drop.vy=drop.vy>1 ? -drop.vy*.4 : 0;
    }
    if(drop.age<12 || p.hp>=p.max || Math.abs(drop.x-p.x)>19 ||
       drop.y<p.y-heroHeight(p)-7 || drop.y>p.y+7)return true;
    const gain=Math.min(6,p.max-p.hp);
    p.hp+=gain;
    popup('LIFE +'+gain,drop.x,p.y-69,aqua);
    sound('select');
    return false;
  });
}
function burst(x,y,scale=1) {
  G.fx.push({kind:'blast',x,y,age:0,scale,life:24});
  for(let i=0;i<6;i++){
    G.fx.push({kind:'bit',x,y,vx:Math.cos(i)*1.5,vy:-1-(i*3%5)*.45,age:0,life:22,color:i%2?gold:red});
  }
}
function popup(str,x,y,color) {
  G.fx.push({kind:'text',str,x,y,color,age:0,life:49});
}
function particles(){
  for (const a of G.fx) {
    a.age++;
    if(a.kind==='bit') { a.x+=a.vx;a.y+=a.vy;a.vy+=.17 }
    if(a.kind==='text')a.y-=.41;
  }
  G.fx=G.fx.filter(a=>a.age<a.life);
}
function hurtPlayer(amount,x,guardable=true) {
  const p=G.p;
  if(p.inv || p.hp<=0)return;
  if(guardable && p.guard && (x-p.x)*p.dir>=-3) {
    p.inv=12;p.block=9;p.energy=Math.min(100,p.energy+8);
    burst(p.x+13*p.dir,p.y-29,.5);sound('guard');
    return;
  }
  p.hp-=amount;p.inv=47;p.hurt=12;p.action='';p.guard=false;
  p.knock=x<p.x?1:-1;
  G.shake=6;G.hitStop=3;
  sound('hurt');
  if(p.hp<=0)defeat();
}
function damage(e,amount,x,y) {
  const p=G.p;
  e.hp-=amount;e.hit=6;
  burst(x,y,.68);
  sound('hit');
  if(p.action!=='beam'){
    G.hitStop=2;
    p.energy=Math.min(100,p.energy+5);
  }
  if(e.hp<=0) {
    if(e===G.boss) {
      finishStage();
      return;
    }
    if(ships[e.kind] || e.kind==='tank' || e.kind==='turret')wreck(e.x,e.y-e.h*.5);
    else burst(e.x,e.y-e.h*.5,1.6);
    sound('boom');
    if(e.kind==='turret') {
      G.gun++;G.shake=10;
      const midway=G.gun%2===0 && G.gun<level().guns.length;
      const healed=Math.min(p.max-p.hp,midway?10:6);
      p.hp+=healed;
      p.energy=Math.min(100,p.energy+30);
      score(1000);
      if(midway)save('midway');
      popup(midway?'CHECKPOINT':healed?'LIFE +'+healed:'POWER UP',e.x,e.y-75,aqua);
    } else {
      dropLife(e);
      score(e.kind==='runner'||e.kind==='cruiser'?500:200);
    }
  }
}
function shoot(x,y,vx,vy,damage,r=4,color=red,type='shot',gravity=0) {
  G.shots.push({x,y,vx,vy,damage,r,color,type,gravity,age:0});
  sound('fire');
}
function advanceShots() {
  const p=G.p;
  for(const s of G.shots) {
    if(s.dead)continue;
    s.age++; s.x+=s.vx;s.y+=s.vy;s.vy+=s.gravity;
    if (s.y>=FLOOR && s.type==='meteor') {
      burst(s.x,FLOOR-4,1.3);G.shake=4;s.dead=true;sound('boom');
    }
    if (s.y>=FLOOR && s.type==='acid') {
      s.type='pool';s.y=FLOOR-2;s.r=10;s.vx=s.vy=s.gravity=0;
      s.age=0;burst(s.x,FLOOR-4,.7);
    }
    if (s.x<G.camera-32||s.x>G.camera+W+32||s.y>FLOOR+8||s.y<23||s.age>(s.type==='pool'?88:260)) s.dead=true;
    if(!s.dead&&Math.abs(p.x-s.x)<11+s.r && s.y+s.r>p.y-heroHeight(p) && s.y-s.r<p.y) {
      const low=['pool','wave'].includes(s.type);
      hurtPlayer(s.damage,s.x,!low);
      if(s.type!=='pool') s.dead=true;
      if(!p.hp)return;
    }
  }
  G.shots=G.shots.filter(s=>!s.dead);
}
function beginAction(p,kind) {
  p.action=kind;p.age=0;p.combo++;p.hits=new Set();p.queue=0;p.guard=false;
  if(kind==='beam') {p.energy-=50;sound('charge')}
  else sound('swing');
}
function strike(p) {
  const a=p.age, name=p.action;
  let top, bottom, reach, amount;
  switch(name){
    case 'punch':
      if(a<4||a>=12)return;
      top=56;bottom=27;reach=36;amount=4;
      break;
    case 'kick':
      if(a<6||a>=17)return;
      top=34;bottom=4;reach=34;amount=6;
      break;
    case 'tail':
      if(a<12||a>=21)return;
      top=38;bottom=1;reach=68;amount=7;
      break;
    case 'beam':
      if(a<18)return;
      if(a===18)sound('beam');
      if((a-18)%9===0)p.hits.clear();
      top=61;bottom=12;reach=24+beamWidth(a);amount=4;
      break;
    default:return;
  }
  if(name!=='beam'&&upgrade(3))amount++;
  function overlaps(x,y,w,h) {
    const dx=(x-p.x)*p.dir;
    if(dx+w<(name==='tail'?-12:0)||dx-w>reach)return false;
    if(name==='beam'){
      // The widening beam cannot hit a tank right under the player's chin.
      const strip=clamp(Math.floor((dx+w-24)/8),0,11);
      top=50+strip;
      bottom=44+strip-8*(strip>>1)-2*(strip%2);
    }
    return y>=p.y-top&&y-h<=p.y-bottom;
  }
  for (const s of G.shots) if(!s.dead && !['pool','wave','bolt'].includes(s.type) &&
    overlaps(s.x,s.y+s.r,s.r,2*s.r)) {
    s.dead=true;G.fx.push({kind:'flare',x:s.x,y:s.y,age:0,life:20});score(50);
  }
  for(const e of G.boss?[G.boss]:G.foes) {
    if(p.hits.has(e)||e.hp<=0||!overlaps(e.x,e.y,e.w,e.h))continue;
    p.hits.add(e);
    const x=e.x-e.w*p.dir;
    damage(e,amount,x,Math.max(e.y-e.h+2,Math.min(e.y-3,p.y-(top+bottom)/2)));
    if(e.kind && !['turret','saucer','pod'].includes(e.kind))e.x+=9*p.dir;
  }
}
function updateHero(){
  const p=G.p;
  if(p.inv)p.inv--;
  if(p.block)p.block--;
  p.energy=Math.min(100,p.energy+(p.action==='beam' ? 0 : upgrade(2) ? .32 : .2));
  if(pressed('up'))p.jump=8;
  if(p.jump)p.jump--;
  if(p.queue)p.queue--;
  const down=held('down'), dx=Number(held('right'))-Number(held('left'));
  for (const key of ['punch','kick','beam']) if(pressed(key)){
    // Record the chord when pressed, even if a previous attack is ending.
    p.next=key==='beam' && (down || pressed('down'))?'tail':key;
    p.queue=9;
  }
  if(p.action && ++p.age>=duration[p.action])p.action='';
  if(p.hurt) {
    p.hurt--;
    p.x+=p.knock*(p.hurt/8);
  } else {
    if(p.jump && p.y===FLOOR) {
      p.jump=0;p.vy=-5.35;sound('jump');
    }
    if(dx && (!p.action || p.action==='tail'))p.dir=dx;
    if(!p.action) {
      p.guard=down;
      const key=p.queue?p.next:held('punch')?'punch':held('kick')?'kick':
        down && held('beam')?'tail':'';
      if(key==='beam') {
        if(p.energy>=50)beginAction(p,key);
        else {p.queue=0;G.flash=28;sound('guard')}
      } else if(key)beginAction(p,key);
    }
    p.moving=dx!==0 && p.action!=='beam';
    if(p.moving) {
      p.x+=dx*(p.action && p.action!=='tail' ? .79 : 1.48);
      if(p.y===FLOOR)p.step++;
    } else p.step=0;
  }
  p.y=Math.min(FLOOR,p.y+p.vy);
  p.vy=p.y===FLOOR?0:p.vy+.185;
  const wall=level().guns[G.gun];
  p.x=clamp(p.x,G.camera+21,Math.min(wall===undefined?Infinity:wall-33,level().length+W-24));
  if(!G.boss)G.camera=Math.min(level().length,Math.max(G.camera,round(p.x)-95));
  strike(p);
}
// A warning fixes the hazard's position before it fires. Players can move
// clear, wait for it to pass or jump over the incoming wave.
function fieldHazards() {
  if(!G.warning && G.p.x>=level().hazards[G.hazard]){
    const x=G.p.x+[0,166,75,89,72][G.id];
    G.warning={x,left:48};
    G.hazard++;
    sound('warn');
  }
  const w=G.warning;
  if(!w || --w.left>0)return;
  if(G.id===1)shoot(w.x,FLOOR-6,-1.85,0,4,6,aqua,'wave');
  if(G.id===2)shoot(w.x,FLOOR-52,0,1,4,5,'#4cec54','acid',.12);
  if(G.id===3)shoot(w.x+27,47,-.6,2.8,5,7,red,'meteor',.035);
  if(G.id===4)for(let i=0;i<3;i++)shoot(w.x,43-i*6,0,4-i*.5,4,5,gold,'bolt');
  G.warning=null;
}
function spawnFoes() {
  while(G.spawn<G.schedule.length && G.schedule[G.spawn][0]<G.camera+W+35) {
    const [x,kind]=G.schedule[G.spawn++];
    const [hp,w,h,altitude]=enemyStats[kind];
    const max=hp+(kind==='turret'?2*G.done.length:0);
    G.foes.push({x,kind,hp:max,max,w,h,y:FLOOR-altitude,
      t:0,dir:-1,hit:0,warn:false,vy:0,diving:false,leap:false,frame:0});
  }
}
function updateFoes() {
  const p=G.p;
  spawnFoes();
  fieldHazards();
  for (const e of G.foes) {
    if(e.hp<=0 || e.x>G.camera+W+24)continue;
    if(e.hit)e.hit--;
    e.t++;
    const dx=p.x-e.x, dist=Math.abs(dx), d=dx<0?-1:1;
    const speed=1+G.done.length*.06;
    switch(e.kind) {
      case 'interceptor':
        // Descend to head height for a strafing run, then climb away.
        e.x-=1.55*speed;
        e.y+=clamp((e.x<p.x-4?FLOOR-103:FLOOR-43)-e.y,-2,1);
        e.warn=e.t>=36 && e.t<57;
        if(e.t===57 && dx<0)shoot(e.x-24,e.y-7,-2.45*speed,0,3,3);
        break;
      case 'dart':
        // Low fighters accelerate past the player in staggered groups.
        e.x-=speed*(dist<145?2.56:1.41);
        e.y=FLOOR-17+round(5*Math.sin(e.t*.09));
        break;
      case 'cruiser': {
        // Stop at firing distance, fire a pair, then fly out of the arena.
        const n=e.t;
        if(n>127 || dist>119)e.x-=(n>127?1.55:.87)*speed;
        e.y=FLOOR-46+round(7*Math.sin(n*.047));
        e.warn=n>=53&&n<76;
        if((n===76||n===100) && dx<0)shoot(e.x-19,e.y-6,-1.8*speed,n===76 ? .38 : 0,3,4,gold);
        break;
      }
      case 'rotor':
        // Spiral down to kick height, then slingshot back over the player.
        e.x-=speed*(e.t<74?1.17:1.91);
        e.y=FLOOR-64+round(48*Math.sin(e.t*.046));
        break;
      case 'pod': {
        // Sprout as the player approaches, spit seeds, then retract.
        if(dist<155)e.awake=true;
        if(!e.awake)break;
        const n=e.growth=(e.growth||0)+1;
        const phase=n%130;
        e.dir=d;
        e.frame=Math.min(5,Math.floor(Math.min(phase,130-phase)/7));
        e.h=Math.min(48,16+8*e.frame);
        e.warn=phase>=35 && phase<57;
        if(phase===57)shoot(e.x+d*6,e.y-41,d*1.48,-1.45,3,4,'#9ad628','seed',.057);
        break;
      }
      case 'tank': {
        // A cautious gunner gives ground before reloading.
        const n=e.t%128;
        e.dir=d;e.warn=n>=65&&n<85;
        if(!e.warn)e.x+=d*(dist>122 ? .46 : dist<70 ? -.29 : 0);
        if(n===85)shoot(e.x+d*15,FLOOR-12,d*1.68*speed,0,3);
        break;
      }
      case 'saucer':
        // Track from overhead, then commit to the marked drop.
        e.warn=e.t%105>80;
        if(!e.warn)e.x+=clamp(dx,-1.06,1.06);
        e.y=FLOOR-90+round(Math.sin(e.t*.061)*9);
        if(e.t%105===0)shoot(e.x,e.y,0,1.62,4,5,red,'bomb',.025);
        break;
      case 'bird':
        if(dist<124)e.diving=true;
        e.x-=speed*(e.diving?1.66:.94);
        e.y+=clamp((e.x<p.x-8?FLOOR-96:e.diving?FLOOR-31:FLOOR-69)-e.y,-1.8,1.24);
        break;
      case 'runner':
        // Stalk, flatten and jump, even if the target has moved.
        if(e.leap) {
          e.x+=e.dir*2.12*speed;
          e.y=Math.min(FLOOR,e.y+e.vy);e.vy+=.2;
          if(e.y===FLOOR){e.leap=false;e.t=0}
        } else {
          e.dir=d;
          if(dist<90 && e.t>34 && !e.warn)e.warn=27;
          if(e.warn) {
            if(--e.warn===0){e.leap=true;e.vy=-3.25;sound('jump')}
          } else if(dist>40)e.x+=d*.94;
        }
        break;
      case 'turret': {
        const n=e.t%(140-7*G.done.length);
        e.warn=n>=64&&n<91;
        if(n===91 && dist<249) {
          shoot(e.x-20,e.y-53,-1.9*speed,0,4);
          if(G.id===4)shoot(e.x-19,e.y-47,-1.8*speed,.29,3);
        }
        break;
      }
    }
    if(e.kind!=='turret' && Math.abs(p.x-e.x)<e.w+10 && e.y>p.y-heroHeight(p) && e.y-e.h<p.y){
      hurtPlayer(e.kind==='runner'?5:3,e.x,e.kind!=='tank');
      if(e.kind==='bird'||e.kind==='saucer'||ships[e.kind]){
        e.hp=0;
        if(ships[e.kind])wreck(e.x,e.y-e.h/2);
      }
      if(!p.hp)return;
    }
  }
  G.foes=G.foes.filter(e=>e.hp>0 && e.x>G.camera-70);
  if(p.x>=level().length+89)faceBoss();
}
function fightTick() {
  G.tick++;
  if(G.shake)G.shake--;
  if(G.flash)G.flash--;
  if(G.banner)G.banner--;
  particles();
  updateHero();
  if(G.mode!=='fight')return;
  if(G.boss) updateBoss(G.boss);
  else {
    updateFoes();
    if(G.mode==='fight')updateDrops();
  }
  if(G.mode==='fight')advanceShots();
}
