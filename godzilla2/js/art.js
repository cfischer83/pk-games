'use strict';
const W = 320, H = 240, FLOOR = 211;
const screenCanvas = document.querySelector('#game');
const ctx = screenCanvas.getContext('2d', {alpha:false});
ctx.imageSmoothingEnabled = false;
const black = '#000000', white = '#fcfcfc', gold = '#ffce44', red = '#ff5848', aqua = '#54fce4', blue = '#80a4fc';
const clamp = (n,a,b) => Math.min(b, Math.max(a,n));
const round = Math.round;
function randomStream(seed) {
  return () => ((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296);
}
function rect(x,y,w,h,c,g=ctx) {
  g.fillStyle = c;
  g.fillRect(round(x),round(y),round(w),round(h));
}
function line(x,y,u,v,c,g=ctx) {
  const steps = Math.max(1,Math.abs(round(u-x)),Math.abs(round(v-y)));
  for (let i=0; i<=steps; i++) rect(x+(u-x)*i/steps,y+(v-y)*i/steps,1,1,c,g);
}
function disk(x,y,r,c,g=ctx) {
  for (let i=-r;i<=r;i++) {
    const a = Math.floor(Math.sqrt(r*r-i*i));
    rect(x-a,y+i,a*2+1,1,c,g);
  }
}
function surface(w,h) {
  const el = document.createElement('canvas');
  el.width=w; el.height=h;
  const g = el.getContext('2d');
  g.imageSmoothingEnabled=false;
  return g;
}
const images = {};
const sheets = ['dragon','flying-dragon','dimetrodon','pterodactyl','robot2','alient-monster','squid','swamp-monster','nes-misc'];
const art = ['tank','explosion','turret','xiliens','spires','rock','ruins','godzilla-eyes'];
function loadImage(name) {
  return new Promise((done,fail) => {
    const img = images[name] = new Image();
    img.onload=done;
    img.onerror=()=>fail(Error('Could not load '+name));
    img.src = (sheets.includes(name)?'img/':'art/')+name+(name==='godzilla-eyes'?'.gif':'.png');
  });
}

// Seven scanlines per character, with an eighth pixel for tracking.
const glyphs = {
  A:'1c3663637f6363',B:'7e63637e63637e',C:'1e33606060331e',D:'7c66636363667c',E:'7f60607c60607f',
  F:'7f60607c606060',G:'1f30606763331f',H:'6363637f636363',I:'3c18181818183c',J:'0f06060606663c',
  K:'63666c786c6663',L:'6060606060607f',M:'63777f6b636363',N:'63737b6f676363',O:'3e63636363633e',
  P:'7e63637e606060',Q:'3e6363636b663d',R:'7e63637e6c6663',S:'3e63603e03633e',T:'7e181818181818',
  U:'6363636363633e',V:'63636363361c08',W:'6363636b7f7763',X:'6363361c366363',Y:'6666663c181818',Z:'7f03060c18307f',
  0:'3e63676b73633e',1:'1838181818187e',2:'3e63030e38607f',3:'7e03061c03633e',4:'0e1e36667f0606',
  5:'7f607e0303633e',6:'1e30607e63633e',7:'7f63060c181818',8:'3e63633e63633e',9:'3e63633f03063c',
  '.':'00000000001818',',':'00000000181830','!':'18181818180018','?':'3e63030e180018',':':'00181800181800',
  '-':'0000003e000000','+':'0018187e181800','/':'0103060c183060',"'":'18183000000000','=':'00007e007e0000',
  '>':'6030180c183060','<':'060c1830180c06','*':'002a1c7f1c2a00','©':'3e415d515d413e'
};
const textSheets = new Map();
function font(c) {
  if (!textSheets.has(c)) {
    const g = surface(180*8,7);
    for (const [char,data] of Object.entries(glyphs)) {
      const x=char.charCodeAt(0)*8;
      for (let i=0;i<7;i++) {
        const bits=parseInt(data.substr(2*i,2),16);
        for (let j=0;j<7;j++) if (bits & (64>>j)) rect(x+j,i,1,1,c,g);
      }
    }
    textSheets.set(c,g.canvas);
  }
  return textSheets.get(c);
}
function print(str,x,y,c=white,step=8,scale=1) {
  const f=font(c);
  for (let i=0;i<str.length;i++) {
    const n=str.charCodeAt(i);
    if (n!==32) ctx.drawImage(f,n*8,0,7,7,round(x)+i*step*scale,round(y),7*scale,7*scale);
  }
}
function center(str,y,c=white,step=8,scale=1,x=160) {
  print(str,x-((str.length-1)*step+7)*scale/2,y,c,step,scale);
}
function pointer(x,y,c=gold) {
  for (let j=-4;j<=4;j++) rect(x,y+j,8-2*Math.abs(j)+1,1,c);
}
function box(x,y,w,h,c=blue) {
  rect(x,y,w,h,black);
  rect(x+2,y+2,w-4,h-4,c);
  rect(x+3,y+3,w-6,h-6,black);
  for (const i of [x+1,x+w-5]) for (const j of [y+1,y+h-5]) rect(i,j,4,4,white);
}

// Original block lettering. Build a one-bit mask, then light the top and
// left edges, cut in shadows and step the extruded face into the distance.
function makeLogo() {
  const shapes = {
    G:['01111110','11111111','11100111','11100000','11101111','11101111','11100111','11100111','11111111','01111110'],
    O:['01111110','11111111','11100111','11100111','11100111','11100111','11100111','11100111','11111111','01111110'],
    D:['11111100','11111110','11100111','11100111','11100111','11100111','11100111','11100111','11111110','11111100'],
    Z:['11111111','11111111','00000111','00001110','00011100','00111000','01110000','11100000','11111111','11111111'],
    I:Array(10).fill('111'),
    L:[...Array(8).fill('1110000'),'1111111','1111111'],
    A:['00111100','01111110','11100111','11100111','11100111','11111111','11111111','11100111','11100111','11100111'],
    2:['011111110','111111111','111000111','000000111','000011111','001111110','011110000','111000000','111111111','111111111']
  };
  const g=surface(320,55), face=surface(320,55);
  const letters='GODZILLA2';
  const mask=new Set();
  let left=0;
  for(const ch of letters) {
    const pat=shapes[ch], last=ch==='2';
    if(last) left+=4;
    const h=last?40:34;
    for(let j=0;j<h;j++){
      const row=pat[Math.floor(j*10/h)];
      for(let i=0;i<row.length*4;i++){
        if (row[i>>2]==='1') mask.add((j+40-h)*320 + left+i+Math.floor((h-j)/5));
      }
    }
    left+=pat[0].length*4+3;
  }
  for(const k of mask) {
    const y=k/320|0, x=k%320;
    let c=y<8?'#fff9bd':y<13?'#ffe24a':y<18?'#ffb020':y<23?'#ff8414':y<28?'#ff5614':y<34?'#f42810':'#cf1018';
    if (!mask.has(k+320)||!mask.has(k+1)) c='#8e0418';
    if (!mask.has(k-320)||!mask.has(k-1)) c=y<21?'#fffce4':'#ffb64a';
    rect(x,y,1,1,c,face);
  }
  function layer(c,dx,dy,spread) {
    for(const k of mask) rect((k%320)+dx-spread,(k/320|0)+dy-spread,spread*2+1,spread*2+1,c,g);
  }
  const x=round((320-left)/2)+1;
  layer(black,x-3,10,3);
  layer(black,x,4,3);
  layer('#721432',x-3,9,1);
  layer('#410c2c',x-2,8,1);
  layer(black,x,4,1);
  g.drawImage(face.canvas,x,4);
  return g.canvas;
}
