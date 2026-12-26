'use strict';
const menu=document.querySelector('#menu');
const cabinet=document.querySelector('#console');
const statusText=document.querySelector('#status');
const nodes=[[31,83],[119,48],[151,83],[119,118],[281,83]];
let choices=[], extras=[], clockTick=0;
const title=()=>mode('title');
const resume=()=>mode('fight');
function pause(){
  if(G.mode==='pause')resume();
  else if(G.mode==='fight')mode('pause');
}
function choose(id){
  if(!choices[id])return;
  sound('select');
  choices[id].run();
}
function updateMenu() {
  const isTouch=cabinet.classList.contains('touch');
  const battle=G.mode==='fight';
  document.querySelector('#start').textContent=battle?'Pause':'Start';
  document.querySelector('#select').textContent=battle?(muted?'Unmute':'Mute'):'Select';
  cabinet.classList.toggle('playing',['fight','intro','pause','dying','lost','clear'].includes(G.mode));
  menu.replaceChildren();choices=[];extras=[];
  function control(label,x,y,w,h,fn,index) {
    const el=document.createElement(label==='Games home'?'a':'button');
    if(el.tagName==='A')el.href='../index.html';
    el.setAttribute('aria-label',label);
    Object.assign(el.style,{left:x/W*100+'%',top:y/H*100+'%',width:w/W*100+'%',height:h/H*100+'%'});
    el.addEventListener('pointermove',e=>{if(e.pointerType==='mouse' && index!==undefined)G.choice=index});
    el.addEventListener('focus',()=>{if(index!==undefined)G.choice=index});
    el.addEventListener('click',()=>{ unlockSound();fn() });
    menu.append(el);
  }
  function item(label,y,run,x=117,h=18,width=132) {
    const n=choices.length;
    choices.push({label,x,y,run});
    control(label,x-20,y+4-h/2,width,h,()=>choose(n),n);
  }
  function icon(kind,x,y,label,fn,w=25,h=23) {
    extras.push({kind,x,y});
    control(label,x-w/2,y-h/2,w,h,fn);
  }
  function soundButton(){
    icon('sound',303,225,muted?'Sound on':'Sound off',toggleSound,32,30);
  }
  switch(G.mode) {
    case 'title': {
      const gap=isTouch?21:17;
      const start=checkpoint?174:183;
      if(checkpoint)item('CONTINUE',start,restore,116,gap);
      item(checkpoint?'NEW GAME':'START GAME',checkpoint?start+gap:start,()=>checkpoint?mode('confirm'):newRun(),116,gap);
      item('HOW TO PLAY',checkpoint?start+gap*2:start+gap,()=>mode('help'),116,gap);
      icon('home',17,225,'Games home',()=>{},32,30);
      soundButton();
      break;
    }
    case 'confirm':
      item('GO BACK',135,title,119,25);
      item('NEW GAME',160,newRun,119,25);
      break;
    case 'help':
      item('BACK',211,title,145,30,80);
      soundButton();
      break;
    case 'map':
      for (let i=0;i<G.routes.length;i++){
        const id=G.routes[i], y=G.routes.length===1?170:146+27*i;
        const [x,v]=nodes[id];
        control('Travel to '+levels[id].name,x-17,v-17,34,34,()=>choose(i),i);
        item(levels[id].name,y,()=>startField(id),63,27,254);
      }
      break;
    case 'intro':
      control('Fight',0,0,W,H,()=>G.fastIntro=true);break;
    case 'fight':
      icon('pause',305,16,'Pause game',pause,30,32);break;
    case 'pause':
      item('RESUME',111,resume,114,25);
      item('RETRY',136,restore,114,25);
      item('TITLE SCREEN',161,title,114,25);
      soundButton();break;
    case 'lost':
      item('RETRY',135,restore,114,25);
      item('TITLE SCREEN',160,title,114,25);
      break;
    case 'clear':
      item(G.id===4?'ENDING':'STAR MAP',168,afterClear,128,30);
      break;
    case 'finale':
      control('Skip ending',0,0,W,H,skipFinale);
      break;
    case 'end':
      item('TITLE SCREEN',220,title,114,28);
      break;
  }
}
function afterClear(){
  if(G.age<48)return;
  if(G.id===4)mode('finale');else openMap();
}
function drawMenu(){
  if(G.mode==='clear' && G.age<48)return;
  choices.forEach(({label,x,y},i)=>{
    const active=i===G.choice;
    print(label,x,y,active?gold:white);
    if(active)pointer(x-18+((clockTick>>4)&1)*2,y+3);
  });
  for(const {kind,x,y} of extras){
    const c=kind==='pause'?white:blue;
    if(kind==='pause') {
      rect(x-5,y-5,4,11,c);rect(x+2,y-5,4,11,c);
    } else if (kind==='sound') {
      rect(x-8,y-2,4,5,c);
      for(let i=0;i<5;i++)rect(x-5+i,y-2-i,1,5+i*2,c);
      if(muted) {
        line(x+2,y-3,x+8,y+3,red);line(x+8,y-3,x+2,y+3,red);
      } else for (let i=1;i<3;i++)for(const j of [-1,1]){
        line(x+3*i-1,y-2*i*j,x+3*i+1,y-j*(2*i-2),c);
        rect(x+3*i+1,y-i,i===2?2:1,2*i+1,c);
      }
    } else {
      for(let i=0;i<8;i++)rect(x-i,y-7+i,1+2*i,2,c);
      rect(x-5,y,11,6,c);rect(x-1,y+2,3,4,black);
    }
  }
}
function showMap() {
  rect(0,0,W,H,black);twinkle(clockTick,128);
  const id=G.routes[G.choice],selected=levels[id];
  center('SELECT NEXT WORLD',14,gold,10);
  function link(a,b) {
    const c=(id===a||id===b)?blue:'#382c78';
    const [x,y]=nodes[a],[u,v]=nodes[b];
    for(let i=2;i<30;i+=2)rect(x+(u-x)*i/30,y+(v-y)*i/30,2,2,c);
  }
  for(let i=1;i<=3;i++){ link(0,i);link(i,4) }
  nodes.forEach(([x,y],i)=>{
    const palettes=[
      ['#101884','#283cdc','#1cc870',aqua],['#141894','#2058bc','#5094fc',white],
      ['#08482c','#18a038','#74cc30',aqua],['#94182c','#d82c14','#ff9010',gold],
      ['#303050','#545878','#9098ae',white]
    ];
    const r=i===4?20:13;
    if(i===id) {
      disk(x,y,r+5,clockTick%40<25?gold:red);
      disk(x,y,r+3,black);
      pointer(x-r-17,y);
    }
    moon(ctx,x,y,r,palettes[i],i+26,i===1);
    if(upgrade(i)){
      rect(x-6,y-5,14,11,black);
      for(let j=0;j<3;j++){
        line(x-5,y-1+j,x-2,y+2+j,aqua);line(x-2,y+2+j,x+5,y-5+j,aqua);
      }
    }
  });
  for(let i=0;i<G.routes.length;i++){
    const l=levels[G.routes[i]];
    print(l.reward,183,choices[i].y,i===G.choice?aqua:blue);
  }
  center(selected.area+' / '+selected.boss,225,blue);
}
function help() {
  const mobile=cabinet.classList.contains('touch');
  center('HOW TO PLAY',13,gold,11);
  center('BREAK THE GUNS. DEFEAT THE BOSS.',35);
  const lines=mobile?[
    ['D-PAD','WALK / JUMP'],['HOLD DOWN','GUARD SHOTS'],['PUNCH','STRIKE HIGH'],['KICK','STRIKE LOW'],
    ['SPIN','TAIL SPIN'],['BEAM','ATOMIC BREATH'],['II','PAUSE']
  ]:[
    ['ARROWS / WASD','MOVE / JUMP'],['DOWN / S / C','DUCK / GUARD'],['Z / J','PUNCH HIGH'],['X / K','KICK LOW'],
    ['DOWN + SPACE','TAIL SPIN'],['SPACE / L','ATOMIC BREATH'],['ESC / P','PAUSE']
  ];
  lines.forEach(([key,value],i)=>{print(key,31,58+i*16,aqua);print(value,170,58+i*16)});
  center('HOLD TO SPIN EVEN IN MID-AIR.',178,gold);
  lifeSprite(59,195,clockTick);
  print('GRAB LIFE BEFORE IT FADES.',70,192,blue);
}
function meter(x,y,n,max,c) {
  for(let i=0;i<20;i++){
    const fill=n>i*max/20;
    rect(x+4*i,y,3,7,fill?c:'#302c4c');
    if(fill)rect(x+4*i,y,3,1,white);
  }
}
function digits(n) {return String(n).padStart(7,'0')}
function hud() {
  const p=G.p,l=level(),b=G.boss;
  rect(0,0,W,34,black);
  print('LIFE',8,6);meter(52,6,p.hp,p.max,p.hp<=10?red:'#54dc48');
  print('POWER',8,19,G.flash?red:white);meter(52,19,p.energy,100,aqua);
  rect(91,18,1,9,white);
  if(b) {
    print(l.boss,157,6,gold);
    print('FOE',157,19);meter(191,19,b.hp,b.max,red);
  } else {
    print('STAGE '+(G.done.length+1),151,6,gold);
    print(l.name,151,19,white);
    print('GUNS',239,6,red);
    print(G.gun+'/'+l.guns.length,243,19);
  }
  rect(0,32,W,2,'#403c78');
  rect(0,225,W,15,black);
  print('1P',8,229,aqua);print(digits(G.score),32,229);
  print('HI',221,229,red);print(digits(best),245,229);
  if(!b){
    rect(105,231,101,3,'#403c78');
    for(const x of l.guns)rect(105+98*x/l.length,230,3,5,x>p.x?red:blue);
    rect(105+98*Math.min(1,p.x/l.length),229,3,7,white);
  } else center(b.act==='wind'?b.move.toUpperCase():'BOSS',229,b.act==='wind'?gold:red);
}
function drawBattle() {
  const l=level(),p=G.p,b=G.boss;
  ctx.save();
  if(G.shake>0 && G.mode==='fight')ctx.translate(G.shake%2*3-1,0);
  scene(G.camera,G.tick);
  if(G.warning) {
    const x=round(G.warning.x-G.camera);
    const c=G.warning.left%14<7?gold:red;
    rect(x-10,FLOOR,21,3,c);
    rect(x-4,FLOOR-12,9,11,black);
    center('!',FLOOR-10,c,8,1,x);
    if(G.id===4)for(let y=37;y<205;y+=6)rect(x,y,1,2,c);
  }
  breathSprite(p);
  for(const e of G.foes)if(e.hp>0)enemySprite(e);
  if(b && (G.mode!=='clear'||G.age<43&&G.age%6<3))bossSprite(b);
  if(G.mode==='dying') {
    ctx.beginPath();ctx.rect(0,0,W,FLOOR);ctx.clip();
  }
  if(G.mode!=='lost')heroSprite(p);
  for(const drop of G.drops) {
    if(drop.age>=240 && drop.age%10>=6)continue;
    const x=round(drop.x-G.camera),y=round(drop.y);
    lifeSprite(x,y,drop.age);
    if(drop.age%24<9){
      const u=x+((drop.age%48<24)?-7:7);
      rect(u-2,y-6,5,1,gold);
      rect(u,y-8,1,5,white);
    }
  }
  if(p.block) {
    const x=round(p.x-G.camera)+20*p.dir;
    rect(x,p.y-41,2,33,aqua);
    rect(x-p.dir*3,p.y-43,2,37,white);
  }
  for(const s of G.shots) drawShot(s);
  drawParticles();
  ctx.restore();
  hud();
  if(G.mode==='fight') {
    if(G.banner) {
      box(32,38,256,23,red);center(l.enrage,46,gold);
    } else if(G.tick<118 && !b) {
      const objective=G.midway?'CHECKPOINT':'DESTROY '+l.guns.length+' GUNS';
      const width=(l.area.length+objective.length+3)*8;
      box(148-width/2,38,width+24,23);
      print(l.area,160-width/2,46,gold);
      print(objective,160+width/2-objective.length*8,46);
    } else if(!b && G.tick%80<54) {
      if(l.guns[G.gun]-p.x<120) {
        const u=round(l.guns[G.gun]-G.camera);
        for(let j=0;j<6;j++)rect(u-5+j,116+j,11-2*j,1,gold);
      } else if(!p.moving && !p.action) {
        print('GO',274,94,gold);pointer(295,97);
      }
    }
  } else if(G.mode==='intro') {
    box(24,49,272,48,red);
    center(l.boss,60,red,10);center(l.voice,78);
  } else if(G.mode==='pause') {
    box(66,54,188,138);
    center('PAUSE',75,gold,12);
  } else if(G.mode==='lost') {
    box(15,63,290,123,red);
    center('DEFEAT',79,red,12);
    center(b?l.tip:'KICK LOW. PUNCH HIGH.',105);
  } else if(G.mode==='clear' && G.age>=48) {
    box(38,66,244,123);
    center('STAGE CLEAR',83,gold,11);
    center(l.reward,108,aqua);
    center('BONUS '+(3000+p.hp*100),131);
  }
}
function draw(){
  switch(G.mode) {
    case 'loading':return;
    case 'title':
      drawTitle(clockTick);
      center('© PLANET KODIAK',cabinet.classList.contains('touch')&&checkpoint?230:224,blue);
      break;
    case 'confirm':
      rect(0,0,W,H,black);twinkle(clockTick,140);
      box(27,54,266,133);
      center('START OVER?',73,gold,10);center('REPLACE YOUR CHECKPOINT?',99);
      break;
    case 'help':rect(0,0,W,H,black); help();break;
    case 'map':showMap();break;
    case 'finale':drawFinale(G.age);break;
    case 'end':drawFinale(finaleLength+G.age);break;
    default:drawBattle();
  }
  drawMenu();
}
function gameTick() {
  G.age++;clockTick++;
  if(pressed('mute'))toggleSound();
  if(G.mode==='dying')sinkPlayer();
  else if(G.mode==='finale')finaleTick();
  else if(pressed('pause')) {
    if(G.mode==='fight'||G.mode==='pause')pause();
    else if(['help','confirm','map'].includes(G.mode))title();
    else if(G.mode==='intro')G.fastIntro=true;
  } else if(G.mode==='fight'){
    // Keep a short button tap through the two or three impact frames.
    if(G.hitStop>0) {G.hitStop--;tapped.delete('mute');return}
    fightTick();
  }
  else if(G.mode==='intro') {
    if(pressed('start')||pressed('punch')||pressed('beam'))G.fastIntro=true;
    enterBoss();
  } else {
    if(G.mode==='clear'){
      G.p.y=Math.min(FLOOR,G.p.y+3);
      G.tick++;particles();
      if(G.age<48&&G.age%6===1) {
        const x=G.boss.x+Math.sin(G.age*3)*23,y=G.boss.y-33+Math.cos(G.age)*27;
        if(G.age%12===1)wreck(x,y);
        else burst(x,y,2);
        sound('boom');
      }
      if(G.age===48)G.fx=[];
      if(G.id===4 && G.age>=144)afterClear();
    }
    const step=pressed('down')||pressed('right')?1:pressed('up')||pressed('left')?-1:0;
    if(step&&choices.length>1) {
      G.choice=(G.choice+step+choices.length)%choices.length;
      sound('move');
    }
    if(pressed('start')||pressed('punch')||pressed('beam'))choose(G.choice);
  }
  tapped.clear();
}
let then=0, accumulated=0;
function run(now) {
  accumulated+=Math.min(now-then,100);
  then=now;
  while(accumulated>=1000/60){gameTick();accumulated-=1000/60}
  draw();
  requestAnimationFrame(run);
}
