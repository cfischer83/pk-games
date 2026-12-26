'use strict';
// The two shots share a 60 Hz timeline. Leave the final bay view running
// behind the score until the player chooses to return to the title.
const cutToBay=240, finaleLength=cutToBay+420;
let closingArt;
function skipFinale(){
  if(G.mode==='finale' && G.age>=60)mode('end');
}
function finaleTick(){
  const t=G.age;
  if(t===finaleLength || pressed('start') || pressed('pause'))skipFinale();
  if(G.mode!=='finale')return;
  if(t<=180 && t%12===1)sound(t%48===1?'boom':'pop');
  if(t===cutToBay+250)sound('roar');
}
function makeClosingArt(){
  const orbit=surface(W,H),ridge=surface(W,H),city=surface(W,160);
  bands(orbit,[[0,black],[95,'#08082c'],[137,'#141044'],[168,'#363076']]);
  moon(orbit,94,105,73,['#101060','#1850c4','#20b894','#a4f4fc'],26);
  mountains(orbit,712,201,50,['#171642','#383478','#6864a8']);
  mountains(ridge,129,214,36,['#08081c','#18183c','#444480']);
  const rng=randomStream(101);
  clouds(city,rng,83,'#a82c60',10);
  clouds(city,rng,108,'#e84c40',15);
  skyline(city,45,160,39,['#7c225c','#bc3850','#ffe868','#f86038']);
  tower(city,272,160,90);
  skyline(city,72,160,26,['#100c34','#302064','#ffae48','#5848ac']);
  return {orbit:orbit.canvas,ridge:ridge.canvas,city:city.canvas};
}
function citadel(t){
  ctx.drawImage(closingArt.orbit,0,0);
  twinkle(t,145,0,[[94,105,73]]);
  // Each reactor buckles separately, behind the near edge of the crater.
  const shake=t<180?(t>>1)%3-1:0;
  const blasts=[];
  for(let i=0;i<7;i++){
    const x=56+i*30+shake;
    const elapsed=t-[12,61,38,88,24,76,2][i];
    const top=[147,121,135,93,135,121,147][i];
    const y=top+round(Math.max(0,elapsed)**2/75);
    const gun=i===1||i===5;
    for(let n=0;n<5;n++){
      const age=elapsed-16*n;
      if(age<0 || age>=32)continue;
      const v=top+round((16*n)**2/75)+(gun?-22:3);
      blasts.push([x+4+(n*7+i*5)%21,v,age,n%2]);
    }
    if(y>280)continue;
    machine(ctx,x,y,28,118);
    ctx.drawImage(images['nes-misc'],1+25*(i%4),1481,24,64,x+2,y+7,24,64);
    machine(ctx,x-3,y-5,34,14);
    rect(x+4,y,20,2,t%16<8?red:gold);
    if(gun){
      ctx.save();ctx.translate(x+14,y-4);
      if(i===1)ctx.scale(-1,1);
      sprite('turret',[0,0,82,130,20]);ctx.restore();
    }
    if(i===3) {
      disk(x+14,y-6,17,'#171642');disk(x+14,y-6,15,blue);
      disk(x+14,y-6,13,'#383478');disk(x+14,y-6,9,t%10<5?gold:red);
      disk(x+14,y-6,5,white);
    }
  }
  for(const [x,y,age,large] of blasts){
    ctx.save();ctx.translate(x,y);
    if(large){
      const f=blastFrames[1+Math.floor(age*5/32)];
      ctx.scale(3,3);sprite('explosion',f,f[3]>>2);
    } else {
      const f=fireball[age>>3];
      misc(f,0,f[3]>>1);
    }
    ctx.restore();
    for(let j=0;j<7;j++){
      const u=x+Math.sin(j*5+y)*age*1.2, v=y-(2+j%4)*age+age*age*.09;
      rect(u,v,2,2,j%2?gold:red);
    }
  }
  ctx.drawImage(closingArt.ridge,0,0);
}
function homecoming(t){
  const dawn=clamp(t/245,0,1);
  const horizon=round(31*(1-dawn));
  bands(ctx,[[0,'#060820'],[57+horizon,'#1c1458'],[74+horizon,'#48186c'],
    [87+horizon,'#801c68'],[100+horizon,'#bc3058'],[113+horizon,'#f85830'],
    [130+horizon,'#ff903c'],[148+horizon,gold]]);
  if(t>=finaleLength-cutToBay){
    ctx.save();ctx.beginPath();
    ctx.rect(0,0,64,68);ctx.rect(W-64,0,64,68);ctx.clip();
    twinkle(t,68);
    ctx.restore();
  }else twinkle(t,68+horizon);
  const sun=162-round(dawn*52);
  disk(208,sun,39,'#ff9c38');
  disk(208,sun,36,'#ffe868');
  disk(208,sun,32,'#fff4ac');
  ctx.drawImage(closingArt.city,0,0);
  if(t%70<38)rect(271,68,2,2,red);
  // Reflect the skyline in short, shifting scanlines across the bay.
  rect(0,160,W,50,'#181444');
  for(let j=0;j<49;j++){
    const wave=round(Math.sin(j*5+t*.08)*(2+j*.14));
    if(j%3===0)ctx.drawImage(screenCanvas,0,159-j,W,1,wave,160+j,W,1);
    else rect(0,160+j,W,1,j%3===1?'#302064':'#48186c');
    const w=round((40-j*.55)*dawn);
    rect(208-w+wave*2,160+j,w*2,1,[gold,'#f85830','#ff903c','#bc3058'][j%4]);
  }
  for(let i=0;i<3;i++){
    const x=round((t-110)*2.1-32-i*51);
    if(x>-30 && x<W+32)misc(ships.interceptor[(t>>2)%2],x,round(76-x*.07)+[0,-15,15][i]);
  }
  // The feet disappear below the waterline, with foam following each step.
  const x=Math.min(112,-45+round(t*.72));
  const walking=x<112;
  const frame=walking?walkFrames[t>>3&7]:t>=250&&t<340?chargeFrames[t>>3&3]:walkFrames[0];
  ctx.save();
  ctx.beginPath();ctx.rect(0,0,W,190);ctx.clip();
  ctx.translate(x,201);ctx.scale(2,2);sprite('dragon',frame);
  ctx.restore();
  for(let i=0;i<20;i++){
    const phase=(t+13*i)%48;
    const side=i%2?1:-1;
    const offset=side*(9+phase*.8)+Math.sin(i)*12;
    rect(x+offset,189+(i%7),14-phase*.23,1,phase<12?white:blue);
    if(walking && phase<24)rect(x+offset,190-phase*(24-phase)*.07,2,2,aqua);
  }
}
function drawFinale(t){
  if(!closingArt)closingArt=makeClosingArt();
  const end=t>=finaleLength;
  if(t<cutToBay)citadel(t);
  else homecoming(t-cutToBay);
  rect(0,0,W,20,black);
  rect(0,209,W,31,black);
  if(end){
    center('THE END',31,'#602054',9,3);
    center('THE END',28,gold,9,3);
    center('FINAL SCORE '+digits(G.score),57,black);
    center('FINAL SCORE '+digits(G.score),56,white);
  } else {
    if(t>=60)print(cabinet.classList.contains('touch')?'TAP >>':'ENTER >>',256,7,blue);
    center(t<cutToBay?'THE LUNAR CITADEL FALLS.':
      t<cutToBay+240?'DAWN BREAKS OVER TOKYO BAY.':'THE EARTH IS SAFE.',221,white);
    // Close and reopen the frame in eight-pixel horizontal strips.
    const shutter=Math.max(0,24-t,24-Math.abs(t-cutToBay));
    if(shutter)for(let y=0;y<H;y+=8)rect(0,y,W,Math.ceil(shutter/3),black);
  }
}
