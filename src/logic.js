export const bounds={x:13,z:7.5};
export const obstacles=[[-4,-2.35],[-8.3,2.2],[-2.65,4.35],[1.55,-4.75],[5.7,-1.92],[4.15,3.05],[8.95,3.75]];
export const rockRadius=1, radius=.52;
export const tick=1/120;

// Movement. Rates are per second: 1/rate is the time to close 63 % of the gap.
export const walk={speed:6.9,start:34,turn:46,stop:27,face:23,slow:.17,full:.82};
export const dashTime=.17,dashInterval=.85,dashReach=[4.15,3.75,3.35,3.35];
export const castTime=.28,hurtTime=.93,fallTime=.46;
// Body used by attacks: from the snout to the base of the tail, along the visible heading.
export const body={front:.62,back:.5,radius:.43};
/** One attack per dragon. `kick` is the recoil in units per second, `lead` how far the assist
 * anticipates a moving target, `lock` the time before release during which the aim is frozen.
 * @typedef {{shape:string,count:number,arc:number,speed:number,range:number,size:number,grow:number,reload:number,charge:number,lock:number,hold:number,bounce:number,kick:number,assist:number,lead:number}} Kit */
const plain={count:1,arc:0,grow:0,charge:0,lock:0,hold:0,bounce:0,kick:0};
/** @type {Kit[]} */
export const attacks=[
 {...plain,shape:'orb',speed:18,range:13,size:.33,reload:.78,kick:3.4,assist:.13,lead:.8},
 {...plain,shape:'flame',arc:.2,speed:14,range:4.4,size:.24,grow:.3,reload:1.05,hold:.46,assist:.12,lead:.5},
 {...plain,shape:'shard',count:3,arc:.4,speed:14,range:9.5,size:.11,reload:1.05,bounce:1,kick:2.4,assist:.02,lead:.5},
 {...plain,shape:'bolt',speed:46,range:13,size:.13,reload:.8,charge:.16,lock:.06,kick:5,assist:.2,lead:.7}
];
const {hypot,atan2,sin,cos,exp,min,max,abs,PI}=Math;
/** @param {number} a */
export const wrap=a=>atan2(sin(a),cos(a));
/** @param {number} v @param {number} m */
const clamp=(v,m)=>max(-m,min(m,v));

/** @param {Match} m @param {number} x @param {number} z @param {number} r */
function blocked(m,x,z,r){
 return abs(x)>bounds.x-r || abs(z)>bounds.z-r ||
  m.rocks.some(([a,b])=>(x-a)**2+(z-b)**2<(rockRadius+r)**2);
}
/** @typedef {{x:number,z:number,dx:number,dz:number,remaining:number,speed:number,size:number,owner:number,travel:number,ray:number,bounces:number,lastX:number,lastZ:number,viewX:number,viewZ:number}} Shot */
/** What just happened, in order. Read and emptied by the display: particles, vibration, camera.
 * @typedef {{type:string,x:number,z:number,dx:number,dz:number,id:number,by:number}} Event */
