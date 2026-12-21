import * as T from 'three';
import {group,Batch,glow,light,C,random} from './volume.js';
import {castTime,dashTime,dashInterval} from './logic.js';
export const breeds=[
 {name:'Nox',kind:'Nuit',skill:'Plasma',base:0x272840,crest:0x545078,chin:0x484867,membrane:0x534483,edge:0x9898cc,eye:0x8bff94,magic:0xad86ff},
 {name:'Braise',kind:'Feu',skill:'Souffle',base:0x9e3930,crest:0xe26239,chin:0xc97548,membrane:0x6d2334,edge:0xffae5b,eye:0xffdc76,magic:0xff753d},
 {name:'Silex',kind:'Givre',skill:'Éclats',base:0x4583a6,crest:0x8edce9,chin:0xc1ebed,membrane:0x256482,edge:0xd9fbff,eye:0xafffff,magic:0x57eaff},
 {name:'Volt',kind:'Foudre',skill:'Éclair',base:0x685131,crest:0xe5a52f,chin:0xc1913a,membrane:0x804d21,edge:0xffdc79,eye:0xffffac,magic:0xffdb51}
];
const ink=0x141627,ivory=0xe0d5c1;
const dark=c=>C(c).multiplyScalar(.52);
function wing(rig,s,p,index){
 const node=group(rig,-.56,1.87,s*.54),b=new Batch(),r=random(16);
 // Each rib supports a scalloped section of the membrane. The wing folds at the shoulder.
 const width=[1,.85,1.08,.88][index];
 const at=(x,y)=>[x*width,y,s*(x*.39+y*.74)];
 const wrist=[.62,1.55],ends=[[3.24,2.1],[2.98,1.13],[2.6,.34],[1.89,-.24],[1.04,-.29],[0,0]];
 const points=[],colors=[];
 for(let i=0;i<5;i++){
  const a=ends[i],e=ends[i+1];
  const sample=(f,t)=>{
   let curve=Math.sin(Math.PI*f),v=at(T.MathUtils.lerp(.62,T.MathUtils.lerp(a[0],e[0],f)-.27*curve,t),T.MathUtils.lerp(1.55,T.MathUtils.lerp(a[1],e[1],f)+.17*curve,t));
   v[2]+=s*.11*curve*t;return v;
  };
  for(let u=0;u<8;u++)for(let v=0;v<14;v++){
   const color=C(p.membrane).lerp(C(p.edge),v===12?.42:.025*v).multiplyScalar((.54+.43*Math.sin(Math.PI*(u+.5)/8))*(.92+.19*r()));
   for(const [du,dv] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
    points.push(...sample((u+du)/8,(v+dv)/14));colors.push(...color.toArray());
   }
  }
 }
 const web=new T.BufferGeometry();
 web.setAttribute('position',new T.Float32BufferAttribute(points,3));web.setAttribute('color',new T.Float32BufferAttribute(colors,3));web.computeVertexNormals();
 const surface=new T.Mesh(web,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true}));
 const joint=at(...wrist),fan=group(node,...joint);
 web.translate(...joint.map(k=>-k));
 surface.castShadow=surface.receiveShadow=true;fan.add(surface);
 for(const [i,end] of ends.entries()){
  const a=at(...wrist),e=at(...end);
  b.link(a,e,i?.128:.22,i?.155:.24,i?dark(p.crest):p.base);
  b.spike(e,at(end[0]+.18,end[1]+(i?-.14:.11)),.13,p.crest,p.edge,3);
 }
 const arm=new Batch();
 arm.link(at(0,0),at(.36,1.26),.34,.32,p.base);
 arm.link(at(.36,1.26),at(...wrist),.32,.30,p.crest);
 arm.ball(...at(...wrist),.42,.4,.44,p.base,.1);
 arm.add(node);
 b.spike(at(.55,1.57),at(.45,1.98),.2,p.crest,p.edge);
 for(let i=0;i<7;i++)b.box(...at(.75+i*.32,1.69+i*.065),.35,.105,.2,C(p.crest).multiplyScalar(.9+r()*.3),0,-s*.43,.21);
 b.add(fan).position.set(...joint.map(k=>-k));return {node,fan,s};
}
function face(parent,p,index){
 const h=group(parent,-1.47,1.98,0), b=new Batch();
 b.ball(-.54,.02,0,1.79,1.31,1.88,p.base,.105,2.55);
 b.ball(-1.32,-.24,0,1.3,.65,1.38,p.base,.095,3.2);
 b.ball(-1.26,-.53,0,1.4,.22,1.37,ink,.08,3.2);
 const jaw=group(h,-.68,-.52,0),eyes=[];
 new Batch().ball(-.57,-.13,0,1.3,.27,1.23,p.chin,.088,3.1).add(jaw);
 for(const s of [-1,1]){
  // Cheek armour and a stepped, solid green eye without a pupil.
  b.ball(-.39,-.17,s*.77,.8,.67,.47,p.base,.095);
  const orbit=group(h,-1.045,.14,s*.843);orbit.rotation.order='YZX';orbit.rotation.y=-s*.48;orbit.rotation.z=.16;orbit.rotation.x=-s*.43;
  const socket=new Batch(),iris=new Batch();
  for(const [j,l] of [3,5,6,6,5,3].entries()){
   const x=(j-2.5)*.084;
   socket.box(x,0,s*.035,.087,l*.069+.15,.14,ink);
   iris.box(x,0,s*.114,.084,l*.069,.042,p.eye,0,0,0,60);
  }
  socket.box(.025,.246,s*.024,.69,.127,.18,p.crest,0,0,.13);
  socket.add(orbit);eyes.push(iris.add(orbit,glow,false),light(orbit,0,0,s*.21,p.eye,1.02,.31));
  b.box(-1.81,.048,s*.355,.192,.064,.125,ink,0,s*.2,.2);
  b.box(-1.72,.085,s*.355,.122,.07,.17,p.crest,0,s*.2,.18);
  for(let i=0;i<3;i++){
   b.box(-1.69+i*.205,-.536,s*.681,.09,.13-i*.019,.07,ivory,0,0,.15);
   b.box(-.71+i*.22,-.28+i*.043,s*1.005,.14,.088,.055,p.crest,0,0,.18);
  }
  b.spike([-.28,-.04,.83*s],[.44,.19,1.22*s],.34,p.base,p.crest);
  b.spike([-.18,-.34,.77*s],[.29,-.21,1.10*s],.24,p.base,p.crest);
  const horn=(x,y,z,dx,dy,dz,w)=>b.spike([x,y,s*z],[x+dx,y+dy,s*(z+dz)],w,p.crest,p.edge,6);
  if(index===0){
   horn(-.4,.43,.58,.96,.46,.39,.395);
   horn(-.52,.46,.29,.63,.27,.12,.23);
  }else if(index===1){
   horn(-.39,.38,.54,.42,.88,.14,.45);horn(-.19,.15,.78,.32,.54,.48,.32);
  }else if(index===2){
   for(let i=0;i<4;i++)horn(-.65+i*.23,.26,.61,.09+i*.13,.43+i*.16,.54-i*.09,.235);
  }else{
   horn(-.54,.26,.73,.6,.16,.79,.38);horn(-.12,.36,.91,.66,.45,.37,.22);
  }
 }
 for(let i=0;i<4;i++)b.box(-1.14+.205*i,.502+.05*Math.min(i,2),0,.23,.166,.22+i*.04,p.crest,0,0,.14);
 if(index===3)b.spike([-.64,.55,0],[.45,1.35,0],.47,p.crest,p.edge);
 b.add(h);return {head:h,jaw,eyes};
}
export function dragon(index){
 const p=breeds[index],root=new T.Group(),body=group(root),torso=new Batch(),legs=[],tail=[],wings=[];
 torso.ball(.22,1.35,0,2.55,1.48,1.61,p.base,.14,2.5);
 torso.ball(-.93,1.66,0,1.35,1.39,1.34,p.base,.13);
 for(let i=0;i<6;i++)torso.box(-1.32+.25*i,1.31-.105*i,0,.38,.275,1.07-i*.042,p.chin,0,0,-.55);
 for(let i=0;i<9;i++){
  let x=-1.42+i*.353,y=2.19-.11*x-.14*x*x;
  torso.box(x,y-.07,0,.43,.21,.56,p.crest,0,0,-.13*x);
  torso.spike([x,y,0],[x+.26,y+(index===2?.52:.32),0],.235,p.crest,p.edge,4);
 }
 torso.add(body);const {head,jaw,eyes}=face(body,p,index);
 for(const s of [-1,1]){
  for(const front of [true,false]){
   let x=front?-.93:1.04,hip=group(body,x,1.29,s*.64),leg=new Batch();
   leg.ball(0,-.12,0,front?.66:.87,.99,.67,p.base,.12,2.65);
   const knee=group(hip,0,-.62,s*.11),foot=group(knee,0,-.56,s*.065);
   leg.link([0,-.27,0],[0,-.62,s*.11],.51,.49,p.base).add(hip);
   new Batch().ball(0,0,0,.55,.49,.59,p.crest,.115).link([0,0,0],[0,-.56,s*.065],.41,.45,p.base).add(knee);
   const paw=new Batch().ball(-.15,0,0,.76,.39,.68,p.base,.115,3.4);
   for(let i=-1;i<=1;i++)paw.spike([-.38,-.025,i*.197],[-.654+.06*Math.abs(i),-.138,i*.218],.151,p.edge,ivory,3);
   paw.add(foot);legs.push({hip,knee,foot,front,s,x});
  }
  wings.push(wing(body,s,p,index));
 }
 let link=group(body,1.19,1.41,0);
 for(let j=0;j<12;j++){
  const b=new Batch(),w=.91*Math.pow(1-j/13,1.12)+.07,L=.337-j*.009;
  b.ball(L*.5,0,0,L+.185,w*.92,w,p.base,.098,2.8);
  b.box(L*.45,w*.428,0,L*.96,.08,w*.59,p.crest,0,0,-.095);
  if(j<9)b.spike([L*.4,w*.42,0],[L+.12,w*.68,0],.16-j*.009,p.crest,p.edge,3);
  if(j===10)for(const s of [-1,1])b.spike([0,0,.06*s],[.55,.14,s*.39],.2,p.crest,p.edge);
  b.add(link);tail.push(link);link=group(link,L,0,0);
 }
 const shade=light(root,0,.028,0,0,5,.88,true);shade.scale.y=3;
 const rest=[-.31,-.11,-.06,-.015,.09,.14,.2,.17,.14,.075,.05,.05];
 const {sin,cos,PI,exp}=Math;
 function pose(t,m={}){
  const {speed=0,phase=0,lean=0,turn=0,delay=0,attack=0,hurt=0}=m;
  const breath=sin(t*2.35+index),beat=sin(phase),stride=beat*speed;
  const since=dashInterval-delay, u=Math.min(1,since/dashTime);
  const dive=sin(PI*Math.pow(u,.74)),land=Math.max(0,since-dashTime);
  const spring=sin(land*32)*exp(-land*14);
  const shot=1-attack/castTime, snap=sin(PI*Math.pow(shot,.52))**2;
  const recoil=sin(PI*2*shot)*Math.pow(1-shot,1.3);
  const hit=Math.max(0,1-(.93-hurt)*5);
  const bounce=-.092*speed*cos(phase*2)+.052*breath;
  const lift=.33*dive-.18*spring+.16*hit;
  const stretch=.19*dive-.085*spring+.045*stride;
  body.position.set(.13*recoil+.13*hit,-.013+bounce+lift,.076*stride);
  body.scale.set(1+stretch,1-.64*stretch-.055*snap,1-.32*stretch+.09*hit);
  body.rotation.set(-.35*lean+.062*stride,-.08*stride,.04*breath+.055*stride+.08*recoil-.1*hit,'YXZ');
  head.rotation.set(.22*lean,.51*turn+.073*stride+.051*sin(t*1.72),-.043*breath-.078*stride-.16*recoil+.09*dive);
  head.position.set(-1.47+.28*recoil-.2*snap,1.98+.09*sin(t*2.35-.52)-.075*speed*sin(phase*2)-.08*dive,-.12*stride);
  jaw.rotation.z=(index===1?.49:.34)*snap+.014*(1+breath);
  const blink=1-.97*Math.max(0,1-Math.abs(((t+index*.47)%4.13)-2.85)/.089);
  for(const eye of eyes)eye.scale.y=eye.isSprite?1.02*blink:blink;
  for(const {hip,knee,foot,front,s,x} of legs){
   // Two-link inverse kinematics. During stance the paw moves back with the ground.
   const a=phase+(front?0:PI)+(s===1?0:PI)+(front?.14:-.14);
   const swing=Math.max(0,sin(a)),drive=speed*(1-dive);
   const reach=.65*cos(a)*drive+(front?-.26:.52)*dive;
   const height=.187+.39*swing*drive+.36*dive;
   const target=(height-body.position.y-body.rotation.z*x-body.rotation.x*(-s*.64))/body.scale.y;
   const drop=1.29-target;
   const bend=(front?1:-1)*Math.acos(T.MathUtils.clamp((reach**2+drop**2-.62**2-.56**2)/(2*.62*.56),-1,1));
   hip.rotation.z=Math.atan2(reach,drop)+Math.atan2(.56*sin(bend),.62+.56*cos(bend));
   knee.rotation.z=-bend;
   foot.rotation.z=bend-hip.rotation.z-body.rotation.z+.35*swing*drive-.27*dive;
  }
  for(const {node,fan,s} of wings){
   const flap=sin(phase*.5-.4)*speed;
   node.rotation.set(s*(.055+.135*breath+.32*flap-.54*dive+.29*spring+.18*snap)+lean*.23,
     s*(.09*speed+.19*dive-.08*snap),.06*breath+.08*stride);
   fan.rotation.set(s*(.08*sin(t*2.35-.82)+.23*sin(phase*.5-1.25)*speed-.23*dive),
    s*(.15*dive+.087*flap),-.09*flap-.1*spring);
  }
  tail.forEach((l,i)=>{
   const wave=sin(phase*.5-i*.45);
   l.rotation.y=((- .11+.045*i)*(1-.75*speed)+.064*sin(t*2.4-i*.44)+.091*speed*wave)*(1-.95*dive)
     -.26*lean*(1-i/15);
   l.rotation.z=rest[i]*(1-.86*dive)+.033*cos(t*2.4-i*.38)+.042*speed*sin(phase-i*.37)+.032*spring;
  });
  shade.material.opacity=.86-.32*dive;
 }
 pose(0);
 return {root,pose,head,body};
}
