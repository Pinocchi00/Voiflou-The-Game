import test from 'node:test';
import assert from 'node:assert/strict';
import {motion} from '../src/motion.js';
import {attacks,blend,body,bounds,cycle,dashInterval,dashReach,dashTime,fallTime,gap,match,obstacles,radius,rockRadius,step,tick,walk} from '../src/logic.js';
const events=[];
/** Advances the match, keeps its events in `events` and returns the number of steps played. */
function run(m,s,inputs=[]){for(let i=0;i<Math.round(s/tick);i++){step(m,inputs);events.push(...m.events.splice(0))}}
const place=(p,x,z,dx=1,dz=0)=>Object.assign(p,{x,z,dx,dz,lastX:x,lastZ:z,heading:Math.atan2(dz,-dx),aim:Math.atan2(dz,dx)});
const near=(a,b,e,text)=>assert.ok(Math.abs(a-b)<=e,`${text??''} ${a} au lieu de ${b} ± ${e}`);
const count=type=>events.filter(e=>e.type===type).length;
test.beforeEach(()=>events.length=0);

test('1 à 4 humains, aucun bot, sélection unique',()=>{
 for(let n=1;n<5;n++)assert.equal(match([0,1,2,3].slice(0,n)).players.length,n);
 assert.throws(()=>match([0,0]));assert.throws(()=>match([]));
 assert.equal(cycle([0,1,2],0,1),3);assert.equal(cycle([0,1,2,3],0,-1),0);
});
test('le solo est un entraînement : cibles inoffensives qui reviennent, jamais de fin',()=>{
 const m=match([0],true),[p,...targets]=m.players;
 assert.equal(targets.length,2);assert.equal(match([0,1],true).players.length,2);
 const q=targets[0];place(p,q.x+3,q.z,-1,0);
 for(let k=0;k<2;k++){run(m,.02,[{fire:true}]);run(m,1.1)}
 assert.equal(q.hp,0);assert.equal(count('out'),1);
 run(m,1.2);assert.equal(q.hp,2);assert.equal(count('back'),1);
 run(m,4);assert.equal(m.winner,-2);assert.equal(p.hp,2);
 assert.ok(events.every(e=>e.type!=='shot'||e.id===p.id));
});
test('les bords arrêtent un dragon qui court et tire',()=>{
 const m=match([0]);run(m,6,[{x:1,z:0,fire:true,dash:true}]);
 assert.equal(m.winner,-2);assert.ok(m.players[0].x<=bounds.x-radius);assert.ok(m.players[0].x>12);
});
test('deux impacts distincts, même avec le souffle ou la salve',()=>{
 for(let id=0;id<4;id++){
  const m=match([id,(id+1)%4]);m.players[0].x=-1;m.players[1].x=1;
  step(m,[{fire:true}]);run(m,.5);assert.equal(m.players[1].hp,1);assert.equal(m.winner,-2);
  run(m,1);step(m,[{fire:true}]);run(m,.5);assert.equal(m.winner,id);
 }
});
test('un rocher arrête un éclair et le dash de face',()=>{
 const m=match([3,1]);m.players[0].x=-6;m.players[1].x=-1;
 m.players.forEach(p=>p.z=-2.35);step(m,[{fire:true}]);step(m,[{dash:true}]);run(m,.6);
 assert.equal(m.players[1].hp,2);assert.ok(m.players[0].x<=-5.52);
});
test('un dash qui frôle un rocher glisse le long au lieu de s’arrêter',()=>{
 const m=match([1]),p=m.players[0],[a,b]=obstacles[0];place(p,a-3,b+1.1);
 step(m,[{dash:true}]);run(m,dashTime);
 assert.ok(p.x>a-.4,'bloqué à '+p.x);assert.ok(Math.hypot(p.x-a,p.z-b)>=rockRadius+radius-1e-6);
});
test('traversée en dash, recharge et pas de dégâts',()=>{
 const m=match([0,3]);m.players[0].x=-1;m.players[1].x=1;
 step(m,[{dash:true},{fire:true}]);run(m,.19);const p=m.players[0];assert.equal(p.hp,2);assert.ok(p.x>1);
 step(m,[{dash:true}]);assert.equal(p.dash,0);
});
test('chaque dash a une longueur fixe et finit à la vitesse de course',()=>{
 for(let id=0;id<4;id++){
  const m=match([id]),p=m.players[0];place(p,-3,.6);
  step(m,[{x:1,dash:true}]);const from=p.startX;let before=p.x;
  while(p.dash){before=p.x;step(m,[{x:1}])}
  near(p.x-from,dashReach[id],.06,'longueur');
  near((p.x-before)/tick,walk.speed,.45,'vitesse de sortie');
  const exit=p.x;run(m,.1,[{x:1}]);near((p.x-exit)/.1,walk.speed,.1,'course après le dash');
 }
});
test('un appui sur dash juste avant la recharge est retenu, trop tôt il est ignoré',()=>{
 for(const [early,kept] of [[.1,true],[.3,false]]){
  const m=match([1]),p=m.players[0];step(m,[{dash:true}]);run(m,dashInterval-early);
  step(m,[{dash:true}]);assert.equal(p.dash,0);run(m,early+.02);assert.equal(p.dash>0,kept);
 }
});
test('gauche, dash, droite, tir : la tête part la première, le tir sort à la fin du dash',()=>{
 const m=match([0]),p=m.players[0];place(p,3,.6,-1,0);
 run(m,.25,[{x:-1}]);step(m,[{x:-1,dash:true}]);run(m,.05,[{x:-1}]);
 step(m,[{x:1,fire:true}]);
 assert.equal(m.shots.length,0);assert.ok(Math.abs(p.look)>2,'la tête vise déjà à droite');assert.ok(p.dashX<0,'le dash garde sa direction');
 let wait=0;while(!m.shots.length&&wait<60){step(m,[{x:1}]);wait++}
 assert.ok(wait*tick<=dashTime,'tir retardé de '+wait*tick);assert.equal(m.shots[0].dx,1);
 run(m,.1,[{x:1}]);assert.ok(p.vx>.9*walk.speed*.9,'demi-tour lent : '+p.vx);
 assert.equal(m.shots.length,1,'un seul tir par appui');
});
test('le stick dose la vitesse et la diagonale ne va pas plus vite',()=>{
 const pace=input=>{const m=match([0]),p=m.players[0];place(p,0,.8);run(m,.3,[input]);return Math.hypot(p.vx,p.vz)};
 assert.equal(pace({x:.12}),0);near(pace({x:1}),walk.speed,.02);near(pace({x:.72,z:.72}),walk.speed,.02);near(pace({x:1,z:1}),walk.speed,.02);
 const half=pace({x:.5});assert.ok(half>.4*walk.speed&&half<.65*walk.speed);
});
test('le corps tourne vite, la visée tout de suite, la foulée suit la distance',()=>{
 const m=match([0]),p=m.players[0];place(p,0,.8);run(m,.2,[{x:1}]);const before=p.heading,phase=p.phase;
 step(m,[{x:0,z:1,fire:true}]);assert.ok(p.phase>phase);assert.equal(m.shots[0].dz,1);
 assert.ok(Math.abs(p.heading-before)<1);assert.ok(Math.abs(p.heading-before)>.01);
 run(m,.12,[{z:1}]);near(Math.abs(p.heading-before),Math.PI/2,.12,'virage');
 run(m,.3);const still=p.phase;run(m,.3);near(p.phase,still,.01,'pattes à l’arrêt');
});
test('le corps touché suit le dragon affiché, du museau à la base de la queue',()=>{
 const p=place(match([0]).players[0],0,0);
 near(gap(p,body.front+.2,0),.2,1e-9);near(gap(p,-body.back-.2,0),.2,1e-9);near(gap(p,.3,.4),.4,1e-9);
 place(p,0,0,0,1);near(gap(p,0,body.front+.2),.2,1e-9);near(gap(p,.7,0),.7,1e-9);
 const fired=z=>{const m=match([2,0]);place(m.players[1],1,z,0,1);m.shots=[{x:-1,z:0,dx:1,dz:0,remaining:4,owner:2,size:.11,speed:14,ray:0,travel:0,bounces:0}];run(m,.3);return m.players[1].hp};
 assert.equal(fired(-.6),1);assert.equal(fired(.6),1);assert.equal(fired(1.4),2);
});
test('l’aide à la visée corrige le pouce, jamais un mauvais choix',()=>{
 const angle=(z,change=()=>{},assist)=>{const m=match([0,1]);place(m.players[0],-2.5,.9);place(m.players[1],2.5,.9+z);change(m.players[1]);step(m,[{fire:true,assist}]);return Math.atan2(m.shots[0].dz,m.shots[0].dx)};
 near(angle(.5),Math.atan2(.5,5),.02,'presque bon');near(angle(1),attacks[0].assist,1e-9,'correction plafonnée');
 assert.equal(angle(3),0);assert.equal(angle(-6),0);
 assert.equal(angle(.5,p=>p.hp=0),0);assert.equal(angle(.5,p=>p.dash=.1),0);
 near(angle(1.6,undefined,.36),Math.atan2(1.6,5),.02,'clavier');
 const m=match([0,1]),[a,b]=obstacles[0];place(m.players[0],a-3,b);place(m.players[1],a+3,b+.3);step(m,[{fire:true}]);
 assert.equal(m.shots[0].dz,0,'pas à travers un rocher');
});
test('Volt annonce son éclair puis fige sa visée',()=>{
 const m=match([3]),p=m.players[0],kit=attacks[3];place(p,0,.8);
 step(m,[{fire:true}]);assert.equal(m.events[0].type,'charge');assert.equal(m.shots.length,0);
 run(m,kit.charge-kit.lock+.01,[{z:1}]);run(m,kit.lock+.02,[{x:-1}]);
 assert.equal(m.shots.length,1);near(m.shots[0].dz,1,1e-6,'visée figée');
});
test('Volt qui dashe en pleine charge vise de nouveau à la sortie',()=>{
 for(let wait=0;wait<attacks[3].charge/tick;wait++){
  const m=match([3]);place(m.players[0],0,.8);step(m,[{x:1,fire:true}]);for(let i=0;i<wait;i++)step(m,[{x:1}]);
  if(m.shots.length)continue;
  step(m,[{z:1,dash:true}]);run(m,.4,[{z:1}]);
  const shot=events.find(e=>e.type==='shot');events.length=0;near(shot.dz,1,1e-6,'dash après '+wait+' pas');
 }
});
test('le souffle de Braise suit le stick et s’arrête avec un dash',()=>{
 const m=match([1]),p=m.players[0];place(p,0,.8);
 step(m,[{fire:true}]);run(m,.12);const first=m.shots.at(-1);run(m,.15,[{z:1}]);const last=m.shots.at(-1);
 assert.ok(first.dx>.9);assert.ok(last.dz>.9);
 step(m,[{z:-1,dash:true}]);const total=p.ray;run(m,.3);assert.equal(p.ray,total);
});
test('le feu de Braise brûle les tirs adverses devant elle, jamais dans son dos',()=>{
 for(const id of [0,2,3])for(const [from,safe] of [[1,true],[-1,false]]){
  const m=match([1,id]),[p,q]=m.players;place(p,0,.8);place(q,from*8.5,.8,-from,0);
  step(m,[{fire:true}]);run(m,.2);assert.ok(p.hold>0);
  step(m,[{},{fire:true}]);run(m,.55,[{fire:true}]);
  assert.equal(p.hp===2,safe,'tir de '+id+(safe?' de face':' de dos'));
  // Side crystals may fly past her and burn further on: only the space behind her matters.
  const burns=events.filter(e=>e.type==='burn');
  assert.ok(burns.every(e=>e.id===id&&e.by===1&&e.x>.4));if(safe)assert.ok(burns.length);
  events.length=0;
 }
});
test('un tir adverse ne brûle ni les autres tirs ni son propre camp',()=>{
 const m=match([0,2]);place(m.players[0],-3,.8);place(m.players[1],3,.8,-1,0);
 step(m,[{fire:true},{fire:true}]);run(m,.6);assert.equal(count('burn'),0);
 assert.ok(m.players.every(p=>p.hp===1),'les tirs croisés touchent tous les deux');
});
test('un cristal rebondit une fois, puis se brise',()=>{
 const m=match([2]);place(m.players[0],bounds.x-2,.5);step(m,[{fire:true}]);assert.equal(m.shots.length,3);
 run(m,1.6);assert.equal(count('bounce'),3);assert.equal(m.shots.length,0);
 assert.equal(count('wall')+count('fade'),3);
});
test('chaque impact est annoncé une fois, l’arrêt sur image retient les appuis',()=>{
 const m=match([0,1]);place(m.players[0],-1.5,.8);place(m.players[1],1.5,.8,-1,0);
 step(m,[{fire:true}]);
 while(!m.freeze){step(m,[]);events.push(...m.events.splice(0))}
 assert.equal(count('shield'),1);assert.equal(events.at(-1).id,1);assert.equal(events.at(-1).by,0);
 const time=m.time,x=m.players[0].x;step(m,[{dash:true}]);
 assert.equal(m.time,time);assert.equal(m.players[0].x,x);
 run(m,.08);assert.ok(m.players[0].dash>0,'dash perdu pendant l’impact');assert.equal(count('shield'),1);
});
test('le vainqueur garde la main et ne peut plus rien perdre',()=>{
 const m=match([0,2]);place(m.players[0],-1.5,.8);place(m.players[1],1.5,.8,-1,0);m.players[1].hp=1;
 m.shots=[{x:.6,z:.8,dx:-1,dz:0,remaining:5,owner:2,size:.2,speed:2.4,ray:0,travel:0,bounces:0}];
 step(m,[{fire:true}]);run(m,.6);assert.equal(m.winner,0);assert.equal(m.players[0].hp,2);assert.ok(m.over>0);
 const x=m.players[0].x;run(m,.4,[{x:-1}]);assert.ok(m.players[0].x<x-1);assert.equal(m.players[0].hp,2);
 run(m,fallTime);assert.equal(count('gone'),1);
});
test('égalité simultanée et partie à trois après élimination',()=>{
 const m=match([0,1]);m.players.forEach(p=>p.hp=1);
 m.shots=m.players.map(p=>({x:p.x,z:0,dx:1,dz:0,remaining:2,owner:1-p.id,size:.1,speed:1,ray:0,travel:0}));
 step(m,[]);assert.equal(m.winner,-1);
 const n=match([1,2,3]);n.players[0].hp=0;step(n,[]);assert.equal(n.winner,-2);
});
test('l’affichage glisse entre deux calculs, sans tour complet en passant l’angle ±π',()=>{
 const m=match([0]),p=m.players[0];place(p,0,.8,1,.02);run(m,.2,[{x:1,z:.02}]);
 for(let i=0;i<40;i++){
  step(m,[{x:1,z:i<20?-.3:.3}]);
  blend(m,.5);near(p.viewX,(p.x+p.lastX)/2,1e-9);assert.ok(Math.abs(p.view-p.lastHeading)<.3);
 }
 blend(m,0);assert.equal(p.viewX,p.lastX);blend(m,1);assert.equal(p.viewX,p.x);
});
test('deux minutes de touches au hasard : jamais dans un rocher, hors du terrain ou dans un état impossible',()=>{
 let seed=3;const random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
 for(let round=0;round<12;round++){
  const m=match([0,1,2,3]);let inputs=[];
  for(let t=0;t<10/tick;t++){
   if(t%9===0)inputs=m.players.map(()=>({x:random()*2-1,z:random()*2-1,fire:random()<.2,dash:random()<.2}));
   step(m,inputs);
   assert.ok(m.shots.length<200);
   for(const p of m.players){
    for(const [key,value] of Object.entries(p))assert.ok(typeof value==='string'||Number.isFinite(value),key+' = '+value);
    assert.ok(Math.abs(p.x)<=bounds.x&&Math.abs(p.z)<=bounds.z);
    for(const [a,b] of obstacles)assert.ok(Math.hypot(p.x-a,p.z-b)>rockRadius+radius-.02,'dans un rocher');
    assert.ok(p.hp>=0&&p.hp<=2);
   }
  }
 }
});
test('une manche sans rochers laisse passer dragons et cristaux',()=>{
 const m=match([2]);m.rocks=[];Object.assign(m.players[0],{dx:-1,heading:0});
 step(m,[{fire:true}]);run(m,1.2);assert.equal(count('bounce'),0);assert.equal(count('fade'),3);
 const p=m.players[0];place(p,-6,-2.35);run(m,.6,[{x:1}]);near(p.z,-2.35,1e-6);assert.ok(p.x>-3);
});
test('la queue garde sa courbe pendant l’arrêt sur image et la pose reste finie',()=>{
 const node=()=>({position:{x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z})}},rotation:{x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z})}},
  scale:{x:1,y:1,z:1,set(x,y,z){Object.assign(this,{x,y,z})},multiplyScalar(k){this.x*=k;this.y*=k;this.z*=k}},material:{opacity:1}});
 const tail=Array.from({length:12},node),body=node(),flash={value:0};
 const pose=motion({body,head:node(),jaw:node(),eyes:[node()],legs:[true,false].map(front=>({hip:node(),knee:node(),foot:node(),front,s:1,x:front?-.9:1})),tail,wings:[{node:node(),fan:node(),s:1}],shade:node(),flash,webs:[]},0);
 const m=match([0]),p=m.players[0];place(p,0,.8);pose(0,p);
 for(let i=0;i<60;i++){step(m,[{x:Math.cos(i/9),z:Math.sin(i/9),dash:i===30}]);pose(i*tick,p,tick)}
 const curve=()=>tail.map(l=>l.rotation.y),before=curve();
 assert.ok(Math.max(...before.map(Math.abs))>.1,'la queue devrait être courbée');
 pose(.5,p,0);curve().forEach((v,i)=>near(v,before[i],.02,'maillon '+i));
 p.hp=0;p.out=.2;for(let i=0;i<20;i++)pose(.5+i*tick,p,.05);
 for(const v of [...Object.values(body.position),...Object.values(body.rotation),...Object.values(body.scale),...curve()])assert.ok(typeof v==='function'||Number.isFinite(v));
});