/** @param {number} id @param {number} x @param {number} z @param {number} dx @param {number} dz @param {string} target */
function spawn(id,x,z,dx,dz,target=''){
 return {x,z,id,dx,dz,target,homeX:x,homeZ:z,lastX:x,lastZ:z,lastHeading:atan2(dz,-dx),viewX:x,viewZ:z,view:atan2(dz,-dx),hp:2,hurt:0,out:0,
  vx:0,vz:0,pushX:0,pushZ:0,dash:0,delay:0,reload:0,attack:0,charge:0,hold:0,ray:0,speed:0,
  phase:0,heading:atan2(dz,-dx),look:0,spin:0,aim:atan2(dz,dx),fireQueue:0,dashQueue:0,
  dashX:dx,dashZ:dz,startX:x,startZ:z,endX:x,endZ:z};
}
/** @param {number[]} ids @param {boolean} training Adds two harmless targets to a solo game. */
export function match(ids,training=false){
 const spawns=[[],[[0,0]],[[-8,0],[8,0]],[[-9,-4],[9,-4],[0,5.25]],[[-9,-5],[10.5,5.65],[-10,5.4],[9,-5]]];
 if(!spawns[ids.length]?.length||ids.some(i=>!Number.isInteger(i)||i<0||i>3)||new Set(ids).size!==ids.length)throw Error('Sélection invalide');
 const players=ids.map((id,i)=>{
  const [x,z]=spawns[ids.length][i],d=hypot(x,z);
  return spawn(id,x,z,d?-x/d:1,d?-z/d:0);
 });
 if(training&&ids.length===1){
  players.push(spawn((ids[0]+1)%4,-6.2,-.4,1,0,'still'),spawn((ids[0]+2)%4,7.6,.8,0,1,'walk'));
 }
 return {players,shots:/** @type {Shot[]} */([]),events:/** @type {Event[]} */([]),rocks:obstacles,winner:-2,time:0,freeze:0,over:0};
}
/** @typedef {ReturnType<typeof match>} Match */
/** @typedef {Match['players'][number]} Player */

// Push out of rocks along their surface, so walking or dashing into one slides around it.
/** @param {Match} m @param {Player} p @param {number} dx @param {number} dz */
function move(m,p,dx,dz){
 p.x+=dx;p.z+=dz;
 const reach=rockRadius+radius;
 for(const [a,b] of m.rocks){
  const u=p.x-a,v=p.z-b,d=hypot(u,v);
  if(d>=reach)continue;
  const k=(reach+1e-9)/(d||1);
  p.x=a+(d?u*k:reach);p.z=b+v*k;
 }
 p.x=clamp(p.x,bounds.x-radius);p.z=clamp(p.z,bounds.z-radius);
}
/** Distance from a point to the body of a dragon, 0 along its spine.
 * @param {{x:number,z:number,heading:number}} p @param {number} x @param {number} z */
