'use strict';
// The positions are world coordinates. Guns are compulsory, unlike patrols.
// A defeated gun opens the next stretch and returns health and beam power.
const levels=[
  {
    name:'TOKYO',area:'TOKYO BAY',boss:'MOGUERA',hp:96,w:19,h:68,
    voice:'TARGET LOCKED. ERASE.',enrage:'SWITCHING TO RAPID FIRE.',
    tip:'JUMP THE LOW SHOTS. GUARD HIGH.',
    reward:'ORBIT OPEN',length:1410,guns:[503,1100],hazards:[],
    waves:[
      [219,'tank'],[360,'bird'],[642,'saucer'],[766,'tank'],
      [893,'runner'],[1015,'bird'],[1250,'tank'],[1340,'saucer']
    ]
  },{
    name:'THALASSA',area:'DROWNED RUINS',boss:'GEZORA',hp:132,w:18,h:93,
    voice:'THE TIDE BRINGS ME A GIFT!',enrage:'LET THE SEA TAKE YOU!',
    tip:'BACK AWAY FROM THE TENTACLE.',
    reward:'LIFE +8',length:1690,guns:[480,990,1460],hazards:[185,644,1160],
    waves:[
      [235,'bird'],[344,'saucer'],[565,'tank'],[640,'bird'],[798,'bird'],
      [865,'saucer'],[1080,'runner'],[1194,'saucer'],[1348,'bird'],[1600,'runner']
    ]
  },{
    name:'VIRIDIA',area:'ACID DELTA',boss:'HEDORAH',hp:144,w:22,h:73,
    voice:'EVERY BREATH FEEDS ME.',enrage:'CHOKE ON MY FUMES!',
    tip:'STEP OUT OF THE ACID SPLASH.',
    reward:'FAST BEAM',length:1740,guns:[534,1040,1512],hazards:[227,694,1164],
    waves:[
      [245,'runner'],[400,'tank'],[490,'saucer'],[685,'runner'],[778,'runner'],
      [969,'bird'],[1120,'tank'],[1220,'saucer'],[1330,'runner'],[1511,'bird'],[1670,'runner']
    ]
  },{
    name:'PYROS',area:'MOLTEN RIFT',boss:'GIGAN',hp:134,w:20,h:68,
    voice:'TRY TO LAND A PUNCH!',enrage:'NOW YOU HAVE MY ATTENTION.',
    tip:'JUMP HIS RUSH. HIT ON THE TURN.',
    reward:'MELEE +1',length:1780,guns:[470,1000,1540],hazards:[194,621,850,1174,1362],
    waves:[
      [215,'saucer'],[350,'runner'],[587,'bird'],[710,'tank'],[825,'runner'],
      [948,'saucer'],[1135,'bird'],[1233,'runner'],[1350,'tank'],[1460,'saucer'],[1654,'bird']
    ]
  },{
    name:'LUNA',area:'LUNAR CITADEL',boss:'KING GHIDORAH',hp:222,w:36,h:84,
    voice:'THREE HEADS. ONE KING.',enrage:'BURN WITH YOUR PLANET!',
    tip:'GUARD THE LIGHTNING. JUMP LOW.',
    reward:'EARTH SAVED',length:2110,guns:[438,915,1392,1873],hazards:[160,594,1104,1510],
    waves:[
      [220,'tank'],[280,'bird'],[426,'saucer'],[594,'runner'],[663,'bird'],[790,'saucer'],
      [1020,'tank'],[1100,'runner'],[1250,'bird'],[1350,'saucer'],[1510,'runner'],[1602,'runner'],
      [1734,'tank'],[1815,'bird'],[1936,'saucer'],[2030,'runner']
    ]
  }
];
const G={mode:'loading',id:0,tick:0,age:0,choice:0,score:0,done:[],camera:0};
const level=()=>levels[G.id];
const upgrade=id=>G.done.includes(id);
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
  checkpoint={where,id:G.id,done:G.done.slice(),score:G.score};
  write(saveKey,checkpoint);
}
function restore() {
  const s=checkpoint;
  G.done=s.done.slice();
  G.score=s.score;
  G.id=s.id;
  if(s.where==='map') openMap();
  else startField(s.id,s.where==='boss',s.where==='midway');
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
function startField(id,atBoss=false,midway=false) {
  G.id=id;
  const l=level();
  if(!terrain || terrain.id!==id)buildStage(id);
  const hp=40+(upgrade(1)?8:0);
  G.p={x:78,y:FLOOR,vy:0,dir:1,step:0,hp,max:hp,energy:100,age:0,combo:0,
    inv:0,hurt:0,action:'',guard:false,block:0,jump:0,queue:0};
  Object.assign(G,{camera:0,tick:0,shake:0,hitStop:0,foes:[],shots:[],fx:[],boss:null,
    gun:0,spawn:0,flash:0,banner:0,hazard:0,warning:null,midway});
  if (atBoss) {
    G.camera=l.length;G.gun=l.guns.length;G.p.x=l.length+78;
    faceBoss();
    return;
  }
  G.schedule=[...l.waves,...l.guns.map(x=>[x,'turret'])].sort((a,b)=>a[0]-b[0]);
  if(midway){
    G.gun=2;
    G.p.x=l.guns[1];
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
  G.foes=[];G.shots=[];G.fx=[];G.warning=null;
  p.action='';p.guard=false;p.dir=1;p.hurt=0;p.inv=0;p.y=FLOOR;p.vy=0;p.energy=100;
  p.hp=p.max;p.moving=false;p.jump=0;p.queue=0;
  const hp=l.hp+(G.id>0&&G.id<4?(G.done.length-1)*6:0);
  G.boss={x:G.camera+244,y:FLOOR-(G.id===4?14:0),w:l.w,h:l.h,dir:-1,hp,max:hp,hit:0,
    act:'pace',move:'',t:0,cycle:0,rage:false};
  save('boss');
  mode('intro');
  sound('roar');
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
  sound('roar');
}
function defeat() {
  G.p.hp=0;G.p.action='';G.p.hurt=9;G.p.inv=0;
  G.shots=[];
  mode('lost');
  sound('fall');
}
