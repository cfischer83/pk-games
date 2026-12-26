'use strict';
// Source rectangles are in the original, double-size PNG coordinates.
// Last value is the horizontal pivot (in game pixels), measured from the left.
// The baseline always lies immediately below the last visible row.
const walkFrames = [
  [8,2,140,126,49],[164,2,142,126,49],[324,2,142,124,49],[480,0,142,126,49],
  [8,154,140,126,49],[158,154,142,126,49],[314,154,144,124,49],[468,154,142,126,49]
];
const kickFrames = [[630,88,144,126,49],[788,88,154,126,49],[632,248,142,126,49],[794,248,154,126,49]];
const spinFrames = [[14,296,146,96,49],[172,296,80,96,23],[264,296,80,96,17],[350,296,176,96,21]];
const hurtFrames = [[0,412,140,130,49],[148,412,128,130,49],[284,412,140,132,49]];
const chargeFrames = [[588,416,128,128,49],[730,416,128,128,49],[870,416,124,128,49],[1002,416,124,128,49]];
const punchFrames = [[644,0,100,64,21],[756,0,108,64,19],[874,0,100,64,21],[986,0,108,64,19]];
const breathFrames = [[4,552,154,118,49],[164,552,154,118,49]];
const pteraFrames = [[0,0,116,96,29],[116,0,116,96,29],[232,0,114,96,29],[348,0,114,96,29]];
const runnerFrames = [[44,22,180,70,39],[236,24,180,68,39],[432,22,180,70,39],[624,24,180,68,39]];
const blastFrames = [[0,0,10,6,2],[12,0,12,10,3],[26,0,16,12,4],[44,0,20,20,5],[66,0,32,32,8],[100,0,32,32,8]];
// nes-misc is a native-resolution sheet. Pivots exclude engine exhaust.
const ships = {
  interceptor:[[1,1,54,16,30],[56,1,54,16,30]],
  dart:[[1,154,46,15,20],[48,154,46,15,20]],
  cruiser:[[1,74,45,16,21],[47,74,45,16,21],[93,74,46,16,21],[140,74,46,16,21]],
  rotor:[[1,137,23,16,11],[25,137,23,16,11]]
};
const pods=[[1,792,32,16,16],[34,784,32,24,16],[67,776,32,32,16],
  [100,768,32,40,16],[133,760,32,48,16],[166,760,32,48,16]];
