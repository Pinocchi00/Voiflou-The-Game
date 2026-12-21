// Balance check: simulated players fight every line-up of 2, 3 and 4 dragons, from every starting place.
// Usage: node scripts/equilibre.mjs [matches per line-up and level] [path to a logic.js] [seed]
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {availableParallelism} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
export const names=['Nox','Braise','Silex','Volt'];
// Three kinds of players, so that the game is not balanced for a single one.
// `error` is the width of the aiming error in radians, `react` the time to notice a danger,
// `lead` how much of the target's movement is anticipated.
export const levels={
 débutant:{error:.5,react:.3,decide:.42,fire:.55,dodge:.5,lead:0},
 habitué:{error:.24,react:.2,decide:.3,fire:.72,dodge:.8,lead:.4},
 expert:{error:.12,react:.14,decide:.2,fire:.88,dodge:.92,lead:.75}
};
export const lineups=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3],[0,1,2],[0,1,3],[0,2,3],[1,2,3],[0,1,2,3]];
const generator=seed=>()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
const {hypot,cos,sin,min,max}=Math;
// A simulated player keeps the distance that suits its dragon, circles, dodges and misses like a person.
export function bot({attacks},m,i,s,level,random){
 const p=m.players[i],kit=attacks[p.id],rivals=m.players.filter(o=>o!==p&&o.hp);
 if(!rivals.length)return {};
 if(m.time>=(s.next??0)){
  s.next=m.time+level.decide*(.65+.7*random());s.side=random()<.5?1:-1;s.error=(random()-.5)*level.error*2;s.shoot=random()<level.fire;
  // Usually the closest rival, sometimes the one with a broken shield.
  const near=o=>hypot(o.x-p.x,o.z-p.z)-(o.hp===1?1.5:0)+random()*2;
  s.target=rivals.map(o=>[near(o),o]).sort((a,b)=>a[0]-b[0])[0][1];
 }
 const q=s.target?.hp?s.target:rivals[0],dx=q.x-p.x,dz=q.z-p.z,d=hypot(dx,dz)||1;
 const threat=m.shots.find(o=>o.owner!==p.id&&hypot(o.x-p.x,o.z-p.z)<4.8&&(p.x-o.x)*o.dx+(p.z-o.z)*o.dz>0
  &&Math.abs((p.x-o.x)*o.dz-(p.z-o.z)*o.dx)<1.1);
 const charging=m.players.find(o=>o!==p&&o.hp&&o.charge&&hypot(o.x-p.x,o.z-p.z)<11&&Math.abs((p.x-o.x)*sin(o.aim)-(p.z-o.z)*cos(o.aim))<1.2);
 if((threat||charging)&&!s.alarm){s.alarm=m.time+level.react*(.75+.5*random());s.answer=random()<level.dodge}
 const answer=!!s.alarm&&m.time>=s.alarm&&s.answer;
 if(s.alarm&&m.time>=s.alarm)s.alarm=0;
 const ahead=level.lead*(d/kit.speed+kit.charge),u=dx+q.vx*ahead,v=dz+q.vz*ahead,l=hypot(u,v)||1;
 const c=cos(s.error),n=sin(s.error),aim={x:(u*c-v*n)/l,z:(u*n+v*c)/l};
 // Fire that burns shots is also a shield: turn it towards the danger.
 if(answer&&kit.hold&&!p.reload&&threat&&random()<.6)return {x:-threat.dx,z:-threat.dz,fire:true};
 const across=threat??(charging&&{dx:cos(charging.aim),dz:sin(charging.aim)});
 if(answer&&!p.delay&&across)return {x:-across.dz*s.side*.8+across.dx*-.3,z:across.dx*s.side*.8+across.dz*-.3,dash:true};
 if(p.hold||p.charge)return aim;
 const reach=kit.range*(kit.hold?.78:kit.bounce?.85:.88);
 const wall=m.shots.some(o=>o.owner!==p.id&&attacks[o.owner].hold&&hypot(o.x-p.x-dx*.5,o.z-p.z-dz*.5)<1.2);
 if(!p.reload&&s.shoot&&d<reach&&!(wall&&!kit.hold))return {...aim,fire:true};
 // A short range only threatens up close: dash in when the way is open.
 if(kit.hold&&d>reach&&d<reach+4.5&&!p.delay&&p.reload<.2&&random()<.06)return {x:dx/d,z:dz/d,dash:true};
 // Everyone else keeps away from a breath, as far as their own range allows.
 const foe=attacks[q.id],ideal=kit.hold?reach*.62:foe.hold?min(foe.range+4,reach*.85):min(6.5,reach*.7),k=max(-1,min(1,(d-ideal)*.8)),x=k*dx/d-s.side*dz/d,z=k*dz/d+s.side*dx/d,h=hypot(x,z)||1;
 return {x:x/h,z:z/h};
}
export function play(logic,ids,level,seed){
 const {match,step,tick}=logic,random=generator(seed),m=match(ids),memory=ids.map(()=>({})),held=[];
 for(let t=0;m.winner===-2&&t<60/tick;t++){
  if(t%2===0)ids.forEach((_,i)=>held[i]=m.players[i].hp?bot(logic,m,i,memory[i],level,random):{});
  step(m,held);m.events.length=0;
 }
 return m;
}
const orders=ids=>ids.length<2?[ids]:ids.flatMap((id,i)=>orders(ids.filter((_,j)=>j!==i)).map(rest=>[id,...rest]));
/** Plays one line-up from every starting place. A draw is shared between everyone. */
export function series(logic,ids,level,count,seed){
 const wins=[0,0,0,0],times=[],places=orders(ids),games=Math.max(1,Math.round(count/places.length))*places.length;
 for(let g=0;g<games;g++){
  const m=play(logic,places[g%places.length],level,seed*7919+g*104729+1);times.push(m.time);
  if(m.winner>=0)wins[m.winner]++;else for(const id of ids)wins[id]+=1/ids.length;
 }
 return {ids,games,wins,times};
}
/** Runs every line-up at every level on several threads. `changes` replaces values of the attacks. */
export async function bench({count=240,file='src/logic.js',seed=1,changes={},threads=Math.max(1,Math.min(8,availableParallelism()-4))}={}){
 const jobs=Object.keys(levels).flatMap(level=>lineups.map(ids=>({level,ids,count,seed}))),done=[];
 jobs.sort((a,b)=>b.ids.length-a.ids.length);
 await Promise.all(Array.from({length:threads},()=>new Promise((ok,fail)=>{
  const w=new Worker(fileURLToPath(import.meta.url),{workerData:{bench:true,file:resolve(file),changes}});
  const next=()=>{const job=jobs.shift();if(job)w.postMessage(job);else w.terminate().then(ok)};
  w.on('message',r=>{done.push(r);next()});w.on('error',fail);next();
 })));
 return done;
}
export const share=(results,id)=>{const own=results.filter(r=>r.ids.includes(id));return own.reduce((s,r)=>s+r.wins[id],0)/own.reduce((s,r)=>s+r.games,0)};
export function report(done){
 for(const size of [2,3,4]){
  console.log('\nÀ '+size+' joueurs (équité '+(100/size).toFixed(0)+' %)');
  for(const level of [...Object.keys(levels),'ensemble']){
   const own=done.filter(r=>r.ids.length===size&&(level==='ensemble'||r.level===level)),times=own.flatMap(r=>r.times).sort((a,b)=>a-b);
   console.log(' '+level.padEnd(9),names.map((n,i)=>n+' '+(100*share(own,i)).toFixed(0).padStart(2)+' %').join('   '),'  manche médiane '+times[times.length>>1].toFixed(1)+' s');
  }
 }
 console.log('\nDuels, victoires du premier :',lineups.slice(0,6).map(ids=>{const own=done.filter(r=>r.ids===ids||String(r.ids)===String(ids));return names[ids[0]]+'-'+names[ids[1]]+' '+(100*share(own,ids[0])).toFixed(0)+' %'}).join('   '));
}
if(!isMainThread&&workerData?.bench){
 const logic=await import(pathToFileURL(workerData.file).href);
 for(const [i,values] of Object.entries(workerData.changes))Object.assign(logic.attacks[i],values);
 parentPort.on('message',({level,ids,count,seed})=>parentPort.postMessage({level,...series(logic,ids,levels[level],count,seed)}));
}else if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [count,file,seed]=process.argv.slice(2);
 report(await bench({count:Number(count??240),file,seed:Number(seed??1)}));
}
