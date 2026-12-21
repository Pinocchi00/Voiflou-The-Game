export const bounds={x:13,z:7.5};
export const obstacles=[[-4,-2.35],[-8.3,2.2],[-2.65,4.35],[1.55,-4.75],[5.7,-1.92],[4.15,3.05],[8.95,3.75]];
export const dashTime=.15,dashInterval=.48,castTime=.28;
export const rockRadius=1, radius=.52;
/** @param {number} x @param {number} z @param {number} r */
function blocked(x,z,r){
 return Math.abs(x)>bounds.x-r || Math.abs(z)>bounds.z-r ||
  obstacles.some(([a,b])=>(x-a)**2+(z-b)**2<(rockRadius+r)**2);
}
/** @typedef {{x:number,z:number,dx:number,dz:number,remaining:number,speed:number,size:number,owner:number,travel:number,ray:number}} Shot */
/** @typedef {{x:number,z:number,age:number,kind:string,id:number}} Hit */
/** @param {number[]} ids */
export function match(ids){
 const spawns=[[],[[0,0]],[[-8,0],[8,0]],[[-9,-4],[9,-4],[0,5.25]],[[-9,-5],[10.5,5.65],[-10,5.4],[9,-5]]];
 if(!spawns[ids.length]?.length||ids.some(i=>!Number.isInteger(i)||i<0||i>3)||new Set(ids).size!==ids.length)throw Error('Sélection invalide');
 const players=ids.map((id,i)=>{
  const [x,z]=spawns[ids.length][i],d=Math.hypot(x,z);
  const dx=d?-x/d:1,dz=d?-z/d:0;
  return {x,z,id,dx,dz,hp:2,hurt:0,dash:0,delay:0,reload:0,attack:0,speed:0,
   phase:0,heading:Math.atan2(dz,-dx),lean:0,turn:0,fireQueue:0,dashQueue:0,
   startX:x,startZ:z,endX:x,endZ:z,flashX:x,flashZ:z};
 });
 return {players,shots:/** @type {Shot[]} */([]),hits:/** @type {Hit[]} */([]),winner:-2,time:0};
}
/** @typedef {ReturnType<typeof match>} Match */
/** @typedef {Match['players'][number]} Player */
/** @param {Player} p @param {number} dx @param {number} dz */
function move(p,dx,dz){
 if(!blocked(p.x+dx,p.z+dz,radius)){p.x+=dx;p.z+=dz;return}
 if(!blocked(p.x+dx,p.z,radius))p.x+=dx;
 if(!blocked(p.x,p.z+dz,radius))p.z+=dz;
}
/** @param {Match} m @param {Player} p */
function shoot(m,p){
 const arc=[0,.51,.28,0][p.id],count=[1,9,3,1][p.id];
 const angle=Math.atan2(p.dz,p.dx);
 for(let i=0;i<count;i++){
  const a=angle+(count===1?0:arc*(i*2/(count-1)-1));
  m.shots.push({owner:p.id,x:p.x,z:p.z,dx:Math.cos(a),dz:Math.sin(a),remaining:[14,4.6,9,12][p.id],
   speed:[16,16,13,31][p.id],size:[.19,.25,.135,.13][p.id],travel:0,ray:i});
 }
 p.reload=[.46,.65,.73,.68][p.id];p.attack=castTime;p.fireQueue=0;
 p.flashX=p.x+p.dx;p.flashZ=p.z+p.dz;
}
// Continuous input sampled at fixed ticks. Travel is always shorter than a collision radius.
export const tick=1/120;
/** @param {Match} m @param {{x:number,z:number,fire:boolean,dash:boolean}[]} inputs */
export function step(m,inputs){
 if(m.winner!==-2)return;
 m.time+=tick;
 m.hits=m.hits.filter(h=>(h.age+=tick)<.42);
 m.players.forEach((p,i)=>{
  if(!p.hp)return;
  for(const key of /** @type {const} */(['dash','delay','reload','hurt','attack','fireQueue','dashQueue']))p[key]=p[key]<=tick+1e-8?0:p[key]-tick;
  const c=inputs[i]||{},d=Math.hypot(c.x||0,c.z||0);
  if(!p.dash&&d>.17){p.dx=c.x/d;p.dz=c.z/d}
  if(c.dash)p.dashQueue=.11;
  if(c.fire)p.fireQueue=p.dash||c.dash?dashTime+.025:.095;
  if(p.dashQueue&&!p.delay){
   p.dash=dashTime;p.delay=dashInterval;p.dashQueue=0;p.startX=p.x;p.startZ=p.z;
  }
  if(p.fireQueue&&!p.reload&&!p.dash)shoot(m,p);
  const diff=Math.atan2(p.dz,-p.dx)-p.heading;
  const delta=Math.atan2(Math.sin(diff),Math.cos(diff));
  p.heading+=delta*(1-Math.exp(-(p.dash?57:29)*tick));
  p.turn=Math.max(-1,Math.min(1,delta));
  p.lean+=(p.turn-p.lean)*(1-Math.exp(-16*tick));
  const x=p.x,z=p.z,walk=d>.17?Math.min(d,1):0;
  const v=p.dash?(p.id===0?26:21)*(1-.64*Math.cos(Math.PI*p.dash/dashTime)):walk*6.35;
  move(p,p.dx*v*tick,p.dz*v*tick);
  if(p.dash){p.endX=p.x;p.endZ=p.z}
  const distance=p.dash?0:Math.hypot(p.x-x,p.z-z);
  p.phase+=distance*4.9;
  p.speed+=(distance/(tick*6.35)-p.speed)*(1-Math.exp(-22*tick));
 });
 m.shots=m.shots.filter(q=>{
  const dist=q.speed*tick;q.x+=dist*q.dx;q.z+=dist*q.dz;q.remaining-=dist;q.travel+=dist;
  if(blocked(q.x,q.z,q.size)||q.remaining<0){
   if(q.owner!==1||q.ray%3===1)m.hits.push({x:q.x,z:q.z,age:0,id:q.owner,kind:q.remaining<0?'fade':'wall'});
   return false;
  }
  for(const p of m.players){
   if(p.id===q.owner||!p.hp||p.dash||p.hurt)continue;
   if(Math.hypot(p.x-q.x,p.z-q.z)<radius+q.size){
    p.hp--;p.hurt=.93;m.hits.push({x:p.x,z:p.z,age:0,id:p.id,kind:p.hp?'shield':'out'});return false;
   }
  }
  return true;
 });
 const alive=m.players.filter(p=>p.hp);
 if(m.players.length>1&&alive.length<=1)m.winner=alive[0]?.id??-1;
}
/** @param {number[]} ids @param {number} i @param {number} dir */
export function cycle(ids,i,dir){
 for(let k=1;k<=4;k++){
  const next=(ids[i]+dir*k+8)%4;
  if(!ids.includes(next))return next;
 }
 return ids[i];
}
