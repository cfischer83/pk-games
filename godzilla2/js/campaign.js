'use strict';
// The positions are world coordinates. Guns are compulsory, unlike patrols.
// A defeated gun opens the next stretch and returns health and beam power.
const levels=[
  {
    name:'TOKYO',area:'TOKYO BAY',boss:'MOGUERA',hp:96,w:19,h:68,
    voice:'TARGET LOCKED. ERASE.',enrage:'SWITCHING TO RAPID FIRE.',
    tip:'JUMP THE LOW SHOTS. GUARD HIGH.',
    reward:'ORBIT OPEN',length:2820,guns:[503,1150,1810,2460],hazards:[],
    waves:[
      [219,'tank'],[360,'bird'],[646,'interceptor'],[766,'tank'],[917,'runner'],[1030,'bird'],
      [1290,'dart'],[1390,'dart'],[1550,'saucer'],[1660,'tank'],
      [1920,'interceptor'],[2060,'cruiser'],[2230,'dart'],[2310,'bird'],
      [2590,'tank'],[2680,'interceptor'],[2810,'dart']
    ]
  },{
    name:'THALASSA',area:'DROWNED RUINS',boss:'GEZORA',hp:132,w:18,h:93,
    voice:'THE TIDE BRINGS ME A GIFT!',enrage:'LET THE SEA TAKE YOU!',
    tip:'BACK AWAY FROM THE TENTACLE.',
    reward:'LIFE +8',length:3380,guns:[480,1150,1780,2410,3060],hazards:[185,702,1380,2010,2650,3180],
    waves:[
      [235,'bird'],[360,'rotor'],[625,'cruiser'],[800,'rotor'],[940,'rotor'],[1080,'saucer'],
      [1280,'runner'],[1440,'bird'],[1580,'dart'],[1700,'bird'],
      [1900,'cruiser'],[2090,'tank'],[2200,'rotor'],[2310,'rotor'],
      [2530,'interceptor'],[2700,'saucer'],[2850,'bird'],[2970,'dart'],
      [3160,'cruiser'],[3310,'rotor']
    ]
  },{
    name:'VIRIDIA',area:'ACID DELTA',boss:'HEDORAH',hp:144,w:22,h:73,
    voice:'EVERY BREATH FEEDS ME.',enrage:'CHOKE ON MY FUMES!',
    tip:'STEP OUT OF THE ACID SPLASH.',
    reward:'FAST BEAM',length:3480,guns:[534,1190,1840,2510,3180],hazards:[227,710,1350,2070,2660,3240],
    waves:[
      [245,'runner'],[388,'pod'],[652,'rotor'],[770,'pod'],[918,'runner'],[1040,'bird'],
      [1300,'tank'],[1460,'saucer'],[1580,'pod'],[1690,'pod'],[1800,'bird'],
      [1970,'runner'],[2090,'runner'],[2260,'rotor'],[2380,'pod'],
      [2650,'dart'],[2750,'pod'],[2860,'bird'],[3010,'runner'],[3130,'rotor'],
      [3310,'pod'],[3440,'runner']
    ]
  },{
    name:'PYROS',area:'MOLTEN RIFT',boss:'GIGAN',hp:134,w:20,h:68,
    voice:'TRY TO LAND A PUNCH!',enrage:'NOW YOU HAVE MY ATTENTION.',
    tip:'JUMP HIS RUSH. HIT ON THE TURN.',
    reward:'MELEE +1',length:3560,guns:[470,1130,1830,2520,3240],hazards:[194,621,866,1340,1560,2000,2290,2750,3000,3375],
    waves:[
      [215,'interceptor'],[355,'runner'],[600,'dart'],[697,'dart'],[810,'dart'],[978,'bird'],
      [1250,'cruiser'],[1410,'interceptor'],[1520,'tank'],[1700,'runner'],
      [1940,'saucer'],[2040,'bird'],[2180,'dart'],[2310,'interceptor'],[2440,'dart'],
      [2640,'runner'],[2760,'runner'],[2900,'bird'],[3010,'cruiser'],[3160,'interceptor'],
      [3350,'dart'],[3450,'bird'],[3550,'dart']
    ]
  },{
    name:'LUNA',area:'LUNAR CITADEL',boss:'KING GHIDORAH',hp:222,w:36,h:84,
    voice:'THREE HEADS. ONE KING.',enrage:'BURN WITH YOUR PLANET!',
    tip:'GUARD THE LIGHTNING. JUMP LOW.',
    reward:'EARTH SAVED',length:4220,guns:[438,1090,1780,2480,3160,3870],hazards:[160,594,886,1270,1540,2000,2280,2690,2960,3350,3610,4040],
    waves:[
      [220,'tank'],[310,'interceptor'],[580,'runner'],[710,'rotor'],[860,'cruiser'],[990,'dart'],
      [1200,'tank'],[1310,'bird'],[1460,'saucer'],[1580,'runner'],[1710,'dart'],
      [1910,'interceptor'],[2040,'interceptor'],[2170,'cruiser'],[2340,'rotor'],
      [2600,'dart'],[2700,'runner'],[2840,'pod'],[2950,'bird'],[3070,'saucer'],
      [3290,'runner'],[3410,'runner'],[3560,'tank'],[3650,'interceptor'],[3790,'rotor'],
      [3990,'cruiser'],[4120,'dart'],[4220,'interceptor']
    ]
  }
];
const G={mode:'loading',id:0,tick:0,age:0,choice:0,score:0,done:[],camera:0};
const level=()=>levels[G.id];
const upgrade=id=>G.done.includes(id);
function pkAnalytics(action) {
  // Keep each world's number stable across all six routes.
  const number=String(G.id+1);
  try {
    window.gtag?.('event','PlayGodzilla2',{
      game_action:action,
      game_level:number,
      game_difficulty:'normal',
      game_details:'normal:level'+number+':'+action
    });
  } catch { /* A blocked tag must never interrupt the game. */ }
}
const saveKey='pk.godzilla2.lunar.v1';
function read(key) {
  try { return JSON.parse(localStorage.getItem(key)) } catch {return null}
}
function write(key,value) {
  try { localStorage.setItem(key,JSON.stringify(value)) } catch { /* Private mode: session checkpoints still work. */ }
}
function validSave(s) {
  return s && ['map','field','boss','midway'].includes(s.where) && Number.isInteger(s.id) && levels[s.id] &&
    Number.isFinite(s.score) && Array.isArray(s.done) && s.done.every(id=>Number.isInteger(id)&&id>=0&&id<4);
}
let checkpoint=read(saveKey);
if(!validSave(checkpoint)) checkpoint=null;
let best=Number(read(saveKey+'.best'))||0;
function save(where) {
  checkpoint={where,id:G.id,done:G.done.slice(),score:G.score,gun:G.gun};
  write(saveKey,checkpoint);
}
function restore() {
  const s=checkpoint;
  G.done=s.done.slice();
  G.score=s.score;
  G.id=s.id;
  if(s.where==='map') openMap();
  else startField(s.id,s.where==='boss',s.where==='midway'?(s.gun||2):0);
}
function mode(next) {
  G.mode=next;G.age=0;G.choice=0;
  clearKeys();
  updateMenu();
}
function newRun() {
  G.score=0;
  G.done=[];
  startField(0);
}
function openMap(){
  G.routes=[1,2,3].filter(id=>!upgrade(id));
  if(!G.routes.length)G.routes=[4];
  save('map');
  mode('map');
}
function startField(id,atBoss=false,midway=0) {
  G.id=id;
  const l=level();
  if(!terrain || terrain.id!==id)buildStage(id);
  const hp=40+(upgrade(1)?8:0);
  G.p={x:78,y:FLOOR,vy:0,dir:1,step:0,hp,max:hp,energy:100,age:0,combo:0,
    inv:0,hurt:0,action:'',guard:false,block:0,jump:0,queue:0};
  Object.assign(G,{camera:0,tick:0,shake:0,hitStop:0,foes:[],shots:[],fx:[],boss:null,
    drops:[],kills:0,gun:0,spawn:0,flash:0,banner:0,hazard:0,warning:null,midway});
  pkAnalytics('start');
  if (atBoss) {
    G.camera=l.length;G.gun=l.guns.length;G.p.x=l.length+78;
    faceBoss();
    return;
  }
  G.schedule=[...l.waves,...l.guns.map(x=>[x,'turret'])].sort((a,b)=>a[0]-b[0]);
  if(midway){
    G.gun=clamp(midway,1,l.guns.length-1);
    G.p.x=l.guns[G.gun-1];
    G.camera=G.p.x-95;
    G.schedule=G.schedule.filter(([x])=>x>G.p.x);
    G.hazard=l.hazards.filter(x=>x<G.p.x).length;
    G.p.inv=65;
  } else save('field');
  mode('fight');
  sound('start');
}
function faceBoss(){
  const l=level(), p=G.p;
  G.foes=[];G.shots=[];G.fx=[];G.drops=[];G.warning=null;
  G.entrance=0;G.fastIntro=false;G.shake=0;G.hitStop=0;
  p.action='';p.guard=false;p.dir=1;p.hurt=0;p.inv=0;p.block=0;p.energy=100;
  p.hp=p.max;p.moving=false;p.jump=0;p.queue=0;
  const hp=l.hp+(G.id>0&&G.id<4?(G.done.length-1)*6:0);
  // Include the full forward extent of the entrance poses, even Ghidorah's heads.
  const start=G.camera+W+Math.max(...bossFrames[G.id].map(frame=>frame[4]))+2;
  G.boss={x:start,start,y:FLOOR-(G.id===4?46:0),w:l.w,h:l.h,dir:-1,hp,max:hp,hit:0,
    act:'pace',move:'',t:0,cycle:0,rage:false};
  save('boss');
  mode('intro');
  sound('roar');
}
function enterBoss(){
  const b=G.boss,p=G.p;
  G.tick++;
  if(p.y<FLOOR){
    p.vy+=.185;
    p.y=Math.min(FLOOR,p.y+p.vy);
    if(p.y===FLOOR)p.vy=0;
  }
  // A skip speeds up the approach without teleporting a half-visible boss.
  G.entrance+=G.fastIntro?4:1;
  const t=Math.min(1,G.entrance/90);
  b.x=b.start+(G.camera+244-b.start)*t;
  if(G.id===1)b.y=FLOOR-6+6*Math.cos(3*Math.PI*t);
  if(G.id===4)b.y=FLOOR-46+32*t+6*Math.sin(2*Math.PI*t);
  if(G.entrance>=120 && p.y===FLOOR)mode('fight');
}
function score(n) {
  G.score+=n;
  if (G.score>best) { best=G.score;write(saveKey+'.best',best) }
}
function finishStage() {
  score(3000+G.p.hp*100);
  G.done.push(G.id);
  G.shots=[];
  G.p.action='';G.p.moving=false;G.p.guard=false;G.p.hurt=0;
  if(G.id===4) {checkpoint=null;write(saveKey,null)}
  else save('map');
  mode('clear');
  pkAnalytics('win');
  sound('roar');
}
function defeat() {
  Object.assign(G.p,{hp:0,action:'',hurt:9,inv:0,guard:false,block:0,moving:false,vy:0});
  G.shots=[];G.drops=[];G.fx=[];G.warning=null;G.flash=0;G.shake=0;G.hitStop=0;
  G.sinkFrom=G.p.y;
  G.nextBlast=1;
  mode('dying');
  pkAnalytics('lose');
  sound('fall');
}
function sinkPlayer() {
  // Hold the same pose even on an airborne defeat. Finish below the floor
  // with enough time for the last explosion to fade before the retry menu.
  const p=G.p;
  const height=hurtFrames[1][3]/2;
  p.y=G.sinkFrom+(FLOOR+height-G.sinkFrom)*clamp((G.age-18)/258,0,1);
  particles();
  if(G.age===G.nextBlast && G.age<270) {
    const top=p.y-height;
    const y=top+Math.random()*Math.min(height-4,FLOOR-top);
    const x=p.x+p.dir*(Math.random()*19-(p.y-y<32?14:8));
    burst(x,y);
    sound('pop');
    G.nextBlast+=6+Math.floor(Math.random()*13);
  }
  if(G.age>=300)mode('lost');
}