export function gap(p,x,z){
 const fx=-cos(p.heading),fz=sin(p.heading),u=x-p.x,v=z-p.z;
 const along=max(-body.back,min(body.front,u*fx+v*fz));
 return hypot(u-fx*along,v-fz*along);
}
/** @param {Match} m @param {number} x @param {number} z @param {number} a @param {number} b */
function sheltered(m,x,z,a,b){
 const u=a-x,v=b-z,l=u*u+v*v||1;
 return m.rocks.some(([i,j])=>{
  const t=max(0,min(1,((i-x)*u+(j-z)*v)/l));
  return hypot(x+u*t-i,z+v*t-j)<rockRadius;
 });
}
// Bend a nearly good shot towards a visible opponent. It corrects a thumb, never a wrong choice.
/** @param {Match} m @param {Player} p @param {number} reach */
function assist(m,p,reach){
 const kit=attacks[p.id],face=atan2(p.dz,p.dx);
 let best=0,score=Infinity;
 for(const q of m.players){
  if(q===p||!q.hp||q.dash)continue;
  const d=hypot(q.x-p.x,q.z-p.z);
  if(d<.05||d>kit.range+body.radius)continue;
  const lead=kit.lead*(d/kit.speed+kit.lock),x=q.x+q.vx*lead,z=q.z+q.vz*lead;
  const off=wrap(atan2(z-p.z,x-p.x)-face);
  if(abs(off)>reach*1.7+.25/d||sheltered(m,p.x,p.z,q.x,q.z))continue;
  const s=abs(off)+d*.012;
  if(s<score){score=s;best=off}
 }
 return face+clamp(best,reach);
}
/** @param {Match} m @param {string} type @param {{x:number,z:number,id:number}} p @param {number} dx @param {number} dz @param {number} by */
function emit(m,type,p,dx=0,dz=0,by=p.id){m.events.push({type,x:p.x,z:p.z,dx,dz,id:p.id,by})}
/** @param {Match} m @param {Player} p @param {number} angle */
function launch(m,p,angle){
 const kit=attacks[p.id];
 for(let i=0;i<kit.count;i++){
  // The breath sweeps with the stick: successive flames fan out around the current aim.
  const spread=kit.hold?kit.arc*sin(p.ray*2.4):kit.arc*(kit.count===1?0:i*2/(kit.count-1)-1);
  const a=angle+spread;
  m.shots.push({owner:p.id,x:p.x,z:p.z,lastX:p.x,lastZ:p.z,viewX:p.x,viewZ:p.z,dx:cos(a),dz:sin(a),remaining:kit.range,speed:kit.speed,size:kit.size,travel:0,ray:p.ray++,bounces:kit.bounce});
 }
}
/** @param {Match} m @param {Player} p @param {number} reach */
function shoot(m,p,reach){
 const kit=attacks[p.id];
 if(!kit.lock)p.aim=assist(m,p,reach);
 p.reload=kit.reload-kit.charge;p.attack=castTime;p.hold=kit.hold;p.ray=0;
 launch(m,p,p.aim);
 p.pushX-=cos(p.aim)*kit.kick;p.pushZ-=sin(p.aim)*kit.kick;
 emit(m,'shot',p,cos(p.aim),sin(p.aim));
}
/** @param {Match} m @param {Player} p @param {Shot} q */
function strike(m,p,q){
 p.hp--;p.hurt=hurtTime;p.charge=p.hold=p.fireQueue=0;
 const force=p.hp?9:19;
 p.pushX=q.dx*force;p.pushZ=q.dz*force;p.vx=p.vz=0;
 if(!p.hp)p.out=tick;
 // Everyone stops for an instant: long enough to feel the hit, too short to lose an input.
 m.freeze=p.hp?.055:.12;
 emit(m,p.hp?'shield':'out',p,q.dx,q.dz,q.owner);
}
// Mirror a crystal on the wall or the rock it just reached.
/** @param {Match} m @param {Shot} q */
function reflect(m,q){
 const r=q.size*.4,rock=m.rocks.find(([a,b])=>(q.x-a)**2+(q.z-b)**2<(rockRadius+r)**2);
 q.x-=q.dx*q.speed*tick;q.z-=q.dz*q.speed*tick;
 if(rock){
  const u=q.x-rock[0],v=q.z-rock[1],d=hypot(u,v)||1,k=2*(q.dx*u+q.dz*v)/d;
  if(k<0){q.dx-=k*u/d;q.dz-=k*v/d}
 }else{
  if(abs(q.x+q.dx*q.speed*tick)>bounds.x-r)q.dx=-q.dx;
  if(abs(q.z+q.dz*q.speed*tick)>bounds.z-r)q.dz=-q.dz;
 }
}
// The breath burns every other shot it meets. Measured along the last step, as a bolt is fast.
/** @param {Match} m @param {Shot} q @returns {Shot|undefined} The flame that burns this shot. */
function burnt(m,q){
 const u=q.x-q.lastX,v=q.z-q.lastZ,l=u*u+v*v||1;
 return m.shots.find(f=>{
  if(f.owner===q.owner||!attacks[f.owner].hold)return false;
  const t=max(0,min(1,((f.x-q.lastX)*u+(f.z-q.lastZ)*v)/l));
  return hypot(q.lastX+u*t-f.x,q.lastZ+v*t-f.z)<f.size+q.size;
 });
}
/** @typedef {{x?:number,z?:number,fire?:boolean|number,dash?:boolean|number,assist?:number}} Input */
/** @param {Match} m @param {Player} p @returns {Input} */
function patrol(m,p){
 return p.target==='walk'?{x:0,z:.62*(sin(m.time*.9)>0?1:-1)}:{};
}
/** @param {Match} m @param {Player} p @param {Input} c */
function advance(m,p,c){
 for(const key of /** @type {const} */(['dash','reload','hurt','attack','fireQueue','dashQueue']))p[key]=p[key]<=tick+1e-8?0:p[key]-tick;
 if(p.delay){p.delay=p.delay<=tick+1e-8?0:p.delay-tick;if(!p.delay)emit(m,'ready',p)}
 const decay=exp(-10*tick);p.pushX*=decay;p.pushZ*=decay;
 if(!p.hp){
  if(p.out<fallTime&&p.out+tick>=fallTime)emit(m,'gone',p);
  p.out+=tick;move(m,p,p.pushX*tick,p.pushZ*tick);
  if(p.target&&p.out>1.15)Object.assign(p,spawn(p.id,p.homeX,p.homeZ,p.dx,p.dz,p.target)),emit(m,'back',p);
  return;
 }
 const kit=attacks[p.id],x=c.x||0,z=c.z||0,d=hypot(x,z);
 const tilt=min(1,max(0,(d-walk.slow)/(walk.full-walk.slow)));
 // The aim turns at once, even during a dash: the head leads and the body follows.
 if(tilt){p.dx=x/d;p.dz=z/d}
 if(p.dashQueue&&!p.delay){
  p.dash=dashTime;p.delay=dashInterval;p.dashQueue=p.hold=0;
  p.dashX=p.dx;p.dashZ=p.dz;p.startX=p.x;p.startZ=p.z;p.pushX=p.pushZ=0;
  // A bolt being charged takes aim again when the dash ends.
  if(p.charge)p.charge=max(p.charge,kit.lock+2*tick);
  emit(m,'dash',p,p.dx,p.dz);
 }
 const reach=c.assist??kit.assist;
 if(p.fireQueue&&!p.reload&&!p.dash&&!p.charge){
  p.fireQueue=0;
  if(kit.charge){p.charge=kit.charge;p.reload=kit.reload;emit(m,'charge',p)}
  else shoot(m,p,reach);
 }else if(p.charge&&!p.dash){
  // The aim follows the stick, then freezes just before release: the moment to dodge.
  if(p.charge>kit.lock)p.aim=assist(m,p,reach);
  p.charge=p.charge<=tick+1e-8?0:p.charge-tick;
  if(!p.charge)shoot(m,p,reach);
 }
 if(p.hold){
  p.hold=p.hold<=tick+1e-8?0:p.hold-tick;p.attack=castTime*.72;
  if(Math.round(p.hold/tick)%2===0){p.aim=assist(m,p,reach);launch(m,p,p.aim)}
 }
 const target=p.dash?atan2(p.dashZ,-p.dashX):p.hold||p.charge||p.attack>castTime-.07?atan2(sin(p.aim),-cos(p.aim)):atan2(p.dz,-p.dx);
 const before=p.heading,ox=p.x,oz=p.z;
 p.heading+=wrap(target-p.heading)*(1-exp(-(p.dash?60:walk.face)*tick));
 p.spin+=((p.heading-before)/tick-p.spin)*(1-exp(-26*tick));
 p.look=wrap(atan2(p.dz,-p.dx)-p.heading);
 if(p.dash){
  // Fixed length whatever the frame: a strong push that eases into walking speed.
  const reachable=dashReach[p.id],ease=walk.speed*dashTime/reachable;
  const at=(/** @type {number} */ u)=>ease*u+(1-ease)*(1-(1-u)**2);
  const u=1-p.dash/dashTime,step=reachable*(at(min(1,u+tick/dashTime))-at(u));
  move(m,p,p.dashX*step,p.dashZ*step);
  p.vx=p.dashX*walk.speed;p.vz=p.dashZ*walk.speed;p.endX=p.x;p.endZ=p.z;
 }else{
  const stagger=p.hurt>hurtTime-.16?.25:1,pace=walk.speed*tilt*stagger*(p.hold?.72:p.charge?.7:1);
  const tx=p.dx*pace,tz=p.dz*pace;
  const rate=!tilt?walk.stop:p.vx*p.dx+p.vz*p.dz<0?walk.turn:walk.start,k=1-exp(-rate*tick);
  p.vx+=(tx-p.vx)*k;p.vz+=(tz-p.vz)*k;
  move(m,p,(p.vx+p.pushX)*tick,(p.vz+p.pushZ)*tick);
 }
 const distance=p.dash?0:min(hypot(p.x-ox,p.z-oz),hypot(p.vx,p.vz)*tick);
 p.phase+=distance*3.3;
 p.speed+=(distance/(tick*walk.speed)-p.speed)*(1-exp(-22*tick));
}
// Two dragons never share the same spot, except when one dashes through the other.
/** @param {Match} m */
function separate(m){
 const {players}=m;
 for(let i=0;i<players.length;i++)for(let j=i+1;j<players.length;j++){
  const p=players[i],q=players[j];
  if(!p.hp||!q.hp||p.dash||q.dash)continue;
  const u=q.x-p.x,v=q.z-p.z,d=hypot(u,v),near=radius*2;
  if(d>=near)continue;
  const push=min(near-d,7*tick)*.5,a=d?u/d:1,b=d?v/d:0;
  move(m,p,-a*push,-b*push);move(m,q,a*push,b*push);
 }
}
/** @param {Match} m @param {Input[]} inputs */
export function step(m,inputs){
 for(const p of m.players){p.lastX=p.x;p.lastZ=p.z;p.lastHeading=p.heading}
 for(const q of m.shots){q.lastX=q.x;q.lastZ=q.z}
 // Presses are remembered first, so none is lost during the pause of an impact.
 m.players.forEach((p,i)=>{
  const c=inputs[i];
  if(!c||!p.hp||p.target)return;
  if(c.dash)p.dashQueue=.13;
  if(c.fire)p.fireQueue=p.dash||c.dash?dashTime+.03:.13;
 });
 if(m.freeze){m.freeze=m.freeze<=tick+1e-8?0:m.freeze-tick;return}
 m.time+=tick;
 m.players.forEach((p,i)=>advance(m,p,p.target?patrol(m,p):inputs[i]||{}));
 separate(m);
 m.shots=m.shots.filter(q=>{
  const kit=attacks[q.owner],dist=q.speed*tick;
  q.x+=dist*q.dx;q.z+=dist*q.dz;q.remaining-=dist;q.travel+=dist;
  q.size=kit.size+kit.grow*min(1,q.travel/kit.range);
  const flame=kit.hold?undefined:burnt(m,q);
  if(flame){emit(m,'burn',{x:q.x,z:q.z,id:q.owner},q.dx,q.dz,flame.owner);return false}
  const hit=blocked(m,q.x,q.z,q.size*.4);
  if(hit&&q.bounces&&q.remaining>0){
   q.bounces--;reflect(m,q);q.travel=0;
   emit(m,'bounce',{x:q.x,z:q.z,id:q.owner},q.dx,q.dz);
   return true;
  }
  if(hit||q.remaining<0){
   emit(m,hit?'wall':'fade',{x:q.x,z:q.z,id:q.owner},q.dx,q.dz);
   return false;
  }
  if(m.winner!==-2)return true;
  for(const p of m.players){
   if(p.id===q.owner||!p.hp||p.dash||p.hurt)continue;
   if(gap(p,q.x,q.z)<body.radius+q.size){strike(m,p,q);return false}
  }
  return true;
 });
 if(m.winner!==-2){m.over+=tick;return}
 const rivals=m.players.filter(p=>!p.target),alive=rivals.filter(p=>p.hp);
 if(rivals.length>1&&alive.length<=1)m.winner=alive[0]?.id??-1;
}
// The simulation runs at 120 Hz whatever the screen. Place the display between two ticks so that
// movement stays smooth at 60, 144 or 165 Hz.
/** @param {Match} m @param {number} f Fraction of a tick already elapsed. */
export function blend(m,f){
 for(const o of [...m.players,...m.shots]){o.viewX=o.lastX+(o.x-o.lastX)*f;o.viewZ=o.lastZ+(o.z-o.lastZ)*f}
 for(const p of m.players)p.view=p.lastHeading+(p.heading-p.lastHeading)*f;
}
/** @param {number[]} ids @param {number} i @param {number} dir */
export function cycle(ids,i,dir){
 for(let k=1;k<=4;k++){
  const next=(ids[i]+dir*k+8)%4;
  if(!ids.includes(next))return next;
 }
 return ids[i];
}
