import * as T from 'three';
import {C} from './volume.js';
import {attacks,dashInterval,dashTime} from './logic.js';
const {sin,cos,PI,max,min,hypot,atan2,random}=Math;
// Outline, body, light, core. Solid colours only: a shape must read at a glance on any ground.
const palette=[
 [0x32157f,0x8b4dff,0xcfaaff,0xffffff],
 [0x9c1a10,0xff5722,0xffb02e,0xfff2a8],
 [0x0d569e,0x2fbdf7,0xa9f2ff,0xffffff],
 [0xa35c00,0xffbe12,0xffee82,0xffffff]
].map(row=>row.map(C));
const hides=[[0x3a3a5e,0x545078,0x6b5aa8],[0x9e3930,0xe26239,0x6d2334],[0x4583a6,0x8edce9,0x256482],[0x8a6a3a,0xe5a52f,0xc1913a]].map(row=>row.map(C));
const shieldTint=[0x8bff94,0xffdc76,0xafffff,0xffffac].map(C);
const dust=[0xa9adbd,0x8f94a8,0xc3c4cc].map(C),chips=[0x6b6880,0x4e4b60,0x7d8a72].map(C),white=C(0xffffff),smoke=C(0x4b4760);
const height=.52,mouth=.95;

// Flat strokes rebuilt every frame: trails, rings, stars. One mesh, one draw call.
class Ink {
 count=0;limit=5400;
 constructor(scene){
  this.geometry=new T.BufferGeometry();
  for(const name of ['position','color'])this.geometry.setAttribute(name,new T.BufferAttribute(new Float32Array(this.limit*3),3).setUsage(T.DynamicDrawUsage));
  this.mesh=new T.Mesh(this.geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  this.mesh.frustumCulled=false;scene.add(this.mesh);
  this.p=this.geometry.attributes.position.array;this.c=this.geometry.attributes.color.array;
 }
 point(x,y,z,k){const i=this.count++*3;this.p[i]=x;this.p[i+1]=y;this.p[i+2]=z;this.c[i]=k.r;this.c[i+1]=k.g;this.c[i+2]=k.b}
 quad(ax,az,bx,bz,cx,cz,dx,dz,y,k){
  if(this.count+6>this.limit)return;
  this.point(ax,y,az,k);this.point(bx,y,bz,k);this.point(cx,y,cz,k);
  this.point(ax,y,az,k);this.point(cx,y,cz,k);this.point(dx,y,dz,k);
 }
 line(ax,az,bx,bz,wa,wb,y,k){
  const u=bx-ax,v=bz-az,l=hypot(u,v);if(l<1e-4)return;
  const a=-v/l,b=u/l;
  this.quad(ax+a*wa,az+b*wa,ax-a*wa,az-b*wa,bx-a*wb,bz-b*wb,bx+a*wb,bz+b*wb,y,k);
 }
 arc(x,z,r,w,y,k,from=0,to=2*PI){
  const n=max(3,Math.ceil((to-from)*5.2));
  for(let i=0;i<n;i++){
   const a=from+(to-from)*i/n,b=from+(to-from)*(i+1)/n,q=max(0,r-w);
   this.quad(x+cos(a)*q,z+sin(a)*q,x+cos(a)*r,z+sin(a)*r,x+cos(b)*r,z+sin(b)*r,x+cos(b)*q,z+sin(b)*q,y,k);
  }
 }
 star(x,z,r,turn,y,k,points=4,waist=.2){
  for(let i=0;i<points*2;i++){
   const a=turn+i*PI/points,b=a+PI/points,p=i%2?r*waist:r,q=i%2?r:r*waist;
   this.quad(x,z,x+cos(a)*p,z+sin(a)*p,x+cos(b)*q,z+sin(b)*q,x,z,y,k);
  }
 }
 flush(){
  this.geometry.setDrawRange(0,this.count);
  for(const name of ['position','color'])this.geometry.attributes[name].needsUpdate=true;
  this.count=0;
 }
}
function solids(scene,geometry,material,limit){
 const mesh=new T.InstancedMesh(geometry,material,limit),o=new T.Object3D();
 mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;mesh.setColorAt(0,white);scene.add(mesh);
 let count=0;
 return {
  put(x,y,z,sx,sy,sz,color,rx=0,ry=0,rz=0){
   if(count>=limit)return;
   o.position.set(x,y,z);o.rotation.set(rx,ry,rz,'YXZ');o.scale.set(sx,sy,sz);o.updateMatrix();
   mesh.setMatrixAt(count,o.matrix);mesh.setColorAt(count++,color);
  },
  flush(){mesh.count=count;count=0;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
 };
}
export function combatEffects(scene){
 const ink=new Ink(scene),ball=new T.IcosahedronGeometry(1,1),gem=new T.OctahedronGeometry(1);
 const flat=side=>new T.MeshBasicMaterial({side});
 const shells=solids(scene,ball,flat(T.BackSide),160),balls=solids(scene,ball,flat(T.FrontSide),160);
 const rims=solids(scene,gem,flat(T.BackSide),32),gems=solids(scene,gem,flat(T.FrontSide),420);
 const cubes=solids(scene,new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial(),700);
 const color=C(0);
 let bits=[],marks=[],ghosts=[],flying=[],wake=new Map(),clock=0;
 const pick=list=>list[Math.floor(random()*list.length)];
 /** A burst of small solid cubes that fall, bounce once and shrink away. */
 function burst(n,x,y,z,{dx=0,dz=0,push=0,spread=3,up=3,size=.12,life=.5,tint,gravity=13,drag=2.4,jitter=.12}){
  for(let i=0;i<n&&bits.length<680;i++){
   const a=random()*2*PI,s=spread*(.35+.65*random()),k=push*(.35+.8*random());
   bits.push({x:x+cos(a)*jitter,y,z:z+sin(a)*jitter,vx:cos(a)*s+dx*k,vz:sin(a)*s+dz*k,vy:up*(.4+.75*random()),size:size*(.6+.75*random()),
    age:0,life:life*(.7+.6*random()),tint:tint.length?pick(tint):tint,gravity,drag,turn:random()*6,spin:(random()-.5)*16});
  }
 }
 const mark=(kind,x,z,size,life,tint,y=height,turn=random()*PI)=>marks.push({kind,x,z,size,life,tint,y,turn,age:0});
 function play(events){
  for(const e of events){
   const {x,z,dx,dz,id,by}=e,own=palette[by],kit=attacks[by];
   if(e.type==='shot'){
    const a=x+dx*.95,b=z+dz*.95;
    mark('star',a,b,[.62,.4,.5,.85][id],.075,own[3]);
    if(!kit.hold)burst(5,a,height,b,{dx,dz,push:4,spread:1.6,up:1.4,size:.09,life:.28,tint:[own[1],own[2]],gravity:4});
   }else if(e.type==='dash'){
    burst(11,x-dx*.3,.12,z-dz*.3,{dx:-dx,dz:-dz,push:3.4,spread:2.4,up:1.7,size:.15,life:.4,tint:dust,gravity:5,drag:4.5,jitter:.42});
   }else if(e.type==='ready'){
    mark('ring',x,z,.92,.2,palette[id][2],.05);
   }else if(e.type==='shield'){
    mark('star',x-dx*.85,z-dz*.85,1.05,.055,white,1.35);mark('ring',x,z,1.6,.26,shieldTint[id],.9);
    burst(13,x,.8,z,{dx,dz,push:4.5,spread:3.8,up:4.2,size:.15,life:.62,tint:[shieldTint[id],white]});
    burst(6,x,.8,z,{dx,dz,push:7,spread:2,up:2.4,size:.11,life:.4,tint:[own[1],own[2]]});
   }else if(e.type==='out'){
    mark('star',x-dx*1.05,z-dz*1.05,1.45,.07,white,1.5);mark('ring',x,z,2.3,.32,own[2],.9);
    burst(20,x,.7,z,{dx,dz,push:9,spread:4.2,up:5.4,size:.2,life:1.7,tint:hides[id]});
    burst(12,x,.7,z,{dx,dz,push:6,spread:5,up:3.4,size:.13,life:.6,tint:[own[1],own[2],own[3]]});
   }else if(e.type==='wall'){
    if(kit.hold)continue;
    mark('star',x,z,.5,.08,own[3]);
    burst(6,x,.5,z,{dx:-dx,dz:-dz,push:2.6,spread:2.2,up:2.8,size:.11,life:.5,tint:chips});
    burst(4,x,.5,z,{dx:-dx,dz:-dz,push:2,spread:2.4,up:1.8,size:.09,life:.32,tint:[own[1],own[2]]});
   }else if(e.type==='burn'){
    // The shot goes up in smoke: embers in its own colour rise from the flame.
    mark('star',x,z,.7,.09,own[3],height+.4);
    burst(7,x,.6,z,{dx:-dx,dz:-dz,push:1.4,spread:2.2,up:3.6,size:.11,life:.5,tint:[palette[id][1],palette[id][2],own[2]],gravity:5});
    burst(3,x,.6,z,{spread:.8,up:2,size:.15,life:.6,tint:smoke,gravity:-1,drag:1.6});
   }else if(e.type==='bounce'){
    mark('star',x,z,.42,.08,own[3]);
    burst(3,x,.5,z,{dx,dz,push:2,spread:1.6,up:2,size:.08,life:.3,tint:[own[2],...chips]});
   }else if(e.type==='fade'&&!kit.hold)burst(3,x,.55,z,{dx,dz,push:2,spread:.9,up:.8,size:.08,life:.26,tint:[own[1],own[2]],gravity:3});
   else if(e.type==='gone'){
    mark('star',x,z,1.1,.09,hides[id][1],1.1);
    burst(16,x,.7,z,{spread:4.4,up:4.6,size:.17,life:1.2,tint:hides[id]});
    burst(8,x,.5,z,{spread:2.6,up:1.6,size:.24,life:.45,tint:dust,gravity:1.5,drag:4});
   }else if(e.type==='back')mark('ring',x,z,1.2,.3,shieldTint[id],.06);
  }
 }
 /** Tail of a projectile: one solid ribbon that tapers to nothing. */
 function trail(q,x,z,length,k){
  const [edge,main,pale,core]=palette[q.owner],kit=attacks[q.owner],{dx,dz}=q;
  if(length<.05)return;
  if(kit.shape==='orb'){
   ink.line(x-dx*length,z-dz*length,x,z,0,.27*k,height-.08,edge);
   ink.line(x-dx*length*.86,z-dz*length*.86,x,z,0,.19*k,height-.05,main);
   ink.line(x-dx*length*.5,z-dz*length*.5,x,z,0,.09*k,height-.02,pale);
  }else if(kit.shape==='shard'){
   ink.line(x-dx*length,z-dz*length,x,z,0,.12*k,height-.05,main);
   ink.line(x-dx*length*.55,z-dz*length*.55,x,z,0,.055*k,height-.02,core);
  }else if(kit.shape==='bolt'){
   const n=max(2,Math.ceil(length/.62)),flick=Math.floor(clock*34);
   let a=x,b=z;
   for(let i=1;i<=n;i++){
    const f=i/n,off=(i===n?0:.27*sin(i*12.9+flick*7.3+q.ray)),u=x-dx*length*f-dz*off,v=z-dz*length*f+dx*off;
    const w=k*(1-.45*f);
    ink.line(a,b,u,v,.17*w,.17*w,height-.04,main);ink.line(a,b,u,v,.07*w,.07*w,height,core);
    if(i%3===1&&i<n)ink.line(u,v,u-dx*.42+dz*.5*(i%2?1:-1),v-dz*.42-dx*.5*(i%2?1:-1),.075*w,0,height-.02,main);
    a=u;b=v;
   }
  }
 }
 function projectile(q,x,z){
  // Shots are born inside the body so that point-blank hits count, but they come out of the mouth.
  const [edge,main,pale,core]=palette[q.owner],{dx,dz,size:r}=q,kit=attacks[q.owner],yaw=atan2(-dz,dx),travel=q.travel-(q.bounces<kit.bounce?0:mouth);
  if(travel<=0)return;
  const grown=min(1,.4+travel*1.1);
  if(kit.shape==='orb'){
   const s=r*grown*(1+.07*sin(clock*31));
   trail(q,x,z,min(travel,2.9),grown);
   shells.put(x,height,z,s*1.36,s*1.36,s*1.36,edge,clock*5,clock*3);balls.put(x,height,z,s*1.06,s*1.06,s*1.06,main,clock*5,clock*3);
   balls.put(x+.02,height+r*.62,z+r*.32,s*.55,s*.55,s*.55,core,clock*4);
  }else if(kit.shape==='flame'){
   // Three stacked tongues. Seen from above the pale ones always cover the dark ones, so the
   // whole breath reads as a single flame with a hot heart.
   const f=min(1,q.travel/kit.range),wob=.16*sin(q.ray*2.1+clock*19)*f,a=x-dz*wob,b=z+dx*wob;
   const s=r*(.42+.73*min(1,travel*.7))*(f>.68?max(0,(1-f)/.32):1),flick=1+.2*sin(q.ray*5+clock*31),turn=yaw+.35*sin(q.ray*3.7+clock*13);
   color.copy(main).lerp(edge,max(0,f*1.5-.6));gems.put(a,.26,b,s*2.15*flick,s*.7,s*1.12,color,0,turn);
   if(f<.86){const k=1-f*.55;gems.put(a-dx*.08,.46,b-dz*.08,s*1.55*k*flick,s*.6*k,s*.78*k,pale,0,turn)}
   if(f<.6){const k=1-f*1.2;gems.put(a-dx*.14,.64,b-dz*.14,s*1.1*k,s*.5*k,s*.5*k,core,0,turn)}
  }else if(kit.shape==='shard'){
   trail(q,x,z,min(travel,1.5),grown);
   const roll=clock*13+q.ray;
   rims.put(x,height,z,.46*grown,.23*grown,.23*grown,edge,roll,yaw);gems.put(x,height,z,.37*grown,.155*grown,.155*grown,main,roll,yaw);
   gems.put(x+dx*.05,height+.09,z+dz*.05+.04,.2*grown,.08,.08,core,roll,yaw);
  }else{
   trail(q,x,z,min(travel,4.6),1);
   ink.star(x,z,.42,clock*21,height+.03,core,4,.3);
  }
 }
 function draw(state,t,sources,effects,dt=0){
  clock=t;
  for(const src of sources)src.z=0;
  // Trails outlive their projectile for an instant instead of vanishing with it.
  const now=new Set(state.shots);
  for(const q of flying)if(!now.has(q)&&attacks[q.owner].shape!=='flame')ghosts.push({q,x:q.viewX,z:q.viewZ,length:max(0,min(q.travel-(q.bounces<attacks[q.owner].bounce?0:mouth),[2.9,0,1.5,7][q.owner])),age:0});
  flying=[...state.shots];
  for(const g of ghosts)g.age+=dt;
  ghosts=ghosts.filter(g=>g.age<.15);
  for(const g of ghosts){const k=1-g.age/.15;trail(g.q,g.x,g.z,g.length*(attacks[g.q.owner].shape==='bolt'?1:k),k)}
  for(const q of state.shots){
   projectile(q,q.viewX,q.viewZ);
   if(q.ray%4===0||attacks[q.owner].count>1&&q.ray===1)sources[q.owner].set(q.viewX,q.viewZ,effects?.26:.14);
  }
  for(const p of state.players){
   if(!p.hp)continue;
   const [edge,main,pale,core]=palette[p.id],x=p.viewX,z=p.viewZ,since=dashInterval-p.delay;
   // Dash: two streaks drawn by the wing tips, from where the dragon left to where it is.
   if(p.delay&&since<dashTime+.17){
    const len=hypot(p.endX-p.startX,p.endZ-p.startZ),k=since<dashTime?1:1-(since-dashTime)/.17;
    if(len>.1)for(const side of [-1,1]){
     const a=-p.dashZ*.4*side,b=p.dashX*.4*side,from=1-k*.92;
     ink.line(p.startX+(p.endX-p.startX)*from+a*.5,p.startZ+(p.endZ-p.startZ)*from+b*.5,p.endX+a-p.dashX*.3,p.endZ+b-p.dashZ*.3,0,.085*k,.5,pale);
    }
   }
   // Recharge: a thin arc closes around the paws, then disappears. Nothing on the ground when ready.
   if(p.delay&&since>dashTime&&!p.target)ink.arc(x,z,.86,.075,.045,main,-PI/2,-PI/2+2*PI*(since-dashTime)/(dashInterval-dashTime));
   if(p.charge){
    // Volt aims before striking: the line turns white when it can no longer turn.
    const kit=attacks[p.id],a=cos(p.aim),b=sin(p.aim),k=1-p.charge/kit.charge,locked=p.charge<=kit.lock;
    for(let i=0;i<6;i++)ink.line(x+a*(1.2+i*1.05),z+b*(1.2+i*1.05),x+a*(1.75+i*1.05),z+b*(1.75+i*1.05),locked?.06:.035,locked?.06:.035,.08,locked?core:main);
    ink.star(x+a*.98,z+b*.98,.22+.5*k,clock*26,height+.5,locked?core:pale,4,.32);
   }
   // Light dust on each push of the hind legs.
   const beat=Math.floor(p.phase/PI);
   if(dt&&wake.has(p.id)&&beat!==wake.get(p.id).beat&&p.speed>.6)
    burst(2,x-p.dx*.35,.07,z-p.dz*.35,{dx:-p.dx,dz:-p.dz,push:1.1,spread:.7,up:.9,size:.12,life:.3,tint:dust,gravity:2.6,drag:4});
   const last=wake.get(p.id)?.puff??0,fume=p.hp===1&&!p.dash&&clock-last>.19;
   if(fume&&dt)burst(1,x+cos(p.view)*.2,1,z-sin(p.view)*.2,{spread:.25,up:1.5,size:.13,life:.5,tint:smoke,gravity:-1.2,drag:1.2});
   wake.set(p.id,{beat,puff:fume||last>clock?clock:last});
  }
  for(const m of marks){
   m.age+=dt;const k=m.age/m.life;
   if(k>=1)continue;
   if(m.kind==='star')ink.star(m.x,m.z,m.size*(k<.35?.7+k:1.05*(1-(k-.35)*.9)),m.turn,m.y,m.tint,m.size>1?6:4);
   else{const ease=1-(1-k)**3;ink.arc(m.x,m.z,m.size*(.35+.65*ease),m.size*.14*(1-k),m.y,m.tint)}
  }
  marks=marks.filter(m=>m.age<m.life);
  for(const b of bits){
   b.age+=dt;b.vy-=b.gravity*dt;
   const k=Math.exp(-b.drag*dt);b.vx*=k;b.vz*=k;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.turn+=b.spin*dt;
   const f=b.age/b.life,s=b.size*min(1,.55+f*5)*(f>.6?max(0,(1-f)/.4):1);
   if(b.y<s/2&&b.vy<0){b.y=s/2;b.vy*=-.34;b.vx*=.55;b.vz*=.55;b.spin*=.4}
   if(f<1)cubes.put(b.x,b.y,b.z,s,s,s,b.tint,b.turn,b.turn*.7);
  }
  bits=bits.filter(b=>b.age<b.life);
  for(const layer of [ink,shells,balls,rims,gems,cubes])layer.flush();
 }
 /** Slides everything already on screen, for the turntable where the ground moves under the dragon. */
 function shift(dx){for(const o of [...bits,...marks,...ghosts])o.x+=dx}
 function clear(){bits=[];marks=[];ghosts=[];flying=[];wake.clear()}
 return {draw,play,shift,clear};
}
