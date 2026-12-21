import * as T from 'three';
import {light,C} from './volume.js';
import {dashInterval,castTime} from './logic.js';
const {sin,cos,PI}=Math;
const palette=[
 [0x8855ff,0xd398ff,0xffeeff],
 [0xff4820,0xff9634,0xffec94],
 [0x3989ee,0x68ecff,0xf2ffff],
 [0xff871a,0xffd139,0xffffff]
].map(row=>row.map(C));

// One pool for solid shards and one for the transparent glows. Position trails
// from simulated travel, so a dropped render frame cannot break them apart.
export function combatEffects(scene){
 const shards=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),1536);
 shards.frustumCulled=false;shards.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(shards);
 const obj=new T.Object3D(),color=C(0),halos=[];
 let count=0,lights=0,iridescent=true;
 function gem(x,y,z,length,width,yaw,tint,roll=0){
  if(width<.003||length<.003||count>=shards.instanceMatrix.count)return;
  obj.position.set(x,y,z);obj.rotation.set(roll,yaw,0,'YXZ');
  obj.scale.set(length,width,width);obj.updateMatrix();
  shards.setMatrixAt(count,obj.matrix);shards.setColorAt(count++,tint);
 }
 function flare(x,y,z,size,c,o){
  if(o<=.01||lights>=48)return;
  const h=halos[lights]??(halos[lights]=light(scene,0,0,0,0xffffff,1));
  h.visible=true;h.position.set(x,y,z);h.scale.setScalar(size);
  h.material.color.copy(c);h.material.opacity=o;lights++;
 }
 function stroke(x,z,a,b,y,width,c){
  const u=a-x,v=b-z;
  gem((x+a)*.5,y,(z+b)*.5,Math.hypot(u,v)*.73,width,Math.atan2(-v,u),c,.7);
 }
 function dash(p){
  const age=dashInterval-p.delay,life=1-age/.31;
  if(life<=0)return;
  const dx=p.endX-p.startX,dz=p.endZ-p.startZ,len=Math.hypot(dx,dz);
  if(len<.08)return;
  const [outer,inner,white]=palette[p.id],yaw=Math.atan2(-dz,dx);
  for(const side of [-1,0,1]){
   const off=side*(.29+age*.59);
   const x=p.endX-dx*life*.55-off*dz/len,z=p.endZ-dz*life*.55+off*dx/len;
   gem(x,.37,z,len*life*.53,(side?.075:.16)*life,yaw,side?inner:white);
   for(let j=1;j<=6;j++){
    const f=j/7;
    const spread=off*(1.15+.55*sin(j+side));
    gem(p.endX-dx*f-dz/len*spread,.27+.23*sin(j*4)*life+age,p.endZ-dz*f+dx/len*spread,.15*life,.046*life,yaw,j%2?outer:white,age*8);
   }
  }
  flare(p.startX,.45,p.startZ,2,inner,life*.55);
 }
 function projectile(q,t){
  const {x,z,owner:id,dx,dz,travel,ray}=q,[edge,mid,hot]=palette[id];
  const yaw=Math.atan2(-dz,dx),h=.49;
  if(id===0){
   gem(x,h,z,.34,.26,yaw,hot,t*14);flare(x,h,z,2.4,edge,.96);
   const len=Math.min(2.23,travel);
   for(const sign of [-1,1])for(let i=0;i<14;i++){
    const f=i/14,a=f*7-t*18,r=.19*(1-f)*sign;
    color.copy(mid).lerp(iridescent?palette[2][1]:edge,.5+.5*cos(a));
    gem(x-dx*f*len-dz*r*sin(a),h+r*cos(a),z-dz*f*len+dx*r*sin(a),.21*(1-f)+.045,.085*(1-f),yaw,color,a);
   }
  }else if(id===1){
   const f=Math.min(1,travel/4.6),heat=1-.56*f;
   const len=Math.min(travel,1.8+.41*sin(ray*4+t*19));
   for(let j=0;j<7;j++){
    const u=j/7,side=.085*sin(7*u+ray+t*25);
    color.copy(edge).lerp(hot,u*heat);
    gem(x-dx*u*len+dz*side,h+.24*sin(u*PI)+.082*cos(ray+t*15),z-dz*u*len-dx*side,
     .58*(1-u*.58),(.24+.09*sin(ray*4+j+t*12))*heat,yaw,color,t*7+j);
   }
   flare(x,h,z,1.6,mid,.39);
   gem(x+.16*dx,.83+.27*sin(t*16+ray),z+.16*dz,.13,.06,yaw,hot);
  }else if(id===2){
   gem(x,h,z,.48,.176,yaw,mid,t*13);gem(x+.13*dx,h+.085,z+.13*dz,.35,.095,yaw,hot,t*13);
   flare(x,h,z,1.51,mid,.59);
   for(let j=1;j<=9;j++){
    const off=.16*sin(j*5+ray+t*16),l=Math.min(travel,j*.18);
    gem(x-dx*l-dz*off,h+.11*cos(j+t*8),z-dz*l+dx*off,.20-j*.016,.083-j*.008,yaw+j*.11,j%2?mid:hot,j+t*9);
   }
  }else{
   const len=Math.min(travel,4.35);let a=x,b=z;
   for(let i=1;i<=13;i++){
    const u=i/13,off=.18*Math.sin(i*15+Math.floor(t*23))*sin(u*PI);
    const px=x-dx*len*u-dz*off,pz=z-dz*len*u+dx*off;
    stroke(a,b,px,pz,h,.107*(1-.66*u),mid);
    stroke(a,b,px,pz,h+.065,.057*(1-.69*u),hot);
    if(i===4||i===8)stroke(px,pz,px-dx*.55+dz*.4,pz-dz*.55-dx*.4,h,.05,mid);
    a=px;b=pz;
   }
   gem(x,h,z,.36,.19,yaw,hot);flare(x,h,z,2.25,mid,.89);
  }
 }
 function impact({x,z,id,age,kind}){
  const [edge,mid,hot]=palette[id],big=kind==='out'||kind==='shield';
  const u=Math.min(1,age/(big?.42:.24)),k=1-u;
  const r=(kind==='out'?1.86:big?1.38:kind==='wall'?.81:.48)*(1-k**3);
  flare(x,.58,z,1.7+r,mid,.89*k*k);
  for(let j=0;j<(big?25:10);j++){
   const a=j*2.3999,f=r*(.79+.24*sin(j*13));
   gem(x+cos(a)*f,.36+sin(PI*u)*(.61+.49*cos(j)),z+sin(a)*f,(big?.24:.155)*k,(big?.1:.055)*k,-a+u*2,[edge,mid,hot][j%3],u*7);
   if(big&&j<18)gem(x+r*.75*cos(j*PI/9),.43,z+r*.75*sin(j*PI/9),.19*r,.05*k,PI/2-j*PI/9,hot);
  }
 }
 function draw(state,t,sources,effects){
  count=lights=0;iridescent=effects;
  for(const src of sources)src.z=0;
  for(const p of state.players){
   if(!p.hp)continue;
   dash(p);
   if(p.attack>0){
    const k=p.attack/castTime,x=p.flashX,z=p.flashZ;
    flare(x,.5,z,1.78,palette[p.id][1],k*k);
    sources[p.id].set(x,z,k);
   }
  }
  for(const q of state.shots){
   projectile(q,t);
   if(q.owner===1&&q.ray!==4||q.owner===2&&q.ray!==1)continue;
   sources[q.owner].set(q.x,q.z,effects?1.44:.5);
  }
  for(const hit of state.hits??[])impact(hit);
  for(let j=lights;j<halos.length;j++)halos[j].visible=false;
  shards.count=count;shards.instanceMatrix.needsUpdate=true;
  if(shards.instanceColor)shards.instanceColor.needsUpdate=true;
 }
 return {draw};
}
