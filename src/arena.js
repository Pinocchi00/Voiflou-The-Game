import * as T from 'three';
import {group,Batch,glow,stone,light,random,C,shimmer} from './volume.js';
import {lighting} from './stage.js';
import {breeds,dragon} from './dragon.js';
import {obstacles,bounds,rockRadius,walk,fallTime} from './logic.js';
import {combatEffects} from './effects.js';
// Display scale of a dragon in the arena. The body hit by attacks is measured on this silhouette.
export const size=.35;
function garden(scene){
 const {x:X,z:Z}=bounds;
 const r=random(321),b=new Batch(),lit=new Batch(),pick=a=>a[Math.floor(r()*a.length)];
 const moss=[0x334a43,0x354344,0x36454d,0x3c5050,0x424e54];
 b.box(0,-.8,0,2*X,1.5,2*Z,0x1e222b);
 for(let i=-2*X;i<2*X;i++)for(let j=-2*Z;j<2*Z;j++){
  const x=i*.5+.25,z=j*.5+.25,m=Math.hypot(x,z),edge=Math.abs(x)>X-1||Math.abs(z)>Z-1;
  let c=C(pick(moss)).multiplyScalar(.78+r()*.21);
  if(m<2.1||Math.abs(z-Math.sin(x*.48)*1.25)<1.1)c.lerp(C(0x646073),.22);
  if(edge)c.lerp(C(0x305541),.38);
  b.box(x,-.17,z,.494,.34,.494,c);
  if(r()<.1)b.box(x,.004,z,.38,.01,.095,c.multiplyScalar(1.37));
  if(edge&&r()<.36)for(let l=0;l<4;l++)b.box(x+r()*.28,.048,z+r()*.25,.042,.08+r()*.16,.042,pick([0x447263,0x52906e,0x887747]),0,0,r()-.5);
 }
 const water=new T.Mesh(new T.PlaneGeometry(90,90),new T.MeshPhongMaterial({color:0x102436,shininess:45}));
 water.rotation.x=-Math.PI/2;water.position.y=-1.24;scene.add(water);
 for(let i=0;i<1400;i++){
  const x=r()*40-20,z=r()*28-14;
  if(Math.abs(x)<X&&Math.abs(z)<Z)continue;
  b.box(x,-1.23,z,r()*.58+.08,.012,.02+r()*.045,pick([0x253246,0x225360,0x2a3950]));
 }
 for(let i=0;i<4;i++){
  const horizontal=i<2;
  for(let k=0;k<4*(horizontal?X:Z);k++){
   const x=horizontal?k/2-X+.25:(i===2?-X-.25:X+.25),z=horizontal?(i===0?-Z-.25:Z+.25):k/2-Z+.25;
   const h=r()*.22;
   b.box(x,h/2-.63,z,.51,1.43+h,.51,0x333647);
   b.box(x,h+.1,z,.5,.09,.5,pick(moss));
   if(k%3===0)lit.box(x,h+.155,z,horizontal?.3:.055,.013,horizontal?.055:.3,0x9c937b);
  }
 }
 function lantern(x,z,y){
  b.box(x,y+.13,z,.44,.28,.44,0x212531);
  lit.box(x,y+.43,z,.33,.41,.33,0xffcb76);
  b.box(x,y+.68,z,.58,.11,.58,0x3d3441).box(x,y+.79,z,.34,.14,.34,0x534350);
  light(scene,x,y+.83,z+.19,0xff993e,2.1,.67);
  light(scene,x,.027,z,0xff9a42,3.8,.58,true);
 }
 for(const [iRock,[x,z]] of obstacles.entries()){
  light(scene,x,.025,z,0,4,.85,true);
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   if(i*i+j*j>5)continue;
   const h=1.36-.146*(i*i+j*j)+.17*r();
   b.box(x+i*.39,h/2,z+j*.39,.394,h,.394,C(0x4c485b).multiplyScalar(.6+r()*.46));
   b.box(x+i*.39,h+.01,z+j*.39,.389,.15,.389,pick([0x547052,0x4e6760,0x65774b]));
  }
  if(iRock%2===0)lantern(x,z,1.54);
  else for(let j=0;j<4;j++){
   const dx=r()-.5,dz=r()-.5;
   lit.spike([x+dx*.6,1.24,z+dz*.6],[x+dx,1.82+r()*.68,z+dz],.26,0x336981,0x9fe5d6);
   light(scene,x+dx,1.95,z+dz,0x3bd7dd,1.8,.22);
  }
 }
 function tree(x,z,h,hue){
  b.box(x,-.6,z,2.64,1.56,2,0x24333c).box(x,.26,z,2.52,.23,1.91,0x354839);
  b.box(x,h*.5,z,.44,h,.46,0x523c3d);
  for(let j=0;j<7;j++){
   let ox=(r()-.5)*2.58,oz=(r()-.5)*1.75,y=h+r()*.78;
   b.link([x,h*.5,z],[x+ox,y,z+oz],.21,.21,0x50393a);
   b.ball(x+ox,y,z+oz,1.32+r()*.66,.93+r()*.56,1.26+r()*.63,C(hue).multiplyScalar(.55+r()*.58),.25,2.2,18+j);
   for(let n=0;n<11;n++)b.box(x+ox+r()*1.42-.7,y+r()*.69,z+oz+r()*1.2-.6,.22,.21,.23,C(hue).multiplyScalar(.69+r()*.55));
  }
 }
 for(const s of [-1,1]){
  for(let k=0;k<4;k++)tree(s*(2.2+3.55*k),-Z-2.6+r(),1.92+r(),[0xbb5c33,0x557252,0xd78b3c,0x9d4538][k]);
  for(let k=0;k<4;k++)tree(s*(X+2.35+r()*.4),-6+k*4.2,1.7+r(),[0xc57139,0x4b6a58,0xa04d44,0xc17a36][k]);
  for(const z of [-Z,0,Z])lantern(s*(X+.31),z,.3);
  for(const x of [-9,0,9])lantern(x,s*(Z+.28),.3);
 }
 for(let i=0;i<96;i++){
  const a=i/96*2*Math.PI;
  b.box(Math.cos(a)*1.96,.008,Math.sin(a)*1.96,.04,.01,.117,0x878478,0,-a);
 }
 const backdrop=b.add(scene,stone);lit.add(scene,glow,false);
 const land=stone.clone(),clock={value:0},colors=breeds.map(p=>C(p.magic));
 const sources=breeds.map(()=>new T.Vector3(0,0,0));
 land.onBeforeCompile=shader=>{
  shader.uniforms.seconds=clock;shader.uniforms.power=shimmer;
  shader.uniforms.sources={value:sources};shader.uniforms.tints={value:colors};
  shader.uniforms.rocks={value:obstacles.map(([x,z])=>new T.Vector2(x,z))};
  shader.vertexShader='varying vec3 worldPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nworldPos=position;');
  shader.fragmentShader=`varying vec3 worldPos;
   uniform vec3 sources[4],tints[4];
   uniform vec2 rocks[${obstacles.length}];
   uniform float seconds,power;
  `+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 p=worldPos.xz;
   float border=max(abs(p.x)/${X.toFixed(2)},abs(p.y)/${Z.toFixed(2)});
   float d=100.,hot=0.;
   for(int i=0;i<${obstacles.length};i++){
    float dist=length(p-rocks[i]);
    if(dist<d){d=dist;hot=mod(float(i),2.);}
   }
   vec3 tint=mix(vec3(.33,.102,.018),vec3(.014,.148,.176),hot);
   float ao=1.-.53*exp(-2.*abs(d-.8));
   float wave=.52*sin(p.x*1.1+p.y*.67)+.37*sin(p.y*1.75+cos(p.x*.68))+.21*sin(p.x*2.7-p.y*.91);
   float wet=smoothstep(.35,.91,wave)*(.24+.76*smoothstep(.12,1.,border));
   float film=wave*10.+sin(seconds*.74+p.x)+.62*sin(p.y*6.+wave*4.);
   vec3 spectrum=.5+.5*cos(film+vec3(.55,2.1,4.35));
   vec3 reflection=power*wet*(spectrum*vec3(.021,.029,.049)+.003)*(1.-smoothstep(.97,1.04,border));
   for(int i=0;i<4;i++){
    vec2 delta=p-sources[i].xy;
    float distance2=dot(delta,delta);
    reflection+=sources[i].z*(tints[i]+power*spectrum*.47)*(.34+wet*.71)/(1.+distance2*1.82);
   }
   outgoingLight=outgoingLight*vec3(1.18,1.26,1.42)*ao*(1.-.46*smoothstep(.63,1.15,border))
      +tint*exp(-d*d*.51)*min(1.,.51+worldPos.y*.33)+reflection;
   #include <opaque_fragment>`);
 };
 backdrop.material=land;
 return {clock,sources};
}
// Loose leaves: they lie still until a dragon, a dash or a shot stirs them up.
function litter(scene){
 const {x:X,z:Z}=bounds,r=random(77),all=[],tints=[0xa87338,0x7d5236,0xb98a4c,0x8c4f3c].map(C);
 while(all.length<250){
  const x=(r()*2-1)*(X-.2),z=(r()*2-1)*(Z-.2);
  if(Math.abs(x)<X-2&&Math.abs(z)<Z-2&&r()<.7||obstacles.some(([a,b])=>Math.hypot(x-a,z-b)<rockRadius+.15))continue;
  all.push({x,z,y:.03,vx:0,vy:0,vz:0,turn:r()*6,tip:0,spin:0,w:.1+r()*.09,d:.09+r()*.05,awake:true});
 }
 const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial(),all.length),o=new T.Object3D();
 mesh.frustumCulled=false;mesh.receiveShadow=true;scene.add(mesh);
 all.forEach((_,i)=>mesh.setColorAt(i,tints[Math.floor(r()*tints.length)]));
 return function stir(gusts,dt){
  let moved=false;
  for(const [i,l] of all.entries()){
   for(const g of gusts){
    const u=l.x-g.x,v=l.z-g.z,d=Math.hypot(u,v);
    if(d>g.reach||l.y>.9)continue;
    const k=(1-d/g.reach)*Math.min(1,dt*26),out=2.1/(d+.25);
    l.vx+=(g.vx*.55+u*out)*k;l.vz+=(g.vz*.55+v*out)*k;l.vy+=(.7+g.lift*(.4+.8*Math.random()))*k;
    l.spin+=(Math.random()-.5)*20*k;l.awake=true;
   }
   if(!l.awake)continue;
   moved=true;l.vy-=5.2*dt;
   const drag=Math.exp(-(l.y>.04?2.1:9)*dt);l.vx*=drag;l.vz*=drag;l.vy*=Math.exp(-2.6*dt);
   l.x+=l.vx*dt;l.y+=l.vy*dt;l.z+=l.vz*dt;l.turn+=l.spin*dt;l.tip=l.y>.04?l.tip+l.spin*.7*dt:0;
   l.x=Math.max(.15-X,Math.min(X-.15,l.x));l.z=Math.max(.15-Z,Math.min(Z-.15,l.z));
   for(const [a,b] of obstacles){
    const u=l.x-a,v=l.z-b,d=Math.hypot(u,v),near=rockRadius+.12;
    if(d<near&&d>0){l.x=a+u*near/d;l.z=b+v*near/d}
   }
   if(l.y<.03){l.y=.03;l.vy=0;l.spin*=Math.exp(-14*dt);l.awake=Math.hypot(l.vx,l.vz)>.02}
   o.position.set(l.x,l.y,l.z);o.rotation.set(l.tip,l.turn,l.tip*.6);o.scale.set(l.w,.018,l.d);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);
  }
  if(moved)mesh.instanceMatrix.needsUpdate=true;
 };
}
export function arena(){
 const scene=new T.Scene();lighting(scene,true);
 const {clock,sources}=garden(scene),stir=litter(scene),fx=combatEffects(scene);
 const actors=breeds.map((p,id)=>{
  const d=dragon(id),g=group(scene);
  g.add(d.root);d.root.scale.setScalar(size);
  // A single bright scale on the spine denotes the remaining shield.
  const shield=new Batch().box(0,0,0,.37,.18,.37,p.eye,0,.785).add(d.body,glow,false);
  shield.position.set(.03,2.52,0);
  return {d,g,shield};
 });
 /** @param dt Seconds shown since the last frame, 0 while an impact holds the picture still. */
 function draw(state,t,effects,dt=0){
  clock.value=t;
  const gusts=[];
  for(const [i,o] of actors.entries()){
   const p=state.players.find(v=>v.id===i);
   o.g.visible=!!p&&(p.hp>0||p.out<fallTime);if(!o.g.visible)continue;
   o.g.position.set(p.viewX,.02,p.viewZ);o.g.rotation.y=p.view;
   o.shield.visible=p.hp===2;
   o.d.pose(t+i,p,dt);
   const pace=p.dash?2.6:p.speed,vx=p.dash?p.dashX:p.dx,vz=p.dash?p.dashZ:p.dz;
   if(pace>.25)gusts.push({x:p.viewX,z:p.viewZ,vx:vx*pace*walk.speed,vz:vz*pace*walk.speed,reach:p.dash?1.35:.8,lift:p.dash?5:2.2});
  }
  for(const q of state.shots)if(q.ray%3===0)gusts.push({x:q.viewX,z:q.viewZ,vx:q.dx*7,vz:q.dz*7,reach:.6,lift:2.4});
  if(dt)stir(gusts,dt);
  fx.draw(state,t,sources,effects,dt);
 }
 return {scene,draw,fx};
}