const lives=[[1,25,8,15,4],[10,25,6,15,3],[17,26,8,14,4],[26,26,8,14,4]];
const flare=[[1,177,15,6,7],[17,174,15,9,7],[33,170,15,13,7],[49,174,15,9,7],[65,170,15,13,7]];
const fireball=[[1,345,32,32,16],[34,346,32,31,16],[67,356,32,21,16],[100,361,32,16,16]];
function misc([u,v,w,h,pivot],x=0,y=0) {
  ctx.drawImage(images['nes-misc'],u,v,w,h,x-pivot,y-h,w,h);
}
function lifeSprite(x,y,t) {
  misc(lives[(t>>3)%4],x,y+7);
}
const bossFrames = [
  [[132,8,104,142,24],[16,10,104,140,24],[256,10,104,140,24],[132,404,104,142,24]],
  [[224,20,124,196,36],[358,20,124,196,36],[234,526,114,196,31],[26,792,166,196,57],[312,1990,124,196,36]],
  [[16,392,130,154,28],[154,390,130,156,28],[298,392,130,154,28],[438,396,130,150,28],[584,402,130,144,28],[730,396,130,150,28],
    [284,42,130,152,28],[434,40,142,154,34],[250,216,168,152,47],[428,216,186,152,56],[366,1888,130,152,28]],
  [[0,0,130,140,22],[154,2,130,138,22],[308,2,130,138,22],[0,156,130,142,22],[162,156,130,140,22],[324,156,130,140,22],
    [0,307,130,138,22],[165,307,138,142,28],[317,307,130,140,22]],
  [[6,6,238,218,56],[254,84,238,140,56],[504,100,238,124,56],
    [4,236,240,210,56],[252,314,240,132,56],[502,346,240,100,56],
    [6,464,238,210,56],[254,542,238,132,56],[504,588,238,86,56]]
];
const bossSheets=['robot2','squid','swamp-monster','alient-monster','flying-dragon'];
function sprite(name,frame,y=0,x=0) {
  const [u,v,w,h,pivot]=frame;
  ctx.drawImage(images[name],u,v,w,h,x-pivot,y-h/2,w/2,h/2);
}
function at(x,y,dir=1) {
  ctx.save();
  ctx.translate(round(x-G.camera),round(y));
  if (dir<0)ctx.scale(-1,1);
}
function breathSprite(p){
  if(p.action!=='beam'||p.age<18)return;
  const phase=(G.tick>>2)&1;
  at(p.x,p.y,p.dir);
  // Each successive strip starts one pixel higher. Skip sheet gutters.
  // Draw behind enemies and end inside the first solid target.
  let width=beamWidth(p.age);
  const target=G.boss||G.foes.find(e=>e.kind==='turret');
  if(target && (target.x-p.x)*p.dir>0 && p.y-13>target.y-target.h)
    width=Math.min(width,Math.max(0,round((target.x-p.x)*p.dir)-24));
  for(let i=0;i*8<width;i++) {
    const h=6+8*(i>>1)+2*(i%2),w=Math.min(8,width-i*8);
    ctx.drawImage(images.dragon,468+phase*220+i*18,588-i*2,w*2,h*2,24+i*8,-50-i,w,h);
  }
  ctx.restore();
}
function heroSprite(p) {
  at(p.x,p.y,p.dir);
  const a=p.age, phase=(G.tick>>2)&1;
  let f=walkFrames[p.step>>3 & 7];
  if (p.inv>0 && (p.inv>>2)&1) ctx.globalAlpha=.58;
  if (p.hurt) f=hurtFrames[p.hurt>7?1:0];
  else if (p.action==='tail') f=spinFrames[[0,1,2,3,3,2,1,0][a>>2]];
  else if (p.action==='kick') f=kickFrames[(p.combo%2)*2+(a>=6&&a<17?1:0)];
  else if (p.action==='punch') {
    const l=walkFrames[0];
    // Both punch torsos match the standing frame. The outstretched
    // torso joins the hips two pixels lower than the wind-up.
    const extended=a>=4&&a<12;
    const legs=extended?29:31;
    ctx.drawImage(images.dragon,l[0],128-2*legs,140,2*legs,-49,-legs,70,legs);
    f=punchFrames[(p.combo%2)*2+(extended?1:0)];
    sprite('dragon',f,-legs);
    ctx.restore();
    return;
  } else if (p.action==='beam') f=a<18?chargeFrames[(a>>1)%4]:breathFrames[phase];
  else if(p.guard) f=spinFrames[0];
  else if (p.y<FLOOR) f=kickFrames[0];
  else if (!p.moving) f=walkFrames[0];
  sprite('dragon',f);
  ctx.restore();
}
function enemySprite(e) {
  const rightFacing=e.kind==='bird'||e.kind==='turret'||e.kind==='interceptor';
  at(e.x,e.y,rightFacing?e.dir:-e.dir);
  if(e.hit>0)ctx.globalAlpha=.55;
  const t=e.t;
  const frames=ships[e.kind];
  if(frames) misc(frames[(t>>2)%frames.length]);
  else switch(e.kind) {
    case 'pod':
      misc(pods[e.frame]);
      break;
    case 'tank':
      sprite('tank',[0,0,64,32,16]);
      for(let x=-11;x<12;x+=5) rect(x+((t>>2)%3),-2,2,1,'#727010');
      break;
    case 'bird':
      sprite('pterodactyl',pteraFrames[e.diving?2:(t>>3)%4]);
      break;
    case 'saucer':
      sprite('xiliens',[e.warn?38:0,((t>>3)&1)*26,36,e.warn?26:22,9]);
      break;
    case 'runner':
      sprite('dimetrodon',e.leap?[578,884,164,116,38]:e.warn?[270,1054,158,60,34]:runnerFrames[(t>>3)%4]);
      break;
    case 'turret':
      sprite('turret',[[0,88,176,262][Math.min(3,Math.floor(4*(1-e.hp/e.max)))],0,82,130,20]);
      if(t%30<19) {
        rect(-9,-37,16,4,black);rect(-8,-36,14,2,red);
      }
      break;
  }
  ctx.restore();
  if(e.warn && e.t%10<7) center('!',round(e.y-e.h-13),gold,8,1,round(e.x-G.camera));
}
function bossPose(b) {
  const t=b.t, walk=(G.tick>>3), hurt=b.hit>0, wind=b.act==='wind',active=b.act==='attack';
  const strike=active||wind;
  switch(G.id) {
    case 0: return hurt?3:strike?0:[0,1,0,2][walk%4];
    case 1: return hurt?4:active&&b.move==='lash'?3:wind?2:walk%2;
    case 2: return hurt?10:active?9:wind?6+Math.min(2,t>>3):walk%6;
    case 3: return hurt?8:active?b.move==='kick'?7:b.move==='dash'?3:4:wind?6:[0,1,0,2][walk%4];
    case 4: return (active&&b.move==='dive'?6:wind?3:0)+[0,1,2,1][walk%4];
  }
}
function bossSprite(b) {
  at(b.x,b.y,-b.dir);
  const f=bossPose(b);
  if(G.id===4 && b.hit)ctx.globalAlpha=.57;
  sprite(bossSheets[G.id],bossFrames[G.id][f]);
  ctx.restore();
  const x=round(b.x-G.camera);
  if (b.act==='wind') {
    if(b.t%10<7) center('!',Math.max(43,round(b.y-b.h-15)),gold,8,1,x);
    for(let i=0;i<6;i++){
      const r=24-(G.tick+4*i)%24;
      rect(x+Math.sin(i*5)*r*1.3,b.y-b.h*.5+Math.cos(i*5)*r,2,2,gold);
    }
  }
}
function drawShot(s) {
  const x=round(s.x-G.camera),y=round(s.y);
  const r=s.r;
  const c=s.color;
  if(s.type==='bolt') {
    for(let i=0;i<Math.min(12,s.age);i++) {
      const j=(i*7+G.tick)%5;
      const k=(j<3?j:5-j)*2-2;
      if(s.vx)rect(x-i*Math.sign(s.vx)*2,y+k,3,2,i%3?gold:white);
      else rect(x+k,y-i*2,2,3,i%3?gold:white);
    }
  }
  if(s.type==='pool') {
    rect(x-r,y-1,r*2,3,'#3ce850');
    for(let i=-8;i<=8;i+=4)disk(x+i,y-((s.age+i)%16<5?3:1),2,i?'#3ce850':white);
    return;
  }
  if(s.type==='meteor')for(let i=3;i>0;i--)disk(x+i*2,y-i*6,7-i, i===3?red:gold);
  if(s.type==='wave') {
    for(let i=0;i<4;i++)rect(x-2*i*Math.sign(s.vx),y+8,2,-8-((i+G.tick)%4)*4,c);
  }
  disk(x,y,r+1,black);
  disk(x,y,r,c);
  disk(x,y,Math.max(1,r-2),G.tick%6<3?white:gold);
}
function drawParticles() {
  for (const a of G.fx) {
    at(a.x,a.y);
    if(a.kind==='blast'){
      const f=blastFrames[a.age>>2];
      ctx.scale(a.scale,a.scale);
      sprite('explosion',f,f[3]>>2);
    } else if(a.kind==='wreck'){
      const f=a.age<6?flare[Math.floor(a.age/2)]:fireball[Math.floor((a.age-6)/5)];
      misc(f,0,f[3]>>1);
    } else if(a.kind==='flare'){
      const f=flare[a.age>>2];
      misc(f,0,f[3]>>1);
    } else if(a.kind==='text') center(a.str,0,a.color,8,1,0);
    else rect(0,0,2,2,a.color);
    ctx.restore();
  }
}
