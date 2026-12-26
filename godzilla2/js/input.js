'use strict';
const keys={ArrowRight:'right',KeyD:'right',ArrowLeft:'left',KeyA:'left',ArrowUp:'up',KeyW:'up',
  ArrowDown:'down',KeyS:'down',KeyC:'down',KeyZ:'punch',KeyJ:'punch',
  KeyX:'kick',KeyK:'kick',Space:'beam',KeyL:'beam',
  Enter:'start',Escape:'pause',KeyP:'pause',KeyM:'mute'};
const activeKeys=new Map(),tapped=new Set();
const held=key=>[...activeKeys.values()].some(list=>list.includes(key));
const pressed=key=>tapped.has(key);
function highlightKeys(){
  for(const el of document.querySelectorAll('[data-key]')) el.classList.toggle('active',held(el.dataset.key));
}
function press(id,list){
  for(const k of list)if(!held(k))tapped.add(k);
  activeKeys.set(id,list);
  highlightKeys();
}
function release(id) { activeKeys.delete(id);highlightKeys() }
function clearKeys() {activeKeys.clear();tapped.clear();highlightKeys()}
const pad=document.querySelector('#pad');
const controls=document.querySelectorAll('#pad,#actions button');
function releaseTouches(){
  // Pointer IDs are numeric. Leave held keyboard keys alone on resize.
  for(const [id,list] of activeKeys){
    if(typeof id!=='number')continue;
    for(const el of controls)if(el.hasPointerCapture(id))el.releasePointerCapture(id);
    activeKeys.delete(id);
    for(const key of list)if(!held(key))tapped.delete(key);
  }
  highlightKeys();
}
function fitTouchViewport(){
  if(!cabinet.classList.contains('touch'))return;
  const v=window.visualViewport;
  // Size the canvas and controls together, including when Safari changes
  // the visible area in several steps during a rotation.
  const width=v?.width??innerWidth, height=v?.height??innerHeight;
  if(!width || !height)return;
  Object.assign(document.body.style,{
    width:width+'px',height:height+'px',
    left:(v?.pageLeft??0)+'px',top:(v?.pageTop??0)+'px'
  });
}
function touchMode(){
  if(!cabinet.classList.contains('touch')){
    cabinet.classList.add('touch');
    fitTouchViewport();
    updateMenu();
  }
}
if(matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints>0)cabinet.classList.add('touch');
fitTouchViewport();
window.addEventListener('resize',fitTouchViewport);
window.addEventListener('pageshow',fitTouchViewport);
window.visualViewport?.addEventListener('resize',fitTouchViewport);
window.visualViewport?.addEventListener('scroll',fitTouchViewport);
window.addEventListener('orientationchange',()=>{
  releaseTouches();
  requestAnimationFrame(fitTouchViewport);
});
new ResizeObserver(releaseTouches).observe(cabinet);

// Pointer events drive gameplay. Cancel Safari's separate native gestures
// before it starts a text loupe, double-tap zoom or two-finger pinch.
function preventGesture(e){if(e.cancelable)e.preventDefault()}
document.addEventListener('touchstart',e=>{
  if(e.touches.length===1 && e.target.closest('#menu button,#menu a'))return;
  preventGesture(e);
  // Canceling touchstart also suppresses the synthetic click on these switches.
  if(e.defaultPrevented && e.target.matches('#switches button'))e.target.click();
},{passive:false});
for(const name of ['touchmove','gesturestart','gesturechange','gestureend','selectstart','contextmenu','dragstart'])
  document.addEventListener(name,preventGesture,{passive:false});
