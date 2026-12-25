'use strict';
// Physics and attack windows are measured in 60 Hz ticks. Positions describe
// the feet. Widths describe each side of a hurtbox, excluding tails and wings.
const duration={punch:17,kick:24,tail:32,beam:54};
const beamWidth=age=>8*clamp((age-17)*2,0,12);
const heroHeight=p=>p.guard||p.action==='tail'?43:59;
const enemyStats={tank:[4,14,15],bird:[4,18,24],runner:[8,25,32],saucer:[3,9,11],turret:[14,19,64]};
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
    burst(e.x,e.y-e.h*.5,1.6);
    sound('boom');
    if(e.kind==='turret') {
      G.gun++;G.shake=10;
      const midway=G.gun===2 && level().guns.length>2;
      const healed=Math.min(p.max-p.hp,midway?10:6);
      p.hp+=healed;
      p.energy=Math.min(100,p.energy+30);
      score(1000);
      if(midway)save('midway');
      popup(midway?'CHECKPOINT':healed?'LIFE +'+healed:'POWER UP',e.x,e.y-75,aqua);
    } else score(e.kind==='runner'?500:200);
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
    s.dead=true;burst(s.x,s.y,.6);score(50);
  }
  for(const e of G.boss?[G.boss]:G.foes) {
    if(p.hits.has(e)||e.hp<=0||!overlaps(e.x,e.y,e.w,e.h))continue;
    p.hits.add(e);
    const x=e.x-e.w*p.dir;
    damage(e,amount,x,Math.max(e.y-e.h+2,Math.min(e.y-3,p.y-(top+bottom)/2)));
    if(e.kind && e.kind!=='turret' && e.kind!=='saucer')e.x+=9*p.dir;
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
    p.next=key;p.queue=9;
  }
  if(p.action && ++p.age>=duration[p.action])p.action='';
  if(p.hurt) {
    p.hurt--;
    p.x+=p.knock*(p.hurt/8);
  } else {
    if(!p.action) {
      if(dx)p.dir=dx;
      if(p.jump && p.y===FLOOR) {
        p.jump=0;p.vy=-5.35;sound('jump');
      }
      p.guard=down && p.y===FLOOR && !p.vy;
      const key=p.queue?p.next:held('punch')?'punch':held('kick')?'kick':'';
      if(key==='beam') {
        if(p.energy>=50)beginAction(p,key);
        else {p.queue=0;G.flash=28;sound('guard')}
      } else if(key) beginAction(p,p.guard && key==='kick'?'tail':key);
    }
    p.moving=dx!==0&&!p.guard&&!['beam','tail'].includes(p.action);
    if(p.moving) {
      p.x+=dx*(p.action ? .79 : 1.48);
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
    const [hp,w,h]=enemyStats[kind];
    const max=hp+(kind==='turret'?2*G.done.length:0);
    G.foes.push({x,kind,hp:max,max,w,h,y:FLOOR-(kind==='saucer'?89:kind==='bird'?71:0),
      t:0,dir:-1,hit:0,warn:false,vy:0,diving:false,leap:false});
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
      if(e.kind==='bird'||e.kind==='saucer')e.hp=0;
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
  else updateFoes();
  if(G.mode==='fight')advanceShots();
}
