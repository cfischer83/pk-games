'use strict';
// Each move has a tell, an active window, then a guaranteed opening.
// Target positions lock at the start of the tell so a dodge always works.
const moves={
  cannon:[28,34,54],ram:[34,41,53],salvo:[34,47,47],
  lash:[26,20,45],tide:[34,32,40],ink:[26,29,49],
  rain:[39,40,54],spit:[28,26,39],surge:[32,45,50],
  dash:[30,42,48],kick:[21,14,39],ray:[22,34,38],
  storm:[30,40,40],dive:[34,54,42],trident:[42,35,55]
};
function change(b,act) {
  b.act=act;b.t=0;
}
function decide(b,dist) {
  const n=b.cycle++,rage=b.rage;
  switch(G.id) {
    case 0: // Moguera fires in a strict high-low pattern and punishes cornering.
      if(n%3===2)return 'salvo';
      return dist<76||n%3===1?'ram':rage?'salvo':'cannon';
    case 1: // Gezora drifts in for the lash, then denies the ground.
      return dist<83&&n%3!==2?'lash':n%2===0?'tide':'ink';
    case 2: // Hedorah herds the player off clean ground with arcing acid.
      return n%3===0?'rain':dist>100?'spit':n%3===1?'surge':'spit';
    case 3: // Gigan baits a whiff, then lunges through to the opposite side.
      return dist<65&&n%3!==1?'kick':n%2===1?'dash':'ray';
    case 4: // Ghidorah switches between tracking bolts and a low dive.
      return n%3===2?'trident':n%3===1?'dive':'storm';
  }
}
function pace(b,d,dist) {
  const fast=b.rage?1.25:1;
  const speeds=[.69,1.13,.57,1.65,1.18];
  const aim=[120,53,74,b.cycle%2?137:49,126][G.id];
  b.dir=d;
  b.x+=d*clamp((dist-aim)/9,-1,1)*speeds[G.id]*fast;
  if(G.id===1)b.y=FLOOR-5-round(5*Math.sin(G.tick*.06));
  if(G.id===4)b.y=FLOOR-20-round(13*Math.sin(G.tick*.064));
  if (b.t>=(b.rage?32:51) || dist<40 && b.t>15) {
    b.move=decide(b,dist);
    b.aim=G.p.x;b.high=G.p.y-34;
    change(b,'wind');
    sound('warn');
  }
}
function attack(b,dist,dx) {
  const t=b.t,d=b.dir;
  const x=b.x+d*(b.w+1),y=b.y;
  const fast=b.rage?1.16:1;
  function fire(height,vx,vy=0,r=4,color=red,type='shot',dmg=5){
    shoot(x,y-height,d*vx*fast,vy*fast,dmg,r,color,type);
  }
  function lightning(head,tracking){
    // All three wing poses share these jaw anchors, measured from the
    // bottom pivot of the flight frame. Aim only at the locked position.
    const u=b.x+d*[41,56,36][head],v=b.y-[51,31,6][head];
    const vx=tracking?2.51:2.2;
    const vy=tracking?clamp((b.high-v)*vx/Math.max(50,Math.abs(b.aim-u)),-1.65,1.65):[-.61,0,.15][head];
    shoot(u,v,d*vx*fast,vy*fast,tracking?6:5,4,gold,'bolt');
  }
  function melee(reach,h,dmg,low=0,block=true) {
    if(dx*d>=-15 && dist<reach+10 && G.p.y>y-h && G.p.y-heroHeight(G.p)<y-low)
      hurtPlayer(dmg,b.x,block);
  }
  switch(b.move) {
    case 'cannon':
      if(t===1)fire(39,2);
      if(t===27)fire(56,2.25);
      break;
    case 'ram':
      if(t<37) {b.x+=d*3.5;melee(24,57,6,0,false)}
      break;
    case 'salvo':
      if(t===1||t===38)fire(51,2.34,0,4);
      if(t===19)fire(15,2.34,0,5);
      break;
    case 'lash':
      if(t<12)b.x+=d*1.9;
      melee(58,56,7,22);
      break;
    case 'tide':
      if(t===1||t===31)shoot(x,FLOOR-6,d*2*fast,0,5,6,aqua,'wave');
      break;
    case 'ink':
      if(t===1||t===22)fire(53,1.96,t===1?-.65:.23,6,'#dc48e8');
      break;
    case 'rain':
      if(t===1||t===18||t===35&&b.rage){
        const target=clamp(b.aim+(t===1?0:t===18?52:-52),G.camera+18,G.camera+300);
        shoot(x,y-49,(target-x)/57,-3.02,5,5,'#3ce850','acid',.14);
      }
      break;
    case 'spit':
      if(t===1||t===17)fire(51,2.18,t>1?-.6:.33,6,'#3ce850');
      break;
    case 'surge':
      b.x+=d*2.8;
      melee(36,52,6,0,false);
      if(t===39)fire(7,2.37,0,6,'#78e844','wave');
      break;
    case 'dash':
      b.x+=d*4.1;
      melee(23,57,7,0,false);
      break;
    case 'kick':
      if(t<=6)b.x+=d*2;
      melee(33,37,6);
      break;
    case 'ray':
      if(t===1||t===27||t===14&&b.rage)fire(58,2.91,t===1?0:.41,4,red);
      break;
    case 'storm':
      if(t===1||t===19||t===37)lightning((t-1)/18,true);
      break;
    case 'dive':
      b.x+=d*3.91;b.y=Math.min(FLOOR,b.y+2);
      melee(53,57,8,0,false);
      break;
    case 'trident':
      if(t===1||t===32&&b.rage) {
        for(let head=0;head<3;head++)lightning(head,false);
      }
      break;
  }
}
function updateBoss(b) {
  const dx=G.p.x-b.x,dist=Math.abs(dx),d=dx<0?-1:1;
  if(b.hit)b.hit--;
  if(!b.rage && b.hp<=b.max/2){
    b.rage=true;G.banner=103;sound('roar');
  }
  b.t++;
  switch(b.act){
    case 'pace':pace(b,d,dist);break;
    case 'wind':
      if(b.t>=moves[b.move][0]-(b.rage?4:0))change(b,'attack');
      break;
    case 'attack':
      attack(b,dist,dx);
      if(b.t>=moves[b.move][1])change(b,'recover');
      break;
    case 'recover':
      if(b.t>=moves[b.move][2]){
        b.dir=d;change(b,'pace');
      }
      break;
  }
  const edge=G.id===4?55:32;
  b.x=clamp(b.x,G.camera+edge,G.camera+W-edge);
  // Rushes can cross through the player. An idle boss has a solid body.
  if(b.act==='pace' && dist<b.w+11 && G.p.y>b.y-b.h+5) {
    G.p.x=clamp(b.x+d*(b.w+11),G.camera+18,G.camera+W-18);
  }
}
