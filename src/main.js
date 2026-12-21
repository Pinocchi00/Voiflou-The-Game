import * as T from 'three';
import {studio} from './stage.js';
import {dragon,breeds} from './dragon.js';
import {shimmer} from './volume.js';
import {match,cycle,step,tick,bounds,dashInterval,castTime} from './logic.js';
import {arena} from './arena.js';
import {combatEffects} from './effects.js';

const $=s=>document.querySelector(s),canvas=$('canvas');
const color=i=>'#'+breeds[i].magic.toString(16).padStart(6,'0');
const pressed=(button,value)=>button.setAttribute('aria-pressed',String(value));
const renderer=(()=>{
 try{return new T.WebGLRenderer({canvas,alpha:true,antialias:true})}
 catch(error){$('#error').hidden=false;throw error}
})();
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
const camera=new T.OrthographicCamera(-1,1,1,-1,.1,95);
const showroom=studio(),models=[],keys=new Set(),taps=new Set(),last=new Map();
const stageEffects=new T.Group();
stageEffects.scale.setScalar(1.7);stageEffects.position.y=.66;showroom.add(stageEffects);
const samples=combatEffects(stageEffects),demoLights=breeds.map(()=>new T.Vector3());
const castLight=new T.PointLight(0xffffff,0,6);showroom.add(castLight);
let previewShot=null;
let selected=0,angle=0,yaw=0,pitch=0,drag=null,effects=true,animate=!matchMedia('(prefers-reduced-motion: reduce)').matches;
let level=null,state=null,seats=[],mode='viewer',elapsed=0,carry=0,previous=0,dirty=true;
const icons=[
 'M18 1A11 11 0 1 0 30 18Q14 24 18 1M23 3L24 8 29 10 24 11 23 16 21 11 17 10 21 8Z',
 'M15 1C19 9 10 9 9 15L6 10C-2 28 17 35 23 25Q30 18 21 9L20 16Q21 9 15 1 M14 16Q23 26 15 28Q10 25 14 16',
 'M15 1H17V8L22 4 23 6 17 11V14L20 12 22 6 24 7 23 11 29 8 30 10 24 14 29 15 28 17 21 15 18 16 28 23 27 25 17 19 17 30 15 30 15 19 5 25 4 23 14 16 4 10 5 8 15 14Z',
 'M18 1L4 18H14L11 31 28 11H17L22 1Z'
];
const views=[...$('#views').children];
function aim(){
 const aspect=innerWidth/innerHeight,game=mode!=='viewer';
 const size=game?Math.max(bounds.z*2+3.1,(bounds.x*2+3.4)/aspect):Math.max(angle===0?11.2:angle===1?7.8:11.2,10.45/aspect);
 const focus=game?0:angle===1?2:1.75;
 const tilt=game?1.062:pitch,spin=game?0:yaw;
 Object.assign(camera,{left:-size*aspect/2,right:size*aspect/2,top:size/2,bottom:-size/2});
 camera.position.set(-Math.sin(spin)*Math.cos(tilt)*31,focus+Math.sin(tilt)*31,Math.cos(spin)*Math.cos(tilt)*31);
 camera.lookAt(0,focus,0);camera.updateProjectionMatrix();dirty=true;
}
function resize(){
 renderer.setPixelRatio(Math.min(1.7,devicePixelRatio));renderer.setSize(innerWidth,innerHeight,false);aim();
}
function view(i){
 angle=i;[yaw,pitch]=[[.62,.39],[0,0],[0,Math.PI/2-.00001]][i];
 views.forEach((v,j)=>pressed(v,i===j));aim();
}
function choose(i){
 previewShot=null;demo.attack=demo.delay=0;
 if(models[selected])showroom.remove(models[selected].root);
 selected=i;const p=breeds[i];models[i]??=dragon(i);showroom.add(models[i].root);
 $('h1').textContent=p.name;$('#type').textContent='0'+(i+1)+'   /   '+p.kind;
 $('#ability').textContent=p.skill+'  ·  '+(i===0?'Dash long':'Dash');
 document.documentElement.style.setProperty('--accent',color(i));
 [...$('#roster').children].forEach((el,j)=>pressed(el,j===i));
 dirty=true;
}
breeds.forEach((p,i)=>{
 const b=document.createElement('button');b.style.setProperty('--tone',color(i));
 b.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="'+icons[i]+'"/></svg>'+p.name;
 b.onclick=()=>choose(i);$('#roster').append(b);
});
views.forEach((v,i)=>v.onclick=()=>view(i));
$('#fx').onclick=()=>{effects=!effects;shimmer.value=Number(effects);pressed($('#fx'),effects);dirty=true};
const demo={phase:0,speed:0,attack:0,delay:0,hp:2,startX:3.3,startZ:0,endX:.7,endZ:0,flashX:-2,flashZ:0};
let running=false;
function setAnimation(value){animate=value;pressed($('#idle'),animate);dirty=true}
$('#idle').onclick=()=>setAnimation(!animate);
$('#run').onclick=()=>{running=!running;pressed($('#run'),running);setAnimation(true)};
$('#lunge').onclick=()=>{demo.delay=dashInterval;setAnimation(true)};
$('#bite').onclick=()=>{
 demo.attack=castTime;setAnimation(true);
 previewShot=match([selected]);previewShot.players[0].dx=-1;
 step(previewShot,[{fire:true}]);
};
function displayMotion(){
 const age=castTime-demo.attack;
 demo.id=selected;
 demo.startX=demo.endX+Math.min(1,(dashInterval-demo.delay)*10)*2.65;
 const projectiles=previewShot?.shots??[];
 for(const q of projectiles){
  q.travel=age*q.speed*1.35;
  q.x=-1.93+q.dx*q.travel;q.z=q.dz*q.travel;
 }
 samples.draw({players:[demo],shots:projectiles},elapsed,demoLights,effects);
 castLight.color.setHex(breeds[selected].magic);
 castLight.position.set(-3.55,1.67,.33);castLight.intensity=10*(demo.attack/castTime)**2;
}
pressed($('#idle'),animate);choose(0);view(0);resize();addEventListener('resize',resize);
canvas.onpointerdown=e=>{
 if(mode!=='viewer')return;
 drag=[e.clientX,e.clientY,yaw,pitch];canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove=e=>{
 if(!drag)return;
 yaw=drag[2]+(e.clientX-drag[0])*.009;pitch=Math.max(0,Math.min(1.57078,drag[3]+(e.clientY-drag[1])*.007));
 angle=0;views.forEach(v=>pressed(v,false));aim();
};
canvas.onlostpointercapture=()=>drag=null;
const ids=()=>seats.map(s=>s.id);
function selectSeat(i,dir){
 const next=cycle(ids(),i,dir);
 if(next===seats[i].id&&seats.length===4){
  const id=(next+dir+4)%4;
  seats.find(s=>s.id===id).id=next;seats[i].id=id;
 }else seats[i].id=next;
 lobby();
}
function lobby(){
 $('#mode').textContent='← Dragons';
 mode='lobby';state=null;$('#notice').hidden=true;$('#lobby').hidden=false;
 $('#seats').replaceChildren();$('#status').replaceChildren();
 for(const [i,s] of seats.entries()){
  const div=document.createElement('div');div.style.setProperty('--tone',color(s.id));
  div.innerHTML='<small>'+s.label+'</small><strong>'+breeds[s.id].name+'</strong>';
  for(const [symbol,label,act] of [['‹','Précédent',()=>selectSeat(i,-1)],['›','Suivant',()=>selectSeat(i,1)],['×','Retirer',()=>{seats.splice(i,1);lobby()}]]){
   const b=document.createElement('button');b.textContent=symbol;b.setAttribute('aria-label',label+' · '+s.label);b.onclick=act;div.append(b);
  }
  $('#seats').append(div);
 }
 $('#start').disabled=!seats.length;
 $('#start').textContent=seats.length===1?'Entraînement solo':seats.length?'Jouer à '+seats.length:'En attente';
 dirty=true;
}
function toggle(){
 if(mode==='viewer'){
 level??=arena();$('#game').hidden=false;$('#viewer').hidden=$('#views').hidden=true;
  lobby();
 }else if(mode==='play'||mode==='end'||mode==='lost'){lobby()}
 else{
  mode='viewer';$('#mode').innerHTML='Arène locale <span>↗</span>';$('#game').hidden=true;$('#viewer').hidden=$('#views').hidden=false;
 }
 $('#mode').blur();aim();
}
function hud(){
 $('#status').innerHTML=state.players.map((p,i)=>'<span style="--tone:'+color(p.id)+'">J'+(i+1)+' · '+breeds[p.id].name+' '+(p.hp===2?'◆':p.hp?'◇':'×')+'</span>').join('');
}
function start(){
 if(!seats.length)return;
 pending.clear();shots.clear();
 mode='play';state=match(ids());carry=finishTime=0;$('#notice').hidden=$('#lobby').hidden=true;$('#mode').textContent='← Sélection';$('#again').hidden=false;
 hud();aim();
}
function notice(msg,lost=false){
 mode=lost?'lost':'end';$('#notice').hidden=false;$('#again').hidden=lost;
 $('#notice h2').textContent=msg;dirty=true;
}
$('#mode').onclick=toggle;$('#start').onclick=$('#again').onclick=start;$('#back').onclick=lobby;
addEventListener('keydown',e=>{
 if(e.code==='Escape'&&!e.repeat){if(mode!=='viewer')toggle();return}
 if(e.code==='Enter'&&document.activeElement?.tagName!=='BUTTON'&&!e.repeat){
  if(mode==='lobby'||mode==='end')start();
 }
 if(!e.repeat)taps.add(e.code);
 keys.add(e.code);
});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();taps.clear()});
function getPads(){
 try{if(navigator.getGamepads)return navigator.getGamepads()}
 catch(error){if(error.name!=='SecurityError')throw error}
 $('#padError').hidden=false;
 return [];
}
function read(){
 const inputs=[],key=k=>Number(keys.has(k)||taps.has(k));
 inputs.push({key:'kb1',label:'Clavier 1',x:key('KeyD')-key('KeyA'),z:key('KeyS')-key('KeyW'),fire:key('KeyF'),dash:key('KeyG')});
 inputs.push({key:'kb2',label:'Clavier 2',x:key('ArrowRight')-key('ArrowLeft'),z:key('ArrowDown')-key('ArrowUp'),fire:key('KeyK'),dash:key('KeyL')});
 taps.clear();
 for(const pad of getPads()){
  if(!pad?.connected)continue;
  const btn=n=>!!pad.buttons[n]?.pressed;
  inputs.push({key:'pad'+pad.index,label:'Manette '+(pad.index+1),x:btn(14)?-1:btn(15)?1:pad.axes[0]||0,z:btn(12)?-1:btn(13)?1:pad.axes[1]||0,fire:btn(0),dash:btn(1),start:btn(9),back:btn(8)});
 }
 return inputs;
}
const pending=new Set(),shots=new Set();
function controls(){
 const all=read(),received=mode;
 if(mode!=='play'){pending.clear();shots.clear()}
 for(const input of all){
  const {key,label,x,fire,dash,start:go,back}=input,old=last.get(key)??{};
  last.set(key,input);
  if(received!==mode)continue;
  if(mode==='viewer'){
   if(go&&!old.start)toggle();
  }else if(back&&!old.back){toggle()}
  else if(mode==='lobby'){
   const i=seats.findIndex(s=>s.key===key);
   if(i<0&&fire&&!old.fire&&seats.length<4){
    seats.push({key,label,id:[selected,0,1,2,3].find(n=>!ids().includes(n))});lobby();
   }else if(i>=0&&dash&&!old.dash){seats.splice(i,1);lobby()}
   else if(i>=0&&Math.abs(x)>.65&&Math.abs(old.x||0)<=.65)selectSeat(i,Math.sign(x));
   if(go&&!old.start)start();
  }else if(mode==='play'){
   if(dash&&!old.dash)pending.add(key);
   if(fire&&!old.fire)shots.add(key);
  }else if(go&&!old.start){if(mode==='end')start();else lobby()}
 }
 const missing=seats.filter(s=>!all.some(c=>s.key===c.key));
 if(missing.length){
  seats=seats.filter(s=>!missing.includes(s));
  if(mode==='play'||mode==='end')notice('Manette déconnectée',true);
  else if(mode==='lobby')lobby();
 }
 return seats.map(s=>all.find(c=>c.key===s.key));
}
let finishTime=0;
function frame(ms){
 const dt=Math.min(.09,(ms-previous)*.001);previous=ms;const inputs=controls();
 if(mode==='viewer'){
  if(animate){
   elapsed+=dt;demo.phase+=dt*22*demo.speed;
   demo.speed+=(Number(running)-demo.speed)*(1-Math.exp(-dt*18));
   demo.delay=Math.max(0,demo.delay-dt);demo.attack=Math.max(0,demo.attack-dt);
  }
  if(demo.attack<=0)previewShot=null;
  if(dirty||animate){models[selected].pose(elapsed,demo);displayMotion();renderer.render(showroom,camera)}
 }else if(dirty||mode==='play'){
  if(mode==='play'){
   carry+=dt;const health=state.players.map(p=>p.hp);
   while(carry>=tick){step(state,inputs.map(c=>({...c,fire:c.fire||shots.has(c.key),dash:pending.has(c.key)})));carry-=tick;pending.clear();shots.clear()}
   if(state.players.some((p,i)=>p.hp!==health[i]))hud();
   if(state.winner!==-2){
    finishTime+=dt;
    for(const hit of state.hits)hit.age+=dt;
    for(const p of state.players){p.speed*=Math.exp(-dt*18);p.delay=Math.max(0,p.delay-dt);p.attack=Math.max(0,p.attack-dt)}
    state.shots.length=0;
    if(finishTime>=.42)notice(state.winner===-1?'Égalité':breeds[state.winner].name+' gagne !');
   }else finishTime=0;
  }
  level.draw(state??{players:[],shots:[]},state?state.time+finishTime:0,effects);renderer.render(level.scene,camera);
 }
 dirty=false;requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