window.addEventListener('keydown',e=>{
  if(!keys[e.code]||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==='Enter' && e.target.closest('#menu') && e.target.matches(':focus-visible'))return;
  e.preventDefault();
  if(e.repeat)return;
  unlockSound();
  if(document.activeElement.closest('#menu'))document.activeElement.blur();
  press(e.code,[keys[e.code]]);
});
window.addEventListener('keyup',e=>release(e.code));
window.addEventListener('pointerdown',e=>{
  unlockSound();
  if(e.pointerType==='touch')touchMode();
},{capture:true});
document.querySelector('#start').addEventListener('click',()=>{
  if(G.mode==='fight')pause();
  else tapped.add('start');
});
document.querySelector('#select').addEventListener('click',()=>{
  if(G.mode==='fight')toggleSound();
  else tapped.add('down');
});
function direction(e) {
  const r=pad.getBoundingClientRect();
  const x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
  const list=[];
  if(Math.abs(x)>.1 && Math.abs(x)>Math.abs(y)*.5)list.push(x>0?'right':'left');
  if(Math.abs(y)>.1 && Math.abs(y)>Math.abs(x)*.5)list.push(y>0?'down':'up');
  press(e.pointerId,list);
}
pad.addEventListener('pointermove',e=>{
  if(activeKeys.has(e.pointerId) && pad.hasPointerCapture(e.pointerId))direction(e);
});
for (const el of controls) {
  el.addEventListener('pointerdown',e=>{
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    if(el===pad)direction(e);
    else press(e.pointerId,[el.dataset.key]);
  });
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])
  window.addEventListener(name,e=>release(e.pointerId));
function suspendGame(){
  clearKeys();
  if(G.mode==='fight')pause();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendGame()});
window.addEventListener('blur',suspendGame);

// Offsets into the locally bundled effects bank, in seconds. Only decoded
// samples are played. The game can run silently if audio is unavailable.
let muted=!!read(saveKey+'.muted'),audioContext,samples;
let bank;
if(location.protocol!=='file:')bank=fetch('art/arcade.wav').then(r=>r.arrayBuffer()).catch(()=>null);
function unlockSound(){
  if(muted)return;
  try{
    if(!audioContext){
      audioContext=new AudioContext();
      if(bank)bank.then(bytes=>bytes&&audioContext.decodeAudioData(bytes)).then(decoded=>samples=decoded).catch(()=>{});
    }
    if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});
  }catch { /* Sound is optional. */ }
}
function toggleSound(){
  muted=!muted;
  write(saveKey+'.muted',muted);
  if(muted)audioContext?.suspend().catch(()=>{});
  else {unlockSound();sound('move')}
  updateMenu();
}
const cues={
  select:[0,.316,1,.38],move:[.01,.06,1.4,.24],start:[0,.32,.78,.39],warn:[.06,.095,.68,.33],
  hit:[.37,.26,1,.64],hurt:[.37,.27,.56,.85],guard:[.37,.15,1.6,.48],pop:[.37,.18,1.15,.36],
  swing:[.38,.12,1.53,.22],fire:[.38,.15,2.1,.33],jump:[.80,.17,1.24,.29],
  beam:[.77,.69,1,.95],boom:[.77,.65,.71,.95],charge:[.02,.27,1.2,.32],
  roar:[1.57,1.48,1,.55],fall:[1.57,1.48,.63,.53]
};
function sound(name){
  if(muted)return;
  const [offset,length,speed,volume]=cues[name];
  if(samples){
    const src=audioContext.createBufferSource(),gain=audioContext.createGain();
    src.buffer=samples;src.playbackRate.value=speed;gain.gain.value=volume;
    src.connect(gain);gain.connect(audioContext.destination);
    const now=audioContext.currentTime;
    gain.gain.setValueAtTime(volume,now+length/speed-.013);
    gain.gain.linearRampToValueAtTime(0,now+length/speed);
    src.start(now,offset,length);
  }else if(!bank){
    const clip=new Audio('art/arcade.wav');
    clip.currentTime=offset;clip.volume=volume;clip.playbackRate=speed;
    clip.play().then(()=>setTimeout(()=>clip.pause(),1000*length/speed)).catch(()=>{});
  }
}
Promise.all([...sheets,...art].map(loadImage)).then(()=>{
  statusText.hidden=true;
  titleArt();title();
  requestAnimationFrame(run);
}).catch(e=>statusText.textContent=e.message);
