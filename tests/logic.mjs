import test from 'node:test';
import assert from 'node:assert/strict';
import {step,match,cycle,tick} from '../src/logic.js';
function run(m,s,inputs=[]){for(let i=0;i<Math.round(s/tick);i++)step(m,inputs)}
test('1 à 4 humains, aucun bot, sélection unique',()=>{
 for(let n=1;n<5;n++)assert.equal(match([0,1,2,3].slice(0,n)).players.length,n);
 assert.throws(()=>match([0,0]));assert.throws(()=>match([]));
 assert.equal(cycle([0,1,2],0,1),3);assert.equal(cycle([0,1,2,3],0,-1),0);
});
test('le solo reste un entraînement',()=>{let m=match([0]);run(m,6,[{x:1,z:0,fire:true,dash:true}]);assert.equal(m.winner,-2);assert.ok(m.players[0].x<=12.48);assert.ok(m.players[0].x>12)});
test('deux impacts distincts, même avec le souffle ou la salve',()=>{
 for(let id=0;id<4;id++){
  const m=match([id,(id+1)%4]);m.players[0].x=-1;m.players[1].x=1;
  step(m,[{fire:true}]);run(m,.35);assert.equal(m.players[1].hp,1);assert.equal(m.winner,-2);
  run(m,1);step(m,[{fire:true}]);run(m,.35);assert.equal(m.winner,id);
 }
});
test('un rocher arrête un éclair et le dash',()=>{
 const m=match([3,1]);m.players[0].x=-6;m.players[1].x=-1;
 m.players.forEach(p=>p.z=-2.35);step(m,[{fire:true}]);step(m,[{dash:true}]);run(m,.6);
 assert.equal(m.players[1].hp,2);assert.ok(m.players[0].x<=-5.52);
});
test('traversée en dash, recharge et pas de dégâts',()=>{
 const m=match([0,3]);m.players[0].x=-1;m.players[1].x=1;
 step(m,[{dash:true},{fire:true}]);run(m,.19);const p=m.players[0];assert.equal(p.hp,2);assert.ok(p.x>1);
 step(m,[{dash:true}]);assert.equal(p.dash,0);
});
test('égalité simultanée et partie à trois après élimination',()=>{
 const m=match([0,1]);m.players.forEach(p=>p.hp=1);
 m.shots=m.players.map(p=>({x:p.x,z:0,dx:1,dz:0,remaining:2,owner:1-p.id,size:.1,speed:1,ray:0,travel:0}));
 step(m,[]);assert.equal(m.winner,-1);
 const n=match([1,2,3]);n.players[0].hp=0;step(n,[]);assert.equal(n.winner,-2);
});
test('le tir tapé pendant une esquive part à la sortie, sans répétition',()=>{
 const m=match([0]);step(m,[{dash:true}]);step(m,[{fire:true}]);
 assert.equal(m.shots.length,0);run(m,.16);
 assert.equal(m.shots.length,1);assert.equal(m.shots[0].dx,1);
 run(m,.5);assert.equal(m.players[0].reload,0);
});
test('dash freiné progressivement, second appui anticipé de 80 ms',()=>{
 const m=match([1]),p=m.players[0];step(m,[{dash:true}]);
 const initial=p.x;run(m,.116);const mid=p.x;step(m,[]);
 assert.ok(initial>p.x-mid);run(m,.26);step(m,[{dash:true}]);assert.equal(p.dash,0);
 run(m,.1);assert.ok(p.dash>0);assert.ok(p.x>mid);
});
test('la foulée dépend de la distance, le virage garde une visée immédiate',()=>{
 const m=match([0]),p=m.players[0];run(m,.2,[{x:1,z:0}]);const before=p.heading,phase=p.phase;
 step(m,[{x:0,z:1,fire:true}]);assert.ok(p.phase>phase);assert.equal(m.shots[0].dz,1);
 assert.ok(Math.abs(p.heading-before)<1);assert.ok(Math.abs(p.heading-before)>.01);
 const stationary=p.phase;run(m,.3);assert.equal(p.phase,stationary);
});
test('les effets d’impact expirent et ne bloquent pas le jeu',()=>{
 const m=match([2,0]);m.players[0].x=-1;m.players[1].x=1;
 step(m,[{fire:true}]);run(m,.2);assert.ok(m.hits.some(h=>h.kind==='shield'));
 run(m,.34);assert.ok(!m.hits.some(h=>h.kind==='shield'));
 run(m,.19);assert.ok(m.hits.some(h=>h.kind==='fade'));
 run(m,.43);assert.equal(m.hits.length,0);
});
test('un dash en sens inverse ne déplace pas la lueur du tir',()=>{
 const m=match([0]),p=m.players[0];
 step(m,[{fire:true}]);step(m,[{x:-1,z:0,dash:true}]);run(m,.075);
 assert.ok(p.x<-2);assert.equal(p.flashX,1);assert.equal(p.flashZ,0);
 assert.ok(m.shots[0].x>p.flashX);
});
