'use strict';
// Scenery is built once at cartridge resolution. The strips repeat at different
// rates so even the closest towers move more slowly than the enemies.
let logo, portrait, titleSky, titleNear, terrain;
const stars=(()=>{
  const rng=randomStream(77);
  return Array.from({length:150},()=>[rng()*W|0,rng()*145|0,rng()*100|0]);
})();
function twinkle(t,limit,offset=0,disks=[]) {
  for(const [x,y,n] of stars) if(y<limit) {
    const j=(x+W-offset%W)%W;
    if(disks.some(([cx,cy,r])=>(j-cx)**2+(y-cy)**2<(r+1)**2))continue;
    const lit=(n+t/3|0)%70;
    if(lit<3) {
      rect(j-1,y,3,1,blue); rect(j,y-1,1,3,blue);
    }
    rect(j,y,1,1,lit<6?white:[blue,'#465098','#868cf4',gold,'#384078'][n%5]);
  }
}
function bands(g,list) {
  for(const [y,c] of list) rect(0,y,g.canvas.width,240-y,c,g);
}
function clouds(g,rng,y,c,count) {
  for(let i=0;i<count;i++){
    const x=rng()*(g.canvas.width+60)-55, b=y+(rng()*22|0), w=12+rng()*49;
    rect(x,b,w,1,c,g);
    for(let j=0;j<6;j++){
      const a=rng()*w*.72;
      rect(x+a,b-(rng()*5|0),rng()*(w-a),1+rng()*2,c,g);
    }
  }
}
function moon(g,x,y,r,palette,seed,ring=false) {
  const rng=randomStream(seed);
  const [shade,base,light,edge]=palette;
  for(let v=-r;v<=r;v++) {
    const w=Math.floor(Math.sqrt(r*r-v*v));
    for(let u=-w;u<=w;u++) {
      const a=Math.sqrt(u*u+v*v);
      const tex=Math.sin(v*.33+u*.09)+Math.cos(u*.54+v*.21)+Math.cos((u+v)*.38);
      const n=(u-v)/r+tex*.1+rng()*.2;
      rect(x+u,y+v,1,1,a>r-1.2&&n>0?edge:n<-.42?shade:n<.2?base:n<1.23?light:edge,g);
    }
  }
  if (ring) for(let i=-2*r;i<=2*r;i++) {
    const d=round(Math.sqrt(1-(i/(2*r))**2)*r*.29);
    if(Math.abs(i)>r) rect(x+i,y-i*.31-d,1,2,base,g);
    rect(x+i,y-i*.31+d,1,4,edge,g);
    rect(x+i,y-i*.31+d+1,1,2,light,g);
  }
}
function skyline(g,seed,bottom,heights,colors) {
  const rng=randomStream(seed);
  let x=0;
  const [ink,side,lit,dim]=colors;
  while(x<g.canvas.width) {
    const h=round(heights*(.25+rng()*.75)),w=6+round(rng()*13),y=bottom-h;
    const isLit=rng()>.28;
    rect(x,y,w,h,ink,g);
    rect(x,y,2,h,side,g);
    if(rng()>.38)rect(x+2,y-3,w/2,3,ink,g);
    if(rng()>.5)rect(x+4,y-9,1,9,ink,g);
    if(isLit) for(let i=1;i<w-2;i+=3) for(let j=2;j<h;j+=4){
      if(rng()<.5) rect(x+i,y+j,2,2,rng()>.72?lit:dim,g);
    }
    x+=w+round(rng()*2);
  }
}
function tower(g,x,y,h) {
  const a='#f83c24',b='#ffb04c',c='#230e33';
  for(let t=0;t<h;t++){
    const w=Math.floor(Math.pow(t/h,3)*h*.22);
    const i=x-w,j=y-h+t;
    rect(i-1,j,2*w+3,1,c,g);
    rect(i,j,1,1,t%10<4?white:a,g);
    rect(x+w,j,1,1,t%10<4?b:a,g);
    if(w>1) rect(i+t%(2*w),j,1,1,b,g);
  }
  for(const t of [.48,.75]) {
    const w=t<.6?4:8;
    rect(x-w,y-h*(1-t),2*w+1,4,c,g);
    rect(x-w,y-h*(1-t),2*w+1,1,b,g);
  }
}
function titleArt() {
  logo=makeLogo();
  const g=surface(W,H), rng=randomStream(57);
  bands(g,[[0,black],[17,'#080824'],[37,'#160e44'],[52,'#321465'],[67,'#621868'],[78,'#ab2061'],[88,'#e03048'],[97,'#f85c2c'],[109,'#ffb434'],[127,black]]);
  const r=49;
  for(let v=-r;v<=r;v++) {
    const w=Math.floor(Math.sqrt(r*r-v*v));
    rect(105-w,66+v,w*2+1,1,v< -34?'#fff0a0':v< -18?'#ffcf54':v< -4?'#ff9830':v<12?'#ff641c':v<28?'#ff3c18':'#da1824',g);
  }
  clouds(g,rng,40,'#321465',7);
  clouds(g,rng,60,'#621868',10);
  clouds(g,rng,80,'#ab2061',16);
  skyline(g,38,132,44,['#641440','#9e1846','#ff703c','#bf3038']);
  titleSky=g.canvas;

  // Matte around the supplied black-backed portrait. Add its four inks
  // over pure black to retain the original dark areas inside the face.
  const p=surface(W,145);
  const path=[[110,8],[119,8],[144,21],[148,37],[161,41],[169,32],[178,43],[176,52],[185,67],[206,56],[206,69],[213,76],[207,89],[221,100],[223,90],[227,113],[235,120],[231,139],[66,139],[68,125],[80,115],[110,119],[114,105],[110,89],[95,89],[87,80],[84,64],[88,50],[84,39],[92,20]];
  p.beginPath();
  for(const [x,y] of path)p.lineTo(x+18,y+1);
  p.closePath();p.fillStyle=black;p.fill();
  portrait=p.canvas;
  const f=surface(W,147);
  tower(f,39,128,77);
  skyline(f,990,135,38,['#160e36','#441850','#ffb044','#ac2850']);
  for(const [x,h,w] of [[0,44,14],[14,28,12],[25,18,27],[52,26,12],[261,24,20],[281,54,15],[298,34,12],[310,46,15]]) {
    const y=132-h;
    rect(x,y,w,h,'#030620',f);
    rect(x+2,y-4,w-6,4,'#030620',f);
    rect(x+4,y-10,1,10,'#030620',f);
    for(let a=1;a<w-1;a+=3)for(let b=3;b<h;b+=4)
      if(rng()>.38)rect(x+a,y+b,2,2,rng()>.5?'#ffc060':'#4c44ac',f);
  }
  rect(0,132,W,15,black,f);
  titleNear=f.canvas;
}
function drawTitle(t) {
  ctx.drawImage(titleSky,0,0);
  twinkle(t,66,0,[[105,66,49]]);
  ctx.drawImage(portrait,0,0);
  ctx.globalCompositeOperation="lighter";
  ctx.drawImage(images["godzilla-eyes"],18,1,256,140);
  ctx.globalCompositeOperation="source-over";
  ctx.drawImage(titleNear,0,0);
  if((t%90)<50) for (const [x,y] of [[39,50],[285,68],[4,78],[314,76]]) rect(x,y,2,2,red);
  ctx.drawImage(logo,0,105);
  for(let i=0;i<3;i++){
    const w=53-6*i;
    rect(87-w,160+3*i,w,1,['#9c1018',red,gold][i]);
    rect(233,160+3*i,w,1,['#9c1018',red,gold][i]);
  }
  center('LUNAR SIEGE',161,'#184484',12);
  center('LUNAR SIEGE',159,white,12);
  const phase=(t+41)%320;
  if(phase<22){
    const a=phase<11?phase:22-phase;
    const x=round((t+41)/320)%2?273:38;
    rect(x-a,114,a*2+1,1,white);rect(x,114-a,1,a*2+1,white);
    disk(x,114,Math.floor(a/3),white);
  }
}
function mountains(g,seed,baseline,height,palette) {
  const rng=randomStream(seed);
  const [dark,mid,bright]=palette;
  for(let i=-40;i<g.canvas.width;i+=21+round(rng()*54)){
    const h=round(height*(.28+rng()*.72));
    let spine=i;
    for(let j=0;j<h;j++){
      const w=round(j*.95+rng()*2);
      spine+=rng()-.55;
      rect(i-w,baseline-h+j,2*w+1,1,dark,g);
      rect(i-w,baseline-h+j,w+(spine-i),1,mid,g);
      for(let k=0;k<w;k+=2)if(rng()>.77)rect(i-w+k,baseline-h+j,2,1,k<w*.53?bright:dark,g);
      rect(i-w,baseline-h+j,1,1,bright,g);
    }
  }
}
function machine(g,x,y,w,h) {
  const rim='#6968ae', deep='#151538', metal='#333476';
  rect(x,y,w,h,deep,g);rect(x+1,y+1,w-2,h-2,metal,g);
  rect(x+2,y+2,w-4,2,rim,g);rect(x+1,y+2,2,h-6,rim,g);
  rect(x+5,y+5,w-8,h-8,deep,g);
  for(let i=8;i<w-8;i+=6){
    rect(x+i,y+7,3,h-12,metal,g);
    rect(x+i,y+7,2,2,i%5?blue:red,g);
  }
}
// Give the second stretch of each route its own skyline. At half camera
// speed this 640-pixel strip spans four screens of walking.
function middleGround(id,near) {
  const g=surface(1280,FLOOR),rng=randomStream(102+id);
  g.drawImage(near,0,0);
  g.translate(640,0);
  g.drawImage(near,0,0);
  if(id===0){
    // Suspension bridge and reflections in the bay.
    const ink='#101038',edge='#504080';
    g.clearRect(0,80,640,132);
    rect(0,181,640,30,ink,g);
    for(let i=0;i<370;i++)rect(rng()*640,182+rng()*29,1+rng()*11,1,rng()<.9?edge:'#dc6638',g);
    for(let x=0;x<640;x++) {
      const y=round(150-55*((x%160-80)/80)**2);
      rect(x,y,1,3,ink,g);
      rect(x,y,1,1,edge,g);
      if(x%10===0)rect(x,y+2,1,159-y,ink,g);
    }
    for(let x=0;x<=640;x+=160){
      rect(x-5,88,10,100,ink,g);rect(x-4,88,2,94,edge,g);
      rect(x-8,92,16,5,ink,g);rect(x-1,85,2,3,red,g);
      rect(x-9,178,18,10,ink,g);
    }
    rect(0,161,640,10,ink,g);
    rect(0,161,640,1,edge,g);
    for(let i=0;i<640;i+=10)rect(i,163,2,1,gold,g);
  } else if(id===1){
    // A partly submerged aqueduct with collapsed spans.
    for(let x=0;x<640;x+=80){
      if(x===160||x===480)continue;
      for(let i=0;i<80;i++) {
        const h=50-Math.floor(Math.sqrt(1600-(i-40)**2));
        rect(x+i,104,1,h,'#161450',g);
        rect(x+i,101,1,3,'#5068c8',g);
        rect(x+i,103+h,1,3,'#352e94',g);
      }
      for(const u of [x,x+80]){
        rect(u-7,117,14,69,'#161450',g);
        rect(u-7,117,3,69,'#352e94',g);
        rect(u-10,139,20,4,'#5348ac',g);
        rect(u-11,186,22,1,'#54c8e8',g);
      }
    }
  } else if(id===2){
    // Climb under a canopy of hanging vines.
    for(let x=0;x<640;x+=6) {
      const y=61+round(9*Math.sin(x*.043)+rng()*9);
      rect(x,34,6,y-34,'#081828',g);
      rect(x,y-4,6,4,'#186040',g);
      if(rng()>.46)continue;
      const h=round(22+rng()*65);
      rect(x,y,1,h,'#183828',g);
      for(let j=0;j<h-3;j+=7){
        const u=x+(j%2?1:-4);
        rect(u,y+j,4,3,'#184c30',g);rect(u+1,y+j+2,2,2,'#348450',g);
      }
    }
  } else if(id===3){
    // Lava channels on the far bank of the rift.
    rect(0,182,640,29,'#821218',g);
    for(let i=0;i<530;i++)rect(rng()*640,182+rng()*29,2+rng()*14,1,rng()<.7?'#d83010':'#f87018',g);
    for(let x=0;x<640;x+=14+round(rng()*27)){
      const h=4+round(rng()*13);
      rect(x,FLOOR-h,36,h,'#48102c',g);
      rect(x,FLOOR-h,36,1,'#fe7020',g);
    }
  } else {
    // Green machinery from the supplied tiles, set into the station wall.
    rect(0,34,640,42,'#121234',g);
    for(let x=0;x<640;x+=32)machine(g,x,38,32,30);
    for(let x=32;x<640;x+=128) {
      machine(g,x-6,64,36,143);
      for(let i=0;i<2;i++)g.drawImage(images['nes-misc'],1+25*(x>>7),1481,24,64,x,71+64*i,24,64);
    }
  }
  return g.canvas;
}
function buildStage(id) {
  const sky=surface(W,H),far=surface(640,FLOOR),near=surface(640,FLOOR),floor=surface(320,29);
  const rng=randomStream(id+32);
  bands(sky,[
    [[0,black],[55,'#080c38'],[83,'#10185c'],[110,'#30247c'],[133,'#842870'],[149,'#d83c50'],[166,'#ff843c'],[179,'#ffd048']],
    [[0,black],[70,'#08082c'],[106,'#181460'],[132,'#283cb0'],[152,'#2874cc'],[168,'#7cdbfc']],
    [[0,black],[63,'#080c1c'],[99,'#102844'],[128,'#08505c'],[152,'#109078'],[182,'#94d84c']],
    [[0,black],[90,'#24082c'],[124,'#580c44'],[148,'#9c183c'],[168,'#de341c'],[180,'#ff8020']],
    [[0,black],[106,'#0c082c'],[154,'#191458'],[184,'#483490']]
  ][id]);
  if(id===0) {
    moon(sky,244,92,39,['#c82c30','#f84c18','#ff9040','#ffcb5c'],15);
    clouds(far,rng,91,'#30247c',18); clouds(far,rng,131,'#842870',28);
    skyline(far,144,190,60,['#441868','#6c205c','#ff9c40','#b44054']);
    tower(near,133,198,102);tower(near,461,205,85);
    skyline(near,301,211,62,['#101038','#211868','#ffae48','#5848ac']);
  } else if(id===1){
    moon(sky,210,95,36,['#542c74','#a44c70','#fc9954','#ffe088'],4,true);
    mountains(far,75,176,54,['#201880','#3448b8','#8498fc']);
    for(let y=174;y<211;y++) {
      rect(0,y,640,1,y<183?'#2068bc':'#183c8c',near);
      for(let j=0;j<34;j++)rect(rng()*640,y,3+rng()*14,1,rng()>.7?'#54c8e8':'#2890c4',near);
    }
    for(let x=0;x<640;x+=64) {
      const h=round(40+rng()*36);
      rect(x,210-h,19,h,'#101050',near);
      rect(x-4,208-h,27,7,'#40348c',near);
      for(let i=0;i<3;i++)rect(x+i*6,218-h,3,h-8,'#303084',near);
    }
  } else if(id===2) {
    moon(sky,99,82,27,['#186444','#608c38','#b4d838','#fcfc9c'],288);
    clouds(far,rng,93,'#102844',18);
    mountains(far,42,184,68,['#103840','#00605c','#34986c']);
    rect(0,181,640,30,'#0c2824',near);
    for(let x=0;x<640;x+=8+round(rng()*18)){
      const h=26+round(rng()*74),c='#0c2824';
      rect(x,211-h,6,h,c,near);
      for(const d of [-1,1]) {
        for (let j=0;j<21;j++) {
          const u=x+3+d*j,v=211-h+Math.floor(j*j/24);
          rect(u,v,1,3+round(rng()*9),c,near);
          rect(u,v,1,2,'#348450',near);
        }
        line(x+3,195,x+d*11,209,'#187040',near);
      }
    }
  } else if(id===3) {
    moon(sky,226,81,42,['#602454','#b02478','#e858a0','#ffa894'],416);
    moon(sky,168,66,13,['#542060','#783080','#c060c0','#f8a8fc'],14);
    mountains(far,92,189,73,['#48102c','#841424','#f04428']);
    rect(0,188,640,23,'#64101c',near);
    for(let x=0;x<640;x+=160)near.drawImage(images.spires,316,0,320,134,x,144,160,67);
  } else {
    moon(sky,167,158,113,['#0c2048','#183aa0','#284cde','#64bcfc'],26);
    for(let x=0;x<640;x+=64) {
      const h=24+round(rng()*40);
      machine(far,x,211-h,64,h);
      if(x%128===0){
        rect(x+4,63,12,155,'#181444',near);
        for(let i=0;i<8;i++)machine(near,x,65+i*19,20,18);
        machine(near,x-6,59,32,17);
        rect(x+6,45,6,14,'#45487c',near);
        rect(x+6,45,6,3,red,near);
      }
    }
    rect(0,193,640,18,'#141035',near);
    for(let x=0;x<640;x+=32)machine(near,x,190,32,21);
  }
  if(id===0 || id===4){
    rect(0,0,W,29,'#161630',floor);
    for(let x=0;x<W;x+=32) {
      if(id===4)machine(floor,x,5,32,23);
      else {
        rect(x+1,7,30,22,'#343454',floor);
        for(let j=0;j<4;j++)rect(x+5,10+j*5,21,2,'#0a0e28',floor);
        rect(x+1,7,30,1,'#69688c',floor);
      }
      rect(x,0,31,4,id===4?'#9078b8':'#6c7098',floor);
      rect(x,0,31,1,'#ccbcfc',floor);
      rect(x,4,32,2,'#303050',floor);
    }
  } else if(id===1) {
    for(let x=0;x<W;x+=32)floor.drawImage(images.ruins,x,0,32,64);
  } else {
    for(let x=0;x<W;x+=16)floor.drawImage(images.rock,x,0,16,29);
    const edge=id===2?['#8ccc50','#18a040','#085428']:['#fff04c','#fc5800','#a81808'];
    for(let x=0;x<W;x++){
      const len=2+rng()*7;
      rect(x,0,1,len+2,edge[2],floor);rect(x,0,1,len,edge[1],floor);rect(x,0,1,2,edge[0],floor);
    }
  }
  terrain={id,sky:sky.canvas,far:far.canvas,near:middleGround(id,near.canvas),floor:floor.canvas};
}
function scene(camera,t) {
  const {id,sky,far,near,floor}=terrain;
  ctx.drawImage(sky,0,0);
  const disks=[[[244,92,39]],[[210,95,36]],[[99,82,27]],[[226,81,42],[168,66,13]],[[167,158,113]]];
  twinkle(t,id===0?82:116,round(camera*.03),disks[id]);
  for(const [img,rate,y] of [[far,.2,0],[near,.5,0],[floor,1,FLOOR]]) {
    const x=-round(camera*rate)%img.width;
    ctx.drawImage(img,x,y);
    if(x+img.width<W)ctx.drawImage(img,x+img.width,y);
  }
  if(id===0 && t%68<38) for(const [x,y] of [[133,96],[461,120]])rect((x-round(camera*.5)+2560)%1280,y,2,2,red);
  if(id===2||id===3)for(let i=1;i<=16;i++){
    const x=(i*87+Math.sin((t+23*i)*.04)*5+4*W-round(camera*.36))%W;
    rect(x,207-(i*31+(t>>1))%104,1,2,id===2?gold:red);
  }
}
